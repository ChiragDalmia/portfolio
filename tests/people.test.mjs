import "../city/later.ts";
import assert from "node:assert/strict";
import {readdirSync} from "node:fs";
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
