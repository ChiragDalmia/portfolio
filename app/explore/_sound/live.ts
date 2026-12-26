import {Car} from "./car.ts";
import {Engine,type Layer} from "./grains.ts";
import {motors} from "./motors.ts";

declare const sampleRate:number;
declare class AudioWorkletProcessor{readonly port:MessagePort}
declare function registerProcessor(name:string,type:unknown):void;
type Params=Record<string,Float32Array>;
const dial=(name:string)=>({name,defaultValue:0,minValue:-1,maxValue:20000,automationRate:"k-rate"});

class Racer extends AudioWorkletProcessor {
  static parameterDescriptors=["rpm","load","speed","slip","wet","work"].map(dial);
  car:Car;still=0;live=true;
  constructor(o:{processorOptions:{id:string}}){
    super();this.car=new Car(motors[o.processorOptions.id],sampleRate,Date.now()%9973);
    this.port.onmessage=e=>{if(e.data==="end")this.live=false;else this.car.surface=e.data};
  }
  process(_:Float32Array[][],outputs:Float32Array[][],p:Params){
    const {car}=this;
    car.rpm=p.rpm[0];car.load=p.load[0];car.speed=p.speed[0];car.slip=p.slip[0];car.wet=p.wet[0];car.work=p.work[0];
    // Half a second lets every resonance die before the maths stops.
    this.still=car.rpm<4&&car.speed<.05?this.still+1:0;
    if(this.still*128<sampleRate*.5)car.run(outputs[0][0]);
    return this.live;
  }
}
registerProcessor("port510-engine",Racer);

// Every engine on the street shares one copy of the recordings.
const banks=new Map<string,Layer[]>();
class Motor extends AudioWorkletProcessor {
  static parameterDescriptors=["rpm","load","speed"].map(dial);
  make:()=>Engine;engine:Engine;still=0;live=true;
  constructor(o:{processorOptions:{id:string;lite?:boolean}}){
    super();const {id,lite}=o.processorOptions;this.make=()=>new Engine(id,sampleRate,n=>banks.get(n),lite,Date.now()%9973);this.engine=this.make();
    this.port.onmessage=e=>{
      if(e.data==="end")this.live=false;else if(e.data==="lift")this.engine.lift();
      // A recording that arrives late takes over where the model had got to.
      else{for(const [name,l] of e.data as [string,Layer[]][])banks.set(name,l);const old=this.engine,now=this.make();now.s=old.s;this.engine=now}
    };
  }
  process(_:Float32Array[][],outputs:Float32Array[][],p:Params){
    const e=this.engine;e.rpm=p.rpm[0];e.load=p.load[0];e.speed=p.speed[0];
    this.still=e.rpm<4&&e.speed<.05?this.still+1:0;if(this.still*128<sampleRate*.5)e.run(outputs[0][0]);
    return this.live;
  }
}
registerProcessor("port510-motor",Motor);
