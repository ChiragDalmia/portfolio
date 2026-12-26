import test from "node:test";
import assert from "node:assert/strict";
import { works } from "../city/guide.ts";
import { plan } from "../city/plan.ts";
import { Town } from "../city/town.ts";
import { Bot } from "./bot.mjs";

// The projector, with a very short reel in it.
const city=plan(works);
const reel=log=>({script:{"a-one":["khan","Drive."],"a-two":["max","I am {name}."]},sets:{crate:{x:60,z:-352,yaw:0,blocks:[{kind:"wall",x:0,z:0,w:3,d:3,yaw:0,base:0,top:3}]}},missions:[{
  id:"drive",title:"Drive",hour:20,pay:50,at:[93,-352,0],air:{wet:1,rain:1},dress:()=>log.push("dress"),steps:[
    {film:[{from:()=>[90,3,-340,93,1,-352],to:()=>[88,3,-340,93,1,-352],say:["a-one","a-two"],begin:s=>{s.build("crate");s.stroll(96,-352)}}],end:s=>{log.push("end");s.place(96,-352,0)}},
    {mark:[96,-352,0],todo:"Get in",goal:s=>s.go("prop"),begin:s=>{log.push("begin");s.build("crate");s.car("prop","coupe",96,-346,0,"#f00")},tick:(s,g)=>g.hero.ride==="prop"},
    {todo:"Wait",lost:["Cut!","Too slow."],tick:s=>s.time>2&&(s.takes===1?"fail":true)}]}]});
