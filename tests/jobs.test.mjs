import "../city/later.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { closed,tally } from "../city/lane.ts";
import { works } from "../city/guide.ts";
import { plan } from "../city/plan.ts";
import { speed } from "../city/ride.ts";
import { Town } from "../city/town.ts";
import { firms,holds } from "../city/trade.ts";
import { Bot } from "./bot.mjs";

const city=plan(works),shop={till:0};
const start=(save={})=>{const town=new Town(city,save);return {town,b:new Bot(town),g:town.game,far:p=>Math.hypot(p.x-town.game.hero.x,p.z-town.game.hero.z)}};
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
    const near=new Set(),frame=bowl.frame,had=bowl.rolls[frame].length,up=bowl.standing;for(let i=0;i<900&&bowl.rolls[frame].length===had;i++){for(const p of bowl.pins)if(Math.hypot(p.x-bowl.x,p.z-bowl.z)<.23)near.add(p);b.step({});if(bowl.phase==="settle"){spy[throws]=up-bowl.standing;if(bowl.pins.some(p=>p.down&&!p.out&&!near.has(p)))knock++}}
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
const learner=(save={})=>{const o=start(save),{town,b}=o;town.enter(town.doors.find(o=>o.kind==="school"));b.wait(.1);return {...o,s:town.school}};
const lap=({town,b,g,s})=>{for(let n=0;s.now&&n<9000;n++){const q=town.goal,c=g.riding,off=Math.atan2(q.x-c.x,q.z-c.z)-c.yaw,a=Math.atan2(Math.sin(off),Math.cos(off)),v=Math.hypot(c.vx,c.vz);b.step({y:v<(Math.abs(a)>.5?7:12)?1:-.3,x:Math.max(-1,Math.min(1,-a*2.4))})}};
test("the driving school is one course: round it once for the time, the money and better fares, then again or away",()=>{
  const o=learner({cash:100,owned:["taxi"]}),{town,b,g,s}=o,fare=t=>{t.jobs.start("taxi");const {pay}=t.jobs.now;t.jobs.now=undefined;return pay};
  b.press("Ask about driving",town.room.mark("desk"),{near:.4});assert.deepEqual(town.menu.rows.map(r=>r.text),["Drive the cone course","Leave"]);b.choose("Leave");
  b.press("Drive the cone course",town.room.mark("yard"),{near:.4});assert.equal(town.room.kind,"yard");lap(o);
  const {cones}=town.games.best;assert.ok(cones>8&&cones<27,"round in "+cones);assert.equal(town.menu.title,cones.toFixed(1)+" seconds");assert.equal(town.room.kind,"school");assert.equal(g.cash,250);
  b.choose("Go again");assert.ok(s.now&&s.cones.length===20&&town.room.kind==="yard");lap(o);assert.ok(g.cash>=280);b.choose("Leave");town.exit();assert.equal(town.save().best.cones,town.games.best.cones);
  const plain=start({owned:["taxi"]}).town;let more=0,less=0;for(let i=0;i<12;i++){more+=fare(town);less+=fare(plain)}assert.ok(more>less*1.2,more+" against "+less);
});
test("three lost takes on the cones start again by themselves, with room for one more cone",()=>{
  const {town,b,s}=learner();town.school.drive();for(let i=0;i<3;i++){assert.equal(s.most,2);s.hits=3;b.wait(.1);assert.ok(s.over>0);assert.match(town.note.text,/^Again\. Too many/);b.wait(2);assert.equal(s.hits,0);assert.ok(s.now)}assert.equal(s.most,3);
});
test("every other parcel is fragile, from the first day",()=>{
  const {town}=start(),hot=[];for(let i=0;i<4;i++){town.jobs.done=i;town.jobs.start("courier");hot.push(town.jobs.now.hot);assert.equal(/^Fragile/.test(town.todo),i%2===1);town.jobs.now=undefined}assert.deepEqual(hot,[false,true,false,true])
});
test("cones stand still until somebody hits them",()=>{
  const {town,b,g,s}=learner(),go=s.drive(),size=s.cones.map(o=>o.size),q=town.goal;void go;b.wait(1);assert.deepEqual(s.cones.map(o=>o.size),size);
  Object.assign(g.riding,{x:q.x,z:q.z});Object.assign(g.hero,{x:q.x,z:q.z});for(let i=0;i<30&&!s.gate;i++){const c=g.riding,[x,z]=[town.room.at(-9,8).x-c.x,town.room.at(-9,8).z-c.z],l=Math.hypot(x,z);Object.assign(c,{x:c.x+x/l*.2,z:c.z+z/l*.2});Object.assign(g.hero,{x:c.x,z:c.z});b.step()}
  assert.equal(s.gate,1);b.step();assert.ok(s.cones.filter(o=>!o.down).every(o=>o.y===200&&!o.vy),"a cone hopped");
});
test("a shop earns while you play and at no other time, until its till is full",()=>{
  const {town,b,g}=start({cash:700}),f=firms[0],desk=town.doors.find(d=>d.firm===f.id),book=()=>town.trade.books[f.id];town.enter(desk);town.open(town.desk(desk));b.choose("Buy "+f.name);assert.equal(g.cash,700-f.price);town.close();
  b.wait(30);const {till}=book();assert.ok(Math.abs(till-f.earns/2)<1,till+" in half a minute");town.open({title:"Paused",rows:[]});b.wait(30);assert.equal(book().till,till);assert.equal(new Town(city,{shops:town.save().shops}).trade.books[f.id].till,till);
  book().till=f.earns*holds-1;town.close();b.wait(5);assert.equal(book().till,f.earns*holds);town.open(town.desk(desk));assert.match(town.menu.text,/full/);b.choose("Collect");assert.equal(book().till,0);assert.equal(g.cash,700-f.price+f.earns*holds);
  // What an older shop had put by is never cut down.
  const rich=start({shops:{[f.id]:{till:5000}}});rich.b.wait(2);assert.equal(rich.town.trade.books[f.id].till,5000);
});
const spot=p=>p&&p.x+","+p.z;
// Does whatever the words on the screen ask until the job is over.
const work=({town,b,g,far},kind)=>{
  const other=/Get |Take the|Talk|Go into|Pick up a fare/;let n=0;
  while(town.jobs.now&&n++<60){const j=town.jobs.now,q=town.goal;if(!q){b.wait(.5);continue}if(kind==="boat"&&g.hero.ride!=="boat"){b.board("boat",{seconds:60});continue}
    if(kind==="boat"&&j.stage<3&&Math.hypot(q.x-g.hero.x,q.z-g.hero.z)<26){b.step(speed(g.riding)>5?{y:-1}:{});n--;continue}
    // Thrown off on the way, he picks the bike up and goes on.
    if(kind==="tow"&&j.stage===0&&!g.riding&&g.vehicle("own-moto")&&far(g.vehicle(j.car))>14){if(g.hero.state==="tumble"){b.wait(.5);n--;continue}b.board("own-moto",{seconds:60});continue}
    if(kind==="tow"&&j.stage===1&&g.hero.ride!==j.car){if(g.hero.state==="tumble"){b.wait(.5);n--;continue}b.board(j.car,{seconds:90});continue}
    // Thrown off on the way, he gets back on.
    if(kind==="tow"&&j.stage===0&&!g.riding)b.board("own-moto",{seconds:60});
    if(kind==="tow"&&j.stage===0&&g.riding){b.until(()=>town.jobs.now?.stage!==0||!g.riding,()=>({x:town.goal.x,z:town.goal.z,stop:false}),{near:7,seconds:200});if(!g.riding)continue;if(town.jobs.now)b.off();b.board(town.jobs.now.car);continue}
    const was=j.stage;b.until(()=>!town.jobs.now||j.stage!==was||kind==="boat"&&j.stage<3&&Math.hypot(q.x-g.hero.x,q.z-g.hero.z)<24||spot(town.goal)!==spot(q)||g.prompt&&!other.test(g.prompt.text),()=>town.goal??g.hero,{near:2.4,seconds:160});if(town.menu)return;if(g.prompt&&town.jobs.now&&!other.test(g.prompt.text))b.tap("act");b.wait(.1)}
};
const all={cash:100,owned:["moto","taxi"],shops:{mango:shop}};
test("a car just bought stands in sight of the door, and the arrow is on it until he gets in",()=>{
  const {town,b,g}=start({cash:3000}),d=town.doors.find(o=>o.kind==="garage");town.enter(d);assert.ok(town.buy("hatch"));assert.equal(town.todo,"Get in your hatchback");town.exit();b.wait(.1);
  const c=g.vehicle("own-hatch"),h=g.hero,to=Math.atan2(c.x-h.x,c.z-h.z),turn=a=>Math.abs(Math.atan2(Math.sin(a),Math.cos(a)));
  assert.ok(Math.hypot(c.x-h.x,c.z-h.z)<24,"it is "+Math.hypot(c.x-h.x,c.z-h.z)+" m away");assert.ok(turn(to-h.yaw)<.6,"in front of him");assert.ok(turn(to+Math.PI-c.yaw)<.5,"and facing him");assert.ok(town.doors.every(o=>Math.hypot(o.x-c.x,o.z-c.z)>4),"clear of every door");
  assert.equal(town.goal,c);b.board("own-hatch",{seconds:30});b.wait(.1);assert.equal(town.gift,undefined);assert.notEqual(town.goal,c);
});
test("everything is open from the first minute: any taxi takes a fare, and nobody has to finish anything first",()=>{
  const {town,b,g,far}=start(),c=g.car("taxi","taxi",g.hero.x+3,g.hero.z,0,"#fc0");g.enter(c);b.wait(.1);assert.ok(town.hires(c));const d=town.doors.filter(o=>o.building.style==="deco").sort((p,q)=>far(p)-far(q))[0];b.press("Pick up a fare",d,{near:7});assert.equal(town.jobs.now.kind,"taxi");
});
test("a taxi fare is picked up, dropped off and paid",()=>{
  const t=start(all),{town,b,g,far}=t;b.fetch("own-taxi","taxi");const d=town.doors.filter(o=>o.building.style==="deco").sort((p,q)=>far(p)-far(q))[0];b.press("Pick up a fare",d,{near:7});work(t,"taxi");assert.ok(g.cash>120,"paid "+(g.cash-100));
});
test("a fare gets out by himself once the taxi stands where he wanted to go",()=>{
  const t=start(all),{town,b,g,far}=t;b.fetch("own-taxi","taxi");const d=town.doors.filter(o=>o.building.style==="deco").sort((p,q)=>far(p)-far(q))[0];b.press("Pick up a fare",d,{near:7});
  const j=town.jobs.now;for(let i=0;i<900&&!j.stage;i++)b.wait(1/60);assert.ok(j.stage,"nobody got in");g.put(g.riding,j.to.x,j.to.z,0);const cash=g.cash;b.wait(3);assert.ok(!town.jobs.now&&g.cash>cash,"he is still in there");
});
test("a car with unpaid bills goes back to Nana",()=>{const t=start(all),{b,g}=t;b.fetch("own-moto","motorbike");b.go(()=>g.actor("nana"),6,{seconds:300,fast:false});b.off();b.press("Talk to Nana",()=>g.actor("nana"),{near:1.4});b.choose("Recover");b.board("own-moto",{seconds:60});work(t,"tow");assert.ok(g.cash>120,"paid "+(g.cash-100))});
test("guests see the water and pay for it",()=>{const t=start(all),{b,g}=t;b.press("Talk to Cap",()=>g.actor("ferro"),{near:1.4,seconds:200});b.choose("Take guests");work(t,"boat");assert.ok(g.cash>120,"paid "+(g.cash-100))});
test("a parcel is carried in his arms to somebody who waits at the door, and his hands are free afterwards",()=>{
  const {town,b,g}=start();put(g,{x:30,z:-150});b.wait(.2);town.jobs.start("courier");b.wait(.1);const j=town.jobs.now,d=j.door;assert.equal(g.hero.clip,"carry");
  put(g,{x:d.x+Math.sin(d.yaw)*7,z:d.z+Math.cos(d.yaw)*7,y:d.y});b.wait(.3);assert.ok(j.taker&&Math.hypot(j.taker.x-d.x,j.taker.z-d.z)<1,"nobody came to the door");
  put(g,{x:d.x+Math.sin(d.yaw)*1.4,z:d.z+Math.cos(d.yaw)*1.4,y:d.y});b.wait(.2);assert.match(g.prompt.text,/parcel/i);b.tap("act");assert.equal(g.cash,0,"paid before anybody has it");
  for(let i=0;i<180&&town.jobs.now;i++)b.wait(1/60);assert.ok(g.cash>0);assert.notEqual(g.hero.clip,"carry");assert.equal(j.taker.clip,"carry","the box is in nobody's arms");assert.ok(Math.hypot(j.taker.x-g.hero.x,j.taker.z-g.hero.z)<1.3,"it flew from one to the other");assert.ok(!j.taker.stay);
});
test("a reload puts him back behind the same wheel, at the same hour, in the same rain",()=>{
  const {town,b,g}=start({hour:21});put(g,{x:30,z:-150});const c=g.car("mine","coupe",30,-150,0,"#ff7fa5");g.enter(c);b.wait(1.5);Object.assign(town.sky,{wet:true,next:1e9,air:{wet:1,rain:.7,fog:.1}});b.wait(.1);
  const left=structuredClone(town.save());assert.deepEqual(left.ride,{model:"coupe",color:"#ff7fa5",plate:"mine",id:"mine"});assert.equal(left.rain,.7);
  const next=new Town(city,left);put(next.game,g.hero);next.arrive(left.ride);const r=next.game.riding;assert.deepEqual([r?.model,r?.color,next.sky.wet],["coupe","#ff7fa5",true]);assert.equal(next.game.hero.board,undefined);assert.ok(!next.game.cars.some(o=>o!==r&&Math.hypot(o.x-r.x,o.z-r.z)<4),"something stands in it");
  g.leave(true);b.wait(1);assert.equal(town.save().ride,undefined);
  const lot=start(),was=lot.g.cars.find(c=>!c.driver&&c.model==="coupe");put(lot.g,was);lot.g.enter(was);lot.b.wait(1.5);const kept=structuredClone(lot.town.save()),back=new Town(city,kept);put(back.game,lot.g.hero);back.arrive(kept.ride);assert.equal(back.game.riding.id,was.id);assert.equal(back.game.cars.length,new Town(city).game.cars.length,"a reload made a twin of the car he borrowed");
});
test("fewer people are out on a wet night than on a dry afternoon",()=>{
  const out=save=>{const {town,b,g}=start(save);put(g,{x:86,z:-330});if(save.rain)town.sky.next=1e9;b.wait(1);return g.actors.filter(a=>!a.fixed&&a.x>74&&Math.hypot(a.x-86,a.z+330)<90).length},day=out({hour:14}),night=out({hour:23,rain:.8});
  assert.ok(day>5&&night<day*.7,night+" at night, "+day+" by day");
});
test("people on the pier stroll or stand, and nobody turns round and round",()=>{
  const {b,g}=start({hour:14}),pier=g.plan.spots.pier;put(g,{x:pier.x,z:pier.z,y:pier.y});const out=g.actors.filter(a=>a.floor!==undefined&&!a.fixed&&!a.stay&&Math.abs(a.x-pier.x)<70&&Math.abs(a.z-pier.z)<12),turns=new Map(out.map(a=>[a,[0,a.yaw]]));
  assert.ok(out.length>4,out.length+" on the pier");
  for(let i=0;i<600;i++){b.wait(.1);for(const [a,t] of turns){t[0]+=Math.abs(Math.atan2(Math.sin(a.yaw-t[1]),Math.cos(a.yaw-t[1])));t[1]=a.yaw}}
  for(const [a,[t]] of turns)assert.ok(t<Math.PI*10,a.name+" turned "+(t/Math.PI/2).toFixed(1)+" times in a minute");
});
