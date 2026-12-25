// "Fake Wrecks", played with the buttons a visitor has: a bowling duel, a tail, a talk and a run for a door.
import test from "node:test";
import assert from "node:assert/strict";
import { aims,Bowl } from "../../city/bowl.ts";
import { open,through } from "./run.mjs";

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),said=(l,id)=>l.filter(n=>n===id).length;
// Five frames. `at` is where he aims a fresh rack, and a gutter player never aims at all.
export function bowl(h,{at=.012,power=.78}={}){
  const {b,town}=h;let n=0;
  while(town.bowl&&!town.menu&&n++<60*150){
    const l=town.bowl;if(l.theirs||l.phase==="roll"||l.phase==="settle"){b.step();continue}
    const up=l.pins.filter(p=>!p.down),t=up.length===10?undefined:[...up].sort((p,q)=>p.z0-q.z0)[0],want=clamp(t?Math.atan2(t.x,t.z):at,-.13,.13);
    if(l.phase==="aim"&&!l.armed){b.step();continue}
    if(Math.abs(want-l.aim)>.003){b.step({x:Math.sign(want-l.aim)});continue}
    b.step({act:l.phase==="aim"||l.power<power});
  }
}
// Behind the blue car, not too close and not too far.
export function follow(h,want=28){
  const {b,story:s,game:g,town}=h;let n=0;
  while(s.step===3&&!town.menu&&n++<60*120){const c=s.go("blue"),d=gap(c,g.hero),cmd=b.steer(d>want?c:{x:c.x,z:c.z},{near:.1}),v=Math.hypot(g.hero.vx,g.hero.vz),cap=clamp((d-want)*.7+Math.hypot(c.vx,c.vz),0,24);b.step({...cmd,sprint:false,y:v<cap-1?1:v>cap+2?-1:0})}
}
// Down the strip on the gas, round whatever is in the way.
export function run(h,{sprint=true,top=50}={}){
  const {b,story:s,game:g,town}=h,way=[{x:28,z:318},{x:8,z:349},{x:-240,z:350},{x:-262,z:372},{x:-262,z:396}];let i=0,n=0;const from=s.step;
  while(!s.film&&!town.menu&&s.step>=6&&s.step<=9&&n++<60*90){
    const p=g.hero;while(i<3&&(i===0?p.z>way[0].z-(p.vz*.25):i===1?p.x<20:p.x<-236))i++;
    const v=Math.hypot(p.vx,p.vz),fx=p.vx/(v||1),fz=p.vz/(v||1);let to=way[i],dodge=0;
    if(v>14)for(const c of g.cars){if(c===g.riding)continue;const dx=c.x-p.x,dz=c.z-p.z,f=dx*fx+dz*fz,a=dx*fz-dz*fx,rush=v-(c.vx*fx+c.vz*fz);if(f>0&&f<Math.min(60,rush*1.5+4)&&Math.abs(a)<3)dodge+=(a>0?-1:1)*(1-f/70)}
    const want=Math.atan2(to.x-p.x,to.z-p.z)+clamp(dodge,-1,1)*.22,off=Math.atan2(Math.sin(want-p.yaw),Math.cos(want-p.yaw)),d=gap(p,to),slow=i===1?26:i===3?21:i===4?18:i===0&&d<44||i===2&&d<46?Math.sqrt(26*26+2*12*Math.max(0,d-6)):top;
    b.step({x:clamp(-off*2.6,-1,1),y:v<slow?1:v>slow+3?-1:0,sprint:sprint&&v>10&&Math.abs(off)<.15&&slow>40,view:p.yaw});
  }
  return from;
}
const pass=h=>{while(h.story.film)h.film()};
export function play(h){
  pass(h);bowl(h);h.b.wait(.1);pass(h);follow(h);pass(h);h.b.off();h.b.press("Talk",()=>h.story.who("mover"));pass(h);h.b.board("blue");h.b.wait(.1);pass(h);run(h);h.b.wait(.05);
}

const marks=[1,3,4,6,8,9];
const on=(h,from=0)=>{const s=h.story;if(s.film)pass(h);if(s.step===1&&from<=1){bowl(h);h.b.wait(.1);pass(h)}if(s.step===3){follow(h);pass(h)}if(s.step===4){if(h.game.riding)h.b.off();h.b.press("Talk",()=>s.who("mover"));pass(h)}if(s.step===6){h.b.board("blue");h.b.wait(.1);pass(h)}if(s.step>=8){run(h);h.b.wait(.05)}};

