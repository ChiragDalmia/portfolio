import type {Simulation} from "../../../city/sim.ts";
import {clamp,type Point} from "../../../city/spatial.ts";
import {onLine,scheduled} from "../../../city/transit.ts";
import type {Bank} from "./bank.ts";
import {motors,passing} from "./motors.ts";
import {follow,Mover,type Stage} from "./stage.ts";

type Placed={d:number;pan:number;level:number;cut:number};
export type Place=(p:Point,sim:Simulation,size:number,range:number)=>Placed;
type Other={who:string;model:string;speed:number;q:Placed};
type Part={gain:GainNode;source:AudioBufferSourceNode;still:boolean};
// How far away each kind stays loud, and how far it carries, in metres.
const reach:Record<string,[number,number]>={bus:[10,150],van:[8,120],ferry:[24,420],funicular:[9,140],chair:[6,80]};

// The nearest few vehicles that are not yours. Each one keeps its own pair of
// loops, one rolling and one idling, until it has driven out of earshot.
export class Passers {
  stage:Stage;bank:Bank;slots:{move:Mover;who:string;parts:Part[];gone:number}[];last=new Map<string,{s:number;v:number}>();
  constructor(stage:Stage,bank:Bank){
    this.stage=stage;this.bank=bank;
    this.slots=Array.from({length:stage.small?2:4},()=>({move:new Mover(stage),who:"",parts:[],gone:0}));
  }
  update(sim:Simulation,now:number,gap:number,place:Place){
    const near:Other[]=[],add=(who:string,model:string,p:Point,speed:number)=>{
      const [size,range]=reach[model]??[7,110],q=place(p,sim,size,range);
      if(q.level>.03)near.push({who,model,speed,q});
    };
    for(const v of sim.traffic.vehicles)if(passing[v.model])add("car"+v.id,v.model,v,Math.abs(v.speed));
    for(const s of sim.services){
      const {id,model}=s.line;
      if(!passing[model]||sim.ride?.service===s)continue;
      const t=scheduled(s,sim.elapsed),old=this.last.get(id),moved=old?Math.abs(t.s-old.s)/gap:0,v=old?old.v+((moved<40?moved:old.v)-old.v)*.25:0;
      this.last.set(id,{s:t.s,v});
      add(id,model,onLine(s,t.s,t.direction),t.waiting?0:v);
    }
    near.sort((a,b)=>b.q.level-a.q.level).splice(this.slots.length);
    for(const slot of this.slots){
      const mine=near.find(o=>o.who===slot.who);
      if(mine){this.drive(slot,mine,now,sim.ground.wet);near.splice(near.indexOf(mine),1);continue}
      if(!slot.who)continue;
      slot.gone||=now+.4;follow(slot.move.out.gain,0,now,.09);
      if(now>slot.gone)this.empty(slot);
    }
    for(const slot of this.slots)if(!slot.who&&near.length)this.fill(slot,near.shift()!,now);
  }
  fill(slot:Passers["slots"][number],o:Other,now:number){
    const {audio}=this.stage,rolling="pass:"+o.model,idle="idle:"+o.model,burns=motors[o.model].fire.length>0;
    this.bank.ask(rolling,2,2.6);if(burns)this.bank.ask(idle,2,2.8);
    const first=this.bank.pick(rolling);
    if(!first)return;
    slot.who=o.who;slot.gone=0;
    slot.parts=[first,burns?this.bank.pick(idle):undefined].flatMap((buffer,i)=>{
      if(!buffer)return [];
      const source=audio.createBufferSource(),gain=audio.createGain();
      source.buffer=buffer;source.loop=true;gain.gain.value=0;source.connect(gain).connect(slot.move.wire);source.start(now,Math.random()*buffer.duration);
      return [{gain,source,still:i===1}];
    });
  }
  drive(slot:Passers["slots"][number],o:Other,now:number,wet:number){
    const v=o.speed/passing[o.model].pace;
    slot.gone=0;
    for(const p of slot.parts){
      follow(p.gain.gain,p.still?1-clamp(o.speed/3.4):clamp(v)**.8,now,.15);
      follow(p.source.playbackRate,p.still?1+.12*clamp(v):clamp(Math.sqrt(v),.62,1.5),now,.12);
    }
    slot.move.move(o.q.d,o.q.pan,o.q.level*2.3*(1+.3*wet*clamp(v)),o.q.cut,now);
  }
  empty(slot:Passers["slots"][number]){for(const p of slot.parts){p.source.stop();p.gain.disconnect()}slot.parts=[];slot.who="";slot.gone=0}
  clear(){for(const s of this.slots){s.move.out.gain.value=0;this.empty(s)}this.last.clear()}
}
