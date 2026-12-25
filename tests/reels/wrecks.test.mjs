// "Fake Wrecks", played with the buttons a visitor has: a bowling duel, a tail, a talk and a run for a door.
import test from "node:test";
import assert from "node:assert/strict";
import { open,through } from "./run.mjs";

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),said=(l,id)=>l.filter(n=>n===id).length;
// Five frames. `at` is where he aims a fresh rack, and a gutter player never aims at all.
export function bowl(h,{at=.012,power=.78}={}){
  const {b,town,story}=h;let n=0;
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

test("won at the first try by somebody who can play",()=>{
  const r=through("wrecks",play,{seconds:330});assert.equal(r.retries,0);console.log("wrecks in "+r.time.toFixed(0)+" s with films skipped");
});
