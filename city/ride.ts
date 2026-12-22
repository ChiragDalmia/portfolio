import { clamp,mix } from "./spatial.ts";
import { easternmost,north,shore,southern,west } from "./land.ts";
import type { World } from "./world.ts";

// Speeds in metres a second. Grip is how fast a slide dies, turn is radians a second.
export type Spec={kind:"car"|"bike"|"boat"|"plane";top:number;boost:number;accel:number;brake:number;grip:number;slide:number;turn:number;mass:number;r:number;spots:number[];tall:number};
const car=(top:number,accel:number,grip:number,slide:number,turn:number,mass:number,half=1.35,r=.98,tall=1.4):Spec=>({kind:"car",top,boost:1.22,accel,brake:46,grip,slide,turn,mass,r,spots:[-half,0,half],tall});
const bike=(top:number,accel:number,grip:number,slide:number,turn:number,mass:number):Spec=>({kind:"bike",top,boost:1.25,accel,brake:40,grip,slide,turn,mass,r:.42,spots:[-.6,.6],tall:1.7});
const boat=(top:number,accel:number,grip:number,turn:number,mass:number,half:number,r:number):Spec=>({kind:"boat",top,boost:1.25,accel,brake:14,grip,slide:.6,turn,mass,r,spots:[-half,0,half],tall:2});
export const specs:Record<string,Spec>={
  comet:car(76,34,8.5,1.5,2.5,1.1),gold:car(84,38,9.5,1.7,2.6,1.2),racer:car(88,44,12,2.2,2.7,.7,1.6,1),
  coupe:car(62,25,7,1.3,2.4,1.1),convertible:car(58,23,6.4,1.1,2.4,1),sedan:car(50,18,6.5,1.4,2.2,1.3),taxi:car(54,21,6.2,1.1,2.4,1.3),
  hatch:car(47,19,7.5,1.5,2.6,.9),wagon:car(48,16,5.8,1.2,2.1,1.5,1.6),pickup:car(50,19,4.8,.9,2.2,1.8,1.6,1.05,1.9),van:car(43,14,5,1.2,1.9,2.2,2,1.1,2.4),
  camper:car(38,12,4.6,1,1.8,2.6,2.2,1.2,2.8),bus:car(40,11,5.4,1.2,1.5,6,4,1.28,3),cart:car(24,14,8,1.6,3,.5,.7,.78),buggy:car(52,28,4.6,.8,2.8,.7,1,.95,1.6),
  moto:bike(68,34,8,1.8,2.9,.3),bmx:bike(23,16,10,2.4,3.4,.15),
  launch:boat(46,17,1.9,1.8,1.2,1.6,1.1),jetski:boat(50,24,2.6,2.5,.4,.8,.62),tug:boat(22,7,1.6,1.1,5,2.3,1.6),
  plane:{kind:"plane",top:72,boost:1.3,accel:20,brake:16,grip:3.4,slide:3.4,turn:1.35,mass:1,r:1.1,spots:[-2.4,0,2.4],tall:2.6},
};
export type Drive={go:number;steer:number;boost:boolean;hop:boolean};
export type Body={model:string;x:number;y:number;z:number;vx:number;vy:number;vz:number;yaw:number;spin:number;pitch:number;roll:number;ground:boolean;drift:number;air:number;crash:number;sx:number;sy:number;sz:number;px:number;pz:number;fore:number;back:number;rescued:boolean};
export const body=(model:string,x:number,y:number,z:number,yaw:number):Body=>({model,x,y,z,yaw,vx:0,vy:0,vz:0,spin:0,pitch:0,roll:0,ground:true,drift:0,air:0,crash:0,sx:x,sy:y,sz:z,px:x,pz:z,fore:0,back:0,rescued:false});
export const speed=(b:Body)=>Math.hypot(b.vx,b.vz);
const gravity=24;

