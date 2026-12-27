import type {Event,Game} from "../../../city/game.ts";
import type {Door,Room} from "../../../city/rooms.ts";
import {specs} from "../../../city/ride.ts";
import {clamp} from "../../../city/spatial.ts";
import {shore} from "../../../city/land.ts";
import {address,current} from "../../../city/transport.ts";
import {Bank} from "../_sound/bank.ts";
import {Ear,footing} from "../_sound/ear.ts";
import {foot,hear,type Heard} from "../_sound/events.ts";
import {Place} from "../_sound/place.ts";
import {Radio} from "../_sound/radio.ts";
import {Rider} from "../_sound/rider.ts";
import {Store} from "../_sound/samples.ts";
import type {Hall} from "../_sound/space.ts";
import {follow,Stage,type Cast} from "../_sound/stage.ts";
import {Street} from "../_sound/street.ts";

export type Volume=0|1|2|3;
export type Paper="open"|"close"|"move"|"pin"|"stamp"|"over";
type Air={rain:number;wet:number};
type Chaser={id:string;x:number;y:number;z:number};
// The only things the sound needs to know about the city. Whatever a build of it does not have is simply not heard.
export type City={game:Game;room?:Room;doors?:Door[];disc?:number;games?:{cops?:Chaser[]};missions?:{chasers?:Chaser[];now?:{air?:Partial<Air>}};sky?:{air?:Partial<Air>;over?:(own?:Partial<Air>)=>Partial<Air>}};
function look(t:City){
  const air=t.sky?.over?.(t.missions?.now?.air)??t.sky?.air,cops=t.games?.cops??[];
  return {game:t.game,room:t.room,doors:t.doors??[],disc:t.disc??0,rain:clamp(air?.rain??0),wet:clamp(Math.max(air?.wet??0,air?.rain??0)),cops,chasers:[...t.missions?.chasers??[],...cops].map(c=>c.id)};
}
const steps=[0,.45,.72,1],halls:Hall[]=["street","open","room","tunnel","hall"],boards=["records","raft","courier","sunset","mango","villa","taco"],concrete=["garage","hangar","park"];
const open=["buggy","convertible","racer","cart"],small=["deal","deed"];
type Mix={stage:Stage;store:Store;place:Place;street:Street;rider:Rider;radio:Radio};
// The whole city by ear. Without a sound card or a worklet it says nothing.
export class Sound {
  small:boolean;audio?:AudioContext;mix?:Mix;levels:{sound:Volume;music:Volume}={sound:2,music:2};ear=new Ear();
  ground="sand";wet=0;left=false;seen=0;at={x:1e9,z:0};slow=0;paused=false;filled=false;gone=false;map=false;lull=0;hover=0;full=0;last=0;float=0;high=-60;zone:Hall="open";
  constructor(small:boolean,audio?:AudioContext){this.small=small;this.audio=audio}
  // Called from every press, since that is the only moment a phone lets anything begin, or begin again after a call.
  start(){
    if(this.gone)return;
    try{
      if(typeof AudioContext==="undefined")return;
      const audio=this.audio??=new AudioContext({latencyHint:"interactive"});
      if(audio.state!=="running"&&!this.paused)void audio.resume().catch(()=>{});
      if(!this.filled){this.filled=true;this.fill(audio)}this.mix?.radio.prime();
    }catch{}
  }
  fill(audio:AudioContext){
    void current().catch(()=>new Promise(r=>setTimeout(r,3000)).then(()=>current())).then(m=>{
      if(this.gone)return;const list=m.audio??{},stage=new Stage(audio,this.small,!this.small),store=new Store(audio,new Bank(audio,address(m.sound.render),this.small),list,this.small);
      this.mix={stage,store,place:new Place(stage,store),street:new Street(stage,store),rider:new Rider(stage,store),radio:new Radio(stage,list)};
      this.set(this.levels);void stage.load(address(m.sound.live));
      // The beach under your feet first. The rest of the city follows as you come near it.
      ["step-sand","surf","wave","wind","step-wood","swell","step-hard","gull"].forEach((k,i)=>store.ask(k,1,i*.1));
      for(const [key,n] of [["cloth",2],["swing",2],["paper:open",1],["paper:close",1],["paper:move",2],["punch",1],["car-door",1],["body",1],["splash",1],["step-water",1],["crash",1],["door",1]] as const)store.ask(key,n,3);
    }).catch(()=>{this.filled=false});
  }
  set(levels:{sound:Volume;music:Volume}){
    this.levels={...levels};const s=steps[levels.sound],m=steps[levels.music];this.mix?.stage.adjust({volume:.8,music:m*.62,engine:s*.74,ambience:s*.82,ui:s*.6});
  }
  // The station that is on in this car, or nothing. The screen may show it and offer to change it.
  get dial(){return this.levels.music&&this.mix?this.mix.radio.dial:""}
  tune(){const {mix}=this;if(!mix)return;mix.radio.tune();mix.store.soon("latch",b=>mix.stage.play(b,{bus:"ui",level:.3,rate:1.5,echo:.02}),.2)}
  // Plays a set of layers from one place, each a little different every time.
  put({layers,size,range,dip}:Heard,p:{x:number;y:number;z:number},own:boolean,loud=1){
    const {stage,store}=this.mix!;let q=own?undefined:this.ear.place(p,size,range);if(q){if(q.level<.012)return;q=this.ear.behind(q,this.ear.walls(p))}
    // Ten things breaking at once are one crash, not ten.
    const now=stage.audio.currentTime;this.full=Math.max(0,this.full-(now-this.last)*9);this.last=now;const share=range>999?1:1/(1+.16*this.full);this.full+=layers.length*.5;
    for(const l of layers){
      const cast:Cast={bus:l.bus??(own?"engine":"ambience"),level:l.level*(q?.level??1)*share*loud,pan:(q?.pan??0)*.85,way:q&&q.d<45?q.way:undefined,rate:l.rate,delay:(l.delay??0)+Math.min(1,(q?.d??0)/343),cut:Math.min(l.cut??18000,q?.cut??18000),echo:l.echo??.12+.14*clamp((q?.d??0)/40)};
      store.soon(l.key,b=>stage.play(b,cast),own?.35:.3);
    }
    if(dip&&(q?.level??1)>.3)stage.dip(...dip);
  }
  // One of the two pieces of music that belong to a moment. With the music off the moment speaks for itself.
  sting(name:"win"|"jump"){const {stage,store}=this.mix!;if(this.levels.music)store.soon("sting-"+name,b=>stage.play(b,{bus:"music",level:name==="win"?.62:.5,echo:.1,rank:3}),1)}
  play(e:Event,game:Game){
    const {mix}=this;if(!mix||this.paused||mix.stage.audio.state!=="running")return;
    try{
      const h=game.hero,c=game.riding,at=c??h,own=Math.hypot(e.x-at.x,e.y-at.y,e.z-at.z)<(e.kind==="punch"||e.kind==="hit"?.1:c||e.kind==="crash"&&h.state==="tumble"?3.2:1.4),now=mix.stage.audio.currentTime;
      if(e.kind==="step"){this.left=!this.left;const layers=foot(this.ground,clamp(e.force),this.left);if(this.wet>.35&&!["sand","wet","water","tile"].includes(this.ground))layers.push({key:"step-water",level:.09*this.wet,rate:1.3,cut:6000,bus:"engine",echo:.03});this.put({layers,size:5,range:35},e,true);return}
      if(!own&&this.ear.place(e,40,600).level<.02)return;
      // His own crash is the loudest thing there is: for a moment his engine steps back.
      const jolt=own&&e.kind==="crash"&&e.force>.08?clamp(e.force*2.7):0;if(jolt)mix.stage.brace(.75-.65*jolt,.2+.4*jolt);
      if(e.kind==="say"&&!own&&mix.radio.dial&&this.ear.place(e,6,16).level>.3)mix.stage.dip(.62,1.8);
      const heard=hear(e,own,this.ground,c?.model);this.put(heard,e,own||heard.sting==="win",1+1.7*jolt);
      if(heard.sting==="win"&&!small.includes(e.what??""))this.sting("win");
      if((e.kind==="crash"&&e.force>.45||e.kind==="hit"&&e.force>.3||e.kind==="blast")&&!this.ear.walls(e))mix.place.react("gasp",e,this.ear,now,.18+.2*Math.random());
    }catch{}
  }
  update(town:City,eye:{x:number;y:number;z:number;yaw:number},hour:number,dt:number){
    const {mix}=this;if(!mix||this.paused||mix.stage.audio.state!=="running")return;
    try{
      const {stage,store,place,street,rider,radio}=mix,{game,room,doors,disc,rain,wet,cops,chasers}=look(town),now=stage.audio.currentTime,h=game.hero,c=game.riding,at=c??h,inside=!!room&&room.kind!=="yard";this.wet=inside?0:wet;
      this.ear.set(at,eye,game.world);
      if(now>this.seen&&Math.hypot(at.x-this.at.x,at.z-this.at.z)>.6){this.seen=now+.08;this.at={x:at.x,z:at.z};this.ground=this.floor(game,at,room)}
      rider.update(game,Math.min(dt,.1),now,this.ground,this.wet);place.body(game,now);
      // A long jump is long enough to see coming, and rare enough to deserve a chord.
      this.float=c&&!c.ground&&!c.wet&&(specs[c.model].kind==="car"||specs[c.model].kind==="bike")?this.float+dt:0;if(this.float>1&&Math.hypot(c!.vx,c!.vz)>16&&now-this.high>45){this.high=now;this.sting("jump")}
      if(now<this.slow)return;this.slow=now+.045;
      place.update({game,ear:this.ear,hour:(hour%24+24)%24,now,ground:this.ground,rain:inside?rain:rain*clamp(1-(this.ear.y-90)/60),lid:this.zone==="tunnel",room,doors});
      if(!inside){street.update(game,this.ear,now,chasers);street.siren(this.ear,now,cops)}else for(const l of street.lanes)if(l.who)street.empty(l);
      const kind=specs[c?.model??""]?.kind,shut=kind==="car"&&!open.includes(c!.model);radio.update({ear:this.ear,doors,room,riding:kind==="car"||c?.model==="launch",disc});
      // The world sinks behind the paper while the map is up, behind the glass of a car and under the water.
      if(this.map)stage.shut(1400,.45);else if(h.state==="swim")stage.shut(5200,.8);else if(shut)stage.shut(2300,.4,.25);else stage.shut(18000,1,.2);
      this.echo(stage,store,room,inside);
    }catch{}
  }
  floor(game:Game,at:{x:number;y:number;z:number},room?:Room){
    if(room)return room.kind==="yard"?"asphalt":boards.includes(room.kind)?"wood":concrete.includes(room.kind)?"pavement":"tile";
    const on=footing(game,at.x,at.y,at.z);return on==="sand"&&shore(at.x,at.z)<3.5?"wet":on;
  }
  // Echoes are loaded one at a time. Between tall walls the city rings, under the pier it booms, and on the beach it hardly answers.
  echo(stage:Stage,store:Store,room:Room|undefined,inside:boolean){
    const now=stage.audio.currentTime;if(inside)this.zone=room!.layout.w*room!.layout.d>220?"hall":"room";else if(now>this.lull+.3){this.lull=now;this.zone=this.ear.zone()}
    const miss=[this.zone,...halls].find(k=>!stage.halls.has(k));if(miss){const key="hall:"+miss;store.ask(key,1,1.1);const b=store.pick(key);if(b){stage.furnish(miss,b);store.drop(key)}}
    stage.space(this.zone);
  }
  cue(name:Paper){
    const {mix}=this;if(!mix)return;if(name==="open"||name==="close")this.map=name==="open";
    const now=mix.stage.audio.currentTime;if(name==="over"&&now<this.hover)return;this.hover=now+.05;const key=name==="pin"||name==="stamp"?name:"paper:"+name;
    try{mix.store.soon(key,b=>mix.stage.play(b,{bus:"ui",level:{open:1.2,close:1.1,move:1,pin:.7,stamp:.65,over:.3}[name]*(.92+.16*Math.random()),rate:.96+.08*Math.random(),echo:.03}),.6)}catch{}
  }
  pause(on:boolean){
    this.paused=on;const {audio,mix}=this;if(!audio||audio.state==="closed")return;mix?.store.hold(on);
    if(!on){void audio.resume().catch(()=>{});this.set(this.levels);return}
    if(mix){follow(mix.stage.main.gain,0,audio.currentTime,.02);mix.radio.car.el?.pause();mix.radio.shop.el?.pause()}
    setTimeout(()=>{if(this.paused&&!this.gone)void audio.suspend().catch(()=>{})},90);
  }
  dispose(){
    this.gone=true;const {audio,mix}=this;this.mix=undefined;
    if(mix){try{follow(mix.stage.main.gain,0,audio!.currentTime,.03);mix.radio.dispose()}catch{}mix.store.dispose()}
    if(audio)setTimeout(()=>void audio.close().catch(()=>{}),160);
  }
}
