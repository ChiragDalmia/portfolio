import {between,crackle,Filter,noise,ping,scaled,TAU,type Rng} from "./dsp.ts";

const lead=9000;
// Slow swells that come back to where they began, so a loop has no seam.
export function swell(r:Rng,n:number,most:number,sharp:number){
  const waves=Array.from({length:9},(_,i)=>({turns:1+Math.floor(r()*most),phase:r()*TAU,size:between(r,.4,1)/(1+i*.12)})),total=waves.reduce((s,w)=>s+w.size,0);
  return (i:number)=>{let v=0;for(const w of waves)v+=w.size*Math.sin(TAU*w.turns*i/n+w.phase);return Math.max(0,.5+.95*v/total)**sharp};
}
// Air tumbling past the ears and round corners. Eddies set the low roar, and
// edges sing at a pitch that follows the gust.
export function wind(r:Rng,rate:number,seconds:number){
  const n=Math.round(seconds*rate),gust=swell(r,n,Math.round(seconds*.9),1.5),lag=Math.round(rate*.11),edges=[between(r,330,420),between(r,610,760)];
  return [0,1].map(ch=>{
    const out=new Float32Array(n),air=noise(n,r),roar=new Filter("low",150,.6,rate),deep=new Filter("high",38,.6,rate),mid=new Filter("band",430,.42,rate),top=new Filter("band",1500,.5,rate),far=new Filter("low",2400,.6,rate),sing=edges.map(()=>new Filter());
    let g=0;
    for(let i=-lead;i<n;i++){
      const at=(i+n)%n,x=air[at];
      if((i+lead)%128===0){g=gust(at+ch*lag);sing.forEach((f,k)=>f.set("band",edges[k]*(.62+.62*g),13,rate))}
      let y=deep.run(roar.run(x))*(.5+1.5*g)*1.05+mid.run(x)*(.1+.8*g*g)*.42+top.run(x)*g**2.4*.12;
      for(let k=0;k<2;k++)y+=sing[k].run(x)*g**2*[.2,.12][k];
      y=far.run(y);
      if(i>=0)out[i]=y*.72;
    }
    return out;
  });
}
// Palm fronds knocking together, more of them in every gust.
export function rustle(r:Rng,rate:number,seconds:number){
  const n=Math.round(seconds*rate),gust=swell(r,n,Math.round(seconds*.8),1.7),sides=[new Float32Array(n),new Float32Array(n)];
  for(let i=0;i<seconds*2400;i++){
    const at=r()*n,g=gust(at);
    if(r()*1.5>g+.05)continue;
    const side=between(r,-1,1),level=.03*crackle(r,.09)*(.4+g),hz=scaled(r,1400,8200);
    for(const ch of [0,1])ping(sides[ch],at,hz,1000/between(r,.8,3.4),level*(1+(ch?side:-side)*.6)*(r()<.5?-1:1),rate,0,true);
  }
  for(const out of sides){
    const air=noise(n,r),hush=new Filter("band",3100,.45,rate),soft=new Filter("low",6400,.6,rate);
    for(let i=-lead;i<n;i++){const at=(i+n)%n,y=soft.run(hush.run(air[at]));if(i>=0)out[i]+=y*gust(i)*.075}
  }
  return sides;
}
// A canopy overhead: nylon that never stops snapping, and lines that hum.
export function flutter(r:Rng,rate:number,seconds:number){
  const n=Math.round(seconds*rate),out=new Float32Array(n),air=noise(n,r),band=new Filter("band",620,.5,rate),top=new Filter("band",2100,.6,rate);
  const flaps:{at:number;size:number;long:number}[]=[];
  for(let t=0;t<seconds-.03;t+=between(r,.045,.105))flaps.push({at:t*rate,size:between(r,.25,1),long:between(r,.012,.034)*rate});
  let k=0,snap=0,fall=.999;
  for(let i=-lead;i<n;i++){
    const at=(i+n)%n;
    if(at===0)k=0;
    while(k<flaps.length&&at>=flaps[k].at){snap=Math.max(snap,flaps[k].size);fall=Math.exp(-1/flaps[k].long);k++}
    snap*=fall;
    const x=air[at],y=band.run(x)*(.12+snap*.85)+top.run(x)*snap*snap*.42;
    if(i>=0)out[i]=y*.6;
  }
  return [out];
}
