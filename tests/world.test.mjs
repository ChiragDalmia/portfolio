import "../city/later.ts";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import test from "node:test";
import {build} from "esbuild";
import {shore} from "../city/land.ts";
import {Game} from "../city/game.ts";
import {works} from "../city/guide.ts";
import {plan} from "../city/plan.ts";
import {shape} from "../city/shape.ts";
import {World} from "../city/world.ts";

const load=async file=>{const o=await build({entryPoints:[new URL("../app/explore/_city/"+file,import.meta.url).pathname.replace(/^\/(\w:)/,"$1")],bundle:true,write:false,format:"cjs",platform:"node",logLevel:"error",external:["three","./wing"]});const m={exports:{}};new Function("module","exports","require",o.outputFiles[0].text)(m,m.exports,createRequire(import.meta.url));return m.exports};
const {urgent}=await load("wares.ts"),{above}=await load("survey.ts"),{Foam,bodies}=await load("foam.ts"),{Sea}=await load("ocean.ts"),{signage}=await load("lettering.ts"),{lot}=await load("indoors.ts"),city=plan(works);

const water=()=>{const game=new Game(city,false),drops=[],view={small:false,time:0,lens:{x:0,z:0},sky:{uniforms:{}},scenery:{},gone:false,ready:()=>new Promise(()=>{}),scene:{},air:{small:false,burst:(n,f)=>{for(let i=0;i<n;i++)drops.push(f())}}};return {game,view,drops,foam:new Foam(view,game)}};
test("a boat that lies still leaves nothing on the water, and one that goes leaves a wake that spreads",()=>{
  const {game,view,foam}=water(),boat=game.cars.find(c=>c.model==="jetski"||c.model==="speedboat")??game.cars.find(c=>/boat|jet/.test(c.model));assert.ok(boat);
  const run=(v,from=foam.n)=>{for(let i=0;i<90;i++){view.time+=1/60;boat.vz=v;boat.vx=0;boat.y=0;foam.wake(0,boat,240,-420+v*i/60)}return foam.n-from};
  assert.equal(run(0),0);const slow=run(5),fast=run(16);assert.ok(slow>3&&fast>slow,slow+" then "+fast);
  const sides=new Set();for(let i=0;i<foam.n;i++)if(foam.how.getZ(bodies+i)===1)sides.add(Math.sign(foam.run.getX(bodies+i)));assert.deepEqual([...sides].sort(),[-1,1],"both arms move outwards");
});
test("the sea rolls out in the bay and lies still at the sand and in the harbour, and a boat sits on it only while the picture is made",()=>{
  const {game}=water(),sea=new Sea(false),boat=game.cars.find(c=>c.model==="launch"),view={time:0,light:{murk:{value:{w:0}}},eye:{position:{x:300,z:-300}},scenery:{fields:[]},sky:{uniforms:{rolled:{value:0},heave:{value:{x:0,y:0,z:0}},dip:{value:{x:0,y:0,set(x,y){this.x=x;this.y=y}}}}}};
  Object.assign(boat,{x:300,z:-300,y:0,pitch:0,roll:0,vx:0,vz:0,ground:true});let low=9,high=-9;
  for(let i=0;i<1500;i++){view.time+=1/30;const back=sea.lift(view,game,1/30,false),y=boat.y;low=Math.min(low,y);high=Math.max(high,y);assert.ok(Math.abs(boat.pitch)<.35&&Math.abs(boat.roll)<.35);back();assert.equal(boat.y+boat.pitch+boat.roll,0)}
  assert.ok(high>.35&&high<1.3&&low<-.25&&low>-1,low+" to "+high);
  for(const [x,z] of [[112,-330],[118,430]])for(let i=0;i<40;i++){view.time+=.7;assert.equal(sea.rise(view,x,z),0)}
  // Whoever swims has the sea let down to the height the game holds him at.
  Object.assign(game.hero,{x:310,z:-300,y:0,state:"swim"});for(let i=0;i<90;i++){view.time+=1/30;sea.lift(view,game,1/30,false)()}assert.ok(Math.abs(sea.rise(view,310.5,-300))<.02);
  // Near the sand a breaker lifts them for as long as the picture takes.
  view.sky.uniforms.rolled.value=1;let up=0,gap=0,out=-9;Object.assign(game.hero,{x:138,z:-330,y:-1});assert.ok(shore(138,-330)<-4&&shore(138,-330)>-24,"not in the surf: "+shore(138,-330));for(let i=0;i<900;i++){view.time+=1/30;const back=sea.lift(view,game,1/30,false);up=Math.max(up,game.hero.y+1);{const {x,y,z,yaw}=game.hero,at=k=>sea.rise(view,x+Math.sin(yaw)*k,z+Math.cos(yaw)*k);gap=Math.max(gap,Math.abs(y+1-at(0)));out=Math.max(out,...[-.9,0,.6].map(k=>y+1-at(k)))}back();assert.equal(game.hero.y,-1)}
  assert.ok(up>.15&&up<.9,"the breaker lifts him "+up);assert.ok(gap<.3,"the water stands "+gap+" m off him");assert.ok(out<.01,"he hangs "+out+" m in the air");
});
test("a splash is as big as the fall",()=>{
  const sizes=[.2,1,2.2].map(f=>{const {view,drops,foam}=water();foam.splash(200,-300,f);view.time=1;foam.update(new Game(city,false),()=>false);return [drops.length,Math.max(...drops.map(d=>d.vy))]});
  for(const k of [0,1])assert.ok(sizes[0][k]*1.5<sizes[1][k]&&sizes[1][k]*1.3<sizes[2][k],JSON.stringify(sizes));
});

