import * as T from "three";
import type { Clip,Hold } from "../../../city/pose";
import type { ModelData } from "../../../city/model";
import type { Mount } from "../../../city/garage";
import { clamp,mix,smooth,wrap } from "../../../city/spatial";
import { rgb,type Paint,type RGB } from "../../../city/mesh";
import { chrome,Clay,cloth,enamel,gloss,metal,rubber,sides,tone,wood } from "./figures";
import { acts,Pose,stand } from "./poses";
import { jointed,run,type Light,type Puppet } from "./rig";
import { common } from "./shading";
import type { Troupe } from "./troupe";
import { suits,type Sculpting } from "./costumes";
import { crowd,folk,street } from "./crowd";

const {sin,cos,PI,abs,max,min,floor}=Math;
// What an actor remembers from one frame to the next.
export type Mind={clip?:Clip;hold?:Hold;since:number;held:number;open:number;gaze:[number,number];turn:number;mouth:number;blink:number;next:number;grip:[number,number];key:string;who?:string;doff?:T.Matrix4};
const minds=new WeakMap<Puppet,Mind>();
export const mind=(p:Puppet)=>{let m=minds.get(p);if(!m)minds.set(p,m={since:0,held:0,open:0,gaze:[0,0],turn:0,mouth:0,blink:0,next:1.5,grip:[.3,.3],key:""});return m};
export type Cue={who:string;clip?:Clip;hold?:Hold;t:number;dt:number;calm:boolean;talks:boolean;size:number;go:number;up?:number;film?:boolean};

// ---- Standing about. Everybody does nothing in their own way. While a film runs they settle on one of them: a listener breathes, blinks and looks at whoever speaks.
const turns=(c:Cue,t:number,every:number,of=99)=>c.calm||c.film?0:floor(t/every)%of;
const each=(f:(s:number)=>void)=>sides.forEach(f),beat=(t:number,a:number,b:number)=>smooth((t-a)/(b-a));
// One hand goes under the other arm and the other lies on top of it, so no finger has to pass through a sleeve.
const crossed=(p:Pose,t=0)=>{p.arm(1,.45,.12,1.75,1.25,.2);p.arm(-1,.72+.01*sin(t),.12,1.7,1.3,.2)},hips=(p:Pose,s:number)=>p.arm(s,-.42,.78,1.55,.9),clasp=(p:Pose,low=0)=>each(s=>p.arm(s,.3-low*.12,.0,.92-low*.3,.62,.1)),behind=(p:Pose)=>each(s=>p.arm(s,-.62,.1,.62,-.75,.1)),pocket=(p:Pose)=>each(s=>p.arm(s,.02,.3,1.22,.86,.2));
const still:Record<string,((p:Pose,c:Cue,t:number)=>void)|undefined>={
  // He owns the street and lets it stand on him.
  khan(p,c,t){
    stand(p,t*.55,{wide:.062,calm:c.calm});p.add(1,-.085);p.add(2,.045,.08*sin(t*.23));const n=turns(c,t,11,3);
    if(n===0)behind(p);else if(n===1){p.arm(-1,-.05,.16,.32,.1);p.arm(1,.38,.1,1.28,.72,.1)}else{p.arm(-1,.42,.06,1.12,.62);p.arm(1,.56,.05,1.26,.82,-.2)}
  },
  // Not one gram of it moves without a reason.
  vale(p,c,t){stand(p,t*.2,{wide:-.022,calm:true});p.shift(0,.008*sin(t*1.2)*(c.calm?0:.4));clasp(p,.35);p.add(1,-.03);p.look(0,.045,.055)},
  // A machine that has been told what a person does with its arms.
  invoice(p,c,t){const n=turns(c,t,2.7),k=c.calm||c.film?0:smooth((t/2.7-n)*7),at=(i:number)=>[0,.42,-.1,-.46,.16][((i%5)+5)%5],tilt=(i:number)=>[0,.16,0,-.13,.1][((i%5)+5)%5];p.plant(0,.045);p.shift(0,-.006);p.add(1,.035);each(s=>p.arm(s,.05,.26,.42,.05,-.1));p.look(mix(at(n-1),at(n),k),.05,mix(tilt(n-1),tilt(n),k))},
  gupta(p,c,t){stand(p,t*.8,{wide:.05,calm:c.calm});p.add(1,-.03);each(s=>hips(p,s));p.look(.1*sin(t*.4),-.05,.03)},
  // Nineteen hours into an eight hour day: held up by the clipboard, sorry about most of it.
  pip(p,c,t){
    stand(p,t*.7,{wide:.012,stoop:.12,calm:c.calm});const n=turns(c,t,6.5,4),nod=c.calm?0:smooth(sin(t*.52)*5-3.6);p.foot(1,.03,0,0,-.015);
    if(n===3){p.arm(1,1.18,.16,2.32,.62,-.2);p.look(0,.2,.1)}else if(n===1){p.arm(1,.62,.12,2.0,1.0);p.look(.3*sin(t*.8),.04)}else p.arm(1,.36,.02,1.42,.92);
    p.arm(-1,.3,.05,1.42,.86);p.add(1,.03);p.look(0,.08+.2*nod,.05);
  },
  crew(p,c,t){stand(p,t,{wide:.045,calm:c.calm});const n=turns(c,t,7,3);if(n===0)crossed(p,t);else if(n===1){p.arm(-1,1.02,.72,2.42,.36);p.arm(1,.1,.12,.35);p.look(-.2,.12,.08)}else{hips(p,-1);p.arm(1,-.02,.14,.28)}},
  mechanic(p,c,t){stand(p,t,{wide:.06,calm:c.calm});const w=sin(t*5);if(c.calm||c.film||floor(t/6)%2){hips(p,1);p.arm(-1,.1,.18,.4)}else{p.arm(1,.62+.05*w,.02,1.42,.62);p.arm(-1,.62-.05*w,.02,1.42,.62);p.look(0,.24)}},
  zip(p,c,t){stand(p,t,{wide:.03,stoop:.045,calm:c.calm});pocket(p);p.look(.12*sin(t*.37),.03)},
};
const pace:Record<string,number>={duke:4,nana:3.8,ferro:4.2,moxie:3.2,skeet:2.2};
export const knows=(who:string)=>who in still||who in pace;
export function rest(p:Pose,c:Cue){
  const t=c.calm?0:c.t,f=still[c.who],n=f?0:turns(c,t,pace[c.who]??5);if(f)f(p,c,t);else{stand(p,t,{calm:c.calm});if(c.hold!=="record")acts[c.who]?.(p,c.film?0:t,n)}
  return c.who+(f?"":n);
}
// Nobody in this film talks alike either.
const speaks:Record<string,((p:Pose,t:number)=>void)|undefined>={
  khan(p,t){const a=sin(t*2.1),b=smooth(.5+sin(t*1.15));p.arm(1,mix(.45,.95,b),.22,mix(1.3,1.05,b),.2-.4*b,-.35*b);p.arm(-1,-.62,.1,.62,-.75);p.add(1,.02*a,.06*a);p.look(0,.03*sin(t*4.3),.03*a)},
  vale(p,t){p.arm(1,.52,.04,1.5+.06*sin(t*3),.42,-.25+.1*sin(t*2.6));p.look(.03*sin(t*1.7),.02*sin(t*3.1))},
  invoice(p,t){p.arm(1,.3,.2,1.5,0,-.2);p.look(0,0,.12*sin(floor(t*1.5)*2.4))},
  gupta(p,t){const w=sin(t*6.5);p.arm(1,1.15+.16*w,.12,1.35+.2*w,.1,-.2);p.look(0,.06*w,.03*w);p.add(1,.06)},
  pip(p,t){const a=sin(t*5.6),b=sin(t*3.9+1);p.arm(1,.62+.1*a,.3,1.75+.16*b,.1,-.55);p.shift(0,-.012);p.look(.12*sin(t*2.3),.05*sin(t*7.1)+.03,.1*b)},
  zip(p,t){const a=sin(t*4.7),b=sin(t*3.1+1);p.arm(1,.52+.16*a,.26,1.36+.22*b,.05,-.4);p.arm(-1,.4+.16*b,.24,1.2-.2*a,.05,-.35);p.look(.05*b,.05*sin(t*6.1),.05*a)},
};
function say(p:Pose,c:Cue){const t=c.calm?0:c.t,f=speaks[c.who];if(f)f(p,t);else{const a=sin(t*4.6),b=sin(t*3.3+1);p.arm(1,.6+.2*a,.24,1.4+.25*b,.12,-.3);p.look(0,.05*sin(t*6.4),.05*a)}}

