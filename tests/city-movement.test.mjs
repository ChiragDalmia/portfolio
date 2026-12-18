import { test } from "node:test";
import assert from "node:assert/strict";
import { atlas,bounds,ground } from "./city-fixture.mjs";
import { byId } from "../city/atlas.ts";
import { angle,distance,sweep,wrap,onSolid } from "../city/spatial.ts";
import { blend,Clock,Quality } from "../city/time.ts";
import { exitPoint,move,neutral,start } from "../city/motion.ts";
import { Terrain } from "../city/terrain.ts";

test("60 Hz clock ignores hidden time, caps catch-up debt and interpolates across south",()=>{
  const clock=new Clock();
  let steps=0;
  for(let i=0;i<=30;i++)clock.run(1000*i/30,()=>steps++);
  assert.equal(steps,60);
  clock.run(6700,()=>steps++);
  assert.equal(steps,64);assert.ok(clock.dropped>0);
  clock.clear();clock.run(20_000,()=>steps++);
  assert.equal(steps,64);
  const a={x:0,y:0,z:0,yaw:3},b={x:8,y:1,z:3,yaw:-3};
  assert.equal(blend(a,b,.5).x,4);assert.ok(Math.abs(wrap(blend(a,b,.5).yaw))>3.14);
});
test("a stable cap does not trigger quality reductions, real overload and headroom do",()=>{
  for(const fps of [30,60]){
    const q=new Quality(fps);
    for(let i=0;i<fps*26;i++)q.observe(1000/fps,6);
    assert.equal(q.level,0);
    for(let i=0;i<fps*3;i++)q.observe(49,26);
    assert.ok(q.level>0);const lower=q.level;
    for(let i=0;i<fps*12;i++)q.observe(1000/fps,6);
    assert.ok(q.level>=lower);
    for(let i=0;i<fps*25;i++)q.observe(1000/fps,5);
    assert.ok(q.level<lower);
  }
});
test("arrival to Dispatch and Room 510 is step-free at walking pace, including the seam", t=>{
  const p=start(byId(atlas,"stop-quay").approach,ground.land);
  assert.equal(p.x,-24);assert.equal(p.z,280);
  assert.ok(bounds.every(b=>!onSolid(p,b,.36)));
  let total=0,first=0;
  for(const dest of [byId(atlas,"fleetview"),{x:0,z:286},byId(atlas,"quicture")]){
    while(distance(p,dest)>.09 && total<60*60){
      move(p,{...neutral(),view:angle(p,dest),forward:1},ground);
      assert.equal(p.collision,"");assert.equal(p.y,p.floor);total++;
    }
    assert.ok(distance(p,dest)<.1);
    if(dest.content==="fleetview")first=p.stride;
  }
  t.diagnostic((p.stride-first).toFixed(1)+" m between the doors, "+(total/60).toFixed(1)+" seconds walking from the stop");
  assert.ok(p.stride-first<=90);assert.ok(total/60<46);
});
test("bridge and underpass may overlap in plan with independent support",()=>{
  const a=ground.land.sample(-720,-90,1.1,0),b=ground.land.sample(-720,-90,8,1);
  assert.equal(a.road,"over");assert.equal(b.road,"track-bay");
  assert.ok(b.y-a.y>5);
});
test("swept collisions stop thin posts and allow wall sliding, exit probes test both doors",()=>{
  const wall={id:"wall",x:0,z:0,w:.05,d:25,base:0,h:3,yaw:0};
  assert.ok(sweep({x:-4,z:0},{x:5,z:0},wall,.4).t<.4);
  const g={...ground,land:new Terrain([]),solid:()=>[wall]};
  const p=start({x:-2,z:-2},g.land);
  for(let i=0;i<60;i++)move(p,{...neutral(),forward:1,right:-1,run:true},g);
  assert.ok(p.x<-.36);assert.ok(p.z>1);
  const car=start({x:-1.78,z:2},g.land,0,"hatch");
  assert.ok(exitPoint(car,g).x<car.x);
  assert.equal(exitPoint(car,{...g,ready:()=>false}),undefined);
});
test("an unavailable adjacent tile cannot be entered, including in reverse",()=>{
  const g={...ground,land:new Terrain([]),solid:()=>[],ready:p=>p.x<0};
  for(const dir of [1,-1]){
    const car=start({x:-1,z:0},g.land,dir*Math.PI/2,"hatch");
    for(let i=0;i<240;i++)move(car,{...neutral(),forward:dir},g);
    assert.ok(car.x<0);assert.equal(car.collision,"closure");
  }
});
