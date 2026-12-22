import {random,type Rng} from "./dsp.ts";
import {hash} from "../../../city/spatial.ts";
import {footstep,grounds,parts,puddle} from "./steps.ts";
import {drop,roofs,shower} from "./rain.ts";
import {lap,wash} from "./water.ts";
import {air,doors,gong,joint} from "./rail.ts";
import {hall,halls,type Hall} from "./space.ts";

// Every sound the worker can draw, by name. Same name and seed, same samples.
type Recipe=(r:Rng,rate:number,small:boolean)=>Float32Array[];
export const recipes:Record<string,Recipe>={
  puddle:(r,rate)=>puddle(r,rate),
  lap:(r,rate)=>lap(r,rate),
  wash:(r,rate,small)=>wash(r,rate,small?6:10),
  joint:(r,rate)=>joint(r,rate),
  gong:(r,rate)=>gong(r,rate),
  air:(r,rate)=>air(r,rate),
  open:(r,rate)=>doors(r,rate,false),
  close:(r,rate)=>doors(r,rate,true),
};
for(const name of Object.keys(grounds))for(const part of parts)recipes[part+":"+name]=(r,rate)=>footstep(name,part,r,rate);
for(const under of roofs){
  recipes["rain:"+under]=(r,rate,small)=>shower(under,r,rate,small?5:8,small?.6:1);
  recipes["drop:"+under]=(r,rate)=>[drop(under,r,rate,2.2+r()*2.8)];
}
for(const kind of Object.keys(halls) as Hall[])recipes["hall:"+kind]=(r,rate,small)=>hall(kind,r,rate,small?.8:1.9);
export function render(key:string,take:number,rate:number,small=false){
  const recipe=recipes[key];
  if(!recipe)throw new Error("Unknown sound "+key);
  return recipe(random(hash(510+take*7919,key)),rate,small);
}
