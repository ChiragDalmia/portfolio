import assert from "node:assert/strict";
import {files,digest,validateIndex} from "./releases.mjs";
import {siteConfig} from "../../lib/config.ts";
import {smoke} from "./visitor.mjs";

const [origin,revision]=process.argv.slice(2);
const canonical="https://www.chiragdalmia.com";
assert.ok(origin===canonical||/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin),"Use the canonical production origin or explicit loopback");
assert.equal(new URL(origin).origin,origin);
assert.match(revision??"",/^[a-f0-9]{40}$/);
async function get(path,status=200){
  const url=new URL(path,origin);
  assert.equal(url.origin,origin);
  const response=await fetch(url,{redirect:"manual",signal:AbortSignal.timeout(20000)});
  assert.equal(response.status,status,path+" returned "+response.status);
  return response;
}
function policy(res){
  const csp=res.headers.get("content-security-policy")??"";
  assert.match(csp,/worker-src 'self'(?:;|$)/);
  assert.match(csp,/media-src 'self'(?:;|$)/);
  assert.doesNotMatch(csp,/unsafe-eval/);
  assert.equal(res.headers.get("x-content-type-options"),"nosniff");
}
const pointer=await get("/port510/current.json");
assert.match(pointer.headers.get("cache-control")??"",/must-revalidate|no-cache/);
assert.match(pointer.headers.get("content-type")??"",/application\/json/);
const m=await pointer.json(),names=files(m,revision);
let total=0;
for(let i=0;i<names.length;i+=5)await Promise.all(names.slice(i,i+5).map(async name=>{
  const res=await get("/port510/packs/"+name);
  assert.match(res.headers.get("cache-control")??"",/immutable/);
  const type=res.headers.get("content-type")??"";
  assert.match(type,name.endsWith(".js")?/javascript/:name.endsWith(".txt")?/text\/plain/:/application\/octet-stream/);
  const body=Buffer.from(await res.arrayBuffer());
  assert.equal(digest(body),name.slice(0,40),name);
  total+=body.length;
  if(name===m.worker)policy(res);
  if(name===m.index)assert.deepEqual(validateIndex(body).blocked,[]);
}));
const sitemap=await (await get("/sitemap.xml")).text();
const paths=[...siteConfig.nav.map(n=>n.href),"/explore","/explore/tour","/explore/grand-prix","/explore/pit-wall",...Object.keys(siteConfig.caseStudies).map(s=>"/projects/"+s)];
assert.equal(new Set(paths).size,18);
assert.equal([...sitemap.matchAll(/<loc>/g)].length,paths.length);
for(const path of paths){
  const page=await get(path);policy(page);
  const html=await page.text(),canonicalURL=new URL(path,canonical).href;
  assert.ok(sitemap.includes("<loc>"+canonicalURL+"</loc>"),path);
  assert.match(html,/<title>[^<]+<\/title>/);
  assert.ok(html.includes('rel="canonical" href="'+canonicalURL+'"')||path==="/"&&html.includes('rel="canonical" href="'+canonical+'"'),path);
  if(path==="/explore")for(const label of ["Enter Port 510","Explore in 2D","Find a project"])assert.ok(html.includes(label));
}
const old=await get("/projects/a-fast-anonymous-photo-sharing-platform-using-peer",308);
assert.equal(new URL(old.headers.get("location"),origin).href,origin+"/projects/quicture");
await get("/projects/port510-nonexistent-study",404);
assert.match(await (await get("/robots.txt")).text(),/Disallow: \/api/);
await get("/api/city",405);
await smoke(origin,m.worker);
console.log(JSON.stringify({origin,revision,paths:paths.length,assets:names.length,bytes:total}));
