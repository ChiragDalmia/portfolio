import "../city/later.ts";
import { Town } from "../city/town.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { plan } from "../city/plan.ts";
import { Hunt } from "../city/hunt.ts";
import { Game,idle } from "../city/game.ts";
import { bed } from "../city/crowd.ts";
import { tempers } from "../city/cast.ts";
import { Games } from "../city/games.ts";
import { along,coast,north,shore,southern,west } from "../city/land.ts";
import { gale,specs,speed,wedged } from "../city/ride.ts";
import { random } from "../city/spatial.ts";
import { World } from "../city/world.ts";

const dt=1/60,city=plan([]),run=(g,seconds,input={})=>{for(let i=0;i<seconds*60;i++)g.step(dt,typeof input==="function"?input(g,i/60):{...idle,...input})};
const toward=(g,p,extra={})=>({...idle,view:Math.atan2(p.x-g.hero.x,p.z-g.hero.z),y:1,...extra}),open={bike:[28,-300],car:[28,-300],boat:[360,-420],plane:[440,-300]};
// Every vehicle there is, standing somewhere it has room.
const every=f=>{for(const [model,spec] of Object.entries(specs)){const g=new Game(city),[x,z]=open[spec.kind],y=spec.kind==="boat"?0:spec.kind==="plane"?70:g.world.floor(x,z,3);g.cars=[];g.actors=[];const c=g.car("test",model,x,z,0,"#fff",y);c.keep=true;g.enter(c);g.events.length=0;run(g,.1,{});f(g,c,spec,model)}};

