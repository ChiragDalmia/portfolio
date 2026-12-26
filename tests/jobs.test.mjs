import test from "node:test";
import assert from "node:assert/strict";
import { closed,tally } from "../city/bowl.ts";
import { Coach } from "../city/coach.ts";
import { works } from "../city/guide.ts";
import { plan } from "../city/plan.ts";
import { speed } from "../city/ride.ts";
import { Town } from "../city/town.ts";
import { Bot } from "./bot.mjs";

const city=plan(works),shop={stock:40,price:1,staff:true,till:0,got:0};
const start=(save={})=>{const town=new Town(city,{name:"Zip",mission:9,done:true,...save});return {town,b:new Bot(town),g:town.game,far:p=>Math.hypot(p.x-town.game.hero.x,p.z-town.game.hero.z)}};
const put=(g,p,yaw=0)=>Object.assign(g.hero,{x:p.x,z:p.z,y:p.y??g.world.floor(p.x,p.z,3),yaw,vx:0,vy:0,vz:0,state:"foot",ground:true,ride:"",stun:0});

test("frames add up the way they do in any alley",()=>{
  const totals=all=>tally(all).map(f=>f.total);
  assert.deepEqual(totals([[10],[10],[10],[10],[10,10,10]]),[30,60,90,120,150]);
  assert.deepEqual(totals([[5,5],[5,5],[5,5],[5,5],[5,5,5]]),[15,30,45,60,75]);
  assert.deepEqual(totals([[10],[3,7],[4,2],[10],[10,8,1]]),[20,34,40,68,87]);
  assert.deepEqual(totals([[3,4],[0,0],[9,1],[0,6],[2,3]]),[7,7,17,23,28]);
  assert.deepEqual(totals([[10],[4]]),[undefined,undefined,undefined,undefined,undefined]);
  assert.ok(closed([10],false)&&!closed([4],false)&&!closed([10,2],true)&&closed([4,5],true)&&!closed([4,6],true)&&closed([4,6,1],true));
});
test("a full round of bowling is thrown, scored and paid, then played again or left",()=>{
  const {town,b,g}=start({cash:10});put(g,{x:96,z:-433});b.wait(.1);b.press("Bowl five frames",{x:96,z:-434},{near:1});assert.ok(town.bowl);
  // Aim somewhere, hold for power, let go, and count what the pins say.
  const spy=[];let throws=0,knock=0;
  while(town.bowl.phase!=="over"){
    const bowl=town.bowl;for(let i=0;i<20;i++)b.step({});const turn=[0,.4,-.5,.1][throws%4];for(let t=0;t<Math.abs(turn);t+=1/60)b.step({x:Math.sign(turn)});for(let i=0;i<36;i++)b.step({act:true});b.step({});assert.equal(bowl.phase,"roll");throws++;
    const near=new Set(),frame=bowl.frame,had=bowl.rolls[frame].length,up=bowl.standing;for(let i=0;i<900&&bowl.rolls[frame].length===had;i++){for(const p of bowl.pins)if(Math.hypot(p.x-bowl.x,p.z-bowl.z)<.95)near.add(p);b.step({});if(bowl.phase==="settle"){spy[throws]=up-bowl.standing;if(bowl.pins.some(p=>p.down&&!p.out&&!near.has(p)))knock++}}
    assert.equal(bowl.rolls[frame].at(-1),spy[throws],"the card and the lane disagree");assert.ok(throws<16);
  }
  const {rolls,score}=town.bowl;assert.equal(rolls.length,5);assert.ok(rolls.every((r,i)=>closed(r,i===4)));assert.equal(score,tally(rolls)[4].total);assert.ok(score>0&&knock>0,"no pin ever hit another");
  assert.ok(g.cash>10&&town.games.best.bowl===score);b.choose("Play again");assert.equal(town.bowl.rolls.length,1);assert.equal(town.bowl.score,0);b.step({});b.tap("jump");assert.equal(town.bowl,undefined);b.wait(.5);assert.equal(town.menu,undefined);
});
test("every named building opens and lets you out, and no other has a door",()=>{
  const {town,b,g}=start(),named=new Set(town.doors.map(d=>d.building)),bad=[],kinds=new Set();assert.equal(town.doors.length,145);
  for(const d of town.doors){
    g.cars=g.cars.filter(c=>Math.hypot(c.x-d.x,c.z-d.z)>8);put(g,{x:d.x+Math.sin(d.yaw),z:d.z+Math.cos(d.yaw),y:d.y});b.wait(.05);if(g.prompt?.text!=="Go into "+d.name){bad.push(d.name+" saw "+g.prompt?.text);continue}
    b.tap("act");if(!town.room){bad.push(d.name+" stayed shut");continue}kinds.add(town.room.kind);assert.ok(!g.world.hit(g.hero.x,g.hero.z,.36,g.hero.y,1.7,.3),"inside the furniture at "+d.name);b.wait(.1);if(g.prompt?.text!=="Go outside"){bad.push(d.name+" inside saw "+g.prompt?.text);town.exit();continue}
    b.tap("act");if(town.room||Math.hypot(g.hero.x-d.x,g.hero.z-d.z)>4||g.world.hit(g.hero.x,g.hero.z,.3,g.hero.y,1.7,.3))bad.push(d.name+" kept him");
  }
  assert.deepEqual(bad,[]);assert.ok(kinds.size>18,[...kinds].join());
  for(const o of city.buildings.filter(o=>!named.has(o)).slice(0,60)){const x=o.x+Math.sin(o.yaw)*(o.d/2+1),z=o.z+Math.cos(o.yaw)*(o.d/2+1);put(g,{x,z});b.step();assert.ok(!/^Go into/.test(g.prompt?.text??"")||town.doors.some(d=>Math.hypot(d.x-x,d.z-z)<2.4),"a nameless building opens")}
});
test("three tests at Safe Enough earn three certificates, and those open better work",()=>{
  const {town,b,g,far}=start({mission:6,done:false,cash:100,owned:["moto","taxi"]}),d=town.doors.find(o=>o.kind==="school"),s=town.school;put(g,{x:d.x+Math.sin(d.yaw),z:d.z+Math.cos(d.yaw),y:d.y});b.press("Go into "+d.name,d,{near:.5});
  b.press("Ask about",town.room.mark("desk"),{near:.4});b.choose("Hazard");const bays=["flammable","corrosive","gas under pressure","toxic"];
  while(s.now==="labels")if(!s.held)b.press("Pick up",s.drums.filter(o=>!o.done).sort((p,q)=>far(p)-far(q))[0],{near:.5,seconds:30});else b.press("Put it with "+bays[s.held.is%4],town.room.mark("bay"+s.held.is%4),{near:.4,seconds:30});
  assert.ok(town.certs.has("labels"));if(town.menu)b.choose("Leave");
  b.press("Cone course",town.room.mark("yard"),{near:.4});for(let n=0;s.now==="cones"&&n<9000;n++){const q=town.goal,c=g.riding,off=Math.atan2(q.x-c.x,q.z-c.z)-c.yaw,a=Math.atan2(Math.sin(off),Math.cos(off)),v=Math.hypot(c.vx,c.vz);b.step({y:v<(Math.abs(a)>.5?7:12)?1:-.3,x:Math.max(-1,Math.min(1,-a*2.4))})}
  assert.ok(town.certs.has("cones"));if(town.menu)b.choose("Leave");
  b.press("Course builder",town.room.mark("course"),{near:.4});for(const x of ["Enrolment","Identity","Training","Attendance","Assessment","Issuance","Verification","Launch"])b.choose(x);assert.deepEqual([...town.certs].sort(),["cones","course","labels"]);
  town.exit();const plain=start({mission:6,done:false,owned:["taxi"]}),offer=(t,kind)=>{t.jobs.done=1;t.jobs.start(kind);const j=t.jobs.now;t.jobs.now=undefined;return j};
  for(const kind of ["courier","taxi"]){assert.ok(offer(town,kind).hot,kind);assert.ok(!offer(plain.town,kind).hot,kind)}assert.ok(town.trade.trained&&!plain.town.trade.trained);
});
test("a shop sells while you play and at no other time",()=>{
  const {town,b}=start({shops:{mango:{...shop}}}),book=()=>town.trade.books.mango;b.wait(30);const till=book().till;assert.ok(till>0&&book().stock<40);
  town.open({title:"Paused",rows:[]});b.wait(30);assert.equal(book().till,till);const later=new Town(city,{name:"Zip",mission:9,done:true,shops:{mango:{...book()}}});assert.equal(later.trade.books.mango.till,till);
  const bare=start({shops:{mango:{...shop,stock:0}}});bare.b.wait(30);assert.equal(bare.town.trade.books.mango.till,0);
});
// Does whatever the words on the screen ask until the job is over.
const work=({town,b,g},kind)=>{
  const other=/Get |Take the|Talk|Go into|Pick up a fare/;let n=0;
  while(town.jobs.now&&n++<60){const j=town.jobs.now,q=town.goal;if(!q){b.wait(.5);continue}if(kind==="boat"&&g.hero.ride!=="boat"){b.board("boat",{seconds:60});continue}
    if(kind==="boat"&&j.stage<3&&Math.hypot(q.x-g.hero.x,q.z-g.hero.z)<26){b.step(speed(g.riding)>5?{y:-1}:{});n--;continue}
    if(kind==="tow"&&j.stage===0&&g.riding){b.until(()=>town.jobs.now?.stage!==0,()=>({x:town.goal.x,z:town.goal.z,stop:false}),{near:7,seconds:200});if(town.jobs.now)b.off();b.board(town.jobs.now.car);continue}
    b.until(()=>!town.jobs.now||kind==="boat"&&j.stage<3&&Math.hypot(q.x-g.hero.x,q.z-g.hero.z)<24||JSON.stringify(town.goal)!==JSON.stringify(q)||g.prompt&&!other.test(g.prompt.text),()=>town.goal??g.hero,{near:2.4,seconds:160});if(town.menu)return;if(g.prompt&&town.jobs.now&&!other.test(g.prompt.text))b.tap("act");b.wait(.1)}
};
const all={cash:100,owned:["moto","taxi"],shops:{mango:shop}};
test("a car just bought stands in sight of the door, and the arrow is on it until he gets in",()=>{
  const {town,b,g}=start({done:true,cash:3000}),d=town.doors.find(o=>o.kind==="garage");town.enter(d);assert.ok(town.buy("hatch"));assert.equal(town.todo,"Get in your hatchback");town.exit();b.wait(.1);
  const c=g.vehicle("own-hatch"),h=g.hero,to=Math.atan2(c.x-h.x,c.z-h.z),turn=a=>Math.abs(Math.atan2(Math.sin(a),Math.cos(a)));
  assert.ok(Math.hypot(c.x-h.x,c.z-h.z)<24,"it is "+Math.hypot(c.x-h.x,c.z-h.z)+" m away");assert.ok(turn(to-h.yaw)<.6,"in front of him");assert.ok(turn(to+Math.PI-c.yaw)<.5,"and facing him");assert.ok(town.doors.every(o=>Math.hypot(o.x-c.x,o.z-c.z)>4),"clear of every door");
  assert.equal(town.goal,c);b.board("own-hatch",{seconds:30});b.wait(.1);assert.equal(town.gift,undefined);assert.notEqual(town.goal,c);
});
test("the taxi he is left with takes a fare first, and any other day a stranger's taxi takes none",()=>{
  const t=start({done:true}),{town,b,g,far}=t,coach=new Coach(new Set()),idea=()=>coach.idea(town);assert.match(idea().text,/Bowl|Box|jump|flat|buoy/);const c=g.car("taxi","taxi",g.hero.x+3,g.hero.z,0,"#fc0");assert.equal(idea().text,"Take the taxi out");g.enter(c);b.wait(.1);assert.equal(idea().text,"Pick up a fare");
  const d=town.doors.filter(o=>o.building.style==="deco").sort((p,q)=>far(p)-far(q))[0];assert.deepEqual([idea().x,idea().z],[d.x,d.z]);b.press("Pick up a fare",d,{near:7});assert.equal(town.jobs.now.kind,"taxi");assert.equal(idea(),undefined);town.jobs.settle();assert.notEqual(idea().text,"Pick up a fare","once is enough");
  town.story.done=false;assert.equal(town.hires(c),false);assert.equal(idea(),undefined);
});
test("what is left to do leads somewhere he can do it from where he sits",()=>{
  const {town,b,g}=start({done:true,best:{bowl:9,box:9,air:9,flat:9}}),coach=new Coach(new Set()),car=g.cars.find(c=>!c.driver&&c.model==="hatch");g.enter(car);b.wait(.1);let i=coach.idea(town);
  assert.equal(i.text,"Get a boat for the buoy run");const boat=g.cars.find(c=>c.x===i.x&&c.z===i.z);assert.ok(boat,"the arrow is on a boat");g.leave();put(g,boat);g.enter(boat);b.wait(.1);i=coach.idea(town);assert.equal(i.text,"Hit the buoys");assert.ok(town.games.buoys.some(p=>p.x===i.x&&p.z===i.z));
  town.games.best.buoy=9;assert.equal(coach.idea(town),undefined);
});
test("a taxi fare is picked up, dropped off and paid",()=>{
  const t=start(all),{town,b,g,far}=t;b.fetch("own-taxi","taxi");const d=town.doors.filter(o=>o.building.style==="deco").sort((p,q)=>far(p)-far(q))[0];b.press("Pick up a fare",d,{near:7});work(t,"taxi");assert.ok(g.cash>120,"paid "+(g.cash-100));
});
test("a car with unpaid bills goes back to Nana",()=>{const t=start(all),{b,g}=t;b.fetch("own-moto","motorbike");b.press("Talk to Nana",()=>g.actor("nana"),{near:6,seconds:200});b.choose("Recover");work(t,"tow");assert.ok(g.cash>120,"paid "+(g.cash-100))});
test("guests see the water and pay for it",()=>{const t=start(all),{b,g}=t;b.press("Talk to Cap",()=>g.actor("ferro"),{near:1.4,seconds:200});b.choose("Take guests");work(t,"boat");assert.ok(g.cash>120,"paid "+(g.cash-100))});
