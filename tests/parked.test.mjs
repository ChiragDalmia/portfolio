import "../city/later.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { sands } from "../city/flow.ts";
import { Game,idle } from "../city/game.ts";
import { along,nearestAlong,shore } from "../city/land.ts";
import { plan } from "../city/plan.ts";
import { props } from "../city/props.ts";
import { body,ride,specs } from "../city/ride.ts";
import { World } from "../city/world.ts";

const city=plan([]),world=new World(city),dt=1/60,still={go:0,steer:0,boost:false,hop:false};
const parts=c=>specs[c.model].spots.map(k=>[c.x+Math.sin(c.yaw)*k,c.z+Math.cos(c.yaw)*k,specs[c.model].r]),name=c=>`${c.id} ${c.model} at ${c.x.toFixed()},${c.z.toFixed()}`;
const apart=(a,b)=>{let d=99;for(const p of parts(a))for(const q of parts(b))d=Math.min(d,Math.hypot(p[0]-q[0],p[1]-q[1])-p[2]-q[2]);return d};
const twins=(cars,far)=>cars.flatMap((a,i)=>cars.slice(i+1).filter(b=>a.model===b.model&&a.color===b.color&&Math.hypot(a.x-b.x,a.z-b.z)<far).map(b=>name(a)+" and "+name(b)));

test("nothing is parked against its neighbour, beside its double or in a lane that is driven",()=>{
  const g=new Game(city),cars=g.cars.filter(c=>!c.driver);assert.ok(cars.length>90);
  cars.forEach((a,i)=>{for(const b of cars.slice(i+1))if(Math.abs(a.y-b.y)<3)assert.ok(apart(a,b)>.7,`${name(a)} touches ${name(b)}`)});assert.deepEqual(twins(cars,16),[]);
  for(const t of [...city.tracks.filter(t=>t.way.traffic),...sands])for(const c of cars){
    const n=nearestAlong(t,c,20);if(n.d>=20)continue;const p=along(t,n.s);if(Math.abs(p.y-c.y)>2)continue;
    for(const k of t.way.marks===4?[-3,-1,1,3]:[-1,1])for(const [x,z,r] of parts(c)){const off=(x-p.x)*Math.cos(p.yaw)-(z-p.z)*Math.sin(p.yaw)-t.way.width/(t.way.marks===4?8:4)*k;assert.ok(Math.abs(off)-r>1.1,`${name(c)} stands in the way on ${t.way.id}`)}
  }
});
test("whatever he gets into has a clear way out in front of it",()=>{
  for(const c of new Game(city).cars){
    if(c.driver)continue;const boat=specs[c.model].kind==="boat",need=c.model==="tug"?9:boat?18:12;let far=0,b;
    // Straight on, or with a touch of the wheel once he meets something.
    for(const steer of [0,.5,-.5]){b=body(c.model,c.x,c.y,c.z,c.yaw);for(let t=0;t<3&&!b.sunk;t+=dt){ride(b,world,{...still,go:1,steer:b.touch?steer:0},dt);far=Math.max(far,Math.hypot(b.x-c.x,b.z-c.z))}if(far>need)break}
    assert.ok(far>need,`${name(c)} gets ${far.toFixed(1)} m`);if(boat)assert.ok(shore(b.x,b.z)<-3,name(c)+" runs aground");
  }
});
test("around the start no two cars ever touch, and nobody drives past his own double",()=>{
  let met=0,most=0;
  for(const seed of [1,2]){
    const g=new Game(city);g.hero.safe=1e9;for(let i=0;i<seed*7;i++)g.rng();
    for(let i=0;i<60*32;i++){
      g.step(dt,idle);if(i%30)continue;const near=g.cars.filter(c=>Math.hypot(c.x-g.hero.x,c.z-g.hero.z)<60);most=Math.max(most,near.length);met+=twins(near,7).length;
      near.forEach((a,k)=>{for(const b of near.slice(k+1))if(!a.driver||!b.driver)assert.ok(Math.abs(a.y-b.y)>2||apart(a,b)>.15,`${name(a)} against ${name(b)}`)});
    }
  }
  assert.ok(most>2);assert.ok(met<2,`${met} doubles`);
});
test("no wheel of a parked car stands in a trunk, a post or a barrel",()=>{
  for(const c of new Game(city).cars.filter(c=>!c.driver))for(const p of city.props){
    if(Math.abs(p.x-c.x)>8||Math.abs(p.z-c.z)>8||Math.abs(p.y-c.y)>2||p.kind==="ball")continue;
    const s=specs[c.model],end=s.spots.at(-1)+s.r*.9,dx=p.x-c.x,dz=p.z-c.z,u=Math.max(0,Math.abs(dx*Math.cos(c.yaw)-dz*Math.sin(c.yaw))-s.r*.9),v=Math.max(0,Math.abs(dx*Math.sin(c.yaw)+dz*Math.cos(c.yaw))-end);
    assert.ok(Math.hypot(u,v)>props[p.kind][0],`${name(c)} stands in a ${p.kind} at ${p.x.toFixed(1)},${p.z.toFixed(1)}`);
  }
});
test("a slow wheel stops at a trunk instead of rolling into it",()=>{
  const g=new Game(city),h=g.hero,palm=city.props.find(p=>p.kind==="palm"&&[0,2,4,6].every(d=>!world.hit(p.x,p.z-d,1,p.y,1.5,.3)&&!city.props.some(o=>o!==p&&Math.hypot(o.x-p.x,o.z-p.z+d)<2.5))&&shore(p.x,p.z)>8);
  for(const model of ["moto","hatch","pickup"]){
    g.cars=[];g.actors=[];const s=specs[model],c=g.car("t",model,palm.x,palm.z-5,0,"#fff",0);g.enter(c);h.board=undefined;
    for(let i=0;i<200;i++){c.vx=Math.sin(0)*1.6;c.vz=1.6;g.step(dt,{...idle})}
    assert.ok(Math.hypot(c.x-palm.x,c.z-palm.z)-s.spots.at(-1)-s.r>.1,`the ${model} is ${(Math.hypot(c.x-palm.x,c.z-palm.z)-s.spots.at(-1)-s.r).toFixed(2)} m from the middle of the trunk`);
  }
});
