import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { plan } from "../city/plan.ts";
import { kinds,styles,view,views } from "../city/trades.ts";

test("What stands in a shop window is the room behind its door",()=>{
  for(const b of plan().buildings)if(["shop","deco","shack","school","crown"].includes(b.style)&&b.name){const kind=styles[b.style]??kinds[b.name];assert.ok(kind===views[view(b.style,b.name)]||["mango","cup","taco","raft","sunset"].includes(views[view(b.style,b.name)]),b.name)}
  for(let i=0;i<views.length/2;i++)for(const size of ["","s."])for(const part of ["color","relief"])assert.ok(existsSync(`city/art/world/shop${i}.${size}${part}.avif`));
  assert.equal(views[view("shop","Vinyl Fantasy")],"records");assert.equal(views[view("shop","Taco Volcano")],"taco");assert.equal(views[view("deco","The Tide")],"hotel");
});
