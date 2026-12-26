import {clamp} from "../../../city/spatial.ts";
import type {Bank} from "./bank.ts";
import type {Hall} from "./space.ts";

export type Bus="music"|"engine"|"ambience"|"ui";
export const buses:Bus[]=["music","engine","ambience","ui"];
export type Levels=Record<Bus|"volume",number>&{voice?:number};
export type Cast={bus?:Bus;into?:AudioNode;level?:number;pan?:number;rate?:number;delay?:number;cut?:number;echo?:number;hold?:number;soft?:boolean;tape?:number;loop?:number;fade?:number;rank?:number};
type Slot={shape:BiquadFilterNode;out:GainNode;pan:StereoPannerNode;echo:GainNode;live:{source:AudioBufferSourceNode;end:number}[];into?:AudioNode;off?:AudioNode;level:number;until:number};
export const follow=(v:AudioParam,value:number,now:number,ease=.06)=>v.setTargetAtTime(value,now,ease);
// What is left of the music, the world and the engines under a line, and how many decibels the middle of the music gives away.
// For a recording the music sinks. In a chase it stays up and gives away only its middle. A mumble says nothing that the caption does not, so hardly anything moves for it.
// Four is a silence the story asked for. Only a voice is heard in it.
export type Room=0|1|2|3|4;
const room:Record<Room,number[]>={0:[1,1,1,0],1:[.36,.42,.36,0],2:[.64,.42,.36,-7],3:[.72,.75,.75,-2],4:[0,.04,.04,0]};
// Whatever this voice was told to do from then on.
const forget=(s:Slot,at:number)=>{for(const v of [s.out.gain,s.shape.frequency,s.pan.pan,s.echo.gain])v.cancelScheduledValues(at)};

