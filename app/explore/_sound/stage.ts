import {clamp} from "../../../city/spatial.ts";
import type {Hall} from "./space.ts";

// `engine` is whatever you sit in or touch, `ambience` everything out in the world. Only the second is heard through a car door.
export type Bus="music"|"engine"|"ambience"|"ui";
export const buses:Bus[]=["music","engine","ambience","ui"];
export type Levels=Record<Bus|"volume",number>;
export type Way=[right:number,up:number,front:number];
export type Cast={bus?:Bus;level?:number;pan?:number;way?:Way;rate?:number;delay?:number;cut?:number;echo?:number;rank?:number};
export type Shelf={ask(key:string,want:number,rank?:number):unknown;pick(key:string):AudioBuffer|undefined;soon(key:string,run:(b:AudioBuffer)=>void,patience?:number):void;drop(key:string):void};
type Side=StereoPannerNode|PannerNode;
type Slot={shape:BiquadFilterNode;out:GainNode;pan:Side;echo:GainNode;source?:AudioBufferSourceNode;into?:Bus;level:number;until:number};
export const follow=(v:AudioParam,value:number,now:number,ease=.06)=>v.setTargetAtTime(value,now,ease);
// Two ears for what is close by on a computer, left and right for the rest.
export function side(a:BaseAudioContext,ears:boolean):Side{
  if(!ears)return a.createStereoPanner();
  const p=a.createPanner();p.panningModel="HRTF";p.distanceModel="linear";p.rolloffFactor=0;return p;
}
export function aim(p:Side,pan:number,way:Way|undefined,now:number,ease=0){
  if("pan" in p){if(ease)follow(p.pan,pan,now,ease);else p.pan.setValueAtTime(pan,now);return}
  const [x,y,z]=way??[pan,0,Math.sqrt(Math.max(.05,1-pan*pan))],size=Math.hypot(x,y,z)||1;
  // Never right inside the head, where the side it is on would flip.
  [[p.positionX,x],[p.positionY,y],[p.positionZ,-z]].forEach(([v,n])=>{const to=(n as number)/size*2;if(ease)follow(v as AudioParam,to,now,ease);else (v as AudioParam).setValueAtTime(to,now)});
}
// Buses, rooms, limiter and a fixed set of reusable voices.
export class Stage {
  audio:AudioContext;small:boolean;
  buses:Record<Bus,GainNode>;main:GainNode;seat:GainNode;door:BiquadFilterNode;hush:GainNode;duck:GainNode;send:GainNode;
  sends:Record<Bus,GainNode>;slots:Slot[];close:Slot[]=[];zone?:Hall;halls=new Map<Hall,GainNode>();ready=false;
  constructor(audio:AudioContext,small:boolean,ears=false){
    this.audio=audio;this.small=small;const a=audio,gain=(v=0)=>{const g=a.createGain();g.gain.value=v;return g};
    this.main=gain();this.duck=gain(1);this.send=gain(1);this.hush=gain(1);
    this.door=a.createBiquadFilter();this.door.type="lowpass";this.door.frequency.value=18000;this.door.Q.value=.5;
    this.buses={music:gain(),engine:gain(),ambience:gain(),ui:gain()};
    // The machine he sits in, apart from what happens to it: a crash pushes the engine down for a moment.
    this.seat=gain(1);this.seat.connect(this.buses.engine);
    this.buses.ambience.connect(this.door).connect(this.hush).connect(this.duck);this.buses.music.connect(this.duck);
    this.duck.connect(this.main);this.buses.engine.connect(this.main);this.buses.ui.connect(this.main);
    // Slow glue, then a fast ceiling, then a curve that cannot pass full scale. A browser turns up whatever it compresses, by about eight decibels here, and `adjust` takes that back off.
    const glue=a.createDynamicsCompressor(),cap=a.createDynamicsCompressor(),lid=a.createWaveShaper();
    glue.threshold.value=-16;glue.knee.value=14;glue.ratio.value=2;glue.attack.value=.02;glue.release.value=.32;
    cap.threshold.value=-7;cap.knee.value=2;cap.ratio.value=20;cap.attack.value=.001;cap.release.value=.09;
    lid.curve=Float32Array.from({length:2049},(_,i)=>{const x=i/1024-1,m=Math.abs(x);return Math.sign(x)*(m<.8?m:.8+.17*Math.tanh((m-.8)/.17))});
    // Each group's echo follows its own volume slider.
    this.sends={music:gain(),engine:gain(),ambience:gain(),ui:gain()};for(const bus of buses)this.sends[bus].connect(this.send);
    this.main.connect(glue).connect(cap).connect(lid).connect(a.destination);
    this.slots=this.voices(small?18:30,false);if(ears)this.close=this.voices(8,true);
  }
  voices(length:number,ears:boolean):Slot[]{
    const a=this.audio;return Array.from({length},()=>{
      const shape=a.createBiquadFilter(),out=a.createGain(),pan=side(a,ears),echo=a.createGain();out.gain.value=echo.gain.value=0;shape.type="lowpass";shape.Q.value=.4;
      shape.connect(out).connect(pan);out.connect(echo);return {shape,out,pan,echo,level:0,until:0};
    });
  }
  adjust(p:Levels){
    const now=this.audio.currentTime;
    for(const bus of buses){follow(this.buses[bus].gain,p[bus],now);follow(this.sends[bus].gain,p[bus],now)}
    follow(this.main.gain,p.volume*.64,now);
  }
  async load(url:string){try{await this.audio.audioWorklet.addModule(url);this.ready=this.audio.state!=="closed"}catch{}}
  node(name:string,into:Mover,options?:Record<string,unknown>){
    const n=new AudioWorkletNode(this.audio,name,{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[1],processorOptions:options});n.connect(into.wire);return n;
  }
  // The browser keeps running a processor until it says it has finished.
  retire(node?:AudioWorkletNode){node?.port.postMessage("end");node?.disconnect();return undefined}
  turn(node:AudioWorkletNode,values:Record<string,number>){for(const [name,v] of Object.entries(values)){const p=node.parameters.get(name);if(p)follow(p,v,this.audio.currentTime,.03)}}
  // Plays a finished sound. When every voice is taken the quietest gives way, or whatever ranks lowest.
  play(buffer:AudioBuffer|undefined,cast:Cast={}){
    if(!buffer||this.audio.state==="closed")return false;
    const {bus="ambience",level=1,pan=0,way,rate=1,delay=0,cut=19000,echo=.12,rank=level}=cast,now=this.audio.currentTime;let at=now+delay;
    let slot=way&&this.close.find(s=>s.until<=now)||this.slots.find(s=>s.until<=now);
    if(!slot){
      slot=this.slots.reduce((a,b)=>b.level<a.level?b:a);if(slot.level>=rank)return false;
      for(const v of [slot.out.gain,slot.shape.frequency,slot.echo.gain])v.cancelScheduledValues(now);
      follow(slot.out.gain,0,now,.003);try{slot.source?.stop(now+.018)}catch{}at=Math.max(at,now+.02);
    }
    if(slot.into!==bus){slot.pan.disconnect();slot.pan.connect(this.buses[bus]);slot.echo.disconnect();slot.echo.connect(this.sends[bus]);slot.into=bus}
    const source=this.audio.createBufferSource();source.buffer=buffer;source.playbackRate.value=rate;source.connect(slot.shape);
    slot.shape.frequency.setValueAtTime(Math.min(cut,20000),at);slot.out.gain.setValueAtTime(level,at);aim(slot.pan,clamp(pan,-1,1),way,at);slot.echo.gain.setValueAtTime(echo,at);
    source.start(at);source.onended=()=>source.disconnect();slot.source=source;slot.level=rank;slot.until=at+buffer.duration/rate+.01;return true;
  }
  // Lets something important through, then eases back.
  dip(depth:number,hold:number){const now=this.audio.currentTime,{gain}=this.duck;gain.cancelScheduledValues(now);follow(gain,depth,now,.05);follow(gain,1,now+hold,.35)}
  brace(depth:number,hold:number){const now=this.audio.currentTime,{gain}=this.seat;gain.cancelScheduledValues(now);follow(gain,depth,now,.012);follow(gain,1,now+hold,.22)}
  // What a door, a roof or a mouthful of water leaves of the world outside.
  shut(cut:number,level:number,ease=.12){const now=this.audio.currentTime;follow(this.door.frequency,cut,now,ease);follow(this.hush.gain,level,now,ease)}
  // Loading an echo stalls the page for a moment, so each is loaded once.
  furnish(kind:Hall,buffer:AudioBuffer){
    const node=this.audio.createConvolver(),out=this.audio.createGain();node.buffer=buffer;out.gain.value=0;this.send.connect(node).connect(out);this.halls.set(kind,out);
  }
  // Moves the echo to another kind of place without a seam. Only the old and the new one ever run together.
  space(kind:Hall){
    const next=this.halls.get(kind),old=this.halls.get(this.zone!),now=this.audio.currentTime;if(this.zone===kind||!next)return;
    this.zone=kind;next.connect(this.main);follow(next.gain,1,now,.25);
    if(old){follow(old.gain,0,now,.25);setTimeout(()=>{if(this.halls.get(this.zone!)!==old)old.disconnect()},1700)}
  }
}
// A looping texture. Two copies run at slightly different speeds, so the pair takes many minutes to line up again.
// `wide` sets the two apart, so one channel of sound can still surround you. A `single` one can be sped up, like a tyre.
export class Bed {
  stage:Stage;shelf:Shelf;key:string;shape:BiquadFilterNode;out:GainNode;pan:StereoPannerNode;loops:AudioBufferSourceNode[]=[];quiet=0;sides:AudioNode[]=[];single:boolean;level=0;
  constructor(stage:Stage,shelf:Shelf,key:string,{wide=0,bus="ambience" as Bus,single=false,echo=0,seat=false}={}){
    this.stage=stage;this.shelf=shelf;this.key=key;this.single=single;const a=stage.audio;
    this.shape=a.createBiquadFilter();this.shape.type="lowpass";this.shape.Q.value=.4;this.shape.frequency.value=18000;
    this.out=a.createGain();this.out.gain.value=0;this.pan=a.createStereoPanner();this.shape.connect(this.out).connect(this.pan).connect(seat?stage.seat:stage.buses[bus]);
    if(echo){const e=a.createGain();e.gain.value=echo;this.out.connect(e).connect(stage.sends[bus])}
    if(wide)this.sides=[-wide,wide].map(v=>{const p=a.createStereoPanner();p.pan.value=v;p.connect(this.shape);return p});
  }
  set(level:number,cut=18000,ease=.4,pan=0,rate=1){
    const a=this.stage.audio,now=a.currentTime;this.level=level;
    if(level>.0015){
      this.quiet=now;if(!this.loops.length)this.shelf.ask(this.key,1,1);
      const buffer=this.loops.length?undefined:this.shelf.pick(this.key);
      if(buffer)this.loops=(this.single?[1]:[1,.9371]).map((rate,i)=>{
        const s=a.createBufferSource();s.buffer=buffer;s.loop=true;s.playbackRate.value=rate;s.connect(this.sides[i]??this.shape);s.start(now,Math.random()*buffer.duration);return s;
      });
    }else if(this.loops.length&&now-this.quiet>8)this.stop();
    if(!this.loops.length)return;
    follow(this.out.gain,level*(this.single?1:.72),now,ease);follow(this.shape.frequency,Math.min(cut,20000),now,ease);follow(this.pan.pan,pan,now,.15);
    if(this.single)follow(this.loops[0].playbackRate,rate,now,.08);
  }
  stop(){for(const s of this.loops){s.stop();s.disconnect()}this.loops=[]}
}
// A sound source that moves. The delay is the time sound takes to arrive, so
// passing by bends the pitch the way it does in the street.
export class Mover {
  wire:DelayNode;shape:BiquadFilterNode;out:GainNode;pan:Side;echo:GainNode;far=0;settled=0;
  constructor(stage:Stage,bus?:Bus,ears=false){
    const a=stage.audio;
    this.wire=a.createDelay(1.1);this.shape=a.createBiquadFilter();this.shape.type="lowpass";this.shape.Q.value=.4;
    this.out=a.createGain();this.out.gain.value=0;this.pan=side(a,ears);this.echo=a.createGain();this.echo.gain.value=.1;
    this.wire.connect(this.shape).connect(this.out).connect(this.pan).connect(bus?stage.buses[bus]:stage.seat);this.out.connect(this.echo).connect(stage.sends[bus??"engine"]);
  }
  move(d:number,pan:number,level:number,cut:number,now:number,way?:Way){
    const lag=Math.min(1,d/343);
    if(Math.abs(lag-this.far)>.02){
      // A jump of place is not motion. It goes quiet, moves, and comes back.
      const {gain}=this.out,{delayTime}=this.wire;
      gain.cancelScheduledValues(now);follow(gain,0,now,.004);
      delayTime.cancelScheduledValues(now);delayTime.setValueAtTime(lag,now+.03);
      follow(gain,level,now+.034,.05);this.settled=now+.06;
    }else{follow(this.wire.delayTime,lag,now,.07);if(now>this.settled)follow(this.out.gain,level,now,.07)}
    this.far=lag;aim(this.pan,clamp(pan,-1,1),way,now,.07);follow(this.shape.frequency,Math.min(cut,20000),now,.08);
  }
}
