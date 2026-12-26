import test from "node:test";
import assert from "node:assert/strict";
import { mission } from "../../city/reels/drive.ts";
import { Double } from "../../city/reels/double.ts";
import { specs } from "../../city/ride.ts";
import { open,through } from "./run.mjs";

const clamp=n=>Math.max(-1,Math.min(1,n)),sheets=["Cut!","Reset, please","Nearly","Once more","Again, please"];
// Follows the light until the story is past `step`, and starts again as often as the director likes.
const to=(h,step)=>{for(let i=0;i<8;i++){h.b.until(()=>h.town.menu||h.story.step>step||h.story.film,undefined,{near:.5,seconds:170});if(!h.town.menu)return;h.retry()}throw new Error("eight takes at step "+h.story.step)};
// Straight at the gap with the foot down. `off` is how far from the middle he is aiming.
const run1=(h,off=0)=>h.b.step({y:1,sprint:true,x:clamp((h.game.hero.z-287.4-off)*.12+(h.game.hero.yaw-Math.PI/2)*2.4)}),run=(h,off=0)=>{while(h.story.step===6&&!h.town.menu)run1(h,off)};
// Foot down, thumbs instead of hands: the wheel is late, coarse and a bit of a guess.
const novice=(h,seed)=>{let r=seed*7919,noise=0,back=0,stuck=0;const lag=[],rnd=()=>(r=(r*16807)%2147483647)/2147483647;return ()=>{const {hero,tick}=h.game,x=h.b.steer(h.town.goal,{near:.5}).x??0;if(tick%14===0)noise=(rnd()-.5)*1.1;lag.push(x);const w=(lag.length>14?lag.shift():0)+noise*.5,turn=Math.abs(w)>.25?Math.sign(w):0;stuck=Math.hypot(hero.vx,hero.vz)<2?stuck+1/60:0;if(stuck>1.3){back=1.1;stuck=0}if(back>0){back-=1/60;h.b.step({y:-1,x:-turn})}else h.b.step({y:1,x:turn*.8,sprint:!turn})}};
const play=h=>{h.film();for(const step of [1,2,3,4])to(h,step);h.film();run(h);h.film()};
// Anybody knocked over by the car he was driving.
const struck=h=>{const list=[];h.b.watch.push(()=>{for(const e of h.game.events)if(e.kind==="hit"&&h.game.riding&&Math.hypot(e.x-h.game.hero.x,e.z-h.game.hero.z)<3.4)list.push(e)});return list};

