import type {Game} from "../../../city/game.ts";
import {clamp} from "../../../city/spatial.ts";
import type {Bank} from "./bank.ts";
import type {Ear,Placed} from "./ear.ts";
import {passing} from "./motors.ts";
import {follow,Mover,type Stage} from "./stage.ts";

type Other={who:string;model:string;speed:number;q:Placed};
type Part={gain:GainNode;source:AudioBufferSourceNode;still:boolean};
type Lane={move:Mover;who:string;parts:Part[];gone:number};
const vary=(by:number)=>1+by*(Math.random()*2-1);
const loud:Record<string,number>={bus:1.35,moto:1.2,buggy:1.25,comet:1.15,gold:1.15};
// The nearest few vehicles that are not yours. Each one keeps its own pair of
// loops, one rolling and one idling, until it has driven out of earshot.
export class Traffic {
  stage:Stage;bank:Bank;lanes:Lane[];wail=0;gulp=0;
  constructor(stage:Stage,bank:Bank){
    this.stage=stage;this.bank=bank;
    this.lanes=Array.from({length:stage.small?2:4},()=>({move:new Mover(stage),who:"",parts:[],gone:0}));
  }
  update(game:Game,ear:Ear,now:number,chasers:string[]){
    const near:Other[]=[];
    for(const c of game.cars){
      if(c.sunk&&now>this.gulp){
        const q=ear.place(c,9,70);this.gulp=now+.55*vary(.3);
        if(q.level>.05)this.bank.soon("glug",b=>this.stage.play(b,{bus:"engine",level:.42*q.level*Math.max(.25,1-c.sunk/3.4),pan:q.pan,rate:vary(.12)*(1.1-.1*c.sunk),cut:q.cut}),.3,3);
      }
      if(c.id===game.hero.ride||!passing[c.model]||!c.driver||Math.abs(c.x-ear.x)>115||Math.abs(c.z-ear.z)>115)continue;
      const speed=Math.hypot(c.vx,c.vz),q=ear.place(c,8,115);q.level*=loud[c.model]??1;if(chasers.includes(c.id))q.level*=1.35;
      if(q.level>.04)near.push({who:c.id,model:c.model,speed,q});
    }
    near.sort((a,b)=>b.q.level-a.q.level).splice(this.lanes.length);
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
  siren(game:Game,ear:Ear,now:number,cops:{x:number;y:number;z:number}[]){
    if(!cops.length||now<this.wail)return;
    const q=cops.map(c=>ear.place(c,20,240)).sort((a,b)=>b.level-a.level)[0];this.wail=now+1.46;
    if(q.level>.03)this.bank.soon("siren",b=>this.stage.play(b,{level:.26*q.level,pan:q.pan,rate:.985+Math.random()*.03,cut:q.cut,echo:.3}),.3,2);
  }
  fill(lane:Lane,o:Other,now:number){
    const {audio}=this.stage,rolling="pass:"+o.model,idle="idle:"+o.model;
    this.bank.ask(rolling,1,2.6);this.bank.ask(idle,1,2.9);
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
  clear(){for(const l of this.lanes){l.move.out.gain.value=0;this.empty(l)}}
}
