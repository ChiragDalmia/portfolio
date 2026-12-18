import { fleet } from "./atlas.ts";
import { offset, rad, type Solid } from "./spatial.ts";
import type { CityRecord as RecordData } from "./records.ts";

type Kind=RecordData["kind"];
export type Kit = {
  kind:Kind; w:number; d:number; h:number; action:string; handler?:string;
  color:string; solid:boolean; interior?:string;
};
const kits: Record<string,Kit>={};
function add(kind:Kind, key:string,w:number,d:number,h:number,action:string,color:string,handler?:string,solid=true) {
  kits[kind+"/"+key]={kind,w,d,h,action,color,handler,solid};
}
const buildings:[string,number,number,number,string,string?][]=[
 ["dispatch",22,14,9,"#de433d"],["loft",18,14,13,"#974466"],["lodge",26,17,10,"#934940"],
 ["studio",20,14,10,"#e94a62"],["college",23,16,11,"#a44a38"],["review",20,14,12,"#385386"],
 ["archive",19,15,13,"#905049"],["print",17,12,9,"#ee8550"],["gatehouse",13,9,7,"#365f79"],
 ["tower",26,20,46,"#246585"],["clinic",21,13,8,"#49a587"],["lab",18,13,11,"#347599"],
 ["canopy",23,13,7,"#508345"],["glasshouse",24,15,10,"#388c77"],["stage",20,13,10,"#a44483"],
 ["wall",17,2,6,"#358c99","wall"],["visitor",19,14,10,"#324978","visitor"],
 ["garage",24,16,8,"#b54456","pit-wall"],["arcade",29,21,12,"#653977","arcade"],
 ["kiosk",6,4,3.6,"#d7353d"],["beacon",8,8,33,"#dd4939","beacon"],
 ["boathouse",23,14,8,"#447a95","depot"],["hangar",22,20,9,"#bd6658","depot"],
 ["mast",6,6,49,"#cd353d","radio"],["clock",10,10,33,"#a34d42","clock"],
 ["needle",12,12,112,"#d7deec","lookout"],["screen",19,2,10,"#172e50","festival"],
 ["wheel",12,6,76,"#ef7392","wheel"],["pit",18,9,6,"#d83a37","grand-prix"]
];
for(const [key,w,d,h,color,handler] of buildings) {
  add("building",key,w,d,h,"Visit",color,handler);
  kits["building/"+key].interior=key;
}
const props:[string,number,number,number,string,string?,boolean?][]=[
 ["bench",2.2,.68,.94,"Sit","rest"],["stop",4.8,1.6,3.15,"Board","transit"],
 ["switch",.26,.26,2.2,"Call","signal"],["rack",2.2,.42,.94,"Borrow","depot"],
 ["bay",4.5,6,.05,"Open","depot",false],["rail",5,.16,.87,"Vault","vault"],
 ["arch",5,1,3.4,"Enter","arch",false],["ramp",4,7,1.5,"Climb","ramp",false],
 ["ladder",.78,.2,5,"Climb","climb"],["lift",2,2,6,"Ride","climb"],
 ["fountain",7,7,2,"Play","piano"],["pier",4,9,.6,"Board","depot",false],
 ["screen",10,1,6,"Watch","festival"],["tree",.68,.68,7,"Inspect"],
 ["maple",.8,.8,8,"Inspect"],["post",.18,.18,5,"Inspect"],["flag",.2,.2,3,"Inspect"],
 ["gate",6,1,3,"Inspect",undefined,false],["buoy",1,1,1,"Inspect",undefined,false],
 ["parcel",.65,.65,.55,"Collect","pickup",false],["lookout",3,2,1,"Photograph","photo",false],
 ["marker",.3,.3,1,"Check","inspect",false],["cabinet",1,1.1,2.2,"Play","cabinet"]
];
for(const [id,w,d,h,action,handler,solid] of props) add("prop",id,w,d,h,action,"#3176a1",handler,solid);
for(const [id,v] of Object.entries(fleet)) add("vehicle",id,v.w,v.d,1.7,"Borrow",v.color,"borrow",false);
for(const id of ["resident","commuter","rival"]) add("npc",id,.6,.6,1.78,"Talk to","#426aa1","talk",false);
for(const id of ["route","diversion","job","courier","challenge"]) add("activity",id,1,1,2,"Start","#fdba52","task",false);
for(const id of ["grove","block","flowers"]) add("scatter",id,0,0,0,"","#477255",undefined,false);
for(const id of ["street","avenue","course","path","crossing","rails","bridge","underpass","snow"])
  add("road",id,0,0,0,"","#657189",undefined,false);
for(const id of ["tram","bus","funicular","chair","ferry","taxi"]) add("transit",id,0,0,0,"","#3888bf",undefined,false);
add("district","borough",0,0,0,"","#1c648e",undefined,false);
add("ticket","brass",.56,.18,.36,"Collect","#ffca2f","ticket",false);
export const catalogue=kits;
export function kitFor(r:RecordData) {
  const kit=kits[r.kind+"/"+r.prefab];
  if(!kit) throw new Error(r.id+" — unknown "+r.kind+" prefab "+r.prefab);
  const scale=r.scale??1;
  return {...kit,w:kit.w*scale,d:kit.d*scale,h:(r.height??kit.h)*scale,color:r.color??kit.color};
}
export function outline(r:RecordData,base:number):Solid|undefined {
  const {solid,w,d,h}=kitFor(r);
  if(!solid) return;
  const yaw=(r.yaw??0)*rad;
  const centre=r.kind==="building" || r.prefab==="stop"?offset(r,yaw,0,-d*.5-1.7):r;
  return {id:r.id,x:centre.x,z:centre.z,w,d,h,base,yaw,vault:r.prefab==="rail"};
}
export function entrance(r:RecordData) {
  const kit=kitFor(r);
  const yaw=(r.yaw??0)*rad;
  if(r.prefab==="stop") return {x:r.x,z:r.z};
  if(r.kind==="vehicle") return offset(r,yaw,kit.w/2+1,0);
  if(r.kind==="npc" || r.kind==="prop"&&kit.solid) return offset(r,yaw,0,kit.d/2+1.2);
  return {x:r.x,z:r.z};
}
