import test from "node:test";
import assert from "node:assert/strict";
import { mission } from "../../city/reels/wanted.ts";
import { open,through } from "./run.mjs";

const spots={shut:[-30.9,-465.2],rope:[-27.95,-465.3],back:[-28.9,-460.6],read:[-27,-463.2]},at=([x,z])=>({x,z}),walk={fast:false,seconds:30,near:.4};
// The form is a page, so here it is closed by hand after a while.
const write=({town,b},seconds=2)=>{assert.ok(town.letter,"the form did not open");for(let i=0;i<seconds*60;i++)b.step();assert.ok(town.letter);town.letter=false;b.step()};
export const play=(h,from=0)=>{
  const {story:s,b,film}=h,to=(text,where)=>b.press(text,where,walk),step=n=>{for(let i=0;i<60*70&&s.step<n&&!s.film;i++)b.step();if(s.step<n&&s.film)film()};
  const acts=[
    ()=>film(),
    ()=>{to("Lift the shutter",at(spots.shut));to("Lift it again",at(spots.shut));step(2)},
    ()=>{to("Pull the rope",at(spots.rope));to("Pull again",at(spots.rope));to("One more pull",at(spots.rope));step(3)},
    ()=>{b.until(()=>s.step>3,at(spots.back),walk)},
    ()=>film(),
    ()=>{for(const n of ["Talk to Skeet","Next: Moxie","Next: Pip","Next: Duke","Next: Nana","Next: Cap Ferro","Next: Invoice"])b.press(n,{x:-29,z:-463.3},walk);step(6)},
    ()=>film(),
    ()=>step(8),
    ()=>film(),
    ()=>{b.press("Talk to Khan",()=>s.who("khan"),walk);step(10)},
    ()=>film(),
    ()=>{to("Count the carts",{x:-28.4,z:-461.6});step(12)},
    ()=>film(),
    ()=>{to("Open the clapperboard",at(spots.read));step(14)},
    // The next picture holds still for as long as the form is open.
    ()=>{while(s.step===14){if(h.quick&&s.film.age>.6)b.step({act:true});b.step()}},
    ()=>{write(h);while(s.step===15)b.step()},
    ()=>film(),
  ];
  for(let i=from;i<acts.length;i++){assert.equal(s.step,i,"at step "+s.step+" instead of "+i);acts[i]();if(!s.done&&s.step===i)b.step()}
};
const everything=mission.steps.length;
test("the last scene plays from the shutter to the road, watched to the end",()=>{
  const r=through("wanted",h=>{play(h);h.b.wait(2)},{seconds:240,films:"watch"}),lines=r.lines;console.log("watched",r.time.toFixed(0)+" s");
  assert.ok(r.time>110&&r.time<200,"it took "+r.time);assert.equal(r.retries,0);assert.equal(new Set(lines).size,lines.length,"a line was said twice");
  for(const id of ["open-1","open-2","sign-1",...[1,2,3,4,5,6,7,8,9].map(n=>"queue-"+n),"taxi-1","taxi-2","taxi-3",...[1,2,3,4].map(n=>"bill-"+n),"clap-1","clap-2","clap-3","drive-1","drive-2","drive-3","end-1"])assert.ok(lines.includes("wanted-"+id),id+" was not said");
  const s=r.town.story,g=r.town.game;assert.ok(s.done);assert.ok(g.sets.get("tenth")===undefined||g.sets.get("tenth").y<1.4,"the cart is off the ground");assert.equal(g.hero.ride,"taxi");assert.equal(g.riding.mate,"khan");for(const n of ["garage","shutter","sign","clapper","curb"])assert.ok(g.sets.has(n),n);
  // The pen and the stamp are heard once each, and one after the other.
  const heard=r.events.filter(e=>e.kind==="cue"&&["pen","stamp","slate"].includes(e.what)).map(e=>e.what);assert.deepEqual(heard,["pen","stamp","slate"]);
});
test("nobody in the queue can be knocked over or robbed by a visitor in a hurry",()=>{
  const h=open("wanted",{take:5,limit:200}),{story:s,game:g,b}=h,cash=g.cash;b.until(()=>/^Talk to/.test(g.prompt?.text??""),{x:-29,z:-463.3},walk);
  for(let i=0;i<60*60&&s.step===5;i++){b.step({act:i%9===0});for(const a of g.actors)if(a.kind===a.id||a.id==="pip")assert.notEqual(a.state,"down",a.id+" was knocked down")}
  assert.notEqual(s.step,5,"the queue never ended");assert.equal(g.cash,cash,"somebody was robbed");assert.equal(g.crowd.ko??0,0);
});
test("the camera shows whoever is talking in the queue, on a wide screen and a tall one",()=>{
  const h=open("wanted",{take:5,limit:200}),{story:s,game:g,b}=h,step=mission.steps[5],seen=new Set();b.press("Talk to Skeet",{x:-29,z:-463.3},walk);
  for(let i=0;i<60*60&&s.step===5;i++){
    b.step({act:!s.n.busy&&i%9===0});const a=s.n.busy>.1&&g.actor(["skeet","moxie","pip","duke","nana","ferro","invoice"][s.n.head]);if(!a)continue;seen.add(a.id);
    for(const aspect of [2,.46]){const l=step.view(s,aspect);assert.ok(l,"no picture of "+a.id);const [x,,z,tx,,tz]=l,k=Math.hypot(tx-x,tz-z),side=q=>((q.x-x)*(tz-z)-(q.z-z)*(tx-x))/k;assert.ok(Math.abs(side(a))<.5,a.id+" is out of the middle");assert.ok(Math.abs(side(g.hero))>.5||(g.hero.x-x)*(tx-x)+(g.hero.z-z)*(tz-z)<0||Math.hypot(g.hero.x-x,g.hero.z-z)>k,"he stands in front of "+a.id);
      // Nobody else is on top of whoever is talking, or growing out of their head from further off.
      for(const o of g.actors)if(o!==a&&o.fixed&&o.state!=="drive"&&Math.hypot(o.x-a.x,o.z-a.z)<6){const on=((o.x-x)*(tx-x)+(o.z-z)*(tz-z))/k;assert.ok(on<.3||Math.abs(side(o)-side(a))/on*k>(on<3.5?.45:.25),o.id+" is in the picture of "+a.id)}}
  }
  assert.equal(seen.size,7,[...seen].join());
});
test("whoever has the bill holds it at the end that is read from, and once it is signed it never goes back to Khan",()=>{
  const h=open("wanted",{take:9,limit:200,films:"watch"}),{story:s,game:g,b}=h;b.press("Talk to Khan",()=>s.who("khan"),walk);let n=0,signed=false;
  while(s.step<11){b.step();const p=g.sets.get("account"),k=s.who("khan"),i=s.who("invoice");signed||=p?.t===1;
    if(signed&&s.film&&!p){assert.equal(k.hold,undefined,"Khan still has something in his hands");assert.ok(["account","bill"].includes(i.hold),"Invoice has lost the bill")}
    if(!p||!s.film)continue;const a=[s.who("khan"),s.who("invoice")].find(a=>a.clip==="read"&&Math.hypot(a.x-p.x,a.z-p.z)<.5);n++;
    assert.ok(a,"nobody holds the paper at "+s.film.i);assert.ok(Math.abs(Math.atan2(Math.sin(a.yaw-p.yaw),Math.cos(a.yaw-p.yaw)))<.05,a.id+" has turned away from the paper")}
  assert.ok(n>600);assert.ok(signed,"nobody signed");
});
test("it is one golden evening, from the first picture to the last",()=>{
  const h=open("wanted",{limit:240,films:"watch"});assert.equal(mission.hour,18.3);for(const step of mission.steps)for(const shot of step.film??[])assert.equal(shot.hour,undefined,"a shot has a clock of its own");play(h);
});
test("Khan is in the picture, in front of everything, when he hands over the scene",()=>{
  const h=open("wanted",{take:9,limit:240,films:"watch"}),{story:s,game:g,b}=h;play({...h,film(){let seen=0;while(s.film){b.step();const f=s.film;if(f&&s.line?.id==="wanted-clap-3")for(const aspect of [2,.46]){
    const [x,,z,tx,,tz]=f.view(s,false,aspect),a=s.who("khan"),k=Math.hypot(tx-x,tz-z),on=q=>((q.x-x)*(tx-x)+(q.z-z)*(tz-z))/k,side=q=>Math.abs((q.x-x)*(tz-z)-(q.z-z)*(tx-x))/k;seen++;
    assert.ok(on(a)>1&&side(a)<.5,"he is out of the picture");for(const o of [...g.actors,g.hero])assert.ok(o===a||!o.id&&o!==g.hero||on(o)<.4||on(o)>on(a)||side(o)>on(o)*.35,(o.id??"he")+" stands in front of him")}}if(s.step===13)assert.ok(seen,"he never said it")}},9);
});
test("the taxi never comes through the camera on the way out, and the road ahead of it is clear at the end",()=>{
  const h=open("wanted",{take:13,limit:200,films:"watch"}),{story:s,game:g,b}=h;b.press("Open the clapperboard",at(spots.read),walk);while(s.step<15)b.step();write(h);
  while(!s.done){b.step();const f=s.film,c=g.vehicle("taxi");if(!f||s.step!==16||!f.i)continue;for(const aspect of [2,.46]){const l=f.view(s,false,aspect);if(!l)continue;const [x,y,z]=l,d=Math.hypot(x-c.x,z-c.z);assert.ok(d>2.4||y>c.y+3||f.i===2&&aspect<1/* it rides with them */,"the lens is "+d.toFixed(1)+" m from the taxi in shot "+f.i);for(const o of g.cars)assert.ok(o===c||f.i===1||y>o.y+3.4||Math.hypot(x-o.x,z-o.z)>2.2,"the lens goes through "+o.model+" in shot "+f.i)}}
  const c=g.riding,x=Math.sin(c.yaw),z=Math.cos(c.yaw);for(const o of g.cars)if(o!==c){const ahead=(o.x-c.x)*x+(o.z-c.z)*z;assert.ok(!(ahead>0&&ahead<25&&Math.abs((o.x-c.x)*z-(o.z-c.z)*x)<1.8),"something stands in front of him")}
});
test("the last look at the taxi goes through no parcel, palm or cone on the curb",()=>{
  const h=open("wanted",{take:13,limit:200,films:"watch"}),{story:s,game:g,b}=h;b.press("Open the clapperboard",at(spots.read),walk);while(s.step<15)b.step();write(h);let seen=0;
  const all=[...g.plan.parcels.map(p=>({...p,kind:"parcel"})),...g.plan.props],top={parcel:2.3,cone:.8};
  while(!s.done){b.step();const f=s.film;if(!f||s.step!==16||f.i!==3)continue;seen++;for(const aspect of [2,.46]){const [x,y,z]=f.view(s,false,aspect);for(const o of all)assert.ok(Math.hypot(o.x-x,o.z-z)>1.1||y>o.y+(top[o.kind]??9),"the lens is in a "+o.kind+" at "+f.t.toFixed(2))}}
  assert.ok(seen>300);
});
test("the call sheet names whoever is in the picture, and the last look at the two of them is into the sun",()=>{
  const h=open("wanted",{take:13,limit:200,films:"watch"}),{story:s,game:g,b}=h;b.press("Open the clapperboard",at(spots.read),walk);while(s.step<15)b.step();write(h);let last=0,sun=0;
  // How far off the middle of the picture somebody is, as a part of half its width.
  const off=(id,aspect,still=false)=>{const [x,,z,tx,,tz,fov]=s.film.view(s,still,aspect),a=s.who(id),f=Math.atan2(tx-x,tz-z);return Math.abs(Math.tan(Math.atan2(a.x-x,a.z-z)-f))/(Math.tan(fov*Math.PI/360)*aspect)};
  while(!s.done){b.step();const f=s.film;if(!f||s.step!==16)continue;
    if(f.i===1){for(const id of ["skeet","moxie","pip","nana","ferro","duke"])assert.ok(off(id,1.6)<1,id+" is outside the wide picture");for(const still of [false,true]){const [from,to,ids]=f.t<1.6?[0,1.6,["skeet","moxie","pip"]]:[2.9,9,["nana","ferro","duke"]];if(f.t>from&&f.t<to){last++;for(const id of ids)assert.ok(off(id,.462,still)<1,id+" is outside the tall picture")}}}
    if(f.i===2){const c=g.vehicle("taxi");sun++;assert.ok(Math.abs(Math.sin(c.yaw)-1)<.1,"the taxi has turned out of the sun")}}
  assert.ok(last&&sun)});
