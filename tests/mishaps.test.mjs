import "../city/later.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { plan } from "../city/plan.ts";
import { Town } from "../city/town.ts";
import { Bot } from "./bot.mjs";
import { gigs } from "../city/missions.ts";
import { Coach } from "../city/coach.ts";
import { idle } from "../city/game.ts";
import { finish } from "../city/games.ts";
import { firms } from "../city/trade.ts";
import { ball,pin } from "../city/bowl.ts";
import { verify } from "../city/save.ts";
import { sail } from "../city/trail.ts";
import { along,nearestAlong,shore } from "../city/land.ts";

// Things a tester ran into. Each of these is played or measured the way it went wrong.
const city=plan([]),dt=1/60,gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const open=(save={})=>{const town=new Town(city,save),bot=new Bot(town);town.sky.next=1e9;return {town,bot,g:town.game,m:town.missions}};
const take=(id,save)=>{const o=open(save),mission=gigs.find(m=>m.id===id);o.m.start(mission);return {...o,mission}};
const start=save=>{const o=open(save);return {...o,b:o.bot}};
const put=(g,p,yaw=0)=>Object.assign(g.hero,{x:p.x,z:p.z,y:p.y??g.world.floor(p.x,p.z,3),yaw,vx:0,vy:0,vz:0,state:"foot",ground:true,ride:"",stun:0});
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
// Behind the line of a race, engine on, until somebody says go.
const line=(id,car,at,save)=>{const o=take(id,save);o.g.actors=o.g.actors.filter(a=>o.g.named.has(a.id));o.g.cars=o.g.cars.filter(c=>c.driver!=="npc");seat(o.g,car,at);if(id==="sprint"){const c=o.g.vehicle("skeet-car");o.g.put(c,24,-440,0);c.driver="skeet";o.m.n.pull=2}else o.m.n.roll=31;return o};
const kink={x:-404,z:-214,yaw:0,y:1.3},drive={x:24,z:-453,yaw:0,y:1.3};
test("Duke and his drivers come to the line on their own wheels, and nobody is moved there",()=>{
  const {m,bot,g}=take("race"),ids=["duke-car","rival-a","rival-b"],was={};seat(g,"race-loan",{...kink,z:-216});for(const id of ids)was[id]={...g.vehicle(id)};
  let t=0;for(;t<34&&m.step===0;t+=1/60){bot.step();for(const id of [...ids,"duke"]){const c=g.vehicle(id)??g.actor(id),p=was[id]??c;assert.ok(gap(c,p)<(c.state?1.2:.5)||c.state==="drive",`${id} jumped ${gap(c,p).toFixed(1)} m after ${t.toFixed(1)} s`);was[id]={x:c.x,z:c.z}}}
  assert.equal(m.step,1,"nobody said go in "+t.toFixed()+" s");assert.ok(t<30,"it took "+t.toFixed()+" s");for(const id of ids)assert.ok(g.vehicle(id).harm<.1,id+" hit something");
});
test("the place in a race is where he really is, from the first moment to the flag",()=>{
  const {m,bot,g}=line("race","race-loan",kink);for(let i=0;i<600&&m.step===0;i++)bot.step();assert.equal(m.step,1,"nobody said go");bot.step();
  const ids=["duke-car","rival-a","rival-b"],h=g.hero,rel=id=>{const c=g.vehicle(id);return (c.x-h.x)*Math.sin(h.yaw)+(c.z-h.z)*Math.cos(h.yaw)};
  for(let i=0;i<90;i++){assert.ok(ids.every(id=>rel(id)>0));assert.equal(m.marker.place[0],4,`place ${m.marker.place[0]} with all three of them ahead`);bot.step()}
  for(const [i,id] of ids.entries())assert.ok(Math.abs(m.n["r"+i]-m.n.run-rel(id))<9,`${id} is ${rel(id).toFixed()} m ahead and counts as ${(m.n["r"+i]-m.n.run).toFixed()}`);
});
test("a rival behind something that will not move gets round it",()=>{
  for(const [id,model] of [["duke-car","bus"],["rival-a","bus"],["rival-b","van"]]){
    const {m,bot,g}=line("race","race-loan",kink);for(let i=0;i<600&&m.step===0;i++)bot.step();
    const c=g.vehicle(id),b=g.car("block",model,0,0,0,"#fff"),from={x:c.x,z:c.z};g.put(b,c.x+Math.sin(c.yaw)*9,c.z+Math.cos(c.yaw)*9,c.yaw+Math.PI/2);
    let t=0;for(;t<20&&gap(c,from)<40;t+=dt)bot.step();assert.ok(t<20,`${id} still stands behind the ${model}`);
  }
});
test("a race counts down in numbers, says so when he rolls early, and ends when he drives away",()=>{
  for(const [id,car,at] of [["race","race-loan",kink],["sprint","sprint-loan",drive]]){
    const {m,bot}=line(id,car,at),seen=[];for(let i=0;i<600&&m.step===0;i++){bot.step();const n=m.marker.count;if(n!==seen.at(-1))seen.push(n)}
    assert.deepEqual(seen.filter(n=>n!==undefined),[3,2,1,0],id);for(let i=0;i<80;i++)bot.step();assert.equal(m.marker?.count,undefined);
    const o=line(id,car,at);for(let i=0;i<60;i++)o.bot.step();assert.equal(o.m.marker.count,3);for(let i=0;i<200&&o.m.marker.count>0;i++)o.bot.step({y:1});assert.equal(o.m.marker.count,-1,id);assert.equal(o.m.step,0);o.bot.wait(.1);assert.match(o.m.line.text,/Too early/);
    const c=o.g.riding;Object.assign(c,{x:-200,z:-420,y:1.3,vx:0,vz:0});o.bot.wait(4);assert.equal(o.m.now,undefined,id+" is still waiting for him");assert.match(o.town.note.text,/You drove off/);
  }
});
test("after the far arch there is road enough to stop on",()=>{
  const road=city.tracks.find(t=>t.way.id==="strip").way.points[1][1];assert.ok(road-finish.z>180,`${road-finish.z} m`);
  const {m,bot,g}=line("sprint","sprint-loan",drive);for(let i=0;i<600&&m.step===0;i++)bot.step();const c=g.riding;Object.assign(c,{x:28,z:finish.z-30,vz:c&&60});bot.wait(.7);assert.ok(!m.now&&m.done.has("sprint"));
  for(let i=0;i<600&&Math.hypot(c.vx,c.vz)>1;i++)bot.step({y:-1});assert.ok(c.z<road-40,`it stopped at ${c.z.toFixed()}`);
});
test("while E offers something, no tip says that E also gets him out",()=>{
  const {m,bot,g,town}=line("sprint","sprint-loan",drive),coach=new Coach(new Set(["move","boost","run","drift"]));m.lose("Skeet got there first.");let tips=0;
  for(let i=0;i<60*30;i++){bot.step();const tip=coach.step(town,idle,dt,{touch:false,left:false,invert:false,unsaved:false});if(g.prompt)assert.ok(!tip?.key.includes("hop"),`"${tip?.text}" beside "${g.prompt.text}"`);if(tip?.text.startsWith("Get out"))tips++}
  assert.ok(tips,"the tip never comes at all");
});
const cab=()=>{const t=start({cash:0}),{town,b,g}=t,d=town.doors.find(o=>o.building.style==="deco"),track=g.plan.tracks.filter(o=>o.way.kind==="street").map(o=>[o,nearestAlong(o,d)]).sort((p,q)=>p[1].d-q[1].d)[0],at=along(track[0],track[1].s),c=g.car("cab","taxi",at.x,at.z,at.yaw,"#fc0");put(g,{x:at.x,z:at.z});g.enter(c);delete g.hero.board;b.wait(.2);return {...t,c,d}};
test("a taxi fare walks to the car, sits in the back, gets out beside it and walks to the door",()=>{
  const {town,b,g,c,d}=cab();town.jobs.start("taxi",d);const j=town.jobs.now,p=j.fare;assert.ok(g.actors.includes(p),"nobody is there");assert.match(town.todo,/wait/i);assert.ok(gap(p,c)>1);
  let last={x:p.x,z:p.z},t=0;while(!c.guest&&t<14){b.wait(.1);t+=.1;assert.ok(gap(p,last)<.8||c.guest,"they jumped "+gap(p,last));last={x:p.x,z:p.z}}
  assert.equal(c.guest,p.id,"still not in after "+t);assert.equal(town.todo,"Fare to "+j.name);assert.equal(town.goal,j.to);
  Object.assign(c,{x:c.x+3});b.wait(.1);assert.ok(gap(p,c)<.1&&p.state==="drive","they stayed behind");
  const kerb=g.plan.tracks.map(o=>[o,nearestAlong(o,j.to)]).sort((x,y)=>x[1].d-y[1].d)[0],q=along(kerb[0],kerb[1].s);Object.assign(c,{x:q.x,z:q.z,yaw:q.yaw,vx:0,vz:0});Object.assign(g.hero,{x:q.x,z:q.z});b.wait(.2);
  assert.match(g.prompt.text,/fare out/);b.tap("act");assert.ok(!c.guest&&g.actors.includes(p));const off=gap(p,c),far=gap(p,j.to);assert.ok(off>1&&off<4,"they got out "+off+" m away");assert.ok(!g.world.hit(p.x,p.z,.3,p.y+.1,1.5),"inside a wall");
  b.wait(4);assert.ok(gap(p,j.to)<far-2,"they do not walk to the door");assert.ok(g.cash>0);
});
test("a fare never asks for a door that no road goes past",()=>{
  for(let i=0;i<40;i++){const {town,g,d}=cab();for(let n=0;n<i;n++)g.rng();town.jobs.start("taxi",d);const {to}=town.jobs.now;assert.ok(g.plan.tracks.some(k=>nearestAlong(k,to).d<17),town.jobs.now.name)}
});
test("a fare who is left standing or sunk ends the job in words",()=>{
  const {town,b,g,c,d}=cab();town.jobs.start("taxi",d);Object.assign(town.jobs.now.fare,{z:c.z-90});b.wait(.1);assert.ok(!town.jobs.now);assert.match(town.note.text,/without your fare/);
  town.jobs.start("taxi",d);const j=town.jobs.now;Object.assign(j,{stage:1});c.guest=j.fare.id;g.leave();delete g.hero.board;Object.assign(g.hero,{z:g.hero.z-150});b.wait(.2);assert.ok(!town.jobs.now&&!c.guest);assert.ok(gap(j.fare,c)<5);
});
test("a parcel changes hands at once",()=>{
  const {town,b,g}=start({cash:0});put(g,{x:30,z:-150});b.wait(.2);town.jobs.start("courier");const j=town.jobs.now,d=j.door,at=n=>({x:d.x+Math.sin(d.yaw)*n,z:d.z+Math.cos(d.yaw)*n,y:d.y});
  put(g,at(7));b.wait(3);put(g,at(3));b.wait(.2);assert.match(g.prompt.text,/parcel/i);const p=j.taker;b.tap("act");assert.ok(p.said>g.time&&/thank|quick|smaller/i.test(p.say),"nobody says a word");
  let t=0;while(town.jobs.now&&t<4){b.step();t+=1/60}assert.ok(t<=1.1,"the pay came after "+t.toFixed(1)+" s");assert.ok(t>.2,"nobody saw it change hands");assert.ok(g.cash>0);
});
test("knocks in a race never set a car on fire, and a fire anywhere else slows the car and burns out",()=>{
  const {m,bot,g,town}=line("sprint","sprint-loan",drive);for(let i=0;i<600&&m.step===0;i++)bot.step();const own=g.riding,rival=g.vehicle("skeet-car");for(let i=0;i<60*6;i++){own.harm+=.01;rival.harm+=.01;bot.step({y:1})}
  assert.ok(own.harm<=1.05&&rival.harm<=1.05,own.harm+" and "+rival.harm);assert.ok(!town.note||!/fire/.test(town.note.text));
  const run=harm=>{const o=start({}),c=o.g.car("hot","sedan",24,-300,0,"#fff");put(o.g,{x:24,z:-300});o.g.cars=[c];o.g.enter(c);o.g.hero.board=undefined;o.b.wait(.3);c.harm=harm;o.b.step();const said=o.town.note?.text;for(let i=0;i<60*4;i++)o.b.step({y:1});return {...o,c,said,v:Math.hypot(c.vx,c.vz)}};
  const cool=run(0),hot=run(2.4);assert.match(hot.said,/fire/i);assert.ok(hot.v<cool.v*.8,hot.v+" against "+cool.v);assert.ok(hot.c.harm>2,"it is out already");hot.b.wait(5);assert.ok(hot.c.harm<1.8&&!hot.c.burn,"it burns for ever");assert.equal(cool.said,undefined);
});
test("a shop says what is missing and what he has",()=>{
  const {town,g}=start({cash:0}),f=firms[1];g.cash=640;const page=()=>town.trade.menu(f,()=>{},()=>{});let m=page();assert.ok(m.rows[0].off);assert.match(m.rows[0].note,/\$260 more/);assert.deepEqual(m.facts,[["You have","$640"]]);
  g.cash=5000;m=page();assert.ok(!m.rows[0].off&&!m.rows[0].note);m.rows[0].act();assert.deepEqual(page().facts,[["You have","$4,100"]]);
});
test("a round of pads shows its score and its clock in the job panel, and a result at the end",()=>{
  const {town,b,g}=start({cash:0}),p=town.games,ring={x:84,z:-180,y:1.7};
  put(g,ring);p.time=9;b.wait(.1);assert.equal(p.now,"box");assert.match(town.todo,/raised pad with \{act\} \(0 so far\)/);assert.ok(town.left>28&&town.left<=30);p.score=6;b.wait(.1);assert.match(town.todo,/\(6 so far\)/);assert.ok(town.todo.length<80);
  p.time=29.9;b.wait(.3);assert.ok(town.menu,"no word at the end");assert.equal(town.menu.title,"6 hits");assert.match(town.menu.text,/best/);b.wait(6);assert.notEqual(p.now,"box","the next round began behind the panel");
  b.choose("Go again");b.wait(.2);assert.equal(p.now,"box");p.time=29.9;b.wait(.3);b.choose("Leave the ring");b.wait(6);assert.equal(p.now,"","she will not let him go");
  put(g,{x:84,z:-160});b.wait(.2);put(g,ring);b.wait(.2);assert.equal(p.now,"box");put(g,{x:84,z:-160});b.wait(.2);assert.match(town.note.text,/left the ring/i);assert.ok(!town.menu);
});
test("a bowling ball is the size of one, and stays in his hand until the arm comes forward",()=>{
  const {town,b,g}=start({cash:0});assert.ok(Math.abs(ball.r*2-.22)<.02);assert.ok(pin.h>.3&&pin.h<.45);town.lane();b.wait(.6);const o=town.bowl;assert.equal(g.hero.clip,"bowl");assert.ok(o.hand>1.8,"both hands");
  for(let i=0;i<30;i++)b.step({act:true});assert.ok(o.hand<-.2,"his arm is not back: "+o.hand);b.step({});assert.equal(o.phase,"roll");while(!o.z)b.step({});assert.ok(o.hand>-.6&&o.hand<1.1,"it leaves behind him: "+o.hand);assert.ok(o.time<.4);
  b.wait(1);assert.equal(g.hero.clip,undefined,"he still holds it");assert.ok(o.z>4);assert.ok(!g.items.some(p=>p.kind==="ball"));b.step({});b.tap("jump");assert.equal(town.bowl,undefined);assert.equal(g.hero.clip,undefined);
});
// What play.ts does when the page is closed and opened again.
const reload=(t,old=t.saved??{})=>{const s=verify({...old,version:7,...t.town.save(),...t.town.jobs.berth(old.at)}),n=start(s);Object.assign(n.g.hero,s.at,{y:n.g.world.floor(s.at.x,s.at.z,s.at.y??60)});n.town.arrive(s.ride);n.b.wait(.2);return {...n,saved:s}};
const dry=(n,p,far)=>{const h=n.g.hero;assert.ok(h.state==="foot"||h.state==="ride",h.state);assert.ok(shore(h.x,h.z)>2,"in the water");assert.ok(!n.g.world.hit(h.x,h.z,.3,h.y+.3,1.4),"in a wall");assert.ok(gap(h,p)<far,"it took him "+gap(h,p).toFixed()+" m away")};
test("a reload at sea, in the air or on a roof puts him at the nearest place to stand and says so",()=>{
  const home={at:{x:-300,y:3,z:100,yaw:0}},t=start({}),spots=city.spots;
  for(const [x,z] of [[140,-60],[300,60],[260,420]]){put(t.g,{x,z,y:-.6});Object.assign(t.g.hero,{state:"swim"});const n=reload(t,home);dry(n,{x,z},-shore(x,z)*1.6+30);assert.match(n.town.note.text,/shore/)}
  const boat=t.g.vehicle("boat");Object.assign(boat,{x:200,z:60,y:0});put(t.g,{x:200,z:60});t.g.enter(boat);t.b.wait(1.4);let n=reload(t,home);dry(n,{x:200,z:60},-shore(200,60)*1.6+30);assert.match(n.town.note.text,/shore/);t.g.leave();
  for(const p of [{x:-200,z:0},{x:24,z:-300},{x:-100,z:-119}]){put(t.g,{...p,y:90});Object.assign(t.g.hero,{state:"chute",ground:false,vy:-2});n=reload(t,home);dry(n,p,60);assert.match(n.town.note.text,/air/)}
  put(t.g,spots.roof);t.b.wait(.2);n=reload(t,home);dry(n,spots.roof,60);assert.match(n.town.note.text,/roof/);const d=n.town.doors.find(o=>o.kind==="crown");assert.ok(gap(d,n.g.hero)<4,"not at the tower's door");
  // On the ground he is where he was, and nobody says a word.
  put(t.g,{x:30,z:-150});t.b.wait(.1);n=reload(t,home);assert.ok(gap(n.g.hero,t.g.hero)<1);assert.equal(n.town.note,undefined);
  // A hop off a kerb is no reason to be sent anywhere.
  Object.assign(t.g.hero,{y:t.g.hero.y+1.4,ground:false});n=reload(t,{at:{x:32,y:2,z:-150,yaw:0}});assert.equal(n.town.note,undefined);assert.ok(gap(n.g.hero,{x:32,z:-150})<1);
});
test("a reload in the middle of something says what was dropped and where it starts again",()=>{
  const a=take("sprint");a.bot.wait(.2);const n=reload({...a,saved:{at:{x:40,z:-470,yaw:0}}});assert.ok(!n.m.now);assert.match(n.town.note.text,/^"Flat out" was dropped/);assert.ok(n.m.led&&n.m.near.id==="sprint","no arrow to it");assert.ok(n.town.goal);
  // The game writes over the very save it was opened with, and may do so before anybody has read what was in it.
  const s=verify({version:7,at:{x:40,y:2,z:-470,yaw:0},doing:"sprint"}),e=new Town(city,s);Object.assign(s,e.save());assert.equal(s.doing,"sprint","forgotten before it was said");Object.assign(e.game.hero,s.at);new Bot(e).wait(.2);assert.match(e.note.text,/Flat out/);
  const again=reload(n);assert.equal(again.town.note,undefined,"it says so for ever");
  const words=[];for(const kind of ["courier","taxi","boat","tow"]){const t=start({});put(t.g,{x:30,z:-150});t.b.wait(.1);if(kind==="taxi")cab();t.town.jobs.start(kind);if(!t.town.jobs.now)continue;const r=reload(t);assert.ok(!r.town.jobs.now);words.push(r.town.note?.text);assert.match(words.at(-1),/when you left/);assert.ok(words.at(-1).length<80)}
  assert.ok(new Set(words).size>2);const l=start({});l.town.lane();l.b.wait(.1);assert.match(reload(l).town.note.text,/bowling/);
});
test("a save from before still opens, and nothing odd gets in with it",()=>{
  const s=verify({version:7,cash:40,at:{x:30,y:2,z:-150,yaw:0},doing:"<b>",how:"moon"});assert.equal(s.cash,40);assert.ok(!("doing" in s)&&!("how" in s));const n=start(s);n.b.wait(.3);assert.equal(n.town.note,undefined);
  const odd=start(verify({version:7,doing:"nosuch",how:"sea"}));odd.b.wait(.3);assert.match(odd.town.note.text,/shore/);
});
test("the school's car is sent for on the way to its door, not when he is already at the wheel",()=>{
  const town=new Town(plan([{id:"wkt",title:"Safe Enough"}]),{}),g=town.game,b=new Bot(town),d=town.doors.find(o=>o.kind==="school");put(g,{x:d.x+300,z:d.z});assert.ok(!town.school.soon);put(g,{x:d.x+40,z:d.z});assert.ok(town.school.soon);
  town.enter(d);assert.ok(town.school.soon);town.school.drive();b.wait(.2);assert.equal(town.save().ride,undefined,"he drives the school's car out into the street");assert.ok(town.school.soon&&g.riding.model==="hatch");
});
test("a car that rolls into the sea goes under and is not seen floating",()=>{
  const {g,bot}=open(),c=g.car("sinker","coupe",130,-420,Math.PI/2,"#d8433c");put(g,{x:92,z:-420});g.put(c,132,-420,Math.PI/2,0);c.vx=9;let low=9;for(let i=0;i<60*8;i++){bot.step();if(c.sunk)low=Math.min(low,c.y)}
  assert.ok(low<-1.2,`only ${low.toFixed(2)}`);
});
test("whoever stands in a pool can walk out of it on every side",()=>{
  const pools=city.blocks.filter(b=>b.kind==="pool");assert.ok(pools.length);
  for(const p of pools.slice(0,6))for(let i=0;i<4;i++){const {g,bot}=open(),view=p.yaw+i*Math.PI/2;g.actors=g.actors.filter(a=>g.named.has(a.id));put(g,{x:p.x,z:p.z});const from=g.hero.y;let out=false;for(let k=0;k<60*14&&!out;k++){bot.step({y:1,view,jump:k%50>42});out=gap(g.hero,p)>Math.hypot(p.w,p.d)/2||g.hero.y>from+.5}assert.ok(out,`held in the pool at ${p.x.toFixed()},${p.z.toFixed()} facing ${i}`)}
});
