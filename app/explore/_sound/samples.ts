import {address,type Recording} from "../../../city/transport.ts";
import type {Bank} from "./bank.ts";
import type {Layer} from "./grains.ts";

type Tray={cuts:AudioBuffer[];layers?:Layer[];last:number;used:number;bytes:number};
type Wait={run:(buffer:AudioBuffer)=>void;until:number};
// Real recordings and drawn sounds behind one door. A recording is fetched when something nearby first needs it, and put away when nothing has for a while.
export class Store {
  audio:AudioContext;list:Record<string,Recording>;bank:Bank;rate:number;limit:number;
  trays=new Map<string,Tray>();queue=new Map<string,number>();waits=new Map<string,Wait[]>();going=new Set<string>();tries=new Map<string,number>();bytes=0;held=false;
  constructor(audio:AudioContext,bank:Bank,list:Record<string,Recording>,small:boolean){
    this.audio=audio;this.bank=bank;this.list=list;
    // Half the treble nobody hears on a phone is half the memory.
    this.rate=small?32000:audio.sampleRate;this.limit=(small?36:110)*2**20;
  }
  real(key:string){return Object.hasOwn(this.list,key)}
  ask(key:string,want=1,rank=2){
    if(!this.real(key)){this.bank.ask(key,want,rank);return}
    const t=this.trays.get(key);if(t){t.used=this.audio.currentTime;return}
    if(this.going.has(key)||(this.tries.get(key)??0)>2)return;
    if(rank<(this.queue.get(key)??Infinity)){this.queue.set(key,rank);this.next()}
  }
  // One of the takes, never the same one twice running. "horn#2" asks for one of them by number.
  pick(key:string):AudioBuffer|undefined{
    const [name,one]=key.split("#");if(!this.real(name))return this.bank.pick(key);
    const t=this.trays.get(name),n=t?.cuts.length;if(!t||!n)return;
    let i=one?Number(one)%n:Math.floor(Math.random()*n);if(!one&&i===t.last&&n>1)i=(i+1+Math.floor(Math.random()*(n-1)))%n;
    t.last=i;t.used=this.audio.currentTime;return t.cuts[i];
  }
  // Plays in this very frame if it is here, or as soon as it is, unless that is too late to belong to anything.
  soon(key:string,run:Wait["run"],patience=.3){
    const name=key.split("#")[0];if(!this.real(name)){this.bank.soon(key,run,patience);return}
    this.ask(name,1,-1);const b=this.pick(key);if(b){run(b);return}
    const list=this.waits.get(key)??[];list.push({run,until:performance.now()+patience*1000});this.waits.set(key,list.slice(-3));
  }
  // The cycles of an engine, for the audio thread to take apart.
  layers(key:string){this.ask(key,1,0);const t=this.trays.get(key);if(t)t.used=this.audio.currentTime;return t?.layers}
  next(){
    while(!this.held&&this.going.size<3&&this.queue.size){
      let key="",best=Infinity;for(const [k,rank] of this.queue)if(rank<best){best=rank;key=k}
      this.queue.delete(key);this.going.add(key);
      void this.load(key).catch(()=>{this.tries.set(key,(this.tries.get(key)??0)+1)}).finally(()=>{this.going.delete(key);this.next()});
    }
  }
  async load(key:string){
    const [file,,kind,cuts]=this.list[key],answer=await fetch(address(file));if(!answer.ok)throw new Error("No recording");
    const whole=await new OfflineAudioContext(1,1,this.rate).decodeAudioData(await answer.arrayBuffer());if(this.audio.state==="closed")return;
    const x=whole.getChannelData(0),from=start(x,this.rate),t:Tray={cuts:[],last:-1,used:this.audio.currentTime,bytes:0};
    const take=(c:number[])=>x.slice(from+Math.round(c[0]*this.rate),from+Math.round((c[0]+c[1])*this.rate));
    if(kind==="bank")t.layers=cuts.map(c=>{const data=steady(take(c),this.rate);t.bytes+=data.length*4;return {data,period:this.rate/c[2],cycle:c[3],load:c[4]}});
    else for(const c of cuts){const data=take(c),b=this.audio.createBuffer(1,data.length,this.rate);b.copyToChannel(data,0);t.cuts.push(b);t.bytes+=data.length*4}
    this.trays.set(key,t);this.bytes+=t.bytes;this.trim();
    for(const [k,list] of this.waits)if(k.split("#")[0]===key){this.waits.delete(k);for(const w of list)if(performance.now()<w.until){const b=this.pick(k);if(b)w.run(b)}}
  }
  // Whatever nobody has needed for longest goes first. A buffer that is still playing lives on until it ends.
  trim(){
    if(this.bytes<this.limit)return;const now=this.audio.currentTime;
    for(const [key,t] of [...this.trays].sort((a,b)=>a[1].used-b[1].used)){if(this.bytes<this.limit*.8||now-t.used<5)break;this.drop(key)}
  }
  drop(key:string){if(!this.real(key)){this.bank.drop(key);return}const t=this.trays.get(key);if(t){this.bytes-=t.bytes;this.trays.delete(key)}}
  hold(on:boolean){this.held=on;this.bank.hold(on);if(!on)this.next()}
  dispose(){this.held=true;this.trays.clear();this.queue.clear();this.waits.clear();this.bank.dispose()}
}
// A car that drove past the microphone grew louder and fainter on the way. Cut up and laid over itself that is a throb, so it is brought to one level first.
export function steady(x:Float32Array,rate:number){
  const n=Math.round(rate*.05),level:number[]=[];for(let i=0;i<x.length;i+=n){let s=0,k=0;for(let j=Math.max(0,i-n);j<Math.min(x.length,i+n);j+=2,k++)s+=x[j]*x[j];level.push(Math.sqrt(s/Math.max(1,k)))}
  const middle=[...level].sort((a,b)=>a-b)[level.length>>1],up=level.map(v=>Math.min(3,Math.max(.33,middle/(v+1e-5))));
  for(let i=0;i<x.length;i++){const p=i/n,k=p|0,t=p-k;x[i]*=up[k]*(1-t)+(up[k+1]??up[k])*t}return x;
}
// Decoders disagree about how much silence they put in front. Every file opens with one click at a twentieth of a second, and its sound begins .15 after that.
export function start(x:Float32Array,rate:number){
  let at=0,top=0;for(let i=0;i<Math.min(x.length,rate*.17);i++){const v=Math.abs(x[i]);if(v>top){top=v;at=i}}
  return at+Math.round(.15*rate);
}
