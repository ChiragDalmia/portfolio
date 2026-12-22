import {random,type Rng} from "./dsp.ts";
import {hash} from "../../../city/spatial.ts";
import {footstep,grounds,parts,puddle} from "./steps.ts";
import {drop,roofs,shower} from "./rain.ts";
import {lap,wash} from "./water.ts";
import {air,doors,gong,joint} from "./rail.ts";
import {hall,halls,type Hall} from "./space.ts";
import {bar,kit,pluck,tine} from "./band.ts";
import {hits} from "./hits.ts";
import {honk,honks,ringer,sleigh,whistle} from "./horns.ts";
import {screech,steady} from "./loops.ts";
import {motors,passing} from "./motors.ts";
import {ranges,type Tuned} from "./tuning.ts";
import {chickadee,chirp,cricket,sparrow} from "./wild.ts";
import {applause,city,room,rustle,wind} from "./winds.ts";

// Every sound the worker can draw, by name. Same name and seed, same samples.
type Recipe=(r:Rng,rate:number,small:boolean)=>Float32Array[];
export const recipes:Record<string,Recipe>={
  puddle,lap,joint,gong,air,...hits,
  open:(r,rate)=>doors(r,rate,false),close:(r,rate)=>doors(r,rate,true),
  wash:(r,rate,small)=>wash(r,rate,small?6:10),wind:(r,rate,small)=>wind(r,rate,small?6:11),rustle:(r,rate,small)=>rustle(r,rate,small?5:9),
  city:(r,rate,small)=>city(r,rate,small?7:13),room:(r,rate)=>room(r,rate,4),
  cheer:(r,rate,small)=>applause(r,rate,small?2.4:3.2,small?16:34),
  screech,ringer,whistle,sleigh,chickadee,sparrow,chirp,cricket,
};
for(const name of Object.keys(grounds))for(const part of parts)recipes[part+":"+name]=(r,rate)=>footstep(name,part,r,rate);
for(const under of roofs){
  recipes["rain:"+under]=(r,rate,small)=>shower(under,r,rate,small?5:8,small?.6:1);
  recipes["drop:"+under]=(r,rate)=>[drop(under,r,rate,2.2+r()*2.8)];
}
for(const kind of Object.keys(halls) as Hall[])recipes["hall:"+kind]=(r,rate,small)=>hall(kind,r,rate,small?.8:1.9);
for(const kind of Object.keys(honks))recipes["honk:"+kind]=(r,rate)=>honk(kind,r,rate);
for(const id of Object.keys(passing)){
  recipes["pass:"+id]=(r,rate,small)=>steady(id,true,r,rate,small?1.8:3);
  if(motors[id].fire.length)recipes["idle:"+id]=(r,rate,small)=>steady(id,false,r,rate,small?1:1.6);
}
for(const name of Object.keys(kit))recipes["kit:"+name]=kit[name];
for(const kind of Object.keys(ranges) as Tuned[])for(let note:number=ranges[kind][0];note<=ranges[kind][1];note+=3)recipes[kind+":"+note]=(r,rate,small)=>{
  const long=small?1.2:1.9;
  if(kind==="tine")return tine(note,r,rate,long);
  if(kind==="vibe"||kind==="bar")return bar(note,r,rate,kind==="bar"?long*.75:long,kind==="vibe");
  return pluck(kind,note,r,rate,kind==="bass"?long*.7:long);
};
export function render(key:string,take:number,rate:number,small=false){
  const recipe=recipes[key];
  if(!recipe)throw new Error("Unknown sound "+key);
  return recipe(random(hash(510+take*7919,key)),rate,small);
}
