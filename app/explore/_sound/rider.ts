import type {Game,Vehicle} from "../../../city/game.ts";
import {specs} from "../../../city/ride.ts";
import {clamp} from "../../../city/spatial.ts";
import {Drive} from "./drive.ts";
import {vary} from "./dsp.ts";
import {voices} from "./grains.ts";
import {motors} from "./motors.ts";
import type {Store} from "./samples.ts";
import {Bed,Mover,type Cast,type Stage} from "./stage.ts";

// What the car says about itself, when it does. Anything it leaves out is worked out from how it moves.
export type Said={rpm?:number;gear?:number;load?:number;slip?:number;surface?:string};
export function read(c:Vehicle):Said{
  const b=c as unknown as Record<string,unknown>,n=(k:string)=>typeof b[k]==="number"&&Number.isFinite(b[k])?b[k] as number:undefined;
  // A propeller and a hull have no gearbox that would know.
  return {rpm:specs[c.model].kind==="plane"?undefined:n("rpm"),gear:n("gear"),load:n("load"),slip:n("slip"),surface:typeof b.surface==="string"?b.surface:undefined};
}
// Hands the recordings an engine is built from to the audio thread, once each.
const sent=new WeakMap<Stage,Set<string>>();
export function start(stage:Stage,store:Store,model:string,into:Mover,lite=false,later=false){
  const done=sent.get(stage)??new Set<string>();sent.set(stage,done);
  const need=[...new Set(voices[model]?.banks.map(b=>b[0])??[])].filter(k=>store.real(k)),ready=need.map(k=>done.has(k)||!!store.layers(k)).every(Boolean);
  // Until they are here your own engine runs on the model alone. Other people's wait.
  if(!stage.ready||(lite||later)&&!ready)return;
  const node=stage.node("port510-motor",into,{id:model,lite}),fresh=need.filter(k=>!done.has(k)&&store.layers(k));
  if(fresh.length){node.port.postMessage(fresh.map(k=>[k,store.layers(k)]));for(const k of fresh){done.add(k);store.drop(k)}}
  return {node,whole:ready};
}
const soft=["sand","grass","gravel","dirt"];
// How loud the tyres are against the engine, how high they cry and how much they hiss in the wet.
const tyre:Record<string,[level:number,pitch:number]>={bus:[1.5,.62],camper:[1.2,.75],van:[1.1,.8],pickup:[1.15,.82],wagon:[1,.88],moto:[.5,1.2],bmx:[.16,1.6],cart:[.3,1.3],coupe:[1.05,1.05],comet:[1,1.02],gold:[1,1.04],buggy:[1.1,.9]};
// Whatever you are sitting in: the engine, the four patches of rubber under it, the water it throws and the metal it drags.
export class Rider {
  stage:Stage;store:Store;engine?:{node:AudioWorkletNode;whole:boolean};motor:Mover;drive=new Drive(motors.hatch);id="";model="";shifts=0;gear=0;slap=0;steady=0;heat=0;gas=0;foot=0;over=0;under="";left?:Vehicle;
  lever=0;roll:Bed;dust:Bed;skid:Bed;cry:Bed;slide:Bed;spray:Bed;hull:Bed;belly:Bed;rub=0;
  constructor(stage:Stage,store:Store){
    this.stage=stage;this.store=store;this.motor=new Mover(stage);const bed=(key:string)=>new Bed(stage,store,key,{seat:true,bus:"engine",single:true,echo:.06});
    [this.roll,this.dust,this.skid,this.cry,this.slide,this.spray,this.hull,this.belly]=["roll","slide","skid","squeal","slide","spray","hull","belly"].map(bed);
  }
  one(key:string,level:number,cast:Cast={}){this.store.soon(key,b=>this.stage.play(b,{bus:"engine",...cast,level:level*vary(.14),rate:(cast.rate??1)*vary(.04)}),.3)}
  update(game:Game,dt:number,now:number,ground:string,rain=0){
    const c=game.riding;if(c&&(c.id!==this.id||c.model!==this.model))this.swap(c);
    // The last thing a driver does is pull the lever up.
    if(!c&&this.id&&specs[this.model].kind==="car"&&this.engine)this.one("brake",.22,{echo:.03});
    if(!c)this.id="";else this.left=c;if(!this.model)return;
    const {stage,drive}=this,sunk=!c&&!!this.left?.sunk,m=motors[this.model]??motors.hatch,s=specs[this.model],speed=c?Math.hypot(c.vx,c.vz):0,seated=!!c,air=seated&&!c.ground,said=c?read(c):{},extra=clamp(c?.turbo??0)*.5;
    // A propeller is heard in how hard it pulls: climbing and gathering speed open it up, and a dive lets it breathe.
    if(c&&s.kind==="plane")this.gas+=(clamp(.22+.5*(c.wing?.throttle??speed/s.top)+.12*speed/s.top+.02*c.vy+.25*(c.wing?.stall??0)*Math.sin(now*31))-this.gas)*(1-Math.exp(-dt/.35));
    drive.step(dt,speed,seated,air&&s.kind!=="plane",s.kind==="plane"&&seated?this.gas:said.load);
    if(seated&&!this.engine?.whole){const next=start(stage,this.store,this.model,this.motor,false,!!this.engine);if(next){if(this.engine)stage.retire(this.engine.node);this.engine=next}}
    if(!this.engine){if(!seated)this.mute();return}
    // A car that knows its own revs gives them as revs, or as a share of all it has.
    const own=said.rpm===undefined||drive.age<.9?undefined:said.rpm<=1.3?m.idle+(m.top-m.idle)*said.rpm:said.rpm,rpm=seated&&own!==undefined?own:drive.rpm,load=Math.max(seated&&said.load!==undefined&&drive.age>.7?said.load:drive.load,extra);
    stage.turn(this.engine.node,{rpm:rpm*(1+.06*extra),load,speed:air?0:speed});
    if(load<.12&&this.foot>.55)this.engine.node.port.postMessage("lift");this.foot+=(load-this.foot)*(1-Math.exp(-dt/.12));
    // A held note tires the ear, so cruising sinks back and any change of pace returns.
    this.steady+=((speed>8&&Math.abs(drive.push)<2.2?1:0)-this.steady)*(1-Math.exp(-dt/(Math.abs(drive.push)<2.2?1.6:.15)));
    this.motor.move(0,0,(c?.wet||sunk?.5:.95)*(1-(s.kind==="plane"?.15:.48)*this.steady),sunk?420:c?.wet&&s.kind!=="boat"?2200:18000,now);
    this.rubber(c,speed,air,said,ground,rain,now);
    if(c)this.effort(c,s.kind,speed,rpm,said,now);
    // Nothing left to hear, so give the audio thread its time back.
    if(!seated&&drive.rpm===0&&drive.age>1.5)this.mute();
  }
  rubber(c:Vehicle|undefined,speed:number,air:boolean,said:Said,ground:string,rain:number,now:number){
    const s=specs[this.model],wheels=!!c&&(s.kind==="car"||s.kind==="bike"),down=wheels&&!air&&!c!.wet&&!c!.sunk,on=said.surface??ground,loose=soft.includes(on),[loud,pitch]=tyre[this.model]??[1,1],v=clamp(speed/38);
    let slip=0;if(down&&speed>3){const side=Math.abs(c!.vx*Math.cos(c!.yaw)-c!.vz*Math.sin(c!.yaw));slip=said.slip!==undefined?clamp(said.slip):clamp(Math.max((side-3)/11,(c!.drift-.25)*1.05,speed>5&&this.drive.push<-16?.4:0))}
    const go=down?clamp(speed/2):0,bite=slip*slip*(3-2*slip);
    this.roll.set(loose?0:go*loud*(.06+.6*v**1.25),2400+9000*v,.09,0,(.62+.62*v)*pitch**.35);
    this.dust.set(loose?go*loud*(.1+.4*v):0,on==="grass"?2100:5200,.1,0,.55+.4*v);
    // On tar a tyre hums before it screams. On the loose stuff it only throws it about, and in the wet it hisses.
    const dry=1-.75*rain;this.skid.set(loose||!down?0:bite*dry*loud*.62,12000,slip>this.over?.03:.12,0,(.82+.22*v)*pitch);
    this.cry.set(loose||!down?0:clamp(slip*1.6-.5)*dry*loud*.36,9000,slip>this.over?.04:.1,0,(.86+.26*v+.08*slip)*pitch);
    this.slide.set(loose&&down?bite*.85:0,9000,.05,0,.8+.4*v);
    if(slip>.34&&this.over<=.34&&!loose&&rain<.4&&speed>7)this.one("chirp",.28*loud,{rate:pitch,echo:.2});this.over+=(slip-this.over)*.35;
    this.spray.set(down?rain*clamp(speed/24)**1.4*.8*(.6+.4*loud):0,13000,.12,0,.8+.3*v);
    this.hull.set(c&&(s.kind==="boat"||c.wet&&s.kind==="plane")&&!air?clamp(speed/s.top)**.8*.75:0,3000+11000*v,.12,0,.75+.45*v);
    // Along a wall, or on its roof, a car is a file.
    const touch=c?.touch??0,near=c&&down&&touch>0&&speed>5&&c.crash<.3;this.rub+=((near?1:0)-this.rub)*(near?.4:.2);this.belly.set(this.rub>.05?this.rub*clamp(speed/26)*.4:0,8000,.05,0,.85+.35*v);
    // Up a kerb, down a kerb, and every plank of the boardwalk.
    if(down&&this.under&&on!==this.under&&speed>4&&["pavement","asphalt"].includes(on)&&["pavement","asphalt"].includes(this.under))for(const [delay,k] of [[0,1],[clamp(2.4/speed,.04,.3),.8]])this.one("tire",(.14+.3*v)*k*loud,{delay,rate:.8*pitch,echo:.05});
    if(down&&on==="wood"&&speed>2&&now>this.slap){this.slap=now+clamp(1.9/speed,.05,.6)*vary(.12);this.one("step-wood",(.12+.3*v)*loud,{rate:.62,cut:2600})}
    if(down)this.under=on;
  }
  swap(c:Vehicle){
    const old=this.engine,s=specs[c.model];this.id=c.id;if(old){this.stage.turn(old.node,{rpm:0,speed:0,load:0});setTimeout(()=>this.stage.retire(old.node),300)}
    this.engine=undefined;this.model=c.model;this.drive=new Drive(motors[c.model]??motors.hatch,{max:s.top*s.boost,power:s.accel});this.shifts=this.gear=0;this.under="";
    // A stolen car is already running. Only a parked one needs its key.
    if(Math.hypot(c.vx,c.vz)>2||s.kind==="plane"){this.drive.on=true;this.drive.age=3;this.drive.rpm=(motors[c.model]??motors.hatch).idle}
    for(const k of ["shift","pop","boost","land:car","tire"])this.store.ask(k,2,1.6);
    for(const k of ["skid","squeal","chirp","car-door","crash","metal","scrape","glass","horn","crash-big"])if(s.kind==="car"||s.kind==="bike")this.store.ask(k,1,k==="crash-big"?4:3);
  }
  effort(c:Vehicle,kind:string,speed:number,rpm:number,said:Said,now:number){
    const {drive}=this,heat=[.3,.65,1].filter(v=>c.charge>=v).length;
    // A slide spits sparks the moment it is worth letting go, then at each step up.
    if(heat>this.heat)this.one("spark",.16+.08*heat,{rate:.8+.2*heat,echo:.1});this.heat=heat;
    if(kind==="car"&&c.held&&c.drift>.3&&this.lever<=.3)this.one("brake",.2,{rate:1.15,echo:.03});this.lever=c.drift;
    const gear=said.gear??drive.shifts;
    if(gear!==(said.gear===undefined?this.shifts:this.gear)){
      const up=gear>(said.gear===undefined?this.shifts:this.gear),quick=voices[this.model]?.pops;this.one("shift",.2,{echo:.04});
      if(quick&&(up&&drive.load>.6||!up&&speed>18&&rpm>2500))this.one("pop",up?.2:.32,{rate:1.12,echo:.3});
      // Air brakes and a turbo that lets go.
      if(up&&["bus","van","camper"].includes(this.model))this.one("boost",.2,{rate:1.7,cut:7000,echo:.1});
    }
    this.shifts=drive.shifts;this.gear=said.gear??0;
    // A hull meets each small wave with its belly.
    if((kind==="boat"||c.wet)&&c.ground&&speed>7&&now>this.slap){
      const v=clamp(speed/specs[c.model].top);this.slap=now+(.62-.34*v)*vary(.45);this.one("splash",(.1+.36*v)*(.4+.6*Math.random()),{rate:.6+.3*Math.random(),pan:Math.random()*.6-.3,cut:7000});
    }
  }
  mute(){this.engine=this.stage.retire(this.engine?.node);this.model=this.id="";for(const b of [this.roll,this.dust,this.skid,this.cry,this.slide,this.spray,this.hull,this.belly])b.set(0)}
}
