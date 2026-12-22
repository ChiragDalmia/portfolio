import type {Bank} from "./bank.ts";
import {gauss} from "./dsp.ts";
import type {Stage} from "./stage.ts";
import {nearest,type Tuned} from "./tuning.ts";

type Station={step:number;swing:number;lead:Tuned;pad:Tuned;roots:number[];beat:[number,string,number][];score:number[]};
const stations:(Station|undefined)[]=[
  undefined,
  {step:.228,swing:.05,lead:"steel",pad:"nylon",roots:[0,0,5,0,0,7,5,0],beat:[],score:[0,7,12,14,16,14,7,4,2,7,11,14,12,7,4,2]},
  {step:.377,swing:.02,lead:"tine",pad:"vibe",roots:[0,0,5,0],beat:[],score:[12,10,7,5,2,0,-5,0,3,7,5,3,0,3,5,10]},
  {step:.289,swing:.11,lead:"nylon",pad:"tine",roots:[0,0,5,0,7,5,0,0],beat:[[0,"kick",.3],[2,"brush",.5],[4,"brush",.62],[6,"brush",.5]],score:[4,11,7,14,4,9,0,7,-1,6,11,14,11,9,7,2]},
  {step:.187,swing:.04,lead:"vibe",pad:"steel",roots:[0,0,5,5,0,0,7,5],beat:[[0,"kick",.55],[2,"hat",.5],[4,"snare",.42],[6,"hat",.5],[7,"hat",.24]],score:[0,4,7,9,12,16,14,9,7,11,14,16,19,16,14,12]},
  {step:.246,swing:.08,lead:"tine",pad:"vibe",roots:[0,0,5,0,-3,0,5,7],beat:[[0,"kick",.4],[2,"brush",.45],[4,"snare",.26],[6,"brush",.5]],score:[0,12,7,16,9,21,16,19,14,7,11,19,12,4,7,2]},
];
const trim:Record<Tuned,number>={steel:.78,nylon:.95,tine:1.3,vibe:.75,bass:1.7,bar:.6},home=57,reach=.26;

// Plays a few bars ahead of itself, so a slow frame never moves the beat.
export class Radio {
  stage:Stage;bank:Bank;station=0;count=0;next=0;wait=0;shift=0;rest=0;ready=false;
  constructor(stage:Stage,bank:Bank){this.stage=stage;this.bank=bank}
  tune(station:number){if(station!==this.station){this.station=station;this.count=0;this.next=0;this.rest=0;this.ready=false;this.wait=this.stage.audio.currentTime+4}}
  say(kind:Tuned,note:number,level:number,at:number,pan:number,hold:number){
    const {key,rate}=nearest(kind,note),push=level*(1+.13*gauss(Math.random));
    this.bank.ask(key,2,3.6);
    this.stage.play(this.bank.pick(key),{bus:"music",level:Math.max(.04,push)*trim[kind],rate:rate*(1+.0012*gauss(Math.random)),delay:Math.max(0,at-this.stage.audio.currentTime+.006*gauss(Math.random)),pan,hold,echo:.22,cut:3200+push*15000});
  }
  update(region:number,extra:boolean){
    const s=stations[this.station],now=this.stage.audio.currentTime,{bank}=this;
    if(!s)return;
    if(!this.ready){
      // Waits for most of the notes, so it does not begin with holes in it.
      const keys=new Set(s.score.flatMap(n=>[nearest(s.lead,home+n).key]).concat(s.score.filter((_,i)=>i%4===0).map(n=>nearest("bass",this.deep(n)).key)));
      for(const [,name] of s.beat)keys.add("kit:"+name);
      let have=0;
      for(const k of keys){bank.ask(k,k.startsWith("kit:")?4:2,3.4);if(bank.shelves.get(k)?.takes.length)have++}
      if(have<keys.size&&now<this.wait)return;
      this.ready=true;this.next=now+.1;
    }
    if(this.next<now-.4)this.next=now+.05;
    while(this.next<now+reach)this.beat(s,region,extra);
  }
  deep(n:number){let note=home+n-24;while(note>50)note-=12;while(note<28)note+=12;return note}
  beat(s:Station,region:number,extra:boolean){
    const n=this.count++,i=n%16,pass=Math.floor(n/16),at=this.next+(i%2?s.step*s.swing:0),luck=Math.random();
    this.next+=s.step*(1+.004*gauss(Math.random));
    // The key follows the district, but only ever turns at the end of a line.
    if(i===0){
      this.shift=[0,2,5,7][region%4]||0;this.rest=pass%8===7?1:0;
      if(pass&&pass%40===0)this.next+=14+Math.random()*16;
    }
    const root=s.roots[pass%s.roots.length]+this.shift,note=(k:number)=>home+root+s.score[k%16],strong=i%4===0;
    if(!this.rest&&(strong||luck>.12)){
      const k=luck>.94?i+2:i,up=luck>.12&&luck<.16?12:0;
      this.say(s.lead,note(k)+up,(strong?.42:.31)*(up?.7:1),at,i%2?.24:-.24,s.step*3.4);
    }
    if(i%8===0)[i,i+2,i+4].forEach((k,j)=>this.say(s.pad,note(k)-(s.pad==="vibe"?0:12),.13+.03*j,at+j*.019,(j-1)*.3,s.step*7));
    if(strong&&!(this.rest&&i))this.say("bass",this.deep(root+s.score[i]),.4,at,0,s.step*3.6);
    if(!strong&&i%8===7&&luck<.3)this.say("bass",this.deep(root+7),.24,at,0,s.step*.9);
    for(const [when,name,level] of s.beat)if(i%8===when&&!(this.rest&&when)&&luck>.03){
      this.bank.ask("kit:"+name,4,3.4);
      this.stage.play(this.bank.pick("kit:"+name),{bus:"music",level:level*(1+.16*gauss(Math.random)),rate:1+.02*gauss(Math.random),delay:Math.max(0,at-this.stage.audio.currentTime+.005*gauss(Math.random)),pan:name==="hat"?.2:name==="brush"?-.12:0,echo:.12,cut:15000});
    }
    if(extra&&i%2===0&&!this.rest)this.say("vibe",note(i)+7,.13,at+s.step*.5,.36,s.step*2.6);
  }
}
