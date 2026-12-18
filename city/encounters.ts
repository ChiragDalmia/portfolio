import type {Simulation} from "./sim.ts";
import type {Place} from "./atlas.ts";
import {visible} from "./motion.ts";
import {angle,distance,hash,random} from "./spatial.ts";
import {offer} from "./jobs.ts";
import {award,type Profile} from "./profile.ts";

export function weight(p:Profile,id:string){
  return !p.seen.includes(id)?8:p.contacts.includes(id)?3:1;
}
export function schedule(sim:Simulation,x:Place){
  const p=sim.profile;
  if(x.hours)p.clock=x.hours[0]*60+1;
  if(x.weather){p.weather=x.weather;p.automatic=false}
  sim.conditions(true);sim.closures();
}
export class Encounters{
  next=5;
  invitation?:Place;
  end=0;
  actors:Place[];
  constructor(places:Place[]){this.actors=places.filter(p=>p.kind==="npc")}
  defer(sim:Simulation,x:Place){
    const p=sim.profile;
    award(p.seen,x.id);
    p.declined[x.id]=(p.social?.elapsed??0)+180;
    this.invitation=undefined;
    sim.events.push({type:"save"});
  }
  check(sim:Simulation){
    const p=sim.profile,s=p.social??={elapsed:0,available:0,recent:[]};
    s.elapsed+=1;
    const busy=!!p.job||!sim.onFoot||sim.seat||sim.arrival||sim.guided?.length||sim.at.speed>4.5||!sim.settings.invitations;
    if(this.invitation&&(busy||this.end<=s.elapsed||distance(sim.at,sim.place(this.invitation))>34||offer(sim,this.invitation)))this.invitation=undefined;
    if(this.invitation||busy||s.elapsed<Math.max(this.next,s.available))return;
    this.next=s.elapsed+3;
    const candidates=this.actors.filter(x=>{
      if(s.recent.includes(x.id)||p.declined[x.id]>s.elapsed||!sim.canSee(x)||offer(sim,x))return false;
      const q=sim.place(x),d=distance(q,sim.at);
      if(d>28||d<2||x.area!==sim.region&&x.id!=="mira"||Math.cos(angle(sim.at,q)-sim.camera)<.21)return false;
      if(sim.traffic.vehicles.some(c=>distance(c,q)<4.8)||[sim.parked,sim.mission].some(car=>car&&distance(q,car)<3))return false;
      return visible(sim.at,q,sim.ground.solid(sim.at),x.id);
    });
    if(!candidates.length)return;
    const rng=random(hash(p.seed,"people-"+Math.floor(s.elapsed)));
    let pick=rng()*candidates.reduce((sum,v)=>sum+weight(p,v.id),0);
    const v=candidates.find(v=>(pick-=weight(p,v.id))<0)??candidates[0];
    this.invitation=v;this.end=s.elapsed+14;
    s.recent=[...s.recent.slice(-2),v.id];s.available=s.elapsed+90;
    award(p.seen,v.id);sim.events.push({type:"save"});
  }
}
export const convoy=[
  {line:"Red 510",id:"R59",time:"18:38:00",after:"18:38:00"},
  {line:"Blue North",id:"B14",time:"18:42:11",after:"18:42:11"},
  {line:"Blue North",id:"B18",time:"18:42:19",after:"18:46:11"},
  {line:"Blue North",id:"B31",time:"18:42:26",after:"18:50:11"},
];