// One fixed step. Fast bodies split it so nothing moves further than it can feel.
export function ride(b:Body,world:World,input:Drive,dt:number){
  const s=specs[b.model];b.crash=0;
  let deep=wedged(b,s,world),{x,y,z,yaw}=b;
  steer(b,s,input,dt);
  const n=Math.max(1,Math.ceil(Math.hypot(b.vx,b.vy,b.vz)*dt/Math.min(.4,s.r*.7)));
  for(let i=0;i<n;i++){
    move(b,s,world,input,dt/n);
    // Two walls can squeeze a body. The last clear pose always wins.
    const now=wedged(b,s,world);
    if(now>.2&&now>deep){b.x=x;b.y=y;b.z=z;b.yaw=yaw;b.vx*=-.25;b.vz*=-.25;b.spin=0;break}
    deep=now;({x,y,z,yaw}=b);
  }
  if(b.ground&&!b.crash&&speed(b)>2){b.sx=b.x;b.sy=b.y;b.sz=b.z}
  // Forwards and backwards both tried and nothing gave: back to the road.
  b.rescued=false;
  if(Math.hypot(b.x-b.px,b.z-b.pz)>1.5){b.px=b.x;b.pz=b.z;b.fore=b.back=0}
  else if(input.go>0)b.fore+=dt;else if(input.go<0)b.back+=dt;
  if(b.fore>.6&&b.back>.6&&s.kind!=="boat"&&s.kind!=="plane"){
    const p=world.road(b.x,b.z);
    if(p){b.x=p.x;b.z=p.z;b.yaw=p.yaw;b.y=world.floor(p.x,p.z,p.y+1);b.vx=b.vy=b.vz=b.spin=b.fore=b.back=0;b.rescued=true}
  }
  if(!Number.isFinite(b.x+b.y+b.z+b.yaw)||b.y<-30){b.x=b.sx;b.y=b.sy+.2;b.z=b.sz;b.vx=b.vy=b.vz=b.spin=0;if(!Number.isFinite(b.yaw))b.yaw=0}
}
const wedged=(b:Body,s:Spec,world:World)=>{
  let deep=0;for(const k of s.spots)deep=Math.max(deep,world.hit(b.x+Math.sin(b.yaw)*k,b.z+Math.cos(b.yaw)*k,s.r,b.y,s.tall,s.kind==="boat"?.2:.75)?.depth??0);
  return deep;
};
function steer(b:Body,s:Spec,input:Drive,dt:number){
  const fx=Math.sin(b.yaw),fz=Math.cos(b.yaw);
  let f=b.vx*fx+b.vz*fz,l=b.vx*fz-b.vz*fx;
  const top=s.top*(input.boost?s.boost:1),flying=s.kind==="plane"&&!b.ground,held=b.ground||flying,pace=clamp(Math.abs(f)/s.top);
  if(held){
    const go=flying?Math.max(input.go,.35):input.go;
    if(go>0)f+=f<0?s.brake*go*dt:f<top?Math.min(top-f,s.accel*(input.boost?1.5:1)*go*(1-(f/top)**2*.86)*dt):0;
    else if(go<0)f+=f>.5?Math.max(go*s.brake*dt,-f):Math.max(go*s.accel*.6*dt,-s.top*.24-f);
    // Coasting and overspeed both bleed away.
    const drag=go===0?(flying?.1:.55):f>top?.8:.02;f-=f*Math.min(1,drag*dt);
    if(go===0&&Math.abs(f)<.4&&!flying)f=0;
    const loose=input.hop&&!flying&&s.kind!=="boat"&&Math.abs(f)>9;
    b.drift+=((loose||Math.abs(l)>7?1:0)-b.drift)*Math.min(1,dt*(loose?9:4));
    if(loose)f-=f*.16*dt;
    l*=Math.exp(-mix(s.grip,s.slide,b.drift)*dt);
    const bite=clamp(Math.abs(f)/7)*(f<0?-1:1)*(1-pace*.62),turn=input.steer*s.turn*bite*(1+b.drift*.42);
    b.spin+=(turn-b.spin)*Math.min(1,dt*(s.kind==="boat"?4:11));
  }else b.spin+=(input.steer*1.2-b.spin)*Math.min(1,dt*2);
  // Heading turns under the car, so the old direction becomes the slide.
  b.vx=fx*f+fz*l;b.vz=fz*f-fx*l;b.yaw+=b.spin*dt;
}
function move(b:Body,s:Spec,world:World,input:Drive,dt:number){
  const was=b.ground,boat=s.kind==="boat",plane=s.kind==="plane";
  b.x+=b.vx*dt;b.z+=b.vz*dt;
  for(let pass=0;pass<3;pass++)for(const k of s.spots){
    const ox=Math.sin(b.yaw)*k,oz=Math.cos(b.yaw)*k,h=world.hit(b.x+ox,b.z+oz,s.r,b.y,s.tall,boat?.2:.75);
    if(h)bounce(b,h.nx,h.nz,h.depth,k,s);
  }
  // Boats stop at the sand, wheels stop at the deep, and the map has an edge.
  const d=shore(b.x,b.z);
  if(boat&&d>-1.5||!boat&&!plane&&b.y<.5&&d<-9){
    const e=.5,nx=shore(b.x+e,b.z)-shore(b.x-e,b.z),nz=shore(b.x,b.z+e)-shore(b.x,b.z-e),n=Math.hypot(nx,nz)||1,sign=boat?-1:1;
    bounce(b,sign*nx/n,sign*nz/n,boat?Math.min(d+1.5,.4):Math.min(-9-d,.4),0,s,.15);
  }
  const edge=14;
  if(b.x<west+edge)bounce(b,1,0,west+edge-b.x,0,s);if(b.x>easternmost-edge)bounce(b,-1,0,b.x-easternmost+edge,0,s);
  if(b.z<north+edge)bounce(b,0,1,north+edge-b.z,0,s);if(b.z>southern-edge)bounce(b,0,-1,b.z-southern+edge,0,s);
  const floor=boat||plane?Math.max(0,world.floor(b.x,b.z,b.y,.75)):Math.max(-.7,world.floor(b.x,b.z,b.y,.75));
  if(plane&&(!was||speed(b)>24)){
    const lift=clamp((speed(b)-20)/14);
    const want=input.hop?25:input.go<0?-12:speed(b)<24?-9:was?0:-1.2;
    b.vy+=(want-b.vy)*Math.min(1,dt*1.9*lift)-gravity*(1-lift)*dt;
  }else b.vy-=gravity*dt;
  const y=b.y;b.y+=b.vy*dt;
  const v=Math.hypot(b.vx,b.vz);
  // Wheels follow a slope down, and leave the ground at a real edge.
  if(b.y<=floor||was&&!plane&&b.y-floor<.05+v*dt*.42&&b.vy<=1.5){
    const climb=was?clamp((floor-y)/dt,-v,v*.75):0;
    if(!was&&b.vy<-7)b.crash=Math.max(b.crash,clamp((-b.vy-7)/26)*.6);
    b.y=floor;b.vy=climb;b.ground=true;b.air=0;
  }else{b.ground=false;b.air+=dt}
  const reach=s.spots[s.spots.length-1]||1,sx=Math.sin(b.yaw)*reach,sz=Math.cos(b.yaw)*reach;
  let pitch:number;
  if(b.ground){const a=world.floor(b.x+sx,b.z+sz,b.y,1.1),c=world.floor(b.x-sx,b.z-sz,b.y,1.1);pitch=boat?-clamp(v/s.top)*.13:-Math.atan2(clamp(a-c,-reach*2,reach*2),reach*2)}
  else pitch=-Math.atan2(b.vy,Math.max(v,12))*(plane?.7:.8);
  b.pitch+=(pitch-b.pitch)*Math.min(1,dt*(b.ground?16:4));
  const lean=s.kind==="bike"?-b.spin*clamp(v/22)*.42:plane&&!b.ground?-b.spin*.62:b.spin*clamp(v/s.top)*.06;
  b.roll+=(lean-b.roll)*Math.min(1,dt*9);
}
export function bounce(b:Body,nx:number,nz:number,depth:number,arm:number,s:Spec,give=.28){
  b.x+=nx*(depth+.002);b.z+=nz*(depth+.002);
  const into=b.vx*nx+b.vz*nz;if(into>=0)return;
  const hard=-into;b.vx-=nx*into*(1+give);b.vz-=nz*into*(1+give);
  // A graze slides along the wall. A square hit costs the speed.
  const rub=1-Math.min(.5,hard*.008);b.vx*=rub;b.vz*=rub;
  const side=(Math.cos(b.yaw)*nx-Math.sin(b.yaw)*nz)*Math.sign(arm);
  b.spin+=side*Math.min(2.6,hard*.09)/Math.sqrt(s.mass);
  if(hard>4)b.crash=Math.max(b.crash,clamp((hard-4)/34));
}
