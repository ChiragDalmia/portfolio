test("nobody is ever sent to a mark in the air or on the water, and a late story picks up every scene by itself",()=>{
  for(const [index,m] of missions.entries())m.steps.forEach((step,take)=>{
    if(!step.mark&&!step.film)return;const where=m.id+" step "+take,town=new Town(city,{name:"Max",mission:index,take}),s=town.story,g=town.game,b=new Bot(town);town.expects=true;Object.assign(g.hero,{x:93,z:-330});b.wait(.1);
    // Somebody who came in by the door of one project finds the scene where it began.
    s.load({missions,sets,script});const {x,y,z}=s.next,land=g.world.floor(x,z,g.world.land(x,z)+1);assert.ok(y===undefined&&land>.4&&g.world.floor(x,z,7)===land&&!g.world.water(x,z),where+" sends him to "+[x,y,z]);
    if(!take&&index)return;b.wait(.1);assert.ok(s.started,where+" waits for him");assert.equal(s.step,take,where);
  });
});
// What every mission has to keep to, without knowing anything about what happens in it.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync,readFileSync } from "node:fs";
import { works } from "../city/guide.ts";
import { easternmost,north,shore,southern,west } from "../city/land.ts";
import { plan } from "../city/plan.ts";
import { longest } from "../city/menu.ts";
import { wedged } from "../city/ride.ts";
import { missions,people,script,sets } from "../city/reels/index.ts";
import * as cast from "../city/cast.ts";
import { count,lead } from "../city/story.ts";
import { Town } from "../city/town.ts";
import { Bot } from "./bot.mjs";

const city=plan(works),order="drive sheet wrecks bolt sideb boat weather unit take wanted".split(" "),songs=["","take","strip","hush","rain","clouds","final","home"];
// A stub has one step with nothing to do in it. Its author has not been yet.
const stub=m=>m.steps.length===1&&m.steps[0].todo===""&&!m.steps[0].film&&!m.steps[0].mark;
const read=(dir,name)=>readFileSync(new URL("../"+dir+"/"+name,import.meta.url),"utf8");
const sources=[...["city/reels","city/words"].flatMap(d=>readdirSync(new URL("../"+d,import.meta.url)).map(n=>[d+"/"+n,read(d,n)])),["city/sets.ts",read("city","sets.ts")],["city/script.ts",read("city","script.ts")]];
const reels=sources.filter(([n])=>n.startsWith("city/reels/")).map(s=>s[1]).join("\n");
const found=(text,re)=>[...text.matchAll(re)].map(m=>m[1]);
// Only the plain hyphen. No brand of ours is ever named in the game.
const clean=(text,where)=>{assert.doesNotMatch(text,/(?!-)\p{Pd}|\u2212/u,where+" has a dash that is not a hyphen");assert.doesNotMatch(text,/we know training|\bwkt\b/i,where+" names the company")};
// Ids written out in the reels: s.say("x"), s.bark("x",9) and say:["x","y"] in a film.
const said=[...new Set([...found(reels,/\.(?:say|bark)\(\s*["'`]([\w-]+)["'`]/g),...found(reels,/\bsay:\s*\[([^\]]*)\]/g).flatMap(l=>found(l,/["'`]([\w-]+)["'`]/g))])];

