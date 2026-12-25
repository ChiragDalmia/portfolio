import type {Order,Parcel} from "./worker.ts";

type Take={buffer:AudioBuffer;uses:number};
type Shelf={takes:Take[];want:number;serial:number;last:number;used:number;tries:number};
type Wait={run:(buffer:AudioBuffer)=>void;until:number};
// A note in a song may come round often. A crash may not.
const played=/^(pad|bass|tine|steel|lead|brass|kit|keys|bow|sing):/,tired=(key:string)=>played.test(key)||key.startsWith("bar:")?48:5;
const airy=["wind","city","surf","murmur","wash","rustle","cheer","rain","roof","stands"];
// Keeps finished sounds. A worker draws one at a time, most urgent first, and
// a take that has played a few times is swapped for one never heard before.
export class Bank {
  shelves=new Map<string,Shelf>();ranks=new Map<string,number>();waits=new Map<string,Wait[]>();
  bytes=0;limit:number;small:boolean;rate:number;
  audio:AudioContext;worker:Worker;busy="";held=false;
  constructor(audio:AudioContext,url:string,small:boolean){
    this.audio=audio;this.small=small;this.limit=(small?22:46)*2**20;this.rate=Math.min(small?32000:48000,audio.sampleRate);
    this.worker=new Worker(url,{type:"module",name:"Port 510 sounds"});
    this.worker.onmessage=(e:MessageEvent<Parcel>)=>this.store(e.data);
    this.worker.onerror=e=>{e.preventDefault();this.ranks.clear()};
  }
  // Asks for `want` takes of a sound. A lower rank is drawn sooner.
  ask(key:string,want:number,rank=2){
    let shelf=this.shelves.get(key);
    if(!shelf)this.shelves.set(key,shelf={takes:[],want:0,serial:0,last:-1,used:0,tries:0});
    shelf.used=this.audio.currentTime;shelf.want=Math.max(shelf.want,this.small?Math.ceil(want*.6):want);
    if(shelf.takes.length+ +(this.busy===key)>=shelf.want||shelf.tries>2)return shelf;
    // The first take of anything outranks a second helping of something else.
    const order=rank+(shelf.takes.length?.5+shelf.takes.length*.1:0);
    if(order<(this.ranks.get(key)??Infinity)){this.ranks.set(key,order);this.next()}
    return shelf;
  }
  pick(key:string){
    const shelf=this.shelves.get(key),n=shelf?.takes.length;
    if(!shelf||!n)return;
    let i=Math.floor(Math.random()*n);
    if(i===shelf.last&&n>1)i=(i+1+Math.floor(Math.random()*(n-1)))%n;
    shelf.last=i;shelf.used=this.audio.currentTime;
    const take=shelf.takes[i];
    if(++take.uses===tired(key)&&!this.ranks.has(key)){this.ranks.set(key,9);this.next()}
    return take.buffer;
  }
  // Plays now if a take is ready, or as soon as one is, unless it is too late.
  soon(key:string,run:Wait["run"],patience=1.2,want=3){
    this.ask(key,want,-1);
    const buffer=this.pick(key);
    if(buffer)return run(buffer);
    const list=this.waits.get(key)??[];
    list.push({run,until:performance.now()+patience*1000});this.waits.set(key,list.slice(-4));
  }
  next():void{
    if(this.busy||this.held||!this.ranks.size)return;
    let key="",best=Infinity;
    for(const [k,rank] of this.ranks)if(rank<best){best=rank;key=k}
    this.ranks.delete(key);
    const shelf=this.shelves.get(key);
    if(!shelf)return this.next();
    this.busy=key;
    this.worker.postMessage({key,take:shelf.serial++,rate:this.pace(key),small:this.small} satisfies Order);
  }
  // An echo has to match the speakers. Distant air has no treble to keep.
  pace(key:string){return key.startsWith("hall:")?this.audio.sampleRate:key==="thunder"?12000:key.startsWith("sing:")?this.small?16000:24000:this.small&&played.test(key)&&!key.startsWith("kit:")?20000:airy.includes(key)?24000:/^(pass|idle):/.test(key)||played.test(key)?Math.min(this.rate,32000):this.rate}
  store({key,sides}:Parcel){
    this.busy="";
    const shelf=this.shelves.get(key);
    if(!sides&&shelf)shelf.tries++;
    if(shelf&&sides&&this.audio.state!=="closed"){
      const buffer=this.audio.createBuffer(sides.length,sides[0].length,this.pace(key));
      sides.forEach((side,i)=>buffer.copyToChannel(side,i));
      this.bytes+=size(buffer);
      const worn=shelf.takes.length<shelf.want?-1:shelf.takes.findIndex(t=>t.uses>=tired(key));
      if(worn<0)shelf.takes.push({buffer,uses:0});
      else{this.bytes-=size(shelf.takes[worn].buffer);shelf.takes[worn]={buffer,uses:0}}
      if(shelf.takes.length<shelf.want&&!this.ranks.has(key))this.ranks.set(key,2.5+shelf.takes.length*.1);
      this.trim();
    }
    const waits=this.waits.get(key);
    this.waits.delete(key);
    for(const w of waits??[])if(performance.now()<w.until){const buffer=this.pick(key);if(buffer)w.run(buffer)}
    this.next();
  }
  // Sounds nobody has needed for a while go first when space runs short.
  trim(){
    const now=this.audio.currentTime;
    for(const [key,s] of [...this.shelves].sort((a,b)=>a[1].used-b[1].used)){
      const idle=now-s.used;
      if(idle<(this.bytes>this.limit?4:150))break;
      this.drop(key);
    }
  }
  drop(key:string){
    for(const t of this.shelves.get(key)?.takes??[])this.bytes-=size(t.buffer);
    this.shelves.delete(key);this.ranks.delete(key);
  }
  hold(on:boolean){this.held=on;if(!on)this.next()}
  dispose(){this.worker.terminate();this.shelves.clear();this.ranks.clear();this.waits.clear()}
}
const size=(b:AudioBuffer)=>b.length*b.numberOfChannels*4;
