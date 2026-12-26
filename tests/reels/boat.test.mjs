import test from "node:test";
import assert from "node:assert/strict";
import { shore } from "../../city/land.ts";
import { open,through } from "./run.mjs";

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),buoys=g=>g.plan.props.filter(p=>p.kind==="buoy");
// Steers at whatever the arrow points at, for as long as the step lasts. `thumb` is how late and how unsteady the visitor is.
const chase=({b,town,story:s,game:g},step,thumb=0)=>{const lag=[],end=g.time+150;while(s.step===step&&!s.film&&!town.menu&&s.started){
  assert.ok(g.time<end,"stuck at "+[g.hero.x,g.hero.z].map(Math.round)+", "+town.todo);const to=town.goal,last=step===3&&s.n.sight;if(!to){b.step();continue}
  let c=b.steer({...to,stop:last?undefined:false},{near:last?12:.1});if(thumb){lag.push(c);c={...(lag.length>thumb*12?lag.shift():{y:1})};c.x=(c.x??0)+Math.sin(g.time*2.3)*thumb*.3;c.sprint=false}b.step(c)}};
const play=(h,thumb=0)=>{for(let i=0;i<60&&!h.log.won;i++){if(h.story.film)h.film();else if(h.town.menu)h.retry();else if(h.story.started)chase(h,h.story.step,thumb);else h.b.wait(.1)}};
const tidy=t=>{const g=t.game;assert.equal(buoys(g).filter(p=>g.gone.has(p)&&!g.loose.some(o=>o.at===p&&o.gone<1e8)).length,0,"every buoy comes back up");
  assert.ok(gap(g.vehicle("boat"),{x:121,z:428})<4,"the launch waits by the quay");assert.equal(g.hero.state,"foot");assert.ok(gap(g.hero,g.actor("ferro"))<8,"he is back beside Ferro");assert.equal(t.story.sets.boat,undefined)};

test("the tour is won with a wheel and a throttle, and the harbour is left as it was found",()=>{
  const r=through("boat",h=>play(h),{seconds:240});assert.equal(r.retries,0);tidy(r.town);
  for(const id of ["boat-tour-7","boat-guest-5","boat-guest-8","boat-captain-1","boat-lights-4"])assert.ok(r.lines.includes(id),"nobody said "+id);
});
test("it plays the same for somebody who watches every film",()=>{const r=through("boat",h=>play(h),{seconds:320,films:"watch"});tidy(r.town);assert.ok(r.time<260,"it took "+r.time)});
test("a late and unsteady thumb gets there too",()=>{for(const thumb of [.6,1]){const r=through("boat",h=>play(h,thumb),{seconds:600});assert.ok(r.retries<4,"it took "+r.retries+" retries")}});

test("there is no clock while the ferry waits, and it runs from the moment she moves",()=>{
  const h=open("boat",{take:6,limit:400}),{b,story:s,game:g}=h;let was,moved=0;g.put(g.riding,352,120,0,0);
  for(let i=0;i<60*60;i++){b.step();assert.equal(s.n.left,undefined,"a clock for somebody who is not there")}
  const p=g.sets.get("ferry");g.put(g.riding,p.x+60,p.z-30,0,0);for(let i=0;i<60*4;i++){b.step();if(was!==undefined&&s.n.left<was)moved++;was=s.n.left}assert.ok(was>5&&moved>120,"it does not run: "+was+" "+moved);
});
test("the honest way round: every buoy is unhooked and every lamp is switched by hand",()=>{
  const r=through("boat",h=>{const {b,film,story:s,town,game:g}=h;
    // Comes alongside, stops, and presses the button.
    const by=(step,word,near)=>{while(s.step===step&&!s.film&&!town.menu&&s.started){const to=town.goal,c=g.riding;if(!to){b.step();continue}if(g.prompt?.text.includes(word)&&gap(g.hero,to)<near+4){b.tap("act");b.wait(.2);continue}const d=gap(g.hero,to),v=Math.hypot(c.vx,c.vz);b.step(d<near+3+v*.9?{y:v>2?-1:0}:b.steer({...to,stop:false},{near:.1}))}};
    film();by(1,"Unhook",7);film();chase(h,3);film();s.n.left=300;by(5,"Unhook",7);film();if(!h.town.menu)while(s.step===6&&!s.film){s.n.way=Math.min(s.n.way,24);by(6,"Switch",11)}film();
  },{seconds:900});
  assert.ok(r.lines.includes("boat-tour-8"),"Ferro notices");assert.equal(r.events.filter(e=>e.kind==="crash"&&e.force>.6).length,0);
});

