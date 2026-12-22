import { Encounters } from "./encounters.ts";
import { Traffic } from "./traffic.ts";
import { assist, type Pilot } from "./pilot.ts";
import { tickJob } from "./jobs.ts";
import { areaAt,byId,fleet,type Atlas,type Place } from "./atlas.ts";
import { Terrain } from "./terrain.ts";
import { arrival, dt } from "./time.ts";
import { canStand, exitPoint, hit, move, pose, start, visible, type Body,type Command,type Ground } from "./motion.ts";
import { angle, clamp, distance, east, mix, smooth, south, offset, rad, wrap, type Pose,type Point,type Solid } from "./spatial.ts";
import { award,climates,type Profile,type Weather } from "./profile.ts";
import { onLine,ridePosition,scheduled,ticket,timetable,type Rider,type Service } from "./transit.ts";

export type Cue="bell"|"chime"|"wave"|"horn"|"step"|"jump"|"click"|"water"|"brake"|"shutter";
// Physical moments. Sound, particles, the lens and the controller all answer
// the same event, so they can never disagree about how hard it was.
export type Feel="land"|"hit"|"splash"|"hop"|"collect"|"cheer";
export type Event={type:"save"|"turn"|"recover"|"place"|"job"|"finished"|"repair"|"pause";text?:string;id?:string}|
  {type:"sound";cue:Cue}|{type:"feel";kind:Feel;force:number}|{type:"message";text:string};
export type WorldGate={ready:(p:Point)=>boolean;solids:(p:Point)=>Solid[];failed?:(p:Point)=>boolean};
export type Prompt={p:Place;score:number;verb:string;subject:string;metres:number};
export type Parked=Pose & {model:string;origin:string};
export const itinerary=["fleetview","quicture","hackcanada","wkt"];
export function activeWeather(time:number,seed:number):Weather {
  // Anchor the first block at 17:10 to clear skies. Every cycle has all
  // five conditions. A separate seed determines the order and fade time.
  const step=Math.floor(time/240)-Math.floor(arrival/240);
  return climates[(step*(seed%4+1)%5+5)%5];
}
export const forecast=(time:number,seed:number)=>Array.from({length:5},(_,i)=>{
  const start=(Math.floor(time/240)+1+i)*240;
  return {start,weather:activeWeather(start,seed)};
});
export const night=(clock:number)=>clock>1190||clock<336;
export const publicDoor=(p:Place)=>p.kind==="building"||p.prefab==="stop"||p.prefab==="pier";
const reach=(p:Place)=>p.kind==="building"?5.9:p.kind==="vehicle"?4.5:p.kind==="npc"?4:p.kind==="ticket"?3.7:p.prefab==="stop"?3.3:3.85;

