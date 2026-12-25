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
test("a set can move, and its walls go with it",()=>{
  const {town,b,s}=open({mission:0,take:1}),w=town.game.world;b.wait(.2);assert.ok(w.hit(60,-352,.4,1,1.7));s.move("crate",{x:70,z:-352,yaw:1});assert.ok(!w.hit(60,-352,.4,1,1.7));assert.ok(w.hit(70,-352,.4,1,1.7));s.strike("crate");assert.ok(!w.hit(70,-352,.4,1,1.7));
});
test("a side game the scene asks for runs in the middle of a chase",()=>{
  const {town,b,s}=open({mission:0,take:1}),g=town.game;b.wait(.2);s.now.uses=["air","patrol"];s.tail(28,-300,0);town.games.call();b.wait(.5);assert.ok(town.games.cops.length);b.wait(60);assert.equal(town.games.last.id,"patrol");assert.ok(g.cars.length);
});
test("the button that skips a film does not throw him out of the car it left him in",()=>{
  const {town,b,s}=open(),m=s.missions[0];m.steps[0].end=st=>{st.car("prop","coupe",96,-346,0);st.ride("prop")};b.wait(1);for(let i=0;i<20;i++)b.step({jump:true});assert.equal(town.game.hero.ride,"prop");b.step();b.tap("jump");b.wait(.2);assert.equal(town.game.hero.ride,"");
});
test("a late reel never snatches anybody off the road",()=>{
  const log=[],town=new Town(city,{name:"Ada",mission:0,take:1}),b=new Bot(town);town.expects=true;b.wait(1);b.go({x:93,z:-330});const x=town.game.hero.z;town.story.load(reel(log));b.wait(1);assert.ok(Math.abs(town.game.hero.z-x)<1);assert.equal(town.story.started,false);
  const n=new Town(city,{name:"Ada"}),c=new Bot(n);n.expects=true;c.wait(2);assert.ok(n.holding);n.story.load(reel(log));c.wait(.2);assert.ok(n.story.film);
});
