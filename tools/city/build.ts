import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { engine } from "./engine.ts";
import { format, type Manifest, type Recording } from "../../city/transport.ts";

export const digest=(data:Uint8Array|string)=>createHash("sha256").update(data).digest("hex").slice(0,40);
// How long a recording runs, counted frame by frame, so a radio station knows where it is before a byte of it is played.
export function seconds(mp3:Uint8Array){
  const rates=[[44100,48000,32000],[22050,24000,16000],[11025,12000,8000]],fast=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320],slow=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160];
  let i=mp3[0]===73&&mp3[1]===68&&mp3[2]===51?10+(mp3[6]<<21|mp3[7]<<14|mp3[8]<<7|mp3[9]):0,time=0;
  while(i<mp3.length-4){
    const [a,b,c]=[mp3[i],mp3[i+1],mp3[i+2]],one=(b>>3&3)===3,rate=rates[one?0:(b>>3&3)===2?1:2][c>>2&3],bits=(one?fast:slow)[c>>4];if(a!==255||(b&0xe6)!==0xe2||!rate||!bits){i++;continue}
    time+=(one?1152:576)/rate;i+=Math.floor((one?144000:72000)*bits/rate)+(c>>1&1);
  }
  return Math.round(time*100)/100;
}
const zip=(body:Uint8Array)=>{const z=gzipSync(body,{level:9});z[9]=255;return z};
// The vehicles by the first stretch of sand. How they look from far off is all the first picture needs.
export const first=["coupe"];
// Vehicles are drawn by tools/art and kept in city/art/cars. All of them travel once as they look from far off, and each one again, twice, for when it is near and when it is close enough to touch.
export function vehicles(put:(body:Uint8Array,ext:string,packed?:Uint8Array)=>string){
  const all=readdirSync("city/art/cars").filter(n=>n.endsWith(".far.bin")).map(n=>n.slice(0,-8)).sort(),read=(n:string,how:string)=>new Uint8Array(readFileSync("city/art/cars/"+n+"."+how+".bin")),store=(b:Uint8Array)=>put(b,"bin",zip(b));
  const many=(names:string[])=>store(Buffer.concat(names.flatMap(n=>{const b=read(n,"far"),l=Buffer.alloc(4);l.writeUInt32LE(b.length);return [l,b]})));
  return {first:many(all.filter(n=>first.includes(n))),rest:many(all.filter(n=>!first.includes(n))),mid:Object.fromEntries(all.map(n=>[n,store(read(n,"mid"))])),near:Object.fromEntries(all.map(n=>[n,store(read(n,"near"))]))};
}
// Packs are named after what they unpack to, so every system agrees on the name.
export async function bundle() {
  const files=new Map<string,Uint8Array>();
  const put=(body:Uint8Array,ext:string,packed=body)=>{const name=digest(body)+"."+ext;files.set(name,packed);return name};
  const script=async(entry:string)=>put((await build({entryPoints:[entry],bundle:true,write:false,format:"esm",target:"es2022",minify:true})).outputFiles[0].contents,"js");
  const manifest:Manifest={format,revision:"",cars:vehicles(put),
    sound:{render:await script("app/explore/_sound/worker.ts"),live:await script("app/explore/_sound/live.ts")},
    mason:await script("city/mason.ts"),
    licences:put(Buffer.from(readFileSync("city/art/licences.txt","utf8").replaceAll("\r\n","\n")),"txt"),people:{},world:{},audio:{}};
  // People and the things that stand about: shapes and moves are packed, pictures already are.
  for(const [folder,cast] of [["city/art/people/",manifest.people],["city/art/world/",manifest.world]] as const)
    for(const n of readdirSync(folder).sort()){const body=readFileSync(folder+n),picture=n.endsWith(".avif");cast[n.replace(/\.(avif|bin)$/,"")]=put(body,picture?"avif":"bin",picture?body:zip(body))}
  // Recordings from the world. Where each one is cut is in marks.json; anything without a mark is a whole track for the radio.
  const tapes="city/audio/",marks:Partial<Record<string,{kind:Recording[2];cuts:number[][]}>>=JSON.parse(readFileSync(tapes+"marks.json","utf8"));
  manifest.audio=Object.fromEntries(readdirSync(tapes).filter(n=>n.endsWith(".mp3")).sort().map(n=>{const body=readFileSync(tapes+n),name=n.slice(0,-4),{kind="track",cuts=[]}=marks[name]??{};return [name,[put(body,"mp3"),seconds(body),kind,cuts] satisfies Recording]}));
  manifest.revision=digest(JSON.stringify(manifest));
  return {manifest,files};
}
export async function publish(root="public/port510") {
  const [{manifest,files}]=await Promise.all([bundle(),engine()]),packs=root+"/packs/";
  mkdirSync(packs,{recursive:true});
  for(const name of readdirSync(packs))if(!files.has(name))rmSync(packs+name);
  for(const [name,body] of files)writeFileSync(packs+name,body);
  writeFileSync(root+"/current.json",JSON.stringify(manifest));
  // What the first picture needs is known before anything has been fetched, and so is how much of it there is.
  const first=Object.fromEntries(["core.moves","max.s.body","max.s.color","max.s.relief"].map(n=>[n,manifest.people[n]])),weights=Object.fromEntries([manifest.cars.first,manifest.mason,...Object.values(first)].map(n=>[n,files.get(n)!.length]));
  const line="export const mason="+JSON.stringify(manifest.mason)+";\n// Vehicles: how they look from far off, those by the beach first, then each of them closer.\nexport const cars:{first:string;rest:string;mid:Record<string,string>;near:Record<string,string>}="+JSON.stringify(manifest.cars)+";\nexport const first:Record<string,string>="+JSON.stringify(first)+";\nexport const weights:Record<string,number>="+JSON.stringify(weights)+";\n";
  if(readFileSync("city/pack.ts","utf8")!==line)writeFileSync("city/pack.ts",line);
  return {manifest,files};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {manifest,files}=await publish();
  console.log("Port 510",manifest.revision.slice(0,12),...[...files].map(([name,body])=>name.slice(0,6)+name.slice(40)+" "+body.length));
}
