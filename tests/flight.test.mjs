import test from "node:test";
import assert from "node:assert/strict";
import { plan } from "../city/plan.ts";
import { World } from "../city/world.ts";
import { Game,idle } from "../city/game.ts";
import { axes,body,face,ride,wedged } from "../city/ride.ts";
import { easternmost,north,southern,west } from "../city/land.ts";
import { random,wrap } from "../city/spatial.ts";
import { glide } from "../city/glide.ts";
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
test("pull back and it goes all the way round, wings level",()=>{
  const b=aloft(150,46,1);let top=0,slow=99,over=false;const t=fly(b,8,{pitch:1},b=>{top=Math.max(top,b.y);slow=Math.min(slow,v(b));const up=axes(b)[1][1];over||=up<-.9;return over&&up>.99});
  assert.ok(over&&t<5,`${t.toFixed(1)} s`);assert.ok(top>180&&top<215,`top ${top.toFixed()}`);assert.ok(slow>22);assert.ok(Math.abs(b.roll)<1e-6&&Math.abs(wrap(b.yaw))<1e-6);
});
test("it rolls at once, right round, and stays where it is left",()=>{
  const b=aloft(200,46,.7);const t=fly(b,3,{steer:-1},b=>b.roll>Math.PI/3);assert.ok(t<.45,`${t.toFixed(2)} s to sixty degrees`);
  let round=false;const all=fly(b,4,{steer:-1},b=>{round||=b.roll<-1;return round&&b.roll>=0});assert.ok(round&&all<2);assert.ok(b.y>185);
  const c=aloft(200);c.roll=.6;fly(c,2,{});assert.ok(c.roll>.5&&c.roll<.7,"levelled by itself");assert.ok(c.yaw<-.2,"a banked wing should bring the nose round");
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
    const w=walls[Math.floor(rng()*walls.length)],yaw=rng()*6.28,far=70+rng()*60;let b;for(let i=0;i<40;i++){b=aloft(Math.max(4,w.top*(.2+rng()*.9)),52,1,w.x-Math.sin(yaw)*far+(rng()-.5)*20*i,w.z-Math.cos(yaw)*far);if(wedged(b,world)<.02)break}
    Object.assign(b,{yaw,vx:Math.sin(yaw)*52,vz:Math.cos(yaw)*52,roll:(rng()-.5)*3});let input={...still};if(wedged(b,world)>.02)continue;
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
test("a dive into the sea is a bounce, not an end, and it finds its feet",()=>{
  for(const [pitch,roll] of [[1.3,0],[.7,2.6],[.3,Math.PI],[0,1.5]]){const b=aloft(50,50,.5);Object.assign(b,{pitch,roll,vy:-50*Math.sin(pitch),vz:50*Math.cos(pitch)});let up=0;fly(b,12,{throttle:0},b=>{up=Math.max(up,b.vy)});assert.ok(up<14);assert.ok(b.ground&&Math.abs(b.roll)<.05,`${pitch} ${roll}: ${b.y.toFixed(1)} roll ${b.roll.toFixed(2)}`)}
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
  const town=new Town(city),g=town.game,b=new Bot(town);town.close();g.actors=[];const c=g.vehicle("wings");g.enter(c);
  for(const to of [{x:300,z:404,y:60},{x:71,z:176,y:170},{x:300,z:-300,y:230}]){let near=1e9;for(let i=0;i<60*60&&near>14;i++){b.step(b.fly(to,to.y));assert.equal(g.hero.ride,"wings");near=Math.hypot(c.x-to.x,c.y-to.y,c.z-to.z)}assert.ok(near<=14,`${near.toFixed()} m from ${JSON.stringify(to)}`)}
});
test("a computer's plane glides along its line, climbing and leaning into every bend",()=>{
  const g=new Game(city),c=g.car("vale","plane",0,0,0,"#222",0),line=[[200,3,300],[300,4,100],[260,60,-120],[60,190,-60],[40,230,200]];c.driver="vale";let last,lean=0,k=0;
  for(let t=0;k<1;t+=dt){k=glide(c,line,t,46);assert.ok(t<60);if(last){const d=Math.hypot(c.x-last.x,c.y-last.y,c.z-last.z);assert.ok(d<1.4,`leapt ${d.toFixed(2)} m`);assert.ok(Math.abs(wrap(c.roll-last.roll))<.09,`snapped ${wrap(c.roll-last.roll).toFixed(2)}`);assert.ok(Math.abs(wrap(c.yaw-last.yaw))<.06);if(Math.abs(wrap(c.yaw-last.yaw))>.004)assert.ok(wrap(c.yaw-last.yaw)*c.roll<=.02,"leaned out of the bend")}lean=Math.max(lean,Math.abs(c.roll));last={...c}}
  assert.ok(Math.hypot(c.x-40,c.y-230,c.z-200)<1);assert.ok(lean>.5&&lean<1.5,lean.toFixed(2));const o={...c};glide(c,line,7);glide(o,line,7);assert.deepEqual(c.x,o.x);
  const y=c.y;g.step(dt,idle);assert.equal(c.y,y,"the city moved it");
});
