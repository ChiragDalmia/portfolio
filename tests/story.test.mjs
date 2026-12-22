import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { plan } from "../city/plan.ts";
import { Game,idle } from "../city/game.ts";
import { Story,abreast,ahead,chaseLine,lap,missions } from "../city/story.ts";
import { along,nearestAlong,shore } from "../city/land.ts";
import { World } from "../city/world.ts";
import { specs,speed } from "../city/ride.ts";
import { route,sail } from "../city/trail.ts";

const city=plan([]),dt=1/60;
// A player who only follows the glowing road.
function pilot(g,s,memo){
  const h=g.hero,goal=s.goal,out={...idle};if(!goal)return out;
  memo.t=(memo.t??0)+1;
  const c=g.riding,kind=c&&specs[c.model].kind;let to=goal;
  if(kind!=="boat"&&kind!=="plane"){if(!memo.path||memo.t%30===0)memo.path=route(city,h,goal);to=memo.path.find(p=>Math.hypot(p.x-h.x,p.z-h.z)>(c?11:2.5))??goal}
  if(kind==="boat")to=sail(h,goal)[0];
  const yaw=Math.atan2(to.x-h.x,to.z-h.z),off=Math.atan2(Math.sin(yaw-h.yaw),Math.cos(yaw-h.yaw)),v=Math.hypot(h.vx,h.vz),d=Math.hypot(goal.x-h.x,goal.z-h.z);
  if(!c){out.view=yaw;out.y=1;out.sprint=d>7;out.act=s.crew.some(a=>a.hp>0&&Math.hypot(a.x-h.x,a.z-h.z)<2)&&memo.t%22===0;if(memo.t%240>225)out.jump=true;if(s.mission.id==="signs"&&d<4)out.act=memo.t%30===0;return out}
  out.x=-Math.max(-1,Math.min(1,off*2.6));out.y=Math.abs(off)>1&&h.vx*Math.sin(h.yaw)+h.vz*Math.cos(h.yaw)>13||kind==="car"&&v>42||d<30&&v>13&&Math.abs(off)>.5?-.4:1;
  if(v<1.2)memo.still=(memo.still??0)+1;else if(v>5)memo.still=0;if(memo.still>70){out.y=-1;out.x*=-1;if(memo.still>140)memo.still=0}
  if(kind==="plane"&&g.eject)out.jump=memo.t%20===0;
  return out;
}
test("no line of the story is longer than six words",()=>{
  for(const file of ["story","party","cast","hunt"])for(const [,text] of readFileSync(new URL(`../city/${file}.ts`,import.meta.url),"utf8").matchAll(/"([^"\n{}=]*[ ][^"\n{}=]*[.!?])"/g))for(const line of text.split("|"))assert.ok(line.split(/\s+/).length<=6,line);
});
test("the first job starts by itself within three seconds",()=>{
  const g=new Game(city),s=new Story(g);let t=0;while(s.step===0&&t<5){g.step(dt,idle);s.update(dt);t+=dt}
  assert.ok(t<3,`${t.toFixed(1)} s`);assert.ok(s.goal);
});
test("nobody parks a car on the first screen before you have taken a step",()=>{
  const g=new Game(city),s=new Story(g),h=g.hero,x=h.x,z=h.z;for(let t=0;t<45;t+=dt){g.step(dt,idle);s.update(dt);g.events.length=0;assert.ok(!g.haul,`${g.haul?.c.id} comes after ${t.toFixed(1)} s`)}assert.ok(Math.hypot(h.x-x,h.z-z)<2,"pushed about");
  let t=0;for(;t<9&&!h.ride;t+=dt){const to=s.goal??h;g.step(dt,{...idle,y:1,view:Math.atan2(to.x-h.x,to.z-h.z)});s.update(dt);g.events.length=0}assert.equal(h.ride,"first");
});
test("holding forward from the first frame puts Zip on the bike and down the beach",()=>{
  for(const sprint of [false,true])for(const drift of [-.35,0,.35])for(const wait of [0,120]){
    const g=new Game(city),s=new Story(g),h=g.hero,at=`sprint ${sprint} drift ${drift} wait ${wait}`;let on=0,off=0;
    for(let i=0;i<wait+300;i++){g.step(dt,{...idle,view:h.ride?g.riding.yaw:city.spots.spawn.yaw+drift,y:i<wait?0:1,sprint:sprint&&i>=wait});s.update(dt);if(h.ride&&!on)on=(i-wait)*dt;for(const e of g.events)if(e.kind==="bail")off++;g.events.length=0}
    assert.equal(h.ride,"first",at);assert.ok(on>0&&on<2.5,`${at}: ${on.toFixed(2)} s`);assert.equal(off,0,at);
  }
});
// Forward and nothing else, with the camera swinging in behind him as it does in the game.
function lazy(seed,seconds,see){
  const g=new Game(city),s=new Story(g),h=g.hero;for(let k=0;k<seed*13;k++)g.rng();let view=h.yaw;const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  for(let i=0;i<seconds*60;i++){
    g.step(dt,{...idle,view,y:i<seed*7?0:1});s.update(dt);const c=g.riding,v=Math.hypot(h.vx,h.vz);
    if(c&&v>2.5){const flow=Math.atan2(h.vx,h.vz),back=c.vx*Math.sin(c.yaw)+c.vz*Math.cos(c.yaw)<-1.5,aim=back?flow:c.yaw+Math.max(-.5,Math.min(.5,wrap(flow-c.yaw)*.5));view=wrap(view+wrap(aim-view)*(1-Math.exp(-dt*(2.2+3*Math.min(1,v/26)))))}
    else if(!c&&v>1.5&&h.state!=="tumble")view=wrap(view+Math.sin(h.yaw-view)*Math.min(1,v/7)*dt*1.15);
    see(g,s,i*dt);g.events.length=0;
  }
}
test("get off by choice in the middle of a job and nobody brings you a ride for twenty seconds",()=>{
  for(const job of [1,2]){const g=new Game(city),s=new Story(g,job),h=g.hero;s.resume();s.begin();const r=g.world.road(28,-60),c=g.vehicle("first");g.put(c,r.x,r.z,r.yaw,r.y);if(h.ride)g.leave(true);g.enter(c);const go=(n,o)=>{for(let i=0;i<n*60;i++){g.step(dt,{...idle,...o});s.update(dt);g.events.length=0}};go(1.2,{});g.step(dt,{...idle,act:true});
    let view=0,t=0;for(;t<19&&!h.ride&&!g.haul;t+=dt){if(g.pace<1.5&&t>1)view+=.1;go(1/60,{view,y:1})}assert.ok(t>=19,`job ${job}: ${h.ride||"brought"} after ${t.toFixed(1)} s`)}
});
test("a player who only holds forward is never long without wheels and wins the first job",()=>{
  let won=0;for(let seed=0;seed<10;seed++){let foot=0,most=0,where="",first=0,wet=0;
    lazy(seed,60,(g,s,t)=>{const h=g.hero;foot=h.ride||s.index?0:foot+dt;if(foot>most){most=foot;where=`${h.x.toFixed()},${h.z.toFixed()} at ${t.toFixed()} s`}if(t<15&&h.state==="swim")wet++;if(!first&&s.index)first=t});
    assert.ok(most<8,`seed ${seed}: ${most.toFixed(1)} s on foot, ${where}`);assert.equal(wet,0,`seed ${seed} swims`);if(first)won++;
  }
  assert.ok(won===10,`${won} of 10 caught him`);
});
test("the parcel changes hands within a second or two, walking or waiting, and nobody is knocked over",()=>{
  for(const y of [0,1])for(const wait of [0,20]){const g=new Game(city),s=new Story(g),h=g.hero;let at=0,fell=0,near=99;assert.equal(s.parcel,"");
    for(let i=0;i<200;i++){g.step(dt,{...idle,view:h.yaw,y:i<wait?0:y});s.update(dt);if(!at)near=Math.min(near,Math.hypot(g.vehicle("skeet").x-h.x,g.vehicle("skeet").z-h.z));if(h.state==="tumble")fell++;if(!at&&s.parcel==="skeet"){at=i*dt;assert.ok(g.events.some(e=>e.what==="snatch"))}g.events.length=0}
    assert.ok(at>.3&&at<1.6&&near<3&&!fell,`y ${y} wait ${wait}: ${at.toFixed(2)} s, ${near.toFixed(1)} m, ${fell}`);
  }
});
test("nobody brings a ride to the door of a hut",()=>{
  const p=plan([{id:"a",title:"A"}]),w=p.works[0];
  for(const [far,comes] of [[.5,false],[14,true]]){
    const g=new Game(p),s=new Story(g,2);s.resume();s.begin();const h=g.hero;Object.assign(h,{x:w.x+far,z:w.z,yaw:-Math.PI/2,vx:0,vz:0,y:g.world.floor(w.x+far,w.z,9)});let came=false;
    for(let i=0;i<360;i++){g.step(dt,idle);s.update(dt);came||=!!g.haul}
    assert.equal(came,comes,`${far} m from the door`);if(!comes)assert.ok(Math.hypot(h.x-w.x-far,h.z-w.z)<1);
  }
});
test("lose your ride on a job and somebody brings you another from out of sight",()=>{
  for(const at of [{x:28,z:-60},{x:-90,z:320},{x:-404,z:120}]){
    const g=new Game(city),s=new Story(g,2),h=g.hero;s.resume();s.begin();for(let i=0;i<30;i++){g.step(dt,idle);s.update(dt)}g.cars=g.cars.filter(c=>c.keep||Math.hypot(c.x-at.x,c.z-at.z)>70);const r=g.world.road(at.x,at.z)??at;if(h.ride)g.leave(true);
    Object.assign(h,{x:r.x,z:r.z,y:g.world.floor(r.x,r.z,3),vx:0,vy:0,vz:0,state:"foot"});g.put(g.vehicle("first"),119,404,0,0);let t=0,honk=0,seen=0;const was=new Map();
    for(;t<12&&!h.ride;t+=dt){const to=s.goal??h;g.step(dt,{...idle,view:t<4?0:Math.atan2(to.x-h.x,to.z-h.z),y:t<4?0:1});s.update(dt);
      for(const e of g.events){if(e.kind==="honk")honk||=t}g.events.length=0;
      for(const c of g.cars){const q=was.get(c.id),d=Math.hypot(c.x-h.x,c.z-h.z);if(q&&d<60&&!c.driver&&Math.hypot(c.x-q.x,c.z-q.z)>6&&(c.x-h.x)*Math.sin(g.view)+(c.z-h.z)*Math.cos(g.view)>8)seen++;was.set(c.id,{x:c.x,z:c.z})}}
    assert.ok(h.ride&&t<9,`${at.x},${at.z}: on foot for ${t.toFixed(1)} s, honk ${honk.toFixed(1)}`);assert.equal(seen,0,"it appeared in plain sight");
  }
});
test("Skeet and the race never run through a wall or into the sea",()=>{
  const w=new World(city);
  for(const [line,ring] of [[chaseLine,true],[lap(city),false]]){const {total}=abreast(line,{x:0,z:0},ring);let y=1.2;
    for(let i=0;i<total;i+=1.5){const p=ahead(line,i,ring);y=w.floor(p.x,p.z,y,.7);const c=w.hit(p.x,p.z,.9,y,1.6,.7);assert.ok(!c,`${c?.block.kind} at ${p.x.toFixed()},${p.z.toFixed()}`);assert.ok(y>.2,`water at ${p.x.toFixed()},${p.z.toFixed()}`)}}
});
// Eight different days in the city: a careful driver and a bold one both win, and Duke is never far off.
function race(seed,style,limit=260){
  const g=new Game(city);for(let i=0;i<seed*7;i++)g.rng();const s=new Story(g,5),memo={},line=lap(city);s.resume();let t=0,fails=0,swaps=0,was=0,lead=0,go=0,n=0,seen=0;
  while(s.index===5&&s.step<2&&t<limit){
    const cmd=pilot(g,s,memo),v=Math.hypot(g.hero.vx,g.hero.vz);if(style==="bold"&&g.riding&&Math.abs(cmd.x)<.4){cmd.sprint=v<60;cmd.y=1}if(style==="still"&&g.riding&&s.flag)Object.assign(cmd,idle);
    g.step(dt,cmd);s.update(dt);t+=dt;for(const e of g.events){if(e.kind==="fail")fails++;if(e.kind==="start"&&e.what==="race")go||=t}g.events.length=0;
    if(s.flag&&s.step===1){lead=abreast(line,g.vehicle("duke")).s-s.far;const k=lead>3?1:lead<-3?-1:was,h=g.hero,c=g.vehicle("duke"),off=Math.atan2(c.x-h.x+Math.sin(h.yaw)*7,c.z-h.z+Math.cos(h.yaw)*7)-h.yaw;n++;if(Math.hypot(c.x-h.x,c.z-h.z)<60&&Math.cos(off)>.76)seen++;if(was&&k!==was)swaps++;was=k}
  }
  return {won:s.step===2,fails,swaps,lead,time:t-go,seen:seen/n};
}
test("the race is won on the first or second try, on any day, with Duke close behind",()=>{
  let swaps=0,seen=0;for(let seed=0;seed<6;seed++){const r=race(seed,seed%2?"bold":"careful"),at=`seed ${seed}: ${JSON.stringify(r)}`;assert.ok(r.won&&r.fails<2,at);assert.ok(Math.abs(r.lead)<60,at);assert.ok(r.time>30&&r.time<130,at);swaps+=r.swaps;seen+=r.seen/6;assert.ok(r.seen>.45,at)}
  assert.ok(swaps>=12,`${swaps} changes of lead`);assert.ok(seen>.6,`Duke in view ${(seen*100).toFixed()}% of the lap`);console.log(`Duke in view ${(seen*100).toFixed()}% of the lap, ${swaps} changes of lead`);
});
test("nobody wins the race by standing still",()=>{const r=race(3,"still",200);assert.ok(!r.won&&r.fails>0,JSON.stringify(r))});
const racing=()=>{const g=new Game(city),s=new Story(g,5);s.resume();s.begin();s.step=1;s.begin();const all=[],go=(seconds,f=()=>idle)=>{for(let i=0;i<seconds*60;i++){g.step(dt,{...idle,...f(i)});s.update(dt);for(const e of g.events)all.push({...e,t:g.time,hx:g.hero.x,hz:g.hero.z});g.events.length=0}};return {g,s,h:g.hero,all,go,gold:g.vehicle("gold"),duke:g.vehicle("duke")}};
test("losing the race says so, and two seconds later you sit in the gold car on the line while Duke waits",()=>{
  for(const how of ["car","foot","boat"]){
    const {g,s,h,all,go,gold,duke}=racing();g.enter(gold);go(3,()=>({y:1}));assert.ok(s.flag,"never started");
    if(how!=="car")g.leave(true);if(how==="boat"){const b=g.vehicle("boat");Object.assign(h,{x:b.x,z:b.z,state:"foot"});g.enter(b)}
    go(2);const p=ahead(lap(city),abreast(lap(city),duke).total-30);Object.assign(duke,{x:p.x,z:p.z,y:5.4,vx:20,vz:0});
    for(let i=0;i<240&&!all.some(e=>e.what==="retry");i++)go(dt);
    const lost=all.find(e=>e.kind==="fail"),back=all.find(e=>e.what==="retry");assert.equal(lost?.what,"race",how);assert.ok(Math.hypot(lost.x-lost.hx,lost.z-lost.hz)<3,`${how}: lost where nobody looks`);assert.ok(back.t-lost.t<2,how);
    assert.equal(h.ride,"gold",how);assert.ok(Math.hypot(h.x-23.5,h.z-168)<2&&Math.abs(h.yaw)<.1,`${how} ${h.x},${h.z}`);
    const z=duke.z;go(4);assert.ok(Math.abs(duke.z-z)<2&&!s.flag,`${how}: Duke did not wait`);assert.ok(g.actor("duke").say.startsWith("Again?"),how);go(3,()=>({y:1}));assert.ok(duke.z-z>20,how);
  }
});
test("the shore help keeps you dry, leaves the sand to you and gives way when you mean it",()=>{
  // A bike on the sand, a few metres from the water, with a job calling it inland.
  const surf=(room,yaw)=>{const g=new Game(city),c=g.vehicle("first");g.cars=[c];g.actors=[];c.price=0;let x=90;while(shore(x,-200)>room)x+=.25;g.put(c,x,-200,yaw,g.world.floor(x,-200,3));g.enter(c);Object.assign(c,{vx:Math.sin(yaw)*22,vz:Math.cos(yaw)*22});
    return {c,go:(seconds,x)=>{let least=99,turned=0;for(let i=0;i<seconds*60;i++){g.lead={x:c.x-14,z:c.z+20,d:14};const was=c.yaw;g.step(dt,{...idle,y:1,x:x(i/60)});g.events.length=0;const s=shore(c.x,c.z);least=Math.min(least,s);if(s<25)turned+=c.yaw-was}return {least,turned:Math.abs(turned)*57.3}}}};
  for(const [room,yaw] of [[8,0],[14,0],[8,.25],[12,.4]]){const r=surf(room,yaw).go(5,t=>Math.sin(t*5)*.12);assert.ok(r.least>0&&r.turned<yaw*57.3+15,`${room} m, ${yaw}: ${r.least.toFixed(1)} m, turned ${r.turned.toFixed()}`)}
  const o=surf(8,0),wet=Math.min(o.go(1,()=>-1).least,o.go(.6,()=>0).least);assert.ok(wet<0,`still ${wet.toFixed(1)} m ashore`);
});
test("whoever keeps falling off the hill gets the gold car brought down, out of sight",()=>{
  const g=new Game(city),s=new Story(g,1),h=g.hero,c=g.vehicle("gold");s.resume();Object.assign(h,{x:28,z:100,y:1.2});g.step(dt,idle);s.update(dt);const top=c.y;assert.ok(top>30);
  s.time=70;for(let i=0;i<60*4;i++){g.step(dt,idle);s.update(dt);g.events.length=0}assert.equal(c.y,top);for(let i=0;i<60*4;i++){g.step(dt,idle);s.update(dt);g.events.length=0}
  assert.ok(c.y<9&&Math.hypot(c.x-h.x,c.z-h.z)>100&&!g.world.hit(c.x,c.z,1,c.y+.3,1),`${c.x.toFixed()},${c.y.toFixed()},${c.z.toFixed()}`);g.enter(c);s.update(dt);assert.equal(s.step,1);
});
test("losing on the last stretch starts you on the last stretch",()=>{
  const {g,s,h,all,go,gold,duke}=racing(),line=lap(city),total=abreast(line,h).total;g.enter(gold);go(3,()=>({y:1}));
  s.far=total*.9;const p=ahead(line,total-30);Object.assign(duke,{x:p.x,z:p.z,y:5.4,vx:20,vz:0});for(let i=0;i<500&&!all.some(e=>e.what==="retry");i++)go(dt);
  const at=abreast(line,h);assert.equal(h.ride,"gold");assert.ok(at.d<5&&Math.abs(at.s-total*.76)<4,`put down at ${(at.s/total*100).toFixed()}%`);
  go(3);assert.ok(Math.hypot(duke.x-h.x,duke.z-h.z)<34&&Math.hypot(duke.vx,duke.vz)<1,"Duke did not wait");go(2,()=>({y:1}));assert.ok(s.flag&&Math.hypot(h.vx,h.vz)>12);
});
test("hands off the wheel, a car keeps to the road it was shown",()=>{
  const g=new Game(city),s=new Story(g,2),h=g.hero;s.resume();const c=g.vehicle("first"),r=g.world.road(-400,100);c.price=0;g.put(c,r.x,r.z,0,1.2);g.enter(c);let off=0,t=0;
  for(;t<20&&!s.boards.size;t+=dt){g.step(dt,{...idle,y:1});s.update(dt);g.events.length=0;const r=g.world.road(h.x,h.z);off=Math.max(off,Math.hypot(r.x-h.x,r.z-h.z))}
  assert.ok(t<14&&off<10,`${t.toFixed(1)} s, ${off.toFixed(1)} m off the road`);
});
test("on wheels the chase stays in front of you, rams, and never pops up in plain sight",()=>{
  for(const i of [1,2]){let frame=0,rams=0;for(let seed=1;seed<=5;seed++){
    const g=new Game(city),s=new Story(g,i),memo={},h=g.hero,was=new Map();s.resume();for(let k=0;k<seed*20;k++){g.step(dt,idle);g.events.length=0}
    if(i===1)g.enter(g.vehicle("gold"));let t=0,ride=0,seen=0;
    while(s.index===i&&t<120){g.step(dt,pilot(g,s,memo));s.update(dt);g.events.length=0;t+=dt;if(!g.riding||!s.chasers.length)continue;ride+=dt;let any=false;
      for(const c of s.chasers){const x=c.x-h.x,z=c.z-h.z,q=was.get(c.id);any||=Math.hypot(x,z)<35&&x*Math.sin(h.yaw)+z*Math.cos(h.yaw)>-5;if(q&&Math.hypot(q.x-c.x,q.z-c.z)>8)assert.ok(g.flow.unseen(c.x,c.z,c.yaw),`${c.id} popped up ${Math.hypot(x,z).toFixed()} m away`);was.set(c.id,{x:c.x,z:c.z})}
      if(any)seen+=dt}
    frame+=seen/ride/5;rams+=s.pack.rams/5;assert.ok(s.index>i&&t<90&&seen/ride>.35&&s.pack.rams>1,`job ${i} seed ${seed}: ${t.toFixed()} s, in frame ${(seen/ride*100).toFixed()}% of ${ride.toFixed()} s, ${s.pack.rams} rams`);
  }assert.ok(frame>.5&&rams>=3,`job ${i}: in frame ${(frame*100).toFixed()}%, ${rams} rams a run`);console.log(`job ${i}: chased in frame ${(frame*100).toFixed()}% of the time, ${rams} rams a run`)}
});
test("slip off the hill road and you are back on it, facing up",()=>{
  const hill=city.tracks.find(t=>t.way.id==="spiral");
  for(const share of [.35,.6,.85]){
    const g=new Game(city),s=new Story(g,1),h=g.hero;s.resume();const c=g.vehicle("first"),at=along(hill,hill.length*share),side=at.yaw+Math.PI/2;g.put(c,at.x,at.z,at.yaw,at.y);g.enter(c);for(let i=0;i<20;i++){g.step(dt,idle);s.update(dt)}
    const down=k=>g.world.floor(at.x+Math.sin(side)*k*20,at.z+Math.cos(side)*k*20,at.y+4),out=down(1)<down(-1)?1:-1;let back=0;Object.assign(c,{x:at.x+Math.sin(side)*out*14,z:at.z+Math.cos(side)*out*14,vx:Math.sin(side)*out*12,vz:Math.cos(side)*out*12,ground:false});
    for(let t=0;t<8&&!back;t+=dt){g.step(dt,{...idle,y:1});s.update(dt);if(g.events.some(e=>e.kind==="rescue"))back=t;g.events.length=0}
    const n=nearestAlong(hill,h),q=along(hill,n.s);assert.ok(back&&back<6,`${share}: never came back`);assert.ok(n.d<4&&Math.abs(h.y-q.y)<1.5&&n.s<hill.length*share&&n.s>hill.length*share-25&&h.ride,`${share}: ${n.d.toFixed(1)} m off, ${n.s.toFixed()} of ${(hill.length*share).toFixed()}`);assert.ok(Math.cos(c.yaw-q.yaw)>.9,"facing down");
  }
});
test("the wheels you are sent to are on your level and never under water",()=>{
  const g=new Game(city),s=new Story(g,1),h=g.hero,first=g.vehicle("first"),c=g.cars.find(o=>o!==first&&!o.driver&&!o.keep&&!o.price&&specs[o.model].kind==="car");s.resume();s.begin();const p=along(city.tracks.find(t=>t.way.id==="spiral"),300);
  g.cars=[first,c,g.vehicle("gold")];Object.assign(h,{x:p.x,z:p.z,y:p.y,state:"foot"});Object.assign(first,{x:p.x+16,z:p.z,y:p.y-14});Object.assign(c,{x:p.x-60,z:p.z,y:p.y,sunk:0});assert.equal(s.wheels().id,c.id);c.sunk=1;assert.equal(s.wheels().id,"first");
});
test("miss the roof once and the second time he jumps by himself",()=>{
  const g=new Game(city),s=new Story(g,4),h=g.hero,p=city.spots.roof,c=g.vehicle("wings");s.resume();s.begin();s.step=1;s.begin();g.put(c,p.x-200,p.z,Math.PI/2,p.y+30);c.price=0;g.enter(c);Object.assign(c,{vx:45,ground:false});let t=0,up=0;
  for(;t<60&&h.ride;t+=dt){const off=Math.atan2(p.x-h.x,p.z-h.z)-h.yaw;g.step(dt,{...idle,y:1,x:-Math.max(-1,Math.min(1,Math.atan2(Math.sin(off),Math.cos(off))*2))});s.update(dt);g.events.length=0}
  assert.ok(t<60&&h.state==="chute",`still flying after ${t.toFixed()} s`);for(let i=0;i<60*14&&!up;i++){g.step(dt,{...idle,view:Math.atan2(p.x-h.x,p.z-h.z),y:1});s.update(dt);g.events.length=0;if(h.ground&&h.y>p.y-1)up=1}assert.ok(up,`came down at ${h.y.toFixed()} m`);
});
test("the last bend of the race never throws a flat-out driver into the beach huts",()=>{
  const line=lap(city),at=abreast(line,{x:30,z:-478}).s,near=Math.PI*2;
  for(const [name,keys,sprint,look] of [["keys",1,1,26],["thumb",0,0,26],["thumb",0,1,26],["late thumb",0,1,14]])for(const v0 of [62,78,86]){
    const g=new Game(city),s=new Story(g,5),h=g.hero,c=g.vehicle("gold"),lag=[];s.resume();s.begin();s.step=1;s.begin();g.cars=[c,g.vehicle("duke")];g.enter(c);const p=ahead(line,at-420),q=ahead(line,at-410),yaw=Math.atan2(q.x-p.x,q.z-p.z);
    g.put(c,p.x,p.z,yaw,g.world.floor(p.x,p.z,3));c.driver="hero";c.vx=Math.sin(yaw)*v0;c.vz=Math.cos(yaw)*v0;Object.assign(h,{x:c.x,y:c.y,z:c.z});s.flag=s.count=1;s.far=at-420;s.jabs=9;g.vehicle("duke").x=-400;let v=v0,t=0;
    for(;t<14;t+=dt){const me=abreast(line,h);if(me.s>at+170)break;const to=ahead(line,me.s+look+speed(c)*.35),off=(Math.atan2(to.x-h.x,to.z-h.z)-c.yaw)%near,turn=off>Math.PI?off-near:off<-Math.PI?off+near:off;
      lag.push({...idle,y:1,sprint:!!sprint,x:keys?Math.abs(turn)>.07?-Math.sign(turn):0:Math.max(-1,Math.min(1,-turn*1.7))});g.step(dt,lag.length>8?lag.shift():idle);s.update(dt);g.events.length=0;const now=speed(c);assert.ok(h.ride&&(now>v-14||v<45),`${name} at ${v0}: ${v.toFixed()} to ${now.toFixed()} m/s at ${h.x.toFixed()},${h.z.toFixed()}`);v=now}
    assert.ok(t<14,`${name} at ${v0}: never came round`);
  }
});
test("fall off Crown Tower and you stand on it again within seven seconds",()=>{
  const p=city.spots.roof,turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
  for(const side of [0,.8,2.4,4]){const g=new Game(city),s=new Story(g,4),h=g.hero;s.resume();s.begin();s.step=1;s.begin();if(h.ride)g.leave(true);Object.assign(h,{x:p.x,z:p.z,y:p.y,state:"foot",vx:0,vy:0,vz:0});g.actors=g.actors.filter(a=>!s.crew.includes(a));s.crew=s.crew.slice(0,1);
    let t=0;const go=cmd=>{g.step(dt,cmd);s.update(dt);g.events.length=0;t+=dt};while(t<8&&h.y>p.y-6&&!h.ride)go({...idle,view:side,y:1,sprint:true});assert.ok(t<8,"never fell");t=0;let facing=0;
    while(t<7&&!(h.ground&&!h.ride&&h.y>p.y-.5)){const to=s.goal,off=turn(Math.atan2(to.x-h.x,to.z-h.z)-h.yaw);if(h.ride&&!facing)facing=Math.cos(off);go(h.ride?{...idle,y:1,x:Math.max(-1,Math.min(1,-off*2))}:{...idle,view:Math.atan2(to.x-h.x,to.z-h.z),y:1})}
    assert.ok(t<7,`side ${side}: ${h.state} at ${h.x.toFixed()},${h.y.toFixed()},${h.z.toFixed()}`);assert.ok(facing>.9,"faces away from the tower")}
});
test("drop a pin and the steering help follows the pin's road, on a job and after the last one",()=>{
  for(const job of [2,6]){const g=new Game(city),s=new Story(g,job),h=g.hero,c=g.vehicle("gold");c.price=0;if(job<6){s.resume();s.begin()}g.cars=[c];const steer=pin=>{if(h.ride)g.leave(true);g.put(c,-262,350,Math.PI/2,g.world.floor(-262,350,3));g.enter(c);c.vx=40;s.pin=pin;s.path=[];for(let t=0;t<2.6;t+=dt){g.step(dt,{...idle,y:1});s.update(dt);g.events.length=0;if(!pin&&Math.cos(c.yaw-Math.PI/2)<.6)return "turned"}return Math.cos(c.yaw-Math.PI/2)>.9&&c.x>-190?"straight":`${c.x.toFixed()},${c.z.toFixed()} heading ${(c.yaw*57.3).toFixed()}`};
    if(job<6)assert.equal(steer(),"turned","the job's road no longer leaves here");assert.equal(steer({x:100,z:400}),"straight",`job ${job}`);assert.ok(g.lead,"no help");s.pin=undefined;g.step(dt,idle);s.update(dt);if(job===6)assert.ok(!g.lead,"still steers")}
});
test("nobody takes Duke's car during the race",()=>{
  const {h,duke,go}=racing();for(const side of [-1,1]){Object.assign(h,{x:duke.x+side*2.2,z:duke.z,y:1.2,yaw:-side*Math.PI/2,state:"foot"});go(1.5,()=>({y:1,view:-side*Math.PI/2}));assert.notEqual(h.ride,"duke")}
});
test("winning flat out stops you on the deck and sends Duke off the end",()=>{
  for(const z of [-255,-250,-246]){
    const {g,s,h,all,go,gold}=racing();g.enter(gold);s.flag=s.count=1;s.far=abreast(lap(city),h).total*.97;Object.assign(gold,{x:225,z,y:5.4,yaw:Math.PI/2,vx:88,vz:0});Object.assign(g.vehicle("duke"),{x:212,z:-250,y:5.4,yaw:Math.PI/2,vx:60,vz:0});
    go(5,()=>({y:1,sprint:true}));assert.equal(s.step,2,"not won");assert.ok(h.ride==="gold"&&h.x<281&&h.y>4.5,`${h.ride} at ${h.x.toFixed()},${h.y.toFixed()}`);assert.ok(all.some(e=>e.what==="duke"&&e.x>280));go(1,()=>({y:1}));assert.ok(s.done);assert.ok(all.filter(e=>e.t<all.find(o=>o.what==="duke").t).every(e=>e.kind!=="bail"||e.who!=="duke"));
    const x=h.x,y=h.y;let top=0;go(8,()=>{top=Math.max(top,h.y);return {y:1}});assert.ok(s.fete.stand&&h.y>gold.y+1&&h.x>250&&Math.sin(h.yaw)<-.9&&Math.abs(h.x-x)<1.5&&top<y+.4,`${z}: drove on to ${h.x.toFixed()}, hopped to ${top.toFixed(1)}`);
    // Letting go and looking round keep him up there. A new press puts him back at the wheel, facing the town.
    go(1);go(1,i=>({view:i*.05}));assert.ok(s.fete.stand,"a look ends it");go(.05,()=>({y:1}));assert.ok(!s.fete.stand&&h.ride==="gold","a press does not");go(2,()=>({y:1}));assert.ok(h.x<x-20,`${z}: at ${h.x.toFixed()}`);assert.ok(h.x>x+4||h.x<x-4||Math.hypot(h.vx,h.vz)>3,"never lets him drive again");
  }
});
test("the whole town runs to the pier end, leaves the sea in view, and some of it stays",()=>{
  for(const [z,small,total] of [[-250,false,24],[-257,false,24],[-244,false,24],[-250,true,12]]){
    const g=new Game(city,small),s=new Story(g,5),h=g.hero,at=`z ${z} small ${small}`,said=[];s.resume();s.begin();s.step=1;s.begin();const gold=g.vehicle("gold"),go=(seconds,f=()=>{})=>{for(let i=0;i<seconds*60;i++){g.step(dt,{...idle,view:Math.PI/2});s.update(dt);for(const e of g.events)if(e.kind==="say")said.push(e.who);f();g.events.length=0}};g.enter(gold);go(2);
    s.flag=s.count=1;s.far=abreast(lap(city),h).total*.97;Object.assign(gold,{x:200,z,y:5.4,yaw:Math.PI/2,vx:80,vz:0});for(let i=0;i<600&&s.fete.state!=="rush";i++)go(dt);said.length=0;go(7);assert.ok(g.drops.length>5,`${at}: ${g.drops.length} notes`);
    const ring=()=>s.fete.guests.filter(a=>{const d=Math.hypot(a.x-h.x,a.z-h.z);return d>5&&d<15}).length;assert.ok(ring()>=total,`${at}: ${ring()} came`);
    go(30,()=>{for(const a of g.actors)if(a.y>4&&a.x>h.x+1.5&&a.x<284&&Math.abs(a.z-h.z)<3.4)assert.fail(`${at}: ${a.id} ${a.kind} stands in front of the sunrise`)});assert.ok(ring()>=total,`${at}: ${ring()} came`);
    const front=s.fete.guests.filter(a=>a.x<h.x-1);assert.ok(front.length>=total*.8,`${at}: ${front.length} in front`);assert.ok(!front.some(a=>a.x>h.x-14&&Math.abs(a.z-h.z)<1.8),`${at}: somebody in his way`);
    for(const id of ["moxie","skeet","ferro","nana","zip","duke"])assert.ok(said.includes(id),`${at}: ${id} never spoke`);assert.ok(s.done,at);
    const d=g.actor("duke");assert.ok(d.y>.6&&d.y<1&&d.x>287&&d.x<293&&d.wet>0,`${at}: Duke at ${d.x.toFixed()},${d.y.toFixed(1)}`);
    go(12);const left=s.fete.guests.length;assert.ok(left>=5&&left<total,`${at}: ${left} stayed`);Object.assign(gold,{x:28,z:0,y:1.2,vx:0,vz:0});Object.assign(h,{x:28,z:0});go(20);for(const a of [...s.fete.guests,g.actor("moxie")])assert.ok(a.x>245&&a.z<-230&&a.y>5,`${at}: ${a.id} left the party`);
  }
  const g=new Game(city),s=new Story(g,6);for(let i=0;i<300;i++){g.step(dt,idle);s.update(dt)}assert.ok(s.done&&s.fete.guests.length>=8);for(const a of [...s.fete.guests,g.actor("moxie"),g.actor("skeet")])assert.ok(a.x>245&&a.z<-230&&a.y>5,a.id);
});
test("on foot and far away, the second and third jobs point at wheels, and a billboard takes a punch or a shoulder",()=>{
  for(const i of [1,2]){const g=new Game(city),s=new Story(g,i),h=g.hero;s.resume();s.begin();if(i===1)Object.assign(h,{x:104,z:-240,y:1.2});const to=s.goal;assert.ok(to.model&&specs[to.model].kind!=="boat"&&(i===2||to.id!=="gold"),`${i}: ${to.model}`)}
  const g=new Game(city),s=new Story(g,2),h=g.hero;s.resume();s.begin();const b=city.spots.board0;for(let i=0;i<120;i++){Object.assign(h,{x:b.x-3+i*.05,z:b.z+3,y:g.world.floor(b.x,b.z,2),state:"foot",vx:9,vz:0});s.update(dt)}assert.equal(s.boards.size,0);
  h.swing=.3;s.update(dt);assert.ok(s.boards.has(0));const p=city.spots.board1;Object.assign(h,{x:p.x+2,z:p.z,swing:0,vx:0,vz:0});s.update(dt);assert.ok(!s.boards.has(1));h.vx=-8;s.update(dt);assert.ok(s.boards.has(1));
});
test("Skeet calls out as soon as he has been brought back within reach",()=>{
  const g=new Game(city),s=new Story(g,0),h=g.hero;s.begin();s.step=1;s.begin();const c=g.vehicle("first");g.enter(c);const k=g.vehicle("skeet"),far=ahead(chaseLine,900,true),me=ahead(chaseLine,120,true);Object.assign(c,{x:me.x,z:me.z});Object.assign(k,{x:far.x,z:far.z});g.step(dt,idle);
  let at=0;for(let t=0;t<3&&!at;t+=dt){g.step(dt,idle);s.update(dt);for(const e of g.events)if(e.kind==="say"&&e.who==="skeet")at||=t;g.events.length=0}assert.ok(at>0&&at<1,`${at}`);assert.ok(Math.hypot(k.x-h.x,k.z-h.z)<110);
});
test("overboard beside the yacht is never the end of it, and the safe opens while they come for you",()=>{
  for(const [x,z] of [[361,212],[343,205],[360.5,190],[343.5,196]]){
    const g=new Game(city),s=new Story(g,3),h=g.hero;s.resume();s.step=3;s.begin();Object.assign(h,{x,z,y:-1.05,state:"swim"});let t=0;
    for(;t<9&&h.y<2.6;t+=dt){g.step(dt,{...idle,y:1,view:Math.atan2(352-h.x,0)});s.update(dt);g.events.length=0}assert.ok(t<4,`${x},${z}: still at ${h.x.toFixed()},${h.y.toFixed(1)}`);
  }
  const g=new Game(city),s=new Story(g,3),h=g.hero,p=city.spots.safe;s.resume();s.step=3;s.begin();Object.assign(h,{x:p.x,z:p.z-1.6,y:5.8,state:"foot"});let t=0,most=0;for(;t<20&&s.step===3;t+=dt){g.step(dt,idle);s.update(dt);most=Math.max(most,s.crew.filter(a=>a.hp>0).length);g.events.length=0;if(h.state!=="tumble"&&Math.hypot(h.x-p.x,h.z-p.z)>3)Object.assign(h,{x:p.x,z:p.z-1.6,y:5.8,state:"foot"})}
  assert.ok(s.open&&t>5&&t<11,`${t.toFixed(1)} s`);assert.equal(most,3);
});
test("Tiny charges in a straight line and floors himself when you step aside",()=>{
  const g=new Game(city),s=new Story(g,4),h=g.hero,p=city.spots.roof;s.resume();s.step=1;s.begin();Object.assign(h,{x:p.x+8,z:p.z,y:p.y,state:"foot"});for(let i=0;i<30;i++){g.step(dt,idle);s.update(dt)}
  let tiny,floored=0,hit=0;for(let i=0;i<60*20&&!floored;i++){for(const a of s.crew)if(a.name!=="Tiny"){a.hp=0;a.state="down";a.until=g.time+9}tiny=s.crew.find(a=>a.name==="Tiny");const run=tiny&&s.far>0&&g.time>s.far-1.35;
    g.step(dt,{...idle,y:run?1:0,sprint:true,view:tiny?Math.atan2(h.x-tiny.x,h.z-tiny.z)+Math.PI/2:0});s.update(dt);if(run&&tiny.state==="down")floored=g.time;if(h.state==="tumble")hit++;g.events.length=0}
  assert.ok(floored,"never charged");assert.equal(hit,0);assert.equal(tiny.size,1.35);
});
// The street fills up round the job, never on it.
test("newcomers keep out of the opening view and off the painted trail",()=>{
  for(const small of [false,true]){const g=new Game(city,small),s=new Story(g),h=g.hero,was=new Map(g.actors.map(a=>[a,[a.x,a.z]])),x=h.x,z=h.z;let came=0;
    for(let t=0;t<9;t+=dt){g.step(dt,{...idle,y:t>1?1:0,sprint:true,view:h.yaw});s.update(dt);g.events.length=0;const line=g.tick%10===1?s.way():[];
      for(const a of g.actors){const o=was.get(a);if(o&&a.state==="stroll"&&!a.fixed&&Math.hypot(a.x-o[0],a.z-o[1])>12){came++;assert.ok(t>4||Math.hypot(a.x-x,a.z-z)>22,`${a.id} stands ${Math.hypot(a.x-x,a.z-z).toFixed()} m from the start at ${t.toFixed(1)} s`);for(let i=1;i<line.length;i++){const [ax,az]=line[i-1],dx=line[i][0]-ax,dz=line[i][1]-az,k=Math.max(0,Math.min(1,((a.x-ax)*dx+(a.z-az)*dz)/(dx*dx+dz*dz||1)));assert.ok(Math.hypot(ax+dx*k-a.x,az+dz*k-a.z)>1.6,`${a.id} on the trail at ${t.toFixed(1)} s`)}}was.set(a,[a.x,a.z])}}
    assert.ok(came>(small?5:12),`${came} newcomers`)}
});
test("the men in black cars reach you, hit you and can be shaken off or wrecked",()=>{
  const hunted=(i,step,ride,luck=0)=>{const g=new Game(city),s=new Story(g,i),h=g.hero;for(let k=0;k<luck;k++)g.rng();s.resume();s.step=step;if(ride){const c=g.vehicle("gold");g.put(c,28,100,0,1.2);g.enter(c)}s.begin();g.cash=500;let first=0,down=0,t=0;
    if(!ride){for(const k of [3,2]){const b=city.spots["board"+k];Object.assign(h,{x:b.x,z:b.z,y:g.world.floor(b.x,b.z,2),state:"foot",swing:.3});s.update(dt)}const r=g.world.road(h.x,h.z);Object.assign(h,{x:r.x,z:r.z,y:1.2})}
    for(;t<40;t+=dt){g.step(dt,idle);s.update(dt);for(const e of g.events)if(ride?e.kind==="crash"&&Math.hypot(e.x-h.x,e.z-h.z)<5:e.kind==="hit"&&h.state==="tumble"&&Math.hypot(e.x-h.x,e.z-h.z)<1){first||=t;down++}g.events.length=0}
    return {first,down,left:g.cash}};
  const foot=[0,7,14,21,28].map(luck=>hunted(2,0,false,luck));assert.ok(foot.filter(o=>o.first>0&&o.first<14&&o.down<14).length>3,JSON.stringify(foot));
  const car=hunted(1,1,true);assert.ok(car.first>0&&car.first<30,JSON.stringify(car));
});
for(const [i,m] of missions.entries())test(`"${m.id}" can be finished by following the road`,()=>{
  const g=new Game(city),s=new Story(g,i),memo={};s.resume();let t=0,fails=0;
  while(s.index===i&&t<300){g.step(dt,pilot(g,s,memo));s.update(dt);t+=dt;for(const e of g.events)if(e.kind==="fail")fails++;g.events.length=0}
  assert.equal(s.index,i+1,`stopped at step ${s.step} after ${t.toFixed()} s, ${g.hero.state} ${g.hero.ride} at ${g.hero.x.toFixed()},${g.hero.y.toFixed()},${g.hero.z.toFixed()}`);
  console.log(`${m.id}: ${t.toFixed(0)} s, ${fails} retries`);
});
