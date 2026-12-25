import test from "node:test";
import assert from "node:assert/strict";
import { find,hold,limit,line,pace,ring,spot } from "../../city/reels/race.ts";
import { city,open } from "./run.mjs";

const r=ring(city),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
// A pair of hands with the same keys as anybody. `skill` is how much of the road's limit is used, `shaky` how far the hands wander.
export function racer(h,{skill=.9,shaky=.1,tyre="Medium",pits=[2,3],boost=true}={}){
  const {b,story:s,game:g,town}=h,log={places:[],worst:0,stops:0};let last=0,at=-1,stopped=0,held=false;
  const lap=()=>s.n.lap??1;
  return {log,step(){
    const c=g.vehicle("nine");if(town.menu){const row=town.menu.rows.find(o=>o.text===tyre);if(row)row.act();b.step();return}
    if(!c||g.hero.ride!=="nine"){b.step();return}
    const p=find(r,c,at);at=p.d<25?p.s:-1;if(s.n.place!==last&&s.n.place){last=s.n.place;log.places.push(last+"@"+g.time.toFixed(0))}
    const v=Math.hypot(c.vx,c.vz),near=(p.s%r.total+r.total)%r.total,left=r.total-near,wear=s.n.wear??0,wet=s.air.wet,t=g.time;
    let to=spot(r,near+8+v*.42,line(r,near+8+v*.42)*.9+shaky*6*Math.sin(t*.9)),want=limit(r,near+v*.25,hold(wet>.3?"wet":"medium",wear,wet))*pace("medium",wear,wet)*skill;
    // Round whoever is in the way.
    for(const o of g.cars)if(o.id.startsWith("r-")){const dx=o.x-c.x,dz=o.z-c.z,f=dx*Math.sin(c.yaw)+dz*Math.cos(c.yaw),l=dx*Math.cos(c.yaw)-dz*Math.sin(c.yaw);if(f>2&&f<6+v*.5&&Math.abs(l)<2.6){const q=find(r,o,at),k=q.o>0?-1:1;to=spot(r,near+8+v*.42,q.o+k*3.6)}}
    // Into the pits on the laps he has picked.
    const due=pits[stopped]===lap()&&left<300||pits[stopped]===lap()-1&&near<30;
    if(due){const way=[[23,-500],[20,-488],[15,-474],[7.5,-463],[7.5,-450]].find(q=>q[1]>c.z+3);if(c.z<-440&&c.z>-520&&Math.abs(c.x-22)<30&&way){to={x:way[0],z:way[1]};const d=Math.max(0,-455-c.z);want=c.z>-456?0:Math.min(c.z<-486?17:11,Math.sqrt(2*11*d)+1.5)}else want=Math.min(want,Math.sqrt(2*16*Math.max(0,left-66))+12)}
    if(town.todo==="Hold it there")held=true;else if(held){held=false;stopped++;log.stops++;return b.step({y:1,view:c.yaw})}
    if(!due&&near<60&&c.x<20){to={x:c.z<-432?10:26,z:c.z+16}}
    const off=wrap(Math.atan2(to.x-c.x,to.z-c.z)-c.yaw);
    b.view=c.yaw;b.step({x:clamp(-off*2.6,-1,1),y:v<want?1:v>want+2?-1:0,sprint:boost&&Math.abs(off)<.25&&v<want-1});
  }};
}
