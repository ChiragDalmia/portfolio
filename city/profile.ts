import { byId,districtHome,type Atlas } from "./atlas.ts";
import { inside, type Pose } from "./spatial.ts";
import { arrival } from "./time.ts";
import type { Mode } from "./route.ts";

export const climates=["clear","cloud","rain","fog","snow"] as const;
export type Weather=typeof climates[number];
export const controls={
  up:"KeyW",down:"KeyS",left:"KeyA",right:"KeyD",run:"ShiftLeft",hop:"Space",act:"KeyE",next:"KeyQ",
  orbitL:"KeyJ",orbitR:"KeyL",orbitU:"KeyI",orbitD:"KeyK",centre:"KeyC",shoulder:"KeyZ",
  phone:"KeyF",map:"KeyM",photo:"KeyV",pause:"KeyP",special:"KeyB",lift:"KeyR",dive:"KeyT",wave:"KeyG",
};
export type Action=keyof typeof controls;
export const labels:Record<Action,string>={
  up:"Forward",down:"Back / brake",left:"Left",right:"Right",run:"Run",hop:"Jump / handbrake",act:"Interact",
  next:"Next prompt",orbitL:"Look left",orbitR:"Look right",orbitU:"Look up",orbitD:"Look down",centre:"Recenter",shoulder:"Change shoulder",
  phone:"Phone",map:"Map",photo:"Photo",pause:"Pause",special:"Special action",lift:"Lift",dive:"Descend",wave:"Wave",
};
export type Preferences={
  graphics:"Auto"|"Battery"|"Balanced"|"High";text:number;reduced:boolean;highContrast:boolean;
  steady:boolean;lock:boolean;north:boolean;minimap:boolean;leftHand:boolean;directions:boolean;captions:boolean;
  autoRun:boolean;toggleRun:boolean;autoBrake:boolean;steering:boolean;follow:boolean;oneHand:boolean;
  deadzone:number;keys:Record<Action,string>;station:number;volume:number;ambience:number;music:number;engine:number;ui:number;audio:boolean;cap:boolean;
  invitations:boolean;plain:boolean;edges:boolean;arrows:boolean;patient:boolean;showGuide:boolean;
};
export type JobState={id:string;stage:number;start:number;elapsed:number;branch:number;assisted:boolean;items:string[];progress:number;faults:number};
export type Picture={shot?:string;seed:number;district:string;sky:Weather;time:number;border:number;source:"crossing"|"album"|"sample"};
export type Anchor=Pose & {id:string;area:string};
export type Profile={
  version:3;views:Record<string,Picture & {place:string;zoom:number;x:number;y:number}>;world:string;seed:number;clock:number;day:number;weather:Weather;automatic:boolean;anchor:Anchor;
  visited:string[];outcomes:string[];work:string[];tickets:string[];postcards:string[];
  stories:string[];medals:Record<string,number>;contacts:string[];declined:Record<string,number>;
  scores:Record<string,number>;unlocks:string[];seen:string[];paints:Record<string,string>;
  scarf:string;companion:boolean;pet?:"cat"|"pup"|"bun";ride:string;route:string;mode:Mode;job?:JobState;photo?:Picture;delivered?:Picture;
  social?:{elapsed:number;available:number;recent:string[]};
  preferences:Preferences;
};
export function fresh(world:string,seed:number,reduced=false):Profile {
  return {
    version:3,views:{},world,seed,clock:arrival,day:0,weather:"clear",automatic:true,
    anchor:{id:"stop-quay",area:"quay",x:-24,z:280,y:1.1,yaw:-1.326},
    visited:[],outcomes:[],work:[],tickets:[],postcards:[],stories:[],medals:{},contacts:[],declined:{},
    scores:{},unlocks:[],seen:[],paints:{},scarf:"#ed352f",companion:false,ride:"",route:"",mode:"walk",
    preferences:{graphics:"Auto",text:1,reduced,highContrast:false,steady:false,lock:false,north:true,minimap:true,
      leftHand:false,directions:true,captions:true,autoRun:false,toggleRun:false,autoBrake:true,steering:false,follow:false,
      oneHand:false,deadzone:.16,keys:{...controls},station:0,volume:.34,ambience:.76,music:.55,engine:.64,ui:.84,audio:false,cap:false,
      invitations:true,plain:false,edges:false,arrows:true,patient:reduced,showGuide:true},
  };
}
export function award(group:string[],id:string) {
  if(group.includes(id))return false;
  group.push(id);return true;
}
export function result(p:Profile,id:string,value:number) {
  if(value>(p.scores[id]??-1)&&Number.isFinite(value)){p.scores[id]=value;return true}
  return false;
}
export const validId=(s:unknown,empty=false):s is string=>typeof s==="string"&&((empty&&!s)||(/^[a-z0-9][a-z0-9_.:-]{0,115}$/i.test(s)&&!Object.hasOwn(Object.prototype,s)));
const paint=(s:unknown)=>typeof s==="string"&&/^#[0-9a-f]{6}$/i.test(s);
const list=(s:unknown)=>Array.isArray(s)&&s.length<=4096&&s.every(x=>validId(x))&&new Set(s).size===s.length;
const range=(n:unknown,min:number,max:number)=>typeof n==="number"&&Number.isFinite(n)&&n>=min&&n<=max;
const int=(n:unknown,min=0,max=1e9)=>Number.isInteger(n)&&range(n,min,max);
const record=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==="object"&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;
const map=(value:unknown,ok:(v:unknown)=>boolean)=>record(value)&&Object.keys(value).length<=2048&&Object.entries(value).every(([id,n])=>validId(id)&&ok(n));

