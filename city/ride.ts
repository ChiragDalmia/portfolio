import { clamp,mix } from "./spatial.ts";
import { easternmost,north,shore,southern,west } from "./land.ts";
import type { World } from "./world.ts";

// Speeds in metres a second. Accel is the shove from a standstill in metres a second every second, and thrust() is what is left of it further up. Brake is the most it slows down in a second on a dry road. Grip is how fast a slide dies, turn is radians a second, hop is the kick of the E key.
export type Spec={kind:"car"|"bike"|"boat"|"plane";top:number;boost:number;accel:number;brake:number;grip:number;slide:number;turn:number;mass:number;hop:number;r:number;spots:number[];tall:number};
const car=(top:number,accel:number,brake:number,grip:number,slide:number,turn:number,mass:number,hop:number,half=1.35,r=.98,tall=1.4):Spec=>({kind:"car",top,boost:1.22,accel,brake,grip,slide,turn,mass,hop,r,spots:[-half,0,half],tall});
const bike=(top:number,accel:number,brake:number,grip:number,slide:number,turn:number,mass:number,hop:number):Spec=>({kind:"bike",top,boost:1.25,accel,brake,grip,slide,turn,mass,hop,r:.42,spots:[-.6,.6],tall:1.7});
const boat=(top:number,accel:number,grip:number,turn:number,mass:number,hop:number,half:number,r:number):Spec=>({kind:"boat",top,boost:1.25,accel,brake:14,grip,slide:.6,turn,mass,hop,r,spots:[-half,0,half],tall:2});
export const specs:Record<string,Spec>={
  comet:car(66,9.1,12.2,8.5,1.7,2.6,1.1,4),gold:car(72,9.3,12.6,9.5,1.9,2.7,1.2,4),racer:car(80,9.6,12.9,13,2.6,2.8,.7,2.6,1.6,1),
  coupe:car(56,8.2,11.2,7,1.5,2.5,1.1,4),convertible:car(50,7.6,10.3,6.2,1.2,2.5,1,4),sedan:car(46,7,8.8,6.5,1.5,2.2,1.3,3.4),taxi:car(46,7.4,8.8,5.8,1.1,2.5,1.3,4.2),
  hatch:car(43,7,9.3,8,1.7,2.8,.9,4.6),wagon:car(43,6.6,8.4,5.6,1.2,2.1,1.5,3,1.6),pickup:car(45,7,8,4.4,.9,2.3,1.8,4.8,1.6,1.05,1.9),van:car(38,5.8,7.4,5,1.2,1.9,2.2,2.8,2,1.1,2.4),
  camper:car(34,5,6.7,4.4,1,1.8,2.6,2.4,2.2,1.2,2.8),bus:car(29,3.7,5.2,5.4,1.2,1.5,6,2,4,1.28,3),cart:car(11,5.6,6,5,1.7,3,.5,4,.7,.78),buggy:car(46,8.5,8.6,4.4,.8,2.9,.7,7,1,.95,1.6),
  moto:bike(60,9.5,10.6,8,1.8,2.9,.22,6.4),bmx:bike(13,8,6,10,2.4,3.5,.1,8.2),
  launch:boat(21,8,1.9,1.8,1.2,3.6,1.6,1.1),jetski:boat(23,11,2.8,2.6,.4,6.4,.8,.62),tug:boat(10,3.5,1.6,1.1,5,1.4,2.3,1.6),
  plane:{kind:"plane",top:62,boost:1,accel:12,brake:16,grip:6,slide:1.6,turn:1.1,mass:1,hop:0,r:1.1,spots:[-2.4,0,2.4],tall:2.6},
};
// A plane also hears its rudder and its throttle: power moves it, throttle sets it. Pitch is nose up. With no pitch at all, go is only the throttle.
export type Drive={go:number;steer:number;boost:boolean;hop:boolean;pitch?:number;yaw?:number;power?:number;throttle?:number};
// What a plane remembers: its throttle, how fast it rolls and pitches, how far into a stall it is, how much of it hangs below the floats, a moment to find its feet, whether it is going over the top, whether it is a wreck, which wing that broke, 1 for the left one, and how long it has lain in the sea.
export type Wing={throttle:number;p:number;q:number;stall:number;low:number;right:number;run?:boolean;loop?:number;dead?:boolean;lost?:number;soak?:number;warn?:number};
// What a car stands on: how far before and behind its middle the axles are, how high its weight sits, how much of the drive goes to the back, and its gears.
type Chassis=[front:number,back:number,high:number,pull:number,gears:number];
const usual:Chassis=[1.44,1.42,.5,1,5],chassis:Record<string,Chassis>={comet:[1.4,1.36,.38,1,6],gold:[1.4,1.36,.38,.7,6],racer:[1.75,1.7,.3,1,6],coupe:[1.42,1.42,.46,1,6],convertible:[1.38,1.38,.48,1,4],taxi:[1.46,1.46,.56,1,4],hatch:[1.27,1.25,.52,0,5],wagon:[1.55,1.47,.58,1,4],
  pickup:[1.63,1.52,.72,1,5],van:[1.8,1.62,.82,0,5],camper:[1.88,1.88,.95,1,4],bus:[2.75,2.65,1,1,4],cart:[.82,.82,.45,1,1],buggy:[1.2,1.15,.5,1,4]};
