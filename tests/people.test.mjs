import "../city/later.ts";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {createRequire} from "node:module";
import test from "node:test";
import {build} from "esbuild";
import {residents} from "../city/missions.ts";

const load=async file=>{const o=await build({entryPoints:[new URL("../app/explore/_city/"+file,import.meta.url).pathname.replace(/^\/(\w:)/,"$1")],bundle:true,write:false,format:"cjs",platform:"node",logLevel:"error",external:["three"]});const m={exports:{}};new Function("module","exports","require",o.outputFiles[0].text)(m,m.exports,createRequire(import.meta.url));return m.exports};
const {looks,phone,cup,grain}=await load("folk.ts"),bodies=new Set(readdirSync(new URL("../city/art/people",import.meta.url)).map(f=>f.split(".")[0]));
test("nobody else is given the hero's body, and every body there is a use for exists",()=>{
  for(const [who,list] of Object.entries(looks))for(const n of list.split(" ")){assert.notEqual(n,"max",who+" would take the hero's place");assert.ok(bodies.has(n),who+" is cast as "+n)}
  for(const id of Object.keys(residents))assert.ok(looks[id],id+" has no body of their own");
});
test("what is in a hand fits in a hand",()=>{
  for(const [name,g] of [["phone",phone()],["cup",cup()]]){g.computeBoundingBox();const {min,max}=g.boundingBox,tall=(max.y-min.y)/grain,wide=(max.x-min.x)/grain;assert.ok(tall>.1&&tall<.2,name+" is "+tall+" m tall");assert.ok(wide>.05&&wide<.1,name+" is "+wide+" m wide")}
});
test("somebody who falls stays in one piece, however they go down",async()=>{
  const {Doll}=await load("doll.ts"),{Pose,readMoves}=await load("motion.ts"),{readFigure}=await load("skin.ts"),art=n=>{const b=readFileSync(new URL("../city/art/people/"+n,import.meta.url));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};
  const {bones,hip}=readFigure(art("max.body")),idle=readMoves(art("core.moves")).find(m=>m.name==="idle");
  for(const [name,speed,spin] of [["a punch",3,2],["a car",16,6],["out of a car at full speed",61,6]]){
    const p=new Pose();p.start();p.add(idle,.2,1);p.even();p.solve(bones,hip);const g={x:0,y:0,z:0,v:speed},d=new Doll(p,0,0,0,0,1,0,2,speed,spin,.3);let far=0;
    for(let i=0;i<600;i++){g.v*=1-1.5/60;g.z+=g.v/60;d.step(1/60,()=>0,g);d.dress(p,bones,g.x,g.y,g.z,0,1);for(let b=1;b<64;b++){const r=Math.hypot(p.p[b*3]-p.p[0],p.p[b*3+1]-p.p[1],p.p[b*3+2]-p.p[2]);assert.ok(r<1.5,`${name}: bone ${b} is ${r} m from the hips after ${i} frames`)}far=Math.max(far,Math.hypot(d.at[0]-g.x,d.at[2]-g.z))}
    assert.ok(far<3,`${name}: the body lies ${far} m from where the game has it`);assert.ok(d.at[1]<.5,name+": still upright");
  }
});
