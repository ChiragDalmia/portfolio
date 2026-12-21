import { fleet,type Atlas } from "./atlas.ts";
import { connector, green, network, phase, walkingPoint, type Lane, type Walk } from "./lanes.ts";
import { blockedAt,roadWorks } from "./network.ts";
import { onLine,ridePosition,type Rider } from "./transit.ts";
import type { Body } from "./motion.ts";
import type { Path } from "./path.ts";
import type { Simulation } from "./sim.ts";
import { angle,clamp,distance,local,mix,nearestOn,offset,onSolid,random,wrap,type Point,type Pose,type Solid } from "./spatial.ts";
import { dt } from "./time.ts";

type Car=Pose & {
  lane:Lane; turn?:Path; next?:Lane; id:number; model:string; s:number;
  speed:number; goal:number; travelled:number; waiting:number; signal:number; avoiding:number;
};
type Walker=Pose & {
  id:number; path:Walk; t:number; dir:number; speed:number; pace:number;
  wave?:number;
  stride:number; side:number; avoid:number; pause:number; shelter?:Point; waiting:boolean;
};
const models=["sedan","hatch","wagon","taxi","van","hatch"];
export const capSpeed=(space:number,deceleration:number)=>Math.sqrt(Math.max(0,2*deceleration*space));
const surface=(sim:Simulation,p:Point)=>sim.ground.land.sample(p.x,p.z,sim.ground.land.ground(p.x,p.z),0).y;
const axis=(a:Point,b:Point)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.z-b.z));

