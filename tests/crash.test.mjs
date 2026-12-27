import "../city/later.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { Game,idle } from "../city/game.ts";
import { along,nearestAlong,shore } from "../city/land.ts";
import { bed } from "../city/crowd.ts";
import { plan } from "../city/plan.ts";
import { body,ride,specs,speed,wedged } from "../city/ride.ts";
import { Town } from "../city/town.ts";
import { World } from "../city/world.ts";

const city=plan([]),world=new World(city),flat=new World({heights:city.heights.map(()=>1),blocks:[]}),dt=1/60,still={go:0,steer:0,boost:false,hop:false};
const start=(model,x,z,yaw,y)=>{const g=new Game(city),h=g.hero;g.actors=[];g.cars=[];const c=g.car("test",model,x,z,yaw,"#fff",y??g.world.floor(x,z,9));Object.assign(h,{x,z,y:c.y});g.enter(c);h.board=undefined;return {g,h,c}};

test("every engine answers at once, pulls less the faster it goes, and ends where that vehicle should",()=>{
  // From a standstill to 100 km/h in seconds, and the top speed in km/h, without sprinting.
  const want={comet:[3,4.5,190,235],gold:[3,4.5,210,255],racer:[2.8,4,235,275],coupe:[4,5.5,165,200],convertible:[4.5,6,150,180],sedan:[5,7,135,165],taxi:[5,7,135,165],hatch:[5,7.5,125,155],wagon:[5.5,7.6,125,155],pickup:[5,7.5,130,160],
    van:[7,10,110,140],camper:[10,14,100,125],bus:[13,19,95,120],buggy:[4,6,140,165],moto:[3,4.3,180,215],cart:[0,0,45,70],bmx:[0,0,38,55],launch:[0,0,65,85],jetski:[0,0,70,90],tug:[0,0,28,45]};
  for(const [model,[quick,slow,low,high]] of Object.entries(want)){
    const boat=specs[model].kind==="boat",b=body(model,boat?200:0,boat?0:1,-200,0);let to=0,first=0,most=0,second=0;
    for(let i=0;i<60*60;i++){ride(b,boat?world:flat,{...still,go:1},dt);b.z=-200;const v=speed(b)*3.6;most=Math.max(most,v);if(i===5)first=v;if(i===59)second=v;if(!to&&v>=100)to=(i+1)/60}
    assert.ok(first>1,`${model} does ${first.toFixed(1)} km/h after a tenth of a second`);assert.ok(second<60,`${model} does ${second.toFixed()} after a second`);
    if(slow)assert.ok(to>=quick&&to<=slow,`${model} takes ${to.toFixed(1)} s`);assert.ok(most>=low&&most<=high,`${model} ends at ${most.toFixed()}`);
  }
});
test("a boat that pulls away keeps its stern above the water, and its engine does nothing on land",()=>{
  for(const model of ["launch","jetski","tug"]){
    const s=specs[model],b=body(model,200,0,-200,0);let low=9;for(let i=0;i<60*6;i++){ride(b,world,{...still,go:1,boost:true},dt);b.x=200;b.z=-200;if(i>5)low=Math.min(low,b.y+Math.sin(b.pitch)*(s.spots.at(-1)+s.r*.6))}
    assert.ok(low>-.3,`the stern of the ${model} goes ${(-low).toFixed(2)} m under`);
  }
});
test("a quick boat on the beach throws him off forward and lies still, and he can take it back out",()=>{
  for(const model of ["launch","jetski"]){
    const {g,h,c}=start(model,230,-330,-Math.PI/2,0),input={...idle,y:1,sprint:true,view:-Math.PI/2},money=g.money;let thrown=0,x=0;
    for(let i=0;i<60*20;i++){g.step(dt,input);if(h.state==="tumble"&&!thrown){thrown=i;x=h.x}if(thrown&&i>thrown+60*4)break}
    assert.ok(thrown,`he sits on the ${model} as if nothing happened`);assert.ok(x>c.x-1&&h.x<x-3&&h.ride==="",`he lands at ${h.x.toFixed()} from ${x.toFixed()}`);assert.equal(h.state,"foot");assert.equal(g.money,money);
    assert.ok(speed(c)<.1&&shore(c.x,c.z)>0&&shore(c.x,c.z)<25,`the ${model} lies ${shore(c.x,c.z).toFixed(1)} m up the sand at ${speed(c).toFixed(1)}`);
    g.enter(c);h.board=undefined;for(let i=0;i<60*10&&shore(c.x,c.z)>-3;i++)g.step(dt,{...idle,y:-1,view:-Math.PI/2});assert.ok(shore(c.x,c.z)<=-3,`the ${model} is stuck`);
  }
});
test("the legs of the pier stop a boat, and the way out between them is open",()=>{
  for(const model of ["launch","jetski"])for(const z of [-272,-255,-238]){
    let through=0;for(let k=0;k<12;k++){const b=body(model,184.2+(k%3-1)*.25,0,z-30-k*.3,0);for(let i=0;i<60*8;i++){ride(b,world,{...still,go:1},dt);for(const p of city.blocks)if(p.w===.56&&p.d===.56&&p.base===-6&&Math.hypot(p.x-b.x,p.z-b.z)<.3)through++}}
    assert.equal(through,0,`the ${model} runs through a leg near ${z}`);
  }
  assert.ok(city.blocks.filter(p=>p.w===.56&&p.d===.56&&p.base===-6).length>60);
});
test("Reset puts wheels on the road, in lane, along it, with clear road ahead and towards the job",()=>{
  let eased=0;for(const [x,z] of [[17,-8],[40,60],[-60,-200],[-150,120],[20,300],[60,-420],[-300,40]])for(const to of [undefined,{x:28,z:-480},{x:28,z:470}])for(const model of ["moto","sedan"]){
    const {g,h,c}=start(model,x,z,1);g.aim=to;const from=Math.hypot(x-(to?.x??x),z-(to?.z??z));g.reset();if(!to){if(Math.hypot(c.x-x,c.z-z)<10&&!wedged(c,g.world)){eased++;g.reset()}}const at=`${model} from ${x},${z}${to?" for "+to.z:""}: ${c.x.toFixed()},${c.z.toFixed()}`;
    const p=city.tracks.filter(t=>t.way.traffic||t.way.kind==="hill").map(t=>({t,n:nearestAlong(t,c)})).filter(o=>o.n.d<o.t.way.width/2-.8).map(o=>along(o.t,o.n.s)).find(p=>Math.abs(Math.sin(p.yaw-c.yaw))<.2);assert.ok(p,at+" is on no road that goes its way");
    assert.ok(Math.hypot(c.x-x,c.z-z)<150,at+" is far away");
    if(to&&from>150){const lead=(to.x-c.x)*Math.sin(c.yaw)+(to.z-c.z)*Math.cos(c.yaw);assert.ok(Math.hypot(c.x-to.x,c.z-to.z)<from+25,at+" is farther from the job");if(Math.abs(Math.cos(p.yaw))>.7)assert.ok(lead>0,at+" looks away from it")}
    h.board=undefined;let hit=0;for(let i=0;i<100;i++){g.events.length=0;g.step(dt,{...idle,y:1,view:c.yaw});hit=Math.max(hit,...g.events.filter(e=>e.kind==="crash").map(e=>e.force),0)}assert.ok(hit<.05,`${at} runs into something`);
  }
  assert.ok(eased>3,"a reset with nowhere to be took him across town");
});
test("no car comes to rest on somebody who lies in the road",()=>{
  for(const model of ["taxi","wagon","van"]){
    const {g,h,c}=start(model,28,-300,0);g.leave();Object.assign(c,{driver:"npc",vx:0,vz:3});
    for(const off of [-.6,.2,.9]){
      Object.assign(c,{x:28,z:-306,yaw:0});const p={...h};Object.assign(h,{x:28+off,z:-303,y:c.y,state:"tumble",ground:true,stun:9,safe:9,vx:0,vz:0,ride:""});let room=9;
      for(let i=0;i<150;i++){h.stun=9;if(i<60)c.vz=1.6;c.z+=c.vz*dt;g.step(dt,{...idle});if(i>90)room=Math.min(room,g.gap(c,h))}
      assert.ok(room>.6,`the ${model} stands ${room.toFixed(2)} m from the middle of him`);Object.assign(h,p);
    }
  }
});
test("off the end of the pier in a car he comes up beside it, and never stands on the water",()=>{
  const {g,h,c}=start("comet",200,-250,Math.PI/2,city.spots.pierEnd.y);c.vx=55;let wet=false,under=0;
  for(let i=0;i<60*8;i++){g.step(dt,{...idle,y:1,sprint:true,view:Math.PI/2});if(h.state==="ride"){assert.equal(h.ride,c.id);continue}wet=true;under=Math.min(under,c.y);assert.equal(h.state,"swim");assert.ok(h.y<-1,`his feet are at ${h.y.toFixed(1)}`)}
  assert.ok(wet&&under<-3);
});
test("a canopy flares before the ground, and whoever dives into it rolls",()=>{
  for(const sprint of [false,true]){
    const g=new Game(city),h=g.hero;g.actors=[];g.cars=[];Object.assign(h,{x:28,z:-300,y:60,ground:false,state:"chute",vy:-8});let v=0,went="",high=0;
    for(let i=0;i<60*20&&!h.ground;i++){v=-h.vy;if(i>90&&h.y>25)high=Math.max(high,v);g.step(dt,{...idle,y:1,sprint,view:0});if(h.ground)went=h.state}
    assert.equal(went,sprint?"tumble":"foot");assert.ok(sprint?v>14:v<6&&high<11,`${high.toFixed(1)} and then ${v.toFixed(1)} m a second`);
  }
});
test("the wind at the edge is said out loud before it holds the plane",()=>{
  const town=new Town(city),g=town.game,c=g.vehicle("trainer-plane"),said=[];g.enter(c);g.hero.board=undefined;Object.assign(c,{x:440,z:-200,y:120,yaw:Math.PI/2,ground:false,vx:55,vz:0,wing:{throttle:1,p:0,q:0,stall:0,low:0,right:0}});
  const tell=town.tell.bind(town);town.tell=(...a)=>{said.push([a.find(s=>typeof s==="string"),c.x]);return tell(...a)};for(let i=0;i<60*14;i++)town.step(dt,{...idle,power:1});
  const word=said.find(s=>/wind/i.test(s[0]));assert.ok(word,"nothing is said");assert.ok(word[1]<c.x&&Math.abs(c.yaw-Math.PI/2)<.02);
});
test("whoever lies on a sunbed that is run over goes flying with it, and nobody is gone from one moment to the next",()=>{
  const {g,c}=start("buggy",90,-320,0),p=g.plan.props.filter(bed).sort((a,b)=>Math.hypot(a.x-95,a.z+318)-Math.hypot(b.x-95,b.z+318))[0];g.crowd.sunny=true;Object.assign(c,{x:p.x-6,z:p.z,yaw:Math.PI/2,vx:14,vz:0,y:p.y});
  for(let i=0;i<60&&!g.gone.has(p);i++)g.step(dt,{...idle,y:1,view:c.yaw});assert.ok(g.gone.has(p),"the bed still stands");const a=g.actors.find(a=>a.id===bed(p));assert.ok(a&&Math.hypot(a.vx,a.vz)>4&&a.state==="down","nobody flew off it");
});
test("a fall from the sky into the sea knocks the breath out of him, and he comes up again",()=>{
  const {g,h}=start("sedan",28,-300,0);g.leave();Object.assign(h,{x:330,z:-300,y:125,vx:0,vy:0,vz:0,state:"foot",ground:false,board:undefined});for(let i=0;i<600&&h.state!=="swim";i++)g.step(dt,{...idle});
  assert.equal(h.state,"swim");assert.ok(h.stun>1.5,"it was nothing");const x=h.x;for(let i=0;i<60;i++)g.step(dt,{...idle,y:1,view:Math.PI/2});assert.ok(h.x-x<1.5,"he swam off as if nothing had happened");for(let i=0;i<360;i++)g.step(dt,{...idle,y:1,view:Math.PI/2});assert.ok(h.x-x>3&&h.y>-1.2,"he never came up");
});
