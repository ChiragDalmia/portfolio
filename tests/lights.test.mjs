import "../city/later.ts";
import assert from "node:assert/strict";
import test from "node:test";
import {Game,idle} from "../city/game.ts";
import {phase} from "../city/land.ts";
import {plan} from "../city/plan.ts";
import {specs} from "../city/ride.ts";

const city=plan([]),dt=1/60;
const watch=(x,z,seconds,setup,each)=>{const g=new Game(city),h=g.hero;Object.assign(h,{x,z,y:g.world.floor(x,z,4)});setup?.(g);for(let i=0;i<seconds*60;i++){g.events.length=0;g.step(dt,{...idle,view:Math.sin(i/400)*3});if(i>600)each(g,i)}return g};
test("cars stop for a red light, and people cross while they stand there",()=>{
  let through=0,red=0,over=new Set(),bold=0;
  for(const [x,z] of [[42,-286],[59,-101],[-61,-101]]){const was=new Map();watch(x,z,110,undefined,g=>{
    for(const a of g.actors)if(a.cross?.on&&!over.has(a.id)){over.add(a.id);if(phase(g.time,a.cross.walk.axis))bold++}
    for(const [i,s] of city.signals.entries()){if(Math.hypot(s.x-x,s.z-z)>70)continue;const fx=Math.sin(s.yaw),fz=Math.cos(s.yaw);for(const c of g.cars){if(c.driver!=="npc"||Math.hypot(c.x-s.x,c.z-s.z)>30)continue;const f=(c.x-s.x)*fx+(c.z-s.z)*fz,l=(c.x-s.x)*Math.cos(s.yaw)-(c.z-s.z)*Math.sin(s.yaw),k=i+c.id,o=was.get(k);was.set(k,f);if(o>=0&&f<0&&o<3&&l<0&&l>-18&&c.vx*-fx+c.vz*-fz>4){through++;if(phase(g.time,s.axis)===0)red++}}}
  })}
  assert.ok(through>60,"only "+through+" cars came by");assert.ok(red<=through*.05,`${red} of ${through} ran a red light`);assert.ok(over.size>5,over.size+" people crossed");assert.equal(bold,0,"somebody walked out in front of the traffic");
});
test("nobody drives into a bus that stands across the road",()=>{
  let least=9;watch(42,-350,70,g=>{const c=g.car("block","bus",28,-365,Math.PI/2,"#ffffff",g.world.floor(28,-365,4));c.keep=true},g=>{
    const p=g.vehicle("block");for(const q of g.cars)if(q!==p&&q.driver==="npc"&&Math.hypot(q.x-p.x,q.z-p.z)<14)for(const u of specs.bus.spots)for(const v of specs[q.model].spots)least=Math.min(least,Math.hypot(p.x+Math.sin(p.yaw)*u-q.x-Math.sin(q.yaw)*v,p.z+Math.cos(p.yaw)*u-q.z-Math.cos(q.yaw)*v)-specs.bus.r-specs[q.model].r);
  });assert.ok(least>-.35,"a car is "+(-least).toFixed(2)+" m inside it");
});
test("the first driver at a road he has blocked loses patience and goes round",()=>{
  const x=28,z=205,still=new Map();let me,worst=0;watch(x,z-2.5,90,g=>{me=g.cars.find(c=>c.model==="coupe");g.put(me,x,z,Math.PI/2);g.step(dt,idle);g.enter(me)},g=>{
    Object.assign(me,{x,z,vx:0,vz:0});for(const c of g.cars)if(c!==me&&c.driver==="npc"&&Math.hypot(c.x-x,c.z-z)<12){const s=Math.hypot(c.vx,c.vz)<.4?(still.get(c.id)??0)+dt:0;still.set(c.id,s);worst=Math.max(worst,s)}
  });assert.ok(still.size>4&&worst<30,"somebody stood there for "+worst.toFixed(0)+" s, of "+still.size);
});
test("nobody walks into the car he sits in",()=>{
  const g=new Game(city),me=g.cars.find(c=>c.model==="coupe"),a=g.actors.find(a=>a.state==="stroll"&&!a.fixed);g.put(me,59.5,200.5,-1.57);Object.assign(g.hero,{x:59.5,z:197.5,y:g.world.floor(59.5,197.5,4)});g.step(1/60,idle);g.enter(me);for(let i=0;i<120;i++)g.step(1/60,idle);
  let least=9;for(const [x,z] of [[59.5,206],[65,200.5],[53,200]])for(let i=0;i<240;i++){if(!i)Object.assign(a,{x,z,y:g.world.floor(x,z,4),vx:0,vz:0,state:"stroll",cross:undefined,daze:0,rest:0});a.goal={x:119-x,z:401-z};g.step(1/60,idle);least=Math.min(least,g.gap(me,a))}
  assert.ok(g.riding===me&&least>.1,"somebody stands "+(-least).toFixed(2)+" m inside it");
});
