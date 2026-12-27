import type { Block,Building,Plan } from "./plan.ts";
import { firms } from "./trade.ts";
import { hash,offset,type Point } from "./spatial.ts";
import { kinds,styles,type Kind } from "./trades.ts";
import { World } from "./world.ts";
export type { Kind } from "./trades.ts";

// Every named building has a door, and behind it a room of its own high above the city, out of everybody's way.
export type Door=Point&{id:number;name:string;kind:Kind;firm:string;yaw:number;y:number;building:Building;only?:boolean};
// One solid or painted box. x runs to the right of whoever walks in, z runs into the room, y is where it starts. "as" names what is really seen there.
export type Thing={x:number;z:number;y:number;w:number;h:number;d:number;color:string;glow:number;solid:boolean;round:boolean;as?:string;top?:string;n?:number};
export type Layout={w:number;d:number;h:number;floor:string;wall:string;trim:string;things:Thing[];desk:Point;clerk:[kind:string,x:number,z:number];marks:Record<string,Point>;labels:Label[]};
// Words for whoever stands behind the counter.
export type Label=Point&{text:string;y:number;h:number;color:string};
export const up=200;
// The cone course, in yard metres: up the near side, round the end, back through the middle and out along the far side. A pair of cones at each gate.
export const gates:[x:number,z:number][]=[[-13,6.5],[-1,10.5],[11,6],[21,8.5],[26,17],[17,25],[4,22],[-9,26],[-22.5,32.5],[-10,40]];
const line:[x:number,z:number][]=[[-27,6.5],...gates,[4,40]];
// A soft curve through all of them, for the paint on the tar and for the way each gate faces.
export function lane(t:number):[x:number,z:number]{
  const n=line.length-1,i=Math.min(n-1,Math.max(0,Math.floor(t))),k=t-i,p=[i-1,i,i+1,i+2].map(j=>line[Math.min(n,Math.max(0,j))]),at=(a:0|1)=>.5*(2*p[1][a]+(p[2][a]-p[0][a])*k+(2*p[0][a]-5*p[1][a]+4*p[2][a]-p[3][a])*k*k+(3*p[1][a]-p[0][a]-3*p[2][a]+p[3][a])*k*k*k);return [at(0),at(1)];
}
// Where the door is drawn, from the middle of the front, and how far out its step is.
export const front=(b:Building):[x:number,step:number]=>{
  const s=b.style;return s==="shop"?[-b.w/4+.2,1.1]:s==="hut"||s==="shack"?[-b.w*.26,1.1]:s==="deco"?[0,1.9]:s==="mansion"?[2.5,1.4]:s==="garage"?[5,-18.6]:[0,1.3];
};
// How far you can walk from a door before something is in the way.
export const open=(w:World,p:Point&{y:number},yaw:number)=>{let n=1;while(n<12&&!w.hit(p.x+Math.sin(yaw)*n,p.z+Math.cos(yaw)*n,.4,p.y,1.7,.4))n+=.5;return n};
export const step=(b:Building):Point=>{const [x,out]=front(b);return offset(b,b.yaw,x,b.d/2+out)};
const made=new WeakMap<Plan,Door[]>();
export function doors(plan:Plan):Door[]{
  const old=made.get(plan);if(old)return old;
  const w=World.of(plan),out:Door[]=[];
  for(const b of plan.buildings)if(b.name){const p=step(b);out.push({id:out.length,name:b.name,kind:styles[b.style]??kinds[b.name]??"gear",firm:"",yaw:b.yaw,...p,y:w.floor(p.x,p.z,b.base+1.2,.6),building:b})}
  // A business is the nearest shop of its name that faces a street, not an alley.
  const far=(d:Door)=>Math.hypot(d.x-82,d.z+279)+(open(w,d,d.yaw)<9?400:0);
  for(const f of firms){const l=out.filter(d=>d.name===f.name).sort((p,q)=>far(p)-far(q))[0];if(l){l.firm=f.id;l.kind=f.id as Kind}}
  for(const d of out)d.only=out.filter(o=>o.name===d.name).length<2;made.set(plan,out);return out;
}
// The name over the counter: how high its middle hangs, how tall it is and how wide its board.
export const board=({w,h}:Pick<Layout,"w"|"h">)=>h>4.5?{y:h-.75,h:.62,wide:w*.62}:{y:h-.46,h:.4,wide:w*.45};
// Who comes in to look round, by what there is to see. The same two are always in the same shop, so they can be ready before the door opens.
const trades:Partial<Record<Kind,string>>={
  records:"dancer skater surfer tourist influencer",food:"foodie tourist suit retiree kid",taco:"foodie skater surfer tourist",cafe:"influencer foodie suit yogi tourist",cup:"suit influencer retiree foodie",mango:"yogi influencer gym tourist",pawn:"tourist retiree skater suit detector",
  salon:"influencer dancer suit tourist retiree",gear:"surfer tourist kid yogi skater gym",raft:"surfer tourist kid lifeguard",laundry:"retiree skater foodie gym",hotel:"tourist suit influencer retiree",crown:"suit influencer foodie",sunset:"dancer influencer suit foodie",courier:"suit retiree tourist",hangar:"tourist suit detector",
};
export function callers(d:Door,kind:Kind=d.kind):[id:string,kind:string][]{
  const l=trades[kind]?.split(" ");if(!l)return [];const n=hash(d.id,d.name+"caller"),a=n%l.length,b=(a+1+(n>>>8)%(l.length-1))%l.length;return [a,b].map((k,i)=>["guest:"+d.id+":"+i,l[k]]);
}
export const leaf="#4f9a6c";
// What stands in each kind of room is in furniture.ts and follows the first picture. No door opens before it.
export const furniture:{plan?:(kind:Kind,seed:number,name:string)=>Layout}={};
const store=new Map<string,Layout>();
export function layout(kind:Kind,seed=0,name=""):Layout{
  const key=kind+seed%7+name;let l=store.get(key);if(!l){l=furniture.plan!(kind,seed%7,name);store.set(key,l)}return l;
}
export class Room {
  plan:Plan;door:Door;kind:Kind;layout:Layout;world:World;yaw:number;y=up;hum=.12;
  constructor(plan:Plan,door:Door,kind:Kind=door.kind){
    this.plan=plan;this.door=door;this.kind=kind;this.yaw=door.yaw+Math.PI;const l=this.layout=layout(kind,hash(door.id,door.name),door.name);
    const blocks:Block[]=[],put=(x:number,z:number,w:number,d:number,base:number,top:number,k:Block["kind"]="wall")=>{const p=this.at(x,z);blocks.push({kind:k,...p,w,d,yaw:this.yaw,base:up+base,top:up+top,rise:0})};
    put(0,l.d/2,l.w+2,l.d+2,-2,0,"deck");for(const s of [-1,1])put(s*(l.w/2+1),l.d/2,2,l.d+4,-2,l.h+4);put(0,-1,l.w+4,2,-2,l.h+4);put(0,l.d+1,l.w+4,2,-2,l.h+4);
    for(const t of l.things)if(t.solid)put(t.x,t.z,t.w,t.d,t.y,t.y+t.h);
    this.world=new World({heights:plan.heights,blocks});
  }
  at(x:number,z:number):Point{return offset(this.door,this.yaw,-x,z)}
  // Into the room and to the right, from the door.
  local(p:Point):Point{const dx=p.x-this.door.x,dz=p.z-this.door.z,s=Math.sin(this.yaw),c=Math.cos(this.yaw);return {x:-(dx*c-dz*s),z:dx*s+dz*c}}
  mark(id:string){const m=id==="desk"?this.layout.desk:this.layout.marks[id];return this.at(m.x,m.z)}
}