const people=(hour,at)=>{const g=new Game(city,false),h=g.hero;g.flow.hour=hour;const go=(x,z)=>{h.x=x;h.z=z;h.y=g.world.floor(x,z,60)+.1;for(let i=0;i<100;i++)g.step(1/60,{})};go(-60,-60);go(...at);return g.actors};
test("late at night nobody is on the sand in swimwear",()=>{
  const on=hour=>people(hour,[95,-330]).filter(a=>["bather","surfer","lifeguard","yogi","gym"].includes(a.kind)&&!a.fixed&&!a.stay&&a.x>76&&a.y<2.4).length;
  assert.ok(on(14)>4,"by day there are bathers");assert.equal(on(22.5),0);
});
test("the pier is busiest in the evening",()=>{
  const on=hour=>people(hour,[180,-250]).filter(a=>a.x>100&&a.x<280&&Math.abs(a.z+250)<20&&a.y>4).length,noon=on(12),evening=on(19);
  assert.ok(evening>=30&&evening>noon,noon+" at noon, "+evening+" in the evening");
});

const print=o=>signage([{text:"A",x:0,y:1,z:0,yaw:0,h:.3,color:"#ffffff",glow:0,...o}],{},{spots:new Map([["A",[0,0,200]]]),H:512,map:null}).geometry;
test("a sign is read from one side only",()=>{
  const facing=g=>{const p=g.getAttribute("position").array,ix=g.index.array,out=[];for(let i=0;i<ix.length;i+=3){const [a,b,c]=[0,1,2].map(k=>[...p.slice(ix[i+k]*3,ix[i+k]*3+3)]),u=b.map((v,k)=>v-a[k]),w=c.map((v,k)=>v-a[k]);out.push(u[0]*w[1]-u[1]*w[0])}return out};
  assert.ok(facing(print({back:"#223344"})).every(z=>z>0));
});
test("nothing of the city stands on the driving yard that borrows its view",()=>{
  const w=World.of(city),s=Math.sin(lot.yaw),c=Math.cos(lot.yaw);let bad=0;
  for(const k of shape(city)){
    const v=new Int16Array(k.geometry,0,k.vertices*3),ix=new Uint16Array(k.geometry,k.vertices*10,k.indices);
    for(const i of ix){const X=v[i*3]/100+k.x-lot.x,Z=v[i*3+2]/100+k.z-lot.z,a=X*c-Z*s,b=X*s+Z*c;if(Math.abs(a)<30&&b>-8&&b<48&&v[i*3+1]/100>w.land(lot.x,lot.z)+2.5)bad++}
  }
  assert.equal(bad,0);
});
test("friends are not doubles of each other, and a street has one mime at most",()=>{
  let pairs=0,twins=0;
  for(const at of [[-60,-60],[-170,-90],[-42,-268],[20,-150],[60,60],[-120,120]]){
    const l=people(14,at).filter(a=>a.state!=="drive"&&!a.fixed&&Math.hypot(a.x-at[0],a.z-at[1])<80);
    for(const [i,a] of l.entries())for(const b of l.slice(i+1)){const d=Math.hypot(a.x-b.x,a.z-b.z);assert.ok(a.kind!=="mime"||b.kind!=="mime"||d>60,"two mimes at "+at);if(d<1.8&&a.role&&b.role){pairs++;twins+=+(a.kind===b.kind)}}
  }
  assert.ok(pairs>12,"pairs "+pairs);assert.ok(twins<=pairs*.12,`${twins} doubles in ${pairs}`);
});
test("the pictures that fill the view come first, on the sand and in the streets, and each comes once",()=>{
  const sand=urgent(true),street=urgent(false);for(const l of [sand,street])assert.deepEqual([...l].sort((a,b)=>a-b),Array.from({length:35},(_,i)=>i));
  assert.deepEqual(sand.slice(0,3),[0,1,2]);assert.equal(street[0],10);
});
test("solid ground goes on the map in strips, not square by square",()=>{
  let pieces=0;const g={beginPath(){},fill(){},rect(){pieces++},moveTo(){pieces++},lineTo(){},closePath(){}},n=120;
  above(g,Array.from({length:n},(_,j)=>Array.from({length:n},(_,i)=>Math.min(i,j,n-1-i,n-1-j)-3.5)),0,"#ffffff");assert.ok(pieces>n/2&&pieces<n*6,String(pieces));
});
