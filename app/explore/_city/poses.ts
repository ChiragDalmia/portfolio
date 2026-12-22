import * as T from "three";
import { clamp,mix,smooth } from "../../../city/spatial";

// Every way a body in the city moves, written as joint angles. Side -1 is the
// limb at negative x. Forward, outward and bent are always positive here.
export const slots=["Hips","Chest","Head","ThighL","KneeL","FootL","ArmL","ElbowL","HandL","ThighR","KneeR","FootR","ArmR","ElbowR","HandR"];
export const width=50;
const HIPS=0,CHEST=1,HEAD=2,sin=Math.sin,cos=Math.cos,PI=Math.PI,turn=PI*2;
const leg=(s:number)=>s<0?3:9,limb=(s:number)=>s<0?6:12,sides=[-1,1] as const;
export type Gait={stride?:number;arms?:number;out?:number;bounce?:number;lean?:number;sway?:number;lift?:number;stoop?:number};

export class Pose {
  a=new Float32Array(width);thigh=.37;shin=.34;hip=.83;ankle=.12;
  start(){this.a.fill(0);this.a[48]=this.a[49]=1}
  set(j:number,x:number,y=0,z=0){const i=j*3;this.a[i]=x;this.a[i+1]=y;this.a[i+2]=z}
  add(j:number,x:number,y=0,z=0){const i=j*3;this.a[i]+=x;this.a[i+1]+=y;this.a[i+2]+=z}
  shift(x:number,y:number,z=0){this.a[45]+=x;this.a[46]+=y;this.a[47]+=z}
  fist(s:number,k:number){this.a[s<0?48:49]=k}
  arm(s:number,forward:number,out=.12,bend=.2,inward=0,wrist=0){const i=limb(s);this.set(i,-forward,-s*inward,s*out);this.set(i+1,-bend);this.set(i+2,-wrist)}
  arms(forward:number,out=.12,bend=.2,inward=0,wrist=0){for(const s of sides)this.arm(s,forward,out,bend,inward,wrist)}
  // Hold whatever is in the hand at a chosen angle, wherever the arm has gone.
  level(s:number,pitch=0){const i=limb(s),a=this.a;a[i*3+6]=pitch-a[0]-a[3]-a[i*3]-a[i*3+3]}
  leg(s:number,forward:number,out=0,bend=.2,toe=0){const i=leg(s);this.set(i,-forward,0,s*out);this.set(i+1,bend);this.set(i+2,toe)}
  // Put a foot down where it belongs and let the knee sort itself out.
  foot(s:number,z=0,y=0,pitch=0,x=.02){
    const {a,thigh:p,shin:q}=this,i=leg(s),down=this.hip+a[46]-y-this.ankle,side=s*x-a[45],flat=Math.hypot(down,side),dz=z-a[47];
    const d=clamp(Math.hypot(flat,dz),Math.abs(p-q)+.03,p+q-.002),bend=PI-Math.acos(clamp((p*p+q*q-d*d)/(2*p*q),-1,1)),aim=Math.atan2(dz,flat)+Math.acos(clamp((p*p+d*d-q*q)/(2*p*d),-1,1)),roll=Math.atan2(side,down)-a[2];
    this.set(i,-aim-a[0],-a[1]*.7,roll);this.set(i+1,bend);this.set(i+2,pitch+aim-bend,0,-roll-a[2]);
  }
  plant(z=0,x=.02){this.foot(-1,z,0,0,x);this.foot(1,-z,0,0,x)}
  look(yaw:number,pitch=0,roll=0){this.add(HEAD,pitch,yaw,roll)}
}
const cadence=(v:number,size:number,stride:number)=>{
  const run=smooth((v-2.6)/2.1),fast=clamp((v-5)/6),duty=mix(mix(.64,.57,clamp(v/2.6)),mix(.39,.28,fast),run);
  const reach=mix(clamp(.15+.14*v,.12,.42),mix(.45,.58,fast),run)*size*stride;
  return {run,fast,duty,reach};
};
// How far through a stride a body moves each second at this speed.
export const strides=(v:number,size=1,stride=1)=>{const c=cadence(v,size,stride);return v*c.duty/(2*c.reach)};

