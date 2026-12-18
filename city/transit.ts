import { byId,type Atlas,type Line,type Place } from "./atlas.ts";
import { laneTrip } from "./lanes.ts";
import type { Directions } from "./route.ts";
import { Path } from "./path.ts";
import { clamp, distance, offset, smooth, type Point,type Pose } from "./spatial.ts";
import { baseGround } from "./terrain.ts";

export type StopTime={s:number;arrival:number;leave:number;at:Place;direction:number};
export type Service={line:Line;path:Path;visits:StopTime[];period:number;offset:number;hold:number;delay:number};
export type Rider={service:Service;departure:number;target:number;from:Place;to:Place;direction:number;elapsed:number;duration:number;view:number;taxi?:boolean;legs?:{stop:Place;start:number;end:number;from:number;to:number}[];final?:Place;side?:number};
export function timetable(atlas:Atlas,line:Line) {
  const path=new Path(line.points);
  const stops=line.stops.map(id=>byId(atlas,id)!);
  const visits:StopTime[]=[];
  const times=stops.map(stop=>path.closest(stop).s);
  const run=(indices:number[],direction:number)=>{
    for(const i of indices) {
      const at=stops[i],s=times[i];
      const last=visits.at(-1);
      const dx=last?Math.abs(s-last.s):0;
      const arrival=last?last.leave+(dx/line.speed)+2:0;
      visits.push({at,s,arrival,leave:arrival+(line.model==="chair"?2:5.75),direction});
    }
  };
  const ids=stops.map((_,i)=>i);
  run(ids,1);
  if(path.closed) {
    const last=visits.at(-1)!;
    const arrival=last.leave+(path.total-times.at(-1)!+times[0])/line.speed+2;
    visits.push({...visits[0],s:times[0]+path.total,arrival,leave:arrival+5.75});
  }else run(ids.reverse().slice(1),-1);
  const period=visits.at(-1)!.arrival;
  const start=line.model==="tram"?visits[1].leave-2.44:period*.21;
  return {line,path,visits,period,offset:start,delay:0,hold:0} satisfies Service;
}
const smoothRide=(t:number,duration:number)=>{
  const ease=Math.min(.33,2/duration);
  return (t<ease?.5*t*t/ease:t>1-ease?1-ease-.5*(1-t)**2/ease:t-.5*ease)/(1-ease);
};
export function scheduled(s:Service,elapsed:number) {
  const at=((elapsed+s.offset-s.delay)%s.period+s.period)%s.period;
  let i=0;
  while(i+1<s.visits.length-1 && s.visits[i+1].arrival<=at)++i;
  const v=s.visits[i],next=s.visits[i+1];
  const duration=next.arrival-v.leave;
  const f=smoothRide(clamp((at-v.leave)/duration),duration);
  const along=v.s+f*(next.s-v.s);
  const direction=Math.sign(next.s-v.s)||1;
  return {s:along,at:v.at,waiting:at<v.leave,next:next.at,direction,due:next.arrival-at};
}
export function onLine(s:Service,along:number,direction:number,section=0):Pose {
  const mode=s.line.model;
  const tram=mode==="tram";
  const p=s.path.body(along-(tram?(section-2)*5.81*direction:0),tram?5.51:mode==="ferry"?11:2,direction);
  const foot=baseGround(p.x,p.z);
  const sky=mode==="chair"||mode==="funicular";
  p.y=mode==="ferry"?.4:Math.max(0,foot)+(sky?mode==="chair"?7:1:.164);
  if(mode==="bus"||mode==="taxi"&&s.line.id!=="car-service"){
    const atBay=mode==="bus"?Math.max(...s.visits.map(v=>smooth((21-Math.abs(v.s-along))/17))):0;
    Object.assign(p,offset(p,p.yaw,-2.48-1.24*atBay,0));
  }
  return p;
}
export function ticket(s:Service,from:Place,to:Place):Rider {
  const a=s.visits.find(v=>v.at.id===from.id),b=s.visits.find(v=>v.at.id===to.id);
  if(!a||!b||a===b)throw new Error("Choose another stop on this service");
  const target=b.s+(s.path.closed&&b.s<a.s?s.path.total:0);
  const direction=Math.sign(target-a.s);
  const stops=s.visits.slice(0,s.line.stops.length).map(v=>({
    at:v.at,s:v.s+(s.path.closed&&v.s<a.s?s.path.total:0),
  })).filter(v=>direction*(v.s-a.s)>0&&direction*(target-v.s)>=0).sort((u,v)=>(u.s-v.s)*direction);
  let last=a.s,time=.85;
  const legs=stops.map(v=>{
    const end=time+2+Math.abs(v.s-last)/s.line.speed;
    const leg={stop:v.at,start:time,end,from:last,to:v.s};
    time=end+3.6;last=v.s;
    return leg;
  });
  const duration=(legs.at(-1)?.end??2)+.67;
  return {service:s,departure:a.s,target,from,to,direction,elapsed:0,duration,view:0,legs};
}

