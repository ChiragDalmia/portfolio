import assert from "node:assert/strict";
import test from "node:test";
import {build} from "esbuild";
import {Car,motors} from "../app/explore/_sound/car.ts";
import {Drive} from "../app/explore/_sound/drive.ts";
import {recipes,render} from "../app/explore/_sound/recipes.ts";
import {Tram} from "../app/explore/_sound/tram.ts";
import {bands,centroid,likeness} from "../tools/sound/analyse.ts";
import {carAt,rain,steps,tram,water} from "../tools/sound/published.ts";

const rate=48000,loops=/^(rain:|wash)/;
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
  for(const key of Object.keys(recipes))for(const side of [[0,rate],[1,32000],[2,44100]].flatMap(([take,rate])=>render(key,take,rate,true))){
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
  for(const key of Object.keys(recipes).filter(k=>/^(heel|toe|scuff|drop):|^(lap|joint|gong|air|open|close|puddle)$/.test(k))){
    const [a]=render(key,1,rate),[b]=render(key,2,rate);
    assert.deepEqual(a,render(key,1,rate)[0]);
    assert.ok(likeness(a,b,60)<.985,key+" repeats itself");
  }
});
test("tone follows published measurements",()=>{
  const near=(name,data,target,limit)=>{const off=apart(data,target);assert.ok(off<limit,name+" is "+off.toFixed(1)+" dB off")};
  near("street rain",render("rain:street",0,rate)[0],rain.street,3.2);
  near("rain on leaves",render("rain:leaves",0,rate)[0],rain.leaves,3.2);
  near("harbour",render("wash",0,rate)[0],water,3.2);
  near("tyres",run(new Car(motors.hatch,rate),2.5,{speed:50/3.6}),carAt(50,"tyres"),1.5);
  near("car",run(new Car(motors.hatch,rate),2.5,{speed:50/3.6,rpm:2400,load:.35}),carAt(50),3);
  near("tram",run(new Tram(rate),2.5,{speed:55/3.6}),tram,2.8);
  for(const name of ["pavement","wood","snow","water"]){
    const [low,high]=steps.bright[name],takes=[0,1,2,3,4,5].map(i=>centroid(render("heel:"+name,i,rate)[0],rate)),mean=takes.reduce((a,b)=>a+b)/6;
    assert.ok(mean>low*.85&&mean<high*1.15,name+" averages "+Math.round(mean)+" Hz");
  }
});
test("engine starts, changes gear and never passes its limits",()=>{
  const drive=new Drive(motors.hatch),seen=new Set();
  let speed=0,crank=0,most=0;
  for(let t=0;t<16;t+=.05){
    if(t>3)speed=Math.min(22,speed+.05*4.6);
    drive.step(.05,speed,true);
    if(t<.6)crank=Math.max(crank,drive.rpm);
    seen.add(drive.gear);most=Math.max(most,drive.rpm);
  }
  assert.ok(crank>120&&crank<430,"starter turns at "+crank);
  assert.ok(seen.size>=3&&most>3500&&most<=motors.hatch.top,"peaked at "+most);
  for(let t=0;t<8;t+=.05){speed=Math.max(0,speed-.3);drive.step(.05,speed,true)}
  assert.ok(Math.abs(drive.rpm-motors.hatch.idle)<60,"idles at "+drive.rpm);
  for(let t=0;t<3;t+=.05)drive.step(.05,0,false);
  assert.equal(drive.rpm,0);
});
test("the live engine and tram stay finite and unclipped at their extremes",()=>{
  for(const surface of ["asphalt","path","snow","water"]){
    const d=run(new Car(motors.hatch,44100),1.5,{rpm:6100,load:1,speed:24,slip:1,wet:1,surface});
    assert.ok(d.every(Number.isFinite)&&top(d)<1.5,surface+" peaks at "+top(d));
  }
  const d=run(new Tram(44100),1.5,{speed:20,load:1,curve:1});
  assert.ok(d.every(Number.isFinite)&&top(d)<1);
});
test("sound files run under the site's security policy",async()=>{
  for(const entry of ["worker","live"]){
    const [out]=(await build({entryPoints:["app/explore/_sound/"+entry+".ts"],bundle:true,write:false,format:"esm",target:"es2022",minify:true})).outputFiles;
    assert.ok(out.contents.length<24*1024,entry+" is "+out.contents.length+" bytes");
    assert.doesNotMatch(out.text,/\beval\(|new Function|blob:|importScripts|https?:/);
  }
});
