import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import {test} from "node:test";
import {fresh,verify,reconcile,parseExport,award} from "../city/profile.ts";
import {Store} from "../app/explore/_city/store.ts";
import {atlas} from "./city-fixture.mjs";

test("profile migrations are copies, malformed or newer imports are refused",()=>{
  const p=fresh("version",27);
  for(const value of [{...p,world:"<script>"},{...p,anchor:{...p.anchor,x:10000}},{...p,work:["x","x"]},
    {...p,clock:NaN},{...p,preferences:{...p.preferences,volume:-.1}},{...p,version:4}]){
    assert.throws(()=>verify(value));
  }
  assert.throws(()=>parseExport("x".repeat(512001)));
  const old={...p,version:1};delete old.delivered;
  const copy=verify(old);assert.equal(copy.version,3);assert.equal(old.version,1);
  const moved=reconcile({...p,work:["room-510"],anchor:{...p.anchor,id:"gone"},job:{
    id:"gone",stage:1,elapsed:15,start:1,branch:0,assisted:false,items:[],progress:0,faults:0
  }},atlas,"next");
  assert.deepEqual(moved.work,["quicture"]);assert.notEqual(moved.anchor.id,"gone");assert.equal(moved.job,undefined);
});
test("one writer, atomic rewards, explicit takeover, old snapshot and bounded album",async t=>{
  const a=new Store(),b=new Store(),c=new Store();
  t.after(async()=>{await Promise.all([a.close(),b.close(),c.close()])});
  await a.open();const p=fresh("test",51);
  assert.equal(award(p.work,"fleetview"),true);assert.equal(award(p.work,"fleetview"),false);
  await a.save(p);assert.equal(a.state,"saved");
  const old=await b.open();
  assert.equal(b.state,"locked");assert.deepEqual(old.work,["fleetview"]);
  await b.save({...p,work:[]});assert.equal(b.version,1);
  await b.acquire(true);assert.ok(b.lease);
  await a.save({...p,clock:7});assert.equal(a.state,"conflict");
  await b.save({...p,work:["fleetview","quicture"]});
  await b.album({id:"seed",at:510,name:"Crossing",image:new Blob(["image"]),thumb:new Blob(["thumb"])});
  await assert.rejects(b.album({id:"big",at:511,name:"Too large",image:new Blob([new Uint8Array(12*1024*1024)]),thumb:new Blob([])}));
  await b.close();
  const next=await c.open();
  assert.deepEqual(next.work,["fleetview","quicture"]);assert.deepEqual(c.old.work,["fleetview"]);
  assert.equal(c.shots.length,1);await c.album(undefined,"seed");assert.equal(c.usage,0);
});
