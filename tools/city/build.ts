import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { format, type Manifest } from "../../city/transport.ts";
import { names, packModels, readGlb } from "./models.ts";

export const digest=(data:Uint8Array|string)=>createHash("sha256").update(data).digest("hex").slice(0,40);
// How long a recording runs, counted frame by frame, so captions stay with the voice before a byte of it is played.
export function seconds(mp3:Uint8Array){
  const rates=[[44100,48000,32000],[22050,24000,16000],[11025,12000,8000]],fast=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320],slow=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160];
  let i=mp3[0]===73&&mp3[1]===68&&mp3[2]===51?10+(mp3[6]<<21|mp3[7]<<14|mp3[8]<<7|mp3[9]):0,time=0;
  while(i<mp3.length-4){
    const [a,b,c]=[mp3[i],mp3[i+1],mp3[i+2]],one=(b>>3&3)===3,rate=rates[one?0:(b>>3&3)===2?1:2][c>>2&3],bits=(one?fast:slow)[c>>4];if(a!==255||(b&0xe6)!==0xe2||!rate||!bits){i++;continue}
    time+=(one?1152:576)/rate;i+=Math.floor((one?144000:72000)*bits/rate)+(c>>1&1);
  }
  return Math.round(time*100)/100;
}
// Packs are named after what they unpack to, so every system agrees on the name.
export async function bundle() {
  const files=new Map<string,Uint8Array>();
  const put=(body:Uint8Array,ext:string,packed=body)=>{const name=digest(body)+"."+ext;files.set(name,packed);return name};
  const script=async(entry:string)=>put((await build({entryPoints:[entry],bundle:true,write:false,format:"esm",target:"es2022",minify:true})).outputFiles[0].contents,"js");
  const models=packModels(names.map(readGlb)),zipped=gzipSync(models,{level:9});
  zipped[9]=255;
  const manifest:Manifest={format,revision:"",models:put(models,"bin",zipped),
    sound:{render:await script("app/explore/_sound/worker.ts"),live:await script("app/explore/_sound/live.ts")},
    mason:await script("city/mason.ts"),
    licences:put(Buffer.from(readFileSync("city/art/licences.txt","utf8").replaceAll("\r\n","\n")),"txt"),people:{},world:{}};
  // A recording for any line of the script goes in city/voice, named after the line: khan-drive.mp3 is "khan-drive".
  const booth="city/voice/",takes=existsSync(booth)?readdirSync(booth).filter(n=>n.endsWith(".mp3")).sort():[];
  if(takes.length)manifest.voices=Object.fromEntries(takes.map(n=>{const body=readFileSync(booth+n);return [n.slice(0,-4),[put(body,"mp3"),seconds(body)]]}));
  // People and the things that stand about: shapes and moves are packed, pictures already are.
  for(const [folder,cast] of [["city/art/people/",manifest.people],["city/art/world/",manifest.world]] as const)for(const n of readdirSync(folder).sort()){const body=readFileSync(folder+n),picture=n.endsWith(".avif");let zip:Uint8Array|undefined;if(!picture){zip=gzipSync(body,{level:9});zip[9]=255}cast[n.replace(/\.(avif|bin)$/,"")]=put(body,picture?"avif":"bin",zip)}
  manifest.revision=digest(JSON.stringify(manifest));
  return {manifest,files};
}
export async function publish(root="public/port510") {
  const {manifest,files}=await bundle(),packs=root+"/packs/";
  mkdirSync(packs,{recursive:true});
  for(const name of readdirSync(packs))if(!files.has(name))rmSync(packs+name);
  for(const [name,body] of files)writeFileSync(packs+name,body);
  writeFileSync(root+"/current.json",JSON.stringify(manifest));
  // What the first picture needs is known before anything has been fetched, and so is how much of it there is.
  const first=Object.fromEntries(["core.moves","max.s.body","max.s.color","max.s.relief"].map(n=>[n,manifest.people[n]])),weights=Object.fromEntries([manifest.models,...Object.values(first)].map(n=>[n,files.get(n)!.length]));
  const line="export const pack="+JSON.stringify(manifest.models)+",mason="+JSON.stringify(manifest.mason)+";\nexport const first:Record<string,string>="+JSON.stringify(first)+";\nexport const weights:Record<string,number>="+JSON.stringify(weights)+";\n";
  if(readFileSync("city/pack.ts","utf8")!==line)writeFileSync("city/pack.ts",line);
  return {manifest,files};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {manifest,files}=await publish();
  console.log("Port 510",manifest.revision.slice(0,12),...[...files].map(([name,body])=>name.slice(0,6)+name.slice(40)+" "+body.length));
}
