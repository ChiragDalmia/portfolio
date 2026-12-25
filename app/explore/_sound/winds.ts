import {between,crackle,Filter,noise,ping,scaled,TAU,type Rng} from "./dsp.ts";
import {strike} from "./hits.ts";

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
// The city from a few streets away. Every passing car is there, but only its
// low half survives the distance.
export function city(r:Rng,rate:number,seconds:number){
  const n=Math.round(seconds*rate),sides=[new Float32Array(n),new Float32Array(n)],still=swell(r,n,5,.6);
  const passes=Array.from({length:Math.round(seconds*1.7)},()=>({at:r()*n,wide:between(r,.7,2)*rate,from:between(r,-1,1),far:between(r,.25,1),hum:between(r,62,118)}));
  sides.forEach((out,ch)=>{
    const air=noise(n,r),low=new Filter("low",260,.5,rate),road=new Filter("band",640,.5,rate),lift=new Filter("high",44,.6,rate),far=new Filter("low",1500,.6,rate);
    let a=.4,b=0;
    for(let i=-lead;i<n;i++){
      const at=(i+n)%n;
      if((i+lead)%256===0){
        a=.55+.3*still(at);b=0;
        for(const p of passes){let d=Math.abs(at-p.at);d=Math.min(d,n-d)/p.wide;if(d<2.6)b+=p.far*Math.exp(-d*d)*(1+(ch?1:-1)*p.from*.7)}
      }
      const y=far.run(lift.run(low.run(air[at]))*(a+b*.5)*.5+road.run(air[at])*(.12+b*.5)*.28);
      if(i>=0)out[i]=y;
    }
  });
  // Engines idle and pull away somewhere behind the buildings.
  for(const p of passes){
    let turn=0;
    for(let i=-Math.round(p.wide*2);i<p.wide*2;i++){
      const at=((Math.round(p.at)+i)%n+n)%n,u=i/p.wide,g=Math.exp(-u*u)*p.far*.012;
      turn+=p.hum*(1-.05*Math.tanh(u*2))/rate;
      const y=(Math.sin(TAU*turn)+.6*Math.sin(2*TAU*turn+1)+.35*Math.sin(3*TAU*turn+2))*g*Math.min(1,(1-Math.abs(u)/2)*6);
      sides[0][at]+=y*(1-p.from*.5);sides[1][at]+=y*(1+p.from*.5);
    }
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
// A crowd clapping. Each pair of hands traps its own pocket of air, claps in
// its own time, and tires at its own moment.
export function applause(r:Rng,rate:number,seconds:number,hands:number){
  const n=Math.round(seconds*rate),sides=[new Float32Array(n),new Float32Array(n)];
  for(let k=0;k<hands;k++){
    const cup=between(r,520,1500),beat=between(r,.2,.34),side=between(r,-1,1),far=between(r,1.4,7),stop=seconds*between(r,.45,.86),bank=Array.from({length:3},()=>{
      const clap=new Float32Array(Math.round(.05*rate));
      strike(clap,2,[[cup,.02,1],[cup*between(r,1.9,2.3),.012,.7],[cup*between(r,3.4,4.4),.007,.5],[between(r,190,260),.016,.3]],between(r,.3,.6),.8,r,rate);
      const air=noise(clap.length,r),band=new Filter("band",cup*2.1,.6,rate);
      for(let i=2;i<clap.length;i++)clap[i]+=band.run(air[i])*.5*Math.exp(-(i-2)/rate/.0045);
      return new Filter("low",12000/(1+far*.3),.6,rate).over(clap);
    });
    for(let t=between(r,.02,.4);t<stop;t+=beat*between(r,.9,1.1)){
      const clap=bank[Math.floor(r()*3)],level=.34/far*between(r,.55,1)*Math.min(1,(stop-t)/(seconds*.3));
      for(const ch of [0,1]){const at=Math.round((t+far/343+(ch?-side:side)*.0003)*rate),g=level*(1+(ch?side:-side)*.6);for(let i=0;i<clap.length&&at+i<n;i++)if(at+i>=0)sides[ch][at+i]+=clap[i]*g}
    }
  }
  return sides;
}
