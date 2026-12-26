import "../city/later.ts";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import test from "node:test";
import {build} from "esbuild";
import {layout} from "../city/rooms.ts";
const load=async file=>{const o=await build({entryPoints:[new URL("../app/explore/_city/"+file,import.meta.url).pathname.replace(/^\/(\w:)/,"$1")],bundle:true,write:false,format:"cjs",platform:"node",logLevel:"error",external:["three","./wing"]});const m={exports:{}};new Function("module","exports","require",o.outputFiles[0].text)(m,m.exports,createRequire(import.meta.url));return m.exports};
const {Solid,pieces}=await load("decor.ts");
const kinds=["records","food","cafe","pawn","salon","gear","laundry","hotel","project","crown","garage","villa","courier","light","hangar","park","school","mango","cup","taco","raft","sunset"];
const shown=(kind,seed)=>{const l=layout(kind,seed);return l.things.map(t=>{const k=new Solid(),name=t.as??(t.round?"tub":"box");if(name!=="guitar"){assert.ok(pieces[name],kind+" has no piece called "+name);k.at(-t.x,t.y,t.z);pieces[name](k,t,{kind,r:()=>.4,h:l.h,seed})}return {t,name,k,l}})};
const span=(p,i)=>{let lo=1e9,hi=-1e9;for(let j=i;j<p.length;j+=3){lo=Math.min(lo,p[j]);hi=Math.max(hi,p[j])}return [lo,hi]};
test("whatever you bump into in a room is seen there",()=>{
  for(const kind of kinds)for(let seed=0;seed<7;seed++){const all=shown(kind,seed);for(const {t,name,k,l} of all){
    assert.ok(k.p.every(Number.isFinite)&&Math.max(-1,...k.i)<k.count,kind+" "+name);
    if(name==="none"){if(t.solid)assert.ok(all.some(o=>o.k.count&&Math.abs(o.t.x-t.x)<1.6&&Math.abs(o.t.z-t.z)<1.6),kind+" has something nobody can see at "+t.x+", "+t.z);continue}
    if(!t.solid)continue;const [x0,x1]=span(k.p,0),[y0,y1]=span(k.p,1),[z0,z1]=span(k.p,2);
    assert.ok(x0<-t.x-t.w*.25+.12&&x1>-t.x+t.w*.25-.12&&z0<t.z-t.d*.25+.12&&z1>t.z+t.d*.25-.12,kind+" "+name+" is narrower than what stops him");
    assert.ok(y0<t.y+.2&&y1>Math.min(t.y+t.h*.6,1.2),kind+" "+name+" is shorter than what stops him");
    assert.ok(x0>-l.w/2-.35&&x1<l.w/2+.35&&z1<l.d+.6,kind+" "+name+" goes far through the wall");
  }}
});
test("no lamp floats and no room is without one",()=>{
  for(const kind of kinds){const all=shown(kind,1),lamps=all.filter(o=>["lamp","chandelier"].includes(o.name));assert.ok(lamps.length,kind+" is dark");for(const {k,l,t} of lamps)assert.ok(Math.abs(span(k.p,1)[1]-l.h)<.1,kind+" has a lamp that hangs on nothing at "+t.x+", "+t.z)}
});