// How a body sits on its springs. The arches leave a wheel a hand's breadth, so the nose dips about six centimetres, the tail lifts four, and past that the springs only get harder.
export function poise(model:string,heave:number,dive:number,sway:number):[heave:number,dive:number,sway:number]{
  const [front,back,high]=chassis[model]??usual,half=specs[model].r*.8,most=.11/(front+back),roll=.045+.04*Math.min(1,high);
  dive=most*Math.tanh(dive/most);sway=roll*Math.tanh(sway/roll);heave+=(back-front)*dive/2-Math.abs(dive)*(front+back)*.08;
  const worst=Math.abs(heave)+Math.max(front,back)*Math.abs(dive)+half*Math.abs(sway),k=worst?.075*Math.tanh(worst/.075)/worst:1;return [heave*k,dive*k,sway*(k+1)/2];
}
export type Ground="asphalt"|"pavement"|"grass"|"sand"|"wood"|"water";
// How hard rubber holds on to each kind of ground, and how much of the speed it eats.
const hold:Record<Ground,[grip:number,drag:number]>={asphalt:[1,0],pavement:[.96,0],wood:[.86,0],grass:[.66,.06],sand:[.6,.12],water:[.4,0]};
// Where metal has been pushed in: how far to the left, up and ahead of the middle, and how deep.
export type Dent=[x:number,y:number,z:number,deep:number];
// down: a bike that lies on its side, and on which. stop: whether a foot is on the brake.
export type Body={dents?:Dent[];stop?:boolean;model:string;x:number;y:number;z:number;vx:number;vy:number;vz:number;yaw:number;spin:number;pitch:number;roll:number;ground:boolean;wet:boolean;drift:number;wheel:number;air:number;crash:number;held:boolean;hopped:boolean;nx:number;nz:number;touch:number;sunk:number;rpm:number;gear:number;load:number;slip:number;surface:Ground;push:number;shift:number;seen?:number[];knock?:number;round?:number;ease?:{x:number;z:number;turns?:number;at?:[number,number]};down?:number;walls?:number[][];wing?:Wing;bow?:number};
export const body=(model:string,x:number,y:number,z:number,yaw:number):Body=>({model,x,y,z,yaw,vx:0,vy:0,vz:0,spin:0,pitch:0,roll:0,ground:true,wet:false,drift:0,wheel:0,air:0,crash:0,held:false,hopped:false,nx:0,nz:0,touch:0,sunk:0,rpm:0,gear:1,load:0,slip:0,surface:"asphalt",push:0,shift:0});
export const speed=(b:Body)=>Math.hypot(b.vx,b.vz);
// The middle of what is in the way. A bike on its side takes up the ground beside its wheels.
export const middle=(b:Body)=>b.down?{x:b.x-Math.cos(b.yaw)*b.down*.48,z:b.z+Math.sin(b.yaw)*b.down*.48}:b;
export const wheels=(s:Spec)=>s.kind==="car"||s.kind==="bike";
// What rolling takes off its speed in a second with no foot on anything.
const rolling=(f:number)=>.7+.085*Math.abs(f);
const gravity=16,afloat=-.35,paddle=21,edge=14,press:number[][]=[];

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
  const s=specs[b.model];b.crash=0;b.hopped=false;
  if(b.sunk){
    // Glug.
    const k=Math.exp(-2.6*dt);b.sunk+=dt;b.vx*=k;b.vz*=k;b.x+=b.vx*dt;b.z+=b.vz*dt;
    const c=world.hit(b.x,b.z,s.r,b.y,s.tall,.3);if(c){b.x+=c.nx*c.depth;b.z+=c.nz*c.depth;const into=Math.min(0,b.vx*c.nx+b.vz*c.nz);b.vx-=c.nx*into;b.vz-=c.nz*into}
    b.y=Math.max(world.floor(b.x,b.z,b.y,.3),b.y-(b.sunk<.4?.3:b.wing?.7:2.2)*dt);b.pitch+=(.55-b.pitch)*Math.min(1,dt*1.6);b.ground=false;return;
  }
  const from={x:b.x,y:b.y,z:b.z,yaw:b.yaw};let deep=wedged(b,world,s),{x,y,z,yaw}=b;if(b.ground&&!(b.ease?.at&&Math.hypot(b.x-b.ease.at[0],b.z-b.ease.at[1])<1))b.ease=undefined;if(!b.touch)b.round=0;if(b.knock){const k=b.knock*Math.min(1,dt*10);b.yaw+=k;b.knock=Math.abs(b.knock)<.004?0:b.knock-k}
  if(s.kind==="plane")soar(b,s,world,input,dt);else if(s.kind==="car"&&!b.wet)roll(b,s,world,input,dt);else steer(b,s,world,input,dt);
  const rush=Math.hypot(b.vx,b.vz),n=Math.max(1,Math.ceil(Math.hypot(b.vx,b.vy,b.vz)*dt/Math.min(.4,s.r*.7)));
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
      if(drop){const c=world.hit(b.x,b.z,s.r,y-.35,s.tall,.75);let mx=(c?.nx??b.nx)*7*dt,mz=(c?.nz??b.nz)*7*dt;if(b.ease&&b.ease.x*mx+b.ease.z*mz<0){mx*=-1;mz*=-1}
        // With no room on either side it rests there, instead of being passed from one wall to the other.
        let turns=b.ease?.turns??0;const at=turns>2?b.ease?.at??[b.x,b.z] as [number,number]:undefined;if(at){b.ground=true;b.vy=0}else if(!shove(b,world,mx,mz)&&shove(b,world,-mx,-mz)){mx*=-1;mz*=-1;turns++}b.ease={x:mx,z:mz,turns,at};b.vy=Math.max(b.vy,-1);b.y=Math.max(b.y,world.floor(b.x,b.z,b.y,.75));now=wedged(b,world,s)}
      deep=now;break;
    }
    deep=now;({x,y,z,yaw}=b);
  }
  if(s.kind==="plane"&&!b.ground){const [gx,gz]=gale(b.x,b.z);if(gx||gz){({x,z}=b);b.x+=gx*dt;b.z+=gz*dt;if(wedged(b,world,s)>deep+.02){b.x=x;b.z=z}}}
  // Whatever takes that much speed off a plane at once has ended the flight. Only a slap on the belly may, and that sets it right.
  if(s.kind==="plane"&&!b.ground&&b.wing!.right<.8&&rush-Math.hypot(b.vx,b.vz)>14)wreck(b);
  // Nothing balances on a ledge. An end with no ground under it slides that way.
  if(b.ground&&input.go&&s.kind!=="boat"&&!b.wet&&Math.hypot(b.vx,b.vz)<5){
    const reach=s.spots[s.spots.length-1]+.3,f=world.floor(b.x,b.z,b.y,.4);let px=0,pz=0;
    for(const [a,r] of [[0,reach],[Math.PI,reach],[Math.PI/2,s.r],[-Math.PI/2,s.r]]){const dx=Math.sin(b.yaw+a),dz=Math.cos(b.yaw+a);if(world.floor(b.x+dx*r,b.z+dz*r,b.y,.4)<f-.7){px+=dx;pz+=dz}}
    // Never harder than its own wheels can pull it back.
    const sin=Math.sin(b.yaw),cos=Math.cos(b.yaw),on=(px*sin+pz*cos)*s.accel*.5,by=(px*cos-pz*sin)*24;b.vx+=(sin*on+cos*by)*dt;b.vz+=(cos*on-sin*by)*dt;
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
// Out where the map ends a wind blows back to land, harder the farther out, and in the end harder than anything flies. It carries a plane along and never turns it.
export function gale(x:number,z:number):[number,number,number]{const e=clamp((Math.abs(x-60)-470)/96)*Math.sign(x-60),n=clamp((Math.abs(z)-510)/96)*Math.sign(z),k=Math.hypot(e,n);return [-e*k*160,-n*k*160,k]}
// A plane goes where its wings and its propeller take it. Nothing levels it, nothing turns it and nothing holds its height.
function soar(b:Body,s:Spec,world:World,input:Drive,dt:number){
  const on=b.ground,{go}=input,clear=b.y-Math.max(0,world.floor(b.x,b.z,b.y,.75)),w=b.wing??={throttle:clear>3?.8:0,p:0,q:0,stall:0,low:0,right:0},power=input.power??+input.boost,side=input.yaw??0;let pull=input.pitch??0,{steer:hand}=input;
  // Forward was the throttle on the run. Held on into the air it is still that, until it has been let go of once.
  // A thumb that slides from up to down has let go too. Two keys held at once have not.
  if(on&&go>0)w.run=true;else if(go<0||!go&&pull<=0)w.run=false;if(w.run)pull=Math.max(0,pull);
  const e=axes(b),[l,u,f]=e,fly=[b.vx,b.vy,b.vz],ease=(k:number)=>Math.min(1,k*dt);
  const v=Math.hypot(...fly),air=clamp((680-b.y)/200);let fore=dot(fly,f);
  b.touch=Math.max(0,b.touch-dt);w.right=Math.max(0,w.right-dt);b.held=input.hop;
  // The throttle stays where it is put. On the ground, forward opens it and back closes it.
  // A wreck has no engine and nothing that steers. All it does is come down.
  if(w.dead){w.throttle=pull=hand=0}else w.throttle=clamp(input.throttle??w.throttle+(power*.8+(go>0&&(on||input.pitch===undefined)?go*.9:on&&power<=0&&v<6?go*2.4:0))*dt);
  // A banked wing pulls its own nose round, as any trimmed wing does. Pulling back is what makes it a turn.
  const lean=on?0:l[1]*clamp(u[1]*3)*10/Math.max(v,20)*(1-w.stall);
  // The faster the air, the harder the tail bites. A stall takes most of that away and lets the nose fall towards the way it is going.
  const bite=clamp((fore-6)/28+w.throttle*.15)*(1-w.stall*.45)*(w.right?.4:1)*(w.dead?.1:1),to=v>1?1/v:0,slip=-dot(fly,l)*to,sink=dot(fly,u)*to;
  // Half a stick banks it for a turn and holds it there. All of the stick rolls it right round. With power on and let go of, it comes up out of anything steeper by itself.
  const bank=Math.abs(b.roll),part=Math.abs(hand),held=part<.8&&-hand*b.roll>0&&bank<(part>.4?2:1.4),tip=held?1-clamp((bank-.7)/.25):1,back=held?Math.sign(b.roll)*Math.max(0,bank-(pull<.5?1.15:1.5))*2.4:!part&&pull<.5&&!w.loop&&w.throttle>.3?Math.sign(b.roll)*Math.max(0,bank-.8)*1.3:0;
  if(on){
    w.p=0;const turn=(clamp(side-hand,-1,1))*s.turn*clamp(fore/7,-1)*(1-.6*clamp(fore/50));b.spin+=(-turn-b.spin)*ease(9);
  }else{w.p+=((-hand*4.6*tip-back)*bite-w.p)*ease(12);b.spin+=(-side*.8*bite-lean-slip*(2.2*bite+1.6*w.stall)-b.spin)*ease(8)}
  // A hand that pulls back wants up, not round: the nose stops at the climb this throttle can keep, or a little steeper with speed to spare. Only out of a real dive does a hard pull go over the top.
  const nose=-b.pitch;if(pull<.5||w.loop===2&&Math.cos(b.roll)>0&&nose>-.2)w.loop=0;else if(w.loop&&Math.cos(b.roll)<0)w.loop=2;if(!w.loop&&pull>.8&&nose<-.35&&v>s.top)w.loop=1;
  const over=nose-Math.asin(clamp(w.throttle-.38+clamp((v-30)/30)*.5,.42,.62)),cap=pull>0&&!on&&!w.loop?Math.max(0,Math.cos(b.roll)):0;pull*=(1-cap*clamp(over/.16+1))*(1-w.stall*.92);
  // With power on and no hand on it, a turn keeps its height.
  const trim=!input.pitch&&!on&&w.throttle>.5&&v>28&&Math.abs(nose)<.3&&Math.abs(l[1])>.2&&u[1]>.4?clamp(-b.vy*.05,-.3,.3):0;
  w.q+=(trim-cap*Math.max(0,over)*1.6*bite+pull*(pull>0?1.75:1.35)*bite*(on?.6:1)+lean*l[1]/Math.max(u[1],.5)+w.stall*(2.4*sink-.4-1.5*clamp(nose*2+1.1))-w.q)*ease(10);
  swing(l,u,w.p*dt);swing(f,u,w.q*dt);swing(l,f,-b.spin*dt);face(b,e);
  if(on){
    // Floats and wheels stand on what is under them, nose up at most a hand's width.
    const reach=2.4,sx=Math.sin(b.yaw)*reach,sz=Math.cos(b.yaw)*reach,at=(k:number)=>Math.max(0,world.floor(b.x+sx*k,b.z+sz*k,b.y,1.1)),flat=-Math.atan2(clamp(at(1)-at(-1),-4,4),reach*2);
    b.pitch+=(clamp(b.pitch,flat-.24,flat)-b.pitch)*ease(14);if(pull<=0)b.pitch+=(flat+(w.dead?.1:0)-b.pitch)*ease(3);b.roll+=((w.dead?-.22*(w.lost??1):0)-b.roll)*ease(w.dead?4:9);
    // A float with a hole in it fills, and then it goes down by the nose.
    if(w.dead&&b.y<.3&&world.water(b.x,b.z)){w.soak=(w.soak??0)+dt;const k=clamp(w.soak/2.4);b.pitch+=(.1+.3*k-b.pitch)*ease(6);b.roll-=.2*k*(w.lost??1)*ease(6);if(w.soak>2.4)b.sunk=dt}
  }else if(w.right){b.roll-=b.roll*ease(5);b.pitch-=(b.pitch+.05)*ease(5)}
  const [a,o,n]=axes(b);fore=dot(fly,n);const up=dot(fly,o),wide=dot(fly,a),flow=Math.atan2(-up,fore||.01),deep=on||v<1?0:Math.max(clamp((Math.abs(flow)-.34)/.2),clamp((19-v)/5)*clamp((clear-1)/4));
  // It lets go all at once and takes a moment of real speed to come back. Before that it shakes.
  w.stall+=(deep-w.stall)*ease(deep>w.stall||nose<-.4?8:1.4);w.warn=on||w.dead?0:clamp((25-v)/5)*clamp((clear-1)/4);
  // Lift stands across the airflow, and what it costs grows with how hard it works. Close to the water the air has nowhere to go and carries.
  const thick=.16*air*v*v,lift=clamp(thick*Math.sin(2*flow+.06)/2*(1-.55*w.stall)*(w.dead?.2:1),-60,80),drag=Math.min((.0031*v*v+.5*Math.abs(lift*Math.sin(flow))+.6*thick*Math.sin(flow)**2*w.stall)*to,1/dt),push=w.throttle*s.accel*air,c=Math.cos(flow),d=Math.sin(flow),skid=.055*air*v*wide,by=[0,1,2].map(i=>(lift*(o[i]*c+n[i]*d)+push*n[i]-skid*a[i]-drag*fly[i])*dt);
  const float=clear<5&&v>14?clamp((v-14)/24)*Math.max(0,o[1])*(1-clear/5)**2*9:0;
  b.vx+=by[0];b.vz+=by[2];b.vy+=by[1]+(float-(w.dead?20:12)-Math.max(0,b.y-600)*.15)*dt;
  if(on){
    const sx=Math.sin(b.yaw),sz=Math.cos(b.yaw),sea=b.y<.3&&world.water(b.x,b.z);const q=(b.vx*sz-b.vz*sx)*Math.exp(-(sea?s.slide:s.grip)*dt);let r=b.vx*sx+b.vz*sz;
    // Back brakes it once it is slow, and then taxis it backwards.
    const stop=go<0&&(v<14||pull<=0)||power<0&&!w.throttle;if(stop)r+=r>.5||go>=0?-Math.min(Math.max(r,0),(1.7+.002*r*r)*dt):Math.max(go*4*dt,-6-r);
    r-=r*(w.throttle?.03:sea?.35:.05)*dt;if(!w.throttle&&go>=0&&Math.abs(r)<.3)r=0;
    // Floats run on water and along the airfield. On anything else they plough with the nose down, and full power only just drags it along.
    if(w.dead||!sea&&!world.airfield(b.x,b.z)){const v=Math.abs(r);r-=Math.sign(r)*Math.min(v,Math.min(17+w.throttle*s.accel,2.2*v+6*Math.min(1,v/3))*dt);b.pitch+=.1*clamp(v/12)*ease(9)}
    b.vx=sx*r+sz*q;b.vz=sz*r-sx*q;
  }
  w.low=Math.max(5*Math.abs(a[1])-.2*o[1],1.5*o[1]+(n[1]<0?-2.7:2)*n[1],-3.4*n[1],-1.1*o[1])-1.5;
}
// What the tyres are on. Looked up again once the body has gone a stride.
function feel(b:Body,world:World){
  const at=b.seen;if(at&&(at[0]-b.x)**2+(at[1]-b.z)**2<.4&&Math.abs(at[2]-b.y)<.5)return;
  b.seen=[b.x,b.z,b.y];b.surface=world.ground(b.x,b.z,b.y);
}
// A car backs out at a jog. Two wheels or a hull are pushed back at a walk, once they have stopped.
const reverse=(s:Spec)=>s.kind==="car"?Math.min(7,s.top*.3):1.4;
// Everything it has the moment he asks, and less and less of it the faster it goes already.
export const thrust=(s:Spec,f:number,top:number,boost:boolean)=>{const v=Math.max(0,f);return s.accel*(boost?1.27:1)*(1-(v/top)**2)/(1+v/s.top*.9)};
// Turns the engine over and finds a gear. Gives back how much of its pull reaches the wheels: little of it leaves the box while a gear goes in.
function engine(b:Body,s:Spec,f:number,go:number,spun:number,dt:number){
  const gears=(chassis[b.model]??usual)[4]*(s.kind==="car"?1:0)||(s.kind==="bike"?5:1),top=(g:number)=>s.top*1.04*((g+.35)/(gears+.35))**.86,back=f<-.4||go<0&&f<.5;
  b.shift=Math.max(0,b.shift-dt);b.load+=(Math.max(0,back?-go:go)*(b.shift?.1:1)-b.load)*Math.min(1,dt*22);
  if(back)b.gear=-1;else if(b.gear<1)b.gear=1;
  if(!back&&!b.shift){const at=Math.abs(f)/top(b.gear);if(b.gear<gears&&at>(go>0?.94:.74)){b.gear++;b.shift=.14}else if(b.gear>1&&Math.abs(f)<top(b.gear-1)*(go>.5?.74:.5)){b.gear--;b.shift=.1}}
  const want=clamp(.12+.88*Math.max(Math.abs(f)/(back?s.top*.28:top(b.gear)),go&&Math.abs(f)<4?.3*Math.abs(go):0)*(1+spun*.5),0,1.04);b.rpm+=(want-b.rpm)*Math.min(1,dt*(b.shift?14:18));
  // It pulls hardest in the middle of its range.
  return b.shift?.25:1.12-.9*(b.rpm-.66)**2;
}
// The most a set of tyres holds on a dry road, in metres a second every second.
const holds=(s:Spec)=>7+s.grip*1.9;
// How much a tyre holds against how far it is made to slip, 1 being the most it has. Past that it lets go slowly.
const bite=(x:number)=>{const a=Math.abs(x);return Math.sign(x)*(a<1?1.5*a-.5*a**3:Math.max(.74,1-.11*(a-1)))};
// A car on its tyres. Braking and power move its weight between the axles, and each axle holds only as much as the weight on it. The driver has quick hands: he steers into a slide by himself.
function roll(b:Body,s:Spec,world:World,input:Drive,dt:number){
  const [front,back,high,pull]=chassis[b.model]??usual,long=front+back,{go}=input;let f=b.vx*Math.sin(b.yaw)+b.vz*Math.cos(b.yaw),l=b.vx*Math.cos(b.yaw)-b.vz*Math.sin(b.yaw);
  b.touch=Math.max(0,b.touch-dt);b.held=input.hop;b.wheel=0;feel(b,world);
  // A wreck still goes, but not like it did.
  const hurt=1-.42*clamp((((b as {harm?:number}).harm??0)-.5)/1.5),top=s.top*(input.boost?s.boost:1)*hurt,pace=clamp(Math.abs(f)/s.top);
  if(!b.ground){
    // In the air the wheel still nudges, and the engine races.
    engine(b,s,f,go,.6,dt);b.slip=0;b.push=0;b.spin+=(input.steer*1.7-b.spin)*Math.min(1,dt*4);if(b.air>.1){l+=input.steer*13*dt;if(go<0||f<top)f+=go*(go<0?9:3)*dt}
    b.vx=Math.sin(b.yaw)*f+Math.cos(b.yaw)*l;b.vz=Math.cos(b.yaw)*f-Math.sin(b.yaw)*l;b.yaw+=b.spin*dt;return;
  }
  // A buggy has the paddles for soft ground.
  const [grip,eat]=hold[b.surface],mu=(b.model==="buggy"?Math.max(grip,.95):grip)*(b.surface==="sand"?1:1-.3*world.wet),dry=holds(s),most=dry*mu,brake=input.hop&&Math.abs(f)>1.5;
  // What the driver asks for, along the road.
  let drive=0,stop=0;const gain=engine(b,s,f,go,b.slip*(b.load>.5?1:0),dt);
  if(go>0){if(f<-.3)stop=s.brake*go*mu;else if(f<top)drive=Math.min((top-f)/dt,thrust(s,f,top,input.boost)*(b.touch&&f<6?2:1)*go*gain*hurt)}
  else if(go<0){if(f>.5)stop=-s.brake*go*mu;else drive=Math.max(go*s.accel*.8,(-reverse(s)-f)/dt)}
  // The weight it has on each axle, which lags a moment behind the push.
  const lead=clamp(back/long-b.push*high/(14*long),.28,.74),hands=clamp(1-Math.hypot(f,l)/9);let slid=0,worst=0;const h=dt/4,was=f,flow=Math.hypot(f,l);
  // How fast it would turn if it had all the grip in the world, and no more than a dry road gives.
  const full=Math.abs(f)<.01?0:input.steer*s.turn*clamp(Math.abs(f)/7)*Math.sign(f)*(1-pace*.62),limit=dry*Math.sqrt(mu)*.85/Math.max(flow,4),ask=clamp(full,-limit,limit)*(brake?1.35:1);
  // Rubber that is busy holding a bend has nothing left to pull with, and a wheel turned further than it can hold only scrubs.
  const use=clamp(Math.abs(f*b.spin)/most),over=clamp((Math.abs(full)/limit-1)*1.6)*clamp((use-.6)*3.3)*+(f>4);drive*=brake?.35:Math.sqrt(1-use*use*(f>4?1:0));f-=Math.sign(f)*most*.24*over*dt;
  const Cf=most*lead,Cr=most*(1-lead),fore=(want:number,has:number)=>{const x=want/(has*1.14);if(b.touch&&Math.abs(f)<6)return want;if(Math.abs(x)>1){slid=Math.max(slid,Math.min(1,(Math.abs(x)-1)*1.6+.25));return Math.sign(x)*has*1.14*.9}return want};
  // Brakes let go just before the wheels lock. The handbrake does not.
  const halt=Math.min(stop,most*1.15),dir=Math.sign(f),Xf=fore(drive*(1-pull),Cf)-dir*Math.min(halt*.64,Cf*1.2),Xr=fore(drive*pull,Cr)-dir*(brake?Math.min(Cr*.4,s.brake*.6*mu):Math.min(halt*.36,Cr*1.1));if(brake)slid=Math.max(slid,clamp(Math.abs(f)/14)*.8);
  const side=(X:number,has:number,least:number)=>Math.sqrt(Math.max(least*least,1-(X/(has*1.25))**2)),Yf=Cf*side(Xf,Cf,.45),Yr=Cr*(brake?.42+.46*clamp((s.mass-1.4)/3):side(Xr,Cr,.55));
  for(let i=0;i<4;i++){
    if(f>1.5){
      const v=Math.max(f,6),drift=Math.atan2(l,v),nose=Math.atan2(l+front*b.spin,v),tail=Math.atan2(l-back*b.spin,v);
      // Far enough round for the turn, a little more or less to catch the car up with it, and into the slide when the tail comes out.
      const loose=clamp((Math.abs(tail)-.1)*5),wheel=clamp(ask*long/v+(ask-b.spin)*(.16+.1*loose)+drift*(brake?.45:.95)*loose,-.62,.62),a=clamp((wheel-nose)/.12,-1.25,1.25),r=-tail/.115,A=bite(a)*Yf,R=bite(r)*Yr;
      worst=Math.max(worst,Math.abs(r),Math.abs(a)*.8);
      f+=(Xf+Xr-A*Math.sin(wheel)*.45+l*b.spin)*h;l+=(A*Math.cos(wheel)+R-f*b.spin)*h;b.spin+=(front*A-back*R)/(front*back*1.05)*h;
      // It never quite swaps ends unless it is made to, and what the tyres win back from a slide goes into the new heading.
      const round=Math.abs(drift)-(brake?.75:.3);if(round>0&&drift*b.spin<0)b.spin-=b.spin*Math.min(1,round*(brake?9:14)*h);
    }else{
      const old=f;f+=(Xf+Xr)*h;if(go>=0&&old<0&&f>0&&stop||go<=0&&old>0&&f<0&&(stop||brake))f=0;const stops=Math.abs(l)*(1-Math.exp(-(b.touch?s.grip:14)*mu*h)),scrub=Math.abs(l)>2&&!b.touch;
      // Broadside or past it the tyres still only hold what they hold: it slides on and turns slowly, it does not stop dead.
      l-=Math.sign(l)*(scrub?Math.min(stops,most*.85*h):stops);b.spin+=(ask-b.spin)*Math.min(1,h*(scrub?1.6:16));if(scrub)worst=Math.max(worst,2);
    }
    b.yaw+=b.spin*h;
  }
  if(f>4&&worst>1&&!stop){const lost=flow-Math.hypot(f,l);if(lost>0)f+=lost*.62*Math.min(1,worst-1)}
  // At a crawl it simply rolls where it points.
  if(hands>0&&f>0&&!brake){b.spin+=(ask-b.spin)*hands*Math.min(1,dt*9);l*=1-hands*Math.min(1,dt*7)}
  const drag=(go===0&&!brake?rolling(f)/Math.max(Math.abs(f),.7):f>top?.8:.02+(go<0?0:.53*clamp((f/top-go/.75)*4)))+eat*(1+pace);f-=f*Math.min(1,drag*dt);if(go===0&&Math.abs(f)<.4)f=0;b.stop=stop>0||brake;
  b.push+=(clamp((f-was)/dt,-50,50)-b.push)*Math.min(1,dt*9);b.slip=Math.max(clamp((worst-1)/1.7),slid,over*.55);
  const tail=clamp((worst-1)/1.2);b.drift+=((f>8?tail:0)-b.drift)*Math.min(1,dt*(tail>b.drift?10:5));
  b.vx=Math.sin(b.yaw)*f+Math.cos(b.yaw)*l;b.vz=Math.cos(b.yaw)*f-Math.sin(b.yaw)*l;
}
// Two wheels, a hull, or a car that is swimming.
function steer(b:Body,s:Spec,world:World,input:Drive,dt:number){
  const fx=Math.sin(b.yaw),fz=Math.cos(b.yaw),boat=s.kind==="boat";
  let f=b.vx*fx+b.vz*fz,l=b.vx*fz-b.vz*fx;
  b.touch=Math.max(0,b.touch-dt);if(boat||b.wet)b.surface="water";else feel(b,world);
  const grip=boat||b.wet?1:hold[b.surface][0]*(1-.25*world.wet),gain=engine(b,s,f,input.go,0,dt),motor=s.kind==="bike"&&b.model!=="bmx",tap=input.hop&&!b.held&&!motor;b.held=input.hop;
  const best=b.wet?Math.min(s.top,paddle):s.top,top=best*(input.boost?s.boost:1),pace=clamp(Math.abs(f)/s.top);
  b.stop=input.go*f<-.5;
  if(b.ground&&b.down){
    // It slides along on its side, and its bars and pegs stop it.
    const v=Math.hypot(f,l),k=Math.max(0,1-(6.5*grip*dt)/(v||1));f*=k;l*=k;b.spin*=1-Math.min(1,1.8*dt);b.slip=clamp(v/9);b.wheel=0;
  }else if(b.ground){
    // A screw out of the water turns in air.
    const go=input.go*(boat&&b.touch?clamp(-.4-shore(b.x,b.z)):1);
    if(go>0)f+=f<0?s.brake*grip*go*dt:f<top?Math.min(top-f,thrust(s,f,top,input.boost)*go*gain*dt):0;
    else if(go<0)f+=f>.5?Math.max(go*s.brake*grip*dt,-f):Math.max(go*(s.kind==="car"?s.accel*.8:2)*dt,Math.min(0,-reverse(s)-f));
    // Coasting and overspeed both bleed away.
    const drag=go===0?boat||b.wet?.55:rolling(f)/Math.max(Math.abs(f),.7):f>top?b.wet?1.5:.8:.02+.53*clamp((f/top-Math.abs(go)/.75)*4);f-=f*Math.min(1,drag*dt);
    if(go===0&&Math.abs(f)<.4)f=0;
    // Holding E through a bend slides.
    const loose=input.hop&&!boat&&!b.wet&&f>9&&(Math.abs(input.steer)>.15||b.drift>.4);
    // On a motorbike it is the back brake. Straight on it slows, and leaves a line.
    if(motor&&input.hop&&!b.wet&&!loose&&f>0)f-=Math.min(f,s.brake*.62*grip*dt);
    b.drift+=((loose||Math.abs(l)>7?1:0)-b.drift)*Math.min(1,dt*(loose?9:4));
    // Full gas from a standstill lifts the front, and speed puts it down again.
    b.wheel+=((s.kind==="bike"&&!loose&&!input.hop&&input.go>0&&input.boost&&f>2?.5*clamp((15-f)/8):0)-b.wheel)*Math.min(1,dt*6);
    const pull=Math.hypot(f,l);b.slip=boat?0:clamp((Math.abs(l)-2.2)/8);if(motor&&input.hop&&f>4)b.slip=Math.max(b.slip,.55);l*=Math.exp(-(b.wet?1.4:mix(s.grip,s.slide,b.drift)*grip)*dt);
    // What the tyres win back from a slide goes into the new heading.
    if(b.drift>.3&&f>0&&!boat)f=mix(f,Math.sqrt(Math.max(0,pull*pull-l*l)),.9*b.drift);
    const bite=clamp(Math.abs(f)/7)*(f<0?-1:1)*(1-pace*.62),most=boat||b.wet?99:holds(s)*grip*1.05/Math.max(Math.abs(f),4)*(1+b.drift*.8),turn=clamp(input.steer*s.turn*bite*(1+b.drift*.42),-most,most);
    // Rubber that holds a bend has little left to pull with.
    if(!boat&&!b.wet&&f>4)f-=Math.min(1,Math.abs(b.spin)/most)**2*(input.go>0?.9*thrust(s,f,top,input.boost)*input.go:1.5)*dt;
    b.spin+=(turn-b.spin)*Math.min(1,dt*(boat?4:11));
    if(tap){b.vy=Math.max(b.vy,0)+s.hop*.86;b.ground=false;b.hopped=true}
  }else{
    // In the air the wheel still nudges.
    b.wheel*=1-Math.min(1,dt*3);
    b.spin+=(input.steer*1.7-b.spin)*Math.min(1,dt*4);
    if(b.air>.1){l+=input.steer*13*dt;if(input.go<0||f<top)f+=input.go*(input.go<0?9:3)*dt}
  }
  // Heading turns under the car, so the old direction becomes the slide.
  b.vx=fx*f+fz*l;b.vz=fz*f-fx*l;b.yaw+=b.spin*dt;
}
function move(b:Body,s:Spec,world:World,input:Drive,dt:number){
  const was=b.ground,boat=s.kind==="boat",plane=s.kind==="plane";
  b.x+=b.vx*dt;b.z+=b.vz*dt;
  for(let pass=0;pass<3;pass++){let any=false;for(const k of s.spots){
    const h=world.hit(b.x+Math.sin(b.yaw)*k,b.z+Math.cos(b.yaw)*k,s.r,b.y,s.tall,boat?.2:.75);
    if(h){const hard=-(b.vx*h.nx+b.vz*h.nz);bounce(b,h.nx,h.nz,h.depth);if(plane&&hard>13)wreck(b);press.push([h.nx,h.nz,.05]);any=true;if(k*input.go>0&&!pass&&was&&!boat&&!plane)scrape(b,world,s,h.nx,h.nz,k,input,dt,hard)}
  }if(!any)break}
  // The corners of a body reach further than the circles inside it, so it settles clear of the wall it was driven into.
  const end=s.spots[s.spots.length-1]+s.r;if(s.kind==="car"&&!input.go&&Math.hypot(b.vx,b.vz)<1&&world.hit(b.x,b.z,end+.3,b.y,s.tall,.75))for(const k of [1,-1])for(const side of [1,-1]){
    const o=.34,f=(end-o)*k,l=(s.r*.96-o)*side,rx=Math.sin(b.yaw)*f+Math.cos(b.yaw)*l,rz=Math.cos(b.yaw)*f-Math.sin(b.yaw)*l,h=world.hit(b.x+rx,b.z+rz,o,b.y,s.tall,.75);if(!h)continue;
    const {x,z}=b,deep=wedged(b,world,s)+.002,step=Math.min(h.depth,.008);b.x+=h.nx*step;b.z+=h.nz*step;
    if(wedged(b,world,s)>deep)Object.assign(b,{x,z});
  }
  // Wing tips feel a wall too.
  if(plane&&!was){const [l]=axes(b);for(const k of [-4.4,4.4]){const h=world.hit(b.x+l[0]*k,b.z+l[2]*k,.5,b.y+1.2+l[1]*k,.6,0);if(h){const hard=-(b.vx*h.nx+b.vz*h.nz);bounce(b,h.nx,h.nz,Math.min(h.depth,.2));if(hard>16)wreck(b,k)}}}
  // A quay pushes it off by less than the leap that counts as a jump into something solid, or it would be put back there for ever.
  // A boat that meets sand rides up it, slides to a stop and lies on its keel. A quay or a bank of rock is a wall.
  const d=boat?shore(b.x,b.z):0;
  if(boat&&d>-1.6){
    const e=.5,nx=shore(b.x-e,b.z)-shore(b.x+e,b.z),nz=shore(b.x,b.z-e)-shore(b.x,b.z+e),n=Math.hypot(nx,nz)||1;
    const ox=nx/n,oz=nz/n;
    if(world.floor(b.x-ox*3.5,b.z-oz*3.5,b.y+1)>Math.max(0,b.y)+.6){if(d>-1.5)bounce(b,ox,oz,Math.min(d+1.5,.3),.15)}
    else{
      const deep=clamp((d+1.6)/1.2),v=Math.hypot(b.vx,b.vz),up=-(b.vx*ox+b.vz*oz),{go}=input;if(!b.touch&&up>5)b.crash=Math.max(b.crash,clamp((up-4)/34));b.touch=.25;b.nx=ox;b.nz=oz;
      // Sand holds a hull harder the faster it goes. Once it lies still nothing but the way back to the water moves it: the engine there, or somebody's shoulder.
      const k=Math.max(0,1-deep*(7+v*.4)*dt/(v||1));b.vx*=k;b.vz*=k;
      if(go&&up>-2.6&&(Math.sin(b.yaw)*ox+Math.cos(b.yaw)*oz)*go>-.4){b.vx+=ox*33*deep*dt;b.vz+=oz*33*deep*dt}
    }
  }
  const ex=clamp(b.x,west+edge,easternmost-edge),ez=clamp(b.z,north+edge,southern-edge);if(ex!==b.x){b.x=ex;b.vx=0}if(ez!==b.z){b.z=ez;b.vz=0}
  const cliff=boat?undefined:bank(world,b.x,b.z,b.y);
  if(cliff){const into=-(b.vx*cliff.nx+b.vz*cliff.nz);if(into>0)bounce(b,cliff.nx,cliff.nz,into*dt,.1);b.vx+=cliff.nx*16*dt;b.vz+=cliff.nz*16*dt}
  // Only an engine that pushes forward lifts a hull out of the water. Let go of it, or backwards, and the boat sinks back into the sea.
  if(boat)b.bow=mix(b.bow??0,input.go>0?trim(clamp((b.vx*Math.sin(b.yaw)+b.vz*Math.cos(b.yaw))/s.top)):0,Math.min(1,dt*(input.go>0?9:3)));
  const v=Math.hypot(b.vx,b.vz),solid=world.floor(b.x,b.z,b.y,.75),sea=boat?swell(b.x,b.z)*clamp((v-6)/12)+b.bow!*s.spots[2]*1.5:plane?0:afloat,floor=Math.max(sea,solid+(boat&&d>-.6?.1:0));
  if(!plane)b.vy-=gravity*(input.hop&&!was&&b.air>.12&&b.vy<9?.6:1)*dt;
  const y=b.y,w=b.wing;b.y+=b.vy*dt;
  // A wing tip, a nose or the whole belly slaps down. It bounces softly, and finds its feet if it came in badly.
  if(plane&&w&&!was){
    const deep=floor+(w.low>.9?w.low:0)-b.y,hard=-b.vy,up=Math.cos(b.pitch)*Math.cos(b.roll);
    if(deep>=0&&(w.low>.9||hard>7||up<.35)){
      // On its back or on a wing tip there is nothing under it that could take the blow.
      if(hard>(floor>.05?12:24)||up<.35&&(hard>1||v>9))wreck(b);b.y=Math.max(b.y,floor);b.vy=Math.max(b.vy,Math.min(8,hard*(w.dead?.1:.32)+deep*2.4+.8));if(hard>3||w.low>2.6)w.right=.8;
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
    else if(was&&v>1&&!(boat&&solid<=world.land(b.x,b.z)+.1)){
      // A ramp has to rise twice in a row to throw you. A kerb only bumps.
      const ux=b.vx/v*.5,uz=b.vz/v*.5,a=world.floor(b.x-ux,b.z-uz,b.y,.75),c=world.floor(b.x-ux*2,b.z-uz*2,b.y,.75);
      climb=Math.min(24,v*clamp(Math.min(floor-a,a-c)*2,0,.6));
    }
    // Hit the sea fast enough and a car skips like a stone.
    if(!was&&!boat&&!plane&&floor>solid+.05&&b.vy<-3&&v>22){b.vx*=.82;b.vz*=.82;b.vy=Math.min(6,-b.vy*.4);b.y=floor+.01;b.wet=true;return tilt(b,s,world,v,dt)}
    // Hills cost speed on the way up and hand it back on the way down.
    if(was&&!boat&&!b.wet&&v>2){const k=clamp(1-(floor-y)*7/(v*v),.7,floor<y&&v>s.top*1.3?1:1.05);b.vx*=k;b.vz*=k}
    // A long drop onto something hard folds it up. Water takes it better.
    const hard=-b.vy;if(!was&&!boat&&!plane&&!b.wet&&hard>27){const k=clamp((hard-20)/24);b.crash=Math.max(b.crash,k);b.vx*=1-k*.8;b.vz*=1-k*.8;const a=b.yaw+(b.pitch>.1?0:Math.PI);dent(b,Math.sin(a),Math.cos(a),hard*1.4,0);dent(b,Math.sin(b.yaw+1.9),Math.cos(b.yaw+1.9),hard)}
    b.y=floor;b.vy=climb;b.ground=true;b.air=0;
  }else{
    // The lip of a steep one kicks harder than it looks.
    if(was&&!plane&&v>8)b.vy+=v*clamp(b.vy/v-.16,0,.3)*.8;
    b.ground=false;b.air+=dt;
  }
  b.wet=wheels(s)&&b.y<afloat+.2&&solid<afloat;if(b.wet&&solid<-1.1)b.sunk=dt;
  if(!plane)tilt(b,s,world,v,dt);
}
// Whoever keeps his foot down against a wall scrapes round along it: the nose goes the way he steers, or else the way it already points. Dead square, it goes to one side. A hard knock throws the tail round by itself.
function scrape(b:Body,world:World,s:Spec,nx:number,nz:number,k:number,{go,steer}:Drive,dt:number,hard:number){
  const slow=Math.max(0,1-Math.hypot(b.vx,b.vz)/7),side=nx*Math.cos(b.yaw)-nz*Math.sin(b.yaw),far=Math.abs(side);
  // Nose against a wall and nothing but the gas: it stays there until somebody turns the wheel.
  if(Math.abs(steer)<.12&&far<.5){b.round=0;return}
  // In a corner it keeps to the way it chose.
  if(Math.abs(steer)>.2&&far<.5)b.round=Math.sign(steer);else b.round||=Math.sign(far>.02?side:Math.sin(b.x*7.1+b.z*3.7))||1;
  // Not when the tail has a wall beside it too.
  const way=b.round*Math.sign(k),by=b.yaw+Math.min(2.8,far*5+1.1)*way*Math.abs(go)*slow*dt;if(world.hit(b.x-Math.sin(by)*k,b.z-Math.cos(by)*k,s.r,b.y,s.tall,.75))return;
  b.yaw=by;if(hard>4&&far<.7)b.knock=way*Math.min(.35,hard*.02);
}
// How far a hull lifts its nose at this much of its best speed. It turns about its stern, so the middle of it comes up as well.
const trim=(pace:number)=>pace<.3?pace*.5:mix(.15,.05,clamp((pace-.3)*2.2));
function tilt(b:Body,s:Spec,world:World,v:number,dt:number){
  const boat=s.kind==="boat",reach=s.spots[s.spots.length-1]||1,sx=Math.sin(b.yaw)*reach,sz=Math.cos(b.yaw)*reach,pace=clamp(v/s.top);
  let pitch:number;
  // A hull lifts its nose to climb onto the plane, then settles flat on top. On the sand it lies as the sand does.
  if(b.ground&&(boat||b.wet)&&!(boat&&b.touch&&shore(b.x,b.z)>-.6))pitch=-(boat?b.bow??0:trim(pace))-(boat?Math.atan2(b.vy,Math.max(v,9)):0);
  else if(b.ground){const a=world.floor(b.x+sx,b.z+sz,b.y,1.1),c=world.floor(b.x-sx,b.z-sz,b.y,1.1);const most=reach*(b.down?.5:2);pitch=-Math.atan2(clamp(a-c,-most,most),reach*2)-b.wheel*.62}
  else pitch=-Math.atan2(b.vy,Math.max(v,12))*.8;
  b.pitch+=(pitch-b.pitch)*Math.min(1,dt*(b.ground?boat?9:16:4));
  // Out of the water a keel holds nothing up. It lies over, towards the sea.
  const dry=boat&&b.touch?clamp((shore(b.x,b.z)+1.2)/1.5)*clamp(1.4-v/5):0,lean=b.down?b.down*1.42:s.kind==="bike"?-Math.atan(clamp(b.spin*v/20,-1.1,1.1)):boat?-b.spin*pace*.3-dry*.24*(b.nx*Math.cos(b.yaw)<b.nz*Math.sin(b.yaw)?-1:1):0;
  b.roll+=(lean-b.roll)*Math.min(1,dt*(b.down?5:9));
}
// A plane that flies into something is done for: the engine stops, it drops most of its speed there and the rest is falling.
// The wing that struck breaks, the nose is pushed in and a float is stove in.
function wreck(b:Body,side=0){
  const w=b.wing;if(!w||w.dead)return;w.dead=true;w.lost=Math.sign(side)||(Math.abs(b.roll)>.08&&Math.abs(b.roll)<3?-Math.sign(b.roll):Math.sin(b.x*7.1+b.z*3.7)>0?1:-1);
  b.dents=[[w.lost*.12,1.5,2.5,.55],[w.lost*-.3,1.25,2.2,.36],[w.lost*1.02,.2,2.3,.42],[w.lost*.3,1.9,-3.4,.3]];
  w.throttle=0;w.loop=0;b.crash=1;b.vx*=.4;b.vz*=.4;b.vy=Math.min(b.vy,0)*.6;
}
export function bounce(b:Body,nx:number,nz:number,depth:number,give=.28){
  b.x+=nx*(depth+.002);b.z+=nz*(depth+.002);b.nx=nx;b.nz=nz;b.touch=.25;
  const into=b.vx*nx+b.vz*nz;if(into>=0)return;
  // A gentle press just rests there. Only a real hit springs back.
  const hard=-into,back=hard<3?0:give*(1-.8*clamp((hard-5)/13)*(give===.28?1:0));b.vx-=nx*into*(1+back);b.vz-=nz*into*(1+back);
  // A graze slides along the wall. A square hit costs the speed. Neither one ever turns the wheel for you.
  const rub=1-Math.min(.5,Math.max(0,hard-2)*.011);b.vx*=rub;b.vz*=rub;
  if(hard>4)b.crash=Math.max(b.crash,clamp((hard-4)/34));
  if(give===.28)dent(b,-nx,-nz,hard);
}
// Metal gives where it was hit. A hard knock folds the panels beside it as well, one side always worse than the other. The same place only goes deeper.
export function dent(b:Body,nx:number,nz:number,hard:number,along=0){
  const s=specs[b.model];if(s.kind!=="car"&&s.kind!=="boat"||hard<7)return;
  const sin=Math.sin(b.yaw),cos=Math.cos(b.yaw),u=nx*cos-nz*sin,f=nx*sin+nz*cos,wide=s.r*.93,long=s.spots[s.spots.length-1]+s.r*.93,deep=(.05+clamp((hard-5)/30)*.42)*Math.min(1,s.r),list=b.dents??=[];
  const put=(x:number,y:number,z:number,d:number)=>{
    const old=list.find(o=>(o[0]-x)**2+(o[1]-y)**2+(o[2]-z)**2<.2);if(old){old[3]=Math.min(.55,Math.max(old[3],d)+Math.min(old[3],d)*.35);return}
    if(list.length<6)list.push([x,y,z,d]);else{const least=list.reduce((a,o)=>o[3]<a[3]?o:a);if(least[3]<d)least.splice(0,4,x,y,z,d)}
  };
  const odd=(b.dents.length%2?-1:1)*(Math.sin(b.x*7.1+b.z*3.7)>0?1:-1);
  if(Math.abs(f)>Math.abs(u)*.8){
    const x=clamp(u/Math.abs(f),-1,1)*wide*.8,z=Math.sign(f)*long;put(x,.58,z,deep);
    if(deep>.16){put(clamp(x+odd*.62,-wide,wide),.46,z,deep*.86);put(clamp(x-odd*.6,-wide,wide),.62,z,deep*.52)}
  }else{
    const x=Math.sign(u)*wide,z=clamp(f/Math.abs(u)*long*.8+along,-long*.85,long*.85);put(x,.6,z,deep*.8);
    if(deep>.16)put(x,.5,clamp(z+odd*.75,-long*.9,long*.9),deep*.55);
  }
}
