import {between,bubble,bubbleSize,crackle,fade,Filter,Mode,noise,peak,ping,press,scaled,TAU,type Rng} from "./dsp.ts";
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
// A weight dropped in one blow: the pitch falls as the air behind it lets go.
export function thump(out:Float32Array,at:number,from:number,to:number,seconds:number,amount:number,r:Rng,rate:number,drive=1.6){
  const start=Math.floor(at),n=Math.min(out.length-start,Math.round(seconds*4*rate)),full=Math.tanh(drive),tuned=between(r,.92,1.09);
  let p=0;
  for(let i=0;i<n;i++){const t=i/rate;p+=tuned*(to+(from-to)*Math.exp(-t/(seconds*.22)))/rate;out[start+i]+=Math.tanh(Math.sin(TAU*p)*drive*Math.exp(-t/seconds)*Math.min(1,t/.0015))/full*amount}
}
// Air let go all at once. It opens bright and closes from the top down.
export function burst(out:Float32Array,at:number,seconds:number,bright:number,dull:number,amount:number,r:Rng,rate:number){
  const start=Math.floor(at),n=Math.min(out.length-start,Math.round(seconds*5*rate)),air=noise(Math.max(0,n),r),low=new Filter();
  for(let i=0;i<n;i++){const t=i/rate;if(i%64===0)low.set("low",dull+(bright-dull)*Math.exp(-t/(seconds*.45)),.6,rate);out[start+i]+=low.run(air[i])*Math.min(1,t/.0012)*Math.exp(-t/seconds)*amount}
}
const blank=(seconds:number,rate:number)=>new Float32Array(Math.round(seconds*rate));
const end=(out:Float32Array,rate:number,level=1,tail=.04)=>{level=Math.min(level,.92/(peak(out)||1));for(let i=0;i<out.length;i++)out[i]*=level;return [fade(out,rate,.0008,tail)]};
type Hit=(r:Rng,rate:number)=>Float32Array[];
const make=(seconds:number,level:number,draw:(out:Float32Array,r:Rng,rate:number)=>void,tail=.04):Hit=>(r,rate)=>{const out=blank(seconds,rate);draw(out,r,rate);return end(out,rate,level,tail)};
const {steel,brass,wood,enamel,rubber,glass,card,sheet,shell,tube,body,plastic}=stuff;

