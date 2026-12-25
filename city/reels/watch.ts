import type { Block } from "../plan.ts";
import { clamp,wrap,type Point } from "../spatial.ts";
import type { World } from "../world.ts";

// What a guard can see and hear. No state here, only questions, so a light on the ground and the eyes behind it can never disagree.
// An eye is where somebody stands, which way he looks, how far his light goes and half of its width.
export type Eye=Point&{yaw:number;far:number;half:number};
// Anything lower than this can be looked over, and anything that hangs higher can be looked under.
const low=1.05,high=1.5;
// How far along a line a block is, or infinity. The line is `far` long and points along sin, cos.
function edge(b:Pick<Block,"x"|"z"|"w"|"d"|"yaw">,x:number,z:number,sx:number,sz:number,far:number){
  const s=Math.sin(b.yaw),c=Math.cos(b.yaw),px=x-b.x,pz=z-b.z,ox=px*c-pz*s,oz=px*s+pz*c,dx=sx*c-sz*s,dz=sx*s+sz*c;let a=0,e=far;
  for(const [o,d,h] of [[ox,dx,b.w/2],[oz,dz,b.d/2]]){if(Math.abs(d)<1e-9){if(Math.abs(o)>h)return Infinity;continue}let p=(-h-o)/d,q=(h-o)/d;if(p>q)[p,q]=[q,p];a=Math.max(a,p);e=Math.min(e,q);if(a>e)return Infinity}
  return a;
}
// How far a look gets from here before something solid stops it. `extra` is whatever is parked about: cars are cover too.
export function reach(w:World,x:number,z:number,y:number,yaw:number,far:number,extra:Block[]=[]){
  const sx=Math.sin(yaw),sz=Math.cos(yaw);let best=far,cell:Block[]|undefined;const test=(b:Block)=>{if(b.top>y+low&&b.base<y+high&&b.kind!=="rail"&&b.kind!=="pool"&&b.kind!=="deck"){const t=edge(b,x,z,sx,sz,best);if(t<best)best=t}};
  for(const b of extra)test(b);
  for(let t=0;t<best+3;t+=3){const q=Math.min(t,best),l=w.near(x+sx*q,z+sz*q) as Block[];if(l===cell)continue;cell=l;for(const b of l)test(b)}
  return best;
}
export const clear=(w:World,a:Point&{y:number},b:Point,extra:Block[]=[])=>{const d=Math.hypot(b.x-a.x,b.z-a.z);return reach(w,a.x,a.z,a.y,Math.atan2(b.x-a.x,b.z-a.z),d,extra)>=d-.05};
// How well he is seen: nothing outside the light, one right in front of it. The edge of a light is fainter than the middle.
export function sees(e:Eye&{y:number},p:Point,w:World,extra:Block[]=[]){
  const d=Math.hypot(p.x-e.x,p.z-e.z);if(d>e.far)return 0;const off=d<1.2?0:Math.abs(wrap(Math.atan2(p.x-e.x,p.z-e.z)-e.yaw));if(off>e.half)return 0;
  return clear(w,e,p,extra)?clamp((1-d/e.far)*.75+.3)*(1-.45*(off/e.half)**2):0;
}
// Feet carry as far as they are fast. A walk is a whisper, a run is not, and a wall takes the edge off either.
export const loud=(pace:number)=>pace<6.2?2.2:clamp((pace-6.2)/4.5)*9+7;
export const hears=(a:Point&{y:number},p:Point,noise:number,w:World,extra:Block[]=[])=>{const d=Math.hypot(p.x-a.x,p.z-a.z);return d<noise&&(d<noise*.55||clear(w,a,p,extra))};
// The light itself: how far it gets in each of n directions, left to right.
export const fan=(w:World,e:Eye&{y:number},n:number,extra:Block[]=[])=>Array.from({length:n},(_,i)=>reach(w,e.x,e.z,e.y,e.yaw+e.half*(i/(n-1)*2-1),e.far,extra));
// A head turns at a steady pace and stops where it meant to.
export const turn=(yaw:number,to:number,most:number)=>{const d=wrap(to-yaw);return Math.abs(d)<=most?to:yaw+Math.sign(d)*most};
// Everybody on the night shift was issued the same torch. The picture of its light is cut to these numbers.
export const torch={far:31,half:.26},rays=17;
