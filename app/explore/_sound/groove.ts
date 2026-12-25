import {clamp} from "../../../city/spatial.ts";
import type {Bank} from "./bank.ts";
import {gauss} from "./dsp.ts";
import {climb,needs,play,sheet,songs,type Part} from "./songs.ts";
import type {Bus,Stage} from "./stage.ts";
import {drum,tuned,type Hit,type Tuned} from "./tuning.ts";

// One score in D minor and one number to play it by. At nothing it is a held chord and a few notes on the
// electric piano. Bass, drums, a muted guitar, a running figure, the tune and the horns come in as it rises.
// How far the soft parts sink under a kick, for how long, and how fast they go and return.
export const pump={depth:.5,hold:.05,down:.008,up:.085};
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
export const tempo=(level:number)=>98+30*level;

// Everything that sounds on one step. `edge` is how close the trouble is, whatever the speed.
export function score(bar:number,i:number,level:number,edge=0):Hit[]{
  const n=bar%16,[root,held]=changes[n],out:Hit[]=[],on=(...steps:number[])=>steps.includes(i),add=(...hits:Hit[])=>out.push(...hits);
  // How far in a layer is, between the level it starts at and the level it is all there.
  const up=(from:number,to:number)=>clamp((level-from)/(to-from)),last=n%4===3,off=i%4===2,beat=15/tempo(level);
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
  // Trouble has a sound of its own: a clock, a heartbeat, and low strings that will not leave the note next door alone.
  const near=clamp((edge-.15)/.35),close=clamp((edge-.55)/.3);
  if(near){
    if(i%2===0)add(drum("meter",(i%4?.16:.3)*near,.16));
    if(on(0,2))add({...drum("kick",.62*near),cut:420});
    add({...tuned("bow",i%16>11&&n%2?51:50,(i%4===0?.62:.34)*near,i%2?.4:-.4,beat*.8,1500+2600*level),fade:.03});
    if(!i)add(tuned("bow",38,.9*near,0,beat*15,900+900*level));
  }
  if(close){
    if(i%4===3||last&&i>9)add(drum("tom",.34*close,-.3));
    if(!i&&n%2)for(const p of [74,75])add(tuned("bow",p,.3*close,p===74?-.5:.5,beat*16,5200));
  }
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
  for(const edge of [0,1])for(const level of [0,.15,.3,.45,.6,.75,.9,1])for(let bar=0;bar<16;bar++)for(let i=0;i<16;i++)for(const {key} of score(bar+16,i,level,edge))if(!seen.has(key))seen.set(key,edge?1.1:level);
  return known=[...seen];
}
// Who may take a voice from whom when there are too few: a tune is worth more than a shaker.
const worth=(key:string)=>/^(sing|bass):/.test(key)||/^kit:(kick|snare)/.test(key)?5:/^(lead|keys|brass|pad):/.test(key)?2.4:/^kit:(shaker|hat|brush)/.test(key)?.6:1;
const reach=.26,takes=(key:string)=>/^kit:(?!riser|swell|boom)/.test(key)?2:1;
// What the music should know: the song the story asked for, how close the trouble is, whether somebody is speaking, and what may be needed next.
export type Scene={song?:string;edge?:number;talk?:boolean;ahead?:string};
// Plays a little ahead of itself, so a slow frame never moves the beat.
export class Groove {
  stage:Stage;bank:Bank;bar=0;step=0;next=0;bpm=tempo(0);ready=false;wait=0;rest=0;crash=false;calm=0;
  song="";part:Part="verse";lift=0;laps=0;runs=0;rounds=0;want="";since=0;asked?:Part;snap=false;surge=0;talk=false;
  // Where the taxi is, for the meter that ticks in the quiet song.
  meter?:{pan:number;level:number};
  constructor(stage:Stage,bank:Bank){this.stage=stage;this.bank=bank}
  // Asks for every note, those of the level being played first.
  gather(level:number){
    let left=0;
    for(const [key,at] of parts()){
      const shelf=this.bank.ask(key,takes(key),at<=level+.05?.1:.6+at);
      if(at<=level&&!shelf.takes.length&&shelf.tries<3)left++;
    }
    return left;
  }
  // The same for a song, in the order its parts are heard.
  stock(name:string,rank:number,lift=0){
    let left=0;
    for(const [key,k] of needs(name,lift)){const shelf=this.bank.ask(key,takes(key),rank+k*.04);if(!shelf.takes.length&&shelf.tries<3)left++}
    return left;
  }
  put(h:Hit,at:number,bus:Bus="music"){
    const {audio}=this.stage;let {pan,level}=h;
    this.bank.ask(h.key,1,.05);
    if(h.key==="kit:meter"&&this.meter){pan=this.meter.pan;level*=this.meter.level}
    // Nobody sings over a line.
    if(this.talk)level*=h.key.startsWith("sing:")?.35:/^(lead|brass|bar):/.test(h.key)?.7:1;
    const delay=Math.max(0,at+h.late-audio.currentTime+.003*Math.random());
    if(bus==="music"&&h.key==="kit:kick"&&level>.4&&this.song)this.stage.pump(audio.currentTime+delay,pump);
    const take=this.bank.pick(h.key),cast={...h,bus,level:level*(1+.09*gauss(Math.random)),rate:h.rate*(1+.0011*gauss(Math.random)),delay,pan,rank:level*worth(h.key)};
    if(take?.numberOfChannels===1&&h.key.startsWith("sing:"))[-.7,.7].forEach((pan,i)=>this.stage.play(take,{...cast,pan,level:cast.level*.74,rate:i?.9972:1.0014,delay:delay+i*.013}));
    else this.stage.play(take,cast);
  }
  // One wreck stops the music until the next beat. A string of them does not. A song only catches its breath.
  drop(seconds:number,crash=true,force=false){
    const now=this.stage.audio.currentTime;if(!force&&now<this.calm)return;
    this.rest=Math.max(this.rest,now+seconds*(this.song&&!force?.3:1));this.calm=this.rest+7;this.crash||=crash;
  }
  sting(name:Sting,muted=false){
    const {score,hush}=stings[name],now=this.stage.audio.currentTime+.02,bus=muted?"ui":"music",key=this.song?songs[this.song].key+climb(this.song,this.lift):0;
    if(hush)this.drop(hush,name!=="fail",true);
    for(const [at,kind,note,level,hold] of score){
      const h=kind==="kit"?drum(note as string,level):tuned(kind,note as number+key,level*1.15,0,hold);
      this.bank.soon(h.key,()=>this.put({...h,level:h.level*(muted?.8:1)},now+at,bus),.35,1);
    }
  }
  // Now: the jump, the overtake, the top of the clouds. The chorus comes in on the next beat, whatever was playing.
  hit(){this.snap=true;this.asked="chorus";this.surge=this.stage.audio.currentTime+9}
  // A push: the parts that come in with more going on stay in for a while.
  nudge(seconds:number){this.surge=Math.max(this.surge,this.stage.audio.currentTime+seconds)}
  // A part by name, on the next bar line.
  go(part:Part){this.asked=part}
  // One lap further: more players, and from the third a step up.
  raise(){this.laps=Math.min(3,this.laps+1);if(this.song)this.stock(this.song,.3,this.laps)}
  enter(part:Part,at:number){
    const s=songs[this.song],real:Part=s.parts[part]?part:part==="build"?"chorus":"verse",cut=this.step>0;
    this.rounds=real==="verse"?this.rounds+1:0;if(real==="chorus")this.runs++;if(real==="bridge")this.runs=0;
    if(this.lift!==this.laps&&!this.stock(this.song,.2,this.laps))this.lift=this.laps;
    this.part=real;this.bar=this.step=0;if(cut)this.stage.clip(at);
    if(real==="chorus"&&at>=this.rest){this.put(drum("boom",cut?.8:.42),at);if(cut){this.put(drum("cymbal",.6,.2),at);this.put(drum("cymbal",.45,-.5),at+.01)}}
  }
  // What comes next, decided on a bar line.
  turn(level:number,set:boolean,at:number){
    const {want,song,part}=this,snap=this.snap;
    if(want!==song&&set){
      // A song says goodbye before it leaves, unless another one is waiting.
      if(!want&&!snap&&songs[song].parts.outro){if(part!=="outro"){this.enter("outro",at);return}if(this.bar<sheet(song,"outro")!.bars)return}
      if(this.step)this.stage.clip(at);this.song=want;this.bar=this.step=0;this.lift=this.laps=this.runs=this.rounds=0;this.snap=false;const first=this.asked;this.asked=undefined;
      if(want){this.bpm=songs[want].bpm;this.stage.tempo(this.bpm);this.enter(first??(level>.72&&!songs[want].calm?"build":"intro"),at)}else this.bpm=tempo(level);
      return;
    }
    if(!song){if(snap){this.snap=false;this.asked=undefined;this.crash=true}return}
    // The chorus is already on. It takes the blow without starting again.
    if(snap&&part==="chorus"&&this.asked==="chorus"&&this.lift===this.laps){this.asked=undefined;this.snap=false;this.put(drum("boom",.7),at);this.put(drum("cymbal",.55,.3),at);return}
    if(this.asked){const to=this.asked;this.asked=undefined;this.snap=false;this.enter(to,at);return}
    if(this.step)return;
    const {calm}=songs[song],over=this.bar>=sheet(song,part)!.bars;this.stock(song,.5,this.lift);
    if(part==="verse"&&!calm&&this.bar&&this.bar%2===0&&level>.68)this.enter("build",at);
    else if(!over||part==="hush")return;
    else if(part==="intro")this.enter(level>.6&&!calm?"build":"verse",at);
    else if(part==="verse")this.enter(calm||level>.5||this.rounds>1&&level>.2?"build":"verse",at);
    else if(part==="chorus")this.enter(calm?this.runs%2&&songs[song].parts.bridge?"bridge":"verse":level<.42?"verse":this.runs%2?"chorus":"bridge",at);
    else this.enter(part==="bridge"?"build":part==="build"?"chorus":"verse",at);
  }
  update(level:number,on:boolean,{song="",edge=0,talk=false,ahead=""}:Scene={}){
    const now=this.stage.audio.currentTime,want=song in songs?song:"";this.talk=talk;
    if(!on){this.ready=false;this.song="";return}
    if(want!==this.want){this.want=want;this.since=now}
    if(now<this.surge)level=Math.max(level,.86);
    // The next song is drawn while the old music plays on.
    const late=now-this.since,set=want===this.song||(want?!this.stock(want,.02,this.laps)||late>8:!this.gather(level)||late>5);
    if(!this.ready){
      if(!this.wait)this.wait=now+3;
      if(want?!set:this.gather(level)&&now<this.wait)return;
      this.ready=true;this.wait=0;this.song="";this.bar=this.step=0;this.bpm=tempo(level);this.next=now+.06;
    }
    if(this.next<now-.3)this.next=now+.05;
    while(this.next<now+reach){
      if(!this.step||this.snap&&this.step%4===0)this.turn(level,set,this.next);
      const now=songs[this.song],tick=15/this.bpm,at=this.next+(this.step%2?tick*(now?now.swing??0:.08):0);
      if(!now){this.bpm+=(tempo(level)-this.bpm)*.05;if(!this.step&&!(this.bar%2)&&ahead in songs&&this.bank.bytes<this.bank.limit*.6)this.stock(ahead,3.4)}
      if(at>=this.rest){
        if(this.crash&&this.step%4===0){this.crash=false;this.put(drum("cymbal",.5,.2),at);this.put(drum("kick",.9),at)}
        for(const h of now?play(this.song,this.part,this.bar,this.step,level,this.lift):score(this.bar,this.step,level,edge))this.put(h,at);
      }
      this.next+=tick;if(++this.step===16){this.step=0;this.bar++}
    }
  }
}