// ---- The moves a scene can ask for. `n` is seconds since it was asked. `g` is the hand that is free.
type Move=(p:Pose,c:Cue,t:number,n:number,g:number)=>void;
// Short legs keep their knees bent, so the feet come in.
const seat=(p:Pose,c:Cue,back:number,z=.36)=>{p.shift(0,.535/c.size-p.hip,-.02);p.set(0,-back*.5);const down=.535/c.size-p.ankle,l=min(z/c.size,Math.sqrt(max(0,(.9*(p.thigh+p.shin))**2-down*down)));p.foot(-1,l+.02,0,0,.05);p.foot(1,l-.03,0,0,.05)};
// A hand lies on its own thigh, `on` of the way to the knee, wherever leg and back have gone. Called last. Stout legs lift it, and so does a long skirt.
let stout=0;
const lay=(p:Pose,s:number,on=.66)=>{
  const {a,thigh:L}=p,h=a[0],c=h+a[3],f=-a[s<0?9:27]-h,z=on*L*sin(f)+(.1+stout)*cos(f)-.09*sin(h)-.335*sin(c),y=-on*L*cos(f)+(.1+stout)*sin(f)-.09*cos(h)-.335*cos(c),d=clamp(Math.hypot(z,y),.12,.485);
  const bend=PI-Math.acos((.26**2+.23**2-d*d)/(2*.26*.23)),up=Math.atan2(z,-y)-Math.acos(clamp((.26**2+d*d-.23**2)/(2*.26*d),-1,1)),way=.23*sin(bend),inward=clamp(.06/way,0,.4);
  p.arm(s,up+c,(inward*way-.05)/(.26+.23*cos(bend)),bend,inward,f-up-bend-.12);p.a[(s<0?8:14)*3+1]=-s*1.25;
};
const moves:Partial<Record<Clip,Move>>={
  sit(p,c,t){
    const b=sin(t*1.7)*.01;seat(p,c,.1);p.set(1,.06+b,.03*sin(t*.4));p.set(2,-.02);
    if(c.who==="khan"){p.foot(1,.3,.0,0,.12);p.foot(-1,.42,0,0,.1);p.set(1,-.12+b);p.arm(-1,.2,.5,.9,.1)}
    if(c.who==="vale"){p.a[27]-=.18;p.a[28]=0;p.leg(1,1.72,-.3,1.25,.3);each(s=>p.arm(s,.52,-.02,1.02,.55))}
    else each(s=>{if(s>0||c.who!=="khan")lay(p,s)});
  },
  slump(p,c,t){const b=sin(t*1.3)*.012;seat(p,c,-.12,.42);p.shift(0,0,.05);p.set(1,.52+b);p.set(2,.34+b,.06*sin(t*.3));each(s=>{p.arm(s,.95-b,.06,.95,.3,.2)})},
  lean(p,c,t){const b=sin(t*1.5)*.01;p.shift(0,-.055,.12);p.set(0,-.16);p.foot(1,.24,0,0,.03);p.foot(-1,-.12,.2,.35,.03);p.set(1,-.03+b);p.set(2,.16,.14*sin(t*.4));if(!c.hold)crossed(p,t);else p.arm(-1,.05,.2,.9,.5)},
  // Nobody folds their arms around an umbrella: whatever is in one hand stays there, and the other goes to the hip.
  arms(p,c,t){const h=c.hold&&carries[c.hold];stand(p,t,{wide:.055,calm:c.calm});if(h&&!h.both){hips(p,-h.s);h.arm(p,c,t)}else crossed(p,t);p.add(1,-.03);p.look(.08*sin(t*.5),.02)},
  shrug(p,c,t,n){const k=beat(n,0,.28)*(1-beat(n,1.15,1.7));rest(p,c);if(k>0){each(s=>{const o=s<0?18:36;for(const [i,v] of [[0,-.38],[1,s*.55],[2,s*.34],[3,-1.62],[6,.5]])p.a[o+i]=mix(p.a[o+i],v,k)});p.add(1,-.03*k);p.look(.1*k,-.05*k,.2*k);p.shift(0,.012*k)}},
  point(p,c,t,_n,g){stand(p,t,{wide:.05,calm:c.calm});p.foot(g,.16,0,0,.03);p.foot(-g,-.12,0,0,.05);p.add(1,.05,-g*.22);p.arm(g,1.3+.012*sin(t*2.2),.06,.08,.02,-.08);p.arm(-g,-.1,.2,.6,.1);p.look(g*.18)},
  wave(p,c,t,_n,g){stand(p,t,{calm:c.calm});const w=sin(t*7.5);p.arm(g,2.35,.42+.12*w,.55+.18*w,0,-.1);p.a[(g<0?8:14)*3+2]=.3*w;p.add(1,-.03,0,-g*.05);p.look(0,-.06,g*.05)},
  clap(p,c,t){stand(p,t,{calm:c.calm});const w=c.calm?.5:.5+.5*sin(t*13);each(s=>p.arm(s,.86,.0,1.28,.5-.24*w,.05));p.look(0,-.02+.02*w)},
  bow(p,c,_t,n){const k=beat(n,.05,.75)*(1-beat(n,1.7,2.5));stand(p,0,{wide:-.02,calm:true});p.shift(0,-.02*k,-.1*k);p.set(0,.55*k);p.foot(-1,0,0,0,-.01);p.foot(1,0,0,0,-.01);p.set(1,.32*k);p.set(2,.12*k);p.arm(-1,mix(0,-.55,k),.14,mix(.25,.9,k),-.5*k);p.arm(1,mix(0,.75,k),.05,mix(.25,1.45,k),.85*k)},
  kneel(p,c,t){p.shift(0,.47-p.hip,.02);p.foot(-1,.33,0,0,.05);p.foot(1,-.35,.045,1.2,.04);p.set(1,.14+.012*sin(t*1.6));p.set(2,.1);if(c.hold){p.arm(-1,.72,.12,.75,.1);p.arm(1,.55,.12,1.0,.3)}else{lay(p,-1,.8);p.arm(1,.12,.14,.5,.2)}},
  write(p,c,t){if(!c.calm)p.shift(.01*sin(t*.5),0);stand(p,t*.4,{wide:.03,calm:true});p.arm(-1,.62,.1,1.55,.42,-.1);const w=c.calm?0:sin(t*9)*.035*(sin(t*1.1)>-.6?1:0);p.arm(1,.78+w*.4,.06,1.5+w,.62+w,.25);p.add(1,.08);p.look(-.1,.4+.03*sin(t*1.1))},
  // With nothing in his hands he is reading what lies in front of him, and leans on it.
  read(p,c,t){stand(p,t*.5,{wide:.03,calm:c.calm});each(s=>c.hold?p.arm(s,.72,.06,1.32,.36,-.1):p.arm(s,.5,.1,.34,.06,-.1));p.add(1,c.hold?.05:.17);p.look(.05*sin(t*1.4),.38)},
  phone(p,c,t,_n,g){stand(p,t*.7,{wide:.04,calm:c.calm});p.arm(g,1.02,.62,2.38,.42);p.arm(-g,.32,.1,1.42,.72);p.look(-g*.1,.03,-g*.13)},
  push(p,c,t){stand(p,t,{calm:true});p.foot(-1,.18,0,0,.04);p.foot(1,-.2,0,.12,.04);p.set(0,.12);p.set(1,.2);p.set(2,-.24);each(s=>p.arm(s,1.02,.02,.62,.02,-.55))},
  carry(p,c,t){stand(p,t,{wide:.05,calm:c.calm});p.add(1,-.09);each(s=>p.arm(s,.55,.08,1.28,.12,.1))},
  pat(p,c,t,_n,g){stand(p,t,{calm:c.calm});const w=c.calm?.5:max(0,sin(t*5.2));p.arm(g,1.28-.13*w,.1,.42+.1*w,.12,.2);p.a[(g<0?8:14)*3+2]=-g*.9;p.look(g*.08,.03);p.add(1,.05,-g*.12)},
  listen(p,c,t){rest(p,c);p.add(1,.05);p.look(0,.03+(c.calm?0:.09*max(0,sin(t*2.6))*(sin(t*.55)>.35?1:0)),.09)},
  cheer(p,c,t){const w=c.calm?0:sin(t*6),h=max(0,w);stand(p,0,{wide:.06,calm:true});p.shift(0,-.03+.07*h);p.plant(.03,.06);each(s=>p.arm(s,2.55+.18*w,.42,.42+.15*w,0,-.1));p.set(1,-.1);p.set(2,-.16,.06*w)},
  argue(p,c,t){const a=sin(t*5.2),b=sin(t*3.4+.6),k=smooth(.5+1.4*sin(t*.9));stand(p,t,{wide:.05,calm:c.calm});p.foot(1,.12,0,0,.04);p.foot(-1,-.1,0,0,.05);p.add(1,.13,.09*b);p.arm(1,mix(.75,1.25,k)+.16*a,.2,mix(1.4,.75,k),.05,-.4);p.arm(-1,.55+.18*b,.34,1.3-.2*a,-.1,-.45);p.look(.05*b,-.02+.07*a,.05*a)},
  salute(p,c,_t,n,g){const k=beat(n,0,.32);stand(p,0,{wide:-.02,calm:true});p.arm(g,1.42*k,mix(.12,.95,k),mix(.2,2.28,k),mix(0,.36,k),-.12*k);p.arm(-g,0,.05,.08);p.add(1,-.06);p.set(2,0)},
  reach(p,c,t,n,g){const k=beat(n,0,.5);if(c.hold&&gives.has(c.hold))g=-g;stand(p,t*.5,{calm:c.calm});p.foot(g,.14*k,0,0,.03);p.foot(-g,-.1*k,0,0,.04);p.arm(g,1.15*k,.06,mix(.24,.32,k),.02,-.05);p.a[(g<0?8:14)*3+1]=-g*1.1*k;p.arm(-g,-.08,.14,.35);p.add(1,.12*k,-g*.12*k);p.look(0,.04*k)},
  // A hand goes to the brow for one look and comes down again. Two of them would never.
  // Something high up is holding everybody's attention.
  up(p,c,t){stand(p,t*.4,{calm:c.calm});p.add(1,-.15,.04*sin(t*.5));p.look(.05*sin(t*.7),-.52+.02*sin(t*1.1))},
  look(p,c,t,n){
    const proud=c.who==="khan"||c.who==="vale",k=smooth(.5+1.6*sin(t*.55)),w=mix(-.62,.62,k)*(proud||c.film?.3:1),up=proud||c.calm||c.film?0:beat(n,.1,.45)*(1-beat(n,1.7,2.3));stand(p,t*(proud?.5:1),{wide:proud?.04:0,calm:c.calm});
    p.arm(1,mix(.04,1.55,up),mix(.13,.62,up),mix(.34,2.2,up),mix(.06,.3,up),.1*up);p.arm(-1,-.05,.16,.3);p.add(1,-.02,w*.35);p.look(c.calm?0:w*.7,proud?.07:-.03);
  },
};
// Which hand a thing lives in, how the arm carries it, and how it lies. `true` things stay upright whatever the wrist does.
type Carry={s:number;arm:(p:Pose,c:Cue,t:number)=>void;at:[number,number,number];turn:[number,number,number];level?:boolean;grip?:number;both?:boolean;busy?:Clip[]};
// Small things are handed over by the hand that has them.
const offer=(p:Pose)=>{p.arm(1,1.15,.06,.32,.02,-.05);p.arm(-1,-.08,.14,.35)};
const talkTo=(c:Cue,p:Pose,s:number)=>{if(c.talks||c.clip==="argue"){p.arm(s,1.18,.24,2.12,.42);return true}return false};
// Flat things are held by their lower edge, with the fingers behind and the picture outwards, and can be handed over.
const gives=new Set<Hold>(["envelope","bill","sleeve","record","card","form","statement","keys","photo","glasses","clipboard"]),wide=new Set(["sleeve","form","statement","can","account","record"]),both=(p:Pose,c:Cue,up:number,bend:number,w:number)=>each(s=>{if(s>0&&c.clip==="write")return;p.arm(s,up,.04,bend,w);p.level(s,-1.75)});
// A page to be read before it is signed.
const sheaf:Carry={s:1,both:true,at:[0,0,0],turn:[-.42,0,0],level:true,grip:.75,arm(p,c){if(c.clip==="reach")return;both(p,c,.24,1.52,.24);p.look(0,.36)}};
export const carries:Record<Hold,Carry>={
  umbrella:{s:1,at:[0,0,0],turn:[-.06,0,.05],level:true,grip:1.25,arm(p,c,t){p.arm(1,.5,.08,1.72+.02*sin(t*1.7),.2);p.level(1,-PI/2)}},
  folded:{s:1,at:[0,0,0],turn:[PI-.1,0,.04],level:true,grip:1.25,arm(p){p.arm(1,.18,.2,.34,0);p.level(1,-.5)}},
  clipboard:{s:-1,at:[.02,-.03,.02],turn:[-.8,PI-.14,0],level:true,grip:.9,arm(p,c){if(c.clip==="reach")p.arm(-1,1.1,.06,.5,.05,-.05);else if(c.clip==="write"||c.clip==="read")p.arm(-1,.66,.08,1.5,.4,-.1);else p.arm(-1,.28,.05,1.66,.34)}},
  bolt:{s:1,at:[0,0,0],turn:[.15,0,.1],level:true,grip:1.05,arm(p,c,t){p.arm(1,2.72+.03*sin(t*1.3),.1,.3,.04);p.level(1,-PI/2);p.add(2,-.1)}},
  phone:{s:1,at:[0,-.02,0],turn:[-.6,PI,0],level:true,grip:.95,arm(p,c){if(c.clip==="phone")return;p.arm(1,.72,.05,1.52,.34);p.level(1,-1.9);p.add(2,.26)}},
  // Held low in both hands, and looked at for longer than a picture takes.
  photo:{s:1,both:true,at:[0,-.02,0],turn:[-.62,PI,0],level:true,grip:.95,arm(p,c,t){each(s=>{p.arm(s,.6,.04,1.42,.2+(s<0?.02:0));p.level(s,-1.5)});p.add(1,.05);p.look(.03*sin(t*.4),.36+.015*sin(t*.9))}},
  // Thirty centimetres of cardboard, held by one edge with the front of it towards whoever is looking.
  record:{s:-1,at:[-.1,-.095,.02],turn:[-.2,-.1,0],level:true,grip:.8,arm(p){p.arm(-1,.5,.06,1.42,.3)}},
  // A phone up in front of the face, sideways, filming.
  film:{s:1,both:true,at:[0,-.02,0],turn:[-.08,PI,-PI/2],level:true,grip:.9,arm(p,c,t){p.arm(1,1.18,.02,1.2,.56);p.arm(-1,1.18,.02,1.2,.56);each(s=>p.level(s,-1.2));p.look(.05*sin(t*.6),.02)}},
  camera:{s:1,both:true,at:[0,0,0],turn:[0,0,0],level:true,grip:1.1,arm(p,c,t){p.arm(1,1.05,.12,1.92,.22);p.level(1,-PI/2);p.arm(-1,1.1,.06,1.55,.5);p.level(-1,-PI/2);p.set(2,.03,.02*sin(t*.7),.1)}},
  envelope:{s:1,at:[0,-.05,0],turn:[-.5,.1,0],level:true,grip:.75,arm(p,c){if(c.clip==="reach"){
    // Kept for years, so she holds it up beside her face.
    if(c.who==="gupta"){p.arm(1,.84,.2,1.42,.02);p.level(1,-1.7)}return}if(c.clip==="carry"){both(p,c,.42,1.5,.18);return}p.arm(1,.5,.08,1.32,.24);p.level(1,-1.75)}},
  sleeve:{s:1,both:true,at:[0,0,0],turn:[-.2,0,0],level:true,grip:.75,arm(p,c){if(c.clip!=="reach")both(p,c,.42,1.52,.06)}},
  card:{s:1,at:[0,0,0],turn:[-.3,.1,0],level:true,grip:.75,arm(p,c){if(c.clip==="reach")return;p.arm(1,.62,.08,1.6,.3);p.level(1,-1.75)}},
  form:sheaf,statement:sheaf,
  can:{s:1,both:true,at:[0,0,0],turn:[-.3,0,0],level:true,grip:.6,arm(p,c){both(p,c,.42,1.45,.08);if(!c.talks)p.look(0,.34)}},
  account:{s:1,both:true,at:[0,0,0],turn:[-.05,0,0],level:true,grip:.8,arm(p,c){both(p,c,.5,1.5,.14);p.look(0,.3)}},
  // Her fists are inside them, whichever one is up. The pads hinge at the shoulder, as in props.ts, and so does this.
  pads:{s:1,both:true,at:[0,0,0],turn:[0,0,0],grip:1.35,arm(p,c){each(s=>{const t=c.up??0,up=max(0,-s*t);p.arm(s,.94-(.62-up*1.02+max(0,s*t)*.4),.06,1.26-up*.2);p.level(s,-1.7+up*.2)})}},
  torch:{s:-1,at:[0,0,0],turn:[.1,0,0],level:true,grip:1.25,arm(p,c,t){p.arm(-1,.2,.14,1.2+.02*sin(t*1.4),.05);p.level(-1,-.5)}},
  cup:{s:1,at:[0,0,0],turn:[0,0,0],level:true,grip:.95,arm(p,c,t){const k=c.calm||c.talks?0:smooth(sin(t*.62)*4-2.9);p.arm(1,mix(.42,1.05,k),mix(.08,.2,k),mix(1.42,2.05,k),mix(.25,.62,k));p.level(1,-PI/2-.5*k);p.add(2,-.1*k)}},
  megaphone:{s:1,at:[0,0,0],turn:[-.08,0,0],level:true,grip:1.2,arm(p,c){if(!talkTo(c,p,1)){p.arm(1,.12,.16,.4)}p.level(1,-PI/2)}},
  case:{s:1,at:[0,-.0,0],turn:[0,0,0],level:true,grip:1.3,arm(p){p.arm(1,.02,.13,.1);p.level(1,0)}},
  clapper:{s:-1,both:true,at:[0,-.02,0],turn:[-.12,0,0],level:true,grip:.9,arm(p){p.arm(-1,1.02,.02,1.1,.38);p.level(-1,-PI/2);p.arm(1,1.42,.04,1.02,.42);p.level(1,-1.9);p.add(2,.05)}},
  pen:{s:1,at:[0,-.02,.03],turn:[.7,.3,0],level:true,grip:1,arm(p,c){if(c.clip==="reach")offer(p);else if(c.clip!=="write")p.arm(1,.5,.08,1.5,.3)}},
  keys:{s:1,at:[0,-.01,.0],turn:[0,0,0],level:true,grip:.9,arm(p,c,t){p.arm(1,.85,.08,1.18,.12);p.level(1,-PI/2+.05*sin(t*5))}},
  bill:{s:1,at:[0,-.02,0],turn:[-.45,0,0],level:true,grip:.8,arm(p,c){if(c.clip==="reach")return;p.arm(1,.38,.05,1.5,.3);p.level(1,-1.75);p.add(2,.24)}},
  // By the end of one arm, open, so both lenses are clear of the fingers.
  glasses:{s:1,at:[.02,-.03,.065],turn:[-.2,0,0],level:true,grip:.85,arm(p,c){if(c.clip==="reach")offer(p);else p.arm(1,.98,.05,2.02,.34)}},
  // On his head while he pretends to sleep. The moment he sits up, the hand goes to the brim and brings it down into his lap.
  hat:{s:1,at:[0,0,0],turn:[0,0,0],grip:.8,arm(p,c){if(c.clip==="slump"){p.look(0,.12);return}const n=c.up??9,k=beat(n,.1,.6),d=beat(n,.85,1.7);p.arm(1,mix(mix(.5,1.62,k),.62,d),mix(.1,.5,k)*(1-d*.8),mix(mix(.62,1.98,k),1.15,d),mix(.2,.3,k));p.add(2,.2*(1-d))}},
  wrench:{s:1,at:[0,0,0],turn:[.35,0,.1],level:true,grip:1.25,arm(p){p.arm(1,.22,.16,1.05,.1);p.level(1,-1.25)}},
  mic:{s:1,at:[0,0,0],turn:[-.55,0,.0],level:true,grip:1.2,arm(p,c){if(c.talks)p.arm(1,.95,.14,2.02,.5);else if(c.clip==="reach")offer(p);else p.arm(1,.62,.08,1.55,.4);p.level(1,-PI/2)}},
};
// What some of the crowd are never without.
export const habits:Record<string,Carry>={
  suit:{s:1,at:[0,-.02,0],turn:[.25,1.35,.12],grip:.9,arm(p){p.arm(1,1.02,.62,2.38,.42)}},
  influencer:{s:1,at:[0,-.02,0],turn:[-.12,PI,0],grip:.9,arm(p){p.arm(1,1.75,.3,.5,.12);p.level(1,-2.5)}},
  foodie:{s:1,at:[0,0,0],turn:[0,0,0],grip:.95,arm(p){p.arm(1,.52,.06,1.58,.34);p.level(1,-PI/2)}},
  detector:{s:1,at:[0,0,0],turn:[0,0,0],grip:1.25,arm(p){p.arm(1,.42,.14,.55,.05);p.level(1,-1.0)}},
  preacher:{s:1,at:[0,0,0],turn:[-.04,0,.03],grip:1.25,arm(p){p.arm(1,.62,.22,1.7,.05);p.level(1,-PI/2)}},
};
export function wield(p:Pose,b:Puppet,c:Cue){const h=habits[c.who];if(!h)return;h.arm(p,c,c.t);mind(b).grip[1]=h.grip!}
const legs=new Set<Clip>(["sit","slump","lean","kneel"]),busy=new Set<Clip>(["arms","clap","shrug","push","carry","cheer","read"]),jobs=new Set<Clip>([...busy,"argue","phone","write","slump","kneel","bow","salute","reach","pat","point","wave","look","listen"]);
// One body, from what it was told and what it was given. Returns a name for the pose so a change can be blended.
export function play(p:Pose,b:Puppet,c:Cue){
  const m=mind(b),t=c.calm?0:c.t;
  if(m.clip!==c.clip){m.clip=c.clip;m.since=0}else m.since+=c.dt;
  m.who=c.who;if(m.hold!==c.hold){m.hold=c.hold;m.held=0}else m.held+=c.dt;
  const h=c.hold&&carries[c.hold],g=h?-h.s:1;let key=c.clip??"";
  if(c.go>.35){
    // On the move only the arms are asked for. The legs know what to do.
    if(c.clip==="push")each(s=>p.arm(s,1,.02,.6,.02,-.5));else if(c.clip==="carry")each(s=>p.arm(s,.55,.08,1.28,.12,.1));else if(c.clip==="phone")p.arm(g,1.02,.62,2.38,.42);
  }else if(c.clip){stout=max(0,-(b.byName.get("FingerL")?.at.y??0)-.0896)*3+(c.who==="gupta"?.11:0);const move=moves[c.clip];if(move)move(p,c,t,m.since,g);else rest(p,c)}
  else key=rest(p,c);
  // Talking moves the arms, unless they already have a job.
  if(c.talks){if(c.go<.35&&!(c.clip&&jobs.has(c.clip)))say(p,c);key+="says"}
  if(c.hold==="hat")c.up=m.since;
  // What is in both hands stays in both hands, whatever they would rather be doing.
  if(h&&(h.both||!c.clip||c.clip==="read"||!busy.has(c.clip)||["clipboard","bill","card","envelope"].includes(c.hold!))){
    h.arm(p,c,t);key+=c.hold;
    // Read from one hand, a page leaves the other with nothing to do.
    if(c.clip==="read"&&!h.both)p.arm(-h.s,-.04,.13,.34,.06,.05);
  }
  // Eyes first, then the head, then nothing else.
  if(!(c.clip&&["read","write","slump","bow","salute",c.film?"":"look"].includes(c.clip)))p.a[7]=clamp(p.a[7]*.5+m.turn,-1.1,1.1);
  m.key=key;const loose=legs.has(c.clip as Clip)?.35:.28;
  const fist:[number,number]=c.who==="gupta"&&!c.clip&&!c.hold?[1.45,1.45]:c.clip==="clap"||c.clip==="salute"||c.clip==="point"||c.clip==="bow"?[.06,.06]:c.clip==="push"?[1.1,1.1]:[loose,loose];
  if(h){fist[h.s<0?0:1]=h.grip!;if(h.both)fist[h.s<0?1:0]=1}if(c.clip==="phone")fist[g<0?0:1]=.9;
  for(const i of [0,1])m.grip[i]+=(fist[i]-m.grip[i])*min(1,c.dt*9);
  return key;
}

