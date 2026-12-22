import type { Manifest, Atlas, TileData } from "./atlas.ts";
import { tileFrom } from "./binary.ts";
import type { Directions, RouteRequest } from "./route.ts";

export const base="/port510/";
export const format=1;
export const validName=/^[a-f0-9]{40}\.(?:bin|js|webp|txt|ogg|wav)$/;
export function address(key:string) {
  if(!validName.test(key))throw new Error("Invalid asset path");
  return base+"packs/"+key;
}
export async function current(signal?:AbortSignal):Promise<Manifest>{
  const response=await fetch(base+"current.json",{cache:"no-cache",signal,mode:"same-origin",redirect:"error"});
  if(!response.ok)throw new Error("The port is temporarily closed.");
  const manifest:Manifest=await response.json();
  if(manifest.format!==format||manifest.tiles?.length!==192||!manifest.revision ||
    ![manifest.index,manifest.worker,...manifest.tiles,...Object.values(manifest.models),...Object.values(manifest.articles),...Object.values(manifest.sound??{})].every(k=>validName.test(k)))throw new Error("There is a new city release. Refresh Explore to use it.");
  return manifest;
}
export async function bytes(key:string,signal?:AbortSignal,attempt=0):Promise<ArrayBuffer> {
  try {
    const url=address(key);
    const res=await fetch(url,{mode:"same-origin",redirect:"error",signal,cache:attempt?"reload":"default"});
    if(!res.ok)throw new Error("Download interrupted");
    const compressed=await res.arrayBuffer();
    if(compressed.byteLength>2_000_000)throw new Error("Unexpected file length");
    if(crypto.subtle){
      const digest=new Uint8Array(await crypto.subtle.digest("SHA-256",compressed));
      if(Array.from(digest.subarray(0,20),x=>x.toString(16).padStart(2,"0")).join("")!==key.slice(0,40))throw new Error("File integrity check failed");
    } else if(location.protocol==="https:")throw new Error("Integrity checks unavailable");
    if(!key.endsWith(".bin"))return compressed;
    const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"));
    const buffer=await new Response(stream).arrayBuffer();
    if(buffer.byteLength>8_000_000)throw new Error("Pack is too large");
    return buffer;
  }catch(e) {
    if(signal?.aborted || attempt)throw e;
    return bytes(key,signal,attempt+1);
  }
}
export async function payload<T>(key:string,signal?:AbortSignal):Promise<T> {
  const body=await bytes(key,signal);
  return JSON.parse(new TextDecoder().decode(body)) as T;
}
export type NavData=Pick<Atlas,"barriers"|"lines"|"roads">;
export type Job={kind:"tile";id:number;key:string}|{kind:"route";query:RouteRequest}|{kind:"query";x:number;z:number;distance:number};
export type Answer=TileData|Directions|number[];
export type Envelope={n:number;epoch:number;job:Job};
export type Reply={n:number;epoch:number;error?:string;answer?:Answer};
export async function compute(data:NavData,job:Job,signal:AbortSignal,route:typeof import("./route.ts").directions):Promise<Answer> {
  if(job.kind==="tile")return tileFrom(job.id,await bytes(job.key,signal));
  if(job.kind==="route")return route(data,job.query);
  const near:number[]=[];
  data.barriers.forEach((b,i)=>{
    if(Math.abs(b.x-job.x)<job.distance+b.w && Math.abs(b.z-job.z)<job.distance+b.d)near.push(i);
  });
  return near;
}
