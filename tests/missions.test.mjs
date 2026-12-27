// The eight missions, each one played from the marker to the money on the real engine, with the buttons a visitor has.
import "../city/later.ts";
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { gigs } from "../city/missions.ts";
import { works } from "../city/guide.ts";
import { plan } from "../city/plan.ts";
import { specs,speed } from "../city/ride.ts";
import { wrap } from "../city/spatial.ts";
import { dt } from "../city/time.ts";
import { Town } from "../city/town.ts";
import { Bot } from "./bot.mjs";

const city=plan(works),gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// A town with him standing where this mission is given out.
function open(id,save={}){
  const town=new Town(city,save),g=town.game,m=town.missions,b=new Bot(town),gig=gigs.find(o=>o.id===id),log={lines:[],kinds:[]};
  b.watch.push(()=>{for(const e of g.events){log.kinds.push(e.kind+":"+(e.what??""));if(e.kind==="line")log.lines.push(e.what)}assert.ok(town.todo.length<80&&!/\{(?!hop|act)/.test(town.todo),town.todo);assert.ok(!town.menu||!m.now,"a panel opened in the middle of it");assert.ok(!g.busy,"he was held still")});
  const [x,z,yaw,y]=gig.at;Object.assign(g.hero,{x,z,yaw,y:y??g.world.floor(x,z,g.world.land(x,z)+1.4),vx:0,vz:0});b.wait(.1);
  return {town,g,m,b,gig,log,take(){b.press(gig.ask,{x,z},{seconds:5});assert.equal(m.now,gig);b.wait(.1)}};
}
// Drives a line of points, and answers when the test is met.
const run=(h,to,done,seconds,how)=>{const end=h.g.time+seconds;while(!done()){assert.ok(h.g.time<end,"gave up: "+h.town.todo+" at "+[h.g.hero.x,h.g.hero.y,h.g.hero.z].map(Math.round));h.b.step(typeof how==="function"?how(to()):h.b.steer(to(),{near:.5,...how}))}};
const won=(h,seconds)=>{
  assert.ok(h.m.done.has(h.gig.id),h.gig.id+" not won: "+h.town.todo+" "+h.town.note?.text);assert.equal(h.g.cash>=h.gig.pay,true);assert.match(h.town.note.text,/done( in \d:\d\d)?\. \$/);assert.ok(h.log.kinds.includes("win:"+h.gig.id));
  assert.ok(h.g.time<seconds,h.gig.id+" took "+h.g.time);assert.equal(h.m.now,undefined);
};
const plays={
  getaway(h){h.b.board("khan-car");run(h,()=>h.m.who("khan"),()=>h.m.step===1,20);h.b.wait(.2);assert.equal(h.m.chasers.length,3);run(h,()=>({x:62,z:-250,stop:false}),()=>!h.m.now,140,to=>{const c=h.b.steer(to,{near:.5}),v=speed(h.g.riding);return gap(to,h.g.hero)<Math.max(13,v*v/14)?{...c,y:v>1.5?-1:0,sprint:false}:c});
    // He is let out, not thrown out: beside a car that stands still.
    h.b.wait(.3);const k=h.m.who("khan"),c=h.g.riding;assert.ok(c&&speed(c)<2&&c.mate===""&&k.state!=="drive"&&gap(k,c)<3.2&&h.g.gap(c,k)>.2,"Khan is not beside the car "+[speed(c),c.mate,k.state,gap(k,c),h.g.gap(c,k)]);},
  sprint(h){h.b.board("sprint-loan");for(let i=0;i<4&&h.m.step===0;i++){h.b.go({x:24,z:-470},3,{fast:false});h.b.go({x:24,z:-455},2,{fast:false});for(const end=h.g.time+8;h.m.step===0&&h.g.time<end;)h.b.step(speed(h.g.riding)>.5?{y:-1}:{})}run(h,()=>({x:26,z:520,stop:false}),()=>!h.m.now,60)},
  valet(h){
    h.b.board(h.g.cars.filter(c=>!c.driver&&!c.sunk&&specs[c.model].kind==="car"&&gap(c,h.g.hero)<140&&!c.keep).sort((a,b)=>gap(a,h.g.hero)-gap(b,h.g.hero))[0].id);const car=()=>h.m.go("purple");
    run(h,car,()=>h.m.step===1,200,to=>{const d=gap(to,h.g.hero),c=h.b.steer(to,{near:.5});return d<34?{...c,y:-1*(speed(h.g.riding)>1)}:c});
    h.b.off();h.b.board("purple");run(h,()=>({x:35,z:-187}),()=>!h.m.now,170,to=>{const c=h.b.steer(to,{near:5}),v=speed(h.g.riding),d=gap(to,h.g.hero);return d<5?{y:v>.6?-1:0}:d<v*v/9?{...c,y:-1,sprint:false}:{...c,sprint:false}});
    // She stands where he stops, and the meter that said how nervous the valet was has gone with him.
    assert.ok(h.g.gap(h.g.riding,h.m.who("gupta"))<2&&speed(h.g.riding)<2,"she was not there");
  },
  leap(h){
    const {b,g}=h,to=(x,z,done,seconds,v=9)=>run(h,()=>({x,z}),done,seconds,p=>{b.path=[p];b.due=Infinity;b.for=p.x+","+p.z;const c=b.steer(p,{near:.5});return speed(g.riding)>v?{...c,y:-1,sprint:false}:{...c,sprint:false}});b.board("leap-bike");
    to(-123,268.6,()=>g.hero.x>-127,30,12);to(-121,292,()=>g.hero.z>286,20,6);to(-129,304,()=>gap(g.hero,{x:-129,z:304})<7,20,6);
    let bang=0;const end=g.time+20,far={x:-218,z:254};while(h.m.now&&g.time<end){if(!g.riding){b.step();continue}b.path=[far];b.due=Infinity;b.for="-218,254";const c=b.steer({...far,stop:false},{near:.5});b.step(g.riding.ground?{...c,y:1}:{y:1});if(!g.riding.ground)for(const e of g.events)if(e.kind==="crash"&&gap(e,g.hero)<6)bang=Math.max(bang,e.force)}
    assert.ok(bang<.1&&gap(g.hero,far)<34&&g.hero.y<4,"he hit something or came down elsewhere: "+[bang,g.hero.x,g.hero.y,g.hero.z].map(n=>n.toFixed(1)));
  },
  buoys(h){h.b.board("boat");
    // A hull slides on the way it was going, so the wheel looks at that as well. Too close and going past: straight on for a bit, and round again.
    const g=h.g,at=to=>Math.atan2(to.x-g.hero.x,to.z-g.hero.z);let out=0;run(h,()=>({...h.m.goal,stop:false}),()=>!h.m.now,230,to=>{
      const c=h.b.steer(to,{near:.5}),d=gap(to,g.hero),v=speed(g.riding),aim=h.b.path[0]??to,slip=v>5?wrap(at(aim)-Math.atan2(g.hero.vx,g.hero.vz)):0;out=d<13&&Math.abs(slip)>1?1:Math.max(0,out-dt);if(out)return {y:1};
      return h.b.back>0?c:{...c,x:Math.max(-1,Math.min(1,c.x-slip*1.6)),y:Math.abs(slip)>.5&&v>14?-1:c.y};
    })},
  rings(h){
    const {b,g,m}=h;b.board("trainer-plane");while(m.step===1){const r=m.goal;b.step(b.fly(r,r.y,44))}assert.ok(m.now,h.town.note?.text);const to={x:92,z:-300};
    while(g.riding){const d=gap(g.hero,to);if(d<75&&g.hero.y>45){b.step({jump:true});b.step()}else b.step(b.fly(to,95,44))}
    while(m.now){const s=g.hero.state,d=gap(g.hero,to);b.view=Math.atan2(to.x-g.hero.x,to.z-g.hero.z);b.step(s==="chute"?{y:d>4?1:0}:{jump:g.hero.vy<-8&&g.tick%2===0})}
  },
  race(h){const {b,g,m}=h;b.board("race-loan");b.go({x:-404,z:-214},3,{fast:false});while(m.step===0)b.step(speed(g.riding)>.5?{y:-1}:{});run(h,()=>({...m.goal,stop:false}),()=>!m.now,170,to=>{const c=b.steer(to,{near:.5});b.path=[to];return c})},
  rain(h){const {b,m}=h;b.board("nana-truck");run(h,()=>({x:m.go("van").x,z:m.go("van").z,stop:false}),()=>m.step===1,200);b.press("Shout",()=>m.go("van"),{seconds:30})},
};
for(const gig of gigs)test(gig.title+" can be won with the buttons a visitor has",()=>{
  const h=open(gig.id);h.take();assert.ok(h.town.todo);assert.ok(h.m.marker.on);plays[gig.id](h);won(h,300);assert.ok(h.log.lines.length>1,"nobody said a word");
});
// He leaves it all standing, and after a while is on the other side of town.
const fail=h=>{for(let t=0;t<400&&h.m.now;t+=dt){if(t>70&&t-dt<=70){const p=h.g.hero,far=[[-240,440],[60,-440]].sort((a,b)=>gap(p,{x:b[0],z:b[1]})-gap(p,{x:a[0],z:a[1]}))[0];if(p.ride)h.g.leave();Object.assign(p,{x:far[0],z:far[1],y:h.g.world.floor(...far,9),vx:0,vz:0,state:"foot"})}h.b.step()}h.b.step()};
for(const gig of gigs)test(gig.title+" lost to somebody who walks away gives him the same button for another go",()=>{
  const h=open(gig.id);h.take();fail(h);if(h.m.now){assert.fail(gig.id+" never ends for somebody who walked away: "+h.town.todo)}
  assert.ok(h.log.kinds.includes("fail:"+gig.id));assert.equal(h.g.cash,0);assert.equal(h.g.hero.stun,0);assert.ok(h.town.note.text.length<70);assert.equal(h.town.status.retry,gig.title);
  // Whoever still stands beside the one who hands it out can ask again. A few steps on it is the same button.
  if(h.g.prompt.text!=="Try again"){assert.equal(h.g.prompt.text,gig.ask);h.g.hero.x-=14;h.b.step()}assert.equal(h.g.prompt.text,"Try again");
  h.b.tap("act");assert.equal(h.m.now,gig);assert.ok(h.log.kinds.includes("start:retry"));assert.ok(gap(h.g.hero,{x:gig.at[0],z:gig.at[1]})<2);
  // Dropping it leaves nothing behind but the offer.
  h.m.drop();h.b.wait(1);assert.deepEqual([h.m.now,h.m.chasers.length,h.town.menu],[undefined,0,undefined]);assert.match(h.g.prompt?.text??"",new RegExp("^"+gig.ask));const {x}=h.g.hero;h.b.view=0;for(let i=0;i<60;i++)h.b.step({x:1});assert.ok(Math.abs(h.g.hero.x-x)>1,"he cannot walk away");
});
test("nobody is hurried: whoever stands beside the car he was sent to still has the job minutes later",()=>{
  for(const id of ["sprint","getaway","race","rings"]){const h=open(id);h.take();h.b.wait(150);assert.ok(h.m.now,id+" was taken away from him: "+h.town.note?.text)}
});
test("after a while the offer to try again goes away, and nothing else is in the way",()=>{
  const h=open("rings");h.take();fail(h);h.b.wait(15);assert.equal(h.m.lost,undefined);assert.equal(h.town.status.retry,undefined);const [x,z]=gigs.find(m=>m.id==="rings").at;Object.assign(h.g.hero,{x,z,y:h.g.world.floor(x,z,9)});h.b.wait(.5);assert.equal(h.g.prompt?.text,"Fly the rings");
});
test("a mission done before pays less, and the marker points at one still to do",()=>{
  const h=open("sprint",{missions:["sprint"]});assert.notEqual(h.m.marker.id,"sprint");h.take();assert.equal(h.m.marker.pay,100);assert.equal(h.m.marker.again,true);h.m.win();assert.equal(h.g.cash,100);
  const all=open("sprint",{missions:gigs.map(m=>m.id)});assert.equal(all.m.marker.id,"sprint","with all of them done it is the nearest");assert.deepEqual(all.town.save().missions.sort(),gigs.map(m=>m.id).sort());
});
test("the marker at the side says what, how far and for how much, and one press shows the way",()=>{
  const town=new Town(city),m=town.missions,b=new Bot(town);b.wait(.6);const {status}=town,s=status.mission;assert.ok(!s.on&&!s.led&&s.far>5&&s.pay>0&&s.title&&s.icon&&s.text);assert.equal(status.goal,undefined,"no arrows nobody asked for");assert.equal(status.todo,"");
  m.read();b.wait(.5);assert.ok(town.status.mission.led&&town.status.goal&&m.trail.path.length);assert.match(town.status.note,/\$\d/);m.read();b.wait(.2);assert.equal(town.status.goal,undefined);assert.equal(town.status.note,undefined);
  // In the middle of one the first press reminds him and the second drops it.
  m.start(gigs[0]);b.wait(.2);assert.ok(town.status.mission.on);m.read();assert.equal(m.now,gigs[0]);m.read();assert.equal(m.now,undefined);
});
test("the glass is told who is after him and what his money did",()=>{
  const town=new Town(city),g=town.game,b=new Bot(town);b.wait(.1);assert.deepEqual([town.status.chase.who,town.status.change],["",undefined]);g.cash+=40;b.step();g.cash+=5;b.step();assert.equal(town.status.change.by,45);b.wait(4);assert.equal(town.status.change,undefined);
  town.missions.tail(2);b.step();assert.deepEqual([town.status.chase.who,town.status.chase.count],["rivals",2]);town.missions.release();town.games.heat=6;b.wait(.2);assert.equal(town.status.chase.who,"patrol");
  const later=new Town(city,{cash:900});new Bot(later).wait(.1);assert.equal(later.status.change,undefined,"a save that opens is not a pay day");
});
test("on a first visit he stands on the beach at golden hour, moves in the frame of the first key, and something with an engine is a few steps away",()=>{
  const town=new Town(city),{game:g}=town,h=g.hero,b=new Bot(town),{x,z}=h;assert.equal(town.menu,undefined);assert.equal(h.state,"foot");assert.ok(town.sky.hour>16&&town.sky.hour<19.5,"it is "+town.sky.hour);
  b.view=h.yaw;b.step({y:1});assert.ok(Math.hypot(h.x-x,h.z-z)>0,"he waited");assert.ok(g.cars.some(c=>!c.driver&&["car","bike"].includes(specs[c.model].kind)&&gap(c,h)<16));assert.ok(g.actors.filter(a=>gap(a,h)<45).length>4,"nobody about");
});
test("everything anybody says is short, and written the way the rest is",()=>{
  const said=[];for(const f of ["gigs","missions"])for(const m of readFileSync(new URL("../city/"+f+".ts",import.meta.url),"utf8").matchAll(/"([^"\\\n]*[a-z] [^"\\\n]*)"/g))said.push(m[1]);assert.ok(said.length>90);
  for(const s of said){assert.ok(s.length<=150,s);assert.ok(!/[\u2013\u2014]|We Know/.test(s),s)}
});
test("a click looks or punches, and never goes through a door or takes a job",()=>{
  const {town,g,b,gig}=open("sprint");assert.equal(g.prompt.text,gig.ask);b.step({act:true,click:true});assert.equal(town.missions.now,undefined);assert.ok(g.hero.swing>0,"nor did it punch");b.wait(1);b.tap("act");assert.equal(town.missions.now,gig);
  town.missions.drop();const d=town.doors[0];town.enter(d);b.wait(.2);assert.equal(g.prompt.text,"Go outside");b.step({act:true,click:true});b.wait(.2);assert.ok(town.room,"a click put him out in the street");
});
test("Skeet waits where he can be seen, the words hold still, and the bar starts empty",()=>{
  const h=open("sprint");h.take();const {b,m,g}=h,said=[];h.b.watch.push(()=>{const t=h.town.todo;if(said.at(-1)!==t)said.push(t)});plays.sprint(h);
  const s=said.filter(Boolean);assert.deepEqual(s.map(t=>s.indexOf(t)).filter((n,i)=>n!==i&&i<3),[]);assert.equal(new Set(s).size,s.length,"the words went back and forth: "+s.join(" / "));assert.ok(s.some(t=>/go/i.test(t)&&!/Line up/.test(t)),"no word for the countdown");
  const again=open("sprint"),her=again.m.who("skeet"),c=again.g.vehicle("skeet-car"),to=again.m.go("sprint-loan");let from={x:her.x,z:her.z},far=0,sat=0;again.b.watch.push(()=>{if(!sat)far=Math.max(far,gap(her,from));from={x:her.x,z:her.z};if(c.board)sat=1});again.take();const at={x:c.x,z:c.z};again.b.wait(12);assert.ok(sat&&far<.2,"Skeet got to his car in a jump of "+far);assert.equal(c.driver,"skeet");assert.ok(gap(c,at)>8,"he never pulled out");assert.ok(c.z>-478+5&&Math.abs(c.x-24)<6,"he is out of the picture at "+c.x+", "+c.z);void to;
  again.b.board("sprint-loan");again.b.wait(.1);again.m.step=1;again.m.n.s=0;const r=again.g.riding;Object.assign(r,{x:24,z:-478});Object.assign(again.g.hero,{x:24,z:-478});assert.ok(again.m.marker.done<.01,"the bar begins at "+again.m.marker.done);void b;void m;void g;
});
test("the eyes open as soon as somebody says hang back",()=>{
  const h=open("valet");h.take();const {g,m,town,b}=h,c=m.go("purple");g.enter(g.cars.find(c=>!c.driver&&!c.keep&&specs[c.model].kind==="car"));b.wait(.1);
  for(const d of [18,14]){const r=g.riding;for(let i=0;i<3;i++){Object.assign(r,{x:c.x-Math.sin(c.yaw)*d,z:c.z-Math.cos(c.yaw)*d});Object.assign(g.hero,{x:r.x,z:r.z});b.step()}assert.match(town.todo,/Hang back/);assert.ok(m.n.seen>=.35&&m.n.seen<1,d+" m away it says "+m.n.seen)}
});