// In the other seat: hands on the knees, eyes out of the window, and a grab for something solid when the corner is taken too fast.
export function ride(p:Pose,b:Puppet,c:Cue,slide:number,surge:number,pillion:boolean){
  const m=mind(b),t=c.calm?0:c.t,k=c.calm?0:smooth((abs(slide)-.22)*4+max(0,abs(surge)-.12)*5)*smooth((c.go-5)/4);m.since+=c.dt;m.open+=(k-m.open)*min(1,c.dt*(k>m.open?9:2));const g=m.open;
  if(pillion){p.look(m.turn*.6,0);for(const i of [0,1])m.grip[i]=.7;return}
  const out=smooth(.5+1.7*sin(t*.31)),stiff=c.who==="invoice"?.1:c.who==="vale"?.4:1;
  p.arm(-1,mix(.48,1.25,g),.08,mix(.72,.5,g),mix(.18,0,g),.1);p.arm(1,mix(.45,1.75,g),mix(.1,.5,g),mix(.78,1.35,g),.18,.1);
  if(c.who==="khan"&&g<.3)p.arm(-1,.25,.42,.95,.1);
  if(c.talks&&g<.4)p.arm(1,.75+.15*sin(t*4),.2,1.35,.1,-.3);
  if(c.hold)carries[c.hold].arm(p,c,t);
  p.add(1,-.05*g,0,-slide*.16*stiff);p.look(clamp((c.talks?0:mix(-.75,.15,out)*stiff)*(1-g)+m.turn*.5,-1.1,1.1),.03+.05*sin(t*.7)*stiff,slide*.2);
  for(const i of [0,1])m.grip[i]+=((c.hold&&i===1?carries[c.hold].grip!:mix(.35,1.2,g))-m.grip[i])*min(1,c.dt*9);
}

