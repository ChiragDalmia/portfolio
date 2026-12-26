import test from "node:test";
import assert from "node:assert/strict";
import { clear } from "../../city/reels/watch.ts";
import { open,through } from "./run.mjs";

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),wants=[0,2,1,2,0,1];
// Hits a pad a little after it goes up, from where he stands, or after a step in when `feet` is set.
const box=({town,game:g,b},{late=.4,feet=true,seconds=40}={})=>{
  const h=g.hero;let since=0;for(let i=0;i<seconds*60&&h.state==="foot"&&(b.town.story.step===4);i++){
    const f=g.actor("gupta"),up=town.games.open;since=up?since+1/60:0;b.view=Math.atan2(f.x-h.x,f.z-h.z);b.step({act:since>late&&i%14<2,y:feet&&gap(f,h)>2.3?1:0});if(town.menu)return}b.wait(.1);
};
const ask=({b,story})=>{b.press("Talk to Mrs. Gupta",()=>({x:77.6,z:-182}),{near:.6,seconds:40});b.until(()=>story.step>3,()=>({x:83,z:-182}),{near:.5,seconds:40})};
const drive=({b,story,town})=>{b.until(()=>story.step!==6,()=>({...town.goal}),{near:4,seconds:160});assert.ok(story.step>6,"never got there")};
// Behind the counter, with the right record for whoever is first.
const go=({b,game:g},to,near=.5)=>b.until(()=>gap(to(),g.hero)<near,to,{near:near*.6,seconds:20});
const behind=({b,town,game:g})=>{b.wait(.2);if(g.riding)b.off();if(!town.room)b.press("Go into Mango Records",{x:-105.6,z:-119.1},{near:.2,seconds:30});go({b,game:g},()=>town.room.at(-1.5,9.7));go({b,game:g},()=>town.room.at(-4.6,9.6))};
const bin=h=>i=>{const {b,town,game:g}=h,p=()=>town.room.at([-3.4,-4.6,-5.8][i],9.6);go(h,p,.35);b.wait(.1);assert.match(g.prompt?.text??"",new RegExp(["slow","steady","loud"][i]));b.tap("act")};
const serve=(h,pick=n=>wants[n-1],seconds=140)=>{
  const {b,story,town}=h,put=bin(h),end=h.game.time+seconds;let last="";
  while(story.step===7&&!town.menu&&h.game.time<end){const said=h.log.lines.at(-1),m=/want-(\d)/.exec(said??"");if(m&&said!==last){last=said;b.wait(.6);put(pick(+m[1]))}else b.wait(.1)}
};
// Holds the button while Pip talks and lets go when it is time to put the list down.
const read=({b,story,game:g,town},seconds=80)=>{
  const end=g.time+seconds;while(story.step===9&&!town.menu&&g.time<end){const {look=0}=story.n;if(look===2){b.wait(.4);assert.match(g.prompt.text,/^Keep/);b.tap("act")}else b.step({act:look===0})}
};
// The way back to Khan, in the car he left behind.
const way=h=>{const {b,story,town}=h;b.wait(.2);b.press("Get in the coupe",()=>({x:-86,z:452}),{near:2,seconds:20});b.until(()=>story.step!==1,()=>({...town.goal}),{near:4,seconds:160});assert.equal(story.step,2,"never got to the ring")};
const play=h=>{h.film();way(h);h.film();ask(h);box(h);h.film();drive(h);behind(h);serve(h);h.film();read(h);h.film()};
const count=(h,id)=>h.log.lines.filter(l=>l==="sideb-"+id).length;

