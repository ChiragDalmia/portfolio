import {Car} from "./car.ts";
import {motors,rival} from "./motors.ts";
import type {Rng} from "./dsp.ts";

// Another race car at a steady pace, cut so that it can run for ever.
export function steady(r:Rng,rate:number,seconds:number){
  const m=motors.racer,{pace,gear}=rival,car=new Car(m,rate,Math.floor(r()*1e6)),rpm=pace*3.6*m.gears[gear];
  // End on a whole engine cycle, so the beat carries across the join.
  const cycle=60*m.turns/rpm*rate,n=Math.round(Math.round(seconds*rate/cycle)*cycle),blend=Math.round(rate*.12),warm=Math.round(rate*.35);
  Object.assign(car,{rpm,load:.28,speed:pace});Object.assign(car.smooth,{rpm,load:.2,speed:pace});
  const long=new Float32Array(warm+n+blend);
  for(let i=0;i<long.length;i+=128)car.run(long.subarray(i,Math.min(i+128,long.length)));
  const out=long.slice(warm,warm+n);
  for(let i=0;i<blend;i++){const u=i/blend;out[i]=out[i]*Math.sqrt(u)+long[warm+n+i]*Math.sqrt(1-u)}
  return [out];
}
