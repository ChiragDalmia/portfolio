import test from "node:test";
import assert from "node:assert/strict";
import { enter,field,find,hold,limit,line,me,pace,Race,ring,spot } from "../../city/reels/race.ts";
import { mission } from "../../city/reels/take.ts";
import { words } from "../../city/words/take.ts";
import { fresh,verify } from "../../city/save.ts";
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

test("the field races itself: places change, nobody drives through anybody and everybody stops for tires",()=>{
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

test("whoever leaves the race halfway, shot again, gives the street its traffic back",()=>{
  const {town,b}=open("take"),s=town.story,g=town.game,traffic=()=>g.cars.filter(c=>c.driver==="npc").length;s.home();b.wait(1);const was=traffic();assert.ok(was>20);
  for(let i=0;i<2;i++){s.replay(8);b.wait(1);s.skip();b.wait(1);assert.ok(traffic()<was/2);s.home();b.wait(1);assert.equal(traffic(),was)}
});
test("a clumsy driver who keeps trying gets a podium",()=>{const h=drive({},{skill:.8,shaky:.5,boost:false});assert.ok(h.story.step>=6);assert.ok(h.log.retries<=3,h.log.retries+" retries")});

test("Duke is with him on the last lap, however the race went",()=>{for(const how of [{skill:.9,tyre:"Medium"},{skill:.86,shaky:.25,tyre:"Hard",pits:[2]},{skill:.94,tyre:"Hard",pits:[2]}]){
  const h=open("take",{limit:900}),p=racer(h,how);let by=0,all=0;h.film();for(let i=0;i<600*60&&h.story.step<6;i++){if(h.town.menu?.rows[0].text==="One more take")h.retry();p.step();
    const c=h.game.vehicle("nine"),d=h.game.vehicle("r-duke");if(h.story.step===5&&c&&d&&i%30===0){all++;if(Math.hypot(c.x-d.x,c.z-d.z)<25)by++}}
  assert.ok(by/all>.5,how.tyre+": Duke is about for only "+Math.round(by/all*100)+"%")}});

// Whatever he is told to do is true while he is being told it, on every set of tires, with stops and without.
test("the pit order is never old news, never argues with itself, and stops when it cannot be followed",()=>{const heard=new Set();
  for(const how of [{tyre:"Medium"},{tyre:"Hard",pits:[]},{tyre:"Soft",pits:[3]},{tyre:"Hard",pits:[],shaky:.45}]){const h=open("take",{limit:900}),p=racer(h,{skill:.88,shaky:.15,...how});h.film();
    for(let i=0;i<600*60&&h.story.step<6&&h.town.menu?.rows[0].text!=="One more take";i++){p.step();const t=h.town.todo,{wear=0,lap=1}=h.story.n,c=h.game.vehicle("nine"),board=h.game.sets.get("box")?.text??"";if(!c||!/^Pit/.test(t))continue;
      const at=find(r,c,-1),here=(at.s%r.total+r.total)%r.total;heard.add(t);
      if(/before the rain/.test(t))assert.ok(h.story.air.wet<=.2,"told to beat rain that is already here");
      if(/tires are gone/.test(t))assert.ok(wear>.8,"gone at "+wear);if(/rain tires/.test(t))assert.ok(h.story.air.rain>0||h.story.air.wet>.1,"rain tires for a dry road");
      if(/^Pit now/.test(t))assert.ok(here>r.total-1000||here<30,"now is "+(r.total-here).toFixed(0)+" m away");
      if(lap===4&&here<r.total-60&&here>(c.x>20?6:45))assert.fail("no box left on the last lap: "+t);
      if(i%60===0&&!h.story.film&&/^\S+\nP /.test(board)&&!/BOX/.test(board))assert.ok(c.x<20||wear<.1,t+", but the board says "+board.split("\n")[2])}}
  assert.ok(heard.size>=3,"only heard "+[...heard])});

test("the road is never empty, and Duke's car is the twin of the one that was stolen, from the grid to the podium",()=>{
  const h=open("take",{limit:900}),p=racer(h,{skill:.9});let close=0,all=0,names=0;h.film();h.b.watch.push(()=>{for(const e of h.game.events)if(e.kind==="cue"&&e.what==="name"&&e.who==="r-duke")names++});
  const twin=()=>{const d=h.game.vehicle("r-duke");if(d)assert.deepEqual([d.model,d.color],["gold","#ffc22e"])};
  for(let i=0;i<600*60&&h.story.step<6;i++){if(h.town.menu?.rows[0].text==="One more take")h.retry();p.step();if(i%30)continue;twin();const c=h.game.vehicle("nine");if(h.story.step<2||!c)continue;all++;if(h.game.cars.some(o=>o.id.startsWith("r-")&&Math.hypot(o.x-c.x,o.z-c.z)<45))close++}
  assert.ok(close/all>.6,"somebody to race for only "+Math.round(close/all*100)+"% of it");assert.ok(names>2,"his name was shown "+names+" times")});

test("the dry laps are light enough to drive by, and he goes past people who are cheering for him",()=>{
  const h=open("take",{limit:900}),p=racer(h,{skill:.9});let past=0,flash=0;const seen=new Set();h.film();h.b.watch.push(()=>{for(const e of h.game.events)if(e.kind==="cue"&&e.what==="camera")flash++});
  for(let i=0;i<600*60&&h.story.step<6;i++){if(h.town.menu?.rows[0].text==="One more take")h.retry();p.step();const c=h.game.vehicle("nine"),now=mission.hour;if(h.story.step<2||!c||i%6)continue;
    if(h.story.air.wet<.05)assert.ok(now<19.8,"dark and dry at "+now);const s=find(r,c,-1).s;if(s>300&&s<r.total-300)for(const a of h.story.fans)if(a.state==="cheer"&&Math.hypot(a.x-c.x,a.z-c.z)<16&&!seen.has(a.id+h.story.step)){seen.add(a.id+h.story.step);past++}}
  assert.ok(past>150,"only "+past+" people by the road");assert.ok(flash>60,"only "+flash+" pictures")});

test("whoever is fifth or worse on the last straight is not offered fourth",()=>{const h=open("take",{take:5,limit:900}),p=racer(h,{skill:.62,shaky:.1,boost:false,pits:[]});let place=0;
  for(let i=0;i<300*60&&!h.town.menu&&h.story.step===5&&!h.log.lines.includes("take-last-2");i++){if(!h.log.lines.some(l=>l.startsWith("take-last")))place=h.story.n.place;p.step()}
  assert.ok(place>4,"he was P"+place);assert.ok(h.log.lines.includes("take-last-5"),""+h.log.lines);assert.ok(!h.log.lines.includes("take-last-1"))});

test("Khan reads with her glasses on, the meter stops, and the last picture is all of them going home, low and wet",()=>{
  const h=open("take",{take:9,films:"watch"}),{story:s,game:g}=h;let given=false,read=false,meter=false,dark=false,low=Infinity,far=0;const blur=[];
  h.b.watch.push(()=>{const b=s.n.blur??0;if(b!==(blur.at(-1)??0))blur.push(b);const k=s.who("khan"),t=g.sets.get("grid")?.text??"";if(k.hold==="glasses")given=true;if(given&&k.hold==="statement"&&k.clip==="read")read=true;if(t==="METER\n48219.60")meter=true;if(meter&&t.startsWith("MUTE"))dark=true;
    if(s.step===12&&s.film&&s.film.i===s.film.shots.length-1&&s.film.t>1){const v=s.film.view(s),z=g.vehicle("taxi").z;low=Math.min(low,v[1]);far=Math.max(far,z-v[2]);assert.ok(s.air.wet>.5);assert.ok(Math.hypot(s.who("duke").x-v[0],s.who("duke").z-v[2])>30,"Duke is standing in the last picture");for(const c of g.cars)if(s.fleet.has(c.id)&&c.id!=="taxi"&&c.x<30&&Math.abs(c.vz)>2)assert.ok(c.z<z,c.id+" passed him")}});
  while(!h.log.won)h.film();assert.ok(given&&read,"she never gave them to him");assert.deepEqual(blur,[3,2,1,0],"the page never came clear");assert.ok(far<70,"the taxi ends up "+far+" m away");assert.ok(meter&&dark,"the meter never stopped");assert.ok(low<2.3,"the last picture is from "+low)});

test("a race that is won says so: a lift for each lap, silence in the pits, and a face and a place at the flag",()=>{
  const h=drive({},{skill:.9,shaky:.1}),n=w=>h.log.events.filter(e=>e.kind==="cue"&&e.what===w).length;
  assert.ok(n("lap")>=3);assert.equal(n("hush"),n("back"));assert.ok(n("hush")>=2);
  const s=h.story,over=new Set();h.b.watch.push(()=>{if(s.step===6&&s.film?.shot?.over)over.add(s.film.shot.over)});while(s.step===6)h.b.step();assert.equal(n("hit"),1);
  const place="P"+(h.log.lines.find(l=>l.startsWith("take-flag-"))??"").slice(-1);assert.deepEqual([...over],[place,"510"])});

test("he drives the winning car himself, under his own name, and skipping the slow motion ends it",()=>{
  const h=open("take",{take:5,films:"watch",save:{name:"Bartholomew"}}),{story:s,game:g}=h;h.b.wait(.5);assert.match(g.sets.get("box").text,/^BARTHOLOMEW\n/);assert.match(g.sets.get("grid").text,/BARTHOLOMEW/);
  s.n.place=2;s.step=6;s.begin();h.b.wait(.7);assert.equal(g.vehicle("nine").driver,"hero");assert.ok(s.n.slow<1);h.b.step({act:true});h.b.wait(.2);assert.equal(s.step,7);assert.ok(!s.n.slow,"he walks in slow motion")});

test("leaving the road never strands him: cut a corner, press Reset, or stay lost",()=>{
  const start=take=>{const h=open("take",{take});h.b.wait(1);return {...h,c:h.game.vehicle("nine")}},on=c=>find(r,c,-1);
  // Out over the sand and back on a hundred metres further along: racing again at once, and the arrow is ahead of him.
  const a=start(3),at=on(a.c).s,p=spot(r,at+110);a.game.put(a.c,p.x,p.z,p.yaw).driver="hero";a.c.vx=Math.sin(p.yaw)*30;a.c.vz=Math.cos(p.yaw)*30;a.b.wait(.2);assert.ok(!/circuit/.test(a.town.todo),a.town.todo);assert.ok(find(r,a.story.goal,at+110).s>at+110,"the arrow points back");
  // Lost in a field: he is told, and Reset puts him back on the road and rolling.
  const lose=h=>{const n=on(h.c);h.game.put(h.c,spot(r,n.s,70).x,spot(r,n.s,70).z,0).driver="hero"};
  const b=start(3);lose(b);b.b.wait(.4);for(let i=0;i<600&&on(b.c).d<25;i++)b.b.step();b.b.wait(2);assert.match(b.town.todo,/Get back on the circuit/);b.b.step({reset:true});b.b.wait(.3);assert.ok(on(b.c).d<9,"off by "+on(b.c).d);assert.ok(Math.hypot(b.c.vx,b.c.vz)>15,"standing still");
  // And whoever does nothing about it is fetched.
  const c=start(4);lose(c);c.b.wait(14);assert.ok(on(c.c).d<12,"still "+on(c.c).d+" m away")});

test("a lost race says where he came and what it needed",()=>{const h=open("take",{take:3});for(let i=0;i<300&&!h.town.menu;i++)h.b.wait(1);assert.match(h.town.menu.text,/P\d\. Top three needed\./)});

test("a lost race only talks about tires he can do something about on the lap he starts again from",()=>{
  // Parked on the last lap, or on the third: he starts again on the right tires. Out on dry ones in the rain on the second, he has a call to wait for.
  for(const [take,far,hint] of [[5,0,false],[4,0,false],[3,1.75,true]]){const h=open("take",{take,limit:900}),p=racer(h,{skill:.9,pits:[]});h.b.wait(.3);const c=h.game.vehicle("nine");let s=0;
    if(far)for(let i=0;i<60*90&&s<(far-1)*r.total;i++){p.step();s=find(r,c,-1).s}for(let i=0;i<300&&!h.town.menu;i++)h.b.wait(1);assert.match(h.town.menu.text,/Top three needed/);assert.equal(/tires/.test(h.town.menu.text),hint,"lap "+(take-1)+": "+h.town.menu.text)}
});

test("the way into the pits is not called a mistake",()=>{const h=open("take",{limit:900}),p=racer(h,{skill:.9,shaky:.05});let told=0;h.film();h.b.watch.push(()=>{for(const e of h.game.events)if(e.kind==="line"&&e.who.startsWith("take-wide")){const c=h.game.vehicle("nine");if(c&&c.x<18&&c.z>-505&&c.z<-425)told++}});for(let i=0;i<600*60&&h.story.step<5&&!h.town.menu?.rows[0].text.includes("more");i++)p.step();assert.equal(told,0)});

test("a lost race only blames the wall if he hit one",()=>{for(const hit of [false,true]){const h=open("take",{take:3});h.b.wait(.3);if(hit)for(let i=0;i<60;i++)h.b.step({x:1,y:1,sprint:true});for(let i=0;i<300&&!h.town.menu;i++)h.b.wait(1);
  assert.match(h.town.menu.title,hit?/^Cut!/:/^(Once more|Fourth)/)}});

test("Duke never tells the same joke twice in one race",()=>{
  const h=open("take",{limit:900}),p=racer(h,{skill:.9}),told=[];h.film();h.b.watch.push(()=>{for(const e of h.game.events)if(e.kind==="line"&&e.who.startsWith("take-duke"))told.push(e.who)});
  for(let i=0;i<600*60&&h.story.step<6&&!h.town.menu?.rows[0].text.includes("more");i++)p.step();assert.ok(told.length>1,"he hardly speaks");assert.equal(new Set(told).size,told.length,""+told)});

test("a page closed after the flag opens on the same podium",()=>{
  const h=open("take",{take:5});h.b.wait(.5);h.town.games.best.final=2;const kept=JSON.parse(JSON.stringify(h.town.save())),cold=take=>{const k=open("take",{take,save:{best:verify({...fresh(),...kept}).best}});k.b.wait(.7);return id=>k.game.sets.get(id).text};
  assert.match(cold(6)("grid"),/2 MAX/);assert.match(cold(8)("box"),/\nP 2\n/)});

test("the meter goes off and everything with it, until the names",()=>{
  const h=open("take",{take:9,films:"watch"}),{story:s}=h;let click=0,quiet=0;h.b.watch.push(()=>{const c=h.game.events.filter(e=>e.kind==="cue").map(e=>e.what);if(s.step===10&&c.includes("meter:off")){click=h.game.time;assert.ok(c.includes("hush"),"the score plays on")}
    if(s.step===10&&click&&h.game.time>click+.25){quiet++;assert.ok(s.n.silent,"the street plays on");assert.equal(s.song??"","")}if(s.step===11&&s.film?.i>=0){assert.ok(!s.n.silent,"nobody turned it up again");assert.equal(s.song,"home")}});
  while(!h.log.won)h.film();assert.ok(quiet>7*60,"only "+(quiet/60).toFixed(1)+" s of it")});

test("every mark starts the same world, cold, twice",()=>{for(const take of [1,3,4,5,7,8,9,10,11,12]){const a=open("take",{take}),b=open("take",{take});a.b.wait(.5);b.b.wait(.5);assert.equal(a.story.step,take);assert.equal(key(a),key(b));assert.ok(a.game.vehicle("nine"))}});

test("the wrong things: out of the car, into the sea, or doing nothing",()=>{
  const a=open("take",{take:3});a.b.wait(1);a.game.hero.ride="";a.game.hero.state="foot";a.game.put(a.game.vehicle("nine"),400,300,0);a.b.wait(6);const c=a.game.vehicle("nine");assert.ok(Math.hypot(c.x-a.game.hero.x,c.z-a.game.hero.z)<30,"the car stayed away");
  const b=open("take",{take:3});for(let i=0;i<300&&!b.town.menu;i++)b.b.wait(1);assert.ok(b.town.menu,"standing still never ends the take");b.retry();assert.equal(b.story.step,3)});

test("the ending says every line, in order, one at a time, and each film can be skipped to the next",()=>{
  const h=open("take",{take:7,films:"watch"});h.b.wait(1);h.story.place(38.4,-458,-1.5);h.b.wait(.3);let spoken=0;const {game:g,story:s}=h;let until=0;h.b.watch.push(()=>{if(s.line&&s.line.until!==until){assert.ok(s.line.until>=until);until=s.line.until;spoken++}});
  const from=g.time;while(!h.log.won)h.film();const ids=Object.keys(words).filter(k=>/take-(live|read|meter|owners|home)-/.test(k));assert.deepEqual(h.log.lines.filter(l=>ids.includes(l)),ids);assert.equal(spoken>=ids.length,true);assert.ok(g.time-from<190,"it runs "+(g.time-from));
  const k=open("take",{take:7});k.b.wait(1);k.story.place(38.4,-458,-1.5);k.b.wait(.3);const steps=[];while(!k.log.won){const at=k.story.step;steps.push(at);while(k.story.film&&k.story.step===at&&k.story.film.age<=.6)k.b.step();k.b.step({act:true});k.b.step()}assert.deepEqual([...new Set(steps)],[8,9,10,11,12])});
