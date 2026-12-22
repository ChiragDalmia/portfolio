import test from "node:test";
import assert from "node:assert/strict";
import { works } from "../city/guide.ts";
import { mooring,plan } from "../city/plan.ts";
import { speed } from "../city/ride.ts";
import { missions } from "../city/story.ts";
import { Town } from "../city/town.ts";
import { Bot } from "./bot.mjs";

// Every mission from its first line to its pay, played with the same buttons a visitor has.
const city=plan(works),shop={stock:40,price:1,staff:true,till:0,got:0},three={mango:shop,cup:shop,taco:shop};
const start=(id,save={})=>{
  const town=new Town(city,{name:"Zip",mission:missions.findIndex(m=>m.id===id),...save}),b=new Bot(town),g=town.game,n=town.story.index,done=()=>town.story.index>n;
  return {town,b,g,done,far:p=>Math.hypot(p.x-g.hero.x,p.z-g.hero.z),talk:(who,text)=>b.press(text,()=>g.actor(who),{near:g.riding?6:1.4}),out:()=>b.press("Go outside",town.room.at(0,.3),{near:.4}),
    into(id){const d=town.site(id);if(g.riding){b.go(()=>({x:d.x,z:d.z}),9);b.off()}b.press("Go into "+d.name,d,{near:.5})},desk:text=>b.press(text,town.room.mark("desk"),{near:.4}),paid:()=>assert.ok(done(),"still at "+town.todo)};
};

