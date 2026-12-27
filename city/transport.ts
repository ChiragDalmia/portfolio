import { carList,readCar,readHead,type CarMesh } from "./cars.ts";
import { Delivery } from "./delivery.ts";
import { cars,first,weights } from "./pack.ts";

// What it is: a loop, a few takes of one thing, the cycles of an engine, or a track for a radio. Each cut is where it starts and how long it runs, in seconds; an engine adds its pitch, its turns and its load.
export type Recording=[file:string,seconds:number,kind:"loop"|"shots"|"bank"|"track",cuts:number[][]];
export type Manifest={format:number;revision:string;cars:typeof cars;sound:{render:string;live:string};mason:string;licences:string;people:Record<string,string>;world:Record<string,string>;audio:Record<string,Recording>};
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
export const bring=<T>(key:string,open:(body:Response)=>Promise<T>,lane=0)=>van.bring(address(key),weights[key]??0,open,lane);
// What the first picture needs sets off together, before the game that asks for it has arrived.
const sent=new Map<string,Promise<unknown>>();
export function once<T>(key:string,open:(key:string)=>Promise<T>){let p=sent.get(key) as Promise<T>|undefined;if(!p){p=open(key);sent.set(key,p);p.catch(()=>sent.delete(key))}return p}
// A picture is let go once the graphics card has it, so it is handed over only once. The next one to ask gets a fresh copy.
export function take<T>(key:string,open:(key:string)=>Promise<T>){const p=once(key,open);sent.delete(key);return p}
export const picture=(key:string,lane=0)=>bring(key,async r=>createImageBitmap(await r.blob(),{premultiplyAlpha:"none",colorSpaceConversion:"none"}),lane);
export function send(){void traffic().catch(()=>{});for(const key of Object.values(first))void once<unknown>(key,key.endsWith(".avif")?k=>picture(k):k=>fetched(k)).catch(()=>{})}
export const fetched=(key:string,lane=0)=>bring(key,r=>new Response(r.body!.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(),lane);
// A vehicle is put together a part at a time between frames. The ones for the first picture are not kept waiting.
async function assemble(file:Uint8Array,haste:boolean):Promise<CarMesh>{
  const job=readCar(file);for(let end=performance.now()+3;;){const r=job.next();if(r.done)return r.value;if(!haste&&performance.now()>end){await new Promise(done=>setTimeout(done));end=performance.now()+3}}
}
export type Detail="far"|"mid"|"near";
const list=(key:string)=>once(key,async()=>new Map([...carList(new Uint8Array(await fetched(key)))].map(b=>[readHead(b)[0].name,b])));
// How the vehicles by the beach look from far off, which is all the first picture needs of them.
export const traffic=()=>list(cars.first);
// One vehicle in one degree of detail. What fails to arrive is asked for again the next time.
export const car=(name:string,how:Detail):Promise<CarMesh>=>once(name+"."+how,async()=>{
  if(how!=="far")return assemble(new Uint8Array(await fetched(cars[how][name],2)),false);
  const l=await traffic();return assemble(l.get(name)??(await list(cars.rest)).get(name)!,l.has(name));
});
// Whether a vehicle can be drawn from what came first, before anything else is sent for.
export const early=async(name:string)=>(await traffic()).has(name);
export const known=(name:string)=>name in cars.near;