test("too slow is a retry sheet, and the retry starts from the same harbour",()=>{
  for(const [take,words] of [[5,"buoys"],[6,"lamps"]]){
    const h=open("boat",{take,limit:900}),{b,town,story:s,game:g}=h,there=()=>JSON.stringify([s.step,town.todo,Math.round(g.hero.x),Math.round(g.hero.z),buoys(g).filter(p=>g.gone.has(p)).length,Math.round(s.n.left),[0,1,2,3,4].map(i=>g.sets.get("light"+i).on),g.hero.ride,g.cars.filter(c=>c.id.startsWith("cargo")).length]);
    b.wait(.1);const first=there(),said=new Set();assert.match(town.todo,new RegExp(words));assert.equal(g.hero.ride,"boat");
    for(let i=0;i<4;i++){for(let k=0;k<120&&!town.menu;k++)b.wait(1);assert.ok(town.menu,"nothing failed");said.add(town.menu.title);h.retry();assert.equal(there(),first)}
    assert.equal(said.size,3);
  }
});
test("every mark can be a cold start",()=>{for(const take of [1,3,5,6,7])through("boat",h=>play(h),{seconds:300,take})});

test("the boat is never lost, however he leaves it",()=>{
  const h=open("boat",{take:5,limit:400}),{b,town,story:s,game:g}=h;b.wait(1);b.off();assert.notEqual(g.hero.ride,"boat");assert.match(town.todo,/Back to the boat/);s.n.left=400;
  // He swims for it, a long way, and the boat gives up waiting before he does.
  const c=()=>g.vehicle("boat");for(let i=0;i<60*24;i++)b.step({y:1});assert.ok(gap(g.hero,c())<60,"the boat is "+gap(g.hero,c())+" away");assert.ok(shore(c().x,c().z)<0,"the boat is on dry land");
  b.board("boat");assert.match(town.todo,/Smash the buoys/);play(h);assert.ok(h.log.won);
});
test("the launch comes to him once and stays there, however long he stands on shore",()=>{
  const h=open("boat",{take:5,limit:400}),{b,story:s,game:g}=h;b.wait(1);b.off();s.n.left=300;const c=g.vehicle("boat");
  for(const [x,z] of [[96,360],[60,430]]){Object.assign(g.hero,{x,z,y:g.world.floor(x,z,40),vx:0,vy:0,vz:0,state:"foot"});let was=[c.x,c.z],far=gap(g.hero,c),moves=0;
    for(let i=0;i<60*45;i++){b.step();if(Math.hypot(c.x-was[0],c.z-was[1])>5){moves++;assert.ok(gap(g.hero,c)<far,"it went away from him")}was=[c.x,c.z];far=gap(g.hero,c)}
    assert.ok(moves<=1,"it jumped "+moves+" times")}
});
test("a minute of doing nothing, the map, a reset and walking about do no harm",()=>{
  const h=open("boat",{take:1,limit:500}),{b,town,story:s}=h;b.wait(60);assert.equal(s.step,1);assert.equal(town.menu,undefined);b.tap("reset");b.wait(1);b.off();b.wait(3);b.board("boat");
  // Straight up the sand at full speed.
  for(let i=0;i<60*12;i++)b.step(b.steer({x:96,z:200,stop:false}));play(h);assert.ok(h.log.won);tidy(town);
});
test("the lamps are all on hold when she stops, and the crew keeps its seats",()=>{
  const h=open("boat",{take:6,limit:200}),{b,story:s,game:g}=h;b.watch.push(()=>{if(s.step!==6||s.film)return;const c=g.vehicle("boat");for(const id of ["guest1","invoice"])assert.ok(gap(g.actor(id),c)<2,id+" fell out")});
  chase(h,6);assert.ok([0,1,2,3,4].every(i=>g.sets.get("light"+i).on));assert.ok(g.sets.get("ferry").x<290);
});
test("whatever he hits, somebody has a line for it",()=>{
  for(const take of [1,3,5]){const h=open("boat",{take,limit:200}),{b,game:g}=h;b.wait(9);const c=g.vehicle("boat");
    // Straight at the harbour wall, again and again, then off the map and very slowly back.
    for(let i=0;i<8;i++){g.put(c,150,449,0,0);for(let k=0;k<240;k++)b.step({y:1,sprint:true})}g.put(c,440,540,1,0);for(let k=0;k<600;k++)b.step({y:k<200?1:0});
    assert.ok(h.log.lines.some(l=>take===3?l==="boat-vale-2":/boat-(bump|wrong|slow)/.test(l)),"nobody minded: "+h.log.lines.join())}
});
test("it is the same man all along: he sleeps under the hat, and takes it off himself",()=>{
  const h=open("boat",{take:1,films:"watch",limit:300}),{b,story:s,game:g}=h,seen=[];const vale=()=>g.actor("vale"),c=()=>g.vehicle("boat");
  b.watch.push(()=>{if(s.step>3)return;const v=vale();assert.ok(gap(v,c())<2,"nobody in his seat at step "+s.step);assert.equal(v.hold,"hat");if(seen.at(-1)!==v.clip)seen.push(v.clip)});
  chase(h,1);h.film();b.wait(1);assert.deepEqual(seen,["slump","sit"]);assert.ok(!g.actor("guest2"));
});
test("the reveal is aimed from its first picture, however hard she was turning",()=>{
  const aim=(s,c)=>{const [x,y,z,tx,ty,tz]=s.film.view(s),a=Math.atan2(tx-x,tz-z)-c.yaw;return [Math.atan2(Math.sin(a),Math.cos(a)),Math.atan2(ty-y,Math.hypot(tx-x,tz-z))].map(n=>n*180/Math.PI)};
  for(const lean of [-.35,.35]){const h=open("boat",{take:1,films:"watch",limit:200}),{b,story:s,game:g}=h,c=g.vehicle("boat"),seen=[];chase(h,1);Object.assign(c,{roll:lean,spin:-lean*3});
    while(s.film.i<1){b.step();if(!s.film.i)seen.push(aim(s,c))}const end=seen.at(-1);for(const [i,p] of seen.entries())assert.ok(Math.hypot(p[0]-end[0],p[1]-end[1])<8,"picture "+i+" is "+[p[0]-end[0],p[1]-end[1]].map(Math.round)+" degrees off")}
});
test("Take him to his yacht can be read, and is not over until he is at the stern",()=>{
  const h=open("boat",{take:3,films:"watch"}),{b,town,story:s,game:g}=h,yacht={x:352,z:160};let shown=0,last=99;b.watch.push(()=>{if(s.step===3)last=gap(g.hero,yacht);if(town.todo==="Take him to his yacht")shown+=1/60});
  chase(h,3);assert.ok(shown>2.5,"on screen for "+shown);assert.ok(last<12,"it ends "+last+" m away");
  // The first picture has all of it in, and he is on his feet on his own deck before anybody cuts to him.
  while(s.film.i<1){b.step();const [x,y,z]=s.film.view(s);assert.ok(s.film.i||y>5&&gap({x,z},yacht)>35)}
  const v=g.actor("vale");assert.ok(v.y>.6&&!["sit","slump"].includes(v.clip)&&!v.hold,"still sitting: "+v.clip);
});
test("the ferry stops a metre short of a boat that has turned to face her",()=>{
  const h=open("boat",{take:6,films:"watch"}),{b,story:s,game:g}=h;chase(h,6);let near=99,lift=0;
  while(s.film?.i<1){b.step();const p=g.sets.get("ferry"),c=g.vehicle("boat");near=Math.min(near,c.x-2.9-(p.x+17.4));lift=Math.max(lift,c.y)}
  assert.ok(near>.6&&near<2.5,"she stops at "+near);assert.ok(lift>.3,"no wash");assert.ok(Math.cos(g.vehicle("boat").yaw+Math.PI/2)>.95);
});
test("the chase has its song from the moment she moves, a retry has it at once, and the last lamp ends it",()=>{
  const h=open("boat",{take:6,limit:400}),{story:s,log}=h,cues=()=>log.events.filter(e=>e.kind==="cue").map(e=>e.what);assert.equal(s.song,"");
  chase(h,6);const c=cues();assert.equal(c.filter(w=>w==="music:build").length,1);assert.ok(c.lastIndexOf("hush")>c.indexOf("music:build"),"it plays on after the last lamp");h.film();assert.equal(s.song,"");
  const k=open("boat",{take:6,limit:400}),near=n=>{for(let i=0;i<60*n;i++){const p=k.game.sets.get("ferry");k.game.put(k.game.riding,p.x+60,p.z-30,0,0);k.b.step()}};near(3);assert.equal(k.story.song,"take");
  for(let i=0;i<200&&!k.town.menu;i++)k.b.wait(1);k.retry();near(.5);assert.equal(k.story.song,"take");
});
test("her two warning horns reach him from the far side of the bay",()=>{
  const h=open("boat",{take:5,limit:400}),{b,story:s,game:g}=h,heard=[],p=g.riding;b.watch.push(()=>{for(const e of g.events)if(e.what==="ferry")heard.push(gap(e,g.hero))});
  const far=()=>{g.put(p,20,-344,0,0);b.wait(.1);assert.ok(gap(g.hero,{x:200,z:389})>600)};far();s.n.left=30.2;b.wait(.5);assert.equal(heard.length,1);
  for(const o of buoys(g))g.smash(o,0,0);b.until?.(()=>s.step>5,undefined,{seconds:5});b.wait(1);assert.equal(heard.length,2);assert.ok(heard.every(d=>d<140),heard.join());
});
test("the first picture after the yacht has everybody in the boat, and nothing to press",()=>{
  const h=open("boat",{take:4,limit:60}),{story:s,game:g,b}=h;b.wait(1);while(s.film){assert.equal(g.prompt,undefined);b.step()}
  const c=g.vehicle("boat");assert.equal(s.step,5);assert.equal(g.prompt,undefined);assert.ok(Math.hypot(g.hero.x-c.x,g.hero.z-c.z)<.1,"he is not in his boat");for(const id of ["guest1","invoice"]){const a=g.actor(id);assert.ok(Math.hypot(a.x-c.x,a.z-c.z)<2,id+" sits on the water")}
});
