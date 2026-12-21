import { fleet, type Place } from "./atlas.ts";
import type { Path } from "./path.ts";
import { clamp, distance, east, mix, offset, onSolid, rad, south, sweep, wrap, type Point, type Pose, type Solid } from "./spatial.ts";
import { Terrain, type Surface } from "./terrain.ts";
import { dt } from "./time.ts";

export type Command={forward:number;right:number;run:boolean;brake:boolean;hop:boolean;lift:number;view:number};
export const neutral=():Command=>({forward:0,right:0,run:false,brake:false,hop:false,lift:0,view:0});
export type Contact=NonNullable<ReturnType<typeof sweep>>;
export type Ground={
  land:Terrain; solid:(p:Point)=>Solid[]; ready:(p:Point)=>boolean;
  track:Path; wet:number; load?:number;blade?:boolean;towing?:boolean;
};
export type Body=Pose & {
  speed:number;slide:number;rise:number;turn:number;pitch:number;roll:number;
  layer:number;surface:string;ride:string;along:number;heading:number;
  flying:boolean;float:number;collision:string;stride:number;
  floor:number;stand?:Solid;boarding:number;lastJump:boolean;
  // Seconds off the ground, a remembered jump press, how far the tail is out,
  // and this tick's landing and contact speeds. None of it is saved.
  air:number;wish:number;drift:number;landed:number;impact:number;
};
export const pose=(p:Pose):Pose=>({x:p.x,z:p.z,y:p.y,yaw:p.yaw});
export function start(p:Point,land:Terrain,yaw=0,ride=""):Body {
  const s=land.sample(p.x,p.z);
  return {x:p.x,z:p.z,y:s.y,yaw,layer:s.layer,surface:s.material,ride,
    speed:0,rise:0,slide:0,turn:0,pitch:0,roll:0,along:0,heading:1,collision:"",
    flying:false,float:0,stride:0,floor:s.y,boarding:0,lastJump:false,
    air:0,wish:0,drift:0,landed:0,impact:0};
}
export function canStand(p:Point,g:Ground,level:number,except?:string,r=.42) {
  if(!g.ready(p))return false;
  const s=g.land.sample(p.x,p.z,level);
  return s.material!=="water" && Math.abs(s.y-level)<1.25 && !g.solid(p).some(b=>
    b.id!==except && b.base+b.h>s.y && b.base<s.y+1.8 && onSolid(p,b,r));
}
export function exitPoint(p:Body,g:Ground,dock?:Place) {
  const v=fleet[p.ride];
  if(!v || Math.abs(p.speed)>1 || p.flying)return;
  for(const ahead of [0,v.d*.3,-v.d*.3]) for(const sign of [1,-1]) {
    const side=offset(p,p.yaw,(v.w/2+.91)*sign,ahead);
    if(!["water","air"].includes(v.family)&&canStand(side,g,p.floor)&&!hit(p,side,g.solid(side),.34,1.68))return side;
  }
  if(dock && (!["water","air"].includes(v.family)||dock.prefab==="pier")&&distance(p,dock)<18 &&
    visible(p,dock.approach,g.solid(p),dock.id)&&canStand(dock.approach,g,g.land.sample(dock.approach.x,dock.approach.z).y))return dock.approach;
}
export function hit(a:Pose,b:Point,boxes:Solid[],radius:number,height:number,skip?:string) {
  let first:Contact|undefined;
  for(const box of boxes) {
    if(a.y>=box.base+box.h || a.y+height<=box.base || skip===box.id)continue;
    const contact=sweep(a,b,box,radius);
    if(contact && (!first||contact.t<first.t))first=contact;
  }
  return first;
}
export function visible(a:Pose,b:Point,boxes:Solid[],except?:string){
  return !hit({...a,y:a.y+1.2},b,boxes,.06,.15,except);
}
const approach=(n:number,target:number,amount:number)=>n+clamp(target-n,-amount,amount);

