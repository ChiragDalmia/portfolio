import type {Game,Vehicle} from "../../../city/game.ts";
import {specs} from "../../../city/ride.ts";
import {clamp} from "../../../city/spatial.ts";
import {Drive} from "./drive.ts";
import {vary} from "./dsp.ts";
import type {Ear,Placed} from "./ear.ts";
import {voices} from "./grains.ts";
import {motors} from "./motors.ts";
import {read,start} from "./rider.ts";
import type {Store} from "./samples.ts";
import {follow,Mover,type Stage} from "./stage.ts";

type Other={who:string;model:string;speed:number;q:Placed;at:{x:number;y:number;z:number};first:number;c?:Vehicle};
type Lane={move:Mover;who:string;model:string;engine?:AudioWorkletNode;tyres?:{gain:GainNode;source:AudioBufferSourceNode};drive:Drive;thick:number;look:number;gone:number;last:number};
const loud:Record<string,number>={bus:1.35,moto:1.2,buggy:1.25,comet:1.15,gold:1.15,plane:1.4,ferry:1.3};
// The nearest few vehicles, each with an engine and tyres of its own. How far off they are is a delay, so they bend in pitch as they pass, and a building between you and them takes the top off.
export class Street {
  stage:Stage;store:Store;lanes:Lane[];hull={x:0,z:0,at:0,v:0};wail=0;gulp=0;toot=0;by=new Map<string,number>();
  constructor(stage:Stage,store:Store){
    this.stage=stage;this.store=store;this.lanes=Array.from({length:stage.small?2:4},()=>({move:new Mover(stage,"ambience",!stage.small),who:"",model:"",drive:new Drive(motors.hatch),thick:0,look:0,gone:0,last:0}));
  }
  update(game:Game,ear:Ear,now:number,chasers:string[]){
    const near:Other[]=[],me=game.riding??game.hero;
    for(const c of game.cars){
      if(c.sunk&&now>this.gulp){
        const q=ear.place(c,9,70);this.gulp=now+.55*vary(.3);
        if(q.level>.05)this.store.soon("glug",b=>this.stage.play(b,{level:.42*q.level*Math.max(.25,1-c.sunk/3.4),pan:q.pan,rate:vary(.12)*(1.1-.1*c.sunk),cut:q.cut}));
      }
      if(c.id===game.hero.ride||!c.driver||!voices[c.model])continue;
      const plane=specs[c.model].kind==="plane",range=plane?340:120;if(Math.abs(c.x-ear.x)>range||Math.abs(c.z-ear.z)>range)continue;
      const speed=Math.hypot(c.vx,c.vz),at={x:c.x,y:c.y+.8,z:c.z},q=ear.place(at,plane?30:7,range),hot=chasers.includes(c.id);q.level*=(loud[c.model]??1)*(hot?1.35:1);
      // Whoever is after you is heard before anybody who only lives here.
      if(q.level>.03)near.push({who:c.id,model:c.model,speed,q,at,c,first:q.level*(c.loan||hot?2.4:1)});
      // Something close going by much faster or slower than you moves the air.
      const gap=Math.hypot(c.vx-me.vx,c.vz-me.vz);if(q.d<10&&gap>11&&now>(this.by.get(c.id)??0)){this.by.set(c.id,now+2.6);if(this.by.size>40)this.by.clear();this.store.soon("whoosh",b=>this.stage.play(b,{bus:"engine",level:.4*clamp((gap-6)/26)*(1-q.d/16),pan:q.pan,rate:clamp(.72+gap/60,.75,1.5)*vary(.06),cut:9000}),.2)}
    }
    // The ferry is part of the scenery, so nobody drives it and its speed is only how far it has come.
    const f=game.sets.get("ferry"),{hull}=this;
    if(f){const dt=now-hull.at,v=Math.hypot(f.x-hull.x,f.z-hull.z)/Math.max(.01,dt);if(dt>.25){if(v<9)hull.v=v;Object.assign(hull,{x:f.x,z:f.z,at:now})}const at={x:f.x,y:f.y+3,z:f.z},q=ear.place(at,17,150);if(q.level>.04)near.push({who:"ferry",model:"ferry",speed:hull.v,q,at,first:q.level*2.4})}
    near.sort((a,b)=>b.first-a.first).splice(this.lanes.length);
    // One wall is looked for at a time. A car does not change streets in a tenth of a second.
    const due=this.lanes.filter(l=>l.who).sort((a,b)=>a.look-b.look)[0];
    for(const lane of this.lanes){
      const mine=near.find(o=>o.who===lane.who);
      if(mine){if(lane===due){lane.look=now;lane.thick=ear.walls(mine.at)}this.go(lane,mine,ear,now);near.splice(near.indexOf(mine),1);continue}
      if(!lane.who)continue;
      lane.gone||=now+.4;follow(lane.move.out.gain,0,now,.09);if(now>lane.gone)this.empty(lane);
    }
    for(const lane of this.lanes)if(!lane.who&&near.length)this.fill(lane,near.shift()!,ear,now);
  }
  // Whoever is after you leans on a siren, one at a time.
  siren(ear:Ear,now:number,cops:{x:number;y:number;z:number}[]){
    if(!cops.length||now<this.wail)return;
    const best=cops.map(c=>({c,q:ear.place(c,20,240)})).sort((a,b)=>b.q.level-a.q.level)[0],q=ear.behind(best.q,ear.walls(best.c));this.wail=now+1.46;
    if(q.level>.03)this.store.soon("siren",b=>this.stage.play(b,{level:.3*q.level,pan:q.pan,way:q.way,rate:.985+Math.random()*.03,cut:q.cut,echo:.35}),.3);
  }
  fill(lane:Lane,o:Other,ear:Ear,now:number){
    const engine=start(this.stage,this.store,o.model,lane.move,true);if(!engine)return;
    const {audio}=this.stage,m=motors[o.model],s=specs[o.model]??{top:3,boost:1,accel:1},wheels=["car","bike"].includes(specs[o.model]?.kind??"");
    Object.assign(lane,{who:o.who,model:o.model,engine:engine.node,gone:0,thick:ear.walls(o.at),look:now,last:now,drive:new Drive(m,{max:s.top*s.boost,power:s.accel})});
    // It was on its way long before you heard it.
    lane.drive.on=true;lane.drive.age=9;lane.drive.rpm=m.idle;lane.drive.last=o.speed;while(m.gears.length&&lane.drive.gear<m.gears.length-1&&o.speed*3.6*lane.drive.m.gears[lane.drive.gear]>m.idle+(m.top-m.idle)*.5)lane.drive.gear++;
    this.store.ask("roll",1,1);const roll=wheels&&this.store.pick("roll");
    if(roll){const source=audio.createBufferSource(),gain=audio.createGain();source.buffer=roll;source.loop=true;gain.gain.value=0;source.connect(gain).connect(lane.move.wire);source.start(now,Math.random()*roll.duration);lane.tyres={source,gain}}
  }
  go(lane:Lane,o:Other,ear:Ear,now:number){
    const {drive}=lane,dt=Math.min(.2,now-lane.last),said=o.c?read(o.c):{},m=motors[o.model],v=clamp(o.speed/30);lane.last=now;lane.gone=0;
    drive.step(dt,o.speed,true,false,o.model==="plane"?.7:said.load);const rpm=said.rpm===undefined?drive.rpm:said.rpm<=1.3?m.idle+(m.top-m.idle)*said.rpm:said.rpm;
    if(lane.engine)this.stage.turn(lane.engine,{rpm,load:said.load??drive.load,speed:o.speed});
    if(lane.tyres){follow(lane.tyres.gain.gain,.06+1.1*v**1.1,now,.15);follow(lane.tyres.source.playbackRate,.62+.6*v,now,.15)}
    const q=ear.behind(o.q,lane.thick);lane.move.move(q.d,q.pan,q.level*.9,q.cut,now,q.way);
  }
  empty(lane:Lane){this.stage.retire(lane.engine);if(lane.tyres){lane.tyres.source.stop();lane.tyres.gain.disconnect()}lane.engine=lane.tyres=undefined;lane.who="";lane.gone=0}
}