test("drive is played from the motel to the end of the first reel, and hardly anybody is in the way",()=>{
  let list;const r=through("drive",h=>{list=struck(h);play(h)},{seconds:300,films:"watch"});assert.equal(r.retries,0);assert.ok(list.length<6,"knocked over "+list.length);assert.ok(r.time>110&&r.time<220,"took "+r.time);
  // Every line that is not a bark was said, in the order it was written.
  const said=r.lines.filter(id=>/^drive-(open|go|double|patrol|roof|jump|air|land)-/.test(id));
  assert.deepEqual(said.filter(id=>!id.startsWith("drive-patrol")),[...["open",9],...["go",3],...["double",4],...["roof",3],...["jump",4],...["air",2],...["land",5]].reduce((l,k,i,all)=>typeof k==="string"?[...l,...Array.from({length:all[i+1]},(_,j)=>"drive-"+k+"-"+(j+1))]:l,[]));
});
test("the opening is under 40 seconds, and hands over a car that is already where the camera expects it",()=>{
  const h=open("drive",{films:"watch"});h.film();assert.ok(h.game.time<40,"took "+h.game.time);const {hero}=h.game;assert.equal(hero.ride,"stunt");assert.ok(Math.hypot(hero.x+128,hero.z-337)<.1);assert.equal(h.game.vehicle("stunt").mate,"khan");
});
test("the star is seen arriving, takes the wrong door, and is in his seat before he says a word",()=>{
  const h=open("drive",{films:"watch"}),{story:s,game:g}=h,seen=[];
  while(s.film){const c=g.vehicle("stunt"),k=g.actor("khan");if(s.film.i===7&&!seen.includes("walk")&&Math.hypot(k.vx,k.vz)>1)seen.push("walk");if(s.film.i===9&&k.z<336&&!c?.mate&&!seen.includes("door"))seen.push("door");if(s.film.i===10&&!c.mate&&Math.abs(k.z-c.z)<.2&&!seen.includes("lap"))seen.push("lap");if(c?.mate==="khan"&&!seen.includes("seat"))seen.push("seat");if(s.line?.id==="drive-open-7"&&!seen.includes("word"))seen.push("word");h.b.step()}
  assert.deepEqual(seen,["walk","door","lap","seat","word"]);
  // Whoever skips while he is halfway across finds him in his seat, and his own size again.
  const r=open("drive",{films:"watch"});while(r.story.film.i<10||r.story.film.t<.6)r.b.step();r.skip();const k=r.game.actor("khan");assert.equal(r.game.vehicle("stunt").mate,"khan");assert.equal(k.size,undefined);assert.equal(k.clip,undefined);
});
test("the lamps of the film crew go home with the film, and somebody is at the wheel in every shot of the roof",()=>{
  const h=open("drive",{films:"watch"});h.film();assert.ok(!h.game.vehicle("gaffer"),"left on the harbour road");
  const r=open("drive",{take:4,limit:200});to(r,4);while(r.story.film){assert.equal(r.game.vehicle("stunt").driver,"hero","shot "+r.story.film.i);r.b.step()}assert.ok(!r.game.vehicle("gaffer"),"left on the roof");
  run(r);while(r.story.film)r.b.step();assert.ok(!r.game.vehicle("gaffer"),"left in the street");
});
test("the song plays through the jump, stops on the wheels, and comes back on the title",()=>{
  const h=open("drive",{take:6,limit:120}),cues=[];h.b.watch.push(()=>{for(const e of h.game.events)if(e.kind==="cue"&&["hit","hush","back"].includes(e.what))cues.push(e.what+(h.story.film?.i??""));if(h.story.film&&!h.story.film.done)assert.equal(h.story.song,"take")});
  run(h);while(h.story.film)h.b.step();assert.deepEqual(cues,["hit0","hush2","back8"]);
});
test("nobody walks through anybody in the first film, and he keeps his umbrella until he is in the car",()=>{
  const h=open("drive",{films:"watch"}),{story:s,game:g}=h;let least=9;
  while(s.film){const {i}=s.film,k=g.actor("khan");for(const id of ["guest1","guest2","grocer"]){const a=g.actor(id);if(a&&i<4)for(const o of [g.hero,g.actor("landlady")])if(o&&o.y<5)least=Math.min(least,Math.hypot(a.x-o.x,a.z-o.z))}if(i>7&&i<10)assert.ok(["umbrella","folded"].includes(k.hold),"empty handed in shot "+i);h.b.step()}
  assert.ok(least>1.2,"as close as "+least);
});
test("however he leaves the roof, once it counts the film flies him clear between the towers and down the middle of the street",()=>{
  let flown=0;
  for(const v of [20,31,60])for(const z of [283.6,287.4,291])for(const bend of [-.4,0,.4]){
    const h=open("drive",{take:6,limit:60}),{game:g,story:s}=h,c=g.vehicle("stunt"),bumps=[];h.b.step();
    const fast={x:-104.8,y:12.02,z,yaw:Math.PI/2+bend,vx:v,vy:0,vz:-v*Math.tan(bend)};Object.assign(c,fast);Object.assign(g.hero,fast);
    h.b.watch.push(()=>{if(s.step===7&&s.film)for(const e of g.events)if(e.kind==="crash"&&Math.hypot(e.x-g.hero.x,e.z-g.hero.z)<4)bumps.push(e)});
    for(let i=0;i<40&&s.step===6&&!h.town.menu;i++)h.b.step({y:1});if(s.step!==7)continue;
    flown++;const how=`${v} m/s from ${z}, ${bend} off`;
    while(s.film.i<4){if(s.film.i>=0&&s.film.i<3)assert.ok(Math.abs(g.hero.z-287.4)<.8,how+" is at "+g.hero.z);h.b.step()}
    assert.equal(bumps.length,0,how+" hit something at "+bumps[0]?.x+", "+bumps[0]?.z);assert.ok(g.hero.x>-8&&g.hero.x<12,how+" stopped at "+g.hero.x);h.film();assert.ok(h.log.won);
  }
  assert.ok(flown>=12,"only "+flown+" counted");
});
test("whoever reloads during a film does not play what he has won again",()=>{
  for(const [take,to_] of [[5,5],[7,7]]){const h=open("drive",{take,films:"watch",limit:200});assert.equal(h.story.step,to_);for(let i=0;i<60;i++)h.b.step();assert.equal(h.town.save().take,to_);const again=open("drive",{take:to_,save:JSON.parse(JSON.stringify(h.town.save())),films:"watch",limit:200});assert.ok(again.story.film,"no film at "+to_);if(take===7){again.film();assert.ok(again.log.won)}}
});
test("Khan finishes his sentence before the wheels leave the roof, and has another for whoever sits there",()=>{
  const h=open("drive",{take:4,limit:260});to(h,4);h.film();let end;while(h.story.step===6){if(h.story.line?.id==="drive-jump-4")end=h.story.line.until;run1(h)}assert.ok(end<=h.game.time+.05,"cut "+(end-h.game.time));
  assert.ok(!h.log.lines.includes("drive-jump-5"));const g=open("drive",{take:6,limit:60});g.b.wait(14);assert.ok(g.log.lines.includes("drive-jump-5"),g.log.lines.join());
});
test("whoever finds the scene late is told where to go",()=>{assert.equal(mission.call,"Go to the motel")});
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
test("a first timer makes the jump in three goes at the most, whichever way he wobbles",()=>{
  const goes=[];for(let seed=1;seed<=16;seed++){const h=open("drive",{take:6,limit:150}),go=novice(h,seed);while(h.story.step===6&&!h.log.won){if(h.town.menu)h.retry();else go()}goes.push(h.log.retries+1)}
  assert.ok(Math.max(...goes)<=3,"goes: "+goes);assert.ok(goes.filter(n=>n===1).length>=12,"goes: "+goes);
});
test("the big shove carries the car across a lane, and only whoever sits against the double's door loses to him",()=>{
  // Everybody follows the road. At the roadblock one lets go of the wheel and one goes round it.
  const chase=asleep=>{
    const h=open("drive",{take:2,limit:150}),duel=Double.prototype.step;let at,moved=0,most=0,gate=false;
    Double.prototype.step=function(c,dt){const big=this.big,did=duel.call(this,c,dt),{x,z,vx,vz}=h.game.hero;if(did==="hit"&&big)at={x,z,vx,vz,t:h.game.time};if(at&&h.game.time-at.t<.5)moved=Math.max(moved,Math.abs((x-at.x)*at.vz-(z-at.z)*at.vx)/Math.hypot(at.vx,at.vz));gate=this.mood==="gate";most=Math.max(most,this.boxed);return did};
    try{while(h.story.step===2&&!h.town.menu)h.b.step(asleep&&gate?{y:1}:h.b.steer(h.town.goal,{near:.5}))}finally{Double.prototype.step=duel}return {lost:!!h.town.menu,moved,most};
  };
  const fair=chase(false),sleepy=chase(true);assert.ok(!fair.lost,"a fair driver lost");assert.ok(fair.moved>3&&fair.moved<14,"moved "+fair.moved);assert.ok(sleepy.lost,"nobody lost, pinned for "+sleepy.most);
});
test("the scene waits for whoever goes off in something enormous, and he can come back to it",()=>{
  const heavy=Object.keys(specs).filter(k=>specs[k].kind==="car").sort((a,b)=>specs[b].mass-specs[a].mass)[0];
  const h=open("drive",{take:4,limit:260}),{x,z,yaw}=h.game.hero,big=h.game.car("big",heavy,x-14,z,yaw,"#445566");h.game.cars.push(big);h.b.off();h.b.wait(.4);h.b.board("big",{seconds:30});assert.equal(h.game.hero.ride,"big");assert.equal(h.town.todo,"Get back in the car");
  for(let i=0;i<240;i++)h.b.step({y:1,x:.3});assert.equal(h.story.step,4);h.b.off();h.b.board("stunt",{seconds:90});assert.equal(h.town.todo,"Up the ramp");to(h,4);h.film();run(h);h.film();assert.ok(h.log.won);
});
test("whoever quits in the middle comes back to the same scene, and can finish it",()=>{
  for(const take of [1,2,3,4,6]){
    const h=open("drive",{take,limit:200});for(let i=0;i<100;i++)h.b.step(h.b.steer(h.town.goal,{near:.5}));assert.equal(h.story.step,take);
    const kept=JSON.parse(JSON.stringify(h.town.save()));assert.equal(kept.take,take);const again=open("drive",{take:kept.take,save:kept,limit:260});assert.equal(again.story.step,take);assert.equal(again.game.hero.ride,"stunt");
    for(let i=take;i<5;i++)to(again,i);again.film();run(again);again.film();assert.ok(again.log.won,"after quitting at "+take);
  }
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
