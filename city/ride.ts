import { clamp,mix } from "./spatial.ts";
import { easternmost,north,shore,southern,west } from "./land.ts";
import type { World } from "./world.ts";

// Speeds in metres a second. Grip is how fast a slide dies, turn is radians a second, hop is the kick of the E key.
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
  plane:{kind:"plane",top:62,boost:1,accel:12,brake:16,grip:6,slide:1.6,turn:1.1,mass:1,hop:0,r:1.1,spots:[-2.4,0,2.4],tall:2.6},
};
// A plane also hears its rudder and its throttle: power moves it, throttle sets it. Pitch is nose up. With no pitch at all, go is only the throttle.
export type Drive={go:number;steer:number;boost:boolean;hop:boolean;pitch?:number;yaw?:number;power?:number;throttle?:number};
// What a plane remembers: its throttle, how fast it rolls and pitches, how far into a stall it is, how much of it hangs below the floats, and a moment to find its feet.
export type Wing={throttle:number;p:number;q:number;stall:number;low:number;right:number;run?:boolean};
export type Body={model:string;x:number;y:number;z:number;vx:number;vy:number;vz:number;yaw:number;spin:number;pitch:number;roll:number;ground:boolean;wet:boolean;drift:number;charge:number;turbo:number;paid:number;wheel:number;air:number;crash:number;held:boolean;hopped:boolean;nx:number;nz:number;touch:number;sunk:number;slip?:{x:number;z:number};walls?:number[][];wing?:Wing};
export const body=(model:string,x:number,y:number,z:number,yaw:number):Body=>({model,x,y,z,yaw,vx:0,vy:0,vz:0,spin:0,pitch:0,roll:0,ground:true,wet:false,drift:0,charge:0,turbo:0,paid:0,wheel:0,air:0,crash:0,held:false,hopped:false,nx:0,nz:0,touch:0,sunk:0});
export const speed=(b:Body)=>Math.hypot(b.vx,b.vz);
export const wheels=(s:Spec)=>s.kind==="car"||s.kind==="bike";
const gravity=22,afloat=-.35,paddle=21,edge=14,press:number[][]=[];

