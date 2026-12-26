import {between,fade,Filter,noise,type Rng} from "./dsp.ts";

// How long each place rings, how far apart its walls are, what they swallow, how loud it is, and how bright.
export const halls={open:[.7,42,.5,.7,.8],street:[1.35,17,.2,1,1],tunnel:[2.4,7,.08,1.5,.75],room:[.42,4.2,.45,1.1,.7],hall:[1.9,21,.16,1.2,.9]} as const;
export type Hall=keyof typeof halls;
// First echoes come off the two facing walls, further and duller each time,
// then smear into a tail that loses its top first.
export function hall(kind:Hall,r:Rng,rate:number,longest:number){
  const [seconds,width,loss,loud,bright]=halls[kind],n=Math.round(Math.min(longest,seconds)*rate),sides=[new Float32Array(n),new Float32Array(n)];
  for(let ch=0;ch<2;ch++){
    const out=sides[ch];
    for(let order=1;order<=5;order++)for(const wall of [0,1]){
      const path=order*width*between(r,.86,1.1)+(wall===ch?0:1.6),at=Math.round(path/343*rate),level=(1-loss)**order/(1+path/9)*(wall===ch?1:.55);
      if(at>=n)continue;
      // A facade scatters, so each echo is a short cluster.
      const dull=new Filter("low",7200*bright/(1+order*.55),.6,rate),spread=Math.round(rate*(.0012+order*.0011));
      for(let i=0;i<spread*4&&at+i<n;i++)out[at+i]+=dull.run((i<spread?(r()*2-1)*(1-i/spread):0)+(i?0:1.6))*level;
    }
    const wide=noise(n,r),low=new Filter("low",520,.6,rate),mid=new Filter("band",1100,.45,rate),high=new Filter("high",2600,.6,rate),start=width/343*1.3;
    for(let i=0;i<n;i++){
      const t=i/rate,x=wide[i],rise=Math.min(1,Math.max(0,(t-start*.4)/start));
      out[i]+=(low.run(x)*.5*Math.exp(-6.9*t/seconds)+mid.run(x)*.55*Math.exp(-6.9*t/(seconds*.9))+high.run(x)*.3*bright*Math.exp(-6.9*t/(seconds*.42)))*rise*.16*loud;
    }
    fade(out,rate,.0002,Math.min(.1,seconds*.2));
  }
  return sides;
}