export function walk(p:Pose,u:number,v:number,g:Gait={}){
  const size=(p.thigh+p.shin)/.71,{run,fast,duty,reach}=cadence(v,size,g.stride??1),{bounce=1,sway=1,lift=1,stoop=0,lean=0}=g,mid=u-duty/2,c=cos(turn*u);
  const bob=mix(-.017*cos(turn*2*u),-mix(.05,.062,fast)*cos(turn*2*mid),run)*bounce,yaw=mix(.12,.2,run)*c,tip=-.045*cos(turn*mid)*sway;
  p.shift(-.026*cos(turn*mid)*sway*(1-run*.5),-mix(.022,.075,run)-stoop*.12+bob);
  p.set(HIPS,mix(.03,.15+.13*fast,run)+lean*.4,yaw,tip);
  for(const s of sides){
    const q=(u+(s>0?.5:0))%1,off=mix(0,-.05-.07*fast,run),end=mix(.75,1.15,run);let z:number,y:number,pitch:number;
    if(q<duty){const k=q/duty;z=off+reach*(1-2*k);pitch=k<.22?-mix(.34,.06,run)*(1-k/.22):k>.55?((k-.55)/.45)**1.5*end:0;y=Math.max(0,sin(pitch))*.13}
    else{const w=(q-duty)/(1-duty),e=w*w*(3-2*w);z=off-reach+2*reach*e;pitch=mix(end,-.3,e)+run*.7*sin(PI*w)*(1-w);y=mix(sin(end)*.13,0,e)+mix(.055,.24+.13*fast,run)*lift*sin(PI*w**.8)}
    p.foot(s,z,y*size,pitch,mix(-.02,-.055,run));
    // Arms trail the opposite leg by a beat and bend on the way up.
    const beat=cos(turn*(u-.035))*s,power=mix(clamp(.16+.2*v,.1,.56),1.02+.22*fast,run)*(g.arms??1);
    p.arm(s,beat*power+mix(.02,.12,run),mix(.12,.2,run)+(g.out??0),mix(.24,1.5,run)+beat*mix(.16,.34,run),mix(0,.34,run)*(.5+.5*beat),.1);
  }
  const chest=mix(.02,.1+.05*fast,run)+stoop+lean*.6+.035*run*cos(turn*2*(mid-.08));
  p.set(CHEST,chest,-yaw*2.1,-tip*1.5);p.set(HEAD,-(chest+p.a[0])*.72,yaw*1.1,tip*.4);
}
export function stand(p:Pose,t:number,o:{wide?:number;stoop?:number;calm?:boolean}={}){
  const {wide=.035,stoop=0,calm=false}=o,w=calm?.5:Math.tanh(2.6*sin(t*.47)),b=calm?0:sin(t*1.9);
  p.shift(w*.034,-.014-stoop*.1+b*.004);p.set(HIPS,stoop*.25,w*.05,w*.05);p.plant(.03*w,wide);
  p.set(CHEST,stoop+.02*b,-w*.06,-w*.075);p.set(HEAD,-stoop*.8-.012*b,calm?0:.16*sin(t*.61)*sin(t*.23),w*.03);
  for(const s of sides)p.arm(s,-.02+stoop*.6+.02*sin(t*1.9-.7),.13+.012*b,.24+.03*sin(t*1.3+s),.1,.05);
}
export function talk(p:Pose,t:number){
  const a=sin(t*5.1),b=sin(t*3.7+1);p.arm(1,.62+.24*a,.28,1.45+.3*b,.15,-.3+.3*a);p.arm(-1,.5+.2*b,.24,1.25-.3*a,.1,-.2);
  p.add(CHEST,.03*a,.07*b);p.add(HEAD,.07*sin(t*7.3),.06*b,.06*a);
}
export function leap(p:Pose,rise:number,s:number,air:number,t:number){
  const up=smooth(rise*.09+.45),wild=clamp((air-.55)*2)*(1-up);
  p.shift(0,.02);p.set(HIPS,mix(.1,.02,up),s*.12*up);
  p.leg(s,mix(.42,1.35,up),.06,mix(.42,1.5,up),mix(.35,.5,up));p.leg(-s,mix(.12,-.62,up),.08,mix(.55,.75,up),mix(.3,.9,up));
  for(const k of sides){const lead=k!==s;p.arm(k,mix(.35,lead?2.35:-.75,up)+wild*.5*sin(t*15+k),mix(1.35,.34,up)+wild*.4*cos(t*15+k),mix(.5,lead?.5:.9,up),0,-.2)}
  p.set(CHEST,mix(.18,-.06,up),-s*.2*up);p.set(HEAD,mix(.18,-.12,up),s*.12*up);
}
// The knees take a landing before the rest of the body hears about it.
export function squash(p:Pose,k:number){
  if(k<.02)return;p.shift(0,-.42*k);p.plant(.05,.09);p.add(CHEST,.75*k);p.add(HEAD,-.5*k);
  for(const s of sides){const i=limb(s)*3;p.a[i]=mix(p.a[i],.5,k);p.a[i+2]=mix(p.a[i+2],s*.95,k);p.a[i+3]=mix(p.a[i+3],-.5,k)}
}
// Coil, then a hook that sweeps wide or a haymaker that finishes high. Both read from behind.
export function punch(p:Pose,x:number,s:number,running=false){
  const coil=smooth(x/.14)*(1-smooth((x-.14)/.16)),hit=smooth((x-.14)/.16)*(1-smooth((x-.58)/.42)),high=s>0;
  if(!running){p.shift(0,-.1*coil-.13*hit,.2*hit-.1*coil);p.set(HIPS,.1*hit,s*(-(s>0?.5:.75)*hit+.4*coil));p.foot(-s,.3*hit+.08,0,0,.06);p.foot(s,-.34*hit-.1,.05*hit,.55*hit,.06)}
  p.set(CHEST,.1+.16*hit-.12*coil,s*(-(high?.42:.8)*hit+.5*coil),s*(high?.24:-.05)*hit);p.set(HEAD,-.12,s*((high?.7:1.15)*hit-.6*coil));
  if(high)p.arm(s,mix(-.75*coil+.35,2.42,hit),mix(.55,.3,hit),mix(1.95,.3,hit),.1*hit);
  else p.arm(s,mix(.4,1.5,hit),mix(.95,.62,hit),mix(1.8,.34,hit),mix(0,.5,hit));
  p.arm(-s,.75-.5*hit,.32,2.05,.35);p.fist(s,1+.6*hit);
}
export function swim(p:Pose,t:number,go:number){
  const beat=t*5.2;
  for(const s of sides){
    const a=beat+(s>0?PI:0),k=sin(t*13+(s>0?PI:0));
    p.arm(s,mix(.75+.28*sin(t*3.1),PI/2+a%turn,go),mix(1.05+.3*cos(t*3.1),.22+.2*sin(a),go),mix(.7,.3+.55*Math.max(0,cos(a)),go));
    p.leg(s,mix(.7+.4*sin(t*4+s*1.5),.05+.3*k,go),.14,mix(1.1+.4*cos(t*4+s*1.5),.25-.2*k,go),mix(.5,1.2,go));
  }
  p.set(HIPS,0,0,go*.12*sin(beat));p.set(CHEST,mix(.12,-.12,go),0,go*.24*sin(beat));p.set(HEAD,mix(-.05,-.95,go),go*.55*Math.max(0,sin(beat)));
}
export function hang(p:Pose,t:number,v:number){
  const drift=clamp(v*.07),w=sin(t*1.7);
  for(const s of sides){p.arm(s,2.86+.05*w,.2,.42,-.1);p.leg(s,.12+drift*.8+.16*sin(t*2.1+s*1.4),.07,.45+.2*sin(t*2.1+s*1.4+1),.55)}
  p.set(HIPS,.08*w,.1*w,.05*w);p.set(CHEST,-.06,-.08*w);p.set(HEAD,.16+.05*w,.25*sin(t*.8));
}
export function tuck(p:Pose){p.leg(-1,1.95,.1,2.15,.3);p.leg(1,1.7,.14,1.95,.3);p.set(HIPS,.35);p.set(CHEST,.75);p.set(HEAD,.6);p.arm(-1,1.25,.3,1.7,.5);p.arm(1,1.05,.35,1.85,.4)}
export function sprawl(p:Pose,t:number,flying:boolean){
  if(flying){for(const s of sides){p.arm(s,1.3+.9*sin(t*15+s),1+.35*cos(t*13+s),.6);p.leg(s,.45+.65*sin(t*14+s*1.6),.28,.75+.4*cos(t*12+s))}p.set(CHEST,-.25);p.set(HEAD,.2);return}
  const g=.5+.5*sin(t*2.4);p.arm(-1,.35+.2*g,1.15,.5);p.arm(1,1.05,.5,2.1-.2*g,.4);p.leg(-1,.62+.08*g,.2,1.15);p.leg(1,.05,.28,.1,.5);p.set(CHEST,.04*g);p.set(HEAD,-.05,.35*sin(t*1.4));
}
export function boxing(p:Pose,t:number,swing:number){
  // The fist cocks from 1 to .7 and lands exactly there.
  const cock=swing>.7?smooth((1-swing)/.12)*(1-smooth((.76-swing)/.06)):0,hit=swing>.7?smooth((.76-swing)/.06):smooth((swing-.3)/.35),hop=Math.abs(sin(t*6.4))*(1-cock-hit*.6);
  p.shift(0,-.07-.05*cock+.045*Math.max(0,hop),.2*hit-.12*cock);p.set(HIPS,.08,-.35-.55*hit+.55*cock);p.foot(-1,.2,.03*Math.max(0,hop),0,.05);p.foot(1,-.2,.03*Math.max(0,hop),.25,.05);
  p.set(CHEST,.2+.1*hit-.16*cock,-.12-.6*hit+.7*cock);p.set(HEAD,-.12,.42+1.05*hit-1.1*cock);
  p.arm(-1,1.05,.22,2.05,.3);p.arm(1,mix(mix(.95,-.55,cock),1.72,hit),mix(.24,.75,cock)*(1-hit*.7),mix(2,.06,hit),.25*(1-cock));p.fist(1,1+.55*hit+.25*cock);
}
export function cower(p:Pose,t:number){
  const w=sin(t*31)*.02;p.shift(w,-.34);p.set(HIPS,.42);p.plant(.05,.03);p.set(CHEST,.62,w);p.set(HEAD,.3,w*3);p.arm(-1,2.2+w,.3,2.2,.5);p.arm(1,2.3-w,.28,2.25,.5);
}
export function film(p:Pose,t:number){const w=sin(t*1.3);p.arm(1,1.3,.02,.62,.32);p.arm(-1,1.22,.08,.8,.5);p.level(1);p.add(CHEST,.06,.1*w);p.add(HEAD,.1,0,.1*w)}
export function flail(p:Pose,t:number,s:number){
  if(s%3===0){p.arms(2.35,.35,2.05,.35);p.add(HEAD,.1,.3*sin(t*9));return}
  for(const k of sides)p.arm(k,2.75+.3*sin(t*17+k*1.6),.35+.22*cos(t*17+k),.45+.35*sin(t*17+k*2),0,-.3);p.add(CHEST,-.12);p.add(HEAD,-.12);
}
export function cheer(p:Pose,t:number,n:number){
  const b=Math.abs(sin(t*6.1)),a=sin(t*6.1);p.shift(0,-.1+.26*b);for(const s of sides){p.foot(s,0,.21*Math.max(0,b-.25),.7*Math.max(0,b-.25),.05);p.arm(s,2.75+.2*a*s,.4+.12*b,n%2?.25+.5*b:1.15*(.5+.5*a*s)+.1,0,-.2)}
  p.set(CHEST,-.1);p.set(HEAD,-.2,.15*a);
}
export function greet(p:Pose,t:number,n:number){
  const w=sin(t*9.5);
  if(n%3===0){p.arm(1,2.55,.42+.24*w,.42+.2*w,0,-.2);p.arm(-1,-.25,.62,1.5);p.add(CHEST,0,0,-.08)}
  else if(n%3===1){p.arm(1,1.35,.6,1.62,-.1,-.2);p.a[14*3+2]=.55*w;p.add(HEAD,-.1,0,.16)}
  else{p.arms(1.9+.15*w,.95,.95,0,-.2);p.add(CHEST,-.08);p.shift(0,.012*Math.abs(w))}
}
const cross=(p:Pose)=>{p.arm(1,.62,.02,1.62,1.02);p.arm(-1,.78,.02,1.55,1.05)},hips=(p:Pose,s:number)=>p.arm(s,-.42,.78,1.55,.9);
const flat=(p:Pose,s:number)=>{p.level(s,-2.95)};
// Phases of an act last this many seconds, so a change of pose can snap.
export const phase:Record<string,number>={influencer:1.7,gym:2.6,yogi:6,dancer:3.8,mime:4.6,tourist:2.8,kid:2.6,lifeguard:3.6,skater:4,surfer:4.4,moxie:3.2,skeet:2.2,duke:4,nana:3.8,ferro:4.2,goon:4};
export const acts:Record<string,(p:Pose,t:number,n:number)=>void>={
  surfer(p,t,n){if(n%2){hips(p,-1);p.arm(1,1.75,.55,1.35,0,-.2);p.a[44]=.6*sin(t*11);p.add(CHEST,-.06,0,-.07)}else{p.arm(-1,1.95,.5,2.15,.25);hips(p,1);p.look(.35*sin(t*.8),-.06)}},
  influencer(p,t,n){
    const k=n%4;p.a[45]+=.05;p.a[2]+=.12;p.plant(.02,.03);p.add(CHEST,-.06,.18,-.2);p.arm(1,1.95,.42,.32,.1);p.level(1,-.35);p.add(HEAD,-.1,.36,k%2?.22:-.2);
    if(k===0)hips(p,-1);else if(k===1)p.arm(-1,1.35,.62,2.3,.15);else if(k===2)p.arm(-1,2.55,.55,1.9);else p.arm(-1,1.15,.12,2.1,.45);
  },
  kid(p,t,n){if(n%3===2){p.arm(1,1.6,.1,.05);hips(p,-1);p.look(.1,-.08);return}cheer(p,t,n)},
  gym(p,t,n){
    const k=n%3,w=.5+.5*sin(t*5.5),q=sin(t*40)*.012;p.plant(.04,.1);
    if(k===0){p.arms(1.42+q,1.42,1.95+.16*w,0,.5);p.add(CHEST,-.12+q);p.add(HEAD,-.05,.75*sin(t*1.9))}
    else if(k===1){p.arm(1,.25+q,.3,1.75,.95);p.arm(-1,.15,.28,1.5,1.1);p.add(CHEST,-.1,-.55);p.add(HEAD,-.04,.85)}
    else{p.shift(0,-.08);p.plant(.1,.12);p.arms(.42+q,.85,1.35+.14*w,.75,.4);p.add(CHEST,.4);p.add(HEAD,-.3)}
  },
  retiree(p,t){p.add(CHEST,.26);p.add(HEAD,-.22,.12*sin(t*1.1));p.arm(-1,-.62,.42,1.25,.9);p.arm(1,.95+.12*sin(t*8.2)*clamp(sin(t*.7)*3),.18,1.95,.2)},
  lifeguard(p,t,n){p.add(CHEST,-.07);if(n%2){cross(p);p.look(.55*sin(t*.9))}else{p.arm(1,1.6,.75,2.25,.35);hips(p,-1);p.add(CHEST,.05,.4*sin(t*.9));p.look(.2*sin(t*.9))}},
  tourist(p,t,n){if(n%3===2){p.arm(1,1.65,.5,.08);p.add(CHEST,0,.25);p.look(.35,-.1);p.arm(-1,.7,.1,1.6,.6);return}const c=smooth(1-Math.abs(t%1.4-.7)*9);p.arm(1,1.2,.14,1.95,.42);p.arm(-1,1.2,.14,1.95,.42);p.add(CHEST,.1+.05*c,.3*sin(t*.7));p.look(0,.05+.06*c)},
  detector(p,t){const w=sin(t*2.1);p.shift(0,-.04);p.plant(.08,.05);p.add(CHEST,.24,.42*w);p.add(HEAD,.22,-.2*w);p.arm(1,.52,.12,.34,.1);p.level(1,-.42);p.arm(-1,1.35,.45,2.3,.25)},
  yogi(p,t,n){
    const s=n%2?1:-1,w=sin(t*1.1)*.03;
    if(n%3===2){p.shift(0,-.26,.08);p.foot(-s,.44,0,0,.03);p.foot(s,-.46,0,.35,.03);p.set(CHEST,-.03,w);p.arms(0,1.52+w,.03);p.add(HEAD,0,.1);return}
    p.a[45]=-s*.09;p.a[2]=0;p.foot(-s,0,0,0,0);p.leg(s,.42,1.02,2.32,.6);p.arms(2.98,.2+w,.42,-.1);p.set(CHEST,-.04,0,s*(.05+w));p.set(HEAD,-.12);
  },
  dancer(p,t,n){
    const b=t*PI*2*1.05,w=sin(b),d=Math.abs(cos(b)),k=n%4;p.a[45]=.075*w;p.a[46]=-.05-.075*d;p.set(HIPS,0,.35*w,.15*w);
    p.foot(-1,.05*w,.09*Math.max(0,w),.5*Math.max(0,w),.07);p.foot(1,-.05*w,.09*Math.max(0,-w),.5*Math.max(0,-w),.07);p.set(CHEST,.06*d,-.5*w,-.2*w);p.set(HEAD,.13*cos(b*2),.3*w,.08*w);
    if(k===0){p.arm(1,1.25+.55*w,.45,1.6);p.arm(-1,1.25-.55*w,.45,1.6)}
    else if(k===1){p.arm(1,mix(-.1,2.6,smooth(.5+w)),.75,.12);hips(p,-1)}
    else if(k===2)for(const s of sides)p.arm(s,2.75,.35+.35*w*s,.5+.3*d);
    else{p.arms(.95,1.25,1.1+.5*w);p.a[1]+=smooth((t%3.8)/1.1)*turn}
  },
  suit(p,t){const w=sin(t*4.3);p.arm(1,1.02,.62,2.38,.42);p.look(-.1,.02,-.14);p.arm(-1,.62+.3*w,.3,1.35-.45*w,0,-.4);p.add(CHEST,.04,.1*sin(t*.9))},
  foodie(p,t){const k=smooth(.5+.9*sin(t*2.6));p.arm(1,.62,.02,1.55,.42);p.level(1);p.arm(-1,mix(.72,1.22,k),.1,mix(1.5,2.15,k),mix(.75,.5,k));p.look(0,mix(.3,-.02,k));p.add(CHEST,.05)},
  skater(p,t,n){const b=Math.abs(sin(t*4.4));p.shift(0,-.02*b);p.plant(.06,.05);p.add(CHEST,.12);p.look(0,.14*b,.06);if(n%2)cross(p);else for(const s of sides)p.arm(s,-.05,.3,.62,.7)},
  preacher(p,t){const w=sin(t*2.6);p.add(CHEST,-.13+.05*w,.16*sin(t*.8));p.look(0,-.18+.08*w);p.arm(1,1.15+.12*w,.32,1.25);p.level(1,.05*w);p.arm(-1,2.4+.18*w,.5,.3,0,-.3)},
  mime(p,t,n){
    const k=n%3,w=t%1.2/1.2,e=smooth(w*2.4),odd=Math.floor(t/1.2)%2;
    if(k===2){const a=t*4.2;p.shift(0,-.14,-.12);p.foot(-1,.3,0,-.1,.05);p.foot(1,-.22,0,.1,.05);p.set(CHEST,-.3,.24*sin(a));p.arm(1,1.05+.5*sin(a),.05,.95-.7*sin(a),.25);p.arm(-1,1.05-.5*sin(a),.05,.95+.7*sin(a),.25);p.look(0,.15);return}
    for(const s of sides){const move=(odd?1:-1)===s?e:1,x=((Math.floor(t/1.2)+(s>0?0:1))>>1)%3-1;p.arm(s,k?1.35:1.3+.34*x*move,k?1.35+.06*sin(t*3):.22+.16*x*move,k?.32:.92);flat(p,s)}
    p.look(k?(odd?.8:-.8):.3*sin(t*1.7),.05,.1*sin(t*2.2));p.add(CHEST,.06);
  },
  goon(p,t,n){p.plant(.02,.1);if(n%2){cross(p);p.look(.4*sin(t*.8))}else{const w=Math.abs(sin(t*3.4));p.arm(1,.85,.08,1.45+.12*w,.72);p.arm(-1,.85,.08,1.45-.1*w,.72);p.look(.1,.06)}},
  moxie(p,t,n){hips(p,-1);p.shift(0,.01*Math.abs(sin(t*4.2)));if(n%2){p.arm(1,.95,.75,1.75,-.7);p.add(CHEST,0,.2)}else hips(p,1);p.look(.15*sin(t*.9),-.05,.1)},
  skeet(p,t,n){p.shift(0,-.05);p.plant(.05,.05);p.add(CHEST,.34);const w=sin(t*13);p.arm(1,.75+.05*w,.02,1.72,.62);p.arm(-1,.75-.05*w,.02,1.72,.62);p.look(n%2?.75:-.75,-.24)},
  duke(p,t,n){p.plant(.03,.1);p.add(CHEST,-.13);p.arm(-1,.2,.42,2,.62);if(n%2)p.arm(1,1.28,.32,2.12,.32);else p.arm(1,.75,.42,1.6,-.1,.05*sin(t*5));p.look(.22*sin(t*.7),-.12)},
  nana(p,t,n){p.plant(.02,.07);hips(p,-1);if(n%2){p.arm(1,1.2+.12*sin(t*8.5),.12,1.35,.1);p.add(CHEST,.12)}else hips(p,1);p.look(.12*sin(t),.04)},
  ferro(p,t,n){p.add(CHEST,-.1);p.shift(.025*sin(t*1.7),0);if(n%2){p.arm(1,1.55,.92,2.25,.3);p.arm(-1,.05,.12,.15)}else{p.arm(1,.45,.3,1.75,.62);p.arm(-1,.5,.28,1.7,.72)}p.look(.2*sin(t*.6),-.06)},
};
// Some people never simply talk.
export const speech:Record<string,(p:Pose,t:number)=>void>={
  moxie(p,t){const w=sin(t*8.5);p.shift(0,.035*Math.abs(w));p.plant(.04,.06);p.arm(1,2.65,.38+.34*w,.3+.12*w);p.arm(-1,.35,.5,1.2);p.add(CHEST,-.08,0,-.1);p.look(0,-.1,.08*w)},
  duke(p,t){const w=sin(t*6.2);p.plant(.06,.1);p.add(CHEST,.05+.05*w);p.arm(1,1.42+.14*w,.12,.32);p.arm(-1,.2,.42,2,.62);p.look(0,-.08)},
  nana(p,t){const w=sin(t*7.4);p.arm(1,1.75+.2*w,.22,.95+.25*w);hips(p,-1);p.look(0,.05*w,.08*w)},
  mime(p,t){acts.mime(p,t,Math.floor(t/2)%2)},
  preacher(p,t){acts.preacher(p,t*1.7,0)},
};
// How each temper covers ground, and what its arms insist on doing meanwhile.
export const gaits:Record<string,Gait>={
  surfer:{sway:1.5,arms:.85,bounce:1.3,lean:-.05},influencer:{sway:2.3,stride:1.05,arms:.8},kid:{bounce:3,lift:1.9,arms:1.5,out:.15},gym:{out:.38,arms:.75,sway:1.7,lean:-.06},retiree:{stride:.66,arms:.5,stoop:.3,bounce:.6},
  lifeguard:{lean:-.07,arms:1.1},tourist:{sway:1.7,arms:.7,out:.1},detector:{stride:.75,stoop:.24,bounce:.6},yogi:{bounce:.4,arms:.5,stride:.95},dancer:{bounce:2,sway:2.4,arms:1.4,out:.12},suit:{stride:1.1,arms:1.2,lean:.06,sway:.5},
  foodie:{sway:1.4,arms:.8},skater:{stoop:.1,bounce:1.6,sway:1.5,arms:1.1,out:.1},preacher:{stride:.8,arms:.6,bounce:.6},mime:{stride:.85,lift:3.4,bounce:2,stoop:.12},goon:{out:.3,sway:1.8,arms:.85},skeet:{stoop:.24,stride:.9},
};
export const carry:Record<string,(p:Pose,t:number,u:number)=>void>={
  influencer(p){p.arm(1,1.35,.2,.75,.2);p.level(1,-.2);p.add(HEAD,.05,.12,.12)},retiree(p){p.arm(-1,-.62,.42,1.25,.9)},tourist(p){p.arm(1,.75,.08,1.75,.55);p.look(0,-.05)},
  detector(p,t){const w=sin(t*2.4);p.add(CHEST,0,.36*w);p.add(HEAD,.16,-.2*w);p.arm(1,.52,.12,.34,.1);p.level(1,-.42)},yogi(p){p.arms(.85,.02,1.75,.72)},suit(p){p.arm(1,1.02,.62,2.38,.42);p.look(0,0,-.12)},
  foodie(p){p.arm(1,.62,.02,1.55,.42);p.level(1)},preacher(p){p.arm(1,.95,.2,1.35);p.level(1)},mime(p,t,u){for(const s of sides){p.arm(s,1.1+.3*cos(turn*u)*s,.25,1.7,.1);p.level(s,-1.1)}},
};

