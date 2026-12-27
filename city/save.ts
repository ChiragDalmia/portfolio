import type { Records } from "./games.ts";
import { firms,type Ledger } from "./trade.ts";
import { easternmost,north,southern,west } from "./land.ts";
import { clamp } from "./spatial.ts";

export type Settings={
  sound:0|1|2|3;music:0|1|2|3;captions:0|1;motion:0|1;chosen:boolean;graphics:0|1|2|3;text:0|1|2;
  keys:Record<string,string>;deadzone:number;leftHand:boolean;contrast:boolean;look:number;invert:boolean;
};
export type Save={
  version:7;cash:number;parcels:number[];best:Records;
  // The missions he has done, by name.
  missions:string[];owned:string[];kit:string[];look:number;shops:Ledger;
  at?:{x:number;y?:number;z:number;yaw:number};
  // The time of day he left it at.
  hour?:number;
  // Seconds that are left of a good meal.
  pep?:number;
  // Whether it was raining, how hard, and what he was driving.
  rain?:number;ride?:{model:string;color:string;plate?:string;id?:string};
  // What he was in the middle of, and from what kind of place he was brought back to where he is.
  doing?:string;how?:"sea"|"air"|"roof";settings:Settings;
};
export const version=7;
export const keys={up:"KeyW",down:"KeyS",left:"KeyA",right:"KeyD",run:"ShiftLeft",hop:"Space",act:"KeyE",map:"KeyM",job:"KeyJ",reset:"KeyR",veer:"KeyQ",slow:"KeyZ"};
const games:(keyof Records)[]=["bowl","box","air","flat","buoy","sky","cones"];
const loose=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
const number=(v:unknown,low:number,high:number,other:number)=>typeof v==="number"&&!Number.isNaN(v)?clamp(v,low,high):other;
const whole=(v:unknown,high:number,other:number)=>Math.round(number(v,0,high,other));
const flag=(v:unknown,other:boolean)=>typeof v==="boolean"?v:other;

