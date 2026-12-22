import type {Simulation} from "../../../city/sim.ts";
import {clamp,distance,local,offset,wrap,type Point} from "../../../city/spatial.ts";
import {shore} from "../../../city/terrain.ts";
import {onLine,ridePosition} from "../../../city/transit.ts";
import {motors} from "./car.ts";
import {Bank} from "./bank.ts";
import {Drive} from "./drive.ts";
import {Bed,follow,Mover,Stage} from "./stage.ts";
import type {Hall} from "./space.ts";

export type Files={render:string;live:string};
type Placed={d:number;pan:number;level:number;cut:number};
const vary=(by:number)=>1+by*(Math.random()*2-1);
const soles:Record<string,string>={kerb:"pavement"};
const hard=["asphalt","kerb","roof","rail"],green=["commons","cedar","summit","isles","ridge"];
const places:Hall[]=["street","open","tunnel"],joints=18,axles=[-7.5,-5.7,-.9,.9,5.7,7.5];

// Reads the simulation and decides what should be heard, from where.
export class Scene {
  stage:Stage;bank:Bank;now=0;gap=.05;
  engine?:AudioWorkletNode;motor:Mover;drive=new Drive(motors.hatch);surface="";
  train?:AudioWorkletNode;rail:Mover;pace=0;tug=0;along=NaN;waiting=true;shut=0;near=false;
  street:Bed;leaves:Bed;roof:Bed;wash:Bed;drops=0;laps=0;foot=1;edge?:Point;look=0;fitted=0;ready=false;
  constructor(stage:Stage,files:Files){
    this.stage=stage;
    this.bank=new Bank(stage.audio,files.render,stage.small);
    this.motor=new Mover(stage);this.rail=new Mover(stage);
    [this.street,this.leaves,this.roof]=["street","leaves","roof"].map(k=>new Bed(stage,this.bank,"rain:"+k));
    this.wash=new Bed(stage,this.bank,"wash");
    void stage.audio.audioWorklet.addModule(files.live).then(()=>{this.ready=stage.audio.state!=="closed"}).catch(()=>{});
  }
  node(name:string,into:Mover){
    const n=new AudioWorkletNode(this.stage.audio,name,{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[1]});
    n.connect(into.wire);return n;
  }
  // The browser keeps running a processor until it says it has finished.
  retire(node?:AudioWorkletNode){node?.port.postMessage("end");node?.disconnect();return undefined}
  turn(node:AudioWorkletNode,values:Record<string,number>){
    for(const [name,v] of Object.entries(values)){const p=node.parameters.get(name);if(p)follow(p,v,this.now,.03)}
  }
  // Loudness, side and dullness of something at `p`. `size` is how far away
  // it stays close to full loudness, in metres.
  place(p:Point,sim:Simulation,size:number,range:number):Placed{
    const d=distance(p,sim.at),q=local(p,{x:sim.at.x,z:sim.at.z,yaw:sim.camera}),behind=clamp(-q.z/(d+3));
    return {d,pan:clamp(-q.x/(4+d*.8),-.92,.92),level:size/(size+d)*clamp((range-d)/(range*.35)),cut:18000/(1+(d/34)**1.3)*(1-.35*behind)};
  }
  step(surface:string,force:number,sim:Simulation,echo=.14){
    const {bank,stage}=this,kind=soles[surface]??surface,run=clamp((Math.abs(sim.at.speed)-2.4)/2.6);
    this.foot*=-1;
    const pan=this.foot*.09,late=Math.random()*.014,push=.74*force**.6*vary(.16)*(1+.25*run),pitch=vary(.045)*(this.foot>0?1.012:.988),cut=7500+Math.random()*11000;
    // Running lands almost flat. Walking rolls from heel to toe.
    const roll=(.088-.066*run)*vary(.18);
    stage.play(bank.pick("heel:"+kind),{level:push,pan,rate:pitch,delay:late,cut,echo});
    stage.play(bank.pick("toe:"+kind),{level:push*(.8+.7*run)*vary(.2),pan:pan*1.3,rate:pitch*vary(.03),delay:late+roll,cut,echo});
    if(Math.random()<.55)stage.play(bank.pick("scuff:"+kind),{level:push*vary(.45),pan,rate:vary(.08),delay:late+(.31-.13*run)*vary(.12),cut,echo});
    if(sim.ground.wet>.2&&(hard.includes(surface)||surface==="path"))stage.play(bank.pick("puddle"),{level:push*clamp(sim.ground.wet)*vary(.4),pan,rate:vary(.12),delay:late+.004,cut:16000,echo});
  }
  gong(sim:Simulation){
    const riding=this.aboard(sim),q=riding?{pan:0,level:.5,cut:9000,d:0}:this.place(onLine(sim.line,sim.tram.s,sim.tram.direction,3.2),sim,16,150);
    for(const [delay,force] of [[0,1],[.17+Math.random()*.07,.82]])this.stage.play(this.bank.pick("gong"),{bus:"ui",level:.42*q.level*force*vary(.12),pan:q.pan,rate:vary(.004),delay:delay+q.d/343,cut:q.cut*vary(.12),echo:.35});
    if(q.level>.05)this.stage.dip(.72,.5);
  }
  aboard(sim:Simulation){return sim.ride?.service===sim.line||sim.at.ride==="tram"}
  update(sim:Simulation,now:number,enclosed:boolean){
    this.gap=clamp(now-this.now,.01,.3);this.now=now;
    this.ahead(sim);this.car(sim);this.tram(sim);this.rain(sim,enclosed);this.harbour(sim,enclosed);
    const kind=sim.at.layer<0?"tunnel":green.includes(sim.region)||shore(sim.at.x,sim.at.z)<4?"open":"street";
    this.furnish(kind);this.stage.space(kind);
  }
  furnish(here:Hall){
    const {bank,stage}=this,kind=[here,...places].find(k=>!stage.halls.has(k));
    if(!kind||this.now<this.fitted)return;
    bank.ask("hall:"+kind,1,.4);
    const buffer=bank.pick("hall:"+kind);
    if(buffer){stage.furnish(kind,buffer);bank.drop("hall:"+kind);this.fitted=this.now+.2}
  }
  // Has the next few surfaces drawn before the foot arrives.
  ahead(sim:Simulation){
    const {at}=sim,{bank}=this,steps=(name:string,rank:number)=>{
      const kind=soles[name]??name;
      bank.ask("heel:"+kind,6,rank);bank.ask("toe:"+kind,6,rank+.1);bank.ask("scuff:"+kind,3,rank+.3);
    };
    if(at.ride||sim.ride)return;
    steps(at.surface,0);
    if(sim.ground.wet>.2)bank.ask("puddle",6,1);
    const turn=this.look++*2.4,reach=3+this.look%7*2.5;
    steps(sim.ground.land.sample(at.x+Math.sin(turn)*reach,at.z+Math.cos(turn)*reach,at.y,at.layer).material,3);
  }
  car(sim:Simulation){
    const {at}=sim,{drive}=this,seated=at.ride==="hatch",speed=Math.abs(at.speed),up=at.y>at.floor+.1;
    drive.step(this.gap,seated?speed:0,seated,up);
    if(!this.engine){
      if(!seated||!this.ready)return;
      this.engine=this.node("port510-engine",this.motor);
    }
    const wheels=seated&&!up,slip=wheels&&speed>1.5?clamp(Math.max(Math.abs(at.slide)-.9,at.drift*2.4,0)*.26):0;
    if(this.surface!==at.surface&&seated){this.surface=at.surface;this.engine.port.postMessage(at.surface)}
    this.turn(this.engine,{rpm:drive.rpm,load:drive.load,speed:wheels?speed:0,slip,wet:sim.ground.wet});
    this.motor.move(0,0,1.25+.8*clamp(1-drive.rpm/2000),18000,this.now);
    // Nothing left to hear, so give the audio thread its time back.
    if(!seated&&drive.rpm===0&&drive.age>1.5){this.engine=this.retire(this.engine);this.surface=""}
  }
  tram(sim:Simulation){
    const {bank,stage,now}=this,riding=this.aboard(sim),own=sim.at.ride==="tram",t=sim.tram,path=sim.line.path;
    const s=own?sim.at.along:riding&&sim.ride?ridePosition(sim.ride):t.s;
    const middle=riding?sim.at:onLine(sim.line,t.s,t.direction,2),q=this.place(middle,sim,riding?1e4:9,riding?1e5:130);
    if(q.level<.004){
      if(this.train)this.train=this.retire(this.train);
      this.along=NaN;this.near=false;return;
    }
    if(!this.near){this.near=true;for(const k of ["joint","gong","air","open","close"])bank.ask(k,k==="joint"?8:2,2)}
    if(!this.train&&this.ready)this.train=this.node("port510-tram",this.rail);
    const moved=Math.abs(wrap((s-this.along)*Math.PI*2/path.total)*path.total/Math.PI/2);
    const pace=riding?Math.abs(sim.at.speed):Number.isNaN(this.along)||moved>6?this.pace:moved/this.gap;
    const before=this.pace;
    this.along=s;this.pace+=(Math.min(pace,22)-this.pace)*.3;this.tug+=(clamp((this.pace-before)/this.gap*.9,-1,1)-this.tug)*.09;
    const direction=own?Math.sign(sim.at.speed)||1:riding&&sim.ride?sim.ride.direction:t.direction;
    const bend=Math.abs(wrap(path.on(s+4).yaw-path.on(s-4).yaw))/8,curve=clamp((bend-.012)*28);
    if(this.train)this.turn(this.train,{speed:this.pace,load:this.pace<.1?0:clamp(this.tug+.12,-1,1),curve,wet:sim.ground.wet});
    const inside=riding&&!own;
    this.rail.move(q.d,q.pan,(riding?1.5:q.level*3.8),inside?2600:q.cut,now);
    // Wheels cross the rail joints in the next stretch of time.
    const run=this.pace*this.gap;
    if(this.pace>.4&&run<4)for(const axle of axles){
      const from=s+axle*direction,to=from+run*direction,first=direction>0?Math.floor(from/joints)+1:Math.ceil(from/joints)-1;
      if((first*joints-to)*direction>0)continue;
      const w=riding?{d:0,pan:-axle*.02,level:.5,cut:inside?2400:9000}:this.place(offset(middle,middle.yaw,0,axle),sim,8,70);
      stage.play(bank.pick("joint"),{bus:"engine",level:w.level*.64*clamp(this.pace/9,.12,1)*vary(.3),pan:w.pan,rate:vary(.07),delay:Math.abs(first*joints-from)/this.pace+w.d/343,cut:w.cut*vary(.2),echo:.16});
    }
    const stopped=this.pace<.25,say=(key:string,level:number,delay=0)=>stage.play(bank.pick(key),{bus:"engine",level:level*(riding?.5:q.level)*vary(.15),pan:q.pan,rate:vary(.04),delay:delay+q.d/343,cut:inside?6500:q.cut,echo:.16});
    if(stopped!==this.waiting){
      this.waiting=stopped;
      if(stopped){say("air",.5,.12);if(!own){say("open",.5,.9);this.shut=sim.elapsed+3.55}}
    }
    if(this.shut&&sim.elapsed>this.shut){this.shut=0;if(stopped)say("close",.55)}
  }
  rain(sim:Simulation,enclosed:boolean){
    const force=sim.intensity("rain"),{stage,bank,now}=this,soft=["grass","path","sand"].includes(sim.at.surface)?1:0,cut=enclosed?1500:15000;
    const level=force**.8*(sim.at.layer<0?.12:1);
    this.street.set(level*(enclosed?1:2.3-1.4*soft),cut);this.leaves.set(level*soft*(enclosed?.8:4),cut);this.roof.set(enclosed?level*.8:0,9000);
    if(level<.1||now<this.drops)return;
    // Single drops close by, never on a beat.
    this.drops=now-Math.log(1-Math.random())*(stage.small?.2:.085)/level;
    const under=enclosed?"roof":soft?"leaves":"street";
    bank.ask("drop:"+under,16,2);
    stage.play(bank.pick("drop:"+under),{level:level*(enclosed?.9:.8)*Math.random()**1.6,pan:Math.random()*1.7-.85,rate:vary(.22),delay:Math.random()*.05,cut:enclosed?6000:16000,echo:.03});
  }
  harbour(sim:Simulation,enclosed:boolean){
    const {at}=sim,{stage,bank,now}=this,land=shore(at.x,at.z),afloat=land<0,d=Math.abs(land),close=afloat?1:clamp(1-d/110)**1.5;
    this.wash.set(clamp((110-d)/50)/(1+(afloat?0:d/16))*.55*(enclosed?.5:1),enclosed?1600:afloat?14000:14000/(1+d/26),.5);
    if(close<.25)return;
    bank.ask("lap",5,2);
    if(now<this.laps)return;
    this.laps=now+.7-Math.log(1-Math.random())*1.5;
    // Walk down the slope of the shore to the nearest edge.
    const e=5,gx=(shore(at.x+e,at.z)-shore(at.x-e,at.z))/(2*e),gz=(shore(at.x,at.z+e)-shore(at.x,at.z-e))/(2*e),steep=Math.hypot(gx,gz)||1;
    const away=afloat?2:d+.5,facing=Math.atan2(-gx/steep,-gz/steep)+(afloat?Math.random()*6.28:0),along=(Math.random()*2-1)*(6+away*.6);
    const p=offset(at,facing,along,away),q=this.place(p,sim,7,70),drop=clamp(at.y-.4,0,8);
    if(q.level>.02)stage.play(bank.pick("lap"),{level:q.level*.7*vary(.35)*(enclosed?.4:1),pan:q.pan,rate:vary(.13),delay:Math.random()*.3,cut:Math.min(q.cut,enclosed?1800:18000)/(1+drop*.12),echo:.08});
  }
  dispose(){this.retire(this.engine);this.retire(this.train);this.bank.dispose()}
}
