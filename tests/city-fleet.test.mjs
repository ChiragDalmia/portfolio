import test from "node:test";
import assert from "node:assert/strict";
import {compile,records} from "./city-fixture.mjs";
import {lots} from "../tools/city/bake.ts";
import {Simulation} from "../city/sim.ts";
import {tile,distance} from "../city/spatial.ts";
import {fresh,verify} from "../city/profile.ts";
import {neutral,move} from "../city/motion.ts";
import {fleet,byId} from "../city/atlas.ts";
import {Clock} from "../city/time.ts";
import {accepts,findBay} from "../city/depot.ts";
import {begin,abandon,respond,tickJob,inBay} from "../city/jobs.ts";

const world=compile(),a=world.atlas,grid=lots(world,records);
const get=id=>byId(a,id);
const visit=()=>new Simulation(a,fresh("fleet",a.seed),{ready:()=>true,solids:p=>grid.cells[tile(p.x,p.z)].bounds},get(a.spawn));
const land=a.places.filter(p=>p.kind==="vehicle"&&!["water","air"].includes(fleet[p.prefab].family));

test("snow pickups require a marked bay, station or depot and all four corners loaded",()=>{
  assert.ok(accepts(get("trailhead"),"sled"));
  assert.ok(accepts(get("stop-summit"),"snowmobile"));
  for(const id of ["nia","radio","snow-turn","door-hackcanada","stop-quay"])assert.equal(accepts(get(id),"plough"),false,id);
  const sim=visit(),bay=get("stop-ridge");
  const q=findBay(sim,bay,"plough");
  assert.ok(q);
  sim.ground.ready=p=>distance(p,q)<.5;
  assert.equal(findBay(sim,bay,"plough"),undefined);
  sim.ground.ready=()=>true;
  sim.mission={...q,origin:"ride-bus",model:"bus"};
  assert.ok(distance(findBay(sim,bay,"plough"),q)>2);
});

test("return, reboard and abandonment preserve the other parking slot",()=>{
  const s=visit();
  s.goto(get("ride-wagon"));s.mount(get("ride-wagon"));s.leaveRide();
  const personal=s.parked;
  begin(s,get("first-commute"));
  s.goto(get("ride-hatch"));s.mount(get("ride-hatch"));s.dismount();
  assert.equal(s.parked,personal);
  assert.equal(s.mission.origin,"ride-hatch");
  s.mount(get("ride-hatch"));assert.equal(s.mission,undefined);
  s.dismount();s.returnVehicle("ride-hatch");
  assert.equal(s.parked,personal);assert.equal(s.mission,undefined);
  s.mount(get("ride-hatch"));s.dismount();abandon(s);
  assert.equal(s.parked,personal);assert.equal(s.mission,undefined);
});

test("stationary air time and a stationary blade cannot win a moving task",()=>{
  for(const [job,id] of [["trick-line","bmx"],["plough-shift","plough"]]){
    const s=visit();s.weather="snow";begin(s,get(job));s.mount(get("ride-"+id));tickJob(s,1/60,0);
    const target=get(get(job).steps[1].target);
    Object.assign(s.at,target.approach);
    s.at.y=s.at.floor=s.ground.land.sample(s.at.x,s.at.z).y;
    s.blade=true;
    if(id==="bmx")s.at.y+=.5;
    assert.ok(respond(s));tickJob(s,1/60,0);assert.equal(s.profile.job.stage,1);
    s.at.speed=3;tickJob(s,1/60,0);assert.equal(s.profile.job.stage,2);
  }
});

test("a van can park with a little clearance and a late brake cannot win a gate",()=>{
  const s=visit(),bay=get("van-bay");
  s.mount(get("ride-van"));
  Object.assign(s.at,{x:bay.x,z:bay.z+.35,yaw:0});
  assert.ok(inBay(s,bay));
  s.at.z+=1;assert.ok(!inBay(s,bay));
  s.leaveRide();
  const job=get("brake-point"),point=get(job.steps[1].target);
  begin(s,job);s.mount(get("ride-coupe"));tickJob(s,1/60,0);
  const y=s.ground.land.sample(point.x,point.z).y;
  Object.assign(s.at,{x:point.x-5.25,z:point.z,y,speed:18});
  s.previous={...s.at,x:point.x-5.5};
  tickJob(s,1/60,0);assert.equal(s.profile.job.stage,1);
  s.previous={...s.at};s.at.speed=10;
  tickJob(s,1/60,0);assert.equal(s.profile.job.stage,1);
  s.previous.x=point.x-5.4;
  tickJob(s,1/60,0);assert.equal(s.profile.job.stage,2);
});

test("all land depots, equal simulation ticks across refresh rates and fixed trace measurements",t=>{
  assert.equal(land.length,22);
  for(const p of land){
    const s=visit(),id=p.prefab,v=fleet[id];
    s.goto(p);
    if(id==="racer"){assert.equal(s.mount(p),false);continue}
    assert.ok(s.mount(p),id);
    s.profile.paints[id]="#113377";assert.equal(verify(s.profile).paints[id],"#113377");
    assert.ok(s.dismount(),id);assert.ok(s.mount(p),id);
    const trace=hz=>{
      const b={...s.at},clock=new Clock();let ticks=0;
      for(let i=0;i<=hz*2;i++)clock.run(i*1000/hz,()=>{
        move(b,{...neutral(),forward:1,right:ticks++>79?.5:0},s.ground);
      });
      assert.equal(ticks,120);return b;
    };
    const b=trace(60);assert.deepEqual(trace(30),b);assert.deepEqual(trace(120),b);
    if(id==="snowmobile")assert.ok(b.speed>8);
    assert.ok(b.stride>0&&Math.abs(b.speed)<=v.max,id);
    const before={...b};
    for(let i=0;i<600&&b.speed;i++)move(b,{...neutral(),brake:true},s.ground);
    assert.equal(b.speed,0,id);
    t.diagnostic(JSON.stringify({id,speed:before.speed,turn:before.yaw-s.at.yaw,brake:distance(before,b)}));
    s.at.speed=NaN;
    s.tick(neutral());assert.ok(Number.isFinite(s.at.speed)&&s.onFoot,id);
  }
});
