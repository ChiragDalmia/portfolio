import {Car} from "./car.ts";
import {motors,passing} from "./motors.ts";
import {ping,type Rng} from "./dsp.ts";
import {stuff} from "./hits.ts";

// A vehicle at a steady pace, cut so that it can run for ever.
export function steady(id:string,moving:boolean,r:Rng,rate:number,seconds:number){
  const m=motors[id],{pace,gear=0,surface="asphalt",loose=0}=passing[id],v=moving?pace:0,car=new Car(m,rate,Math.floor(r()*1e6));
  const rpm=!m.fire.length?0:moving?m.direct?m.idle+(m.top-m.idle)*.68:v*3.6*m.gears[gear]:m.idle;
  // End on a whole engine cycle, so the beat carries across the join.
  const cycle=rpm?60*m.turns/rpm*rate:1,n=Math.round(Math.max(1,Math.round(seconds*rate/cycle))*cycle),blend=Math.round(rate*.12),warm=Math.round(rate*.35);
  Object.assign(car,{rpm,load:moving?.28:.07,speed:v,surface});Object.assign(car.smooth,{rpm,load:.2,speed:v});
  const long=new Float32Array(warm+n+blend);
  for(let i=0;i<long.length;i+=128)car.run(long.subarray(i,Math.min(i+128,long.length)));
  const out=long.slice(warm,warm+n);
  for(let i=0;i<blend;i++){const u=i/blend;out[i]=out[i]*Math.sqrt(u)+long[warm+n+i]*Math.sqrt(1-u)}
  // A plate on the deck, a chain on the rail and somebody's bucket. They run on over the join.
  const turn=cycle/m.turns;
  for(let k=0;k<loose;k++){const swing=r();for(let at=swing*turn;at<n;at+=turn){const force=.05*(.4+.6*r())*(k?.6:1)*(moving?1:.55);for(let b=0;b<3;b++)for(const [hz,t60,gain] of stuff[k%2?"tube":"sheet"].slice(2))ping(out,at+b*rate*(.021+.008*r()),hz*(1+.13*k),6.9/t60,force*gain*.6**b,rate,0,true)}}
  return [out];
}
// A tyre catching, sliding and gripping again.
export function screech(r:Rng,rate:number){
  const seconds=.3+.16*r(),n=Math.round(seconds*rate),car=new Car(motors.hatch,rate,Math.floor(r()*1e6)),out=new Float32Array(n);
  car.speed=car.smooth.speed=9;for(const s of car.squeals)s.aim=s.gate=.5+.5*r();
  for(let i=0;i<n;i+=128){const u=i/n;car.speed=9*(1-u);car.slip=car.smooth.slip=Math.sin(Math.PI*Math.min(1,u*1.15+.1))**.7;car.run(out.subarray(i,Math.min(i+128,n)))}
  for(let i=0;i<n;i++)out[i]*=Math.min(1,i/rate/.012)*Math.min(1,(n-i)/rate/.09);
  return [out];
}
