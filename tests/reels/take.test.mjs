import test from "node:test";
import assert from "node:assert/strict";
import { enter,field,find,hold,kerb,limit,line,me,pace,Race,ring,spot } from "../../city/reels/race.ts";
import { words } from "../../city/words/take.ts";
import { city,open } from "./run.mjs";

const r=ring(city),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
// A pair of hands with the same keys as anybody. `skill` is how much of the road's limit is used, `shaky` how far the hands wander.
export function racer(h,{skill=.9,shaky=.1,tyre="Medium",pits=[2,3],boost=true}={}){
  const {b,story:s,game:g,town}=h,log={places:[],worst:0,stops:0};let last=0,at=-1,stopped=0,held=false;
  const lap=()=>s.n.lap??1;
  return {log,step(){
    const c=g.vehicle("nine");if(town.menu){const row=town.menu.rows.find(o=>o.text===tyre);if(row)row.act();b.step();return}
    if(!c||g.hero.ride!=="nine"){b.step();return}
    const p=find(r,c,at);at=p.d<25?p.s:-1;if(s.n.place!==last&&s.n.place){last=s.n.place;log.places.push(last+"@"+g.time.toFixed(0))}
    const v=Math.hypot(c.vx,c.vz),near=(p.s%r.total+r.total)%r.total,left=r.total-near,wear=s.n.wear??0,wet=s.air.wet,t=g.time;
    let to=spot(r,near+8+v*.42,line(r,near+8+v*.42)*.9+shaky*6*Math.sin(t*.9)),want=limit(r,near+v*.25,hold(wet>.3?"wet":"medium",wear,wet))*pace("medium",wear,wet)*skill;
    // Round whoever is in the way.
    for(const o of g.cars)if(o.id.startsWith("r-")){const dx=o.x-c.x,dz=o.z-c.z,f=dx*Math.sin(c.yaw)+dz*Math.cos(c.yaw),l=dx*Math.cos(c.yaw)-dz*Math.sin(c.yaw);if(f>2&&f<6+v*.5&&Math.abs(l)<2.6){const q=find(r,o,at),k=q.o>0?-1:1;to=spot(r,near+8+v*.42,q.o+k*3.6)}}
    // Into the pits on the laps he has picked.
    const due=pits[stopped]===lap()&&left<300||pits[stopped]===lap()-1&&near<30;
    if(due){const way=[[23,-500],[20,-488],[15,-474],[7.5,-463],[7.5,-450]].find(q=>q[1]>c.z+3);if(c.z<-440&&c.z>-520&&Math.abs(c.x-22)<30&&way){to={x:way[0],z:way[1]};const d=Math.max(0,-455-c.z);want=c.z>-456?0:Math.min(c.z<-486?17:11,Math.sqrt(2*11*d)+1.5)}else want=Math.min(want,Math.sqrt(2*16*Math.max(0,left-66))+12)}
    if(town.todo==="Hold it there")held=true;else if(held){held=false;stopped++;log.stops++;return b.step({y:1,view:c.yaw})}
    if(!due&&near<60&&c.x<20){to={x:c.z<-432?10:26,z:c.z+16}}
    const off=wrap(Math.atan2(to.x-c.x,to.z-c.z)-c.yaw);
    b.view=c.yaw;b.step({x:clamp(-off*2.6,-1,1),y:v<want?1:v>want+2?-1:0,sprint:boost&&Math.abs(off)<.25&&v<want-1});
  }};
}

const drive=(how,b,secs=600)=>{const h=open("take",{limit:900,...how}),p=racer(h,b);h.film();for(let i=0;i<secs*60&&h.story.step<6&&!h.town.menu?.title?.match(/x/);i++){if(h.town.menu?.rows[0].text==="One more take")h.retry();p.step()}return {...h,p}};
const key=h=>JSON.stringify([h.game.cars.filter(c=>c.driver!=="npc"&&h.story.fleet.has(c.id)).map(c=>[c.id,c.model,c.x.toFixed(2),c.z.toFixed(2),c.yaw.toFixed(2),c.driver]).sort(),[...h.story.extras].sort(),h.story.n.place]);

