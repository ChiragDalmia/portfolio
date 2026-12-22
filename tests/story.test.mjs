import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { plan } from "../city/plan.ts";
import { Game,idle } from "../city/game.ts";
import { Story,missions } from "../city/story.ts";
import { specs } from "../city/ride.ts";
import { route,sail } from "../city/trail.ts";

const city=plan([]),dt=1/60;
// A player who only follows the glowing road.
function pilot(g,s,memo){
  const h=g.hero,goal=s.goal,out={...idle};if(!goal)return out;
  memo.t=(memo.t??0)+1;
  const c=g.riding,kind=c&&specs[c.model].kind;let to=goal;
  if(kind!=="boat"&&kind!=="plane"){if(!memo.path||memo.t%30===0)memo.path=route(city,h,goal);to=memo.path.find(p=>Math.hypot(p.x-h.x,p.z-h.z)>(c?11:2.5))??goal}
  if(kind==="boat")to=sail(h,goal)[0];
  const yaw=Math.atan2(to.x-h.x,to.z-h.z),off=Math.atan2(Math.sin(yaw-h.yaw),Math.cos(yaw-h.yaw)),v=Math.hypot(h.vx,h.vz),d=Math.hypot(goal.x-h.x,goal.z-h.z);
  if(!c){out.view=yaw;out.y=1;out.sprint=d>7;out.act=s.crew.some(a=>a.hp>0&&Math.hypot(a.x-h.x,a.z-h.z)<2)&&memo.t%22===0;if(memo.t%240>225)out.jump=true;return out}
  out.x=-Math.max(-1,Math.min(1,off*2.6));out.y=Math.abs(off)>1&&v>13||kind==="car"&&v>42?-.4:1;
  if(v<1.2)memo.still=(memo.still??0)+1;else if(v>5)memo.still=0;if(memo.still>70){out.y=-1;out.x*=-1;if(memo.still>140)memo.still=0}
  if(kind==="plane"){out.jump=h.y<136;if(h.y<70)out.x=0;if(d<34&&h.y>112)out.act=true}
  if(kind==="boat"&&d<(s.crew.length&&s.step===2?22:7))out.act=memo.t%30===0;
  if(s.mission.id==="yacht"&&kind!=="boat"&&s.step===1&&d<14)out.act=memo.t%60===0;
  return out;
}
test("no line of the story is longer than six words",()=>{
  for(const [,text] of readFileSync(new URL("../city/story.ts",import.meta.url),"utf8").matchAll(/"([^"\n{}=]*[ ][^"\n{}=]*[.!?])"/g))assert.ok(text.split(/\s+/).length<=6,text);
});
test("the first job starts by itself within three seconds",()=>{
  const g=new Game(city),s=new Story(g);let t=0;while(s.step===0&&t<5){g.step(dt,idle);s.update(dt);t+=dt}
  assert.ok(t<3,`${t.toFixed(1)} s`);assert.ok(s.goal);
});
for(const [i,m] of missions.entries())test(`"${m.id}" can be finished by following the road`,()=>{
  const g=new Game(city),s=new Story(g,i),memo={};s.resume();let t=0,fails=0;
  while(s.index===i&&t<300){g.step(dt,pilot(g,s,memo));s.update(dt);t+=dt;for(const e of g.events)if(e.kind==="fail")fails++;g.events.length=0}
  assert.equal(s.index,i+1,`stopped at step ${s.step} after ${t.toFixed()} s, ${g.hero.state} ${g.hero.ride} at ${g.hero.x.toFixed()},${g.hero.y.toFixed()},${g.hero.z.toFixed()}`);
  console.log(`${m.id}: ${t.toFixed(0)} s, ${fails} retries`);
});
