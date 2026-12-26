// "Second Unit", played with the buttons a visitor has: five posters, one class, a driving lesson and a film.
import test from "node:test";
import assert from "node:assert/strict";
import { open,through } from "./run.mjs";

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),said=(l,id)=>l.filter(n=>n===id).length;
const order=["Sign everybody up","Check who they are","Show them how","Call the register","Test them","Hand out the passes"];
// Sits through one film, or presses past it. The class is a film with questions in it, so it is not waited for here.
const film=(h,watch)=>{const {b,story:s}=h,at=s.step;while(s.step===at&&s.film&&!h.town.menu){if(watch||s.film.age<=.6)b.step();else{b.step({act:true});b.step()}}};
const blue=s=>()=>s.go("blue");
// Round the boards. `top` is how fast he dares, `stop` is whether he pulls over for the patrol.
export function posters(h,{fast=true,stop=false}={}){
  const {b,story:s,game:g,town}=h;let n=0,held=false;if(s.step===3&&g.hero.ride!=="blue")b.press("Get in with Nico",blue(s));
  while(s.step===3&&!town.menu&&n++<60*300){
    if(stop&&town.games.cops.length){b.step({y:Math.hypot(g.hero.vx,g.hero.vz)>.5?-1:0});continue}
    if(g.prompt?.text==="Slap one up"){held=!held;b.step({act:held});continue}held=false;
    const to=s.goal;b.step(to?b.steer({...to,stop:true},{fast,near:3}):{});
  }
}
// The class, in the order given.
export function class_(h,list=order,how={}){
  const {b,town,story:s}=h;let n=0;const l=[...list];
  while(s.step===5&&!s.failed&&n++<60*200){if(town.menu?.title==="One safe convoy"&&l.length)b.choose(l.shift());else if(how.watch||!(s.film?.i>0))b.step();else film(h)}
}
// The door, the lesson, and the one press that lets him go.
export function lesson(h,how={}){
  const {b,story:s}=h;b.press("Hold the driver's door",()=>s.goal);while(s.step===6)b.step();film(h,how.watch);b.press("Pat the roof",()=>s.goal);while(s.step===8)b.step();film(h,how.watch);
}
export function drivein(h,{idle=false,up=false,out=false,late=false}={}){
  const {b,story:s,game:g}=h;for(const [x,z] of [[-331,108],[-331.3,92],[-330,83],[-328.9,74]])b.until(()=>gap(g.hero,{x,z})<3.5||s.step!==11,{x,z},{fast:false,near:.5});while(Math.hypot(g.hero.vx,g.hero.vz)>.6)b.step({y:-1});b.wait(1);
  if(s.step!==11||idle)return;b.press("Get down",g.hero);if(out){while(!s.failed&&s.step===11)b.step({y:-1});return}
  let n=0;while(s.step===11&&!s.failed&&n++<60*90){if(!up&&g.prompt?.text==="Pull Khan down")b.tap("act");else if(late&&s.todo==="Watch the end of the film")b.step(b.steer({x:-331.3,z:200},{fast:false}));else b.step()}
}
export function play(h,how={}){
  const {b,story:s}=h;film(h,how.watch);b.until(()=>s.step!==1,()=>s.goal,{fast:false,near:2});film(h,how.watch);posters(h,how);film(h,how.watch);class_(h,order,how);lesson(h,how);
  if(!s.game.hero.ride)b.press("Get in with Khan",blue(s));b.until(()=>s.step!==10,()=>s.goal);drivein(h,how);
}

// The rest of the mission from wherever it stands.
const rest=(h,how)=>{const {b,story:s}=h;lesson(h);if(!s.game.hero.ride)b.press("Get in with Khan",blue(s));b.until(()=>s.step!==10,()=>s.goal);drivein(h,how);while(s.film)b.step()};

