import "../city/later.ts";
import test from "node:test";
import {createRequire} from "node:module";
import assert from "node:assert/strict";
import { idle } from "../city/game.ts";
import { works } from "../city/guide.ts";
import { doors,layout } from "../city/rooms.ts";
import { firms } from "../city/trade.ts";
import { plan } from "../city/plan.ts";
import { Town } from "../city/town.ts";
import { floors } from "../city/lift.ts";

const made=plan(works),dt=1/60;
const start=()=>{const t=new Town(made);return t},step=(t,n,more={})=>{for(let i=0;i<n;i++){t.step(dt,{...idle,...more});t.game.events.length=0}};
const inside=(t,kind)=>{t.enter(t.doors.find(d=>d.kind===kind));return t.room};
const act=t=>{step(t,2);step(t,1,{act:true});step(t,2)};

test("the lift in the tower is a ride both ways, with the doors shut and him free to move",()=>{
  const t=start(),h=t.game.hero,r=inside(t,"crown");Object.assign(h,r.mark("lift"));step(t,2);assert.equal(t.status.prompt,"Take the lift");act(t);
  assert.equal(t.room.kind,"lift","he is not in the cabin");assert.equal(t.game.actors.length,0);
  let last=0,ride=0,far=0;const from={x:h.x,z:h.z};while(!t.status.prompt&&ride<20){step(t,1,ride>2&&ride<3?{x:1,view:0}:{});ride+=dt;far=Math.max(far,Math.hypot(h.x-from.x,h.z-from.z));if(t.lift.moving){assert.ok(t.lift.shut>.99,"it moves with the doors open");assert.ok(t.lift.floor>=last);last=t.lift.floor}}
  assert.ok(ride>4&&ride<10,"the ride took "+ride.toFixed(1)+" s");assert.ok(far>.5,"he could not walk about");assert.equal(last,floors);assert.equal(t.status.prompt,"Step out onto the roof");
  act(t);step(t,30);assert.equal(t.room,undefined);assert.ok(h.y>110&&h.ground,"he does not stand on the roof");assert.equal(t.status.prompt,"Take the lift down");
  act(t);assert.equal(t.room.kind,"lift");step(t,60*8);assert.equal(t.lift.floor,1);assert.equal(t.status.prompt,"Step out into the lobby");
  act(t);assert.equal(t.room.kind,"crown");assert.equal(t.status.prompt,"Take the lift");
  // Closed in the middle of a ride, the game comes back to the front door of the tower and not to a door in the sky.
  assert.ok(t.doors[t.room.door.id].y<10);
});
test("outside the lamp he stands on a floor with a rail round it, and can go back down",()=>{
  const t=start(),h=t.game.hero,r=inside(t,"light");Object.assign(h,r.mark("stairs"));act(t);step(t,30);
  const top=h.y;assert.equal(t.room,undefined);assert.ok(h.ground&&!t.game.world.hit(h.x,h.z,.3,h.y,1.7),"he is stuck in something");assert.ok(Math.hypot(h.x-430,h.z-66)<5);assert.equal(t.status.prompt,"Go back down");
  for(let a=0;a<8;a++){step(t,90,{y:1,view:a*Math.PI/4});assert.ok(h.y>top-.1&&h.ground,"he walked off the balcony")}
  const s=made.spots.lamp;Object.assign(h,{x:s.x,z:s.z,y:s.y});act(t);assert.equal(t.room?.kind,"light");
});
test("the villa offers nothing that is not there",()=>{
  const t=start(),r=inside(t,"villa");Object.assign(t.game.hero,r.mark("desk"));step(t,2);assert.equal(t.status.prompt,"Talk to the butler");
  assert.ok(!layout("villa").marks.piano,"the piano can be played");assert.ok(t.offers().every(o=>!/counter|piano/.test(o.text)));
});
test("every shop that is for sale stands somewhere",()=>{
  const have=new Set(doors(made).map(d=>d.firm));for(const f of firms)assert.ok(have.has(f.id),f.name+" is nowhere");
});
test("no two hotels share a name, and a parcel or a fare goes to a place that is there once",()=>{
  const t=new Town(made),names=made.buildings.filter(b=>b.style==="deco").map(b=>b.name);assert.equal(new Set(names).size,names.length);assert.ok(names.length>40);
  const seen=new Set();for(let i=0;i<60;i++){for(const kind of ["courier","taxi"]){t.jobs.start(kind,{x:Math.sin(i)*150-60,z:i*13-380});seen.add(t.jobs.now.name);t.jobs.now=undefined}}
  for(const n of seen)assert.equal(made.buildings.filter(b=>b.name===n).length,1,n+" is there more than once");assert.ok(seen.size>25,"only "+seen.size);
});
test("no name on the map covers another, and a place that has a name has its dot on land",async()=>{
  const {build}=await import("esbuild"),load=async file=>{const o=await build({entryPoints:[new URL("../app/explore/_city/"+file,import.meta.url).pathname.replace(/^\/(\w:)/,"$1")],bundle:true,write:false,format:"cjs",platform:"node",logLevel:"error",external:["three"]});const m={exports:{}};new Function("module","exports","require",o.outputFiles[0].text)(m,m.exports,createRequire(import.meta.url));return m.exports};
  // Paper that only knows how wide a word is.
  const g=new Proxy({},{get:(o,k)=>k==="measureText"?t=>({width:t.length*parseFloat(/([\d.]+)px/.exec(o.font)[1])*.45}):k in o?o[k]:()=>({}),set:(o,k,v)=>{o[k]=v;return true}});Object.assign(globalThis,{getComputedStyle:()=>({getPropertyValue:()=>"sans"})});globalThis.document={querySelector:()=>({}),createElement:()=>({getContext:()=>g,width:0,height:0})};
  const {Chart,places,spot}=await load("chart.ts"),{paint}=await load("survey.ts"),{onto}=await load("chart.ts"),town=start(),{game}=town,mild={sound:1,music:1,captions:1,motion:1,graphics:0,look:1,invert:0,hand:1};
  for(const [name,at] of places){const p=spot(made,at);assert.ok(p,name+" is nowhere");if(name!=="YACHT"&&name!=="BUOY RUN"&&name!=="PELICAN PIER")assert.ok(game.world.land(p.x,p.z)>0,name+" stands in the sea")}for(const n of ["BEACH HUTS","CONE COURSE"])assert.ok(places.some(p=>p[0]===n));
  for(const [aspect,small] of [[1.7,false],[2.1,true],[.46,true]])for(const text of [0,1,2])for(const [x,z] of [[37,-300],[60,-380],[-150,300],[100,-270],[28,-470],[300,170],[30,-250],[28,-236],[62,-190],[34,-180],[30,150]]){
    const c=new Chart({time:{value:0}},made,{...mild,text},[],small);c.fit(aspect);c.t.needsUpdate=false;Object.assign(game.hero,{x,z});c.base={};c.c={getContext:()=>g};paint(c,game,undefined,0);
    const l=c.names;assert.ok(l.length>14);for(const a of l)for(const b of l)if(a!==b)assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)/2||Math.abs(a.y-b.y)>=(a.h+b.h)*.42,`${a.text} covers ${b.text} (${aspect}, ${text}, ${x})`);
    // His own arrow lies on nobody's name either.
    const [mx,my]=onto(game.hero);for(const a of l){const far=Math.hypot(Math.max(0,Math.abs(mx-a.x)-a.w/2),Math.max(0,Math.abs(my-a.y)-a.h*.4));assert.ok(far>16*c.s.u,`he stands on ${a.text} (${aspect}, ${text}, ${x}, ${z}): ${far.toFixed()}`)}
  }
});
test("the car he left in is the same car after a reload, number plate and all",()=>{
  const t=new Town(made),g=t.game,h=g.hero,c=g.cars.find(o=>o.driver==="npc"&&o.model!=="bus"&&!o.plate);Object.assign(h,{x:26,z:-440,y:g.world.floor(26,-440,3)});g.put(c,26,-440,0,h.y);g.enter(c);const {ride}=t.save();assert.equal(ride.plate,c.id);
  // And once more: what counts is the car, not the name it was given at the last reload.
  let last=ride;for(let i=0;i<2;i++){const n=new Town(made);Object.assign(n.game.hero,{x:26,z:-440,y:h.y});n.arrive(last);assert.equal(n.game.riding.model,c.model);assert.equal(n.game.riding.plate,c.id);last=n.save().ride}
  assert.equal(last.plate,c.id);
});
test("a boat he gets out of sinks back into the sea, it never stands on top of it",()=>{
  for(const [x,z] of [[321,-66],[330,-40],[230,-60],[345,-66]])for(const go of [-1,1]){
    const t=start(),{game:g}=t,h=g.hero,c=g.car("bath","launch",x,z,3.6,"#ffffff",0);c.driver="hero";Object.assign(h,{ride:c.id,state:"ride"});let top=0,nose=0;
    for(let i=0;i<150;i++)step(t,1,{view:h.yaw,y:go});g.leave();step(t,60);for(let i=0;i<90;i++){step(t,1);top=Math.max(top,c.y);nose=Math.max(nose,Math.abs(c.pitch))}
    assert.ok(top<.16&&nose<.08,`from ${x},${z} its keel is ${top.toFixed(2)} m up and its nose ${nose.toFixed(2)}`);
  }
});
test("under the wing of a plane he is offered the seat, from any side",()=>{
  const t=start(),g=t.game,h=g.hero,c=g.cars.find(c=>c.id==="trainer-plane");
  for(let a=0;a<8;a++){const r=a*Math.PI/4;Object.assign(h,{x:c.x+Math.sin(r)*4.4,z:c.z+Math.cos(r)*4.4,y:g.world.floor(c.x,c.z,30),vx:0,vz:0,state:"foot"});step(t,3);assert.match(t.status.prompt??"",/plane/,"nothing offered at "+a*45)}
});
