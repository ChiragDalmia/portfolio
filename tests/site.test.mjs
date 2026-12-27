import test from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync,readdirSync} from "node:fs";
import {dirname,join} from "node:path";
import {plan} from "../city/plan.ts";
import {clutter,shape} from "../city/shape.ts";
import {props} from "../city/props.ts";
import {basin,easternmost,north,shore,southern,west} from "../city/land.ts";
import bare from "../tools/city/bare.cjs";

const works=[{id:"one",title:"One"}],posts=[];
globalThis.self=globalThis;globalThis.postMessage=(m,transfer)=>posts.push(structuredClone(m,{transfer}));
await import("../city/mason.ts");
test("the thread sends the same city the page would have made, nearest first",()=>{
  self.onmessage({data:{works,x:0,z:0}});
  const [first,...rest]=posts,made=plan(works),{stock,...bare}=first.plan;assert.deepEqual(bare,made);
  assert.deepEqual(Object.keys(stock.things),Object.keys(props));for(const k of Object.keys(props))assert.ok(Buffer.from(stock.things[k].geometry).equals(Buffer.from(clutter(k).geometry)),k);
  const n=Math.sqrt(stock.coast.length),w=easternmost-west+160,d=southern-north+160;for(let i=0;i<n;i+=7)for(let j=0;j<n;j+=7){const m=shore(west-80+(i+.5)/n*w,north-80+(j+.5)/n*d);const z=north-80+(j+.5)/n*d,got=stock.coast[j*n+i]/255*128-64;if(z<basin.z0||z>basin.z1){if(Math.abs(m)<62)assert.ok(Math.abs(got-m)<.6)}else assert.ok(m>=0||got<=Math.max(m,-64)+.6)}
  const got=rest.flatMap(m=>m.chunks),want=shape(made);assert.equal(got.length,want.length);assert.equal(rest.at(-1).left,0);assert.ok(rest.slice(0,-1).every(m=>m.left>0));
  assert.ok(got.every((c,i)=>!i||Math.hypot(c.x,c.z)>=Math.hypot(got[i-1].x,got[i-1].z)));
  // A crowded block comes in two parts, in the same order. The bytes are compared as a whole: a list of every difference would not fit in memory.
  const same=(o,c)=>o.x===c.x&&o.z===c.z&&o.layer===c.layer;for(const c of want){const nth=want.filter(o=>same(o,c)).indexOf(c),o=got.filter(o=>same(o,c))[nth];assert.ok(o&&Buffer.from(o.geometry).equals(Buffer.from(c.geometry)),[c.x,c.z,c.layer,nth].join())}
});
test("a fault is told, not swallowed",()=>{posts.length=0;self.onmessage({data:{works:null,x:0,z:0}});assert.ok("fault" in posts.at(-1))});
test("nothing the page loads needs the plan, the places or the shapes, which only the thread builds",()=>{
  const heavy=/city\/(plan|places|shape|stock)\.ts$/,met=new Map(),open=(f,from)=>{
    if(met.has(f))return;met.set(f,from);if(heavy.test(f))return;
    for(const [,what,to] of readFileSync(f,"utf8").matchAll(/^(?:import|export)\s+(?!type\b)([^;]*?)\s*from\s*"(\.[^"]+)"/gm)){
      if(/^\{[^}]*\}$/.test(what)&&what.slice(1,-1).split(",").every(n=>/^\s*type\s/.test(n)))continue;
      const at=join(dirname(f),to).replaceAll("\\","/"),real=[at,at+".ts",at+".tsx"].find(n=>/\.tsx?$/.test(n)&&existsSync(n));if(real)open(real,f);
    }
  };
  for(const f of readdirSync("app/explore/_city").filter(n=>/(?<!\.d)\.tsx?$/.test(n)))open("app/explore/_city/"+f,"the page");
  assert.ok(met.size>40);assert.deepEqual([...met].filter(([f])=>heavy.test(f)),[]);
});
test("what the shop windows and the sea add to a shader still finds its place there",()=>{
  // The build takes the notes out, so nothing may hang on one.
  for(const f of readdirSync("app/explore/_city").filter(n=>n.endsWith(".ts")))assert.doesNotMatch(readFileSync("app/explore/_city/"+f,"utf8"),/\\\/\\\/ [A-Z]|\\n *\/\/ /,f);
  const read=n=>bare(readFileSync(`app/explore/_city/${n}.ts`,"utf8").replaceAll("\r","")),into=read("facade")+read("shading")+read("sky")+read("wares").split("}`.replace(")[0],from=read("wares");
  for(const [,a] of from.slice(from.indexOf("this.earth=")).matchAll(/\.replace\("((?:[^"\\]|\\.)*)"/g))if(a!=="SWIMMERS")assert.ok(into.includes(JSON.parse(`"${a}"`)),a);
});