test("won at the first try by somebody who can play",()=>{
  const r=through("unit",play,{seconds:420});assert.equal(r.retries,0);for(const id of ["unit-paste-1","unit-paste-2","unit-cart-2","unit-load-3"])assert.equal(said(r.lines,id),1,id+", however fast he is");console.log("unit in "+r.time.toFixed(0)+" s with films skipped");
});
test("every film watched, driving gently and stopping for the patrol",()=>{
  let long=0,run=0;const r=through("unit",h=>{h.b.watch.push(()=>{const c=h.story.film&&h.story.step!==5;run=c?run+1/60:0;long=Math.max(long,run)});play(h,{watch:true,fast:false,stop:true})},{seconds:600,films:"watch"});
  assert.ok(long<20.1,"no more than twenty seconds without the wheel, not "+long.toFixed(1));assert.ok(r.retries<=1);
  for(const id of ["unit-load-2","unit-paste-0","unit-row-1","unit-row-4","unit-hide-7","unit-hide-8","unit-hide-12","unit-hide-13","unit-lesson-1","unit-lesson-7","unit-loop-3"])assert.equal(said(r.lines,id),1,id);
  for(const id of ["unit-radio-2","unit-radio-4"])assert.ok(said(r.lines,id)<=1,"Vale never says it twice");
  console.log("unit in "+r.time.toFixed(0)+" s with every film, longest film "+long.toFixed(1)+" s, "+r.retries+" retries");
});
test("the paste clock waits for the car, and the car is the only thing on offer",()=>{
  const h=open("unit",{limit:500}),{b,town,story:s,game:g}=h;film(h);b.until(()=>s.step!==1,()=>s.goal,{fast:false,near:2});film(h);assert.equal(s.step,3);assert.equal(g.hero.ride,"");
  for(let i=0;i<60*12;i++){b.step();assert.equal(s.n.left,undefined);assert.equal(g.prompt?.text,"Get in with Nico")}assert.equal(s.todo,"Get in with Nico");
  b.tap("act");assert.equal(g.hero.ride,"blue");for(let i=0;i<60*6;i++){b.step();assert.equal(s.n.left,undefined);assert.ok(!/Nana|Moxie/.test(g.prompt?.text??""),g.prompt?.text)}
  assert.match(s.todo,/paste/);assert.equal(s.now.clock,"Paste");for(let i=0;i<120;i++)b.step({y:1});assert.ok(s.n.left>29&&s.n.left<32,"it runs once he has moved");assert.ok(!town.menu);
});
test("standing still loses kindly, and the next take can be won",()=>{
  const h=open("unit",{take:3,limit:500}),{b,town,story:s}=h;for(let k=0;k<2;k++){for(let i=0;i<40;i++)b.step({y:1});for(let i=0;i<60*90&&!town.menu;i++)b.step();assert.ok(town.menu,"the paste dries");h.retry()}
  assert.equal(s.step,3);assert.equal(town.game.cash,0);posters(h);assert.equal(s.step,4,"five posters after two bad takes");
});
test("three wrong answers dismiss the class, and then it is put right",()=>{
  const h=open("unit",{take:5,limit:500}),{town,story:s}=h;class_(h,["Test them","Hand out the passes","Sign everybody up","Hand out the passes"]);assert.ok(town.menu&&s.failed,"class dismissed");h.retry();class_(h);assert.equal(s.step,6);rest(h);assert.ok(h.log.won);
});
test("Khan keeps his place, and his door is the only prompt",()=>{
  const h=open("unit",{take:5,limit:500}),{b,story:s,game:g}=h;class_(h);assert.equal(s.step,6);const k=s.who("khan"),at={x:k.x,z:k.z};
  b.until(()=>gap(g.hero,at)<1.2,at,{near:.1});for(let i=0;i<240;i++){b.step(b.steer({x:k.x-4,z:k.z+4},{near:.1}));if(s.step!==6)break}
  assert.ok(gap(k,at)<.3,"nobody can push him away");b.until(()=>gap(g.hero,s.goal)<2,()=>s.goal,{near:.3});b.step();assert.equal(g.prompt?.text,"Hold the driver's door");b.tap("act");while(s.step===6)b.step();assert.equal(s.step,7);assert.equal(g.hero.ride,"");
});
test("the hiding needs hiding: sitting up, letting Khan sit up and driving off are all another take",()=>{
  for(const [how,sheet] of [[{idle:true},"Lights"],[{up:true},"He found his light"],[{out:true},"Once more"]]){
    const h=open("unit",{take:11,limit:300}),{b,town,story:s}=h;drivein(h,how);for(let i=0;i<60*60&&!town.menu&&s.step===11;i++)b.step();assert.equal(town.menu?.title,sheet);
    h.retry();assert.equal(s.step,11);drivein(h);assert.equal(s.step,12,"and the next one is good");while(s.film)b.step();assert.ok(h.log.won);
  }
});
test("away once the lamp has gone, from a cold start",()=>{
  const h=open("unit",{take:11,limit:200});drivein(h,{late:true});assert.equal(h.story.step,12);while(h.story.film)h.b.step();assert.ok(h.log.won);
  const k=open("unit",{take:10,limit:300});for(let i=0;i<60;i++){k.b.step();assert.ok(!/Nana/.test(k.game.prompt?.text??""),"Nana is out of reach of the car")}k.b.until(()=>k.story.step!==10,()=>k.story.goal);drivein(k);while(k.story.film)k.b.step();assert.ok(k.log.won);
});
test("the lesson never plays with an empty car, however he gets to it",()=>{
  // On foot, sitting in that very car, and sitting in somebody else's.
  for(const ride of ["","blue","class1"]){
    const h=open("unit",{take:5,limit:500}),{b,story:s,game:g}=h;class_(h);assert.equal(s.step,6);if(ride)s.ride(ride);b.until(()=>/^Hold/.test(g.prompt?.text??"")||g.prompt?.text==="Get in",()=>s.goal,{fast:false,near:2});assert.equal(g.prompt.text,"Hold the driver's door","the door comes first "+ride);b.tap("act");while(s.step===6)b.step();
    for(const step of [7,9]){assert.equal(s.step,step);while(s.step===step){assert.equal(g.hero.ride,"");assert.equal(s.go("blue").driver,"khan","Khan is at the wheel");b.step()}if(step===7){b.press("Pat the roof",()=>s.goal);while(s.step===8)b.step()}}
    assert.equal(s.step,10);
  }
});
test("the posters stay the job while the patrol is about, and the cart gets both its lines",()=>{
  const said=[],h=open("unit",{take:3,limit:500}),{b,town,story:s}=h;let was="",met=0;b.watch.push(()=>{const id=s.line?.id??"";if(id!==was&&id){said.push(id);if(/cart-[12]/.test(id))assert.equal(s.posters.size,3,"said on the way, while the cart is in front of him")}was=id;if(s.step===3&&town.games.cops.length){met=1;assert.match(s.todo,/paste/i)}});
  posters(h,{fast:false,stop:true});assert.equal(s.step,4);assert.ok(met,"she did come");for(const id of ["unit-cart-1","unit-cart-2"])assert.equal(said.filter(n=>n===id).length,1,id);
});
test("a wrong answer says why and is off the list, and only a failed class is told to begin again",()=>{
  const h=open("unit",{take:3,limit:900}),{b,town,story:s}=h,opening=()=>{let id="";while(!town.menu){id||=s.line?.id??"";b.step()}return id};
  for(let i=0;i<40;i++)b.step({y:1});while(!town.menu)b.step();h.retry();posters(h);film(h);assert.equal(s.step,5);assert.equal(opening(),"unit-class-1","a dry tin is not a failed class");
  b.choose("Test them");while(!town.menu)b.step();const row=town.menu.rows.find(r=>r.text.startsWith("Test them"));assert.ok(!row||row.off,"it cannot be picked twice");
  class_(h,["Hand out the passes","Sign everybody up","Hand out the passes"]);assert.ok(s.failed);h.retry();assert.equal(opening(),"unit-order-6");
});
test("Vale's men do come, and they find a car that is standing about",()=>{
  const h=open("unit",{take:10,limit:400}),{b,town,story:s,game:g}=h;let seen=false;for(let i=0;i<60*6;i++)b.step(b.steer(s.goal,{fast:false}));for(let i=0;i<60*120&&!town.menu;i++){b.step(Math.hypot(g.hero.vx,g.hero.vz)>.5?{y:-1}:{});seen||=!!g.vehicle("search")}
  assert.ok(seen);assert.equal(town.menu?.title,"Found you");h.retry();assert.equal(s.step,10);b.until(()=>s.step!==10,()=>s.goal);assert.equal(s.step,11);
});
test("Vale's men are seen ahead on the drive to the Starlite, twice, and never touch him",()=>{
  for(const how of [{fast:true},{fast:false}]){
    const h=open("unit",{take:10,limit:300}),{b,story:s,game:g}=h,seen={};let near=99;
    b.watch.push(()=>{if(s.step!==10)return;for(const id of ["search","other"]){const o=g.vehicle(id);if(!o)continue;const d=gap(o,g.hero);near=Math.min(near,d);if(d<80&&(o.x-g.hero.x)*Math.sin(g.hero.yaw)+(o.z-g.hero.z)*Math.cos(g.hero.yaw)>.6*d)seen[id]=(seen[id]??0)+1/60}});
    b.until(()=>s.step!==10,()=>s.goal,how);assert.equal(s.step,11);assert.ok(near>3.6,"clear by "+near.toFixed(1));assert.ok(seen.search>.8&&seen.other>.8,JSON.stringify(seen));
  }
});
test("getting down works at the first press, and down is down",()=>{
  const h=open("unit",{take:11,limit:300}),{b,story:s,game:g}=h;for(const [x,z] of [[-331,108],[-331.3,92],[-330,83],[-328.9,74]])b.until(()=>gap(g.hero,{x,z})<3.5,{x,z},{fast:false,near:.5});
  let n=0;while(g.prompt?.text!=="Get down"&&n++<600)b.step({y:Math.hypot(g.hero.vx,g.hero.vz)>.6?-1:0});b.tap("act");for(let i=0;i<60;i++)b.step();assert.equal(s.todo,"Stay down");const low=s.go("blue").low;assert.ok(low[0]>.9&&low[1]>.9,"both of them are below the glass, "+low);
});
test("every place it can be picked up from leads to the end",()=>{
  for(const step of [2,4,6,7,8,9,12]){
    const h=open("unit",{take:step,limit:900}),{b,story:s}=h;assert.equal(s.step,step);if(step<3){film(h);posters(h)}if(step<5){while(s.step===4)film(h)}if(step<6)class_(h);
    if(step<7){b.press("Hold the driver's door",()=>s.goal);while(s.step===6)b.step()}if(step<8)film(h);if(step<9){b.press("Pat the roof",()=>s.goal);while(s.step===8)b.step()}if(step<10)film(h);
    if(step<11){if(!s.game.hero.ride)b.press("Get in with Khan",blue(s));b.until(()=>s.step!==10,()=>s.goal);drivein(h)}while(s.film)b.step();assert.ok(h.log.won,"from "+step);
  }
});
test("nobody talks over Khan while he waits for the pat on the roof, and nobody stands in his window",()=>{
  const h=open("unit",{take:7,limit:100}),{b,game:g,story:s}=h;film(h,true);assert.equal(s.step,8);h.log.events.length=0;
  // One of the strangers was halfway through a chat when the film ended.
  g.crowd.later.push({t:g.time+1,a:g.actors.find(a=>a.state==="stroll"&&gap(a,g.hero)<45),text:"Don't quote me."});
  for(let i=0;i<60*20;i++){b.step();for(const id of ["ferro","skeet","moxie","gupta","rosa","nana"]){const a=s.who(id);assert.ok(!a.say&&gap(a,g.hero)>2,id+" "+a.say)}}
  assert.deepEqual(h.log.events.filter(e=>e.kind==="say").map(e=>e.what),[]);
});
test("the back row is eight cars side by side with their lights on, watched or skipped",()=>{
  for(const watch of [true,false]){
    const h=open("unit",{take:12,limit:100}),{b,story:s,game:g}=h,row=()=>g.cars.filter(c=>c.id[0]==="v"&&c.x>-326&&c.x<-303&&c.z>78.9&&c.z<80.4).sort((p,q)=>p.x-q.x);
    while(!s.film?.shot)b.step();const lit=g.sets.get("row");if(watch){while(s.film.i<1)b.step();assert.equal(lit.t,0);assert.deepEqual(s.film.view(s,true),s.film.shot.to(s),"all eight, for whoever asked for no motion");const seen=[];while(s.film?.i===1){if(seen.at(-1)!==lit.t)seen.push(lit.t);b.step()}assert.equal(seen.length,9,"one after another")}film(h,watch);
    const l=row();assert.equal(l.length,8);l.forEach((c,i)=>{assert.ok(Math.abs(Math.abs(c.yaw)-Math.PI)<.01);if(i)assert.ok(Math.abs(c.x-l[i-1].x-3.1)<.02)});assert.equal(lit.t,1);assert.ok(gap(s.go("blue"),{x:-328.9,z:74})<.1,"and the blue one is where he left it");
    // On a second visit every car is back in its own place, or the man with the lamp would drive through them.
    s.index--;s.start(11);assert.equal(row().length,0);for(const c of g.cars)if(c.id[0]==="v"&&gap(c,{x:-316,z:76})<30){const p=g.plan.parked[+c.id.slice(1)];assert.ok(gap(c,p)<.1,c.model)}
  }
});
test("the song of the drive plays until the handbrake is up at the Starlite",()=>{
  const h=open("unit",{take:10,limit:400}),{b,story:s}=h;b.until(()=>s.step!==10,()=>s.goal);b.wait(.2);assert.equal(s.step,11);assert.equal(s.song,"strip");drivein(h,{idle:true});b.wait(1);assert.equal(s.song,"hush");
});
