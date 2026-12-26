import type {Game} from "../../../city/game.ts";
import {specs} from "../../../city/ride.ts";
import {clamp} from "../../../city/spatial.ts";
import {vary} from "./dsp.ts";
import type {Bank} from "./bank.ts";
import type {Ear,Placed} from "./ear.ts";
import {passing} from "./motors.ts";
import {follow,Mover,type Stage} from "./stage.ts";

type Other={who:string;model:string;speed:number;q:Placed;first:number};
type Part={gain:GainNode;source:AudioBufferSourceNode;still:boolean};
type Lane={move:Mover;who:string;parts:Part[];gone:number};
const loud:Record<string,number>={bus:1.35,moto:1.2,buggy:1.25,comet:1.15,gold:1.15};
// The nearest few vehicles keep a rolling and an idling loop each until they are out of earshot.
export class Traffic {
  stage:Stage;bank:Bank;lanes:Lane[];hull={x:0,z:0,at:0,v:0};wail=0;gulp=0;by=new Map<string,number>();
  constructor(stage:Stage,bank:Bank){
    this.stage=stage;this.bank=bank;
    this.lanes=Array.from({length:stage.small?2:4},()=>({move:new Mover(stage),who:"",parts:[],gone:0}));
  }
  update(game:Game,ear:Ear,now:number,chasers:string[]){
    const near:Other[]=[],me=game.riding??game.hero;
    for(const c of game.cars){
      if(c.sunk&&now>this.gulp){
        const q=ear.place(c,9,70);this.gulp=now+.55*vary(.3);
        if(q.level>.05)this.bank.soon("glug",b=>this.stage.play(b,{bus:"engine",level:.42*q.level*Math.max(.25,1-c.sunk/3.4),pan:q.pan,rate:vary(.12)*(1.1-.1*c.sunk),cut:q.cut}),.3,3);
      }
      const model=passing[c.model]?c.model:c.loan&&specs[c.model].kind==="car"?"coupe":"";if(c.id===game.hero.ride||!model||!c.driver)continue;
      const plane=c.model==="plane",range=plane?340:115;if(Math.abs(c.x-ear.x)>range||Math.abs(c.z-ear.z)>range)continue;
      const speed=Math.hypot(c.vx,c.vz),q=ear.place(c,plane?30:8,range);q.level*=loud[c.model]??1;if(chasers.includes(c.id))q.level*=1.35;
      // Whoever the story put on the road is heard before anybody who only lives here.
      const cast=!!c.loan||chasers.includes(c.id);if(q.level>.04)near.push({who:c.id,model,speed,q,first:q.level*(cast?2.4:1)});
      // Something close going by much faster or slower than you moves the air.
      const gap=Math.hypot(c.vx-me.vx,c.vz-me.vz);if(q.d<10&&gap>11&&now>(this.by.get(c.id)??0)){this.by.set(c.id,now+2.6);if(this.by.size>40)this.by.clear();this.bank.soon("whoosh",b=>this.stage.play(b,{bus:"engine",level:.5*clamp((gap-6)/26)*(1-q.d/16),pan:q.pan,rate:clamp(.72+gap/60,.75,1.5)*vary(.06),cut:9000}),.2,3)}
    }
    // The ferry is part of the scenery, so nobody drives it and its speed is only how far it has come.
    const f=game.sets.get("ferry"),{hull}=this;
    if(f){const dt=now-hull.at,v=Math.hypot(f.x-hull.x,f.z-hull.z)/Math.max(.01,dt);if(dt>.25){if(v<9)hull.v=v;Object.assign(hull,{x:f.x,z:f.z,at:now})}const q=ear.place({...f,y:f.y+3},17,150);if(q.level>.04)near.push({who:"ferry",model:"ferry",speed:hull.v,q,first:q.level*2.4})}
    near.sort((a,b)=>b.first-a.first).splice(this.lanes.length);
    for(const lane of this.lanes){
      const mine=near.find(o=>o.who===lane.who);
      if(mine){this.drive(lane,mine,now);near.splice(near.indexOf(mine),1);continue}
      if(!lane.who)continue;
      lane.gone||=now+.4;follow(lane.move.out.gain,0,now,.09);
      if(now>lane.gone)this.empty(lane);
    }
    for(const lane of this.lanes)if(!lane.who&&near.length)this.fill(lane,near.shift()!,now);
  }
  // Whoever is after you leans on a cheap siren, one at a time.
  siren(ear:Ear,now:number,cops:{x:number;y:number;z:number}[]){
    if(!cops.length||now<this.wail)return;
    const q=cops.map(c=>ear.place(c,20,240)).sort((a,b)=>b.level-a.level)[0];this.wail=now+1.46;
    if(q.level>.03)this.bank.soon("siren",b=>this.stage.play(b,{level:.26*q.level,pan:q.pan,rate:.985+Math.random()*.03,cut:q.cut,echo:.3}),.3,2);
  }
  fill(lane:Lane,o:Other,now:number){
    const {audio}=this.stage,rolling="pass:"+o.model,idle="idle:"+o.model;
    // Both or neither: whoever starts without the second one would stand still in silence for the rest of his life.
    if([this.bank.ask(rolling,1,2.6),this.bank.ask(idle,1,2.7)].some(s=>!s.takes.length&&s.tries<3))return;
    const first=this.bank.pick(rolling);if(!first)return;
    lane.who=o.who;lane.gone=0;
    lane.parts=[first,this.bank.pick(idle)].flatMap((buffer,i)=>{
      if(!buffer)return [];
      const source=audio.createBufferSource(),gain=audio.createGain();
      source.buffer=buffer;source.loop=true;gain.gain.value=0;source.connect(gain).connect(lane.move.wire);source.start(now,Math.random()*buffer.duration);
      return [{gain,source,still:i===1}];
    });
  }
  drive(lane:Lane,o:Other,now:number){
    const v=o.speed/passing[o.model].pace;lane.gone=0;
    for(const p of lane.parts){
      follow(p.gain.gain,p.still?1-clamp(o.speed/3.4):clamp(v)**.8*(1+.3*clamp(v-1)),now,.15);
      follow(p.source.playbackRate,p.still?1+.12*clamp(v):clamp(v**.42,.62,1.65),now,.12);
    }
    lane.move.move(o.q.d,o.q.pan,o.q.level*1.9,o.q.cut,now);
  }
  empty(lane:Lane){for(const p of lane.parts){p.source.stop();p.gain.disconnect()}lane.parts=[];lane.who="";lane.gone=0}
}
