import {clamp} from "../../../city/spatial.ts";
import type {Bank} from "./bank.ts";
import {gauss} from "./dsp.ts";
import {climb,needs,play,real,sheet,songs,verses,type Part,type Song} from "./songs.ts";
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
export type Sting="win"|"fail"|"parcel"|"start"|"step"|"scene"|"title";
type Cued=[number,Tuned|"kit",number|string,number,number?];
const chord=(at:number,kind:Tuned,notes:number[],level:number,ring?:number):Cued[]=>notes.map(n=>[at,kind,n,level,ring]);
export const stings:Record<Sting,{score:Cued[];hush:number}>={
  win:{hush:2.6,score:[...chord(0,"brass",[58,62,65],.7,.24),...chord(.3,"brass",[60,64,67],.75,.24),...chord(.6,"brass",[60,65,69],.95),...chord(.6,"pad",[53,60,65,69],.9),[0,"lead",74,.7,.26],[.3,"lead",76,.7,.26],[.6,"lead",81,.9],[0,"bass",34,.85,.26],[.3,"bass",36,.85,.26],[.6,"bass",41,1],[0,"kit","kick",.7],[.3,"kit","kick",.75],[.6,"kit","kick",1],[.6,"kit","cymbal",.55]]},
  fail:{hush:2.4,score:[...chord(0,"brass",[53,57],.7,.3),...chord(.36,"brass",[52,55],.7,.3),...chord(.72,"brass",[45,50],.95),[0,"bass",38,.8,.3],[.36,"bass",36,.8,.3],[.72,"bass",33,1],[.72,"pad",57,.8],[0,"kit","tom",.5],[.36,"kit","tom",.5],[.72,"kit","kick",.9]]},
  parcel:{hush:0,score:[[0,"tine",74,.8],[.09,"tine",81,.95],[0,"kit","shaker",.3]]},
  start:{hush:.6,score:[[0,"kit","tom",.5],[.16,"kit","tom",.62],[.32,"kit","kick",.95],...chord(.32,"brass",[50,57,62],.75,.36),[.32,"bass",38,.95,.5]]},
  step:{hush:0,score:[[0,"tine",69,.6],[.11,"tine",74,.7]]},
  // A name on the screen has some weight. The big one gets the first notes of the tune that everything comes back to.
  scene:{hush:0,score:[[0,"kit","boom",.42],...chord(0,"pad",[50,57,62],.6)]},
  title:{hush:2.8,score:[[0,"kit","boom",1],[0,"kit","cymbal",.6],...chord(0,"brass",[50,57,62],.7),...chord(0,"pad",[50,57,62,64],1.1),[0,"bass",38,1],[.24,"tine",74,.8],[.59,"tine",74,.8],[.94,"tine",72,.75],[1.18,"tine",69,1]]},
};
// With the music switched off there is no band. What you did still gets an answer: one soft note.
const nod:Partial<Record<Sting,number>>={win:81,fail:57,parcel:81,start:69,step:74};
// Every note the score can call for, and the level that first needs it.
let known:[string,number][];
export function parts(){
  if(known)return known;const seen=new Map<string,number>();
  for(const edge of [0,1])for(const level of [0,.15,.3,.45,.6,.75,.9,1])for(let bar=0;bar<16;bar++)for(let i=0;i<16;i++)for(const {key} of score(bar+16,i,level,edge))if(!seen.has(key))seen.set(key,edge?1.1:level);
  return known=[...seen];
}
// Who may take a voice from whom when there are too few: a tune is worth more than a shaker, and strings that hold a whole bar are missed at once.
const worth=(key:string)=>/^(sing|bass):/.test(key)||/^kit:(kick|snare)/.test(key)?5:/^bow:/.test(key)?4:/^(lead|keys|brass|pad):/.test(key)?2.4:/^kit:(shaker|hat|brush)/.test(key)?.6:1;
// A watch is smaller than the meter in a taxi, and always at your ear.
const watch=1.5;
const reach=.26,takes=(key:string)=>/^kit:(?!riser|swell|boom)/.test(key)?2:1;
// What the music should know: the song the story asked for, how close the trouble is, whether somebody is speaking, and what may be needed next: "strip" or, for a song that will come in on its refrain, "strip:chorus".
// `left` is how many seconds a job has to go, if somebody is counting.
export type Scene={song?:string;edge?:number;talk?:boolean;ahead?:string[];left?:number;film?:boolean};
// Plays a little ahead of itself, so a slow frame never moves the beat.
export class Groove {
  stage:Stage;bank:Bank;bar=0;step=0;next=0;bpm=tempo(0);ready=false;wait=0;rest=0;crash=false;calm=0;
  song="";part:Part="verse";lift=0;laps=0;tall=0;raised=-9;runs=0;turns=0;rounds=0;forks=0;heard=0;entered=-9;named=false;want="";since=0;asked?:Part;snap=false;surge=0;talk:0|1|2=0;grow=false;
  // When somebody asked for silence, whether it has fallen yet, and the song it fell on.
  still=0;silent=false;film=false;left?:{song:string;laps:number;heard:number;at:number};
  // A part that goes round until it is let go, and a chorus that is kept for its moment.
  hold?:Part;save=false;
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
  // The same for a song, in the order its parts are heard. With `from` only the two bars it opens on have to be there. The rest is drawn while they play.
  stock(name:string,rank:number,lift=0,from?:Part){
    let left=0;this.bank.ask("kit:boom",1,rank+.2);
    for(const [key,k] of needs(name,lift,from)){const shelf=this.bank.ask(key,takes(key),rank+k*.04);if(!(from&&k)&&!shelf.takes.length&&shelf.tries<3)left++}
    return left;
  }
  // The first two bars of a song that is not far off, kept on the shelf however full it is. Whatever nobody has asked for lately makes room.
  prime(next:string){const [name,part="intro"]=next.split(":");if(name!==this.song)for(const [key,k] of needs(name,0,part as Part)){if(k)break;this.bank.ask(key,1,3)}}
  // The part a song comes in on: what was asked for, its refrain if it was here a moment ago, and otherwise from the top or from the middle of the trouble.
  opens(name:string,level:number,edge:number,at:number):Part{const s=songs[name];return this.asked??(this.left?.song===name&&at-this.left.at<12&&!s.calm?"chorus":(s.tense?edge>s.tense:level>.72&&!s.calm)?"build":"intro")}
  put(h:Hit,at:number,bus:Bus="music"){
    const {audio}=this.stage;let {pan,level}=h;
    this.bank.ask(h.key,1,.05);
    if(h.key==="kit:meter"&&h.rate!==watch&&this.meter){pan=this.meter.pan;level*=this.meter.level}
    // Nobody sings over a line.
    if(this.talk)level*=h.key.startsWith("sing:")?this.talk>1?.6:.35:this.talk<2&&/^(lead|brass|bar):/.test(h.key)?.7:1;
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
    if(muted){const h=nod[name]&&tuned("tine",nod[name],.2);if(h)this.bank.soon(h.key,()=>this.put(h,this.stage.audio.currentTime,"ui"),.5,1);return}
    const {audio}=this.stage,key=this.song?songs[this.song].key+climb(this.song,this.size):0,{score,hush}=stings[name],now=audio.currentTime+.02;
    // The refrain is coming in under the name of the film, or has just done so. Then nothing stops for it.
    // Nobody is counted in over the end of a refrain either.
    if(name==="start"&&this.song&&!this.want)return;
    if(name==="title"&&this.song){if(this.asked==="chorus"){this.named=true;return}if(this.part==="chorus"&&audio.currentTime<this.entered+.6){this.bells(this.entered);return}}
    if(hush)this.drop(hush,name!=="fail"&&name!=="title",true);
    for(const [at,kind,note,level,hold] of score){
      const h=kind==="kit"?drum(note as string,level):tuned(kind,note as number+key,level*1.15,0,hold);
      this.bank.soon(h.key,()=>this.put(h,now+at),.35,1);
    }
  }
  // The bells of the title ring the first notes of the tune along with the band, an octave up.
  bells(at:number){const up=12+songs[this.song].key+climb(this.song,this.size);for(const [late,kind,note,level] of stings.title.score)if(kind==="tine")this.put(tuned(kind,note as number+up,level*1.15),at+late-.24);this.named=false}
  // Now: the jump, the overtake, the top of the clouds. The chorus comes in on the next beat, whatever was playing.
  hit(){this.still=0;this.snap=true;this.asked="chorus";this.surge=this.stage.audio.currentTime+9}
  // On the next beat the band stops dead, or falls back on what the song has for holding one's breath. Rain and engines go on.
  hush(){this.still=this.stage.audio.currentTime;this.snap=true;this.grow=false;this.surge=0;this.asked=undefined}
  // And in again: with the refrain on the next beat if it was there or on its way there, and from the verse if not.
  back(){
    if(!this.still)return;this.still=0;
    // A song that was cleared in the meantime does not come back to say goodbye.
    if(this.silent&&!this.want)this.leave("");
    const s=songs[this.song] as Song|undefined,next=songs[this.want] as Song|undefined;if(!next){this.snap=false;return}
    if(s!==next)this.land(next)
    else if(this.part==="hush"||!s.calm&&(this.part==="chorus"||this.part==="build"&&!s.tense))this.hit();else{this.snap=true;this.asked="verse"}
  }
  // Another song than the one that fell silent, or one that was still being drawn when it did. It is not late for its own moment.
  land(s:Song){if(s.calm||s.tense){this.snap=true;this.asked="verse"}else this.hit()}
  // The wheel is his. If the band is playing at all, this is what it was working up to.
  start(){const s=songs[this.want] as Song|undefined;if(s&&!s.calm&&!s.tense&&!this.still&&(this.part!=="chorus"||this.song!==this.want))this.hit()}
  // A push: the parts that come in with more going on stay in for a while.
  nudge(seconds:number){this.surge=Math.max(this.surge,this.stage.audio.currentTime+seconds)}
  // A part by name, on the next bar line. A refrain that has only just begun is not begun again.
  go(part:Part){this.still=0;if(part!=="chorus"||this.part!==part||this.song!==this.want||this.bar>3)this.asked=part}
  // Another take: the drums count him back in and the refrain is not far behind. Not in a quiet song.
  again(song:string){const s=songs[song] as Song|undefined;if(s&&!s.calm&&!s.tense)this.go("build")}
  // One lap further: more players, from the third a step up, and in the last the whole city. The refrain brings them in as soon as they are here.
  // Another take of an earlier lap goes back to the players of that lap.
  raise(to=this.laps+1){
    const now=this.stage.audio.currentTime;if(!this.song||to===this.laps)return;if(to<this.laps){this.laps=to;this.grow=false;this.raised=-9;this.stock(this.song,.3,to);return}if(now-this.raised<2)return;
    this.raised=now;this.laps=Math.min(3,to);this.grow=this.laps>this.lift;this.stock(this.song,.3,this.laps);
  }
  // How big the band is. Without laps to count it grows a little every time the refrain comes round.
  get size(){return songs[this.song].laps?this.lift:this.tall}
  get grown(){return this.grow&&this.part!=="hush"&&!this.still&&!this.stock(this.song,.2,this.laps)}
  enter(part:Part,at:number,cut=this.step>0){
    const s=songs[this.song],list=verses.filter(p=>s.parts[p]);let now=real(this.song,part);
    // The verses take turns.
    if(now==="verse")now=list[this.turns++%list.length];
    this.rounds=verses.includes(now)?this.rounds+1:0;this.runs=now==="chorus"?this.runs+1:0;
    if(this.lift!==this.laps&&!this.stock(this.song,.2,this.laps)){this.lift=this.laps;this.grow=false}
    // A step up has to be drawn first. Until then the refrain stays where it was.
    if(now==="chorus"){const to=Math.min(3,this.heard++);if(climb(this.song,to)===climb(this.song,this.tall)||!this.stock(this.song,.2,to))this.tall=to}
    this.part=now;this.bar=this.step=0;this.entered=at;this.silent=false;if(cut)this.stage.clip(at);if(this.named&&now==="chorus")this.bells(at);
    if(now==="chorus"&&at>=this.rest)if(cut)this.slam(.8,at);else this.put(drum("boom",.42),at);
  }
  slam(level:number,at:number){this.put(drum("boom",level),at);this.put(drum("cymbal",.6,.2),at);this.put(drum("cymbal",.45,-.5),at+.01)}
  // What comes next, decided on a bar line. `edge` is how close the trouble is.
  turn(level:number,edge:number,set:boolean,at:number){
    const {want,song,part}=this,snap=this.snap,s=songs[song] as Song|undefined;
    if(this.still){
      // Another song asked for since then ends the silence by itself. The sound card's clock moves on between a cue and the frame it belongs to, so a tenth of a second later is still the same moment.
      if(want&&want!==song&&this.since>this.still+.1)this.still=0;
      else{
        this.snap=false;if(s?.parts.hush&&want===song){if(part!=="hush")this.enter("hush",at,true);return}
        if(!this.silent)this.stage.clip(at);this.silent=true;if(!want){if(song)this.left={song,laps:this.laps,heard:this.heard,at};this.leave("")}return;
      }
    }
    // The next song is not ready. The old one stops all the same and does not come back to fill the gap: everybody holds their breath.
    if(want&&want!==song&&!set){if(!this.silent){this.stage.clip(at);this.leave("");this.silent=true}return}
    if(want!==song&&(set||!want)){
      if(!want&&s?.parts.outro&&!this.silent){
        // A blow on the very last note: one big chord, and it rings out.
        if(snap&&part!=="outro"){this.snap=false;this.asked=undefined;this.enter("outro",at,true);this.bar=Math.max(0,sheet(song,"outro")!.bars-2);this.slam(.9,at);return}
        // A song says goodbye before it leaves, unless another one is waiting.
        // Nor does it leave in the middle of its refrain. Out on the street it sings to the end, and in a film to the end of the phrase.
        const more=part==="chorus"&&this.bar<sheet(song,part)!.bars&&(!this.film||!s.calm&&this.bar%4);if(more)return;
        if(part!=="outro"){this.enter("outro",at);return}if(this.bar<sheet(song,"outro")!.bars)return;
      }
      if(this.step)this.stage.clip(at);const {left}=this,again=left?.song===want&&at-left.at<12,next=songs[want] as Song|undefined,first=next&&this.opens(want,level,edge,at);this.leave(want);if(again){this.lift=this.laps=left!.laps;this.heard=left!.heard;this.tall=Math.min(3,Math.max(0,left!.heard-1))}this.left=undefined;this.snap=false;this.asked=undefined;
      if(next){this.bpm=next.bpm;this.stage.tempo(this.bpm);this.enter(first!,at)}else this.bpm=tempo(level);
      return;
    }
    // A song that is still being drawn keeps its place in the queue: it begins with what was asked for.
    if(!s){if(snap){this.snap=false;if(!want)this.asked=undefined;this.crash=true}return}
    if(this.asked){const to=this.asked;this.asked=undefined;this.snap=false;this.enter(to,at);return}
    if(this.step)return;
    const {calm,tense,parts}=s,over=this.bar>=sheet(song,part)!.bars,pair=over||this.bar>0&&this.bar%2===0,verse=verses.includes(part);this.stock(song,.5,this.size);if(!s.laps&&this.heard)this.stock(song,1.4,Math.min(3,this.heard));
    // A refrain that has only just come in is heard for four bars first.
    if(this.grow&&this.grown&&(part!=="chorus"||this.bar>3)){this.runs=0;this.enter("chorus",at,true)}
    // In a song for sneaking only trouble counts. Two bars after somebody looks round the strings are there, and two bars after he loses interest it is only the clock.
    else if(tense&&(verse||part==="build"||part==="chorus")){
      const seen=edge>tense||at<this.surge;
      if(verse&&pair&&seen)this.enter("build",at);else if(part==="chorus"&&pair&&!seen&&edge<tense*.6)this.enter("verse",at);
      else if(over)this.enter(!seen||verse?"verse":part==="build"?"chorus":"build",at);
    }
    else if(verse&&!calm&&pair&&level>.68&&!this.save)this.enter("build",at);
    else if(!over||part==="hush")return;
    else if(this.save&&(verse||part==="bridge"))this.enter(verse?"bridge":"verse",at);
    else if(this.hold===part)this.enter(part,at);
    else if(part==="intro")this.enter(level>.6&&!calm&&!this.save?"build":"verse",at);
    else if(verse)this.enter(calm||level>.5||this.rounds>1&&level>.2?"build":"verse",at);
    // Twice round only when it matters. After that a bridge and a verse take turns, so that the tune is missed before it returns.
    // On the last lap there is no time for either.
    else if(part==="chorus")this.enter(this.lift>2?"build":!calm&&level<.42?"verse":!calm&&this.runs===1&&level>.78?"chorus":this.forks++%2===0&&parts.bridge?"bridge":"verse",at);
    else this.enter(part==="bridge"?"build":part==="build"?"chorus":"verse",at);
  }
  leave(song:string){this.song=song;this.bar=this.step=0;this.lift=this.laps=this.tall=this.runs=this.turns=this.rounds=this.forks=this.heard=0;this.grow=false}
  // The very next beat, even if it has been laid out already. What lies beyond it is taken back.
  strike(now:number){
    const tick=15/this.bpm,all=this.bar*16+this.step,s=songs[this.song] as Song|undefined;let k=this.step%4;while(k+4<=all&&this.next-(k+4)*tick>now+.03)k+=4;if(this.next-k*tick<=now+.03)k=0;
    // The chorus is already on. It takes the blow without starting again.
    if(s&&this.want===this.song&&this.part==="chorus"&&this.asked==="chorus"&&this.lift===this.laps&&!this.silent){this.snap=false;this.asked=undefined;this.slam(.7,this.next+(k?-k:(4-this.step%4)%4)*tick);return}
    if(k){this.next-=k*tick;this.bar=Math.floor((all-k)/16);this.step=(all-k)%16;this.stage.clip(this.next)}
  }
  update(level:number,on:boolean,{song="",edge=0,talk=false,ahead=[],left=0,film=false}:Scene={}){
    const now=this.stage.audio.currentTime,want=song in songs?song:"";this.talk=talk?edge>.5?2:1:0;this.film=film;
    if(!on){this.ready=this.silent=false;this.song="";this.still=0;return}
    // Another song is another picture: it cuts in on the next beat.
    if(want!==this.want){this.want=want;this.since=now;if(want&&want!==this.song)this.snap=true}
    // The last ten seconds are heard: the band closes in, and a clock counts the beats, then twice as many.
    const hurry=left>0&&left<=10;if(hurry)level=Math.max(level,.92-.02*left);
    if(now<this.surge)level=Math.max(level,.86);
    const late=now-this.since,set=want===this.song||(want?!this.stock(want,.02,this.laps,this.opens(want,level,edge,now))||late>5:!this.gather(level)||late>5);
    if(!this.ready){
      if(!this.wait)this.wait=now+3;
      if(want?!set:this.gather(level)&&now<this.wait)return;
      this.ready=true;this.wait=0;this.song="";this.bar=this.step=0;this.bpm=tempo(level);this.next=now+.06;
    }
    if(this.next<now-.3)this.next=now+.05;if(this.silent&&!this.still&&!want)this.silent=false;
    // In a silence there is no beat to wait for.
    if(this.silent&&set&&want&&want!==this.song){this.snap=true;if(!this.still){this.step=0;this.next=now+.04}}if(this.snap)this.strike(now);
    while(this.next<now+reach){
      if(!this.step||this.snap&&this.step%4===0)this.turn(level,edge,set,this.next);
      const now=songs[this.song],tick=15/this.bpm,at=this.next+(this.step%2?tick*(now?now.swing??0:.08):0);
      if(!now)this.bpm+=(tempo(level)-this.bpm)*.05;
      // A silence or a goodbye does not clear the shelf of the song that is in it.
      if(this.step%4===0&&want===this.song){if(want&&this.silent)this.stock(want,.6,this.size);for(const next of ahead)this.prime(next)}else if(this.step%4===0&&this.part==="outro"&&this.song)this.stock(this.song,.6,this.size);
      if(at>=this.rest&&!this.silent){
        if(this.crash&&this.step%4===0){this.crash=false;this.put(drum("cymbal",.5,.2),at);this.put(drum("kick",.9),at)}
        // Round the last corner: the new players are counted in.
        if(now&&this.step>9&&this.grow&&this.grown&&(this.part!=="chorus"||this.bar>2))this.put(drum(this.step%2?"tom":"snare",.3+.07*(this.step-9),(this.step-13)*.15),at);
        if(hurry&&this.step%(left>5?4:2)===0)this.put({...drum("meter",this.step%4?1.2:1.7,.2),rate:watch},at);
        for(const h of now?play(this.song,this.part,this.bar,this.step,level,this.size):score(this.bar,this.step,level,edge))this.put(h,at);
      }
      this.next+=tick;if(++this.step===16){this.step=0;this.bar++}
    }
  }
}
