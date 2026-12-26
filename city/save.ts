import type { Records } from "./games.ts";
import { tidy } from "./menu.ts";
import type { Cert } from "./school.ts";
import { firms,most,type Ledger } from "./trade.ts";
import { easternmost,north,southern,west } from "./land.ts";
import { clamp } from "./spatial.ts";

export type Settings={
  sound:0|1|2|3;music:0|1|2|3;captions:0|1;motion:0|1;chosen:boolean;graphics:0|1|2|3;text:0|1|2;
  keys:Record<string,string>;deadzone:number;leftHand:boolean;contrast:boolean;look:number;invert:boolean;
};
export type Save={
  version:6;mission:number;take:number;done:boolean;cash:number;parcels:number[];best:Records;
  // An empty name means nobody has asked yet.
  name:string;certs:Cert[];owned:string[];kit:string[];look:number;shops:Ledger;
  at?:{x:number;y?:number;z:number;yaw:number};settings:Settings;
};
export const version=6;
export const keys={up:"KeyW",down:"KeyS",left:"KeyA",right:"KeyD",run:"ShiftLeft",hop:"Space",act:"KeyE",map:"KeyM",reset:"KeyR",veer:"KeyQ",slow:"KeyZ"};
const games:(keyof Records)[]=["bowl","box","air","flat","buoy","sky","final"];
const loose=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{};
const number=(v:unknown,low:number,high:number,other:number)=>typeof v==="number"&&!Number.isNaN(v)?clamp(v,low,high):other;
const whole=(v:unknown,high:number,other:number)=>Math.round(number(v,0,high,other));
const flag=(v:unknown,other:boolean)=>typeof v==="boolean"?v:other;

export function fresh(settings:Partial<Settings>={}):Save {
  return {version,mission:0,take:0,done:false,cash:0,parcels:[],best:{},name:"",certs:[],owned:[],kit:[],look:0,shops:{},settings:{
    sound:2,music:2,captions:1,motion:1,chosen:false,graphics:0,text:1,keys:{...keys},deadzone:.16,leftHand:false,contrast:false,look:1,invert:false,...settings,
  }};
}
const rides=["moto","hatch","jetski","taxi","pickup","convertible","launch","comet","racer","plane"];
const some=<T extends string>(v:unknown,known:T[])=>known.filter(k=>Array.isArray(v)&&v.includes(k));
function books(v:unknown){
  const own=loose(v),out:Ledger={};
  for(const {id} of firms)if(own[id]&&typeof own[id]==="object"){const b=loose(own[id]);out[id]={stock:whole(b.stock,most,0),price:whole(b.price,2,1) as 0|1|2,staff:flag(b.staff,false),till:number(b.till,0,1e6,0),got:number(b.got,0,1e9,0)}}
  return out;
}
// Two actions on one key would leave one of them out of reach.
function bindings(v:unknown){
  const own=loose(v),list=Object.entries(keys).map(([name,usual])=>{const code=own[name];return [name,typeof code==="string"&&/^(?!Escape$|Tab$)[A-Z][A-Za-z0-9]{1,24}$/.test(code)?code:usual]});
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
export const readable=(raw:unknown)=>[1,2,3,4,5,version].includes(loose(raw).version as number);
export function verify(raw:unknown):Save {
  const s=loose(raw),d=fresh();
  // Older cities told another story. Their settings move in and the story starts afresh.
  if(s.version===4)return {...d,settings:settle(s.settings)};
  // The last city sold its pier and moved on. What you own, what you know and your name are still yours, and the story is new.
  const old=s.version===5;if(!old&&s.version!==version)return readable(raw)?{...d,settings:carry(s.preferences)}:d;
  const own=loose(s.best),best:Records={},at=loose(s.at),parcels=Array.isArray(s.parcels)?s.parcels.filter(n=>Number.isInteger(n)&&n>=0&&n<256):[];
  for(const id of games){const n=own[id];if(typeof n==="number"&&n>=0&&n<1e5)best[id]=n}
  return {
    version,mission:old?0:whole(s.mission,9,0),take:old?0:whole(s.take,40,0),done:!old&&s.done===true,cash:whole(s.cash,1e7,0),parcels:[...new Set<number>(parcels)].sort((a,b)=>a-b),best,
    ...!old&&[at.x,at.z,at.yaw].every(Number.isFinite)?{at:{x:number(at.x,west,easternmost,0),y:number(at.y,-9,60,60),z:number(at.z,north,southern,0),yaw:(at.yaw as number)%(Math.PI*2)}}:{},
    name:typeof s.name==="string"&&s.name?tidy(s.name):"",certs:some(s.certs,["labels","cones","course"]),owned:some(s.owned,rides),kit:some(s.kit,["shoes","fins"]),look:whole(s.look,4,0),shops:books(s.shops),
    settings:settle(s.settings),
  };
}