export function verify(input:unknown):Profile {
  if(!record(input))throw new Error("Select a Port 510 export.");
  if(input.version===1){
    const current=fresh("migration",51027);
    const prefs=record(input.preferences)?input.preferences:{};
    return verify({...current,...input,version:2,preferences:{...current.preferences,...prefs}});
  }
  if(input.version===2)return verify({...input,version:3,views:{}});
  if(input.version!==3)throw new Error("This profile needs a different version of Port 510. The original has been preserved.");
  const p=input as unknown as Profile;
  const defaults=fresh("check",1);
  const a=p.anchor;
  const bad=():never=>{throw new Error("Invalid city data. Your previous progress is unchanged.")};
  if(Object.keys(input).some(k=>!Object.hasOwn(defaults,k)&&!["job","photo","delivered","pet","social"].includes(k)))bad();
  if(!validId(p.world)||!int(p.seed,0,4294967295)||!range(p.clock,0,1440)||!int(p.day)||!climates.includes(p.weather)||typeof p.automatic!=="boolean"||
    !record(a)||!validId(a.id)||!validId(a.area)||!Number.isFinite(a.x+a.z)||!inside(a.x,a.z)||!range(a.y,-4,200)||!range(a.yaw,-1000,1000))bad();
  if(![p.visited,p.outcomes,p.work,p.tickets,p.postcards,p.stories,p.contacts,p.unlocks,p.seen].every(list)||
    !map(p.medals,v=>int(v,1,3))||!map(p.declined,v=>range(v,-1,1e12))||!map(p.scores,v=>range(v,0,1e12))||!map(p.paints,paint)||
    !paint(p.scarf)||p.pet!==undefined&&!["cat","pup","bun"].includes(p.pet)||typeof p.companion!=="boolean"||!validId(p.ride,true)||!validId(p.route,true)||
    !["walk","car","bike","step-free","water","transit"].includes(p.mode))bad();
  if(!record(p.views)||Object.keys(p.views).length>128||Object.entries(p.views).some(([id,v])=>
    !validId(id)||!record(v)||v.district!==id||!validId(v.place)||!range(v.zoom,1,2.5)||!range(v.x,0,1)||!range(v.y,0,1)))bad();
  for(const pic of [p.photo,p.delivered,...Object.values(p.views)])if(pic!==undefined&&(!record(pic)||pic.shot!==undefined&&!validId(pic.shot)||!validId(pic.district)||!int(pic.seed,0,4294967295)||
    !climates.includes(pic.sky)||!range(pic.time,0,1440)||!int(pic.border,0,4)||!["sample","album","crossing"].includes(pic.source)))bad();
  const j=p.job;
  if(j!==undefined&&(!record(j)||!validId(j.id)||!int(j.stage,0,96)||!range(j.start,0,1e12)||!range(j.elapsed,0,1e12)||!int(j.branch,0,12)||
    typeof j.assisted!=="boolean"||!list(j.items)||!range(j.progress,0,1e9)||!int(j.faults)))bad();
  if(p.social!==undefined&&(!record(p.social)||!int(p.social.elapsed)||!int(p.social.available)||
    !list(p.social.recent)||p.social.recent.length>3))bad();
  const opt=p.preferences;
  if(record(opt)&&!Object.hasOwn(opt,"invitations"))return verify({...input,preferences:{...opt,invitations:true}});
  if(record(opt)&&!["ambience","music","engine","ui"].some(k=>Object.hasOwn(opt,k)))
    return verify({...input,preferences:{...opt,ambience:.76,music:.55,engine:.64,ui:.84}});
  if(!record(opt)||Object.keys(opt).length!==Object.keys(defaults.preferences).length||
    Object.entries(defaults.preferences).some(([k,v])=>typeof opt[k as keyof Preferences]!==typeof v)||
    !["Auto","Battery","Balanced","High"].includes(opt.graphics)||!range(opt.text,.85,1.5)||!range(opt.deadzone,.05,.6)||
    !int(opt.station,0,5)||![opt.volume,opt.ambience,opt.music,opt.engine,opt.ui].every(v=>range(v,0,1))||!record(opt.keys)||Object.keys(opt.keys).length!==Object.keys(controls).length||
    new Set(Object.values(opt.keys)).size!==Object.keys(controls).length||
    Object.keys(controls).some(k=>!Object.hasOwn(opt.keys,k)||!validId(opt.keys[k as Action])))bad();
  if(JSON.stringify(input).length>512000)bad();
  return structuredClone(p);
}
export function parseExport(text:string) {
  if(text.length>512000)throw new Error("City exports are limited to 500 KiB.");
  return verify(JSON.parse(text));
}
export function reconcile(value:Profile,atlas:Atlas,world:string):Profile {
  const p=verify(value);
  const old=p.world!==world;
  p.world=world;
  const anchor=byId(atlas,p.anchor.id);
  const home=anchor&&!atlas.blocked.includes(anchor.area)?anchor:districtHome(atlas,p.anchor.area);
  const current=home&&!atlas.blocked.includes(home.area)?home:byId(atlas,atlas.spawn)!;
  if(old||current.id!==p.anchor.id)p.anchor={id:current.id,area:current.area,...current.approach,y:1,yaw:p.anchor.yaw};
  p.route=byId(atlas,p.route)?.id??"";
  if(p.job){
    const mission=byId(atlas,p.job.id);
    if(!mission?.steps?.[p.job.stage])p.job=undefined;
    else p.job.id=mission.id;
  }
  p.work=Array.from(new Set(p.work.map(id=>byId(atlas,id)?.content??id)));
  return p;
}
