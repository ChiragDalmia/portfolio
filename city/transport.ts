import { readModels, type ModelData } from "./model.ts";
import { pack } from "./pack.ts";

export type Manifest={format:number;revision:string;models:string;sound:{render:string;live:string};licences:string;people:Record<string,string>;voices?:Record<string,[file:string,seconds:number]>};
export const base="/port510/",format=2;
export const validName=/^[a-f0-9]{40}\.(?:bin|js|txt|mp3|avif)$/;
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
// Anything packed, opened up. A copy that arrived broken is asked for once more.
export async function unpack(key:string,cache:RequestCache="default"):Promise<ArrayBuffer> {
  const response=await fetch(address(key),{cache});
  if(!response.ok||!response.body)throw new Error("Something did not load");
  return new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
export const fetched=(key:string)=>unpack(key).catch(()=>unpack(key,"reload"));
const load=async(cache:RequestCache):Promise<Map<string,ModelData>>=>readModels(await unpack(pack,cache));
let ready:Promise<Map<string,ModelData>>|undefined;
export const models=()=>ready??=load("default").catch(()=>load("reload")).catch(e=>{ready=undefined;throw e});