test("skipping every film leaves the same evening",()=>{const r=through("wanted",h=>play({...h,quick:true}),{seconds:200});console.log("skipped",r.time.toFixed(0)+" s");assert.equal(r.town.game.hero.ride,"taxi");assert.ok(r.town.story.done)});
for(const [i,step] of mission.steps.entries())if(step.mark&&i)test("it can start cold from step "+i,()=>{
  const h=open("wanted",{take:i,limit:220});assert.equal(h.story.step,i);assert.ok(Math.hypot(h.game.hero.x-step.mark[0],h.game.hero.z-step.mark[1])<1,"the mark is inside something");play(h,i);assert.ok(h.log.won)});
test("everybody finds their place, and nobody is left walking",()=>{
  const h=open("wanted",{take:7,limit:200}),{story:s,game:g,b}=h;for(let i=0;i<60*26;i++)b.step();assert.equal(s.step,9);
  for(const id of ["skeet","moxie","pip","duke","nana","ferro","invoice","khan"]){const a=g.actor(id);assert.ok(a.state==="still"||a.state==="chat",id+" is still on the way");assert.ok(!g.world.hit(a.x,a.z,.2,a.y+.05,1.5,.4),id+" stands in a wall")}
  const c=g.vehicle("taxi");assert.ok(Math.hypot(c.x+24.2,c.z+461.3)<.4,"the taxi stopped at "+c.x+", "+c.z);assert.ok(!s.failed);
});
test("the taxi waits for whoever is in the road",()=>{
  const h=open("wanted",{take:7,limit:200}),{story:s,game:g,b}=h,c=g.vehicle("taxi"),on={x:-12,z:-441.3};Object.assign(g.hero,{x:on.x,z:on.z});for(let i=0;i<60*14;i++)b.step();
  assert.equal(s.step,7,"it drove through him");assert.ok(Math.hypot(c.x-g.hero.x,c.z-g.hero.z)>2.2,"it touched him");b.until(()=>s.step===8,{x:-27,z:-455},walk);assert.equal(s.step,8);
});
test("whoever wanders off is asked to come back, and nothing is lost",()=>{
  const h=open("wanted",{take:5,limit:300}),{b,log,story:s}=h;b.until(()=>h.game.hero.z>-415,{x:0,z:-412},{fast:true,seconds:60});for(let i=0;i<60*50;i++)b.step();
  const asked=log.lines.filter(l=>l.startsWith("wanted-wait"));assert.ok(asked.length>1&&asked.length<4,asked.join());assert.ok(!s.failed);assert.equal(s.step,5);play(h,5);assert.ok(log.won);
});
test("the words of the last scene are all used, and none of them is long",()=>{assert.equal(everything,17);for(const step of mission.steps)if(typeof step.todo==="string")assert.ok(step.todo.length<34,step.todo)});
test("after the credits Khan gets out when the driver does, and back in with him",()=>{
  const h=open("wanted",{take:16,limit:200}),{b,game:g}=h;play(h,16);assert.ok(h.log.won);b.wait(20);const c=g.vehicle("taxi");g.put(c,24.6,-280,0).driver="hero";b.wait(1);assert.equal(c.mate,"khan");
  g.leave();b.wait(4);assert.equal(c.mate,"");b.board("taxi",{seconds:20});assert.equal(g.hero.ride+" "+c.mate,"taxi khan");
});
