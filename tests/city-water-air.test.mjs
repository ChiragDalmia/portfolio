import test from "node:test";
import assert from "node:assert/strict";
import {compile,records} from "./city-fixture.mjs";
import {lots} from "../tools/city/bake.ts";
import {Simulation} from "../city/sim.ts";
import {tile,distance,wrap} from "../city/spatial.ts";
import {fresh} from "../city/profile.ts";
import {move,neutral,start} from "../city/motion.ts";
import {begin,task,respond,tickJob,submitPhoto} from "../city/jobs.ts";
const world=compile(),a=world.atlas,grid=lots(world,records);
function visit(){
  return new Simulation(a,fresh("lake",510),{ready:()=>true,solids:p=>grid.cells[tile(p.x,p.z)].bounds});
}

test("a real takeoff run reaches 44 m/s and banks through a half turn above open water",t=>{
  const s=visit(),p=start({x:-900,z:705},s.ground.land,Math.PI/2,"plane");
  for(let i=0;i<900;i++)move(p,{...neutral(),forward:1,lift:1},s.ground);
  t.diagnostic("Speed "+p.speed);
  assert.ok(p.flying);assert.equal(p.speed,44);
  let turned=0;
  for(let i=0;i<610&&turned<Math.PI;i++){
    const before=p.yaw;
    move(p,{...neutral(),forward:1,right:-1},s.ground);
    turned+=wrap(p.yaw-before);
    assert.ok(p.y>70&&p.y<=154&&!p.collision);
  }
  assert.ok(turned>=Math.PI);assert.ok(Math.abs(p.roll)>.25);
  for(let i=0;i<1500&&p.y>.5;i++)move(p,{...neutral(),forward:1,lift:-1},s.ground);
  assert.ok(p.flying);
});
test("reverse never lifts, a fast approach bounces and a slow one settles",()=>{
  const s=visit();
  for(const speed of [-21,32,18]){
    const p=start({x:-500,z:600},s.ground.land,0,"plane");
    p.speed=speed;p.flying=speed>0;p.y=p.flying?.23:0;p.rise=p.flying?-3:0;
    move(p,{...neutral(),lift:speed<0?1:-1},s.ground);
    assert.equal(p.flying,speed===32,String(speed));
  }
});
test("each harbour job has a loan and accessible land staging for open-water objectives",()=>{
  const s=visit();
  for(const id of ["asha","island-paddle","express-wake","harbour-tow","flight-photo"]){
    const p=s.map.get(id);assert.ok(p,id);
    assert.ok(p.steps.some(x=>x.verb==="board"&&s.map.get(x.target)?.kind==="vehicle"));
    assert.ok(begin(s,p,true));
    while(task(s)){
      const j=task(s);s.goto(j.target);assert.notEqual(s.at.surface,"water",j.target.id);
      assert.ok(task(s).near,j.target.id);
      if(j.step.verb==="photo"){assert.ok(submitPhoto(s,j,2,1));continue}
      assert.equal(respond(s,j.step.answer),"",j.step.text);
    }
  }
});
test("mooring requires a stopped, grounded craft and a tow cannot be delivered without a boat",()=>{
  const s=visit(),job=s.map.get("harbour-tow");assert.ok(job);
  begin(s,job);s.mount(s.map.get("ride-tug"));tickJob(s,1/60,0);
  s.profile.job.stage=job.steps.length-1;
  const q=task(s).target;
  Object.assign(s.at,q.approach);
  assert.ok(respond(s));assert.ok(task(s));
  const plane=s.map.get("flight-photo");
  begin(s,plane);s.mount(s.map.get("ride-plane"));s.profile.job.stage=plane.steps.length-1;
  s.at.flying=true;s.at.y=35;
  for(let i=0;i<80;i++)tickJob(s,1/60,0);
  assert.ok(task(s));assert.ok(respond(s));
});
test("all watercraft sit on navigable water and have a safe exit beside their home pier",()=>{
  const s=visit();
  for(const id of ["kayak","launch","jetski","tug","plane"]){
    const p=s.map.get("ride-"+id);s.goto(p);assert.ok(s.mount(p));
    assert.equal(s.at.surface,"water");
    s.at.speed=5;assert.ok(!s.dismount());s.at.speed=0;
    assert.ok(s.dismount(),id);assert.notEqual(s.at.surface,"water");
    assert.ok(distance(p,s.at)<18);
  }
});
