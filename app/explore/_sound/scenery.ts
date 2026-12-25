import {between,crackle,Filter,noise,ping,scaled,settle,TAU,type Rng} from "./dsp.ts";
import {crackles,make,rub,strike,stuff,thump} from "./hits.ts";
import {swell} from "./winds.ts";

const {steel,brass,wood,sheet,card,tube,body}=stuff;
// Rain on open ground: a hiss of drops too many to count, and the few that land close by.
export function rain(r:Rng,rate:number,seconds:number){
  const n=Math.round(seconds*rate),out=settle(noise(n,r),[new Filter("high",620,.6,rate),new Filter("low",5200,.5,rate),new Filter("peak",2600,.7,rate,5)]),gust=swell(r,n,Math.round(seconds),.7);
  for(let i=0;i<n;i++)out[i]*=.2*(.75+.5*gust(i));
  for(let i=0;i<seconds*230;i++)ping(out,r()*n,scaled(r,900,6800),between(r,260,900),.34*crackle(r,.08)*(r()<.5?-1:1),rate,r()<.3?.6:0,true);
  return [out];
}
// The same rain from inside a car: a tin roof with felt under it.
export function roof(r:Rng,rate:number,seconds:number){
  const n=Math.round(seconds*rate),out=settle(noise(n,r),[new Filter("band",420,.5,rate),new Filter("low",1500,.6,rate)]);for(let i=0;i<n;i++)out[i]*=.16;
  for(let i=0;i<seconds*95;i++){const at=r()*n,k=.5*crackle(r,.07);for(const [hz,gain] of [[scaled(r,170,260),.8],[scaled(r,340,560),1],[scaled(r,900,1700),.35]])ping(out,at,hz,between(r,42,95),k*gain*(r()<.5?-1:1),rate,0,true)}
  return [settle(out,[new Filter("high",90,.6,rate)])];
}
// A full grandstand that never quite sits down: hundreds of open mouths, a few of them close.
export function stands(r:Rng,rate:number,seconds:number){
  const n=Math.round(seconds*rate),out=new Float32Array(n),hush=settle(noise(n,r),[new Filter("band",820,.55,rate),new Filter("low",3000,.6,rate)]),tide=swell(r,n,3,.7);
  for(let k=0;k<seconds*9;k++){
    // Each voice slides up into a shout and falls off it.
    const at=Math.floor(r()*n),long=Math.round(between(r,.5,1.5)*rate),hz=scaled(r,150,430),big=.2*crackle(r,.12),rise=between(r,.06,.22);let p=r(),last=0;
    for(let i=0;i<long;i++){const u=i/long;p=(p+hz*(1+rise*Math.sin(Math.PI*u))/rate)%1;const push=p<.5?Math.sin(TAU*p)**2:0;out[(at+i)%n]+=(push-last)*3*big*Math.sin(Math.PI*u)**1.4;last=push}
  }
  settle(out,[new Filter("peak",640,1.6,rate,9),new Filter("peak",1150,2,rate,8),new Filter("low",2600,.7,rate),new Filter("high",180,.6,rate)]);
  for(let i=0;i<n;i++)out[i]=out[i]*.5+hush[i]*.34*(.7+.6*tide(i));
  return [out];
}
// Twenty-four pictures a second, each pulled down by a claw, and the motor that does it.
export function whirr(r:Rng,rate:number,seconds:number){
  const n=Math.round(seconds*rate),air=noise(n,r),out=settle(air,[new Filter("band",1900,.8,rate)]);
  for(let i=0;i<n;i++)out[i]=out[i]*.09+.05*Math.sin(TAU*120*i/rate)+.03*Math.sin(TAU*240*i/rate+1);
  for(let k=0;k<seconds*48;k++){const at=(k/48+(k%2?.0016:0))*rate,g=k%2?.12:.2;for(const [hz,fall] of [[between(r,1300,1420),310],[between(r,2900,3300),480],[410,190]])ping(out,at,hz,fall,g*between(r,.85,1.1),rate,0,true)}
  return [out];
}
// Forty wire baskets on small bad wheels.
export function rattle(r:Rng,rate:number,seconds:number){
  const n=Math.round(seconds*rate),out=settle(noise(n,r),[new Filter("band",240,.7,rate),new Filter("low",900,.6,rate)]),shake=swell(r,n,Math.round(seconds*3),1.3);
  for(let i=0;i<n;i++)out[i]*=.4*(.6+shake(i));
  for(let k=0;k<seconds*58;k++){const at=r()*n;if(r()>.25+shake(at))continue;const pitch=between(r,.8,1.3),g=.15*crackle(r,.12);for(const [hz,t60,gain] of tube)ping(out,at,hz*pitch*between(r,.98,1.02),6.9/(t60*.6),g*gain,rate,0,true)}
  return [out];
}
// A flash too far off to see, rolling round the bay. Small speakers hear it by its middle.
const thunder=make(6,.85,(o,r,s)=>{
  const n=o.length,claps=Array.from({length:11},(_,i)=>({at:(i?between(r,.05,3.4):.12)*s,size:(i?between(r,.2,.8):1)/(1+i*.08),long:between(r,.25,.95)*s})),low=new Filter("low",170,.6,s),mid=new Filter("band",380,.6,s),floor=new Filter("high",34,.6,s);
  for(let i=0;i<n;i++){let g=0;for(const c of claps){const t=i-c.at;if(t>0)g+=c.size*(1-Math.exp(-t/(.05*s)))*Math.exp(-t/c.long)}const x=r()*2-1;o[i]=floor.run(low.run(x)*5+mid.run(x)*1.2*Math.exp(-i/s/1.9))*g}
},1.4);
// Pieces of the film: the slate, his umbrella, one bolt, a hall switch and a car that went by too fast.
export const pieces={
  thunder,
  slate:make(.42,.86,(o,r,s)=>{rub(o,.002*s,.07,700,1900,.8,.07,r,s,.8);const hit=.085*s;strike(o,hit,wood,.35,.8,r,s,2.3);strike(o,hit+1,card,.2,1,r,s,1.4);thump(o,hit,420,240,.02,.3,r,s);strike(o,hit+.011*s,wood,.6,.3,r,s,1.2)}),
  umbrella:make(.95,.6,(o,r,s)=>{for(let i=0;i<4;i++)rub(o,(.01+i*.05)*s,.16,between(r,1500,2100),between(r,600,900),.6,.26,r,s,.3);crackles(o,.05*s,.34,40,1500,5200,.9,.08,r,s);strike(o,.33*s,tube,.6,.42,r,s,1.3);strike(o,.35*s,steel,.4,.5,r,s,1.7);for(let i=0;i<5;i++)strike(o,between(r,.5,.88)*s,card,.8,.1,r,s,.7)},.08),
  bolt:make(1.25,.7,(o,r,s)=>{let t=.003,gap=between(r,.17,.2),k=.95;for(let i=0;i<9;i++,t+=gap,gap*=.72,k*=.66)strike(o,t*s,brass,.28,k,r,s,between(r,1.12,1.2));rub(o,.62*s,.34,2600,2100,3,.05,r,s,.3)},.1),
  clunk:make(.7,.8,(o,r,s)=>{thump(o,.002*s,150,66,.05,.6,r,s);strike(o,.003*s,steel,1.2,.8,r,s,.72);strike(o,.02*s,sheet,1.6,.5,r,s,.9);for(let i=0;i<o.length;i++){const t=i/s-.05;if(t>0)o[i]+=.035*Math.sin(TAU*120*t)*Math.sign(Math.sin(TAU*60*t))*Math.exp(-t/.16)}}),
  whoosh:make(1,.62,(o,r,s)=>{rub(o,.004*s,.9,1500,420,.55,.8,r,s,.42);rub(o,.12*s,.7,3600,1300,.7,.22,r,s,.4);strike(o,.34*s,body,14,.2,r,s,.9)},.12),
};
