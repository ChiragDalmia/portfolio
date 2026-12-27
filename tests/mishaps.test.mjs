import "../city/later.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { plan } from "../city/plan.ts";
import { Town } from "../city/town.ts";
import { Bot } from "./bot.mjs";
import { gigs } from "../city/missions.ts";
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