test("won at the first try by somebody who can play",()=>{
  const r=through("wrecks",play,{seconds:200});assert.equal(r.retries,0);
});
test("watched from end to end it is under five minutes, and nobody talks over anybody",()=>{
  const spoke=[];const r=through("wrecks",h=>{let was;h.b.watch.push(()=>{const l=h.story.line;if(l&&l!==was){if(was)assert.ok(h.game.time>=Math.min(was.until,was.cut??1e9)-.02,l.id+" over "+was.id);was=l;spoke.push(l.id)}else if(was&&!l)was.cut=h.game.time});play(h)},{seconds:300,films:"watch"});
  assert.ok(r.time<270,"took "+r.time);for(const id of ["lane-1","lane-4","tip-3","keys-1","keys-4","strip-1","strip-4","strip-3","proof-2","proof-5"])assert.equal(said(r.lines,"wrecks-"+id),1,id);
});
test("Skeet knocks down exactly what he says he will",()=>{
  for(const n of Object.keys(aims).map(Number)){const b=new Bowl(7);b.against("Skeet",[n,0,0,0,0]);for(let i=0;b.theirs&&i<900;i++)b.step(1/60,{x:0,act:false});assert.deepEqual(b.foe.rolls,[n]);assert.equal(b.phase,"aim");assert.equal(b.standing,10)}
});
test("somebody who only finds the gutter beats him at the third try",()=>{
  const h=open("wrecks",{take:1});let n=0;while(h.story.step===1&&n++<4){const at=h.game.time;bowl(h,{at:.13,power:.5});h.b.wait(.1);assert.ok(h.game.time-at<90,"a game took "+(h.game.time-at));if(h.town.menu)h.retry()}
  assert.equal(n,3);assert.equal(h.story.step,2);
});
test("the lane can be left and come back to",()=>{
  const h=open("wrecks",{take:1});h.b.wait(4);h.b.tap("jump");h.b.wait(1);assert.ok(!h.town.bowl);assert.match(h.town.todo,/Skeet/);h.b.press("Back to the game",{x:95.9,z:-433.9},{near:.6});h.b.wait(.2);assert.equal(h.town.bowl?.foe?.name,"Skeet");bowl(h);h.b.wait(.1);assert.equal(h.story.step,2);
});
test("too close is lost and so is too far, and in between is not",()=>{
  const near=open("wrecks",{take:3});follow(near,5);assert.match(near.town.menu?.title??"",/close/i);near.retry();near.b.wait(.2);assert.equal(near.game.hero.ride,"first");
  const far=open("wrecks",{take:3});far.b.wait(45);assert.ok(far.town.menu);
  for(const want of [16,45,70]){const h=open("wrecks",{take:3});follow(h,want);assert.equal(h.town.menu,undefined,want+" m");assert.equal(h.log.retries,0);assert.ok(h.story.step>3)}
});
test("a careful driver still makes the door, and a lost take is rolling again at once",()=>{
  const slow=open("wrecks",{take:8});run(slow,{sprint:false,top:28});assert.equal(slow.town.menu,undefined);assert.equal(slow.story.step,10);
  for(const take of [8,9]){const h=open("wrecks",{take});h.b.wait(60);assert.ok(h.town.menu,"nothing happened at "+take);h.retry();h.b.wait(.1);assert.ok(Math.hypot(h.game.hero.vx,h.game.hero.vz)>20);assert.ok(h.story.chasers.length>=2);run(h);assert.equal(h.story.step,10)}
});
test("getting out of the car sends him back to it",()=>{
  const h=open("wrecks",{take:8});h.b.step({y:-1});for(let i=0;i<240;i++)h.b.step({y:-1});h.b.off();h.b.wait(.3);if(!h.town.menu){assert.match(h.town.todo,/Get back/);assert.equal(h.town.goal,h.story.go("blue"))}
});
for(const take of marks)test("a visit that starts at step "+take+" ends well, and leaves the city as it was",()=>{
  const h=open("wrecks",{take});on(h);for(let i=0;i<40&&!h.log.won;i++)if(h.story.film)h.film();else h.b.wait(.25);
  assert.ok(h.log.won,"stuck at "+h.story.step+" "+h.town.todo);assert.deepEqual([...h.game.sets.keys()].filter(k=>!/^(tenth|frames|view|cross|notice)$/.test(k)),[]);assert.equal(h.story.chasers.length,0);assert.equal(h.story.n.left,undefined);
  for(const c of h.game.cars)assert.ok(!(c.driver==="npc"&&c.goal&&c.goal.v===0),c.id+" still waits");
});
