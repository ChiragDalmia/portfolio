import test from "node:test";
import assert from "node:assert/strict";
import { plan } from "../city/plan.ts";
import { Game,idle } from "../city/game.ts";
import { tempers } from "../city/cast.ts";
import { along,coast } from "../city/land.ts";
import { random } from "../city/spatial.ts";

const dt=1/60,city=plan([]),run=(g,seconds,input={})=>{for(let i=0;i<seconds*60;i++)g.step(dt,typeof input==="function"?input(g,i/60):{...idle,...input})};
const toward=(g,p,extra={})=>({...idle,view:Math.atan2(p.x-g.hero.x,p.z-g.hero.z),y:1,...extra});

test("every line can be read at a glance",()=>{
  for(const [kind,t] of Object.entries(tempers))for(const [mood,list] of Object.entries(t.lines)){assert.ok(list.length,`${kind} ${mood}`);for(const l of list)assert.ok(l.split(/\s+/).length<=6,`"${l}" is too long`)}
});
test("walk, sprint and jump respond at once",()=>{
  const g=new Game(city);run(g,.25,{y:1});assert.ok(Math.hypot(g.hero.vx,g.hero.vz)>4.5);
  run(g,.4,{y:1,sprint:true});assert.ok(Math.hypot(g.hero.vx,g.hero.vz)>9);
  const y=g.hero.y;g.step(dt,{...idle,jump:true});run(g,.2,{jump:true});assert.ok(g.hero.y>y+.9);run(g,1);assert.ok(g.hero.ground);
});
test("walking up to the bike and pausing starts the ride with no button",()=>{
  const g=new Game(city),bike=g.vehicle("first");let t=0;
  while(g.hero.state!=="ride"&&t<5){g.step(dt,toward(g,bike));t+=dt}
  assert.equal(g.hero.ride,"first");assert.ok(t<2.6,`took ${t.toFixed(1)} s`);
});
test("running past a car does not climb in, and a car just left does not take you back",()=>{
  const g=new Game(city),c=g.vehicle("comet");Object.assign(g.hero,{x:c.x-3,z:c.z-9});
  run(g,1.6,{y:1,sprint:true,view:0});assert.equal(g.hero.state==="ride",false);
  g.enter(c);g.step(dt,{...idle,act:true});run(g,1.5);assert.equal(g.hero.state,"foot");assert.equal(g.hero.ride,"");
});
test("bailing out at speed tumbles, from the air it opens a parachute, and both recover",()=>{
  const g=new Game(city),c=g.vehicle("comet");Object.assign(c,{x:28,z:-200,y:1.2,yaw:0});g.enter(c);run(g,2,{y:1});
  g.step(dt,{...idle,act:true});assert.equal(g.hero.state,"tumble");run(g,3);assert.equal(g.hero.state,"foot");
  const p=g.cars.find(v=>v.model==="plane");Object.assign(p,{x:200,z:-150,y:60,vx:0,vz:40,yaw:0,ground:false});g.enter(p);g.step(dt,{...idle});g.step(dt,{...idle,act:true});
  assert.equal(g.hero.state,"chute");run(g,20);assert.ok(["swim","foot"].includes(g.hero.state));
});
test("walking into the sea swims and swimming back walks",()=>{
  const g=new Game(city);Object.assign(g.hero,{x:118,z:-200});run(g,4,{y:1,view:Math.PI/2});assert.equal(g.hero.state,"swim");
  run(g,7,{y:1,sprint:true,view:-Math.PI/2});assert.equal(g.hero.state,"foot");
});
test("a punch gets a reaction and a second one gets the wallet",()=>{
  const g=new Game(city),a=g.actors.find(p=>p.kind==="suit");Object.assign(g.hero,{x:a.x-1,z:a.z,y:a.y,yaw:Math.PI/2});
  g.step(dt,{...idle,act:true});assert.ok(a.say);g.step(dt,idle);Object.assign(g.hero,{x:a.x-1,z:a.z,yaw:Math.PI/2,swing:0});g.step(dt,{...idle,act:true});
  assert.equal(a.state,"down");assert.ok(g.drops.length>3);
  run(g,6,()=>{const p=[...g.drops].sort((p,q)=>Math.hypot(p.x-g.hero.x,p.z-g.hero.z)-Math.hypot(q.x-g.hero.x,q.z-g.hero.z))[0];return p?toward(g,p):idle});assert.ok(g.cash>=120,`${g.cash} picked up`);
});
test("cars knock over clutter, which comes back later",()=>{
  const g=new Game(city),c=g.vehicle("comet"),p=city.props.find(o=>o.kind==="parasol");
  Object.assign(c,{x:p.x-9,z:p.z,y:p.y,yaw:Math.PI/2,vx:30,vz:0});g.enter(c);run(g,.6,{y:1});assert.ok(g.gone.size>0);
});
test("traffic keeps moving and the simulation stays fast",()=>{
  const g=new Game(city);run(g,20);const t=g.cars.filter(c=>c.driver==="npc"&&c.track&&Math.hypot(c.x-g.hero.x,c.z-g.hero.z)<240);
  assert.ok(t.length>4);assert.ok(t.filter(c=>Math.hypot(c.vx,c.vz)>2).length>t.length*.5,`${t.filter(c=>Math.hypot(c.vx,c.vz)>2).length} of ${t.length} moving`);
  const from=performance.now();run(g,5);assert.ok((performance.now()-from)/300<2,`${((performance.now()-from)/300).toFixed(2)} ms a step`);
});
// Forty places on the streets and the sand, six seconds in each. Nobody appears or vanishes in plain sight.
for(const small of [false,true])test(`every street and beach is busy${small?" on a small machine":""}`,()=>{
  const g=new Game(city,small),h=g.hero,rng=random(small?8:3),walks=city.tracks.filter(t=>t.way.walk||t.way.kind==="loop"),was=new Map(),crowd=small?5:8,cars=small?2:3;let quiet=0,all=0;
  for(let k=0;k<40;k++){
    let x,z;const street=k%3>0;if(street){const t=walks[Math.floor(rng()*walks.length)],p=along(t,rng()*t.length),l=t.way.width/2+1;x=p.x+Math.cos(p.yaw)*l;z=p.z-Math.sin(p.yaw)*l}else{z=-470+rng()*530;x=66+rng()*(coast(z)-74)}
    const y=g.world.floor(x,z,4);if(g.world.hit(x,z,.5,y,1.7)){k--;continue}
    if(h.ride)g.leave();Object.assign(h,{x,y,z,vx:0,vy:0,vz:0,state:"foot"});was.clear();const at=`${x.toFixed()},${z.toFixed()}`;
    for(let i=0;i<360;i++){
      g.step(dt,{...idle,view:Math.sin(i/60)*2});g.events.length=0;
      for(const o of [...g.actors,...g.cars]){const q=was.get(o);if(q&&i>60&&o.state!=="drive"&&Math.hypot(o.x-q[0],o.z-q[1])>5){const to=Math.atan2(o.x-h.x,o.z-h.z)-g.view;assert.ok(Math.cos(to)<.62||g.flow.hidden(o.x,o.z,100),`${o.id} popped up near ${at}`)}was.set(o,[o.x,o.z])}
      if(i<60||i%30)continue;
      const people=g.actors.filter(a=>a.state!=="drive"&&Math.hypot(a.x-h.x,a.z-h.z)<60).length,moving=g.cars.filter(c=>c.driver&&Math.hypot(c.vx,c.vz)>1&&Math.hypot(c.x-h.x,c.z-h.z)<60).length;
      assert.ok(people>=crowd,`${people} people at ${at}`);if(!street)continue;all++;if(moving<cars)quiet++;
    }
  }
  assert.ok(quiet<all*.05,`${quiet} of ${all} looks found fewer than ${cars} moving cars`);
});
test("a bus across the road is pushed out of the way, not to the horizon",()=>{
  const g=new Game(city);g.cars=g.cars.filter(c=>c.driver!=="npc");const c=g.vehicle("gold"),b=g.car("wall","bus",28,-160,Math.PI/2,"#ffffff");Object.assign(c,{x:28,z:-175,y:1.2,yaw:0});g.enter(c);let t=0;
  while(c.z<-100&&t<9){g.step(dt,{...idle,y:1});g.events.length=0;t+=dt}assert.ok(t<5.5,`${t.toFixed(1)} s, bus at ${b.z.toFixed()}`);
});
test("standing in the road stops the traffic but never steals a car",()=>{
  const g=new Game(city),h=g.hero;for(const x of [28,34,40])for(const z of [-60,140]){if(h.ride)g.leave();Object.assign(h,{x,z,y:g.world.floor(x,z,3),vx:0,vy:0,vz:0,state:"foot"});run(g,14);assert.equal(h.ride,"",`took a car at ${x},${z}`)}
});
test("ten minutes of random play never breaks the world",()=>{
  const g=new Game(city),rng=random(5);let c={...idle};
  for(let i=0;i<60*600;i++){
    if(i%25===0)c={x:rng()*2-1,y:rng()<.75?1:-1,sprint:rng()<.5,jump:rng()<.2,act:rng()<.05,view:rng()*6.28};
    g.step(dt,c);g.events.length=0;const h=g.hero;
    assert.ok(Number.isFinite(h.x+h.y+h.z)&&h.y>-3&&h.y<400,`${h.state} at ${h.x},${h.y},${h.z}`);
    if(h.state==="foot")assert.ok((g.world.hit(h.x,h.z,.36,h.y,1.7)?.depth??0)<.36,`inside a wall at ${h.x.toFixed(1)},${h.z.toFixed(1)}`);
  }
});
