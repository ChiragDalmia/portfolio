// What a shop sells is seen, held and kept, and what a mission says and pays is what happens.
import "../city/later.ts";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import test from "node:test";
import assert from "node:assert/strict";
import {build} from "esbuild";
import {works} from "../city/guide.ts";
import {shore} from "../city/land.ts";
import {gigs} from "../city/missions.ts";
import {plan} from "../city/plan.ts";
import {fresh,verify} from "../city/save.ts";
import {Town} from "../city/town.ts";
import {route} from "../city/trail.ts";
import {Bot} from "./bot.mjs";

const city=plan(works),gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const start=(save={})=>{const town=new Town(city,save);return {town,b:new Bot(town),g:town.game,m:town.missions}};
const put=(g,x,z,y)=>Object.assign(g.hero,{x,z,y:y??g.world.floor(x,z,3),vx:0,vy:0,vz:0,state:"foot",ground:true,ride:"",stun:0});
const inside=(name,save={cash:500})=>{const o=start(save),d=o.town.doors.find(d=>d.name===name);o.town.enter(d);const at=o.town.room.mark("desk");Object.assign(o.g.hero,{x:at.x,z:at.z});o.b.wait(.2);const open=()=>{o.town.open(o.town.desk(d));return o.town.menu};return {...o,d,open,row:t=>o.town.menu.rows.find(r=>r.text.startsWith(t))}};
const load=async file=>{const o=await build({entryPoints:[new URL("../app/explore/_city/"+file,import.meta.url).pathname.replace(/^\/(\w:)/,"$1")],bundle:true,write:false,format:"cjs",platform:"node",logLevel:"error",external:["three"]});const m={exports:{}};new Function("module","exports","require",o.outputFiles[0].text)(m,m.exports,createRequire(import.meta.url));return m.exports};

