import "../city/later.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { idle } from "../city/game.ts";
import { works } from "../city/guide.ts";
import { layout } from "../city/rooms.ts";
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
test("no two hotels share a name, and a parcel or a fare goes to a place that is there once",()=>{
  const t=new Town(made),names=made.buildings.filter(b=>b.style==="deco").map(b=>b.name);assert.equal(new Set(names).size,names.length);assert.ok(names.length>40);
  const seen=new Set();for(let i=0;i<60;i++){for(const kind of ["courier","taxi"]){t.jobs.start(kind,{x:Math.sin(i)*150-60,z:i*13-380});seen.add(t.jobs.now.name);t.jobs.now=undefined}}
  for(const n of seen)assert.equal(made.buildings.filter(b=>b.name===n).length,1,n+" is there more than once");assert.ok(seen.size>25,"only "+seen.size);
});
