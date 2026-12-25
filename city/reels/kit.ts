import { alone } from "../crowd.ts";
import type { Actor,Game,Vehicle } from "../game.ts";
import { along } from "../land.ts";
import type { Plan } from "../plan.ts";
import { specs,speed } from "../ride.ts";
import { angle,clamp,mix,wrap,type Point } from "../spatial.ts";
import type { Story } from "../story.ts";
import type { Spot } from "../town.ts";

// What the missions share: lines to drive along, somebody to race, people to watch, and words to press.
export const near=(a:Point,b:Point,r:number)=>(a.x-b.x)**2+(a.z-b.z)**2<r*r;
export const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
export const kind=(g:Game)=>g.riding&&specs[g.riding.model].kind;
// One person to talk to, on foot or through the window.
export const talk=(id:string,text:string,go:(s:Story,g:Game)=>void)=>(s:Story,g:Game):Spot[]=>{const a=s.who(id);return [{x:a.x,z:a.z,y:a.y,r:g.riding?9:3.2,ride:true,text,go:()=>go(s,g)}]};
export const spot=(p:Point&{y?:number},text:string,go:(s:Story,g:Game)=>void,r=3.4,ride=false)=>(s:Story,g:Game):Spot[]=>[{...p,r:ride&&g.riding?Math.max(9,r):r,ride,text,go:()=>go(s,g)}];
// The long way round: south past the towers, right round The Kink and back down the strip to the pier.
const laps=new WeakMap<Plan,number[][]>();
export function lap(plan:Plan){
  let l=laps.get(plan);if(l)return l;l=[];
  const loop=plan.tracks.find(t=>t.way.id==="loop")!;for(let z=160;z<440;z+=40)l.push([28,z]);
  for(let s=loop.length-12;s>12;s-=13){const p=along(loop,s);l.push([p.x,p.z])}
  l.push([28,-440],[28,-360],[28,-292],[37,-263],[51,-251],[68,-250],[266,-250]);laps.set(plan,l);return l;
}
export const wave=(tide:number[][],run:number)=>{const i=Math.max(1,tide.findIndex(p=>p[0]>=run)),[a,b]=[tide[i-1],tide[i]];return mix(a[1],b[1],clamp((run-a[0])/(b[0]-a[0])))};
// The point some way further along a line. Where it crosses itself, your last place says which branch you are on.
export function abreast(line:number[][],p:Point,ring=false,was=-1){
  let best=Infinity,cost=Infinity,at=0,s=0;const n=line.length-(ring?0:1),total=was<0?0:line.reduce((q,a,i)=>i<n?q+Math.hypot(line[(i+1)%line.length][0]-a[0],line[(i+1)%line.length][1]-a[1]):q,0);
  for(let i=0;i<n;i++){const a=line[i],b=line[(i+1)%line.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,k=clamp(((p.x-a[0])*dx+(p.z-a[1])*dz)/l/l),d=Math.hypot(a[0]+dx*k-p.x,a[1]+dz*k-p.z);const off=Math.abs(s+l*k-was),q=d+(was<0||Math.min(off,Math.abs(off-total))<90?0:25);if(q<cost){cost=q;best=d;at=s+l*k}s+=l}
  return {s:at,d:best,total:s};
}
export function ahead(line:number[][],s:number,ring=false):Point{
  const n=line.length-(ring?0:1);if(ring){const total=abreast(line,{x:0,z:0},true).total;s=(s%total+total)%total}
  for(let i=0;i<n;i++){const a=line[i],b=line[(i+1)%line.length],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;if(s<=l||i===n-1){const k=Math.min(1,s/l);return {x:a[0]+(b[0]-a[0])*k,z:a[1]+(b[1]-a[1])*k}}s-=l}
  return {x:line[0][0],z:line[0][1]};
}
// How fast you can be going now and still make every bend in the next few seconds.
export function limit(line:number[][],s:number,v:number,ring=false){
  let top=99,a=ahead(line,s,ring),b=ahead(line,s+8,ring);
  for(let t=8;t<20+v*v/56;t+=8){const c=ahead(line,s+t+8,ring),bend=Math.abs(wrap(angle(b,c)-angle(a,b)));a=b;b=c;if(bend>.06)top=Math.min(top,Math.sqrt(480/bend+56*Math.max(0,t-8)))}
  return top;
}
// Somebody else on the same road, as fast as the road allows and no faster. `want` is how far ahead of `mine` it means to be.
export function rival(s:Story,id:string,line:number[][],want:number,mine:number,slow:number,top:number,dt:number,ring=false){
  const g=s.game,c=s.go(id),h=g.hero,v=Math.hypot(h.vx,h.vz),him=abreast(line,c,ring,c.s),w=speed(c);let gap=him.s-mine;if(ring&&gap<-him.total/2)gap+=him.total;c.s=him.s;
  const far=ahead(line,him.s+9+w*.42,ring),pace=clamp(v+(want-gap)*.75,slow,Math.min(top,limit(line,him.s,w,ring)));c.goal={...far,v:pace};c.daze=Math.min(c.daze,.3);
  // He knows this road by heart.
  if(c.ground&&!c.daze&&him.d<16&&!c.sunk){const to=angle(c,far),k=Math.min(1,dt*2.4),turn=wrap(to-c.yaw);c.yaw+=turn*Math.min(1,dt*5);if(Math.abs(turn)<1){c.vx+=(Math.sin(c.yaw)*pace-c.vx)*k;c.vz+=(Math.cos(c.yaw)*pace-c.vz)*k}}
  // Far behind and out of sight, or stuck somewhere, he is back on the road.
  if((gap<-70||c.sunk||him.d>18)&&g.flow.hidden(c.x,c.z,70,14)){const at=ring?him.d>18?him.s:mine-55:Math.max(4,him.d>18?him.s:mine-55),p=ahead(line,at,ring),yaw=angle(p,ahead(line,at+5,ring)),{driver,mate}=c;g.put(c,p.x,p.z,yaw,g.world.floor(p.x,p.z,p.x>90&&Math.abs(p.z+250)<6?6:3)).driver=driver;c.mate=mate;c.vx=Math.sin(yaw)*22;c.vz=Math.cos(yaw)*22;c.s=at}
  return {gap,him,pace};
}
// Whoever is out of sight and free, moved to where the story wants a crowd. They stay for the mission and drift off after it.
export function crowd(s:Story,places:(Point&{y?:number;yaw:number})[],state:Actor["state"]="cheer",far=90){
  const g=s.game,h=g.hero,out:Actor[]=[],free=g.actors.filter(a=>!a.fixed&&!a.stay&&a.floor===undefined&&a.kind!=="goon"&&a.state==="stroll"&&gap(a,h)>far);
  for(const p of places){const y=p.y??g.world.floor(p.x,p.z,g.world.land(p.x,p.z)+1);if(g.world.hit(p.x,p.z,.45,y,1.7))continue;const a=free.pop();if(!a)break;Object.assign(a,{x:p.x,y,z:p.z,yaw:p.yaw,home:{x:p.x,z:p.z},axis:undefined,...alone,look:p.yaw,walk:0,vx:0,vy:0,vz:0,goal:undefined,state,until:1e9});out.push(a)}
  s.fans.push(...out);return out;
}
export type { Vehicle };