test("the field races itself: places change, nobody drives through anybody and everybody stops for tyres",()=>{
  let n=7;const rng=()=>(n=n*16807%2147483647)/2147483647,him=enter(me,-20,-4),race=new Race(r,3,him,field.map((d,i)=>enter(d,-5-i*5,i%2?-4:4)),rng);race.go=true;let swaps=0,was="",touch=0;
  for(let i=0;i<60*170;i++){race.wet=i>3600?Math.min(1,(i-3600)/900):0;race.step(1/60);him.want=limit(r,him.s,hold(race.wet>.5?"wet":"medium",0,race.wet))*.93;him.tyre=race.wet>.5?"wet":"medium";him.aim=line(r,him.s)*.8;race.roll(1/60,race.all);
    const l=race.order.map(q=>q.who.id).join();if(was&&l!==was)swaps++;was=l;
    if(race.time>14)for(const [k,a] of race.cars.entries())for(const b of race.cars.slice(k+1))if(Math.abs(a.s-b.s)<2.5&&Math.abs(a.o-b.o)<1.4&&!a.gate&&!b.gate&&!a.halt&&!b.halt)touch++}
  assert.ok(swaps>=8,"only "+swaps+" changes of order");assert.ok(touch<120,"cars inside each other for "+touch+" ticks");for(const c of race.cars)assert.ok(c.stops>0,c.who.id+" never stopped")});

test("a good clean race is won inside the first two takes, with the ferry told in order and the traffic home again",()=>{
  const before=open("take").game.cars.length,h=drive({},{skill:.9,shaky:.1});assert.ok(h.story.step>=6,"never finished: "+h.town.todo);assert.ok(h.log.retries<=1,h.log.retries+" retries");
  assert.ok(h.p.log.places.length>=5,"places: "+h.p.log.places);const ferry=h.log.lines.filter(l=>l.startsWith("take-ferry"));assert.deepEqual(ferry,[...ferry].sort((a,b)=>+a.split("-")[2]-+b.split("-")[2]));assert.ok(new Set(ferry).size>=9,"ferry "+ferry);
  assert.ok(h.game.time>170&&h.game.time<330,"it took "+h.game.time);assert.equal(h.game.cars.filter(c=>c.driver==="npc"&&!["boat","launch","jetski","tug"].includes(c.model)).length,0);
  h.film();h.story.place(38.4,-458,-1.5);h.b.wait(.3);for(let i=0;i<8&&!h.log.won;i++)h.film();assert.ok(h.log.won);
  assert.ok(Math.abs(h.game.cars.length-before)<=1,"cars "+before+" then "+h.game.cars.length);assert.equal(h.story.extras.size,0);assert.equal(h.story.fleet.size,0);assert.equal(h.game.vehicle("taxi"),undefined);assert.ok(!h.story.n.turn&&!h.story.n.slow)});

test("a clumsy driver who keeps trying gets a podium",()=>{const h=drive({},{skill:.8,shaky:.5,boost:false});assert.ok(h.story.step>=6);assert.ok(h.log.retries<=3,h.log.retries+" retries")});

test("every mark starts the same world, cold, twice",()=>{for(const take of [1,3,4,5,7]){const a=open("take",{take}),b=open("take",{take});a.b.wait(.5);b.b.wait(.5);assert.equal(a.story.step,take);assert.equal(key(a),key(b));assert.ok(a.game.vehicle("nine"))}});

test("the wrong things: out of the car, into the sea, or doing nothing",()=>{
  const a=open("take",{take:3});a.b.wait(1);a.game.hero.ride="";a.game.hero.state="foot";a.game.put(a.game.vehicle("nine"),400,300,0);a.b.wait(6);const c=a.game.vehicle("nine");assert.ok(Math.hypot(c.x-a.game.hero.x,c.z-a.game.hero.z)<30,"the car stayed away");
  const b=open("take",{take:3});for(let i=0;i<300&&!b.town.menu;i++)b.b.wait(1);assert.ok(b.town.menu,"standing still never ends the take");b.retry();assert.equal(b.story.step,3)});

test("the ending says every line, in order, one at a time, and each film can be skipped to the next",()=>{
  const h=open("take",{take:7,films:"watch"});h.b.wait(1);h.story.place(38.4,-458,-1.5);h.b.wait(.3);let spoken=0;const {game:g,story:s}=h;let until=0;h.b.watch.push(()=>{if(s.line&&s.line.until!==until){assert.ok(s.line.until>=until);until=s.line.until;spoken++}});
  const from=g.time;while(!h.log.won)h.film();const ids=Object.keys(words).filter(k=>/take-(live|read|meter|owners|home)-/.test(k));assert.deepEqual(h.log.lines.filter(l=>ids.includes(l)),ids);assert.equal(spoken>=ids.length,true);assert.ok(g.time-from<190,"it runs "+(g.time-from));
  const k=open("take",{take:7});k.b.wait(1);k.story.place(38.4,-458,-1.5);k.b.wait(.3);const steps=[];while(!k.log.won){const at=k.story.step;steps.push(at);while(k.story.film&&k.story.step===at&&k.story.film.age<=.6)k.b.step();k.b.step({act:true});k.b.step()}assert.deepEqual([...new Set(steps)],[8,9,10,11,12])});