// Buses, room, limiter and a fixed set of reusable voices.
export class Stage {
  audio:AudioContext;small:boolean;
  buses:Record<Bus,GainNode>;main:GainNode;room:BiquadFilterNode;tone:BiquadFilterNode;duck:GainNode;send:GainNode;
  sends:Record<Bus,GainNode>;slots:Slot[];band:Slot[];hall?:Hall;halls=new Map<Hall,GainNode>();ready=false;
  // Speech pushes these three down and nothing else touches them. The voice itself goes round them.
  under:Record<"music"|"world"|"engine",GainNode>;mouth:BiquadFilterNode;voice:GainNode;hushed:Room=0;
  // Music that breathes with the kick drum, and an echo that keeps time. Only the city asks for these.
  swell:GainNode;tape?:{into:GainNode;lags:DelayNode[]};concert?:ConvolverNode;
  constructor(audio:AudioContext,small:boolean){
    this.audio=audio;this.small=small;
    const a=audio,gain=(v=0)=>{const g=a.createGain();g.gain.value=v;return g};
    this.main=gain();this.duck=gain(1);this.send=gain(1);this.voice=gain();this.swell=gain(1);this.under={music:gain(1),world:gain(1),engine:gain(1)};
    // The world and the music can each be heard through a wall.
    [this.room,this.tone]=[0,1].map(()=>{const f=a.createBiquadFilter();f.type="lowpass";f.frequency.value=18000;f.Q.value=.5;return f});
    // The part of the music that a voice needs for itself.
    this.mouth=a.createBiquadFilter();this.mouth.type="peaking";this.mouth.frequency.value=1700;this.mouth.Q.value=.7;this.mouth.gain.value=0;
    this.buses={music:gain(),engine:gain(),ambience:gain(),ui:gain()};
    this.buses.ambience.connect(this.room).connect(this.under.world).connect(this.duck);this.buses.music.connect(this.tone).connect(this.mouth).connect(this.under.music).connect(this.duck);this.swell.connect(this.buses.music);
    this.duck.connect(this.main);this.buses.engine.connect(this.under.engine).connect(this.main);this.buses.ui.connect(this.main);this.voice.connect(this.main);
    // Slow glue, then a fast ceiling, then a curve that cannot pass full scale.
    const glue=a.createDynamicsCompressor(),cap=a.createDynamicsCompressor(),lid=a.createWaveShaper();
    glue.threshold.value=-20;glue.knee.value=18;glue.ratio.value=2.2;glue.attack.value=.02;glue.release.value=.32;
    cap.threshold.value=-7;cap.knee.value=2;cap.ratio.value=20;cap.attack.value=.001;cap.release.value=.09;
    lid.curve=Float32Array.from({length:2049},(_,i)=>{const x=i/1024-1,m=Math.abs(x);return Math.sign(x)*(m<.8?m:.8+.17*Math.tanh((m-.8)/.17))});
    // Each group's echo follows its own volume slider.
    this.sends={music:gain(),engine:gain(),ambience:gain(),ui:gain()};
    for(const bus of buses)this.sends[bus].connect(this.send);
    this.main.connect(glue).connect(cap).connect(lid).connect(a.destination);
    // Music has voices of its own, so it never takes one from the street.
    this.slots=this.voices(small?16:30);this.band=this.voices(small?13:24);
  }
  voices(length:number):Slot[]{
    const a=this.audio;return Array.from({length},()=>{
      const shape=a.createBiquadFilter(),out=a.createGain(),pan=a.createStereoPanner(),echo=a.createGain();
      out.gain.value=echo.gain.value=0;shape.type="lowpass";shape.Q.value=.4;
      shape.connect(out).connect(pan);out.connect(echo);
      return {shape,out,pan,echo,live:[],level:0,until:0};
    });
  }
  adjust(p:Levels){
    const now=this.audio.currentTime;
    for(const bus of buses){follow(this.buses[bus].gain,p[bus],now);follow(this.sends[bus].gain,p[bus],now)}
    follow(this.main.gain,p.volume*1.25,now);follow(this.voice.gain,p.voice??0,now);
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
  // Plays a finished sound. When every voice is taken the quietest gives way, or whatever ranks lowest.
  play(buffer:AudioBuffer|undefined,cast:Cast={}){
    if(!buffer||this.audio.state==="closed")return false;
    const {bus="ambience",level=1,pan=0,rate=1,delay=0,cut=19000,echo=.12,hold,soft,tape,loop,fade,rank=level}=cast,now=this.audio.currentTime,pool=bus==="music"?this.band:this.slots;
    const into=cast.into??(soft&&bus==="music"?this.swell:this.buses[bus]),off=tape&&this.tape?this.tape.into:this.sends[bus];
    // Notes are laid out a little ahead, so a voice that will have finished by then can take the next one too, if it goes to the same place.
    let at=now+delay,slot=pool.find(s=>s.until<=now)??pool.find(s=>s.until<=at&&s.into===into&&s.off===off);
    if(!slot){
      slot=pool.reduce((a,b)=>b.level<a.level?b:a);
      if(slot.level>=rank)return false;
      forget(slot,now);follow(slot.out.gain,0,now,.003);
      for(const {source} of slot.live)source.stop(now+.018);at=Math.max(at,now+.02);
    }
    if(slot.into!==into){slot.pan.disconnect();slot.pan.connect(into);slot.into=into}
    if(slot.off!==off){slot.echo.disconnect();slot.echo.connect(off);slot.off=off}
    const source=this.audio.createBufferSource();
    source.buffer=buffer;source.playbackRate.value=rate;source.connect(slot.shape);
    slot.shape.frequency.setValueAtTime(Math.min(cut,20000),at);slot.out.gain.setValueAtTime(level,at);
    slot.pan.pan.setValueAtTime(clamp(pan,-1,1),at);slot.echo.gain.setValueAtTime(tape&&this.tape?tape:echo,at);
    // A bowed note goes round for as long as somebody holds it.
    if(loop&&hold){source.loop=true;source.loopStart=loop;source.loopEnd=buffer.duration}
    source.start(at);source.onended=()=>source.disconnect();
    slot.level=rank;slot.until=source.loop?Infinity:at+buffer.duration/rate+.01;
    // A finger or a pedal stops the note early.
    const fall=fade??Math.min(.07,.02+(hold??0)*.25);
    if(hold&&at+hold+fall*6<slot.until){slot.out.gain.setTargetAtTime(0,at+hold,fall);source.stop(at+hold+fall*6);slot.until=at+hold+fall*6+.01}
    slot.live=slot.live.filter(o=>o.end>now);slot.live.push({source,end:slot.until});return true;
  }
  // Everything soft sinks under a kick and comes up behind it.
  pump(at:number,{depth,hold,down,up}:{depth:number;hold:number;down:number;up:number}){const {gain}=this.swell;gain.setTargetAtTime(depth,at,down);gain.setTargetAtTime(1,at+hold,up)}
  // The band stops where a new part begins. Nobody holds an old chord over it.
  clip(at:number){for(const s of this.band)if(s.until>at+.12){forget(s,at);s.out.gain.setTargetAtTime(0,at,.03);for(const o of s.live){o.source.stop(at+.2);o.end=at+.21}s.until=at+.21}}
  // Speech is heard over everything. The rest sinks for it, waits a moment in case there is more, and is back within half a second.
  hush(on:Room){
    if(on===this.hushed)return;const now=this.audio.currentTime;this.hushed=on;
    [this.under.music.gain,this.under.world.gain,this.under.engine.gain,this.mouth.gain].forEach((v,i)=>{v.cancelScheduledValues(now);follow(v,room[on][i],on?now:now+.08,on?.07:.13)});
  }
  // What a song needs and a race does not: more players, and an echo a dotted eighth long that crosses from side to side, so tunes keep time with themselves.
  reel(){
    this.band.push(...this.voices(this.small?35:36));
    const a=this.audio,into=a.createGain(),thin=a.createBiquadFilter(),dull=a.createBiquadFilter(),back=a.createGain(),lags=[0,1].map(()=>a.createDelay(1));
    thin.type="highpass";thin.frequency.value=260;dull.type="lowpass";dull.frequency.value=3200;back.gain.value=.38;
    into.connect(lags[0]).connect(lags[1]).connect(thin).connect(dull).connect(back).connect(lags[0]);
    lags.forEach((d,i)=>{const side=a.createStereoPanner(),out=a.createGain();side.pan.value=i?.8:-.8;out.gain.value=.42;d.connect(out).connect(side).connect(this.swell)});this.tape={into,lags};
  }
  tempo(bpm:number){for(const d of this.tape?.lags??[])d.delayTime.setValueAtTime(45/bpm,this.audio.currentTime)}
  // Songs are heard in a hall of their own, wherever you are standing.
  seat(buffer:AudioBuffer){const c=this.concert=this.audio.createConvolver();c.buffer=buffer;this.sends.music.disconnect();this.sends.music.connect(c).connect(this.tone)}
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
    this.hall=kind;next.connect(this.under.world);follow(next.gain,1,now,.3);
    if(old){follow(old.gain,0,now,.3);setTimeout(()=>{if(this.halls.get(this.hall!)!==old)old.disconnect()},1900)}
  }
}
// A looping texture. Two copies run at slightly different speeds, so the
// pair takes many minutes to line up again.
export class Bed {
  stage:Stage;bank:Bank;key:string;shape:BiquadFilterNode;out:GainNode;side:StereoPannerNode;loops:AudioBufferSourceNode[]=[];quiet=0;sides:AudioNode[]=[];
  // `wide` sets the two copies apart, so one channel of sound can still surround you.
  constructor(stage:Stage,bank:Bank,key:string,wide=0){
    this.stage=stage;this.bank=bank;this.key=key;
    this.shape=stage.audio.createBiquadFilter();this.shape.type="lowpass";this.shape.Q.value=.4;this.shape.frequency.value=18000;
    this.out=stage.audio.createGain();this.out.gain.value=0;this.side=stage.audio.createStereoPanner();this.shape.connect(this.out).connect(this.side).connect(stage.buses.ambience);
    if(wide)this.sides=[-wide,wide].map(v=>{const p=stage.audio.createStereoPanner();p.pan.value=v;p.connect(this.shape);return p});
  }
  set(level:number,cut=18000,ease=.4,pan=0){
    const a=this.stage.audio,now=a.currentTime;
    if(level>.0015){
      this.quiet=now;this.bank.ask(this.key,1,1);
      const buffer=this.loops.length?undefined:this.bank.pick(this.key);
      if(buffer)this.loops=[1,.9371].map((rate,i)=>{
        const s=a.createBufferSource();
        s.buffer=buffer;s.loop=true;s.playbackRate.value=rate;s.connect(this.sides[i]??this.shape);s.start(now,Math.random()*buffer.duration);
        return s;
      });
    }else if(this.loops.length&&now-this.quiet>12)this.stop();
    follow(this.out.gain,this.loops.length?level*.72:0,now,ease);follow(this.shape.frequency,Math.min(cut,20000),now,ease);follow(this.side.pan,pan,now,.15);
  }
  stop(){for(const s of this.loops){s.stop();s.disconnect()}this.loops=[];if(this.quiet)this.bank.drop(this.key)}
}
// A sound source that moves. The delay is the time sound takes to arrive, so
// passing by bends the pitch the way it does in the street.
export class Mover {
  wire:DelayNode;shape:BiquadFilterNode;out:GainNode;pan:StereoPannerNode;echo:GainNode;far=0;settled=0;
  constructor(stage:Stage){
    const a=stage.audio;
    this.wire=a.createDelay(.5);this.shape=a.createBiquadFilter();this.shape.type="lowpass";this.shape.Q.value=.4;
    this.out=a.createGain();this.out.gain.value=0;this.pan=a.createStereoPanner();this.echo=a.createGain();this.echo.gain.value=.1;
    this.wire.connect(this.shape).connect(this.out).connect(this.pan).connect(stage.buses.engine);this.out.connect(this.echo).connect(stage.sends.engine);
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
    follow(this.pan.pan,clamp(pan,-1,1),now,.07);follow(this.shape.frequency,Math.min(cut,20000),now,.08);
  }
}
