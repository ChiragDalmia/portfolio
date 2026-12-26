import test from "node:test";
import assert from "node:assert/strict";
import * as reel from "../../city/reels/index.ts";
import { Town } from "../../city/town.ts";
import { Bot } from "../bot.mjs";
import { city,open } from "./run.mjs";

// A town between two scenes, or after the last one, and him put down somewhere in it.
const roam=({mission=1,done=false}={})=>{
  const town=new Town(city,{name:"Max",mission,take:0,done}),s=town.story,b=new Bot(town),said=[];s.load(reel);s.prompt=false;b.watch.push(()=>{for(const e of town.game.events)if(e.kind==="line")said.push(e.who)});
  const put=(x,z,y)=>{s.place(x,z,0,undefined,y);b.step();b.step()};return {town,s,g:town.game,b,said,put,sees:()=>town.game.prompt?.text};
};
const secrets=[["Look in the cart","drive-secret-a",190,139,2.9],["Look at the photographs","drive-secret-b",-103.2,257,1.2],["Read the bill","drive-secret-c",428.2,66,36.55],["Read the notices","drive-secret-e",-196,338,1.2]];
for(const [text,line,x,z,y] of secrets)test(text+": there once, with its line and nothing else",()=>{
  const h=roam();h.put(x,z,y);assert.equal(h.sees(),text);const cash=h.g.cash;h.b.tap("act");h.b.wait(5);assert.deepEqual(h.said.filter(l=>l.includes("secret")),[line]);assert.notEqual(h.sees(),text);assert.equal(h.g.cash,cash);assert.ok(!h.town.menu);
});
test("three goes at the line, and a voice from the empty seats",()=>{
  const h=roam();h.put(-117,97,2.3);for(const text of ["Stand on the cross","One more take","One more take"]){assert.equal(h.sees(),text);h.b.tap("act");h.b.wait(4)}h.b.wait(4);
  assert.deepEqual(h.said,["drive-secret-d1","drive-secret-d2","drive-secret-d3","drive-secret-d4"]);assert.equal(h.sees(),undefined);
});
test("the thirteenth photograph is only there after the story",()=>{
  const h=roam();h.put(-103.2,254,1.2);assert.equal(h.g.sets.get("frames").t,0);h.b.press("photographs",{x:-103.6,z:257},{fast:false});h.b.wait(5);h.b.go({x:-103.4,z:253.6},.6,{fast:false});assert.equal(h.sees(),undefined);
  const a=roam({mission:9,done:true});a.put(-103.2,257,1.2);assert.equal(a.g.sets.get("frames").t,1);a.b.press("photographs",{x:-103.6,z:257},{fast:false});a.b.wait(5);a.b.press("Look at the new one",{x:-103.4,z:253.6},{fast:false});a.b.wait(4);assert.ok(a.said.includes("drive-secret-b2"));
});
test("no notice before the first night is over",()=>{const h=roam({mission:0});h.put(-196,338,1.2);assert.ok(!h.g.sets.has("notice"));assert.notEqual(h.sees(),"Read the notices")});
test("nothing to find in a car, in a chase, on a job or while somebody talks",()=>{
  const h=roam();h.put(-196,338,1.2);h.s.tail(-170,300,0);h.b.step();assert.notEqual(h.sees(),"Read the notices");h.s.release();h.b.step();assert.equal(h.sees(),"Read the notices");
  h.s.say("drive-secret-a",0);h.b.step();h.b.step();assert.notEqual(h.sees(),"Read the notices");h.b.wait(5);assert.equal(h.sees(),"Read the notices");
  h.town.games.call();h.b.step();h.b.step();if(h.town.games.cops.length)assert.notEqual(h.sees(),"Read the notices");
});
test("what stands in the corners is taken down again when he is far away",()=>{const h=roam();h.put(-196,338,1.2);assert.ok(h.g.sets.has("notice"));h.put(93,-352);assert.ok(!h.g.sets.has("notice"));assert.ok(!h.g.sets.has("frames"))});

const shop=h=>{for(const n of ["garage","curb","shutter","sign","clapper"])assert.ok(h.g.sets.has(n),n+" is gone");assert.equal(h.g.sets.get("shutter").t,1);assert.ok(Math.abs(h.g.sets.get("sign").t-.565)<.01,"somebody has straightened the sign")};
test("after a reload the shop is still there, and the clapperboard opens again and again",()=>{
  const h=roam({mission:9,done:true});h.b.step();shop(h);h.put(-27,-463,1.32);
  for(let i=0;i<2;i++){assert.equal(h.sees(),"Open the clapperboard");h.b.tap("act");h.b.wait(1.4);assert.ok(h.town.letter);assert.ok(h.g.sets.get("clapper").t>.95,"the board is shut under the form");h.town.letter=false;h.b.wait(.4)}
  h.b.go({x:-27,z:-448},1.5,{fast:false});h.b.wait(2);assert.equal(h.g.sets.get("clapper").t,0);
});
test("the city goes home after the ending, and comes back to an open shop",()=>{
  const h=open("wanted",{take:13,limit:900}),{town,story:s,game:g,b}=h;b.press("Open the clapperboard",{x:-27,z:-463.2},{fast:false,near:.4});while(s.step===14)b.step();b.wait(1);assert.ok(town.letter);town.letter=false;while(!s.done)b.step();
  assert.equal(g.hero.ride,"taxi");const away={x:28,z:-100};b.go(away,6);b.wait(3);shop({g});for(const id of ["skeet","nana","invoice","duke"]){const a=g.actor(id);assert.ok(Math.hypot(a.x-a.home.x,a.z-a.home.z)<3&&a.z>-460,id+" is still at the shop")}
  assert.ok(!g.actor("landlady"),"the landlady is still there");assert.equal(g.riding.mate,"khan");b.off();b.wait(.3);assert.equal(g.vehicle("taxi").mate,"");const k=g.actor("khan");assert.equal(k.state,"still");assert.ok(Math.hypot(k.x-g.hero.x,k.z-g.hero.z)<9);
});
test("any scene can be shot again after the last, pays nothing, and ends back at the shop",()=>{
  const h=roam({mission:9,done:true});h.put(-29.6,-463.4,1.2);assert.equal(h.sees(),"Shoot a scene again");h.b.tap("act");h.b.wait(.1);assert.equal(h.town.menu.rows.length,11);
  for(const [i,m] of reel.missions.entries()){
    const cash=h.g.cash;if(i)h.s.replay(i);else h.town.menu.rows[0].act();assert.ok(h.s.started);assert.equal(h.s.mission.id,m.id);assert.ok(!h.town.menu);h.b.wait(1);
    const kept=h.town.save();assert.ok(kept.done);assert.equal(kept.mission,9);assert.equal(kept.take,0);
    h.s.film=undefined;h.s.step=m.steps.length-1;const last=m.steps.at(-1),end=last.end;last.end=undefined;h.s.advance();last.end=end;assert.ok(h.s.done);
    assert.equal(h.g.cash,cash,m.id+" paid twice");assert.ok(Math.hypot(h.g.hero.x+27,h.g.hero.z+458)<4);h.b.wait(1.2);shop(h);assert.ok(!h.s.chasers.length);
  }
});
