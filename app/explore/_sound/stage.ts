import {clamp} from "../../../city/spatial.ts";
import type {Bank} from "./bank.ts";
import type {Hall} from "./space.ts";

export type Bus="music"|"engine"|"ambience"|"ui";
export const buses:Bus[]=["music","engine","ambience","ui"];
export type Levels=Record<Bus|"volume",number>;
export type Cast={bus?:Bus;level?:number;pan?:number;rate?:number;delay?:number;cut?:number;echo?:number;hold?:number};
type Slot={shape:BiquadFilterNode;out:GainNode;pan:StereoPannerNode;echo:GainNode;source?:AudioBufferSourceNode;bus?:Bus;level:number;until:number};
export const follow=(v:AudioParam,value:number,now:number,ease=.06)=>v.setTargetAtTime(value,now,ease);

// Buses, room, limiter and a fixed set of reusable voices.
export class Stage {
  audio:AudioContext;small:boolean;
  buses:Record<Bus,GainNode>;main:GainNode;room:BiquadFilterNode;tone:BiquadFilterNode;duck:GainNode;send:GainNode;
  sends:Record<Bus,GainNode>;slots:Slot[];band:Slot[];hall?:Hall;halls=new Map<Hall,GainNode>();ready=false;
  constructor(audio:AudioContext,small:boolean){
    this.audio=audio;this.small=small;
    const a=audio,gain=(v=0)=>{const g=a.createGain();g.gain.value=v;return g};
    this.main=gain();this.duck=gain(1);this.send=gain(1);
    // The world and the music can each be heard through a wall.
    [this.room,this.tone]=[0,1].map(()=>{const f=a.createBiquadFilter();f.type="lowpass";f.frequency.value=18000;f.Q.value=.5;return f});
    this.buses={music:gain(),engine:gain(),ambience:gain(),ui:gain()};
    this.buses.ambience.connect(this.room).connect(this.duck);this.buses.music.connect(this.tone).connect(this.duck);
    this.duck.connect(this.main);this.buses.engine.connect(this.main);this.buses.ui.connect(this.main);
    // Slow glue, then a fast ceiling, then a curve that cannot pass full scale.
    const glue=a.createDynamicsCompressor(),cap=a.createDynamicsCompressor(),lid=a.createWaveShaper();
    glue.threshold.value=-20;glue.knee.value=18;glue.ratio.value=2.2;glue.attack.value=.02;glue.release.value=.32;
    cap.threshold.value=-7;cap.knee.value=2;cap.ratio.value=20;cap.attack.value=.001;cap.release.value=.09;
    lid.curve=Float32Array.from({length:2049},(_,i)=>{const x=i/1024-1,m=Math.abs(x);return Math.sign(x)*(m<.8?m:.8+.17*Math.tanh((m-.8)/.17))});
    // Each group's echo follows its own volume slider.
    this.sends={music:gain(),engine:gain(),ambience:gain(),ui:gain()};
    for(const bus of buses)this.sends[bus].connect(this.send);
    this.main.connect(glue).connect(cap).connect(lid).connect(a.destination);
    const voices=(length:number)=>Array.from({length},()=>{
      const shape=a.createBiquadFilter(),out=gain(),pan=a.createStereoPanner(),echo=gain();
      shape.type="lowpass";shape.Q.value=.4;
      shape.connect(out).connect(pan);out.connect(echo);
      return {shape,out,pan,echo,level:0,until:0};
    });
    // Music has voices of its own, so it never takes one from the street.
    this.slots=voices(small?16:30);this.band=voices(small?13:24);
  }
  adjust(p:Levels,silent:boolean){
    const now=this.audio.currentTime;
    for(const bus of buses){follow(this.buses[bus].gain,p[bus],now);follow(this.sends[bus].gain,p[bus],now)}
    follow(this.main.gain,silent?0:p.volume*1.25,now);
  }
  async load(url:string){
    try{await this.audio.audioWorklet.addModule(url);this.ready=this.audio.state!=="closed"}catch{}
  }
  node(name:string,into:Mover,options?:Record<string,string>){
    const n=new AudioWorkletNode(this.audio,name,{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[1],processorOptions:options});
    n.connect(into.wire);return n;
  }
  // The browser keeps running a processor until it says it has finished.
  retire(node?:AudioWorkletNode){node?.port.postMessage("end");node?.disconnect();return undefined}
  turn(node:AudioWorkletNode,values:Record<string,number>){
    for(const [name,v] of Object.entries(values)){const p=node.parameters.get(name);if(p)follow(p,v,this.audio.currentTime,.03)}
  }
  // Plays a finished sound. When every voice is taken the quietest gives way.
  play(buffer:AudioBuffer|undefined,cast:Cast={}){
    if(!buffer||this.audio.state==="closed")return false;
    const {bus="ambience",level=1,pan=0,rate=1,delay=0,cut=19000,echo=.12,hold}=cast,now=this.audio.currentTime,pool=bus==="music"?this.band:this.slots;
    let at=now+delay,slot=pool.find(s=>s.until<=now);
    if(!slot){
      slot=pool.reduce((a,b)=>b.level<a.level?b:a);
      if(slot.level>=level)return false;
      slot.out.gain.cancelScheduledValues(now);follow(slot.out.gain,0,now,.003);
      slot.source?.stop(now+.018);at=Math.max(at,now+.02);
    }
    if(slot.bus!==bus){slot.pan.disconnect();slot.pan.connect(this.buses[bus]);slot.echo.disconnect();slot.echo.connect(this.sends[bus]);slot.bus=bus}
    const source=this.audio.createBufferSource();
    source.buffer=buffer;source.playbackRate.value=rate;source.connect(slot.shape);
    slot.shape.frequency.setValueAtTime(cut,at);slot.out.gain.setValueAtTime(level,at);
    slot.pan.pan.setValueAtTime(clamp(pan,-1,1),at);slot.echo.gain.setValueAtTime(echo,at);
    source.start(at);source.onended=()=>source.disconnect();
    slot.source=source;slot.level=level;slot.until=at+buffer.duration/rate+.01;
    // A finger or a pedal stops the note early.
    const fall=Math.min(.07,.02+(hold??0)*.25);
    if(hold&&at+hold+fall*6<slot.until){slot.out.gain.setTargetAtTime(0,at+hold,fall);source.stop(at+hold+fall*6);slot.until=at+hold+fall*6+.01}
    return true;
  }
  // Lets something important through, then eases back.
  dip(depth:number,hold:number){
    const now=this.audio.currentTime;
    this.duck.gain.cancelScheduledValues(now);
    follow(this.duck.gain,depth,now,.05);follow(this.duck.gain,1,now+hold,.35);
  }
  // Loading an echo stalls the page for a moment, so each is loaded once.
  furnish(kind:Hall,buffer:AudioBuffer){
    const node=this.audio.createConvolver(),out=this.audio.createGain();
    node.buffer=buffer;out.gain.value=0;this.send.connect(node).connect(out);this.halls.set(kind,out);
  }
  // Moves the echo to another kind of place without a seam.
  space(kind:Hall){
    const next=this.halls.get(kind),old=this.halls.get(this.hall!),now=this.audio.currentTime;
    if(this.hall===kind||!next)return;
    this.hall=kind;next.connect(this.duck);follow(next.gain,1,now,.3);
    if(old){follow(old.gain,0,now,.3);setTimeout(()=>{if(this.halls.get(this.hall!)!==old)old.disconnect()},1900)}
  }
  halt(){for(const s of [...this.slots,...this.band]){try{s.source?.stop()}catch{}s.until=0;s.level=0}}
}
// A looping texture. Two copies run at slightly different speeds, so the
// pair takes many minutes to line up again.
export class Bed {
  stage:Stage;bank:Bank;key:string;shape:BiquadFilterNode;out:GainNode;side:StereoPannerNode;loops:AudioBufferSourceNode[]=[];quiet=0;bus:Bus;
  constructor(stage:Stage,bank:Bank,key:string,bus:Bus="ambience"){
    this.stage=stage;this.bank=bank;this.key=key;this.bus=bus;
    this.shape=stage.audio.createBiquadFilter();this.shape.type="lowpass";this.shape.Q.value=.4;this.shape.frequency.value=18000;
    this.out=stage.audio.createGain();this.out.gain.value=0;this.side=stage.audio.createStereoPanner();this.shape.connect(this.out).connect(this.side).connect(stage.buses[bus]);
  }
  set(level:number,cut=18000,ease=.4,pan=0){
    const a=this.stage.audio,now=a.currentTime;
    if(level>.0015){
      this.quiet=now;this.bank.ask(this.key,1,1);
      const buffer=this.loops.length?undefined:this.bank.pick(this.key);
      if(buffer)this.loops=[1,.9371].map(rate=>{
        const s=a.createBufferSource();
        s.buffer=buffer;s.loop=true;s.playbackRate.value=rate;s.connect(this.shape);s.start(now,Math.random()*buffer.duration);
        return s;
      });
    }else if(this.loops.length&&now-this.quiet>12)this.stop();
    follow(this.out.gain,this.loops.length?level*.72:0,now,ease);follow(this.shape.frequency,cut,now,ease);follow(this.side.pan,pan,now,.15);
  }
  stop(){for(const s of this.loops){s.stop();s.disconnect()}this.loops=[];if(this.quiet)this.bank.drop(this.key)}
}
// A sound source that moves. The delay is the time sound takes to arrive, so
// passing by bends the pitch the way it does in the street.
export class Mover {
  wire:DelayNode;shape:BiquadFilterNode;out:GainNode;pan:StereoPannerNode;echo:GainNode;far=0;settled=0;
  constructor(stage:Stage,bus:Bus="engine"){
    const a=stage.audio;
    this.wire=a.createDelay(.5);this.shape=a.createBiquadFilter();this.shape.type="lowpass";this.shape.Q.value=.4;
    this.out=a.createGain();this.out.gain.value=0;this.pan=a.createStereoPanner();this.echo=a.createGain();this.echo.gain.value=.1;
    this.wire.connect(this.shape).connect(this.out).connect(this.pan).connect(stage.buses[bus]);this.out.connect(this.echo).connect(stage.sends[bus]);
  }
  move(d:number,pan:number,level:number,cut:number,now:number){
    const lag=Math.min(.45,d/343);
    if(Math.abs(lag-this.far)>.02){
      // A jump of place is not motion. It goes quiet, moves, and comes back.
      const {gain}=this.out,{delayTime}=this.wire;
      gain.cancelScheduledValues(now);follow(gain,0,now,.004);
      delayTime.cancelScheduledValues(now);delayTime.setValueAtTime(lag,now+.03);
      follow(gain,level,now+.034,.05);this.settled=now+.06;
    }else{follow(this.wire.delayTime,lag,now,.07);if(now>this.settled)follow(this.out.gain,level,now,.07)}
    this.far=lag;
    follow(this.pan.pan,clamp(pan,-1,1),now,.07);follow(this.shape.frequency,cut,now,.08);
  }
}
