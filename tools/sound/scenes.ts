import "../../city/later.ts";
import {along,shore} from "../../city/land.ts";
import {idle,type Command} from "../../city/game.ts";
import {plan} from "../../city/plan.ts";
import {Room} from "../../city/rooms.ts";
import {Town} from "../../city/town.ts";
import {address,current} from "../../city/transport.ts";
import {clamp} from "../../city/spatial.ts";
import {Sound} from "../../app/explore/_city/sound.ts";

// Half a minute of the real game with the real mixer, rendered faster than it plays. hear.mjs bundles this, runs it in Chrome and measures what comes out.
type At={t:number;cmd:Partial<Command>};
type Scene={hour:number;rain?:number;small?:boolean;tune?:number;set:(t:Town)=>void;room?:string;play:(t:Town,s:number,at:At)=>void};
const stand=(t:Town,x:number,z:number)=>Object.assign(t.game.hero,{x,z,y:t.game.world.floor(x,z,9),vx:0,vz:0});
const sit=(t:Town,model:string,x=28,z=-440,yaw=0,speed=0)=>{const g=t.game,c=g.cars.find(c=>c.model===model&&!c.driver)!;g.put(c,x,z,yaw,1.2);g.enter(c);c.vx=Math.sin(yaw)*speed;c.vz=Math.cos(yaw)*speed;return c};
// A driver who keeps to his lane, so the strip is a drive and not a row of lamp posts.
const steer=(t:Town,a:At,far=16)=>{const g=t.game,c=g.riding;if(!c)return;const road=g.plan.tracks.find(r=>r.way.kind==="strip")??g.plan.tracks[0];let best=0,near=1e9;for(let s=0;s<road.length;s+=3){const p=along(road,s),d=Math.hypot(p.x-c.x,p.z-c.z);if(d<near){near=d;best=s}}const p=along(road,Math.min(road.length-1,best+far)),want=Math.atan2(p.x-c.x,p.z-c.z);a.cmd.x=-clamp(Math.atan2(Math.sin(want-c.yaw),Math.cos(want-c.yaw))*2.4,-1,1)};
export const scenes:Record<string,Scene>={
  beach:{hour:13,set:t=>stand(t,76,-440),play:(t,s,a)=>{if(s>6)a.cmd.y=1;if(s>17)a.cmd.sprint=true}},
  phone:{hour:13,small:true,set:t=>stand(t,76,-440),play:(t,s,a)=>{if(s>6)a.cmd.y=1}},
  strip:{hour:17,set:t=>{const r=t.game.plan.tracks.find(r=>r.way.kind==="strip")??t.game.plan.tracks[0],p=along(r,60);sit(t,"comet",p.x,p.z,p.yaw)},play:(t,s,a)=>{a.cmd.y=s<2?0:s<14?1:s<17?0:s<19?-1:1;a.cmd.sprint=s>8&&s<14;a.cmd.jump=s>17&&s<18.4;steer(t,a)}},
  quiet:{hour:17,tune:4,set:t=>{const r=t.game.plan.tracks.find(r=>r.way.kind==="strip")??t.game.plan.tracks[0],p=along(r,60);sit(t,"hatch",p.x,p.z,p.yaw)},play:(t,s,a)=>{a.cmd.y=s<3?0:s<14?1:s<18?0:.6;steer(t,a)}},
  crash:{hour:12,tune:4,set:t=>{sit(t,"sedan",28,-440,0,8)},play:(t,s,a)=>{a.cmd.y=s<12?1:0;if(s>3&&s<3.8)a.cmd.x=1;if(s>14&&s<14.1)a.cmd.act=true}},
  rain:{hour:23,rain:1,set:t=>stand(t,20,-430),play:(t,s,a)=>{if(s<13)a.cmd.y=s>3?1:0;else{if(!t.game.riding)sit(t,"wagon",28,-400);a.cmd.y=s>17?1:0;steer(t,a)}}},
  shop:{hour:15,room:"cafe",set:()=>{},play:(t,s,a)=>{if(s>5)a.cmd.y=Math.floor(s)%2}},
};
export async function render(name:string,seconds:number){
  const s=scenes[name],rate=48000,small=!!s.small,card=new OfflineAudioContext(2,Math.round(seconds*rate),rate),started=performance.now(),town=new Town(plan([]),undefined,small),g=town.game;town.menu=undefined;
  // A rendering clock stops between frames, and the game would take that for a tab in the background.
  Object.defineProperty(card,"state",{get:()=>"running"});Object.assign(card,{resume:async()=>{},close:async()=>{}});
  // Things set to happen later happen later in the scene, not on the wall clock.
  const later:[number,()=>void][]=[],timer=window.setTimeout;window.setTimeout=((f:()=>void,ms=0)=>ms>=100?(later.push([card.currentTime+ms/1000,f]),0):timer(f,ms)) as typeof setTimeout;
  const manifest=await current(),tracks=new Map<string,Promise<AudioBuffer>>(),busy:Promise<unknown>[]=[];
  for(const [file,,kind] of Object.values(manifest.audio??{}))if(kind==="track")tracks.set(address(file),fetch(address(file)).then(r=>r.arrayBuffer()).then(b=>new OfflineAudioContext(1,1,rate).decodeAudioData(b)));
  const wires=new Map<object,GainNode>();
  class Player{
    src="";loop=true;preload="";paused=true;currentTime=0;readyState=1;error=null;from?:AudioBufferSourceNode;addEventListener(){}removeAttribute(){}
    pause(){this.paused=true;this.from?.stop();this.from=undefined}
    async play(){if(this.from&&this.src!==this.last)this.from.stop();this.paused=false;this.last=this.src;const job=tracks.get(this.src)?.then(b=>{if(this.paused)return;const n=card.createBufferSource();n.buffer=b;n.loop=true;n.connect(wires.get(this)!);n.start(card.currentTime,30);this.from=n});if(job)busy.push(job);await job}
    last="";
  }
  Object.assign(card,{createMediaElementSource:(el:object)=>{const w=card.createGain();wires.set(el,w);return w}});Object.assign(window,{Audio:Player});
  s.set(town);const sound=new Sound(small,card as unknown as AudioContext);sound.start();while(!sound.mix?.stage.ready)await new Promise(r=>timer(r,5));sound.start();
  for(let i=0;i<(s.tune??0);i++)sound.mix.radio.at=sound.mix.radio.at+1>3?-1:sound.mix.radio.at+1;
  const room=s.room?new Room(g.plan,town.doors.find(d=>d.kind===s.room)??town.doors[0]):undefined,cam={yaw:g.hero.yaw},log:string[]=[];if(room){const [w,d]=[room.layout.w,room.layout.d];const p=room.at(0,d/2);Object.assign(g,{world:room.world,actors:g.actors.slice(0,4)});Object.assign(g.hero,{...p,y:room.y,vx:0,vz:0});g.actors.forEach((a,i)=>Object.assign(a,{...room.at((i-1.5)*w/6,d/3),y:room.y,state:i%2?"chat":"stroll",vx:0,vz:0}))}
  const settle=async()=>{const {store}=sound.mix!;for(let i=0;i<400&&(store.going.size||store.queue.size||store.bank.busy);i++)await new Promise(r=>timer(r,1));await Promise.all(busy.splice(0))};
  let walked=0;const frame=async(t:number)=>{
    for(let i=later.length-1;i>=0;i--)if(later[i][0]<=t)later.splice(i,1)[0][1]();
    const a:At={t,cmd:{}};s.play(town,t,a);g.events.length=0;const v=g.riding??g.hero;a.cmd.view=cam.yaw=g.riding?g.riding.yaw:cam.yaw;g.step(1/60,{...idle,...a.cmd});
    const h=g.hero,speed=Math.hypot(h.vx,h.vz);if(h.state==="foot"&&h.ground&&speed>3){walked+=speed/60;if(walked>(speed>7?2.1:1.5)){walked=0;g.emit("step",h,clamp(speed/11))}}
    for(const e of g.events){sound.play(e,g);if(!["step","say"].includes(e.kind)&&Math.hypot(e.x-v.x,e.z-v.z)<40)log.push(t.toFixed(1)+" "+e.kind+(e.what?":"+e.what:"")+" "+e.force.toFixed(2))}
    sound.update({game:g,room,doors:town.doors,sky:{air:{rain:s.rain??0,wet:s.rain??0}}},{x:v.x-Math.sin(cam.yaw)*6,y:v.y+3,z:v.z-Math.cos(cam.yaw)*6,yaw:cam.yaw},s.hour,1/60);
    if(Math.round(t*60)%12===0||g.events.length)await settle();
  };
  await frame(0);await settle();for(let i=1;i<seconds*60;i++)void card.suspend(i/60).then(()=>frame(i/60)).catch(e=>{log.push("BROKEN "+(e as Error).stack)}).then(()=>OfflineAudioContext.prototype.resume.call(card));
  const out=await card.startRendering(),h=g.riding??g.hero;window.setTimeout=timer;
  return {sides:[out.getChannelData(0),out.getChannelData(1)],log,took:(performance.now()-started)/1000,memory:Math.round((sound.mix!.store.bytes+sound.mix!.store.bank.bytes)/2**20),end:[h.x,h.z,shore(h.x,h.z)].map(Math.round)};
}
Object.assign(window,{scenes:Object.keys(scenes),render});
