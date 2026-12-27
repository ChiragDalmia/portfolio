import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { plan } from "../city/plan.ts";
import { kinds,styles,view,views } from "../city/trades.ts";
import { halls } from "../app/explore/_city/halls.ts";
import { hall,parts } from "../tools/art/window.mjs";

test("What stands in a shop window is the room behind its door",()=>{
  for(const b of plan().buildings)if(["shop","deco","shack","school","crown"].includes(b.style)&&b.name){const kind=styles[b.style]??kinds[b.name];assert.ok(kind===views[view(b.style,b.name)]||["mango","cup","taco","raft","sunset"].includes(views[view(b.style,b.name)]),b.name)}
  for(let i=0;i<views.length;i++)for(const size of ["","s."])for(const part of ["color","relief"])assert.ok(existsSync(`city/art/world/shop${i}.${size}${part}.avif`));
  assert.equal(views[view("shop","Needle Drop")],"records");assert.equal(views[view("shop","Taco Volcano")],"taco");assert.equal(views[view("deco","The Tide")],"hotel");
});
test("no two shops have the same name, and whatever is for sale stands on a street of the city",()=>{
  const shops=plan().buildings.filter(b=>b.style==="shop"&&b.name),names=shops.map(b=>b.name);
  assert.equal(new Set(names).size,names.length);for(const n of names)assert.ok(kinds[n],n+" sells nothing");
  for(const [name,x,z] of [["Mango Records",-110,-109],["Cup O' Sun",-47,-3],["Taco Volcano",-110,-58],["Rent-a-Raft",-69,-273]]){const b=shops.find(b=>b.name===name);assert.ok(Math.hypot(b.x-x,b.z-z)<4,name+" has moved")}
});
test("behind the glass everything that stands on the floor of a room stands on a card, and the cards stand where the things do",()=>{
  assert.equal(halls.length,views.length);
  for(const [i,kind] of views.entries()){
    assert.deepEqual(halls[i],hall(kind),kind+": halls.ts is out of date");const {l,wall,near,far,cut,at}=parts(kind);
    for(const t of l.things)if(["table","stool","barstool","counter","sofa","low","rack","podium","pool","column","desk","folding"].includes(t.as))assert.ok(near.includes(t)||far.includes(t),kind+" has a "+t.as+" smeared over its floor");
    for(const t of wall)assert.ok(t.as==="rug"||t.as==="lamp"||t.as==="chandelier"||t.as==="none"||t.y>1.7||t.z+t.d/2>l.d*.8||Math.abs(t.x)+t.w/2>l.w/2-.4,kind+" has a "+t.as+" on a wall it does not touch");
    assert.ok(at[0]>.5&&at[0]<at[1]&&at[1]<l.d&&cut>at[0],kind);
  }
});
