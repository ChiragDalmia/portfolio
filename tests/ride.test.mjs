import test from "node:test";
import assert from "node:assert/strict";
import { works } from "../city/guide.ts";
import { plan } from "../city/plan.ts";
import { World } from "../city/world.ts";
import { body,dent,ride,specs,speed } from "../city/ride.ts";
import { shore } from "../city/land.ts";
import { random } from "../city/spatial.ts";

const city=plan([]),world=new World(city),huts=new World(plan(works)),dt=1/60;
const inside=b=>{const s=specs[b.model];return Math.max(0,...s.spots.map(k=>world.hit(b.x+Math.sin(b.yaw)*k,b.z+Math.cos(b.yaw)*k,s.r,b.y,s.tall,.75)?.depth??0))};

test("no building stands on a road",()=>{
  for(const t of city.tracks)if(t.way.kind!=="bridge")for(let i=0;i<t.n;i++){
    const h=world.hit(t.x[i],t.z[i],t.way.width/2-.6,world.land(t.x[i],t.z[i]),2);
    assert.ok(!h||h.block.kind!=="wall",`${t.way.id} is blocked at ${t.x[i].toFixed()},${t.z[i].toFixed()}`);
  }
});
test("the fastest car runs the length of the city in under a minute",()=>{
  const b=body("gold",28,1.2,-490,0);let time=0;
  while(b.z<476&&time<60){ride(b,world,{go:1,steer:0,boost:true,hop:false},dt);time+=dt}
  assert.ok(time<60,`took ${time.toFixed(1)} s`);
});
test("nothing passes through a wall at any speed or angle",()=>{
  const wall={kind:"wall",x:0,z:0,w:.8,d:80,yaw:.3,base:-5,top:30,rise:0},w=new World({heights:city.heights.map(()=>1),blocks:[wall]});
  for(const model of ["racer","moto","bmx","bus"])for(let a=-1.3;a<=1.3;a+=.13){
    const yaw=wall.yaw+Math.PI/2+a,b=body(model,-Math.sin(yaw)*18,1,-Math.cos(yaw)*18,yaw);
    b.vx=Math.sin(yaw)*110;b.vz=Math.cos(yaw)*110;
    const side=()=>(b.x*Math.cos(wall.yaw)-b.z*Math.sin(wall.yaw));
    for(let i=0;i<40;i++){ride(b,w,{go:1,steer:0,boost:true,hop:false},dt);if(Math.abs(b.x*Math.sin(wall.yaw)+b.z*Math.cos(wall.yaw))<36)assert.ok(side()<0,`${model} at ${a.toFixed(2)}`)}
  }
});
test("a reckless driver never ends up inside something or stuck",()=>{
  const rng=random(77);
  for(const model of Object.keys(specs).filter(m=>["car","bike"].includes(specs[m].kind)))for(let run=0;run<6;run++){
    const t=city.tracks[Math.floor(rng()*6)],i=Math.floor(rng()*t.n),b=body(model,t.x[i],world.floor(t.x[i],t.z[i],t.y[i]+1),t.z[i],t.yaw[i]);
    let steer=0,still=0,go=1;
    for(let k=0;k<60*25;k++){
      if(k%40===0)steer=rng()<.4?0:rng()*2-1;
      if(speed(b)<1)still++;else if(speed(b)>4)still=0;
      go=still>20?-1:1;if(still>90){steer=rng()*2-1;still=21}
      const x=b.x,z=b.z;ride(b,world,{go,steer,boost:rng()<.5,hop:rng()<.1},dt);if(b.sunk)break;
      assert.ok(b.rescued||Math.hypot(b.x-x,b.z-z)<3.2,`${model} jumped ${Math.hypot(b.x-x,b.z-z).toFixed(1)} m at ${x.toFixed()},${z.toFixed()}`);
      assert.ok(inside(b)<.35,`${model} sank ${inside(b).toFixed(2)} m at ${b.x.toFixed()},${b.z.toFixed()}`);
    }
    if(b.sunk)continue;const from={x:b.x,z:b.z};let far=0;
    for(const [g,s] of [[1,0],[-1,1],[1,-1],[-1,0],[1,1]])for(let k=0;k<170;k++){ride(b,world,{go:g,steer:s,boost:false,hop:false},dt);far=Math.max(far,b.sunk?9:Math.hypot(b.x-from.x,b.z-from.z))}
    assert.ok(far>3,`${model} is stuck at ${b.x.toFixed()},${b.z.toFixed()}`);
  }
});
test("the open drawbridge can be jumped, and a slow car falls short",()=>{
  const cross=(model,boost,start)=>{const b=body(model,start,world.floor(start,-30,20),-30,Math.PI/2);for(let i=0;i<60*20&&b.x<300;i++){ride(b,world,{go:1,steer:0,boost,hop:false},dt);if(b.y<1&&b.x>200&&b.x<290)return false}return b.x>=300};
  assert.ok(cross("comet",true,40));assert.ok(!cross("cart",false,200));
});
test("a plane takes off, climbs and lands, and a boat stays afloat",()=>{
  const p=body("plane",478,world.floor(478,-110,9),-110,0);
  for(let i=0;i<60*8;i++)ride(p,world,{go:1,steer:i<60?.2:0,pitch:i>120&&p.pitch>-.6?.6:0,boost:false,hop:false},dt);
  assert.ok(p.y>40,`climbed to ${p.y.toFixed()}`);
  const b=body("launch",200,0,-200,.4);for(let i=0;i<60*40;i++)ride(b,world,{go:1,steer:Math.sin(i/90),boost:true,hop:false},dt);
  assert.ok(world.water(b.x,b.z)&&b.y>=0&&b.y<8);
});
test("metal gives where it was hit, deeper for a harder hit, and never without end",()=>{
  const soft=body("sedan",0,0,0,0),hard=body("sedan",0,0,0,0);dent(soft,0,1,9);dent(hard,0,1,34);
  assert.ok(soft.dents[0][2]>1.5&&hard.dents[0][2]>1.5,"a front hit is in front");assert.ok(hard.dents[0][3]>soft.dents[0][3]*2);assert.ok(hard.dents.length>1,"a hard one folds the panels beside it");
  // Turned round, the same wall is on the other side of the car. The driver sits on the left, at plus x.
  const side=body("sedan",0,0,0,Math.PI/2);dent(side,0,1,25);assert.ok(side.dents[0][0]<-.6&&Math.abs(side.dents[0][2])<1,JSON.stringify(side.dents));
  const nudge=body("sedan",0,0,0,0);dent(nudge,0,1,3);assert.equal(nudge.dents,undefined);const boat=body("launch",0,0,0,0);dent(boat,0,1,30);assert.ok(boat.dents.length);const bike=body("moto",0,0,0,0);dent(bike,0,1,30);assert.equal(bike.dents,undefined);
  const rng=random(3),all=body("coupe",0,0,0,0);for(let i=0;i<200;i++){const a=rng()*6.283;dent(all,Math.sin(a),Math.cos(a),5+rng()*60)}
  assert.ok(all.dents.length<=6&&all.dents.every(d=>d.every(Number.isFinite)&&d[3]<=.55));
});
test("a nose held against a wall stays there until he steers, and then scrapes round and drives on",()=>{
  // The hut at the foot of Flamingo Drive, which stands square across the way.
  for(const model of ["coupe","taxi","van","bus"])for(const steer of [0,1,-1]){
    const z=-306,b=body(model,30,huts.floor(30,z,3),z,Math.PI/2+.05);b.vx=16;let out=0,most=0,met=0;
    for(let i=0;i<60*4;i++){ride(b,huts,{go:1,steer:steer&&b.touch?steer:0,boost:false,hop:false},dt);if(!out&&b.touch){out=i;met=b.yaw}if(out&&i-out>30)most=Math.max(most,speed(b))}
    assert.ok(out,model+" never reached the hut");if(!steer){assert.ok(Math.abs(b.yaw-met)<.2,`${model} turned itself by ${(b.yaw-met).toFixed(2)}`);continue}assert.ok(most>5,`${model} steering ${steer} still stands at ${b.x.toFixed(1)},${b.z.toFixed(1)}`);
  }
});
test("a hit with the nose leaves the tail whole, at the hut and at any speed",()=>{
  for(const model of ["comet","coupe","gold"]){
    const b=body(model,24,huts.floor(24,-303,3),-303,Math.PI/2);b.vx=36;for(let i=0;i<90&&!b.dents;i++)ride(b,huts,{go:1,steer:0,boost:false,hop:false},dt);
    assert.ok(b.dents?.length>1,model+" missed the hut");assert.ok(b.dents.every(d=>d[2]>1),model+" "+JSON.stringify(b.dents));
  }
  for(const hard of [9,20,34,60]){const b=body("sedan",0,0,0,0);dent(b,0,1,hard);assert.ok(b.dents.every(d=>d[2]>1.5));const t=body("sedan",0,0,0,0);dent(t,0,-1,hard);assert.ok(t.dents.every(d=>d[2]<-1.5))}
});
// A keel is no wheel.
test("a boat that meets the beach at full speed rides up the sand, slides to a stop, leans on its keel and backs off again",()=>{
  const w=world,dt=1/60,still={go:0,steer:0,boost:false,hop:false};let beaches=0;
  for(const model of ["launch","jetski"])for(let z=-560;z<560;z+=37){
    let x=620;while(x>40&&shore(x,z)<-3)x-=1;const from=x+130;if(from>640||shore(from,z)>-3||w.hit(x+6,z,3,0,3,.2)||w.floor(x-9,z,3)>1.4)continue;
    const b=body(model,from,0,z,-Math.PI/2);for(let i=0;i<60*9&&b.x>x+30;i++)ride(b,w,{...still,go:1,boost:true},dt);if(Math.abs(b.z-z)>4||b.x>x+31)continue;
    let far=-99,crash=0;for(let i=0,rest=0;i<60*30&&rest<90;i++){ride(b,w,{...still,go:1,boost:true},dt);rest=Math.hypot(b.vx,b.vz)<.1?rest+1:0;far=Math.max(far,shore(b.x,b.z));crash=Math.max(crash,b.crash)}
    if(shore(b.x,b.z)<-1.2)continue;beaches++;const at=`${model} at ${z}`;
    assert.ok(far>2&&far<22||far<0,`${at} ran ${far.toFixed(1)} m up the sand`);assert.ok(Math.hypot(b.vx,b.vz)<.1,at+" still creeps");assert.ok(crash>.3,at+" is not felt");if(shore(b.x,b.z)>0)assert.ok(Math.abs(b.roll)>.1,at+" sits upright");assert.ok(b.y<3,at+" was thrown up");
    for(let i=0;i<60*9;i++)ride(b,w,{...still,go:-1},dt);assert.ok(shore(b.x,b.z)<-3,`${at} is stuck at ${shore(b.x,b.z).toFixed(1)}`);
  }
  assert.ok(beaches>8,`only ${beaches} beaches`);
});
test("held back, two wheels and a hull brake, stop and creep back at a walk, and no car backs out faster than a jog",()=>{
  for(const [model,x,z] of [["moto",28,-300],["bmx",28,-300],["jetski",330,0],["launch",330,0],["hatch",28,-300],["racer",28,-300],["bus",28,-300]]){
    const b=body(model,x,/moto|bmx|hatch|racer|bus/.test(model)?1.2:0,z,0),car=specs[model].kind==="car";b.vz=10;let stop=0,back=0;
    for(let i=0;i<60*9;i++){ride(b,world,{go:-1,steer:0,boost:false,hop:false},dt);if(!stop&&b.vz<.3)stop=i/60;back=Math.min(back,b.vz)}
    assert.ok(stop>.1&&stop<4,`${model} stopped after ${stop.toFixed(1)} s`);assert.ok(-back<(car?7.1:1.6),`${model} rode backwards at ${(-back*3.6).toFixed()} km/h`);assert.ok(-back>(car?3:1),`${model} does not back up at all`);
  }
});
