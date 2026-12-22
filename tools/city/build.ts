import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { gzipSync,gunzipSync } from "node:zlib";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { readSource } from "../../city/source.ts";
import { project, validate } from "../../city/projection.ts";
import { article,entries,profile } from "../../city/content.ts";
import { tileFrom } from "../../city/binary.ts";
import { directions } from "../../city/route.ts";
import { byId, type Manifest } from "../../city/atlas.ts";
import { modelLibrary } from "./models.ts";
import { bake,lots,access } from "./bake.ts";
import { format } from "../../city/transport.ts";
import {restore,retain} from "../qa/releases.mjs";
import previous from "../../city/previous.json" with { type:"json" };
import release from "../../city/release.json" with { type:"json" };

export const compiler="1.0.0";
export const sha=(data:Uint8Array|string)=>createHash("sha256").update(data).digest("hex").slice(0,40);
const json=(value:unknown)=>JSON.stringify(value);
const compressed=(value:unknown)=>gzipSync(json(value),{level:9});
const publish=(path:string,body:Uint8Array|string)=>{
  const next=path+"."+process.pid+".part";
  writeFileSync(next,body);
  renameSync(next,path);
};
export async function bundle(options:{root?:string;blocked?:string[];draft?:boolean;records?:ReturnType<typeof readSource>;silent?:boolean;emit?:boolean}={}){
  const root=options.root??resolve("public/port510"),dir=join(root,"packs");
  const emit=options.emit!==false;
  if(emit)mkdirSync(dir,{recursive:true});
  const sizes:Record<string,number>={},files=new Map<string,Uint8Array>();
  const put=(body:Uint8Array,ext="bin")=>{
    const name=sha(body)+"."+ext;
    files.set(name,body);sizes[name]=body.length;
    if(emit){
      const path=join(dir,name);
      if(!existsSync(path)||sha(readFileSync(path))!==name.slice(0,40))publish(path,body);
    }
    return name;
  };
  const blocked=options.blocked??(process.env.PORT510_CLOSED??"").split(",").filter(Boolean);
  if(blocked.some(id=>!release.districts.includes(id))||blocked.includes("quay"))throw new Error("Unknown district switch or arrival district disabled");
  const records=options.records??readSource();
  const draft=options.draft??(process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="port510/draft");
  if(emit&&!draft&&process.env.PORT510_PREVIOUS_REVISION){
    // CI restores the trusted public artifact to this fixed location.
    // Never accept arbitrary paths or copy a previous mutable pointer.
    retain(resolve(".port510","previous"),process.env.PORT510_PREVIOUS_REVISION,dir);
  }
  const work=entries(),world=validate(project(records,work,profile,{blocked,draft}));
  const {atlas}=world;
  for(const id of release.works)if(!work.some(w=>w.id===id))throw new Error("Missing released work "+id);
  const grid=lots(world,records);
  access(world,grid);
  const spawn=byId(atlas,atlas.spawn)!;
  const routes:Record<string,number>={};
  for(const p of atlas.places)if(p.handler){
    const path=directions(atlas,{from:spawn.approach,to:p.approach,mode:"step-free",avoid:[]});
    if(path.note)throw new Error(p.id+" has no step-free path from the Quay");
    routes[p.id]=Math.round(path.total);
  }
  const details=work.map(w=>article(w));
  const articles=Object.fromEntries(details.map(item=>[item.id,put(compressed(item))]));
  const content=sha(json(details));
  const script=async(entry:string)=>put((await build({entryPoints:[entry],bundle:true,write:false,format:"esm",target:"es2022",minify:true})).outputFiles[0].contents,"js");
  const worker=await script("tools/city/worker.ts");
  const sound={render:await script("app/explore/_sound/worker.ts"),live:await script("app/explore/_sound/live.ts")};
  const report=grid.cells.map((cell,id)=>{
    const {raw,header}=bake(world,grid,id);
    const packed=gzipSync(raw,{level:8});
    const verified=tileFrom(id,Uint8Array.from(gunzipSync(packed)).buffer);
    if(verified.indices!==header.indices||verified.vertices!==header.vertices)throw new Error("Mismatched tile");
    const limit=cell.owned.some(i=>atlas.places[i].kind==="building")?160:64;
    if(packed.length>limit*1024)throw new Error("Tile "+id+" exceeds "+limit+" KiB");
    return {id,hash:put(packed),bytes:packed.length,triangles:header.indices/3,objects:cell.owned.length,colliders:header.bounds.length};
  });
  const tiles=report.map(r=>r.hash);
  const models=modelLibrary(put);
  const licences=put(readFileSync("city/art/licences.txt"),"txt");
  // Quantize world measurements to centimetres. Keep text and simulation
  // constants intact. No article body or source-only record enters the index.
  const index=put(gzipSync(JSON.stringify(atlas,(_,v)=>typeof v==="number"?Math.round(v*100)/100:v),{level:9}));
  const manifest:Manifest={format,compiler,revision:"",content,index,tiles,worker,models,articles,licences,sound};
  manifest.revision=sha(json(manifest));
  const init=sizes[index]+gzipSync(json(manifest)).length;
  if(init>96*1024)throw new Error("Essential manifest and atlas exceed 96 KiB ("+init+").");
  const stats={revision:manifest.revision,content,compiler,init,bytes:report.reduce((sum,r)=>sum+r.bytes,0),largest:Math.max(...report.map(r=>r.bytes)),tiles:report,files:sizes,routes};
  if(emit){
    const cache=resolve(".port510","releases");
    mkdirSync(cache,{recursive:true});
    publish(join(cache,manifest.revision+".json"),json(manifest));
    publish(resolve(".port510","budget.json"),JSON.stringify(stats,null,2));
    // Only an atomic pointer change makes a fully validated set live. Previous
    // packs are kept for active sessions, previews and rollback rehearsals.
    publish(join(root,"current.json"),json(manifest));
  }
  if(!options.silent)console.log("Port 510",manifest.revision.slice(0,12),"·",atlas.places.length,"addresses ·",tiles.length,"tiles ·",stats.bytes,"packed bytes · largest",stats.largest,"· index + manifest",init);
  return {manifest,stats,files,world};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.env.VERCEL_ENV==="production")process.env.PORT510_PREVIOUS_REVISION??=await restore(previous,"https://www.chiragdalmia.com",resolve(".port510","previous"));
  await bundle();
}
