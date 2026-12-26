// What the glass says: the captions it deals out, and the one tip a stranger needs next.
import test from "node:test";
import assert from "node:assert/strict";
import { Coach } from "../city/coach.ts";
import { idle } from "../city/game.ts";
import { deal,falling,piece } from "../city/glass.ts";
import * as reels from "../city/reels/index.ts";
import { dt } from "../city/time.ts";
import { open } from "./reels/run.mjs";

const keys={touch:false,left:false,invert:false,unsaved:false},glass={...keys,touch:true};
test("a bowler is told how to leave the lane, and a thumb has a button for it",()=>{
  const {town}=open("drive"),say=hands=>new Coach(new Set()).step(town,idle,dt,hands);town.story.film=undefined;town.lane();assert.deepEqual(say(keys),{key:"hop",text:"Leave the lane"});assert.equal(say(glass),undefined);
  town.open({title:"Score",rows:[]});assert.equal(say(keys),undefined);
});
test("nobody is told to drive when the job is to walk away, but how to get out",()=>{
  const {town}=open("drive"),{game,story}=town,say=(hands=glass)=>{const coach=new Coach(new Set());let tip;for(let t=0;t<1;t+=dt)tip=coach.step(town,idle,dt,hands);return tip};story.film=undefined;const c=game.cars.find(c=>!c.driver);game.enter(c);
  const todo=text=>Object.defineProperty(story,"todo",{configurable:true,value:text});
  todo("Drive on");assert.match(say().text,/left thumb/);todo("Walk away. Press {hop}");assert.equal(say().text,"Tap Get out");assert.deepEqual(say(keys),{key:"hop",text:"Get out"});
});
// Somebody plays while the coach looks on. `said` is every tip in turn, with the seconds it stood there and what was going on.
const watched=(id,hands,how)=>{
  const h=open(id,how),{b}=h,coach=new Coach(new Set()),said=[],step=b.step.bind(b);
  b.step=(cmd={})=>{
    step(cmd);const {story:s,game:g}=h,tip=coach.step(h.town,{...idle,...cmd},dt,hands),last=said.at(-1);
    if(tip&&last?.tip===tip)last.for+=dt;else if(tip)said.push({tip,text:tip.text,for:dt,step:s.step,film:!!s.film,state:g.hero.state,air:!!g.riding&&!g.riding.ground});
    if(tip)assert.ok(!s.film,"a tip over a film: "+tip.text);h.tip=tip;
  };
  return Object.assign(h,{coach,said});
};
const step=(id,test)=>reels.missions.find(m=>m.id===id).steps.findIndex(test);

