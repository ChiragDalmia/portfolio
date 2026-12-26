// What the glass says: the captions it deals out, and the one tip a stranger needs next.
import "../city/later.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { Coach } from "../city/coach.ts";
import { idle } from "../city/game.ts";
import { gigs } from "../city/missions.ts";
import { deal,falling,piece } from "../city/glass.ts";
import { plan } from "../city/plan.ts";
import { dt } from "../city/time.ts";
import { Town } from "../city/town.ts";
import { Bot } from "./bot.mjs";

const city=plan([]),keys={touch:false,left:false,invert:false,unsaved:false},glass={...keys,touch:true};
// Somebody plays while the coach looks on. `said` is every tip in turn, with the seconds it stood there.
const watched=hands=>{
  const town=new Town(city),b=new Bot(town),g=town.game,coach=new Coach(new Set()),said=[],h={town,b,g,said,tip:undefined},step=b.step.bind(b);
  b.step=(cmd={})=>{step(cmd);const tip=coach.step(town,{...idle,...cmd},dt,hands),last=said.at(-1);if(tip&&last?.tip===tip)last.for+=dt;else if(tip)said.push({tip,text:tip.text,for:dt,state:g.hero.state});h.tip=tip};
  return Object.assign(h,{sit(id){const c=g.vehicle(id);g.enter(c);return c}});
};

test("a long line breaks where a breath would be",()=>{
  assert.deepEqual(deal("So take these guests out for a look round. Clumsily.",46),["So take these guests out for a look round.","Clumsily."]);
  assert.deepEqual(deal("Fifty three films. They always pulled the car with a rope.",46),["Fifty three films.","They always pulled the car with a rope."]);
  // Nothing is lost or left too long, whatever anybody writes.
  for(const m of gigs)for(const text of [m.text,m.ask])for(const room of [38,46,60]){const parts=deal(text,room);assert.equal(parts.join(" "),text,m.id);assert.ok(parts.every(p=>p&&p.length<=room),m.id+": "+parts.join(" / "))}
  assert.deepEqual(deal("You remember Mrs. Gupta, who taught half this town to fall down.",40),["You remember Mrs. Gupta,","who taught half this town to fall down."]);
});
test("every piece of a line gets its turn, and one word stays long enough to read",()=>{
  const parts=["So take these guests out for a look round.","Clumsily."],when=[...Array(100).keys()].map(i=>piece(parts,i/100));assert.equal(when[0],0);assert.equal(when.at(-1),1);
  assert.ok(when.filter(i=>i===1).length>20,"gone in a blink");assert.equal(piece(["One."],1),0);
});
test("a stranger is shown the way to walk, on glass and on keys, until he walks",()=>{
  for(const [hands,text] of [[glass,"Slide your left thumb to walk"],[{...glass,left:true},"Slide your right thumb to walk"],[keys,"Walk"]]){
    const {b,...h}=watched(hands),now=()=>h.said.at(-1)?.text;b.wait(hands.touch?3:10);assert.equal(now(),text);assert.equal(!!h.said.at(-1).tip.ring,hands.touch);if(!hands.touch)assert.equal(h.said.at(-1).tip.key,"up left down right");
    b.wait(20);assert.ok(h.said.at(-1).for>15,"it went away before he had learned it");const n=h.said.length;for(let t=0;t<2;t+=dt)b.step({y:1});b.wait(1);assert.ok(!h.said.slice(n).some(s=>s.text===text));
  }
});
test("a bowler is told how to leave the lane, and a thumb has a button for it",()=>{
  const {town}=watched(keys),say=hands=>new Coach(new Set()).step(town,idle,dt,hands);town.lane();assert.deepEqual(say(keys),{key:"hop",text:"Leave the lane"});assert.equal(say(glass),undefined);
  town.open({title:"Score",rows:[]});assert.equal(say(keys),undefined);
});
test("nobody is told to drive when the job is to jump out, but how to get out",()=>{
  const h=watched(glass),{town,sit}=h;sit("comet");const say=(hands=glass)=>{const coach=new Coach(new Set());let tip;for(let t=0;t<1;t+=dt)tip=coach.step(town,idle,dt,hands);return tip},todo=text=>Object.defineProperty(town.missions,"todo",{configurable:true,value:text});
  todo("Drive on");assert.match(say().text,/left thumb/);todo("Walk away. Press {hop}");assert.equal(say().text,"Tap Get out");assert.deepEqual(say(keys),{key:"hop",text:"Get out"});
});
test("the runway says Go until he goes, then Nose up until he is up",()=>{
  const h=watched(keys),{b,g}=h;h.sit("trainer-plane");b.wait(1);assert.equal(h.said.at(-1).text,"Go");assert.equal(h.said.at(-1).tip.key,"up");b.wait(20);assert.equal(h.said.at(-1).text,"Go");
  for(let t=0;t<20&&Math.hypot(g.riding.vx,g.riding.vz)<27;t+=dt)b.step({y:1,power:1});assert.equal(h.said.at(-1).text,"Nose up");assert.equal(h.said.at(-1).tip.key,"down");
});
test("in free fall the only word is Parachute",()=>{
  for(const hands of [keys,glass]){
    const h=watched(hands),{b,g}=h;let high=0;Object.assign(g.hero,{x:92,z:-330,y:150,vx:0,vy:-2,vz:0,state:"foot",ground:false});
    for(let t=0;t<3;t+=dt){b.step();if(falling(g)){high++;if(hands.touch)assert.ok(!h.said.length);else assert.equal(h.said.at(-1).text,"Open the parachute")}}assert.ok(high>60,"he hardly fell");b.step({jump:true});b.wait(.5);assert.equal(g.hero.state,"chute");assert.ok(!falling(g));
  }
});
test("nobody held on a starting line is told to put himself back on the road",()=>{
  const h=watched(glass),{b,g}=h,c=h.sit("comet");for(let t=0;t<9;t+=dt){Object.assign(c,{vx:0,vz:0,touch:0});b.step({y:1})}assert.ok(!h.said.some(s=>/Reset|Back on/.test(s.text)),h.said.map(s=>s.text).join(", "));void g;
});
test("a thumb that pushes the plane is not told to push it",()=>{
  const h=watched(glass),{b,g}=h;h.sit("trainer-plane");b.wait(1);assert.match(h.tip.text,/thumb up to go/);b.step({y:1});b.step({y:1});
  while(Math.hypot(g.riding.vx,g.riding.vz)<23){b.step({y:1,power:1});assert.ok(!h.tip?.ring&&!/to go$/.test(h.tip?.text??""),"told again at "+Math.round(Math.hypot(g.riding.vx,g.riding.vz)*3.6)+" km/h")}
});
test("half a second of strolling is enough to know how to walk",()=>{
  for(const hands of [glass,keys]){const h=watched(hands),{b}=h;for(let i=0;i<36;i++)b.step({y:.3});b.wait(30);assert.ok(!h.said.some(s=>/walk$/i.test(s.text)),h.said.map(s=>s.text).join(", "))}
});
