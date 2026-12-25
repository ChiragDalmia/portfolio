import test from "node:test";
import assert from "node:assert/strict";
import { mission } from "../../city/reels/wanted.ts";
import { open,through } from "./run.mjs";

const spots={shut:[-30.9,-465.2],rope:[-27.95,-465.3],back:[-27.6,-460.4],read:[-27,-463.2]},at=([x,z])=>({x,z}),walk={fast:false,seconds:30,near:.4};
// The form is a page, so here it is closed by hand after a while.
const write=({town,b},seconds=2)=>{assert.ok(town.letter,"the form did not open");for(let i=0;i<seconds*60;i++)b.step();assert.ok(town.letter);town.letter=false;b.step()};
export const play=(h,from=0)=>{
  const {story:s,b,film}=h,to=(text,where)=>b.press(text,where,walk),step=n=>{for(let i=0;i<60*70&&s.step<n&&!s.film;i++)b.step();if(s.step<n&&s.film)film()};
  const acts=[
    ()=>film(),
    ()=>{to("Lift the shutter",at(spots.shut));to("Lift it again",at(spots.shut));step(2)},
    ()=>{to("Pull the rope",at(spots.rope));to("Pull again",at(spots.rope));to("One more pull",at(spots.rope));step(3)},
    ()=>{b.until(()=>s.step>3,at(spots.back),walk)},
    ()=>film(),
    ()=>{for(const n of ["Talk to Skeet","Next: Moxie","Next: Pip","Next: Duke","Next: Nana","Next: Cap Ferro","Next: Invoice"])b.press(n,{x:-27.4,z:-459.6},walk);step(6)},
    ()=>{for(let i=0;i<60*30&&!s.n.out;i++)b.step();b.press("Talk to Khan",()=>s.who("khan"),walk);step(7)},
    ()=>film(),
    ()=>{to("Count the carts",{x:-28.9,z:-462.9});step(9)},
    ()=>film(),
    ()=>{to("Open the clapperboard",at(spots.read));step(11)},
    // The next picture holds still for as long as the form is open.
    ()=>{while(s.step===11){if(h.quick&&s.film.age>.6)b.step({act:true});b.step()}},
    ()=>{write(h);while(s.step===12)b.step()},
    ()=>film(),
  ];
  for(let i=from;i<acts.length;i++){assert.equal(s.step,i,"at step "+s.step+" instead of "+i);acts[i]();if(!s.done&&s.step===i)b.step()}
};
const everything=mission.steps.length;
test("the last morning plays from the shutter to the road, watched to the end",()=>{
  const r=through("wanted",h=>play(h),{seconds:240,films:"watch"}),lines=r.lines;console.log("watched",r.time.toFixed(0)+" s");
  assert.ok(r.time>110&&r.time<200,"it took "+r.time);assert.equal(r.retries,0);assert.equal(new Set(lines).size,lines.length,"a line was said twice");
  for(const id of ["open-1","open-2","sign-1",...[1,2,3,4,5,6,7,8,9].map(n=>"queue-"+n),"taxi-1","taxi-2","taxi-3",...[1,2,3,4].map(n=>"bill-"+n),"clap-1","clap-2","clap-3","drive-1","drive-2","drive-3"])assert.ok(lines.includes("wanted-"+id),id+" was not said");
  const s=r.town.story,g=r.town.game;assert.ok(s.done);assert.equal(g.hero.ride,"cab");assert.equal(g.riding.mate,"khan");for(const n of ["garage","shutter","sign","clapper","kerb"])assert.ok(g.sets.has(n),n);
});
test("skipping every film leaves the same morning",()=>{const r=through("wanted",h=>play({...h,quick:true}),{seconds:200});console.log("skipped",r.time.toFixed(0)+" s");assert.equal(r.town.game.hero.ride,"cab");assert.ok(r.town.story.done)});
for(const [i,step] of mission.steps.entries())if(step.mark&&i)test("it can start cold from step "+i,()=>{
  const h=open("wanted",{take:i,limit:220});assert.equal(h.story.step,i);assert.ok(Math.hypot(h.game.hero.x-step.mark[0],h.game.hero.z-step.mark[1])<1,"the mark is inside something");play(h,i);assert.ok(h.log.won)});
test("everybody finds their place, and nobody is left walking",()=>{
  const h=open("wanted",{take:6,limit:200}),{story:s,game:g,b}=h;for(let i=0;i<60*24;i++)b.step();
  for(const id of ["skeet","moxie","pip","duke","nana","ferro","invoice","khan"]){const a=g.actor(id);assert.ok(a.state==="still"||a.state==="chat",id+" is still on the way");assert.ok(!g.world.hit(a.x,a.z,.2,a.y+.05,1.5,.4),id+" stands in a wall")}
  const c=g.vehicle("cab");assert.ok(Math.hypot(c.x+24.2,c.z+461.3)<.4,"the taxi stopped at "+c.x+", "+c.z);assert.ok(!s.failed);
});
test("the taxi waits for whoever is in the road",()=>{
  const h=open("wanted",{take:6,limit:200}),{story:s,game:g,b}=h;b.until(()=>s.n.out||Math.hypot(g.hero.x+24.7,g.hero.z+456)<1,{x:-24.7,z:-456},walk);for(let i=0;i<60*14;i++)b.step();
  const c=g.vehicle("cab");assert.ok(!s.n.out,"it drove through him");assert.ok(Math.hypot(c.x-g.hero.x,c.z-g.hero.z)>2.2,"it touched him");b.until(()=>s.n.out,{x:-29,z:-459},walk);assert.ok(s.n.out);
});
test("whoever wanders off is asked to come back, and nothing is lost",()=>{
  const h=open("wanted",{take:5,limit:300}),{b,log,story:s}=h;b.until(()=>h.game.hero.z>-415,{x:0,z:-412},{fast:true,seconds:60});for(let i=0;i<60*50;i++)b.step();
  const asked=log.lines.filter(l=>l.startsWith("wanted-wait"));assert.ok(asked.length>1&&asked.length<4,asked.join());assert.ok(!s.failed);assert.equal(s.step,5);play(h,5);assert.ok(log.won);
});
test("the words of the last scene are all used, and none of them is long",()=>{assert.equal(everything,14);for(const step of mission.steps)if(typeof step.todo==="string")assert.ok(step.todo.length<34,step.todo)});