test("a new game starts with nothing, and the first run pays whoever comes in second too",()=>{
  for(const late of [false,true]){
    const {town,b,g,paid}=start("drop");assert.equal(g.cash,0);assert.deepEqual(town.owned,[]);b.board("first");if(late)b.wait(70);
    b.press("Collect the parcel",()=>town.goal,{near:4,seconds:120});if(late)b.wait(70);b.press("Hand over",()=>town.goal,{near:4,seconds:200});b.wait(.2);paid();
    assert.ok(late?g.cash===60:g.cash===60||g.cash===100,"paid "+g.cash);b.go(()=>g.actor("moxie"),4);b.off();b.press("Talk to Moxie",()=>g.actor("moxie"),{near:1.4});b.choose("courier run");assert.equal(town.jobs.now.kind,"courier");
  }
});
test("holding forward wins nothing by itself",()=>{
  const one=start("drop");one.b.board("first");for(let i=0;i<60*60;i++)one.b.step({y:1,sprint:true});assert.equal(one.town.story.index,0);
  const {town,b,done}=start("race",{cash:5200,owned:["comet"],shops:three});b.press("Line up",()=>town.goal,{near:3,seconds:240});for(let i=0;i<60*100&&!town.menu;i++)b.step({y:1,sprint:true});assert.ok(!done(),"won without steering");
});
test("courier runs add up to a first vehicle",()=>{
  const {town,b,g,paid}=start("wheels",{cash:60});b.board("first",{seconds:60});
  for(let k=0;k<9&&g.cash<280;k++){if(!town.jobs.now){if(g.prompt?.text==="Take another run")b.tap("act");else{b.press("Talk to Moxie",g.actor("moxie"),{near:6});b.choose("courier run")}}const cash=g.cash;b.press("Hand over",()=>town.goal,{near:2.4,seconds:200});assert.ok(g.cash>=cash+30,"a run paid "+(g.cash-cash));b.wait(.1)}
  b.press("Talk to Nana",()=>g.actor("nana"),{near:6,seconds:200});b.choose("Motorbike");b.wait(.2);assert.deepEqual(town.owned,["moto"]);paid();
});
test("the gold car goes home with papers, not fists",()=>{
  const {town,b,done,paid,talk}=start("gold",{cash:300,owned:["moto"]});talk("nana","Talk to Nana");b.choose("Take the papers");talk("duke","Serve");b.board("gold",{seconds:200});
  for(let k=0;k<4&&!done();k++){b.until(()=>done()||!!town.menu,()=>town.goal?{...town.goal,stop:false}:b.g.hero,{near:3,seconds:300});if(!done()&&town.menu)b.choose("Try again")}paid();
});
test("Mango Records is bought, stocked and turned round over its own counter",()=>{
  const {town,b,g,into,desk,paid,done}=start("shop",{cash:900,owned:["moto"]});into("mango");desk("shop");b.choose("Buy");b.choose("Order");b.choose("Leave");for(let t=0;t<200&&!done()&&town.trade.books.mango.till<150;t++)b.wait(1);
  desk("shop");const cash=g.cash;b.choose("Collect");assert.ok(g.cash>=cash+150);b.wait(.2);paid();
});
test("a hotel brings your own ride round, and five posters go up before the paste runs out",()=>{
  const {town,b,done,paid}=start("signs",{cash:500,owned:["moto"],shops:{mango:shop}});b.fetch("own-moto","motorbike");for(let n=0;n<5&&!done();n++){b.press("Paste",()=>town.goal,{near:4,seconds:90});b.wait(.4)}paid();
});
test("two more shops make three",()=>{
  const {town,b,into,desk,out,paid}=start("main",{cash:4000,shops:{mango:shop}});for(const id of ["cup","taco"]){into(id);desk("shop");b.choose("Buy");b.choose("Leave");out()}b.wait(.2);assert.equal(town.trade.count,3);paid();
});
test("the notice comes off the yacht without a blow",()=>{
  const {town,b,g,done,paid}=start("yacht",{cash:411,shops:three}),y=g.plan.spots.yacht;b.board("boat",{seconds:200});b.press("Climb aboard",{x:y.x-9,z:y.z-7},{near:4});b.wait(.3);b.press("Ask for the notice",()=>town.goal,{near:1.6,seconds:60});b.choose("Copy it");b.board("boat",{seconds:60});
  for(let k=0;k<4&&!done();k++){b.until(()=>done()||!!town.menu,mooring,{near:6});if(!done()&&town.menu)b.choose("Try again")}paid();
});
test("the bid is signed on the roof by whoever climbs, jumps and steers",()=>{
  const {b,g,far,paid}=start("tower",{cash:1300,shops:three}),p=g.plan.spots.roof;b.board("wings",{seconds:200});for(let n=0;far({x:300,z:404})>40&&n<3000;n++)b.step(b.fly({x:300,z:404},p.y+34));
  for(let i=0;i<9000&&g.hero.state==="ride";i++){const c=g.riding,cmd=b.fly(p,p.y+38);if(far(p)<Math.hypot(c.vx,c.vz)*.9+4&&g.hero.y>p.y+18)cmd.jump=true;b.step(cmd)}
  b.wait(.5);if(g.hero.state!=="chute")b.tap("jump");assert.equal(g.hero.state,"chute");for(let i=0;i<4000&&!g.hero.ground;i++){b.view=Math.atan2(p.x-g.hero.x,p.z-g.hero.z);b.step(far(p)>2?{y:1}:{})}
  b.wait(.3);b.press("Sign",p);b.wait(.2);paid();
});
test("one lap beats Duke, the pier is paid for and it earns",()=>{
  const {town,b,g,paid,done}=start("race",{cash:5200,owned:["moto","convertible"],shops:three});b.press("Line up",()=>town.goal,{near:3,seconds:400});
  for(let k=0;k<5&&!done();k++){b.until(()=>done()||!!town.menu,()=>town.goal?{...town.goal,stop:false}:undefined,{near:3,seconds:300});if(!done()&&town.menu)b.choose("Try again")}paid();
  for(let i=0;i<240;i++)b.step(g.riding&&speed(g.riding)>1?{y:-1}:{});const cash=g.cash;b.press("Pay $5,000",()=>g.plan.spots.pierEnd,{near:5,seconds:60});b.wait(1);assert.ok(town.story.done);assert.ok(cash-g.cash>=4900,"paid "+(cash-g.cash));assert.ok(town.trade.owns("pier"));
  // The ending may open a card. The pier trades once it is closed.
  for(let k=0;k<40;k++){b.wait(1);if(town.menu)town.close()}assert.ok(town.trade.books.pier.till+town.trade.books.pier.got>0,"the pier earns nothing");
});
