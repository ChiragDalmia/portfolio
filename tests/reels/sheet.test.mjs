// Call Sheet, played start to finish with a visitor's own buttons.
import test from "node:test";
import assert from "node:assert/strict";
import { lane } from "../../city/rooms.ts";
import { bays,limits,load,rule } from "../../city/school.ts";
import { idle } from "../../city/game.ts";
import * as story from "../../city/reels/index.ts";
import { Town } from "../../city/town.ts";
import { Bot } from "../bot.mjs";
import { city,open,through } from "./run.mjs";

const wrap=r=>Math.atan2(Math.sin(r),Math.cos(r)),gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const away=(h,step=1)=>h.b.until(()=>h.story.step!==step||h.story.film,()=>h.town.goal,{near:5,seconds:150});
// One drum, by name, to a bay.
const carry=({b,town},d,bay=d.is%4)=>{b.press("Pick up the "+load[d.is].toLowerCase(),()=>({x:d.x,z:d.z}),{near:.3,seconds:20});b.press("Put it with "+bays[bay].toLowerCase(),town.school.bay(bay),{near:1,seconds:20})};
const sort=h=>{h.b.wait(.4);for(;;){const s=h.town.school,q=h.game.hero,d=s.now==="labels"&&s.drums.filter(d=>!d.done&&!d.busy).sort((a,b)=>gap(a,q)-gap(b,q))[0];if(!d)break;carry(h,d)}h.b.wait(.1)};
// Along the painted line, looking a little way ahead.
const lap=({b,town,game},cap=12,off=0)=>{
  let t=0;const s=town.school;while(s.now==="cones"&&!s.over){
    const r=town.room,c=game.riding;if(!r||!c)break;const q=r.local(c),v=Math.hypot(c.vx,c.vz);let best=1e9,near=t;for(let k=Math.max(0,t-.3);k<t+1;k+=.03){const [x,z]=lane(k),d=Math.hypot(x-q.x,z-q.z);if(d<best){best=d;near=k}}t=near;
    const [x,z]=lane(Math.min(11,t+.25+v*.022)),w=r.at(x+off,z),a=wrap(Math.atan2(w.x-c.x,w.z-c.z)-c.yaw);b.step({...idle,y:v<cap*(Math.abs(a)>.5?.6:1)?1:v>cap+2?-1:0,x:Math.max(-1,Math.min(1,-a*2.6))});
  }
};
const play=h=>{h.film();away(h);h.film();sort(h);h.film();h.film();h.b.wait(.3);lap(h);h.film()};
const end=h=>{for(let i=0;i<40&&!h.log.won;i++)if(h.story.film)h.film();else h.b.wait(.25)};
// Everything the scene brought is taken away again once he has gone.
const tidy=({town,game})=>{for(const id of ["bays","ninth","cart","photos","drum0","plate6","mat","course","dolly","crane","twin","ferry"])assert.ok(!game.sets.has(id),id+" was left behind");assert.equal(town.school.now,"")};

