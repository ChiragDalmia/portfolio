import test from "node:test";
import assert from "node:assert/strict";
import { open,through } from "./run.mjs";

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// Steers at whatever the arrow points at. `eager` is how hard a visitor leans on the throttle.
const chase=({b,town,story:s,game:g},step,eager=.7)=>{const end=g.time+200;while(s.step===step&&!town.menu){assert.ok(g.time<end,"stuck at "+[g.hero.x,g.hero.z].map(Math.round)+" "+town.todo);if(s.film)return;const to=town.goal;if(!to){b.step();continue}b.step({...b.steer({...to,stop:step===3&&s.n.sight?undefined:false},{near:step===3&&s.n.sight?12:.1,fast:eager>.6}),...eager<.6?{sprint:false}:{}})}};
const play=(h,eager)=>{const {film,story:s}=h;film();chase(h,1,eager);film();chase(h,3,eager);film();chase(h,5,eager);chase(h,6,eager);film()};

test("the tour can be won with the wheel and the throttle",()=>{
  const r=through("boat",h=>play(h,1),{seconds:400});assert.equal(r.retries,0);console.log("time",r.time.toFixed(0));
  const g=r.town.game;assert.equal(g.gone.size&&[...g.gone].filter(p=>p.kind==="buoy").length,0,"the buoys pop back up");assert.equal(g.hero.state,"foot");assert.ok(gap(g.hero,g.actor("ferro"))<6);assert.ok(gap(g.vehicle("boat"),{x:121,z:428})<2);
});
