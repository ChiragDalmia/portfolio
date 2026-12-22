import type {Event,Game} from "../../../city/game.ts";
import type {Games} from "../../../city/games.ts";
import {clamp} from "../../../city/spatial.ts";
import {specs} from "../../../city/ride.ts";
import type {Story} from "../../../city/story.ts";
import {address,current} from "../../../city/transport.ts";
import {Bank} from "../_sound/bank.ts";
import {Beach} from "../_sound/beach.ts";
import {Ear,footing} from "../_sound/ear.ts";
import {hear,type Heard} from "../_sound/events.ts";
import {Groove,type Mode} from "../_sound/groove.ts";
import {Rider} from "../_sound/rider.ts";
import {follow,Stage,type Cast} from "../_sound/stage.ts";
import {Talk} from "../_sound/talk.ts";
import {Traffic} from "../_sound/traffic.ts";
import type {Hall} from "../_sound/space.ts";

export type Volume=0|1|2|3;
export type Paper="open"|"close"|"move"|"pin"|"stamp"|"over";
const steps=[0,.45,.72,1],halls:Hall[]=["open","street"];
type Mix={stage:Stage;bank:Bank;beach:Beach;traffic:Traffic;rider:Rider;groove:Groove;talk:Talk};
// The whole city by ear. Without a sound card or a worklet it says nothing.
export class Sound {
  small:boolean;audio?:AudioContext;mix?:Mix;levels:{sound:Volume;music:Volume}={sound:2,music:2};ear=new Ear();
  hour=17.6;ground="sand";look=0;at={x:1e9,z:0};slow=0;paused=false;gone=false;index=-1;step=0;greet=0;map=false;lull=0;foot=1;full=0;last=0;
  constructor(small:boolean){this.small=small}
  start(){
    if(this.gone)return;
    try{
      this.audio??=this.open();
      if(this.audio&&this.audio.state!=="running"&&!this.paused)void this.audio.resume().catch(()=>{});
    }catch{}
  }
  open(){
    if(typeof AudioContext==="undefined")return;
    const audio=new AudioContext({latencyHint:"interactive"});
    void current().catch(()=>new Promise(r=>setTimeout(r,3000)).then(()=>current())).then(m=>{
      if(this.gone)return;
      const stage=new Stage(audio,this.small),bank=new Bank(audio,address(m.sound.render),this.small);
      this.mix={stage,bank,beach:new Beach(stage,bank),traffic:new Traffic(stage,bank),rider:new Rider(stage,bank),groove:new Groove(stage,bank),talk:new Talk(stage,bank)};
      this.set(this.levels);void stage.load(address(m.sound.live));
      // The things that happen first, drawn while the opening bars play.
      for(const [key,n] of [["heel:sand",4],["toe:sand",4],["jump",2],["swing",2],["punch",3],["land:body",2],["cloth",2],["crash:car",2],["latch",1],["door",1],["heel:wood",3],["toe:wood",3],["heel:pavement",3],["toe:pavement",3],["break:wood",2],["break:soft",2],["coin",2],["paper:open",1],["paper:close",1],["paper:move",2],["break:metal",2],["smash",1],["splash",2],["pan:78",1],["pan:84",1],["pan:87",1],["pan:90",1]] as const)bank.ask(key,n,1.2);
    }).catch(()=>{});
    return audio;
  }
  set(levels:{sound:Volume;music:Volume}){
    this.levels={...levels};const s=steps[levels.sound],m=steps[levels.music];
    this.mix?.stage.adjust({volume:.8,music:m*.42,engine:s*.8,ambience:s*.62,ui:s*.66},false);
  }
  // Plays a set of layers from one place, each a little different every time.
  put({layers,size,range,dip,drop}:Heard,p:{x:number;y:number;z:number},own:boolean){
    const {stage,bank,groove}=this.mix!,q=own?{d:0,pan:0,level:1,cut:18000}:this.ear.place(p,size,range);
    if(q.level<.012)return;
    // Ten things breaking at once are one crash, not ten.
    const now=stage.audio.currentTime;this.full=Math.max(0,this.full-(now-this.last)*9);this.last=now;
    const share=1/(1+.22*this.full);this.full+=layers.length*.5;
    for(const l of layers){
      const cast:Cast={bus:l.bus??"engine",level:l.level*q.level*share,pan:q.pan*.85,rate:l.rate,delay:(l.delay??0)+q.d/343,cut:Math.min(l.cut??18000,q.cut),echo:l.echo??.12+.14*clamp(q.d/40)};
      bank.soon(l.key,b=>stage.play(b,cast),own?.5:.3,/^(heel|toe):/.test(l.key)?4:3);
    }
    if(dip&&q.level>.3)stage.dip(...dip);
    if(drop&&q.level>.25)groove.drop(drop);
  }
  play(e:Event,game:Game){
    const {mix}=this;if(!mix||this.paused)return;
    try{
      const h=game.hero,c=game.riding,at=c??h,own=Math.hypot(e.x-at.x,e.y-at.y,e.z-at.z)<(e.kind==="punch"||e.kind==="hit"?.1:c?3.2:1.4);
      if(e.kind==="say"){mix.talk.say(e,this.ear,game.time);return}
      if(e.kind==="step"){this.foot*=-1;this.put(hear(e,true,this.ground),{x:e.x,y:e.y,z:e.z},true);return}
      if(!own&&this.ear.place(e,40,600).level<.02)return;
      const heard=hear(e,own,this.ground,c?.model);
      this.put(heard,e,own||heard.sting==="win"||heard.sting==="fail");
      if(heard.sting){mix.groove.sting(heard.sting,!this.levels.music);if(heard.sting==="win")this.greet=mix.stage.audio.currentTime+4.2}
    }catch{}
  }
  update(game:Game,story:Story,games:Games,eye:{x:number;y:number;z:number;yaw:number},dt:number){
    const {mix}=this;if(!mix||this.paused||mix.stage.audio.state!=="running")return;
    try{
      const {stage,bank,beach,traffic,rider,groove}=mix,now=stage.audio.currentTime,h=game.hero,c=game.riding,at=c??h;
      this.ear.set(at,eye);this.time(story,dt);
      const speed=Math.hypot(at.vx,at.vz),moved=Math.hypot(at.x-this.at.x,at.z-this.at.z);
      if(now>this.look&&moved>.8){this.look=now+.1;this.at={x:at.x,z:at.z};this.ground=footing(game,at.x,at.y,at.z)}
      rider.update(game,Math.min(dt,.1),now,this.ground);rider.body(game,now);
      const heat=Math.max(clamp(story.chasers.length/2),clamp((games.heat-2)/3),games.now==="box"?.7:0),chase=story.chasers.length>0||games.cops.length>0;
      const race=games.now==="flat"||games.now==="buoy",mode:Mode=story.party&&story.party<150?"party":chase||games.now==="box"?"chase":this.hour%24>20.7||this.hour%24<5.2?"night":"day";
      const pace=c?clamp(speed/specs[c.model].top):clamp(speed/14)*.3,busy=story.started&&story.index>0?.08:0;
      groove.update(mode,clamp(Math.max(mode==="chase"?.55+.45*heat:0,pace*.85+busy+(c?.turbo?.12:0),race?.75:0,mode==="party"?.85:0,h.state==="chute"?.4:0)),dt,this.levels.music>0);
      if(now<this.slow)return;this.slow=now+.045;
      beach.update(game,story,this.ear,this.hour%24,now,this.ground);
      traffic.update(game,this.ear,now,[...story.chasers,...games.cops].map(v=>v.id));traffic.siren(game,this.ear,now,games.cops);
      this.job(story,now);
      // Music and world sink behind the paper while the map is up.
      follow(stage.tone.frequency,this.map?1100:h.state==="swim"?2600:18000,now,.12);follow(stage.room.frequency,this.map?2400:18000,now,.12);
      this.room(stage,bank);
    }catch{}
  }
  // The same slow clock the sky runs on.
  time(story:Story,dt:number){
    const want=story.done?this.hour+dt/70:story.mission?.hour??17.6;
    if(story.done)this.hour=want>53.9?want-24:want;else this.hour+=clamp(want-this.hour,-1,1)*Math.min(1,dt*.09)+Math.sign(want-this.hour)*Math.min(Math.abs(want-this.hour),dt*.012);
  }
  // A new job counts you in. A new step of it only nods.
  job(story:Story,now:number){
    const {groove}=this.mix!,muted=!this.levels.music;
    if(this.index<0){this.index=story.index;this.step=story.step}
    if(story.index!==this.index){this.index=story.index;this.step=story.step;this.greet=Math.max(this.greet,now+1)}
    else if(story.step>this.step&&story.started){groove.sting("step",muted);this.step=story.step}
    else if(story.step<this.step)this.step=story.step;
    if(this.greet&&now>this.greet){this.greet=0;if(story.started&&!story.done)groove.sting("start",muted)}
  }
  // Echoes are loaded one at a time. Tall streets ring, the beach does not.
  room(stage:Stage,bank:Bank){
    const kind=["asphalt","pavement"].includes(this.ground)&&this.ear.y<14?"street":"open",miss=[kind as Hall,...halls].find(k=>!stage.halls.has(k));
    if(miss){bank.ask("hall:"+miss,1,1.1);const b=bank.pick("hall:"+miss);if(b){stage.furnish(miss,b);bank.drop("hall:"+miss)}}
    stage.space(kind);
  }
  cue(name:Paper){
    const {mix}=this;if(!mix)return;
    if(name==="open"||name==="close")this.map=name==="open";
    const now=mix.stage.audio.currentTime;if(name==="over"&&now<this.lull)return;this.lull=now+.05;
    const key=name==="pin"||name==="stamp"?name:"paper:"+name;
    try{mix.bank.soon(key,b=>mix.stage.play(b,{bus:"ui",level:{open:1.5,close:1.4,move:1.2,pin:.8,stamp:.75,over:.35}[name]*(.92+.16*Math.random()),rate:.96+.08*Math.random(),echo:.05}),.6,2)}catch{}
  }
  pause(on:boolean){
    this.paused=on;const {audio,mix}=this;if(!audio||audio.state==="closed")return;
    mix?.bank.hold(on);
    if(!on){void audio.resume().catch(()=>{});this.set(this.levels);return}
    if(mix)follow(mix.stage.main.gain,0,audio.currentTime,.02);
    setTimeout(()=>{if(this.paused&&!this.gone)void audio.suspend().catch(()=>{})},90);
  }
  dispose(){
    this.gone=true;const {audio,mix}=this;this.mix=undefined;
    if(mix){try{follow(mix.stage.main.gain,0,audio!.currentTime,.03)}catch{}mix.bank.dispose()}
    if(audio)setTimeout(()=>void audio.close().catch(()=>{}),160);
  }
}
