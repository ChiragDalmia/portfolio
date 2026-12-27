import "../city/later.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { plan } from "../city/plan.ts";
import { World } from "../city/world.ts";
import { Game,idle } from "../city/game.ts";
import { axes,body,face,ride,speed,specs,wedged } from "../city/ride.ts";
import { along,easternmost,north,southern,west } from "../city/land.ts";
import { random,wrap } from "../city/spatial.ts";
import { Town } from "../city/town.ts";
import { Bot } from "./bot.mjs";

const city=plan([]),world=new World(city),dt=1/60,still={go:0,steer:0,boost:false,hop:false,pitch:0},v=b=>Math.hypot(b.vx,b.vy,b.vz);
// Out over the sea at a speed, with nothing in the way.
const aloft=(y,speed=46,throttle=.7,x=350,z=-440)=>{const b=body("plane",x,y,z,0);b.ground=false;b.vz=speed;b.wing={throttle,p:0,q:0,stall:0,low:0,right:0};return b};
// Runs until the check says so, and says how long that took.
const fly=(b,seconds,input,done)=>{for(let t=0;t<seconds;t+=dt){ride(b,world,{...still,...typeof input==="function"?input(b,t):input},dt);if(done?.(b,t))return t+dt}return seconds};

test("an attitude goes into angles and comes back out, straight up and straight down too",()=>{
  const rng=random(3);for(let i=0;i<400;i++){
    const a={yaw:rng()*6.2-3.1,pitch:i%4?(rng()-.5)*3.1:(i%8?1:-1)*Math.PI/2,roll:rng()*6.2-3.1},b={...a};face(b,axes(a));
    axes(a).flat().forEach((n,k)=>assert.ok(Math.abs(n-axes(b).flat()[k])<1e-6,JSON.stringify([a,b])));
  }
});
// Pulling with all his might climbs. Only somebody who dives for the speed first goes over the top, and only once.
test("a full pull is a steady climb from the water, from level and at any throttle that carries it, and a loop has to be earned",()=>{
  for(const [name,b,power] of [["the water",body("plane",350,0,-440,0),1],["level",aloft(25,46,1),0],["slow",aloft(25,34,.5),0]]){
    let low=9,deep=0,down=0,high=b.y;fly(b,20,(b,t)=>({power,pitch:name==="the water"&&t<1.6?0:1}),(b,t)=>{low=Math.min(low,axes(b)[1][1]);deep=Math.max(deep,b.wing.stall);high=Math.max(high,b.y);if(t>4)down=Math.max(down,high-b.y)});
    assert.ok(low>.5,name+" went over");assert.ok(deep<.5,name+" stalled "+deep.toFixed(2));assert.ok(down<2,`${name} sank ${down.toFixed()} m`);if(power||name==="level")assert.ok(b.y>180,`${name} is only at ${b.y.toFixed()} m`);
  }
  const b=aloft(260,46,1);fly(b,9,{pitch:-.6},b=>b.pitch>.75&&v(b)>62);let round=0,up=true,slow=99;fly(b,16,{pitch:1},b=>{const u=axes(b)[1][1];if(u<-.9)up=false;if(!up&&u>.95){up=true;round++}slow=Math.min(slow,v(b))});
  assert.equal(round,1);assert.ok(slow>20&&b.vy>0,`${slow.toFixed()} m/s`);assert.ok(Math.abs(b.roll)<.01);
});
test("a beginner with one thumb takes off, turns for home and lands",()=>{
  // Glass only knows full up, full down, full left and full right, and he is never exact.
  const b=body("plane",330,0,-140,0);let hit=0;const go=(s,y,x,done)=>fly(b,s,(_,t)=>({go:y,pitch:-y,steer:t%.6<.45?x:0}),b=>{hit=Math.max(hit,b.crash);return done?.(b)});
  fly(b,12,b=>v(b)<30&&b.ground?{go:1}:{go:0,power:1,pitch:1},b=>b.y>45);assert.ok(b.y>45,`only ${b.y.toFixed()} m up`);
  let low=99;go(14,0,.7,b=>{low=Math.min(low,b.y);return Math.abs(wrap(b.yaw))>2.9});assert.ok(Math.abs(wrap(b.yaw))>2.9,"never came round");assert.ok(low>25,`sank to ${low.toFixed()} m in the turn`);
  // Then on until there is only sea ahead, and down.
  fly(b,3,b=>({steer:b.roll>.05?.5:b.roll<-.05?-.5:0}));fly(b,60,b=>({power:-1,pitch:b.y<9?(b.vy<-2?.5:0):b.pitch<.2?-.4:0}),b=>{hit=Math.max(hit,b.crash);return b.ground&&v(b)<2});assert.ok(b.ground&&b.y<.5&&!b.wing.dead&&hit<.2,`y ${b.y.toFixed(1)} hit ${hit.toFixed(2)}`);
});
test("a tower ends the flight: the engine dies, it drops, he is thrown clear and gets up",()=>{
  const tall=city.blocks.filter(b=>b.kind==="wall"&&b.top>45&&b.w>14).slice(0,6);assert.ok(tall.length>3);
  for(const w of tall){
    const g=new Game(city),h=g.hero;g.actors=[];g.cars=[];let c;for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){const x=w.x-Math.sin(yaw)*75,z=w.z-Math.cos(yaw)*75;c=g.car("test","plane",x,z,yaw,"#fff",w.top*.6);let clear=true;for(let d=0;d<75-Math.max(w.w,w.d)/2-9;d+=4)if(world.hit(x+Math.sin(yaw)*d,z+Math.cos(yaw)*d,5,w.top*.6-2,5,0))clear=false;if(clear)break;g.cars=[];c=undefined}
    if(!c)continue;g.enter(c);h.board=undefined;Object.assign(c,{ground:false,vx:Math.sin(c.yaw)*52,vz:Math.cos(c.yaw)*52,wing:{throttle:.8,p:0,q:0,stall:0,low:0,right:0}});let out=0,up=0,crash=0;
    for(let i=0;i<60*14;i++){g.events.length=0;g.step(dt,idle);for(const e of g.events)if(e.kind==="crash"||e.kind==="blast")crash=Math.max(crash,e.force);if(!h.ride&&!out)out=i/60;if(out&&!up&&h.state==="foot"&&h.ground)up=i/60}
    assert.ok(out&&out<3,"he is still in it");assert.ok(c.wing.dead&&c.harm>.8&&crash>.5,`harm ${c.harm}`);assert.ok(c.ground&&speed(c)<1,`hangs at ${c.y.toFixed()}`);assert.ok(up-out>1.8&&up-out<9||h.state==="swim",`up after ${(up-out).toFixed(1)} s, ${h.state}`);
    assert.notEqual(g.beside(),c,"he can get back into a wreck");
  }
});
test("floats are no wheels: on a street it slides to a stop and stays, and the runway and the bay still let it go",()=>{
  const t=city.tracks.find(t=>t.way.id==="strip"),p=along(t,300),b=body("plane",p.x,world.floor(p.x,p.z,3),p.z,p.yaw);b.vx=Math.sin(p.yaw)*26;b.vz=Math.cos(p.yaw)*26;fly(b,3,{go:1,power:1});assert.ok(Math.hypot(b.x-p.x,b.z-p.z)<24,`slid ${Math.hypot(b.x-p.x,b.z-p.z).toFixed()} m`);
  let top=0;fly(b,15,{go:1,power:1},b=>{top=Math.max(top,v(b))});assert.ok(top<4&&b.ground,`taxis at ${top.toFixed()} m/s`);
});
test("it rolls at once, right round, and stays where it is left",()=>{
  const b=aloft(200,46,.7);const t=fly(b,3,{steer:-1},b=>b.roll>Math.PI/3);assert.ok(t<.45,`${t.toFixed(2)} s to sixty degrees`);
  let round=false;const all=fly(b,4,{steer:-1},b=>{round||=b.roll<-1;return round&&b.roll>=0});assert.ok(round&&all<2);assert.ok(b.y>185);
  const c=aloft(200);c.roll=.6;fly(c,2,{});assert.ok(c.roll>.5&&c.roll<.7,"levelled by itself");assert.ok(c.yaw<-.2,"a banked wing should bring the nose round");
});
test("with nobody at the stick a steep bank settles into a wide turn and it stays up",()=>{
  const b=aloft(70,46,.8);b.roll=1.3;fly(b,3,{});assert.ok(b.roll<.95&&b.roll>.6,`${b.roll} after three seconds`);fly(b,12,{});assert.ok(b.y>40&&!b.wing.dead,`${b.y} m`);
});
test("bank and pull turns tight, and the turn costs speed",()=>{
  const b=aloft(200,46,.5);b.roll=1.3;const x=[];const t=fly(b,6,{pitch:1},b=>{x.push(b.x);return Math.abs(b.yaw)>3});
  assert.ok(t<2.4,`half a turn in ${t.toFixed(2)} s`);assert.ok(Math.max(...x)-Math.min(...x)<70);assert.ok(v(b)<42);
});
test("knife edge holds its height on the rudder",()=>{
  const b=aloft(120,56,1);b.roll=-Math.PI/2;let low=999,high=0;fly(b,5,b=>({yaw:b.vy<0?1:0,steer:b.roll+Math.PI/2}),b=>{low=Math.min(low,b.y);high=Math.max(high,b.y)});
  assert.ok(low>112&&high<140,`${low.toFixed()} to ${high.toFixed()}`);assert.ok(Math.abs(axes(b)[1][1])<.2);
});
test("too slow and it mushes, drops its nose and flies again",()=>{
  const b=aloft(200,30,0);b.pitch=-1.1;b.vy=26;b.vz=14;let deep=0;fly(b,4,{},b=>{deep=Math.max(deep,b.wing.stall)});assert.ok(deep>.8,"never stalled");assert.ok(b.pitch>.5,"the nose should fall");
  fly(b,3,{});const y=b.y;fly(b,3,b=>({pitch:b.pitch>-.1?1:0,power:1}));assert.ok(b.wing.stall<.2&&b.vy>-3&&y-b.y<60,`${v(b).toFixed()} m/s, ${b.vy.toFixed()} down`);
});
test("a climb it cannot pay for shakes, lets go and drops the nose, and full power flies it out again",()=>{
  const b=aloft(200,46,0);let shook=99,top=0;const t=fly(b,20,{pitch:1,throttle:0},(b,t)=>{if(b.wing.warn>.5)shook=Math.min(shook,t);top=Math.max(top,b.y);return b.wing.stall>.5});assert.ok(t<8&&shook<t-.4,`stalls after ${t.toFixed(1)} s, shakes after ${shook.toFixed(1)}`);
  let low=9;fly(b,2,{pitch:1,throttle:0},b=>{low=Math.min(low,-b.pitch)});assert.ok(low<-.35,"the nose stays up");
  fly(b,2.5,{throttle:1});fly(b,3,b=>({throttle:1,pitch:-b.pitch<.05?.6:0}));assert.ok(v(b)>40&&b.vy>-1&&b.y>130,`${v(b).toFixed()} m/s at ${b.y.toFixed()} m, ${b.vy.toFixed()} up`);
});
test("a plane that comes down on its back, or that nobody flies any more, is done for",()=>{
  for(const [x,z] of [[610,-560],[352,-80],[60,-330]])for(const roll of [Math.PI,1.5]){const b=aloft(world.floor(x,z,40)+12,40,0,x,z);b.roll=roll;fly(b,12,{throttle:0},b=>b.wing.dead);assert.ok(b.wing.dead,`${x},${z} ${roll}`)}
  for(const [x,z,y,yaw] of [[350,-440,60,0],[0,0,90,1],[350,-440,25,0]]){const g=new Game(city),h=g.hero;g.actors=[];const c=g.car("test","plane",x,z,yaw,"#fff",y);g.enter(c);h.board=undefined;Object.assign(c,{ground:false,vx:Math.sin(yaw)*45,vz:Math.cos(yaw)*45,wing:{throttle:.7,p:0,q:0,stall:0,low:0,right:0}});g.step(dt,{...idle,view:0});g.step(dt,{...idle,jump:true});let t=0;for(;t<20&&!c.wing?.dead;t+=dt)g.step(dt,idle);assert.ok(t<9,"it flies home without him");assert.ok(Math.hypot(c.x-h.x,c.z-h.z)>12)}
});
test("height and speed are traded, and thin air ends the climb gently",()=>{
  const b=aloft(200,40,.3);b.pitch=.6;b.vy=-22;b.vz=33;fly(b,3,{});assert.ok(v(b)>50);const c=aloft(480,60,1,200,0);let top=0,last=c.vy,jolt=0;
  fly(c,40,c=>({pitch:-c.pitch<.7?.6:0}),c=>{top=Math.max(top,c.y);jolt=Math.max(jolt,Math.abs(c.vy-last)/dt);last=c.vy});assert.ok(top>560&&top<680,`top ${top.toFixed()}`);assert.ok(jolt<90);
});
test("it is off the runway long before the end, and off the water",()=>{
  const b=body("plane",478,world.floor(478,-104,9),-104,0);fly(b,9,(b,t)=>({power:1,pitch:t>1.6&&b.pitch>-.3?.5:0}),b=>b.y>12);assert.ok(b.z<20&&b.y>12,`z ${b.z.toFixed()} y ${b.y.toFixed()}`);
  // With no hand on the stick it still leaves by itself before the sand.
  const c=body("plane",478,world.floor(478,-104,9),-104,0);fly(c,20,{go:1},c=>c.y>world.floor(c.x,c.z,c.y)+.3);assert.ok(c.z<64,`z ${c.z.toFixed()}`);
  const s=body("plane",350,0,-440,0);fly(s,9,(b,t)=>({power:1,pitch:t>1.6&&b.pitch>-.3?.5:0}),b=>b.y>12);assert.ok(s.y>12);
});
test("one thumb that slides up, down and up again flies the whole way, and a second key does not take the throttle away",()=>{
  // Glass sends one number for both: up is the throttle on the ground and nose down in the air.
  const thumb=y=>({go:y,pitch:-y}),roll=()=>{const b=body("plane",478,world.floor(478,-104,9),-104,0);fly(b,20,thumb(1),b=>v(b)>27);return b},high=b=>b.y>world.floor(b.x,b.z,b.y)+18;
  const b=roll();fly(b,.2,(b,t)=>thumb(1-t*10));fly(b,6,thumb(-1),high);assert.ok(high(b)&&b.pitch<-.2,"never climbed");fly(b,.2,(b,t)=>thumb(t*10-1));const t=fly(b,4,thumb(1),b=>b.pitch>.1);assert.ok(t<3,"the nose stays "+(-b.pitch*57).toFixed()+" degrees up");
  // Both keys down are no throttle either way, and he still has the first one down when he lets go of the second.
  const k=roll();fly(k,3,{go:0,pitch:1},k=>k.pitch<-.25&&!k.ground);assert.ok(!k.ground);fly(k,2,thumb(1),k=>{assert.ok(k.pitch<.02,"sent back into the ground");return false});fly(k,.1,{});fly(k,4,thumb(1),k=>k.pitch>.1);assert.ok(k.pitch>.1);
});
test("it lands on the sea and on the runway and stops",()=>{
  const b=aloft(20,36,0);let hit=0;fly(b,40,b=>({pitch:b.y<5&&v(b)>12?.16:0,power:-1}),b=>{hit=Math.max(hit,b.crash);return b.ground&&v(b)<1});assert.ok(b.ground&&b.y===0&&hit===0,`${b.y} ${hit}`);assert.ok(Math.abs(b.roll)<.05&&Math.abs(b.pitch)<.1);
  const r=aloft(24,34,0,478,-420);fly(r,40,r=>({pitch:Math.max(-.6,Math.min(.6,(-(r.y-3.4)*.24-1-r.vy)*.12+(r.z>-150?.05:0))),power:r.z<-130?+(v(r)<30):-1}),r=>r.ground&&v(r)<1);assert.ok(r.ground&&r.z>-125&&r.z<64&&r.y>3,`z ${r.z.toFixed()} y ${r.y.toFixed()}`);
});
test("twenty seconds at three metres over the waves takes only small hands",()=>{
  const b=aloft(3,46,.6,610,-560);let low=9,high=0,most=0;fly(b,20,(b,t)=>{const pitch=Math.max(-.12,Math.min(.12,(3-b.y)*.06-b.vy*.05+b.pitch*.5)),steer=Math.max(-.12,Math.min(.12,(b.roll-Math.sin(t)*.15)*.8));most=Math.max(most,Math.abs(pitch),Math.abs(steer));return {pitch,steer}},b=>{low=Math.min(low,b.y);high=Math.max(high,b.y)});
  assert.ok(low>1.2&&high<6,`${low.toFixed(1)} to ${high.toFixed(1)}`);assert.ok(v(b)>35);assert.ok(most<=.12);
});
test("from the sea to three hundred metres in under twenty seconds",()=>{
  const b=body("plane",350,0,-440,0);const t=fly(b,40,(b,t)=>({power:1,pitch:t>1.6?-b.pitch<.62?.5:-b.pitch>.7?-.2:0:0}),b=>b.y>300);assert.ok(t<20,`${t.toFixed(1)} s`);
});
test("flown blind into the whole city it never gets inside anything, and bounces softly",()=>{
  const rng=random(21),walls=city.blocks.filter(b=>b.kind==="wall"&&b.top>12);let worst=0,hits=0;
  for(let run=0;run<70;run++){
    const w=walls[Math.floor(rng()*walls.length)],yaw=rng()*6.28,far=70+rng()*60;let b;for(let i=0;i<40;i++){b=aloft(Math.max(4,w.top*(.2+rng()*.9)),52,1,w.x-Math.sin(yaw)*far+(rng()-.5)*20*i,w.z-Math.cos(yaw)*far);if(wedged(b,world)<.02&&b.y>world.land(b.x,b.z))break}
    if(b.y<=world.land(b.x,b.z))continue;Object.assign(b,{yaw,vx:Math.sin(yaw)*52,vz:Math.cos(yaw)*52,roll:(rng()-.5)*3});let input={...still};if(wedged(b,world)>.02)continue;
    for(let i=0;i<60*12;i++){
      if(i>70&&i%30===0)input={...still,go:rng()*2-1,pitch:rng()*2-1,steer:rng()*2-1,yaw:rng()*2-1,power:rng()*2-1};
      const o={x:b.x,y:b.y,z:b.z,v:v(b)};ride(b,world,input,dt);hits+=+(b.crash>.05);const at=`run ${run} step ${i} at ${b.x.toFixed()},${b.y.toFixed(1)},${b.z.toFixed()}`;worst=Math.max(worst,wedged(b,world));
      assert.ok(Number.isFinite(b.x+b.y+b.z+b.yaw+b.pitch+b.roll+b.vx+b.vy+b.vz),"not a number: "+at);assert.ok(wedged(b,world)<.3,`${wedged(b,world).toFixed(2)} m inside: ${at}`);
      assert.ok(i<3||Math.hypot(b.x-o.x,b.y-o.y,b.z-o.z)<Math.max(o.v,v(b))*dt*1.5+.8,"jumped: "+at);assert.ok(b.y>=Math.max(-.3,world.land(b.x,b.z)-.3),"under the ground: "+at);assert.ok(v(b)<120&&b.y<700,"launched: "+at);
      assert.ok(b.x>west&&b.x<easternmost&&b.z>north&&b.z<southern,"off the map: "+at);
    }
  }
  assert.ok(hits>40,`only ${hits} knocks`);
});
test("straight into the sea breaks a wing off and sinks the plane, and anything flat and the right way up is a bounce",()=>{
    const n=aloft(50,50,.5);Object.assign(n,{pitch:1.3,vy:-48,vz:13});fly(n,12,{throttle:0});assert.ok(n.wing.dead&&n.wing.lost&&n.dents.length>1&&n.sunk&&n.y<-2,`${n.y.toFixed(1)}`);
  for(const [pitch,roll] of [[.3,0],[.1,.5],[.35,-.3]]){const b=aloft(50,50,.5,610,-560);Object.assign(b,{pitch,roll,vy:-50*Math.sin(pitch),vz:50*Math.cos(pitch)});let up=0;fly(b,12,{throttle:0},b=>{up=Math.max(up,b.vy)});assert.ok(up<14);assert.ok(b.ground&&Math.abs(b.roll)<.05,`${pitch} ${roll}: ${b.y.toFixed(1)} roll ${b.roll.toFixed(2)}`)}
});
test("the same hands always fly the same flight",()=>{
  const run=()=>{const b=aloft(90),rng=random(8);let input=still;for(let i=0;i<60*40;i++){if(i%17===0)input={...still,pitch:rng()*2-1,steer:rng()*2-1,yaw:rng()*2-1,power:rng()*2-1};ride(b,world,input,dt)}return b};assert.deepEqual(run(),run());
});
test("whoever jumps out, however it is flying, can land on a roof forty metres wide",()=>{
  const p=city.spots.roof;
  for(const [pitch,roll] of [[0,0],[-1.4,0],[.9,2],[0,Math.PI]]){
    const g=new Game(city),h=g.hero;g.actors=[];const c=g.car("test","plane",p.x+90,p.z-70,-.9,"#fff",p.y+75);g.enter(c);Object.assign(c,{ground:false,pitch,roll,vx:-20,vz:14,vy:-pitch*20});const step=(o={})=>{g.events.length=0;g.step(dt,{...idle,...o})};
    step();step({jump:true});assert.equal(h.ride,"");for(let i=0;i<60&&h.state!=="chute";i++)step({jump:i%12===6});assert.equal(h.state,"chute",`from ${pitch},${roll}`);
    for(let i=0;i<60*30&&!h.ground;i++){const d=Math.hypot(p.x-h.x,p.z-h.z);step({view:Math.atan2(p.x-h.x,p.z-h.z),y:d>5?1:0})}
    assert.ok(Math.abs(h.y-p.y)<2&&Math.hypot(h.x-p.x,h.z-p.z)<20,`landed at ${h.x.toFixed()},${h.y.toFixed()},${h.z.toFixed()}`);
  }
});
test("a bot takes the seaplane off the bay and finds places in the sky with the same controls",()=>{
  const town=new Town(city),g=town.game,b=new Bot(town);const c=g.vehicle("wings");g.enter(c);
  for(const to of [{x:300,z:404,y:60},{x:71,z:176,y:170},{x:300,z:-300,y:230}]){let near=1e9;for(let i=0;i<60*60&&near>14;i++){b.step(b.fly(to,to.y));assert.equal(g.hero.ride,"wings");near=Math.hypot(c.x-to.x,c.y-to.y,c.z-to.z)}assert.ok(near<=14,`${near.toFixed()} m from ${JSON.stringify(to)}`)}
});
test("at the edge of the map a wind holds the plane back and never turns it",()=>{
  for(const yaw of [Math.PI/2,-Math.PI/2,0,Math.PI,.8,2.4]){
    const x0=60+Math.sign(Math.round(Math.sin(yaw)*9))*380,z0=Math.sign(Math.round(Math.cos(yaw)*9))*420,b=aloft(120,55,1,x0,z0);Object.assign(b,{yaw,vx:Math.sin(yaw)*55,vz:Math.cos(yaw)*55});let out=-1e9,turn=0,jump=0;
    for(let i=0;i<60*40;i++){const x=b.x,z=b.z;ride(b,world,{...still,power:1},dt);turn=Math.max(turn,Math.abs(b.yaw-yaw));out=Math.max(out,Math.abs(b.x-60)-560,Math.abs(b.z)-600);jump=Math.max(jump,Math.hypot(b.x-x,b.z-z))}
    assert.ok(turn<.02,`it was turned by ${turn.toFixed(2)} from ${yaw}`);assert.ok(out<0,`${out.toFixed()} m past the edge from ${yaw}`);assert.ok(jump<1.6&&!b.wing.dead);
    // The way back is always open, and the wind helps.
    b.yaw+=Math.PI;b.vx*=-1;b.vz*=-1;const from=Math.hypot(b.x-60,b.z);for(let i=0;i<120;i++)ride(b,world,{...still,power:1},dt);assert.ok(from-Math.hypot(b.x-60,b.z)>90);
  }
});
test("a wing does not go through a bus",()=>{
  const g=new Game(plan([]));g.cars=[];g.actors=[];const c=g.car("t1","plane",478,-90,0,"#fff"),bus=g.car("t2","bus",482.6,-60,0,"#fff");c.keep=bus.keep=true;g.enter(c);g.hero.board=undefined;let least=9;
  for(let i=0;i<60*4;i++){g.step(1/60,{...idle,y:1});const f=(p,q)=>{const x=c.x+Math.cos(c.yaw)*p-bus.x-Math.sin(bus.yaw)*q,z=c.z-Math.sin(c.yaw)*p-bus.z-Math.cos(bus.yaw)*q;return Math.hypot(x,z)};if(c.y<4.4)for(const p of [-4.2,-2.6,2.6,4.2])for(const q of specs.bus.spots)least=Math.min(least,f(p,q))}
  assert.ok(least<4,"it never got there");assert.ok(least>1,`the wing was ${least.toFixed(2)} m from the middle of the bus`);
});