test("Side B can be played to its last line, kindly",()=>{
  const r=through("sideb",play,{seconds:330});assert.equal(r.retries,0);assert.ok(r.time>120&&r.time<300,"took "+r.time);
  assert.equal(r.events.filter(e=>e.kind==="hit"&&e.who).length,0);
  const g=r.town.game;assert.ok(!g.city&&!r.town.room);assert.ok(!g.actors.some(a=>a.role==="pads"));
});
test("every line is heard when nobody skips",()=>{
  const {lines,time}=through("sideb",play,{seconds:330,films:"watch"});
  for(const id of ["way-1","way-2","way-4","way-5","way-6","sorry-1","sorry-4","ask-4","round-2","car-1","letter-5","ride-1","ride-8","shift-1","shift-7","bill-2","courier-1","courier-5","sign-2","list-3","end-1"])assert.ok(lines.includes("sideb-"+id),id+" was never said");console.log("watched in",time);
});
test("one key is enough to last the round",()=>{
  const h=open("sideb",{take:4,limit:60});box(h,{feet:false,late:.6});assert.equal(h.log.retries,0);assert.ok(h.story.step===5,"step "+h.story.step);
});
test("standing about loses the round, and so does walking out, and each take starts the same",()=>{
  const h=open("sideb",{take:4,limit:120});h.b.wait(34);h.retry();assert.equal(h.story.n.hits??0,0);assert.equal(h.story.n.left,undefined);h.b.wait(2);assert.equal(h.town.games.now,"box");
  h.b.view=Math.PI*1.5;for(let i=0;i<400&&!h.town.menu;i++)h.b.step({y:1,sprint:true,jump:i%40<3});h.retry();box(h);assert.equal(h.story.step,5);
});
test("the shop forgives a wrong record and runs out of patience in the end",()=>{
  const h=open("sideb",{take:7,limit:400});behind(h);let first=true;serve(h,n=>{if(first){first=false;return (wants[n-1]+1)%3}return wants[n-1]},32);
  assert.ok(h.log.lines.includes("sideb-no-1"));const t=h.game.time;while(!h.town.menu&&h.game.time<t+150)h.b.step();h.retry();assert.ok(h.town.room);behind(h);serve(h);assert.equal(h.story.step,8);
});
test("he can walk out of the shop and find it as he left it",()=>{
  const h=open("sideb",{take:7,limit:300});behind(h);serve(h,undefined,22);const {b,town}=h;go(h,()=>town.room.at(-1.4,9.7));b.press("Go outside",()=>town.room.at(0,.3),{near:.4,seconds:20});b.wait(.1);assert.ok(h.game.hero.z<-123,"clear of the awning");b.wait(2);assert.match(town.todo,/Go into/);
  behind(h);serve(h);assert.equal(h.story.step,8);
});
test("after another take in the shop the coupe is still out in the street, once",()=>{
  for(const take of [7,9]){const h=open("sideb",{take,limit:120}),{b,game:g,story:s,town}=h;b.wait(1);assert.ok(town.room);s.lose();h.retry();b.wait(.5);assert.ok(town.room,"another take starts inside");town.exit();b.wait(.5);
    const l=g.cars.filter(c=>c.id==="b-coupe");assert.equal(l.length,1,l.length+" coupes at "+take);assert.ok(gap(l[0],{x:-114.5,z:-126.2})<3,"it is at "+[l[0].x,l[0].z])}
});
test("reading while Pip looks is noticed, three times at most",()=>{
  const h=open("sideb",{take:9,limit:200});while(!h.town.menu)h.b.step({act:true});assert.equal(h.log.lines.filter(l=>/peek/.test(l)).length,2);h.retry();h.b.wait(.3);assert.ok(h.town.room.at(-3.45,10.25).x-h.game.hero.x<.1,"another take starts with the list in front of him");read(h);h.film();h.b.wait(1);assert.ok(h.log.won);
});
test("every mark builds its own scene from cold",()=>{
  for(const take of [1,2,3,4,5,6,7,8,9,10]){const h=open("sideb",{take,limit:60});h.b.wait(1);assert.equal(h.story.step,take);assert.equal(!!h.town.room,take>6);assert.equal(!!h.story.film,[2,5,8,10].includes(take),"take "+take);assert.ok(h.town.todo.length<40,h.town.todo)}
});
test("a film after a won task picks up from its own beginning, and leads on",()=>{
  for(const [take,next] of [[2,3],[5,6],[8,9]]){const h=open("sideb",{take,limit:60});h.film();assert.equal(h.story.step,next)}
  const h=open("sideb",{take:10,limit:60});h.film();h.b.wait(1);assert.ok(h.log.won);
});
test("the coupe is where he left Khan, and the goal is the coupe until he is in it",()=>{
  const h=open("sideb",{take:1,limit:60}),{b,story,town,game:g}=h,c=g.vehicle("b-coupe");b.wait(.2);assert.ok(gap(c,g.hero)<12);assert.ok(gap(town.goal,c)<1);assert.match(town.todo,/coupe/);
  story.ride("b-coupe");b.wait(6);assert.ok(gap(town.goal,{x:72,z:-190})<1);assert.ok(h.log.lines.includes("sideb-way-3"));
});
test("nobody stands inside Mrs. Gupta, and in the ring he is only asked to listen",()=>{
  const h=open("sideb",{take:3,limit:60}),{b,town,game:g}=h;b.press("Talk to Mrs. Gupta",()=>({x:77.6,z:-182}),{near:.6,seconds:40});let least=9,heard=false;
  for(let i=0;i<900&&h.story.step===3;i++){const f=g.actor("gupta");b.view=Math.atan2(f.x-g.hero.x,f.z-g.hero.z);b.step({y:1});if(g.hero.y>1.6){least=Math.min(least,gap(f,g.hero));heard||=town.todo==="Hear her out"}}
  assert.ok(least>.85,"as near as "+least);assert.ok(heard);
});
test("Khan sees his face on the pad when it is there to be seen",()=>{
  const h=open("sideb",{take:4,limit:60}),{town}=h;let up;h.b.watch.push(()=>{if(up===undefined&&h.log.lines.includes("sideb-round-1"))up=town.games.open&&town.games.pad.side<0});box(h);assert.equal(up,true);
});
test("the shop changes colour with the record, and the day goes by at the door",()=>{
  const h=open("sideb",{take:7,limit:300}),tones=new Set();let day=0;h.b.watch.push(()=>{const m=h.town.room?.mood;if(m){tones.add(m.tone);assert.ok(m.day>=day-1e-6);day=m.day}});behind(h);
  serve(h);for(const t of ["house","slow","steady","loud"])assert.ok(tones.has(t),t);assert.ok(day>.4,"day "+day);
});
test("the light in the shop is there from the first frame of a shot",()=>{
  const h=open("sideb",{take:8,limit:60,films:"watch"}),cuts=new Set();let last;h.b.watch.push(()=>{const m=h.town.room?.mood;if(m&&h.story.film){if(last&&last.cut===m.cut)assert.ok(Math.abs(last.day-m.day)<.01,"the sun moves inside a shot");last={...m};cuts.add(m.cut)}});h.film();assert.ok(cuts.size>3,"cuts "+cuts.size);
});
test("while Pip says she has not slept, nobody behind her holds up a record",()=>{
  const h=open("sideb",{take:8,limit:60,films:"watch"});h.b.until(()=>h.log.lines.includes("sideb-courier-3"),()=>h.game.hero,{near:9,seconds:40});h.b.wait(.5);
  assert.deepEqual(h.game.actors.filter(a=>/khan|customer|invoice/.test(a.id)&&a.hold).map(a=>a.id),[]);
});
test("on the mat of Mango Records the door is on offer, and never the coupe parked against it",()=>{
  const {town,story:s,game:g,b}=open("sideb",{take:7,limit:300});b.wait(.4);if(town.room)town.exit();const c=g.vehicle("b-coupe")??s.car("b-coupe","coupe",-104,-121.6,-.65),h=g.hero;
  for(const [x,z,yaw] of [[-105.6,-120.5,-1.57],[-104,-121.6,-.65],[-106,-120.6,1.57]]){g.put(c,x,z,yaw);for(const [i,j] of [[0,.1],[.6,-.3],[-.7,-.4],[-1.1,.1],[1,0]]){Object.assign(h,{x:-106+i,z:-119+j,vx:0,vz:0});town.prompt();assert.equal(g.prompt?.text,"Go into Mango Records",[x,z,i,j].join())}}
  Object.assign(h,{x:-102.4,z:-120.4});g.put(c,-104,-121.6,-.65);town.prompt();assert.match(g.prompt?.text??"",/^Get in/);
});test("nobody walks or drives behind his face in the phone film",()=>{
  const h=open("sideb",{films:"watch"}),{game:g,b}=h;for(const [i,a] of g.actors.filter(a=>!a.fixed&&a.state==="stroll").slice(0,3).entries())Object.assign(a,{x:-83-i,z:458+i});
  b.wait(.1);for(let i=0;i<600&&h.story.film;i++){b.step();assert.ok(!g.actors.some(a=>!a.fixed&&a.state!=="drive"&&gap(a,{x:-81.7,z:454.6})<25),"somebody is behind him");assert.ok(!g.cars.some(c=>c.driver==="npc"&&gap(c,{x:-81.7,z:454.6})<18),"traffic behind him")}
});
test("wherever he parks to hear Khan out, no wall is in front of the camera",()=>{
  for(const [x,z,yaw] of [[-105.6,-122.4,0],[-103,-122.2,.3],[-108,-122.6,-.4],[-105.6,-128,1.57],[-105.6,-123,Math.PI]]){
    const h=open("sideb",{take:6,limit:60}),{game:g,story:s,b}=h;b.wait(.5);const c=g.vehicle("b-coupe");g.put(c,x,z,yaw);for(const o of [...g.cars])if(o!==c&&gap(o,c)<14)g.respawn(o);b.wait(2);
    for(const aspect of [1.6,.46]){const v=s.now.view(s,aspect);assert.ok(v,"no two-shot at "+[x,z]);assert.ok(clear(g.world,c,{x:v[0],z:v[2]}),"a wall at "+[x,z,aspect])}
  }
});
test("with the car nose to the door, the door still opens",()=>{
  const h=open("sideb",{take:7,limit:60}),{game:g,town,b}=h;b.wait(.5);town.exit();b.wait(.1);g.put(g.vehicle("b-coupe"),-105.6,-120.33,0);
  for(const [x,z] of [[-104.1,-120.3],[-107,-119.7]]){Object.assign(g.hero,{x,z});b.wait(.1);assert.equal(g.prompt?.text,"Go into Mango Records")}
});
test("a record is judged once it has been heard, and nobody loses patience while it plays",()=>{
  const h=open("sideb",{take:7,limit:200}),{story:s,b,game:g}=h;let real,at=0;
  // Loudspeakers that need three seconds to change the record.
  s.playing="strip";b.watch.push(()=>{if(s.song!==real){real=s.song;at=g.time+3}if(real&&g.time>at)s.playing=real});
  behind(h);b.until(()=>h.log.lines.includes("sideb-want-1"),()=>g.hero,{near:9,seconds:60});b.wait(.6);bin(h)(0);const put=g.time;
  b.until(()=>h.log.lines.some(l=>/(yes|no)-1/.test(l)),()=>g.hero,{near:9,seconds:20});assert.ok(g.time-put>6,"judged after "+(g.time-put));assert.ok(g.time-put<9);assert.ok(h.log.lines.includes("sideb-yes-1"));
});
test("losing the coupe brings it back",()=>{
  const h=open("sideb",{take:6,limit:120}),{b,game:g}=h;b.wait(1);b.off();const c=g.vehicle("b-coupe");Object.assign(c,{x:300,z:-150});b.wait(1.5);assert.ok(gap(c,g.hero)<60,"it is "+gap(c,g.hero));assert.match(h.town.todo,/Get back/);
});
test("a parked car gets a word out of Khan, and every word is a written one",()=>{
  const h=open("sideb",{take:6,limit:120});h.b.wait(26);assert.ok(h.log.lines.includes("sideb-wait-1"),h.log.lines.join(" "));assert.ok(h.log.lines.every(l=>/^sideb-[a-z]+-\d$/.test(l)),h.log.lines.join(" "));
});
test("the round waits for both of them, and the key that says step in steps in and hits",()=>{
  const h=open("sideb",{take:4,limit:60}),{b,game:g,town,story}=h;b.wait(.5);assert.equal(town.games.now,"");assert.match(g.prompt.text,/^Hit the pad/);assert.equal(story.n.left,undefined);b.tap("act");
  let stepped=0;for(let i=0;i<2400&&story.step===4&&!town.menu;i++){const far=/^Step in/.test(g.prompt?.text??""),was=story.n.hits??0;if(!far){b.step();continue}b.tap("act");b.wait(.45);assert.ok((story.n.hits??0)>was,"stepped in and hit nothing");stepped++}
  assert.ok(stepped>1,"stepped in "+stepped+" times");assert.equal(h.log.lines.filter(l=>/miss/.test(l)).length,0);
});
test("the joke about the rack is over before anybody asks for a record, and Pip asks once",()=>{
  const h=open("sideb",{take:7,limit:300,films:"watch"});behind(h);serve(h);const l=h.log.lines,at=id=>l.indexOf("sideb-"+id);assert.equal(l.slice(at("shift-1"),at("shift-7")+1).length,7);assert.ok(at("want-1")>at("shift-7"));
  h.film();assert.equal(count(h,"courier-1"),1);assert.equal(h.story.step,9);
});
test("the list is read in about twelve seconds of holding, and being caught costs one line",()=>{
  const h=open("sideb",{take:9,limit:120}),{b,story,game:g}=h;let held=0,most=0;while(story.step===9){const {look=0,read:r=0,wait=1}=story.n,on=look===0&&!wait;if(on&&r<1)held+=1/60;if(look===2){b.tap("act");continue}b.step({act:on});most=Math.max(most,story.n.read??0)}
  assert.ok(held>10&&held<15,"held for "+held);assert.equal(h.log.lines.filter(l=>/peek/.test(l)).length,0);assert.equal(most,1);
  const k=open("sideb",{take:9,limit:120});while((k.story.n.read??0)<.4)k.b.step({act:k.story.n.look===0&&!k.story.n.wait||k.story.n.look===2&&k.game.tick%8<2});while(!k.story.n.caught)k.b.step({act:true});assert.ok(Math.abs(k.story.n.read-1/3)<.02,"left with "+k.story.n.read);assert.ok(g);
});
test("nobody in the shop is in anybody else's street, and every hand has its own thing",()=>{
  const h=open("sideb",{take:7,limit:300}),said=[];h.b.watch.push(t=>{for(const e of t.game.events)if(e.kind==="say")said.push(e.what)});behind(h);serve(h);h.film();const holds=h.game.actors.map(a=>a.hold).filter(Boolean);read(h);assert.deepEqual(said,[]);
  assert.ok(!holds.includes("envelope"));assert.ok(holds.filter(x=>x==="sleeve").length<=3&&holds.filter(x=>x==="record").length<=6,holds.join());
});
test("skipping Pip's entrance still leaves Pip at the counter",()=>{const h=open("sideb",{take:7,limit:300});behind(h);serve(h);h.b.wait(.8);assert.ok(h.story.film);h.story.skip();h.b.wait(3);assert.ok(h.game.actor("pip"));read(h);assert.equal(h.story.step,10)});
// How far the middle of the picture is from somebody, in degrees across.
const off=(look,p)=>{const a=Math.atan2(look[3]-look[0],look[5]-look[2])-Math.atan2(p.x-look[0],p.z-look[2]);return Math.abs(Math.atan2(Math.sin(a),Math.cos(a)))*180/Math.PI};
test("whoever is talking is in the picture",()=>{
  const see=(h,wide)=>h.story.mission.steps[h.story.step].view(h.story,wide),h=open("sideb",{take:3,limit:300}),{b,story,game:g}=h,seen=(p,tall)=>off(see(h,tall?.46:1.6),p)<(tall?15:26);
  b.press("Talk to Mrs. Gupta",()=>({x:77.6,z:-182}),{near:.6,seconds:40});b.until(()=>g.hero.x>82.8,()=>({x:83,z:-182}),{near:.1,seconds:20});b.wait(1);
  assert.equal(story.step,3);for(const tall of [false,true]){assert.ok(seen(g.actor("gupta"),tall),"Gupta is not in it");assert.ok(seen(g.hero,tall),"nor is he")}
  // The joke is told by the man next to the rack, and nothing can be played over it.
  const k=open("sideb",{take:7,limit:300});behind(k);k.b.until(()=>count(k,"shift-3"),()=>k.game.hero,{near:9,seconds:30});
  for(const tall of [.46,1.6])assert.ok(off(see(k,tall),k.game.actor("khan"))<12);assert.doesNotMatch(k.game.prompt?.text??"",/^Play/);
});
test("Khan looks at whoever has asked for him",()=>{
  const h=open("sideb",{take:7,limit:300});behind(h);serve(h);h.b.wait(12);assert.ok(h.story.film);const k=h.game.actor("khan"),p=h.game.actor("pip"),to=Math.atan2(p.x-k.x,p.z-k.z)-k.yaw;
  assert.ok(Math.abs(Math.atan2(Math.sin(to),Math.cos(to)))<.6,"his back is to Pip");
});