test("the ten missions are all there, in order, each with what the engine needs",()=>{
  assert.deepEqual(missions.map(m=>m.id),order);assert.equal(missions.length,count);
  for(const m of missions){
    assert.ok(m.title,m.id+" has no title");assert.ok(m.hour>=0&&m.hour<=30,m.id+" hour "+m.hour);assert.ok(m.pay>=0,m.id+" pay");assert.ok(m.steps.length,m.id+" has no steps");
    assert.ok(m.at.slice(0,3).every(Number.isFinite),m.id+" at");assert.ok(songs.includes(m.song??""),m.id+" song "+m.song);
    for(const [k,v] of Object.entries(m.air??{}))assert.ok(["wet","rain","fog"].includes(k)&&v>=0&&v<=1,m.id+" air "+k+" "+v);
    for(const text of [m.title,m.call,m.opens])if(text)clean(text,m.id);
    m.steps.forEach((s,i)=>{for(const text of [typeof s.todo==="string"?s.todo:"",...s.lost??[]])clean(text,m.id+" step "+i)});
  }
});
test("every line anybody is asked to say is written, by somebody the story knows",()=>{
  for(const id of said)assert.ok(script[id],"no line called "+id);
  // Anybody a mission brings on with s.extra("id",...) may speak too.
  const known=new Set([...Object.keys(lead),"max",...Object.keys(people),...found(reels,/\.extra\(\s*["'`]([\w-]+)["'`]/g)]);
  for(const [id,line] of Object.entries(script)){
    const [who,text]=line;assert.ok(known.has(who),id+" is said by "+who+", who is nobody");assert.ok(text?.trim(),id+" is empty");
    const long=text.replaceAll("{name}","W".repeat(longest));assert.ok(long.length<=120,id+" is "+long.length+" characters");clean(text,id);
  }
});
test("no word file or reel has a long dash or our company in it",()=>{for(const [name,text] of sources)clean(text,name)});
// Every string anywhere inside a value.
const strings=v=>typeof v==="string"?[v]:v&&typeof v==="object"?Object.values(v).flatMap(strings):[];
test("the street keeps to our own words and our own spelling",()=>{
  const all=strings({...cast});assert.ok(all.length>300,all.length+" lines");
  for(const text of all){clean(text,text);assert.doesNotMatch(text,/michelin|light ?weight,? baby|this is pavement/i,"borrowed: "+text);assert.doesNotMatch(text,/\b(practis\w+|tyres?|kerb|bonnet|pavement|trolley|mum|itemised|recognise\w*|apologise\w*|petrol|lorry)\b/i,"spelling: "+text)}
});
test("every set a mission names exists",()=>{
  for(const name of found(reels,/\.(?:build|move|strike)\(\s*["']([\w-]+)["']/g))assert.ok(sets[name],"no set called "+name);
});

// A page closed in a film opens on that film again: he never wins anything twice, and never misses a picture.
test("a visit that ended in a film starts with that film",()=>{
  for(const [index,m] of missions.entries()){
    const town=new Town(city,{name:"Max",mission:index,cash:10}),s=town.story;s.load({missions,sets,script});s.started=true;
    m.steps.forEach((step,i)=>{
      s.step=i;s.film=step.film&&{};const {mission,take,done,cash}=town.save();assert.deepEqual([mission,take,done,cash],[index,step.film?i:s.take,false,10]);
    });
  }
});
// Every place a visit can start from: the top of each mission, every mark in it and every film.
for(const [index,m] of missions.entries()){
  const marks=m.steps.flatMap((s,i)=>!i||s.mark||s.film?[i]:[]);
  for(const take of marks)test(m.id+" starts cold at step "+take,{skip:stub(m)&&"still a stub"},()=>{
    const town=new Town(city,{name:"Max",mission:index,take}),s=town.story,g=town.game,b=new Bot(town);s.load({missions,sets,script});
    if(!take&&index)s.resume();s.prompt=false;s.start(take,take>0||!index);
    assert.equal(s.step,take);b.wait(.2);assert.equal(s.failed,false,"lost within a moment");
    const h=g.hero,c=g.riding,mark=m.steps[take].mark;
    assert.ok([h.x,h.y,h.z].every(Number.isFinite));assert.ok(h.x>west&&h.x<easternmost&&h.z>north&&h.z<southern&&h.y>-3&&h.y<300,"outside the world at "+[h.x,h.y,h.z].map(n=>n.toFixed(1)));
    // A film may walk him about, and a race is picked up at speed. Anywhere else he is still on his mark, or in the shop whose door it is.
    if(mark&&!s.film&&(take||!index))assert.ok(Math.hypot(h.x-mark[0],h.z-mark[1])<(town.room?14:4)+(c?Math.hypot(c.vx,c.vz)*.2:0),"off his mark at "+[h.x,h.z].map(n=>n.toFixed(1)));
    if(c)assert.ok(!wedged(c,g.world),"his "+c.model+" is stuck in a wall");
    else{const wall=g.world.hit(h.x,h.z,.3,h.y,1.7,.62);assert.ok(!wall||wall.depth<.1,"inside something at "+[h.x,h.y,h.z].map(n=>n.toFixed(1)));assert.ok(h.state==="swim"||shore(h.x,h.z)>-1||h.y>-.5,"under the water")}
    // Words that are worked out as the step goes can only be read while it runs.
    clean(town.todo,m.id+" to do");
  });
}
