import "../city/later.ts";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {build} from "esbuild";
import {Car} from "../app/explore/_sound/car.ts";
import {props} from "../app/explore/_sound/cues.ts";
import {Drive} from "../app/explore/_sound/drive.ts";
import {footing} from "../app/explore/_sound/ear.ts";
import {hear,stuff,surfaces} from "../app/explore/_sound/events.ts";
import {Engine,voices} from "../app/explore/_sound/grains.ts";
import {motors} from "../app/explore/_sound/motors.ts";
import {recipes,render} from "../app/explore/_sound/recipes.ts";
import {bands,likeness,loudness} from "../tools/sound/analyse.ts";
import {carAt} from "../tools/sound/published.ts";
import {cellSize,north,nx,nz,west} from "../city/land.ts";
import { plan } from "../city/plan.ts";
import { props as things } from "../city/props.ts";
import {specs} from "../city/ride.ts";
import {Town} from "../city/town.ts";

const rate=48000,loops=/^(pass:racer|wind|rustle|flutter)$/,heard=Object.keys(recipes);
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

test("every sound is finite, unclipped and free of clicks at its edges",()=>{
  for(const key of heard)for(const side of [[0,rate],[1,32000]].flatMap(([take,rate])=>render(key,take,rate,true))){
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
  for(const key of heard.filter(k=>!k.startsWith("hall:"))){
    const [a]=render(key,1,32000,true),[b]=render(key,2,32000,true);
    assert.deepEqual(a,render(key,1,32000,true)[0]);
    // One bar always gives nearly one wave. The player varies the rest.
    assert.ok(likeness(a,b,60)<(key.startsWith("bar:")?.99999:.985),key+" repeats itself");
  }
});
test("tone follows published measurements",()=>{
  const near=(name,data,target,limit)=>{const off=apart(data,target);assert.ok(off<limit,name+" is "+off.toFixed(1)+" dB off")};
  near("tyres",run(new Car(motors.hatch,rate),2.5,{speed:50/3.6}),carAt(50,"tyres"),1.5);
  near("car",run(new Car(motors.hatch,rate),2.5,{speed:50/3.6,rpm:2400,load:.35}),carAt(50),3);
});
const pitchOf=(d,rate,low,high)=>{
  let best=0,at=0;
  for(let lag=Math.floor(rate/high);lag<=rate/low;lag++){let s=0;for(let i=0;i<rate*.12;i++)s+=d[i+2000]*d[i+2000+lag];if(s>best){best=s;at=lag}}
  return rate/at;
};
test("struck bars are in tune",()=>{
  for(const [key,hz] of [["bar:69",440],["bar:57",220]]){
    const got=pitchOf(render(key,0,rate)[0],rate,hz*.8,hz*1.25);
    assert.ok(Math.abs(12*Math.log2(got/hz))<.2,key+" sounds at "+got.toFixed(1)+" Hz");
  }
});
test("a paved square sounds like paving underfoot",()=>{
  const {game}=new Town(plan([]),{name:"Zip"}),{zone}=game.plan,at={};for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)if(zone[j*nx+i]===1){const x=west+(i+.5)*cellSize,z=north+(j+.5)*cellSize,on=footing(game,x,game.world.land(x,z),z);at[on]=(at[on]??0)+1}
  assert.ok(at.pavement>20&&!at.sand&&!at.grass,JSON.stringify(at));
});
const kinds=[["step"],["jump"],["jump","hatch"],["land"],["land","hatch"],["land","moto"],["splash"],["splash","launch"],["punch"],["swing"],["hit"],["crash","hatch"],["crash","bmx"],["crash","jetski"],["crash","plane"],["coin"],["door","hatch"],["door","bmx"],["door","launch"],["bail"],["chute"],["jump","moto"],["cheer"],["parcel"],["fail"],["win","m1"],["start"],["start","siren"],["start","firework"],["blast","board0"],["blast","safe"],["blast","sign"],["blast","duke"],["rescue"],["chute"],["cheer"],["parcel"],["fail"],["win","job"],["shut","shop"],...Object.keys(specs).map(m=>["honk",m])];
const marks=JSON.parse(readFileSync("city/audio/marks.json","utf8")),known=key=>{const [name,one]=key.split("#");return marks[name]?!one||Number(one)<marks[name].cuts.length:Object.hasOwn(recipes,key)};
test("everything that can happen makes a sound, and harder is louder",()=>{
  for(const [kind,what] of kinds)for(const seat of kind==="start"&&!what?["","hatch","plane"]:[""]){
    const [soft,hard]=[.15,1].map(force=>{
      const {layers,range,size}=hear({kind,x:0,y:0,z:0,force,what},true,"sand",seat,()=>.5);
      assert.ok(layers.length&&size>0&&range>size,kind+" has nowhere to be");
      for(const l of layers)assert.ok(known(l.key)&&l.level>0&&l.level<1.6&&(l.rate??1)>.4&&(l.rate??1)<2.2,kind+" "+what+" plays "+JSON.stringify(l));
      return Math.hypot(...layers.map(l=>l.level));
    });
    if(["crash","break","splash","punch","land"].includes(kind))assert.ok(hard>soft*1.25,kind+" "+what+" is as loud soft as hard");
  }
  assert.deepEqual(Object.keys(stuff).sort(),Object.keys(things).sort());
  for(const what of Object.keys(things))for(const l of hear({kind:"break",x:0,y:0,z:0,force:.8,what},true,"asphalt").layers)assert.ok(known(l.key),what+" breaks into "+l.key);
  for(const what of Object.keys(specs))for(const kind of ["honk","crash","door","land"])for(const l of hear({kind,x:0,y:0,z:0,force:.9,what},true,"asphalt").layers)assert.ok(known(l.key),what+" "+kind+" is "+l.key);
  for(const ground of surfaces)for(const l of hear({kind:"step",x:0,y:0,z:0,force:1},true,ground).layers)assert.ok(known(l.key),ground+" is "+l.key);
  // Nobody has a voice in the street, and a cue from an older city is only silence.
  for(const kind of ["say","line","cue"])assert.deepEqual(hear({kind,x:0,y:0,z:0,force:1,what:"constructor"},true,"sand").layers,[]);
});
test("a recorded engine sounds at the revs it is given, without a beat or a click",()=>{
  // A made-up recording: one bright pulse a cycle, forty cycles a second.
  const cycle=40,period=rate/cycle,data=Float32Array.from({length:rate*1.2},(_,i)=>{let v=0;for(let h=1;h<9;h++)v+=Math.sin(2*Math.PI*h*i/period+h)/h;return v*.16}),layers=[{data,period,cycle,load:-1}];
  for(const [id,v] of Object.entries(voices)){
    assert.ok(motors[id],id+" has no pipes");for(const [name] of v.banks)assert.equal(marks[name]?.kind,"bank",id+" is built from "+name);
    const e=new Engine(id,rate,()=>layers,false,7);Object.assign(e,{rpm:motors[id].top*.6,load:.8,speed:12});const out=new Float32Array(rate*1.5);for(let i=0;i<out.length;i+=128)e.run(out.subarray(i,Math.min(out.length,i+128)));
    const tail=out.slice(rate/2);assert.ok(tail.every(Number.isFinite)&&top(tail)<1.3&&top(tail)>.03,id+" peaks at "+top(tail));
    // Loudness must not come and go at a steady pace.
    const parts=Array.from({length:10},(_,i)=>loudness(tail.subarray(i*4800,(i+1)*4800),rate));assert.ok(Math.max(...parts)-Math.min(...parts)<5,id+" wobbles by "+(Math.max(...parts)-Math.min(...parts)).toFixed(1));
  }
});
test("a plane is the loudest engine and a boat at rest is heard",()=>{
  const level=(id,part,load)=>{const m=motors[id],e=new Engine(id,rate,()=>undefined,false,7),out=new Float32Array(rate*3);Object.assign(e,{rpm:m.idle+(m.top-m.idle)*part,load,speed:0});for(let i=0;i<out.length;i+=128)e.run(out.subarray(i,Math.min(out.length,i+128)));return loudness(out.subarray(rate*1.5),rate)};
  const plane=level("plane",.9,1);for(const id of ["hatch","launch","moto","bus"])assert.ok(plane>level(id,.9,1)+1,id+" is louder than a plane");assert.ok(plane>level("plane",.12,0)+6,"it does not rise with the throttle");
  for(const id of ["launch","jetski"])assert.ok(level(id,1,1)-level(id,.12,0)<18,id+" whispers at rest");
});
test("props of the race and the desk all exist",()=>{
  for(const key of [...props,"shift","pop","boost","crash:car","pass:racer","wind"])assert.ok(recipes[key],key);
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
    assert.ok(text.length<(name==="worker"?46000:52000),name+" is "+text.length);
    assert.doesNotMatch(text,/\beval\(|new Function|blob:|importScripts|https?:/);
  }
});
test("how a sound is drawn is known to the worker, and the page does not load it",async()=>{
  const {metafile}=await build({entryPoints:["app/explore/_city/sound.ts"],bundle:true,write:false,metafile:true,format:"esm",external:["*.wav"],logLevel:"error"});
  for(const f of ["hits","chime","horns","winds","car","loops"])assert.ok(!(`app/explore/_sound/${f}.ts` in metafile.inputs)||!Object.values(metafile.outputs).some(o=>o.inputs[`app/explore/_sound/${f}.ts`]?.bytesInOutput>200),f+" comes with the page");
});
test("an engine holds its note and does not throb",()=>{
  // A steady recording in which no two beats are quite alike.
  const period=600,data=new Float32Array(rate*3);let k=1;for(let i=0;i<data.length;i++){if(i%period===0)k=.8+.4*((i/period*37%11)/11);data[i]=.3*k*Math.exp(-(i%period)/120)*Math.sin((i%period)*.09)}
  const e=new Engine("coupe",rate,()=>[{data,period,cycle:rate/period,load:-1}],true,3),out=new Float32Array(rate*4);Object.assign(e,{rpm:rate/period*60*motors.coupe.turns,load:.6});for(let i=0;i<out.length;i+=128)e.run(out.subarray(i,i+128));
  const n=period*5,l=[];for(let i=rate;i+n<out.length;i+=n){let s=0;for(let j=0;j<n;j++)s+=out[i+j]**2;l.push(10*Math.log10(s/n))}
  const swing=Math.max(...l)-Math.min(...l);assert.ok(swing<4,"it swings by "+swing.toFixed(1)+" dB");
});
