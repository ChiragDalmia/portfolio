import assert from "node:assert/strict";
import test from "node:test";
import { lead,watchers } from "../../city/reels/bolt.ts";
import { clear,fan,hears,loud,rays,reach,sees,torch,turn } from "../../city/reels/watch.ts";
import { World } from "../../city/world.ts";
import { city,open,through } from "./run.mjs";

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),P=([x,z])=>({x,z});
// Would he be in the light there? A little wider than the light really is, as anybody would play it.
const lit=(h,p,more=.1)=>watchers(h.story).some(m=>m.on&&sees({...m.eye,half:m.eye.half+more,far:m.eye.far+1},{...p,y:h.game.hero.y},h.game.world));
// Walks a line of points with the same keys as everybody. A careful man stops while there is a light across his way.
function sneak(h,points,{careful=true,run=false}={}){
  const {b,game:g,story:s,town}=h,step=s.step;let top=0;
  for(const p of points.map(P)){const end=g.time+60;while(gap(g.hero,p)>.8){
    if(town.menu||s.film||s.step!==step&&p===points.at(-1))return top;assert.ok(g.time<end,"stuck at "+[g.hero.x,g.hero.z].map(n=>n.toFixed(1))+" on the way to "+[p.x,p.z]);top=Math.max(top,s.n.seen??0);
    const d=gap(g.hero,p),u={x:(p.x-g.hero.x)/d,z:(p.z-g.hero.z)/d};b.view=Math.atan2(u.x,u.z);
    if(careful&&!lit(h,g.hero,0)&&[1.2,2.4,4,6].some(k=>k<d+2&&lit(h,{x:g.hero.x+u.x*k,z:g.hero.z+u.z*k})))b.step();else b.step({y:Math.min(1,.4+d),sprint:run})}}
  return top;
}
const act=(h,text)=>{h.b.wait(.1);assert.match(h.game.prompt?.text??"",new RegExp(text));h.b.tap("act");h.b.wait(.1)};
const until=(h,test,most=60)=>{const end=h.game.time+most;while(!test()){assert.ok(h.game.time<end&&!(h.town.menu&&!h.log.won&&h.game.time>end-most+3),"nothing happened at step "+h.story.step+" "+[h.game.hero.x,h.game.hero.z].map(n=>n.toFixed(1))+": "+h.town.menu?.text);h.b.step()}};
const home=h=>{assert.ok(!h.town.menu,"lost at step "+h.story.step+": "+h.town.menu?.text+" "+[h.game.hero.x,h.game.hero.z,h.game.time].map(n=>n.toFixed(1)));h.b.board("hero",{seconds:40});until(h,()=>h.story.film,10);const c=h.game.vehicle("hero");assert.equal(c.driver+" "+c.mate,"hero khan","both of them in the car");h.film();assert.match(h.town.todo,/Walk away. Press/);for(let i=0;i<40;i++)h.b.step({y:1});assert.ok(gap(h.game.hero,{x:-96.3,z:447})<1.5,"nobody drives");h.b.off();h.b.view=-.15;until(h,()=>{h.b.step({y:1});return h.story.film},20);h.film()};
const long=[[-98.6,488],[-104.6,489],[-105,478.6],[-105,472],[-106,470.5],[-105.4,466],[-104.6,461.4],[-105.4,458.6],[-119,457],[-124,455.5],[-129,441.4],[-136,441.4],[-148,448],[-152.6,448]];
const short=[[-98.6,488],[-106,489.5],[-128,489],[-134,487.2],[-146,487.2],[-152,484],[-154,474],[-153,462],[-152.6,456.6]];
const back=[[-146,447.5],[-136,441.4],[-129,441.4],[-119,456],[-108,458],[-104,460],[-104,462.6],[-106,465.5]];
// He stays at the desk until Vale has walked off, and goes then.
const listen=h=>{assert.match(h.town.todo,/^Wait/);until(h,()=>!/^Wait/.test(h.town.todo),20)};
const north=h=>{listen(h);h.b.wait(1);sneak(h,[[-104.6,461.4],[-103,457.4],[-99.4,449]])};
const south=h=>{listen(h);sneak(h,[[-103.9,469.4]]);until(h,()=>{const e=watchers(h.story)[0].eye;return e.x<-111&&e.z<480},40);sneak(h,[[-105.8,469.4],[-105.8,472],[-104.6,476],[-104.4,484],[-103,488],[-98,488.5]])};
const steal=(way,out)=>h=>{h.film();sneak(h,way);act(h,"Lift the tarp");h.film();sneak(h,back);act(h,"Read the wreck forms");h.film();out(h);home(h)};

