import {between,bubble,bubbleSize,fade,Filter,noise,TAU,type Rng} from "./dsp.ts";
import {settle} from "./rain.ts";

// One small wave meeting the quay wall: it swells, slaps, breaks into
// bubbles, then drains back through the stones.
export function lap(r:Rng,rate:number){
  const seconds=between(r,2.1,2.9),n=Math.round(seconds*rate),out=new Float32Array(n);
  const hit=between(r,.24,.5),force=between(r,.55,1),air=noise(n,r);
  const deep=new Filter("low",between(r,170,280),.8,rate),mouth=new Filter("band",between(r,240,520),1.1,rate),spray=new Filter("band",between(r,1100,2100),.5,rate),soft=new Filter("low",2700,.6,rate);
  let slow=0,ripple=0;
  for(let i=0;i<n;i++){
    const t=i/rate,after=t-hit;
    if(i%380===0){slow+=(r()-slow)*.4;ripple+=(r()-ripple)*.55}
    const swell=Math.exp(-(((t-hit)/(after<0?.17:.3))**2)),slap=after<0?0:Math.min(1,after/.006)*Math.exp(-after/.055);
    const drain=after<0?0:Math.min(1,after/.18)*Math.exp(-after/.62);
    const x=air[i];
    out[i]=deep.run(x)*(swell*.5+slap*.95)*force+mouth.run(x)*(slap*.75+swell*.16*slow+drain*.08*ripple)*force
      +soft.run(spray.run(x))*(slap*.24+drain*.13*(.3+ripple)+swell*.03)*force;
  }
  const count=Math.round(620*force*seconds/2.5);
  for(let i=0;i<count;i++){
    const early=r()<.62,t=hit+(early?between(r,0,.03)-.12*Math.log(1-r()):between(r,.15,.35)-.45*Math.log(1-r()));
    const size=bubbleSize(r,.0006,early?.0085:.0045);
    bubble(out,t*rate,size,.062*force*(size/.002)**.85*between(r,.25,1)*(early?1:.55)*(r()<.5?-1:1),rate,between(r,.05,.13));
  }
  // Air caught in the gaps between stones comes back up as a few round gulps.
  for(let k=Math.floor(r()*3.4);k>0;k--){
    let t=hit+between(r,.1,.95),size=between(r,.0065,.0135);
    for(let j=1+Math.floor(r()*3);j>0;j--){
      bubble(out,t*rate,size,.15*force*between(r,.4,1),rate,between(r,.07,.16));
      t+=between(r,.05,.14);size*=between(r,.8,1.08);
    }
  }
  return [fade(out,rate,.02,.35)];
}
// The open harbour behind the near waves: many distant laps, none distinct.
export function wash(r:Rng,rate:number,seconds:number){
  const n=Math.round(seconds*rate),sides=[new Float32Array(n),new Float32Array(n)];
  const waves=Array.from({length:7},()=>({turns:2+Math.floor(r()*5),phase:r()*TAU,side:between(r,-1,1)}));
  const swell=(i:number,ch:number)=>{
    let v=0;
    for(const w of waves)v+=(.5+.5*Math.sin(TAU*w.turns*i/n+w.phase))**3*(1+(ch?-1:1)*w.side*.6);
    return .3+v/3;
  };
  for(let ch=0;ch<2;ch++){
    const out=sides[ch],air=noise(n,r),band=new Filter("low",620,.5,rate),lift=new Filter("high",74,.6,rate),top=new Filter("band",1500,.45,rate);
    for(let i=n-9000;i<n;i++){lift.run(band.run(air[i]));top.run(air[i])}
    let v=swell(0,ch),step=0;
    for(let i=0;i<n;i++){
      if(i%512===0){const next=swell(i+512,ch);step=(next-v)/512}
      v+=step;
      out[i]=(lift.run(band.run(air[i]))*.42+top.run(air[i])*.1)*v;
    }
  }
  for(let i=0;i<seconds*1500;i++){
    const at=r()*n;
    if(r()*1.7>swell(at,0))continue;
    const size=bubbleSize(r,.0007,.006),side=between(r,-1,1),amp=.026*(size/.002)**.8*between(r,.2,1)*(r()<.5?-1:1);
    bubble(sides[0],at,size,amp*(1+side*.7),rate,.08,true);bubble(sides[1],at+side*14,size,amp*(1-side*.7),rate,.08,true);
  }
  for(const side of sides)settle(side,[new Filter("low",3300,.6,rate)]);
  return sides;
}
