import { readModels, type ModelData } from "./model.ts";
import { Delivery } from "./delivery.ts";
import { first,pack,weights } from "./pack.ts";

// What it is: a loop, a few takes of one thing, the cycles of an engine, or a track for a radio. Each cut is where it starts and how long it runs, in seconds; an engine adds its pitch, its turns and its load.
export type Recording=[file:string,seconds:number,kind:"loop"|"shots"|"bank"|"track",cuts:number[][]];
export type Manifest={format:number;revision:string;models:string;sound:{render:string;live:string};mason:string;licences:string;people:Record<string,string>;audio:Record<string,Recording>};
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
// One van for everything, so it knows how much is still on the road.
export const van=new Delivery();
export const bring=<T>(key:string,open:(body:Response)=>Promise<T>)=>van.bring(address(key),weights[key]??0,open);
// What the first picture needs sets off together, before the game that asks for it has arrived.
const sent=new Map<string,Promise<unknown>>();
export function once<T>(key:string,open:(key:string)=>Promise<T>){let p=sent.get(key) as Promise<T>|undefined;if(!p){p=open(key);sent.set(key,p);p.catch(()=>sent.delete(key))}return p}
// A picture is let go once the graphics card has it, so it is handed over only once. The next one to ask gets a fresh copy.
export function take<T>(key:string,open:(key:string)=>Promise<T>){const p=once(key,open);sent.delete(key);return p}
export const picture=(key:string)=>bring(key,async r=>createImageBitmap(await r.blob(),{premultiplyAlpha:"none",colorSpaceConversion:"none"}));
export function send(){void models().catch(()=>{});for(const key of Object.values(first))void once<unknown>(key,key.endsWith(".avif")?picture:fetched).catch(()=>{})}
export const fetched=(key:string)=>bring(key,r=>new Response(r.body!.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
let ready:Promise<Map<string,ModelData>>|undefined;
export const models=()=>ready??=fetched(pack).then(readModels).catch(e=>{ready=undefined;throw e});