test("the scene is played through, watched and skipped, in good time",()=>{
  const a=through("sheet",play,{seconds:420}),b=through("sheet",play,{seconds:500,films:"watch"});
  assert.equal(a.retries+b.retries,0);assert.ok(a.time<200,"skipped it took "+a.time);assert.ok(b.time<330,"watched it took "+b.time);
  for(const id of ["chair-3","chair-4","chair-5","chair-6","ride-0","ride-4","ride-6","door-1","door-2","door-6","plates-4","cones-1","card-5"])assert.ok(b.lines.includes("sheet-"+id),"never said "+id);
  for(const c of ["labels","cones"])assert.ok(a.town.certs.has(c));console.log("skipped",a.time.toFixed(0),"s, watched",b.time.toFixed(0),"s");
});
test("no film keeps his hands off for more than twenty seconds",()=>{
  const h=open("sheet",{films:"watch"});const took=[];let film;h.b.watch.push(()=>{if(h.story.film!==film){film=h.story.film;if(film)took.push([h.story.step,0])}if(film)took.at(-1)[1]=film.age});play(h);end(h);assert.equal(took.length,5);for(const [step,t] of took)assert.ok(t<20.05,"film "+step+" took "+t);
});
test("every mark is a place to wake up in, and it is the same place",()=>{
  for(const take of [1,3,6]){
    const cold=open("sheet",{take});cold.b.wait(.5);const warm=open("sheet");if(take>=1)warm.film();if(take>=3){away(warm);warm.film()}if(take>=6){sort(warm);warm.film();warm.film()}warm.b.wait(.5);
    assert.equal(warm.story.step,cold.story.step);assert.deepEqual([...warm.game.sets.keys()].filter(k=>!/^(lot|photos|tenth|frames|view|cross|notice)$/.test(k)).sort(),[...cold.game.sets.keys()].filter(k=>!/^(lot|photos|tenth|frames|view|cross|notice)$/.test(k)).sort());
    if(take<6)for(const id of ["khan","moxie","invoice"]){const p=warm.game.city?.actor?.(id)??warm.game.actor(id),q=cold.game.city?.actor?.(id)??cold.game.actor(id);assert.ok(gap(p,q)<.6,take+" "+id+" stands somewhere else")}
    if(take===1)away(cold);if(take<=1)cold.film();if(take<=3){sort(cold);cold.film();cold.film()}cold.b.wait(.3);lap(cold);cold.film();end(cold);assert.ok(cold.log.won,"not from "+take);
  }
});
test("a save made in the middle of a film opens on that film, and never on a test he has passed",()=>{
  for(const take of [2,4,5,7]){
    const h=open("sheet",{take});h.b.wait(.3);assert.equal(h.story.step,take);assert.ok(h.story.film,"no film at "+take);assert.equal(h.story.take,take);
    if(take<3){h.film();sort(h)}if(take<5)h.film();if(take<6){h.film();h.b.wait(.3);lap(h)}h.film();end(h);assert.ok(h.log.won,"not from "+take);
  }
});
test("with a drum in his arms he is shown the way to the bays, and before that both the drums and the bays are ahead of him",()=>{
  const h=open("sheet",{take:3}),{b,town,game:g}=h,s=town.school;b.wait(.4);
  const ahead=p=>Math.abs(wrap(Math.atan2(p.x-g.hero.x,p.z-g.hero.z)-g.hero.yaw));assert.ok(s.drums.every(d=>ahead(d)<.5));assert.ok([0,1,2].every(i=>ahead(s.bay(i))<.65));assert.match(town.note.text,/bays are by the sea/);
  const d=s.drums[0];b.press("Pick up the "+load[d.is].toLowerCase(),()=>({x:d.x,z:d.z}),{near:.3,seconds:20});assert.ok(s.held);assert.ok(town.goal.x>62&&gap(town.goal,g.hero)>7,"no arrow with a drum");assert.ok([0,1,2,3].every(i=>gap(town.goal,s.bay(i))>3),"it gives the answer away");
});
test("he knows the cart when he can see it",()=>{
  const h=open("sheet"),{b,game:g}=h;let seen=0;b.watch.push(()=>{for(const e of g.events)if(e.kind==="line"&&e.who==="sheet-labels-2"){const c=g.sets.get("cart");seen++;assert.ok(gap(c,g.hero)<16.1&&Math.abs(wrap(Math.atan2(c.x-g.hero.x,c.z-g.hero.z)-g.view))<.5,"it is behind him")}});
  h.film();away(h);h.film();sort(h);assert.equal(seen,1);
});
test("the plates have no music under them, and it is back when Khan has said his line, watched or skipped",()=>{
  for(const films of ["watch","skip"]){
    const h=open("sheet",{take:3,films});sort(h);h.film();const all=h.log.events.map(e=>e.kind==="line"?e.who:e.kind==="cue"?e.what:""),a=all.indexOf("hush"),b=all.lastIndexOf("back");
    assert.ok(b>a,films+": the band never comes back");if(films==="watch")assert.ok(a>=0&&a<all.indexOf("sheet-plates-4")&&b>all.indexOf("sheet-plates-4"),"tin with a tune");
  }
});
test("he is told to stop where he has to stop",()=>{
  const h=open("sheet",{take:1}),{b,story:s}=h,said=new Set();b.watch.push(()=>{if(s.step===1&&!s.film&&h.game.riding&&gap(h.game.hero,{x:49,z:-183})<25&&Math.hypot(h.game.riding.vx,h.game.riding.vz)>6)said.add(h.town.todo)});away(h);assert.deepEqual([...said],["Stop at Safe Enough"]);
});
test("the cone rules are up when he gets the wheel, there is a song, and it ends with the pass and no classroom",()=>{
  const h=open("sheet",{take:5}),{b,town,story:s}=h;h.film();b.wait(.1);assert.equal(s.step,6);assert.equal(town.note.text,rule);assert.ok(town.note.until-h.game.time>6);assert.equal(s.song,"strip");assert.ok(s.heat<.7);assert.ok(h.log.events.some(e=>e.kind==="cue"&&e.what==="hit"),"it opens with a verse");
  town.school.time=limits.cones-6;b.wait(.1);assert.ok(s.heat>.8,"nobody is worried");town.school.time=0;
  town.school.pass("cones");assert.equal(s.step,7);assert.equal(s.song,"");assert.equal(s.film.dark,1);b.step();assert.equal(town.room,undefined);assert.ok(s.film.dark>.9);
});
test("the bill for a cone is true, whether one fell or not",()=>{
  for(const hit of [false,true]){
    const h=open("sheet",{take:5}),{b,town,log}=h,c=town.school;h.film();b.wait(.3);
    if(hit){c.hits=1;c.hear("cone",0)}else{b.wait(8);assert.ok(!log.lines.some(l=>l.startsWith("sheet-cones-2")||l.startsWith("sheet-cones-3")));c.time=0;c.gate=7}
    b.wait(8);assert.ok(log.lines.some(l=>l.startsWith(hit?"sheet-cones-2":"sheet-cones-3")),log.lines.join("|"));assert.ok(!log.lines.some(l=>l.startsWith(hit?"sheet-cones-3":"sheet-cones-2")));
  }
});
test("a wrong bay costs time, a slow hand costs the take, and it all starts again by itself",()=>{
  const h=open("sheet",{take:3}),s=h.town.school;h.b.wait(.4);const d=s.drums[0],t=s.time;carry(h,d,(d.is+1)%4);assert.ok(s.time-t>=5);assert.ok(h.game.sets.has("cloud"+(d.is+1)%4),"no cloud");h.b.wait(1.5);
  assert.ok(gap(d,d.home)<.6,"the drum did not come home");assert.ok(!h.game.sets.has("cloud"+(d.is+1)%4));assert.ok(h.log.lines.some(l=>l.startsWith("sheet-bad-")));
  h.b.wait(limits.labels+3);assert.equal(s.tries,1);assert.equal(h.town.menu,undefined);assert.equal(s.now,"labels");assert.ok(s.time<3);sort(h);h.film();h.film();h.b.wait(.3);
  // Flat out through the first corners, and then properly.
  assert.equal(s.now,"cones");for(let i=0;i<2000&&!s.over;i++)h.b.step({...idle,y:1,x:Math.sin(i*.05)});assert.ok(s.over>0);const lost=h.game.time;while(s.over)h.b.step();assert.ok(h.game.time-lost<2);assert.equal(s.now,"cones");assert.equal(h.town.room.kind,"yard");
  lap(h);h.film();end(h);assert.ok(h.log.won);
});
test("old certificates do not skip the scene",()=>{
  const h=open("sheet",{save:{certs:["labels","cones","course"]}});play(h);end(h);assert.ok(h.log.won);
});
test("nobody can lose it: a drowned car, a long walk and a step out of the yard all lead back",()=>{
  const h=open("sheet",{take:1}),{b,game:g,town,story}=h;b.wait(1);
  // It ends up in the sea with him in it, and he swims for it.
  g.put(g.vehicle("stunt"),170,-120,0);b.until(()=>g.hero.ride!=="stunt",undefined,{seconds:20});b.until(()=>g.hero.ground&&g.hero.state==="foot",{x:80,z:-120},{seconds:90});b.wait(2);
  assert.ok(gap(g.vehicle("stunt"),g.hero)<140);b.board("stunt",{seconds:60});assert.equal(story.step,1);away(h);h.film();
  // In the middle of the test he goes for a walk.
  b.wait(.4);b.go({x:60,z:-140},2);b.wait(.5);assert.equal(town.school.now,"");assert.ok(!g.sets.has("drum0"));b.go({x:60,z:-193},2);b.wait(.4);assert.equal(town.school.now,"labels");sort(h);h.film();h.film();b.wait(.3);
  // Getting out of the car among the cones is another take, not a way out.
  b.step({y:1});b.off();b.wait(2.4);assert.equal(town.school.now,"cones");assert.equal(g.hero.state,"ride");lap(h);h.film();end(h);assert.ok(h.log.won);
});
test("the pavement is clean again once he has moved on",()=>{
  const h=open("sheet");play(h);end(h);assert.ok(h.log.won);h.b.until(()=>gap(h.game.hero,{x:60,z:-196})>165,{x:28,z:0},{seconds:120});h.b.wait(3);tidy(h);
});
test("the set is dressed and Khan is in his chair before he gets there",()=>{
  const town=new Town(city,{name:"Max",mission:story.missions.findIndex(m=>m.id==="sheet")}),s=town.story,g=town.game,b=new Bot(town);s.load(story);s.resume();s.prompt=false;
  g.hero.ride="";g.hero.state="foot";Object.assign(g.hero,{x:-60,z:350});b.wait(.5);assert.ok(!s.started&&!s.film);
  assert.ok(g.sets.has("lot"));for(const id of ["hand1","hand2"])assert.ok(s.extras.has(id),id+" is late for work");const k=s.who("khan");assert.ok(gap(k,{x:-118,z:340})<1,"Khan is not in his chair");
  // And he stays in it when somebody walks up.
  b.go({x:-100,z:346},2);assert.ok(gap(s.who("khan"),{x:-118,z:340})<1);
});
test("nobody sells parcels from a bay, and the arrow never goes out during the test",()=>{
  const h=open("sheet",{take:3}),{b,town}=h;b.wait(.5);
  for(const i of [0,1,2,3]){const p=town.school.bay(i);assert.ok(gap(h.story.who("moxie"),p)>5.5,"Moxie stands in the way of bay "+i)}
  for(const z of [-160,-140]){b.go({x:60,z},2);b.wait(.3);assert.ok(town.goal,"no arrow at "+z)}assert.ok(gap(town.goal,{x:59.6,z:-199})<.1);assert.equal(town.school.now,"");
});
test("what he is told when a take is lost is what happened",()=>{
  const h=open("sheet",{take:3}),{b,town}=h,s=town.school,said=[];const was=town.tell.bind(town);town.tell=t=>{said.push(t);was(t)};b.wait(.4);
  // Until the clock has run out, and the drums are back.
  const late=n=>{for(let i=0;i<4000&&(s.tries<n||s.over);i++)b.step();assert.equal(s.tries,n)};const d=s.drums[0];b.press("Pick up the "+load[d.is].toLowerCase(),()=>({x:d.x,z:d.z}),{near:.3,seconds:20});late(1);assert.ok(said.some(t=>/judging you/.test(t)),"slow: "+said.join("|"));
  for(let i=0;i<2;i++)carry(h,s.drums[i],(s.drums[i].is+1)%4);said.length=0;late(2);assert.ok(said.some(t=>/cloud|introduced/.test(t)),"clouds: "+said.join("|"));
  assert.ok(!said.some(t=>/cone/i.test(t)));
});
test("he has his hands on the drum, and the yellow plate stops the right way up at Khan's feet",()=>{
  const h=open("sheet",{take:3,films:"watch"}),{game:g,story:s}=h;let rolled=0;sort(h);
  while(s.film&&s.step===4){if(s.film.i===0){const p=g.sets.get("ninth");assert.ok(p.z<g.hero.z-.6,"he is inside the drum");assert.ok(p.z>g.hero.z-.8,"he cannot reach it");rolled++}h.b.step();if(s.film?.i===4){const p=g.sets.get("plate6"),k=s.who("khan");assert.ok(p.on&&gap(p,k)>.6&&gap(p,k)<1.4,"plate "+gap(p,k));assert.ok(Math.abs(wrap(p.yaw+Math.PI/2))<.05)}}
  assert.ok(rolled>30);
});
test("somebody who dawdles is teased, and the clock runs no faster for it",()=>{
  // `n.slow` is the speed of the whole picture, so nothing in the scene may count in it while he plays.
  const {b,town,story,log}=open("sheet",{take:3});b.watch.push(()=>assert.ok(!story.n.slow,"the picture runs at "+story.n.slow));b.wait(.4);const d=town.school.drums[0];b.press("Pick up the "+load[d.is].toLowerCase(),()=>({x:d.x,z:d.z}),{near:.3,seconds:20});b.wait(limits.labels-8);
  assert.ok(log.lines.filter(l=>l.startsWith("sheet-slow-")).length>1);
});
test("anywhere in a bay the button puts the drum down, whoever stands near",()=>{
  const h=open("sheet",{take:3}),{b,town,game:g}=h,s=town.school;b.wait(.4);const d=s.drums.find(d=>d.is%4===3);b.press("Pick up the "+load[d.is].toLowerCase(),()=>({x:d.x,z:d.z}),{near:.3,seconds:20});
  for(let i=0;i<4;i++){const p=s.bay(i);for(const x of [-1.2,0,1.2])for(const z of [-1.2,0,1.2]){Object.assign(g.hero,{x:p.x+x,z:p.z+z,vx:0,vz:0});b.step();assert.match(g.prompt?.text??"",/^Put it with/,"bay "+i+" says "+g.prompt?.text)}}
});
test("everybody in the yard stands on the ground, and three cones or a walk is what he is told",()=>{
  const h=open("sheet",{take:6}),{b,town,game:g}=h,s=town.school,said=[];const was=town.tell.bind(town);town.tell=t=>{said.push(t);was(t)};b.wait(1);assert.equal(town.room.kind,"yard");
  for(const id of ["khan","moxie","invoice","grip","painter","judge0","judge1","judge2"])assert.ok(Math.abs(g.actor(id).y-town.room.y)<.35,id+" is at "+(g.actor(id).y-town.room.y));
  for(let i=0;i<2000&&!s.over;i++)b.step({...idle,y:1,x:Math.sin(i*.05)});assert.ok(said.some(t=>/Too many cones down/.test(t))===s.hits>2,said.join("|"));while(s.over)b.step();
  said.length=0;b.step({y:1});b.off();b.wait(.5);assert.ok(said.some(t=>/Back in the car/.test(t)),said.join("|"));
});
test("the cone course gets kinder after three lost takes and again after six, and says how it is done",()=>{
  const h=open("sheet",{take:6}),{b,town}=h,s=town.school,said=[],was=town.tell.bind(town);town.tell=t=>{said.push(t);was(t)};b.wait(1);
  for(const [cones,left] of [[2,26],[2,26],[2,26],[3,31],[3,31],[3,31],[5,41],[5,41]]){
    assert.deepEqual([s.left,s.todo.endsWith(" of "+cones)],[left,true],s.tries+" lost: "+s.todo);s.hits=cones;b.wait(.1);assert.ok(!s.over);s.hits++;b.wait(.1);assert.ok(s.over);assert.match(said.at(-1),/Brake before the gate|Slow in, quick out/);while(s.over)b.step();
  }
  assert.equal(said.filter(t=>/three cones now/.test(t)).length,1);assert.equal(said.filter(t=>/five cones now/.test(t)).length,1);s.time=33;b.wait(.1);assert.ok(!s.over);s.time=0;lap(h);assert.ok(town.certs.has("cones"));
});
test("a new film never opens under the last thing said, and Vale has turned to us by the end of his shot",()=>{
  const h=open("sheet",{take:3,films:"watch"}),{b,town,story:s}=h;b.wait(.4);s.say("sheet-slow-1",0);b.wait(.3);assert.ok(s.line);town.school.pass("labels");for(let i=0;i<9&&!s.film;i++)b.step();assert.equal(s.step,4);assert.notEqual(s.line?.id,"sheet-slow-1");
  const v=open("sheet",{films:"watch"}),f=v.story;let look;while(f.film&&f.film.i<3){if(f.film.i===2){const a=f.who("vale"),[x,,z]=f.film.view(f);look=Math.abs(wrap(a.yaw-Math.atan2(x-a.x,z-a.z)));assert.ok(!a.hold,"a pen again")}v.b.step()}assert.ok(look<.2,"he looks past us by "+look);
});
