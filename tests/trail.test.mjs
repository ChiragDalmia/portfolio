import "../city/later.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { nearestAlong,track } from "../city/land.ts";
import { plan } from "../city/plan.ts";
import { random } from "../city/spatial.ts";
import { route,Search } from "../city/trail.ts";
import { World } from "../city/world.ts";
import { dt } from "../city/time.ts";
import { Town } from "../city/town.ts";
import { Bot } from "./bot.mjs";

const made=plan([]),world=World.of(made),gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),long=(from,path)=>{let d=0,at=from;for(const p of path){d+=gap(p,at);at=p}return d};
// Counts every look a search takes at the ground and at the walls. That is all its cost, and the same on every machine.
const looks=w=>{let n=0;for(const k of ["floor","hit"]){const f=w[k].bind(w);w[k]=(...a)=>{n++;return f(...a)}}return ()=>{const was=n;n=0;return was}};
const slow=(d,x,z)=>{let best=Infinity;for(let i=0;i<d.n-1;i++){const dx=d.x[i+1]-d.x[i],dz=d.z[i+1]-d.z[i],k=Math.max(0,Math.min(1,((x-d.x[i])*dx+(z-d.z[i])*dz)/(dx*dx+dz*dz||1)));best=Math.min(best,Math.hypot(d.x[i]+dx*k-x,d.z[i]+dz*k-z))}return best};

