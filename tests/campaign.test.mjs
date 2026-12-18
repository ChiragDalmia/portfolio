import { test } from "node:test";
import assert from "node:assert/strict";
import { read,write,pitKey,gpKey,tagged,tag,stamp } from "../app/explore/campaign.ts";
import { emptyCup,validCup } from "../app/explore/cup.ts";
import { rules,standingsFor } from "../app/explore/rules.ts";
import { validSeason } from "../app/explore/pit-wall/strategy.ts";
const season=[Array.from({length:6},(_,i)=>({tire:i?"Stay out":"Hard",pace:"Race"}))];
function memory(){
  const map=new Map();
  return {map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
}
const load=d=>read(d,pitKey,[[]],validSeason);

test("one set of calls retains both exact Pit Wall classifications",()=>{
  for(const [which,time,rank] of [["original",203.008,4],["traffic",207.05,3]]){
    const [result]=standingsFor(season,which);
    assert.equal(result.time,time);assert.equal(result.order.indexOf(0)+1,rank);
    const sim=rules(which);
    const history=sim.simulate(0,season[0]);
    assert.deepEqual(sim.nextLap(0,5,history[5],season[0][5]),history[6]);
  }
});
test("unmarked calls require an explicit selection, are backed up and cannot be silently reinterpreted",()=>{
  const d=memory(),text=JSON.stringify(season);d.setItem(pitKey,text);
  const pending=load(d);
  assert.equal(pending.choose,true);assert.equal(pending.rules,"original");
  assert.equal(write(d,pitKey,pending,[[]],validSeason),pending);assert.equal(d.getItem(pitKey),text);
  for(const rule of ["original","traffic"]){
    const before=load(d);
    const saved=write(d,pitKey,before,season,validSeason,rule,true);
    assert.equal(saved.rules,rule);assert.equal(load(d).choose,false);assert.equal(load(d).rules,rule);
  }
  assert.equal(JSON.parse(d.getItem(pitKey+":original")).raw,text);
  d.setItem(pitKey,JSON.stringify([season[0].slice(0,1)]));assert.equal(load(d).choose,true);
});
test("a torn rules pair recovers before or after the call write and rejects divergent tabs",()=>{
  for(const cut of [pitKey,tag(pitKey)]){
    const d=memory();
    const first=write(d,pitKey,load(d),[[]],validSeason,"traffic");
    const stale=load(d);
    const broken={...d,setItem(k,v){if(k===cut)throw Error("interrupted");d.setItem(k,v)}};
    const partial=write(broken,pitKey,first,season,validSeason);
    assert.equal(partial.unavailable,true);
    const recovered=load(d);
    assert.equal(recovered.choose,false);assert.equal(recovered.rules,"traffic");
    assert.deepEqual(recovered.value,cut===pitKey?[[]]:season);
    assert.equal(d.getItem(pitKey+":journal"),null);
    assert.equal(tagged(d.getItem(tag(pitKey)),d.getItem(pitKey)),"traffic");
    if(cut!==pitKey)assert.equal(write(d,pitKey,stale,[[]],validSeason).conflict,true);
  }
  assert.equal(tagged(stamp("one","original"),"two"),undefined);
});
test("a corrupt cup is untouched on open, and records, classifications and stale writes are checked",()=>{
  const d=memory(),load=()=>read(d,gpKey,emptyCup,validCup);
  d.setItem(gpKey,"{not valid");
  assert.ok(load().invalid);assert.equal(d.getItem(gpKey),"{not valid");
  const base=write(d,gpKey,load(),emptyCup,validCup,"traffic",true);
  const result={time:27,bestLap:27,order:[2,1,3,4,0,5]};
  const next={...emptyCup,records:[27],qualifying:result};
  assert.ok(validCup(next));
  assert.equal(validCup({...next,records:[Infinity]}),false);
  assert.equal(validCup({...next,qualifying:{...result,order:[0,0,2,3,4,5]}}),false);
  write(d,gpKey,base,next,validCup);
  assert.deepEqual(load().value,next);
  assert.ok(write(d,gpKey,base,emptyCup,validCup).conflict);
  assert.equal(JSON.parse(d.getItem(gpKey+":original")).raw,"{not valid");
});

test("all three circuit translations preserve samples, heights, metre scale, gates and a driving line",async t=>{
  const {buildCircuit}=await import("../app/explore/circuit.ts");
  const {atlas}=await import("./city-fixture.mjs");
  const {passenger}=await import("../app/explore/grand-prix/practice.ts");
  const {startRace,advance}=await import("../app/explore/grand-prix/drive.ts");
  let sum=0;
  for(const [i,[x,z]] of [[-720,-90],[-720,-570],[710,348]].entries()){
    const track=buildCircuit(i),road=atlas.roads.find(r=>r.circuit===i);
    const race=startRace(track);sum+=track.length;
    assert.equal(road.points.length,track.samples.length+1);
    for(const [j,p] of track.samples.entries()){
      assert.deepEqual(road.points[j],[p.x+x,p.z+z,p.y+road.height]);
    }
    assert.deepEqual(road.points.at(-1),road.points[0]);
    assert.equal(atlas.places.filter(p=>p.handler==="grand-prix"&&p.circuit===i).length,1);
    while(!race.cars[0].finish&&race.time<115){
      advance(race,passenger(race));
      assert.ok(Math.abs(race.cars[0].x)<10.1);
    }
    assert.ok(race.cars[0].finish);
    t.diagnostic(track.name+" · "+track.length.toFixed(2)+" m, demo "+race.cars[0].finish.toFixed(3)+" s");
  }
  assert.ok(Math.abs(sum-4015.9)<.13);
});
test("standalone completions reconcile into the trophy shelf exactly once",async()=>{
  const {fresh}=await import("../city/profile.ts");
  const {restoreTrophies}=await import("../app/explore/_city/trophies.ts");
  const d=memory(),p=fresh("world",1);
  const r={time:47,bestLap:23,order:[0,1,2,3,4,5]};
  write(d,gpKey,read(d,gpKey,emptyCup,validCup),{races:[r,r,r],records:[23,23,23],qualifying:null},validCup);
  assert.ok(await restoreTrophies(d,p));
  const snapshot=JSON.stringify(p);
  assert.equal(await restoreTrophies(d,p),false);
  assert.equal(JSON.stringify(p),snapshot);assert.equal(p.scores["cup:grand-prix"],1);
  assert.equal(p.unlocks.filter(k=>k==="trophy-grand-prix").length,1);
});