function drive(p:Body,c:Command,s:Surface,g:Ground) {
  const v=fleet[p.ride],speed=Math.abs(p.speed),bike=v.family==="wheels",snow=v.family==="snow";
  const boat=v.family==="water",plane=v.family==="air",water=boat||plane;
  const load=g.load??0;
  const cap=(g.blade&&p.ride==="plough"?5:v.max)*(p.flying||water||s.material==="asphalt"||s.material==="rail"?1:
    s.material==="snow"&&snow?1:snow?.34:s.material==="grass"&&!bike?.57:.82);
  const grip=v.grip*(water?1:snow&&s.material==="snow"?.95:s.grip*(1-g.wet*.26));
  const pedal=["cargo","bmx","bike"].includes(p.ride);
  const cycle=p.ride==="kayak"?.82+.18*Math.sin(p.stride*2.2):pedal?.93+.07*Math.sin(p.stride*5):1;
  const throttle=c.forward*cycle;
  const stop=(c.brake||throttle*p.speed<0);
  const pull=s.normalX*Math.sin(p.yaw)+s.normalZ*Math.cos(p.yaw);
  let power=(throttle*v.power*(1-.32*clamp(speed/cap)**2));
  if(water){p.float=mix(p.float,power,p.ride==="tug"?.024:p.ride==="jetski"?.135:.061);power=p.float}
  if(load)power/=1+.21*load;
  // Handbrake and lock together step the tail out and carry speed through
  // the corner. The handbrake alone still stops the car in a straight line.
  const slip=c.brake&&c.hop&&!water&&!bike&&speed>4.5&&Math.abs(c.right)>.2;
  p.drift=slip?Math.min(1,p.drift+dt*5):Math.max(0,p.drift-dt*2.2);
  if(stop){
    p.speed=approach(p.speed,0,v.brake*(.21+.79*grip)/(1+.16*load)*(c.brake?1.17:1)*(slip?.27:1)*dt);
    p.float*=.8;
  } else {
    const resist=(plane&&p.flying?.032:g.towing?.19:water?.08:bike?.025:p.ride==="sedan"?.085:.042)*speed+(.2+speed*speed*(plane&&p.flying?.00095:.0015));
    if(speed>.3||p.ride==="sled"&&throttle)power+=pull*(snow?14:3.4);
    p.speed=approach(p.speed+power*dt,0,resist*dt);
    p.speed=clamp(p.speed,-Math.min(cap*.39,6),cap);
  }
  // A bank commands yaw rate in the air. Road steering lock would
  // multiply the turning radius by eleven at cruise speed.
  const lock=(v.lock*rad)/(1+(plane&&p.flying?0:water?.0011:.005)*speed*speed);
  p.turn=approach(p.turn,-c.right*lock,(bike?3.2:1.7)*dt);
  const rate=(water?p.turn*(plane&&p.flying?.8:1.6)*clamp(p.speed*.3,-1,1):p.speed*Math.tan(p.turn)/v.axle);
  const steering=clamp(rate*(1+.34*p.drift),-2.1,2.1);
  p.yaw=wrap(p.yaw+steering*dt);
  const drift=bike&&c.brake?.4:1-.73*p.drift;
  p.slide=(p.slide-steering*p.speed*dt)*Math.exp(-dt*grip*drift*(water?3:12));
  p.slide=clamp(p.slide,-9,9);
  p.roll=mix(p.roll,clamp(-steering*speed*(bike?.034+load*.014:plane?.044:boat?.018:-.005-load*.004),bike?-.42:-.52,bike?.42:.52),.11);
  if(plane) {
    if(!p.flying && p.speed>=15 && c.lift>0 && s.material==="water")p.flying=true;
    if(p.flying) {
      const vy=p.speed<12?-3:clamp(c.lift*10,-8,9);
      p.rise=approach(p.rise,vy,14*dt);
      p.y=clamp(p.y+p.rise*dt,0,154);
      p.pitch=mix(p.pitch,Math.atan2(p.rise,Math.max(6,speed)),.08);
      if(s.material==="water"&&p.y<.22&&p.rise<0){
        if(speed<24&&p.speed>=0&&clearWater(p,g)){p.y=0;p.rise=0;p.flying=false}
        else {p.rise=1.4;p.y=.26;p.collision="slow"}
      }
      if(s.material!=="water" && p.y<s.y+6){p.y=s.y+6;p.rise=Math.max(0,p.rise)}
    }
  }
}
function clearWater(p:Body,g:Ground){
  const v=fleet[p.ride];
  for(const side of [-.48,0,.48])for(const end of [-.48,0,.48]){
    const q=offset(p,p.yaw,side*v.w,end*v.d);
    if(!g.ready(q)||g.land.sample(q.x,q.z).material!=="water")return false;
  }
  return true;
}
function wheelProbes(p:Body,land:Terrain) {
  const v=fleet[p.ride];
  if(!v||p.flying||["water","air","rail"].includes(v.family))return;
  const probe=(x:number,z:number)=>{
    const q=offset(p,p.yaw,x*v.w*.4,z*v.axle*.5);
    return land.sample(q.x,q.z,p.y,p.layer).y;
  };
  const fl=probe(-1,1),fr=probe(1,1),bl=probe(-1,-1),br=probe(1,-1);
  p.pitch=mix(p.pitch,clamp(Math.atan2((fl+fr-bl-br)*.5,v.axle),-.54,.54),.14);
  p.roll+=.024*clamp(Math.atan2((fr+br-fl-bl)*.5,v.w*.8),-.45,.45);
}
function rail(p:Body,c:Command,path:Path) {
  const v=fleet.tram;
  const brake=c.brake || p.speed*c.forward<0;
  p.speed=approach(p.speed,brake?0:v.max*c.forward,(brake?v.brake:v.power)*dt);
  p.along=clamp(p.along+dt*p.speed*p.heading,v.d*.5,path.total-v.d*.5);
  if(p.along===v.d*.5 || p.along===path.total-v.d*.5)p.speed=0;
  Object.assign(p,path.body(p.along,5.8,p.heading));
  p.floor=p.y;
  p.surface="rail";p.stride+=Math.abs(p.speed)*dt;
}
// Approximate long hulls with a chain of swept disks. A body first turns on
// the spot, then travels, so neither the bonnet nor the tail can pass a wall.
function sweepBody(p:Body,a:Point,from:number,b:Point,to:number,boxes:Solid[]) {
  const v=fleet[p.ride],radius=v?(p.ride==="plane"?1.28:v.w*.49):.35;
  const length=v?Math.max(0,v.d/2-radius):0,steps=length?Math.ceil(length*2/Math.max(radius*1.27,.4)):0;
  let first:Contact|undefined;
  const test=(start:Point,end:Point,y:number,r:number,h:number)=>{
    const contact=hit({...start,y,yaw:to},end,boxes,r,h,p.stand?.id);
    if(contact&&(!first||contact.t<first.t))first=contact;
  };
  for(let i=0;i<=steps;i++){
    const d=steps?length*(2*i/steps-1):0;
    test(offset(a,from,0,d),offset(b,to,0,d),p.y,radius,v?1.48:1.77);
  }
  if(p.ride==="plane")for(const side of [-1,1])test(offset(a,from,side*4,0),offset(b,to,side*4,0),p.y+1,1.23,1.7);
  return first;
}
function integrate(p:Body,dx:number,dz:number,oldYaw:number,g:Ground) {
  const v=fleet[p.ride],boxes=g.solid(p);
  if(v&&p.yaw!==oldYaw){
    const touch=sweepBody(p,p,oldYaw,p,p.yaw,boxes);
    if(touch){
      // A flank against a wall eases off it so that the wheel still answers.
      const aside={x:p.x+touch.nx*.05,z:p.z+touch.nz*.05};
      if(g.ready(aside)&&!sweepBody(p,p,oldYaw,aside,p.yaw,boxes)){p.x=aside.x;p.z=aside.z}
      else p.yaw=oldYaw;
    }
  }
  for(let pass=0;pass<3;pass++){
    const to={x:p.x+dx,z:p.z+dz};
    if(!g.ready(to)||p.ride==="plane"&&[-4,4].some(side=>!g.ready(offset(to,p.yaw,side,0)))){p.collision="closure";p.speed=0;return}
    const first=sweepBody(p,p,p.yaw,to,p.yaw,boxes);
    if(!first){p.x=to.x;p.z=to.z;return}
    const t=Math.max(0,first.t-.002),{nx,nz}=first;
    p.x+=dx*t;p.z+=dz*t;
    p.collision=first.box.id;
    if(v) {
      // Keep the speed that runs along the wall and lose only what went in.
      const u=offset({x:0,z:0},p.yaw,p.slide,p.speed),into=Math.max(0,-(u.x*nx+u.z*nz)),pace=Math.hypot(u.x,u.z);
      p.impact=Math.max(p.impact,into);
      const keep=1-.55*into/Math.max(pace,.01),back=into>1.4?into*.15:0;
      const x=(u.x+nx*into)*keep+nx*back,z=(u.z+nz*into)*keep+nz*back;
      if(!pass&&Math.hypot(x,z)>.7){
        const along=Math.atan2(x,z)+(p.speed<0?Math.PI:0);
        const yaw=wrap(p.yaw+clamp(wrap(along-p.yaw)*.13,-.045,.045));
        if(!sweepBody(p,p,p.yaw,p,yaw,boxes))p.yaw=yaw;
      }
      p.speed=x*Math.sin(p.yaw)+z*Math.cos(p.yaw);
      p.slide=clamp(x*Math.cos(p.yaw)-z*Math.sin(p.yaw),-9,9);
    }
    const dot=dx*nx+dz*nz;
    dx=(dx-dot*nx)*(1-t);dz=(dz-dot*nz)*(1-t);
    if(Math.abs(dx)+Math.abs(dz)<.00001)return;
  }
}
// A bank, a kerb or a shoreline turns a body along its edge. Only a body
// with nowhere to go stays where it was.
function edge(p:Body,previous:Pose,g:Ground,fits:()=>boolean){
  const now=pose(p),boxes=g.solid(p);
  const tries:[number,number,number][]=[[now.x,now.z,previous.yaw],[now.x,previous.z,previous.yaw],[previous.x,now.z,previous.yaw],[previous.x,previous.z,now.yaw]];
  for(const [i,[x,z,yaw]] of tries.entries()){
    if(!g.ready({x,z})||sweepBody(p,previous,previous.yaw,{x,z},yaw,boxes))continue;
    p.x=x;p.z=z;p.yaw=yaw;
    if(!fits())continue;
    const lost=i===3?1:i?.12:0;
    p.impact=Math.max(p.impact,Math.abs(p.speed)*lost*.6);p.speed*=1-lost;p.slide*=.5;
    return true;
  }
  p.x=previous.x;p.z=previous.z;p.yaw=previous.yaw;
  return false;
}