test("a colour is on him while he looks at it, and costs nothing until he picks it",()=>{
  const {town,g,open,row}=inside("Neon Nails");open();assert.deepEqual(town.menu.rows.map(r=>r.text),["Purple","Magenta","Rust","Olive","Green","Leave"]);assert.ok(row("Purple").off);
  for(const [i,name] of ["Magenta","Rust","Olive","Green"].entries()){row(name).see();assert.equal(town.trying,i+1)}assert.equal(town.look,0);assert.equal(g.cash,500);
  // A thumb cannot rest on a row, so the first press shows it and the second keeps it.
  row("Leave").see();assert.equal(town.trying,undefined);row("Rust").act();assert.equal(town.trying,2);assert.equal(g.cash,500);assert.ok(row("Rust").note);row("Rust").act();
  assert.equal(town.look,2);assert.equal(g.cash,490);assert.equal(town.trying,undefined);assert.ok(!town.menu&&/Rust/.test(town.note.text));
  open();row("Olive").see();row("Leave").act();assert.equal(town.trying,undefined);assert.equal(town.look,2);assert.equal(g.cash,490);
  const poor=inside("Neon Nails",{cash:4});poor.open();poor.row("Green").act();poor.row("Green").act();assert.equal(poor.town.look,0);assert.equal(poor.g.cash,4);
});
test("a room that does something else does not sell colours",()=>{
  for(const name of ["Tiki Tattoo","Disco Dentist"]){const {town,g,open}=inside(name);open();assert.ok(!town.menu.rows.some(r=>/colour/i.test(r.text)||/\$/.test(r.value??"")),name+" takes money for nothing");town.menu.rows[0].act();assert.ok(town.note);assert.equal(g.cash,500);assert.equal(town.look,0)}
});
test("what he buys to eat is in his hand, he walks off with it, and a car ends the meal",()=>{
  for(const [name,what,clip] of [["Guava Grill","food","drink"],["Cup O' Sun","drink","drink"],["Lucky Laundry","parcel","carry"]]){
    const {town,b,g,open}=inside(name),h=g.hero;open();town.menu.rows[0].act();b.wait(.2);assert.equal(town.meal?.what,what,name);assert.equal(h.clip,clip);
    town.exit();b.wait(.5);const at={x:h.x,z:h.z};for(let i=0;i<60;i++)b.step({y:1,view:h.yaw});assert.ok(gap(h,at)>1.5,"he is held still");assert.equal(h.clip,clip);
    b.wait(12);assert.equal(town.meal,undefined);assert.equal(h.clip,undefined,name+" never leaves his hand");
  }
  const {town,b,g,open}=inside("Guava Grill");open();town.menu.rows[0].act();b.wait(.2);town.exit();const c=g.car("t","taxi",g.hero.x+2,g.hero.z,0,"#fff");g.enter(c);b.wait(.2);assert.equal(town.meal,undefined);
});
test("the run a meal gives him is still there after a reload",()=>{
  const {town,b,g,open}=inside("Guava Grill");open();town.menu.rows[0].act();town.exit();b.wait(20);const left=g.pep-g.time,save=verify(JSON.parse(JSON.stringify({...fresh(),...town.save()})));assert.ok(left>50&&left<56);
  const again=new Town(city,save).game;assert.ok(Math.abs(again.pep-again.time-left)<1.5,again.pep-again.time+" s are left of "+left);
  for(const pep of [-4,9e9,"x",NaN])assert.equal(verify({...save,pep}).pep,undefined);b.wait(60);assert.equal(town.save().pep,undefined);
});
test("buoys rest once they are down, and the note, the purse and the bonus agree",()=>{
  const {town,b,g,m}=start({cash:0}),gig=gigs.find(o=>o.id==="buoys");put(g,...gig.at);b.wait(.1);m.start(gig);const c=g.vehicle("boat"),{buoys}=town.games,last=buoys[7];g.put(c,last.x-14,last.z,Math.PI/2,0);g.enter(c);b.wait(.1);
  town.games.now="buoy";town.games.time=60;town.games.score=7;for(const p of buoys.slice(0,7)){g.gone.add(p);town.games.struck.add(p)}let end=g.time+9;while(m.now&&g.time<end)b.step({y:1});
  assert.ok(!m.now&&m.done.has("buoys"));const [,pay,more]=/\$(\d+), \$(\d+) of it a bonus/.exec(town.note.text)??[];assert.equal(+pay,g.cash,town.note.text);assert.equal(pay-more,gig.pay);
  // He drives on through where they stand up again.
  end=g.time+4;while(g.time<end){b.step({y:1,x:.7});assert.equal(town.games.now,"","the clock runs again")}
  const p=buoys.find(q=>gap(q,c)>70);Object.assign(c,{vx:0,vz:0});g.put(c,p.x-60,p.z,Math.PI/2,0);b.wait(.1);g.put(c,p.x-14,p.z,Math.PI/2,0);end=g.time+4;while(!town.games.now&&g.time<end)b.step({y:1});
  // Whoever comes back from further off may have another go.
  assert.ok(town.games.calm===false||town.games.now==="buoy");
});
test("after a lost mission the person or door beside him comes first, and another try only where there is nothing",()=>{
  const {town,b,g,m}=start(),gig=gigs.find(o=>o.id==="valet"),[x,z]=gig.at;put(g,x,z);b.wait(.1);m.start(gig);b.wait(.1);m.lose("He saw you and drove off.");put(g,60,-160);b.wait(.1);assert.equal(g.prompt?.text,"Try again");
  const d=town.doors.find(d=>d.name==="Neon Nails");put(g,d.x,d.z,d.y);b.wait(.1);assert.match(g.prompt?.text??"",/^Go into/);
  put(g,60,-160);b.wait(.1);assert.equal(g.prompt?.text,"Try again");
});
test("off the ramp on the roof there is a clear flight and a place to land",()=>{
  const ramp=city.ramps.find(r=>r.y>10&&r.y<14&&r.x<-100&&r.z>250),out={x:Math.sin(ramp.yaw),z:Math.cos(ramp.yaw)};
  for(const v of [15,19,23,28]){
    const {g,b}=start(),c=g.car("fly"+v,"moto",ramp.x-out.x*7,ramp.z-out.z*7,ramp.yaw,"#ff5fa2",ramp.y);put(g,c.x,c.z,ramp.y);g.enter(c);Object.assign(c,{vx:out.x*v,vz:out.z*v});let flew=0,bang=0;
    for(let i=0;i<360&&(!flew||!c.ground);i++){b.step({y:1});if(!c.ground&&c.y>1.5)flew=1;for(const e of g.events)if(flew&&c.y>2.5&&e.kind==="crash"&&gap(e,c)<4&&Math.abs(e.y-c.y)<3)bang=Math.max(bang,e.force)}
    assert.ok(flew&&bang<.1&&c.y<4&&gap(c,ramp)>24,"at "+v+" m/s he hits something at "+[c.x,c.y,c.z].map(Math.round)+" with "+bang);
  }
});
test("nobody turns the sky while he looks at it",()=>{
  const {town,b,g,m}=start(),gig=gigs.find(o=>o.id==="rain");put(g,gig.at[0],gig.at[1]);town.sky.hour=17.6;b.wait(.1);m.start(gig);for(let i=0;i<20;i++){const was=town.sky.hour;b.wait(1);const went=(town.sky.hour-was+24)%24;assert.ok(went<.04,"the clock moved "+went+" hours in a second")}
});
test("on wheels the way to a hotel stays off the sand, on foot it need not",()=>{
  // The long lane over the beach: near the water, away from every street.
  const {g}=start(),sand=p=>{const s=g.world.street(p.x,p.z);return shore(p.x,p.z)<60&&p.x>40&&(!s||gap(s,p)>14)};
  const to=city.doors?.find?.(d=>d.name==="Casa Tangerine")??{x:179,z:273},l=route(city,{x:23,z:-330,y:1.2,ride:"taxi"},{x:to.x,z:to.z,y:1.2});let on=0,all=0;
  for(let i=1;i<l.length;i++)for(let k=0,n=Math.ceil(gap(l[i],l[i-1])/4);k<n;k++){const p={x:l[i-1].x+(l[i].x-l[i-1].x)*k/n,z:l[i-1].z+(l[i].z-l[i-1].z)*k/n};all++;if(sand(p))on++}
  assert.ok(all>100);assert.ok(on<all*.06,on+" of "+all+" steps of the way are on the sand");
});
test("a fare is let out at a door that has a street in front of it",()=>{
  const {town,g,b}=start();let n=0;for(const [x,z] of [[23,-330],[-120,-300],[60,300],[23,100]])for(let i=0;i<5;i++){
    const c=g.car("cab"+x+z+i,"taxi",x,z,0,"#ffc62e");c.driver="";put(g,x,z);g.enter(c);b.wait(.3);const s=town.spots.find(s=>s.text==="Pick up a fare");if(!s){g.leave();continue}s.go();const {to}=town.jobs.now,way=g.world.street(to.x,to.z);n++;assert.ok(way&&gap(way,to)<14,to.name+" is "+gap(way,to)+" m from a street");town.jobs.drop?.();town.jobs.now=undefined;g.leave()}
  assert.ok(n>3,"only "+n+" fares were found");
});
test("every voice on the line has a name, and two people do not talk at once",()=>{
  const {m}=start();for(const who of ["courier"])assert.ok(m.speaker(who)?.length>2,who+" has no name");
  const {town,g,b}=start();const a=g.actors.find(a=>a.state==="stroll");put(g,a.x+1.5,a.z);const said=[];b.watch.push(()=>{for(const e of g.events)if(e.kind==="say")said.push([g.time,e.who,g.actor(e.who)?.say??g.zip.say])});
  g.zip.hush=g.zip.said=0;g.speak(g.zip,"I'm good. I'm good.");const until=g.zip.said;town.jobs.answer(a,"Finally! Thank you!");b.wait(4);
  const his=said.find(s=>s[1]===a.id&&s[2]==="Finally! Thank you!");assert.ok(until>g.time-4&&his&&his[0]>=until,JSON.stringify(said));
});
test("whoever says 'in my day' looks as if they had one",async()=>{
  const {looks}=await load("wardrobe.ts");for(const n of ["cardigan","sky","pink","rose","exec","plum","vest"])assert.ok(!looks.retiree.split(" ").includes(n),n+" is far too young to be a retiree");
  assert.ok(looks.retiree.split(" ").length>2);
});
test("a panel has one highlight, rows that keep their size and room to see him",()=>{
  const css=readFileSync(new URL("../app/explore/_city/panel.css",import.meta.url),"utf8");assert.ok(!/p-row[^{]*:hover/.test(css),"the mouse lights a second row");assert.match(css,/\.p-rows\{[^}]*grid-auto-rows:max-content/);assert.match(css,/\[data-see\]/);
});
