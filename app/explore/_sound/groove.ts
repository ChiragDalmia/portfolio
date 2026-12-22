import {clamp} from "../../../city/spatial.ts";
import type {Bank} from "./bank.ts";
import {gauss} from "./dsp.ts";
import type {Bus,Stage} from "./stage.ts";
import {nearest,type Tuned} from "./tuning.ts";

// One score in D minor and one number to play it by. At nothing it is a held chord and a few notes on the
// electric piano. Bass, drums, a muted guitar, a running figure, the tune and the horns come in as it rises.
export type Hit={key:string;rate:number;level:number;pan:number;late:number;cut:number;echo:number;hold?:number};
type Line=[number,number][];
const Dm=[38,[53,57,60,64]],Bb=[34,[53,57,60,62]],C=[36,[52,55,60,62]],F=[41,[52,55,57,60]],Gm=[31,[53,57,58,62]],As=[33,[52,55,57,62]],A7=[33,[52,55,57,61]];
const changes=[Dm,Dm,Bb,C,Dm,Dm,Gm,A7,Bb,C,Dm,F,Gm,Bb,As,A7] as [number,number[]][];
// Sixteen steps to a bar. Eight bars ask, eight bars answer.
const tune:Line[]=[
  [[0,69],[6,74],[10,72],[12,77]],[[0,76],[6,72],[10,69]],[[0,70],[6,74],[10,77],[12,81]],[[0,79],[4,77],[8,76],[12,72]],
  [[0,69],[6,74],[10,72],[12,77]],[[0,76],[4,77],[8,81],[14,79]],[[0,77],[6,74],[10,70],[12,74]],[[0,73],[8,76],[12,69]],
  [[0,74],[3,77],[6,81],[12,79]],[[0,76],[3,79],[6,84],[12,81]],[[0,81],[6,77],[10,74],[12,77]],[[0,76],[6,72],[10,69],[12,72]],
  [[0,70],[3,74],[6,77],[10,79],[12,77]],[[0,74],[6,70],[10,69],[12,65]],[[0,67],[6,69],[10,74],[12,76]],[[0,73],[4,76],[8,79],[12,81]],
];
const muted=[0,-1,2,-1,1,-1,2,3,-1,1,-1,2,-1,3,2,-1],run=[0,1,2,3,2,1,3,2,0,2,1,3,2,3,1,2];
const trim:Record<Tuned,number>={pad:.2,bass:.4,tine:1.7,steel:.6,lead:.34,brass:.34,bar:.6};
const wet:Record<Tuned,number>={pad:.3,bass:.03,tine:.34,steel:.22,lead:.24,brass:.3,bar:.4};
const tuned=(kind:Tuned,note:number,level:number,pan=0,hold?:number,cut=3600+level*13000):Hit=>({...nearest(kind,note),level:level*trim[kind],pan,late:0,hold,cut:kind==="bass"?6000:cut,echo:wet[kind]});
const drum=(name:string,level:number,pan=0,late=0):Hit=>({key:"kit:"+name,rate:1,level,pan,late,cut:16000,echo:name==="kick"?.02:.14});
export const tempo=(level:number)=>98+30*level;

