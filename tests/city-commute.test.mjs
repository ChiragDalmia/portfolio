import { test } from "node:test";
import assert from "node:assert/strict";
import { compile,records } from "./city-fixture.mjs";
import { lots } from "../tools/city/bake.ts";
import { Simulation } from "../city/sim.ts";
import { byId } from "../city/atlas.ts";
import { fresh } from "../city/profile.ts";
import { tile,distance,local } from "../city/spatial.ts";
import { neutral, start, move } from "../city/motion.ts";
import { pilot } from "../city/pilot.ts";
import { directions,nextTurn } from "../city/route.ts";
import { begin,respond } from "../city/jobs.ts";
import { cabTrip,nextStation,ticket,onLine,ridePosition } from "../city/transit.ts";
import { Presentation,Quality } from "../city/time.ts";
import { phase,walkingPoint } from "../city/lanes.ts";

const world=compile(),a=world.atlas,grid=lots(world,records);
const find=id=>byId(a,id);
const dest=find("paddock-bay");
function run(mobile=true){
  const sim=new Simulation(a,fresh("test",a.seed),{ready:()=>true,solids:p=>grid.cells[tile(p.x,p.z)].bounds},find(a.spawn));
  sim.traffic.mobile=mobile;
  return sim;
}
const route=s=>directions(a,{from:s.at,to:dest,avoid:s.blocked,mode:"car"});

test("both traffic densities can drive the signed diversion, park, and take the 510 home",t=>{
  for(const mobile of [true,false]){
    const s=run(mobile);
    begin(s,find("first-commute"));
    s.goto(find("ride-hatch"));
    assert.ok(s.mount(find("ride-hatch")));
    const r=route(s);
    assert.ok(r.streets.includes("Paddock diversion"));
    assert.ok(!r.streets.includes("Race Road"));
    assert.equal(nextTurn(r,s.at).turn,"Right");
    s.pilot=pilot(s,r);
    const visited=new Set();
    for(let i=0;i<60*205&&s.pilot;i++){
      const p={x:s.at.x,z:s.at.z};
      s.tick(neutral());
      assert.ok(distance(p,s.at)<.42);
      assert.ok(s.traffic.vehicles.length<=(mobile?12:24));
      assert.ok(s.traffic.people.length<=(mobile?18:40));
      visited.add(tile(s.at.x,s.at.z));
    }
    t.diagnostic(visited.size+" cells in "+s.elapsed.toFixed(2)+" s");
    assert.ok(visited.size>=7);
    assert.ok(distance(s.at,dest)<2);
    for(let i=0;i<51;i++)s.tick(neutral());
    assert.equal(s.profile.job.stage,2);
    assert.ok(s.dismount());
    assert.equal(s.mission.model,"hatch");
    assert.equal(s.mission.origin,"ride-hatch");
    assert.ok(distance(s.mission,dest)<2);
    s.goto(find("circuit-bay"));
    assert.equal(respond(s),"");
    s.goto(find("stop-bay"));
    s.board(s.line,find("stop-bay"),find("stop-quay"));
    for(let i=0;i<60*69&&!s.events.some(e=>e.type==="place");i++)s.tick(neutral());
    assert.equal(s.profile.job.stage,4);
    const arrival=s.events.find(e=>e.type==="place");
    assert.equal(arrival.id,"stop-quay");
    s.goto(find(arrival.id));s.tick(neutral());
    assert.ok(s.profile.outcomes.includes("first-commute"));
    assert.equal(s.profile.anchor.id,"stop-quay");
  }
});

test("a reversing vehicle can recross a seam and slows before an unavailable block",()=>{
  const s=run();
  const car=start({x:-89.1,z:254},s.ground.land,Math.PI,"hatch");
  for(let i=0;i<135;i++)move(car,{...neutral(),forward:-1},s.ground);
  assert.ok(car.z>259);
  for(let i=0;i<220;i++)move(car,{...neutral(),forward:1},s.ground);
  assert.ok(car.z<255);
  s.reset(start({x:-102,z:269},s.ground.land,-Math.PI/2,"hatch"));
  s.ground.ready=p=>p.x> -128;s.failed=p=>p.x<= -128;
  for(let i=0;i<420;i++)s.tick({...neutral(),forward:1});
  assert.ok(s.at.x> -126&&s.at.x< -121);
  assert.equal(s.at.speed,0);
  assert.ok(s.events.some(e=>e.type==="repair"));
  assert.equal(s.gate.id,"closure");
  s.ground.ready=()=>true;
  for(let i=0;i<125;i++)s.tick({...neutral(),forward:1});
  assert.ok(s.at.x< -129);
});

