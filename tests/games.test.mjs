import test from "node:test";
import assert from "node:assert/strict";
import { plan } from "../city/plan.ts";
import { Game,idle } from "../city/game.ts";
import { Games } from "../city/games.ts";

const city=plan([]),dt=1/60;
const make=()=>{const g=new Game(city),p=new Games(g);g.time=5;p.time=9;return {g,p,run(s,f=()=>idle){for(let i=0;i<s*60;i++){g.step(dt,{...idle,...f(i)});p.update(dt);g.events.length=0}}}};
const seat=(g,id,at)=>{const c=g.vehicle(id);g.enter(c);Object.assign(c,{vx:0,vz:0,vy:0,...at});return c};

test("driving into the pins bowls, pays and sets them up again",()=>{
  const {g,p,run}=make();seat(g,"comet",{x:96,z:-405,y:1.4,yaw:Math.PI});run(2.6,()=>({y:1}));assert.ok(p.score>=3,`only ${p.score} pins`);
  Object.assign(g.riding,{x:96,z:-405,y:1.4,vx:0,vz:0});run(12);assert.ok(g.cash>0);assert.equal(p.pins.filter(o=>g.gone.has(o)).length,0);
});
test("the strip times itself between the arches",()=>{
  const {g,p,run}=make();g.cars=g.cars.filter(c=>!c.driver);
  seat(g,"gold",{x:28,z:-505,y:1.4,yaw:0});run(1.6,()=>({y:1}));assert.equal(p.now,"flat");
  for(let i=0;i<60*40&&p.now;i++){const c=g.riding;run(1/60,()=>({y:1,sprint:true,x:Math.max(-1,Math.min(1,(c.x-28)*.05+c.yaw*2))}))}
  assert.ok(p.best.flat>5&&p.best.flat<30,`${p.best.flat}`);
});
test("a jet-ski run ends when you step off, and leaves the buoys standing",()=>{
  const {g,p,run}=make(),b=p.buoys[0],s=g.cars.find(c=>c.model==="jetski");seat(g,s.id,{x:b.x,z:b.z-20,y:0,yaw:0});run(3,()=>({y:1}));assert.equal(p.now,"buoy");
  g.leave();run(.2);assert.equal(p.now,"");assert.equal(p.buoys.filter(o=>g.gone.has(o)).length,0);
});
test("stepping into the ring starts a bout and stepping out ends it",()=>{
  const {g,p,run}=make();Object.assign(g.hero,{x:100,z:-182,y:1.4});run(.2);assert.equal(p.now,"box");assert.equal(p.foe.state,"fight");
  Object.assign(g.hero,{x:100,z:-150,state:"foot"});run(.2);assert.equal(p.now,"");
});
test("no side game starts, shows a number or pays while a job is running",()=>{
  const {g,p}=make(),busy=(s,f=()=>idle)=>{for(let i=0;i<s*60;i++){g.step(dt,{...idle,...f(i)});p.update(dt,true);assert.equal(p.now,"");assert.equal(p.text,"");assert.equal(p.cops.length,0);g.events.length=0}};
  seat(g,"gold",{x:28,z:-490,y:1.4,yaw:0});busy(3,()=>({y:1,sprint:true}));Object.assign(g.riding,{x:96,z:-405,y:1.4,vx:0,vz:0,yaw:Math.PI});busy(2.6,()=>({y:1}));
  p.heat=8;busy(.5);for(const r of p.rings){Object.assign(g.riding,{x:r.x,y:r.y,z:r.z});busy(.05)}
  g.leave();Object.assign(g.hero,{...city.spots.ring,y:1.4,state:"foot"});busy(1);assert.equal(g.cash,0);assert.deepEqual(p.best,{});
  p.show("9",9);p.now="flat";p.update(dt,true);assert.equal(p.text+p.now,"");
});
test("trouble brings the patrol, and outrunning it pays",()=>{
  const {g,p,run}=make();p.heat=6;run(.1);assert.ok(p.cops.length);for(const c of p.cops)Object.assign(c,{x:-300,z:560});for(let i=0;i<7;i++){run(1);for(const c of p.cops)Object.assign(c,{x:-300,z:560})}
  assert.equal(p.cops.length,0);assert.ok(g.cash>0);
});
