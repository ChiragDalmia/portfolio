import type {Game} from "../../../city/game.ts";
import {clamp} from "../../../city/spatial.ts";
import type {Story} from "../../../city/story.ts";
import {address} from "../../../city/transport.ts";
import type {Bank} from "./bank.ts";
import type {Ear} from "./ear.ts";
import type {Stage} from "./stage.ts";
import {chant,cast,type Beat} from "./talk.ts";

type Line=NonNullable<Story["line"]>;
type Reel={id:string;buffer?:AudioBuffer;failed?:boolean};
// The lines of the story. A recording if there is one, and a mumble in the right throat and the right rhythm if not.
// Everything else sinks while somebody speaks. Take the line away and it stops there and then.
export class Booth {
  stage:Stage;bank:Bank;voices:Record<string,[file:string,seconds:number]>={};out:GainNode;shape:BiquadFilterNode;pan:StereoPannerNode;echo:GainNode;
  line?:Line;began=0;reels:Reel[]=[];source?:AudioBufferSourceNode;beats:Beat[]=[];next=0;kind="";rate=1;open=0;
  constructor(stage:Stage,bank:Bank){
    this.stage=stage;this.bank=bank;const a=stage.audio;this.out=a.createGain();this.shape=a.createBiquadFilter();this.pan=a.createStereoPanner();this.echo=a.createGain();
    this.shape.type="lowpass";this.shape.frequency.value=18000;this.echo.gain.value=.05;this.shape.connect(this.out).connect(this.pan).connect(stage.voice);this.out.connect(this.echo).connect(stage.sends.engine);
  }
  // Keeps the line being said and the one after it, and lets go of the rest. A recording that says the wrong name is never asked for.
  fetch(id:string|undefined){
    const file=id&&this.voices[id]?.[0];if(!file||this.reels.some(r=>r.id===id))return;
    const reel:Reel={id};this.reels.push(reel);
    void Promise.resolve().then(()=>fetch(address(file))).then(r=>r.ok?r.arrayBuffer():Promise.reject(new Error("missing"))).then(b=>this.stage.audio.decodeAudioData(b)).then(b=>{reel.buffer=mono(this.stage.audio,b)}).catch(()=>{reel.failed=true});
  }
  stop(){
    const now=this.stage.audio.currentTime;this.out.gain.cancelScheduledValues(now);this.out.gain.setTargetAtTime(0,now,.006);
    try{this.source?.stop(now+.04)}catch{}this.source=undefined;this.beats=[];this.open=0;
  }
  // Whether somebody is really speaking. A line without a recording, or with one that would not load, is only mumbled.
  taped(story:Story){const {line}=story;return !!line&&!!this.voices[line.id]&&story.voiced(line.id)&&!this.reels.some(r=>r.id===line.id&&r.failed)}
  // A film knows what is said next, so the music does not breathe in and out between two sentences. With more than a second to go it does.
  duck(story:Story,time:number){
    const {line,queue,film,heat}=story,next=queue.length?queue[0].at-time:film&&film.shots[film.i+1]?.say?.length?film.len-film.t:9;
    if(story.n.silent)this.stage.hush(4);else if(line)this.stage.hush(!this.taped(story)?3:heat>.5?2:1);else if(next>1)this.stage.hush(0);
  }
  update(story:Story,game:Game,ear:Ear,now:number){
    const {line}=story,own=(id?:string)=>id&&story.voiced(id)?id:undefined;
    if(line!==this.line){
      this.stop();this.line=line;
      if(line){const [kind,rate]=cast(line.who,line.name);this.kind=kind;this.rate=rate;this.began=game.time;this.next=0;this.fetch(own(line.id));this.bank.ask("say:"+kind,6,-1);this.beats=chant(line.text,line.until-game.time,kind)}
    }
    // Only one line ahead: whoever is next in the queue.
    const after=story.queue.find(q=>q.id!==line?.id)?.id??story.film?.shots[story.film.i+1]?.say?.[0];this.fetch(own(after));
    this.reels=this.reels.filter(r=>r.id===line?.id||r.id===after);this.duck(story,game.time);
    if(!line)return;
    // He is in the middle of the picture, wherever he stands. Distance only leans on him a little.
    const who=line.who==="max"?game.hero:game.actor(line.who),q=who?ear.place({x:who.x,y:who.y+1.6,z:who.z},12,90):undefined,film=!!story.film;
    const level=q?Math.max(film?.9:.6,Math.min(1,q.level**.5)):.85;this.pan.pan.setTargetAtTime(clamp((q?.pan??0)*(film?.22:.38),-.4,.4),now,.08);
    this.shape.frequency.setTargetAtTime(q&&!film?Math.max(5200,q.cut):16000,now,.1);
    const since=game.time-this.began,reel=this.reels.find(r=>r.id===line.id);
    if(!this.open){this.open=1;this.out.gain.cancelScheduledValues(now);this.out.gain.setValueAtTime(level,now)}else this.out.gain.setTargetAtTime(level,now,.1);
    if(reel&&!reel.failed){
      // A recording that arrives late joins in where it should be by now.
      if(reel.buffer&&!this.source&&since<reel.buffer.duration-.1){const s=this.source=this.stage.audio.createBufferSource();s.buffer=reel.buffer;s.connect(this.shape);s.onended=()=>s.disconnect();s.start(now+.01,Math.max(0,since-.05))}
      return;
    }
    // A mumble is said one sound at a time, so that it stops when he does.
    while(this.next<this.beats.length&&this.beats[this.next].at<since+.05){
      const b=this.beats[this.next++];if(b.at<since-.12)continue;
      this.stage.play(this.bank.pick("say:"+this.kind),{into:this.shape,level:.42*b.level,rate:this.rate*b.rate,delay:Math.max(0,b.at-since),cut:5200,echo:0});
    }
  }
}
// One mouth, one channel, whatever the file has.
function mono(audio:AudioContext,b:AudioBuffer){
  if(b.numberOfChannels<2)return b;const out=audio.createBuffer(1,b.length,b.sampleRate),d=out.getChannelData(0);
  for(let c=0;c<b.numberOfChannels;c++){const x=b.getChannelData(c);for(let i=0;i<d.length;i++)d[i]+=x[i]/b.numberOfChannels}return out;
}