export function fresh(settings:Partial<Settings>={}):Save {
  return {version,cash:0,parcels:[],best:{},missions:[],owned:[],kit:[],look:0,shops:{},settings:{
    sound:2,music:2,captions:1,motion:1,chosen:false,graphics:0,text:1,keys:{...keys},deadzone:.16,leftHand:false,contrast:false,look:1,invert:false,...settings,
  }};
}
const rides=["moto","hatch","jetski","taxi","pickup","convertible","launch","comet","racer","plane"];
const some=<T extends string>(v:unknown,known:T[])=>known.filter(k=>Array.isArray(v)&&v.includes(k));
function books(v:unknown){
  const own=loose(v),out:Ledger={};
  for(const {id} of firms)if(own[id]&&typeof own[id]==="object"){const b=loose(own[id]);out[id]={till:number(b.till,0,1e6,0)}}
  return out;
}
// Two actions on one key would leave one of them out of reach.
function bindings(v:unknown){
  const own=loose(v),used=new Set(Object.keys(keys).map(k=>own[k])),list=Object.entries(keys).map(([name,usual])=>{const code=own[name];return [name,typeof code==="string"&&/^(?!Escape$|Tab$)[A-Z][A-Za-z0-9]{1,24}$/.test(code)?code:
    // The key for missions came later, and may already be doing something else.
    name==="job"&&used.has(usual)?["KeyN","KeyU","KeyO"].find(k=>!used.has(k))!:usual]});
  return new Set(list.map(l=>l[1])).size===list.length?Object.fromEntries(list) as Record<string,string>:{...keys};
}
function settle(v:unknown){
  const s=loose(v),d=fresh().settings;
  return {
    sound:whole(s.sound,3,d.sound),music:whole(s.music,3,d.music),captions:whole(s.captions,1,d.captions),motion:whole(s.motion,1,d.motion),chosen:flag(s.chosen,s.motion===0),
    graphics:whole(s.graphics,3,d.graphics),text:whole(s.text,2,d.text),keys:bindings(s.keys),deadzone:number(s.deadzone,.05,.6,d.deadzone),
    leftHand:flag(s.leftHand,d.leftHand),contrast:flag(s.contrast,d.contrast),look:number(s.look,.3,3,d.look),invert:flag(s.invert,d.invert),
  } as Settings;
}
// The first city kept sliders and switches. Each one lands on the nearest stamp.
function carry(v:unknown){
  const p=loose(v),graphics=["Auto","Battery","Balanced","High"].indexOf(p.graphics as string),text=number(p.text,.85,1.5,1);
  const notch=(n:unknown,usual:number)=>{const r=number(n,0,1,usual)/usual;return r===0?0:r<.6?1:r<1.6?2:3};
  return settle({
    sound:p.audio===false?0:notch(p.volume,.34),music:notch(p.music,.55),captions:p.captions===false?0:1,motion:p.reduced===true||p.steady===true?0:1,
    graphics:graphics<1&&p.cap===true?1:Math.max(0,graphics),text:text<.95?0:text>1.15?2:1,
    keys:p.keys,deadzone:p.deadzone,leftHand:p.leftHand,contrast:p.highContrast,
  });
}
export const readable=(raw:unknown)=>[1,2,3,4,5,6,version].includes(loose(raw).version as number);
export function verify(raw:unknown):Save {
  const s=loose(raw),d=fresh();
  // The first cities had nothing worth keeping but the settings.
  if(s.version===4)return {...d,settings:settle(s.settings)};
  // Everything he owns, knows and has won is still his. The fifth city stood somewhere else, so nobody is put back where he was in it.
  const old=s.version===5;if(!old&&s.version!==6&&s.version!==version)return readable(raw)?{...d,settings:carry(s.preferences)}:d;
  const own=loose(s.best),best:Records={},at=loose(s.at),parcels=Array.isArray(s.parcels)?s.parcels.filter(n=>Number.isInteger(n)&&n>=0&&n<256):[];
  for(const id of games){const n=own[id];if(typeof n==="number"&&n>=0&&n<1e5)best[id]=n}
  // An older save kept a card for the cone course and no time, so it gets a slow one. The other two cards belong to tests that are gone.
  if(Array.isArray(s.certs)&&s.certs.includes("cones"))best.cones??=41;
  return {
    version,cash:whole(s.cash,1e7,0),parcels:[...new Set<number>(parcels)].sort((a,b)=>a-b),best,
    ...!old&&[at.x,at.z,at.yaw].every(Number.isFinite)?{at:{x:number(at.x,west,easternmost,0),y:number(at.y,-9,60,60),z:number(at.z,north,southern,0),yaw:(at.yaw as number)%(Math.PI*2)}}:{},
    ...typeof s.hour==="number"&&s.hour>=0&&s.hour<24?{hour:s.hour}:{},...typeof s.pep==="number"&&s.pep>0&&s.pep<=75?{pep:s.pep}:{},...typeof s.rain==="number"&&s.rain>0&&s.rain<=1?{rain:s.rain}:{},...!old&&/^[a-z]{2,16}$/.test(String(loose(s.ride).model))&&/^#[0-9a-f]{6}$/i.test(String(loose(s.ride).color))?{ride:{model:String(loose(s.ride).model),color:String(loose(s.ride).color),...typeof loose(s.ride).plate==="string"?{plate:String(loose(s.ride).plate).slice(0,40)}:{},...typeof loose(s.ride).id==="string"?{id:String(loose(s.ride).id).slice(0,40)}:{}}}:{},...!old&&typeof s.doing==="string"&&/^[a-z]{2,16}$/.test(s.doing)?{doing:s.doing}:{},...!old&&["sea","air","roof"].includes(String(s.how))?{how:s.how as Save["how"]}:{},missions:Array.isArray(s.missions)?[...new Set<string>(s.missions.filter(id=>typeof id==="string"&&/^[a-z]{2,16}$/.test(id)))].slice(0,40):[],owned:some(s.owned,rides),kit:some(s.kit,["shoes","fins"]),look:whole(s.look,4,0),shops:books(s.shops),
    settings:settle(s.settings),
  };
}
