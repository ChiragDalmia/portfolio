import {between,crackle,fade,Filter,Mode,noise,peak,ping,press,scaled,type Rng} from "./dsp.ts";
import {splash} from "./steps.ts";

// Natural resonances of the things people touch: pitch, seconds to die away
// and strength. Small stiff parts ring high, large loose ones low.
export type Rings=readonly (readonly [number,number,number])[];
export const stuff={
  steel:[[185,.07,.5],[418,.18,.8],[872,.15,1],[1530,.12,.9],[2480,.09,.7],[3900,.06,.5],[5900,.03,.3]],
  brass:[[640,.12,.3],[1180,.55,.8],[2290,.48,1],[3560,.36,.8],[5200,.22,.5],[7400,.11,.3]],
  wood:[[196,.05,.5],[312,.055,.9],[566,.045,1],[924,.036,.8],[1480,.026,.55],[2310,.017,.35],[3620,.01,.2]],
  enamel:[[255,.12,.5],[542,.24,1],[981,.21,.9],[1630,.19,.8],[2510,.15,.6],[3720,.1,.4],[5600,.055,.25]],
  rubber:[[78,.09,1],[146,.07,.8],[232,.075,.7],[412,.035,.35],[765,.02,.2]],
  glass:[[1910,.12,.8],[3360,.1,1],[5210,.07,.7],[7920,.045,.4]],
  card:[[410,.014,.6],[720,.011,1],[1520,.008,.9],[2900,.006,.6],[5200,.004,.4]],
  sheet:[[94,.16,.8],[158,.15,1],[247,.13,.9],[371,.12,.8],[560,.1,.75],[840,.085,.65],[1240,.07,.55],[1830,.055,.45],[2720,.04,.35],[4100,.025,.22]],
  shell:[[86,.16,1],[163,.13,.9],[291,.1,.75],[522,.07,.5],[905,.048,.32],[1710,.024,.18]],
  tube:[[520,.06,.5],[884,.1,.8],[1420,.12,1],[2210,.1,.8],[3380,.075,.6],[4900,.05,.4],[7200,.028,.25]],
  body:[[58,.09,1],[104,.075,.7],[196,.05,.35],[420,.028,.14],[1100,.012,.06]],
  plastic:[[330,.02,.5],[840,.016,.8],[1720,.012,1],[2950,.009,.8],[4700,.006,.5],[7600,.004,.3]],
} as const;
export function strike(out:Float32Array,at:number,rings:Rings,ms:number,force:number,r:Rng,rate:number,pitch=1){
  const start=Math.max(1,Math.floor(at)),push=new Float32Array(Math.ceil(ms*rate/1000)+4);
  press(push,1,ms,force,rate);
  for(const [hz,t60,gain] of rings){
    const m=new Mode(hz*pitch*between(r,.95,1.05),t60*between(r,.75,1.25),gain*between(r,.45,1.4),rate),stop=Math.min(out.length-start,push.length+Math.ceil(t60*1.5*rate));
    for(let i=0;i<stop;i++)out[start+i]+=m.run(i<push.length?push[i]:0);
  }
}
// Two surfaces sliding. The pitch follows the speed of the slide.
export function rub(out:Float32Array,at:number,seconds:number,from:number,to:number,q:number,level:number,r:Rng,rate:number,peak=.5){
  const n=Math.round(seconds*rate),start=Math.floor(at),air=noise(n,r),band=new Filter();
  let flutter=.5;
  for(let i=0;i<n&&start+i<out.length;i++){
    const t=i/n;
    if(i%64===0){band.set("band",from*(to/from)**t,q,rate);flutter+=(r()-flutter)*.35}
    const shape=t<peak?Math.sin(Math.PI*.5*t/peak):Math.cos(Math.PI*.5*(t-peak)/(1-peak));
    out[start+i]+=band.run(air[i])*level*shape**1.4*(.45+1.1*flutter);
  }
}
// Fibres or grit giving way one after another.
export function crackles(out:Float32Array,at:number,seconds:number,count:number,lo:number,hi:number,ms:number,level:number,r:Rng,rate:number){
  for(let i=0;i<count;i++)ping(out,at+r()*seconds*rate,scaled(r,lo,hi),1000/(ms*between(r,.5,1.6)),(r()<.5?-1:1)*level*crackle(r,.08),rate);
}
const blank=(seconds:number,rate:number)=>new Float32Array(Math.round(seconds*rate));
const end=(out:Float32Array,rate:number,level=1,tail=.04)=>{level=Math.min(level,.92/(peak(out)||1));for(let i=0;i<out.length;i++)out[i]*=level;return [fade(out,rate,.0008,tail)]};
type Hit=(r:Rng,rate:number)=>Float32Array[];
const make=(seconds:number,level:number,draw:(out:Float32Array,r:Rng,rate:number)=>void,tail=.04):Hit=>(r,rate)=>{const out=blank(seconds,rate);draw(out,r,rate);return end(out,rate,level,tail)};
const {steel,brass,wood,enamel,rubber,glass,card,sheet,shell,tube,body,plastic}=stuff;

