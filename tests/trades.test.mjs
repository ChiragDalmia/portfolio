import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { plan } from "../city/plan.ts";
import { view,views } from "../city/trades.ts";

test("What stands in a shop window is the room behind its door",()=>{
  for(const b of plan().buildings)if(b.style==="shop"||b.style==="deco"){const v=view(b.style,b.name);assert.ok(v>=0&&v<views.length,b.name)}
  for(let i=0;i<views.length/2;i++)for(const size of ["","s."])for(const part of ["color","relief"])assert.ok(existsSync(`city/art/world/shop${i}.${size}${part}.avif`));
  assert.equal(views[view("shop","Vinyl Fantasy")],"records");assert.equal(views[view("shop","Taco Volcano")],"taco");assert.equal(views[view("deco","The Tide")],"hotel");
});
