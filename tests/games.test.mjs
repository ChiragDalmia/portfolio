import "../city/later.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { plan } from "../city/plan.ts";
import { Game,idle } from "../city/game.ts";
import { Games } from "../city/games.ts";

const city=plan([]),dt=1/60,canvas={x:84,z:-182};
const make=()=>{const g=new Game(city),p=new Games(g);g.time=5;p.time=9;return {g,p,run(s,f=()=>idle){for(let i=0;i<s*60;i++){g.step(dt,{...idle,...f(i)});p.update(dt);g.events.length=0}}}};
const seat=(g,id,at)=>{const c=g.vehicle(id);g.enter(c);Object.assign(c,{vx:0,vz:0,vy:0,...at});return c};

test("the strip times itself between the arches",()=>{
  const {g,p,run}=make();g.cars=g.cars.filter(c=>!c.driver);
  seat(g,"gold",{x:28,z:-505,y:1.4,yaw:0});run(3.4,()=>({y:1}));assert.equal(p.now,"flat");
  for(let i=0;i<60*40&&p.now;i++){const c=g.riding;run(1/60,()=>({y:1,sprint:true,x:Math.max(-1,Math.min(1,(c.x-28)*.05+c.yaw*2))}))}
  assert.ok(p.best.flat>5&&p.best.flat<30,`${p.best.flat}`);
});
test("nobody who is only driving down the strip is timed, and a run ends when he slows down",()=>{
  for(const top of [13,30]){const {g,p,run}=make();g.cars=g.cars.filter(c=>!c.driver);const c=seat(g,"gold",{x:28,z:-520,y:1.4,yaw:0}),go=(s,want)=>run(s,()=>({y:c.vz<want?1:0,x:Math.max(-1,Math.min(1,(c.x-28)*.05+c.yaw*2))}));
    go(7,top);assert.ok(c.z>-470,`only at ${c.z}`);assert.equal(p.now,top>20?"flat":"");assert.equal(!!p.text,top>20);go(12,6);assert.equal(p.now,"");run(.5);assert.equal(p.text,"")}
});
test("a jet-ski run ends when you step off, and leaves the buoys standing",()=>{
  const {g,p,run}=make(),b=p.buoys[0],s=g.cars.find(c=>c.model==="jetski");seat(g,s.id,{x:b.x,z:b.z-20,y:0,yaw:0});run(4,()=>({y:1}));assert.equal(p.now,"buoy");
  g.leave();run(.2);assert.equal(p.now,"");assert.equal(p.buoys.filter(o=>g.gone.has(o)).length,0);
});
test("the ring is yours to box in and Nana only ducks",()=>{
  const {g,p,run}=make(),h=g.hero;Object.assign(h,{x:canvas.x-9,z:canvas.z,y:1.2,state:"foot"});for(let i=0;i<60*4&&!p.now;i++)run(1/60,()=>({y:1,view:Math.PI/2,jump:i%50>30}));assert.equal(p.now,"box","no way in");
  let touched=0;for(let i=0;i<60*12;i++){const f=p.foe;g.step(dt,{...idle,view:Math.atan2(f.x-h.x,f.z-h.z),y:Math.hypot(f.x-h.x,f.z-h.z)>1.2?1:0,act:i%26<2});p.update(dt);touched+=g.events.filter(e=>(e.kind==="punch"||e.kind==="hit")&&e.who&&e.who!=="zip"&&Math.hypot(e.x-h.x,e.z-h.z)<.1).length;g.events.length=0;assert.equal(h.stun,0)}
  assert.ok(p.score>2,"landed "+p.score);assert.equal(touched,0);
  // One pad, one hit: it takes no second fist, and it stays up until the first has landed.
  for(let i=0;i<600&&!p.open;i++)run(dt);assert.ok(p.open);const had=p.score,f=p.foe,pad=p.pad;h.yaw=Math.atan2(f.x-h.x,f.z-h.z);g.events.push({kind:"punch",what:"pads",x:h.x,z:h.z},{kind:"punch",what:"pads",x:h.x,z:h.z});p.update(dt);assert.equal(p.score,had+1);assert.ok(!p.open&&Math.abs(pad.show)>.2);assert.equal(p.cops.length,0);Object.assign(h,{x:100,z:-150,state:"foot"});run(.2);assert.equal(p.now,"");
});
test("between jobs a sky ring pays, and nothing with a clock starts",()=>{
  const {g,p}=make(),free=(s,f=()=>idle)=>{for(let i=0;i<s*60;i++){g.step(dt,{...idle,...f(i)});p.update(dt,true);assert.ok(p.now!=="flat"&&p.now!=="buoy"&&!p.cops.length);g.events.length=0}};
  seat(g,"comet",{x:28,z:-505,y:1.4,yaw:0});free(3,()=>({y:1,sprint:true}));const cash=g.cash;
  for(const r of p.rings.slice(0,2)){Object.assign(g.riding,{x:r.x,y:r.y,z:r.z});free(.05)}assert.equal(p.best.sky,2);assert.equal(g.cash,cash+18);
  p.heat=8;free(.5);assert.equal(p.heat,0);
});
test("the count of sky rings never drops during a run, however slowly you fly it",()=>{
  for(const gap of [3,9,25]){const {g,p,run}=make(),h=g.hero,seen=[];for(const r of p.rings){for(let i=0;i<gap*60;i++){Object.assign(h,{x:r.x+60,y:r.y,z:r.z,vy:0});g.time+=dt;p.update(dt)}Object.assign(h,{x:r.x,y:r.y,z:r.z});p.update(dt);p.update(dt);seen.push(p.text)}
    assert.deepEqual(seen,p.rings.map((_,i)=>`${i+1}/9`),`${gap} s apart`);assert.equal(p.best.sky,9);run(32,()=>{Object.assign(h,{x:80,z:-330,y:2});return {}});const r=p.rings[0];Object.assign(h,{x:r.x,y:r.y,z:r.z});p.update(dt);assert.equal(p.text,"1/9")}
});
test("a ramp pays for airtime and a hop does not",()=>{
  const {g,p,run}=make();g.cars=g.cars.filter(c=>!c.driver);const b=g.car("hopper","buggy",28,-470,0,"#fff");seat(g,"hopper",{x:28,z:-470,y:1.4,yaw:0});
  run(12,i=>({y:1,sprint:true,act:i%70>60}));assert.equal(p.best.air,undefined);assert.equal(g.cash,0);assert.ok(b.z>-300);
  const r=make(),k=city.blocks.find(o=>o.kind==="ramp"&&Math.abs(o.x-89)<.1&&Math.abs(o.z+96)<.1);r.g.cars=[r.g.vehicle("comet")];r.g.actors=[];const c=seat(r.g,"comet",{x:k.x-Math.sin(k.yaw)*55,z:k.z-Math.cos(k.yaw)*55,y:1.4,yaw:k.yaw});r.run(8,()=>{const side=(c.x-k.x)*Math.cos(k.yaw)-(c.z-k.z)*Math.sin(k.yaw),off=Math.atan2(Math.sin(c.yaw-k.yaw),Math.cos(c.yaw-k.yaw));return {y:1,x:Math.max(-1,Math.min(1,side*.08+off*2))}});assert.ok(r.p.best.air>18,String(r.p.best.air));
});
test("a buoy that is down stays down for the whole run",()=>{
  const {g,p,run}=make(),s=g.cars.find(c=>c.model==="jetski"),b=p.buoys[0];seat(g,s.id,{x:b.x,z:b.z-20,y:0,yaw:0});run(3,()=>({y:1}));assert.equal(p.now,"buoy");const down=p.score;assert.ok(down>0);
  Object.assign(g.riding,{x:b.x+60,z:b.z,vx:0,vz:0});for(let i=0;i<60*40;i++){g.step(dt,idle);p.update(dt);g.events.length=0;assert.ok(p.struck.size>=down)}
});
test("no side game starts, shows a number or pays in the middle of a mission",()=>{
  const {g,p}=make(),busy=(s,f=()=>idle)=>{for(let i=0;i<s*60;i++){g.step(dt,{...idle,...f(i)});p.update(dt,true,[]);assert.equal(p.now,"");assert.equal(p.text,"");assert.equal(p.cops.length,0);g.events.length=0}};
  seat(g,"gold",{x:28,z:-490,y:1.4,yaw:0});busy(3,()=>({y:1,sprint:true}));Object.assign(g.riding,{x:96,z:-405,y:1.4,vx:0,vz:0,yaw:Math.PI});busy(2.6,()=>({y:1}));
  p.heat=8;busy(.5);for(const r of p.rings){Object.assign(g.riding,{x:r.x,y:r.y,z:r.z});busy(.05)}
  g.leave();Object.assign(g.hero,{...canvas,y:1.75,state:"foot"});busy(1);assert.equal(g.cash,0);assert.deepEqual(p.best,{});
  p.show("9",9);p.now="flat";p.update(dt,true,[]);assert.equal(p.text+p.now,"");
});
test("trouble brings the patrol, which gives a warning, takes nothing and drives home",()=>{
  for(const [x,z] of [[80,-300],[264,-247],[-259,-80]]){
    const {g,p}=make(),h=g.hero,at=x+","+z;Object.assign(h,{x,z,y:g.world.floor(x,z,99),vx:0,vz:0,vy:0,state:"foot",ground:true});g.cash=100;p.heat=6;let near=1e9,came=false,line="",t=0;
    for(;t<70&&(!line||p.cops.length||p.leaving.length||p.officer);t+=dt){g.step(dt,idle);p.update(dt);came||=p.cops.length>0;for(const c of p.cops)near=Math.min(near,Math.hypot(c.x-h.x,c.z-h.z));for(const a of g.actors)if(a.kind==="cop"&&a.say&&g.time<a.said)line=a.say;g.events.length=0;assert.equal(g.cash,100,at);assert.equal(h.stun,0,at)}
    assert.ok(came&&near<14,at+": nearest "+near.toFixed());assert.ok(line,at+": nobody said a word");assert.ok(t<70&&!g.cars.some(c=>c.driver==="cop"),at+": still here");
  }
});
test("a patrol that loses you gives up, and a patrol car you take is yours",()=>{
  const {p,run}=make();p.heat=6;run(.1);assert.ok(p.cops.length);p.seen=true;for(let i=0;i<7&&p.cops.length;i++){for(const c of p.cops)Object.assign(c,{x:-300,z:560});run(1)}assert.equal(p.cops.length,0);
  const q=make();q.p.heat=6;q.run(.1);const c=q.p.cops[0],n=q.p.cops.length;q.g.enter(c);q.run(.1);assert.equal(q.p.cops.length,n-1);assert.ok(q.g.cars.includes(c)&&c.home.x);
});
