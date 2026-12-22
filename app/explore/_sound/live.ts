import {Car} from "./car.ts";
import {motors} from "./motors.ts";
import {Tram} from "./tram.ts";

declare const sampleRate:number;
declare class AudioWorkletProcessor{readonly port:MessagePort}
declare function registerProcessor(name:string,type:unknown):void;
type Params=Record<string,Float32Array>;
const dial=(name:string)=>({name,defaultValue:0,minValue:-1,maxValue:20000,automationRate:"k-rate"});

class Engine extends AudioWorkletProcessor {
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
class Train extends AudioWorkletProcessor {
  static parameterDescriptors=["speed","load","curve","wet"].map(dial);
  tram=new Tram(sampleRate,Date.now()%9967);live=true;
  constructor(){super();this.port.onmessage=()=>{this.live=false}}
  process(_:Float32Array[][],outputs:Float32Array[][],p:Params){
    const {tram}=this;
    tram.speed=p.speed[0];tram.load=p.load[0];tram.curve=p.curve[0];tram.wet=p.wet[0];
    tram.run(outputs[0][0]);
    return this.live;
  }
}
registerProcessor("port510-engine",Engine);
registerProcessor("port510-tram",Train);