// This extra train uses the same rails but its own clock and stopping plan.
export function festivalRide(service:Service,from:Place,to:Place){
  const special={...service,line:{...service.line,id:"festival-510",name:"Festival 510"},delay:0,hold:0};
  const ride=ticket(special,from,to);
  ride.view=1;
  return ride;
}
export function ridePosition(ride:Rider) {
  for(const leg of ride.legs??[]){
    if(ride.elapsed>leg.end)continue;
    const duration=leg.end-leg.start;
    const t=smoothRide(clamp((ride.elapsed-leg.start)/duration),duration);
    return leg.from+(leg.to-leg.from)*t;
  }
  if(ride.legs)return ride.target;
  const progress=clamp(ride.elapsed/ride.duration);
  return ride.departure+smoothRide(progress,ride.duration)*(ride.target-ride.departure);
}
export function arrivalBoard(s:Service,at:Place,elapsed:number){
  const time=((elapsed+s.offset-s.delay)%s.period+s.period)%s.period;
  const list=s.visits.slice(0,-1).flatMap((v,i)=>{
    if(v.at.id!==at.id)return [];
    const due=time>=v.arrival&&time<v.leave?0:(v.arrival-time+s.period)%s.period;
    return [{due,via:s.visits[i+1].at,departure:(v.leave-time+s.period)%s.period}];
  });
  return list.sort((a,b)=>a.due-b.due);
}
export function nextStation(ride:Rider) {
  const leg=ride.legs?.find(v=>ride.elapsed<v.end+1.75);
  return {stop:leg?.stop??ride.to,seconds:Math.ceil(Math.max(0,(leg?.end??ride.duration)-ride.elapsed)),
    stopped:leg?ride.elapsed<leg.start||ride.elapsed>=leg.end:false};
}

export function cabTrip(atlas:Atlas,route:Directions,from:Place,to:Place):Rider|undefined {
  if(route.mode!=="car"||route.path.length<2||route.total<9)return;
  const points=route.path.slice(),streets=route.streets.slice();
  // The driver meets the passenger on public pavement and leaves the last
  // few metres to the front door to the pedestrian transfer.
  if(streets[0]==="Leave parking"){points.shift();streets.shift()}
  if(streets.at(-1)==="Walk to the curb"){points.pop();streets.pop()}
  const nodes=laneTrip(points,streets,atlas.roads);
  if(nodes.length<2)return;
  const path=new Path(nodes),speed=12.2;
  if(path.total<7)return;
  const line:Line={id:"car-service",model:"taxi",name:"City taxi",points:nodes,stops:[from.id,to.id],speed};
  const service:Service={line,path,visits:[],period:0,offset:0,hold:0,delay:0};
  return {service,from,to,departure:0,target:path.total,duration:path.total/speed+2,elapsed:0,direction:1,view:0,taxi:true};
}
export function closestStop(service:Service,point:Point) {
  return service.visits.reduce((best,n)=>distance(point,n.at)<distance(point,best.at)?n:best).at;
}
