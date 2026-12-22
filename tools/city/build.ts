import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { format, type Manifest } from "../../city/transport.ts";
import { names, packModels, readGlb } from "./models.ts";
import { bridge } from "./bridge.ts";

export const digest=(data:Uint8Array|string)=>createHash("sha256").update(data).digest("hex").slice(0,40);
// Packs are named after what they unpack to, so every system agrees on the name.
export async function bundle() {
  const files=new Map<string,Uint8Array>();
  const put=(body:Uint8Array,ext:string,packed=body)=>{const name=digest(body)+"."+ext;files.set(name,packed);return name};
  const script=async(entry:string)=>put((await build({entryPoints:[entry],bundle:true,write:false,format:"esm",target:"es2022",minify:true})).outputFiles[0].contents,"js");
  const models=packModels(names.map(readGlb)),zipped=gzipSync(models,{level:9});
  zipped[9]=255;
  const manifest:Manifest={format,revision:"",models:put(models,"bin",zipped),
    sound:{render:await script("app/explore/_sound/worker.ts"),live:await script("app/explore/_sound/live.ts")},
    licences:put(Buffer.from(readFileSync("city/art/licences.txt","utf8").replaceAll("\r\n","\n")),"txt")};
  manifest.revision=digest(JSON.stringify(manifest));
  return {manifest,files};
}
export async function publish(root="public/port510") {
  const {manifest,files}=await bundle(),packs=root+"/packs/";
  mkdirSync(packs,{recursive:true});
  for(const name of readdirSync(packs))if(!files.has(name))rmSync(packs+name);
  for(const [name,body] of files)writeFileSync(packs+name,body);
  writeFileSync(root+"/current.json",JSON.stringify(manifest));
  const line="export const pack="+JSON.stringify(manifest.models)+";\n";
  if(readFileSync("city/pack.ts","utf8")!==line)writeFileSync("city/pack.ts",line);
  bridge(root);
  return {manifest,files};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {manifest,files}=await publish();
  console.log("Port 510",manifest.revision.slice(0,12),...[...files].map(([name,body])=>name.slice(0,6)+name.slice(40)+" "+body.length));
}