test("what they see is a cone of light that stops at the first solid thing",()=>{
  const w=new World(city,()=>new Set()),eye={x:-130,z:475,y:1.2,yaw:0,...torch},at=(d,a,y=1.2)=>({x:-130+Math.sin(a)*d,z:475+Math.cos(a)*d,y});
  assert.ok(sees(eye,at(8,0),w)>sees(eye,at(20,0),w),"nearer is brighter");assert.equal(sees(eye,at(8,torch.half+.12),w),0,"outside the edge is dark");assert.equal(sees(eye,at(torch.far+2,0),w),0,"it does not go on for ever");assert.equal(sees(eye,at(8,Math.PI),w),0,"nobody has eyes in the back of his head");
  const wall={kind:"wall",x:-130,z:481,w:4,d:.4,yaw:0,base:1,top:4,rise:0};assert.ok(sees(eye,at(8,0),w,[wall])===0&&!clear(w,eye,at(8,0),[wall]));assert.ok(clear(w,eye,at(8,0),[{...wall,top:1.9}]),"nobody hides behind a kerb");
  assert.ok(Math.abs(reach(w,-130,475,1.2,0,20,[wall])-5.8)<.1);const f=fan(w,eye,rays,[wall]);assert.equal(f.length,rays);assert.ok(f[(rays-1)/2]<6.5&&Math.max(...f)<=torch.far);
  assert.ok(loud(4)<3&&loud(9)>10,"running is loud");assert.ok(hears(eye,at(9,2),loud(9),w)&&!hears(eye,at(9,2),loud(4),w));
  assert.ok(Math.abs(turn(3,-3,.1)-3.1)<1e-9||Math.abs(turn(3,-3,.1)+Math.PI*2-3.1)<1e-9,"the short way round");
});
test("the long dark way, with one eye on the lights, is never nearly seen",()=>{
  const r=through("bolt",steal(long,north),{seconds:200});assert.equal(r.retries,0);assert.ok(!r.lines.some(l=>l.startsWith("bolt-badge")));
});
test("the short way across their lights can be done too, and so can the gate",()=>assert.equal(through("bolt",steal(short,south),{seconds:200}).retries,0));
test("the light in the gap has to be waited for, and says so to whoever does not",()=>{
  for(const run of [true,false]){const h=open("bolt",{take:1,limit:60});sneak(h,long.slice(0,6),{careful:false,run});until(h,()=>h.town.menu,2);assert.match(h.town.menu?.text??"",/moves on by itself/)}
  // It does not move before anybody has come, and it moves soon after.
  const h=open("bolt",{take:1,limit:80}),{story:s,b}=h;b.wait(16);assert.match(h.town.todo,/Slip past/);const l=watchers(s)[2].eye;assert.ok(Math.abs(l.yaw-Math.PI/2)<.4,"his light is across the way");
  sneak(h,[[-104.6,489],[-104.9,480]]);assert.match(h.town.todo,/Wait for the light/);let turned=0;until(h,()=>{if(!turned&&Math.abs(l.yaw-Math.PI/2)>.6)turned=h.game.time;return turned&&Math.hypot(l.x+116.6,l.z-474.9)>3},14);
  assert.ok((s.n.seen??0)<.05,"nobody is seen for waiting");sneak(h,long.slice(3,8));assert.ok(!h.town.menu&&s.step===2);
});
test("whoever only follows the arrows is led up to the light, stops there and is never seen",()=>{
  for(const wait of [0,8]){const h=open("bolt",{take:1,limit:60}),{story:s,b,game:g}=h;b.wait(wait+.1);let stood=0;
    while(s.step===1&&!s.film){assert.ok(!h.town.menu,h.town.menu?.text);assert.ok((s.n.seen??0)<.05,"seen at "+g.hero.z);const l=s.track,y=/Wait for/.test(h.town.todo);let i=1;while(l&&i<l.length-1&&gap(g.hero,P(l[i]))<(l[i][0]>-101.4&&l[i][1]>453?2.6:1))i++;
      if(y&&l)assert.ok(l.every(p=>p[1]>479),"an arrow through the light");if(!l){assert.ok(!s.goal);stood+=1/60;b.step();continue}const p=P(l[i]);b.view=Math.atan2(p.x-g.hero.x,p.z-g.hero.z);b.step({y:1})}
    assert.ok(stood>2&&stood<11,"he stood there for "+stood)}
});
test("from the desk he can see who is at the door",()=>{const h=open("bolt",{take:6,limit:20});h.b.wait(1);const v=h.story.who("vale"),k=(461.6-468.5)/(v.z-468.5);assert.ok(-107.6+(v.x+107.6)*k>-105.3,"behind the door post")});
test("under the floodlight, in front of them, he is noticed without a torch",()=>{
  const h=open("bolt",{take:2,limit:60}),{story:s}=h;Object.assign(h.game.hero,{x:-124.6,z:478.4});until(h,()=>s.n.seen>=.4,8);const [m]=watchers(s);assert.ok(gap(m.eye,h.game.hero)<18);
});
test("the desk is safe while Vale talks, and whoever comes in says so first",()=>{
  const h=open("bolt",{take:6,limit:60}),{story:s,b,game:g}=h;let said=0;b.watch.push(()=>{if(s.line?.id==="bolt-vale-5")said||=g.time;if(!said)assert.ok((s.n.seen??0)<.05,"seen while he talks, at "+g.time)});
  until(h,()=>h.town.menu,50);assert.ok(said&&g.time-said>7,"time to go once they have said it: "+(g.time-said));assert.match(h.town.menu.text,/looks in at the back/);
  // Whichever way his light is going when he turns round.
  for(let k=1;k<7;k++){const o=open("bolt",{take:6,limit:60});o.b.wait(k*.8);o.story.start(6);let top=0;until(o,()=>{top=Math.max(top,o.story.n.seen??0);return !/^Wait/.test(o.town.todo)},20);assert.ok(top<.05,"seen at the desk, "+k+": "+top)}
  // Out of the door while he is standing on the step is a mistake, at any pace.
  for(const run of [true,false]){const o=open("bolt",{take:6,limit:60});sneak(o,[[-104.6,461.4],[-103,457.4],[-103,452.4]],{careful:false,run});until(o,()=>o.town.menu,3);assert.match(o.town.menu.text,/walk off first/)}
});
test("he is noticed first, then seen, then tried again from close by",()=>{
  const h=open("bolt",{take:2,limit:200}),{story:s,game:g,b}=h;assert.equal(s.step,2);
  let noticed=0;b.watch.push(()=>{if(!noticed&&s.n.seen>=.4)noticed=g.time});// Out in the open, where one of them is looking.
  sneak(h,[[-119,457],[-121.5,458.5]],{careful:false});until(h,()=>h.town.menu,60);
  assert.ok(noticed&&g.time-noticed>1.4,"a fair second to get out of it: "+(g.time-noticed));assert.ok(h.log.lines.some(l=>l.startsWith("bolt-heard")));const first=h.town.menu.text;assert.equal(h.log.retries,1);
  const t=g.time;h.retry();b.wait(.3);assert.ok(g.time-t<2&&!h.town.menu&&s.step===2&&gap(g.hero,{x:-105.4,z:458.6})<1.5,"back in play");assert.ok((s.n.seen??0)<.1);
  sneak(h,[[-119,457],[-121.5,458.5]],{careful:false});until(h,()=>h.town.menu,60);assert.notEqual(h.town.menu.text,first,"never the same joke twice running");
});
test("noticed, and out of the light in time, Invoice wins them back",()=>{
  const h=open("bolt",{take:2,limit:120}),{story:s}=h;sneak(h,[[-119,456]]);until(h,()=>{const p=h.game.hero;h.b.view=Math.atan2(-121.5-p.x,458.5-p.z);if(gap(p,{x:-121.5,z:458.5})>.8)h.b.step({y:.6});return s.n.seen>=.4},60);sneak(h,[[-114.5,456.4],[-107.6,458]],{careful:false});
  until(h,()=>h.log.lines.some(l=>l.startsWith("bolt-pull")),20);assert.equal(h.log.retries,0);assert.ok(!h.town.menu);until(h,()=>s.n.seen<.05,20);
});
test("a visitor signs the book, walks in the light and signs out in front of Vale",()=>{
  const r=through("bolt",h=>{
    const {b,story:s}=h,o={careful:false};h.film();sneak(h,[[-99,488.5],[-101,488.6]],o);act(h,"Sign the visitors");b.wait(11);assert.match(h.town.todo,/light/);
    assert.ok(sneak(h,[[-112,489],[-134,487.2],[-146,487.2],[-152.6,484],[-154,474],[-153,460],[-152.6,456.6]],o)<.3);act(h,"Lift the tarp");h.film();
    sneak(h,[[-146,449],[-136,456],[-119,456],[-108,458],[-104,460],[-104,462.6],[-106,465.5]],o);act(h,"Read the wreck forms");h.film();assert.match(h.town.todo,/Sign out/);
    sneak(h,[[-104.6,470],[-104.6,476],[-104.4,484],[-103.6,486.8]],o);until(h,()=>h.game.prompt?.text==="Sign out",30);assert.ok(gap(s.who("vale"),h.game.hero)<9,"he has come to the gate: "+gap(s.who("vale"),h.game.hero));
    b.tap("act");b.wait(.3);assert.ok(s.film,"the talk is a film");until(h,()=>s.film.i===3,30);assert.ok(gap(s.who("vale"),h.game.hero)<2.5,"face to face");while(s.film)b.step();
    assert.equal(s.step,7);sneak(h,[[-98,470],[-98,456]],o);home(h)},{seconds:220});
  assert.equal(r.retries,0);for(const l of ["bolt-sign-4","bolt-tour-2","bolt-out-4"])assert.ok(r.lines.includes(l),l);const i=r.lines.indexOf("bolt-vale-2");assert.equal(r.lines[i+1],"bolt-vale-3","his answer comes first");assert.ok(r.lines.indexOf("bolt-out-1")>i);
});
test("a visitor who runs is walked back to the gate, still a visitor",()=>{
  const h=open("bolt",{limit:120}),o={careful:false};h.film();sneak(h,[[-99,488.5],[-101,488.6]],o);act(h,"Sign the visitors");h.b.wait(11);
  for(let i=0;i<4&&!h.town.menu;i++)sneak(h,[[-128,489],[-106,489]],{...o,run:true});assert.match(h.town.menu.text,/walked back/);h.retry();assert.match(h.town.todo,/Stay in the light/);
});
test("a visitor who goes round the outside is followed, and out of the light the meter says so",()=>{
  const h=open("bolt",{limit:160}),{story:s,b}=h,o={careful:false};h.film();sneak(h,[[-99,488.5],[-101,488.6]],o);act(h,"Sign the visitors");b.wait(9);
  let far=0,dark=0,worst=0;b.watch.push(()=>{const d=gap(s.who("mechanic3"),h.game.hero);far=d>14?far+1/60:0;worst=Math.max(worst,far);dark=Math.max(dark,s.n.seen??0)});
  sneak(h,[[-104.4,484],[-104.8,476],[-106,470.5],[-105.4,466],[-104.6,461.4],[-105.4,458.6],[-119,457],[-129,441.4],[-148,447.6]],o);b.wait(4);
  assert.ok(!h.town.menu,h.town.menu?.text);assert.ok(worst<6,"Lars was left behind for "+worst);assert.ok(gap(s.who("mechanic3"),h.game.hero)<7,"he has caught up");assert.ok(s.n.seen<.1);
});
test("a visitor who gets lost starts again beside Lars, with nothing on the meter",()=>{
  const h=open("bolt",{take:2,limit:120}),{story:s,b}=h;watchers(h.story);sneak(h,[[-104.6,461.4],[-105.4,466],[-105,473],[-104.4,484],[-103.4,488]]);act(h,"Sign the visitors");b.wait(9);
  s.start(2);for(let t=0;t<9;t+=.1){b.wait(.1);assert.ok((s.n.seen??0)<.05,"at "+t+": "+s.n.seen)}assert.ok(s.n.guest&&gap(s.who("mechanic3"),h.game.hero)<6);
});
test("after another take the visitor can walk straight on, and Lars gives way",()=>{
  const h=open("bolt",{take:2,limit:200}),{story:s,game:g,b}=h;watchers(s);sneak(h,[[-104.6,461.4],[-105.4,466],[-105,473],[-104.4,484],[-103.4,488]]);act(h,"Sign the visitors");b.wait(1);
  const walk=()=>{const from={...g.hero};b.view=from.yaw;for(let i=0;i<180;i++)b.step({y:.5});return gap(from,g.hero)};
  for(const step of [2,4]){
    s.start(step,true);b.wait(.1);const l=s.who("mechanic3"),p=g.hero,off=Math.atan2(l.x-p.x,l.z-p.z)-p.yaw;assert.ok(gap(l,p)<5);assert.ok(Math.cos(off)<.3,"Lars is in the way at step "+step);
    const far=walk();assert.ok(far>4,"walked "+far+" at step "+step);
    // Right in front of him, he steps aside.
    s.start(step,true);b.wait(.1);Object.assign(l,{x:p.x+Math.sin(p.yaw)*1.1,z:p.z+Math.cos(p.yaw)*1.1});const past=walk();assert.ok(past>3,"stuck behind Lars at step "+step+": "+past);
  }
});
test("nobody drives out of the yard in the van he hides behind",()=>{
  for(const take of [2,4]){const h=open("bolt",{take}),v=h.game.cars.find(c=>gap(c,{x:-132,z:444})<2);assert.ok(v);Object.assign(h.game.hero,{x:v.x,z:v.z-1.9});h.b.wait(.1);assert.ok(!/Take|Get in|Drive/.test(h.game.prompt?.text??""),h.game.prompt?.text)}
});
test("nobody says the same thing twice, and a line cut off as it starts is never heard",()=>{
  const h=open("bolt",{take:2,limit:260}),{story:s,b}=h;b.watch.push(()=>{for(const e of h.game.events)if(e.kind==="line")assert.ok(s.line,"a line with nobody saying it: "+e.who)});
  for(let i=0;i<200*60&&!h.town.menu;i++)b.step();const l=h.log.lines.filter(o=>/argue|hum/.test(o));assert.ok(l.length>12&&new Set(l).size===l.length,l.join(" "));
});
test("the arrows lead across the yard, not round the block",()=>{
  const w=h=>{const l=h.story.track;let d=0;for(let i=1;i<l.length;i++)d+=gap(P(l[i-1]),P(l[i]));return d};
  let h=open("bolt",{take:2});h.b.wait(.3);assert.ok(w(h)<72,"corner to taxi "+w(h));assert.ok(h.story.track.every(p=>p[0]<-101.4));
  h=open("bolt",{take:4});h.b.wait(.3);assert.ok(w(h)<80,"taxi to desk "+w(h));h=open("bolt",{take:1});h.b.wait(.3);assert.ok(w(h)<60,"street to corner "+w(h));
  h=open("bolt",{take:6});h.b.wait(.3);assert.ok(!h.story.track,"no arrow through a man");listen(h);h.b.wait(.3);assert.ok(w(h)<30,"desk to street "+w(h));
  // Every leg can be walked.
  h=open("bolt",{take:2});for(const a of [[-152.6,457],[-128,489],[-104.6,476],[-119,457]]){h.game.hero.x=a[0];h.game.hero.z=a[1];h.story.track=undefined;lead(h.story,h.game,"desk");const l=h.story.track;for(let i=1;i<l.length;i++)for(let k=0;k<=1;k+=.05){const x=l[i-1][0]+(l[i][0]-l[i-1][0])*k,z=l[i-1][1]+(l[i][1]-l[i-1][1])*k;assert.ok(!h.game.world.hit(x,z,.35,1.2,1.7,.62),"a wall at "+[x,z])}}
});
test("the tarp can be lifted from any side, and from on top",()=>{for(const [x,z,y] of [[-150.6,452],[-152.2,452,2.7],[-154.4,452],[-152.6,448.6]]){const h=open("bolt",{take:2});Object.assign(h.game.hero,{x,z,y:y??1.2});h.b.step();h.b.step();assert.equal(h.game.prompt?.text,"Lift the tarp",x+" "+z)}});
test("the street is empty while the car is needed, and the ending is a quiet one",()=>{
  const h=open("bolt",{take:7,limit:200,films:"watch"}),{game:g,story:s,b}=h,kerb={x:-96.3,z:447},alone=()=>{assert.ok(!g.actors.some(a=>!a.fixed&&a.state!=="drive"&&gap(a,kerb)<60),"somebody is out there");assert.ok(!g.cars.some(c=>c.driver==="npc"&&gap(c,kerb)<14))};
  b.wait(1);b.watch.push(()=>{if(s.step>7&&s.step<11&&s.started)alone()});assert.equal(s.mission.end,"quiet");home(h);assert.ok(h.log.won&&s.air.rain>0,"it is still raining");assert.equal(h.log.lines.filter(l=>l==="bolt-bill-1").length,1,"the bill is read, once");
});
test("every film can be watched, and no two lines are said at once",()=>{
  const h=open("bolt",{films:"watch",limit:400}),said=[],long=[];let film=0;h.b.watch.push(()=>{for(const e of h.game.events)if(e.kind==="line")said.push([h.game.time,h.story.lasts(e.who)]);if(h.story.film)film+=1/60;else if(film){long.push(film);film=0}});
  h.film();sneak(h,short);act(h,"Lift the tarp");h.film();sneak(h,back);act(h,"Read the wreck forms");h.film();south(h);home(h);h.b.wait(.5);assert.ok(h.log.won);
  assert.equal(long.length,5);for(const t of long)assert.ok(t<=20.2,"a film of "+t.toFixed(1)+" s");for(let i=1;i<said.length;i++)if(said[i][0]-said[i-1][0]<said[i-1][1]-.05)assert.ok(said[i][0]-said[i-1][0]>.2);
});
test("it can be picked up from every mark, and the city is left as it was",()=>{
  for(const take of [1,2,4,6,7,8,9]){const h=open("bolt",{take,limit:200,films:"watch"});assert.equal(h.story.step,take);for(const n of take>7?["yard"]:["yard","meter","torch0","torch2"])assert.ok(h.game.sets.has(n),n+" at "+take);assert.ok(Math.abs(h.game.hero.y-1.2)<.3,"on the ground at "+take);h.b.wait(1);assert.ok(!h.town.menu)}
  // From the car as well: he is sitting in it, Khan is beside him, and it can be walked away from.
  const c=open("bolt",{take:9,limit:90});assert.equal(c.game.hero.ride,"hero");assert.equal(c.game.vehicle("hero").mate,"khan");c.b.off();c.b.view=-.15;until(c,()=>{c.b.step({y:1});return c.story.film},20);
  const h=open("bolt",{take:7,limit:200}),g=h.game;home(h);h.b.wait(1);assert.ok(h.log.won);assert.deepEqual([...g.sets.keys()].filter(k=>!/^(tenth|frames|view|cross|notice)$/.test(k)),[]);assert.ok(!g.actors.some(a=>/mechanic|gateman/.test(a.id)));assert.equal(g.vehicle("hero")?.mate??"","");assert.ok(!g.hero.clip&&!h.story.who("khan").clip);
});
test("whoever skips the talk in the car still walks away to the rain song",()=>{
  const h=open("bolt",{take:8,limit:60});h.b.wait(1.5);h.b.tap("act");until(h,()=>h.story.step===9,3);assert.equal(h.story.song,"rain");
});