export class Traffic {
  graph:ReturnType<typeof network>;
  atlas:Atlas;
  random:()=>number;
  vehicles:Car[]=[];
  people:Walker[]=[];
  works:Solid[]=[];
  closed:string[]=[];
  overrides:string[]=[];
  serial=0;
  mobile=false;
  level=0;
  activated=false;
  version=0;
  changed=-1;
  lastEvent=-20;
  reserved:Pose[]=[];
  trackBlock=false;
  lastGreeting=-10;
  greet(sim:Simulation){
    if(sim.elapsed-this.lastGreeting<4)return;
    const person=this.people.filter(w=>axis(w,sim.at)<9&&!w.path.crossing).sort((a,b)=>distance(a,sim.at)-distance(b,sim.at))[0];
    if(!person)return;
    person.wave=sim.elapsed+1.85;person.pause=1.85;
    this.lastGreeting=sim.elapsed;
    const goal=sim.goal;
    if(goal){
      const q=sim.place(goal),yaw=angle(sim.at,q);
      const name=["south","east","north","west"][(Math.round(yaw*2/Math.PI)+4)%4];
      sim.message(goal.label+" is "+(distance(q,sim.at)<6?"right here.":"to the "+name+"."));
    }else sim.message(["Good to see you!","Enjoy your walk.","Need a lift? Ask at a red stop.","See you at the wheel!"][person.id%4]);
  }
  blockingOrigin="";
  refreshTrack(sim:Simulation){
    this.blockingOrigin="";
    for(const car of [sim.parked,sim.mission]){
      if(!car||car.model==="tram")continue;
      const mark=sim.line.path.closest(car);
      const track=sim.line.path.body(mark.s,1);
      const v=fleet[car.model],turn=car.yaw-track.yaw;
      const span=(Math.abs(Math.sin(turn))*v.d+Math.abs(Math.cos(turn))*v.w)/2;
      if(Math.abs(track.y-car.y)<2.6&&mark.distance<1.62+span){
        this.blockingOrigin=car.origin;break;
      }
    }
    this.trackBlock=!!this.blockingOrigin;
    if(!this.trackBlock)sim.line.hold=0;
  }
  reserveTrack(sim:Simulation){
    const t=sim.tram;
    const occupied=sim.ride?.service===sim.line;
    const direction=occupied?sim.ride!.direction:t.direction;
    const s=occupied?ridePosition(sim.ride!):t.s;
    if(sim.ticks%6===1||!this.reserved.length){
      this.reserved=[0,1,2,3,4].map(i=>onLine(sim.line,s,direction,i));
      this.refreshTrack(sim);
    }
    let blocked=false;
    if(this.trackBlock)for(const car of [sim.parked,sim.mission]){
      if(!car||car.origin!==this.blockingOrigin)continue;
      const ahead=(sim.line.path.closest(car).s-s)*direction;
      blocked=ahead>0&&ahead<18+fleet[car.model].d/2;
    }
    if(!occupied&&sim.at.ride&&sim.at.ride!=="tram"&&axis(sim.at,this.reserved[0])<14){
      const q=local(sim.at,this.reserved[0]);
      blocked||=Math.abs(q.x)<2.66&&q.z>=0&&q.z<6;
    }
    if(blocked){
      if(sim.line.hold===0)sim.message(this.trackBlock?"The 510 is waiting. Return your parked vehicle to clear the track.":"Please clear the streetcar tracks.");
      sim.line.hold+=dt;
      if(!occupied)sim.line.delay+=dt;
    }else sim.line.hold=0;
  }
  constructor(atlas:Atlas){
    this.atlas=atlas;
    this.random=random(atlas.seed);
    this.graph=network(atlas);
  }
  updateClosures(hour:number,job?:string) {
    const extra=job==="first-commute"?[...this.overrides,"cross"]:this.overrides;
    const blocked=blockedAt(this.atlas.roads,hour,extra);
    if(blocked.join()===this.closed.join())return false;
    this.closed=blocked;this.works=roadWorks(this.atlas.roads,blocked);this.version++;
    return true;
  }
  choose(lane:Lane,blocked?:Lane) {
    const choices=lane.to.exits.filter(e=>!this.closed.includes(e.road.id)&&e!==blocked);
    const ahead=choices.filter(e=>e.to!==lane.from);
    const pool=ahead.length?ahead:choices;
    const straight=pool.find(e=>Math.abs(wrap(e.yaw-lane.yaw))<.31);
    if(straight&&this.random()<.73)return straight;
    return pool[Math.floor(this.random()*pool.length)];
  }
  seed(sim:Simulation){
    const p=sim.at,r=this.mobile?118:168,first=!this.activated;
    const scale=this.level>=4?.57:this.level>=3?.78:1;
    const rush=sim.hour>=7&&sim.hour<10||sim.hour>=16&&sim.hour<20;
    const demand=scale*(rush?1:sim.hour<5?.52:.84);
    const cap=Math.floor((this.mobile?8:17)*demand),human=Math.floor((this.mobile?14:31)*demand);
    this.vehicles=this.vehicles.filter(c=>distance(p,c)<r+24&&!(distance(p,c)>r-14&&c.waiting>18));
    this.people=this.people.filter(w=>distance(p,w)<r+6);
    if(this.vehicles.length<cap){
      const lanes=this.graph.lanes.filter(e=>e.length>9&&!this.closed.includes(e.road.id)&&nearestOn(p,e.a,e.b).d2<r*r);
      for(let k=0;k<cap*6&&lanes.length&&this.vehicles.length<cap;k++){
        const lane=lanes[Math.floor(this.random()*lanes.length)];
        const s=lane.length*this.random(),q=offset(lane.a,lane.yaw,0,s);
        const d=distance(p,q);
        if(d>r||d<(first?13:r*.67)||this.vehicles.some(c=>distance(q,c)<10))continue;
        const next=this.choose(lane);
        if(!next||this.atlas.barriers.some(b=>axis(q,b)<24&&onSolid(q,b,1.2)))continue;
        const model=models[Math.floor(this.random()*models.length)];
        this.vehicles.push({...q,id:++this.serial,model,lane,s,next,yaw:lane.yaw,y:surface(sim,q),goal:6,
          speed:Math.min(6,capSpeed(lane.length-s,3)),travelled:s,waiting:0,signal:0,avoiding:0});
      }
    }
    if(this.people.length<human){
      const walks=this.graph.walks.filter(w=>nearestOn(p,w.a,w.b).d2<r*r);
      for(let k=0;k<human*6&&walks.length&&this.people.length<human;k++){
        const path=walks[Math.floor(this.random()*walks.length)],dir=this.random()<.5?-1:1;
        let t=this.random();
        if(path.crossing&&phase(path.crossing,sim.elapsed,sim.crossing)!=="walk")t=dir<0?1:0;
        const q=walkingPoint(path,t),d=distance(p,q);
        if(d>r||d<(first?6:r*.66)||this.people.some(w=>distance(q,w)<2.25)||this.atlas.barriers.some(b=>axis(q,b)<22&&onSolid(q,b,.44)))continue;
        const yaw=dir>0?angle(path.a,path.b):angle(path.b,path.a);
        this.people.push({...q,id:++this.serial,path,t,dir,yaw,y:surface(sim,q),speed:0,pace:1.18+this.random()*.69,
          stride:0,side:0,avoid:0,pause:0,waiting:false});
      }
    }
    this.activated=true;
  }
  decide(c:Car,sim:Simulation){
    const {lane}=c,at=lane.to,now=sim.elapsed;
    let goal=Math.min(15,lane.road.speed*.82)*(1-sim.ground.wet*.22),space=100;
    const left=lane.length-c.s;
    if(!c.turn&&(!c.next||this.closed.includes(c.next.road.id)))c.next=this.choose(lane);
    if(!c.turn&&c.next&&left<32){
      const bend=wrap(c.next.yaw-lane.yaw);
      c.signal=Math.abs(bend)>.4?Math.sign(bend):0;
      if(c.signal)goal=Math.min(goal,5.1+Math.max(0,left-4)*.23);
      const reserved=at.reservation;
      const busy=reserved&&reserved.id!==c.id&&reserved.until>now;
      const red=!green(at,lane.yaw,now,sim.crossing);
      const next=c.next;
      const full=this.vehicles.some(b=>b!==c&&b.lane===next&&b.s<7);
      if(reserved&&reserved.until<=now)at.reservation=undefined;
      if((red||busy||full)&&at.reservation?.id!==c.id)space=Math.min(space,Math.max(0,left-(at.crossing?2.6:4)));
      else if(!busy&&left<7)at.reservation={id:c.id,until:now+3.1};
    }else if(c.turn)goal=Math.abs(wrap(c.next!.yaw-lane.yaw))>.36?5.6:Math.min(11,goal);
    else if(!c.next)space=Math.min(space,left-1);
    const watch=(other:Point,half:number,width:number)=>{
      if(axis(c,other)>38)return;
      const q=local(other,c);
      if(q.z>0&&Math.abs(q.x)<width)space=Math.min(space,Math.max(0,q.z-half-3.1));
    };
    for(const b of this.vehicles)if(b!==c){
      if(Math.abs(b.y-c.y)>2.6)continue;
      if(Math.abs(wrap(b.yaw-c.yaw))>2.67&&distance(c,b)>8)continue;
      watch(b,fleet[b.model].d/2,2.17);
    }
    for(const w of this.people)if(Math.abs(w.y-c.y)<2.35)watch(w,.37,1.92);
    const v=fleet[sim.at.ride];
    if(Math.abs(sim.at.y-c.y)<2.55)watch(sim.at,v?v.d*.5:sim.ride?.taxi?2.6:.5,v||sim.ride?.taxi?2.29:1.8);
    for(const car of [sim.parked,sim.mission])if(car&&Math.abs(car.y-c.y)<2.55)watch(car,fleet[car.model].d/2,2.11);
    for(const b of this.works)watch(b,.7,2.05);
    for(const section of this.reserved){
      if(axis(section,c)<27&&Math.abs(section.y-c.y)<2.62)watch(section,3,2.36);
    }
    if(c.waiting>9&&c.next&&!c.turn&&!at.crossing&&green(at,lane.yaw,now,sim.crossing)){
      const route=this.choose(lane,c.next);
      if(route){c.next=route;c.waiting=0}
    }
    c.goal=Math.min(goal,capSpeed(space,3.7));
    if(space<.2)c.speed=0;
  }
  advance(c:Car,sim:Simulation,near:boolean){
    c.speed+=clamp(c.goal-c.speed,-dt*7.4,dt*2.95);
    c.waiting=c.speed<.17?c.waiting+dt:0;
    const d=c.speed*dt;
    c.travelled+=d;c.s+=d;
    if(!c.turn&&c.s>=c.lane.length&&c.next){
      c.turn=connector(c.lane,c.next);c.s-=c.lane.length;
    }
    if(c.turn&&c.s>=c.turn.total){
      c.s-=c.turn.total;c.turn=undefined;
      const node=c.lane.to;
      if(node.reservation?.id===c.id)node.reservation=undefined;
      c.lane=c.next!;c.next=this.choose(c.lane);c.signal=0;
    }
    if(c.turn){
      const t=c.turn.body(c.s,2.2);c.x=t.x;c.z=t.z;c.yaw=t.yaw;
    }else{
      const t=clamp(c.s/c.lane.length);
      c.x=mix(c.lane.a.x,c.lane.b.x,t);c.z=mix(c.lane.a.z,c.lane.b.z,t);c.yaw=c.lane.yaw;
    }
    if(near||sim.ticks%6===0)c.y=surface(sim,c);
  }
  decideWalk(w:Walker,sim:Simulation){
    const {path}=w,j=path.crossing,p=sim.at;
    w.waiting=false;w.avoid=0;
    const shelter=path.shelter;
    const queue=path.shelter&&"prefab" in path.shelter&&path.shelter.prefab==="stop"&&w.id%3===0&&(sim.elapsed+w.id)%24<17;
    if((sim.weather==="rain"||sim.weather==="snow"||queue)&&shelter&&!j){
      if(distance(w,shelter)<2.6)w.waiting=true;
      else w.dir=distance(path.a,shelter)<distance(path.b,shelter)?-1:1;
    }
    if(j){
      const d=local(w,{...j,yaw:w.yaw});
      const approaching=(w.t-.5)*w.dir<0;
      const stopLine=j.crossing?10.1:6.28;
      if(approaching&&Math.abs(d.z)<stopLine+1.52&&Math.abs(d.z)>=stopLine-.3&&phase(j,sim.elapsed,sim.crossing)!=="walk")w.waiting=true;
    }
    if(axis(w,p)<7){
      const q=local(p,w);
      if(q.z> -2&&q.z<4.8&&Math.abs(q.x)<1.38){
        w.avoid=q.x>0?-1.54:1.54;
        if(p.ride&&Math.abs(q.z)<2.6)w.waiting=true;
      }
    }
    for(const b of this.people)if(b!==w&&axis(b,w)<1.55){
      const q=local(b,w);
      if(q.z>0&&Math.abs(q.x)<.74){w.avoid=-.59;if(q.z<.52)w.waiting=true}
    }
    for(const c of this.vehicles)if(axis(c,w)<4.5&&Math.abs(c.y-w.y)<2.1){
      const q=local(w,c);
      // Walk on around a car that already stands still, or both wait forever.
      if(Math.abs(q.z)<3.1&&Math.abs(q.x)<2.5){w.avoid=q.x>0?1.61:-1.61;w.waiting||=c.waiting<2}
    }
    const next=offset(w,w.yaw,0,.85);
    if(sim.ground.solid(w).some(b=>axis(next,b)<30&&onSolid(next,b,.44))){
      if(w.side*w.avoid<=0)w.avoid=w.side<0?-1.26:1.26;
      if(Math.abs(w.side)>.95){w.dir*=-1;w.pause=.43}
    }
  }
  advanceWalk(w:Walker,sim:Simulation,near:boolean){
    w.pause=Math.max(0,w.pause-dt);
    const path=w.path;
    w.speed+=clamp((w.waiting||w.pause?0:w.pace)-w.speed,-dt*9.4,dt*4.1);
    const step=w.speed*dt;
    w.stride+=step;
    w.t+=w.dir*step/Math.max(.1,distance(path.a,path.b));
    if(w.t<0||w.t>1){w.t=clamp(w.t);w.dir*=-1;w.pause=1.64;w.speed=0}
    w.side+=clamp(w.avoid-w.side,-dt*2.86,dt*2.86);
    const desired=(w.wave??0)>sim.elapsed||sim.at.ride&&w.waiting&&axis(w,sim.at)<6?angle(w,sim.at):
      w.dir>0?angle(path.a,path.b):angle(path.b,path.a);
    w.yaw+=clamp(wrap(desired-w.yaw),-dt*4.1,dt*4.1);
    const q=offset(walkingPoint(path,w.t),w.yaw,w.side,0);
    w.x=q.x;w.z=q.z;
    if(near||sim.ticks%12===0)w.y=surface(sim,w);
  }
  // Clamp the approach speed before contact. No impulse or reward is
  // applied to people. Braking takes effect even for a reversing vehicle.
  protect(p:Body,sim:Simulation){
    const v=fleet[p.ride];
    if(!v||p.flying||Math.abs(p.speed)<.04)return;
    const sign=Math.sign(p.speed);
    let room=Infinity;
    const watch=(b:Pose,half:number,width:number)=>{
      if(axis(b,p)>28||Math.abs(b.y-p.y)>2.61)return;
      const q=local(b,p),ahead=q.z*sign;
      if(ahead>.03&&Math.abs(q.x)<v.w*.5+width)room=Math.min(room,ahead-v.d*.5-half);
    };
    for(const w of this.people)watch(w,.66,.52);
    for(const c of this.vehicles)watch(c,fleet[c.model].d*.51,.94);
    if(room===Infinity)return;
    const safe=capSpeed(room-.35,v.brake);
    if(safe>=Math.abs(p.speed))return;
    p.speed=sign*safe;p.slide*=.87;
    if(room<1.1&&sim.elapsed-this.lastEvent>6){
      this.lastEvent=sim.elapsed;sim.cue("brake");sim.message("Giving way. Continue when the lane clears.");
    }
  }
  meetCab(trip:Rider){
    // Assign the first clear section of the curb, without moving a car or
    // a pedestrian that the visitor can already see.
    for(let s=0;s<Math.min(trip.target-3,48);s+=2.2){
      const q=onLine(trip.service,s,1);
      if(this.vehicles.some(c=>axis(q,c)<6.3)||this.people.some(w=>distance(q,w)<2.6))continue;
      trip.departure=s;trip.duration=(trip.target-s)/trip.service.line.speed+2;
      return true;
    }
    return false;
  }
  paceCab(ride:Rider,sim:Simulation){
    const p=sim.at;
    const s=ridePosition(ride);
    let factor=1;
    let blocked=false;
    for(const c of this.vehicles){
      if(axis(c,p)>23||Math.abs(p.y-c.y)>2.2)continue;
      const q=local(c,p);
      if(q.z<=0||Math.abs(q.x)>2.1)continue;
      const parallel=Math.cos(c.yaw-p.yaw);
      const gap=q.z-5.76;
      const permitted=Math.max(0,gap*.76+c.speed*Math.max(0,parallel));
      factor=Math.min(factor,permitted/ride.service.line.speed);
      if(gap<0)blocked=true;
    }
    for(const w of this.people){
      if(axis(w,p)>12)continue;
      const q=local(w,p);
      if(q.z>0&&Math.abs(q.x)<1.74)factor=Math.min(factor,clamp((q.z-3.42)/7));
    }
    for(const j of this.graph.lights){
      if(axis(j,p)>30||green(j,p.yaw,sim.elapsed,sim.crossing))continue;
      const q=local(j,p);
      if(q.z<8||Math.abs(q.x)>5)continue;
      const stop=ride.service.path.on(s+q.z);
      if(distance(stop,j)<6)factor=Math.min(factor,clamp((q.z-11.84)/11));
    }
    if(factor<.025||blocked)ride.service.hold+=dt;
    else ride.service.hold=0;
    if(ride.service.hold>20){
      if(ride.service.hold-dt<=20)sim.message("The lane is blocked. Skip to your stop at any time.");
      if(!blocked)factor=.2;
    }
    return blocked?0:factor;
  }
  tick(sim:Simulation) {
    const n=sim.ticks;
    this.reserveTrack(sim);
    if(n%30===1)this.seed(sim);
    for(const w of this.people){
      const near=axis(sim.at,w)<51;
      if(n%(near?6:30)===w.id%(near?6:30))this.decideWalk(w,sim);
      this.advanceWalk(w,sim,near);
    }
    for(const c of this.vehicles){
      const near=axis(sim.at,c)<61;
      if(n%(near?6:30)===c.id%(near?6:30))this.decide(c,sim);
      this.advance(c,sim,near);
    }
    this.protect(sim.at,sim);
  }
}
