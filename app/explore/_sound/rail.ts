import {between,fade,Filter,Mode,noise,ping,press,type Rng} from "./dsp.ts";

// Resonances of a resilient tram wheel, measured by Sun, Thompson and others
// (Applied Acoustics 170, 2020), with its damping.
export const wheel=[667,900,1746,2313,3132,3230];
// An axle dropping over the gap between two rails.
export function joint(r:Rng,rate:number){
  const n=Math.round(.42*rate),out=new Float32Array(n),push=new Float32Array(n),lead=60;
  press(push,lead,between(r,1.1,2),1,rate);press(push,lead+rate*between(r,.0025,.006),between(r,1.4,2.6),between(r,.35,.7),rate);
  const modes=[new Mode(between(r,52,68),.13,.42,rate),new Mode(between(r,96,122),.1,.5,rate)];
  // The rail itself rings short because the street holds it.
  for(const f of [238,342,505,764,1080])modes.push(new Mode(f*between(r,.93,1.08),between(r,.03,.06),between(r,.35,.75),rate));
  for(const f of wheel)modes.push(new Mode(f*between(r,.985,1.015),between(r,.07,.16),between(r,.05,.17),rate));
  for(const m of modes)for(let i=0;i<n;i++)out[i]+=m.run(push[i]);
  const air=noise(n,r),band=new Filter("band",between(r,700,1100),.6,rate);
  for(let i=lead;i<n;i++)out[i]+=band.run(air[i])*.16*Math.exp(-(i-lead)/rate/.016);
  for(let i=0;i<n;i++)out[i]*=.5;
  return [fade(out,rate,.001,.08)];
}
// A foot gong: a shallow bronze shell. Each resonance is really two, slightly
// apart, which is what makes a real bell shimmer.
export function gong(r:Rng,rate:number){
  const n=Math.round(2.3*rate),out=new Float32Array(n),root=between(r,1002,1010),hard=between(r,.7,1);
  const partials:[number,number,number][]=[[1,2.3,.5],[2.74,1.25,.34],[5.08,.62,.2],[7.92,.3,.1],[1.86,.5,.06],[3.9,.4,.05]];
  for(const [ratio,t60,level] of partials){
    const hz=root*ratio,split=between(r,.0011,.0026)*hz;
    for(const s of [-.5,.5])ping(out,40,hz+s*split,6.9/(t60*between(r,.85,1.1)),level*between(r,.24,.45)*hard**(ratio*.35),rate);
  }
  const push=new Float32Array(n);
  press(push,34,between(r,.5,.9),1,rate);
  for(const m of [new Mode(410,.03,.3,rate),new Mode(1630,.012,.24,rate),new Mode(5400,.007,.16,rate)])for(let i=0;i<1600;i++)out[i]+=m.run(push[i]);
  return [fade(out,rate,.0008,.3)];
}
// Brake air leaving a small port. It stays at full speed while the pressure
// is high, then weakens and drops in pitch.
export function air(r:Rng,rate:number){
  const seconds=between(r,.7,1.15),n=Math.round(seconds*rate),out=new Float32Array(n),x=noise(n,r);
  const jet=new Filter(),throat=new Filter("band",between(r,820,1150),1.4,rate),cut=new Filter("low",9500,.6,rate),fall=between(r,.15,.26);
  let rough=0;
  for(let i=0;i<n;i++){
    const t=i/rate,pressure=Math.exp(-Math.max(0,t-.05)/fall);
    if(i%64===0){jet.set("band",1500+3900*pressure**.5,.55,rate);rough+=(r()-rough)*.5}
    out[i]=cut.run(jet.run(x[i])*.42+throat.run(x[i])*.13)*pressure**1.3*Math.min(1,t/.011)*(.8+.4*rough);
  }
  clunk(out,20,r,rate,.4);clunk(out,rate*(seconds*between(r,.55,.7)),r,rate,.13);
  return [fade(out,rate,.001,.12)];
}
function clunk(out:Float32Array,at:number,r:Rng,rate:number,level:number){
  const push=new Float32Array(Math.round(.12*rate));
  press(push,2,between(r,1.4,2.6),level,rate);
  for(const [f,t,g] of [[118,.07,1],[274,.05,.8],[590,.035,.6],[1310,.02,.4],[2650,.012,.2]]){
    const m=new Mode(f*between(r,.9,1.1),t,g*between(r,.6,1.2),rate);
    for(let i=0;i<push.length&&at+i<out.length;i++)out[Math.floor(at)+i]+=m.run(push[i]);
  }
}
// Folding doors: a latch, a small geared motor, rollers in a track, and
// rubber edges meeting.
export function doors(r:Rng,rate:number,closing:boolean){
  const seconds=between(r,1.35,1.6),n=Math.round((seconds+.35)*rate),out=new Float32Array(n),x=noise(n,r);
  const track=new Filter("band",between(r,380,560),.7,rate),brush=new Filter("band",2400,.6,rate);
  const teeth=between(r,205,232);
  let phase=0,wobble=0;
  for(let i=0;i<seconds*rate;i++){
    const t=i/rate/seconds,pace=Math.min(1,t/.16,(1-t)/.13);
    if(i%240===0)wobble+=(r()-wobble)*.4;
    phase+=teeth*(.35+.65*pace)*(1+.012*wobble)/rate;
    const f=phase%1,gear=Math.sin(phase*Math.PI*2)*.5+Math.sin(phase*Math.PI*4+.6)*.32+Math.sin(phase*Math.PI*6+1.9)*.2+(f<.12?.25:0);
    out[i]=(gear*.034+track.run(x[i])*.13*(.5+wobble)+brush.run(x[i])*.026)*pace;
  }
  clunk(out,60,r,rate,.34);
  clunk(out,(seconds-.02)*rate,r,rate,closing?.62:.42);
  if(closing)clunk(out,(seconds+between(r,.045,.07))*rate,r,rate,.34);
  return [fade(out,rate,.001,.12)];
}
