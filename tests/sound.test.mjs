import assert from "node:assert/strict";
import test from "node:test";
import {build} from "esbuild";
import {Car} from "../app/explore/_sound/car.ts";
import {props} from "../app/explore/_sound/cues.ts";
import {Drive} from "../app/explore/_sound/drive.ts";
import {hear,stuff} from "../app/explore/_sound/events.ts";
import {parts,score,stings,tempo} from "../app/explore/_sound/groove.ts";
import {motors,passing} from "../app/explore/_sound/motors.ts";
import {recipes,render} from "../app/explore/_sound/recipes.ts";
import {grounds} from "../app/explore/_sound/steps.ts";
import {tune,voice} from "../app/explore/_sound/talk.ts";
import {nearest} from "../app/explore/_sound/tuning.ts";
import {bands,centroid,likeness,loudness} from "../tools/sound/analyse.ts";
import {carAt,steps,water} from "../tools/sound/published.ts";
import {idle} from "../city/game.ts";
import {plan,props as things} from "../city/plan.ts";
import {Pulse} from "../city/pulse.ts";
import {specs} from "../city/ride.ts";
import {Town} from "../city/town.ts";
import {Bot} from "./bot.mjs";

const rate=48000,loops=/^(pass:|idle:)|^(surf|wash|wind|rustle|city|murmur|flutter)$/;
const top=d=>d.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
const run=(model,seconds,state)=>{
  const out=new Float32Array(rate*seconds);
  Object.assign(model,state);
  for(let i=0;i<out.length;i+=128)model.run(out.subarray(i,Math.min(i+128,out.length)));
  return out.slice(rate/2);
};
const apart=(data,target)=>{
  const got=bands(data,rate,target.at,target.width),weight=target.level.map(v=>10**(v/20)),total=weight.reduce((a,b)=>a+b);
  const shift=got.reduce((s,v,i)=>s+(v-target.level[i])*weight[i],0)/total;
  return Math.sqrt(got.reduce((s,v,i)=>s+(v-shift-target.level[i])**2,0)/got.length);
};
const shelf=new Map(),take=key=>{if(!shelf.has(key)){assert.ok(recipes[key],"nobody can draw "+key);shelf.set(key,render(key,0,32000,true)[0])}return shelf.get(key)};
// Lays sounds over each other the way the mixer does, before its limiter.
const mix=(layers,seconds)=>{
  const out=new Float32Array(Math.round(seconds*32000));
  for(const {key,level,rate=1,delay=0,hold=9} of layers){
    const src=take(key),from=Math.round(delay*32000);
    for(let i=0;i*rate<src.length-1&&from+i<out.length;i++){const p=i*rate,k=Math.floor(p),late=i/32000-hold;out[from+i]+=(src[k]+(src[k+1]-src[k])*(p-k))*level*(late>0?Math.exp(-late/.05):1)}
  }
  return out;
};