test("forward alone never turns, brakes for anything or gets into anything",()=>{
  every((g,c,spec,model)=>{const yaw=c.yaw;let most=0,hit=false;for(let i=0;i<60*9&&!hit;i++){g.step(dt,{...idle,y:1});hit=g.events.some(e=>e.kind==="crash");g.events.length=0;most=Math.max(most,Math.hypot(c.vx,c.vy,c.vz));if(!hit)assert.ok(Math.abs(c.yaw-yaw)<1e-9,model+" turned by itself after "+(i/60).toFixed(1)+" s")}assert.ok(most>specs[model].top*.6,model+" only reached "+most.toFixed(0))});
  const g=new Game(city),h=g.hero;run(g,20,{y:1,view:0});assert.equal(h.ride,"","got in without a button");
  for(const id of ["first","comet"]){const g=new Game(city),h=g.hero,c=g.vehicle(id);g.actors=[];Object.assign(h,{x:c.x+3,z:c.z,y:c.y});run(g,3,()=>toward(g,c));assert.equal(h.ride,"",id);assert.equal(g.beside(),c)}
});
test("Space gets out of every vehicle, standing still or flat out",()=>{
  every((g,c,spec,model)=>{for(const fast of [false,true]){if(!g.riding){g.put(c,open[spec.kind][0],open[spec.kind][1],0,spec.kind==="plane"?70:undefined);g.enter(c);run(g,.1)}if(fast)run(g,2.5,{y:1});g.step(dt,{...idle,jump:true});assert.equal(g.hero.ride,"",model+(fast?" at speed":" at rest"));assert.notEqual(g.hero.state,"ride");run(g,.2)}});
  const g=new Game(city),c=g.vehicle("comet");g.put(c,28,-200,0,1.2);g.enter(c);run(g,2,{y:1});g.step(dt,{...idle,jump:true});assert.equal(g.hero.state,"tumble");run(g,4);assert.equal(g.hero.state,"foot");
});
test("the handbrake slides a car, and a slide costs speed",()=>{
  const go=act=>{const g=new Game(city),c=g.vehicle("gold");g.cars=[c];g.actors=[];g.put(c,34,-330,0,1.2);c.vz=30;g.enter(c);let drift=0;for(let t=0;t<2.2;t+=dt){g.step(dt,{...idle,view:0,y:1,x:t>1?-.6:0,act:act&&t>1});drift=Math.max(drift,c.drift)}return {drift,v:speed(c)}},held=go(true),not=go(false);
  assert.ok(held.drift>.5&&not.drift<.5&&held.v<not.v,JSON.stringify({held,not}));
});
test("nobody can take a cent or a step from you, whatever you do to them",()=>{
  // Punch everybody in reach, drive at the rest, bring the patrol and stand in the traffic.
  const g=new Game(city),m=new Games(g,{}),h=g.hero,rng=random(21);g.cash=500;let floor=500,thrown=0,punches=0,fast=0;
  const watch=()=>{assert.ok(g.cash>=floor,"cash fell to "+g.cash);floor=g.cash;for(const e of g.events){if((e.kind==="punch"||e.kind==="hit")&&Math.hypot(e.x-h.x,e.z-h.z)<.1&&e.who&&e.who!=="zip")thrown++;if(e.kind==="punch")punches++}g.events.length=0};
  for(let k=0;k<14;k++){
    const a=g.actors.filter(a=>!a.fixed&&a.state!=="drive"&&a.floor===undefined&&shore(a.x,a.z)>4).sort((p,q)=>Math.hypot(p.x-h.x,p.z-h.z)-Math.hypot(q.x-h.x,q.z-h.z))[Math.floor(rng()*3)];if(!a)break;
    for(let i=0;i<60*4;i++){if(i>120)g.actors.forEach(o=>{if(o.state==="fight")o.until=g.time+9});const d=Math.hypot(a.x-h.x,a.z-h.z);g.step(dt,{...toward(g,a,{y:d>1.3?1:0,sprint:true}),act:i%24<2});if(k>6)m.heat=6;const v=Math.hypot(h.vx,h.vz);m.update(dt);
      // He can run in front of a car that has no room left to stop. Nobody drives at him, and nobody knocks down a man who stands still.
      if(g.events.some(e=>e.kind==="hit"&&Math.hypot(e.x-h.x,e.z-h.z)<.1)){const c=g.cars.filter(c=>c.driver).sort((p,q)=>g.gap(p,h)-g.gap(q,h))[0];assert.equal(c.driver,"npc","run down by "+c.id);assert.ok(fast>3,"knocked down where he stood")}
      fast=v;watch()}
  }
  assert.ok(punches>5,"never landed a punch");assert.equal(thrown,0,"somebody hit back");
  for(const x of [28,34])for(const z of [-60,140]){Object.assign(h,{x,z,y:g.world.floor(x,z,3),vx:0,vy:0,vz:0,state:"foot"});for(let i=0;i<60*6;i++){g.step(dt,idle);m.update(dt);watch()}}
});
test("the patrol pulls up before whoever is on foot, wherever he stands or runs",()=>{
  for(const [x,z] of [[110,-330],[116.8,-327],[24,-60],[150,250]])for(const cmd of [{},{y:1,sprint:true}]){
    const g=new Game(city),m=new Games(g,{}),h=g.hero;Object.assign(h,{x,z,y:g.world.floor(x,z,3),vx:0,vy:0,vz:0,state:"foot"});let near=99;
    for(let i=0;i<60*20;i++){if(i<60*12)m.heat=6;g.step(dt,{...idle,...cmd});m.update(dt);for(const c of m.cops)near=Math.min(near,Math.hypot(c.x-h.x,c.z-h.z));assert.ok(!g.events.some(e=>e.kind==="hit"&&Math.hypot(e.x-h.x,e.z-h.z)<.1&&m.cops.some(c=>Math.hypot(c.x-h.x,c.z-h.z)<3.5)),"run down at "+[x,z]);g.events.length=0}
    assert.ok(near<75,"they never came: "+near);
  }
});
test("walk, sprint and jump respond at once",()=>{
  const g=new Game(city);g.step(dt,{...idle,y:1});assert.ok(Math.hypot(g.hero.vx,g.hero.vz)>.3,"the first frame moves him");run(g,.25,{y:1});assert.ok(Math.hypot(g.hero.vx,g.hero.vz)>3.9);
  run(g,.4,{y:1,sprint:true});assert.ok(Math.hypot(g.hero.vx,g.hero.vz)>7.6);
  const y=g.hero.y;g.step(dt,{...idle,jump:true});run(g,.2,{jump:true});assert.ok(g.hero.y>y+.9);run(g,1);assert.ok(g.hero.ground);
});
test("walking into the sea swims and swimming back walks",()=>{
  const g=new Game(city);g.cars=[];Object.assign(g.hero,{x:118,z:-200});run(g,4,{y:1,view:Math.PI/2});assert.equal(g.hero.state,"swim");
  run(g,7,{y:1,sprint:true,view:-Math.PI/2});assert.equal(g.hero.state,"foot");
});
test("a punch gets a reaction and a second one gets the wallet",()=>{
  const g=new Game(city),a=g.actors.find(p=>p.kind==="suit"),held=a.cash;Object.assign(g.hero,{x:a.x-1,z:a.z,y:a.y,yaw:Math.PI/2});
  g.step(dt,{...idle,act:true});assert.ok(a.say);g.step(dt,idle);Object.assign(g.hero,{x:a.x-1,z:a.z,yaw:Math.PI/2,swing:0});g.step(dt,{...idle,act:true});
  assert.equal(a.state,"down");assert.ok(held>0&&g.drops.length>0);
  run(g,6,()=>{const p=[...g.drops].sort((p,q)=>Math.hypot(p.x-g.hero.x,p.z-g.hero.z)-Math.hypot(q.x-g.hero.x,q.z-g.hero.z))[0];return p?toward(g,p):idle});assert.ok(g.cash>=held*.15&&g.cash<=Math.ceil(held/5),`${g.cash} of ${held} picked up`);
});
// Walk up, shove, punch, rob, sprint at and drive at one of everybody.
test("everyone answers whatever you do to them, and never says the same thing twice running",()=>{
  const g=new Game(city),h=g.hero,kinds=Object.keys(tempers).filter(k=>k!=="courier"&&g.actors.some(a=>a.kind===k)),mute=[];g.cars=g.cars.filter(c=>c.id==="comet");const c=g.vehicle("comet"),last=new Map();let repeats=0,lines=0;
  const deeds={near:a=>toward(g,a,{y:Math.hypot(a.x-h.x,a.z-h.z)>2?.5:0}),punch:(a,t)=>({...toward(g,a,{y:Math.hypot(a.x-h.x,a.z-h.z)>1.5?1:0}),act:t%.6<.1}),shove:a=>toward(g,a,{sprint:true}),drive:a=>toward(g,a)};
  for(const kind of kinds)for(const deed of Object.keys(deeds)){
    const a=g.actors.find(p=>p.kind===kind&&!p.fixed)??g.actors.find(p=>p.kind===kind),far=deed==="drive"?34:5;let at;
    for(const o of [0,1.57,3.14,4.71,.8,2.4,3.9,5.5]){const x=30+Math.sin(o)*far,z=-250+Math.cos(o)*far,y=g.world.floor(x,z,3);if(!g.world.hit(x,z,1.2,y,1.7)){at={x,z,y};break}}
    if(h.ride)g.leave(true);for(const o of g.actors)if(o!==a&&Math.hypot(o.x-30,o.z+250)<60)Object.assign(o,{x:-300,z:200,home:{x:-300,z:200},goal:undefined});
    Object.assign(a,{x:30,z:-250,y:g.world.floor(30,-250,3),home:{x:30,z:-250},vx:0,vy:0,vz:0,state:a.fixed?"still":"stroll",walk:0,goal:undefined,until:0,hush:0,sore:0,hp:2,cash:40,say:"",fixed:false});
    Object.assign(h,{...at,vx:0,vy:0,vz:0,state:"foot",safe:9,stun:0,yaw:Math.atan2(30-at.x,-250-at.z)});if(deed==="drive"){g.put(c,at.x,at.z,h.yaw,at.y);c.price=0;g.enter(c)}
    let heard="";for(let t=0;t<(deed==="punch"?4:3)&&!heard;t+=dt){g.step(dt,deeds[deed](a,t));for(const e of g.events)if(e.kind==="say"&&e.who===a.id){heard=e.what;lines++;if(last.get(a.id)===heard)repeats++;last.set(a.id,heard)}g.events.length=0}
    if(!heard)mute.push(`${kind} ${deed}`);
  }
  assert.ok(mute.length<=kinds.length*.1,`no answer: ${mute.join(", ")}`);assert.equal(repeats,0);assert.ok(lines>50,`${lines} lines`);
});
test("a jump can come late or early, a tap hops and a hold leaps",()=>{
  const g=new Game(city),h=g.hero;g.cars=[];const high=hold=>{Object.assign(h,{x:104,z:-240,vy:0,state:"foot"});run(g,.5);const y=h.y;let top=0;for(let t=0;t<1.4;t+=dt){g.step(dt,{...idle,jump:t<hold});top=Math.max(top,h.y-y)}return top};
  const tap=high(.03),leap=high(.6);assert.ok(tap<1.6&&leap>tap*1.5,`${tap.toFixed(2)} and ${leap.toFixed(2)} m`);
  run(g,.5);h.ground=false;h.y+=.3;for(let i=0;i<5;i++)g.step(dt,idle);g.step(dt,{...idle,jump:true});assert.ok(h.vy>5||g.buffered>0);for(let i=0;i<8;i++)g.step(dt,{...idle,jump:true});assert.ok(h.vy>3,"the early press was forgotten");
});
test("cars knock over clutter, which comes back later",()=>{
  const g=new Game(city),c=g.vehicle("comet"),p=city.props.find(o=>o.kind==="parasol");
  Object.assign(c,{x:p.x-9,z:p.z,y:p.y,yaw:Math.PI/2,vx:30,vz:0});g.enter(c);run(g,.6,{y:1});assert.ok(g.gone.size>0);
});
test("traffic keeps moving",()=>{
  const g=new Game(city);run(g,20);const t=g.cars.filter(c=>c.driver==="npc"&&c.track&&Math.hypot(c.x-g.hero.x,c.z-g.hero.z)<240);
  assert.ok(t.length>4);const flow=t.filter(c=>Math.hypot(c.vx,c.vz)>2||c.red).length;assert.ok(flow>t.length*.6,`${flow} of ${t.length} moving, or at a light`);
  // Nobody stands longer than two turns of the lights.
  const long=new Map();run(g,150,()=>{for(const c of t){const n=Math.hypot(c.vx,c.vz)<.6&&c.driver==="npc"&&Math.hypot(c.x-g.hero.x,c.z-g.hero.z)<200?(long.get(c.id)??0)+1:0;long.set(c.id,n);assert.ok(n<60*58,`${c.id} is stuck at ${c.x.toFixed()},${c.z.toFixed()}`)}return idle});
});
// Dozens of places on the streets and the sand, six seconds in each. Nobody appears or vanishes in plain sight.
for(const small of [false,true])test(`every street and beach is busy${small?" on a small machine":""}`,()=>{
  const g=new Game(city,small),h=g.hero,rng=random(small?8:3),walks=city.tracks.filter(t=>t.way.walk||t.way.kind==="loop"),was=new Map(),crowd=small?5:8,cars=small?2:3;let quiet=0,all=0;
  for(let k=0;k<(small?40:18);k++){
    let x,z;const street=k%3>0;if(street){const t=walks[Math.floor(rng()*walks.length)],p=along(t,rng()*t.length),l=t.way.width/2+1;x=p.x+Math.cos(p.yaw)*l;z=p.z-Math.sin(p.yaw)*l}else{z=-470+rng()*530;x=66+rng()*(coast(z)-74)}
    const y=g.world.floor(x,z,4);if(g.world.hit(x,z,.5,y,1.7)){k--;continue}
    if(h.ride)g.leave();Object.assign(h,{x,y,z,vx:0,vy:0,vz:0,state:"foot"});was.clear();const at=`${x.toFixed()},${z.toFixed()}`;
    for(let i=0;i<360;i++){
      g.step(dt,{...idle,view:Math.sin(i/60)*2});g.events.length=0;
      for(const o of [...g.actors,...g.cars]){const q=was.get(o);if(q&&i>60&&o.state!=="drive"&&Math.hypot(o.x-q[0],o.z-q[1])>5){const to=Math.atan2(o.x-h.x,o.z-h.z)-g.view;assert.ok(Math.cos(to)<.62||g.flow.hidden(o.x,o.z,100),`${o.id} popped up near ${at}`)}was.set(o,[o.x,o.z])}
      if(i<60||i%30)continue;
      const people=g.actors.filter(a=>a.state!=="drive"&&Math.hypot(a.x-h.x,a.z-h.z)<60).length,moving=g.cars.filter(c=>c.driver&&(Math.hypot(c.vx,c.vz)>1||c.red)&&Math.hypot(c.x-h.x,c.z-h.z)<60).length;
      assert.ok(people>=crowd,`${people} people at ${at}`);if(!street)continue;all++;if(moving<cars)quiet++;
    }
  }
  assert.ok(quiet<all*.05,`${quiet} of ${all} looks found fewer than ${cars} moving cars`);
});
test("standing in the road stops the traffic but never steals a car",()=>{
  const g=new Game(city),h=g.hero;for(const x of [28,34,40])for(const z of [-60,140]){if(h.ride)g.leave();Object.assign(h,{x,z,y:g.world.floor(x,z,3),vx:0,vy:0,vz:0,state:"foot"});run(g,14);assert.equal(h.ride,"",`took a car at ${x},${z}`)}
});
test("Zip never hops at a wall with something solid over his head",()=>{
  const g=new Game(city),h=g.hero;g.cars=[];g.actors=[];let tried=0;
  for(const b of city.blocks){if(b.kind!=="wall"&&b.kind!=="ramp"||b.top-b.base<.6||b.top>9)continue;for(let k=0;k<4;k++){const half=(k%2?b.w:b.d)/2+.45,a=b.yaw+k*Math.PI/2,x=b.x+Math.sin(a)*half,z=b.z+Math.cos(a)*half,y=g.world.floor(x,z,b.top-.7);
    if(b.top-y<.6||b.top-y>6.4||y<.3||g.world.hit(x,z,.36,y,1.7,.62)||!g.world.hit(x,z,.25,y+1.8,b.top-y+1.4,0))continue;tried++;Object.assign(h,{x,z,y,vx:0,vy:0,vz:0,state:"foot",ground:true,air:0,stun:0});g.jam=0;let hops=0,up=false;
    for(let i=0;i<240;i++){g.step(dt,{...idle,view:a+Math.PI,y:1});hops+=g.events.filter(e=>e.kind==="jump").length;g.events.length=0;up||=h.ground&&h.y>y+.5}assert.ok(up||hops<3,`${b.kind} at ${x.toFixed()},${y.toFixed(1)},${z.toFixed()}: ${hops} hops`)}}
  assert.ok(tried>12,tried+" places");
});
// Two hundred corners with walls at narrow angles, and whoever is held flat out into one stands still or slides out.
test("nothing shakes in a corner, however narrow",()=>{
  const rng=random(99),bare=new World({...city,blocks:[]}),nooks=[],blocks=[];
  while(nooks.length<200){const x=-470+rng()*760,z=-590+rng()*1150,y=bare.floor(x,z,30);if(y<.6||shore(x,z)<30||nooks.some(n=>Math.hypot(n.x-x,n.z-z)<42)||[...Array(24)].some((_,i)=>Math.abs(bare.floor(x+Math.sin(i*.785)*[7,15,22][i%3],z+Math.cos(i*.785)*[7,15,22][i%3],30)-y)>(nooks.length%4?.3:2.2)))continue;
    const out=rng()*6.283,half=(4+rng()*32)/57.3,gap=rng()<.4?0:rng()*.95;nooks.push({x,z,y,out,half});
    for(const k of [-1,1]){const a=out+half*k,l=8+rng()*8,sin=Math.sin(a),cos=Math.cos(a);blocks.push({x:x+Math.cos(out)*k*gap+sin*l/2+cos*k*.45,z:z-Math.sin(out)*k*gap+cos*l/2-sin*k*.45,w:.9,d:l,yaw:a,base:y-3,top:y+5,rise:0,kind:"wall"})}}
  for(const model of ["bmx","comet","foot"]){const g=new Game({...city,blocks,props:[],people:[],parked:[],parcels:[]},true),h=g.hero,c=model==="foot"?undefined:g.car("test",model,0,0,0,"#fff"),o=c??h;g.cars=c?[c]:[];if(c)c.keep=true;
    nooks.forEach((n,i)=>{if(h.ride)g.leave(true);const a=n.out+(rng()-.5)*n.half,d=16+rng()*4,yaw=a+Math.PI+(rng()-.5)*.12,v=c?[0,.35,.7,1.15][i%4]*specs[model].top:0,x=n.x+Math.sin(a)*d,z=n.z+Math.cos(a)*d;
      Object.assign(o,{x,z,y:g.world.floor(x,z,n.y+1),yaw,vx:Math.sin(yaw)*v,vz:Math.cos(yaw)*v,vy:0,state:"foot",spin:0,stuck:0,sunk:0,px:x,pz:z,ground:true,side:0,touch:0});if(c)g.enter(c);let last={x:0,z:0},prev=0,flips=0;
      for(let t=0;t<540;t++){const b={x:o.x,z:o.z};g.step(dt,{...idle,y:1,sprint:true,view:yaw});const put=g.events.some(e=>e.kind==="rescue");g.events.length=0;const m={x:o.x-b.x,z:o.z-b.z},dot=m.x*last.x+m.z*last.z,back=dot<0&&!put?Math.min(Math.hypot(m.x,m.z),Math.hypot(last.x,last.z)):0,at=`${model} in corner ${i}, ${(n.half*114.6).toFixed()} degrees, step ${t}`;
        assert.ok(Math.min(back,prev)<.05,`${at}: ${(Math.min(back,prev)*100).toFixed(1)} cm to and fro`);prev=back;flips=dot<-1e-4?flips+1:Math.max(0,flips-.34);assert.ok(flips<7,`${at}: shakes`);last=m;
        const deep=c?wedged(c,g.world):g.world.hit(h.x,h.z,.36,h.y,1.7,.62)?.depth??0;assert.ok(deep<.05,`${at}: ${(deep*100).toFixed()} cm into a wall`)}
    })}
});
// A hundred pairs of vehicles thrown together in the air, one inside the other.
test("two rides thrown inside each other part at once, the same way every step",()=>{
  const rng=random(7),empty={...city,blocks:[],props:[],people:[],parked:[],parcels:[]},w=new World(empty);
  for(let i=0;i<100;i++){const g=new Game(empty,true),yaw=rng()*6.283,q=rng()*6.283,v=4+rng()*40,far=rng()*1.6,x=28,z=0,y=w.floor(x,z,30),c=g.car("test",i%2?"bmx":"comet",x,z,0,"#fff"),o=g.car("other","coupe",x,z,0,"#fff");g.cars=[c,o];c.keep=true;
    const both={vx:Math.sin(yaw)*v,vz:Math.cos(yaw)*v,ground:false};Object.assign(c,both,{y:y+6,yaw,vy:9});Object.assign(o,both,{x:x+Math.sin(q)*far,z:z+Math.cos(q)*far,y:y+5.2,yaw:q,vy:10});g.enter(c);let last={x:0,z:0},prev=0,inside=0;
    for(let t=0;t<120&&g.hero.ride;t++){const b={x:c.x,z:c.z};g.step(dt,{...idle,y:1,view:yaw});g.events.length=0;const m={x:c.x-b.x,z:c.z-b.z},back=m.x*last.x+m.z*last.z<0?Math.min(Math.hypot(m.x,m.z),Math.hypot(last.x,last.z)):0;
      assert.ok(Math.min(back,prev)<.06,`pair ${i} step ${t}: ${(Math.min(back,prev)*100).toFixed()} cm to and fro`);prev=back;last=m;if(Math.hypot(c.x-o.x,c.z-o.z)<1.3&&Math.abs(c.y-o.y)<1.4)inside++}
    assert.ok(inside<18,`pair ${i}: ${(inside/60).toFixed(2)} s inside each other`)}
});
// Nose first into a wall, backing up must free it. Flat out, reversing, drifting and flailing, aimed at walls, ramps, water, corners and the edge of the map.
test("every ride, and Zip, survive being thrown at everything",()=>{
  const g=new Game(city,true),w=g.world,h=g.hero,rng=random(11),walls=city.blocks.filter(b=>b.kind==="wall"&&b.top>3),spots=Object.values(city.spots),count={stuck:0,jitter:0,slow:0,crash:0};let steps=0;
  const inside=c=>{if(!c)return h.state==="swim"?0:(w.hit(h.x,h.z,.36,h.y,1.7,.62)?.depth??0);const s=specs[c.model];return Math.max(...s.spots.map(k=>w.hit(c.x+Math.sin(c.yaw)*k,c.z+Math.cos(c.yaw)*k,s.r,c.y,s.tall,s.kind==="boat"?.2:.75)?.depth??0))};
  const start=(kind,run)=>{
    const yaw=rng()*6.283;if(kind==="boat")for(;;){const x=60+rng()*560,z=-600+rng()*1200;if(shore(x,z)<-9&&!w.hit(x,z,4,0,3,.2))return {x,z,y:0,yaw}}
    if(kind==="plane"&&run%2)return {x:west+60+rng()*1000,z:north+60+rng()*1100,y:40+rng()*80,yaw,air:true};
    const k=run%5;if(k<2){const t=city.tracks[Math.floor(rng()*city.tracks.length)],p=along(t,rng()*t.length);return {x:p.x,z:p.z,y:w.floor(p.x,p.z,p.y+1.2),yaw:p.yaw}}
    if(k===2)for(;;){const b=walls[Math.floor(rng()*walls.length)],a=rng()*6.283,d=10+rng()*30+Math.hypot(b.w,b.d)/2,x=b.x+Math.sin(a)*d,z=b.z+Math.cos(a)*d;if(shore(x,z)>1)return {x,z,y:w.floor(x,z,w.land(x,z)+.5),yaw:a+Math.PI}}
    if(k===3){const b=city.ramps[Math.floor(rng()*city.ramps.length)],x=b.x-Math.sin(b.yaw)*34,z=b.z-Math.cos(b.yaw)*34;return {x,z,y:w.floor(x,z,b.y+3),yaw:b.yaw}}
    if(rng()<.5){const p=spots[Math.floor(rng()*spots.length)];return {x:p.x,z:p.z,y:w.floor(p.x,p.z,p.y+1),yaw}}
    for(;;){const x=west+20+rng()*1100,z=rng()<.5?north+30:southern-30;if(shore(x,z)>2)return {x,z,y:w.floor(x,z,90),yaw}}
  };
  for(const model of [...Object.keys(specs),"foot"]){
    const kind=specs[model]?.kind,c=kind&&g.car("test",model,0,0,0,"#fff");if(c)c.keep=true;
    for(let run=0;run<5;run++){
      if(h.ride)g.leave(true);let s;for(let i=0;i<90;i++){s=start(kind,run);Object.assign(c??h,{x:s.x,y:s.y,z:s.z,yaw:s.yaw,state:"foot"});if(inside(c)<.05)break}
      const v=c&&run%2===0?specs[model].top*1.2:0,o=c??h;Object.assign(o,{vx:Math.sin(s.yaw)*v,vz:Math.cos(s.yaw)*v,vy:0,ground:!s.air,px:s.x,pz:s.z,stuck:0,spin:0,sunk:0,wing:undefined});if(c){g.enter(c);h.board=undefined}else h.stun=0;
      let input={...idle,y:1,sprint:true,view:s.yaw},from={...s},push=0,flips=0,last={x:0,z:0},hurt=-1,under=0;
      for(let i=0;i<60*9;i++){
        if(run===1&&i%25===0)input={x:rng()*2-1,y:rng()<.75?1:-1,sprint:rng()<.6,jump:c?false:rng()<.25,act:c?rng()<.25:false,view:rng()*6.283};
        if(run===3&&i%50===0)input={...input,x:rng()<.5?-1:1,[c?"act":"jump"]:rng()<.7};
        if(run===4&&i%120===0)input={x:rng()*2-1,y:i%240?-1:1,sprint:false,jump:false,act:false,view:rng()*6.283};
        const b={x:o.x,y:o.y,z:o.z,v:Math.hypot(o.vx,o.vy,o.vz)};g.events.length=0;g.step(dt,input);steps++;if(h.ride!==(c?.id??""))break;
        const at=()=>`${model} run ${run} step ${i} at ${o.x.toFixed(1)},${o.y.toFixed(1)},${o.z.toFixed(1)}`,moved=Math.hypot(o.x-b.x,o.y-b.y,o.z-b.z),saved=g.events.some(e=>e.kind==="rescue");
        assert.ok(Number.isFinite(o.x+o.y+o.z+o.yaw+o.vx+o.vy+o.vz),`not a number: ${at()}`);
        // The wind off the open sea carries a plane on top of its own speed.
        const wind=kind==="plane"?gale(o.x,o.z)[2]*160*dt:0;assert.ok(i<3||saved||moved<Math.max(b.v,Math.hypot(o.vx,o.vy,o.vz))*dt*1.5+.8+wind,`jumped ${moved.toFixed(1)} m: ${at()}`);
        // A wheel pushed onto a low ledge is lifted up it by the next step.
        const floor=w.floor(o.x,o.z,o.y,.4);under=!c&&h.state==="swim"||o.y>(shore(o.x,o.z)<0?Math.max(-1.3,Math.min(floor,-1.3)):floor)-.25?0:under+1;assert.ok(under<2,`under the ground: ${at()}`);
        assert.ok(inside(c)<(c?.3:.13),`inside something: ${at()}`);if(kind!=="plane")assert.ok(o.y<w.land(o.x,o.z)+150,`launched: ${at()}`);
        if(Math.hypot(o.x-from.x,o.z-from.z)>1.5||Math.abs(o.y-from.y)>2){from={x:o.x,y:o.y,z:o.z};push=0}else if(c){push++;if(push===150)input={...idle,y:-1,x:rng()<.5?-1:1};if(push===330)count.stuck++}
        const m={x:o.x-b.x,z:o.z-b.z};flips=m.x*last.x+m.z*last.z<-1e-4?flips+1:Math.max(0,flips-.34);last=m;if(flips>7){count.jitter++;flips=-60}
        if(c&&hurt<0&&g.events.some(e=>e.kind==="crash"&&e.force>.35&&Math.hypot(e.x-c.x,e.z-c.z)<4)){hurt=i;count.crash++}
        if(hurt>=0&&i-hurt>6&&speed(o)>5)hurt=-1;else if(hurt>=0&&i-hurt>150){count.slow++;hurt=-1}
      }
    }
    if(c){if(h.ride)g.leave(true);g.cars=g.cars.filter(o=>o!==c)}
  }
  assert.ok(steps>60*60*12,`only ${(steps/3600).toFixed(1)} minutes`);assert.ok(count.stuck<=2&&count.jitter<=1&&count.slow<=count.crash*.25+2,JSON.stringify(count));
});
test("the same input always plays out the same way",()=>{
  const play=()=>{const g=new Game(city),rng=random(4);let c={...idle};for(let i=0;i<60*20;i++){if(i%20===0)c={x:rng()*2-1,y:1,sprint:rng()<.5,jump:rng()<.2,act:rng()<.2,view:rng()*6.28};g.step(dt,c);g.events.length=0}return [g.hero,g.cash,g.actors.map(a=>[a.x,a.z,a.say]),g.cars.map(c=>[c.x,c.z,c.yaw])]};
  assert.deepEqual(play(),play());
});
test("two minutes of random play never breaks the world",()=>{
  const g=new Game(city),rng=random(5);let c={...idle};
  for(let i=0;i<60*120;i++){
    if(i%25===0)c={x:rng()*2-1,y:rng()<.75?1:-1,sprint:rng()<.5,jump:rng()<.2,act:rng()<.05,view:rng()*6.28};
    g.step(dt,c);g.events.length=0;const h=g.hero;
    assert.ok(Number.isFinite(h.x+h.y+h.z)&&h.y>-3&&h.y<400,`${h.state} at ${h.x},${h.y},${h.z}`);
    if(h.state==="foot")assert.ok((g.world.hit(h.x,h.z,.36,h.y,1.7)?.depth??0)<.36,`inside a wall at ${h.x.toFixed(1)},${h.z.toFixed(1)}`);
  }
});
test("a wet road is a slippery one, and it dries again",()=>{
  const t=new Town(city),{world}=t.game;t.sky.air={wet:1,rain:.6,fog:.1};t.sky.next=1e9;
  // The sky closes before the first drop, the road fills after it, and nothing happens in one go.
  const {now}=t.sky,run=s=>{let most=0;for(let i=0;i<60*s;i++){const was={...now};t.step(1/60,{...idle});for(const k in now)most=Math.max(most,Math.abs(now[k]-was[k])*60)}return most},steep=run(20);
  assert.ok(now.grey>.3&&!now.rain&&!world.wet,JSON.stringify(now));assert.ok(Math.max(steep,run(80))<.05);assert.ok(now.grey>.99&&now.rain>.59&&world.wet>.9,JSON.stringify(now));
  t.sky.air={wet:0,rain:0,fog:0};run(60);assert.ok(!now.rain&&now.grey<.5&&world.wet>.5,"the sky is open again long before the road is dry "+JSON.stringify(now));run(130);assert.ok(world.wet<.1,""+world.wet);
});
test("a current turns a swimmer back before the edge of the map, and says so once",()=>{
  const town=new Town(city),g=town.game;g.cars=[];Object.assign(g.hero,{x:30,z:592,y:-1.05,state:"swim"});let told=0,far=0,text="";
  for(let i=0;i<60*30;i++){g.events.length=0;town.step(1/60,{...idle,y:1,sprint:true,view:0});told+=g.events.filter(e=>e.what==="current").length;far=Math.max(far,g.hero.z);text||=town.note?.text??""}
  assert.ok(far<southern-10,"he got to "+far);assert.equal(told,1);assert.match(text,/current/);
  const there=g.hero.z;for(let i=0;i<60*8;i++)town.step(1/60,idle);assert.ok(g.hero.z<there-4,"it did not carry him");
});
test("a driver stops for somebody who stands in the lane, sounds the horn, and then goes round without touching him",()=>{
  for(const off of [0,.8,1.5]){
    const g=new Game(city),car=g.cars.find(c=>c.driver==="npc"),t=city.tracks.find(t=>t.way.id==="strip"),h=g.hero;g.cars=[car];g.place(car,t,300,1);
    const s=Math.sin(car.yaw),c=Math.cos(car.yaw),x=car.x+s*45+c*off,z=car.z+c*45-s*off;Object.assign(h,{x,z,y:g.world.floor(x,z,car.y+1),vx:0,vz:0});let horn=0,least=99,still=99,past=0;
    for(let i=0;i<60*20;i++){g.events.length=0;g.step(dt,idle);horn+=g.events.filter(e=>e.kind==="honk").length;least=Math.min(least,g.gap(car,h));if(!past)still=Math.min(still,speed(car));if(!past&&(car.x-x)*s+(car.z-z)*c>5)past=i/60}
    assert.ok(Math.hypot(h.x-x,h.z-z)<.05,"he was pushed");assert.ok(least>.45,`it came within ${least.toFixed(1)} m`);assert.ok(horn>=2,"no horn");assert.ok(still<.5,"it never stopped");assert.ok(past&&past<18,"it waits for ever");
  }
});
test("a wreck stays a wreck until it is brought back or put away",()=>{
  const g=new Game(city),c=g.car("test","sedan",108,174,-Math.PI/2,"#fff");c.y=g.world.floor(108,174,3);g.enter(c);g.hero.board=undefined;c.vx=-40;
  for(let i=0;i<90;i++)g.step(dt,{...idle,y:1});assert.ok(c.dents?.length>1&&c.harm>.4,`${c.harm}`);g.leave(true);g.enter(c);assert.ok(c.dents?.length>1&&c.harm>.4,"getting in again mends nothing");
  g.put(c,108,174,0,0);assert.equal(c.dents,undefined);assert.equal(c.harm,0);
});
test("a bus or a van that noses up to a stopped car stays on the road",()=>{
  for(const [model,yaw] of [["bus",0],["bus",Math.PI],["van",0]])for(const v of [2,5,9]){
    const g=new Game(city),w=g.world;g.cars=[];g.actors=[];Object.assign(g.hero,{x:36,z:-292,y:w.floor(36,-292,4)});
    const s=Math.cos(yaw),c=g.car("c","coupe",28,-295,Math.PI/2,"#f60",w.floor(28,-295,4)),b=g.car("b",model,28,-295-14*s,yaw,"#60f",w.floor(28,-295-14*s,4));let near=99;
    for(let i=0;i<600;i++){if(i<300)b.vz=s*v;g.step(dt,idle);near=Math.min(near,Math.hypot(b.x-c.x,b.z-c.z));for(const o of [b,c])assert.ok(o.y-w.floor(o.x,o.z,o.y,.4)<.3&&Math.abs(o.pitch)<.12,`${o.model} climbs ${(o.y-w.land(o.x,o.z)).toFixed(2)}, nose ${o.pitch.toFixed(2)} at ${v} m/s`)}
    assert.ok(near<9,model+" never got there: "+near.toFixed(1));
  }
});
test("a car breaks the shop window it drives into, and a bare wall gives no glass",()=>{
  const drive=(b,u,v,side=0)=>{const g=new Game(city),yaw=b.yaw+side,s=Math.sin(yaw),c=Math.cos(yaw),d=(side?b.w:b.d)/2+7,x=b.x+c*u+s*d,z=b.z-s*u+c*d;g.cars=[];const car=g.car("ram","sedan",x,z,yaw+Math.PI,"#fff");car.y=g.world.floor(x,z,b.base+2);g.enter(car);g.hero.board=undefined;Object.assign(car,{vx:-s*v,vz:-c*v});const out=[];for(let i=0;i<90;i++){g.events.length=0;g.step(dt,{...idle});out.push(...g.events.filter(e=>e.kind==="glass"))}return out};
  const b=city.buildings.find(b=>b.name==="The Sunset 8"),[e,...rest]=drive(b,5.9,20);assert.ok(e&&!rest.length);assert.equal(city.buildings[+e.what],b);assert.ok(e.force>.1);assert.ok(Math.abs(Math.sin(e.yaw-b.yaw))<1e-6&&Math.cos(e.yaw-b.yaw)>0);
  assert.ok(Math.abs((e.x-b.x)*Math.sin(b.yaw)+(e.z-b.z)*Math.cos(b.yaw)-b.d/2)<.1,"it is not in the wall");
  assert.equal(drive(b,5.9,5).length,0,"a gentle press broke it");assert.equal(drive(b,0,20,Math.PI).length,0,"the back has no window");
});
// One driver of a kind on the long street, up to speed, and Zip suddenly that far in front of him.
const met=(model,v,ahead,aside=0)=>{
  const g=new Game(city),h=g.hero,car=g.cars.find(c=>c.driver==="npc"),t=city.tracks.find(t=>t.way.id==="strip");g.cars=[car];car.model=model;g.place(car,t,300,1);const s=Math.sin(car.yaw),c=Math.cos(car.yaw);
  Object.assign(h,{x:car.x-s*20,z:car.z-c*20});h.y=g.world.floor(h.x,h.z,car.y+1);run(g,1.5);Object.assign(h,{x:car.x+s*ahead+c*aside,z:car.z+c*ahead-s*aside,state:"foot",vx:0,vz:0,vy:0,safe:0,stun:0});h.y=g.world.floor(h.x,h.z,car.y+1);car.vx=s*v;car.vz=c*v;
  const o={g,car,hit:0,at:0,up:0,far:0,honks:0,said:"",brake:0,stop:0,side:0,rider:0},x=car.x,z=car.z,hx=h.x,hz=h.z;
  for(let i=0;i<60*9;i++){
    g.events.length=0;const was=speed(car);g.step(dt,idle);for(const e of g.events){if(e.kind==="hit"&&!o.hit){o.hit=was;o.at=i;o.stun=h.stun}if(e.kind==="honk"){o.honks++;o.said||=e.who??""}}
    if(o.hit&&!o.up&&h.state==="foot")o.up=(i-o.at)/60;o.far=Math.max(o.far,Math.hypot(h.x-hx,h.z-hz));if(!o.hit&&was>1.5&&was<specs[model].top)o.brake=Math.max(o.brake,(was-speed(car))*60);if(!o.stop&&speed(car)<1)o.stop=Math.hypot(car.x-x,car.z-z);
    o.side=Math.max(o.side,Math.abs((car.x-x)*c-(car.z-z)*s));if(g.actors.some(a=>a.state==="down"))o.rider++;
  }
  return o;
};
test("traffic brakes like traffic: a longer way for more speed, and round him when there is no way left",()=>{
  const slow=met("sedan",11,30),fast=met("sedan",18,45);for(const o of [slow,fast]){assert.equal(o.hit,0);assert.ok(o.stop&&o.brake<14,`${o.brake.toFixed(0)} m/s2`);assert.ok(o.honks>1)}
  assert.ok(met("sedan",11,14).stop>6,"stops dead");const late=met("sedan",15.3,14);assert.equal(late.hit,0,"drove into him");assert.ok(late.side>1.4&&late.honks,`swerved ${late.side.toFixed(1)} m`);
});
test("the faster the hit, the farther he flies and the longer he lies, and he always gets up",()=>{
  let last;for(const v of [6.5,11,20]){
    const o=met("sedan",v,2.9);assert.ok(o.hit>5,`no hit at ${v}`);assert.ok(o.stun>=2&&o.stun<=3.01&&o.up>1.9&&o.up<3.6,`stun ${o.stun} up after ${o.up}`);assert.ok(o.honks&&o.said,"the driver has nothing to say");
    if(last){assert.ok(o.far>last.far+1.5,`${last.far.toFixed(1)} then ${o.far.toFixed(1)} m`);assert.ok(o.stun>last.stun)}last=o;
  }
  assert.ok(last.far>8);
});
test("a rider who runs into him comes off, gets up again and his bike is there again later",()=>{
  const o=met("moto",15,3),{g,car}=o;assert.ok(o.hit&&o.rider>60,"he sits there as if nothing had happened");assert.equal(car.driver,"");assert.ok(car.down&&Math.abs(car.roll)>1,"the bike stands up by itself");assert.ok(!g.actors.some(a=>a.state==="down"),"he never got up");
  g.enter(car);assert.ok(!car.down);run(g,1.5);assert.ok(Math.abs(car.roll)<.3);const soft=met("scooter"in specs?"scooter":"moto",6,2.6);if(soft.hit)assert.equal(soft.car.driver,"npc");
});
test("whoever lies on the road is waited for",()=>{
  const g=new Game(city),h=g.hero,car=g.cars.find(c=>c.driver==="npc"),t=city.tracks.find(t=>t.way.id==="strip"),a=g.actors.find(a=>!a.fixed&&a.floor===undefined);g.cars=[car];g.actors=[a];g.place(car,t,300,1);const s=Math.sin(car.yaw),c=Math.cos(car.yaw);
  Object.assign(h,{x:car.x+s*20+c*9,z:car.z+c*20-s*9});h.y=g.world.floor(h.x,h.z,car.y+1);Object.assign(a,{x:car.x+s*28,z:car.z+c*28,y:car.y,vx:0,vz:0,vy:0});g.fell(a,6);let least=99;
  for(let i=0;i<60*5.5;i++){g.step(dt,idle);least=Math.min(least,g.gap(car,a))}assert.equal(a.state,"down");assert.ok(least>.8,`${least.toFixed(1)} m`);run(g,14);assert.ok(Math.hypot(car.x-a.x,car.z-a.z)>12,"waits for ever");
});
test("the higher the fall into the sea, the bigger the splash and the longer he is under",()=>{
  let last={splash:0,under:0};for(const y of [6,16,40]){
    const g=new Game(city),h=g.hero;g.cars=[];g.actors=[];Object.assign(h,{x:500,z:-300,y,vx:0,vz:0,vy:0,ground:false,state:"foot"});const o={splash:0,under:0};
    for(let i=0;i<60*12;i++){g.events.length=0;g.step(dt,idle);for(const e of g.events)if(e.kind==="splash")o.splash=Math.max(o.splash,e.force);if(h.y<-1.4)o.under+=dt;assert.ok(h.y>-7)}
    assert.ok(o.splash>last.splash+.3&&o.under>last.under+.1,JSON.stringify([y,last,o]));assert.ok(o.under<3.5&&h.state==="swim"&&Math.abs(h.y+1.05)<.1);last=o;
  }
  assert.ok(last.splash>2.4);
});
test("a boat on the sand goes back into the water with a shoulder against it",()=>{
  for(const model of ["jetski","launch"]){
    const g=new Game(city),h=g.hero;g.cars=[];g.actors=[];let x=600;while(shore(x,-180)<0)x-=.2;const c=g.car("test",model,x-1.5,-180,-Math.PI/2,"#fff",0);run(g,1);assert.ok(shore(c.x,c.z)>0);
    Object.assign(h,{x:c.x-4,z:c.z,y:g.world.floor(c.x-4,c.z,3),vx:0,vz:0,state:"foot"});for(let i=0;i<60*12&&shore(c.x,c.z)>-3;i++)g.step(dt,toward(g,c));assert.ok(shore(c.x,c.z)<=-3,`${model} is still at ${shore(c.x,c.z).toFixed(1)}`);
  }
});
test("a fall from a tower keeps him down for longer than a fall from a roof, and he does not run off afterwards",()=>{
  const fall=high=>{const g=new Game(city),h=g.hero;g.cars=[];g.actors=[];const x=30,z=-60,y=g.world.floor(x,z,3);Object.assign(h,{x,z,y:y+high,vx:0,vy:0,vz:0,state:"foot",ground:false});let down=0;for(let i=0;i<60*14;i++){g.step(dt,idle);if(h.state==="tumble"&&h.ground)down+=dt;if(down&&h.state==="foot")break}
    for(let i=0;i<90;i++)g.step(dt,{...idle,y:1,sprint:true});return [down,Math.hypot(h.vx,h.vz)]};
  const [roof,off]=fall(9),[tower,limp]=fall(70);assert.ok(roof>1&&roof<3,"roof "+roof);assert.ok(tower>roof+2,"tower "+tower);assert.ok(limp<off*.75,`${limp} against ${off}`);
});
test("a crash clears the street round it, and sunbathers get up and run",()=>{
  const g=new Game(city),h=g.hero;g.crowd.sunny=true;g.cars=[];const beds=g.plan.props.filter(p=>bed(p)&&g.world.land(p.x,p.z)<2.5),at=beds.map(p=>[beds.filter(q=>Math.hypot(p.x-q.x,p.z-q.z)<12).length,p]).sort((a,b)=>b[0]-a[0])[0][1];
  Object.assign(h,{x:at.x+3,z:at.z+20,y:g.world.floor(at.x+3,at.z+20,3)});run(g,.5);const n=g.actors.length;g.crowd.scare(at.x,at.z,14);assert.ok(g.actors.length>=n+3,"got up: "+(g.actors.length-n));
  const near=g.actors.filter(a=>!a.fixed&&!a.stay&&Math.hypot(a.x-at.x,a.z-at.z)<14),was=near.map(a=>Math.hypot(a.x-at.x,a.z-at.z));run(g,2.5);
  const left=near.filter((a,i)=>Math.hypot(a.x-at.x,a.z-at.z)<Math.max(11,was[i]));assert.ok(near.length>3);assert.deepEqual(left.map(a=>a.id),[]);
});
test("no roof is drawn twice in one place, where the two would flicker",()=>{
  for(const b of city.buildings){const top=b.base+b.h+.4;for(const o of city.blocks)if(o.kind==="deck"&&!o.plain&&b.style!=="parking"&&Math.abs(o.x-b.x)<1&&Math.abs(o.z-b.z)<1&&o.w>b.w*.8)assert.ok(Math.abs(o.top-top)>.02,`${b.name??b.style} at ${b.x},${b.z}`)}
});
test("the bowling lane waits for its rules and then plays",()=>{
  const t=new Town(city);t.lane();assert.ok(t.bowl&&t.note?.text.includes("throw"));t.step(dt,{x:0,y:0,sprint:false,jump:false,act:false,view:0});assert.equal(t.bowl.phase,"aim");
});