export function move(p:Body,c:Command,g:Ground) {
  p.collision="";p.landed=p.impact=0;
  if(p.boarding>0){p.boarding=Math.max(0,p.boarding-dt);return}
  const previous=pose(p),v=fleet[p.ride];
  if(v?.family==="rail"){rail(p,c,g.track);return}
  const s=g.land.sample(p.x,p.z,p.y,p.layer);
  let forward=0,right=0;
  if(v) {
    drive(p,c,s,g);
    forward=p.speed;right=p.slide;
  } else {
    const amount=Math.min(1,Math.hypot(c.forward,c.right));
    const pace=p.surface==="water"?2.6:c.run?5.5:2.2;
    p.speed=approach(p.speed,amount*pace,dt*(amount?22:34));
    if(amount){
      const desired=c.view-Math.atan2(c.right,c.forward);
      p.yaw=wrap(p.yaw+clamp(wrap(desired-p.yaw),-dt*15,dt*15));
      forward=Math.cos(desired-p.yaw)*p.speed;
      right=Math.sin(desired-p.yaw)*p.speed;
    } else forward=p.speed;
  }
  // A press counts for a moment before landing, and a moment after a ledge.
  p.air=p.y<=p.floor+.02?0:p.air+dt;
  p.wish=c.hop&&!p.lastJump?.13:Math.max(0,p.wish-dt);
  p.lastJump=c.hop;
  if(p.wish>0 && (!v||v.family==="wheels") && p.air<.11 && p.rise<.5 && p.surface!=="water"){
    p.rise=p.ride==="bmx"?6.1:5.15;p.wish=0;p.air=1;
  }
  if(!v&&!c.hop&&p.air>=1&&p.rise>1.7)p.rise-=17*dt;
  const d=offset({x:0,z:0},p.yaw,right*dt,forward*dt);
  integrate(p,d.x,d.z,previous.yaw,g);
  if(Math.abs(p.x)>east-6||Math.abs(p.z)>south-6){
    p.x=clamp(p.x,-east+6,east-6);p.z=clamp(p.z,-south+6,south-6);
    p.speed*=.28;p.collision="edge";
  }
  if(p.stand && !onSolid(p,p.stand))p.stand=undefined;
  const water=v?.family==="water"||v?.family==="air";
  const under=()=>g.land.sample(p.x,p.z,p.y,p.layer);
  const fits=()=>{
    if(p.flying)return true;
    if(water)return clearWater(p,g);
    const s=under(),y=p.stand?p.stand.base+p.stand.h:s.y;
    return !(!p.stand&&y-p.y>.34&&y-p.floor>.33)&&!(v&&s.material==="water");
  };
  if(!fits()){
    const at=pose(p),hull=Object.assign({...p},previous);
    // A hull that already overlaps the bank may always work itself free.
    const wedged=water&&!clearWater(hull,g);
    if(wedged&&under().material==="water"&&!sweepBody(p,previous,previous.yaw,at,at.yaw,g.solid(p)))p.speed=clamp(p.speed,-3,3);
    else if(!edge(p,previous,g,fits)){
      p.impact=Math.max(p.impact,Math.abs(p.speed));
      p.speed*=v?-.12:0;p.slide=0;p.collision=water?"shore":"slope";
      return;
    }else p.collision=water?"shore":"slope";
  }
  const ground=under(),floor=p.stand?p.stand.base+p.stand.h:ground.y;
  if(!p.flying) {
    p.rise-=14*dt;
    p.y+=p.rise*dt;
    if(p.y<=floor||p.rise<0&&Math.abs(p.y-floor)<.16&&p.floor-p.y<.22){
      if(p.air>.05)p.landed=Math.max(0,-p.rise);
      p.y=floor;p.rise=0;
    }
    p.floor=floor;
    p.surface=p.stand?"roof":ground.material;
    p.layer=ground.layer;
    wheelProbes(p,g.land);
  }
  p.stride+=distance(previous,p);
}
