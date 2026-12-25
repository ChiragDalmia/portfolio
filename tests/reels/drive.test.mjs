import test from "node:test";
import assert from "node:assert/strict";
import { open,through } from "./run.mjs";

// The player follows the arrow, and starts again as often as the director likes.
const drive=(h,done,how={})=>{for(let i=0;i<9;i++){h.b.until(()=>h.town.menu||done(),undefined,{near:.5,seconds:170,...how});if(!h.town.menu)return;h.retry();if(h.story.film)h.film()}throw new Error("nine takes at step "+h.story.step)};
// Straight at the light with the foot down, and nothing clever.
const leap=h=>{for(let i=0;i<9&&!h.log.won;i++){const s=h.story;while(!h.town.menu&&!s.film&&!h.log.won)h.b.step({y:1,x:Math.max(-1,Math.min(1,(h.game.hero.z-287)*.12+(h.game.hero.yaw-Math.PI/2)*2.4)),sprint:true});if(h.town.menu)h.retry();else h.film()}};
const play=h=>{h.film();drive(h,()=>h.story.step>4);h.film();leap(h)};

test("drive is played from the motel to the phone in the glovebox",()=>{
  const r=through("drive",play,{seconds:420,films:"watch"});console.log(r.time.toFixed(0)+" s, "+r.retries+" retries");
});
