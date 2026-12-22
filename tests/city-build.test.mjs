import {test} from "node:test";
import assert from "node:assert/strict";
import { existsSync,mkdtempSync,readFileSync,rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { bundle, sha } from "../tools/city/build.ts";
import { files,restore } from "../tools/qa/releases.mjs";
import { article } from "../city/content.ts";
import { tileFrom } from "../city/binary.ts";
import { byId } from "../city/atlas.ts";
import { directions } from "../city/route.ts";
import { parseRecord } from "../city/schema.ts";
import { project,validate } from "../city/projection.ts";
import { records,atlas } from "./city-fixture.mjs";

test("twice rebuilt from source, every object has one owner and every pack decodes",async t=>{
  const opts={emit:false,silent:true,blocked:[]};
  const a=await bundle(opts),b=await bundle({...opts,records:records.slice().reverse()});
  assert.deepEqual(a.manifest,b.manifest);
  const {files,manifest,stats,world:{atlas:city}}=a;
  for(const [key,value] of files)assert.equal(sha(value),key.slice(0,40));
  const objects=new Set();
  manifest.tiles.forEach((key,id)=>{
    const data=Uint8Array.from(gunzipSync(files.get(key))).buffer;
    const tile=tileFrom(id,data);
    for(const n of tile.owned){assert.equal(city.places[n].tile,id);assert.ok(!objects.has(n));objects.add(n)}
    assert.ok(tile.indices%3===0);
    assert.throws(()=>tileFrom(-1,data));
  });
  assert.equal(objects.size,city.places.length);
  assert.ok(stats.init<96*1024);
  assert.ok(stats.largest<64*1024);
  assert.equal(city.work.length,16);assert.equal(city.work.filter(w=>w.page).length,11);
  for(const w of city.work){
    assert.deepEqual(JSON.parse(gunzipSync(files.get(manifest.articles[w.id]))),JSON.parse(JSON.stringify(article(w))));
    assert.ok(stats.routes[byId(city,w.id).id]>0);
  }
  const foot=directions(city,{from:byId(city,"fleetview"),to:byId(city,"quicture"),mode:"step-free",avoid:[]});
  assert.ok(foot.total>71&&foot.total<=90);
  t.diagnostic(manifest.revision+" "+stats.init+" index & manifest, "+stats.bytes+" total bytes");
});
test("closed schema and structural checks reject bad types, paths, missing owners and loops",()=>{
  const r=records.find(x=>x.id==="door-fleetview");
  for(const fields of [{version:0},{yaw:"90"},{name:"../api"},{id:"XSS<script>"},{x:Infinity},{url:"run"},{name:"https://bad.example/"}])
    assert.throws(()=>parseRecord({...r,...fields}));
  const check=rs=>validate(project(rs,atlas.work,atlas.profile));
  assert.throws(()=>check([...records,r]),/Duplicate ID/);
  assert.throws(()=>check(records.map(p=>p===r?{...p,parent:"nowhere"}:p)),/Missing parent/);
  assert.throws(()=>check(records.map(p=>p===r?{...p,parent:r.id}:p)),/Cyclic parent/);
});
test("car and walking routes respect a closure and supply an itinerary",()=>{
  const q={from:byId(atlas,"ride-hatch"),to:byId(atlas,"circuit-bay"),mode:"car",avoid:[]};
  const normal=directions(atlas,q),detour=directions(atlas,{...q,avoid:["cross"]});
  assert.ok(normal.streets.includes("Race Road"));
  assert.ok(!detour.streets.includes("Race Road"));assert.ok(detour.total>normal.total);
});
test("the last public city is restored only when every byte matches its hash",async t=>{
  const previous=JSON.parse(readFileSync("city/previous.json"));
  assert.ok(files(previous,previous.revision).length>200);
  const root=mkdtempSync(join(tmpdir(),"port510-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  t.mock.method(globalThis,"fetch",async()=>new Response("altered"));
  await assert.rejects(restore(previous,"https://example.test",root),/hash mismatch/);
  assert.equal(existsSync(join(root,"current.json")),false);
});
