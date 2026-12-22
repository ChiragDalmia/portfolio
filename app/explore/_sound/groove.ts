import type {Bank} from "./bank.ts";
import {gauss} from "./dsp.ts";
import type {Bus,Stage} from "./stage.ts";
import {nearest,type Tuned} from "./tuning.ts";

// One tune, four rooms. Steel pan and off-beat guitar over a rolling bass by
// day, electric piano at night, surf guitar in a chase, horns at the party.
export type Mode="day"|"night"|"chase"|"party";
export type Hit={key:string;rate:number;level:number;pan:number;late:number;cut:number;echo:number;hold?:number};
type Chord=[number,number[]];type Line=[number,number][];
const F:Chord=[41,[57,60,64]],G:Chord=[43,[59,62,64]],Em:Chord=[40,[55,59,62]],Am:Chord=[45,[55,60,64]],Dm:Chord=[38,[57,60,65]],C:Chord=[36,[55,60,64]],E7:Chord=[40,[56,59,62]];
const changes:Record<Mode,Chord[]>={
  day:[F,G,Em,Am,F,G,Em,Am,F,G,Em,Am,Dm,G,C,Am],
  chase:[Am,Am,F,E7],
  night:[[38,[53,57,60,64]],[43,[53,59,64]],[36,[52,55,59,62]],[33,[55,59,60,64]]],
  party:[F,G,Em,Am,F,G,C,C,Dm,G,C,Am,F,G,C,C],
};
// Sixteen steps to a bar. The hook answers itself every four bars.
const hook:Line[]=[
  [[0,76],[3,79],[6,76],[8,72],[10,74],[12,76]],[[0,74],[3,71],[6,74],[10,67],[12,69],[14,71]],[[0,74],[3,76],[6,74],[8,71],[12,67],[14,69]],[[0,72],[3,69],[6,64],[10,67],[12,69]],
  [[0,76],[3,79],[6,76],[8,72],[10,74],[12,76]],[[0,74],[3,71],[6,74],[10,79],[12,76],[14,74]],[[0,74],[3,76],[6,74],[8,71],[12,67],[14,69]],[[0,72],[3,76],[6,79],[8,81],[12,79]],
  [[0,77],[3,76],[6,74],[10,72],[12,74]],[[0,74],[3,71],[6,67],[10,71],[12,74]],[[0,76],[4,79],[8,84],[11,83],[14,79]],[[0,81],[3,79],[6,76],[8,74],[10,72],[12,69]],
];
const reply:Line[]=[[[2,69],[3,72],[6,76],[10,74],[11,72]],[[4,71],[6,74],[7,71],[10,67]],[[2,67],[3,71],[6,74],[8,76],[12,74]],[[4,72],[6,69],[10,64],[12,67],[14,69]]];
const stars:Line[]=[[[4,76],[7,74],[10,72]],[[6,71],[10,69]],[[2,67],[4,71],[7,74],[12,76]],[],[[3,69],[6,72],[10,76],[14,79]],[[4,74],[10,71]],[[2,76],[6,74],[8,71],[12,67]],[[0,69]]];
const riff=[[57,57,57,57,60,60,59,59,57,57,57,57,56,56,57,57],[64,64,64,64,65,65,64,64,62,62,60,60,59,59,60,60],[65,65,65,65,69,69,67,67,65,65,64,64,62,62,64,64],[64,64,68,68,71,71,68,68,64,64,62,62,59,59,56,56]];
export const tempo:Record<Mode,number>={day:106,night:86,chase:128,party:118};
const swing:Record<Mode,number>={day:.13,night:.2,chase:.03,party:.09};
const trim:Record<Tuned,number>={pan:.33,nylon:.5,bass:.42,steel:.84,tine:2,brass:.36,vibe:1.1,bar:.6};
const wet:Record<Tuned,number>={pan:.34,nylon:.16,bass:.03,steel:.3,tine:.3,brass:.3,vibe:.42,bar:.4};
const tuned=(kind:Tuned,note:number,level:number,pan=0,hold?:number,late=0):Hit=>({...nearest(kind,note),level:level*trim[kind],pan,late,hold,cut:kind==="bass"?6000:3600+level*13000,echo:wet[kind]});
const drum=(name:string,level:number,pan=0,late=0):Hit=>({key:"kit:"+name,rate:1,level,pan,late,cut:16000,echo:name==="kick"?.02:.14});