// Everything that sounds on one step.
export function score(bar:number,i:number,level:number):Hit[]{
  const n=bar%16,[root,held]=changes[n],out:Hit[]=[],on=(...steps:number[])=>steps.includes(i),add=(...hits:Hit[])=>out.push(...hits);
  // How far in a layer is, between the level it starts at and the level it is all there.
  const up=(from:number,to:number)=>clamp((level-from)/(to-from)),last=n%4===3,off=i%4===2;
  if(!i)held.forEach((p,k)=>add(tuned("pad",p,.72+.2*level,(k-1.5)*.3,240/tempo(level),900+7000*level)));
  const walk=up(.2,.42),drive=up(.55,.72);
  if(!walk){if(on(0))add(tuned("bass",root,.66,0,1.1));if(on(10)&&n%2)add(tuned("bass",root,.4,0,.4))}
  else if(!drive){if(on(0,3,6,8,11,14))add(tuned("bass",root+(on(6)?12:on(14)?7:0),(i?.52:.8)*(.7+.3*walk),0,i?.17:.3))}
  else if(i%2===0||level>.8)add(tuned("bass",root+(off?12:0),i%4===0?.86:off?.66:.34,0,.11));
  const kick=up(.14,.3),four=up(.5,.62),back=up(.3,.46);
  if(on(0,10)&&kick&&!four)add(drum("kick",(i?.42:.7)*(.5+.5*kick)));else if(four&&i%4===0)add(drum("kick",.7+.12*four));
  if(on(4,12))add(back?drum("snare",.3+.38*back):drum("brush",.5,-.1));
  if(on(4,12)&&four)add(drum("clap",.42*four,.06));
  if(last&&four&&i>10)add(drum("tom",(.24+(i-11)*.07)*(.6+.4*four),(i-13)*.16));else if(on(7,15)&&level>.7)add(drum("snare",.2));
  const tick=up(.1,.34),fast=up(.52,.74),wide=up(.68,.84);
  if(off&&tick)add(wide?drum("open",.2+.18*wide,.22):drum("hat",2.1*tick,.22));else if(i%2===0&&tick>.6)add(drum("hat",1.1*tick,.22));else if(i%2&&fast)add(drum("hat",.9*fast,.22));
  if(i%2===0||fast)add(drum("shaker",(i%4===0?.1:.17)*(.35+.65*tick),-.28));
  const pick=up(.12,.4),note=muted[i];
  if(pick&&note>=0&&!(drive&&i%2))add(tuned("steel",held[note]+(note===0?12:0),(i%4===0?.62:.46)*pick,.3,.1));
  const race=up(.48,.7);
  if(race)add(tuned("lead",held[run[i]]+12,(i%4===0?.5:.32)*race,i%2?.42:-.42,.075,1500+6500*race));
  // The tune is hinted at on the piano, then sung.
  const sung=up(.4,.62),hush=sung<.6&&(n>7||n%4===1&&level<.2);
  for(const [at,p] of tune[n])if(at===i){
    if(!hush)add(tuned("tine",p,.4*(1-.5*sung),.12,.9));
    if(sung)add(tuned("lead",p,.86*sung,-.08,at%4===0?.5:.32,3000+9000*level));
    if(level>.82)add(tuned("brass",p-12,.5*up(.82,.95),-.2,.3));
  }
  const horns=up(.66,.82);
  if(horns&&(on(0,3,6)&&n%4===0||last&&on(8,11)))for(const p of held)add(tuned("brass",p+12,(i%8?.44:.6)*horns,(p-57)*.04,i===6?.4:.13));
  if(!i&&n%8===0&&bar&&four)add(drum("cymbal",.3+.2*four,.24));
  return out;
}
// Short phrases that answer something you did. Beat, instrument, note, level, ring.
export type Sting="win"|"fail"|"parcel"|"start"|"step";
type Cued=[number,Tuned|"kit",number|string,number,number?];
const chord=(at:number,kind:Tuned,notes:number[],level:number,ring?:number):Cued[]=>notes.map(n=>[at,kind,n,level,ring]);
export const stings:Record<Sting,{score:Cued[];hush:number}>={
  win:{hush:2.6,score:[...chord(0,"brass",[58,62,65],.7,.24),...chord(.3,"brass",[60,64,67],.75,.24),...chord(.6,"brass",[60,65,69],.95),...chord(.6,"pad",[53,60,65,69],.9),[0,"lead",74,.7,.26],[.3,"lead",76,.7,.26],[.6,"lead",81,.9],[0,"bass",34,.85,.26],[.3,"bass",36,.85,.26],[.6,"bass",41,1],[0,"kit","kick",.7],[.3,"kit","kick",.75],[.6,"kit","kick",1],[.6,"kit","cymbal",.55]]},
  fail:{hush:2.4,score:[...chord(0,"brass",[53,57],.7,.3),...chord(.36,"brass",[52,55],.7,.3),...chord(.72,"brass",[45,50],.95),[0,"bass",38,.8,.3],[.36,"bass",36,.8,.3],[.72,"bass",33,1],[.72,"pad",57,.8],[0,"kit","tom",.5],[.36,"kit","tom",.5],[.72,"kit","kick",.9]]},
  parcel:{hush:0,score:[[0,"tine",74,.8],[.09,"tine",81,.95],[0,"kit","shaker",.3]]},
  start:{hush:.6,score:[[0,"kit","tom",.5],[.16,"kit","tom",.62],[.32,"kit","kick",.95],...chord(.32,"brass",[50,57,62],.75,.36),[.32,"bass",38,.95,.5]]},
  step:{hush:0,score:[[0,"tine",69,.6],[.11,"tine",74,.7]]},
};
// Every note the score can call for, and the level that first needs it.
let known:[string,number][];
export function parts(){
  if(known)return known;const seen=new Map<string,number>();
  for(const level of [0,.15,.3,.45,.6,.75,.9,1])for(let bar=0;bar<16;bar++)for(let i=0;i<16;i++)for(const {key} of score(bar+16,i,level))if(!seen.has(key))seen.set(key,level);
  return known=[...seen];
}
const reach=.26;
// Plays a little ahead of itself, so a slow frame never moves the beat.
export class Groove {
  stage:Stage;bank:Bank;bar=0;step=0;next=0;bpm=tempo(0);ready=false;wait=0;rest=0;crash=false;calm=0;
  constructor(stage:Stage,bank:Bank){this.stage=stage;this.bank=bank}
  // Asks for every note, those of the level being played first.
  gather(level:number){
    let left=0;
    for(const [key,at] of parts()){
      const shelf=this.bank.ask(key,key.startsWith("kit:")?2:1,at<=level+.05?.1:.6+at);
      if(at<=level&&!shelf.takes.length&&shelf.tries<3)left++;
    }
    return left;
  }
  put(h:Hit,at:number,bus:Bus="music"){
    const {audio}=this.stage;
    this.bank.ask(h.key,1,.05);
    this.stage.play(this.bank.pick(h.key),{bus,level:h.level*(1+.09*gauss(Math.random)),rate:h.rate*(1+.0011*gauss(Math.random)),delay:Math.max(0,at+h.late-audio.currentTime+.003*Math.random()),pan:h.pan,hold:h.hold,echo:h.echo,cut:h.cut});
  }
  // One wreck stops the music until the next beat. A string of them does not.
  drop(seconds:number,crash=true,force=false){
    const now=this.stage.audio.currentTime;if(!force&&now<this.calm)return;
    this.rest=Math.max(this.rest,now+seconds);this.calm=this.rest+7;this.crash||=crash;
  }
  sting(name:Sting,muted=false){
    const {score,hush}=stings[name],now=this.stage.audio.currentTime+.02,bus=muted?"ui":"music";
    if(hush)this.drop(hush,name!=="fail",true);
    for(const [at,kind,note,level,hold] of score){
      const h=kind==="kit"?drum(note as string,level):tuned(kind,note as number,level*1.15,0,hold);
      this.bank.soon(h.key,()=>this.put({...h,level:h.level*(muted?.8:1)},now+at,bus),.35,1);
    }
  }
  update(level:number,on:boolean){
    const now=this.stage.audio.currentTime;
    if(!on){this.ready=false;return}
    if(!this.ready){
      if(!this.wait)this.wait=now+3;
      if(this.gather(level)&&now<this.wait)return;
      this.ready=true;this.wait=0;this.bar=this.step=0;this.bpm=tempo(level);this.next=now+.06;
    }
    if(this.next<now-.3)this.next=now+.05;
    while(this.next<now+reach){
      const tick=15/this.bpm,at=this.next+(this.step%2?tick*.08:0);
      this.bpm+=(tempo(level)-this.bpm)*.05;
      if(at>=this.rest){
        if(this.crash&&this.step%4===0){this.crash=false;this.put(drum("cymbal",.5,.2),at);this.put(drum("kick",.9),at)}
        for(const h of score(this.bar,this.step,level))this.put(h,at);
      }
      this.next+=tick;if(++this.step===16){this.step=0;this.bar++}
    }
  }
}
