import { road,type Actor,type Game,type Vehicle } from "./game.ts";
import { nearestAlong,phase,phases,type Track } from "./land.ts";
import { specs } from "./ride.ts";
import type { Point } from "./spatial.ts";

// What the lights are for. Cars stop at the line, and people cross while they stand there.
type Line={s:number;dir:number;axis:0|1};
type Walk={x:number;z:number;y:number;axis:0|1;ux:number;uz:number;out:number};
type Town={lines:Map<Track,Line[]>;walks:Walk[]};
const made=new WeakMap<object,Town>();
function town(g:Game):Town{
  let t=made.get(g.plan);if(t)return t;t={lines:new Map(),walks:[]};made.set(g.plan,t);
  const roads=g.plan.tracks.filter(t=>t.way.traffic);
  for(const p of g.plan.signals){
    const yaw=p.yaw??0,fx=Math.sin(yaw),fz=Math.cos(yaw),near=roads.map(t=>({t,...nearestAlong(t,p,20)})).filter(o=>o.d<o.t.way.width/2+1.4&&Math.abs(Math.sin(o.t.yaw[0])*fx+Math.cos(o.t.yaw[0])*fz)>.9).sort((a,b)=>a.d-b.d)[0];if(!near)continue;
    // It stands a little past the zebra, on the side of the lane it stops. Cars come at it from the far end of its arm.
    const {t:way,s}=near,fore=Math.sin(way.yaw[0])*fx+Math.cos(way.yaw[0])*fz>0?1:-1,half=way.way.width/2,at={x:p.x-Math.cos(yaw)*(half+.9)-fx*2.5,z:p.z+Math.sin(yaw)*(half+.9)-fz*2.5};
    const l=t.lines.get(way)??[];l.push({s:s+fore*.7,dir:-fore,axis:p.axis});t.lines.set(way,l);t.walks.push({...at,y:p.y,axis:p.axis,ux:Math.cos(yaw),uz:-Math.sin(yaw),out:half+1.5});
  }
  return t;
}
// Metres left to the line of a light he has to stop for, or nothing.
const halt=(g:Game,c:Vehicle,v:number,foot:number)=>{
    const list=town(g).lines.get(c.track!);if(!list)return Infinity;const {spots,r}=specs[c.model],nose=spots[spots.length-1]+r;let best=Infinity;
  for(const l of list){
    if(l.dir!==c.dir)continue;const d=(l.s-c.s)*c.dir-nose;if(d<-3||d>60||d>best)continue;const on=phase(g.time,l.axis);
    // Whoever cannot stop any more drives on, and has the time to. Once he has made up his mind he stops.
    // Nobody drives into a junction that he cannot leave again.
    if(on===2){if(d>-1&&d<14&&full(g,c,d+nose))best=d;continue}
    if(!c.red&&v*v/2/foot>d+1.2+(on?0:v*.25))continue;best=d;
  }
  return best;
};
function full(g:Game,c:Vehicle,to:number){
  const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),end=Math.min(to+31,c.dir>0?c.track!.length-c.s:c.s);return g.cars.some(o=>{if(o===c||Math.abs(o.x-c.x)>46||Math.abs(o.z-c.z)>46||Math.hypot(o.vx,o.vz)>2)return false;const dx=o.x-c.x,dz=o.z-c.z,f=dx*fx+dz*fz;return f>to&&f<end&&Math.abs(dx*fz-dz*fx)<2.4});
}
export type Cross=Point&{look:number;on:number;until:number;walk:Walk;side:number};
const cross=(g:Game)=>{
  if(g.city)return;const h=g.hero,{walks}=town(g),near=walks.filter(w=>Math.abs(w.x-h.x)<62&&Math.abs(w.z-h.z)<62&&Math.abs(w.y-h.y)<6);
  for(const a of g.actors){
    const c=a.cross;if(!c)continue;const w=c.walk,d=Math.hypot(c.x-a.x,c.z-a.z);
    if(a.state==="flee"||a.state==="down"||a.state==="follow"||a.stay||g.time>c.until){a.cross=undefined;a.look=undefined;if(c.on)settle(a,w,c.side);continue}
    // Once the cars have stopped, and there is time to reach the other side.
    if(!c.on&&d<1&&phase(g.time,w.axis)===0&&left(g.time,w.axis)>w.out*2/a.pace*.72){c.on=1;c.side*=-1;c.x+=w.ux*w.out*2*c.side;c.z+=w.uz*w.out*2*c.side;c.until=g.time+w.out*3/a.pace+4}
    else if(c.on&&d<.9){a.cross=undefined;a.look=undefined;settle(a,w,c.side)}
  }
  if(!near.length||g.tick%60!==3)return;
  const w=near[Math.floor(g.rng()*near.length)],side=g.rng()<.5?-1:1,off=(g.rng()-.5)*2,at={x:w.x+w.ux*w.out*side-w.uz*off,z:w.z+w.uz*w.out*side+w.ux*off};
  if(g.actors.filter(a=>a.cross?.walk===w).length>3||g.world.hit(at.x,at.z,.4,w.y,1.6))return;
  // Somebody on this side who is only out for a walk. Whoever has to come over the road to it is no use.
  const a=g.actors.filter(a=>a.state==="stroll"&&!a.fixed&&!a.stay&&!a.pal&&!a.cross&&a.floor===undefined&&!a.role&&a.kind!=="goon"&&Math.abs(a.y-w.y)<1&&Math.hypot(a.x-at.x,a.z-at.z)<24).map(a=>({a,d:Math.hypot(a.x-at.x,a.z-at.z)})).sort((a,b)=>a.d-b.d).find(({a,d})=>{
    for(let i=0;i<d;i+=1.5){const p={x:a.x+(at.x-a.x)*i/d,z:a.z+(at.z-a.z)*i/d};if(g.world.hit(p.x,p.z,.4,w.y+.1,1.5)||g.plan.tracks.some(t=>t.way.traffic&&nearestAlong(t,p,12).d<t.way.width/2+.3))return false}return true})?.a;
  if(a){a.goal=undefined;a.rest=0;a.cross={...at,look:Math.atan2(-w.ux*side,-w.uz*side),on:0,until:g.time+34,walk:w,side}}
};
// He lives over here now, and strolls along this side.
function settle(a:Actor,w:Walk,side:number){a.home={x:w.x+w.ux*w.out*side-w.uz*12,z:w.z+w.uz*w.out*side+w.ux*12};a.axis=Math.atan2(-w.uz,w.ux);a.walk=10;a.goal=undefined;a.until=0}
const left=(time:number,axis:0|1)=>{const t=(time+axis*phases/2)%phases;return phases-t};
road.halt=function(c,v,foot){return halt(this,c,v,foot)};
road.cross=function(){cross(this)};