// ---- Faces.
type Look={to?:{x:number;y:number;z:number};x:number;y:number;z:number;yaw:number;talks:boolean;dt:number;t:number;calm:boolean;who:string;asleep?:boolean};
const q=new T.Quaternion(),e=new T.Euler(),one=new T.Vector3(1,1,1),size=one.clone(),v=new T.Vector3(),s3=new T.Vector3();
const lids:Record<string,number>={pip:.2,khan:.13,vale:.1,skeet:.16,ferro:.14,gupta:.06,nana:.04};
export const grip=(b:Puppet,k:number,dt:number)=>{const m=mind(b);for(const i of [0,1])m.grip[i]+=(k-m.grip[i])*min(1,dt*12)};
// Runs after the bones are set and before anything is worked out from them.
export function face(b:Puppet,o:Look){
  const j=b.byName,jaw=j.get("Jaw");if(!jaw)return;const m=mind(b),{dt,t}=o,head=b.data.joints.findIndex(k=>k.name==="Head"),h=b.data.joints[head].offset[1];
  let yaw=0,pitch=0;if(o.to){const dx=o.to.x-o.x,dz=o.to.z-o.z,d=Math.hypot(dx,dz);yaw=wrap(Math.atan2(dx,dz)-o.yaw);pitch=-Math.atan2(o.to.y-o.y,d);if(abs(yaw)>1.75||d<.3)yaw=pitch=0}
  // Now and then the eyes go somewhere else, as eyes do.
  const n=floor(t/2.9),stray=!o.calm&&(sin(n*12.9)*43758.5)%1;if(stray&&abs(stray)>.74&&t%2.9<.7){yaw+=stray>0?.42:-.42;pitch+=.08}
  const near=clamp(yaw,-1.35,1.35),want=clamp(near*.72,-.95,.95);m.turn+=(want-m.turn)*min(1,dt*(o.calm?2.5:4.5));
  const a=b.byName.get("Head")!.q;e.setFromQuaternion(a,"YXZ");const ex=clamp(near-m.turn*1.0,-.5,.5),ey=clamp(pitch-e.x*.6,-.28,.3);
  m.gaze[0]+=(ex-m.gaze[0])*min(1,dt*22);m.gaze[1]+=(ey-m.gaze[1])*min(1,dt*22);
  for(const n of ["EyeL","EyeR"])j.get(n)!.q.setFromEuler(e.set(m.gaze[1],m.gaze[0],0,"YXZ"));
  // A blink every few seconds, and one with every big look.
  m.next-=dt;if(m.next<0){m.blink=1;m.next=1.7+3.4*abs(sin(t*7.7+head+h*40))}m.blink=max(0,m.blink-dt*6.5);
  const shut=o.asleep?1:max(smooth(1-abs(m.blink-.5)*2.2),(lids[o.who]??.02)+clamp(m.gaze[1],-.1,.3)*.6);j.get("Lids")!.q.setFromEuler(e.set(shut*.74,0,0));
  // Mouths follow the voice: open on the vowel, shut between words.
  const voice=o.talks?clamp(.2+.55*abs(sin(t*9.7))*abs(sin(t*5.3+1))+.35*max(0,sin(t*14.3))*(sin(t*2.7)>-.5?1:.2)):0;m.mouth+=(voice-m.mouth)*min(1,dt*22);
  jaw.q.setFromEuler(e.set(m.mouth*.2,0,0));j.get("Lip")!.q.setFromEuler(e.set(m.mouth*.085,0,0));
  const up=(o.talks?.0032*max(0,sin(t*3.1))+.0012:0)+.0022*max(0,-m.gaze[1])*3,rest=b.data.joints;
  for(const s of sides){const k=j.get(s<0?"BrowL":"BrowR")!,i=rest.findIndex(x=>x.name===k.name);k.at.y=rest[i].offset[1]+up*(o.who==="khan"&&s>0?1.9:1)-.0025*smooth(shut*1.2-.2)*(m.blink>0?1:0);k.q.setFromEuler(e.set(0,0,s*(o.talks?.09*sin(t*2.3):0)))}
}
// Fingers, coat tails and skirts hang from bones that other code may have moved since.
export function follow(b:Puppet,leap=0){
  const m=mind(b),J=b.joints,D=b.data.joints,turn=(s:string)=>{const k=b.byName.get("Thigh"+s);return k?e.setFromQuaternion(k.q,"XYZ"):e.set(0,0,0)},thigh=(s:string)=>turn(s).x;
  for(let i=1;i<J.length;i++){
    const j=J[i],n=j.name,hand=n[n.length-1]==="L"?0:1,s=hand?1:-1;
    if(n.startsWith("Finger"))j.q.setFromEuler(e.set(0,0,-s*m.grip[hand]));
    else if(n.startsWith("Tip"))j.q.setFromEuler(e.set(0,0,-s*m.grip[hand]*1.15));
    // Front tails ride the thigh, out to the side as well. Back tails trail it, or are sat on. Over a knee the cloth gathers, so no corner stands out past it.
    else if(n.startsWith("Coat")){const a=n[5]?thigh(n[5]):(thigh("L")+thigh("R"))/2,front=n[4]==="F",out=front?max(.02,s*turn(n[5]).z+.015):.05,x=front?min(0,a)*.8:min(0,a)<-1.1?a*.96:max(0,a)*.9+.12*min(0,a);j.q.setFromEuler(e.set(x+(front?-leap*.3:leap),0,s*out+s*.05*abs(leap)));size.set(1,front?1-.24*smooth(-x*1.1-.3):1,1)}
    // Where a sleeve is sewn in: at the shoulder, but it never turns.
    else if(n.startsWith("Sleeve"))j.at.copy(b.byName.get("Arm"+n[6])!.at);
    else continue;
    j.transform.compose(j.at,j.q,size).premultiply(J[D[i].parent].transform);size.copy(one);
  }
}

