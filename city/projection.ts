import { buildCircuit } from "../app/explore/circuit.ts";
import { areaAt, fleet, type Atlas, type Place, type Region, type Street } from "./atlas.ts";
import { entrance, kitFor, outline } from "./catalogue.ts";
import type { Work, Profile } from "./content.ts";
import { parseRecord } from "./schema.ts";
import type { CityRecord } from "./records.ts";
import { contacts, distance, inside, offset, rad, onSolid, polygon, tile, type Solid } from "./spatial.ts";
import { Terrain } from "./terrain.ts";
import release from "./release.json" with {type:"json"};

export const handlers=["borrow","task","talk","transit","ticket","depot","climb","vault","rest","signal",
  "arcade","desk","festival","visitor","wheel","grand-prix","pit-wall","wall","piano","radio",
  "lookout","clock","beacon","arch","park","ramp","wave","pickup","cabinet","photo","inspect"];
const roadway=["walk","car","bike","bus"];
function street(r:CityRecord):Street {
  let points=r.points;
  if(r.prefab==="course"){
    const c=buildCircuit(r.circuit!);
    points=c.samples.map(p=>[r.x+p.x,(r.z+p.z),p.y+(r.height??0)]);
    points.push(points[0]);
  }
  if(!points) throw new Error(r.id+" — missing road nodes");
  const modes=r.prefab==="path"||r.prefab==="bridge"||r.prefab==="crossing"?["walk","bike"]:
    r.prefab==="snow"?["walk","snow"]:r.prefab==="rails"?["rail"]:roadway;
  return {points,id:r.id,name:r.name??r.id,prefab:r.prefab,width:r.width??10,speed:r.speed??16,layer:r.layer??0,
    modes:r.modes??modes,closed:r.closed,hours:r.hours,brief:r.brief,height:r.height,circuit:r.circuit};
}
const defaults=(id:string,i:number):CityRecord=>({
  version:1,id:"address-"+id,kind:"building",prefab:"kiosk",content:id,primary:true,
  x:230+(i%7)*11,z:110-Math.floor(i/7)*14,yaw:0,name:"Visitor annexe",
});
export type Diagnostic={id:string;message:string;fix:string};
export type World = { atlas:Atlas; bounds:Solid[]; issues:Diagnostic[] };
export function project(records:CityRecord[],work:Work[],profile:Profile,options:{draft?:boolean;blocked?:string[]}={}):World {
  const issues:Diagnostic[]=[];
  const report=(id:string,message:string,fix="Edit this record.")=>issues.push({id,message,fix});
  const unique=new Map<string,CityRecord>();
  const entries=new Map(work.map(w=>[w.id,w]));
  if(entries.size!==work.length) report("work","Duplicate work ID");
  const recordsSorted=[...records].sort((a,b)=>a.id<b.id?-1:a.id===b.id?0:1);
  for(const r of recordsSorted) {
    try {parseRecord(r);kitFor(r)} catch(e){report(r.id,(e as Error).message);continue}
    if(unique.has(r.id)) {report(r.id,"Duplicate ID","Give the copy a new ID.");continue}
    if(r.visible==="draft"&&!options.draft) continue;
    if(r.content&&!entries.has(r.content)) report(r.id,"Unknown content "+r.content,"Select a published work.");
    if(r.handler && !handlers.includes(r.handler) && !entries.has(r.handler)) report(r.id,"Unregistered activity "+r.handler);
    if(r.vehicle&&!Object.hasOwn(fleet,r.vehicle)) report(r.id,"Unknown handling profile");
    if(r.kind==="district" && (!r.boundary||!r.name||!r.landmark||!r.color||!r.accent||!polygon(r,r.boundary))) report(r.id,"Invalid district boundary or centre");
    if(r.kind==="road"||r.kind==="transit"){
      if(r.prefab==="course" ? !Number.isInteger(r.circuit) : !r.points) {report(r.id,"Provide route points or a valid circuit.");continue}
      if(r.kind==="transit" && !r.stops) {report(r.id,"The line needs at least two stops.");continue}
      r.points?.forEach(([x,z],i)=>{
        if(!inside(x,z)) report(r.id,"Route leaves the city at node "+i);
        if(i && Math.hypot(x-r.points![i-1][0],z-r.points![i-1][1])<.25) report(r.id,"Two route nodes coincide");
      });
    }
    if(r.kind==="activity"&&r.prefab==="route"&&!(r.gold&&r.silver&&r.gold<r.silver))report(r.id,"Set positive medal times with gold before silver.");
    if(r.kind==="activity"&&!r.steps?.length) report(r.id,"A playable activity requires at least one step.");
    if(r.kind==="npc" && (!r.opening||!r.ending||!r.after||!r.steps)) report(r.id,"Provide a conversation, errand and follow-up.");
    if(r.kind==="scatter" && !(r.seed&&r.radius&&r.count)) report(r.id,"Choose a size, count and seed.");
    if(r.kind==="building"&&!(r.content||r.handler||kitFor(r).handler)) report(r.id,"Choose an exhibit or action.");
    if((r.primary||r.content)&&r.kind!=="building") report(r.id,"Only buildings own work entrances.");
    unique.set(r.id,r);
  }
  let extra=0;
  for(const w of work) {
    const primary=[...unique.values()].filter(r=>r.primary&&r.content===w.id);
    if(primary.length>1) report(primary[1].id,"Duplicate primary frontage","Make this an additional kiosk.");
    if(!primary.length) {
      if(extra>=21){report(w.id,"Visitor annexe is full.","Add a dedicated building.");continue}
      const lot=defaults(w.id,extra++);
      if(unique.has(lot.id)) report(lot.id,"Overflow lot ID already taken");
      else unique.set(lot.id,lot);
    }
  }
  // Attached objects store metres in their owner's frame. Resolve once
  // before computing tile ownership, collision, prompts or map coordinates.
  function placeAt(r:CityRecord,path:string[]=[]):CityRecord{
    if(!r.parent||!r.socket||path.includes(r.id))return r;
    const owner=unique.get(r.parent);
    if(!owner)return r;
    const anchor=placeAt(owner,[...path,r.id]);
    const yaw=anchor.yaw??0;
    const pos=offset(anchor,yaw*rad,r.x,r.z);
    return {...r,...pos,yaw:((r.yaw??0)+yaw)%360};
  }
  const source=Array.from(unique.values(),r=>placeAt(r));
  const regions=source.filter(r=>r.kind==="district"&&r.boundary).map(r=>({
    id:r.id,x:r.x,z:r.z,name:r.name!,color:r.color!,accent:r.accent!,landmark:r.landmark!,boundary:r.boundary!,
  } satisfies Region));
  for(const id of release.districts) if(!regions.some(r=>r.id===id)) report(id,"Missing district");
  const roads=source.filter(r=>r.kind==="road").map(street);
  const courses=[[-977,-461,-131,129],[-998,-441,-657,-300],[427,998,306,675]];
  for(const [index,[left,right,north,south]] of courses.entries()){
    const matches=roads.filter(r=>r.circuit===index);
    if(matches.length!==1){report("course-"+index,"Each race needs exactly one full-size course.");continue}
    const road=matches[0];
    if(road.points.some(([x,z])=>x<left||x>right||z<north||z>south)||road.width<16||road.layer===0)
      report(road.id,"Circuit outside its reserved footprint, deck or minimum width.");
    if(source.filter(r=>r.handler==="grand-prix"&&r.circuit===index).length!==1)
      report(road.id,"Assign one publicly reachable practice gate to this circuit.");
  }
  const terrain=new Terrain(roads);
  const lines=source.filter(r=>r.kind==="transit").map(r=>({
    id:r.id,name:r.name??r.id,model:r.prefab,points:r.points!,stops:r.stops!,speed:r.speed??12,
  }));
  const places:Place[]=[],bounds:Solid[]=[];
  for(const r of source){
    if(r.kind==="road"||r.kind==="transit"||r.kind==="district"||r.kind==="scatter") continue;
    const seen=new Set<string>();
    let parent:CityRecord|undefined=r;
    while(parent) {
      if(seen.has(parent.id)) {report(r.id,"Cyclic parent links"); break}
      seen.add(parent.id);
      if(!parent.parent) break;
      parent=unique.get(parent.parent);
      if(!parent) report(r.id,"Missing parent");
    }
    if(r.prerequisite && !unique.has(r.prerequisite)) report(r.id,"Missing prerequisite");
    const chain=new Set<string>();
    let dependency:CityRecord|undefined=r;
    while(dependency?.prerequisite) {
      if(chain.has(dependency.id)) {report(r.id,"Cyclic unlock");break}
      chain.add(dependency.id);dependency=unique.get(dependency.prerequisite);
    }
    for(const [i,step] of (r.steps??[]).entries()) {
      if(step.target && !unique.has(step.target) && !entries.has(step.target)) report(r.id,"Missing target "+step.target,"Choose a destination or remove the step.");
      if(step.vehicle&&!Object.hasOwn(fleet,step.vehicle)) report(r.id,"Missing loan vehicle");
      if(step.options&&(!Number.isInteger(step.answer)||step.answer!>=step.options.length)) report(r.id,"Choose an answer for step "+(i+1));
      if(step.success!==undefined && (step.success<=i || step.success>r.steps!.length || !Number.isInteger(step.success))) report(r.id,"Step "+(i+1)+" creates a loop or leaves the errand.");
      if(step.retry!==undefined && (!Number.isInteger(step.retry)||step.retry>i)) report(r.id,"Invalid retry checkpoint");
    }
    const region=areaAt(regions,r);
    const kit=kitFor(r),workItem=r.content&&entries.get(r.content);
    const label=workItem && r.primary ? workItem.title : r.name??(workItem?workItem.title:fleet[r.prefab]?.name??r.prefab);
    const handler=r.handler??r.content??kit.handler;
    const p:Place={...r,visible:r.visible==="draft"?undefined:r.visible,label,area:region?.id??"",tile:tile(r.x,r.z),handle:places.length,approach:entrance(r),
      action:handler?kit.action:"",handler,automatic:!recordsSorted.some(v=>v.id===r.id)||undefined};
    places.push(p);
    const box=outline(p,terrain.ground(r.x,r.z));
    if(box) {
      for(const b of bounds) if(contacts(b,box,.1)) report(r.id,"Overlaps "+b.id,"Move clear of "+b.id+".");
      if(!inside(box.x,box.z,Math.max(box.w,box.d)/2)) report(r.id,"Footprint outside the map");
      bounds.push(box);
    }
  }
  const docks=places.filter(p=>p.prefab==="pier");
  for(const p of places){
    if(p.kind==="vehicle"&&["air","water"].includes(fleet[p.prefab]?.family)){
      const nearest=docks.slice().sort((a,b)=>distance(a,p)-distance(b,p))[0];
      if(nearest&&distance(nearest,p)<27)p.approach=nearest.approach;
      else report(p.id,"Watercraft needs a dock within 27 m.");
    }
    const obstacle=bounds.find(b=>b.id!==p.id && onSolid(p.approach,b,.65));
    if(obstacle) report(p.id,"Approach obstructed by "+obstacle.id,"Leave 1.3 m of clear approach.");
    if(!inside(p.approach.x,p.approach.z,1)) report(p.id,"Invalid return point");
    if(!regions.some(region=>polygon(p,region.boundary))) report(p.id,"Outside every district");
    if(p.kind==="building" && terrain.ground(p.x,p.z)<0) report(p.id,"Entrance in the lake","Snap to dry land.");
  }
  for(const line of lines) for(const id of line.stops) {
    if(!places.some(p=>p.id===id && p.prefab==="stop")) report(line.id,"Unknown stop "+id);
  }
  const blocked=options.blocked??[];
  if(!places.some(p=>p.id===release.spawn)) report(release.spawn,"Missing arrival platform");
  const atlas:Atlas={format:release.format,seed:release.seed,spawn:release.spawn,
    places,regions,lines,roads,work,profile,aliases:release.aliases,skyline:[],blocked,barriers:bounds};
  return {atlas,bounds,issues};
}

export function validate(world:World) {
  if(world.issues.length) throw new Error(world.issues.map(e=>e.id+": "+e.message).join("\n"));
  for(const r of world.atlas.roads) if(r.circuit!==undefined) {
    const course=buildCircuit(r.circuit);
    if(r.points.length!==course.samples.length+1 || r.points.some(([x,z])=>!inside(x,z,40))) throw new Error(r.id+" course footprint");
    const [x,z]=r.points[0], [u,v]=r.points.at(-1)!;
    if(distance({x,z},{x:u,z:v})>1e-6) throw new Error(r.id+" open seam");
  }
  return world;
}
