import "../city/later.ts";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import test from "node:test";
import {build} from "esbuild";
import {how} from "../city/lane.ts";
import {plan} from "../city/plan.ts";
import {Town} from "../city/town.ts";

const load=async file=>{const o=await build({entryPoints:[new URL("../app/explore/_city/"+file,import.meta.url).pathname.replace(/^\/(\w:)/,"$1")],bundle:true,write:false,format:"cjs",platform:"node",logLevel:"error",external:["three","./wing","./panel","./gauges"]});const m={exports:{}};new Function("module","exports","require",o.outputFiles[0].text)(m,m.exports,createRequire(import.meta.url));return m.exports};
const heard={},listen=where=>(kind,f)=>{(heard[where+kind]??=[]).push(f)};
Object.assign(globalThis,{innerWidth:844,innerHeight:390,matchMedia:q=>({matches:true,addEventListener:listen(q.includes("orientation")?"turn:":"")}),addEventListener:listen(""),document:{addEventListener:listen(""),hidden:false}});
const {Controls}=await load("controls.ts"),{Guide}=await load("guide.ts"),{Hud}=await load("hud.ts"),T=await import("three");
const hands=()=>{
  for(const k in heard)delete heard[k];const seen=[],el={addEventListener:listen(""),focus(){},getBoundingClientRect:()=>({left:0,top:0,width:390,height:844})};
  const c=new Controls(el,{settings:()=>({look:1,invert:false,leftHand:false,keys:{},deadzone:.1}),live:()=>true,riding:()=>undefined,room:()=>undefined,offered:()=>false,view:()=>0,reading:()=>false,panel:()=>false,wake(){},look:(x,y)=>seen.push([x,y])});
  const say=(kind,id,x,y)=>{for(const f of heard["pointer"+kind])f({pointerType:"touch",pointerId:id,clientX:x,clientY:y,target:el,preventDefault(){}})};return {c,say,seen};
};
test("a thumb that stays down while the phone turns goes on walking, and the view does not jump",()=>{
  const {c,say,seen}=hands();say("down",1,80,700);say("move",1,80,640);say("down",2,300,500);say("move",2,280,500);assert.equal(c.sample().y,1);
  heard["turn:change"][0]();assert.ok(c.thumb.y<=390-84,"the ring is off the glass");seen.length=0;say("move",1,200,300);say("move",2,700,250);assert.equal(c.sample().y,1);assert.equal(c.sample().x,0);assert.ok(seen.every(([x,y])=>!x&&!y),"looked away");
  assert.ok(Math.hypot(c.thumb.x-200,c.thumb.y-300)<100,"the stick is somewhere else");say("move",1,252,360);assert.ok(c.sample().x>.9);say("up",1,252,360);assert.deepEqual([c.sample().x,c.sample().y,c.thumb],[0,0,undefined]);
});
test("a stick that was held as the page went away lets go",()=>{
  const {c,say}=hands();say("down",1,80,700);say("move",1,80,600);assert.ok(c.thumb);document.hidden=true;for(const f of heard.visibilitychange)f();document.hidden=false;assert.equal(c.thumb,undefined);assert.equal(c.sample().y,0);
});
test("the bowling hint speaks of what is in his hand",()=>{
  const say=(hand,left)=>Hud.prototype.words.call({hand,root:{dataset:{left:String(left)}},hop:{textContent:"Leave"},hit:{textContent:"Throw"},key:()=>"E"},how);
  assert.equal(say("touch",false),"Slide your left thumb to aim. Hold the Throw button for power, let go to throw.");assert.match(say("touch",true),/right thumb/);assert.equal(say("keys",false),"Left and right to aim. Hold E for power, let go to throw.");
});
test("no arrows lie in the air beside a plane, and the road still has them",()=>{
  const town=new Town(plan([])),g=town.game,h=g.hero,guide=new Guide({time:{value:0}}),to={x:28,z:200},eye=new T.PerspectiveCamera(),trail={path:[{x:28,z:0},{x:28,z:60},{x:200,z:60},to]};
  const shown=(id,at)=>{const c=g.vehicle(id);g.enter(c);Object.assign(c,at);Object.assign(h,at);guide.update(g,trail,false,to,false,eye);return guide.marks.visible?guide.marks.count:0};
  assert.ok(shown("gold",{x:28,y:1.4,z:-60})>10);assert.equal(shown("trainer-plane",{x:28,y:60,z:-60}),0);assert.ok(guide.flare.visible);
});