// Windows with somebody behind them are drawn again as real glass: a dark tint, and more sky the flatter you look at it.
export function glaze(t:Troupe,light:Light,{roof,well,belt}:Seat,behind:boolean){
  const {hatch}=t.mesh.material.uniforms;if(roof)hatch.value.set(roof[0],behind?roof[1]:99,roof[2],roof[3]);if(t.pane)return;if(well)t.mesh.material.uniforms.well.value.set(.86,belt+.04,well[0]-well[1],well[0]+well[1]);const p=t.pane=new T.Mesh(t.mesh.geometry,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{...light,hatch,troupe:{value:t.map},ratio:t.mesh.material.uniforms.ratio},
    vertexShader:`attribute vec4 paint;attribute vec4 facing;attribute float joint;uniform float ratio;uniform vec4 hatch;uniform highp sampler2D troupe;varying vec3 spot;varying vec3 bend;varying vec3 part;
vec4 cell(int i){return texelFetch(troupe,ivec2(i,gl_InstanceID),0);}
void main(){int b=int(joint+.1)*3;vec4 at=vec4(position*ratio,1.);spot=vec3(dot(cell(b),at),dot(cell(b+1),at),dot(cell(b+2),at));bend=vec3(dot(cell(b).xyz,facing.xyz),dot(cell(b+1).xyz,facing.xyz),dot(cell(b+2).xyz,facing.xyz));
  bool pane=paint.g>=.2&&floor(floor(facing.w*127.+.5)*.2)==14.,top=joint<.5&&at.y>hatch.y&&facing.y>.5;part=pane?vec3(0.,0.,hatch.z*.5+hatch.w*.5):at.xyz;
  gl_Position=cell(96).a<-.5&&(pane||top)?projectionMatrix*viewMatrix*vec4(spot,1.):vec4(2.,2.,2.,1.);}`,
    fragmentShader:`varying vec3 spot;varying vec3 bend;varying vec3 part;uniform vec4 hatch;${common}
void main(){if(abs(part.x)>hatch.x||part.z<hatch.z||part.z>hatch.w)discard;vec3 v=normalize(spot-cameraPosition),n=normalize(bend),r=reflect(v,n);float f=pow(1.-abs(dot(v,n)),4.);
  vec3 c=mix(vec3(.008,.014,.024),mix(mist,zenith,clamp(r.y*1.4,0.,1.)),.12+.88*f)+key*pow(max(0.,dot(r,sunDir)),240.);gl_FragColor=vec4(emit(fogged(c,spot),1.).rgb,.2+.55*f);}`}));
  p.frustumCulled=false;p.renderOrder=2;p.onBeforeRender=()=>{t.mesh.geometry.instanceCount=t.shown};t.mesh.add(p);
}

