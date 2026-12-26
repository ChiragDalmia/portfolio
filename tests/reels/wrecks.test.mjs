// "Fake Wrecks", played with the buttons a visitor has: a bowling duel, a tail, a talk and a run for a door.
import test from "node:test";
import assert from "node:assert/strict";
import { aims,ball,Bowl,line,how } from "../../city/bowl.ts";
import { route } from "../../city/trail.ts";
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
// Down the strip on the gas, round whatever is in the way. With `look` off he holds his line until the corner, like somebody with one key.
export function run(h,{sprint=true,top=60,look=110}={}){
  const {b,story:s,game:g,town}=h,way=[{x:28,z:318},{x:8,z:349},{x:-240,z:350},{x:-262,z:372},{x:-262,z:396}],cart=()=>s.n.cart&&g.sets.get("cart");let i=0,n=0,held=0;const from=s.step;
  while(!s.film&&!town.menu&&s.step>=6&&s.step<=9&&n++<60*90){
    const p=g.hero;while(i<3&&(i===0?p.z>way[0].z-(p.vz*.25):i===1?p.x<20:p.x<-236))i++;
    const v=Math.hypot(p.vx,p.vz),fx=p.vx/(v||1),fz=p.vz/(v||1),bad=[];let to=way[i],dodge=0;
    // A row of what he is about to meet, and the nearest gap in it.
    if(look&&v>14&&i){for(const c of g.cars){if(c===g.riding)continue;const dx=c.x-p.x,dz=c.z-p.z,f=dx*fx+dz*fz,a=dx*fz-dz*fx,rush=v-(c.vx*fx+c.vz*fz);if(f>0&&f<Math.min(60,rush*1.5+4)&&Math.abs(a)<3)dodge+=(a>0?-1:1)*(1-f/70)}dodge=clamp(dodge,-1,1)*.22}
    if(look&&v>14&&!i){
      const l=g.cars.filter(c=>c!==g.riding).map(c=>[c,/bus|camper/.test(c.model)?Math.abs(Math.sin(c.yaw))*4.6+1.2:1.1]),t=cart();if(t)l.push([{x:t.x,z:t.z,vx:s.n.cv??0,vz:0},1.2]);
      for(const [c,half] of l){const dx=c.x-p.x,dz=c.z-p.z,f=dx*fx+dz*fz,rush=v-(c.vx*fx+c.vz*fz),k=f/rush;if(f<=0||f>look||rush<3||k>2.6)continue;const a=dx*fz-dz*fx+(c.vx*fz-c.vz*fx)*k;bad.push([a-half-1.5,a+half+1.5])}
      const free=q=>!bad.some(([lo,hi])=>q>lo&&q<hi);if(!free(0)){let best=0;for(let q=.5;q<18&&!best;q+=.5)for(const e of [q,-q])if(!best&&free(e)&&p.x+e>18&&p.x+e<38)best=e;dodge=clamp(best*.35,-1,1)*.2;to={x:p.x+fx*30,z:p.z+fz*30}}
    }
    const want=look||i?Math.atan2(to.x-p.x,to.z-p.z)+dodge:0,off=Math.atan2(Math.sin(want-p.yaw),Math.cos(want-p.yaw)),d=gap(p,way[i]),slow=i===1?26:i===3?21:i===4?18:i===0&&d<44||i===2&&d<46?Math.sqrt(26*26+2*12*Math.max(0,d-6)):top;
    // Nose against something: back off it, wheels the other way.
    held=v<2&&s.n.left<33?held+1:held>45?held+1:0;if(held>45){if(held>110)held=0;b.step({x:clamp(off*2.6,-1,1),y:-1,view:p.yaw});continue}
    b.step({x:clamp(-off*2.6,-1,1),y:v<slow?1:v>slow+3?-1:0,sprint:sprint&&v>10&&Math.abs(off)<.15&&slow>40,view:p.yaw});
  }
  return from;
}
const pass=h=>{while(h.story.film)h.film()};
export function play(h){
  pass(h);bowl(h);h.b.wait(.1);pass(h);follow(h);pass(h);h.b.off();h.b.press("Talk",()=>h.story.who("mover"));pass(h);h.b.board("blue");h.b.wait(.1);pass(h);run(h);h.b.wait(.05);
}

