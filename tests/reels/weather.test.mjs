// Above the Weather, flown with the same stick a visitor has.
import test from "node:test";
import assert from "node:assert/strict";
import { open,through } from "./run.mjs";

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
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
  const roof={x:71,z:176},step=story.step;let end=game.time+60;
  while(game.riding){assert.ok(game.time<end,"never got over the tower");if(gap(game.hero,roof)<(how.from??70)){b.step({jump:true});b.step()}else b.step(b.fly(roof,215,42))}
  end=game.time+60;
  while(story.step===step&&!town.room){assert.ok(game.time<end,"still in the air: "+[game.hero.x,game.hero.y,game.hero.z,game.hero.state]);const h=game.hero;
    if(h.ground)return;if(h.state!=="chute"){b.step({jump:h.vy<-6});b.step();continue}
    const d=gap(h,roof);b.step(how.miss?{y:1,view:-Math.PI/2}:{y:d>2?Math.min(1,d/12):0,view:Math.atan2(roof.x-h.x,roof.z-h.z)})}
};
export const tops=({b,story,film})=>{
  for(const [todo,x,z] of [["Open the roof door",65,165.4],["Play the film",63.5,180.2],["Take the film cans",59.4,179.6],["Look over the edge",54.7,174.6]]){b.press(todo,{x,z,y:113.2},{seconds:30});film()}
  assert.ok(!story.film);
};
// Down the pavement and away from the square, on foot.
const leave=h=>{for(const z of [208,236,268])if(!h.log.won)h.b.go({x:43,z},2.5,{seconds:30})};
const play=h=>{h.film();rings(h);h.film();chase(h,()=>h.story.step>=5);h.film();jump(h);tops(h);leave(h)};

const lost=(h,title)=>{for(let i=0;i<60*40&&!h.town.menu;i++)h.b.step(typeof title==="function"?title():{});assert.ok(h.town.menu,"nobody called for another take: step "+h.story.step+" "+h.town.todo)};