// ---- Props. Each is a small model with its grip at the middle of the hand.
const thing=(f:(c:Clay,root:number)=>void)=>():ModelData=>{const c=new Clay(),r=c.bone("Root",-1,[0,0,0]);f(c,r);return run(c.done("prop",[1,1,1]))};
type Row=[number,number,number,number,number?];
const ink=rgb("#16171b"),paper=rgb("#ece4d0"),gold=rgb("#c99a3e"),steel=rgb("#aeb4bb");
const frames=(c:Clay,j:number)=>{c.on(j);each(s=>{c.pen(j,chrome,gold).tube(Array.from({length:19},(_,i)=>{const a=i/18*PI*2;return [s*.036+sin(a)*.027,cos(a)*.027,0,.0022] as Row}),6,[0,0,1],false);c.tube([[s*.063,.006,0,.002],[s*.084,.008,-.04,.002],[s*.088,-.004,-.1,.0022]],5)});c.tube([[-.009,.006,0,.002],[.009,.006,0,.002]],5)};
// Hand lettering, three dots wide.
const glyphs:Record<string,string>={T:"111010010010010",H:"101101111101101",E:"111100110100111",N:"111101101101101",D:"110101101101110",I:"111010010010111",S:"111100111001111",U:"101101101101111",A:"010101111101101",Y:"101101010010010",K:"101101110101101",G:"111100101101111"};
// Things with something printed on them: how big, where the middle is from the grip, how far the print is from the middle, and how much the paper curls.
// pages.ts prints on both sides of these.
export type Sheet={w:number;h:number;x:number;y:number;d:number;bend?:number};
export const sheets:Record<string,Sheet>={sleeve:{w:.3,h:.3,x:0,y:.12,d:.004},record:{w:.3,h:.3,x:0,y:.12,d:.004},card:{w:.16,h:.1,x:-.058,y:.062,d:.002},form:{w:.21,h:.297,x:0,y:.14,d:.0006,bend:.016},statement:{w:.21,h:.297,x:0,y:.14,d:.0006,bend:.016},can:{w:.27,h:.27,x:0,y:.05,d:.02},envelope:{w:.2,h:.13,x:-.075,y:.078,d:.003},bill:{w:.105,h:.36,x:-.028,y:.1,d:.0006,bend:.03},account:{w:.36,h:1.16,x:0,y:-.54,d:.0006,bend:.02},torch:{w:.066,h:.066,x:0,y:0,d:.1545}};
const page=(c:Clay,r:number,name:string)=>{const s=sheets[name];c.on(r).pen(r,enamel,paper).sheet(3,14,(u,v)=>[s.x+(u-.5)*s.w,s.y+(v-.5)*s.h,s.bend!*sin(v*3.2)])},leaf=(name:string)=>thing((c,r)=>page(c,r,name)),read=(name:string)=>thing((c,r)=>{frames(c,c.bone("Specs",r,[0,0,0]));page(c,r,name)});
const cardboard=(name:string,edge:string)=>thing((c,r)=>{const s=sheets[name];c.on(r).pen(r,enamel,edge).brick(s.x,s.y,0,s.w,s.h,s.d*1.7,.03);c.pen(r,gloss,ink).brick(s.x,s.y+.004,0,s.w-.012,s.h,s.d*.7,.03)});
export const props:Record<string,()=>ModelData>={
  umbrella:thing((c,r)=>{
    const top=.86,k=c.bone("Canopy",r,[0,top,0]),R=.6,drop=.21;c.on(r).pen(r,metal,"#4a4c52").tube([[0,-.1,0,.006],[0,top+.07,0,.0045]],8,[0,0,1]);
    c.pen(r,wood,"#6b3f22").tube(([[0,.05,0,.0125],[0,-.1,0,.0135],[0,-.15,.006,.0125],[0,-.18,.03,.012],[0,-.178,.058,.0115],[0,-.155,.072,.0105]] as Row[]),10,[1,0,0]);
    c.on(k).pen(k,cloth,"#1d2430").sheet(49,9,(u,v)=>{const a=u*PI*2,rib=abs(sin(a*4)),x=v*(1-.035*(1-abs(cos(a*4)))*v),y=-drop*(v**2.1)+.02*rib*v*v+(v>.99?-.004:0);return [sin(a)*R*x,y,cos(a)*R*x,tone(rgb("#1d2430"),1.15-.3*(1-rib)**6)]},true);
    c.pen(k,metal,"#6c7077");for(let i=0;i<8;i++){const a=i/8*PI*2;c.tube(Array.from({length:6},(_,n)=>{const w=n/5;return [sin(a)*R*w,-drop*w**2.1-.007,cos(a)*R*w,.0024] as Row}),4,[0,1,0])}
  }),
  // The board lies on the palm, so it is that much nearer to whoever reads it, and nothing comes through the page.
  clipboard:thing((c,r)=>{const z=.036;c.on(r).pen(r,wood,"#7a5230").brick(0,.07,z,.225,.31,.006,.2);c.pen(r,enamel,paper).brick(0,.055,z+.005,.2,.265,.004,.2);c.pen(r,enamel,"#8d8a82");for(let i=0;i<9;i++)c.brick(-.012*(i%3),.155-i*.026,z+.0076,.15-.024*(i%3),.004,.001,0);c.pen(r,chrome,steel).brick(0,.212,z+.008,.09,.026,.014,.5)}),
  bolt:thing((c,r)=>{c.on(r).pen(r,chrome,steel).sheet(7,6,(u,v)=>{const a=u*PI*2,y=[.05,.05,.086,.094,.094,.094][Math.round(v*5)],w=[0,.036,.036,.032,.02,0][Math.round(v*5)];return [sin(a)*w,y,cos(a)*w,tone(steel,1.05)]},true);c.pen(r,metal,"#8d8f94").tube(Array.from({length:34},(_,i)=>[0,.05-i*.0056,0,i>8&&i%2?.0165:.0195] as Row),14,[0,0,1])}),
  phone:thing((c,r)=>{c.on(r).pen(r,gloss,ink).brick(0,.03,0,.072,.148,.009,.35);c.pen(r,gloss,"#4f7f9a").brick(0,.031,.0045,.064,.134,.002,.1);c.pen(r,chrome,"#30333a").brick(.02,.085,-.006,.02,.026,.004,.4)}),
  // A small framed photograph: a taxi, and the two people who were proudest of it.
  photo:thing((c,r)=>{const X=.125,Y=.075,flat=(x:number,y:number,w:number,h:number,k:Paint,z=.0062)=>{c.pen(r,enamel,k);c.sheet(2,2,(u,v)=>[X+x+(u-.5)*w,Y+y+(.5-v)*h,z])};c.on(r).pen(r,wood,"#5b3a22");for(const s of sides){c.brick(X+s*.118,Y,0,.022,.2,.02,.3);c.brick(X,Y+s*.091,0,.258,.022,.02,.3)}c.pen(r,wood,"#7a5a3c").brick(X,Y,-.003,.23,.18,.008,.1);
    flat(0,0,.216,.164,"#efe8d6",.0056);flat(0,.012,.19,.115,"#a9b8b4");flat(0,-.034,.19,.024,"#8d7f69",.0066);flat(.03,.03,.05,.055,"#b9a88c",.0066);flat(-.06,.03,.05,.075,"#97907f",.0066);
    flat(.028,-.016,.1,.026,"#d9a02e",.0072);flat(.028,.004,.056,.018,"#d9a02e",.0072);flat(.016,.004,.02,.012,"#3a4650",.0078);flat(.041,.004,.02,.012,"#3a4650",.0078);flat(.028,.0165,.018,.007,"#f0e6c8",.0078);for(const x of [-.004,.06])c.pen(r,rubber,ink).ball(X+x,Y-.03,.0075,.0085,.0085,.001,1,12,4);
    for(const [x,h,k,l] of [[-.058,.056,"#8a3d33","#4a3324"],[-.036,.036,"#3f6b78","#2c211c"]] as [number,number,string,string][]){flat(x,-.036+h*.36,.016,h*.72,k,.0082);c.pen(r,enamel,l).ball(X+x,Y-.036+h*.86,.0084,.0065,.0075,.001,1,10,4);c.pen(r,enamel,"#a77c5f").ball(X+x,Y-.0375+h*.84,.0088,.005,.006,.001,1,10,4)}}),
  camera:thing((c,r)=>{
    c.on(r).pen(r,rubber,"#25272d").brick(-.045,.045,-.02,.09,.125,.23,.16);c.pen(r,rubber,ink).brick(-.045,.13,-.03,.024,.022,.19,.5);for(const z of [-.1,.04])c.brick(-.045,.115,z,.022,.03,.02,.3);
    c.pen(r,rubber,ink).tube([[-.045,.05,.09,.036],[-.045,.05,.12,.044],[-.045,.05,.175,.046],[-.045,.05,.18,.05],[-.045,.05,.215,.052]],18,[0,1,0]);c.pen(r,gloss,"#2f4a6b").ball(-.045,.05,.212,.043,.043,.014,1,16,8);
    c.pen(r,rubber,ink).sheet(5,4,(u,v)=>{const a=(u+.125)*PI*2,k=[.05,.085,.088,.08][Math.round(v*3)],z=[.21,.27,.272,.225][Math.round(v*3)];return [-.045+sin(a)*k*1.25,.05+cos(a)*k,z]},true);
    c.pen(r,chrome,"#a03a30").ball(-.045,.09,-.137,.008,.008,.005);c.pen(r,rubber,ink).tube([[-.095,.09,.02,.015],[-.1,.095,-.05,.016],[-.1,.095,-.075,.024]],10,[0,1,0]);c.pen(r,rubber,"#3a3d45").brick(.005,-.005,0,.026,.11,.045,.5)}),
  // Opened in a hurry: the top edge is torn, and there is something dark inside.
  envelope:thing((c,r)=>{const s=sheets.envelope,top=s.y+s.h/2;c.on(r).pen(r,enamel,paper).brick(s.x,s.y,0,s.w,s.h,s.d*1.7,.06);for(const z of sides)c.sheet(23,2,(u,v)=>[s.x+(u-.5)*s.w,top+v*(.006+.009*abs(sin(u*41+z))*abs(sin(u*17+1))),z*s.d*.55,tone(paper,v?1.06:1)])}),
  sleeve:cardboard("sleeve","#4a2370"),record:cardboard("record","#2fa6a0"),
  card:thing((c,r)=>{const s=sheets.card;c.on(r).pen(r,gloss,"#e0a520").brick(s.x,s.y,0,s.w,s.h,s.d*1.7,.06)}),
  bill:leaf("bill"),account:leaf("account"),
  // Mrs. Gupta's reading glasses come with the page: they are on Khan's nose for as long as he has it. See `carried`.
  form:read("form"),statement:read("statement"),glasses:thing((c,r)=>frames(c,r)),
  // Reel nine: a tin with a lid, as wide as two hands.
  can:thing((c,r)=>{const s=sheets.can,R=s.w/2;for(const [a,b,w,tint] of [[-s.d*.9,0,R-.003,"#9aa2aa"],[-.004,s.d*.9,R,"#c3cad0"]] as const){c.on(r).pen(r,metal,tint);const ring=(u:number,w:number,z:number):[number,number,number]=>[s.x+sin(u*PI*2)*w,s.y+cos(u*PI*2)*w,z];c.sheet(30,2,(u,v)=>ring(u,w,v?b:a),true);for(const z of [a,b])c.sheet(30,2,(u,v)=>ring(u,v?.001:w,z),true)}}),
  torch:thing((c,r)=>{c.on(r).pen(r,rubber,"#24262c").tube([[0,0,-.13,.017],[0,0,-.128,.02],[0,0,.06,.02],[0,0,.09,.034],[0,0,.15,.037]],14,[0,1,0],false);c.pen(r,chrome,"#8b919c").tube([[0,0,.143,.0385],[0,0,.156,.0385]],14,[0,1,0],false);c.pen(r,enamel,"#5a5040").sheet(14,2,(u,v)=>[sin(u*PI*2)*(v?.001:.037),cos(u*PI*2)*(v?.001:.037),.152],true);c.pen(r,rubber,"#a5622f").brick(0,.021,.035,.012,.008,.026,.4)}),
  cup:thing((c,r)=>{c.on(r).pen(r,enamel,"#e9e3d6").tube([[0,-.06,0,.0275],[0,-.058,0,.029],[0,.045,0,.038]],18,[0,0,1]);c.pen(r,cloth,"#8a5f3c").tube([[0,-.035,0,.0325],[0,.02,0,.0375]],18,[0,0,1],false);c.pen(r,rubber,"#2b2420").tube([[0,.043,0,.041],[0,.051,0,.041],[0,.052,0,.036],[0,.06,0,.034]],18,[0,0,1])}),
  megaphone:thing((c,r)=>{const w=rgb("#e6dfcf"),red=rgb("#a8382c");c.on(r).pen(r,enamel,w).sheet(24,9,(u,v)=>{const a=u*PI*2,k=[.02,.028,.034,.05,.078,.1,.104,.094,.03][Math.round(v*8)],z=[-.13,-.125,-.02,.08,.17,.215,.217,.2,.02][Math.round(v*8)];return [sin(a)*k,.075+cos(a)*k,z,v>.55&&v<.95?red:v>=.95?tone(ink,1.4):w]},true);c.pen(r,rubber,ink).tube([[0,.075,-.125,.026],[0,.075,-.145,.031]],16,[0,1,0]);c.pen(r,rubber,ink).brick(0,0,0,.024,.1,.036,.5)}),
  case:thing((c,r)=>{const l=rgb("#4a2f1f");c.on(r).pen(r,rubber,l).brick(0,-.185,0,.095,.28,.42,.12);c.pen(r,rubber,tone(l,.6)).brick(0,-.12,0,.0975,.008,.424,0);c.pen(r,rubber,tone(l,.75)).tube([[0,-.046,-.065,.007],[0,-.006,-.055,.0095],[0,.0,0,.0105],[0,-.006,.055,.0095],[0,-.046,.065,.007]],8,[1,0,0]);c.pen(r,chrome,gold);for(const z of [-.12,.12])for(const x of [-1,1])c.brick(x*.049,-.118,z,.006,.03,.034,.3)}),
  clapper:thing((c,r)=>{
    const k=c.bone("Stick",r,[-.13,.13,0]),stripe=(x:number,y:number):RGB=>floor((x+y+1)/.036)%2?rgb("#e9e4d8"):ink;c.on(r).pen(r,enamel,"#1d1f24").brick(0,-.0,0,.27,.2,.01,.06);
    const bar=(j:number,y:number,ox:number,oy:number,sl:number)=>{c.pen(j,enamel,ink);for(let i=0;i<8;i++){c.c=i%2?rgb("#e9e4d8"):ink;c.sheet(5,2,(u,v)=>{const a=(u+.125)*PI*2,sx=sin(a)>0?1:-1,sy=cos(a)>0?1:-1,x=-.135+i*.03375+(sx>0?.03375:0);return [x+(sy>0?sl*.012:0)-ox,y+sy*.0125-oy,v?.0075:-.0075]},true);for(const z of [-.0075,.0075])c.sheet(2,2,(u,v)=>[-.135+i*.03375+u*.03375+(v?sl*.012:0)-ox,y+(v*2-1)*.0125-oy,z])}void stripe};
    c.k=1;c.o=[0,0,0];bar(r,.114,0,0,1);c.o=[-.13,.13,0];bar(k,.142,0,0,-1);
    c.o=[0,0,0];c.pen(r,enamel,"#c9c3b4");for(const y of [.055,.01,-.035])c.brick(0,y,.0055,.25,.003,.001,0);for(const x of [-.045,.045])c.brick(x,-.058,.0055,.003,.045,.001,0);c.pen(r,enamel,"#e9e4d8");c.brick(-.06,.075,.0056,.09,.014,.001,0);c.brick(.05,.03,.0056,.12,.016,.001,0);c.brick(-.085,-.06,.0056,.035,.022,.001,0);c.brick(0,-.06,.0056,.025,.022,.001,0);c.brick(.085,-.06,.0056,.03,.022,.001,0)}),
  // What is behind the windows of a closed car. The origin is between the two front seats, at the height of a hip.
  cabin:thing((c,r)=>{
    const hide=rgb("#3d312b"),d=c.bone("Dash",r,[0,.0,.4]),k=c.bone("Helm",d,[.37,.2,.4]),seats=c.bone("Seats",r,[0,0,0]);c.on(seats);for(const s of sides){c.pen(seats,cloth,hide).ball(s*.37,-.13,.08,.24,.075,.27,.5,14,8);c.ball(s*.37,.13,-.2,.235,.3,.075,.5,14,10,(x,y,z)=>[x*(1-.12*max(0,y)),y,z-.75*y,tone(hide,.95+.12*sin(x*9)**2)]);c.ball(s*.37,.5,-.29,.1,.055,.045,.6,10,6)}
    c.on(r).pen(r,rubber,"#22242a").brick(0,-.1,.1,.14,.1,.7,.4);
    // The body is cut open down to its floor (see the well in troupe.ts), and this lines the hole: a floor, four walls and the back seat. One long each way from the middle, and it hangs from the window sills.
    const f=c.bone("Trim",r,[0,0,0]);c.on(f).pen(f,cloth,"#2a2826").brick(0,-.62,0,1.74,.02,2,0);c.pen(f,cloth,"#3a322c");for(const s of sides)c.brick(s*.86,-.31,0,.03,.62,2,0);c.pen(f,rubber,"#22242a");for(const s of sides)c.brick(0,-.31,s*.99,1.74,.62,.02,0);
    // Under the floor, for the shots from below: a guard, two beams and the pipe out to the back.
    c.pen(f,metal,"#4a4d55").brick(0,-.685,.4,1.24,.07,.72,.12);for(const z of [-.42,-1.05])c.brick(0,-.67,z,1.3,.06,.09,.2);c.pen(f,metal,"#7d8088").tube([[.3,-.69,.05,.035],[.3,-.7,-.7,.035],[.46,-.69,-1.05,.035],[.46,-.69,-1.72,.03]],8,[1,0,0]);c.pen(f,metal,"#6a6d75").ball(.46,-.69,-1.3,.12,.055,.2,.4,12,8);
    c.pen(f,cloth,hide).ball(0,-.33,-.56,.76,.13,.24,.3,16,8);c.ball(0,-.06,-.84,.76,.27,.09,.3,16,8);
    c.on(d).pen(d,rubber,"#22242a").ball(0,.06,.28,.8,.11,.2,.4,16,8);c.ball(.37,.16,.16,.17,.05,.1,.6,12,6);c.pen(d,enamel,"#c9c0a8");for(const x of [.31,.43])c.ball(x,.155,.066,.034,.034,.006,1,12,4);
    c.on(k).pen(k,rubber,"#17181c").tube(Array.from({length:22},(_,i)=>{const a=i/20*PI*2;return [sin(a)*.165,cos(a)*.155,-cos(a)*.06,.0125] as Row}),7,[0,0,1],false);c.pen(k,metal,"#5a5d64").tube([[-.15,0,0,.012,.007],[0,-.015,.02,.02,.012],[.15,0,0,.012,.007]],6,[0,0,1]);c.pen(k,rubber,"#17181c").tube([[0,-.01,.02,.035],[0,-.03,.16,.025]],10,[0,1,0])}),
  // Lunch, a hobby and a warning.
  foodie:thing((c,r)=>{c.on(r).pen(r,enamel,"#e6dfcf").sheet(18,6,(u,v)=>{const a=u*PI*2,n=Math.round(v*5),y=[-.062,-.06,.03,.034,.03,-.0][n],w=[.0,.03,.048,.049,.045,.036][n];return [sin(a)*w,y,cos(a)*w,n<3&&floor(u*12)%2?rgb("#b8372c"):undefined]},true);for(let i=0;i<8;i++){const a=i*2.4,k=i?.024:0,x=sin(a)*k,z=cos(a)*k,h=.085+.028*sin(i*3.7);c.pen(r,cloth,tone(rgb("#b9793a"),.9+.2*sin(i*2.1))).tube([[x*.7,-.01,z*.7,.0095],[x,.045,z,.0105],[x*1.7,h,z*1.7,.0098],[x*2,h+.022,z*2,.0075]],6,[0,0,1],true,a=>.14*cos(a*3))}}),
  detector:thing((c,r)=>{c.on(r).pen(r,rubber,"#2b2e35").tube([[0,-.055,.03,.015],[0,.05,-.012,.016]],8,[1,0,0]);c.pen(r,metal,"#8f959c").tube([[0,.09,-.26,.009],[0,.055,-.03,.0095],[0,-.3,.2,.0095],[0,-.735,.5,.0085]],7,[1,0,0]);c.pen(r,rubber,"#2b2e35").brick(0,.115,-.25,.07,.02,.12,.4);c.pen(r,enamel,"#c9a13c").brick(0,.095,-.02,.075,.055,.1,.3);c.pen(r,gloss,"#26352c").brick(0,.116,-.045,.05,.03,.02,.2);c.pen(r,rubber,"#b0402f").tube(Array.from({length:18},(_,i)=>{const a=i/16*PI*2;return [sin(a)*.1,-.765,.545+cos(a)*.1,.013] as Row}),6,[0,1,0],false);c.brick(0,-.76,.545,.19,.014,.03,.4)}),
  preacher:thing((c,r)=>{c.on(r).pen(r,wood,"#7a5a3a").tube([[0,-.72,0,.014],[0,.95,0,.013]],7,[0,0,1]);c.pen(r,wood,"#e2d8c0").brick(0,.86,.018,.62,.46,.016,.06);c.pen(r,wood,"#7a5a3a").brick(0,.86,-.002,.05,.4,.02,.1);
    const w=(x:number,y:number,s:number,t:string,k:Paint)=>{c.pen(r,enamel,k);[...t].forEach((l,i)=>{const g=(glyphs[l]??""),X=x+(i-(t.length-1)/2)*s*4;for(let n=0;n<15;n++)if(g[n]==="1")c.brick(X+(n%3-1)*s,y+(2-floor(n/3))*s,.0275,s*1.02,s*1.02,.003,0)})};
    w(0,.985,.0125,"THE END",ink);w(0,.875,.0125,"IS",ink);w(0,.75,.0165,"TUESDAY","#a03a30")}),
  pen:thing((c,r)=>{c.on(r).pen(r,gloss,"#1c2434").tube([[0,.1,0,.0045],[0,.02,0,.0058],[0,-.045,0,.005]],8,[0,0,1]);c.pen(r,chrome,gold).tube([[0,-.045,0,.005],[0,-.062,0,.0012]],8,[0,0,1]);c.brick(.0055,.075,0,.002,.04,.003,0)}),
  keys:thing((c,r)=>{c.on(r).pen(r,chrome,steel).tube(Array.from({length:17},(_,i)=>{const a=i/16*PI*2;return [sin(a)*.017,-.03+cos(a)*.017,0,.0018] as Row}),5,[0,0,1],false);for(const [x,y,w] of [[-.008,-.075,.25],[.009,-.078,-.2]]){c.tube([[x,-.045,w*.02,.0032],[x+w*.03,y,w*.03,.003],[x+w*.05,y-.02,w*.03,.003]],6,[0,0,1]);c.ball(x,-.05,w*.02,.01,.011,.003,.8,10,6);c.brick(x+w*.05+.005,y-.012,w*.03,.007,.011,.0025,0)}c.pen(r,rubber,"#a5622f").brick(.0,-.085,-.008,.022,.05,.006,.5)}),

  // Straw, with a ribbon to match the shirt, cut to one particular head.
  hat:thing((c,r)=>{c.on(r,.98);const crown=(rows:[number,number,number?][],paint:RGB)=>c.pen(r,cloth,paint).sheet(30,rows.length,(u,_v,_i,n)=>{const a=u*PI*2,[y,g,s=1]=rows[n];return [sin(a)*(.083+g)*s,y+(g>.05?.012*cos(a*2):0),(cos(a)>0?cos(a)*(.103+g):cos(a)*(g+.1))*s,tone(paint,1+.09*sin(a*40+n*2.6))]},true);
    crown([[.194,.108],[.199,.112],[.206,.06],[.206,.022],[.245,.0185],[.292,.009,.97],[.304,0,.84],[.309,0,0]],rgb("#d6b878"));crown([[.207,.0215],[.208,.0255],[.234,.0225],[.235,.018]],rgb("#d9502f"))}),
  wrench:thing((c,r)=>{c.on(r).pen(r,chrome,steel).tube([[0,-.12,0,.011,.006],[0,.14,0,.013,.0065]],8,[0,0,1]);c.tube(Array.from({length:11},(_,i)=>{const a=.75+i/10*(PI*2-1.5);return [sin(a)*.021,.168+cos(a)*.021,0,.0105,.008] as Row}),7,[0,0,1]);c.tube(Array.from({length:13},(_,i)=>{const a=i/12*PI*2;return [sin(a)*.016,-.135+cos(a)*.016,0,.007,.0075] as Row}),7,[0,0,1],false)}),
  mic:thing((c,r)=>{c.on(r).pen(r,rubber,"#1d1f24").tube([[0,-.085,0,.0115],[0,.05,0,.0165]],12,[0,0,1]);c.pen(r,chrome,steel).tube([[0,.05,0,.018],[0,.06,0,.018]],12,[0,0,1]);c.pen(r,metal,"#3a3d45").ball(0,.085,0,.027,.03,.027,1,16,10)}),
};
// Where a thing in the hand goes this frame.
const at=new T.Matrix4(),turned=new T.Matrix4(),w=new T.Vector3(),grab=new T.Vector3();
export function carried(b:Puppet,hold:string,m:T.Matrix4,dt:number,prop:Puppet,lens?:T.Vector3){
  const c=carries[hold as Hold]??habits[hold],s=c.s,hand=b.byName.get(s<0?"HandL":"HandR")!,k=mind(b),near=hold==="umbrella"||hold==="folded";
  grab.set(-s*.032+c.at[0],-.062+c.at[1],.004+c.at[2]).applyMatrix4(hand.transform);
  // A wide thing in two hands is halfway between them. Handed over or written on, it is held by one corner.
  if(wide.has(hold)){v.set(.032,-.062,.004).applyMatrix4(b.byName.get("HandL")!.transform);if(k.clip==="reach")grab.x-=.11;else if(k.clip==="write"){grab.copy(v);grab.x-=.11}else grab.add(v).multiplyScalar(.5)}
  if(hold==="envelope"&&k.clip==="carry"){v.set(.032,-.062,.004).applyMatrix4(b.byName.get("HandL")!.transform);grab.add(v).multiplyScalar(.5);grab.x-=sheets.envelope.x;grab.y-=.03}
  let [x,y,z]=c.turn;
  // On camera a page is turned a little towards whoever is watching, as far as the wrists allow. Either side will do.
  if(lens&&hold in sheets&&hold!=="torch"&&hold!=="account"){const w4=m.elements,off=wrap(Math.atan2(lens.x-w4[12],lens.z-w4[14])-Math.atan2(w4[8],w4[10])-y),side=hold==="form"||hold==="statement"||hold==="card"||hold==="bill"?abs(off)>PI/2?wrap(off+PI):off:abs(off)>PI/2?0:off;y+=clamp(side,-1,1)*(wide.has(hold)?.5:.75)}
  if(k.clip==="phone"&&hold==="phone"){x=.25;y=s*1.35;z=s*.12}
  // Held out to be signed, it faces whoever has to sign.
  if(k.clip==="reach"&&hold==="clipboard"){x=-.35;y=.14}
  if((hold==="mic"||hold==="megaphone")&&k.key.includes("says")){x=hold==="mic"?-.75:-.06;y=hold==="mic"?-.25:0}
  // The detector sweeps with the shoulders of whoever is listening to it.
  if(hold==="detector"){const m=b.byName.get("Chest")!.transform.elements;y=Math.atan2(m[8],m[10])*1.25}
  if(near){
    k.open=clamp(k.open+(hold==="umbrella"?dt:-dt)/.75);const o=smooth(k.open*1.5-.5),turn=smooth(k.open*2);x=mix(carries.folded.turn[0],carries.umbrella.turn[0],turn);
    const top=prop.byName.get("Canopy")!,sx=mix(.075,1,o);top.transform.makeTranslation(top.at.x,top.at.y-.04*(1-o),top.at.z).scale(s3.set(sx,mix(2.7,1,o),sx));
  }
  if(hold==="clapper"){const n=k.held,open=smooth((n-.1)/.4)*(1-smooth((n-.75)/.07));prop.byName.get("Stick")!.q.setFromEuler(e.set(0,0,.55*open));prop.update()}
  at.compose(w.copy(grab),q.setFromEuler(e.set(x,y,z,"YXZ")),v.set(1,1,1));
  const specs=prop.byName.get("Specs");if(specs)specs.transform.makeTranslation(0,.157,.099).premultiply(b.byName.get("Head")!.transform).premultiply(turned.copy(at).invert()).scale(v.setScalar(k.who==="khan"?1:0));
  // From the head to the hand: whatever way it is lying when he takes hold of it, that is how it comes off.
  if(hold==="hat"){const head=b.byName.get("Head")!.transform;if(k.clip==="slump"||k.since<.8||!k.doff){at.copy(head);k.doff=(k.doff??new T.Matrix4()).copy(hand.transform).invert().multiply(head)}else at.copy(hand.transform).multiply(k.doff)}
  return at.premultiply(m);
}
export const prop=(h:string)=>h==="folded"?"prop:umbrella":h==="film"||h==="suit"||h==="influencer"?"prop:phone":"prop:"+h;

