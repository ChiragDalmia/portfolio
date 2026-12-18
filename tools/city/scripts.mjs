import { gzipSync } from "node:zlib";
import { readFileSync, statSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Fresh production build of the 97-file checkout including the original
// working-tree edits. Node 24.22.1, pnpm 12.29.0, Next 16.5.1, zlib default.
export const baseline = {
  "/": 145389,
  "/projects": 144799,
  "/projects/fleetview": 144799,
  "/guestlog": 153220,
  "/explore": 152185,
  "/explore/tour": 153207,
  "/explore/grand-prix": 157083,
  "/explore/pit-wall": 160028,
};
export function bytes(path){
  if(!path.startsWith("/_next/static/") || path.includes(".."))throw new Error("Unexpected asset path");
  return gzipSync(readFileSync(join(".next",path.slice(7)))).length;
}
export function modern(html){
  const paths=[...html.matchAll(/<script [^>]*src="([^"]+\.js)(?:\?[^"]*)?"[^>]*>/gi)]
    .filter(m=>!m[0].includes("noModule")).map(m=>m[1]);
  if(!paths.length)throw new Error("No modern scripts");
  return [...new Set(paths)].reduce((sum,p)=>sum+bytes(p),0);
}
export async function audit(origin){
  const results=[];
  const routes=Object.keys(baseline).concat(readdirSync(".next/server/app/projects")
    .filter(f=>f.endsWith(".html")&&f!=="fleetview.html").map(f=>"/projects/"+f.slice(0,-5)));
  for(const path of routes){
    if(!origin && path==="/guestlog")continue;
    const html=path==="/guestlog"?await (await fetch(origin+path)).text():
      readFileSync(".next/server/app"+(path==="/" ? "/index" : path)+".html","utf8");
    const total=modern(html),before=baseline[path]??baseline["/projects/fleetview"];
    const limit=path==="/explore"?165*1024:before+3072;
    results.push({path,before,total,delta:total-before,limit,ok:total<=limit});
  }
  for(const file of readdirSync("public/harbour")){
    if(!file.startsWith("port-"))continue;
    const total=statSync("public/harbour/"+file).size,limit=120*1024;
    results.push({path:file,total,limit,ok:total<=limit});
  }
  return results;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const results=await audit(process.env.PORT510_TEST_ORIGIN);
  console.table(results);
  if(results.some(r=>!r.ok))process.exitCode=1;
}
