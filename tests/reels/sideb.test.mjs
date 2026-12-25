import test from "node:test";
import assert from "node:assert/strict";
import { open,through } from "./run.mjs";

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),wants=[0,2,1,2,0,1];
// Hits a pad a little after it goes up, from where he stands, or after a step in when `feet` is set.
const box=({town,game:g,b},{late=.4,feet=true,seconds=40}={})=>{
  const h=g.hero;let since=0;for(let i=0;i<seconds*60&&town.games.now==="box"||i<5;i++){
    const f=g.actor("gupta"),up=town.games.open;since=up?since+1/60:0;b.view=Math.atan2(f.x-h.x,f.z-h.z);b.step({act:since>late&&i%14<2,y:feet&&gap(f,h)>2.3?1:0});if(town.menu)return}b.wait(.1);
};
const ask=({b,story})=>{b.press("Talk to Mrs. Gupta",()=>({x:77.6,z:-182}),{near:.6,seconds:40});b.until(()=>story.step>1,()=>({x:84,z:-182}),{near:.5,seconds:40})};
const drive=({b,story,town})=>{b.until(()=>story.step!==4,()=>({...town.goal}),{near:4,seconds:160});assert.ok(story.step>4,"never got there")};
// Behind the counter, with the right record for whoever is first.
const go=({b,game:g},to,near=.5)=>b.until(()=>gap(to(),g.hero)<near,to,{near:near*.6,seconds:20});
const behind=({b,town,game:g})=>{b.wait(.2);if(g.riding)b.off();if(!town.room)b.press("Go into Mango Records",{x:-105.6,z:-119.1},{near:.2,seconds:30});go({b,game:g},()=>town.room.at(-1.5,9.7));go({b,game:g},()=>town.room.at(-4.6,9.6))};
const bin=h=>i=>{const {b,town,game:g}=h,p=()=>town.room.at([-3.35,-4.6,-5.85][i],9.6);go(h,p,.35);b.wait(.1);assert.match(g.prompt?.text??"",new RegExp(["slow","steady","loud"][i]));b.tap("act")};
const serve=(h,pick=n=>wants[n-1],seconds=140)=>{
  const {b,story,town}=h,put=bin(h),end=h.game.time+seconds;let last="";
  while(story.step===5&&!town.menu&&h.game.time<end){const said=h.log.lines.at(-1),m=/want-(\d)/.exec(said??"");if(m&&said!==last){last=said;b.wait(.6);put(pick(+m[1]))}else b.wait(.1)}
};
// Holds the button while Pip talks and lets go when it is time to put the list down.
const read=({b,story,game:g,town},seconds=80)=>{
  const end=g.time+seconds;while(story.step===7&&!town.menu&&g.time<end){const {look=0}=story.n;if(look===2){b.wait(.4);assert.match(g.prompt.text,/^Keep/);b.tap("act")}else b.step({act:look===0})}
};
const play=h=>{h.film();ask(h);box(h);h.film();drive(h);behind(h);serve(h);h.film();read(h);h.film()};

test("Side B can be played to its last line, kindly",()=>{
  const r=through("sideb",play,{seconds:330});assert.equal(r.retries,0);assert.ok(r.time>120&&r.time<300,"took "+r.time);
  assert.equal(r.events.filter(e=>e.kind==="hit"&&e.who).length,0);
  const g=r.town.game;assert.ok(!g.city&&!r.town.room);assert.ok(!g.actors.some(a=>a.role==="pads"));
});
test("every line is heard when nobody skips",()=>{
  const {lines,time}=through("sideb",play,{seconds:330,films:"watch"});
  for(const id of ["sorry-1","sorry-4","ask-4","round-2","car-1","letter-5","ride-1","ride-8","shift-1","shift-7","bill-2","courier-1","courier-5","sign-2","list-3","end-1"])assert.ok(lines.includes("sideb-"+id),id+" was never said");console.log("watched in",time);
});
test("one key is enough to last the round",()=>{
  const h=open("sideb",{take:2,limit:60});box(h,{feet:false,late:.6});assert.equal(h.log.retries,0);assert.ok(h.story.step===3,"step "+h.story.step);
});
test("standing about loses the round, and so does walking out, and each take starts the same",()=>{
  const h=open("sideb",{take:2,limit:120});h.b.wait(31);h.retry();assert.equal(h.town.games.now,"box");assert.equal(h.story.n.hits??0,0);
  h.b.view=Math.PI*1.5;for(let i=0;i<400&&!h.town.menu;i++)h.b.step({y:1,sprint:true,jump:i%40<3});h.retry();box(h);assert.equal(h.story.step,3);
});
test("the shop forgives a wrong record and runs out of patience in the end",()=>{
  const h=open("sideb",{take:5,limit:400});behind(h);let first=true;serve(h,n=>{if(first){first=false;return (wants[n-1]+1)%3}return wants[n-1]},32);
  assert.ok(h.log.lines.includes("sideb-no-1"));const t=h.game.time;while(!h.town.menu&&h.game.time<t+150)h.b.step();h.retry();assert.ok(h.town.room);behind(h);serve(h);assert.equal(h.story.step,6);
});
test("he can walk out of the shop and find it as he left it",()=>{
  const h=open("sideb",{take:5,limit:300});behind(h);serve(h,undefined,22);const {b,town}=h;go(h,()=>town.room.at(-1.4,9.7));b.press("Go outside",()=>town.room.at(0,.3),{near:.4,seconds:20});b.wait(2);assert.match(town.todo,/Go into/);
  behind(h);serve(h);assert.equal(h.story.step,6);
});
test("reading while Pip looks is noticed, three times at most",()=>{
  const h=open("sideb",{take:7,limit:200});behind(h);while(!h.town.menu)h.b.step({act:true});assert.equal(h.log.lines.filter(l=>/peek/.test(l)).length,2);h.retry();behind(h);read(h);h.film();h.b.wait(1);assert.ok(h.log.won);
});
test("every mark builds its own scene from cold",()=>{
  for(const take of [1,2,4,5,7]){const h=open("sideb",{take,limit:60});h.b.wait(1);assert.equal(h.story.step,take);assert.equal(!!h.town.room,take===5||take===7);assert.ok(h.town.todo.length<40,h.town.todo)}
});
test("losing the coupe brings it back",()=>{
  const h=open("sideb",{take:4,limit:120}),{b,game:g}=h;b.wait(1);b.off();const c=g.vehicle("b-coupe");Object.assign(c,{x:300,z:-150});b.wait(1.5);assert.ok(gap(c,g.hero)<60,"it is "+gap(c,g.hero));assert.match(h.town.todo,/Get back/);
});
