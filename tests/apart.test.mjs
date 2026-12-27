// Nobody stands inside anybody, whatever brought them together.
import "../city/later.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { works } from "../city/guide.ts";
import { plan } from "../city/plan.ts";
import { middle,specs,speed } from "../city/ride.ts";
import { Town } from "../city/town.ts";
import { Bot } from "./bot.mjs";

const city=plan(works),gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function open(x,z){const town=new Town(city),g=town.game,b=new Bot(town);Object.assign(g.hero,{x,z,y:g.world.floor(x,z,4)});b.wait(.3);return {town,g,b}}

test("people make room for each other, face to face too, and nobody marches on the spot",()=>{
  for(const [x,z] of [[86,-330],[24,-110],[96,-425],[-20,100]]){
    const {g,b}=open(x,z);let inside=0,seen=0;const still=new Map();
    for(let i=0;i<450;i++){
      b.wait(.1);const near=g.actors.filter(a=>gap(a,g.hero)<45&&a.state!=="drive"&&a.state!=="down");
      for(let i=0;i<near.length;i++)for(let j=0;j<i;j++)if(Math.abs(near[i].y-near[j].y)<1){seen++;if(gap(near[i],near[j])<.42)inside++}
      for(const a of near){const s=still.get(a)??{x:a.x,z:a.z,n:0};const goes=Math.hypot(a.vx,a.vz)>.5,moved=gap(a,s)>.02;s.n=goes&&!moved?s.n+1:0;s.x=a.x;s.z=a.z;still.set(a,s);assert.ok(s.n<14,a.kind+" walks on the spot at "+[a.x,a.z].map(v=>v.toFixed(1)))}
    }
    assert.ok(seen>500);assert.ok(inside<seen*.002,inside+" of "+seen+" pairs inside each other near "+[x,z]);
  }
});
test("the officer gets out beside her own car, never inside his, and comes to the driver's window",()=>{
  for(let k=0;k<8;k++){
    const {town,g,b}=open(28,-150),yaw=k*.8,c=g.car("mine","sedan",26,-150,yaw,"#335577");g.enter(c);b.wait(1.2);town.games.heat=7;let inside=0,near=99,said=false;
    for(let i=0;i<1500&&!said;i++){b.step({});const o=town.games.officer;if(!o)continue;if(g.gap(c,o)<-.12)inside++;near=Math.min(near,g.gap(c,o));if(o.said>g.time){said=true;const l=(o.x-c.x)*Math.cos(c.yaw)-(o.z-c.z)*Math.sin(c.yaw);if(near<9&&town.games.told<.2&&town.games.caught<5)assert.ok(l>0,"on the wrong side of the car "+l)}}
    assert.equal(inside,0,"inside his car");
  }
});
test("a long slide goes on past broadside and scrubs off like rubber does, it does not stop dead",()=>{
  const {g,b}=open(-300,-420),c=g.car("mine","coupe",-300,-420,0,"#335577");g.enter(c);b.wait(1.3);Object.assign(c,{yaw:1.95,vx:0,vz:22,spin:1});let worst=0,v=speed(c);
  for(let i=0;i<50;i++){b.step({});if(c.touch)break;const n=speed(c);worst=Math.max(worst,(v-n)*60);v=n}
  assert.ok(worst<19,"lost "+worst.toFixed(1)+" m/s in a second");
});
test("a bike that has gone down lies flat",()=>{
  for(let k=0;k<12;k++){const {g,b}=open(28,-100+k*9),c=g.car("bike","moto",28,-100+k*9,k,"#335577");g.enter(c);b.wait(1.2);c.vx=Math.sin(c.yaw)*17;c.vz=Math.cos(c.yaw)*17;c.wheel=1;g.leave();b.wait(4);if(c.down&&!c.wet&&speed(c)<.2){const lay=Math.abs(c.pitch);assert.ok(lay<.42,"stands on its nose: "+lay)}}
});
test("a launch that meets an empty jet ski feels it",()=>{
  const {g,b}=open(28,-150);g.cars=g.cars.filter(c=>specs[c.model].kind!=="boat");const c=g.car("la","launch",330,-120,0,"#ffffff",0);g.car("je","jetski",330,-104,1.5,"#ffffff",0);g.enter(c);b.wait(1.2);c.vz=20;let v=20,lost=0;for(let i=0;i<90;i++){b.step({});const n=speed(c);lost=Math.max(lost,v-n);v=n}assert.ok(lost>2,"lost only "+lost.toFixed(2));
});
test("a car left against a wall has no corner inside it, and a bike on its side is in the way where it lies",()=>{
  const {g,b}=open(22,92),w=g.world,c=g.car("mine","coupe",22,92,-1.2,"#335577"),s=specs.coupe,e=s.spots.at(-1)+s.r-.08,r=s.r-.06;g.enter(c);b.wait(1.3);
  for(let i=0;i<150;i++)b.step({y:1});for(let i=0;i<150;i++)b.step({});
  for(const k of [1,-1])for(const l of [1,-1])assert.ok((w.hit(c.x+Math.sin(c.yaw)*e*k+Math.cos(c.yaw)*r*l,c.z+Math.cos(c.yaw)*e*k-Math.sin(c.yaw)*r*l,.02,c.y,1,.75)?.depth??0)<.15);
  const m=middle({x:0,z:0,yaw:0,down:1});assert.ok(m.x<-.3&&Math.abs(m.z)<.01);
});
