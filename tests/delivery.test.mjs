import test from "node:test";
import assert from "node:assert/strict";
import { Delivery } from "../city/delivery.ts";
import { early,road } from "../city/road.ts";

const text=r=>r.text(),body=(parts,gap=0)=>new Response(new ReadableStream({async start(c){for(const p of parts){if(gap)await new Promise(d=>setTimeout(d,gap));c.enqueue(new TextEncoder().encode(p))}c.close()}}));
const line=(answers,o={})=>{const calls=[],waits=[];return {calls,waits,d:new Delivery({fetch:async(url,init)=>{calls.push(init.cache);const a=answers.shift();if(a instanceof Error)throw a;return typeof a==="function"?a(init):a},wait:async ms=>{waits.push(ms)},online:()=>true,...o})}};

test("progress counts bytes that arrived and ends full",async()=>{
  const {d}=line([body(["abcd","efgh"],5)]),seen=[];d.heard=()=>seen.push(d.part);
  assert.equal(await d.bring("/a",8,text),"abcdefgh");assert.equal(d.part,1);assert.ok(seen.includes(.5));assert.deepEqual(seen,[...seen].sort((a,b)=>a-b));
});
test("a dropped line is tried again, past the cache, with longer waits",async()=>{
  const {d,calls,waits}=line([new Error("gone"),new Error("gone"),body(["ok"])]);
  assert.equal(await d.bring("/a",2,text),"ok");assert.deepEqual(calls,["default","reload","reload"]);assert.ok(waits[1]>waits[0]);assert.equal(d.stuck,false);
});
test("a copy that will not open is fetched again",async()=>{
  let n=0;const {d,calls}=line([body(["bad"]),body(["good"])]);
  assert.equal(await d.bring("/a",4,async r=>{const t=await r.text();if(!n++)throw new Error("broken");return t}),"good");assert.equal(calls[1],"reload");
});
test("a line that goes quiet is hung up, a slow one that keeps talking is not",async()=>{
  const dead=({signal})=>new Promise((_,no)=>signal.addEventListener("abort",()=>no(new Error("cut"))));
  const {d,calls}=line([dead,body(["a","b","c","d","e","f"],25)],{quiet:60});
  assert.equal(await d.bring("/a",6,text),"abcdef");assert.equal(calls.length,2);
});
test("it gives up after its tries, and at once when a file is not there",async()=>{
  const {d,calls}=line(Array.from({length:9},()=>new Error("gone")),{tries:3});await assert.rejects(d.bring("/a",1,text));assert.equal(calls.length,3);
  const no=line(Array.from({length:9},()=>new Response("",{status:404})));await assert.rejects(no.d.bring("/a",1,text));assert.equal(no.calls.length,2);
});
test("offline it waits for the line to come back, however long that takes",async()=>{
  let up=false,asked=0;const {d}=line([...Array.from({length:7},()=>new Error("offline")),body(["ok"])],{tries:2,online:()=>up,back:async()=>{if(++asked===7)up=true}});
  assert.equal(await d.bring("/a",2,text),"ok");assert.equal(asked,7);
});
test("two parcels share one count that never runs past the end",async()=>{
  const {d}=line([body(["aaaaaaaaaaaaaaaa"]),body(["b"])]);await Promise.all([d.bring("/a",4,text),d.bring("/b",4,text)]);assert.equal(d.part,1);assert.equal(d.got,8);
});
test("what the first look shows travels before who is near, and that before the finer things",async()=>{
  const sent=[],{d}=line([],{fetch:async url=>{sent.push(url);await new Promise(r=>setTimeout(r,8));return body(["x"])}});
  const go=(url,lane)=>d.bring(url,1,text,lane);await Promise.all([go("/cars",0),go("/suit",2),go("/body",1),go("/shops",0),go("/body2",1),go("/photo",2)]);
  assert.deepEqual(sent,["/cars","/shops","/body","/body2","/suit","/photo"]);
  // One that never arrives holds nobody up for good.
  const lost=line([new Response("",{status:404}),new Response("",{status:404}),body(["ok"])]);const no=lost.d.bring("/gone",1,text,0),yes=lost.d.bring("/a",1,text,2);await assert.rejects(no);assert.equal(await yes,"ok");
});
test("the bar moves with every file of the page, from before its own scripts run, and never back",()=>{
  const files=["a.js","b.js","c.js","d.js"].map(src=>({src})),links=[],far=[];let hear,over=false;
  const document={head:{append:l=>links.push(l)},createElement:()=>({}),querySelectorAll:()=>[...files,...links],documentElement:{style:{setProperty:(k,v)=>far.push([k,v])}}},self={road:0};
  class PerformanceObserver{constructor(f){hear=names=>f({getEntries:()=>names.map(name=>({name}))})}observe(o){assert.ok(o.buffered)}disconnect(){over=true}}
  const run=hash=>new Function("document","location","PerformanceObserver","self","Event","dispatchEvent",early(["x.bin"]))(document,{hash},PerformanceObserver,self,class{},()=>{});
  run("#wkt");assert.equal(links.length,0,"a reader is sent the game");run("");assert.equal(links.length,1);
  hear(["a.js","other.png"]);hear(["other.css"]);hear(["x.bin","b.js"]);files.push({src:"late.js"},{src:"later.js"});hear(["c.js"]);hear(["d.js","late.js","later.js"]);
  assert.deepEqual(far.map(([k,v])=>[k,+(v/road).toFixed(2)]),[["--far",.2],["--far",.6],["--far",1]]);assert.ok(over&&self.road===1);
});
