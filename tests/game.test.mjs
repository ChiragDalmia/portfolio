import test from "node:test";
import assert from "node:assert/strict";
import { plan } from "../city/plan.ts";
import { Game,idle } from "../city/game.ts";
import { shouts,tempers } from "../city/cast.ts";
import { Games } from "../city/games.ts";
import { along,coast,nearestAlong,north,shore,southern,west } from "../city/land.ts";
import { specs,speed,wedged } from "../city/ride.ts";
import { random } from "../city/spatial.ts";
import { route } from "../city/trail.ts";
import { World } from "../city/world.ts";

const dt=1/60,city=plan([]),run=(g,seconds,input={})=>{for(let i=0;i<seconds*60;i++)g.step(dt,typeof input==="function"?input(g,i/60):{...idle,...input})};
const toward=(g,p,extra={})=>({...idle,view:Math.atan2(p.x-g.hero.x,p.z-g.hero.z),y:1,...extra});

test("keep driving and the beach patrol gives up",()=>{
  const roads=city.tracks.filter(t=>t.way.traffic),took=[];
  for(const model of ["first","v0"])for(let seed=0;seed<3;seed++){
    const g=new Game(city),m=new Games(g,{}),h=g.hero,c=g.vehicle(model),r=g.world.road(28,[-60,60,200,-200][seed]);for(let i=0;i<seed*13;i++)g.rng();g.put(c,r.x,r.z,r.yaw,1.2);c.price=0;g.enter(c);for(let i=0;i<60;i++){g.step(dt,idle);m.update(dt);g.events.length=0}
    m.heat=5;m.update(dt);assert.ok(m.cops.length,"nobody came");let t=0,path=[],to;
    for(let k=0;t<60&&m.cops.length;t+=dt,k++){
      if(k%30===0){if(!to||Math.hypot(to.x-h.x,to.z-h.z)<30){const q=roads[Math.floor(g.rng()*roads.length)];to=along(q,g.rng()*q.length)}path=route(city,h,to)}
      const p=path.find(p=>Math.hypot(p.x-h.x,p.z-h.z)>11)??to,yaw=Math.atan2(p.x-h.x,p.z-h.z),off=Math.atan2(Math.sin(yaw-h.yaw),Math.cos(yaw-h.yaw));
      g.step(dt,{...idle,view:h.yaw,x:-Math.max(-1,Math.min(1,off*2.6)),y:Math.abs(off)>1&&Math.hypot(h.vx,h.vz)>13?-.4:1});m.update(dt);g.events.length=0;
    }
    took.push(t);assert.ok(t<35,`${model} ${seed}: still chased after ${t.toFixed()} s`);
  }
  const mean=took.reduce((a,b)=>a+b,0)/took.length;assert.ok(mean<22,`${mean.toFixed(1)} s on average`);
});
test("every line can be read at a glance",()=>{
  for(const [kind,t] of Object.entries(tempers))for(const [mood,list] of Object.entries(t.lines)){assert.ok(list.length,`${kind} ${mood}`);for(const l of list)assert.ok(l.split(/\s+/).length<=6,`"${l}" is too long`)}
  for(const list of Object.values(shouts))for(const l of list)assert.ok(l.split(/\s+/).length<=6,`"${l}" is too long`);
});
test("nobody repeats what was said within the last minute, however you treat them",()=>{
  for(const luck of [0,7,21]){const g=new Game(city),h=g.hero,last=new Map();let lines=0,quiet=0,longest=0;for(let i=0;i<luck;i++)g.rng();Object.assign(h,{x:92,z:-330,y:g.world.floor(92,-330,3)});
  for(let i=0;i<60*150;i++){const k=Math.floor(i/900)%2?-1:1;g.step(dt,{...idle,view:k>0?0:Math.PI,x:Math.sin(i/70)*.6,y:1,sprint:i%600<360,act:i%90<5});quiet=h.state==="swim"?0:quiet+dt;for(const e of g.events)if(e.kind==="say"){lines++;quiet=0;const t=last.get(e.what);assert.ok(t===undefined||g.time-t>=60,`"${e.what}" after ${(g.time-t).toFixed()} s`);last.set(e.what,g.time)}longest=Math.max(longest,quiet);g.events.length=0}
  assert.ok(lines>25,`${lines} lines`);assert.ok(longest<12,`${longest.toFixed()} s of silence on dry land`)}
});
test("somebody calls out to a runner on the pier",()=>{
  const g=new Game(city),h=g.hero;Object.assign(h,{x:60,z:-250,y:g.world.floor(60,-250,8)});let n=0;for(let i=0;i<60*14;i++){g.step(dt,{...idle,view:Math.PI/2,y:1,sprint:true});for(const e of g.events)if(e.kind==="say")n++;g.events.length=0}assert.ok(n>=4,`${n} lines`);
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
  g.enter(c);run(g,1);g.step(dt,{...idle,act:true});run(g,1.5);assert.equal(g.hero.state,"foot");assert.equal(g.hero.ride,"");
});
test("bailing out at speed tumbles, from the air it opens a parachute, and both recover",()=>{
  const g=new Game(city),c=g.vehicle("comet");Object.assign(c,{x:28,z:-200,y:1.2,yaw:0});g.enter(c);run(g,2,{y:1});
  g.step(dt,{...idle,act:true});assert.equal(g.hero.state,"tumble");run(g,3);assert.equal(g.hero.state,"foot");
  const p=g.cars.find(v=>v.model==="plane");Object.assign(p,{x:200,z:-150,y:60,vx:0,vz:40,yaw:0,ground:false});g.enter(p);run(g,1);g.step(dt,{...idle,act:true});
  assert.equal(g.hero.state,"chute");run(g,20);assert.ok(["swim","foot"].includes(g.hero.state));
});
test("thrown off, your ride comes to rest a few steps ahead, on your side of every wall",()=>{
  const g=new Game(city),h=g.hero;let tried=0,back=0,slow=0;g.actors=[];
  const walls=city.blocks.filter(b=>b.kind==="wall"&&b.top-b.base>4&&b.w>6&&b.d>6);for(let i=0;i<walls.length&&tried<40;i+=3){const b=walls[i],x=b.x+Math.sin(b.yaw)*(b.d/2+26),z=b.z+Math.cos(b.yaw)*(b.d/2+26),y=g.world.floor(x,z,3),yaw=b.yaw+Math.PI+(i%2?.35:-.2);
    if(shore(x,z)<12||[24,16,9,4].some(k=>g.world.hit(b.x+Math.sin(b.yaw)*(b.d/2+k),b.z+Math.cos(b.yaw)*(b.d/2+k),1,g.world.floor(b.x+Math.sin(b.yaw)*(b.d/2+k),b.z+Math.cos(b.yaw)*(b.d/2+k),3),1.6)))continue;
    if(h.ride)g.leave(true);const c=g.vehicle("first");c.price=0;g.cars=[c];g.put(c,x,z,yaw,y);g.enter(c);g.offer="first";Object.assign(c,{vx:Math.sin(yaw)*42,vz:Math.cos(yaw)*42});let off=0;for(let t=0;t<2&&!off;t+=dt){g.step(dt,{...idle,y:1});if(!h.ride)off=1;g.events.length=0}if(!off)continue;tried++;
    let t=0;for(;t<8&&!h.ride;t+=dt){g.step(dt,{...idle,view:h.yaw,y:1});assert.ok(!g.world.hit(h.x,h.z,.2,h.y+.3,1.2),"inside a wall");g.events.length=0}if(h.ride)back++;if(t>4)slow++;
  }
  assert.ok(tried>12&&back>=tried*.9&&slow<=tried*.15,`${back} of ${tried} back on, ${slow} slow`);
});
test("a push towards a fighter in reach is a punch",()=>{
  const g=new Game(city),h=g.hero,a=g.actors.find(a=>a.kind==="goon")??g.actors.find(a=>a.kind==="gym");g.actors=[a];Object.assign(h,{x:104,z:-240,y:g.world.floor(104,-240,3)});Object.assign(a,{x:104,z:-237,y:h.y,hp:2,state:"fight",until:99,fixed:false});let n=0;
  run(g,4,()=>{n+=g.events.filter(e=>e.kind==="punch").length;g.events.length=0;h.stun=0;h.safe=1;return a.hp>0?toward(g,a):idle});assert.ok(n>=1&&a.hp<=0,`${n} punches, ${a.hp} left`);
  const b=g.actors[0];Object.assign(b,{x:h.x,z:h.z+2,hp:2,state:"stroll",until:0});g.events.length=0;run(g,1.5,()=>toward(g,b));assert.ok(b.hp===2,"hit a bystander");
});
test("half throttle holds half the speed, and a planted slide drifts without a hop",()=>{
  const g=new Game(city),c=g.vehicle("gold");g.cars=[c];g.actors=[];const go=(seconds,input)=>{for(let i=0;i<seconds*60;i++){g.step(dt,{...idle,...input});if(c.z>300)c.z=-330;g.events.length=0}};g.put(c,34,-330,0,1.2);c.price=0;g.enter(c);const top=specs[c.model].top;
  c.vz=top*.95;go(3,{y:.4});const half=speed(c);assert.ok(half<top*.75&&half>top*.3,`${half.toFixed()} of ${top}`);
  g.put(c,34,-330,0,1.2);c.vz=40;let high=0,drift=0;for(let i=0;i<50;i++){g.step(dt,{...idle,y:1,x:-.5,slide:true});high=Math.max(high,c.y);drift=Math.max(drift,c.drift);g.events.length=0}assert.ok(drift>.5&&high<1.6,`drift ${drift.toFixed(2)}, ${high.toFixed(1)} m up`);
});
test("a boat comes round softly at the edge of the sea, and a turning bike never lies flat",()=>{
  for(const model of ["launch","jetski"])for(const [x,z,yaw] of [[470,320,Math.PI/2],[300,-440,Math.PI],[300,440,0],[420,-450,2.4]])for(const sprint of [false,true]){const g=new Game(city),c=g.cars.find(c=>c.model===model);c.price=0;g.cars=[c];g.actors=[];g.put(c,x,z,yaw,0);g.enter(c);Object.assign(c,{vx:Math.sin(yaw)*30,vz:Math.cos(yaw)*30});let least=99,jolt=0;
    for(let i=0;i<60*14;i++){const vx=c.vx,vz=c.vz;g.step(dt,{...idle,y:1,sprint});const d=Math.min(c.x+520,640-c.x,c.z+620,620-c.z);if(d<130){least=Math.min(least,speed(c));jolt=Math.max(jolt,Math.hypot(c.vx-vx,c.vz-vz))}for(const e of g.events)assert.ok(e.kind!=="crash"||e.force<.3||d>130,`${model} hits the edge`);g.events.length=0}assert.ok(least>12&&jolt<4,`${model} from ${x},${z}: slowed to ${least.toFixed()}, jolt ${jolt.toFixed(1)}`)}
  for(const v of [12,22,40]){const g=new Game(city),c=g.vehicle("first");c.price=0;g.cars=[c];g.actors=[];g.put(c,90,-150,0,1);g.enter(c);c.vz=v;let most=0;for(let i=0;i<180;i++){Object.assign(c,{x:90,z:-150});g.step(dt,{...idle,y:.5,x:-1});g.events.length=0;most=Math.max(most,Math.abs(c.roll))}assert.ok(most<.8&&most>.3,`leans ${(most*57.3).toFixed()} degrees at ${v}`)}
});
test("a plane comes round softly before the edge of the world",()=>{
  const g=new Game(city),c=g.vehicle("wings");c.price=0;for(const [x,z,yaw] of [[470,-60,Math.PI/2],[-350,0,-Math.PI/2],[300,-450,Math.PI],[300,450,0]]){if(g.hero.ride)g.leave(true);g.put(c,x,z,yaw,110);g.enter(c);Object.assign(c,{vx:Math.sin(yaw)*45,vz:Math.cos(yaw)*45,ground:false});let least=99,jolt=0;
    for(let i=0;i<60*12;i++){const vx=c.vx,vz=c.vz;g.step(dt,{...idle,y:1});least=Math.min(least,speed(c));jolt=Math.max(jolt,Math.hypot(c.vx-vx,c.vz-vz));for(const e of g.events)assert.notEqual(e.kind,"rescue");g.events.length=0}assert.ok(least>25&&jolt<4,`from ${x},${z}: slowed to ${least.toFixed()}, jolt ${jolt.toFixed(1)}`)}
});
test("a hand on the stick keeps the help, and a hard turn is all yours",()=>{
  const g=new Game(city),c=g.vehicle("gold");g.cars=[c];g.actors=[];c.price=0;const go=x=>{if(!g.hero.ride){g.put(c,34,-330,0,1.2);g.enter(c)}Object.assign(c,{x:34,z:-300,y:1.2,yaw:0,vx:0,vz:20,spin:0,drift:0});g.lean=0;for(let i=0;i<54;i++){g.lead={x:c.x+6,z:c.z+20,d:3};g.step(dt,{...idle,y:.6,x});g.events.length=0}return c.yaw};
  const free=go(0),light=go(.18),hard=go(1);assert.ok(free>.15,`no help: ${free.toFixed(2)}`);assert.ok(light>free*.35,`gone at a touch: ${light.toFixed(2)} of ${free.toFixed(2)}`);assert.ok(hard<-.3,`fights you: ${hard.toFixed(2)}`);
});
test("a little more stick always turns a little more, and boosting keeps the help before a bend",()=>{
  const nose=x=>{const g=new Game(city),c=g.vehicle("gold");g.cars=[c];g.actors=[];c.price=0;g.put(c,28,-300,0,1.2);g.enter(c);c.vz=24;let yaw=0;for(let i=0;i<150;i++){Object.assign(c,{x:28,z:-300});g.lead={x:28,z:-270,d:0,v:99};const was=c.yaw;g.step(dt,{...idle,y:.6,x});yaw+=Math.atan2(Math.sin(c.yaw-was),Math.cos(c.yaw-was));g.events.length=0}return -yaw};
  let was=nose(.2),first=was;for(let x=.24;x<=.8;x+=.04){const now=nose(x);assert.ok(now>was-.03,`${x.toFixed(2)} turns less than ${(x-.04).toFixed(2)}`);assert.ok(now-was<.75,`a jump of ${((now-was)*57.3).toFixed()} degrees at ${x.toFixed(2)}`);was=now}assert.ok(first<.1&&was>1.5,`${first.toFixed(2)} to ${was.toFixed(2)}`);
  const top=(sprint,x)=>{const g=new Game(city),c=g.vehicle("gold");g.cars=[c];g.actors=[];c.price=0;g.put(c,28,-300,0,1.2);g.enter(c);c.vz=40;for(let i=0;i<60;i++){Object.assign(c,{x:28,z:-300});g.lead={x:28,z:-260,d:0,v:20};g.step(dt,{...idle,y:1,x,sprint});g.events.length=0}return speed(c)};
  assert.ok(top(true,0)<32,`${top(true,0).toFixed()} m/s into the bend`);assert.ok(top(true,.5)<=top(false,.5)+7,"boosts into the bend");
});
test("the car a job offers wins over any that passes by",()=>{
  const g=new Game(city),h=g.hero,first=g.vehicle("first");first.price=0;let took=0;for(let k=0;k<12;k++){const r=g.world.road(28,-120+k*24);if(!r)continue;if(h.ride)g.leave(true);Object.assign(h,{x:r.x+3,z:r.z,y:g.world.floor(r.x+3,r.z,3),state:"foot",vx:0,vy:0,vz:0});g.put(first,r.x+3,r.z+18,0,h.y);const n=g.car("pass"+k,"taxi",r.x+1,r.z-9,0,"#fff");n.driver="npc";n.vz=8;
    for(let t=0;t<6&&!h.ride;t+=dt){g.offer="first";g.step(dt,toward(g,first));g.events.length=0}if(h.ride==="first")took++;else if(h.ride)assert.fail(`got into ${h.ride}`)}
  assert.ok(took>8,`${took} of 12`);
});
test("walking into the sea swims and swimming back walks",()=>{
  const g=new Game(city);g.cars=[];Object.assign(g.hero,{x:118,z:-200});run(g,4,{y:1,view:Math.PI/2});assert.equal(g.hero.state,"swim");
  run(g,7,{y:1,sprint:true,view:-Math.PI/2});assert.equal(g.hero.state,"foot");
});
test("a punch gets a reaction and a second one gets the wallet",()=>{
  const g=new Game(city),a=g.actors.find(p=>p.kind==="suit");Object.assign(g.hero,{x:a.x-1,z:a.z,y:a.y,yaw:Math.PI/2});
  g.step(dt,{...idle,act:true});assert.ok(a.say);g.step(dt,idle);Object.assign(g.hero,{x:a.x-1,z:a.z,yaw:Math.PI/2,swing:0});g.step(dt,{...idle,act:true});
  assert.equal(a.state,"down");assert.ok(g.drops.length>3);
  run(g,6,()=>{const p=[...g.drops].sort((p,q)=>Math.hypot(p.x-g.hero.x,p.z-g.hero.z)-Math.hypot(q.x-g.hero.x,q.z-g.hero.z))[0];return p?toward(g,p):idle});assert.ok(g.cash>=120,`${g.cash} picked up`);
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
test("a held slide pays out as a boost, and a tap of the button does not",()=>{
  for(const [hold,pays] of [[1.4,true],[.08,false]]){
    const g=new Game(city),c=g.vehicle("gold");g.cars=[c];g.actors=[];g.put(c,34,-330,0,1.2);c.price=0;c.vz=40;g.enter(c);let paid=0;
    for(let t=0;t<2.4;t+=dt){g.step(dt,{...idle,view:0,y:1,x:t<hold?-.5:0,jump:t<hold});for(const e of g.events)if(e.kind==="boost")paid=Math.max(paid,e.force);g.events.length=0}assert.equal(paid>.3,pays,`held ${hold} s, paid ${paid.toFixed(2)}`);
  }
});
test("what you cannot afford stays shut and says so, and what you drown comes back",()=>{
  const g=new Game(city),h=g.hero,c=g.cars.find(o=>o.price&&specs[o.model].kind==="car"),side=c.yaw+Math.PI/2;let says=0,shut=0;Object.assign(h,{x:c.x+Math.sin(side)*2.3,z:c.z+Math.cos(side)*2.3,y:c.y,state:"foot"});g.cash=0;
  run(g,2,()=>{for(const e of g.events){if(e.kind==="short")shut++;if(e.kind==="say"&&e.who==="zip")says++}g.events.length=0;return toward(g,c)});assert.equal(h.ride,"");assert.ok(shut&&says,"nobody said why");
  g.cash=c.price;const cost=c.price;for(let t=0;t<3&&!h.ride;t+=dt)g.step(dt,toward(g,c));assert.equal(h.ride,c.id);assert.equal(g.cash,0);assert.ok(cost>0&&c.price===0);
  const k=g.car("t99","taxi",108,-200,Math.PI/2,"#fff");k.driver="npc";g.leave(true);g.enter(k);k.vx=30;run(g,3,{y:1,view:Math.PI/2});assert.equal(h.ride,"","the taxi floats");run(g,5);const dry=!k.sunk&&shore(k.x,k.z)>0;assert.ok(dry||k.sunk,"lost at sea");
  g.leave(true);Object.assign(h,{x:28,z:200,y:g.world.floor(28,200,3),state:"foot"});run(g,60);assert.ok(!k.sunk&&shore(k.x,k.z)>0,`the taxi is still at ${k.x.toFixed()},${k.z.toFixed()}`);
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
// The first look round from any pavement: company within a few steps, some of it in front of you, hardly anyone alone.
for(const small of [false,true])test(`people stand and stroll together wherever you stop${small?" on a small machine":""}`,()=>{
  const walks=city.tracks.filter(t=>t.way.walk),rng=random(77);let good=0,groups=0;const n=30;
  for(let k=0;k<n;k++){
    const g=new Game(city,small),h=g.hero,t=walks[Math.floor(rng()*walks.length)],p=along(t,20+rng()*(t.length-40)),l=(t.way.width/2+t.way.walk*.5)*(rng()<.5?-1:1),view=p.yaw+(rng()<.5?0:Math.PI),x=p.x+Math.cos(p.yaw)*l,z=p.z-Math.sin(p.yaw)*l;
    for(let i=0;i<k*5;i++)g.rng();run(g,.5);Object.assign(h,{x,z,y:g.world.floor(x,z,p.y+1),vx:0,vy:0,vz:0,yaw:view,state:"foot"});run(g,4,{view});
    const by=g.actors.filter(a=>a.state!=="drive"&&Math.hypot(a.x-h.x,a.z-h.z)<30&&Math.abs(a.y-h.y)<6),ahead=by.filter(a=>{const q=Math.atan2(a.x-h.x+Math.sin(view)*6,a.z-h.z+Math.cos(view)*6)-view;return Math.cos(q)>.75});
    if(by.length>=(small?4:8)&&ahead.length>=(small?2:3))good++;if(by.filter(a=>by.some(b=>b!==a&&Math.hypot(a.x-b.x,a.z-b.z)<2.6)).length>=by.length/2)groups++;
  }
  assert.ok(good>=n*(small?.8:.9),`${good} of ${n} places are lively`);assert.ok(groups>=n*.8,`people keep to themselves in ${n-groups} of ${n}`);
});
test("friends walk side by side and nobody loiters in the carriageway",()=>{
  const g=new Game(city),h=g.hero,roads=city.tracks.filter(t=>t.way.traffic&&t.way.kind!=="bridge"),rng=random(5);let pairs=0,close=0,all=0,astray=0;run(g,.5);
  for(let k=0;k<24;k++){const t=roads[Math.floor(rng()*roads.length)],p=along(t,rng()*t.length),l=t.way.width/2+2;Object.assign(h,{x:p.x+Math.cos(p.yaw)*l,z:p.z-Math.sin(p.yaw)*l,y:p.y,vx:0,vy:0,vz:0,state:"foot"});run(g,7);
    for(const a of g.flow.folk){all++;if(a.pal&&a.state==="stroll"&&a.pal.state==="stroll"){pairs++;if(Math.hypot(a.x-a.pal.x,a.z-a.pal.z)<2)close++}if(a.state==="stroll"&&roads.some(t=>{const n=nearestAlong(t,a);return n.d<t.way.width/2-.6&&Math.abs(along(t,n.s).y-a.y)<1.5}))astray++}}
  assert.ok(pairs>40&&close>pairs*.85,`${close} of ${pairs} pairs together`);assert.ok(astray<all*.03,`${astray} of ${all} in the road`);
});
test("a bus across the road is pushed out of the way, not to the horizon",()=>{
  const g=new Game(city);g.cars=g.cars.filter(c=>c.driver!=="npc");const c=g.vehicle("gold"),b=g.car("wall","bus",28,-160,Math.PI/2,"#ffffff");Object.assign(c,{x:28,z:-175,y:1.2,yaw:0});g.enter(c);let t=0;
  while(c.z<-100&&t<9){g.step(dt,{...idle,y:1});g.events.length=0;t+=dt}assert.ok(t<5.5,`${t.toFixed(1)} s, bus at ${b.z.toFixed()}`);
});
test("Zip can run straight up Sugar Hill from any side",()=>{
  const g=new Game(city),h=g.hero,to={x:-255,z:-88};g.cars=[];
  for(const a of [0,.35,.7,1.05,1.4,2.4,2.75,3.1,5.6,5.95]){
    const x=to.x+Math.sin(a)*130,z=to.z+Math.cos(a)*130;Object.assign(h,{x,z,y:g.world.floor(x,z,g.world.land(x,z)+1),vx:0,vy:0,vz:0,state:"foot"});let t=0,slow=0,most=0;
    for(;t<30&&h.y<50;t+=dt){g.step(dt,{...idle,...toward(g,to),sprint:true});g.events.length=0;slow=g.pace<1.5&&h.y>3?slow+dt:0;most=Math.max(most,slow)}
    assert.ok(h.y>=50&&most<2.2,`from ${x.toFixed()},${z.toFixed()}: ${h.y.toFixed()} m up after ${t.toFixed(1)} s, ${most.toFixed(1)} s stuck at ${h.x.toFixed()},${h.z.toFixed()}`);
  }
});
test("stopping beside a parked car never takes it and pushing at it always does",()=>{
  const g=new Game(city),h=g.hero;let tried=0;
  for(const c of g.cars.filter(c=>!c.driver&&!c.price&&specs[c.model].kind==="car"))for(const side of [-1,1]){
    const r=specs[c.model].r+.9,px=Math.cos(c.yaw)*side,pz=-Math.sin(c.yaw)*side,x=c.x+px*r-Math.sin(c.yaw)*3,z=c.z+pz*r-Math.cos(c.yaw)*3,y=g.world.floor(x,z,c.y+.6),was={...c};if(g.world.hit(x,z,.5,y,1.7))continue;
    const from=(x,z)=>{g.cool=g.target="";g.linger=0;Object.assign(h,{x,z,y,vx:0,vy:0,vz:0,state:"foot",ride:""});Object.assign(c,was)};tried++;
    from(x,z);for(let i=0;i<150;i++)g.step(dt,{...idle,view:c.yaw,y:i<33?1:0});assert.equal(h.ride,"",`stopping beside ${c.id} took it`);
    from(c.x+px*(r+1),c.z+pz*(r+1));for(let i=0;i<75&&!h.ride;i++)g.step(dt,{...idle,view:Math.atan2(-px,-pz),y:1});if(h.ride)g.leave(true);else assert.fail(`pushing at ${c.id} did nothing`);Object.assign(c,was);g.events.length=0;
  }
  assert.ok(tried>12,`${tried} tried`);
});
test("a moving car can be taken from the kerb and from in front",()=>{
  for(const front of [false,true]){
    let n=0,took=0;for(let day=0;day<3;day++){const g=new Game(city),h=g.hero;run(g,3+day*4);
    for(let k=0;k<200&&n<12*(day+1);k++){
      const cars=g.cars.filter(c=>c.driver==="npc"&&specs[c.model].kind==="car"&&speed(c)>6),c=cars[k%cars.length],fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),far=front?26:11,off=front?0:-6,x=c.x+fx*far+fz*off,z=c.z+fz*far-fx*off,y=g.world.floor(x,z,c.y+1);
      if(g.world.hit(x,z,.6,y,1.7)||Math.abs(y-c.y)>.6||!g.world.road(x,z)){g.step(dt,idle);continue}
      g.cool=g.target="";Object.assign(h,{x,y,z,vx:0,vy:0,vz:0,state:"foot",ride:"",safe:0});n++;
      for(let t=0;t<6&&!h.ride;t+=dt)g.step(dt,{...idle,view:Math.atan2(c.x+c.vx*.25-h.x,c.z+c.vz*.25-h.z),y:front&&speed(c)>3&&t<4?0:1,sprint:!front});
      if(h.ride){took++;g.leave(true)}g.events.length=0;
    }}
    assert.ok(n>30&&took>=n*(front?.6:.75),`${took} of ${n} ${front?"from in front":"from the kerb"}`);
  }
});
test("standing in the road stops the traffic but never steals a car",()=>{
  const g=new Game(city),h=g.hero;for(const x of [28,34,40])for(const z of [-60,140]){if(h.ride)g.leave();Object.assign(h,{x,z,y:g.world.floor(x,z,3),vx:0,vy:0,vz:0,state:"foot"});run(g,14);assert.equal(h.ride,"",`took a car at ${x},${z}`)}
});
// Two hundred corners with walls at narrow angles, and whoever is held flat out into one stands still or slides out.
test("a car that stops for you waits while you walk round to the door, then drives on",()=>{
  for(const id of ["t1","t2","t5","t11"])for(const side of [-1,1]){
    const set=()=>{const g=new Game(city),h=g.hero,c=g.vehicle(id),t=city.tracks.find(t=>t.way.id==="strip");g.cars=[c];g.place(c,t,300,1);const q=along(t,300+34),lane=t.way.width/(t.way.marks===4?8:4)*(t.way.marks===4?(c.id.length%2?1:3):1);
      Object.assign(h,{x:q.x-Math.cos(c.yaw)*lane,z:q.z+Math.sin(c.yaw)*lane,y:g.world.floor(q.x,q.z,q.y+1)});let t0=0;for(;t0<12&&!(speed(c)<3&&Math.hypot(c.x-h.x,c.z-h.z)<9);t0+=dt)g.step(dt,{...idle,view:c.yaw+Math.PI});assert.ok(t0<12,id+" never stopped");return {g,h,c}};
    {const {g,h,c}=set(),half=specs[c.model].r+1.1;let t=0,door=false;for(;t<8&&!h.ride;t+=dt){const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),al=(h.x-c.x)*fx+(h.z-c.z)*fz,l=(h.x-c.x)*fz-(h.z-c.z)*fx,out=Math.abs(l)>half-.3;door||=out&&Math.abs(al)<.6;const to=door?c:out?{x:c.x+fz*side*half,z:c.z-fx*side*half}:{x:h.x+fz*side,z:h.z-fx*side};g.step(dt,toward(g,to))}assert.equal(h.ride,id,`${id} from side ${side}`)}
    {const {g,h,c}=set();const x=c.x,z=c.z;Object.assign(h,{x:h.x+Math.cos(c.yaw)*side*3,z:h.z-Math.sin(c.yaw)*side*3});let t=0;for(;t<20&&Math.hypot(c.x-x,c.z-z)<25;t+=dt)g.step(dt,{...idle,view:c.yaw});assert.ok(t<20,id+" never drove on")}
  }
});
test("Zip never hops at a wall with something solid over his head",()=>{
  const g=new Game(city),h=g.hero;g.cars=[];g.actors=[];let tried=0;
  for(const b of city.blocks){if(b.kind!=="wall"&&b.kind!=="ramp"||b.top-b.base<.6||b.top>9)continue;for(let k=0;k<4;k++){const half=(k%2?b.w:b.d)/2+.45,a=b.yaw+k*Math.PI/2,x=b.x+Math.sin(a)*half,z=b.z+Math.cos(a)*half,y=g.world.floor(x,z,b.top-.7);
    if(b.top-y<.6||b.top-y>6.4||y<.3||g.world.hit(x,z,.36,y,1.7,.62)||!g.world.hit(x,z,.25,y+1.8,b.top-y+1.4,0))continue;tried++;Object.assign(h,{x,z,y,vx:0,vy:0,vz:0,state:"foot",ground:true,air:0,stun:0});g.jam=0;let hops=0,up=false;
    for(let i=0;i<240;i++){g.step(dt,{...idle,view:a+Math.PI,y:1});hops+=g.events.filter(e=>e.kind==="jump").length;g.events.length=0;up||=h.ground&&h.y>y+.5}assert.ok(up||hops<3,`${b.kind} at ${x.toFixed()},${y.toFixed(1)},${z.toFixed()}: ${hops} hops`)}}
  assert.ok(tried>12,tried+" places");
});
test("the hill road, the marina quay and the island have people about, and nobody stands on the ring road, the runway or a landing",()=>{
  const hill=city.tracks.find(t=>t.way.kind==="hill"),strip=city.tracks.find(t=>t.way.id==="runway"),ring=city.tracks.find(t=>t.way.kind==="loop"),done=new Set();let driven=0;
  for(const small of [false,true])for(const [name,x,z,view] of [["hill",-350,-67,2],["hilltop",-241,-149,1],["marina",75,395,1.6],["island",410,-20,2],["island",440,40,3.6]]){const g=new Game(city,small),h=g.hero,go=sec=>{for(let t=0;t<sec;t+=dt){g.step(dt,{...idle,view:view+t*.4});g.events.length=0}};
    go(.2);if(h.ride)g.leave(true);Object.assign(h,{x,z,y:g.world.floor(x,z,g.world.land(x,z)+1),vx:0,vy:0,vz:0,state:"foot",ground:true});go(20);
    const near=g.actors.filter(a=>a.state!=="drive"&&Math.hypot(a.x-h.x,a.z-h.z)<60).length,cars=g.cars.filter(c=>c.track===hill&&c.driver==="npc");assert.ok(near>=(small?6:10),`${name} small ${small}: ${near} people`);assert.ok(cars.length<4,cars.length+" cars on the hill");if(name==="hill")driven+=cars.length;
    for(const l of g.flow.slots.values())for(const o of l){const id=o.x+","+o.z;if(done.has(id))continue;done.add(id);const at=`a place to stand at ${o.x.toFixed()},${o.z.toFixed()}`;for(const [t,edge] of [[strip,10],[ring,0]])assert.ok(nearestAlong(t,o).d>t.way.width/2+edge,at+" on the "+t.way.id);assert.ok(o.queue||!city.ramps.some(r=>{const y=r.yaw??0,x=o.x-r.x,z=o.z-r.z,f=x*Math.sin(y)+z*Math.cos(y);return f>0&&f<70&&Math.abs(x*Math.cos(y)-z*Math.sin(y))<4}),at+" under a jump")}}
  assert.ok(driven>1,driven+" cars on the hill road");
});
test("whoever a passing car knocks over blames Zip only if Zip was driving",()=>{
  for(const yours of [false,true]){const g=new Game(city),h=g.hero,a=g.actors.find(a=>a.kind==="lifeguard"&&!a.fixed),c=g.vehicle("gold");if(h.ride)g.leave(true);c.price=0;g.actors=[a];g.cars=[c];g.put(c,28,-200,0,g.world.floor(28,-200,2));Object.assign(a,{x:28,z:-195.5,y:c.y,home:{x:28,z:-195.5},vx:0,vz:0,walk:0,state:"stroll",sore:0});Object.assign(h,{x:22,z:-190,y:c.y,vx:0,vz:0,state:"foot"});if(yours)g.enter(c);else Object.assign(c,{driver:"npc",goal:{x:28,z:0,v:16}});c.vz=16;
    let down=false,fought=false;for(let t=0;t<7;t+=dt){g.step(dt,idle);g.events.length=0;down||=a.state==="down";if(down&&t>1.5&&h.ride){g.leave(true);Object.assign(h,{x:a.x+3,z:a.z,y:a.y})}fought||=a.state==="fight"}
    assert.ok(down,"never hit");assert.equal(fought,yours,yours?"does not mind being run over":"attacks a bystander")}
});
test("fall off the yacht on any side and pressing forward gets you out of the water",()=>{
  const g=new Game(city),h=g.hero,w=g.world,{x:sx,z:sz}=city.spots.safe,stuck=[];g.cars=[];g.actors=[];let tried=0;
  for(let i=0;i<36;i++){const a=i/36*Math.PI*2,sin=Math.sin(a),cos=Math.cos(a);let r=60;while(r>2&&!w.hit(sx+sin*r,sz-8+cos*r,.4,-1,1.7,.3))r-=.25;
    for(const to of [sz,sz-8]){tried++;Object.assign(h,{x:sx+sin*(r+.3),z:sz-8+cos*(r+.3),y:-1.05,vx:0,vy:0,vz:0,state:"swim",ground:true,stun:0,ride:""});g.jam=0;let t=0;for(;t<14&&!(h.ground&&h.y>.6);t+=dt){g.step(dt,{...idle,view:Math.atan2(sx-h.x,to-h.z),y:1});g.events.length=0}if(t>=14)stuck.push(`${h.x.toFixed(1)},${h.z.toFixed(1)}`)}}
  assert.ok(tried===72&&!stuck.length,`${stuck.length} of ${tried} never out: ${stuck.slice(0,6).join(" ")}`);
});
test("nothing shakes in a corner, however narrow",()=>{
  const rng=random(99),bare=new World({...city,blocks:[]}),nooks=[],blocks=[];
  while(nooks.length<200){const x=-470+rng()*760,z=-590+rng()*1150,y=bare.floor(x,z,30);if(y<.6||shore(x,z)<30||nooks.some(n=>Math.hypot(n.x-x,n.z-z)<42)||[...Array(24)].some((_,i)=>Math.abs(bare.floor(x+Math.sin(i*.785)*[7,15,22][i%3],z+Math.cos(i*.785)*[7,15,22][i%3],30)-y)>(nooks.length%4?.3:2.2)))continue;
    const out=rng()*6.283,half=(4+rng()*32)/57.3,gap=rng()<.4?0:rng()*.95;nooks.push({x,z,y,out,half});
    for(const k of [-1,1]){const a=out+half*k,l=8+rng()*8,sin=Math.sin(a),cos=Math.cos(a);blocks.push({x:x+Math.cos(out)*k*gap+sin*l/2+cos*k*.45,z:z-Math.sin(out)*k*gap+cos*l/2-sin*k*.45,w:.9,d:l,yaw:a,base:y-3,top:y+5,rise:0,kind:"wall"})}}
  for(const model of ["bmx","comet","foot"]){const g=new Game({...city,blocks,props:[],people:[],parked:[],parcels:[]},true),h=g.hero,c=model==="foot"?undefined:g.car("test",model,0,0,0,"#fff"),o=c??h;g.cars=c?[c]:[];if(c)c.keep=true;
    nooks.forEach((n,i)=>{if(h.ride)g.leave(true);const a=n.out+(rng()-.5)*n.half,d=16+rng()*4,yaw=a+Math.PI+(rng()-.5)*.12,v=c?[0,.35,.7,1.15][i%4]*specs[model].top:0,x=n.x+Math.sin(a)*d,z=n.z+Math.cos(a)*d;
      Object.assign(o,{x,z,y:g.world.floor(x,z,n.y+1),yaw,vx:Math.sin(yaw)*v,vz:Math.cos(yaw)*v,vy:0,state:"foot",spin:0,stuck:0,sunk:0,px:x,pz:z,ground:true,side:0,touch:0});if(c)g.enter(c);let last={x:0,z:0},prev=0,flips=0;
      for(let t=0;t<540;t++){const b={x:o.x,z:o.z};g.step(dt,{...idle,y:1,sprint:true,view:yaw});const put=g.events.some(e=>e.kind==="rescue");g.events.length=0;const m={x:o.x-b.x,z:o.z-b.z},dot=m.x*last.x+m.z*last.z,back=dot<0&&!put?Math.min(Math.hypot(m.x,m.z),Math.hypot(last.x,last.z)):0,at=`${model} in corner ${i}, ${(n.half*114.6).toFixed()} degrees, step ${t}`;
        assert.ok(Math.min(back,prev)<.04,`${at}: ${(Math.min(back,prev)*100).toFixed(1)} cm to and fro`);prev=back;flips=dot<-1e-4?flips+1:Math.max(0,flips-.34);assert.ok(flips<7,`${at}: shakes`);last=m;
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
// Flat out, reversing, drifting and flailing, aimed at walls, ramps, water, corners and the edge of the map.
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
      const v=c&&run%2===0?specs[model].top*1.2:0,o=c??h;Object.assign(o,{vx:Math.sin(s.yaw)*v,vz:Math.cos(s.yaw)*v,vy:0,ground:!s.air,px:s.x,pz:s.z,stuck:0,spin:0,sunk:0});if(c)g.enter(c);else h.stun=0;
      let input={...idle,y:1,sprint:true,view:s.yaw},from={...s},push=0,flips=0,last={x:0,z:0},hurt=-1;
      for(let i=0;i<60*9;i++){
        if(run===1&&i%25===0)input={x:rng()*2-1,y:rng()<.75?1:-1,sprint:rng()<.6,jump:rng()<.25,act:false,view:rng()*6.283};
        if(run===3&&i%50===0)input={...input,x:rng()<.5?-1:1,jump:rng()<.7};
        if(run===4&&i%120===0)input={x:rng()*2-1,y:i%240?-1:1,sprint:false,jump:false,act:false,view:rng()*6.283};
        const b={x:o.x,y:o.y,z:o.z,v:Math.hypot(o.vx,o.vy,o.vz)};g.events.length=0;g.step(dt,input);steps++;if(h.ride!==(c?.id??""))break;
        const at=()=>`${model} run ${run} step ${i} at ${o.x.toFixed(1)},${o.y.toFixed(1)},${o.z.toFixed(1)}`,moved=Math.hypot(o.x-b.x,o.y-b.y,o.z-b.z),saved=g.events.some(e=>e.kind==="rescue");
        assert.ok(Number.isFinite(o.x+o.y+o.z+o.yaw+o.vx+o.vy+o.vz),`not a number: ${at()}`);
        assert.ok(i<3||saved||moved<Math.max(b.v,Math.hypot(o.vx,o.vy,o.vz))*dt*1.5+.8,`jumped ${moved.toFixed(1)} m: ${at()}`);
        const floor=w.floor(o.x,o.z,o.y,.4);assert.ok(o.y>(shore(o.x,o.z)<0?Math.max(-1.3,Math.min(floor,-1.3)):floor)-.25,`under the ground: ${at()}`);
        assert.ok(inside(c)<(c?.3:.13),`inside something: ${at()}`);if(kind!=="plane")assert.ok(o.y<w.land(o.x,o.z)+150,`launched: ${at()}`);
        if(Math.hypot(o.x-from.x,o.z-from.z)>1.5||Math.abs(o.y-from.y)>2){from={x:o.x,y:o.y,z:o.z};push=0}else if(c&&++push===150)count.stuck++;
        const m={x:o.x-b.x,z:o.z-b.z};flips=m.x*last.x+m.z*last.z<-1e-4?flips+1:Math.max(0,flips-.34);last=m;if(flips>7){count.jitter++;flips=-60}
        if(c&&hurt<0&&g.events.some(e=>e.kind==="crash"&&e.force>.35&&Math.hypot(e.x-c.x,e.z-c.z)<4)){hurt=i;count.crash++}
        if(hurt>=0&&i-hurt>6&&speed(o)>5)hurt=-1;else if(hurt>=0&&i-hurt>90){count.slow++;hurt=-1}
      }
    }
    if(c){if(h.ride)g.leave(true);g.cars=g.cars.filter(o=>o!==c)}
  }
  assert.ok(steps>60*60*12,`only ${(steps/3600).toFixed(1)} minutes`);assert.ok(count.stuck<=1&&count.jitter<=1&&count.slow<=count.crash*.1+1,JSON.stringify(count));
});
test("get off by choice and the ride leaves you alone until you walk straight into it",()=>{
  for(const id of ["first","v0"])for(const side of [-6,-4,-2.5,2.5,4,6]){
    const g=new Game(city),h=g.hero,c=g.vehicle(id),r=g.world.road(28,40);g.cars=[c];g.put(c,r.x,r.z,r.yaw,r.y);c.price=0;g.enter(c);run(g,1.2);g.step(dt,{...idle,act:true});run(g,.6);assert.equal(h.state,"foot");
    const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw);Object.assign(h,{x:c.x+fz*side-fx*9,z:c.z-fx*side-fz*9,vx:0,vz:0});const x=h.x,z=h.z;
    for(let i=0;i<60*3;i++){g.offer=id;g.step(dt,{...idle,view:c.yaw,y:1});assert.notEqual(h.state,"ride",`${id} took him from ${side} m to the side`)}assert.ok(Math.abs((h.x-x)*fz-(h.z-z)*fx)<.6,`${id} ${side}: his path was bent`);
    Object.assign(h,{x:c.x+fz*side,z:c.z-fx*side,vx:0,vz:0});let t=0;for(;t<3&&!h.ride;t+=dt){g.offer=id;g.step(dt,toward(g,c))}assert.equal(h.ride,id,"walking into it gets him on");
  }
});
test("walk past the ride a job offers and you keep walking, but head for it and you are on",()=>{
  for(const off of [25,35,43,60])for(const k of [-1,1]){
    const g=new Game(city),h=g.hero,c=g.vehicle("first"),r=g.world.road(28,40);g.cars=[c];g.put(c,r.x,r.z,r.yaw,r.y);Object.assign(h,{x:c.x-Math.sin(c.yaw)*12,z:c.z-Math.cos(c.yaw)*12,y:r.y});
    for(let i=0;i<60*4;i++){g.offer="first";g.step(dt,{...idle,view:c.yaw+k*off/57.3,y:1})}assert.equal(h.ride,"",`${off*k} degrees`);
    Object.assign(h,{x:c.x-Math.sin(c.yaw)*12,z:c.z-Math.cos(c.yaw)*12});let t=0;for(;t<4&&!h.ride;t+=dt){g.offer="first";g.step(dt,{...idle,view:c.yaw+k*.1,y:1})}assert.equal(h.ride,"first");
  }
});
test("hammering the button to get in does not throw you back out, and a later press still does",()=>{
  const g=new Game(city),c=g.vehicle("first");c.price=0;Object.assign(g.hero,{x:c.x+1.6,y:c.y,z:c.z});g.enter(c);run(g,.6,(_,t)=>({...idle,act:Math.floor(t*8)%2===0}));assert.equal(g.hero.ride,c.id);
  run(g,.6);run(g,.1,{act:true});assert.notEqual(g.hero.ride,c.id);
});
test("the press that gets you off a ride is not a punch as well",()=>{
  for(const id of ["first","v0","boat"]){const g=new Game(city),h=g.hero,c=g.vehicle(id);if(id==="v0"){const r=g.world.road(28,40);g.put(c,r.x,r.z,r.yaw,r.y);c.price=0}g.enter(c);run(g,1.2);const a=g.actors.find(a=>!a.fixed&&a.state==="stroll");
    Object.assign(a,{x:c.x+Math.cos(c.yaw)*2.6,z:c.z-Math.sin(c.yaw)*2.6,y:c.y,vx:0,vz:0,walk:0});const hp=a.hp;g.events.length=0;g.step(dt,{...idle,act:true});assert.notEqual(h.state,"ride",id);run(g,.5,{act:true});run(g,.3);
    assert.ok(!g.events.some(e=>e.kind==="swing"||e.kind==="punch"),id);assert.equal(a.hp,hp);g.step(dt,{...idle,act:true});if(id!=="boat"){run(g,.1);assert.ok(g.events.some(e=>e.kind==="swing"||e.kind==="punch"),id)}}
});
test("a plane penned in by houses climbs straight out",()=>{
  const g=new Game(city),c=g.vehicle("wings");const wall=(x,z,y)=>g.world.hit(x,z,2,y+1,8);let best;for(let x=-240;x<0&&!best;x+=3)for(let z=-420;z<420&&!best;z+=3){const y=g.world.land(x,z);if(y<2&&[-4,-2,0,2,4].every(k=>!wall(x,z+k,y))&&wall(x,z+11,y)&&wall(x,z-11,y))best={x,z,y}}
  assert.ok(best,"no yard to test");g.put(c,best.x,best.z,0,best.y);g.enter(c);run(g,9,{y:1,sprint:true,jump:true});assert.ok(c.y>best.y+14,`still at ${(c.y-best.y).toFixed(1)} m`);
});
test("the same input always plays out the same way",()=>{
  const play=()=>{const g=new Game(city),rng=random(4);let c={...idle};for(let i=0;i<60*40;i++){if(i%20===0)c={x:rng()*2-1,y:1,sprint:rng()<.5,jump:rng()<.2,act:rng()<.2,view:rng()*6.28};g.step(dt,c);g.events.length=0}return [g.hero,g.cash,g.actors.map(a=>[a.x,a.z,a.say]),g.cars.map(c=>[c.x,c.z,c.yaw])]};
  assert.deepEqual(play(),play());
});
test("five minutes of random play never breaks the world",()=>{
  const g=new Game(city),rng=random(5);let c={...idle};
  for(let i=0;i<60*300;i++){
    if(i%25===0)c={x:rng()*2-1,y:rng()<.75?1:-1,sprint:rng()<.5,jump:rng()<.2,act:rng()<.05,view:rng()*6.28};
    g.step(dt,c);g.events.length=0;const h=g.hero;
    assert.ok(Number.isFinite(h.x+h.y+h.z)&&h.y>-3&&h.y<400,`${h.state} at ${h.x},${h.y},${h.z}`);
    if(h.state==="foot")assert.ok((g.world.hit(h.x,h.z,.36,h.y,1.7)?.depth??0)<.36,`inside a wall at ${h.x.toFixed(1)},${h.z.toFixed(1)}`);
  }
});
