import {clamp} from "../../../city/spatial";
import type {Frame} from "../grand-prix/drive";
import type {Bank} from "./bank";
import {once} from "./cues";
import {Drive} from "./drive";
import {motors,passing} from "./motors";
import {Bed,follow,Mover,type Stage} from "./stage";

const top=88,ribs=7,grass=7.65;
// The car you race, the one nearest to you, and the air between them.
export class Race {
  stage:Stage;bank:Bank;drive=new Drive(motors.racer,{max:top,power:13});motor:Mover;other:Mover;wind:Bed;
  engine?:AudioWorkletNode;rival?:AudioBufferSourceNode;last=0;tick=0;surface="";shifts=0;hit=0;boost=false;gone=false;
  constructor(stage:Stage,bank:Bank){
    this.stage=stage;this.bank=bank;this.motor=new Mover(stage);this.other=new Mover(stage);this.wind=new Bed(stage,bank,"wind");
    for(const key of ["shift","pop","crash:car","boost"])bank.ask(key,key==="pop"?5:3,1);
  }
  update({cars,impact,boosting}:Frame){
    const {stage,bank,drive}=this,now=stage.audio.currentTime,gap=now-this.last;
    if(this.gone||gap<.016)return;
    this.last=now;
    const {speed,throttle,slip,x,brake,s}=cars[0],wide=Math.abs(x),surface=wide>grass?"grass":wide>ribs?"strip":"asphalt",dt=Math.min(gap,.1);
    drive.step(dt,speed,true,false,brake>.1?0:throttle);
    // The lights are out, so the car never needs its starter.
    if(drive.age<2.5)drive.age=2.5;
    if(!this.engine&&stage.ready)this.engine=stage.node("port510-engine",this.motor,{id:"racer"});
    if(this.engine){
      if(surface!==this.surface){this.surface=surface;this.engine.port.postMessage(surface)}
      stage.turn(this.engine,{rpm:drive.rpm,load:drive.load,speed,slip:clamp(slip*1.1+(brake>.9?.12:0)),wet:0,work:+boosting});
    }
    this.motor.move(0,0,.52,18000,now);
    if(drive.shifts!==this.shifts){
      const up=drive.shifts>this.shifts;
      this.shifts=drive.shifts;once(stage,bank,"shift",{bus:"engine",level:.4,echo:.05});
      if(!up||throttle>.8)once(stage,bank,"pop",{bus:"engine",level:up?.32:.5,rate:1.2,echo:.25});
    }
    if(impact>this.hit+.05)once(stage,bank,"crash:car",{bus:"engine",level:.9,echo:.3});
    if(boosting&&!this.boost)once(stage,bank,"boost",{bus:"engine",level:.6});
    this.hit=impact;this.boost=boosting;
    if(now<this.tick)return;
    this.tick=now+.045;
    this.wind.set((speed/80)**2*.85,900+speed*55,.12);
    const near=cars.slice(1).reduce<Frame["cars"][number]|undefined>((a,c)=>!a||Math.abs(c.s-s)<Math.abs(a.s-s)?c:a,undefined);
    if(!near)return;
    if(!this.rival){
      bank.ask("pass:racer",1,.6);
      const buffer=bank.pick("pass:racer");
      if(!buffer)return;
      this.rival=stage.audio.createBufferSource();this.rival.buffer=buffer;this.rival.loop=true;
      this.rival.connect(this.other.wire);this.rival.start(now,Math.random());
    }
    const ahead=near.s-s,d=Math.hypot(ahead,near.x-x);
    follow(this.rival.playbackRate,clamp(Math.sqrt(near.speed/passing.racer.pace),.5,1.4),now,.08);
    this.other.move(d,(near.x-x)/(2.5+Math.abs(ahead)*.25),7/(7+d)*.42*clamp(near.speed/8)*clamp((190-d)/60),18000/(1+(d/45)**1.3)*(ahead<0?.7:1),now);
  }
  mute(){
    const now=this.stage.audio.currentTime;
    for(const m of [this.motor,this.other])follow(m.out.gain,0,now,.03);
    this.wind.set(0,900,.05);
  }
  dispose(){
    this.gone=true;this.mute();
    setTimeout(()=>{this.stage.retire(this.engine);this.rival?.stop();this.wind.stop()},220);
  }
}