test("a road is only a road where there is one, and the nearest is found at any distance",()=>{
  let on=0,off=0;for(let x=-500;x<620;x+=23)for(let z=-600;z<600;z+=19){
    const all=made.tracks.filter(t=>t.way.kind!=="bridge").map(t=>({t,d:slow(t,x,z)})),under=all.some(o=>o.d<o.t.way.width/2+o.t.way.walk),r=world.road(x,z);
    assert.equal(!!r,under,`${x},${z}`);if(r)on++;else off++;
    const s=world.street(x,z),d=Math.min(...all.map(o=>o.d));assert.ok(Math.abs(gap(s,{x,z})-d)<.01,`${x},${z}: ${gap(s,{x,z})} instead of ${d}`);
  }
  assert.ok(on>200&&off>1500,`${on} on, ${off} off`);
});
test("asking for the road opens a few pieces of it, not all of them",()=>{
  let n=0;const count=a=>new Proxy(a,{get:(o,k)=>{if(typeof k==="string"&&k!=="length")n++;return o[k]}}),w=new World({heights:made.heights,blocks:[],tracks:made.tracks.map(t=>({...t,x:count(t.x)}))}),all=made.tracks.reduce((s,t)=>s+t.n,0);let most=0,sum=0,k=0;
  for(let x=-480;x<600;x+=37)for(let z=-580;z<580;z+=31){n=0;w.road(x,z);most=Math.max(most,n);sum+=n;k++}
  assert.ok(sum/k<all*.02&&most<all*.12,`${(sum/k).toFixed()} looks each and ${most} at most, of ${all} pieces`);
  const t=track({id:"bend",name:"",kind:"track",width:6,walk:0,marks:0,traffic:false,points:[[0,0],[90,40],[60,160],[-80,120]]}),p={x:20,z:90};assert.equal(nearestAlong(t,p).d,slow(t,p.x,p.z));assert.equal(nearestAlong(t,p,5).d,5);
});
test("a search in shares finds what a search in one go finds, and no share is a long one",()=>{
  const w=new World(made),spent=looks(w),rng=random(31),goals=Object.values(made.spots);let most=0,shares=0;
  for(let i=0;i<160;i++){
    const to=goals[Math.floor(rng()*goals.length)],a=rng()*6.283,d=5+rng()*90,x=to.x+Math.sin(a)*d,z=to.z+Math.cos(a)*d,from={x,z,y:w.floor(x,z,w.land(x,z)+.3),ride:i%4?"":"coupe"},whole=route(made,from,to);
    const s=new Search(made,from,to);let path;spent();do{path=s.step(800);most=Math.max(most,spent());shares++}while(!path);assert.deepEqual(path,whole,`${x},${z}`);
  }
  assert.ok(most<2000&&shares>300,`${most} looks in one share, ${shares} shares`);World.of(made);
});
// Metres each of these ways is. The last one has a wall in it, and goes round by the street.
const before=[39.5,29.2,53.4,275.4];
test("the arrows lead a walker through the freight yard, cheaply, and without a wall in the way",()=>{
  const walk=()=>{
    const town=new Town(made),{game:g,missions:m}=town,b=new Bot(town),w=g.world,spent=looks(w),lead=m.trail.step.bind(m.trail),end={x:-103.7,z:447};let most=0,sum=0,ticks=0,jumps=0,asked=0,on=false,was;const paths=[];
    Object.defineProperty(town,"goal",{get:()=>on?end:undefined});m.trail.step=(...a)=>{spent();const at=m.trail.at;lead(...a);const n=spent();most=Math.max(most,n);sum+=n;if(on&&m.trail.at!==at)asked++};
    for(const [x,z] of [[-105.4,486],[-120,470],[-140,484],[-186,470]]){
      Object.assign(g.hero,{x,z,y:w.floor(x,z,3),vx:0,vy:0,vz:0,state:"foot",ground:true});on=true;b.wait(1);was=undefined;const from={x:g.hero.x,z:g.hero.z},far=long(from,m.trail.path);paths.push(far);
      for(const p of m.trail.path.slice(0,-1).slice(0,2)){let y=w.floor(from.x,from.z,2);for(let k=0,n=Math.ceil(gap(from,p)/.5);k<=n;k++){const px=from.x+(p.x-from.x)*k/n,pz=from.z+(p.z-from.z)*k/n;y=w.floor(px,pz,y);assert.equal(w.hit(px,pz,.1,y,1.7,.62),undefined,`a wall at ${px.toFixed(1)},${pz.toFixed(1)}`)}Object.assign(from,p)}
      for(let t=0,none=0;t<64&&gap(g.hero,end)>4.6;t+=dt){const p=m.trail.path[0];if(!p){assert.ok(++none<30,"no arrows");b.step();continue}none=0;const yaw=Math.atan2(p.x-g.hero.x,p.z-g.hero.z);if(was!==undefined&&gap(p,g.hero)>3&&Math.cos(yaw-was)<-.2)jumps++;was=yaw;b.step({y:1,view:yaw});ticks++}
      assert.ok(gap(g.hero,end)<=4.6,`from ${x},${z} he ends up at ${g.hero.x.toFixed()},${g.hero.z.toFixed()}`);on=false;
    }
    return {most,mean:sum/ticks,asked:asked/ticks*60,jumps,paths};
  };
  const r=walk();assert.deepEqual(walk(),r,"the same buttons must give the same arrows");
  assert.ok(r.most<2000&&r.mean<600,`${r.most} looks in one step, ${r.mean.toFixed()} on average`);assert.ok(r.asked<1.6&&!r.jumps,`${r.asked.toFixed(2)} searches a second, ${r.jumps} turns on the spot`);
  r.paths.forEach((d,i)=>assert.ok(d<before[i]+1.5,`${d.toFixed()} m instead of ${before[i]}`));
});
test("a taxi for the beach goes by road and leaves it only at the end, and a buggy already on the sand may stay there",()=>{
  const p=plan(),sand=(from,to)=>{const w=route(p,{x:from[0],z:from[1],y:1.2,ride:"taxi"},{x:to[0],z:to[1]});return w.filter(q=>q.x>60).length/w.length};
  assert.ok(sand([16,-250],[122,211])<.35,"the taxi is led along the beach");assert.ok(sand([84,-300],[100,-60])>.9,"the buggy is led off the beach and back");
});
