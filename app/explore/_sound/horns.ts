import {between,fade,Filter,noise,TAU,type Rng} from "./dsp.ts";
import {strike} from "./hits.ts";

// A thumb lever spins two strikers against the inside of a steel dome.
export function ringer(r:Rng,rate:number){
  const n=Math.round(1.25*rate),out=new Float32Array(n),pitch=between(r,.97,1.03),dome=[[2140,.95,1],[2152,.9,.6],[4870,.5,.7],[8230,.22,.35]] as const;
  for(const from of [.002,between(r,.27,.33)])for(let i=0,t=from,gap=between(r,.026,.032);i<7;i++,t+=gap,gap*=1.09)strike(out,t*rate,dome,.22,.2*(1-i*.09)*between(r,.7,1),r,rate,pitch);
  return [fade(out,rate,.0008,.25)];
}
// The pea crosses the slot forty-odd times a second and chops the note up.
export function whistle(r:Rng,rate:number){
  const held=between(r,.42,.58),n=Math.round((held+.12)*rate),out=new Float32Array(n),air=noise(n,r),jet=new Filter("band",3100,1.2,rate);
  const a=between(r,2820,2960),b=a*1.075,spin=between(r,40,50);
  let p=0,q=0,pea=0,drift=0;
  for(let i=0;i<n;i++){
    const t=i/rate,blow=Math.min(1,t/.022)*(t>held?Math.exp(-(t-held)/.018):1);
    drift+=(air[i]-drift)*.002;pea+=spin*(1+drift*3)/rate;
    const chop=.5+.5*Math.sin(TAU*pea),f=.95+.05*blow+drift*.02+chop*.012;
    p=(p+a*f/rate)%1;q=(q+b*f/rate)%1;
    out[i]=((Math.sin(TAU*p)+.08*Math.sin(2*TAU*p))*(.25+.75*chop)+(Math.sin(TAU*q)+.06*Math.sin(2*TAU*q))*(1-.7*chop)*.8+jet.run(air[i])*1.1)*blow**1.3*.17;
  }
  return [fade(out,rate,.001,.03)];
}
