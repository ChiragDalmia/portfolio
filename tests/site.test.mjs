import test from "node:test";
import assert from "node:assert/strict";
import {plan} from "../city/plan.ts";
import {shape} from "../city/shape.ts";

const works=[{id:"one",title:"One"}],posts=[];
globalThis.self=globalThis;globalThis.postMessage=(m,transfer)=>posts.push(structuredClone(m,{transfer}));
await import("../city/mason.ts");
test("the thread sends the same city the page would have made, nearest first",()=>{
  self.onmessage({data:{works,x:0,z:0}});
  const [first,...rest]=posts,made=plan(works);assert.deepEqual(first.plan,made);
  const got=rest.flatMap(m=>m.chunks),want=shape(made);assert.equal(got.length,want.length);assert.equal(rest.at(-1).left,0);assert.ok(rest.slice(0,-1).every(m=>m.left>0));
  assert.ok(got.every((c,i)=>!i||Math.hypot(c.x,c.z)>=Math.hypot(got[i-1].x,got[i-1].z)));
  for(const c of want){const o=got.find(o=>o.x===c.x&&o.z===c.z&&o.layer===c.layer);assert.deepEqual(new Uint8Array(o.geometry),new Uint8Array(c.geometry))}
});
test("a fault is told, not swallowed",()=>{posts.length=0;self.onmessage({data:{works:null,x:0,z:0}});assert.ok("fault" in posts.at(-1))});
