import test from "node:test";
import assert from "node:assert/strict";
import { mission } from "../../city/reels/drive.ts";
import { open,through } from "./run.mjs";

const clamp=n=>Math.max(-1,Math.min(1,n)),sheets=["Cut!","Reset, please","Nearly","Once more","Again, please"];
// Follows the light until the story is past `step`, and starts again as often as the director likes.
const to=(h,step)=>{for(let i=0;i<8;i++){h.b.until(()=>h.town.menu||h.story.step>step||h.story.film,undefined,{near:.5,seconds:170});if(!h.town.menu)return;h.retry()}throw new Error("eight takes at step "+h.story.step)};
// Straight at the gap with the foot down. `off` is how far from the middle he is aiming.
const run=(h,off=0)=>{while(h.story.step===6&&!h.town.menu)h.b.step({y:1,sprint:true,x:clamp((h.game.hero.z-287-off)*.12+(h.game.hero.yaw-Math.PI/2)*2.4)})};
const play=h=>{h.film();for(const step of [1,2,3,4])to(h,step);h.film();run(h);h.film()};
// Anybody knocked over by the car he was driving.
const struck=h=>{const list=[];h.b.watch.push(()=>{for(const e of h.game.events)if(e.kind==="hit"&&h.game.riding&&Math.hypot(e.x-h.game.hero.x,e.z-h.game.hero.z)<3.4)list.push(e)});return list};

test("drive is played from the motel to the end of the first reel, and hardly anybody is in the way",()=>{
  let list;const r=through("drive",h=>{list=struck(h);play(h)},{seconds:300,films:"watch"});assert.equal(r.retries,0);assert.ok(list.length<4,"knocked over "+list.length);assert.ok(r.time>110&&r.time<220,"took "+r.time);
  // Every line that is not a bark was said, in the order it was written.
  const said=r.lines.filter(id=>/^drive-(open|go|double|patrol|roof|jump|air|land)-/.test(id));
  assert.deepEqual(said.filter(id=>!id.startsWith("drive-patrol")),[...["open",9],...["go",3],...["double",4],...["roof",3],...["jump",4],...["air",2],...["land",5]].reduce((l,k,i,all)=>typeof k==="string"?[...l,...Array.from({length:all[i+1]},(_,j)=>"drive-"+k+"-"+(j+1))]:l,[]));
});
test("the opening is under 40 seconds, and hands over a car that is already where the camera expects it",()=>{
  const h=open("drive",{films:"watch"});h.film();assert.ok(h.game.time<40,"took "+h.game.time);const {hero}=h.game;assert.equal(hero.ride,"stunt");assert.ok(Math.hypot(hero.x+128,hero.z-337)<.1);assert.equal(h.game.vehicle("stunt").mate,"khan");
});
test("skipping a film leaves the same world as sitting through it",()=>{
  const look=films=>{const h=open("drive",{films});h.film();h.b.step();const g=h.game;return {sets:[...g.sets.keys()].sort(),extras:[...h.story.extras].sort(),air:h.story.air,cars:["stunt","double"].map(id=>{const c=g.vehicle(id);return [c.color,c.driver,c.mate,Math.round(c.x),Math.round(c.z)]}),step:h.story.step}};
  assert.deepEqual(look("skip"),look("watch"));
});
test("every mark builds the same scene from cold, and it can be finished from there",()=>{
  mission.steps.forEach((step,take)=>{
    if(!step.mark)return;const h=open("drive",{take,films:"skip",limit:200}),{hero}=h.game;assert.equal(h.story.step,take);assert.equal(hero.ride,"stunt");assert.ok(Math.hypot(hero.x-step.mark[0],hero.z-step.mark[1])<1.5,"mark "+take);assert.equal(h.game.vehicle("stunt").mate,"khan");
    for(let i=take;i<5;i++)to(h,i);h.film();run(h);h.film();assert.ok(h.log.won,"from take "+take);
  });
});
test("standing still beside the double loses the scene, kindly, and three times in three ways",()=>{
  const h=open("drive",{take:2,limit:400}),seen=[];
  for(let i=0;i<3;i++){for(let t=0;t<60*60&&!h.town.menu;t++)h.b.step();assert.ok(h.town.menu,"nobody said cut");assert.ok(sheets.includes(h.town.menu.title));seen.push(h.town.menu.text);h.retry()}
  assert.equal(new Set(seen).size,3);assert.equal(h.story.step,2);
});
test("jumping at a tower is another take on the roof within two seconds",()=>{
  const h=open("drive",{take:6,limit:120}),seen=[];
  for(const off of [-7,9,-9]){run(h,off);for(let t=0;t<600&&!h.town.menu;t++)h.b.step({y:1});assert.ok(h.town.menu,"off by "+off+" was fine, step "+h.story.step);seen.push(h.town.menu.text);const t=h.game.time;h.retry();assert.ok(h.game.time-t<2&&h.game.hero.y>11)}
  assert.equal(new Set(seen).size,3);run(h);h.film();assert.ok(h.log.won);
});
test("beside the ramp the light still stands in the mouth of it, not behind the wall",()=>{
  const h=open("drive",{take:4,limit:60}),c=h.game.vehicle("stunt"),at=(x,z,y)=>{h.game.put(c,x,z,Math.PI/2,y);c.driver="hero";Object.assign(h.game.hero,{x,z});h.b.step();return Math.round(h.town.goal.x)};
  assert.equal(at(-186,277),-197);assert.equal(at(-196,268.6),-160);
});
test("the patrol can be shaken off or stopped for, and the story goes on",()=>{
  const h=open("drive",{take:3,limit:200});for(let i=0;i<60*70&&h.story.step===3;i++)h.b.step({y:h.game.pace>1?-.4:0});
  assert.equal(h.story.step,4,"still "+h.town.todo);assert.ok(h.log.lines.includes("drive-sandy-2"),h.log.lines.join());assert.ok(!h.town.menu);
});
test("whoever walks away from the car is told where it is, and gets it back",()=>{
  const h=open("drive",{take:2,limit:300});for(let i=0;i<60;i++)h.b.step({y:1});h.b.off();h.b.wait(.5);assert.match(h.town.todo,/back in the car/);for(let i=0;i<8&&h.town.menu;i++)h.retry();
  const g=open("drive",{take:4,limit:300});g.b.off();g.b.wait(.5);g.b.board("stunt",{seconds:40});assert.equal(g.town.todo,"Up the ramp");
});
test("two minutes of nothing breaks nothing, and the world is left clean",()=>{
  const h=open("drive",{take:6,limit:400});h.b.wait(120);assert.equal(h.story.step,6);assert.ok(!h.town.menu);run(h);h.film();assert.ok(h.log.won);
  assert.equal(h.story.chasers.length,0);assert.equal(h.story.n.slow,undefined);h.b.wait(5);assert.ok(!h.game.vehicle("double")||Math.hypot(h.game.vehicle("double").x-h.game.hero.x,h.game.vehicle("double").z-h.game.hero.z)>40||!h.game.vehicle("double").driver);
});