const open=(save={})=>{const log=[],town=new Town(city,{name:"Ada",...save});town.story.load(reel(log));return {town,log,b:new Bot(town),s:town.story}};
test("a film speaks its lines, moves the hero and hands over the wheel",()=>{
  const {town,log,b,s}=open(),heard=[];b.watch.push(()=>town.game.events.forEach(e=>{if(e.kind==="line")heard.push(e.what)}));b.wait(1);assert.ok(s.film);assert.equal(town.goal,undefined);assert.ok(s.film.view(s));
  assert.ok(town.game.hero.x>94.5,"he stands still");for(let i=0;i<20&&s.film;i++)b.wait(.5);assert.equal(s.film,undefined);assert.deepEqual(heard,["Drive.","I am Ada."]);assert.deepEqual(log,["dress","end","begin"]);
});
test("a film can be skipped, and a lost take goes back to the last mark",()=>{
  const {town,log,b,s}=open();b.wait(1);b.tap("act");b.wait(.1);assert.equal(s.film,undefined);assert.equal(town.game.sets.has("crate"),true);assert.ok(town.game.world.hit(60,-352,.5,.5,1.7));b.board("prop",{seconds:20});b.wait(2.3);assert.equal(town.menu?.title,"Cut!");
  assert.equal(town.save().take,1);b.choose("One more take");b.wait(.2);assert.equal(s.step,1);assert.equal(town.game.hero.ride,"");b.board("prop",{seconds:20});const {cash}=town.game;b.wait(2.4);assert.equal(s.index,1);assert.equal(town.game.cash,cash+50);assert.ok(log.length>3);
});
test("a reload starts from the mark, not from the film",()=>{
  const {town,b,s}=open({mission:0,take:1});b.wait(.2);assert.equal(s.film,undefined);assert.equal(s.step,1);assert.ok(Math.abs(town.game.hero.x-96)<1);
});
test("a lost take is lost once, and every retry builds the same scene",()=>{
  const {town,b,s}=open({mission:0,take:1}),g=town.game,count=()=>[g.actors.length,g.cars.length,g.sets.size];b.wait(.3);const first=count();let fails=0;b.watch.push(()=>{for(const e of g.events)if(e.kind==="fail")fails++});
  for(let k=0;k<4;k++){b.board("prop",{seconds:30});b.wait(2.4);const {menu}=town;assert.equal(menu.title,"Cut!");b.wait(2);assert.equal(town.menu,menu);assert.equal(fails,k+1);assert.equal(s.step,2);b.choose("One more take");s.takes=1;b.wait(.2);assert.deepEqual(count(),first)}
});
test("winning leaves him where he is, and the next scene waits for him",()=>{
  const log=[],town=new Town(city,{name:"Ada",take:1}),r=reel(log),b=new Bot(town);r.missions.push({id:"sheet",title:"Sheet",hour:12,pay:0,call:"Find Khan",at:[110,-352,0],steps:[{todo:"Here",tick:()=>false}]});town.story.load(r);const s=town.story,g=town.game;
  b.wait(.2);b.board("prop",{seconds:30});s.takes=2;b.wait(2.3);assert.equal(s.index,1);assert.equal(town.todo,"Find Khan");b.off();const {x,z}=g.hero;b.wait(5);assert.ok(Math.hypot(g.hero.x-x,g.hero.z-z)<1);assert.equal(s.started,false);assert.equal(town.save().take,0);
  let jump=0;b.watch.push(()=>{jump=Math.max(jump,Math.hypot(g.hero.vx,g.hero.vz))});b.until(()=>s.started,()=>town.goal,{seconds:40});assert.equal(town.todo,"Here");assert.ok(jump<20);
});
test("a retry in the same car, however far away it was lost, starts at the mark with everything he sees",()=>{
  const {b,s,g}=scene({mark:[96,-352,1,"first"],tick:s=>s.takes===1&&s.time>1?"fail":false});
  b.wait(.2);assert.equal(g.hero.ride,"first");g.put(g.riding,300,-100,2);g.riding.driver="hero";b.wait(1.2);assert.ok(s.failed);const emit=g.emit.bind(g);let e;g.emit=(kind,p,force,what)=>{if(what==="retry")e={...p};emit(kind,p,force,what)};b.choose("One more take");assert.ok(Math.hypot(e.x-96,e.z+352)<1,"the retry is at "+[e.x,e.z]);assert.ok(Math.hypot(g.hero.x-96,g.hero.z+352)<1);
});
test("a set can move, and its walls go with it",()=>{
  const {town,b,s}=open({mission:0,take:1}),w=town.game.world;b.wait(.2);assert.ok(w.hit(60,-352,.4,1,1.7));s.move("crate",{x:70,z:-352,yaw:1});assert.ok(!w.hit(60,-352,.4,1,1.7));assert.ok(w.hit(70,-352,.4,1,1.7));s.strike("crate");assert.ok(!w.hit(70,-352,.4,1,1.7));
});
test("a side game the scene asks for runs in the middle of a chase",()=>{
  const {town,b,s}=open({mission:0,take:1}),g=town.game;b.wait(.2);s.now.uses=["air","patrol"];s.tail(28,-300,0);town.games.call();b.wait(.5);assert.ok(town.games.cops.length);b.wait(60);assert.equal(town.games.last.id,"patrol");assert.ok(g.cars.length);
});
test("the button that skips a film does not throw him out of the car it left him in",()=>{
  const {town,b,s}=open(),m=s.missions[0];m.steps[0].end=st=>{st.car("prop","coupe",96,-346,0);st.ride("prop")};b.wait(1);for(let i=0;i<20;i++)b.step({jump:true});assert.equal(town.game.hero.ride,"prop");b.step();b.tap("jump");b.wait(.2);assert.equal(town.game.hero.ride,"");
});
test("a late reel still puts him back in the scene he was in, once his hands are free",()=>{
  const log=[],town=new Town(city,{name:"Ada",mission:0,take:1}),b=new Bot(town);town.expects=true;b.wait(1);b.go({x:93,z:-330});town.open({title:"Moxie",text:"",rows:[]});town.story.load(reel(log));b.wait(1);assert.equal(town.story.started,false);town.close();b.wait(.2);assert.equal(town.story.step,1);assert.ok(Math.abs(town.game.hero.z+352)<1);
  const n=new Town(city,{name:"Ada"}),c=new Bot(n);n.expects=true;c.wait(2);assert.ok(n.holding);n.story.load(reel(log));c.wait(.2);assert.ok(n.story.film);
});
// The same reel with one step of the test's own in place of the last two, already begun.
const scene=(step,more={})=>{const log=[],town=new Town(city,{name:"Ada",take:1}),r=reel(log),b=new Bot(town),[film]=r.missions[0].steps;Object.assign(r.missions[0],{steps:[film,{mark:[96,-352,0],todo:"Here",tick:()=>false,...step}]},more);town.story.load(r);b.wait(.2);return {town,b,s:town.story,g:town.game,r}};
test("the title of a scene comes up over its first clear picture, once",()=>{
  const {town,b,s}=open(),shot=s.missions[0].steps[0].film[0];shot.over="Three weeks later";shot.for=1;delete shot.say;s.missions[0].steps[0].film.push({...shot,over:undefined,for:2});b.wait(.8);assert.ok(s.film);assert.equal(town.card,undefined);
  b.wait(1.2);assert.ok(s.film);assert.deepEqual([town.card.over,town.card.title],["Scene 1","Drive"]);town.card=undefined;b.wait(4);assert.equal(s.film,undefined);assert.equal(town.card,undefined);
  assert.equal(open({take:1}).town.card,undefined,"not again after a reload");
});
test("a story that arrives late still opens for somebody who only looked round",()=>{
  const late=()=>{const town=new Town(city,{name:"Ada"}),b=new Bot(town);town.expects=true;b.wait(8.2);assert.equal(town.holding,false);assert.match(town.note.text,/running late/);return {town,b}};
  const a=late();a.b.wait(1);a.town.story.load(reel([]));a.b.wait(.2);assert.ok(a.town.story.film);
  const c=late(),g=c.town.game;g.actors=g.actors.filter(o=>o.fixed);c.town.story.car("prop","coupe",g.hero.x+2.4,g.hero.z,0,"#f00");c.b.wait(.1);g.enter(g.vehicle("prop"));c.b.wait(1);assert.equal(g.hero.ride,"prop");const far=reel([]);far.missions[0].at=[93,-120,0];far.missions[0].call="Go to the motel";c.town.story.load(far);c.b.wait(1);assert.equal(c.town.story.started,false);assert.equal(c.town.todo,"Go to the motel");
});
test("a line cut short is never heard, and one nobody wrote is never shown",()=>{
  const {b,s,g}=scene({}),heard=[];b.watch.push(()=>{for(const e of g.events)if(e.kind==="line")heard.push(e.what)});s.say("a-nine");b.wait(2);assert.equal(s.line,undefined);
  s.now.tick=st=>{st.say("a-one",0);return st.time>5};assert.equal(s.speaker("a-two"),"Ada");assert.equal(s.speaker("a-nine"),"");b.wait(1);assert.equal(s.line.text,"Drive.");s.cut();assert.equal(s.line,undefined);assert.ok(!g.events.some(e=>e.kind==="line"));assert.ok(heard.length);
});
test("a countdown goes when its step does",()=>{
  const {town,b,s}=scene({begin:st=>{st.n.left=20},tick:st=>{st.n.left-=1/60;return st.time>1}});assert.equal(town.left,20);assert.ok(s.busy,"nothing else may start against the clock");b.wait(1.2);assert.equal(s.index,1);assert.equal(town.left,-1);assert.equal(s.n.left,undefined);
});
test("a scene has the street to itself",()=>{
  let pressed=0;const {town,b,s,g}=scene({begin:st=>{st.car("prop","coupe",96.4,-350,0)},spots:()=>[{x:97,z:-353,r:3,text:"Take the keys",go:()=>pressed++}]});b.wait(.1);assert.ok(g.beside(),"a car is closer than the keys");assert.equal(g.prompt.text,"Take the keys");b.tap("act");assert.equal(pressed,1);
  assert.deepEqual([town.job("taxi","Drive a taxi","Fares").off,town.job("taxi","Drive a taxi","Fares").note],[true,"Finish the scene you have first."]);s.now.spots=undefined;b.wait(.1);assert.equal(town.spots.length,0);assert.match(g.prompt.text,/^Get in/);
});
test("nobody is hit while the story is talking to him, or robbed for being in it",()=>{
  const {town,b,s,g}=scene({begin:st=>st.put("khan",96.6,-351.2,Math.PI),spots:()=>[{x:96.6,z:-351.2,r:3,text:"Talk to Khan",go:()=>{}}]}),khan=s.who("khan");g.hero.yaw=.4;b.wait(.1);assert.equal(g.calm,true);g.hero.swing=0;b.step({hit:true});assert.equal(g.hero.swing,0);
  s.now.spots=undefined;b.wait(.2);assert.equal(g.calm,false);const {hp}=khan;g.punch();b.wait(.6);assert.equal(khan.hp,hp);assert.notEqual(khan.state,"down");assert.equal(town.spots.length,0);
  const pip=s.extra("pip","Pip","skater",g.hero.x+.9,g.hero.z,0);g.actors=g.actors.filter(a=>a===pip||a===khan);g.hero.yaw=Math.PI/2;g.hero.swing=0;g.punch();b.wait(.3);assert.equal(pip.hp,2,"nor anybody hired for the scene");
});
test("a quiet ending wins without a cheer",()=>{
  for(const [end,force] of [["quiet",0],[undefined,1]]){const {b,g}=scene({tick:st=>st.time>.5},{end}),won=[];b.watch.push(()=>{for(const e of g.events)if(e.kind==="win")won.push(e.force)});b.wait(1);assert.deepEqual(won,[force])}
});
test("the last scene leaves him the city, and a scene shot again can be left",()=>{
  const {town,b,s,g}=scene({tick:st=>st.time>.5},{pay:0});s.missions=Array.from({length:10},()=>s.missions[0]);s.index=9;b.wait(1);assert.ok(s.done);assert.match(town.note.text,/garage has every scene/);assert.equal(g.won,true);assert.equal(g.calm,true,"the press that skipped the last film hits nobody");b.wait(6);assert.equal(g.calm,false);const {cash}=g;
  s.replay(0);b.wait(.5);assert.equal(s.again,true);assert.ok(s.film);assert.deepEqual([town.save().done,town.save().mission],[true,9],"a reload in the middle finds the story over");s.act("read","envelope");town.games.call();town.games.patrol(.02);assert.ok(town.games.cops.length);s.home();assert.deepEqual([g.hero.clip,g.hero.hold,town.games.cops.length,town.games.heat],[undefined,undefined,0,0]);b.wait(.2);assert.deepEqual([s.again,s.done,s.started,s.film],[false,true,false,undefined]);assert.ok(Math.hypot(g.hero.x+27,g.hero.z+458)<2);assert.equal(g.cash,cash);
  town.note=undefined;s.replay(0);b.wait(1);b.tap("act");b.wait(1);assert.equal(s.again,false);assert.equal(town.note,undefined,"no second speech");assert.equal(g.cash,cash);assert.ok(town.print.until>g.time);
});
test("somebody the scene has placed stays put when he is walked into",()=>{
  const {b,s,g}=scene({begin:st=>st.put("khan",96,-348,0)}),khan=s.who("khan");b.wait(.1);b.view=0;let close=9;for(let t=0;t<180;t++){b.step({y:1});close=Math.min(close,Math.hypot(khan.x-g.hero.x,khan.z-g.hero.z))}
  assert.ok(close<1.2,"he did walk into him");assert.ok(Math.hypot(khan.x-96,khan.z+348)<1.2,"moved "+Math.hypot(khan.x-96,khan.z+348));
});
test("the street holds its tongue while somebody in the story is speaking",()=>{
  const {b,s,g}=scene({}),pip=g.person("pip","Pip","skater",98,-350);g.actors.push(pip);let n=0;const says=()=>{g.events.length=0;g.speak(pip,"Nice shoes, "+n++);return g.events.some(e=>e.kind==="say")};
  b.wait(.1);assert.ok(says());s.say("a-one",0);b.wait(.1);assert.ok(s.line);assert.ok(!says());b.wait(4);assert.ok(says());
  s.mission.still=s.mission.steps[1];b.wait(.1);assert.ok(says());s.mission.still={};s.mission.steps.push(s.mission.still);b.wait(.1);assert.ok(!says(),"nor on a morning without strangers");
});
test("the car he is sent to wins over any other that is closer",()=>{
  const {b,g}=scene({goal:s=>s.go("prop"),begin:s=>{s.car("mine","convertible",94,-352,0);s.car("prop","coupe",98.2,-352,0)}});g.hero.x=95.95;b.wait(.1);const near=g.beside();assert.equal(near.id,"mine");assert.equal(g.beside(g.vehicle("prop")).id,"prop");b.tap("act");assert.equal(g.hero.ride,"prop");
});
test("he wakes up at the start of the scene whose opening he closed, or in front of his garage",()=>{
  const {b,s}=open();b.wait(1);assert.ok(s.film);assert.deepEqual(s.bed,s.missions[0].at);b.tap("act");b.wait(.1);assert.equal(s.step,1);assert.equal(s.bed,undefined);s.done=true;s.replay(0);assert.deepEqual(s.bed.slice(0,2),[-27,-458]);
});
test("what he came in, and whatever else is his, waits down the street while a scene is shot",()=>{
  for(const mine of [true,false]){
    const {town,b,s}=open(),g=town.game,c=g.car("came","convertible",93,-352,0);c.mine=mine;s.mission.dress=s=>s.place(96,-352,0);g.enter(c);b.wait(.2);assert.ok(s.film);assert.equal(g.hero.ride,"");assert.ok(Math.hypot(c.x-93,c.z+352)>=32,"it is in the picture");
    if(!mine)continue;g.put(c,97,-351,0);b.tap("act");b.tap("act");b.wait(.7);b.tap("act");b.wait(.1);assert.equal(s.step,1);assert.ok(Math.hypot(c.x-96,c.z+352)>=32,"nor on the mark of the next step");
  }
});
