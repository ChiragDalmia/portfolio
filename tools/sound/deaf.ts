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
  gain=new Param(1);frequency=new Param();Q=new Param();pan=new Param();positionX=new Param();positionY=new Param();positionZ=new Param();delayTime=new Param();playbackRate=new Param(1);threshold=new Param();knee=new Param();ratio=new Param();attack=new Param();release=new Param();
  into=new Set<Node>();type="";curve?:Float32Array;loop=false;onended?:()=>void;buffer?:Clip;played?:Played;card:Desk;
  constructor(card:Desk){this.card=card}
  connect(n:Node){this.into.add(n);return n}
  disconnect(){this.into.clear()}
  start(at=0,offset=0){this.gain.check(at,offset);if(!this.buffer)throw new Error("nothing to play");this.card.played.push(this.played={at:Math.max(at,this.card.currentTime),offset,buffer:this.buffer,rate:this.playbackRate.value,node:this,stop:Infinity})}
  stop(at=0){if(!this.played)throw new Error("InvalidStateError");this.played.stop=Math.max(at,this.card.currentTime)}
}
export type Clip={key:string;length:number;duration:number;sampleRate:number;numberOfChannels:number;getChannelData(i:number):Float32Array;copyToChannel(d:Named,i:number):void};
type Named=Float32Array&{key?:string};
export type Played={at:number;offset:number;buffer:Clip;rate:number;node:Node;stop:number};
export class Desk {
  currentTime=0;sampleRate=48000;state="running";destination=new Node(this);played:Played[]=[];audioWorklet={addModule:async()=>{}};
  constructor(_?:unknown,__?:unknown,rate?:unknown){if(typeof rate==="number")this.sampleRate=rate}
  make=()=>new Node(this);createGain=this.make;createBiquadFilter=this.make;createStereoPanner=this.make;createDelay=this.make;createConvolver=this.make;createDynamicsCompressor=this.make;createWaveShaper=this.make;createBufferSource=this.make;createMediaElementSource=this.make;
  createPanner(){const n=new Node(this);Object.defineProperty(n,"pan",{value:undefined});delete (n as Partial<Node>).pan;return n}
  // Each clip remembers what it was cut from.
  createBuffer(channels:number,length:number,sampleRate:number):Clip{const sides=Array.from({length:channels},()=>new Float32Array(length)),clip:Clip={key:"",length,duration:length/sampleRate,sampleRate,numberOfChannels:channels,getChannelData:i=>sides[i],copyToChannel:(d,i)=>{if(d.length!==length)throw new RangeError("wrong length");clip.key=d.key??clip.key;sides[i].set(d)}};return clip}
  async decodeAudioData({key,seconds}:{key:string;seconds:number}){
    const clip=this.createBuffer(1,Math.ceil(seconds*this.sampleRate),this.sampleRate),x=clip.getChannelData(0) as Named,cut=x.slice.bind(x);x[Math.round(.05*this.sampleRate)]=.8;x.slice=(a,b)=>Object.assign(cut(a,b),{key});return clip;
  }
  async resume(){this.state="running"}async suspend(){this.state="suspended"}async close(){this.state="closed"}
}
// The parts of a page that are not on the sound card: engines on the audio thread and players for long files.
class Motor extends Node {
  live=true;options:Record<string,unknown>;layers:string[]=[];parameters=new Map(["rpm","load","speed"].map(n=>[n,new Param()]));
  port={postMessage:(m:unknown)=>{if(m==="end")this.live=false;else if(Array.isArray(m))this.layers.push(...m.map(([k])=>k as string))}};
  constructor(card:Desk,_:string,o:{processorOptions:Record<string,unknown>}){super(card);this.options=o.processorOptions;Card.motors.push(this)}
}
class Player {
  paused=true;src="";loop=false;preload="";currentTime=0;readyState=0;error=null;constructor(){Card.players.push(this)}
  addEventListener(_:string,go:()=>void){go()}removeAttribute(){this.src=""}async play(){this.paused=false}pause(){this.paused=true}
}
export const Card={Motor,Player,motors:[] as Motor[],players:[] as Player[]};
// Draws nothing, but hands over sounds of the right length a moment later.
export class Hands {
  static sizes=new Map<string,[number,number]>();onmessage?:(e:{data:Parcel})=>void;gone=false;
  postMessage({key,take,rate,small}:Order){
    const id=key+rate+small;let s=Hands.sizes.get(id);if(!s){const [a,...more]=render(key,take,rate,small);Hands.sizes.set(id,s=[a.length,1+more.length])}
    const [n,ch]=s;queueMicrotask(()=>{if(!this.gone)this.onmessage?.({data:{key,take,sides:Array.from({length:ch},()=>Object.assign(new Float32Array(n),{key}))}})});
  }
  terminate(){this.gone=true}
}
