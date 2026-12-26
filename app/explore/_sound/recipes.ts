import {random,type Rng} from "./dsp.ts";
import {hash} from "../../../city/spatial.ts";
import {footstep,grounds,parts} from "./steps.ts";
import {lap,surf,wash} from "./water.ts";
import {hall,halls,type Hall} from "./space.ts";
import {bar,bass,bow,brass,keys,kit,lead,pad,pluck,tine} from "./band.ts";
import {hits} from "./hits.ts";
import {honk,honks,ringer,whistle} from "./horns.ts";
import {screech,steady} from "./loops.ts";
import {passing} from "./motors.ts";
import {sing} from "./sing.ts";
import {needs,songs} from "./songs.ts";
import {pieces,rain,rattle,roof,stands,whirr} from "./scenery.ts";
import {murmur,syllable,throats} from "./speech.ts";
import {ranges,ring,type Tuned} from "./tuning.ts";
import {chirp,cricket,gull} from "./wild.ts";
import {applause,city,flutter,rustle,wind} from "./winds.ts";

// Every sound the worker can draw, by name. Same name and seed, same samples.
type Recipe=(r:Rng,rate:number,small:boolean)=>Float32Array[];
export const recipes:Record<string,Recipe>={
  lap,...hits,screech,ringer,whistle,gull,chirp,cricket,
  surf:(r,rate,small)=>small?surf(r,rate,11,2):surf(r,rate,19,3),wash:(r,rate,small)=>wash(r,rate,small?6:10),
  wind:(r,rate,small)=>wind(r,rate,small?6:11),rustle:(r,rate,small)=>rustle(r,rate,small?5:9),city:(r,rate,small)=>city(r,rate,small?7:13),
  murmur:(r,rate,small)=>murmur(r,rate,small?8:14),flutter:(r,rate)=>flutter(r,rate,3),
  ...pieces,rain:(r,rate)=>rain(r,rate,4),roof:(r,rate)=>roof(r,rate,3),stands:(r,rate)=>stands(r,rate,6),whirr:(r,rate)=>whirr(r,rate,2),rattle:(r,rate)=>rattle(r,rate,3),
  cheer:(r,rate,small)=>applause(r,rate,small?2.4:3.2,small?16:34),
};
for(const name of Object.keys(grounds))for(const part of parts)recipes[part+":"+name]=(r,rate)=>footstep(name,part,r,rate);
for(const kind of Object.keys(halls) as Hall[])recipes["hall:"+kind]=(r,rate,small)=>hall(kind,r,rate,small?kind==="stage"?1.3:.8:2.2);
for(const kind of Object.keys(honks))recipes["honk:"+kind]=(r,rate)=>honk(kind,r,rate);
for(const kind of Object.keys(throats))recipes["say:"+kind]=(r,rate)=>syllable(kind,r,rate);
for(const id of Object.keys(passing)){
  recipes["pass:"+id]=(r,rate,small)=>steady(id,true,r,rate,small?1.8:3);
  recipes["idle:"+id]=(r,rate,small)=>steady(id,false,r,rate,small?1:1.6);
}
for(const name of Object.keys(kit))recipes["kit:"+name]=kit[name];
const makers:Record<Tuned,(note:number,r:Rng,rate:number,seconds:number,wide?:boolean)=>Float32Array[]>={
  bass,brass,pad,lead,tine,bar,keys,bow,steel:pluck,
};
for(const kind of Object.keys(ranges) as Tuned[])for(let note:number=ranges[kind][0];note<=ranges[kind][1];note+=3)recipes[kind+":"+note]=(r,rate,small)=>makers[kind](note,r,rate,ring[kind]*(small?.72:1),!small);
// Sung lines belong to one song each, in every key it is sung in.
for(const name of Object.keys(songs))for(const lift of [0,2,3])for(const [key] of needs(name,lift))if(key.startsWith("sing:"))recipes[key]=(r,rate,small)=>sing(key,r,rate,small);
export function render(key:string,take:number,rate:number,small=false){
  const recipe=recipes[key];
  if(!recipe)throw new Error("Unknown sound "+key);
  return recipe(random(hash(510+take*7919,key)),rate,small);
}
