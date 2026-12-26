import { readModels, type ModelData } from "./model.ts";
import { carList,readCar,readHead,type CarMesh } from "./cars.ts";
import { cars,pack } from "./pack.ts";

export type Manifest={format:number;revision:string;models:string;cars:typeof cars;sound:{render:string;live:string};licences:string;voices?:Record<string,[file:string,seconds:number]>};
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

async function open(key:string):Promise<Uint8Array>{
  const response=await fetch(address(key));if(!response.ok||!response.body)throw new Error("A vehicle did not load");
  return new Uint8Array(await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}
// A vehicle is put together a part at a time between frames. The ones for the first picture are not kept waiting.
async function build(file:Uint8Array,haste:boolean):Promise<CarMesh>{
  const job=readCar(file);for(let end=performance.now()+3;;){const r=job.next();if(r.done)return r.value;if(!haste&&performance.now()>end){await new Promise(done=>setTimeout(done));end=performance.now()+3}}
}
export type Detail="far"|"mid"|"near";
const asked=new Map<string,Promise<CarMesh>>(),lists=new Map<string,Promise<Map<string,Uint8Array>>>();
const list=(key:string)=>{let l=lists.get(key);if(!l){l=open(key).then(f=>new Map([...carList(f)].map(b=>[readHead(b)[0].name,b])));l.catch(()=>lists.delete(key));lists.set(key,l)}return l};
// One vehicle in one degree of detail. What fails to arrive is asked for again the next time.
export function car(name:string,how:Detail):Promise<CarMesh>{
  const id=name+"."+how;let c=asked.get(id);if(c)return c;
  c=how==="far"?list(cars.first).then(async l=>build(l.get(name)??(await list(cars.rest)).get(name)!,l.has(name))):open((cars[how] as Record<string,string>)[name]).then(f=>build(f,false));
  c.catch(()=>asked.delete(id));asked.set(id,c);return c;
}
export const known=(name:string)=>name in cars.near;