test("every sound is finite, unclipped and free of clicks at its edges",()=>{
  for(const key of Object.keys(recipes))for(const side of [[0,rate],[1,32000]].flatMap(([take,rate])=>render(key,take,rate,true))){
    assert.ok(side.every(Number.isFinite),key+" has a broken sample");
    if(key.startsWith("hall:"))continue;
    const high=top(side);
    assert.ok(high>.0005&&high<1,key+" peaks at "+high);
    if(loops.test(key)){
      let step=0;
      for(let i=1;i<side.length;i++)step=Math.max(step,Math.abs(side[i]-side[i-1]));
      assert.ok(Math.abs(side[0]-side.at(-1))<=step,key+" clicks where it loops");
    }else assert.ok(Math.abs(side[0])<high*.03&&Math.abs(side.at(-1))<high*.03,key+" starts or ends with a click");
  }
});
test("no two takes match, and the same take is always the same",()=>{
  for(const key of Object.keys(recipes).filter(k=>!k.startsWith("hall:"))){
    const [a]=render(key,1,32000,true),[b]=render(key,2,32000,true);
    assert.deepEqual(a,render(key,1,32000,true)[0]);
    // One bar or string always gives nearly one wave. The player varies the rest.
    assert.ok(likeness(a,b,60)<(/^(steel|bass|tine|bar|pad|lead|brass|kit):/.test(key)?.99999:.985),key+" repeats itself");
  }
});
test("tone follows published measurements",()=>{
  const near=(name,data,target,limit)=>{const off=apart(data,target);assert.ok(off<limit,name+" is "+off.toFixed(1)+" dB off")};
  near("harbour",render("wash",0,rate)[0],water,3.2);
  near("tyres",run(new Car(motors.hatch,rate),2.5,{speed:50/3.6}),carAt(50,"tyres"),1.5);
  near("car",run(new Car(motors.hatch,rate),2.5,{speed:50/3.6,rpm:2400,load:.35}),carAt(50),3);
  for(const name of ["pavement","wood","water"]){
    const [low,high]=steps.bright[name],takes=[0,1,2,3,4,5].map(i=>centroid(render("heel:"+name,i,rate)[0],rate)),mean=takes.reduce((a,b)=>a+b)/6;
    assert.ok(mean>low*.85&&mean<high*1.15,name+" averages "+Math.round(mean)+" Hz");
  }
});
const pitchOf=(d,rate,low,high)=>{
  let best=0,at=0;
  for(let lag=Math.floor(rate/high);lag<=rate/low;lag++){let s=0;for(let i=0;i<rate*.12;i++)s+=d[i+2000]*d[i+2000+lag];if(s>best){best=s;at=lag}}
  return rate/at;
};
test("instruments are in tune",()=>{
  for(const [key,hz] of [["bar:69",440],["steel:57",220],["bass:45",110],["brass:57",220],["tine:69",440],["lead:69",440]]){
    const got=pitchOf(render(key,0,rate)[0],rate,hz*.8,hz*1.25);
    assert.ok(Math.abs(12*Math.log2(got/hz))<.2,key+" sounds at "+got.toFixed(1)+" Hz");
  }
});
test("horns and crickets sit where they should",()=>{
  // European rules want most of a car horn's sound between 1800 and 3550 Hz.
  const [low,mid]=bands(render("honk:car",0,rate)[0],rate,[600,2528],1);
  assert.ok(mid>low,"car horn is dull");
  for(let take=0;take<3;take++){
    const d=render("cricket",take,rate)[0];let best=0,at=0;
    for(let hz=3000;hz<7000;hz*=1.002){let a=0,b=0;for(let i=0;i<d.length;i++){const w=2*Math.PI*hz*i/rate;a+=d[i]*Math.cos(w);b+=d[i]*Math.sin(w)}if(a*a+b*b>best){best=a*a+b*b;at=hz}}
    assert.ok(at>4500&&at<4900,"cricket at "+Math.round(at));
  }
});
const kinds=[["step"],["jump"],["jump","hatch"],["land"],["land","hatch"],["land","moto"],["splash"],["splash","launch"],["punch"],["swing"],["hit"],["crash","hatch"],["crash","bmx"],["crash","jetski"],["crash","plane"],["coin"],["door","hatch"],["door","bmx"],["door","launch"],["bail"],["chute"],["boost","comet"],["boost","moto"],["jump","moto"],["cheer"],["parcel"],["fail"],["win","m1"],["start"],["start","siren"],["start","firework"],["blast","board0"],["blast","safe"],["blast","sign"],["blast","duke"],["say","Moxie: Hi"],["rescue"],...Object.keys(specs).map(m=>["honk",m]),...Object.keys(things).map(k=>["break",k])];
test("everything that can happen makes a sound, and harder is louder",()=>{
  for(const [kind,what] of kinds)for(const seat of kind==="start"&&!what?["","hatch","plane"]:[""]){
    const [soft,hard]=[.15,1].map(force=>{
      const e={kind,x:0,y:0,z:0,force,what},{layers,sting,range,size}=hear(e,true,"sand",seat,()=>.5),out=mix(layers,1.8);
      assert.ok(layers.length&&size>0&&range>size,kind+" has nowhere to be");
      assert.ok(out.every(Number.isFinite)&&top(out)>.02,kind+" "+what+" is silent");
      // The limiter has a little to do on the worst wreck, never a lot.
      assert.ok(top(out)*.8<1.9,kind+" "+what+" peaks at "+top(out).toFixed(2));
      assert.ok(!sting||stings[sting]);
      return loudness(out,32000);
    });
    if(["crash","break","splash","punch","land","boost"].includes(kind))assert.ok(hard>soft+2,kind+" "+what+" is as loud soft as hard");
  }
  assert.deepEqual(Object.keys(stuff).sort(),Object.keys(things).sort());
  for(const ground of Object.keys(grounds))assert.ok(top(mix(hear({kind:"step",x:0,y:0,z:0,force:1},true,ground).layers,1))>.02);
});
test("the score holds together from a stroll to a chase, and gets louder, quicker and fuller on the way",()=>{
  let before=-99,few=0;
  for(const level of [0,.3,.6,1]){
    const tick=15/tempo(level),hits=[];
    for(let bar=0;bar<8;bar++)for(let i=0;i<16;i++)for(const h of score(bar,i,level))hits.push({...h,delay:(bar*16+i)*tick+h.late});
    const out=mix(hits,128*tick),loud=loudness(out,32000);
    assert.ok(top(out)<1.7,level+" peaks at "+top(out).toFixed(2));assert.ok(loud>before+1,level+" averages "+loud.toFixed(1)+" after "+before.toFixed(1));
    assert.ok(hits.length>few,level+" adds nothing");before=loud;few=hits.length;
  }
  assert.ok(tempo(1)>tempo(0)*1.2);for(const [key] of parts())take(key);
  for(const {score:notes} of Object.values(stings))for(const [,kind,note] of notes)take(kind==="kit"?"kit:"+note:nearest(kind,note).key);
});
test("the score rises within a second or so of a fast ride and settles over several on a calm walk",()=>{
  const city=plan([]),town=new Town(city,{name:"Zip"}),g=town.game,pulse=new Pulse(),c=g.vehicle("comet");town.step(1/60,idle);
  const play=(seconds,cmd)=>{for(let i=0;i<seconds*60;i++){g.events.length=0;town.step(1/60,{...idle,...cmd});pulse.step(1/60,town.signs)}return pulse.level};
  g.put(c,28,-440,0,1.2);g.enter(c);const still=play(1,{}),quick=play(6,{y:1,sprint:true}),top=pulse.level;assert.ok(quick>still+.3,still+" then "+quick);
  const p=new Pulse(),all={speed:1,chase:1,time:1,danger:1};p.step(1,all);assert.ok(p.level>.8,"slow to build: "+p.level);
  g.put(c,28,-440,0,1.2);g.leave(true);const soon=play(.8,{y:1,view:0});assert.ok(soon>top*.55,"dropped at once: "+soon);assert.ok(play(12,{y:1,view:0})<.12,"never settled: "+pulse.level);
});
test("the opening chase is never scored like a stroll",()=>{
  const town=new Town(plan([]),{name:"Zip"}),b=new Bot(town),pulse=new Pulse();b.watch.push(t=>pulse.step(1/60,t.signs));
  b.board("first");let low=1;for(let i=0;i<60*8;i++){b.step(b.steer(town.goal));if(i>90)low=Math.min(low,pulse.level)}assert.ok(low>.45,"fell to "+low.toFixed(2));
});
test("people sound like themselves and stop talking",()=>{
  for(const text of ["Hey! The parcel's here!","Which way to the pier?","Hey","I've held this since Monday, and I will hold it."]){
    const beats=tune(text);
    assert.ok(beats.length>=2&&beats.length<=8&&beats.at(-1).at<1.4,text);
    assert.ok(beats.every((b,i)=>!i||b.at>beats[i-1].at));
  }
  assert.equal(tune("...").length,0);assert.equal(tune("(leans on nothing)").length,0);
  assert.deepEqual(voice("Ruth"),voice("Ruth"));
  assert.ok(new Set(["Ruth","Omar","Pip","Lola","Gus","Bea"].map(n=>voice(n).join())).size>3);
  assert.ok(recipes["say:"+voice("Duke")[0]]);
});
test("props of the race and the desk all exist",()=>{
  for(const key of [...props,"shift","pop","boost","crash:car","pass:racer","wind"])assert.ok(recipes[key],key);
  for(const id of Object.keys(passing))assert.ok(motors[id],id);
  for(const id of Object.keys(specs))assert.ok(motors[id],id+" has no engine");
});
test("engines start, pull through every gear and settle",()=>{
  for(const [id,s] of Object.entries(specs)){
    const m=motors[id],d=new Drive(m,{max:s.top*s.boost,power:s.accel});let v=0,high=0;
    for(let i=0;i<40;i++)d.step(.02,0,true);
    assert.ok(!m.fire.length||d.rpm>m.idle*.6,id+" never caught");
    for(let i=0;i<900;i++){v=Math.min(s.top*s.boost,v+s.accel*(1-(v/(s.top*s.boost))**2*.86)*.02);d.step(.02,v,true);high=Math.max(high,d.rpm)}
    if(m.gears.length>1)assert.equal(d.gear,m.gears.length-1,id+" stops in gear "+d.gear);
    assert.ok(high<=m.top*1.001,id+" over-revs");
    for(let i=0;i<300;i++){v=Math.max(0,v-.6);d.step(.02,v,true)}
    if(m.fire.length)assert.ok(Math.abs(d.rpm-m.idle)<m.idle*.2,id+" idles at "+d.rpm);
    for(let i=0;i<200;i++)d.step(.02,0,false);
    assert.equal(d.rpm,0);
  }
});
test("the live engine stays inside its headroom",()=>{
  for(const id of Object.keys(specs)){
    const m=motors[id];
    for(const [rpm,load,speed,slip] of [[m.idle,.07,0,0],[m.top,1,24,1],[(m.idle+m.top)/2,.5,18,0]])for(const surface of rpm===m.top?["asphalt","sand","wood","water"]:["asphalt"]){
      const d=run(new Car(m,rate),1,{rpm:m.fire.length?rpm:0,load,speed,slip,work:load,surface}),high=top(d);
      assert.ok(d.every(Number.isFinite)&&high<2,id+" on "+surface+" peaks at "+high);
      if(speed||m.fire.length)assert.ok(loudness(d,rate)>-60&&loudness(d,rate)<-10,id+" on "+surface+" is "+loudness(d,rate));
    }
  }
});
test("the two scripts are small and keep inside the site's rules",async()=>{
  for(const name of ["worker","live"]){
    const out=await build({entryPoints:["app/explore/_sound/"+name+".ts"],bundle:true,minify:true,write:false,format:"esm",target:"es2022"}),{text}=out.outputFiles[0];
    assert.ok(text.length<64000,name+" is "+text.length);
    assert.doesNotMatch(text,/\beval\(|new Function|blob:|importScripts|https?:/);
  }
});