// Everything that sounds on one step. `drive` is how much is going on, 0 to 1.
export function score(mode:Mode,bar:number,i:number,drive:number):Hit[]{
  const list=changes[mode],[root,held]=list[bar%list.length],out:Hit[]=[],on=(...steps:number[])=>steps.includes(i),add=(...hits:Hit[])=>out.push(...hits);
  const strum=(kind:Tuned,level:number,pan:number,hold:number,up=false)=>(up?[...held].reverse():held).forEach((n,k)=>add(tuned(kind,n,level*(1-.08*k),pan+k*.07,hold,k*.009)));
  const last=bar%4===3,phrase=Math.floor(bar/4);
  if(mode==="night"){
    if(on(0))strum("tine",.36,-.14,1.5);
    if(on(6)&&bar%2)strum("tine",.2,-.14,.5);
    if(on(0,10)||on(7)&&drive>.2)add(tuned("bass",i===7?root+7:root,i?.5:.72,0,i?.35:.8));
    for(const [s,n] of stars[bar%8])if(s===i&&phrase%3!==2)add(tuned("vibe",n,.42,.22,.9));
    if(on(0,10))add(drum("kick",i?.34:.5));
    if(on(4,12))add(drum("brush",.62,-.1));
    if(on(2,6,10,14))add(drum("hat",.9,.22));else if(i%2&&drive>.25)add(drum("shaker",.1,.3));
    if(drive>.3&&on(6,15))add(drum("conga",.18,-.3));
    if(drive>.45&&on(4,12))add(drum("block",.3,.1));
    return out;
  }
  if(mode==="chase"){
    const stabs=phrase%2;
    if(on(0,3,6,8,11,14))add(tuned("bass",root+(i===14?7:i===6?12:0),i%8?.72:.92,0,.17));
    else if(drive>.6&&i%2===0)add(tuned("bass",root,.5,0,.1));
    if(on(0,8)||on(6,11)&&drive>.55)add(drum("kick",i%8?.6:.95));
    if(on(4,12))add(drum("snare",.72));else if(drive>.7&&on(7,15))add(drum("snare",.2));
    if(i%2===0||drive>.5)add(drum("hat",i%4===2?2.6:i%2?1:1.7,.2));
    if(i%4!==0)add(drum("shaker",i%2?.13:.24,-.24));
    if(!stabs)add(tuned("steel",riff[bar%4][i],i%4===0?.78:i%2?.38:.54,.24,.12));
    else{
      if(on(0,3,6)||last&&on(10,12,14))for(const n of held)add(tuned("brass",n+(last&&i>9?i/2-5:0),i?.66:.84,(n-60)*.03,i===6?.42:.12));
      if(on(2,10))strum("nylon",.4,-.3,.12);
      for(const [s,n] of reply[bar%4])if(s===i&&drive>.7)add(tuned("pan",n,.5,.3,.3));
    }
    if(last&&i>9)add(drum("tom",.3+i*.035,(i-13)*.14));
    if(!i&&bar%8===0)add(drum("cymbal",.5,.2));
    return out;
  }
  const party=mode==="party",up=party?2:0,sung=[0,1,-1,0,1,2,-1,2],part=party?bar%16<8?phrase%2:2:sung[phrase%8];
  const at=drive>.62;
  // The bass sits just behind the three-three-two that everything leans on.
  if(on(0,3,6,8,11,14))add(tuned("bass",root+up+(i===6||i===14?7:i===11?12:0),(i===0?.95:i===8?.8:.62)*(party?1.06:1),0,party?.16:i===3||i===11?.15:.26));
  if(on(2,6,10,14))strum("nylon",.44,-.34,.13,i%8===6);else if(on(3,11)&&drive>.3)strum("nylon",.2,-.34,.07);
  if(part>=0)for(const [s,n] of hook[part*4+bar%4])if(s===i)add(tuned("pan",n+up,i%8?.62:.78,.18,.6),...(party&&bar%16>7?[tuned("brass",n+up-12,.42,-.2,.2)]:[]),...(at&&!party?[tuned("pan",n+up-12,.26,-.12,.4)]:[]));
  if(part<0&&drive>.12)for(const [s,n] of reply[bar%4])if(s===i)add(tuned("steel",n+up,.52,.3,.42));
  if(party){
    if(i%4===0)add(drum("kick",.95));
    if(on(4,12))add(drum("clap",.62,.06),drum("snare",.34));
    if(on(2,6,10,14))add(drum("open",.4,.22));
    if(bar%8<4&&(on(0,3,6)||last&&on(10,12)))for(const n of held)add(tuned("brass",n+up,i?.5:.62,(n-60)*.03,i===6?.36:.1));
  }else{
    add(...(on(0)?[drum("kick",.8)]:on(8)?[drum("kick",.6)]:on(7)&&drive>.2||on(14)&&drive>.45?[drum("kick",.36)]:[]));
    if(on(4,12))add(drive>.2?drum("snare",.42+.36*drive):drum("block",.34,.1));
    if(at&&on(4,12))add(drum("clap",.3,.06));
    if(drive>.3&&on(2,6,10,14))add(at?drum("open",.24,.22):drum("hat",1.8,.22));
    if(at&&on(0,3)&&bar%2===0)for(const n of held)add(tuned("brass",n,.4,(n-60)*.03,.12));
  }
  add(drum("shaker",(i%4===2?.3:i%4===0?.2:.12)*(.7+.5*drive),.3,i%2?.004:0));
  if(on(4,12))add(drum("slap",.17,-.3));if(on(6,7,14,15))add(drum("conga",i%2?.24:.32,-.3));if(on(10)||on(3)&&drive>.4)add(drum("tumba",.3,-.36));
  if(last&&phrase%2&&i>11&&(party||drive>.3))add(drum("tom",.26+(i-12)*.06,(i-13)*.16));
  if(!i&&bar%8===0&&bar&&(party||drive>.3))add(drum("cymbal",.32,.24));
  return out;
}
// Short phrases that answer something you did. Beat, instrument, note, level, ring.
export type Sting="win"|"fail"|"parcel"|"start"|"step";
type Cued=[number,Tuned|"kit",number|string,number,number?];
const chord=(at:number,notes:number[],level:number,ring?:number):Cued[]=>notes.map(n=>[at,"brass",n,level,ring]);
export const stings:Record<Sting,{score:Cued[];hush:number}>={
  win:{hush:2.5,score:[...chord(0,[60,64,67],.8,.11),...chord(.16,[60,64,67],.7,.09),...chord(.32,[65,69,72],.85,.24),...chord(.64,[67,72,76],1),...[72,76,79,84,88].map((n,i):Cued=>[.64+i*.075,"pan",n,.7]),[0,"kit","kick",.8],[.32,"kit","kick",.7],[.64,"kit","kick",1],[.64,"kit","cymbal",.6],[0,"bass",36,.8,.12],[.32,"bass",41,.8,.24],[.64,"bass",36,1]]},
  fail:{hush:2.6,score:[[0,"brass",58,.8,.22],[.3,"brass",57,.8,.22],[.6,"brass",56,.8,.22],[.9,"brass",55,.95],[.9,"brass",49,.6],[0,"bass",34,.7,.2],[.3,"bass",33,.7,.2],[.6,"bass",32,.7,.2],[.9,"bass",31,.95],[.9,"kit","tom",.6],[1.35,"kit","block",.5],[1.5,"kit","block",.34]]},
  parcel:{hush:0,score:[[0,"pan",79,.8],[.07,"pan",84,.8],[.14,"pan",88,.8],[.28,"pan",91,.95],[.28,"kit","shaker",.4]]},
  start:{hush:.7,score:[[0,"kit","block",.6],[.14,"kit","block",.45],...chord(.28,[55,60,64],.8,.1),...chord(.44,[57,62,65],.8,.1),...chord(.6,[59,65,67],.95,.34),[.6,"kit","kick",.9],[.6,"bass",43,.9,.3]]},
  step:{hush:0,score:[[0,"pan",72,.55],[.1,"pan",79,.65]]},
};
// Every note a mood can call for, and the bar it first turns up in.
const known:Partial<Record<Mode,[string,number][]>>={};
export function parts(mode:Mode){
  const seen=new Map<string,number>(),bars=changes[mode].length===4?8:32;
  if(!known[mode]){for(let bar=0;bar<bars;bar++)for(let i=0;i<16;i++)for(const {key} of score(mode,bar,i,1))if(!seen.has(key))seen.set(key,bar);known[mode]=[...seen]}
  return known[mode]!;
}
const reach=.26;
// Plays a little ahead of itself, so a slow frame never moves the beat.
export class Groove {
  stage:Stage;bank:Bank;mode:Mode="day";drive=0;bar=0;step=0;next=0;bpm=tempo.day;ready=false;wait=0;rest=0;crash=false;calm=0;
  constructor(stage:Stage,bank:Bank){this.stage=stage;this.bank=bank}
  // Asks for every note the next bars could need, the backbone first.
  gather(mode:Mode){
    let left=0;
    for(const [key,bar] of parts(mode)){
      const shelf=this.bank.ask(key,key.startsWith("kit:")?2:1,(mode===this.mode?.1:3.2)+Math.min(.8,bar*.04));
      if(bar<2&&!shelf.takes.length&&shelf.tries<3)left++;
    }
    return left;
  }
  put(h:Hit,at:number,bus:Bus="music"){
    const {audio}=this.stage;
    this.bank.ask(h.key,1,.5);
    this.stage.play(this.bank.pick(h.key),{bus,level:h.level*(1+.09*gauss(Math.random)),rate:h.rate*(1+.0011*gauss(Math.random)),delay:Math.max(0,at+h.late-audio.currentTime+.003*Math.random()),pan:h.pan,hold:h.hold,echo:h.echo,cut:h.cut});
  }
  // A hole where the music was. It comes back in on the next beat it can.
  // One wreck earns it. A string of them does not.
  drop(seconds:number,crash=true,force=false){
    const now=this.stage.audio.currentTime;if(!force&&now<this.calm)return;
    this.rest=Math.max(this.rest,now+seconds);this.calm=this.rest+7;this.crash||=crash;
  }
  sting(name:Sting,muted=false){
    const {score,hush}=stings[name],now=this.stage.audio.currentTime+.02,bus=muted?"ui":"music";
    if(hush)this.drop(hush,name!=="fail",true);
    for(const [at,kind,note,level,hold] of score){
      const h=kind==="kit"?drum(note as string,level):tuned(kind,note as number,level*1.15,kind==="pan"?.1:0,hold);
      this.bank.soon(h.key,()=>this.put({...h,level:h.level*(muted?.8:1)},now+at,bus),.35,1);
    }
  }
  update(mode:Mode,drive:number,dt:number,on:boolean){
    const now=this.stage.audio.currentTime;
    this.drive+=(drive-this.drive)*(1-Math.exp(-dt/(drive>this.drive?.9:3.4)));
    if(!on){this.ready=false;return}
    if(!this.ready){
      if(!this.wait){this.wait=now+3;this.mode=mode}
      if(this.gather(this.mode)&&now<this.wait)return;
      this.ready=true;this.wait=0;this.bar=this.step=0;this.bpm=tempo[this.mode];this.next=now+.06;
      for(const m of Object.keys(tempo) as Mode[])if(m==="chase"||m===mode)this.gather(m);
    }
    if(this.next<now-.3){this.next=now+.05}
    while(this.next<now+reach){
      // A chase cannot wait for the end of the bar. Anything else can.
      if(mode!==this.mode&&(this.step===0||mode==="chase"&&this.step%4===0)){this.mode=mode;this.bar=this.step=0;this.bpm=tempo[mode];this.gather(mode)}
      const tick=15/this.bpm,at=this.next+(this.step%2?tick*swing[this.mode]*2:0);
      this.bpm+=(tempo[this.mode]*(1+.05*this.drive)-this.bpm)*.03;
      if(at>=this.rest){
        if(this.crash&&this.step%4===0){this.crash=false;this.put(drum("cymbal",.5,.2),at);this.put(drum("kick",.9),at)}
        for(const h of score(this.mode,this.bar,this.step,this.drive))this.put(h,at);
      }
      this.next+=tick;if(++this.step===16){this.step=0;this.bar++}
    }
  }
}