// The sea as a hull at speed feels it: two long swells that cross. Flat in the harbour and along the sand, and bigger further out.
// The troughs are cut short, because the water on the screen has none and nobody should be driving under it.
export function swell(x:number,z:number){const out=clamp((-16-shore(x,z))/70);return out&&out*Math.max(-.1,.33*Math.sin(x*.17+z*.11)+.3*Math.sin(z*.16-x*.07+1.3))}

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
  const s=specs[b.model];b.crash=b.paid=0;b.hopped=false;
  if(b.sunk){
    // Glug.
    const k=Math.exp(-2.6*dt);b.sunk+=dt;b.vx*=k;b.vz*=k;b.x+=b.vx*dt;b.z+=b.vz*dt;
    const c=world.hit(b.x,b.z,s.r,b.y,s.tall,.3);if(c){b.x+=c.nx*c.depth;b.z+=c.nz*c.depth;const into=Math.min(0,b.vx*c.nx+b.vz*c.nz);b.vx-=c.nx*into;b.vz-=c.nz*into}
    b.y=Math.max(world.floor(b.x,b.z,b.y,.3),b.y-(b.sunk<.4?.3:2.2)*dt);b.pitch+=(.55-b.pitch)*Math.min(1,dt*1.6);b.ground=false;return;
  }
  const from={x:b.x,y:b.y,z:b.z,yaw:b.yaw};let deep=wedged(b,world,s),{x,y,z,yaw}=b;if(b.ground)b.slip=undefined;
  if(s.kind==="plane")soar(b,s,world,input,dt);else steer(b,s,input,dt);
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
  if(!Number.isFinite(b.x+b.y+b.z+b.yaw+b.vx+b.vy+b.vz))Object.assign(b,from,{vx:0,vy:0,vz:0,spin:0,pitch:0,roll:0});
}
// Which way its left wing, its roof and its nose point.
export function axes({yaw,pitch,roll}:{yaw:number;pitch:number;roll:number}):Axes{
  const a=Math.sin(yaw),b=Math.cos(yaw),c=Math.sin(pitch),d=Math.cos(pitch),e=Math.sin(roll),f=Math.cos(roll);
  return [[f*b+e*c*a,e*d,e*c*b-f*a],[f*c*a-e*b,f*d,e*a+f*c*b],[a*d,-c,b*d]];
}
export type Axes=[number[],number[],number[]];
export const dot=(a:number[],b:number[])=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// Turns one axis towards another. Three of these in a row are a whole attitude, with no direction it cannot point.
export const swing=(a:number[],b:number[],by:number)=>{const s=Math.sin(by),c=Math.cos(by);for(let i=0;i<3;i++){const n=a[i];a[i]=n*c+b[i]*s;b[i]=b[i]*c-n*s}};
// Back to the three angles everything else reads. Straight up or down it keeps the heading it had.
export function face(b:{yaw:number;pitch:number;roll:number},[l,u,f]:Axes){
  if(Math.hypot(f[0],f[2])>1e-5)b.yaw=Math.atan2(f[0],f[2]);const s=Math.sin(b.yaw),c=Math.cos(b.yaw);
  b.pitch=-Math.asin(clamp(f[1],-1,1));b.roll=Math.atan2(u[2]*s-u[0]*c,l[0]*c-l[2]*s);
}
// A plane goes where its wings and its propeller take it. Nothing levels it, nothing turns it and nothing holds its height.
function soar(b:Body,s:Spec,world:World,input:Drive,dt:number){
  const on=b.ground,{go}=input,clear=b.y-Math.max(0,world.floor(b.x,b.z,b.y,.75)),w=b.wing??={throttle:clear>3?.8:0,p:0,q:0,stall:0,low:0,right:0},power=input.power??+input.boost,side=input.yaw??0;let pull=input.pitch??0;
  // Forward was the throttle on the run. Held on into the air it is still that, until it has been let go of once.
  // A thumb that slides from up to down has let go too. Two keys held at once have not.
  if(on&&go>0)w.run=true;else if(go<0||!go&&pull<=0)w.run=false;if(w.run)pull=Math.max(0,pull);
  const e=axes(b),[l,u,f]=e,fly=[b.vx,b.vy,b.vz],ease=(k:number)=>Math.min(1,k*dt);
  const v=Math.hypot(...fly),air=clamp((680-b.y)/200);let fore=dot(fly,f);
  b.touch=Math.max(0,b.touch-dt);w.right=Math.max(0,w.right-dt);b.held=input.hop;
  // The throttle stays where it is put. On the ground, forward opens it and back closes it.
  w.throttle=clamp(input.throttle??w.throttle+(power*.8+(go>0&&(on||input.pitch===undefined)?go*.9:on&&power<=0&&v<6?go*2.4:0))*dt);
  // A banked wing pulls its own nose round, as any trimmed wing does. Pulling back is what makes it a turn.
  const lean=on?0:l[1]*clamp(u[1]*3)*10/Math.max(v,20)*(1-w.stall);
  // The faster the air, the harder the tail bites. A stall takes most of that away and lets the nose fall towards the way it is going.
  const bite=clamp((fore-6)/28+w.throttle*.15)*(1-w.stall*.45)*(w.right?.4:1),to=v>1?1/v:0,slip=-dot(fly,l)*to,sink=dot(fly,u)*to;
  if(on){
    w.p=0;const turn=(clamp(side-input.steer,-1,1))*s.turn*clamp(fore/7,-1)*(1-.6*clamp(fore/50));b.spin+=(-turn-b.spin)*ease(9);
  }else{w.p+=(-input.steer*4.6*bite-w.p)*ease(12);b.spin+=(-side*.8*bite-lean-slip*(2.2*bite+1.6*w.stall)-b.spin)*ease(8)}
  w.q+=(pull*(pull>0?1.75:1.35)*bite*(on?.6:1)+lean*l[1]/Math.max(u[1],.5)+w.stall*(2.4*sink-.4)-w.q)*ease(10);
  swing(l,u,w.p*dt);swing(f,u,w.q*dt);swing(l,f,-b.spin*dt);face(b,e);
  if(on){
    // Floats and wheels stand on what is under them, nose up at most a hand's width.
    const reach=2.4,sx=Math.sin(b.yaw)*reach,sz=Math.cos(b.yaw)*reach,at=(k:number)=>Math.max(0,world.floor(b.x+sx*k,b.z+sz*k,b.y,1.1)),flat=-Math.atan2(clamp(at(1)-at(-1),-4,4),reach*2);
    b.pitch+=(clamp(b.pitch,flat-.24,flat)-b.pitch)*ease(14);if(pull<=0)b.pitch+=(flat-b.pitch)*ease(3);b.roll-=b.roll*ease(9);
  }else if(w.right){b.roll-=b.roll*ease(5);b.pitch-=(b.pitch+.05)*ease(5)}
  const [a,o,n]=axes(b);fore=dot(fly,n);const up=dot(fly,o),wide=dot(fly,a),flow=Math.atan2(-up,fore||.01),deep=on||v<1?0:Math.max(clamp((Math.abs(flow)-.34)/.2),clamp((13-v)/6));
  w.stall+=(deep-w.stall)*ease(8);
  // Lift stands across the airflow, and what it costs grows with how hard it works. Close to the water the air has nowhere to go and carries.
  const thick=.16*air*v*v,lift=clamp(thick*Math.sin(2*flow+.06)/2*(1-.55*w.stall),-60,80),drag=Math.min((.0031*v*v+.5*Math.abs(lift*Math.sin(flow))+.6*thick*Math.sin(flow)**2*w.stall)*to,1/dt),push=w.throttle*s.accel*air,c=Math.cos(flow),d=Math.sin(flow),part=.055*air*v*wide,by=[0,1,2].map(i=>(lift*(o[i]*c+n[i]*d)+push*n[i]-part*a[i]-drag*fly[i])*dt);
  const float=clear<5&&v>14?clamp((v-14)/24)*Math.max(0,o[1])*(1-clear/5)**2*9:0;
  b.vx+=by[0];b.vz+=by[2];b.vy+=by[1]+(float-12-Math.max(0,b.y-600)*.15)*dt;
  if(on){
    const sx=Math.sin(b.yaw),sz=Math.cos(b.yaw);const q=(b.vx*sz-b.vz*sx)*Math.exp(-(world.water(b.x,b.z)?s.slide:s.grip)*dt);let r=b.vx*sx+b.vz*sz;
    // Back brakes it once it is slow, and then taxis it backwards.
    const stop=go<0&&(v<14||pull<=0)||power<0&&!w.throttle;if(stop)r+=r>.5||go>=0?-Math.min(Math.max(r,0),s.brake*.7*dt):Math.max(go*4*dt,-6-r);
    r-=r*(w.throttle?.03:.35)*dt;if(!w.throttle&&go>=0&&Math.abs(r)<.3)r=0;
    b.vx=sx*r+sz*q;b.vz=sz*r-sx*q;
  }
  // The wind off the open sea turns whoever flies too far out.
  const ex=clamp((Math.abs(b.x-60)-470)/96)*Math.sign(b.x-60),ez=clamp((Math.abs(b.z)-510)/96)*Math.sign(b.z);
  if(b.vx*ex+b.vz*ez>0){const t=Math.hypot(ex,ez)*2.4*dt*(b.vz*ex-b.vx*ez>0?-1:1),sn=Math.sin(t),cs=Math.cos(t),x=b.vx;b.yaw+=t;b.vx=x*cs+b.vz*sn;b.vz=b.vz*cs-x*sn}
  w.low=Math.max(5*Math.abs(a[1])-.2*o[1],1.5*o[1]+(n[1]<0?-2.7:2)*n[1],-3.4*n[1],-1.1*o[1])-1.5;
}
function steer(b:Body,s:Spec,input:Drive,dt:number){
  const fx=Math.sin(b.yaw),fz=Math.cos(b.yaw),boat=s.kind==="boat";
  let f=b.vx*fx+b.vz*fz,l=b.vx*fz-b.vz*fx;
  b.turbo=Math.max(0,b.turbo-dt);b.touch=Math.max(0,b.touch-dt);
  const tap=input.hop&&!b.held;b.held=input.hop;
  const best=b.wet?Math.min(s.top,paddle):s.top,top=best*(input.boost?s.boost:1)*(b.turbo>0?1.16:1),pace=clamp(Math.abs(f)/s.top);
  if(b.ground){
    const go=input.go,push=s.accel*(input.boost?1.5:1)*(b.turbo>0?1.9:1)*(boat?pace<.3?.75:1.3:1);
    if(go>0)f+=f<0?s.brake*go*dt:f<top?Math.min(top-f,push*go*(1-(f/top)**2*.86)*dt):0;
    else if(go<0)f+=f>.5?Math.max(go*s.brake*dt,-f):Math.max(go*s.accel*.7*dt,-s.top*.26-f);
    // Coasting and overspeed both bleed away.
    const drag=go===0?.55:f>top?b.wet?1.5:.8:.02+.53*clamp((f/top-Math.abs(go)/.75)*4);f-=f*Math.min(1,drag*dt);
    if(go===0&&Math.abs(f)<.4)f=0;
    // Holding E through a bend slides, and a long slide pays out as a boost.
    const loose=input.hop&&!boat&&!b.wet&&f>9&&(Math.abs(input.steer)>.15||b.drift>.4),stunt=s.kind==="bike"&&input.hop&&!loose&&f>5;
    if(loose||stunt)b.charge=Math.min(1,b.charge+dt*(stunt?.55:.35+.45*Math.abs(input.steer)));
    else if(b.charge){if(b.charge>.3&&!b.wet){b.paid=b.charge;b.turbo=.45+b.charge*1.15;f+=s.top*.07*b.charge}b.charge=0}
    b.drift+=((loose||Math.abs(l)>7?1:0)-b.drift)*Math.min(1,dt*(loose?9:4));
    b.wheel+=((s.kind==="bike"&&!loose&&input.go>0&&(stunt||b.turbo>0||input.boost&&f>2&&f<top*.42)?1:0)-b.wheel)*Math.min(1,dt*6);
    const pull=Math.hypot(f,l);l*=Math.exp(-(b.wet?1.4:mix(s.grip,s.slide,b.drift))*dt);
    // What the tyres win back from a slide goes into the new heading.
    if(b.drift>.3&&f>0&&!boat)f=mix(f,Math.sqrt(Math.max(0,pull*pull-l*l)),.9*b.drift);
    const bite=clamp(Math.abs(f)/7)*(f<0?-1:1)*(1-pace*.62),turn=input.steer*s.turn*bite*(1+b.drift*.42);
    b.spin+=(turn-b.spin)*Math.min(1,dt*(boat?4:11));
    if(tap){b.vy=Math.max(b.vy,0)+s.hop;b.ground=false;b.hopped=true}
  }else{
    // In the air the wheel still nudges.
    b.wheel*=1-Math.min(1,dt*3);
    b.spin+=(input.steer*1.7-b.spin)*Math.min(1,dt*4);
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
    if(h){bounce(b,h.nx,h.nz,h.depth);press.push([h.nx,h.nz,.05]);any=true}
  }if(!any)break}
  // Wing tips feel a wall too.
  if(plane&&!was){const [l]=axes(b);for(const k of [-4.4,4.4]){const h=world.hit(b.x+l[0]*k,b.z+l[2]*k,.5,b.y+1.2+l[1]*k,.6,0);if(h)bounce(b,h.nx,h.nz,Math.min(h.depth,.2))}}
  // Boats stop at the sand and the map has an edge.
  const d=shore(b.x,b.z);
  if(boat&&d>-1.5){
    const e=.5,nx=shore(b.x-e,b.z)-shore(b.x+e,b.z),nz=shore(b.x,b.z-e)-shore(b.x,b.z+e),n=Math.hypot(nx,nz)||1;
    bounce(b,nx/n,nz/n,Math.min(d+1.5,.4),.15);
  }
  const ex=clamp(b.x,west+edge,easternmost-edge),ez=clamp(b.z,north+edge,southern-edge);if(ex!==b.x){b.x=ex;b.vx=0}if(ez!==b.z){b.z=ez;b.vz=0}
  const cliff=boat?undefined:bank(world,b.x,b.z,b.y);
  if(cliff){const into=-(b.vx*cliff.nx+b.vz*cliff.nz);if(into>0)bounce(b,cliff.nx,cliff.nz,into*dt,.1);b.vx+=cliff.nx*16*dt;b.vz+=cliff.nz*16*dt}
  const v=Math.hypot(b.vx,b.vz),solid=world.floor(b.x,b.z,b.y,.75),sea=boat?swell(b.x,b.z)*clamp((v-7)/15):plane?0:afloat,floor=Math.max(sea,solid);
  if(!plane)b.vy-=gravity*(input.hop&&!was&&b.air>.12&&b.vy<9?.6:1)*dt;
  const y=b.y,w=b.wing;b.y+=b.vy*dt;
  // A wing tip, a nose or the whole belly slaps down. It bounces softly, and finds its feet if it came in badly.
  if(plane&&w&&!was){
    const deep=floor+(w.low>.9?w.low:0)-b.y,hard=-b.vy;
    if(deep>=0&&(w.low>.9||hard>7)){
      b.y=Math.max(b.y,floor);b.vy=Math.max(b.vy,Math.min(8,hard*.32+deep*2.4+.8));if(hard>3||w.low>2.6)w.right=.8;
      if(hard>7){b.crash=Math.max(b.crash,clamp((hard-6)/50));const k=1-Math.min(.35,hard*.01);b.vx*=k;b.vz*=k}
      b.air+=dt;return;
    }
  }
  // Wheels follow a slope down, and leave the ground at a real edge.
  if(b.y<=floor||was&&!plane&&b.y-floor<.05+v*dt*(boat&&solid<sea?.12:.42)&&b.vy<=1.5){
    let climb=0;
    if(was&&floor<=y)climb=Math.max((floor-y)/dt,-v);
    // A hull runs up the face of a swell, and off the top of it when it is quick.
    else if(boat&&solid<sea){if(was)climb=Math.min(8,(floor-y)/dt);else{const k=1-clamp(-b.vy*.006,0,.07);b.vx*=k;b.vz*=k}}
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
  if(!plane)tilt(b,s,world,v,dt);
}
function tilt(b:Body,s:Spec,world:World,v:number,dt:number){
  const boat=s.kind==="boat",reach=s.spots[s.spots.length-1]||1,sx=Math.sin(b.yaw)*reach,sz=Math.cos(b.yaw)*reach,pace=clamp(v/s.top);
  let pitch:number;
  // A hull lifts its nose to climb onto the plane, then settles flat on top.
  if(b.ground&&(boat||b.wet))pitch=-(pace<.3?pace*.9:mix(.27,.07,clamp((pace-.3)*2.2)))-(boat?Math.atan2(b.vy,Math.max(v,9)):0);
  else if(b.ground){const a=world.floor(b.x+sx,b.z+sz,b.y,1.1),c=world.floor(b.x-sx,b.z-sz,b.y,1.1);pitch=-Math.atan2(clamp(a-c,-reach*2,reach*2),reach*2)-b.wheel*.62}
  else pitch=-Math.atan2(b.vy,Math.max(v,12))*.8;
  b.pitch+=(pitch-b.pitch)*Math.min(1,dt*(b.ground?boat?9:16:4));
  const lean=s.kind==="bike"?clamp(-b.spin*clamp(v/22)*.42,-.75,.75):boat?-b.spin*pace*.3:b.spin*pace*.06;
  b.roll+=(lean-b.roll)*Math.min(1,dt*9);
}
export function bounce(b:Body,nx:number,nz:number,depth:number,give=.28){
  b.x+=nx*(depth+.002);b.z+=nz*(depth+.002);b.nx=nx;b.nz=nz;b.touch=.25;
  const into=b.vx*nx+b.vz*nz;if(into>=0)return;
  // A gentle press just rests there. Only a real hit springs back.
  const hard=-into,back=hard<3?0:give;b.vx-=nx*into*(1+back);b.vz-=nz*into*(1+back);
  // A graze slides along the wall. A square hit costs the speed. Neither one ever turns the wheel for you.
  const rub=1-Math.min(.5,Math.max(0,hard-2)*.008);b.vx*=rub;b.vz*=rub;
  if(hard>4)b.crash=Math.max(b.crash,clamp((hard-4)/34));
}
