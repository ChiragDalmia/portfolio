import { clamp,mix,wrap } from "./spatial.ts";
import { easternmost,north,shore,southern,west } from "./land.ts";
import type { World } from "./world.ts";

// Speeds in metres a second. Grip is how fast a slide dies, turn is radians a second, hop is the kick of the jump button.
export type Spec={kind:"car"|"bike"|"boat"|"plane";top:number;boost:number;accel:number;brake:number;grip:number;slide:number;turn:number;mass:number;hop:number;r:number;spots:number[];tall:number};
const car=(top:number,accel:number,grip:number,slide:number,turn:number,mass:number,hop:number,half=1.35,r=.98,tall=1.4):Spec=>({kind:"car",top,boost:1.22,accel,brake:46,grip,slide,turn,mass,hop,r,spots:[-half,0,half],tall});
const bike=(top:number,accel:number,grip:number,slide:number,turn:number,mass:number,hop:number):Spec=>({kind:"bike",top,boost:1.25,accel,brake:40,grip,slide,turn,mass,hop,r:.42,spots:[-.6,.6],tall:1.7});
const boat=(top:number,accel:number,grip:number,turn:number,mass:number,hop:number,half:number,r:number):Spec=>({kind:"boat",top,boost:1.25,accel,brake:14,grip,slide:.6,turn,mass,hop,r,spots:[-half,0,half],tall:2});
export const specs:Record<string,Spec>={
  comet:car(76,36,8.5,1.7,2.6,1.1,4),gold:car(84,40,9.5,1.9,2.7,1.2,4),racer:car(90,46,13,2.6,2.8,.7,2.6,1.6,1),
  coupe:car(62,27,7,1.5,2.5,1.1,4),convertible:car(58,24,6.2,1.2,2.5,1,4),sedan:car(50,18,6.5,1.5,2.2,1.3,3.4),taxi:car(54,22,5.8,1.1,2.5,1.3,4.2),
  hatch:car(47,20,8,1.7,2.8,.9,4.6),wagon:car(48,15,5.6,1.2,2.1,1.5,3,1.6),pickup:car(52,20,4.4,.9,2.3,1.8,4.8,1.6,1.05,1.9),van:car(43,13,5,1.2,1.9,2.2,2.8,2,1.1,2.4),
  camper:car(38,11,4.4,1,1.8,2.6,2.4,2.2,1.2,2.8),bus:car(42,10,5.4,1.2,1.5,6,2,4,1.28,3),cart:car(26,15,8,1.7,3.2,.5,5,.7,.78),buggy:car(54,30,4.4,.8,2.9,.7,7,1,.95,1.6),
  moto:bike(70,36,8,1.8,2.9,.3,6.4),bmx:bike(25,18,10,2.4,3.5,.15,8.2),
  launch:boat(46,17,1.9,1.8,1.2,3.6,1.6,1.1),jetski:boat(52,27,2.8,2.6,.4,6.4,.8,.62),tug:boat(22,7,1.6,1.1,5,1.4,2.3,1.6),
  plane:{kind:"plane",top:62,boost:1.32,accel:22,brake:16,grip:3.4,slide:3.4,turn:1.5,mass:1,hop:0,r:1.1,spots:[-2.4,0,2.4],tall:2.6},
};
export type Drive={go:number;steer:number;boost:boolean;hop:boolean;slide?:boolean;rise?:number};
export type Body={model:string;x:number;y:number;z:number;vx:number;vy:number;vz:number;yaw:number;spin:number;pitch:number;roll:number;ground:boolean;wet:boolean;drift:number;charge:number;turbo:number;paid:number;wheel:number;air:number;crash:number;held:boolean;hopped:boolean;nx:number;nz:number;touch:number;side:number;stuck:number;px:number;pz:number;rescued:boolean;sunk:number;slip?:{x:number;z:number};walls?:number[][]};
export const body=(model:string,x:number,y:number,z:number,yaw:number):Body=>({model,x,y,z,yaw,vx:0,vy:0,vz:0,spin:0,pitch:0,roll:0,ground:true,wet:false,drift:0,charge:0,turbo:0,paid:0,wheel:0,air:0,crash:0,held:false,hopped:false,nx:0,nz:0,touch:0,side:0,stuck:0,px:x,pz:z,rescued:false,sunk:0});
export const speed=(b:Body)=>Math.hypot(b.vx,b.vz);
export const wheels=(s:Spec)=>s.kind==="car"||s.kind==="bike";
const gravity=22,afloat=-.35,paddle=21,edge=14,press:number[][]=[];

