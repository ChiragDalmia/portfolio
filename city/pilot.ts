import { fleet } from "./atlas.ts";
import { green,laneTrip } from "./lanes.ts";
import type { Command } from "./motion.ts";
import { Path } from "./path.ts";
import type { Directions } from "./route.ts";
import type { Simulation } from "./sim.ts";
import { angle,clamp,distance,local,nearestOn,rad,wrap,type Point } from "./spatial.ts";
import { capSpeed } from "./traffic.ts";

// Steering assist steers, brakes and accelerates through the ordinary
// controls. It never writes a position or disables physical contacts.
export type Pilot={path:Path;along:number;waiting:number;end:Point;lights:{s:number;yaw:number;index:number}[]};
export function pilot(sim:Simulation,route:Directions):Pilot|undefined{
  if(!sim.at.ride||route.mode!=="car")return;
  const points=route.path.slice(),streets=route.streets.slice();
  while(points.length>=3&&streets.at(-1)==="Walk to the curb"&&distance(points.at(-1)!,points.at(-2)!)>12){
    points.pop();streets.pop();
  }
  const nodes=laneTrip(points,streets,sim.atlas.roads);
  if(nodes.length<2)return;
  const path=new Path(nodes);
  const lights=sim.traffic.graph.lights.flatMap((j,index)=>{
    const {s,distance:d}=path.closest(j);
    return d>6||s<5||s>path.total-5?[]:[{s,yaw:path.on(s-6).yaw,index}];
  });
  return {path,along:0,waiting:0,end:points.at(-1)!,lights};
}
export function assist(sim:Simulation,c:Command,u:Pilot) {
  const p=sim.at,v=fleet[p.ride],path=u.path,speed=Math.abs(p.speed);
  let closest=Infinity;
  for(let i=1;i<path.nodes.length;i++){
    const s=path.lengths[i-1];
    if(s>u.along+26||path.lengths[i]<u.along-4)continue;
    const q=nearestOn(p,path.nodes[i-1],path.nodes[i]);
    if(q.d2<closest){
      closest=q.d2;
      u.along=s+(path.lengths[i]-s)*q.t;
    }
  }
  const remaining=path.total-u.along;
  const room=distance(p,u.end);
  const look=clamp(3.35+speed*.33,3.4,10);
  const target=path.on(u.along+look);
  const error=wrap(p.yaw-angle(p,target));
  const steering=Math.atan(2*v.axle*Math.sin(error)/Math.max(2.5,distance(p,target)));
  const lock=v.lock*rad/(1+.005*speed*speed);
  c.right=clamp(steering/lock*1.16,-1,1);
  const decel=v.brake*(.52-.13*sim.ground.wet);
  let limit=Math.min(v.max*.77,17.4,capSpeed(remaining-.57,decel));
  const yaw=path.on(u.along).yaw;
  for(let i=1;i<=40;i+=1.75){
    const corner=path.on(u.along+i);
    const bend=Math.abs(wrap(corner.yaw-yaw));
    const speed=bend>.65?4:bend>.24?6.2:bend>.17?10:22;
    limit=Math.min(limit,Math.hypot(speed,capSpeed(i-4.6,decel)));
  }
  for(const l of u.lights){
    const d=l.s-u.along;
    if(d<8||d>48)continue;
    const j=sim.traffic.graph.lights[l.index];
    if(!green(j,l.yaw,sim.elapsed,sim.crossing))limit=Math.min(limit,capSpeed(d-12,decel));
  }
  for(const other of sim.traffic.vehicles){
    const q=local(other,p);
    if(q.z>0&&q.z<30&&Math.abs(q.x)<2.2&&Math.abs(wrap(other.yaw-p.yaw))<1.32){
      limit=Math.min(limit,Math.hypot(other.speed,capSpeed(q.z-7,decel)));
    }
  }
  const park=remaining<1.2||room<1.24;
  c.forward=park?0:clamp((limit-speed)*.84,0,1);
  c.brake=park||limit<speed-.17;
  if(park&&speed<.11){sim.pilot=undefined;sim.message("Parked. Exit when you’re ready.");return}
  u.waiting=speed<.15?u.waiting+1/60:0;
  if(u.waiting>28||closest>92){
    sim.pilot=undefined;
    sim.message("Drive around the obstruction, or choose a direct visit.");
  }
}
