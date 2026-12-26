import type {Event,Game} from "../../../city/game.ts";
import {specs} from "../../../city/ride.ts";
import {clamp} from "../../../city/spatial.ts";
import type {Story} from "../../../city/story.ts";
import type {Town} from "../../../city/town.ts";
import {address,current} from "../../../city/transport.ts";
import {Bank} from "../_sound/bank.ts";
import {Beach} from "../_sound/beach.ts";
import {Booth} from "../_sound/booth.ts";
import {Ear,footing} from "../_sound/ear.ts";
import {hear,type Heard} from "../_sound/events.ts";
import {Foley} from "../_sound/foley.ts";
import {Groove} from "../_sound/groove.ts";
import {Rider} from "../_sound/rider.ts";
import {follow,Stage,type Cast} from "../_sound/stage.ts";
import {Talk} from "../_sound/talk.ts";
import {Traffic} from "../_sound/traffic.ts";
import type {Hall} from "../_sound/space.ts";
import {songs,type Part} from "../_sound/songs.ts";

export type Volume=0|1|2|3;
export type Paper="open"|"close"|"move"|"pin"|"stamp"|"over";
const steps=[0,.45,.72,1],halls:Hall[]=["open","street"];
type Mix={stage:Stage;bank:Bank;beach:Beach;traffic:Traffic;rider:Rider;groove:Groove;talk:Talk;booth:Booth;foley:Foley};
// The song each mission is heading for, from which step on, and the part it will come in on. Its first bars are drawn early so that it can start on time.
export const ahead:Record<string,Record<number,string[]>>={sheet:{4:["strip:chorus"]},wrecks:{1:["hush"],4:["strip"]},bolt:{6:["rain"]},sideb:{6:["rain:verse","clouds:verse","strip:verse"],8:["hush"]},boat:{0:["hush"],4:["take:build"]},weather:{0:["clouds"],11:["rain:chorus"]},unit:{1:["strip"],5:["rain"],8:["strip"],10:["hush"],11:["home:verse"]},take:{9:["home"]}};
const quiet=(m?:object)=>!!m&&"end" in m&&m.end==="quiet";
// The whole city by ear. Without a sound card or a worklet it says nothing.
export class Sound {
  small:boolean;audio?:AudioContext;mix?:Mix;levels:{sound:Volume;music:Volume}={sound:2,music:2};ear=new Ear();
  ground="sand";look=0;at={x:1e9,z:0};slow=0;paused=false;filled=false;gone=false;index=-1;step=0;greet=0;map=false;lull=0;full=0;last=0;deck=0;float=0;calm=0;above=false;shown=false;story?:Story;told="";nod=0;card="";titled=-9;after=0;heard:Record<string,number>={};
  constructor(small:boolean,audio?:AudioContext){this.small=small;this.audio=audio}
  start(){
    if(this.gone)return;
    try{
      if(typeof AudioContext==="undefined")return;
      const audio=this.audio??=new AudioContext({latencyHint:"interactive"});
      if(audio.state!=="running"&&!this.paused)void audio.resume().catch(()=>{});
      if(!this.filled){this.filled=true;this.fill(audio)}
    }catch{}
  }
  fill(audio:AudioContext){
    void current().catch(()=>new Promise(r=>setTimeout(r,3000)).then(()=>current())).then(m=>{
      if(this.gone)return;
      const stage=new Stage(audio,this.small),bank=new Bank(audio,address(m.sound.render),this.small);
      this.mix={stage,bank,beach:new Beach(stage,bank),traffic:new Traffic(stage,bank),rider:new Rider(stage,bank),groove:new Groove(stage,bank),talk:new Talk(stage,bank),booth:new Booth(stage,bank),foley:new Foley(stage,bank)};
      this.mix.booth.voices=m.voices??{};stage.reel();
      this.set(this.levels);void stage.load(address(m.sound.live));
      // The things that happen first, drawn while the opening bars play.
      for(const [key,n] of [["heel:sand",4],["toe:sand",4],["jump",2],["swing",2],["punch",3],["land:body",2],["cloth",2],["crash:car",2],["latch",1],["door",1],["heel:wood",3],["toe:wood",3],["heel:pavement",3],["toe:pavement",3],["break:wood",2],["break:soft",2],["coin",2],["paper:open",1],["paper:close",1],["paper:move",2],["break:metal",2],["smash",1],["splash",2],["tine:75",1],["tine:81",1]] as const)bank.ask(key,n,1.2);
    }).catch(()=>{});
  }
  set(levels:{sound:Volume;music:Volume}){
    this.levels={...levels};const s=steps[levels.sound],m=steps[levels.music];
    this.mix?.stage.adjust({volume:.8,music:m*.42,engine:s*.8,ambience:s*.62,ui:s*.66,voice:s*1.25});
  }
  // Plays a set of layers from one place, each a little different every time.
  put({layers,size,range,dip,drop}:Heard,p:{x:number;y:number;z:number},own:boolean){
    const {stage,bank,groove}=this.mix!,q=own?{d:0,pan:0,level:1,cut:18000}:this.ear.place(p,size,range);
    if(q.level<.012)return;
    // Ten things breaking at once are one crash, not ten. Thunder and the ferry are never part of it.
    const now=stage.audio.currentTime;this.full=Math.max(0,this.full-(now-this.last)*9);this.last=now;
    const share=range>999?1:1/(1+.22*this.full);this.full+=layers.length*.5;
    for(const l of layers){
      const cast:Cast={bus:l.bus??"engine",level:l.level*q.level*share,pan:q.pan*.85,rate:l.rate,delay:(l.delay??0)+q.d/343,cut:Math.min(l.cut??18000,q.cut),echo:l.echo??.12+.14*clamp(q.d/40)};
      bank.soon(l.key,b=>stage.play(b,cast),own?.5:.3,/^(heel|toe):/.test(l.key)?4:3);
    }
    if(dip&&q.level>.3)stage.dip(...dip);
    if(drop&&q.level>.25)groove.drop(drop);
  }
  // The moment itself: the jump, the overtake, the sprint. The chorus lands on the next beat.
  hit(){this.mix?.groove.hit()}
  // What a mission asks for by name. Music first, then the things with a noise of their own.
  ask(name:string,force:number){
    const {groove,foley}=this.mix!;
    if(name==="phone"&&!this.story?.song)groove.back();
    if(name==="hit"){this.calm=this.mix!.stage.audio.currentTime+25;groove.hit()}else if(name==="lap")this.lap(true);else if(name==="hush")groove.hush();else if(name==="back")groove.back();
    else if(name.startsWith("music:"))groove.go(name.slice(6) as Part);else foley.set(name,force);
  }
  play(e:Event,game:Game){
    const {mix}=this;if(!mix||this.paused||mix.stage.audio.state!=="running")return;
    try{
      const h=game.hero,c=game.riding,at=c??h,own=Math.hypot(e.x-at.x,e.y-at.y,e.z-at.z)<(e.kind==="punch"||e.kind==="hit"?.1:c?3.2:1.4);
      if(e.kind==="line")return;
      // A cue that is asked for on every frame is one cue.
      if(e.kind==="cue"){const now=mix.stage.audio.currentTime,name=e.what??"",again=now-(this.heard[name]??-9)<.07;this.heard[name]=now;if(again)return;this.ask(name,clamp(e.force))}
      // Some scenes end quietly. Nobody cheers, and the song says its own goodbye. After the name of the film there is nothing to add either.
      const won=e.kind==="win"&&this.story?.missions.find(m=>m.id===e.what);if(won&&(quiet(won)||mix.stage.audio.currentTime<this.titled+8))return;
      if(e.kind==="start"&&e.what==="retry"&&this.story?.song!=="clouds")mix.groove.again(this.story?.song??"");
      if(e.kind==="boost"&&own&&e.force>.5)mix.groove.nudge(4);
      if(e.kind==="say"){mix.talk.say(e,this.ear,game.time);return}
      if(e.kind==="step"){this.put(hear(e,true,this.ground),{x:e.x,y:e.y,z:e.z},true);return}
      // A cue says for itself how far it carries.
      if(!own&&e.kind!=="cue"&&this.ear.place(e,40,600).level<.02)return;
      const heard=hear(e,own,this.ground,c?.model);
      this.put(heard,e,own||heard.sting==="win"||heard.sting==="fail");
      if(heard.sting){mix.groove.sting(heard.sting,!this.levels.music)}
    }catch{}
  }
  update(town:Town,eye:{x:number;y:number;z:number;yaw:number},hour:number,dt:number){
    const {mix}=this,{game,story,games,pulse,room,signs}=town;if(!mix||this.paused||mix.stage.audio.state!=="running")return;
    try{
      const {stage,bank,beach,traffic,rider,groove,booth,foley}=mix,now=stage.audio.currentTime,h=game.hero,c=game.riding,at=c??h;this.story=story;
      this.ear.set(at,eye);
      const moved=Math.hypot(at.x-this.at.x,at.z-this.at.z);
      if(now>this.look&&moved>.8){this.look=now+.1;this.at={x:at.x,z:at.z};this.ground=footing(game,at.x,at.y,at.z)}
      rider.update(game,Math.min(dt,.1),now,this.ground,story.air.wet);rider.body(game,now);booth.update(story,game,this.ear,now);
      // Behind the retry sheet nothing is at stake, and no clock runs.
      const level=story.failed?Math.min(.2,pulse.level):this.stakes(story,game,pulse.level,at,now,dt);
      this.lap();
      groove.update(level,this.levels.music>0,{song:story.song,edge:Math.max(story.heat,signs.danger,.8*signs.chase),talk:booth.taped(story),left:story.film||story.failed?0:town.left,film:!!story.film,ahead:this.next(story)});story.playing=this.levels.music?groove.song:undefined;
      if(now<this.slow)return;this.slow=now+.045;
      groove.meter=foley.update({game,air:story.air,ear:this.ear,now,pulse:level,ticking:groove.song==="hush",put:(name,p,force)=>this.put(hear({kind:"cue",...p,force,what:name},false,this.ground),p,false)});
      beach.update(game,story,this.ear,hour,now,this.ground,story.air.rain);
      traffic.update(game,this.ear,now,[...story.chasers,...games.cops].map(v=>v.id));traffic.siren(this.ear,now,games.cops);
      this.job(story,now);this.type(story,town.card?.title);
      // Music and world sink behind the paper while the map is up.
      follow(stage.tone.frequency,this.map?1100:h.state==="swim"?2600:18000,now,.12);follow(stage.room.frequency,this.map?2400:room&&room.kind!=="yard"?520:18000,now,.12);
      this.room(stage,bank);
    }catch{}
  }
  next({mission:m,step,started}:Story){if(!started&&m?.song)return [m.song];const list=ahead[m?.id??""];for(let i=step;list&&i>=0;i--)if(list[i])return list[i]}
  // In the race the board says which lap it is. Anywhere else a lap is whatever the scene calls one.
  lap(called=false){const {song,n}=this.story??{song:"",n:{} as Record<string,number>};if(song==="final"&&n.lap)this.mix!.groove.raise(n.lap-1);else if(called)this.mix!.groove.raise()}
  // How much is at stake, for the music. In the air it is height, and the first look over the clouds is worth a chorus.
  stakes(story:Story,game:Game,level:number,at:{y:number},now:number,dt:number){
    const {groove}=this.mix!,c=game.riding,{song}=story;groove.hold=undefined;if(song!=="clouds"){this.above=false;
      // The last evening keeps its refrain for the drive home. Until then people are talking.
      groove.save=song==="home"&&story.mission?.id==="wanted"}if(!song){this.deck=at.y;this.float=0;return level}
    if(song==="clouds"){
      level=Math.max(level*.6,clamp(at.y/150)*.74);if(this.deck<202&&at.y>=202&&now>this.calm){this.calm=now+40;this.above=true;groove.hit()}
      // Nobody hears the refrain on his way up before he has seen the top of them. Another way up is another first time.
      const up=specs[c?.model??""]?.kind==="plane";if(up&&at.y<120&&this.above){this.above=false;this.calm=0}groove.save=up&&!this.above;
      // Inside the cloud there is no beat and one voice, for as long as it takes. The chorus is waiting on top.
      if(c&&at.y>150&&at.y<202&&now>this.calm){groove.hold="bridge";if(groove.song===song&&groove.part!=="bridge"&&!groove.snap&&!groove.still)groove.go("bridge")}
    }
    // A long jump is long enough to see coming.
    this.float=c&&!c.ground&&["car","bike"].includes(specs[c.model].kind)?this.float+dt:0;if(this.float>.75&&Math.hypot(c!.vx,c!.vz)>16&&now>this.calm){this.calm=now+25;if(!songs[song]?.calm)groove.hit()}
    // In a film nobody moves, so the pulse says that nothing is happening. The song knows better.
    const s=songs[song];if(story.film&&s&&!s.calm&&!s.tense&&song!=="clouds")level=Math.max(level,.45);
    this.deck=at.y;return Math.max(level,.85*story.heat);
  }
  // A new job counts you in once the last one has been cheered. Something new to do only gets a nod, and a film gets nothing.
  job(story:Story,now:number){
    const {groove}=this.mix!,muted=!this.levels.music,{film}=story;
    if(this.index<0){this.index=story.index;this.step=story.step}
    const next=story.index!==this.index,on=!next&&story.step>this.step,moved=next||story.step!==this.step||story.failed;
    // Silence belongs to the moment it was asked for. Once he is playing the next one the music is his again.
    // A scene that ends in silence keeps it for a moment: first the street, then the music.
    if(moved&&!film&&groove.still&&now-groove.still>.3)if(next&&quiet(story.missions[this.index]))this.after=groove.still;else groove.back();
    if(this.after&&now>this.after+7){if(groove.still===this.after)groove.back();this.after=0}
    if(next)this.greet=quiet(story.missions[this.index])?0:now+4.2;this.index=story.index;this.step=story.step;
    if(!film&&story.started){const todo=story.todo;if(on&&todo&&todo!==this.told&&now>this.nod){this.nod=now+1.5;groove.sting("step",muted)}if(todo)this.told=todo}
    // The film hands him the wheel in the middle of something. Where it is quiet, everybody is still waiting for the moment itself.
    if(this.shown&&!film&&!next&&story.game.riding&&story.heat>=.35)groove.start();this.shown=!!film;
    if(this.greet&&now>this.greet){this.greet=0;if(story.started&&!story.done&&!film)groove.sting("start",muted)}
  }
  // Words on the screen: the name of a scene, and the name of the film.
  type(story:Story,scene=""){
    const {groove}=this.mix!,muted=!this.levels.music,main=story.film?.shot?.card,now=main??scene;if(now===this.card)return;this.card=now;
    if(main){this.titled=this.mix!.stage.audio.currentTime;groove.sting("title",muted)}else if(scene)groove.sting("scene",muted);
  }
  // Echoes are loaded one at a time. Tall streets ring, the beach does not.
  room(stage:Stage,bank:Bank){
    const kind=["asphalt","pavement"].includes(this.ground)&&this.ear.y<14?"street":"open",miss=[kind as Hall,...halls].find(k=>!stage.halls.has(k));
    if(miss){bank.ask("hall:"+miss,1,1.1);const b=bank.pick("hall:"+miss);if(b){stage.furnish(miss,b);bank.drop("hall:"+miss)}}
    if(!miss&&!stage.concert){bank.ask("hall:stage",1,1.2);const b=bank.pick("hall:stage");if(b){stage.seat(b);bank.drop("hall:stage")}}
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