export const hits:Record<string,Hit>={
  // A small rocker: down against its stop, then the spring settling.
  switch:make(.12,.62,(o,r,s)=>{strike(o,.003*s,plastic,.35,.5,r,s,1.1);strike(o,between(r,.022,.034)*s,plastic,.28,.8,r,s,1.25);strike(o,.03*s,wood,1.2,.12,r,s)}),
  latch:make(.3,.5,(o,r,s)=>{rub(o,.002*s,.05,2600,1700,1.2,.12,r,s);strike(o,.05*s,steel,.5,.42,r,s,1.5);strike(o,between(r,.082,.1)*s,steel,.7,.75,r,s,1.05);strike(o,.09*s,body,4,.35,r,s)}),
  // A car door is mostly air and rubber, with the lock on top.
  door:make(.55,.62,(o,r,s)=>{
    strike(o,.004*s,steel,.6,.26,r,s,1.3);rub(o,.02*s,.13,420,260,.7,.1,r,s,.8);
    const shut=between(r,.15,.18)*s;
    strike(o,shut,body,9,1.15,r,s,1.1);strike(o,shut,sheet,3.5,.34,r,s,.9);strike(o,shut+between(r,.006,.011)*s,steel,.7,.34,r,s);strike(o,shut+between(r,.03,.05)*s,sheet,2,.09,r,s,1.6);
  }),
  shutter:make(.34,.6,(o,r,s)=>{
    strike(o,.003*s,plastic,.3,.35,r,s,.9);strike(o,.022*s,wood,1.1,.7,r,s,1.2);strike(o,.024*s,steel,.4,.24,r,s,2);
    const back=between(r,.105,.13)*s;
    strike(o,back,plastic,.3,.55,r,s,1.15);strike(o,back+.017*s,wood,1.3,.6,r,s,1.05);rub(o,back+.02*s,.12,3100,4300,3,.05,r,s,.3);
  }),
  cloth:make(.42,.55,(o,r,s)=>{rub(o,.01*s,between(r,.2,.3),between(r,700,950),between(r,1700,2500),.6,.4,r,s,.45);crackles(o,.03*s,.24,60,1800,7600,1.2,.035,r,s)}),
  "land:body":make(.4,.8,(o,r,s)=>{strike(o,.002*s,body,11,1,r,s);strike(o,between(r,.014,.03)*s,body,9,.55,r,s,1.15);rub(o,.01*s,.16,900,500,.6,.09,r,s,.2)}),
  "land:car":make(.8,.62,(o,r,s)=>{
    // The springs take the weight twice, and everything loose rattles.
    for(const [t,k] of [[.004,1],[between(r,.2,.26),.4]] as const){
      strike(o,t*s,rubber,10,k*.95,r,s,.85);strike(o,(t+.008)*s,sheet,4,k*.42,r,s,.8);strike(o,(t+between(r,.02,.04))*s,steel,1.2,k*.2,r,s,.8);
    }
    crackles(o,.02*s,.3,24,1500,5200,4,.05,r,s);
  }),
  "land:wheels":make(.4,.66,(o,r,s)=>{for(const [t,k] of [[.003,1],[between(r,.018,.05),.8]] as const){strike(o,t*s,wood,1.6,k*.75,r,s,.8);strike(o,t*s,rubber,4,k*.6,r,s,1.4);strike(o,(t+.004)*s,tube,.8,k*.14,r,s)}}),
  "crash:body":make(.35,.72,(o,r,s)=>{strike(o,.002*s,body,8,1,r,s,1.2);strike(o,.006*s,wood,3,.18,r,s,.7);rub(o,.004*s,.14,1300,600,.6,.16,r,s,.15)}),
  "crash:car":make(1.1,.52,(o,r,s)=>{
    // The panel folds over a tenth of a second, in several blows.
    const blows=6+Math.floor(r()*5);
    strike(o,.002*s,body,8,1.2,r,s,.9);
    for(let i=0;i<blows;i++){const t=.002+.13*(i/blows)**1.4*between(r,.7,1.3),k=(1-i/blows)**1.1;strike(o,t*s,sheet,between(r,1.1,3.4),k*.72,r,s,between(r,.75,1.35))}
    crackles(o,.006*s,.16,150,700,6500,3,.12,r,s);
    for(let i=0;i<5;i++)strike(o,between(r,.12,.62)*s,r()<.5?plastic:steel,.6,.17*r(),r,s,between(r,.8,1.4));
  },.12),
  "crash:wheels":make(.7,.6,(o,r,s)=>{for(let i=0;i<5;i++){const t=.002+i*between(r,.03,.085),k=.8**i;strike(o,t*s,tube,.9,k*.5,r,s,between(r,.8,1.2));strike(o,t*s,i%2?wood:rubber,2.4,k*.55,r,s,1.1)}rub(o,.01*s,.2,1900,900,.7,.13,r,s,.2)},.08),
  "crash:boat":make(.75,.62,(o,r,s)=>{strike(o,.002*s,shell,7,1.15,r,s);strike(o,between(r,.05,.09)*s,shell,5,.45,r,s,1.15);strike(o,.004*s,wood,2,.32,r,s,.7);rub(o,.03*s,.3,700,380,.9,.13,r,s,.3);splash(o,.05*s|0,r,s,.5)},.1),
  splash:make(1.15,.62,(o,r,s)=>{strike(o,.004*s,body,16,.55,r,s,.9);splash(o,.006*s|0,r,s,1.5);splash(o,between(r,.1,.16)*s|0,r,s,.75);rub(o,.02*s,.75,1900,900,.45,.13,r,s,.16)},.15),
  paddle:make(.85,.6,(o,r,s)=>{splash(o,.01*s|0,r,s,.42);rub(o,.03*s,.6,420,250,.7,.26,r,s,.35);splash(o,between(r,.48,.58)*s|0,r,s,.22)},.15),
  // A transfer punch: a thin brass disc dropped into the hand.
  coin:make(1,.42,(o,r,s)=>{const p=between(r,1.5,1.62);strike(o,.002*s,brass,.25,.62,r,s,p);strike(o,between(r,.05,.075)*s,brass,.3,.36,r,s,p*1.004);strike(o,.002*s,card,1,.35,r,s)},.2),
  // Tyres catching for a moment before they grip.
  pop:make(.5,.5,(o,r,s)=>{for(let i=0,t=.002;i<2+r()*3;i++,t+=between(r,.035,.09)){strike(o,t*s,[[92,.03,1],[184,.026,.9],[372,.02,.8],[810,.012,.6],[1650,.008,.4]],1.6,.95*.75**i,r,s,between(r,.8,1.25));rub(o,t*s,.05,1500,600,.5,.3*.7**i,r,s,.06)}}),
  shift:make(.16,.5,(o,r,s)=>{strike(o,.002*s,steel,.7,.6,r,s,1.2);strike(o,.012*s,body,3,.5,r,s,1.6)}),
  // Rollers on a lift tower, one after another as the grip passes.
  tower:make(1.3,.42,(o,r,s)=>{const gap=between(r,.11,.14);for(let i=0;i<8;i++)strike(o,(.004+i*gap*between(r,.94,1.06))*s,steel,1.6,(.35+.5*Math.sin(Math.PI*(i+1)/9))*between(r,.6,1),r,s,.62)},.1),
  // The box on a crossing pole has a small stiff speaker behind steel.
  tick:make(.05,.5,(o,r,s)=>{strike(o,.001*s,[[880,.02,1],[1762,.014,.7],[2650,.011,.6],[3530,.008,.4]],.3,.8,r,s,between(r,.99,1.01))}),
  // Compressed air let go behind the driver's head.
  boost:make(.9,.5,(o,r,s)=>{rub(o,.004*s,.7,420,2600,.7,.5,r,s,.3);rub(o,.02*s,.8,5200,3100,1.4,.1,r,s,.15);strike(o,.003*s,body,5,.4,r,s,1.3)},.1),
  lamp:make(.16,.5,(o,r,s)=>{strike(o,.002*s,steel,.6,.5,r,s,.9);strike(o,.004*s,body,4,.45,r,s,1.7);strike(o,between(r,.012,.02)*s,plastic,.4,.24,r,s)}),

  lever:make(.62,.56,(o,r,s)=>{
    rub(o,.002*s,.12,620,1100,1.1,.2,r,s,.75);
    const home=between(r,.115,.14)*s;
    strike(o,home,steel,1.1,.95,r,s,.72);strike(o,home,body,7,.7,r,s,1.1);strike(o,home+between(r,.03,.045)*s,steel,.9,.3,r,s,.8);
  }),
  plunger:make(.7,.5,(o,r,s)=>{strike(o,.002*s,brass,.6,.34,r,s,.8);rub(o,.01*s,.09,900,480,.8,.16,r,s,.6);strike(o,.095*s,steel,1.4,.75,r,s,.6);strike(o,.1*s,body,8,.8,r,s);for(let i=0;i<5;i++)strike(o,(.13+i*.021)*s,steel,.5,.14*.7**i,r,s,1.7)}),
  "tram-home":make(.9,.52,(o,r,s)=>{for(const [t,k] of [[.002,.5],[.09,.42],[.24,1]] as const){strike(o,t*s,steel,1.3,k*.75,r,s,.7);strike(o,t*s,rubber,7,k*.6,r,s)}strike(o,.255*s,brass,.4,.36,r,s,1.3)},.15),
  "tram-held":make(.7,.56,(o,r,s)=>{for(const [t,k] of [[.002,1],[between(r,.11,.15),.55],[.27,.25]] as const){strike(o,t*s,steel,2.2,k*.8,r,s,.46);strike(o,t*s,body,11,k*.9,r,s,.85)}}),
  clock:make(.2,.5,(o,r,s)=>{strike(o,.002*s,glass,.3,.3,r,s,.8);strike(o,.002*s,brass,.25,.16,r,s,2);strike(o,between(r,.016,.021)*s,brass,.25,.3,r,s,2.2);strike(o,.018*s,wood,1,.3,r,s,1.4)}),
  "ticket-tear":make(.42,.6,(o,r,s)=>{
    // Paper parts fibre by fibre, faster as the hand speeds up.
    for(let i=0;i<620;i++){const u=r()**.72;ping(o,(.006+.27*u)*s,scaled(r,900,11000),1000/between(r,.25,1),(r()<.5?-1:1)*.075*crackle(r,.12)*(.35+.65*u),s)}
    rub(o,.004*s,.28,2100,4200,.5,.13,r,s,.85);strike(o,.285*s,card,.5,.4,r,s);
  }),
  tire:make(.75,.62,(o,r,s)=>{for(const [t,k] of [[.002,1],[between(r,.15,.18),.42],[.29,.16]] as const){strike(o,t*s,rubber,8,k*1.05,r,s);strike(o,(t+.002)*s,[[226,.13,.6],[438,.08,.25]],5,k*.5,r,s);rub(o,t*s,.05,1300,700,.6,.1*k,r,s,.1)}},.1),
  "pit-board":make(.5,.6,(o,r,s)=>{strike(o,.002*s,wood,1.6,.95,r,s,.72);strike(o,between(r,.045,.07)*s,wood,1.4,.45,r,s,.76);strike(o,.05*s,steel,.6,.16,r,s,1.3);strike(o,.09*s,steel,.6,.1,r,s,1.4)}),
  "pace-lever":make(.4,.5,(o,r,s)=>{for(let i=0;i<4;i++)strike(o,(.002+i*between(r,.026,.036))*s,steel,.35,.3+.08*i,r,s,1.5);strike(o,.135*s,steel,.8,.75,r,s,.95);strike(o,.136*s,body,5,.35,r,s,1.5)}),
  stopwatch:make(.3,.44,(o,r,s)=>{strike(o,.002*s,brass,.25,.3,r,s,1.9);strike(o,.003*s,plastic,.3,.3,r,s,1.2);strike(o,between(r,.06,.085)*s,brass,.2,.2,r,s,2.2);strike(o,.075*s,plastic,.25,.2,r,s,1.4)}),
  // Air spins a hammer that hits the socket some thirty times a second.
  "wheel-gun":make(1.05,.4,(o,r,s)=>{
    rub(o,.004*s,.95,1500,3200,.45,.3,r,s,.35);
    for(let t=.12,gap=.05;t<.72;t+=gap*between(r,.92,1.08)){gap=Math.max(.03,gap*.93);strike(o,t*s,steel,.5,.5*between(r,.7,1),r,s,1.15);strike(o,t*s,body,3,.25,r,s,1.8)}
    rub(o,.72*s,.26,4200,1700,.6,.32,r,s,.08);
  },.1),
  "car-drop":make(.8,.6,(o,r,s)=>{for(const [t,k] of [[.002,.8],[between(r,.035,.06),1]] as const){strike(o,t*s,rubber,9,k,r,s,.9);strike(o,(t+.004)*s,sheet,2.4,k*.22,r,s,1.2)}strike(o,.1*s,steel,1,.4,r,s,.7);rub(o,.1*s,.22,2400,1300,.5,.12,r,s,.1)},.1),
  "place-gained":make(.6,.46,(o,r,s)=>{rub(o,.002*s,.06,1300,2100,1,.1,r,s,.7);strike(o,.06*s,enamel,.6,.6,r,s,1.16);strike(o,between(r,.13,.15)*s,enamel,.5,.42,r,s,1.4)},.1),
  "place-lost":make(.6,.5,(o,r,s)=>{rub(o,.002*s,.08,1500,800,1,.12,r,s,.4);strike(o,.08*s,enamel,1,.66,r,s,.74);strike(o,.1*s,wood,2,.35,r,s,.7)},.1),
  "lap-bell":make(1.9,.34,(o,r,s)=>{for(const t of [.002,between(r,.21,.25),between(r,.44,.5)])for(const split of [.9985,1.0015])strike(o,t*s,[[1244,1.5,1],[2612,1,.8],[3905,.7,.6],[5480,.4,.42],[7350,.22,.25]],.35,.3,r,s,split)},.3),
  "chequered-flag":make(1.05,.56,(o,r,s)=>{for(let i=0,t=.01;i<5;i++,t+=between(r,.14,.21)){rub(o,t*s,.13,between(r,500,800),between(r,1500,2400),.55,.42*between(r,.6,1),r,s,.6);strike(o,(t+.115)*s,card,1.2,.35*between(r,.4,1),r,s,.7)}},.15),
  clipboard:make(.34,.56,(o,r,s)=>{strike(o,.002*s,wood,1.8,.7,r,s,1.05);rub(o,.004*s,.1,2600,1500,.7,.13,r,s,.3);strike(o,between(r,.09,.12)*s,steel,.4,.5,r,s,1.4);strike(o,.11*s,wood,.8,.4,r,s,1.3)}),
};
const force:Record<string,number>={rubber:6,wood:1.4,card:.8,glass:.3,brass:.4,steel:.7,enamel:.7};
for(const [name,ms] of Object.entries(force))hits["tap:"+name]=make(.5,.5,(o,r,s)=>{strike(o,.002*s,stuff[name as keyof typeof stuff],ms*between(r,.8,1.3),.65,r,s,between(r,.92,1.09));strike(o,between(r,.002,.007)*s,body,ms+2,.2,r,s,between(r,1.2,1.7))},.08);