// Which way the ground falls when it is too steep to climb.
export function bank(world:World,x:number,z:number,y:number,steep=1.15){
  const at=(a:number,b:number)=>world.paved(a,b,world.land(a,b)),here=at(x,z);if(y-here>.12)return;
  const gx=at(x+.5,z)-at(x-.5,z),gz=at(x,z+.5)-at(x,z-.5),n=Math.hypot(gx,gz);return n>steep?{nx:-gx/n,nz:-gz/n}:undefined;
}
// How far the body is into something solid.
export const wedged=(b:Body,world:World,s=specs[b.model])=>{
  let deep=0;for(const k of s.spots)deep=Math.max(deep,world.hit(b.x+Math.sin(b.yaw)*k,b.z+Math.cos(b.yaw)*k,s.r,b.y,s.tall,s.kind==="boat"?.2:.75)?.depth??0);
  return deep;
};
// Moves a body aside only when the city has room for it.
export function shove(b:Body,world:World,dx:number,dz:number){
  const old=wedged(b,world);b.x+=dx;b.z+=dz;const now=wedged(b,world);if(now>.04&&now>old-1e-6){b.x-=dx;b.z-=dz;return false}return true;
}
// Two walls that face each other are one corner. Nothing is ever pushed out of one and into the other.
function corner(b:Body,s:Spec,world:World,pose:{x:number;y:number;z:number;yaw:number},back:boolean,deep:number,dt:number){
  const old=(b.walls??[]).filter(p=>(p[2]-=dt)>0);let pair:number[][]|undefined,both=false;
  for(const p of press)for(const q of [...press,...old])if(!pair&&p[0]*q[0]+p[1]*q[1]<-.25){pair=[p,q];both=press.includes(q)}
  b.walls=[...press,...old.filter(o=>!press.some(p=>p[0]*o[0]+p[1]*o[1]>.98))];if(!pair)return;
  let ox=pair[0][0]+pair[1][0],oz=pair[0][1]+pair[1][1];const l=Math.hypot(ox,oz),lane=l<.12;if(lane){ox=-pair[0][1];oz=pair[0][0]}else{ox/=l;oz/=l}
  // What is left runs along the way out. Reversing may squeeze through what it came in by.
  const go=b.vx*ox+b.vz*oz,most=Math.max(deep,back?.06:.01)+1e-6;b.vx=ox*go;b.vz=oz*go;if(!both)return;
  b.x=pose.x+b.vx*dt;b.z=pose.z+b.vz*dt;if(b.ground)b.y=pose.y;if(wedged(b,world,s)<=most)return;
  b.yaw=pose.yaw;b.spin=0;if(wedged(b,world,s)<=most)return;
  b.x=pose.x;b.z=pose.z;b.vx=b.vz=0;
}
// One fixed step. Fast bodies split it so nothing moves further than it can feel.
export function ride(b:Body,world:World,input:Drive,dt:number){
  const s=specs[b.model];b.crash=b.paid=0;b.rescued=b.hopped=false;
  if(b.sunk){
    // Glug.
    const k=Math.exp(-2.6*dt);b.sunk+=dt;b.vx*=k;b.vz*=k;b.x+=b.vx*dt;b.z+=b.vz*dt;
    const c=world.hit(b.x,b.z,s.r,b.y,s.tall,.3);if(c){b.x+=c.nx*c.depth;b.z+=c.nz*c.depth;const into=Math.min(0,b.vx*c.nx+b.vz*c.nz);b.vx-=c.nx*into;b.vz-=c.nz*into}
    b.y=Math.max(world.floor(b.x,b.z,b.y,.3),b.y-(b.sunk<.4?.3:2.2)*dt);b.pitch+=(.55-b.pitch)*Math.min(1,dt*1.6);b.ground=false;return;
  }
  let deep=wedged(b,world,s),{x,y,z,yaw}=b;if(b.ground)b.slip=undefined;
  steer(b,s,input,dt);
  const n=Math.max(1,Math.ceil(Math.hypot(b.vx,b.vy,b.vz)*dt/Math.min(.4,s.r*.7)));
  for(let i=0;i<n;i++){
    const ux=b.vx,uz=b.vz;press.length=0;move(b,s,world,input,dt/n);if(press.length||b.walls?.length)corner(b,s,world,{x,y,z,yaw},input.go<0,deep,dt/n);
    // Two walls can squeeze a body. The last clear pose always wins.
    let now=wedged(b,world,s);
    // The side of a ramp can turn solid all at once. Stop there, never hop across.
    if(deep<.12&&Math.hypot(b.x-x,b.z-z)>Math.hypot(ux,uz)*dt/n+.4){Object.assign(b,{x,y,z,yaw,vx:ux*-.2,vz:uz*-.2,spin:b.spin*-.2});break}
    // Jumping up into the underside of a deck only bumps the roof. Driving uphill into one is a crash.
    if(now>.12&&b.y>y&&world.floor(b.x,b.z,y,.75)<y+.02){const up=b.y;b.y=y;const flat=wedged(b,world,s);if(flat<now){now=flat;b.vy=Math.min(b.vy,-1)}else b.y=up}
    if(now>.12&&now>deep-1e-6){
      const drop=b.y<y;b.y=Math.max(b.y,y);b.yaw=yaw;b.x=x+ux*dt/n;b.z=z+uz*dt/n;now=wedged(b,world,s);
      // Backing out of a tight gap is always allowed. So is sliding off whatever it landed across.
      if(now<=deep+1e-6){b.vx=ux;b.vz=uz}else{b.x=x;b.y=y;b.z=z;b.vx*=-.2;b.vz*=-.2;b.spin*=-.2;now=deep}
      if(drop){const c=world.hit(b.x,b.z,s.r,y-.35,s.tall,.75);let mx=(c?.nx??b.nx)*7*dt,mz=(c?.nz??b.nz)*7*dt;if(b.slip&&b.slip.x*mx+b.slip.z*mz<0){mx*=-1;mz*=-1}if(!shove(b,world,mx,mz)&&shove(b,world,-mx,-mz)){mx*=-1;mz*=-1}b.slip={x:mx,z:mz};b.vy=Math.max(b.vy,-1);now=wedged(b,world,s)}
      deep=now;break;
    }
    deep=now;({x,y,z,yaw}=b);
  }
  // Nothing balances on a ledge. An end with no ground under it slides that way.
  if(b.ground&&input.go&&s.kind!=="boat"&&!b.wet&&Math.hypot(b.vx,b.vz)<5){
    const reach=s.spots[s.spots.length-1]+.3,f=world.floor(b.x,b.z,b.y,.4);let px=0,pz=0;
    for(const [a,r] of [[0,reach],[Math.PI,reach],[Math.PI/2,s.r],[-Math.PI/2,s.r]]){const dx=Math.sin(b.yaw+a),dz=Math.cos(b.yaw+a);if(world.floor(b.x+dx*r,b.z+dz*r,b.y,.4)<f-.7){px+=dx;pz+=dz}}
    b.vx+=px*24*dt;b.vz+=pz*24*dt;
  }
  free(b,s,world,input,deep,dt);
  if(!Number.isFinite(b.x+b.y+b.z+b.yaw+b.vx+b.vy+b.vz)||b.y<-30){b.vx=b.vy=b.vz=b.spin=b.pitch=b.roll=0;b.yaw=0;b.x=b.px;b.z=b.pz;b.y=2;home(b,world)}
}
const home=(b:Body,world:World)=>{const p=world.road(b.x,b.z);if(!p)return;Object.assign(b,{x:p.x,z:p.z,yaw:p.yaw,y:world.floor(p.x,p.z,p.y+1),vx:0,vy:0,vz:0,spin:0,stuck:0,touch:0,px:p.x,pz:p.z,ground:true,rescued:true})};
// The nearest place with room to turn.
function loosen(b:Body,s:Spec,world:World){
  const {x,y,z,yaw}=b;
  for(let r=1.5;r<11;r+=1.5)for(let i=0;i<12;i++){
    const a=yaw+(i%2?-1:1)*Math.ceil(i/2)*Math.PI/6;b.x=x+Math.sin(a)*r;b.y=y;b.z=z+Math.cos(a)*r;const f=world.floor(b.x,b.z,y,.75),d=shore(b.x,b.z);
    if(b.x<west+edge||b.x>easternmost-edge||b.z<north+edge||b.z>southern-edge||(s.kind==="boat"?d>-3:d<1&&f<0)||Math.abs(f-y)>1.6||bank(world,b.x,b.z,f,.7))continue;
    b.yaw=a;b.y=s.kind==="boat"?0:f;if(!wedged(b,world,s)&&!world.hit(b.x+Math.sin(a)*3.4,b.z+Math.cos(a)*3.4,s.r,b.y,s.tall,.75)){Object.assign(b,{vx:Math.sin(a)*4,vz:Math.cos(a)*4,vy:0,spin:0,px:b.x,pz:b.z,stuck:0,touch:0,rescued:true});return}
  }
  Object.assign(b,{x,y,z,yaw});
}
// Pushing and going nowhere: first a kick towards open space, then the nearest road.
function free(b:Body,s:Spec,world:World,input:Drive,deep:number,dt:number){
  if(Math.hypot(b.x-b.px,b.z-b.pz)>1.6||s.kind==="plane"&&b.vy>2){b.px=b.x;b.pz=b.z;b.stuck=0;return}
  const was=b.stuck;if(input.go||deep>.5)b.stuck+=dt;
  if(was<1.1&&b.stuck>=1.1&&b.ground){
    let best=-1,at=b.yaw;
    for(let i=0;i<12;i++){const a=b.yaw+(input.go<0?Math.PI:0)+(i%2?-1:1)*Math.ceil(i/2)*Math.PI/6;let r=0;while(r<9&&!world.hit(b.x+Math.sin(a)*(r+1),b.z+Math.cos(a)*(r+1),s.r,b.y,s.tall,.75)&&(s.kind!=="boat"||shore(b.x+Math.sin(a)*(r+1),b.z+Math.cos(a)*(r+1))<-1.5))r++;if(r>best){best=r;at=a}}
    b.vx=Math.sin(at)*9;b.vz=Math.cos(at)*9;b.vy=s.kind==="boat"?2:4.5;b.ground=false;
  }
  if(b.stuck>1.6&&was<=1.6)loosen(b,s,world);
  if(b.stuck>2.4&&s.kind!=="boat")home(b,world);
}
function steer(b:Body,s:Spec,input:Drive,dt:number){
  const fx=Math.sin(b.yaw),fz=Math.cos(b.yaw),boat=s.kind==="boat",plane=s.kind==="plane",flying=plane&&!b.ground;
  let f=b.vx*fx+b.vz*fz,l=b.vx*fz-b.vz*fx;
  b.turbo=Math.max(0,b.turbo-dt);b.touch=Math.max(0,b.touch-dt);
  const tap=input.hop&&!b.held;b.held=input.hop;
  const best=b.wet?Math.min(s.top,paddle):s.top,top=best*(input.boost?s.boost:1)*(b.turbo>0?1.16:1),pace=clamp(Math.abs(f)/s.top);
  if(b.ground||flying){
    const go=flying?Math.max(input.go,.45):input.go,push=s.accel*(input.boost?1.5:1)*(b.turbo>0?1.9:1)*(boat?pace<.3?.75:1.3:1);
    if(go>0)f+=f<0?s.brake*go*dt:f<top?Math.min(top-f,push*go*(1-(f/top)**2*.86)*dt):0;
    else if(go<0)f+=f>.5?Math.max(go*s.brake*dt,-f):Math.max(go*s.accel*.7*dt,-s.top*.26-f);
    if(flying&&input.go<0&&f>27)f-=Math.min(f-27,14*dt);
    // Coasting and overspeed both bleed away.
    const drag=go===0?.55:f>top?b.wet?1.5:.8:.02+(flying?0:.53*clamp((f/top-Math.abs(go)/.75)*4));f-=f*Math.min(1,drag*dt);
    if(go===0&&Math.abs(f)<.4&&!flying)f=0;
    // Holding the jump button through a bend slides, and a long slide pays out as a boost.
    const loose=(input.hop||input.slide)&&!plane&&!boat&&!b.wet&&f>9&&(Math.abs(input.steer)>.15||b.drift>.4),stunt=s.kind==="bike"&&input.hop&&!loose&&f>5;
    if(loose||stunt)b.charge=Math.min(1,b.charge+dt*(stunt?.55:.35+.45*Math.abs(input.steer)));
    else if(b.charge){if(b.charge>.3&&!b.wet){b.paid=b.charge;b.turbo=.45+b.charge*1.15;f+=s.top*.07*b.charge}b.charge=0}
    b.drift+=((loose||Math.abs(l)>7?1:0)-b.drift)*Math.min(1,dt*(loose?9:4));
    b.wheel+=((s.kind==="bike"&&!loose&&input.go>0&&(stunt||b.turbo>0||input.boost&&f>2&&f<top*.42)?1:0)-b.wheel)*Math.min(1,dt*6);
    const pull=Math.hypot(f,l);l*=Math.exp(-(b.wet?1.4:mix(s.grip,s.slide,b.drift))*dt);
    // What the tyres win back from a slide goes into the new heading.
    if(b.drift>.3&&f>0&&!boat)f=mix(f,Math.sqrt(Math.max(0,pull*pull-l*l)),.9*b.drift);
    const bite=clamp(Math.abs(f)/7)*(f<0?-1:1)*(1-pace*.62);let turn=input.steer*s.turn*bite*(1+b.drift*.42);
    // Nose against a wall: turn along it, always the same way round.
    if(b.touch>0&&input.go&&!flying&&Math.abs(f)<9){
      const g=Math.sign(input.go),into=-(fx*b.nx+fz*b.nz)*g;
      if(into>.08){const k=(fx*b.nz-fz*b.nx)*g;b.side||=Math.abs(k)<.35&&Math.abs(input.steer)>.2?Math.sign(input.steer)*g:k>0?-1:1;turn=b.side*Math.min(2.5,6/(s.spots[s.spots.length-1]+.5))}
    }else b.side=0;
    b.spin+=(turn-b.spin)*Math.min(1,dt*(boat?4:flying?3:11));
    if(tap&&s.hop&&b.ground){b.vy=Math.max(b.vy,0)+s.hop;b.ground=false;b.hopped=true}
  }else{
    // In the air the wheel still nudges, and the nose settles towards the way you are going.
    const flow=Math.atan2(b.vx,b.vz),v=Math.hypot(f,l);b.wheel*=1-Math.min(1,dt*3);
    b.spin+=((input.steer?input.steer*1.7:v>8&&f>0?clamp(wrap(flow-b.yaw)*2,-1.5,1.5):0)-b.spin)*Math.min(1,dt*4);
    if(b.air>.1){l+=input.steer*13*dt;if(input.go<0||f<top)f+=input.go*9*dt}
  }
  // Heading turns under the car, so the old direction becomes the slide.
  b.vx=fx*f+fz*l;b.vz=fz*f-fx*l;b.yaw+=b.spin*dt;
}
function move(b:Body,s:Spec,world:World,input:Drive,dt:number){
  const was=b.ground,boat=s.kind==="boat",plane=s.kind==="plane";
  b.x+=b.vx*dt;b.z+=b.vz*dt;
  for(let pass=0;pass<3;pass++){let any=false;for(const k of s.spots){
    const h=world.hit(b.x+Math.sin(b.yaw)*k,b.z+Math.cos(b.yaw)*k,s.r,b.y,s.tall,boat?.2:.75);
    if(h){bounce(b,h.nx,h.nz,h.depth,k,s);press.push([h.nx,h.nz,.05]);any=true}
  }if(!any)break}
  // Boats stop at the sand and the map has an edge.
  const d=shore(b.x,b.z);
  if(boat&&d>-1.5){
    const e=.5,nx=shore(b.x-e,b.z)-shore(b.x+e,b.z),nz=shore(b.x,b.z-e)-shore(b.x,b.z+e),n=Math.hypot(nx,nz)||1;
    bounce(b,nx/n,nz/n,Math.min(d+1.5,.4),0,s,.15);
  }
  if(b.x<west+edge)bounce(b,1,0,Math.min(1,west+edge-b.x),0,s);if(b.x>easternmost-edge)bounce(b,-1,0,Math.min(1,b.x-easternmost+edge),0,s);
  if(b.z<north+edge)bounce(b,0,1,Math.min(1,north+edge-b.z),0,s);if(b.z>southern-edge)bounce(b,0,-1,Math.min(1,b.z-southern+edge),0,s);
  const cliff=boat?undefined:bank(world,b.x,b.z,b.y);
  if(cliff){const into=-(b.vx*cliff.nx+b.vz*cliff.nz);if(into>0)bounce(b,cliff.nx,cliff.nz,into*dt,0,s,.1);b.vx+=cliff.nx*16*dt;b.vz+=cliff.nz*16*dt}
  const v=Math.hypot(b.vx,b.vz),solid=world.floor(b.x,b.z,b.y,.75),floor=Math.max(boat||plane?0:afloat,solid);
  // The sky and the sea have an edge as well. A plane or a boat comes round long before it gets there.
  if(plane&&!was||boat){
    const e=95,ix=clamp((west+edge+e-b.x)/e)-clamp((b.x-easternmost+edge+e)/e),iz=clamp((north+edge+e-b.z)/e)-clamp((b.z-southern+edge+e)/e),off=wrap(Math.atan2(ix,iz)-Math.atan2(b.vx,b.vz)),k=Math.hypot(ix,iz);
    if(k&&Math.abs(off)>1.2){const a=Math.sign(off||1)*Math.min(1,.35+k*2)*2.4*dt,c=Math.cos(a),n=Math.sin(a),vx=b.vx;b.vx=vx*c+b.vz*n;b.vz=b.vz*c-vx*n;b.yaw+=a}
  }
  const up=plane&&input.go>0&&(input.hop||b.touch>0||!!input.rise&&was&&b.stuck>.3);
  if(plane&&(!was||v>24||up)){
    // Forward flies level by itself, jump climbs, back comes down and flares. Boxed in, it goes straight up.
    const lift=up?1:clamp((v-18)/12),clear=b.y-floor;let want=input.hop?30:input.go<0?-Math.min(15,1.4+clear*.8):was?7:0;
    if(input.go>=0){let need=floor+9;for(const t of [.5,1.1,1.8])need=Math.max(need,world.floor(b.x+b.vx*t,b.z+b.vz*t,b.y+8,30)+7);const rise=input.rise??0;want=Math.max(want,clamp((need-b.y)*1.6,0,26),rise?clamp((rise-b.y)*1.4,0,38):0)}
    if(b.y>260)want=Math.min(want,-2);
    b.vy+=(want-b.vy)*Math.min(1,dt*2.6*lift)-gravity*(1-lift)*dt;
  }else b.vy-=gravity*(input.hop&&!was&&b.air>.12&&b.vy<9?.6:1)*dt;
  const y=b.y;b.y+=b.vy*dt;
  // Wheels follow a slope down, and leave the ground at a real edge.
  if(b.y<=floor||was&&!plane&&b.y-floor<.05+v*dt*.42&&b.vy<=1.5){
    let climb=0;
    if(was&&floor<=y)climb=Math.max((floor-y)/dt,-v);
    else if(was&&v>1){
      // A ramp has to rise twice in a row to throw you. A kerb only bumps.
      const ux=b.vx/v*.5,uz=b.vz/v*.5,a=world.floor(b.x-ux,b.z-uz,b.y,.75),c=world.floor(b.x-ux*2,b.z-uz*2,b.y,.75);
      climb=Math.min(24,v*clamp(Math.min(floor-a,a-c)*2,0,.6));
    }
    // Hit the sea fast enough and a car skips like a stone.
    if(!was&&!boat&&!plane&&floor>solid+.05&&b.vy<-3&&v>22){b.vx*=.82;b.vz*=.82;b.vy=Math.min(6,-b.vy*.4);b.y=floor+.01;b.wet=true;return tilt(b,s,world,v,dt)}
    // Hills cost speed on the way up and hand it back on the way down.
    if(was&&!boat&&!b.wet&&v>2){const k=clamp(1-(floor-y)*gravity*.8/(v*v),.7,floor<y&&v>s.top*1.3?1:1.05);b.vx*=k;b.vz*=k}
    b.y=floor;b.vy=climb;b.ground=true;b.air=0;
  }else{b.ground=false;b.air+=dt}
  b.wet=wheels(s)&&b.y<afloat+.2&&solid<afloat;if(b.wet&&solid<-1.1)b.sunk=dt;
  tilt(b,s,world,v,dt);
}
function tilt(b:Body,s:Spec,world:World,v:number,dt:number){
  const boat=s.kind==="boat",plane=s.kind==="plane",reach=s.spots[s.spots.length-1]||1,sx=Math.sin(b.yaw)*reach,sz=Math.cos(b.yaw)*reach,pace=clamp(v/s.top);
  let pitch:number;
  // A hull lifts its nose to climb onto the plane, then settles flat on top.
  if(b.ground&&(boat||b.wet))pitch=-(pace<.3?pace*.9:mix(.27,.07,clamp((pace-.3)*2.2)));
  else if(b.ground){const a=world.floor(b.x+sx,b.z+sz,b.y,1.1),c=world.floor(b.x-sx,b.z-sz,b.y,1.1);pitch=-Math.atan2(clamp(a-c,-reach*2,reach*2),reach*2)-b.wheel*.62}
  else pitch=-Math.atan2(b.vy,Math.max(v,12))*(plane?.7:.8);
  b.pitch+=(pitch-b.pitch)*Math.min(1,dt*(b.ground?16:4));
  const lean=s.kind==="bike"?clamp(-b.spin*clamp(v/22)*.42,-.75,.75):boat?-b.spin*pace*.22:plane&&!b.ground?-b.spin*.62:b.spin*pace*.06;
  b.roll+=(lean-b.roll)*Math.min(1,dt*9);
}
export function bounce(b:Body,nx:number,nz:number,depth:number,arm:number,s:Spec,give=.28){
  b.x+=nx*(depth+.002);b.z+=nz*(depth+.002);b.nx=nx;b.nz=nz;b.touch=.25;
  const into=b.vx*nx+b.vz*nz;if(into>=0)return;
  // A gentle press just rests there. Only a real hit springs back.
  const hard=-into,back=hard<3?0:give;b.vx-=nx*into*(1+back);b.vz-=nz*into*(1+back);
  // A graze slides along the wall. A square hit costs the speed.
  const rub=1-Math.min(.5,Math.max(0,hard-2)*.008);b.vx*=rub;b.vz*=rub;
  const side=(Math.cos(b.yaw)*nx-Math.sin(b.yaw)*nz)*Math.sign(arm);
  if(hard>3)b.spin+=side*Math.min(2.6,hard*.09)/Math.sqrt(s.mass);
  if(hard>4)b.crash=Math.max(b.crash,clamp((hard-4)/34));
}
