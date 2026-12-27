import {long,range} from "./bars.ts";
import {bar} from "./chime.ts";
import {random,type Rng} from "./dsp.ts";
import {hash} from "../../../city/spatial.ts";
import {hall,halls,type Hall} from "./space.ts";
import {hits} from "./hits.ts";
import {ringer,whistle} from "./horns.ts";
import {steady} from "./loops.ts";
import {flutter,rustle,wind} from "./winds.ts";

// Every sound the worker can draw, by name. Same name and seed, same samples.
type Recipe=(r:Rng,rate:number,small:boolean)=>Float32Array[];
export const recipes:Record<string,Recipe>={
  ...hits,ringer,whistle,"pass:racer":(r,rate,small)=>steady(r,rate,small?1.8:3),
  wind:(r,rate,small)=>wind(r,rate,small?6:11),rustle:(r,rate,small)=>rustle(r,rate,small?5:9),flutter:(r,rate)=>flutter(r,rate,3),
};
for(const kind of Object.keys(halls) as Hall[])recipes["hall:"+kind]=(r,rate,small)=>hall(kind,r,rate,small?1:2.4);
for(let note=range[0];note<=range[1];note+=3)recipes["bar:"+note]=(r,rate,small)=>bar(note,r,rate,long*(small?.72:1));
export function render(key:string,take:number,rate:number,small=false){
  const recipe=recipes[key];
  if(!recipe)throw new Error("Unknown sound "+key);
  return recipe(random(hash(510+take*7919,key)),rate,small);
}
