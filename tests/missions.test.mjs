// The eight missions, each one played from the marker to the money on the real engine, with the buttons a visitor has.
import test from "node:test";
import assert from "node:assert/strict";
import { gigs } from "../city/gigs.ts";
import { works } from "../city/guide.ts";
import { plan } from "../city/plan.ts";
import { specs,speed } from "../city/ride.ts";
import { dt } from "../city/time.ts";
import { Town } from "../city/town.ts";
import { Bot } from "./bot.mjs";

const city=plan(works),gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// A town with him standing where this mission is given out.
function open(id,save={}){
  const town=new Town(city,save),g=town.game,m=town.missions,b=new Bot(town),gig=gigs.find(o=>o.id===id),log={lines:[],kinds:[]};
  b.watch.push(()=>{for(const e of g.events){log.kinds.push(e.kind+":"+(e.what??""));if(e.kind==="line")log.lines.push(e.what)}assert.ok(!town.menu||!m.now,"a panel opened in the middle of it");assert.ok(!g.busy,"he was held still")});
  const [x,z,yaw,y]=gig.at;Object.assign(g.hero,{x,z,yaw,y:y??g.world.floor(x,z,g.world.land(x,z)+1.4),vx:0,vz:0});b.wait(.1);
  return {town,g,m,b,gig,log,take(){b.press(gig.ask,{x,z},{seconds:5});assert.equal(m.now,gig);b.wait(.1)}};
}
// Drives a line of points, and answers when the test is met.
const run=(h,to,done,seconds,how)=>{const end=h.g.time+seconds;while(!done()){assert.ok(h.g.time<end,"gave up: "+h.town.todo+" at "+[h.g.hero.x,h.g.hero.y,h.g.hero.z].map(Math.round));h.b.step(typeof how==="function"?how(to()):h.b.steer(to(),{near:.5,...how}))}};
const won=(h,seconds)=>{
  assert.ok(h.m.done.has(h.gig.id),h.gig.id+" not won: "+h.town.todo+" "+h.town.note?.text);assert.equal(h.g.cash>=h.gig.pay,true);assert.match(h.town.note.text,/done\. \$/);assert.ok(h.log.kinds.includes("win:"+h.gig.id));
  assert.ok(h.g.time<seconds,h.gig.id+" took "+h.g.time);assert.equal(h.m.now,undefined);
};
const plays={
  getaway(h){h.b.board("khan-car");run(h,()=>h.m.who("khan"),()=>h.m.step===1,20);h.b.wait(.2);assert.equal(h.m.chasers.length,3);run(h,()=>({x:62,z:-250,stop:false}),()=>!h.m.now,140)},
  sprint(h){h.b.board("sprint-loan");h.b.go({x:24,z:-479},2.5,{fast:false});while(h.m.step===0)h.b.step();run(h,()=>({x:26,z:520,stop:false}),()=>!h.m.now,60)},
  valet(h){
    h.b.board(h.g.cars.filter(c=>!c.driver&&!c.sunk&&specs[c.model].kind==="car"&&gap(c,h.g.hero)<140&&!c.keep).sort((a,b)=>gap(a,h.g.hero)-gap(b,h.g.hero))[0].id);const car=()=>h.m.go("purple");
    run(h,car,()=>h.m.step===1,200,to=>{const d=gap(to,h.g.hero),c=h.b.steer(to,{near:.5});return d<34?{...c,y:-1*(speed(h.g.riding)>1)}:c});
    h.b.off();h.b.board("purple");run(h,()=>({x:61,z:-196}),()=>!h.m.now,170,{fast:false,near:5});
  },
  leap(h){
    const {b,g}=h,to=(x,z,done,seconds,v=9)=>run(h,()=>({x,z}),done,seconds,p=>{b.path=[p];b.due=Infinity;b.for=p.x+","+p.z;const c=b.steer(p,{near:.5});return speed(g.riding)>v?{...c,y:-1,sprint:false}:{...c,sprint:false}});b.board("leap-bike");
    to(-123,268.6,()=>g.hero.x>-127,30,12);to(-123,284,()=>g.hero.z>281,20,6);to(-172,298,()=>g.hero.x<-168,30);to(-150,298,()=>g.hero.x>-160,30);
    const end=g.time+20;while(h.m.now&&g.time<end){b.path=[{x:-60,z:298}];b.due=Infinity;b.for="-60,298";const c=b.steer({x:-60,z:298,stop:false},{near:.5});b.step(g.riding.ground?{...c,y:1}:{y:1})}
  },
  buoys(h){h.b.board("boat");
    // Too close and pointing the wrong way: straight on for a bit, and round again.
    const g=h.g;let out=0;run(h,()=>({...h.m.goal,stop:false}),()=>!h.m.now,230,to=>{const d=gap(to,g.hero),off=Math.abs(Math.atan2(Math.sin(Math.atan2(to.x-g.hero.x,to.z-g.hero.z)-g.hero.yaw),Math.cos(Math.atan2(to.x-g.hero.x,to.z-g.hero.z)-g.hero.yaw)));
      out=d<13&&off>.8?1:Math.max(0,out-dt);const c=h.b.steer(to,{near:.5});return out?{y:1}:c})},
  rings(h){
    const {b,g,m}=h;b.board("trainer-plane");while(m.step===1){const r=m.goal;b.step(b.fly(r,r.y,44))}assert.ok(m.now,h.town.note?.text);const to={x:92,z:-300};
    while(g.riding){const d=gap(g.hero,to);if(d<75&&g.hero.y>45){b.step({jump:true});b.step()}else b.step(b.fly(to,95,44))}
    while(m.now){const s=g.hero.state,d=gap(g.hero,to);b.view=Math.atan2(to.x-g.hero.x,to.z-g.hero.z);b.step(s==="chute"?{y:d>4?1:0}:{jump:g.hero.vy<-8&&g.tick%2===0})}
  },
  race(h){const {b,g,m}=h;b.board("race-loan");b.go({x:-404,z:-214},3,{fast:false});while(m.step===0)b.step(speed(g.riding)>.5?{y:-1}:{});run(h,()=>({...m.goal,stop:false}),()=>!m.now,170,to=>{const c=b.steer(to,{near:.5});b.path=[to];return c})},
  rain(h){const {b,g,m}=h;b.board("nana-truck");run(h,()=>({x:m.go("van").x,z:m.go("van").z,stop:false}),()=>m.step===1,200);b.press("Shout",()=>m.go("van"),{seconds:30})},
};
for(const gig of gigs)test(gig.title+" can be won with the buttons a visitor has",()=>{
  const h=open(gig.id);h.take();assert.ok(h.town.todo);assert.ok(h.m.marker.on);plays[gig.id](h);won(h,300);assert.ok(h.log.lines.length>1,"nobody said a word");
});
