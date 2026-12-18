import test from "node:test";
import assert from "node:assert/strict";
import {atlas} from "./city-fixture.mjs";
import {Simulation,forecast,activeWeather} from "../city/sim.ts";
import {climates,fresh,verify} from "../city/profile.ts";
import {arrival} from "../city/time.ts";
import {neutral} from "../city/motion.ts";
import {onLine,scheduled} from "../city/transit.ts";
import {begin,task} from "../city/jobs.ts";

const make=()=>new Simulation(atlas,fresh("day",atlas.seed),{ready:()=>true,solids:()=>atlas.barriers});
const advance=(s,n)=>{for(let i=0;i<n;i++)s.tick(neutral())};
test("a full 86,400 tick day follows the seeded forecast and rolls over, with separate ridge snow",()=>{
  const s=make(),p=s.profile,expected=forecast(arrival,p.seed),seen=new Set(),fades=[];
  for(let i=0;i<86400;i++){
    const old=s.weather;
    s.tick(neutral());
    if(s.weather!==old){assert.ok(s.fade>=30&&s.fade<=60);fades.push([Math.round(s.time),s.weather])}
    if(i%60===1)assert.equal(s.weather,activeWeather(s.time,p.seed));
    seen.add(s.weather);
  }
  assert.equal(p.day,1);assert.equal(Math.round(p.clock),arrival);
  assert.deepEqual(fades.slice(0,5),expected.map(e=>[e.start,e.weather]));
  assert.deepEqual(seen,new Set(climates));assert.ok(s.traffic.people.length);
  s.clockFrozen=true;p.automatic=false;p.weather="rain";
  s.goto(s.map.get("stop-ridge"));advance(s,60);
  assert.equal(s.weather,"snow");assert.equal(p.weather,"rain");assert.equal(Math.round(p.clock),arrival);
  s.clearWeather();advance(s,1);assert.equal(s.ground.wet,0);
  const old=structuredClone(p);
  for(const name of ["engine","ui","ambience","music"])delete old.preferences[name];
  assert.equal(verify(old).preferences.engine,.64);
});
test("a parked car interrupts service, returning it resumes the schedule, without affecting the passenger destination",()=>{
  const s=make(),line=s.line;
  const v=line.visits[1];line.offset=v.leave+4;
  const t=scheduled(line,0);
  s.parked={...onLine(line,t.s+18,t.direction,2),origin:"ride-hatch",model:"hatch"};
  advance(s,120);
  assert.ok(s.traffic.trackBlock);assert.ok(line.hold>1);
  assert.ok(s.events.some(e=>e.type==="message"&&e.text.includes("parked")));
  s.returnVehicle();advance(s,91);
  assert.equal(s.parked,undefined);assert.equal(line.hold,0);
  assert.ok(s.tram.s>t.s+3);
});
test("scheduled vehicle stops require doors, bell and separate driving service",()=>{
  const s=make();
  begin(s,s.map.get("service-510"));s.mount(s.map.get("ride-tram"));advance(s,25);
  for(const id of ["stop-quay","stop-square","stop-market"]){
    assert.equal(task(s).target.id,id);
    const mark=s.line.visits.find(v=>v.at.id===id);
    s.at.along=mark.s;
    advance(s,50);
    assert.equal(task(s).target.id,id);
    assert.ok(s.stopService());advance(s,250);
  }
  assert.ok(s.profile.outcomes.includes("service-510"));assert.ok(s.profile.scores["shift-service-510"]);
  assert.ok(s.events.some(e=>e.type==="sound"&&e.cue==="bell"));assert.equal(s.ride,undefined);
});
test("every scheduled route stops in order and arrives without user input",()=>{
  const s=make();
  for(const service of s.services){
    const ids=service.line.stops;
    for(const reverse of [false,true]){
      const from=s.map.get(reverse?ids.at(-1):ids[0]),to=s.map.get(reverse?ids[0]:ids.at(-1));
      s.goto(from);s.board(service,from,to);s.events=[];
      advance(s,Math.ceil(s.ride.duration*60)+2);
      assert.ok(s.events.some(e=>e.type==="place"&&e.id===to.id),service.line.id);
      assert.equal(s.ride.to.id,to.id);
    }
  }
});
