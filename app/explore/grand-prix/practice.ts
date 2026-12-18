import {clamp} from "../circuit.ts";
import type { Race,Controls } from "./drive.ts";
export const ghostHz=6;
export const trialKey=(index:number)=>"grand-prix:practice:120-v1:manual:"+index;
export type Trial={time:number;ghost:number[]};
export function trial(index:number){
  try{
    const raw=localStorage.getItem(trialKey(index));if(!raw||raw.length>35000)return;
    const old:Trial=JSON.parse(raw);
    if(old.time>0&&Number.isFinite(old.time)&&Array.isArray(old.ghost)&&old.ghost.length<=2160&&old.ghost.length%2===0&&
       old.ghost.every((v,i)=>Number.isFinite(v)&&Math.abs(v)<(i%2===0?1800:15)))return old;
  }catch{}
}
export function record(index:number,time:number,ghost:number[]){
  const before=trial(index);
  if(before&&before.time<=time)return before;
  const data={time,ghost:ghost.slice(0,2160)};
  try{localStorage.setItem(trialKey(index),JSON.stringify(data))}catch{}
  return data;
}
export function carAt(ghost:number[],elapsed:number){
  const t=elapsed*ghostHz,n=Math.floor(t)*2,f=t%1;
  if(n+3>=ghost.length)return;
  return {s:ghost[n]*(1-f)+ghost[n+2]*f,x:ghost[n+1]*(1-f)+ghost[n+3]*f};
}
export function passenger(r:Race):Controls {
  const car=r.cars[0],target=r.line(car.s+15);
  const error=car.x+car.side*.18-clamp(target.bend*145,-2.72,2.72);
  const speed=Math.min(51,target.speed*.95);
  return {gas:car.speed<speed,brake:car.speed>speed+2,left:error>.2,right:error<-.2,boost:false};
}
