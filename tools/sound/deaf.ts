import {render} from "../../app/explore/_sound/recipes.ts";
import type {Order,Parcel} from "../../app/explore/_sound/worker.ts";

// A sound card nobody can hear. It keeps time, does what the browser would refuse, and writes down everything it was asked to play.
class Param {
  value:number;constructor(value=0){this.value=value}
  check(v:number,at=0){if(!Number.isFinite(v)||!Number.isFinite(at)||at<0)throw new TypeError("not a number: "+v+" at "+at)}
  setValueAtTime(v:number,at:number){this.check(v,at);this.value=v;return this}
  setTargetAtTime(v:number,at:number,ease:number){this.check(v,at);this.check(ease);this.value=v;return this}
  cancelScheduledValues(at:number){this.check(0,at);return this}
}
class Node {
  gain=new Param(1);frequency=new Param();Q=new Param();pan=new Param();delayTime=new Param();playbackRate=new Param(1);threshold=new Param();knee=new Param();ratio=new Param();attack=new Param();release=new Param();
  into=new Set<Node>();type="";curve?:Float32Array;loop=false;loopStart=0;loopEnd=0;onended?:()=>void;buffer?:Clip;played?:Played;card:Deaf;
  constructor(card:Deaf){this.card=card}
  connect(n:Node){this.into.add(n);return n}
  disconnect(){this.into.clear()}
  start(at=0,offset=0){this.gain.check(at,offset);if(!this.buffer)throw new Error("nothing to play");this.card.played.push(this.played={at:Math.max(at,this.card.currentTime),offset,buffer:this.buffer,rate:this.playbackRate.value,node:this,stop:Infinity})}
  stop(at=0){if(!this.played)throw new Error("InvalidStateError");this.played.stop=Math.max(at,this.card.currentTime)}
}
export type Clip={key:string;length:number;duration:number;sampleRate:number;numberOfChannels:number;sides:Float32Array[];getChannelData(i:number):Float32Array;copyToChannel(d:Float32Array,i:number):void};
export type Played={at:number;offset:number;buffer:Clip;rate:number;node:Node;stop:number};
export class Deaf {
  currentTime=0;sampleRate=48000;state="running";destination=new Node(this);played:Played[]=[];audioWorklet={addModule:async()=>{throw new Error("no worklet here")}};
  make=()=>new Node(this);createGain=this.make;createBiquadFilter=this.make;createStereoPanner=this.make;createDelay=this.make;createConvolver=this.make;createDynamicsCompressor=this.make;createWaveShaper=this.make;createBufferSource=this.make;
  createBuffer(channels:number,length:number,sampleRate:number):Clip{const sides=Array.from({length:channels},()=>new Float32Array(length));return {key:last,length,duration:length/sampleRate,sampleRate,numberOfChannels:channels,sides,getChannelData:i=>sides[i],copyToChannel:(d,i)=>sides[i].set(d)}}
  async decodeAudioData(b:ArrayBuffer){last="recording";return this.createBuffer(2,Math.round(b.byteLength*48),48000)}
  async resume(){this.state="running"}async suspend(){this.state="suspended"}async close(){this.state="closed"}
}
let last="";
// Draws nothing, but hands over sounds of the right length, at once or a while later.
export class Hands {
  static real=false;static drawn:string[]=[];static sizes=new Map<string,[number,number]>();onmessage?:(e:{data:Parcel})=>void;gone=false;
  postMessage({key,take,rate,small}:Order){
    const id=key+rate+small;let s=Hands.sizes.get(id);if(!s){const [a,...more]=render(key,take,rate,small);Hands.sizes.set(id,s=[a.length,1+more.length])}
    Hands.drawn.push(key);const [n,ch]=s;queueMicrotask(()=>{if(this.gone)return;last=key;this.onmessage?.({data:{key,take,sides:Array.from({length:ch},()=>new Float32Array(n))}})});
  }
  terminate(){this.gone=true}
}