export type Bone={at:T.Vector3;q:T.Quaternion;transform:T.Matrix4};
const inv=new T.Matrix4(),d=new T.Vector3(),e1=new T.Vector3(),e2=new T.Vector3(),e3=new T.Vector3(),f1=new T.Vector3(),f2=new T.Vector3(),f3=new T.Vector3(),from=new T.Matrix4(),to=new T.Matrix4(),q=new T.Quaternion(),r=new T.Quaternion(),one=new T.Vector3(1,1,1);
const across=(out:T.Vector3,v:T.Vector3,axis:T.Vector3)=>out.copy(v).addScaledVector(axis,-v.dot(axis)).normalize();
// Two bones reach for a point with the elbow or knee held toward a pole. Hand or foot then keeps the pitch it is given.
export function reach(parent:Bone,upper:Bone,lower:Bone,end:Bone,b:number,target:T.Vector3,pole:T.Vector3,knee:boolean,pitch:number,yaw=0){
  const a=lower.at.length();inv.copy(parent.transform).invert();d.copy(target).applyMatrix4(inv).sub(upper.at);
  const n=clamp(d.length(),Math.abs(a-b)+.02,a+b-.001),bend=(PI-Math.acos(clamp((a*a+b*b-n*n)/(2*a*b),-1,1)))*(knee?1:-1);
  e1.set(0,-a-b*cos(bend),-b*sin(bend)).normalize();across(e2,e3.set(0,-1,0),e1);e3.crossVectors(e1,e2);
  f1.copy(d).normalize();d.copy(pole).transformDirection(inv);across(f2,d,f1);f3.crossVectors(f1,f2);
  from.makeBasis(e1,e2,e3);to.makeBasis(f1,f2,f3).multiply(from.transpose());upper.q.setFromRotationMatrix(to);lower.q.setFromAxisAngle(d.set(1,0,0),bend);
  upper.transform.compose(upper.at,upper.q,one).premultiply(parent.transform);lower.transform.compose(lower.at,lower.q,one).premultiply(upper.transform);
  end.q.setFromRotationMatrix(from.extractRotation(lower.transform)).invert().multiply(r.setFromAxisAngle(d.set(0,1,0),yaw).multiply(q.setFromAxisAngle(e3.set(1,0,0),pitch)));
  end.transform.compose(end.at,end.q,one).premultiply(lower.transform);
}
