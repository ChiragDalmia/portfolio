import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync,gzipSync} from "node:zlib";
import {test} from "node:test";
import {garage} from "../city/garage.ts";
import {readModels} from "../city/model.ts";
import {first,pack} from "../city/pack.ts";
import {specs} from "../city/ride.ts";
import {address,current,models,once,take} from "../city/transport.ts";
import {tailor,outfits} from "../city/wardrobe.ts";
import {bundle,digest} from "../tools/city/build.ts";
import {names,readGlb} from "../tools/city/models.ts";

const {manifest,files}=await bundle(),plain=m=>JSON.parse(JSON.stringify({...m,geometry:0,dye:0}));
test("two builds agree, every name matches its contents and the game asks for the current models",async()=>{
  const again=await bundle();
  assert.deepEqual(again.manifest,manifest);assert.deepEqual(again.files,files);
  assert.equal(digest(JSON.stringify({...manifest,revision:""})),manifest.revision);
  assert.equal(files.size,new Set([manifest.models,manifest.mason,manifest.licences,...Object.values(manifest.sound),...Object.values(manifest.people),...Object.values(manifest.audio).map(a=>a[0])]).size,"something is packed that nobody asks for");
  for(const [name,body] of files)assert.equal(digest(name.endsWith(".bin")?gunzipSync(body):body),name.slice(0,40));
  assert.equal(pack,manifest.models,"Run node tools/city/build.ts and commit city/pack.ts");
  assert.equal(files.get(pack)[9],255);
  assert.ok(files.get(pack).length<56*1024);
  // What travels before anything is heard.
  for(const name of Object.values(manifest.sound))assert.ok(gzipSync(files.get(name)).length<24*1024,name+" is "+gzipSync(files.get(name)).length);
});
test("the pack returns each model as drawn, with a sound rig, and every vehicle and character has one",()=>{
  const all=readModels(Uint8Array.from(gunzipSync(files.get(pack))).buffer);
  assert.deepEqual([...all.keys()],names);
  for(const [name,m] of all){
    const drawn=readGlb(name);
    assert.deepEqual(new Uint8Array(m.geometry),new Uint8Array(drawn.geometry),name);
    assert.deepEqual(m.dye,drawn.dye,name);assert.deepEqual(plain(m),plain(drawn),name);
    assert.ok(new Uint16Array(m.geometry,m.vertices*10).every(i=>i<m.vertices),name);
    assert.equal(m.joints.reduce((n,j)=>n+j.count,0),m.vertices,name);
    assert.ok(m.dye.every(n=>n<6)&&m.joints.every((j,i)=>j.parent<i),name);
  }
  for(const name of Object.keys(outfits))assert.ok(tailor(name).vertices>0,name);
  for(const name of Object.keys(specs))assert.ok(all.has(name)!==Object.hasOwn(garage,name),name+" needs one model");
  for(const name of names)assert.ok(specs[name],name+" is not in the game");
});
test("models load once, try again after a dropped connection and report a lasting one",async t=>{
  const asked=[],reply=()=>new Response(files.get(pack));let answers=[()=>new Response("",{status:404}),()=>new Response("",{status:404})];
  t.mock.method(globalThis,"fetch",async(url,{cache})=>{asked.push([url,cache]);return answers.shift()()});
  await assert.rejects(models());
  answers=[()=>{throw new TypeError("offline")},()=>new Response("",{status:503}),reply];
  const [a,b]=await Promise.all([models(),models()]);
  assert.equal(a,b);assert.equal(a.size,names.length);assert.equal(await models(),a);
  const url="/port510/packs/"+pack;assert.deepEqual(asked,[[url,"default"],[url,"reload"],[url,"default"],[url,"reload"],[url,"reload"]]);
});
test("a picture that is let go is fetched afresh for the next visit",async()=>{
  let n=0;const open=async()=>++n;void once("a.avif",open);assert.equal(await take("a.avif",open),1);assert.equal(await take("a.avif",open),2);
});
test("only packs have an address, and an old page learns about a new version",async t=>{
  for(const odd of ["","../secret.bin","x.js",pack+"?","A".repeat(40)+".bin",pack.replace(".bin",".html")])assert.throws(()=>address(odd));
  let body=manifest;
  t.mock.method(globalThis,"fetch",async()=>new Response(JSON.stringify(body)));
  assert.deepEqual((await current()).sound,manifest.sound);
  body={...manifest,format:3};await assert.rejects(current(),/new version/);
});
test("the licence notice ships with the packs",()=>{
  assert.equal(files.get(manifest.licences).toString(),readFileSync("city/art/licences.txt","utf8").replaceAll("\r\n","\n"));
});