test("the key that opens doors greets whoever stands there, and only a hit hits",()=>{
  const g=new Game(plan()),a=g.actors.find(a=>!a.fixed&&a.state==="stroll"&&a.kind!=="goon");for(const o of g.actors)if(o!==a)o.x+=500;
  const by=()=>{Object.assign(g.hero,{x:a.x-1.4,z:a.z,y:a.y,yaw:Math.PI/2,swing:0,state:"foot"});a.said=0;g.step(dt,idle)};
  by();const hp=a.hp;g.step(dt,{...idle,act:true,talk:true});assert.equal(a.hp,hp);assert.equal(g.hero.swing,0);assert.ok(a.say&&a.said>g.time);assert.equal(a.state,"greet");
  by();g.step(dt,{...idle,act:true});assert.ok(g.hero.swing>0);assert.ok(a.hp<hp||a.state==="down"||a.sore>g.time);
});
test("nobody can hit a child",()=>{
  const g=new Game(plan()),a=g.actors.find(a=>a.kind==="kid");for(const o of g.actors)if(o!==a)o.x+=900;Object.assign(g.hero,{x:a.x-1.2,z:a.z,y:a.y,yaw:Math.PI/2,swing:0,state:"foot"});
  const hp=a.hp;g.step(dt,{...idle,act:true});assert.equal(a.hp,hp);assert.equal(a.struck,undefined);assert.notEqual(a.state,"flee");
});
test("one car close by is not a box, two are",()=>{
  const at=(cars)=>{const g=new Game(plan()),mine=g.cars.find(c=>c.model==="coupe")??g.cars.find(c=>specs[c.model].kind==="car"),by=g.cars.filter(c=>c!==mine&&specs[c.model].kind==="car").slice(0,cars+(cars<2?1:0)),h=g.hero;
    Object.assign(h,{state:"ride",ride:mine.id,vx:0,vz:0});const hunt=new Hunt(g);let caught=false;
    for(let i=0;i<8*60&&!caught;i++){by.forEach((c,k)=>Object.assign(c,{x:h.x+(k<cars?(k?-5:5):60),y:h.y,z:h.z,vx:0,vz:0}));caught=hunt.step(by,1,dt)}return caught};
  assert.equal(at(1),false);assert.equal(at(2),true);
});