export const hits:Record<string,Hit>={
  latch:make(.3,.5,(o,r,s)=>{rub(o,.002*s,.05,2600,1700,1.2,.12,r,s);strike(o,.05*s,steel,.5,.42,r,s,1.5);strike(o,between(r,.082,.1)*s,steel,.7,.75,r,s,1.05);strike(o,.09*s,body,4,.35,r,s)}),
  // A car door is mostly air and rubber, with the lock on top.
  door:make(.55,.62,(o,r,s)=>{
    strike(o,.004*s,steel,.6,.26,r,s,1.3);rub(o,.02*s,.13,420,260,.7,.1,r,s,.8);
    const shut=between(r,.15,.18)*s;
    strike(o,shut,body,9,1.15,r,s,1.1);strike(o,shut,sheet,3.5,.34,r,s,.9);strike(o,shut+between(r,.006,.011)*s,steel,.7,.34,r,s);strike(o,shut+between(r,.03,.05)*s,sheet,2,.09,r,s,1.6);
  }),
  cloth:make(.42,.55,(o,r,s)=>{rub(o,.01*s,between(r,.2,.3),between(r,700,950),between(r,1700,2500),.6,.4,r,s,.45);crackles(o,.03*s,.24,60,1800,7600,1.2,.035,r,s)}),
  // A fist: the crack of the glove, the chest behind it and the air it moved.
  punch:make(.42,.92,(o,r,s)=>{burst(o,.001*s,.011,8200,1400,.62,r,s);strike(o,.002*s,card,.7,.5,r,s,.8);thump(o,.002*s,between(r,165,190),62,.075,.95,r,s);strike(o,.003*s,body,7,.8,r,s,1.4);strike(o,.004*s,wood,2.4,.28,r,s,.62);rub(o,.03*s,.12,900,420,.7,.07,r,s,.1)},.08),
  swing:make(.3,.5,(o,r,s)=>{rub(o,.002*s,.2,between(r,420,560),between(r,1500,2100),1.1,.62,r,s,.62);rub(o,.03*s,.14,2600,4200,.8,.1,r,s,.6)},.05),
  // A lot of car meeting something that will not move.
  smash:make(2.3,.94,(o,r,s)=>{
    burst(o,.001*s,.05,9000,900,.5,r,s);thump(o,.001*s,150,41,.2,.95,r,s,2.2);strike(o,.002*s,body,10,1.2,r,s,.75);
    for(let i=0;i<13;i++){const t=.002+.2*(i/13)**1.5*between(r,.7,1.3),k=(1-i/13)**1.1;strike(o,t*s,sheet,between(r,1.1,3.6),k*.85,r,s,between(r,.55,1.2))}
    crackles(o,.004*s,.22,190,700,6000,3.4,.15,r,s);
    for(let i=0;i<46;i++)strike(o,(.07+.75*r()**1.8)*s,glass,.12,.075*crackle(r,.2),r,s,between(r,.8,1.7));
    // One hubcap leaves the scene.
    for(let i=0,t=.46,gap=.19;i<11;i++,t+=gap,gap*=.8)strike(o,t*s,tube,.7,.2*.87**i,r,s,between(r,.72,.8));
  },.4),
  // Fire takes the air away, then everything it lifted comes back down.
  blast:make(2.8,.95,(o,r,s)=>{
    burst(o,.001*s,.03,11000,2400,.7,r,s);burst(o,.004*s,.34,2600,140,1.1,r,s);thump(o,.001*s,118,31,.42,1,r,s,2.4);thump(o,.05*s,74,36,.3,.4,r,s);
    crackles(o,.05*s,1.1,170,500,4200,4,.13,r,s);
    for(let i=0;i<16;i++)strike(o,(.35+1.5*r())*s,[wood,sheet,tube,plastic][Math.floor(r()*4)],1.4,.16*r(),r,s,between(r,.6,1.3));
  },.6),
  firework:make(2.4,.8,(o,r,s)=>{
    burst(o,.001*s,.1,1700,190,1,r,s);thump(o,.001*s,92,38,.16,.9,r,s,2);
    for(let i=0;i<230;i++)ping(o,(.22+1.5*r()**1.35)*s,scaled(r,1500,7600),1000/between(r,.9,3),(r()<.5?-1:1)*.1*crackle(r,.14),s);
  },.5),
  "break:wood":make(.8,.85,(o,r,s)=>{thump(o,.001*s,190,80,.05,.4,r,s);for(let i=0;i<8;i++)strike(o,(.002+.16*(i/8)**1.4*between(r,.6,1.4))*s,wood,between(r,.7,1.9),.8*(1-i/9),r,s,between(r,.7,1.5));crackles(o,.003*s,.13,120,900,5200,2,.13,r,s);for(let i=0;i<4;i++)strike(o,between(r,.26,.6)*s,wood,1.2,.2*r(),r,s,between(r,1,1.6))},.12),
  "break:metal":make(1.1,.8,(o,r,s)=>{strike(o,.002*s,sheet,1.8,1,r,s,1.1);strike(o,.003*s,tube,.9,.7,r,s,.74);thump(o,.001*s,170,70,.05,.4,r,s);for(let i=0,t=.17,gap=.15;i<7;i++,t+=gap*between(r,.8,1.2),gap*=.78)strike(o,t*s,i%2?tube:steel,.8,.36*.78**i,r,s,between(r,.7,1))},.2),
  "break:drum":make(1.2,.86,(o,r,s)=>{for(const [t,k] of [[.002,1],[between(r,.24,.3),.5],[between(r,.46,.55),.26]] as const){thump(o,t*s,124,76,.09,k*.7,r,s);strike(o,t*s,[[118,.3,1],[187,.26,.8],[302,.2,.7],[505,.14,.6],[910,.09,.5],[1660,.05,.4]],3,k*.75,r,s,between(r,.94,1.06))}},.2),
  "break:glass":make(1.1,.8,(o,r,s)=>{burst(o,.001*s,.018,12000,3000,.4,r,s);strike(o,.002*s,wood,1.4,.45,r,s);for(let i=0;i<70;i++)strike(o,(.003+.62*r()**2)*s,glass,.12,.2*crackle(r,.16),r,s,between(r,.7,1.7))},.2),
  "break:soft":make(.55,.8,(o,r,s)=>{thump(o,.001*s,250,96,.045,.55,r,s);burst(o,.001*s,.03,4200,900,.4,r,s);rub(o,.02*s,.34,1500,650,.6,.34,r,s,.12);strike(o,.004*s,tube,.8,.2,r,s,1.2)},.1),
  "break:plant":make(.75,.8,(o,r,s)=>{strike(o,.002*s,wood,2.2,.7,r,s,.6);thump(o,.001*s,130,60,.06,.4,r,s);rub(o,.004*s,.42,2300,1200,.45,.38,r,s,.12);crackles(o,.002*s,.42,240,1500,7800,1.4,.06,r,s)},.15),
  "break:sand":make(.6,.8,(o,r,s)=>{thump(o,.001*s,120,48,.06,.8,r,s);burst(o,.002*s,.09,3400,900,.55,r,s);crackles(o,.004*s,.36,420,900,5200,1.1,.05,r,s)},.15),
  // A bowling pin is a hollow maple bottle.
  "break:pin":make(.6,.88,(o,r,s)=>{const p=between(r,.94,1.08);strike(o,.002*s,[[640,.09,1],[1120,.07,.9],[1830,.045,.7],[2960,.025,.5],[210,.05,.4]],.7,1,r,s,p);for(let i=0,t=.12,gap=.13;i<4;i++,t+=gap,gap*=.7)strike(o,t*between(r,.9,1.1)*s,[[640,.06,1],[1120,.04,.8],[1830,.03,.5]],.8,.3*.7**i,r,s,p*between(r,.9,1.1))},.1),
  "break:wet":make(.6,.85,(o,r,s)=>{thump(o,.001*s,210,70,.05,.75,r,s);strike(o,.002*s,[[230,.04,1],[420,.03,.7],[980,.012,.4]],3,.7,r,s);for(let i=0;i<90;i++)bubble(o,(.006-.07*Math.log(1-r()))*s,bubbleSize(r,.001,.008,.002),.05*between(r,.3,1)*(r()<.5?-1:1),s,.1);rub(o,.006*s,.2,1700,700,.6,.3,r,s,.1)},.12),
  // A street main with its lid off.
  "break:hydrant":make(3.2,.8,(o,r,s)=>{strike(o,.002*s,sheet,2.4,1,r,s,.7);strike(o,.003*s,steel,1.2,.8,r,s,.6);thump(o,.001*s,140,55,.09,.6,r,s);rub(o,.03*s,2.9,1400,2600,.4,.42,r,s,.07);rub(o,.03*s,2.9,520,430,.6,.4,r,s,.1);for(let i=0;i<240;i++)bubble(o,(.1+2.6*r())*s,bubbleSize(r,.0009,.006,.002),.03*r(),s,.1)},.7),
  // Nylon filling with air in one breath.
  chute:make(1.1,.85,(o,r,s)=>{rub(o,.002*s,.2,500,1500,.6,.5,r,s,.85);const open=.19*s;burst(o,open,.05,3600,500,.8,r,s);thump(o,open,120,52,.1,.8,r,s);for(let i=0,t=.25;i<9;i++,t+=between(r,.05,.09))burst(o,t*s,.014,2600,700,.34*.84**i,r,s)},.25),
  // Two rising whoops from a cheap plastic horn on a buggy.
  siren:make(1.5,.6,(o,r,s)=>{
    const horn=[new Filter("band",1150,1.3,s),new Filter("band",2300,2,s),new Filter("band",640,.9,s)];
    const base=between(r,500,545);let p=0;
    for(let i=0;i<o.length;i++){const t=i/s,u=(t%.72)/.72,on=t<1.42?Math.min(1,u*24)*Math.min(1,(1-u)*16):0;p=(p+(base+760*u**1.5)/s)%1;const x=(p<.42?1:-.72)*on;o[i]=horn[0].run(x)*.7+horn[1].run(x)*.35+horn[2].run(x)*.5}
  },.05),
  hop:make(.3,.6,(o,r,s)=>{thump(o,.001*s,88,210,.04,.4,r,s,1.2);strike(o,.002*s,rubber,7,.6,r,s,1.3);rub(o,.004*s,.13,500,1300,.8,.16,r,s,.4)},.06),
  jump:make(.24,.5,(o,r,s)=>{rub(o,.002*s,.14,620,1500,.7,.42,r,s,.45);strike(o,.002*s,body,8,.3,r,s,1.6)},.05),
  // Heavy printed paper, folded a hundred times before.
  "paper:open":make(.62,.72,(o,r,s)=>{for(let k=0;k<4;k++){const t=.004+k*between(r,.075,.1);rub(o,t*s,.11,between(r,900,1300),between(r,2400,3600),.55,.4,r,s,.35);crackles(o,t*s,.07,46,1500,7200,.8,.07,r,s);burst(o,(t+.05)*s,.007,5200,1200,.26,r,s)}thump(o,.38*s,150,85,.03,.22,r,s)},.1),
  "paper:close":make(.46,.7,(o,r,s)=>{for(let k=0;k<3;k++){const t=.003+k*between(r,.07,.09);rub(o,t*s,.09,between(r,2300,3200),between(r,900,1200),.55,.38,r,s,.3);crackles(o,t*s,.05,34,1300,6400,.8,.07,r,s)}burst(o,.26*s,.012,3200,500,.5,r,s);thump(o,.262*s,170,80,.035,.34,r,s)},.08),
  "paper:move":make(.22,.5,(o,r,s)=>{rub(o,.002*s,.15,1500,2700,.6,.42,r,s,.4);crackles(o,.004*s,.12,20,1800,6000,.8,.05,r,s)},.05),
  "paper:over":make(.07,.42,(o,r,s)=>{strike(o,.001*s,card,.6,.5,r,s,between(r,1.1,1.25));strike(o,.002*s,wood,1,.16,r,s,1.6)},.02),
  pin:make(.4,.8,(o,r,s)=>{strike(o,.002*s,card,.4,.5,r,s);strike(o,.012*s,wood,1.3,.9,r,s,.9);strike(o,.013*s,steel,.3,.24,r,s,2.1);thump(o,.012*s,180,95,.035,.4,r,s)},.08),
  stamp:make(.42,.86,(o,r,s)=>{thump(o,.002*s,165,72,.05,.75,r,s);strike(o,.003*s,rubber,6,.8,r,s,1.2);strike(o,.004*s,wood,2,.5,r,s,.8);rub(o,.11*s,.07,900,1700,.8,.14,r,s,.3);strike(o,.17*s,wood,1.2,.12,r,s,1.3)},.08),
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
  // A thin brass disc dropped into the hand.
  coin:make(1,.42,(o,r,s)=>{const p=between(r,1.5,1.62);strike(o,.002*s,brass,.25,.62,r,s,p);strike(o,between(r,.05,.075)*s,brass,.3,.36,r,s,p*1.004);strike(o,.002*s,card,1,.35,r,s)},.2),
  // Tyres catching for a moment before they grip.
  pop:make(.5,.5,(o,r,s)=>{for(let i=0,t=.002;i<2+r()*3;i++,t+=between(r,.035,.09)){strike(o,t*s,[[92,.03,1],[184,.026,.9],[372,.02,.8],[810,.012,.6],[1650,.008,.4]],1.6,.95*.75**i,r,s,between(r,.8,1.25));rub(o,t*s,.05,1500,600,.5,.3*.7**i,r,s,.06)}}),
  shift:make(.16,.5,(o,r,s)=>{strike(o,.002*s,steel,.7,.6,r,s,1.2);strike(o,.012*s,body,3,.5,r,s,1.6)}),
  // Compressed air let go behind the driver's head.
  // Hot rubber spitting as a slide builds, and the last air leaving a car on its way down.
  spark:make(.26,.5,(o,r,s)=>{crackles(o,.001*s,.12,46,2600,9000,.9,.5,r,s);strike(o,.002*s,steel,1.4,.5,r,s,1.5)}),
  glug:make(1.3,.55,(o,r,s)=>{for(let i=0,t=.01;i<9+r()*5;i++,t+=between(r,.03,.13))bubble(o,t*s,between(r,.0045,.017),between(r,.4,1),s,between(r,.06,.16));for(let i=0;i<260;i++)bubble(o,s*(.02+r()*.95),bubbleSize(r,.0008,.005),.07,s,.1);rub(o,.01*s,1,300,170,.7,.2,r,s,.3)},.2),
  boost:make(.9,.5,(o,r,s)=>{rub(o,.004*s,.7,420,2600,.7,.5,r,s,.3);rub(o,.02*s,.8,5200,3100,1.4,.1,r,s,.15);strike(o,.003*s,body,5,.4,r,s,1.3)},.1),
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