export class Simulation {
  atlas:Atlas;profile:Profile;ground:Ground;
  at:Body;previous:Pose;safe:Pose;camera:number;tilt=.09;shoulder=1;
  line:Service;
  traffic:Traffic;
  encounters:Encounters;
  blocks=new WeakMap<Solid[],Solid[]>();
  services:Service[];
  ride?:Rider;
  wheel?:{anchor:Place;elapsed:number;view:number;theta:number};
  boardWheel(anchor:Place){
    this.goto(anchor);
    this.wheel={anchor,elapsed:0,view:1,theta:0};
    this.gondola(0);this.camera=this.at.yaw;
    this.cue("bell");
  }
  gondola(progress:number){
    const w=this.wheel;if(!w)return;
    const theta=w.theta=Math.PI*2*smooth(progress);
    const q=offset(w.anchor,(w.anchor.yaw??0)*rad,35*Math.sin(theta),-4.7);
    const y=this.ground.land.ground(w.anchor.x,w.anchor.z)+35.87-35*Math.cos(theta);
    Object.assign(this.at,q,{y,yaw:(w.anchor.yaw??0)*rad});
    this.previous=pose(this.at);
  }
  leaveWheel(){
    if(!this.wheel)return;
    const anchor=this.wheel.anchor;
    this.goto(anchor);award(this.profile.outcomes,"wheel-ride");this.cue("chime");
    this.message("Back at the wheel platform.");
  }
  skiff?:Pose;
  parked?:Parked;mission?:Parked;origin="";blade=false;lastImpact=-4;lastHit=-1;
  elapsed=0;ticks=0;seen=new Set<string>();transitPaused=false;
  seat?:Place;gesture=0;cross=0;signal=0;laneClear=true;swimming=0;
  clockFrozen=false;region="";weather:Weather="clear";blend=1;
  previousWeather:Weather="clear";fade=45;
  intensity(kind:Weather){
    return (this.previousWeather===kind?1-smooth(this.blend):0)+(this.weather===kind?smooth(this.blend):0);
  }
  conditions(immediate=false){
    const p=this.profile;
    const next=this.region==="ridge"&&p.weather==="rain"?"snow":p.weather;
    if(this.weather!==next||immediate){
      this.previousWeather=immediate?next:this.weather;
      this.weather=next;this.blend=immediate?1:0;
      this.fade=30+(p.seed+Math.floor(this.time/240)*13)%31;
    }
    this.ground.wet=this.intensity("rain")+this.intensity("snow")*.72;
  }
  candidates:Prompt[]=[];selected=0;pinUntil=0;
  events:Event[]=[];
  nextCheckpoint=15;
  lastSafe=0;
  lastWave=0;
  handoff=0;
  doors=0;leaving=0;
  get platform(){
    const id=this.at.ride;
    if(!["tram","bus","taxi"].includes(id))return;
    const service=this.services.find(s=>s.line.model===id);
    if(!service)return;
    return service.visits.find(v=>id==="tram"?Math.abs(v.s-this.at.along)<5:distance(v.at,this.at)<15)?.at;
  }
  stopService(){
    if(!this.platform||Math.abs(this.at.speed)>.7)return false;
    this.doors=this.doors>0?0:4;
    this.at.speed=0;this.cue(this.at.ride==="tram"?"bell":"click");
    this.message(this.doors?"Doors open at "+this.platform.label+".":"Doors closed. Ready to leave.");
    return true;
  }
  returnVehicle(origin=this.traffic.blockingOrigin||this.parked?.origin||this.mission?.origin){
    if(!origin)return;
    if(this.parked?.origin===origin)this.parked=undefined;
    else if(this.mission?.origin===origin)this.mission=undefined;
    else return;
    this.profile.ride=this.at.ride||this.parked?.model||this.mission?.model||"";
    this.traffic.refreshTrack(this);
    this.scan();this.events.push({type:"save"},{type:"turn"});
    this.message(this.traffic.trackBlock?"Vehicle returned. Another vehicle is on the track.":"Vehicle returned.");
  }
  arrival?:{start:Point;end:Point;duration:number;elapsed:number;facing:number};
  map:Map<string,Place>;
  blocked:string[]=[];
  gate?:Solid;
  failed?:(p:Point)=>boolean;
  notifiedGate=false;
  turning=0;
  guided?:Point[];
  pilot?:Pilot;
  constructor(a:Atlas,profile:Profile,gate:WorldGate,landing?:Place) {
    this.atlas=a;this.profile=profile;
    this.failed=gate.failed;
    this.map=new Map(a.places.map(p=>[p.id,p]));
    this.traffic=new Traffic(a);
    this.encounters=new Encounters(a.places);
    this.closures();
    this.services=a.lines.map(l=>timetable(a,l));
    this.line=this.services.find(s=>s.line.model==="tram")!;
    const land=new Terrain(a.roads);
    this.ground={land,solid:p=>this.solids(gate.solids(p)),ready:p=>gate.ready(p),wet:0,track:this.line.path};
    this.at=start(profile.anchor,land,profile.anchor.yaw);
    this.weather=profile.weather;
    if(landing)this.at=this.spawn(landing,true);
    this.camera=this.at.yaw;
    this.safe=pose(this.at);this.previous=pose(this.at);
    this.district();this.conditions(true);
    this.scan();
  }
  closures(){
    if(!this.traffic.updateClosures(this.hour,this.profile.job?.id))return;
    this.blocked=this.traffic.closed;
    this.blocks=new WeakMap();
    this.events.push({type:"turn"});
  }
  solids(list:Solid[]){
    if(!this.traffic.works.length)return list;
    let all=this.blocks.get(list);
    if(!all){all=list.concat(this.traffic.works);this.blocks.set(list,all)}
    return all;
  }
  get settings(){return this.profile.preferences}
  get goal(){
    const p=this.profile,j=p.job;
    const step=byId(this.atlas,j?.id)?.steps?.[j?.stage??0];
    if(p.route)return byId(this.atlas,p.route);
    if(step)return byId(this.atlas,step.target??j?.id);
    const id=itinerary.find(i=>!p.stories.includes(i));
    return id&&this.settings.showGuide?byId(this.atlas,id):undefined;
  }
  get prompt(){return this.candidates[this.selected]}
  get time(){return this.profile.day*1440+this.profile.clock}
  get crossing(){return this.cross>0||this.signal<5}
  get tram(){return scheduled(this.line,this.elapsed)}
  get onFoot(){return !this.at.ride&&!this.ride&&!this.wheel}
  get hour(){return this.profile.clock/60}
  get complete(){return itinerary.every(id=>this.profile.stories.includes(id))}
  place(p:Place):Point{
    if(p.id==="val"&&this.profile.contacts.includes("val"))return {x:-489,z:-266};
    if(p.id==="mira"&&this.region!=="bay"){
      if(this.profile.stories.includes("quicture"))return {x:25.6,z:232.5};
      if(this.region==="quay")return {x:-32.5,z:281.6};
    }
    const current=this.parked?.origin===p.id?this.parked:this.mission?.origin===p.id?this.mission:undefined;
    if(current){
      const q=current;
      if(["water","air"].includes(fleet[q.model].family)){
        const dock=this.atlas.places.find(d=>d.prefab==="pier"&&distance(d,q)<18);
        if(dock)return dock.approach;
      }
      return offset(q,q.yaw,fleet[q.model].w/2+1,0);
    }
    return p.approach;
  }
  staging(p:Place){
    if(p.prefab!=="buoy")return p;
    return this.atlas.places.filter(q=>q.prefab==="pier"&&this.canSee(q)).sort((a,b)=>distance(a,p)-distance(b,p))[0];
  }
  // Turns a new arrival until there is room behind them for the camera.
  outlook(b:Pose){
    const eye={...b,y:b.y+1.31},boxes=this.ground.solid(b);
    const room=(turn:number)=>hit(eye,offset(b,b.yaw+turn,.42,-5.51),boxes,.75,.31)?.t??1;
    let best=0,most=room(0);
    for(const turn of [.55,-.55,1.1,-1.1,1.57,-1.57,2.3,-2.3]){
      if(most>.85)break;
      const t=room(turn);if(t>most+.12){best=turn;most=t}
    }
    return wrap(b.yaw+best);
  }
  spawn(p:Place,first=false) {
    // Newcomers step off past the shelter, facing FleetView.
    const q=first&&p.id==="stop-quay"?offset(p,-1.326,1.5,5.7):this.place(p);
    const yaw=p.id==="stop-quay"?-1.326:p.kind==="building"?wrap((p.yaw??0)*rad+Math.PI):distance(p,q)>.5?angle(q,p):0;
    return start(q,this.ground.land,yaw);
  }
  canSee(p:Place) {
    return !this.atlas.blocked.includes(p.area) &&
      (p.visible===undefined||p.visible==="always"||p.visible==="day"&&!night(this.profile.clock)||p.visible==="night"&&night(this.profile.clock)||p.visible==="festival"&&this.complete);
  }
  arriveFromTram(){
    if(this.settings.reduced||this.settings.lock||this.settings.steady)return;
    const tram=this.tram;
    if(tram.at.id!==this.atlas.spawn||!tram.waiting)return;
    const car=onLine(this.line,tram.s,tram.direction,2);
    const end={x:this.at.x,z:this.at.z},facing=this.at.yaw;
    const startPoint=offset(car,car.yaw,1.59,-.7);
    const walk=distance(startPoint,end);
    if(walk<1||walk>14||!this.ground.ready(startPoint))return;
    const body=start(startPoint,this.ground.land,angle(startPoint,end));
    body.y+=.37;
    this.reset(body);this.camera=facing;
    this.arrival={start:startPoint,end,facing,duration:walk/3.35,elapsed:0};
    this.cross=6;this.scan();
    this.cue("bell");
  }
  stepOff(cmd:Command){
    const trip=this.arrival;
    if(!trip)return false;
    const a=this.at;
    if(cmd.forward||cmd.right||cmd.hop||this.guided?.length||this.settings.reduced||
        Math.abs(wrap(this.camera-trip.facing))>.005||Math.abs(this.tilt-.09)>.005){
      this.arrival=undefined;a.speed=0;return false;
    }
    trip.elapsed+=dt;
    const t=clamp(trip.elapsed/trip.duration);
    const u=.56*t+.44*smooth(t);
    const x=mix(trip.start.x,trip.end.x,u),z=mix(trip.start.z,trip.end.z,u);
    const step=Math.hypot(a.x-x,a.z-z);
    const surface=this.ground.land.sample(x,z);
    a.x=x;a.z=z;a.floor=surface.y;a.y=surface.y+.37*(1-smooth(trip.elapsed/.32));
    a.surface=surface.material;
    a.speed=step/dt;a.stride+=step;
    a.yaw=mix(angle(trip.start,trip.end),trip.facing,smooth((t-.69)/.31));
    if(Math.floor((a.stride-step)/.94)!==Math.floor(a.stride/.94))this.cue("step");
    if(t>=1){this.arrival=undefined;a.speed=0;this.scan();this.events.push({type:"turn"})}
    return true;
  }
  reset(b:Body){
    this.arrival=undefined;this.pilot=undefined;this.doors=0;this.leaving=0;
    this.at=b;this.previous=pose(b);
    this.wheel=undefined;this.seat=undefined;this.ride=undefined;this.swimming=0;this.guided=undefined;
    this.camera=b.yaw=this.outlook(b);this.tilt=.09;this.district();this.conditions(true);this.scan();
    if(distance(b,this.safe??b)>300)this.traffic.activated=false;
  }
  district(){
    const r=areaAt(this.atlas.regions,this.at);
    if(this.region===r.id)return;
    this.region=r.id;
    if(award(this.profile.visited,r.id))this.events.push({type:"save"});
  }
  anchor(p?:Place){
    if(this.wheel)return;
    const safe=this.safe;
    const spot=p??this.atlas.places.filter(t=>publicDoor(t)&&this.canSee(t)).reduce((a,b)=>distance(a,safe)<distance(b,safe)?a:b);
    const pos=p?this.spawn(p):safe;
    this.profile.anchor={...pose(pos),id:spot.id,area:areaAt(this.atlas.regions,pos).id};
  }
  goto(p:Place) {
    p=this.staging(p);
    if(!p||!this.canSee(p))return;
    this.leaveRide();
    const body=this.spawn(p);
    this.reset(body);
    this.safe=pose(body);
    this.anchor(p);
    if(p.id===this.profile.route)this.profile.route="";
    this.events.push({type:"save"},{type:"turn"});
  }
  message(text:string){this.events.push({type:"message",text})}
  cue(cue:Cue){this.events.push({type:"sound",cue})}
  feel(kind:Feel,force=1){this.events.push({type:"feel",kind,force})}
  scan(){
    const a=this.at,old=this.prompt?.p,goal=this.goal;
    const list:Prompt[]=[];
    if(!this.ride)for(const p of this.atlas.places) {
      if(!p.handler||!this.canSee(p)||p.id===this.origin&&a.ride ||p.kind==="ticket"&&this.profile.tickets.includes(p.id))continue;
      if(a.ride&&(p.kind==="vehicle"||p.handler==="climb"||p.handler==="rest"))continue;
      const q=this.place(p);
      const metres=distance(q,a),r=reach(p);
      if(metres>r&&!(this.arrival&&p.id===this.atlas.spawn))continue;
      const height=this.ground.land.sample(q.x,q.z).y;
      if(Math.abs(height-a.y)>2.96||!visible(a,q,this.ground.solid(a),p.id))continue;
      const facing=Math.cos(wrap(angle(a,q)-a.yaw));
      const weight=(p.id===goal?.id?2.6:0)+(old?.id===p.id?.43:0)+(p.kind==="ticket"?.7:0)+(p.id==="mira"&&this.region==="quay"?1.61:0);
      const verb=p.content?"Visit":p.action;
      list.push({p,score:weight+facing*.45-metres/r,verb,subject:p.label,metres});
    }
    this.candidates=list.sort((x,y)=>y.score-x.score||x.p.handle-y.p.handle);
    this.selected=this.elapsed<this.pinUntil?Math.max(0,list.findIndex(t=>t.p.id===old?.id)):0;
  }
  cycle(){
    if(this.candidates.length>1){this.selected=(this.selected+1)%this.candidates.length;this.pinUntil=this.elapsed+3}
  }
  mount(p:Place,requested?:Pose){
    const def=fleet[p.prefab];
    if(!def||def.family==="race")return false;
    const local=this.parked?.origin===p.id?this.parked:this.mission?.origin===p.id?this.mission:undefined;
    const actual=requested??local??p;
    if(!this.ground.ready(actual)){this.message("The vehicle’s block is still loading.");return false}
    const body=start(actual,this.ground.land,requested?.yaw??local?.yaw??(p.yaw??0)*rad,p.prefab);
    if(def.family==="rail"){
      body.along=this.line.path.closest(actual).s;
      body.heading=1;
      Object.assign(body,this.line.path.body(body.along,5.4));
    }
    this.origin=p.id;this.blade=false;
    if(this.parked?.origin===p.id)this.parked=undefined;
    if(this.mission?.origin===p.id)this.mission=undefined;
    this.traffic.refreshTrack(this);
    this.profile.ride=p.prefab;
    this.reset(body);body.boarding=this.settings.reduced?0:.36;
    this.cue("click");this.message(def.tip);this.events.push({type:"save","id":p.id});
    return true;
  }
  leaveRide() {
    if(this.at.ride&&this.origin&&!this.at.flying){
      const location={...pose(this.at),origin:this.origin,model:this.at.ride};
      if(this.map.get(this.profile.job?.id??"")?.vehicle===this.at.ride)this.mission=location;
      else this.parked=location;
      this.traffic.refreshTrack(this);
    }
    this.origin="";
    this.ride=undefined;
  }
  dismount(){
    if(!this.at.ride)return true;
    const dock=this.atlas.places.find(p=>(p.prefab==="pier"||p.prefab==="stop")&&distance(p,this.at)<18);
    const point=exitPoint(this.at,this.ground,dock);
    if(!point&&Math.abs(this.at.speed)>1&&!this.at.flying){this.leaving=this.elapsed;return false}
    this.leaving=0;
    if(!point){this.message("No safe exit here. Try a curb, dock or Recover.");return false}
    this.leaveRide();
    this.reset(start(point,this.ground.land,this.at.yaw));
    this.safe=pose(this.at);
    this.anchor(dock);
    this.events.push({type:"save"});return true;
  }
  board(s:Service,from:Place,to:Place){
    this.leaveRide();
    this.reset(start(this.place(from),this.ground.land));
    this.ride=ticket(s,from,to);
    this.takeSeat(this.ride);
  }
  takeSeat(trip:Rider){
    if(this.at.ride)this.leaveRide();
    this.seat=undefined;this.arrival=undefined;this.guided=undefined;
    this.ride=trip;
    this.pilot=undefined;
    const source=onLine(trip.service,trip.departure,trip.direction,2);
    this.camera=source.yaw;
    Object.assign(this.at,source,{ride:"",speed:0});
    this.previous=pose(this.at);
    this.profile.route=trip.to.id;
    if(trip.taxi)this.anchor();else this.anchor(trip.from);
    this.cue(trip.taxi?"click":"bell");this.events.push({type:"save"});
  }
  climb(p:Place){
    const q=offset(p,(p.yaw??0)*rad,0,-2.33);
    const b=start(q,this.ground.land,(p.yaw??0)*rad);
    const base=this.ground.land.sample(p.x,p.z).y;
    b.stand={...q,id:p.id,w:6.65,d:5.25,base,yaw:b.yaw,h:p.prefab==="lift"?6:5};
    b.y=b.floor=base+b.stand.h;b.surface="roof";this.reset(b);
    this.message("On the roof. Walk off the edge to return to street level.");
  }
  vault(p:Place){
    const yaw=(p.yaw??0)*rad,q=offset(p,yaw,0,-1.39);
    if(canStand(q,this.ground,this.at.y,p.id)){
      const body=start(q,this.ground.land,wrap(yaw+Math.PI));body.y+=1.04;body.rise=1.25;
      this.reset(body);this.cue("jump");
    }
  }
  // The sky has no fence. Near the edge of the map the aircraft banks along
  // the shore and hands the controls straight back.
  turnBack(c:Command){
    const a=this.at,zone=30+Math.abs(a.speed)*2,dx=Math.sin(a.yaw),dz=Math.cos(a.yaw);
    const side=a.x*dx>0&&east-Math.abs(a.x)<zone&&Math.abs(dx)>.05,end=a.z*dz>0&&south-Math.abs(a.z)<zone&&Math.abs(dz)>.05;
    if(!a.flying||!side&&!end){this.turning=0;return}
    const along=(v:number,p:number,steer:number)=>Math.abs(v)>.2?Math.sign(v):steer||-Math.sign(p)||1;
    const goal=Math.atan2(side?-.3*Math.sign(a.x):along(dx,a.x,Math.sign(c.right*dz)*-1),end?-.3*Math.sign(a.z):along(dz,a.z,Math.sign(c.right*dx)));
    if(!this.turning){this.turning=Math.sign(wrap(goal-a.yaw))||1;this.message("Harbour control: turning you back over the lake.")}
    c.right=-this.turning;c.forward=Math.max(c.forward,.4);c.brake=false;
    a.yaw=wrap(a.yaw+this.turning*.4*dt);
  }
  checkAhead(c:Command){
    const a=this.at,v=fleet[a.ride],speed=Math.abs(a.speed);
    const decel=(v?.brake??14)*.58;
    const stopping=speed**2/(2*decel);
    const forward=(a.speed<-.1||!a.speed&&c.forward<0)?-1:1;
    const yaw=v?a.yaw:c.view-Math.atan2(c.right,c.forward);
    this.gate=undefined;
    for(let d=2;d<Math.max(19,stopping+14);d+=3){
      const next=offset(a,yaw,0,d*forward);
      if(this.ground.ready(next))continue;
      let low=Math.max(0,d-3),high=d;
      for(let n=0;n<5;n++){
        const mid=(low+high)/2;
        if(this.ground.ready(offset(a,yaw,0,mid*forward)))low=mid;else high=mid;
      }
      const q=offset(a,yaw,0,low*forward),margin=(v?.d??.88)*.5+.55;
      this.gate={...q,base:a.flying?a.y:a.floor,w:a.flying?17:v?9:4,d:.4,h:1.2,yaw,id:"closure"};
      if(low<stopping+margin+.5){
        a.speed=forward*Math.min(speed,Math.sqrt(2*decel*Math.max(0,low-margin)));
        a.slide*=.55;
      }
      if(low<=margin+.13&&(speed>0||c.forward||c.right)){
        c.brake=true;c.forward=0;c.right=0;
        if(!this.notifiedGate&&(this.failed?.(next)||this.ticks%120===0)){
          this.notifiedGate=true;this.events.push({type:"repair"});
        }
      }
      return;
    }
    this.notifiedGate=false;
  }
  tick(cmd:Command){
    const body=this.at;
    if(!Number.isFinite(body.x+body.y+body.z+body.yaw+body.speed+body.slide+body.rise)){
      this.origin="";
      this.reset(start(this.safe,this.ground.land,this.safe.yaw));
      this.events.push({type:"recover"});return;
    }
    this.ticks++;this.elapsed+=dt;
    this.previous=pose(this.at);
    this.gesture=Math.max(0,this.gesture-dt);
    const p=this.profile;
    if(!this.clockFrozen){
      p.clock+=dt;
      if(p.clock>=1440){p.day++;p.clock-=1440}
    }
    if(!this.clockFrozen&&p.automatic&&Math.floor(this.time/240)!==Math.floor((this.time-dt)/240))p.weather=activeWeather(this.time,p.seed);
    this.blend=Math.min(1,this.blend+dt/this.fade);
    this.conditions();
    this.signal=(this.elapsed+1)%10.65;
    this.cross=Math.max(0,this.cross-dt);
    const a=this.at;
    if(a.x> -27&&a.x<3&&Math.abs(a.z-286)<4&&this.onFoot)this.cross=3.8;
    if(this.ticks%30===1)this.closures();
    this.traffic.tick(this);
    const service=scheduled(this.line,this.elapsed);
    if(this.crossing&&Math.abs(a.x+12)<13&&Math.abs(service.s-this.line.path.closest({x:-12,z:286}).s)<29&&
      Math.abs(a.z-286)<4&&Math.abs(a.x+12)<13)this.line.delay+=dt;
    if(this.wheel){
      if(!this.settings.reduced){
        this.wheel.elapsed+=dt;
        this.gondola(this.wheel.elapsed/51);
        if(this.wheel.elapsed>=51)this.leaveWheel();
      }
      return;
    }
    if(this.ride) {
      const ride=this.ride;
      const advance=dt*(ride.service===this.line&&this.line.hold?0:ride.taxi?this.traffic.paceCab(ride,this):1);
      ride.elapsed+=advance;
      const q=onLine(ride.service,ridePosition(ride),ride.direction,2);
      if(!this.ground.ready(q)){
        ride.elapsed-=advance;
        a.speed=0;
        if(this.ticks%90===0)this.events.push({type:"repair"});
        return;
      }
      if(ride.service.line.id==="festival-510"){
        const stop=ride.legs?.find(l=>ride.elapsed>=l.end&&ride.elapsed-advance<l.end);
        if(stop){this.cue("bell");this.message("Festival 510 · "+stop.stop.label)}
      }
      a.speed=distance(q,a)/dt;
      Object.assign(a,q);
      if(ride.elapsed>=ride.duration&&ride.elapsed-advance<ride.duration)this.events.push({type:"place",id:ride.to.id});
    }else if(!this.seat&&!this.stepOff(cmd)){
      const oldStride=a.stride;
      const controls={...cmd,view:this.camera};
      if(this.pilot){
        if(!a.ride||cmd.forward||cmd.right||cmd.brake||cmd.hop)this.pilot=undefined;
        else assist(this,controls,this.pilot);
      }
      if(this.guided?.length) {
        if(cmd.forward||cmd.right)this.guided=undefined;
        else{
          const q=this.guided[0];
          if(distance(a,q)<(a.ride?3:.26))this.guided.shift();
          else{
            const yaw=angle(a,q);
            if(!a.ride){controls.view=yaw;controls.forward=1}
            else {
              const error=wrap(a.yaw-yaw);
              controls.right=clamp(error*1.91,-1,1);
              controls.forward=Math.abs(a.speed)<(Math.abs(error)>.66?3.3:11)?1:0;
              controls.brake=Math.abs(error)>.66&&a.speed>4.6;
            }
          }
        }
      }
      // Asking to get out of a moving vehicle brakes first. Fresh throttle cancels it.
      if(this.leaving){
        const waited=this.elapsed-this.leaving;
        if(!a.ride||waited>5||waited>.6&&cmd.forward)this.leaving=0;
        else if(Math.abs(a.speed)<=1){if(this.dismount())this.events.push({type:"turn"});return}
        else{controls.forward=0;controls.brake=true}
      }
      if(this.doors>0){
        this.doors=Math.max(0,this.doors-dt);controls.forward=0;controls.brake=true;
        if(!this.doors)this.cue("click");
      }
      this.ground.load=Math.min(2,p.job?.items.length??0);
      this.ground.blade=this.blade;
      this.ground.towing=!!this.skiff&&a.ride==="tug";
      const surface=a.surface;
      this.turnBack(controls);
      this.checkAhead(controls);
      move(a,controls,this.ground);
      if(a.air===1&&a.rise>0)this.feel("hop");
      if(a.landed>2.4)this.feel("land",a.landed);
      if(a.impact>1.3&&this.elapsed>this.lastHit+.28){this.lastHit=this.elapsed;this.feel("hit",a.impact)}
      if(!a.ride&&a.surface==="water"&&surface!=="water")this.feel("splash",3);
      if(a.ride&&p.job&&a.collision&&a.impact>4.2&&this.elapsed>this.lastImpact+2){
        this.lastImpact=this.elapsed;p.job.faults++;
        this.cue("brake");this.message("Hard stop. The clean run has ended. Continue from here or retry.");
      }
      if(!Number.isFinite(a.x+a.y+a.z+a.yaw+a.speed)||a.y< -2){
        this.reset(start(this.safe,this.ground.land,this.safe.yaw));
        this.events.push({type:"recover"});return;
      }
      if(!a.ride&&a.surface==="water"){
        this.swimming+=dt;
        if(this.swimming>18){this.events.push({type:"recover"});this.swimming=0}
      } else this.swimming=0;
      if(!a.ride&&Math.floor(oldStride/.95)!==Math.floor(a.stride/.95))this.cue(this.swimming?"water":"step");
      if(a.collision==="closure"&&this.ticks%60===0)this.events.push({type:"repair"});
      if(this.onFoot&&!a.stand&&a.surface!=="water"&&a.surface!=="rail"&&a.y===a.floor&&this.elapsed-this.lastSafe>1.1){
        this.safe=pose(a);this.lastSafe=this.elapsed;
      }
    }
    if(this.ticks%6===0){this.district();this.scan()}
    if(this.ticks%60===0)this.encounters.check(this);
    if(this.elapsed>=this.nextCheckpoint){
      this.nextCheckpoint=this.elapsed+15;
      if(!this.ride){this.anchor();this.events.push({type:"save"})}
    }
    tickJob(this,dt,cmd.forward);
  }
  clearWeather(){this.profile.weather=this.weather="clear";this.profile.automatic=false;this.profile.clock=arrival;this.conditions(true)}
}