test("a long line breaks where a breath would be",()=>{
  assert.deepEqual(deal("So take these guests out for a look round. Clumsily.",46),["So take these guests out for a look round.","Clumsily."]);
  assert.deepEqual(deal("Fifty three films. They always pulled the car with a rope.",46),["Fifty three films.","They always pulled the car with a rope."]);
  // Nothing is lost or left too long, whatever anybody writes.
  for(const [id,[,text]] of Object.entries(reels.script))for(const room of [38,46,60]){const parts=deal(text,room);assert.equal(parts.join(" "),text,id);assert.ok(parts.every(p=>p&&p.length<=room),id+": "+parts.join(" / "))}
  assert.deepEqual(deal("You remember Mrs. Gupta, who taught half this town to fall down.",40),["You remember Mrs. Gupta,","who taught half this town to fall down."]);
});
test("every piece of a line gets its turn, and one word stays long enough to read",()=>{
  const parts=["So take these guests out for a look round.","Clumsily."],when=[...Array(100).keys()].map(i=>piece(parts,i/100));assert.equal(when[0],0);assert.equal(when.at(-1),1);
  assert.ok(when.filter(i=>i===1).length>20,"gone in a blink");assert.equal(piece(["One."],1),0);
});
test("a stranger is shown the way to drive, on glass and on keys, until he drives",()=>{
  for(const [hands,text,after] of [[glass,"Slide your left thumb to drive",1],[{...glass,left:true},"Slide your right thumb to drive",1],[keys,"Drive",6]]){
    const h=watched("drive",hands),{b}=h;h.film();b.wait(after+4);assert.equal(h.tip?.text,text);assert.equal(!!h.tip.ring,hands.touch);if(!hands.touch)assert.equal(h.tip.key,"up left down right");
    b.wait(20);assert.equal(h.tip?.text,text,"it went away before he had learned it");
    for(let t=0;t<2;t+=dt)b.step({y:1});assert.notEqual(h.tip?.text,text);assert.ok(!h.said.some(s=>/full speed/.test(s.text)&&s.step<h.said[0].step));
  }
});
test("the runway says Go until he goes, then Nose up until he is up, however long the film was",()=>{
  const h=watched("weather",keys,{films:"watch",limit:200}),{b,game:g}=h;h.film();b.wait(1);assert.equal(h.tip?.text,"Go");assert.equal(h.tip.key,"up");b.wait(60);assert.equal(h.tip?.text,"Go");
  while(Math.hypot(g.riding.vx,g.riding.vz)<27)b.step({y:1,power:1});assert.equal(h.tip?.text,"Nose up");assert.equal(h.tip.key,"down");
  for(const end=g.time+40;h.story.step===1&&!h.town.menu&&g.time<end;){const r=h.town.games.rings[h.story.n.next];b.step(b.fly(r,r.y,46))}const texts=h.said.map(s=>s.text);assert.ok(!texts.some(t=>/Get out|Open the map|run/.test(t)),texts.join(", "));
});
test("in free fall the only word is Parachute",()=>{
  const at=step("weather",s=>s.mark?.[4]===226);assert.ok(at>0);
  for(const hands of [keys,glass]){
    const h=watched("weather",hands,{take:at}),{b,game:g}=h;let high=0;const was=b.step;b.step=cmd=>{was(cmd);if(falling(g)){high++;assert.equal(h.tip?.text,hands.touch?undefined:"Open the parachute")}};
    const roof={x:71,z:176};for(const end=g.time+60;g.riding&&g.time<end;)b.step(Math.hypot(g.hero.x-roof.x,g.hero.z-roof.z)<70?{jump:true}:b.fly(roof,215,42));b.step();
    for(const end=g.time+20;g.hero.state!=="chute"&&g.time<end;){b.step({jump:g.hero.vy<-9});b.step()}b.wait(1);assert.ok(high>20,"he hardly fell");assert.ok(!falling(g));assert.ok(!h.said.some(s=>/run|throttle|Go$/.test(s.text)&&s.state!=="ride"),h.said.map(s=>s.text).join(", "));
  }
});
test("nobody held on a starting grid is told to drive, or to put himself back on the road",()=>{
  const at=step("take",s=>s.todo==="Choose your tires");assert.ok(at>0);
  // First somebody who leans on the pedal, then somebody who does nothing at all.
  for(const cmd of [{y:1},{}]){
    const h=watched("take",glass,{take:at}),{b,town}=h;b.wait(.5);b.choose("Soft");let red=0;for(let t=0;t<14;t+=dt){const wait=/^Wait/.test(town.todo);b.step(wait||!cmd.y?cmd:{});if(wait&&/^Wait/.test(town.todo)){red++;assert.equal(h.tip,undefined)}}
    assert.ok(red>200,"he never stood on the grid");assert.ok(!h.said.some(s=>/Reset|Back on|feet|map/.test(s.text)),h.said.map(s=>s.text).join(", "));
    if(!cmd.y)assert.equal(h.said[0]?.text,"Slide your left thumb to drive");
  }
});
test("back on the street, a hop is a hop and not a parachute jump",()=>{
  const h=watched("weather",keys,{take:step("weather",s=>s.mark?.[4]===226)}),{b,game:g}=h;b.step();g.riding.driver="";Object.assign(g.hero,{ride:undefined,x:30,z:150,y:g.world.floor(30,150,3),vx:0,vy:0,vz:0,state:"foot",ground:true});b.wait(.5);
  for(let t=0;t<3;t+=dt){b.step({jump:t%1<.02});assert.equal(h.town.todo,"Take the lift to the roof")}
});
test("a job says what it is in so many words, never with the name of a button left in",()=>{
  const at=step("weather",s=>s.mark?.[4]===226),h=open("weather",{take:at});h.b.wait(1);assert.ok(!/\{(?!hop|act)/.test(h.town.todo),h.town.todo);
  const paste=reels.missions.find(m=>m.id==="unit").steps.find(s=>s.clock);assert.equal(paste?.clock,"Paste");
});
