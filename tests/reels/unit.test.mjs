// "Second Unit", played with the buttons a visitor has: five posters, one class, a driving lesson and a film.
import test from "node:test";
import assert from "node:assert/strict";
import { open,through } from "./run.mjs";

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),said=(l,id)=>l.filter(n=>n===id).length;
const order=["Sign everybody up","Check who they are","Show them how","Call the register","Test them","Hand out the passes"];
// Sits through one film, or presses past it. The class is a film with questions in it, so it is not waited for here.
const film=(h,watch)=>{const {b,story:s}=h,at=s.step;while(s.step===at&&s.film&&!h.town.menu){if(watch||s.film.age<=.6)b.step();else{b.step({act:true});b.step()}}};
// Round the boards. `top` is how fast he dares, `stop` is whether he pulls over for the patrol.
export function posters(h,{fast=true,stop=false}={}){
  const {b,story:s,game:g,town}=h;let n=0,held=false;
  while(s.step===3&&!town.menu&&n++<60*300){
    if(stop&&town.games.cops.length){b.step({y:Math.hypot(g.hero.vx,g.hero.vz)>.5?-1:0});continue}
    if(g.prompt?.text==="Slap one up"){held=!held;b.step({act:held});continue}held=false;
    const to=s.goal;b.step(to?b.steer({...to,stop:true},{fast,near:3}):{});
  }
}
// The class, in the order given.
export function class_(h,list=order,how={}){
  const {b,town,story:s}=h;let n=0;const l=[...list];
  while(s.step===5&&!s.failed&&n++<60*200){if(town.menu?.title==="One safe convoy"&&l.length)b.choose(l.shift());else if(how.watch||!(s.film?.i>0))b.step();else film(h)}
}
export function drivein(h,{out=false}={}){
  const {b,story:s}=h;for(const [x,z] of [[-331,108],[-331.3,92],[-330,83],[-328.9,74]])b.until(()=>gap(s.game.hero,{x,z})<3.5||s.step!==10,{x,z},{fast:false,near:.5});while(Math.hypot(s.game.hero.vx,s.game.hero.vz)>.6)b.step({y:-1});b.wait(1);
  if(s.step!==10)return;b.press("Get down",s.game.hero);if(out){b.until(()=>s.step!==10,{x:-331.3,z:200},{fast:false});return}
  while(s.step===10)b.step();
}
export function play(h,how={}){
  const {b,story:s}=h;film(h,how.watch);b.until(()=>s.step!==1,()=>s.goal,{fast:false,near:2});film(h,how.watch);posters(h,how);film(h,how.watch);class_(h,order,how);b.press("Hold the driver's door",()=>s.who("khan"));while(s.step===6)b.step();film(h,how.watch);while(s.step===8)b.step();
  if(!s.game.hero.ride)b.board("blue");b.until(()=>s.step!==9,()=>s.goal);drivein(h,how);
}

// The rest of the mission from wherever it stands.
const rest=(h,how)=>{const {b,story:s}=h;b.press("Hold the driver's door",()=>s.who("khan"));while(s.step===6)b.step();film(h);while(s.step===8)b.step();if(!s.game.hero.ride)b.board("blue");b.until(()=>s.step!==9,()=>s.goal);drivein(h,how);while(s.film)b.step()};

test("won at the first try by somebody who can play",()=>{
  const r=through("unit",play,{seconds:420});assert.equal(r.retries,0);console.log("unit in "+r.time.toFixed(0)+" s with films skipped");
});
test("every film watched, driving gently and stopping for the patrol",()=>{
  let long=0,run=0;const r=through("unit",h=>{h.b.watch.push(()=>{const c=h.story.film&&h.story.step!==5;run=c?run+1/60:0;long=Math.max(long,run)});play(h,{watch:true,fast:false,stop:true})},{seconds:600,films:"watch"});
  assert.ok(long<20.5,"no more than twenty seconds without the wheel, not "+long.toFixed(1));assert.ok(r.retries<=1);
  for(const id of ["unit-row-1","unit-row-4","unit-hide-7","unit-hide-12","unit-lesson-7","unit-loop-3"])assert.equal(said(r.lines,id),1,id);
  console.log("unit in "+r.time.toFixed(0)+" s with every film, longest film "+long.toFixed(1)+" s, "+r.retries+" retries");
});
test("standing still loses kindly, and the next take can be won",()=>{
  const h=open("unit",{take:3,limit:500}),{b,town,story:s}=h;for(let k=0;k<2;k++){for(let i=0;i<60*90&&!town.menu;i++)b.step();assert.ok(town.menu,"the paste dries");h.retry()}
  assert.equal(s.step,3);assert.equal(town.game.cash,0);posters(h);assert.equal(s.step,4,"five posters after two bad takes");
});
test("three wrong answers dismiss the class, and then it is put right",()=>{
  const h=open("unit",{take:5,limit:500}),{town,story:s}=h;class_(h,["Test them","Hand out the passes","Test them"]);assert.ok(town.menu&&s.failed,"class dismissed");h.retry();class_(h);assert.equal(s.step,6);rest(h);assert.ok(h.log.won);
});
test("out of the drive-in early, from a cold start",()=>{
  const h=open("unit",{take:10,limit:200});drivein(h,{out:true});assert.equal(h.story.step,11);while(h.story.film)h.b.step();assert.ok(h.log.won);
  const k=open("unit",{take:9,limit:300});k.b.until(()=>k.story.step!==9,()=>k.story.goal);drivein(k);while(k.story.film)k.b.step();assert.ok(k.log.won);
});
