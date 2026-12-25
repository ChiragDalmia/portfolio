import type {Game,Vehicle} from "../../../city/game.ts";
import {specs} from "../../../city/ride.ts";
import {clamp} from "../../../city/spatial.ts";
import {vary} from "./dsp.ts";
import type {Bank} from "./bank.ts";
import {Drive} from "./drive.ts";
import {motors} from "./motors.ts";
import {Mover,type Stage} from "./stage.ts";

// Loudness of each engine at your own ears, set so none drowns the tune.
const weight:Record<string,number>={racer:.55,buggy:.85,bus:.55,launch:.62,jetski:.6,tug:.8,plane:.8,cart:1.4,bmx:1.5};
// Whatever you are sitting in, and your own body when you are not.
export class Rider {
  stage:Stage;bank:Bank;engine?:AudioWorkletNode;motor:Mover;drive=new Drive(motors.hatch);id="";model="";surface="";shifts=0;slap=0;stroke=0;roll=0;steady=0;heat=0;gas=0;left?:Vehicle;
  constructor(stage:Stage,bank:Bank){this.stage=stage;this.bank=bank;this.motor=new Mover(stage)}
  one(key:string,level:number,cast:Parameters<Stage["play"]>[1]={}){this.bank.soon(key,b=>this.stage.play(b,{bus:"engine",...cast,level:level*vary(.14),rate:(cast.rate??1)*vary(.04)}),.3,3)}
  update(game:Game,dt:number,now:number,ground:string,rain=0){
    const c=game.riding;
    if(c&&(c.id!==this.id||c.model!==this.model))this.swap(c);
    if(!c)this.id="";else this.left=c;
    if(!this.model)return;
    // An engine you swam away from drowns behind you.
    const {stage,drive}=this,sunk=!c&&!!this.left?.sunk,m=motors[this.model],s=specs[this.model],speed=c?Math.hypot(c.vx,c.vz):0,seated=!!c,air=seated&&!c.ground;
    // The engine has to climb the same hill the car does, boost and all.
    const extra=clamp(c?.turbo??0)*.5;
    // A propeller is heard in how hard it pulls: climbing and gathering speed open it up, and a dive lets it breathe.
    if(c&&s.kind==="plane")this.gas+=(clamp(.22+.5*(c.wing?.throttle??speed/s.top)+.12*speed/s.top+.02*c.vy+.25*(c.wing?.stall??0)*Math.sin(now*31))-this.gas)*(1-Math.exp(-dt/.35));
    drive.step(dt,speed,seated,air&&s.kind!=="plane",s.kind==="plane"&&seated?this.gas:undefined);
    if(!this.engine){if(!seated||!stage.ready)return;this.engine=stage.node("port510-engine",this.motor,{id:this.model})}
    let slip=0;
    if(c&&!air&&(s.kind==="car"||s.kind==="bike")&&speed>3){const side=Math.abs(c.vx*Math.cos(c.yaw)-c.vz*Math.sin(c.yaw));slip=clamp(Math.max((side-3)/11,(c.drift-.25)*1.05,speed>5&&drive.push<-16?.35:0))}
    const surface=s.kind==="plane"&&air?"air":c?.wet||s.kind==="boat"?"water":ground;
    if(seated&&surface!==this.surface){this.surface=surface;this.engine.port.postMessage(surface)}
    stage.turn(this.engine,{rpm:drive.rpm*(1+.06*extra),load:Math.max(drive.load,extra),speed:air?0:speed<12?speed:12+(speed-12)*.12,slip,wet:air?0:rain,work:Math.max(drive.load,extra)});
    // A held note tires the ear, so cruising sinks back and any change of pace returns.
    this.steady+=((speed>8&&Math.abs(drive.push)<2.2&&!slip?1:0)-this.steady)*(1-Math.exp(-dt/(Math.abs(drive.push)<2.2?1.6:.15)));
    this.motor.move(0,0,(weight[this.model]??.9)*(1-.34*this.steady)*(1.3+.4*clamp(1-drive.rpm/(m.idle*2.4)))*(c?.wet||sunk?.6:1),sunk?420:c?.wet?2200:18000,now);
    if(c)this.effort(c,s.kind,speed,now);
    // Nothing left to hear, so give the audio thread its time back.
    if(!seated&&drive.rpm===0&&drive.age>1.5)this.mute();
  }
  swap(c:Vehicle){
    const {stage}=this,old=this.engine,s=specs[c.model];this.id=c.id;
    if(old){stage.turn(old,{rpm:0,speed:0,load:0,slip:0});setTimeout(()=>stage.retire(old),300)}
    this.engine=undefined;this.surface="";this.model=c.model;this.drive=new Drive(motors[c.model],{max:s.top*s.boost,power:s.accel});this.shifts=0;
    // A stolen car is already running. Only a parked one needs its key.
    if(Math.hypot(c.vx,c.vz)>2||s.kind==="plane"){this.drive.on=true;this.drive.age=3;this.drive.rpm=motors[c.model].idle}
    for(const k of ["shift","pop","boost","land:car","crash:car","screech"])this.bank.ask(k,2,1.6);
  }
  effort(c:Vehicle,kind:string,speed:number,now:number){
    const {drive}=this;
    // A slide spits sparks the moment it is worth letting go, then at each step up.
    const heat=[.3,.65,1].filter(v=>c.charge>=v).length;
    if(heat>this.heat)this.one("spark",.2+.1*heat,{rate:.8+.2*heat,echo:.1});
    this.heat=heat;
    if(drive.shifts!==this.shifts){
      const up=drive.shifts>this.shifts;this.shifts=drive.shifts;this.one("shift",.34,{echo:.05});
      if(up&&drive.load>.6||!up&&speed>18)this.one("pop",up?.26:.4,{rate:motors[this.model].roar>1.2?1.15:.95,echo:.25});
    }
    // A hull meets each small wave with its belly.
    if((kind==="boat"||c.wet)&&c.ground&&speed>7&&now>this.slap){
      const v=clamp(speed/specs[c.model].top);this.slap=now+(.62-.34*v)*vary(.45);
      this.one(Math.random()<.35?"splash":"break:wet",(.12+.4*v)*(.4+.6*Math.random()),{rate:.7+.3*Math.random(),pan:Math.random()*.6-.3,cut:9000});
    }
  }
  // Arms through water, and a body bouncing down the road.
  body(game:Game,now:number){
    const h=game.hero,v=Math.hypot(h.vx,h.vz);
    if(h.state==="swim"&&v>1&&now>this.stroke){this.stroke=now+(v>6?.4:.62)*vary(.1);this.one(Math.random()<.5?"paddle":"lap",.5,{bus:"ambience",pan:(this.roll=-this.roll||1)*.25,cut:12000})}
    if(h.state==="tumble"&&h.ground&&v>4&&now>this.stroke){this.stroke=now+.21*vary(.3);this.one("land:body",.2+.5*clamp(v/22),{bus:"ambience",rate:1.1})}
  }
  mute(){this.engine=this.stage.retire(this.engine);this.surface="";this.model=this.id=""}
}
