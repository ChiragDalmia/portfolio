import { kitFor } from "./catalogue.ts";
import { scheduled } from "./transit.ts";
import { byId, fleet,type Place } from "./atlas.ts";
import { award,type JobState } from "./profile.ts";
import { angle,distance,wrap,rad,offset,nearestOn,local } from "./spatial.ts";
import type { Step } from "./records.ts";
import type { Simulation } from "./sim.ts";

// Each instruction has a deliberate action, a text equivalent and a single
// success edge. Failure keeps the item and returns to its retry checkpoint.
export const verbs:Record<Step["verb"],string>={
  reach:"Check in",enter:"Enter",talk:"Talk",choose:"Choose",pickup:"Pick up",deliver:"Hand over",board:"Board",
  drive:"Pass gate",follow:"Follow",align:"Line up",photo:"Photograph",event:"Wait for signal",inspect:"Inspect",
  launch:"Try",mark:"Record",award:"Claim",brake:"Brake",park:"Park",clear:"Clear",trick:"Jump",dock:"Moor",
  lift:"Take off",tune:"Tune",match:"Match",ring:"Ring bell",trace:"Trace",wave:"Wave",coast:"Coast",
};
export type Task={owner:Place;target:Place;step:Step;state:JobState;near:boolean;validVehicle:boolean};
const spots=["stop","pier","bench","arch","lift"],there=["reach","deliver","brake","park","dock","trick","lift","coast","wave","ring","event","clear"];
export const deed=({step,target}:Task)=>verbs[step.verb]+(there.includes(step.verb)||["pickup","choose","tune","match","align","trace"].includes(step.verb)&&(target.kind==="building"||spots.includes(target.prefab))?" at ":" ")+target.label;
// Gates count as the vehicle rolls through them. There is nothing to press.
export const pressable=(j:Task|undefined,riding:string):j is Task=>!!j?.near&&!(j.step.verb==="drive"&&riding&&!j.state.assisted);
export function task(sim:Simulation):Task|undefined{
  const state=sim.profile.job;if(!state)return;
  const owner=sim.map.get(state.id),step=owner?.steps?.[state.stage];
  if(!owner||!step)return;
  const target=step.target?byId(sim.atlas,step.target):owner;
  if(!target)return;
  const q=target.id==="drifter"?drifter(sim,target):state.assisted?sim.place(sim.staging(target)??target):sim.place(target);
  const offshore=target.prefab==="buoy",air=offshore&&step.vehicle==="plane"&&!state.assisted;
  if(owner.id==="pier-postcard"&&step.verb==="photo"&&!state.assisted)
    return {owner,target,step,state,near:!!sim.wheel&&sim.at.y>sim.ground.land.ground(target.x,target.z)+46,validVehicle:true};
  const stop=target.prefab==="stop"&&["tram","bus","taxi"].includes(sim.at.ride);
  const radius=step.verb==="follow"?20:target.kind==="building"?6.35:sim.at.ride?5.34:4.21;
  const berth=(target.prefab==="pier"||owner.id==="last-ferry"&&target.prefab==="stop")&&["water","air"].includes(fleet[sim.at.ride]?.family);
  const near=air?sim.at.flying&&distance(sim.at,q)<26&&sim.at.y>=(step.values?.[2]??0)&&sim.at.y<=(step.values?.[3]??154):
    berth?!sim.at.flying&&distance(sim.at,q)<16:stop?sim.at.ride==="tram"?sim.platform?.id===target.id:distance(sim.at,q)<15:distance(sim.at,q)<radius&&Math.abs(sim.at.y-sim.ground.land.sample(q.x,q.z).y)<(sim.at.flying?145:6.2);
  const validVehicle=state.assisted||!step.vehicle||step.vehicle===sim.at.ride;
  if(state.assisted&&offshore){
    const pier=sim.staging(target);
    return {owner,target,step,state,near:!!pier&&distance(sim.at,pier.approach)<4.2,validVehicle};
  }
  return {owner,target,step,state,near:near&&sim.canSee(target),validVehicle};
}
export function drifter(sim:Simulation,p:Place){
  return {x:p.x+2.7*Math.sin(sim.elapsed*.39),z:p.z+1.7*Math.cos(sim.elapsed*.25),y:0,yaw:.25*Math.sin(sim.elapsed*.23)};
}
export function offer(sim:Simulation,p:Place){
  if(!p.steps?.length)return "There is no errand here.";
  if(!sim.canSee(p)||p.steps.some(s=>s.target&&sim.atlas.blocked.includes(byId(sim.atlas,s.target)?.area??"")))return "A required district is closed.";
  if(p.prerequisite&&!sim.profile.outcomes.includes(p.prerequisite))return "First finish "+(sim.map.get(p.prerequisite)?.label??p.prerequisite)+".";
  if(p.weather&&sim.weather!==p.weather)return "Come back in "+p.weather+" weather. Choose Radio & Forecast to change it.";
  if(p.hours){
    const [a,b]=p.hours,hour=sim.hour;
    if(a<b?hour<a||hour>=b:hour<a&&hour>=b)return "Available "+a+":00 – "+b+":00. Change the time in Radio & Forecast.";
  }
  return "";
}
export function begin(sim:Simulation,p:Place,assisted=false){
  const reason=offer(sim,p);
  if(reason){sim.message(reason);return false}
  if(sim.mission)sim.returnVehicle(sim.mission.origin);
  sim.skiff=undefined;
  sim.encounters.invitation=undefined;
  sim.profile.job={id:p.id,stage:0,start:sim.time,elapsed:0,branch:0,progress:0,assisted,faults:0,items:[]};
  sim.profile.route="";sim.guided=undefined;
  award(sim.profile.seen,p.id);
  sim.scan();sim.events.push({type:"save"},{type:"turn"});
  return true;
}
export function abandon(sim:Simulation){
  if(sim.mission)sim.returnVehicle(sim.mission.origin);
  sim.skiff=undefined;
  sim.profile.job=undefined;sim.profile.route="";sim.guided=undefined;
  sim.events.push({type:"turn"},{type:"save"});sim.scan();
}
export function retry(sim:Simulation){
  const j=task(sim);
  if(!j)return;
  j.state.faults++;j.state.progress=0;j.state.stage=j.step.retry??j.state.stage;
  sim.profile.route="";sim.events.push({type:"turn"},{type:"save"});sim.scan();
}
export function finishStep(sim:Simulation,j:Task){
  const {step,state,target,owner}=j,p=sim.profile;
  if(state!==p.job||owner.steps?.[state.stage]!==step)return false;
  if(owner.id==="ren"&&step.verb==="inspect")for(const id of ["b14-184211","b18-184219","b31-184226"])award(state.items,id);
  if(step.verb==="pickup"){
    award(state.items,target.id);
    if(target.id==="drifter"&&!state.assisted)sim.skiff=drifter(sim,target);
  }
  if(step.verb==="deliver")state.items.shift();
  if(target.kind==="ticket")award(p.tickets,target.id);
  if(owner.id==="garden-tracks"&&step.verb==="deliver"){p.pet="cat";p.companion=true}
  if(step.verb==="wave")sim.gesture=1.9;
  if(step.verb==="ring")sim.cue("bell");
  if(step.verb==="clear")award(p.outcomes,"cleared-"+target.id);
  if(owner.id==="leo"&&step.options)sim.cue("chime");
  if(step.verb==="photo")sim.cue("shutter");
  state.progress=0;state.stage=step.success??state.stage+1;
  sim.guided=undefined;p.route="";
  const next=owner.steps![state.stage];
  if(!next){
    const fresh=award(p.outcomes,owner.id);
    if(owner.reward)award(p.unlocks,owner.reward);
    if(owner.kind==="npc")award(p.contacts,owner.id);
    if(owner.duration&&!state.assisted){
      const key="shift-"+owner.id;
      const score=Math.max(1,Math.round(1000-Math.max(0,state.elapsed-owner.duration)*3-state.faults*40));
      p.scores[key]=Math.max(p.scores[key]??0,score);
    }
    if(owner.prefab==="route"){
      const competitive=!state.assisted&&!state.faults&&state.elapsed>0;
      const medal=!competitive?1:state.elapsed<=(owner.gold??0)?3:state.elapsed<=(owner.silver??0)?2:1;
      p.medals[owner.id]=Math.max(p.medals[owner.id]??0,medal);
      if(competitive)p.scores[owner.id]=Math.min(p.scores[owner.id]??Infinity,state.elapsed);
    }
    if(sim.mission)sim.returnVehicle(sim.mission.origin);
    sim.skiff=undefined;
    p.job=undefined;
    sim.events.push({type:"finished",id:owner.id,text:fresh?"first":"replay"});
  }else if(step.feedback)sim.message(step.feedback);
  sim.feel(next?"collect":"cheer");
  sim.cue("chime");sim.scan();sim.events.push({type:"turn"},{type:"save"});
  return true;
}
export function inBay(sim:Simulation,target:Place){
  const a=sim.at,v=fleet[a.ride];
  if(target.id!=="van-bay")return !(a.ride==="plough"&&sim.blade);
  const yaw=(target.yaw??0)*rad,{w,d}=kitFor(target);
  if(!v||Math.abs(wrap(yaw-a.yaw))>.15)return false;
  for(const side of [-.5,.5])for(const end of [-.5,.5]){
    const q=local(offset(a,a.yaw,side*v.w,end*v.d),{...target,yaw});
    if(Math.abs(q.x)>w/2||Math.abs(q.z)>d/2)return false;
  }
  return true;
}
function ferryHere(sim:Simulation,target:Place){
  const line=sim.services.find(s=>s.line.id==="line-lake");
  if(!line||Math.abs(sim.at.speed)>.7)return false;
  const service=scheduled(line,sim.elapsed);
  return service.waiting&&service.at.id===target.id;
}
export function signalFerry(sim:Simulation){
  const j=task(sim),line=sim.services.find(s=>s.line.id==="line-lake");
  if(!line||!j?.near||!j.validVehicle||j.owner.id!=="last-ferry"||j.step.verb!=="event"||Math.abs(sim.at.speed)>.7)return false;
  const at=line.visits.find(v=>v.at.id===j.target.id);
  if(!at)return false;
  const wait=(at.arrival-(sim.elapsed+line.offset-line.delay)%line.period+line.period)%line.period;
  if(!ferryHere(sim,j.target)){
    line.offset+=wait+.01;j.state.elapsed+=wait;
  }
  sim.cue("horn");return ferryHere(sim,j.target);
}
export function respond(sim:Simulation,answer?:number){
  const j=task(sim);
  if(!j)return "No active errand.";
  const {step,state,target}=j;
  if(!j.near&&step.target)return "Get closer to "+target.label+".";
  if(!j.validVehicle)return "Bring the "+fleet[step.vehicle!].name+".";
  if(step.verb==="photo")return "Frame the photograph in Camera.";
  if(j.owner.id==="neon-delivery"&&sim.at.ride&&!["board","bike"].includes(sim.at.ride))return "Go on foot, by board or by bike.";
  if(!state.assisted&&j.owner.id==="brake-point"&&state.faults)return "Restart for a clean descent.";
  if(step.options){
    if(answer===undefined)return "Pick a response.";
    state.branch=answer;
    if(answer!==step.answer){retry(sim);return step.hint??"Take another look."}
  }
  if(step.verb==="launch")return "Try the exhibit to continue.";
  if(!state.assisted){
    const speed=Math.abs(sim.at.speed);
    if(step.verb==="park"&&!inBay(sim,target))return "Check the marked bay, heading and equipment.";
    if(j.owner.id==="last-ferry"&&step.verb==="event"){
      if(!signalFerry(sim))return "Stop beside the ferry pier first.";
      state.progress=2;
    }
    if(step.verb==="board"&&(!sim.at.ride||sim.origin!==target.id))return "Board at the marked stop or vehicle.";
    if(step.verb==="dock"&&(sim.at.flying||!sim.at.ride||speed>.66))return "Settle on the water and stop first.";
    if(target.id==="drifter"&&speed>1.38)return "Slow to walking pace to attach the line.";
    if(j.owner.id==="harbour-tow"&&step.verb==="deliver"&&(!state.items.includes("drifter")||!sim.skiff||distance(sim.skiff,target)>23||speed>.66))
      return "Bring the skiff alongside the pier before releasing the line.";
    if(["pickup","deliver","park","dock","brake"].includes(step.verb)&&speed>1.9)return "Stop by the marker first.";
    if(step.verb==="brake"&&target.prefab==="stop"&&!sim.doors)return "Open the passenger doors at the mark.";
    if(step.verb==="align"&&!step.options&&Math.abs(wrap(sim.at.yaw-(target.yaw??0)*rad))>.41)return "Turn to match the platform.";
    if(step.verb==="clear"&&(!sim.blade||speed<=.45||speed>5.1))return "Lower the blade and slow below 18 km/h.";
    if(step.verb==="lift"&&!sim.at.flying)return "Lift off over the lake.";
    if(step.verb==="trick"&&(speed<1||sim.at.y<=sim.at.floor+.2))return "Jump at the marker.";
    if(step.verb==="drive")return "Drive through the gate.";
    if(step.verb==="coast")return "Keep rolling without throttle.";
    if((step.verb==="event"||step.verb==="follow")&&state.progress<(step.values?.[0]??2))return "Hold your position.";
  }
  finishStep(sim,j);return "";
}
export type FramePoint={x:number;y:number;z:number};
export function inFrame(points:FramePoint[],zoom:number,x:number,y:number,border:number){
  if(!points.length||![zoom,x,y,border].every(Number.isFinite)||zoom<1||zoom>2.5||x<0||x>1||y<0||y>1)return false;
  return points.every(p=>{
    const u=p.x*zoom-x*(zoom-1),v=p.y*zoom-y*(zoom-1);
    return p.z>=-1&&p.z<=1&&u>=(border?18/960:0)&&u<=(border?942/960:1)&&
      v>=(border?18/540:0)&&v<=(border?471/540:1);
  });
}
export function submitPhoto(sim:Simulation,j:Task,direction:number,zoom:number,frame?:{
  points?:FramePoint[];x:number;y:number;border:number
}){
  const current=task(sim);
  if(!current||current.state!==j.state||current.step!==j.step||!current.near||!current.validVehicle||j.step.verb!=="photo")return false;
  const name=j.owner.id;
  const desired=name==="pier-postcard"?3:name==="flight-photo"?2:Math.round(((j.target.yaw??0)+360)/90)%4;
  if(direction!==desired||!Number.isFinite(zoom)||zoom<1||zoom>2.5)return false;
  if(name==="two-in-frame"||name==="bridge-frame"){
    // An illustrated print uses the same crop as the scene, with the two
    // sets of landmarks expressed in the illustration's own pixel space.
    const fallback=name==="two-in-frame"?[[120,323],[545,404],[732,285],[835,430]]:[[188,176],[204,402],[758,176],[774,402]];
    const points=frame?.points??(j.state.assisted?fallback.map(([x,y])=>({x:x/960,y:y/540,z:0})):[]);
    if(points.length<4||!inFrame(points,zoom,frame?.x??.5,frame?.y??.5,frame?.border??1))return false;
  }
  return finishStep(sim,current);
}
export function playStep(sim:Simulation,id:string){
  const j=task(sim);
  if(j?.step.verb==="launch"&&(j.step.target===id||j.target.content===id))finishStep(sim,j);
}
export function tickJob(sim:Simulation,dt:number,throttle:number){
  if(!sim.profile.job)return;
  sim.profile.job.elapsed+=dt;
  const j=task(sim);if(!j)return;
  const {step,state}=j;
  if(step.verb==="board"&&sim.ride?.from.id===j.target.id&&!state.assisted){
    finishStep(sim,j);return;
  }
  if(step.verb==="award"||step.verb==="mark"&&!step.target){finishStep(sim,j);return}
  if(j.owner.id==="harbour-tow"&&!state.assisted&&state.stage>=2){
    const boat=sim.skiff;
    if(!boat||sim.at.ride!=="tug"||distance(sim.at,boat)>19){
      state.stage=1;state.items=[];sim.skiff=undefined;
      sim.message("Line lost. Return to the skiff to reattach it.");
      sim.events.push({type:"turn"},{type:"save"});return;
    }
    const gap=distance(boat,sim.at);
    if(gap>8){
      boat.yaw=angle(boat,sim.at);
      const next=offset(boat,boat.yaw,0,(gap-8)*Math.min(1,dt*2));
      if(sim.ground.ready(next)&&sim.ground.land.sample(next.x,next.z).material==="water")Object.assign(boat,next);
    }
  }
  if(!j.validVehicle||state.assisted||!sim.canSee(j.target))return;
  if(j.owner.id==="brake-point"&&state.faults)return;
  if(j.owner.id==="last-ferry"&&step.verb==="event"&&!ferryHere(sim,j.target)){state.progress=0;return}
  if(step.options)return;
  if(step.verb==="drive"&&!step.options){
    const body=sim.at,point=sim.place(j.target);
    const [limit=Infinity,min=0,low=0,high=154]=step.values??[];
    const radius=step.vehicle==="plane"?26:5.34;
    const surface=sim.ground.land.sample(point.x,point.z);
    const sameLayer=step.vehicle==="plane"||Math.abs(body.y-surface.y)<3;
    // Speed is sampled once as the vehicle enters a marker. Slowing inside
    // the marker after a miss cannot retroactively claim it.
    const entering=!["gate","buoy"].includes(j.target.prefab)||distance(sim.previous,point)>radius;
    if(entering&&sameLayer&&body.ride&&body.speed>.45&&nearestOn(point,sim.previous,body).d2<=radius**2&&
        (step.vehicle!=="plane"||body.flying&&body.y>=low&&body.y<=high)){
      if(body.speed<=limit&&body.speed>=min)finishStep(sim,j);
      else if(!state.progress){state.progress=1;sim.message("Outside the marked speed. Circle back and try again.")}
    }else state.progress=0;
    return;
  }
  if(!j.near){state.progress=0;return}
  const a=sim.at;
  switch(step.verb){
    case "board":if(step.vehicle&&a.ride===step.vehicle&&sim.origin===j.target.id)finishStep(sim,j);break;
    case "reach":finishStep(sim,j);break;
    case "coast":if(Math.abs(throttle)<.1&&a.speed>1.6)finishStep(sim,j);break;
    case "lift":if(a.flying)finishStep(sim,j);break;
    case "clear":if(sim.blade&&Math.abs(a.speed)>.45&&Math.abs(a.speed)<=5.1)finishStep(sim,j);break;
    case "trick":if(Math.abs(a.speed)>=1&&a.y>a.floor+.2)finishStep(sim,j);break;
    case "park":case "brake":case "dock":
      if(a.flying||step.verb==="park"&&!inBay(sim,j.target)){state.progress=0;break;}
      if(step.verb==="brake"&&j.target.prefab==="stop"&&!sim.doors){state.progress=0;break}
      state.progress=Math.abs(a.speed)<.66&&a.ride?state.progress+dt:0;
      if(state.progress>.6)finishStep(sim,j);break;
    case "event":case "follow":state.progress+=dt;if(state.progress>=(step.values?.[0]??2))finishStep(sim,j);break;
  }
}
