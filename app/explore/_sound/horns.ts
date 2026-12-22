import {between,fade,Filter,noise,peak,TAU,type Rng} from "./dsp.ts";
import {strike} from "./hits.ts";

// `width` is how much of each cycle the diaphragm spends moving air, and
// `throat` the resonances of the trumpet: pitch, sharpness and strength.
// European rules want most of a car horn between 1800 and 3550 Hz.
type Horn={notes:number[];width:number;throat:[number,number,number][];rise:number;fall:number;long:[number,number];breath:number;level:number};
export const honks:Record<string,Horn>={
  car:{notes:[411,508],width:.075,throat:[[420,.7,.5],[1950,2.6,1],[2700,3.4,1],[3450,4,.6]],rise:.032,fall:.03,long:[.34,.5],breath:.02,level:.3},
  low:{notes:[334,418],width:.09,throat:[[340,.7,.6],[1850,2.4,1],[2450,3.4,.9],[3250,4,.5]],rise:.036,fall:.034,long:[.36,.55],breath:.02,level:.3},
  small:{notes:[437],width:.07,throat:[[450,.8,.35],[2150,2.6,1],[3050,3.6,.9]],rise:.024,fall:.026,long:[.26,.4],breath:.02,level:.36},
  truck:{notes:[262,311,392],width:.17,throat:[[300,.6,1],[860,1.3,.9],[1500,2,.6],[2350,2.6,.3]],rise:.075,fall:.07,long:[.55,.75],breath:.05,level:.24},
  boat:{notes:[372,466],width:.15,throat:[[400,.7,1],[1150,1.5,.9],[2050,2.2,.6]],rise:.05,fall:.05,long:[.5,.7],breath:.05,level:.3},
  tug:{notes:[181,228],width:.22,throat:[[190,.6,1],[520,1.1,.9],[980,1.8,.5],[1700,2,.22]],rise:.11,fall:.12,long:[.9,1.15],breath:.07,level:.42},
  ferry:{notes:[139],width:.26,throat:[[150,.7,1],[330,1.1,.85],[640,1.7,.45],[1150,2,.18]],rise:.22,fall:.3,long:[2.9,3.4],breath:.08,level:.56},
};
export function honk(kind:string,r:Rng,rate:number){
  const h=honks[kind],held=between(r,...h.long),n=Math.round((held+h.fall*5+.03)*rate),out=new Float32Array(n),air=noise(n,r);
  for(const note of h.notes){
    const hz=note*between(r,.994,1.006),bank=h.throat.map(([f,q])=>new Filter("band",f*between(r,.98,1.02),q,rate)),round=new Filter("low",7000,.6,rate);
    let phase=r(),drift=0,last=0;
    for(let i=0;i<n;i++){
      const t=i/rate,up=1-Math.exp(-t/h.rise),down=t>held?Math.exp(-(t-held)/h.fall):1;
      drift+=(air[i]-drift)*.0009;
      phase+=hz*(.965+.035*up-.02*(1-down)+drift*.12)/rate;
      if(phase>=1)phase-=1;
      const width=h.width*(1.5-.5*up),push=phase<width?Math.sin(Math.PI*phase/width)**2:0;
      const x=round.run((push-last)*3.2+(push-width/2)*.5+air[i]*h.breath*(.4+push));
      last=push;
      let y=0;
      for(let k=0;k<bank.length;k++)y+=bank[k].run(x)*h.throat[k][2];
      out[i]+=y*up**1.5*down*h.level*1.9;
    }
  }
  const most=peak(out);
  if(most>.92)for(let i=0;i<n;i++)out[i]*=.92/most;
  return [fade(out,rate,.001,.03)];
}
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
// Loose steel balls shaken in a strap of small round bells.
export function sleigh(r:Rng,rate:number){
  const n=Math.round(1.05*rate),out=new Float32Array(n);
  for(const beat of [.004,.2,.41])for(let i=0;i<9;i++)strike(out,(beat+between(r,0,.075))*rate,[[3260,.28,1],[4180,.24,.9],[6120,.14,.6],[8900,.07,.3]],.15,.1*between(r,.3,1),r,rate,between(r,.86,1.22));
  return [fade(out,rate,.0008,.2)];
}
