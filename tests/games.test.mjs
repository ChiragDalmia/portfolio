import test from "node:test";
import assert from "node:assert/strict";
import { plan } from "../city/plan.ts";
import { Game,idle } from "../city/game.ts";
import { Games } from "../city/games.ts";

const city=plan([]),dt=1/60,canvas={x:84,z:-182};
const make=()=>{const g=new Game(city),p=new Games(g);g.time=5;p.time=9;return {g,p,run(s,f=()=>idle){for(let i=0;i<s*60;i++){g.step(dt,{...idle,...f(i)});p.update(dt);g.events.length=0}}}};
const seat=(g,id,at)=>{const c=g.vehicle(id);g.enter(c);Object.assign(c,{vx:0,vz:0,vy:0,...at});return c};

test("driving into the pins bowls, pays and sets them up again",()=>{
  const {g,p,run}=make();seat(g,"comet",{x:96,z:-405,y:1.4,yaw:Math.PI});run(2.6,()=>({y:1}));assert.ok(p.score>=3,`only ${p.score} pins`);
  Object.assign(g.riding,{x:96,z:-405,y:1.4,vx:0,vz:0});run(12);assert.ok(g.cash>0);assert.equal(p.pins.filter(o=>g.gone.has(o)).length,0);
});
test("one throw scores once, and the pins stand again for the next from the end of the lane",()=>{
  const {g,p,run}=make(),throwOne=()=>{seat(g,"comet",{x:96,z:-405,y:1.4,yaw:Math.PI});run(2.4,()=>({y:1}));Object.assign(g.riding,{x:96,z:-420,vx:0,vz:0});run(6)};
  throwOne();const first=g.cash;assert.ok(first>=60&&p.best.bowl>=3);run(40);assert.equal(g.cash,first,"paid again for the same pins");assert.equal(p.pins.filter(o=>g.gone.has(o)).length,0);
  throwOne();assert.ok(g.cash>=first+60,"no second go");
});
test("the strip times itself between the arches",()=>{
  const {g,p,run}=make();g.cars=g.cars.filter(c=>!c.driver);
  seat(g,"gold",{x:28,z:-505,y:1.4,yaw:0});run(1.6,()=>({y:1}));assert.equal(p.now,"flat");
  for(let i=0;i<60*40&&p.now;i++){const c=g.riding;run(1/60,()=>({y:1,sprint:true,x:Math.max(-1,Math.min(1,(c.x-28)*.05+c.yaw*2))}))}
  assert.ok(p.best.flat>5&&p.best.flat<30,`${p.best.flat}`);
});
test("a jet-ski run ends when you step off, and leaves the buoys standing",()=>{
  const {g,p,run}=make(),b=p.buoys[0],s=g.cars.find(c=>c.model==="jetski");seat(g,s.id,{x:b.x,z:b.z-20,y:0,yaw:0});run(3,()=>({y:1}));assert.equal(p.now,"buoy");
  g.leave();run(.2);assert.equal(p.now,"");assert.equal(p.buoys.filter(o=>g.gone.has(o)).length,0);
});
test("stepping into the ring starts a bout and stepping out ends it",()=>{
  const {g,p,run}=make();Object.assign(g.hero,{...canvas,y:1.8});run(.2);assert.equal(p.now,"box");assert.equal(p.foe.state,"fight");
  Object.assign(g.hero,{x:100,z:-150,state:"foot"});run(.2);assert.equal(p.now,"");
});
test("the ring has a way in and holds the fight, brings no police and opens between jobs",()=>{
  const {g,p,run}=make(),{x,z}=canvas;Object.assign(g.hero,{x:x-9,z,y:1.2,state:"foot"});run(1.6,()=>({y:1,view:Math.PI/2}));assert.ok(Math.hypot(g.hero.x-x,g.hero.z-z)<4,"Zip could not walk in");assert.equal(p.now,"box");
  for(const side of [0,Math.PI/2,Math.PI]){Object.assign(g.hero,{x,z,y:1.75,vx:0,vz:0,state:"foot"});run(2,()=>({y:1,view:side}));assert.ok(Math.hypot(g.hero.x-x,g.hero.z-z)<6,"out through the ropes")}
  p.heat=3.9;for(let i=0;i<20;i++){g.emit("punch",g.hero,1);p.update(dt);g.events.length=0}assert.equal(p.cops.length,0);assert.equal(p.heat,0);
  const q=make();Object.assign(q.g.hero,{x,z,y:1.75,state:"foot"});for(let i=0;i<30;i++){q.g.step(dt,idle);q.p.update(dt,true,true);q.g.events.length=0}assert.equal(q.p.now,"box");
  q.p.update(dt,true);assert.equal(q.p.now,"");assert.equal(q.p.foe,undefined);
});
test("nobody boxes from the sand, and a hop clears the ropes from every side",()=>{
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,{g,p,run}=make(),from={x:canvas.x-Math.sin(a)*8.6,z:canvas.z-Math.cos(a)*8.6};if(g.world.hit(from.x,from.z,.4,1.2,1.7))continue;Object.assign(g.hero,{...from,y:1.2,state:"foot"});g.actors=[];
    for(let k=0;k<3&&!p.now;k+=dt)run(dt,()=>({y:1,view:Math.atan2(canvas.x-g.hero.x,canvas.z-g.hero.z),jump:k%.8>.4}));assert.equal(p.now,"box",`no way in from ${i}`);
    assert.ok(g.hero.y>1.55&&Math.max(Math.abs(g.hero.x-canvas.x),Math.abs(g.hero.z-canvas.z))<4.4,`a bout from the sand at ${i}`);
  }
});
test("between jobs a throw, a jump and a sky ring pay, and nothing with a clock starts",()=>{
  const {g,p}=make(),free=(s,f=()=>idle)=>{for(let i=0;i<s*60;i++){g.step(dt,{...idle,...f(i)});p.update(dt,true,true);assert.ok(p.now!=="flat"&&p.now!=="buoy"&&!p.cops.length);g.events.length=0}};
  seat(g,"comet",{x:96,z:-405,y:1.4,yaw:Math.PI});free(8,i=>({y:i<150?1:0}));assert.ok(p.best.bowl>=3&&g.cash>=60);const cash=g.cash;
  for(const r of p.rings.slice(0,2)){Object.assign(g.riding,{x:r.x,y:r.y,z:r.z});free(.05)}assert.equal(p.best.sky,2);assert.equal(g.cash,cash+150);
  p.heat=8;free(.5);assert.equal(p.heat,0);
});
test("the count of sky rings never drops during a run, however slowly you fly it",()=>{
  for(const gap of [3,9,25]){const {g,p,run}=make(),h=g.hero,seen=[];for(const r of p.rings){for(let i=0;i<gap*60;i++){Object.assign(h,{x:r.x+60,y:r.y,z:r.z,vy:0});g.time+=dt;p.update(dt)}Object.assign(h,{x:r.x,y:r.y,z:r.z});p.update(dt);p.update(dt);seen.push(p.text)}
    assert.deepEqual(seen,p.rings.map((_,i)=>`${i+1}/9`),`${gap} s apart`);assert.equal(p.best.sky,9);run(32,()=>{Object.assign(h,{x:80,z:-330,y:2});return {}});const r=p.rings[0];Object.assign(h,{x:r.x,y:r.y,z:r.z});p.update(dt);assert.equal(p.text,"1/9")}
});
test("a ramp pays for airtime and the jump button does not",()=>{
  const {g,p,run}=make();g.cars=g.cars.filter(c=>!c.driver);const b=g.car("hopper","buggy",28,-470,0,"#fff");seat(g,"hopper",{x:28,z:-470,y:1.4,yaw:0});
  run(9,i=>({y:1,sprint:true,jump:i%70>60}));assert.equal(p.best.air,undefined);assert.equal(g.cash,0);assert.ok(b.z>-300);
  const r=make(),k=city.blocks.find(o=>o.kind==="ramp"&&Math.abs(o.x-89)<.1&&Math.abs(o.z+96)<.1);r.g.cars=[r.g.vehicle("comet")];seat(r.g,"comet",{x:k.x-Math.sin(k.yaw)*55,z:k.z-Math.cos(k.yaw)*55,y:1.4,yaw:k.yaw});r.run(6,()=>({y:1}));assert.ok(r.p.best.air>18,String(r.p.best.air));
});
test("a buoy that is down stays down for the whole run",()=>{
  const {g,p,run}=make(),s=g.cars.find(c=>c.model==="jetski"),b=p.buoys[0];seat(g,s.id,{x:b.x,z:b.z-20,y:0,yaw:0});run(3,()=>({y:1}));assert.equal(p.now,"buoy");const down=p.score;assert.ok(down>0);
  Object.assign(g.riding,{x:b.x+60,z:b.z,vx:0,vz:0});for(let i=0;i<60*40;i++){g.step(dt,idle);p.update(dt);g.events.length=0;assert.ok(p.struck.size>=down)}
});
test("no side game starts, shows a number or pays while a job is running",()=>{
  const {g,p}=make(),busy=(s,f=()=>idle)=>{for(let i=0;i<s*60;i++){g.step(dt,{...idle,...f(i)});p.update(dt,true);assert.equal(p.now,"");assert.equal(p.text,"");assert.equal(p.cops.length,0);g.events.length=0}};
  seat(g,"gold",{x:28,z:-490,y:1.4,yaw:0});busy(3,()=>({y:1,sprint:true}));Object.assign(g.riding,{x:96,z:-405,y:1.4,vx:0,vz:0,yaw:Math.PI});busy(2.6,()=>({y:1}));
  p.heat=8;busy(.5);for(const r of p.rings){Object.assign(g.riding,{x:r.x,y:r.y,z:r.z});busy(.05)}
  g.leave();Object.assign(g.hero,{...canvas,y:1.75,state:"foot"});busy(1);assert.equal(g.cash,0);assert.deepEqual(p.best,{});
  p.show("9",9);p.now="flat";p.update(dt,true);assert.equal(p.text+p.now,"");
});
test("the patrol comes all the way out along the pier, and standing still out there pays nothing",()=>{
  for(const x of [186,264]){const {g,p}=make(),h=g.hero;Object.assign(h,{x,z:-247,y:g.world.floor(x,-247,6)});p.heat=6;let near=1e9,t=0,called=false;
    for(;t<30&&!(called&&!p.cops.length);t+=1/60){g.step(1/60,idle);p.update(1/60);called||=p.cops.length>0;assert.notEqual(p.shown,"GONE","paid for standing still");for(const c of p.cops)near=Math.min(near,Math.hypot(c.x-h.x,c.z-h.z));g.events.length=0}
    assert.ok(called&&near<13,`nearest ${near.toFixed()} m from ${x}`)}
});
test("trouble brings the patrol, and outrunning it pays",()=>{
  const {g,p,run}=make();p.heat=6;run(.1);assert.ok(p.cops.length);for(const c of p.cops)Object.assign(c,{x:-300,z:560});for(let i=0;i<7;i++){run(1);for(const c of p.cops)Object.assign(c,{x:-300,z:560})}
  assert.equal(p.cops.length,0);assert.ok(g.cash>0);
});
test("officers reach you anywhere on land, say it themselves and drive off afterwards",()=>{
  for(const [x,z,view] of [[80,-300,Math.PI],[100,40,0],[150,-250,1.6],[52,-200,0],[-259,-80,3],[478,-30,0]]){
    const {g,p}=make(),h=g.hero,at=`${x},${z}`;Object.assign(h,{x,z,y:g.world.floor(x,z,99),vx:0,vz:0,vy:0,state:"foot",ground:true});g.view=view;g.cash=100;p.heat=5;
    let near=0,line="",seated=true,t=0;for(;t<60&&(!line||p.cops.length||p.leaving.length||p.officer);t+=1/60){
      const cars=[...p.cops,...p.leaving];g.step(1/60,{...idle,view});p.update(1/60);g.events.length=0;if(!near&&p.cops.some(c=>Math.hypot(c.x-x,c.z-z)<13))near=t;
      const a=g.actors.find(a=>/usted/.test(a.say)&&g.time<a.said);if(a&&!line)line=a.kind;if(cars.some(c=>!c.driver&&p.officer?.car!==c&&g.cars.includes(c)))seated=false;
      for(const c of cars)if(!g.cars.includes(c))assert.ok(Math.hypot(c.x-h.x,c.z-h.z)>23,`${at}: a patrol car vanished in plain sight`);
    }
    assert.ok(near>0&&near<9,`${at}: arrived after ${near.toFixed(1)} s`);assert.equal(line,"cop",at);assert.ok(seated,`${at}: an empty patrol car`);assert.ok(t<60&&g.cash<100,at);assert.ok(!g.cars.some(c=>c.driver==="cop"),at);
  }
});
test("officers who cannot get near give up, and a patrol car you take is yours",()=>{
  const {g,p,run}=make();p.heat=5;run(.1);for(let i=0;i<24&&p.cops.length;i++){run(1);for(const c of p.cops)Object.assign(c,{x:g.hero.x,z:g.hero.z+60,vx:0,vz:0})}assert.ok(p.cops.length);run(1.4);assert.equal(p.cops.length,0);assert.ok(g.cash>0);
  const c=p.leaving[0],n=p.leaving.length;g.enter(c);run(.1);assert.equal(p.leaving.length,n-1);assert.ok(g.cars.includes(c)&&c.driver==="hero"&&c.home.x);
});
