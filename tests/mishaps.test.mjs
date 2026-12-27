import "../city/later.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { plan } from "../city/plan.ts";
import { Town } from "../city/town.ts";
import { Bot } from "./bot.mjs";
import { gigs } from "../city/missions.ts";
import { Coach } from "../city/coach.ts";
import { idle } from "../city/game.ts";
import { finish } from "../city/games.ts";
import { sail } from "../city/trail.ts";
import { shore } from "../city/land.ts";

// Things a tester ran into. Each of these is played or measured the way it went wrong.
const city=plan([]),dt=1/60,gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const open=(save={})=>{const town=new Town(city,save),bot=new Bot(town);town.sky.next=1e9;return {town,bot,g:town.game,m:town.missions}};
const take=(id,save)=>{const o=open(save),mission=gigs.find(m=>m.id===id);o.m.start(mission);return {...o,mission}};
const seat=(g,id,at={})=>{const c=g.vehicle(id);g.enter(c);g.hero.board=undefined;Object.assign(c,{vx:0,vz:0,vy:0,spin:0,...at});return c};

test("nothing solid stands on the straight way between any two buoys, or out of the marina to the first",()=>{
  const {g}=open(),b=city.props.filter(p=>p.kind==="buoy"),clear=(p,q)=>{const d=gap(p,q);for(let s=0;s<=d;s+=.5){const x=p.x+(q.x-p.x)*s/d,z=p.z+(q.z-p.z)*s/d;assert.ok(shore(x,z)<-3,`land at ${x.toFixed()},${z.toFixed()}`);const h=g.world.hit(x,z,6,0,2.4,.2);assert.ok(!h,`${h?.block.kind} at ${x.toFixed()},${z.toFixed()}`)}};
  assert.equal(b.length,8);for(const p of b)for(const q of b)if(p!==q)clear(p,q);
  const boat=g.vehicle("boat"),first=b.toSorted((p,q)=>gap(p,boat)-gap(q,boat))[0],way=sail(boat,first);for(const [i,p] of way.entries())if(i)clear(way[i-1],p);
});
test("the buoy run says what really ended it",()=>{
  const start=()=>{const o=take("buoys");seat(o.g,"boat",{});const b=o.town.games.buoys[0];Object.assign(o.g.riding,{x:b.x-14,z:b.z,yaw:Math.PI/2,y:0});for(let i=0;i<600&&o.m.step===0;i++)o.bot.step({y:1});assert.equal(o.m.step,1);return o};
  const a=start();a.g.leave();a.bot.wait(.05);assert.ok(!a.m.now);assert.match(a.town.note.text,/left the boat/);
  const b=start();Object.assign(b.g.riding,{x:166,z:-266,yaw:0,vx:0,vz:20,spin:0});b.bot.wait(1);assert.match(b.town.note.text,/threw you/);
  const c=start();c.town.games.time=120.1;c.bot.wait(.05);assert.match(c.town.note.text,/Out of time\. \d of 8/);
});
// Behind the line of a race, engine on, until somebody says go.
const line=(id,car,at,save)=>{const o=take(id,save);o.g.actors=o.g.actors.filter(a=>o.g.named.has(a.id));o.g.cars=o.g.cars.filter(c=>c.driver!=="npc");seat(o.g,car,at);return o};
const kink={x:-404,z:-214,yaw:0,y:1.3},drive={x:24,z:-480,yaw:0,y:1.3};
test("the place in a race is where he really is, from the first moment to the flag",()=>{
  const {m,bot,g}=line("race","race-loan",kink);for(let i=0;i<600&&m.step===0;i++)bot.step();assert.equal(m.step,1,"nobody said go");bot.step();
  const ids=["duke-car","rival-a","rival-b"],h=g.hero,rel=id=>{const c=g.vehicle(id);return (c.x-h.x)*Math.sin(h.yaw)+(c.z-h.z)*Math.cos(h.yaw)};
  for(let i=0;i<90;i++){assert.ok(ids.every(id=>rel(id)>0));assert.equal(m.marker.place[0],4,`place ${m.marker.place[0]} with all three of them ahead`);bot.step()}
  for(const [i,id] of ids.entries())assert.ok(Math.abs(m.n["r"+i]-m.n.run-rel(id))<9,`${id} is ${rel(id).toFixed()} m ahead and counts as ${(m.n["r"+i]-m.n.run).toFixed()}`);
});
test("a rival behind something that will not move gets round it",()=>{
  for(const [id,model] of [["duke-car","bus"],["rival-a","bus"],["rival-b","van"]]){
    const {m,bot,g}=line("race","race-loan",kink);for(let i=0;i<600&&m.step===0;i++)bot.step();
    const c=g.vehicle(id),b=g.car("block",model,0,0,0,"#fff"),from={x:c.x,z:c.z};g.put(b,c.x+Math.sin(c.yaw)*9,c.z+Math.cos(c.yaw)*9,c.yaw+Math.PI/2);
    let t=0;for(;t<20&&gap(c,from)<40;t+=dt)bot.step();assert.ok(t<20,`${id} still stands behind the ${model}`);
  }
});
test("a race counts down in numbers, says so when he rolls early, and ends when he drives away",()=>{
  for(const [id,car,at] of [["race","race-loan",kink],["sprint","sprint-loan",drive]]){
    const {m,bot,g,town}=line(id,car,at),seen=[];for(let i=0;i<600&&m.step===0;i++){bot.step();const n=m.marker.count;if(n!==seen.at(-1))seen.push(n)}
    assert.deepEqual(seen.filter(n=>n!==undefined),[3,2,1,0],id);for(let i=0;i<80;i++)bot.step();assert.equal(m.marker?.count,undefined);
    const o=line(id,car,at);for(let i=0;i<60;i++)o.bot.step();assert.equal(o.m.marker.count,3);for(let i=0;i<200&&o.m.marker.count>0;i++)o.bot.step({y:1});assert.equal(o.m.marker.count,-1,id);assert.equal(o.m.step,0);o.bot.wait(.1);assert.match(o.m.line.text,/Too early/);
    const c=o.g.riding;Object.assign(c,{x:-200,z:-420,y:1.3,vx:0,vz:0});o.bot.wait(4);assert.equal(o.m.now,undefined,id+" is still waiting for him");assert.match(o.town.note.text,/You drove off/);
  }
});
test("after the far arch there is road enough to stop on",()=>{
  const road=city.tracks.find(t=>t.way.id==="strip").way.points[1][1];assert.ok(road-finish.z>180,`${road-finish.z} m`);
  const {m,bot,g}=line("sprint","sprint-loan",drive);for(let i=0;i<600&&m.step===0;i++)bot.step();const c=g.riding;Object.assign(c,{x:28,z:finish.z-30,vz:c&&60});bot.wait(.7);assert.ok(!m.now&&m.done.has("sprint"));
  for(let i=0;i<600&&Math.hypot(c.vx,c.vz)>1;i++)bot.step({y:-1});assert.ok(c.z<road-40,`it stopped at ${c.z.toFixed()}`);
});
test("while E offers something, no tip says that E also gets him out",()=>{
  const {m,bot,g,town}=line("sprint","sprint-loan",drive),coach=new Coach(new Set(["move","boost","run","drift"]));m.lose("Skeet got there first.");let tips=0;
  for(let i=0;i<60*30;i++){bot.step();const tip=coach.step(town,idle,dt,{touch:false,left:false,invert:false,unsaved:false});if(g.prompt)assert.ok(!tip?.key.includes("hop"),`"${tip?.text}" beside "${g.prompt.text}"`);if(tip?.text.startsWith("Get out"))tips++}
  assert.ok(tips,"the tip never comes at all");
});
