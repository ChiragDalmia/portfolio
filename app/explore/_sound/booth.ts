import type {Game} from "../../../city/game.ts";
import {clamp} from "../../../city/spatial.ts";
import type {Missions} from "../../../city/missions.ts";
import type {Bank} from "./bank.ts";
import type {Ear} from "./ear.ts";
import type {Stage} from "./stage.ts";
import {chant,cast,type Beat} from "./talk.ts";

type Line=NonNullable<Missions["line"]>;
// What the people he works for say: a mumble in the right throat and the right rhythm.
// Everything else sinks while somebody speaks. Take the line away and it stops there and then.
export class Booth {
  stage:Stage;bank:Bank;out:GainNode;shape:BiquadFilterNode;pan:StereoPannerNode;echo:GainNode;
  line?:Line;began=0;beats:Beat[]=[];next=0;kind="";rate=1;open=0;
  constructor(stage:Stage,bank:Bank){
    this.stage=stage;this.bank=bank;const a=stage.audio;this.out=a.createGain();this.shape=a.createBiquadFilter();this.pan=a.createStereoPanner();this.echo=a.createGain();
    this.shape.type="lowpass";this.shape.frequency.value=18000;this.echo.gain.value=.05;this.shape.connect(this.out).connect(this.pan).connect(stage.voice);this.out.connect(this.echo).connect(stage.sends.engine);
  }
  stop(){
    const now=this.stage.audio.currentTime;this.out.gain.cancelScheduledValues(now);this.out.gain.setTargetAtTime(0,now,.006);
    this.beats=[];this.open=0;
  }
  // The rest breathes out between two people, not between two sentences.
  update({line,queue}:Missions,game:Game,ear:Ear,now:number){
    if(line!==this.line){
      this.stop();this.line=line;
      if(line){const [kind,rate]=cast(line.who,line.name);this.kind=kind;this.rate=rate;this.began=game.time;this.next=0;this.bank.ask("say:"+kind,6,-1);this.beats=chant(line.text,line.until-game.time,kind)}
    }
    if(line)this.stage.hush(3);else if(!queue.length||queue[0].at-game.time>1)this.stage.hush(0);
    if(!line)return;
    // He is in the middle of the picture, wherever he stands. Distance only leans on him a little.
    const who=line.who==="zip"?game.hero:game.actor(line.who),q=who?ear.place({x:who.x,y:who.y+1.6,z:who.z},12,90):undefined;
    const level=q?Math.max(.6,Math.min(1,q.level**.5)):.85;this.pan.pan.setTargetAtTime(clamp((q?.pan??0)*.38,-.4,.4),now,.08);
    this.shape.frequency.setTargetAtTime(q?Math.max(5200,q.cut):16000,now,.1);
    const since=game.time-this.began;
    if(!this.open){this.open=1;this.out.gain.cancelScheduledValues(now);this.out.gain.setValueAtTime(level,now)}else this.out.gain.setTargetAtTime(level,now,.1);
    // A mumble is said one sound at a time, so that it stops when he does.
    while(this.next<this.beats.length&&this.beats[this.next].at<since+.05){
      const b=this.beats[this.next++];if(b.at<since-.12)continue;
      this.stage.play(this.bank.pick("say:"+this.kind),{into:this.shape,level:.42*b.level,rate:this.rate*b.rate,delay:Math.max(0,b.at-since),cut:5200,echo:0});
    }
  }
}