// ---- Everybody this chunk can dress, and how many of each may be on at once.
// The same figure, but a stroke at a time.
// The body, and then the smooth skin over it, so that putting it on takes no time.
function* sewn(g:Sculpting):Sculpting{const d=yield* g;d.cut=yield* jointed(d);return d}
export const sculpt=(id:string)=>{const g=suits[id]?.()??street(id);return g&&sewn(g)};
export { crowd,folk };
export const cast:Record<string,()=>ModelData>={...Object.fromEntries(Object.entries(suits).map(([k,f])=>[k,()=>run(f())])),...Object.fromEntries(Object.entries(props).map(([k,f])=>["prop:"+k,f]))};
// A crowd with phones, a row of owners with keys and a shop full of customers all fit from the start: nobody is ever empty-handed for a frame.
const room:Record<string,number>={phone:28,keys:14,envelope:14,sleeve:14,umbrella:12,clipboard:10,...Object.fromEntries(Object.keys(habits).map(k=>[k,20]))};
export const copies:Record<string,number>={crew:8,mechanic:4,...Object.fromEntries(Object.keys(props).map(k=>["prop:"+k,room[k]??8]))};
// Seats in cars with a roof, in the same terms as the open ones.
type Seat=Mount&{size:number;up:number;belt:number;roof?:number[];well?:number[]};
// Hips, how big people are in here, how far the dashboard has to come up to be seen over the bonnet, and where the windows begin. A well is the middle of the cabin and how far it reaches from there.
const sit=(y:number,z:number,x=.37,size=1,up=0,belt=y-.3):Seat=>({belt,seat:[x,y,z],hands:[.155,y+.215+up*.6,z+.43],feet:[.12,Math.max(.27,y-.27),z+.66],lean:-.2,rake:1.1,turns:0,size,up});
export const seats:Record<string,Seat>={coupe:{...sit(.42,.13,.36,.77,.12,.66),roof:[.62,1.1,-1.4,.44],well:[-.24,1.1]},comet:sit(.35,-.24,.36,.86,.24),gold:sit(.35,-.24,.36,.86,.24),sedan:{...sit(.6,.12,.37,.93,.1,.85),roof:[.56,1.45,-1.7,.56],well:[-.27,1.17]},taxi:{...sit(.6,.12,.37,.93,.1,.85),well:[-.27,1.17]},hatch:{...sit(.6,.12,.37,.93,.1,.85),well:[-.2,1.06]},wagon:{...sit(.6,.2,.37,.93,.1,.85),well:[-.2,1.17]},pickup:sit(.93,.35),van:sit(1.25,1.2),camper:sit(1.35,1.4),bus:sit(1.55,4.0,.6)};