test("weather can be won with the stick, the button and nothing else",()=>{
  const r=through("weather",play,{seconds:260});assert.equal(r.retries,0);
  for(const id of ["weather-ring-1","weather-cloud-4","weather-above-1","weather-chute-1"])assert.ok(r.lines.includes(id),"nobody said "+id);
  const g=r.town.game;assert.ok(g.vehicle("trainer-plane"),"the trainer is gone for good");assert.equal(g.items.filter(o=>o.kind==="parasol"&&o.y>100).length,0);
  assert.ok(g.hero.y<3&&g.hero.ground,"he is not down in the street");
});
test("every film can be watched, and says all of its lines once",()=>{
  const r=through("weather",play,{seconds:360,films:"watch"}),{lines}=r;
  for(const id of ["lesson-1","lesson-4","follow-1","follow-2","drop-1","drop-2","reels-1","reels-5","reels-7","take-1","bill-1","screens-1","screens-2","screens-3","screens-4","screens-5"])assert.equal(lines.filter(l=>l==="weather-"+id).length,1,id);
  assert.ok(!lines.includes("weather-reels-8"));assert.equal(lines.at(-1),"weather-screens-5");
});
test("no film keeps anybody waiting for more than twenty seconds",()=>{
  const h=open("weather",{films:"watch"}),{b,story:s}=h;for(let at=0;at<15;at++){let t=0;while(s.film&&s.step===at){b.step();t+=1/60}assert.ok(t<=20,"step "+at+" is a film of "+t);if(s.step===at)s.advance()}
});
test("a pupil with slow hands and no feel for it is through the lesson in ninety seconds",()=>{
  const wrap=r=>Math.atan2(Math.sin(r),Math.cos(r)),clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  for(const [lag,noise,keys] of [[.15,.1,false],[.3,.5,false],[.3,.3,true]]){
    const h=open("weather",{limit:100}),{b,story:s,game:g,town}=h;h.film();let hold={},next=0,seed=7;const slip=()=>((seed=seed*16807%2147483647)/2147483647-.5)*noise;
    while(s.step===1){
      if(town.menu)h.retry();
      // Looks a few times a second. Leans until it is over there, pulls while it leans, and never touches the throttle.
      if(g.time>=next){next=g.time+lag;const c=g.riding,r=town.games.rings[s.n.next],off=wrap(Math.atan2(r.x-c.x,r.z-c.z)-c.yaw),up=Math.atan2(r.y-c.y,gap(r,c)),far=Math.abs(off)>.25,q=v=>keys?Math.abs(v)<.25?0:Math.sign(v):v;
        hold=c.ground?{y:1,pitch:Math.hypot(c.vx,c.vz)>27?.6:0}:{x:q(clamp(((far?-Math.sign(off)*1.05:clamp(-off*2,-.6,.6))-c.roll)*1.4,-1,1)+slip()),pitch:q((far&&Math.abs(c.roll)>.5?.6:clamp((up+c.pitch)*2.4,-.6,.6))+slip())}}
      b.step(hold);
    }
    assert.ok(g.time<90&&h.log.retries<2,"took "+g.time+" with "+h.log.retries+" retries");
  }
});
test("full power against the pier is over in seconds, and what he has flown stays flown",()=>{
  const h=open("weather",{take:1}),{b,story:s,town,game:g}=h;b.wait(.3);const i=s.n.next;while(!s.n.hits){assert.ok(g.time<40);const r=town.games.rings[s.n.next];b.step(b.fly(r,r.y,46))}
  Object.assign(g.riding,{x:343,y:0,z:201,yaw:2.56,vx:0,vy:0,vz:0,roll:0,pitch:0,ground:true});const t=g.time;while(!town.menu&&g.time<t+15)b.step({y:1});assert.ok(town.menu,"left there for ever");h.retry();assert.equal(s.step,1);assert.ok(s.n["r"+i],"the ring is forgotten");
});
test("an open throttle alone gets him off the ground, and out through the first ring",()=>{
  const h=open("weather"),{b,story:s}=h;h.film();for(let i=0;i<60*14&&!s.n.hits;i++)b.step({y:s.time<2?1:0});assert.equal(s.n.hits,1);
});
test("getting out of the plane, waiting, or a landing in the wrong place is never the end of it",()=>{
  let h=open("weather"),{b,story:s,town,game:g}=h;h.film();b.off();assert.match(town.todo,/Get back in/);b.wait(8);assert.ok(!town.menu);
  // Two minutes of standing about.
  b.until(()=>gap(g.hero,s.go("trainer-plane"))>38,{x:440,z:-70});b.wait(120);assert.ok(!town.menu,"told off for a walk");b.board("trainer-plane",{seconds:60});rings(h);assert.equal(s.step,2);
  // Jumps out over the bay: the plane is lost, so there is another take, on the runway.
  h=open("weather");({b,story:s,town,game:g}=h);h.film();for(let i=0;i<60*12;i++)b.step(b.fly({x:478,z:400},60,46));b.off();lost(h,{});h.retry();assert.equal(s.step,1);assert.equal(g.hero.ride,"trainer-plane");assert.ok(gap(g.hero,{x:478,z:-104})<3);rings(h);assert.equal(s.step,2);
});
test("whoever lets him go gets another take in the air, just behind him",()=>{
  for(const take of [3,4]){
    const h=open("weather",{take}),{b,story:s,game:g}=h;let left=0;h.b.watch.push(()=>left=Math.max(left,s.n.left??0));
    lost(h);assert.ok(left>9,"no warning");h.retry();assert.equal(s.step,take);assert.ok(g.hero.y>20);
    b.wait(.6);assert.ok(Math.hypot(g.hero.vx,g.hero.vz)>38,"not flying");chase(h,()=>s.step>take);assert.equal(s.step,take+1);
  }
});
test("too long in his mirrors only makes him run, and under his tail there are none",()=>{
  const h=open("weather",{take:3}),{b,story:s,game:g}=h;b.wait(.5);
  const sit=dy=>{let most=0,bolt=0;for(let i=0;i<60*4;i++){const c=s.go("vale-plane"),v=Math.hypot(c.vx,c.vy,c.vz);Object.assign(g.riding,{x:c.x-c.vx/v*22,y:c.y+dy,z:c.z-c.vz/v*22,vx:c.vx,vy:c.vy,vz:c.vz});b.step();most=Math.max(most,s.n.seen);bolt=Math.max(bolt,s.n.bolt)}return [most,bolt]};
  assert.deepEqual(sit(-7),[0,0]);const [most,bolt]=sit(1);assert.ok(most>.9&&bolt>3,most+" "+bolt);assert.ok(!h.town.menu);
});
test("somebody who misses the roof takes the lift, and so did Invoice",()=>{
  const h=open("weather",{take:6,films:"watch"}),{b,story:s,town}=h;jump(h,{miss:true});b.wait(4);assert.match(town.todo,/lift/);
  b.press("Go into Crown Tower",{x:52,z:176},{seconds:200});assert.match(town.todo,/lift/);const at=town.room.mark("lift"),to=town.goal;assert.ok(gap(to,at)<1,"the lobby points somewhere else");b.press("Take the lift",at,{near:.4});b.wait(1);assert.equal(s.step,7);tops(h);assert.ok(h.log.lines.includes("weather-reels-8"));
});
test("the lesson says one thing at a time, and says it again to whoever is still on the grass",()=>{
  const h=open("weather"),{b,story:s,town,game:g}=h,said=[];h.film();b.wait(34);assert.match(town.todo,/Open the throttle/);assert.ok(h.log.lines.includes("weather-wait-1"),"Ferro has given up on him");
  while(!s.n.hits){assert.ok(g.time<120);const r=town.games.rings[s.n.next];if(said.at(-1)!==town.todo)said.push(town.todo);b.step(b.fly(r,r.y,46))}
  assert.deepEqual(said.slice(0,3),["Open the throttle","Straight down the runway","Pull back to lift off"]);
  // The next ring ends whatever was still being said about the last one.
  s.line={id:"weather-miss-1",who:"ferro",name:"",text:"",until:g.time+90};s.free=g.time+90;const n=s.n.hits;while(s.n.hits===n){assert.ok(g.time<160);const r=town.games.rings[s.n.next];b.step(b.fly(r,r.y,46))}
  assert.ok(!s.line?.id.startsWith("weather-miss"));
});
test("a take in the sky has flying speed from its first frame, and nobody calls it a stall",()=>{
  for(const take of [3,4,6]){const h=open("weather",{take}),{b,game:g}=h;for(let i=0;i<60*2;i++){b.step();const c=g.riding;assert.ok(Math.hypot(c.vx,c.vy,c.vz)>30&&!c.ground,"take "+take+" frame "+i)}assert.ok(!h.log.lines.some(l=>l.includes("stall")))}
});
test("the red smoke is behind Vale while he flies, and the wipers get their laugh before the quiet",()=>{
  const h=open("weather",{take:3}),{story:s,game:g}=h;chase(h,()=>{const p=g.sets.get("smoke"),c=s.go("vale-plane");assert.ok(p&&Math.hypot(p.x-c.x,p.y-c.y,p.z-c.z)<2);return !!s.n.top});
  const top=g.time;let line=0;chase(h,()=>{if(h.log.lines.includes("weather-cloud-3"))line||=g.time;return h.log.lines.includes("weather-above-1")});assert.ok(line&&line<=top+4,"no punchline");assert.ok(g.time-top>5,"no quiet");
  while(s.step<5)chase(h,()=>s.step>=5);h.film();assert.ok(!g.sets.has("smoke"));
});
test("nobody can be seen in a cloud, and the marker stands over Vale and not on him",()=>{
  const h=open("weather",{take:4}),{story:s,town,game:g}=h;let bar=0,none=0;
  chase(h,()=>{const c=s.go("vale-plane"),to=town.goal;if(to)assert.ok(to.y-c.y>4&&gap(to,c)<4);if(s.n.seen===undefined)none++;else{bar++;assert.ok(!s.n.top,"a bar above the clouds")}return !!s.n.top&&s.time-s.n.top>3});
  assert.ok(bar>60&&none>60&&g.hero.y>190);
});
test("Ferro stops saying pull once the parachute is open",()=>{
  const h=open("weather",{take:6}),{b,story:s,game:g}=h;h.film();while(g.riding){if(gap(g.hero,{x:71,z:176})<60){b.step({jump:true});b.step()}else b.step(b.fly({x:71,z:176},215,42))}
  let heard=false;for(let i=0;i<60*12&&!heard;i++){b.step();heard=!!s.line?.id.startsWith("weather-pull")}assert.ok(heard,"nobody said pull");
  b.tap("jump");b.wait(.1);assert.equal(g.hero.state,"chute");assert.ok(!s.line?.id.startsWith("weather-pull"));
});
test("he is in his seat when the scene starts with him already in the trainer",()=>{
  const h=open("weather",{take:1}),{story:s,game:g}=h;h.film();h.b.wait(1);assert.equal(g.hero.ride,"trainer-plane");s.started=false;s.start(0);h.b.wait(.2);h.film();h.b.wait(.5);
  assert.equal(g.hero.ride,"trainer-plane");assert.equal(g.riding.driver,"hero");
});
test("Jump! is a promise: whoever follows the marker and obeys it lands on the roof, however long he falls",()=>{
  const roof={x:71,z:176};
  for(const [y,v] of [[0,42],[0,58],[226,46],[170,46]])for(const late of [.6,1.5,2.5]){
    const h=open("weather",{take:6}),{b,town,game:g}=h;h.film();const end=g.time+40;
    while(!town.todo.startsWith("Jump!")){assert.ok(g.time<end,"never told to jump");const to=town.goal;assert.ok(!y||to.y>g.hero.y-120);b.step(b.fly(to,y||to.y,v))}
    const from=gap(g.hero,roof),up=g.hero.y-113;b.step({jump:true});b.step();assert.ok(!g.riding);
    for(let t=0;g.hero.state!=="chute"&&t<9;t+=1/60)b.step({jump:t>=late&&Math.round(t*60)%2===0});
    while(!g.hero.ground&&g.time<end+40){const d=gap(g.hero,roof);b.step({y:d>2?Math.min(1,d/12):0,view:Math.atan2(roof.x-g.hero.x,roof.z-g.hero.z)})}
    assert.ok(g.hero.y>112,"from "+from.toFixed()+" m off and "+up.toFixed()+" m up, falling for "+late+" s, he came down at "+g.hero.y.toFixed(1));
  }
});
test("a visit that ends in the last film comes back to the film",()=>{const r=through("weather",h=>{h.film();leave(h)},{seconds:80,take:14,films:"watch"});assert.equal(r.lines.at(-1),"weather-screens-5")});
test("below the edge of the roof the way up is the lift, at once",()=>{
  const h=open("weather",{take:6}),{b,town,game:g}=h;h.film();b.wait(.5);b.off();Object.assign(g.hero,{x:47,z:176,y:120,vx:0,vz:0,vy:-9});b.step();assert.doesNotMatch(town.todo,/lift/);
  while(g.hero.y>111)b.step();assert.match(town.todo,/lift/);assert.ok(gap(town.goal,{x:52,z:176})<1);
});
test("the throttle key held into the air is no dive, and the pull wins over it",()=>{
  const h=open("weather",{take:1}),{b,game:g}=h,up=()=>g.riding.y;h.film();const on=(o,t)=>{for(let i=0;i<60*t;i++)b.step(o)};
  while(Math.hypot(g.riding.vx,g.riding.vz)<30)b.step({y:1,pitch:-1});on({y:0,pitch:.8},1.2);assert.ok(!g.riding.ground,"still on the runway");const was=up();on({y:1,pitch:-1},2.5);assert.ok(up()>=was-1,"dived with the throttle key held: "+was+" to "+up());
  on({y:0,pitch:.3},.6);on({},.3);const high=up();on({y:1,pitch:-1},4);assert.ok(up()<high,"the stick is dead");
});
test("Keep climbing is not taken back, How. waits for the door, and four misses are enough remarks",()=>{
  let h=open("weather",{take:4}),{story:s,town,game:g}=h,told=0;chase(h,()=>{if(town.todo==="Keep climbing")told++;else if(told)assert.doesNotMatch(town.todo,/Follow him up/);if(told===5)g.riding.y=Math.min(g.riding.y,158);return !!s.n.top});assert.ok(told>5);
  h=open("weather",{take:7,films:"watch"});h.b.wait(6);assert.ok(!h.log.lines.includes("weather-roof-1"),"said to a closed door");h.b.press("Open the roof door",{x:65,z:165.4,y:113.2},{seconds:30});h.film();const l=h.log.lines;assert.ok(l.indexOf("weather-roof-1")>=0&&l.indexOf("weather-roof-1")<l.indexOf("weather-reels-1"));
  h=open("weather",{take:1});({story:s,town,game:g}=h);const {b}=h;while(!s.n.hits)b.step(b.fly(town.games.rings[s.n.next],town.games.rings[s.n.next].y,46));
  // Eight rings, each passed on the outside.
  for(let i=0,end=g.time+90;i<8;i++){const at=s.n.next;while(s.n.next===at&&g.time<end&&!town.menu){const r=town.games.rings[at];b.step(b.fly({x:r.x+Math.cos(r.yaw)*32,z:r.z-Math.sin(r.yaw)*32},Math.max(30,r.y+12),46))}if(s.n.tip>g.time)assert.match(town.todo,/Slow down/);b.wait(2.5)}
  for(let i=1;i<5;i++)assert.ok(h.log.lines.filter(l=>l==="weather-miss-"+i).length<2,"miss "+i+" again");assert.ok(s.n.miss<=4);
});
test("the city looks up at the screens to the sad refrain, and nobody cheers",()=>{
  const h=open("weather",{take:14,films:"watch",limit:60}),{story:s,log}=h;h.b.wait(.2);assert.equal(s.song,"rain");assert.ok(log.events.some(e=>e.kind==="cue"&&e.what==="music:chorus"));
  h.film();leave(h);h.b.wait(1);assert.ok(log.won);assert.equal(log.events.find(e=>e.kind==="win").force,0);
});
test("he walks out through a street that stares and says nothing, watched or skipped, and after a new visit too",()=>{
  for(const [take,films] of [[14,"watch"],[14,"skip"],[15,"skip"]]){
    const h=open("weather",{take,films,limit:80}),{b,story:s,town,game:g,log}=h,how=take+" "+films;h.film();const from=log.events.length;b.wait(1);
    const folk=g.actors.filter(a=>!g.named.has(a.id)&&a.kind!=="goon"&&a.kind!=="cop"&&gap(a,g.hero)<30);assert.ok(folk.length>35,how+": only "+folk.length+" people");
    assert.ok(folk.every(a=>a.state==="still"&&a.clip!=="up"),how+": somebody has not heard");assert.equal(town.todo,s.missions[s.index+1].call);assert.equal(s.song,"rain");
    leave(h);b.wait(.5);assert.ok(log.won,how+": the square will not let him go");assert.ok(!log.events.slice(from).some(e=>e.kind==="say"&&gap(e,{x:46,z:194})<16),how+": the crowd still has jokes");
    assert.ok(!g.actors.some(a=>a.state==="still"&&!a.fixed),how+": somebody is left standing there");
  }
});
test("nobody drives through the square while the city looks up",()=>{
  for(let k=0;k<6;k++){
    const h=open("weather",{take:13,films:"watch",limit:80}),{b,story:s}=h;b.wait(k*3+.3);const from=h.log.events.length;s.n.done=1;b.wait(.1);assert.equal(s.step,14);h.film();
    assert.deepEqual(h.log.events.slice(from).filter(e=>/break|crash|hit/.test(e.kind)&&gap(e,{x:46,z:190})<14).map(e=>e.kind+" "+e.what),[]);
    const far=h.log.events.slice(from).filter(e=>e.kind==="crash"&&gap(e,{x:46,z:190})<90).length;assert.ok(far<10,"a pile-up round the corner: "+far+" crashes");
  }
});
