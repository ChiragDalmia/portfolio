import { readModels, type ModelData } from "./model.ts";
import { pack } from "./pack.ts";

// What it is: a loop, a few takes of one thing, the cycles of an engine, or a track for a radio. Each cut is where it starts and how long it runs, in seconds; an engine adds its pitch, its turns and its load.
export type Recording=[file:string,seconds:number,kind:"loop"|"shots"|"bank"|"track",cuts:number[][]];
export type Manifest={format:number;revision:string;models:string;sound:{render:string;live:string};licences:string;voices?:Record<string,[file:string,seconds:number]>;audio?:Record<string,Recording>};
export const base="/port510/",format=2;
export const validName=/^[a-f0-9]{40}\.(?:bin|js|txt|mp3)$/;
export function address(key:string) {
  if(!validName.test(key))throw new Error("Invalid asset path");
  return base+"packs/"+key;
}
export async function current(signal?:AbortSignal):Promise<Manifest> {
  const response=await fetch(base+"current.json",{cache:"no-cache",signal});
  if(!response.ok)throw new Error("Port 510 is unavailable");
  const manifest:Manifest=await response.json();
  if(manifest.format!==format)throw new Error("There is a new version. Refresh to use it.");
  return manifest;
}
async function load(cache:RequestCache):Promise<Map<string,ModelData>> {
  const response=await fetch(address(pack),{cache});
  if(!response.ok||!response.body)throw new Error("The models did not load");
  return readModels(await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}
let ready:Promise<Map<string,ModelData>>|undefined;
export const models=()=>ready??=load("default").catch(()=>load("reload")).catch(e=>{ready=undefined;throw e});
