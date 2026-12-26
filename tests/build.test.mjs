import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync,gzipSync} from "node:zlib";
import {test} from "node:test";
import {carList,readHead} from "../city/cars.ts";
import {cars} from "../city/pack.ts";
import {specs} from "../city/ride.ts";
import {address,car,current,once,take,traffic} from "../city/transport.ts";
import {bundle,digest} from "../tools/city/build.ts";

const {manifest,files}=await bundle(),{cars:fleet}=manifest,parked=[fleet.first,fleet.rest,...Object.values(fleet.mid),...Object.values(fleet.near)];
test("two builds agree, every name matches its contents and the game asks for the current vehicles",async()=>{
  const again=await bundle();
  assert.deepEqual(again.manifest,manifest);assert.deepEqual(again.files,files);
  assert.equal(digest(JSON.stringify({...manifest,revision:""})),manifest.revision);
  assert.equal(files.size,new Set([...parked,manifest.mason,manifest.licences,...Object.values(manifest.sound),...Object.values(manifest.people),...Object.values(manifest.world),...Object.values(manifest.audio).map(a=>a[0])]).size,"something is packed that nobody asks for");
  for(const [name,body] of files)assert.equal(digest(name.endsWith(".bin")?gunzipSync(body):body),name.slice(0,40));
  assert.deepEqual(cars,fleet,"Run node tools/city/build.ts and commit city/pack.ts");
  for(const name of parked)assert.equal(files.get(name)[9],255);
  assert.ok(files.get(cars.first).length<56*1024);
  // What travels before anything is heard.
  for(const name of Object.values(manifest.sound))assert.ok(gzipSync(files.get(name)).length<24*1024,name+" is "+gzipSync(files.get(name)).length);
});
test("every vehicle in the game travels once from far off, and again for a closer look",()=>{
  const far=[fleet.first,fleet.rest].flatMap(key=>[...carList(new Uint8Array(gunzipSync(files.get(key))))].map(f=>readHead(f)[0].name));
  assert.equal(new Set(far).size,far.length);assert.deepEqual([...far].sort(),Object.keys(fleet.near));assert.deepEqual(Object.keys(fleet.mid),Object.keys(fleet.near));
  for(const name of far)assert.ok(specs[name],name+" is not in the game");
});
test("a vehicle is fetched once, and asked for again after it was lost",async t=>{
  const asked=[];let up=false;t.mock.method(globalThis,"fetch",async url=>{asked.push(url);return up?new Response(files.get(url.split("/").pop())):new Response("",{status:404})});
  await assert.rejects(car("coupe","mid"));up=true;asked.length=0;
  const [a,b]=await Promise.all([car("coupe","mid"),car("coupe","mid")]);assert.equal(a,b);assert.equal(a.name,"coupe");assert.deepEqual(asked,[address(fleet.mid.coupe)]);
  assert.ok((await traffic()).size>0);assert.equal((await car("coupe","far")).name,"coupe");
});
test("a picture that is let go is fetched afresh for the next visit",async()=>{
  let n=0;const open=async()=>++n;void once("a.avif",open);assert.equal(await take("a.avif",open),1);assert.equal(await take("a.avif",open),2);
});
test("only packs have an address, and an old page learns about a new version",async t=>{
  for(const odd of ["","../secret.bin","x.js",cars.first+"?","A".repeat(40)+".bin",cars.first.replace(".bin",".html")])assert.throws(()=>address(odd));
  let body=manifest;
  t.mock.method(globalThis,"fetch",async()=>new Response(JSON.stringify(body)));
  assert.deepEqual((await current()).sound,manifest.sound);
  body={...manifest,format:3};await assert.rejects(current(),/new version/);
});
test("the licence notice ships with the packs",()=>{
  assert.equal(files.get(manifest.licences).toString(),readFileSync("city/art/licences.txt","utf8").replaceAll("\r\n","\n"));
});
test("every surface and scan the world is made from is named in the licences",()=>{
  const made=readFileSync("tools/art/world.mjs","utf8"),list=readFileSync("city/art/licences.txt","utf8");
  for(const n of new Set([...made.matchAll(/"([a-z]+(?:_[a-z0-9]+)+)"/g)].map(m=>m[1])))assert.ok(list.includes("polyhaven.com/a/"+n+"\n")||list.includes("polyhaven.com/a/"+n+"\r\n"),n);
});
