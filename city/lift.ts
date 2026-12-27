import type { Command } from "./game.ts";
import { up } from "./rooms.ts";
import { clamp } from "./spatial.ts";
import { rides,type Spot,type Town } from "./town.ts";

export const floors=28;
const ease=(t:number)=>{const k=clamp(t);return k*k*(3-2*k)};
// The lift in the Crown Tower: a small room that shuts, counts the floors and opens somewhere else. He may walk about and look round all the while.
export class Lift {
  town:Town;up:boolean;time=0;
  constructor(town:Town,up:boolean){this.town=town;this.up=up}
  // How far the doors are shut, which floor it passes, and whether it is under way.
  get shut(){return ease(this.time-.5)-ease(this.time-6.3)}
  get high(){const k=ease((this.time-1.6)/4.4);return this.up?k:1-k}
  get floor(){return Math.round(1+(floors-1)*this.high)}
  get moving(){return this.time>1.6&&this.time<6}
  step(dt:number,cmd:Command){
    const g=this.town.game,was=this.time,at=(t:number)=>was<t&&this.time>=t;this.time+=dt;if(at(.5)||at(6.3))g.emit("start",g.hero,.4,"slide");if(at(6.1))g.emit("start",g.hero,.5,"lift");const r=this.town.room!,h=g.hero,p=r.local(h);r.hum=this.moving?1:.2;
    // The doors stand open at the end of it, and walking through them is enough.
    if(this.time>7&&p.z<.7&&Math.abs(p.x)<1&&Math.hypot(cmd.x,cmd.y)>.2&&Math.cos(h.yaw-r.yaw)<-.5)this.spots()[0].go();
  }
  spots():Spot[]{const {town:t}=this;return this.time<7?[]:[{...t.room!.at(0,1.5),r:4,text:this.up?"Step out onto the roof":"Step out into the lobby",go:()=>{
    if(this.up){const s=t.plan.spots.lift;t.exit({x:s.x,z:s.z,y:s.y,yaw:s.yaw});return}
    t.empty();t.enter(home(t));t.stand("lift");
  }}]}
}
const home=(t:Town)=>t.doors.find(d=>d.kind==="crown")!;
// Its door is the one on the roof, whichever way it goes, so that he walks out of it there and turns round only once.
rides.take=(t,way)=>{const s=t.plan.spots.lift;if(t.room)t.empty();t.enter({...home(t),x:s.x,z:s.z,y:s.y},"lift");Object.assign(t.game.hero,t.room!.at(0,2),{y:up,yaw:t.room!.yaw+Math.PI});t.lift=new Lift(t,way)};
