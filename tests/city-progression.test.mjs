import test from "node:test";
import assert from "node:assert/strict";
import {atlas} from "./city-fixture.mjs";
import {fresh,verify} from "../city/profile.ts";
import {progression,finishBook} from "../city/progression.ts";
import {stamp} from "../city/cabinets.ts";
import release from "../city/release.json" with {type:"json"};

function full(){
 const p=fresh("city",510);
 for(const x of atlas.places){
  if(x.kind==="ticket")p.tickets.push(x.id);
  if(x.prefab==="route")p.medals[x.id]=1;
  if(x.kind==="npc"){p.contacts.push(x.id);p.outcomes.push(x.id)}
 }
 p.work=[...release.works];p.postcards=[...release.districts];
 for(let n=1;n<=12;n++)stamp(p,n,10,true);
 return verify(p);
}
test("all categories are independent and a retired entry never fills the last slot",()=>{
 for(const list of ["work","tickets","contacts","postcards","outcomes","unlocks"]){
  const p=full();p[list][0]="retired";
  assert.equal(progression(p,atlas).complete,false,list);
  assert.equal(finishBook(p,atlas),false);
 }
 const p=full();delete p.medals[Object.keys(p.medals)[0]];p.medals.retired=3;
 assert.equal(progression(p,atlas).complete,false);
 for(const id of ["cabinet-01","cabinet-12"]){
  const q=full();q.outcomes=q.outcomes.filter(x=>x!==id);
  assert.equal(progression(q,atlas).complete,false);
 }
});
test("all 12 shelters, both arcade aisles and one independent book award",()=>{
 const p=full(),book=progression(p,atlas);
 assert.ok(book.complete);assert.equal(book.residents.length,24);
 assert.equal(new Set(book.districts.map(d=>d.shelter.id)).size,12);
 assert.ok(book.districts.every(d=>d.painted));
 assert.equal(finishBook(p,atlas),true);assert.equal(finishBook(verify(p),atlas),false);
 assert.deepEqual(p.stories,[]);
});
test("version two copies migrate without mutating the original and invalid framing fails",()=>{
 const p={...full(),version:2};delete p.views;
 const copy=verify(p);assert.equal(p.views,undefined);assert.deepEqual(copy.views,{});
 assert.throws(()=>verify({...copy,views:{quay:{zoom:Infinity}}}));
});
