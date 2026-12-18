import {fleet,type Place} from "./atlas.ts";
import type {Simulation} from "./sim.ts";
import {contacts,distance,inside,offset,onSolid,rad,type Pose,type Solid} from "./spatial.ts";

export function accepts(stop:Place,model:string){
  const v=fleet[model];
  if(!v||v.family==="race")return false;
  if(v.family==="rail")return stop.prefab==="stop"&&["stop-bay","stop-quay","stop-square","stop-market","stop-harbour"].includes(stop.id);
  if(v.family==="air")return stop.id==="dock-air"||stop.id==="hangar";
  if(v.family==="water")return stop.prefab==="pier"||stop.prefab==="boathouse";
  if(v.family==="snow")return (stop.area==="ridge"||stop.area==="pass")&&(["stop","bay","garage"].includes(stop.prefab)||stop.handler==="depot");
  if(stop.prefab==="pier"||stop.area==="isles")return false;
  return ["stop","garage","bay","rack","gatehouse"].includes(stop.prefab)||stop.handler==="depot";
}
export function findBay(sim:Simulation,stop:Place,model:string):Pose|undefined{
  if(!accepts(stop,model))return;
  const v=fleet[model];
  let pivot=stop;
  if(stop.prefab==="boathouse"||stop.prefab==="hangar")pivot=sim.map.get(stop.prefab==="hangar"?"dock-air":"dock-isles")!;
  if(!pivot||!sim.canSee(stop)||!sim.canSee(pivot))return;
  if(v.family==="rail"){
    const q=sim.line.path.body(sim.line.path.closest(stop).s,5.51);
    return clear(sim,model,q,false)?q:undefined;
  }
  const harbour=v.family==="air"||v.family==="water";
  for(const r of [0,3,6,9,12,15])for(let n=0;n<(r?12:1);n++){
    const yaw=n*Math.PI/6,p=offset(pivot,yaw,0,r);
    if(!inside(p.x,p.z,10)||!sim.ground.ready(p))continue;
    const floor=sim.ground.land.sample(p.x,p.z);
    const dir=harbour?yaw:floor.road?floor.yaw:(pivot.yaw??0)*rad;
    const candidate={...p,y:floor.y,yaw:dir};
    if(clear(sim,model,candidate,harbour))return candidate;
  }
}

function clear(sim:Simulation,model:string,p:Pose,water:boolean){
  const v=fleet[model],g=sim.ground;
  const hull:Solid={...p,id:model,base:p.y,h:2.3,d:v.d,w:v.w};
  const layer=g.land.sample(p.x,p.z,p.y).layer;
  const seen=new Set<Solid[]>();
  const slices=Math.ceil(v.d/1.5);
  for(let i=0;i<=slices;i++)for(const side of [-.5,0,.5]){
    const q=offset(p,p.yaw,v.w*side,v.d*(i/slices-.5));
    if(!inside(q.x,q.z,1)||!g.ready(q))return false;
    const floor=g.land.sample(q.x,q.z,p.y,layer);
    if((floor.material==="water")!==water||floor.layer!==layer||Math.abs(floor.y-p.y)>1.4)return false;
    const boxes=g.solid(q);
    if(!seen.has(boxes)&&boxes.some(b=>contacts(b,hull,.68)))return false;
    seen.add(boxes);
  }
  const occupied=(q:Pose,id:string)=>{
    const other=fleet[id];
    return contacts(hull,{...q,base:q.y,id,w:other.w,d:other.d,h:2.3},.68);
  };
  if(sim.traffic.people.some(c=>Math.abs(c.y-p.y)<2.3&&onSolid(c,hull,1)))return false;
  if(sim.traffic.vehicles.some(c=>occupied(c,c.model)))return false;
  for(const q of [sim.parked,sim.mission])if(q&&occupied(q,q.model))return false;
  if(sim.at.ride&&occupied(sim.at,sim.at.ride))return false;
  for(const q of sim.atlas.places){
    if(distance(q,p)>36)continue;
    if(q.kind==="npc"&&onSolid(sim.place(q),hull,1))return false;
    if(q.kind!=="vehicle"||q.prefab===model||[sim.origin,sim.parked?.origin,sim.mission?.origin].includes(q.id))continue;
    if(occupied({...q,y:g.land.sample(q.x,q.z).y,yaw:(q.yaw??0)*rad},q.prefab))return false;
  }
  return true;
}
