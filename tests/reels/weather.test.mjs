// Above the Weather, flown with the same stick a visitor has.
import test from "node:test";
import assert from "node:assert/strict";
import { open,through } from "./run.mjs";

const dt=1/60,gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// Take off and go through whatever ring is next.
export const rings=({b,story,town},most=120)=>{
  const end=story.game.time+most;
  while(story.step===1&&!town.menu){assert.ok(story.game.time<end,"still flying rings after "+most+" s, "+story.n.hits+" done");const r=town.games.rings[story.n.next];b.step(b.fly(r,r.y,46))}
};
// Behind him and a little under, the way Ferro says.
export const chase=({b,story,town,game},until,most=160)=>{
  const end=game.time+most;
  while(!until()&&!town.menu){assert.ok(game.time<end,"still chasing after "+most+" s at step "+story.step+", run "+story.n.run);const c=story.go("vale-plane"),d=gap(c,game.hero),v=Math.hypot(c.vx,c.vz)||1,back=26;
    const to={x:c.x-c.vx/v*back,z:c.z-c.vz/v*back};b.step(b.fly(to,Math.max(9,c.y-5),Math.max(26,Math.min(64,46+(d-60)*.5))))}
};
// Out over the tower, and down on a parachute.
export const jump=({b,story,town,game},how={})=>{
  const roof={x:71,z:176};chase({b,story,town,game},()=>story.n.cans);let end=game.time+90;
  while(game.riding){assert.ok(game.time<end,"never got over the tower");if(gap(game.hero,roof)<(how.from??70)){b.step({jump:true});b.step()}else b.step(b.fly(roof,215,40))}
  end=game.time+60;
  while(story.step===5&&!town.room){assert.ok(game.time<end,"still in the air: "+[game.hero.x,game.hero.y,game.hero.z,game.hero.state]);const h=game.hero;
    if(h.ground)return false;if(h.state!=="chute"){b.step({jump:h.vy<-6});b.step();continue}
    const d=how.miss?90:gap(h,roof);b.step(how.miss?{y:1,view:Math.PI/2}:{y:d>2?Math.min(1,d/12):0,view:Math.atan2(roof.x-h.x,roof.z-h.z)})}
  return true;
};
export const tops=({b,story,film})=>{
  b.press("Open the roof door",{x:65,z:165.4,y:113.2},{seconds:30});film();b.press("Take the film cans",{x:59.4,z:179.6,y:113.2},{seconds:30});film();assert.ok(!story.film);
};
const play=h=>{h.film();rings(h);h.film();chase(h,()=>h.story.step>=5);jump(h);tops(h)};
