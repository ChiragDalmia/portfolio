import "../city/later.ts";
import assert from "node:assert/strict";
import {readFileSync,readdirSync,statSync} from "node:fs";
import test from "node:test";
import {Ear} from "../app/explore/_sound/ear.ts";
import {stations} from "../app/explore/_sound/radio.ts";
import {recipes} from "../app/explore/_sound/recipes.ts";
import {start,Store} from "../app/explore/_sound/samples.ts";
import {Card,Desk,Hands} from "../tools/sound/deaf.ts";
import {idle} from "../city/game.ts";
import {along} from "../city/land.ts";
import {plan} from "../city/plan.ts";
import {Room} from "../city/rooms.ts";
import {Town} from "../city/town.ts";

const marks=JSON.parse(readFileSync("city/audio/marks.json","utf8")),files=readdirSync("city/audio").filter(f=>f.endsWith(".mp3")),code=["events","grains","place","radio","rider","street"].map(n=>readFileSync("app/explore/_sound/"+n+".ts","utf8")).join("")+readFileSync("app/explore/_city/sound.ts","utf8");
const list=Object.fromEntries(files.map(f=>{const name=f.slice(0,-4),m=marks[name];return [name,[name+".mp3",m?Math.max(...m.cuts.map(c=>c[0]+c[1])):120,m?.kind??"track",m?.cuts??[]]]}));
test("every recording is used, listed, credited, and all of them together are small",()=>{
  assert.deepEqual(Object.keys(marks).filter(k=>!files.includes(k+".mp3")),[]);
  const credit=readFileSync("city/art/licences.txt","utf8");
  for(const name of Object.keys(list)){assert.ok(code.includes('"'+name)||code.includes("sting-")&&name.startsWith("sting-"),name+" is never played");assert.ok(new RegExp("\\b"+name+"\\b").test(credit),name+" has no credit")}
  for(const [track] of stations)assert.ok(list[track],track);
  assert.ok(files.reduce((n,f)=>n+statSync("city/audio/"+f).size,0)<9e6);
});
test("a phone can hold the city",()=>{
  const size=k=>marks[k].cuts.reduce((n,c)=>n+c[1],0)*32000*4/2**20,loops=Object.keys(marks).filter(k=>marks[k].kind==="loop"),banks=Object.keys(marks).filter(k=>marks[k].kind==="bank");
  const store=new Store(new Desk(),{},{},true);
  // What is playing cannot be put away, so everything that loops has to fit, with a wreck on top. Engines live with the audio thread, all of them at the very worst.
  assert.ok(loops.reduce((n,k)=>n+size(k),0)+size("crash-big")+size("crash")<store.limit/2**20,"loops need "+loops.reduce((n,k)=>n+size(k),0).toFixed(1));
  assert.ok(store.limit/2**20+14+banks.reduce((n,k)=>n+size(k),0)<60,"in all "+(store.limit/2**20+14+banks.reduce((n,k)=>n+size(k),0)).toFixed(1));
});
test("the mark at the head of a file puts every cut where it belongs",()=>{
  for(const [rate,lead] of [[48000,0],[32000,1105],[44100,529]]){const x=new Float32Array(rate);x[Math.round(rate*.05)+lead]=.8;for(let i=Math.round(.2*rate)+lead;i<rate;i++)x[i]=.95;assert.equal(start(x,rate),Math.round(rate*.05)+lead+Math.round(.15*rate))}
});
// The whole mixer on a sound card nobody hears.
const city=async(small,work,given=list)=>{
  const was=["AudioContext","OfflineAudioContext","AudioWorkletNode","Audio","Worker","fetch","localStorage"].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]),name=c=>c.repeat(40),kept=new Map();
  const put=(k,value)=>Object.defineProperty(globalThis,k,{value,configurable:true,writable:true}),names=new Map(Object.keys(given).map((k,i)=>[i.toString(16).padStart(40,"0")+".mp3",k])),asked=[];
  put("AudioContext",Desk);put("OfflineAudioContext",Desk);put("AudioWorkletNode",Card.Motor);put("Audio",Card.Player);put("Worker",Hands);put("localStorage",{getItem:k=>kept.get(k)??null,setItem:(k,v)=>kept.set(k,String(v))});
  put("fetch",async url=>{const k=names.get(String(url).split("/").pop());if(k){asked.push(k);return {ok:true,arrayBuffer:async()=>({key:k,seconds:given[k][1]+.3})}}return {ok:true,json:async()=>({format:2,revision:"",sound:{render:name("a")+".js",live:name("b")+".js"},licences:"",audio:Object.fromEntries([...names].map(([f,k])=>[k,[f,...given[k].slice(1)]]))})}});
  Card.players.length=Card.motors.length=0;
  try{
    const {Sound}=await import("../app/explore/_city/sound.ts"),card=new Desk(),sound=new Sound(small,card),town=new Town(plan([])),g=town.game,air={rain:0,wet:0};town.menu=undefined;sound.start();for(let i=0;i<50&&!sound.mix?.stage.ready;i++)await new Promise(r=>setTimeout(r,4));assert.ok(sound.mix,"never started");
    // The next press lets the radio begin, long before anybody is in a car.
    sound.start();
    // The guards in the game would hide a mistake. Here it is one, and so is a name nobody knows.
    let broken;const {mix}=sound,guard=(o,k)=>{const f=o[k];o[k]=function(...a){try{return f.apply(this,a)}catch(e){broken??=e;throw e}}};
    for(const [o,k] of [[mix.place,"update"],[mix.place,"body"],[mix.street,"update"],[mix.street,"siren"],[mix.rider,"update"],[mix.radio,"update"],[sound,"put"],[sound,"echo"],[sound,"floor"],[mix.stage,"play"]])guard(o,k);
    const ask=mix.store.ask;mix.store.ask=function(key,...a){const k=key.split("#")[0];if(!given[k]&&!Object.hasOwn(recipes,k))broken??=new Error("nobody knows "+key);return ask.call(this,key,...a)};
    const heard=()=>new Set(card.played.map(p=>p.buffer.key)),state={hour:13,room:undefined,free:true,view:undefined};
    const run=async(seconds,each,cmd=idle)=>{for(let i=0;i<seconds*60;i++){card.currentTime+=1/60;g.events.length=0;if(state.free)g.step(1/60,cmd);each?.(i);for(const e of g.events)sound.play(e,g);const h=g.riding??g.hero;sound.update({game:g,room:state.room,doors:town.doors,sky:{now:air},games:{cops:[]},disc:state.disc},{x:h.x,y:h.y+3,z:h.z-6,yaw:0},state.hour,1/60);if(i%4===0)await new Promise(r=>setImmediate(r))}if(broken)throw broken};
    const live=k=>card.played.some(p=>p.buffer.key===k&&p.node.loop&&p.stop>card.currentTime);
    await work({sound,mix,town,g,card,run,heard,live,state,air,asked,kept});sound.dispose();
  }finally{for(const [k,d] of was)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}
};
const beach={x:80,z:-440},strip={x:28,z:-440};
test("the beach is sea, wind and people, with no music at all",()=>city(true,async({sound,mix,g,run,heard,live,card})=>{
  Object.assign(g.hero,beach,{y:g.world.land(beach.x,beach.z)});await run(12);
  for(const k of ["surf","wind","beach-crowd"])assert.ok(live(k),k+" is missing");assert.ok(heard().has("wave"),"no wave broke");
  for(const k of heard())assert.ok(!/^(radio|sting|bar)/.test(k),k+" on an empty beach");
  assert.ok(Card.players.every(p=>p.paused),"something plays music");
  await run(12,i=>{if(i%18===0)sound.play({kind:"step",x:g.hero.x,y:g.hero.y,z:g.hero.z,force:.5},g)},{...idle,y:1});const steps=card.played.filter(p=>p.buffer.key==="step-sand");assert.ok(steps.length>12,steps.length+" steps");
  assert.ok(steps.every((s,i)=>!i||s.buffer!==steps[i-1].buffer),"the same step twice running");assert.ok(mix.stage.slots.length<=18);
}));
test("a car brings its engine, its tyres and a radio under it, which one press changes and the last one turns off",()=>city(false,async({sound,mix,g,run,live,kept})=>{
  const c=g.cars.find(c=>c.model==="comet");g.put(c,strip.x,strip.z,0,1.2);assert.equal(sound.dial,"");g.enter(c);await run(6,undefined,{...idle,y:1,sprint:true});
  const own=Card.motors.filter(m=>m.live&&!m.options.lite);assert.equal(own.length,1);assert.ok(own[0].parameters.get("rpm").value>1200);assert.ok(own[0].layers.includes("v8"),"no recorded engine");assert.ok(live("roll"));
  assert.equal(sound.dial,stations[0][1]);assert.ok(mix.radio.car.level>1&&mix.radio.car.level<=1.5);assert.equal(mix.radio.car.el.paused,false);
  for(let i=1;i<stations.length;i++){sound.tune();assert.equal(sound.dial,stations[i][1])}sound.tune();assert.equal(sound.dial,"Radio off");await run(2);assert.ok(mix.radio.car.el.paused,"off is not off");assert.equal(kept.get("port510:radio"),"-1");
  sound.tune();await run(1);assert.ok(sound.dial);g.leave(true);await run(3);assert.equal(sound.dial,"");assert.equal(mix.radio.car.level,0);
}));
test("rain, night, a wreck and a swim are all heard, and a shop keeps the city outside",()=>city(true,async({sound,mix,town,g,run,live,heard,state,air,card})=>{
  Object.assign(g.hero,strip,{y:g.world.land(strip.x,strip.z)});state.hour=23;Object.assign(air,{rain:1,wet:1});await run(10);assert.ok(live("rain")&&heard().has("thunder"));
  Object.assign(air,{rain:0,wet:0});await run(12);assert.ok(live("crickets")&&!live("rain"),"it never stopped raining");
  const h=g.hero;sound.play({kind:"crash",x:h.x,y:h.y,z:h.z,force:.9,what:"comet"},g);await run(.6);assert.ok(heard().has("crash-big")&&heard().has("glass"));
  const from=card.played.length;for(let i=0;i<40;i++)sound.play({kind:"crash",x:h.x+9,y:h.y,z:h.z,force:.9,what:"hatch"},g);assert.ok(card.played.slice(from).length<=60+18);assert.ok(mix.stage.slots.filter(s=>s.until>card.currentTime).length<=18);
  const door=town.doors.find(d=>d.kind==="cafe"||d.kind==="cup");state.free=false;state.room=new Room(g.plan,door);await run(10);assert.ok(live("cafe")&&!live("surf")&&!live("town"));assert.equal(mix.stage.zone,"room");assert.ok(mix.radio.shop.level>0,"a silent café");const {level}=mix.radio.shop;state.disc=4;await run(1);assert.equal(mix.radio.shop.track,"radio-4","the record that was picked");assert.ok(mix.radio.shop.level>level);state.disc=0;
  state.room=undefined;state.free=true;Object.assign(g.hero,{x:200,z:-300,y:0});await run(6,undefined,{...idle,y:1});assert.ok(heard().has("stroke")&&live("lap"));
}));
test("a hard crash pushes his own engine down and stands on top of it",()=>city(false,async({sound,mix,g,run,card})=>{
  const c=g.cars.find(c=>c.model==="hatch");g.put(c,strip.x,strip.z,0,1.2);g.enter(c);await run(3,undefined,{...idle,y:1});const gains=[],{gain}=mix.stage.seat,set=gain.setTargetAtTime.bind(gain);gain.setTargetAtTime=(...a)=>{gains.push(a);return set(...a)};
  const from=card.played.length;sound.play({kind:"crash",x:c.x,y:c.y,z:c.z,force:.5,what:"hatch"},g);await run(.4);
  assert.ok(Math.min(...gains.map(a=>a[0]))<.2&&gains.at(-1)[0]===1,"the engine never steps back");const keys=new Set(card.played.slice(from).map(p=>p.buffer.key));for(const k of ["crash","glass","body"])assert.ok(keys.has(k)||k==="crash"&&keys.has("crash-big"),k+" is missing");
}));
test("a closed car shuts the street out and an open one does not",()=>city(false,async({mix,g,run})=>{
  const left={};for(const m of ["hatch","convertible","moto"]){const c=g.car("t"+m,m,strip.x,strip.z,0,"#fff");if(!g.cars.includes(c))g.cars.push(c);if(g.hero.ride)g.leave(true);await run(2);g.enter(c);await run(3);left[m]=[mix.stage.hush.gain.value,mix.stage.door.frequency.value]}
  assert.ok(left.hatch[0]<.45&&left.hatch[1]<3000,"closed: "+left.hatch);assert.ok(left.convertible[0]>.9&&left.moto[0]>.9);
}));
test("wind grows with height, a fair is heard on the pier, and rain is another sound under a roof",()=>city(true,async({mix,g,run,live,heard,state,air})=>{
  const h=g.hero,bed=k=>mix.place.beds[k].out.gain.value;state.free=false;
  Object.assign(h,strip,{y:g.world.land(strip.x,strip.z)});await run(6);const low=bed("wind");h.y=113;await run(6);assert.ok(bed("wind")>low*2.5,"wind up there "+bed("wind")+", down here "+low);
  Object.assign(h,{x:200,z:-250,y:5.4});state.hour=20;await run(14);assert.ok(bed("roll")>.2&&bed("crowd")>.35&&live("kids"));const notes=[...heard()].filter(k=>k.startsWith("bar:"));assert.ok(notes.length>2,"no organ");
  state.hour=3;await run(8);assert.ok(bed("roll")<.02,"a fair at three in the morning");
  Object.assign(h,strip,{y:g.world.land(strip.x,strip.z)});state.hour=13;Object.assign(air,{rain:.9,wet:.9});await run(6);const out=[bed("rain"),bed("roof")];const c=g.cars.find(c=>c.model==="hatch");g.put(c,strip.x,strip.z,0,1.2);g.enter(c);await run(6);const inside=[bed("rain"),bed("roof")];
  assert.ok(out[0]>2&&out[0]>inside[0]*1.5&&inside[1]>.8&&out[1]<.1,JSON.stringify([out,inside]));
}));
test("missing music and missing sounds are only silent",()=>city(true,async({sound,g,run})=>{
  const c=g.cars.find(c=>c.model==="hatch");g.put(c,strip.x,strip.z,0,1.2);g.enter(c);await run(4,undefined,{...idle,y:1});sound.tune();await run(1);assert.ok(Card.players.every(p=>p.paused));
},Object.fromEntries(Object.entries(list).filter(([k])=>!/^(radio|sting)/.test(k)))));
test("two pieces of music belong to a moment: a job well done and a very long jump",()=>city(true,async({sound,g,run,heard,card})=>{
  const h=g.hero,at={x:h.x,y:h.y,z:h.z,force:1};sound.play({kind:"win",what:"deal",...at},g);await run(1.5);assert.ok(!heard().has("sting-win"),"a chord for a small deal");
  sound.play({kind:"win",what:"job",...at},g);await run(1.5);assert.ok(heard().has("sting-win"));
  sound.set({sound:2,music:0});const n=card.played.filter(p=>p.buffer.key==="sting-win").length;sound.play({kind:"win",what:"job",...at},g);await run(1);assert.equal(card.played.filter(p=>p.buffer.key==="sting-win").length,n);
}));
test("the store repeats no take, gives one by number, forgets what is late and gives up on what is gone",async()=>{
  let gone=0;await city(true,async({mix,card})=>{
    const {store}=mix;store.ask("glass");for(let i=0;i<40&&!store.pick("glass");i++)await new Promise(r=>setTimeout(r,2));let last;for(let i=0;i<60;i++){const b=store.pick("glass");assert.notEqual(b,last);last=b}
    assert.equal(store.pick("glass#3"),store.trays.get("glass").cuts[3]);
    let late=0;store.soon("fog",()=>late++,-1);for(let i=0;i<40&&!store.trays.has("fog");i++)await new Promise(r=>setTimeout(r,2));assert.equal(late,0);
    const real=globalThis.fetch;globalThis.fetch=async()=>{gone++;return {ok:false}};for(let i=0;i<20;i++){store.ask("cheer");await new Promise(r=>setTimeout(r,1))}assert.equal(gone,3);globalThis.fetch=real;
    store.limit=1;card.currentTime+=20;store.trim();assert.equal(store.bytes,0);
  });
});
test("a wall takes the top off, a street answers, the sand does not, and a car going by is late",()=>{
  const city=plan([]),{world}=new Town(city).game,ear=new Ear(),eye=p=>({...p,yaw:0}),put=p=>{const q={...p,y:world.land(p.x,p.z)+1.6};ear.set(q,eye(q),world);return q};
  put(beach);assert.equal(ear.zone(),"open");assert.equal(ear.walls({x:beach.x+15,y:ear.y,z:beach.z}),0);
  const b=city.blocks.filter(b=>b.kind==="wall"&&b.w>14&&b.d>14&&b.top-b.base>9).sort((p,q)=>q.w-p.w)[0],s=Math.sin(b.yaw),c=Math.cos(b.yaw),off=b.w/2+4,one={x:b.x+c*off,y:b.base+1.6,z:b.z-s*off},two={x:b.x-c*off,y:b.base+1.6,z:b.z+s*off};ear.set(one,{...one,yaw:0},world);
  const thick=ear.walls(two),clear=ear.place(two,9,200),dull=ear.behind(clear,thick);assert.ok(thick>5,"only "+thick);assert.ok(dull.cut<1600&&dull.level<clear.level*.6);
  const zones=new Set();for(const t of city.tracks)for(let d=5;d<t.length;d+=25){const p=along(t,d);put(p);zones.add(ear.zone())}assert.ok(zones.has("street")&&zones.has("open"),[...zones].join());
});
test("without a sound card, or with a sleeping one, nothing happens and nothing breaks",async()=>{
  const {Sound}=await import("../app/explore/_city/sound.ts"),was=globalThis.AudioContext,town=new Town(plan([])),h=town.game.hero,e={kind:"crash",x:0,y:0,z:0,force:1,what:"hatch"};
  const all=s=>{s.start();s.tune();assert.equal(s.dial,"");s.play(e,town.game);s.update(town,{x:h.x,y:h.y,z:h.z,yaw:0},12,1/60);s.cue("open");s.set({sound:1,music:1});s.pause(true);s.pause(false);s.dispose()};
  delete globalThis.AudioContext;all(new Sound(false));globalThis.AudioContext=class{constructor(){throw new Error("blocked")}};all(new Sound(true));if(was)globalThis.AudioContext=was;else delete globalThis.AudioContext;
  await city(true,async({sound,card})=>{card.state="suspended";const n=card.played.length;for(let i=0;i<30;i++){card.currentTime+=1/60;sound.play(e,town.game);sound.update(town,{x:h.x,y:h.y,z:h.z,yaw:0},12,1/60)}assert.equal(card.played.length,n)});
});