test("taxi takes the open road, waits with traffic and reaches the curb",()=>{
  const s=run();
  for(let i=0;i<133;i++)s.tick(neutral());
  const from=find("ride-hatch");
  s.goto(from);
  const trip=cabTrip(a,route(s),from,dest);
  assert.ok(s.traffic.meetCab(trip));
  s.takeSeat(trip);
  for(let i=0;i<60*231&&trip.elapsed<trip.duration;i++)s.tick(neutral());
  assert.ok(distance(s.at,dest)<10);assert.ok(trip.elapsed>=trip.duration);
  assert.ok(s.events.some(e=>e.type==="place"&&e.id===dest.id));
});

test("a pedestrian in front of a stopped car walks clear and lets it go",()=>{
  const s=run();
  for(let i=0;i<120;i++)s.tick(neutral());
  const car=s.traffic.vehicles[0],person=s.traffic.people[0],{lanes,walks}=s.traffic.graph;
  s.traffic.vehicles=[car];s.traffic.people=[person];
  // A lane and the foot crossing that cuts across it.
  const [lane,path,t]=lanes.filter(l=>l.length>20).flatMap(l=>walks.filter(w=>w.crossing===l.to).flatMap(w=>[.2,.3,.7,.8].map(t=>[l,w,t])))
    .find(([l,w,t])=>{const q=local(walkingPoint(w,t),{...l.b,yaw:l.yaw});return Math.abs(q.x)<.6&&q.z<-1&&q.z>-14});
  const spot=walkingPoint(path,t),along=lane.length+local(spot,{...lane.b,yaw:lane.yaw}).z;
  s.traffic.seed=()=>{};
  s.reset(start(lane.a,s.ground.land));
  s.at.x+=30;
  for(const gap of [-2,-1,0,1,2])for(const dir of [1,-1]){
    Object.assign(car,{lane,next:s.traffic.choose(lane),turn:undefined,s:along-gap,speed:0,waiting:0});
    Object.assign(person,{...spot,path,t,dir,side:0,speed:0,pause:0});
    let moved=0;
    for(let i=0;i<60*70;i++){const p={x:car.x,z:car.z};s.traffic.tick(Object.assign(s,{ticks:s.ticks+1,elapsed:s.elapsed+1/60}));moved+=distance(p,car)}
    assert.ok(moved>20,gap+" m ahead, facing "+dir);
  }
});

test("traffic-light phases, missed turns, stops, bridge and lower street remain independent",()=>{
  const s=run(),j=s.traffic.graph.lights.find(j=>j.crossing);
  assert.equal(phase(j,0,true),"walk");assert.equal(phase(j,0,false),"vertical");
  s.goto(find("ride-hatch"));
  const expected=route(s);
  const missed={x:-161,z:249};
  assert.ok(nextTurn(expected,missed).off>12);
  const again=directions(a,{from:missed,to:dest,mode:"car",avoid:s.blocked});
  assert.equal(nextTurn(again,missed).off,0);assert.ok(again.total>700);
  for(const service of s.services){
    const stops=service.line.stops.map(find);
    for(let i=0;i<stops.length;i++){
      for(let j=0;j<stops.length;j++)if(i!==j){
        const trip=ticket(service,stops[i],stops[j]);
        assert.ok(trip.duration>2&&trip.duration<service.period);
        assert.ok(nextStation(trip).stop);
        trip.elapsed=trip.duration;
        assert.ok(distance(onLine(service,ridePosition(trip),trip.direction,2),stops[j])<24);
      }
    }
  }
  for(let i=0;i<=10;i++){
    const x=-722+.12*i,z=-93+i;
    const a=s.ground.land.sample(x,z,1.1,0),b=s.ground.land.sample(x,z,9,1);
    assert.equal(a.road,"over");
    assert.equal(b.road,"track-bay");
    assert.ok(b.y-a.y>4);
  }
});

test("the 30 and 60 Hz caps hold on faster displays without spurious quality drops",()=>{
  for(const target of [30,60])for(const refresh of [60,90,120,144,165]){
    const q=new Quality(target),cadence=new Presentation();
    let last=0,frames=0;
    for(let i=0;i<refresh*35;i++){
      const now=1000*i/refresh;
      if(!cadence.due(now,target))continue;
      if(frames)q.observe(now-last,4);
      frames++;last=now;
    }
    assert.ok(Math.abs(frames-35*target)<2,target+" at "+refresh+" Hz");
    assert.equal(q.level,0,target+" at "+refresh+" Hz");
  }
});
