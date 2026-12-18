import test from "node:test";
import assert from "node:assert/strict";
import {neutral} from "../city/motion.ts";
import {angle,tile} from "../city/spatial.ts";
import {lots} from "../tools/city/bake.ts";
import {atlas,compile,records} from "./city-fixture.mjs";
import {begin,respond,task,retry,submitPhoto} from "../city/jobs.ts";
import {fresh,verify} from "../city/profile.ts";
import {Simulation} from "../city/sim.ts";
import {schedule} from "../city/encounters.ts";
import {byId} from "../city/atlas.ts";

test("Afterglow earns gold on foot and a tour cannot replace the time",t=>{
 const grid=lots(compile(),records);
 const s=new Simulation(atlas,fresh("evening",atlas.seed),{ready:()=>true,solids:p=>grid.cells[tile(p.x,p.z)].bounds});
 const owner=byId(atlas,"afterglow");
 s.goto(owner);schedule(s,owner);assert.ok(begin(s,owner));
 const gates=new Set();
 for(let i=0;i<owner.gold*60&&task(s);i++){
   const goal=task(s).target;
   gates.add(goal.id);
   const yaw=angle(s.at,goal.approach)-s.camera;
   s.tick({...neutral(),forward:Math.cos(yaw),right:-Math.sin(yaw),run:true});
 }
 assert.deepEqual([...gates],owner.steps.map(step=>step.target));
 assert.equal(s.profile.medals[owner.id],3);
 const best=s.profile.scores[owner.id];
 t.diagnostic("Afterglow sprint through all four arches to the wheel in "+best.toFixed(2)+" s");
 s.profile=verify(s.profile);
 assert.ok(begin(s,owner,true));
 for(const step of owner.steps){s.goto(byId(atlas,step.target));assert.equal(respond(s),"")}
 assert.equal(s.profile.medals[owner.id],3);assert.equal(s.profile.scores[owner.id],best);
});

test("every district has a separate route, diversion, viewpoint and four named transfers",()=>{
 for(const d of atlas.regions){
  const local=atlas.places.filter(p=>p.area===d.id);
  for(const kind of ["route","diversion","lookout"])assert.equal(local.filter(p=>p.prefab===kind).length,1,d.id+" "+kind);
  const tickets=local.filter(p=>p.kind==="ticket");
  assert.deepEqual(tickets.flatMap(t=>t.tags).sort(),["scenic","shortcut","stop","street"]);
  for(const t of tickets)assert.ok(t.hint&&t.name);
  const route=local.find(p=>p.prefab==="route");
  assert.ok(route.gold>0&&route.gold<route.silver);
 }
});
test("touring through district tasks uses the real choices, retains items and never improves a competitive time",()=>{
 const s=new Simulation(atlas,fresh("district",510),{ready:()=>true,solids:()=>atlas.barriers});
 const activities=atlas.places.filter(p=>["route","diversion"].includes(p.prefab));
 assert.equal(activities.length,24);
 for(const p of activities){
  s.goto(p);schedule(s,p);assert.ok(begin(s,p,true),p.id);
  for(const [i,step] of p.steps.entries()){
   assert.equal(task(s).state.stage,i);
   const target=byId(atlas,step.target);
   s.goto(target);assert.ok(task(s).near,p.id+" "+target.id);
   if(step.options){
    assert.ok(respond(s,(step.answer+1)%step.options.length));assert.equal(task(s).state.stage,i);
    retry(s);
   }
   s.profile=verify(s.profile);
   if(step.verb==="photo"){
    const dir=p.id==="pier-postcard"?3:0;
    assert.equal(submitPhoto(s,task(s),1,1),false);
    if(["bridge-frame","two-in-frame"].includes(p.id)){
      assert.equal(submitPhoto(s,task(s),dir,2.5),false);
      const points=[.2,.4,.5,.7].map(x=>({x,y:.5,z:.9}));
      points[3].z=1.2;
      assert.equal(submitPhoto(s,task(s),dir,1,{points,x:.5,y:.5,border:1}),false);
      points[3].z=.9;points[3].y=.94;
      assert.equal(submitPhoto(s,task(s),dir,1,{points,x:.5,y:.5,border:1}),false);
      assert.ok(submitPhoto(s,task(s),dir,1,{points,x:.5,y:.5,border:0}));continue;
    }
    assert.ok(submitPhoto(s,task(s),dir,1));continue;
   }
   assert.equal(respond(s,step.answer),"",p.id+" "+step.text);
  }
  {
   assert.ok(s.profile.outcomes.includes(p.id));assert.equal(s.profile.scores[p.id],undefined);
   if(p.prefab==="route")assert.equal(s.profile.medals[p.id],1);
  }
 }
});