const marks=[1,3,4,6,8,9,10];
// From wherever he is to the end. The traffic depends on everything before it, so the drive gets a second take.
const on=(h,from=0)=>{const s=h.story;if(s.film)pass(h);if(s.step===1&&from<=1){bowl(h);h.b.wait(.1);pass(h)}if(s.step===3){follow(h);pass(h)}if(s.step===4){if(h.game.riding)h.b.off();h.b.press("Talk",()=>s.who("mover"));pass(h)}if(s.step===6){h.b.board("blue");h.b.wait(.1);pass(h)}if(s.step>=8){run(h);if(h.town.menu){h.retry();run(h)}h.b.wait(.05)}};

test("won at the first try by somebody who can play",()=>{
  const r=through("wrecks",play,{seconds:200});assert.equal(r.retries,0);
});
test("watched from end to end it is under five minutes, and nobody talks over anybody",()=>{
  const spoke=[];let met=false;const r=through("wrecks",h=>{let was;h.b.watch.push(()=>{const p=h.game.hero,o=h.game.vehicle("wr-bus");if(h.story.step===8&&p.z>170&&p.z<210&&o&&Math.abs(o.x-p.x)<14)met=true;const l=h.story.line;if(l&&l!==was){if(was)assert.ok(h.game.time>=Math.min(was.until,was.cut??1e9)-.02,l.id+" over "+was.id);was=l;spoke.push(l.id)}else if(was&&!l)was.cut=h.game.time});play(h)},{seconds:300,films:"watch"});
  assert.ok(r.time<270,"took "+r.time);assert.ok(met,"no bus at Ledger Street");for(const id of ["lane-1","lane-4","tip-3","keys-1","keys-4","strip-1","strip-3","strip-4","proof-2","proof-5"])assert.equal(said(r.lines,"wrecks-"+id),1,id);
});
test("Skeet knocks down exactly what he says he will",()=>{
  for(const n of Object.keys(aims).map(Number)){const b=new Bowl(7);b.against("Skeet",[n,0,0,0,0]);for(let i=0;b.theirs&&i<900;i++)b.step(1/60,{x:0,act:false});assert.deepEqual(b.foe.rolls,[n]);assert.equal(b.phase,"aim");assert.equal(b.standing,10)}
});
// Throws that knock down what he says, whatever the lane thinks of them.
function score(h,frames){
  const {b,town}=h;let left=[...frames.flat()],n=0;
  while(town.bowl&&!town.menu&&n++<60*150){const l=town.bowl;if(l.theirs||l.phase!=="aim"||!l.armed){b.step();continue}const want=left.shift();b.step({act:true});l.throw(0,0);const up=l.pins.filter(p=>!p.down);up.slice(0,want).forEach(p=>{p.down=true;p.tilt=2});Object.assign(l,{gutter:!want,x:0,z:40,phase:"settle",still:0})}
}
test("a decent first game is decided by the last ball, and won",()=>{
  for(const game of [[[9,0],[8,0],[9,0],[9,0],[8,0]],[[6,1],[7,0],[5,2],[6,2],[4,3]],[[3,2],[4,1],[9,0],[7,1],[7,0]],[[9,1],[7,2],[10],[8,1],[7,0]]]){
    const h=open("wrecks",{take:1});let need;h.b.watch.push(()=>{const l=h.town.bowl;if(l&&l.foe?.rolls.length===5&&!l.theirs&&need===undefined)need=l.his-l.live});
    score(h,game);h.b.wait(.1);assert.ok(need>=5&&need<=9,"the last frame needed "+need+" after "+JSON.stringify(game));assert.equal(h.story.step,2,JSON.stringify(game));
  }
});
test("a lost game starts again at the fourth frame",()=>{
  const h=open("wrecks",{take:1});score(h,[[7,0],[8,0],[6,0],[7,0],[1,1]]);h.b.wait(.1);assert.ok(h.town.menu);h.retry();const l=h.town.bowl;
  assert.deepEqual(l.rolls,[[7,0],[8,0],[6,0],[]]);assert.equal(l.foe.rolls.length,3);const at=h.game.time;score(h,[[7,0],[5,0]]);h.b.wait(.1);assert.equal(h.story.step,2);assert.ok(h.game.time-at<30);
});
test("he only talks about the gutter when it was one",()=>{
  for(const [ball,family] of [[[9,"miss"],/miss/],[[0,0],/gutter/]]){const h=open("wrecks",{take:1}),{b,town}=h;b.wait(8);const l=town.bowl;assert.ok(!l.theirs);
    if(ball[0]){l.rolls=[[9]];l.pins.forEach((p,i)=>{if(i){p.down=p.out=true}});l.throw(0,0);Object.assign(l,{x:0,z:40,phase:"settle",still:0,gutter:false})}else{l.throw(0,0);Object.assign(l,{z:40,phase:"settle",still:0,gutter:true})}
    b.wait(4);const said=h.log.lines.filter(n=>/gutter|miss/.test(n));assert.equal(said.length,1);assert.match(said[0],family)}
});
test("somebody who only finds the gutter beats him at the third try",()=>{
  const h=open("wrecks",{take:1});let n=0;while(h.story.step===1&&n++<4){const at=h.game.time;bowl(h,{at:.13,power:.5});h.b.wait(.1);assert.ok(h.game.time-at<90,"a game took "+(h.game.time-at));if(h.town.menu)h.retry()}
  assert.equal(n,3);assert.equal(h.story.step,2);
});
test("the lane can be left and come back to",()=>{
  const h=open("wrecks",{take:1});h.b.wait(4);h.b.tap("jump");h.b.wait(1);assert.ok(!h.town.bowl);assert.match(h.town.todo,/Skeet/);h.b.press("Back to the game",{x:95.9,z:-433.9},{near:.6});h.b.wait(.2);assert.equal(h.town.bowl?.foe?.name,"Skeet");bowl(h);h.b.wait(.1);assert.equal(h.story.step,2);
});
test("how to bowl stays on the screen until the first ball is thrown, comes back with the nagging, and is there again for whoever has been away",()=>{
  const h=open("wrecks",{take:1}),{b,town,game:g}=h,shown=()=>g.time<=(town.note?.until??0)&&town.note.text===how,mine=()=>{let n=0;while((town.bowl.theirs||town.bowl.phase!=="aim"||!town.bowl.armed)&&n++<1800)b.step()};
  const first=()=>{mine();b.wait(.1);for(let i=0;i<20;i++){b.wait(.5);assert.ok(shown(),"gone after "+i/2+" s")}const was=town.bowl.rolls.flat().length;for(let i=0;i<40;i++)b.step({act:true});assert.ok(shown());b.step();b.wait(.8);assert.ok(!shown(),"in the way of the ball");mine();assert.ok(town.bowl.rolls.flat().length>was)};
  first();b.wait(5);assert.ok(!shown());b.wait(2.3);assert.ok(shown(),"no help with the nagging");
  b.tap("jump");b.wait(1);assert.ok(!town.bowl);b.press("Back to the game",{x:95.9,z:-433.9},{near:.6});first();
});
test("too close is lost and so is too far, and in between is not",()=>{
  const near=open("wrecks",{take:3});follow(near,5);assert.match(near.town.menu?.title??"",/close/i);near.retry();near.b.wait(.2);assert.equal(near.game.hero.ride,"first");
  const far=open("wrecks",{take:3});far.b.wait(45);assert.ok(far.town.menu);
  for(const want of [16,45,70]){const h=open("wrecks",{take:3});follow(h,want);assert.equal(h.town.menu,undefined,want+" m");assert.equal(h.log.retries,0);assert.ok(h.story.step>3)}
});
// The clock is the promise of the scene: it only ever counts down, one second at a time.
const clocked=h=>{let was;h.b.watch.push(()=>{const n=h.story.n.left;if(was!==undefined&&n!==undefined&&h.story.step>=8&&!h.town.menu)assert.ok(Math.abs(was-n)<.05,"the clock went from "+was+" to "+n+" at step "+h.story.step);was=h.town.menu?undefined:n});return h};
test("the arrows lead down the strip, and the clock never jumps",()=>{
  const h=clocked(open("wrecks",{take:8})),{game:g,town}=h;for(const z of [-436,-300,-60,120,220,290]){Object.assign(g.hero,{x:28,z});for(const p of route(g.plan,{...g.hero,ride:"hatch"},town.goal,g.cars))assert.ok(Math.abs(p.x-28)<12||p.z>300,"from "+z+" they turn off at "+[p.x,p.z])}
  const k=clocked(open("wrecks",{take:8}));let left;k.b.watch.push(()=>{left=k.story.n.left??left});run(k);assert.equal(k.story.step,10);assert.ok(left>8&&left<20,"left "+left);
});
test("the garage counts by any street, in time",()=>{
  const h=clocked(open("wrecks",{take:8})),{b,story:s,town}=h;b.until(()=>!!s.film||s.step>9,{x:-262,z:384},{near:.1,seconds:60});if(town.menu){h.retry();b.path=[];b.until(()=>!!s.film,{x:-262,z:384},{near:.1,seconds:60})}
  assert.equal(s.step,10,town.menu?.title??town.todo);assert.ok(h.log.retries<2);
});
test("whoever holds his line down the strip runs into three things, and whoever steers does not",()=>{
  const bumps=look=>{const h=open("wrecks",{take:8}),at=[];h.b.watch.push(()=>{for(const e of h.game.events)if(e.kind==="crash"&&e.force>.3&&gap(e,h.game.hero)<5&&h.game.hero.z<250)at.push(h.game.hero.z)});run(h,{look});return [[-330,-180],[-20,40],[200,250]].map(([a,b])=>at.some(z=>z>a&&z<b))};
  assert.deepEqual(bumps(0),[true,true,true]);assert.ok(bumps(110).filter(Boolean).length<2);
});
test("nobody is wedged between the bus and the camper",()=>{
  for(const x of [20,24,28,32,36]){
    const h=open("wrecks",{take:8}),{b,game:g,story:s}=h;s.place(x,60,0,"blue");for(const o of [s.go("blue"),g.hero])o.vz=44;s.n.roll=1;s.n.cart=s.n.trolley=2;let at=0;
    b.until(()=>{if(g.hero.z>215)at||=g.time;return g.hero.z>262},{x:28,z:300},{near:.1,seconds:30});assert.ok(g.time-at<6,"from "+x+" it took "+(g.time-at));
  }
});
test("traffic makes him late, but only the sedans can box him in",()=>{
  for(const npc of [true,false]){const h=open("wrecks",{take:8}),{b,game:g,story:s}=h;b.until(()=>g.hero.z>-380,{x:28,z:300},{near:.1,seconds:20});
    for(let i=0;i<60*7&&!h.town.menu;i++){const c=s.go("blue");for(const o of [c,g.hero])o.vx=o.vz=0;s.chasers.slice(0,2).forEach((o,n)=>g.put(o,c.x+(n?7:-7),c.z,0).driver="goon");for(const o of g.cars)if(o.driver==="npc"&&gap(o,c)<20)g.put(o,o.x+60,o.z,0);if(npc)s.car("lorry","camper",c.x,c.z+9,1.57,"#fff").driver="npc";b.step()}
    assert.equal(h.town.menu?.title,npc?undefined:"Boxed in")}
});
test("a film can be left in any shot, and the story goes on from the same place",()=>{
  for(const [take,...shots] of [[0,2,5],[1,1,3],[4,1,4],[6,1,2],[9,1,3,5]])for(const i of shots){
    const h=open("wrecks",{take}),{b,story:s}=h;if(take){if(take===1)bowl(h);if(take===4){if(h.game.riding)b.off();b.press("Talk",()=>s.who("mover"))}if(take===6)b.board("blue");if(take===9)run(h);b.wait(.1)}
    assert.ok(s.film,"no film after "+take);const at=s.step;while(s.film.i<i||s.film.t<.7)b.step();while(s.film&&s.step===at){b.step({act:true});b.step()}
    assert.equal(s.n.slow??1,1);if(take<9){assert.equal(s.step,at+1);on(h,s.step)}for(let n=0;n<40&&!h.log.won;n++)if(s.film)h.film();else b.wait(.25);assert.ok(h.log.won,"stuck at "+s.step+" after shot "+i+" of film "+at);
  }
});
test("he is behind the wheel in the picture, and the car is where the talk is",()=>{
  const h=open("wrecks",{take:3,films:"watch"}),{story:s,b}=h;follow(h);assert.equal(s.step,4);b.off();b.press("Talk",()=>s.who("mover"));b.step();while(s.film){assert.ok(gap(s.go("blue"),{x:20.2,z:-460})<.3,"the car is at "+[s.go("blue").x,s.go("blue").z]);b.step()}
  b.board("blue");b.wait(.1);assert.ok(s.film);while(s.film){assert.equal(s.go("blue").driver,"hero");b.step()}
});
test("a careful driver still makes the door, and a lost take is rolling again at once",()=>{
  const slow=open("wrecks",{take:8});run(slow,{sprint:false,top:36});if(slow.town.menu){slow.retry();run(slow,{sprint:false,top:36})}assert.equal(slow.story.step,10);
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
test("the screen has the score from the first ball, and says what the last one is worth",()=>{
  const h=open("wrecks",{take:1}),said=new Set();h.b.watch.push(()=>{if(h.town.bowl)said.add(h.town.todo)});h.b.wait(.1);assert.equal(h.town.todo,"Beat Skeet. You 0, Skeet 0");
  score(h,[[9,0],[8,0],[9,0],[9,0],[8,0]]);const last=[...said].filter(t=>/ it$/.test(t));assert.ok([...said].some(t=>/^Beat Skeet. You 9, Skeet \d+$/.test(t)));assert.match(last[0]??"",/^You \d+, Skeet \d+\. (One pin wins|[2-9] pins win) it$/);
});
test("Skeet performs at least two balls in every take, and says nothing twice",()=>{
  const h=open("wrecks",{take:1});for(let take=1;take<4;take++){
    const seen=new Set();h.b.watch[1]=()=>{const b=h.town.bowl;if(b?.theirs&&h.story.now.view(h.story,1.8))seen.add(b.foe.rolls.length)};bowl(h,{at:.13,power:.5});h.b.wait(.1);assert.ok(seen.size>1,seen.size+" in take "+take);if(h.town.menu)h.retry();
  }
  assert.equal(h.story.step,2);const l=h.log.lines.filter(n=>/wrecks-(gutter|miss|strike|call|grip|one)/.test(n));assert.ok(l.length>5);assert.equal(new Set(l).size,l.length,l.join(" "));
});
test("whoever came too close is told so, and is not asked for more pedal",()=>{
  const h=open("wrecks",{take:3});follow(h,5);const n=h.log.lines.length;h.retry();h.b.wait(6);const l=h.log.lines.slice(n);assert.equal(l[0],"wrecks-back-1");assert.ok(!l.some(id=>/-far-/.test(id)),l.join(" "));
});
test("the blue car is the one he gets, whatever he owns and has parked beside it",()=>{
  const h=open("wrecks",{take:6}),g=h.game,own=g.cars.find(c=>c.driver==="npc"),p=g.hero;g.put(own,p.x+.6,p.z,0).driver="";own.mine=true;h.b.wait(.1);assert.equal(g.prompt?.text,"Get in the blue car");h.b.tap("act");h.b.wait(.2);assert.equal(g.hero.ride,"blue");
});
test("the last goal says right only until he has turned",()=>{
  const h=open("wrecks",{take:9}),said=[];h.b.watch.push(()=>{const t=h.town.todo;if(h.story.step===9&&t!==said.at(-1))said.push(t)});run(h);assert.deepEqual(said,["Right, and under Nana's door","Under Nana's door"]);
});
test("the way out of the wash is clear of people",()=>{
  const h=open("wrecks",{take:1,films:"watch"});let met=0,seen=0;h.b.watch.push(()=>{const f=h.story.film;if(h.story.step!==2||f?.i!==3)return;seen++;const c=h.story.go("blue");if(h.game.actors.some(a=>gap(a,c)<2))met++});bowl(h);h.b.wait(.1);h.film();assert.ok(seen>60);assert.equal(met,0);
});
test("running into the cart sounds like a hit, and nothing on the strip sounds like a line from the past",()=>{
  const h=open("wrecks",{take:8});run(h,{look:0});const cues=h.log.events.filter(e=>e.kind==="cue").map(e=>e.what);assert.ok(cues.includes("hit"),cues.join(" "));assert.ok(!cues.includes("back"));
});
test("the ball rolls down the lane about its middle, and never digs itself in",()=>{
  const {town,b,story:s}=open("wrecks"),g=town.game;s.home();town.close();b.wait(.2);town.lane();const bowl=town.bowl,seen=[];b.watch.push(()=>{const o=g.items.find(o=>o.kind==="ball");if(o&&town.bowl?.phase==="roll")seen.push([o,town.bowl.z])});
  b.wait(.2);while(bowl.phase!=="power"||bowl.power<.6)b.step({act:true});for(let i=0;i<400&&bowl.phase!=="aim";i++)b.step();assert.ok(seen.length>40);let turn=0;
  for(const [o,z] of seen){const y=o.y+ball.r*Math.cos(o.tilt),deep=o.z+ball.r*Math.sin(o.tilt);assert.ok(Math.abs(y-ball.r-g.world.land(o.x,deep))<.2,"its middle is at "+y.toFixed(2));assert.ok(Math.abs(deep-(line.z-z-.1))<1e-6);assert.ok(o.tilt<=turn,"rolls backwards");turn=o.tilt}assert.ok(turn<-9);
});
