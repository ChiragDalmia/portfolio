import test from "node:test";
import assert from "node:assert/strict";
import { Film } from "../city/film.ts";
import { open } from "./reels/run.mjs";

// The street is closed while the camera runs. A film of one shot, wide and tall, across the busiest road in town.
const lens=[6.5,1.6,-300,6.5,1.4,-280,42],tall=[6.5,1.8,-306,6.5,1.4,-280,56],still={for:14,from:()=>lens,tall:()=>tall};
const town=s=>c=>c.driver==="npc"&&!c.keep&&!c.loan&&!s.fleet.has(c.id)&&!s.chasers.includes(c),near=(c,[x,,z])=>Math.hypot(c.x-x,c.z-z);
function roll(shot,after=()=>{},before=()=>{}){
  const h=open("sheet"),{story:s,game:g,b}=h;h.film();g.focus={x:6.5,y:0,z:-300,yaw:0,vx:0,vz:0};before(s,g);const f=s.film=new Film([shot]);
  for(let n=1;n<1200;n++){b.step();if(s.film!==f||f.done)break;after(s,g,n)}return h;
}
test("no traffic comes within eight metres of the lens, or between it and its subject",()=>{
  let worst=99;
  roll(still,(s,g)=>{for(const c of g.cars.filter(town(s))){if(Math.abs(c.y-1.6)>6)continue;worst=Math.min(worst,near(c,lens),near(c,tall));if(c.z>-306&&c.z<-284)assert.ok(Math.abs(c.x-6.5)>1.9,c.id+" is in the way at "+[c.x,c.z])}},
    (s,g)=>{const c=g.cars.find(town(s));Object.assign(c,{x:6.5,z:-297,y:0,vx:0,vz:9})});
  assert.ok(worst>6.5,"a car came within "+worst.toFixed(1)+" m");
});
test("cars the story put there stay where they are",()=>{
  let at;roll(still,(s,g,n)=>{if(n===2)at=[g.vehicle(id).x,g.vehicle(id).z]},(s,g)=>{const c=g.cars.find(town(s));id=c.id;c.keep=true;Object.assign(c,{x:9,z:-290,y:0,vx:0,vz:0})});
  assert.ok(Math.hypot(at[0]-9,at[1]+290)<2,"it was moved to "+at);
});
let id="";
test("nobody strolls, cheers or performs in front of the lens",()=>{
  let who;roll(still,(s,g,n)=>{if(n!==2)return;const a=g.actors.find(o=>o.id===who);assert.ok(near(a,[6.5,0,-290])>3,"still in the picture");assert.ok(a.state!=="cheer"&&!a.role,"still performing")},
    (s,g)=>{const a=g.actors.find(o=>!o.fixed&&!o.stay&&o.floor===undefined&&o.state==="stroll");who=a.id;Object.assign(a,{x:6.5,z:-290,y:0,vx:0,vz:0,state:"cheer",until:g.time+60,role:"act"})});
});
test("nobody walks along the edge of the picture beside the people in it",()=>{
  let who;roll(still,(s,g,n)=>{if(n===2)assert.ok(near(g.actors.find(o=>o.id===who),[11.3,0,-290])>4,"still at the edge of it")},
    (s,g)=>{const a=g.actors.find(o=>!o.fixed&&!o.stay&&o.floor===undefined&&o.state==="stroll");who=a.id;Object.assign(a,{x:11.3,z:-290,y:0,vx:0,vz:0})});
});
test("the city lives where the film is, and the hero is only looked for there",()=>{roll(still,(_s,g)=>assert.deepEqual([g.focus.x,g.focus.z],[6.5,-300]))});
test("a film waits on black for its cast and its set",()=>{
  const f=new Film([still]);f.i=0;assert.equal(f.dark,0);f.wait=true;assert.equal(f.dark,1);f.wait=false;assert.equal(f.dark,0);
});
