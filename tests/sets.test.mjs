import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { plan } from "../city/plan.ts";
import { Town } from "../city/town.ts";
import { body,ride,specs } from "../city/ride.ts";
import { offset } from "../city/spatial.ts";
import { berths,sets } from "../city/sets.ts";
import { rows } from "../city/guide.ts";
import { billed,board,signs,starring,tour } from "../app/explore/_city/print.ts";
import { registerHooks } from "node:module";

// The picture's files name each other without an ending, as the bundler likes it.
registerHooks({resolve(s,c,next){try{return next(s,c)}catch(e){if(s.startsWith("."))return next(s+".ts",c);throw e}}});
const { carries,cast,copies,prop,props,rest,sheets }=await import("../app/explore/_city/acting.ts"),{ Pose }=await import("../app/explore/_city/poses.ts"),{ props:stock }=await import("../app/explore/_city/props.ts");

const works=rows.flatMap(r=>r.huts),city=plan(works),dt=1/60;
const open=()=>{const town=new Town(city,{name:"Ada"});town.story.load({missions:[],sets,script:{}});return {s:town.story,g:town.game,w:town.game.world}};
// Drives through the points at a walking pace and says where it touched something.
const drive=(w,model,points,y,top=9)=>{
  const [[x,z],...rest]=points,b=body(model,x,y,z,Math.atan2(rest[0][0]-x,rest[0][1]-z)),bumps=[];let time=0;
  for(const [tx,tz] of rest)while(Math.hypot(tx-b.x,tz-b.z)>2.2){
    let a=Math.atan2(tx-b.x,tz-b.z)-b.yaw;a=Math.atan2(Math.sin(a),Math.cos(a));ride(b,w,{go:Math.hypot(b.vx,b.vz)<top*(Math.abs(a)>.4?.6:1)?.6:0,steer:Math.max(-1,Math.min(1,a*2.4)),boost:false,hop:false},dt);
    if(b.crash)bumps.push(`${b.x.toFixed(1)},${b.z.toFixed(1)}`);time+=dt;assert.ok(time<60,`${model} is stuck at ${b.x.toFixed(1)},${b.z.toFixed(1)} on the way to ${tx},${tz}`);
  }
  assert.deepEqual(bumps,[],`${model} touched something`);return b;
};
// Room for somebody to stand, or for a parked car.
const free=(w,x,z,y,r=.35)=>assert.ok(!w.hit(x,z,r,y+.05,1.75,.4),`something is in the way at ${x},${z}`);
const parked=(w,model,x,z,y,yaw)=>{for(const k of specs[model].spots)free(w,x+Math.sin(yaw)*k,z+Math.cos(yaw)*k,y,specs[model].r)};

test("cars leave the film set both ways and the cast can stand on their marks",()=>{
  const {s,w}=open();s.build("lot");
  for(const model of ["coupe","van"]){drive(w,model,[[-142,336.9],[-130,336.9],[-114,336.9],[-102,337]],1.2);drive(w,model,[[-130,336.9],[-142,336.9],[-152,336.9],[-166,337]],1.2)}
  for(const [x,z] of [[-140,336],[-112,340],[-119.2,340],[-136,338]])free(w,x,z,1.2);
});
test("a car fits everywhere a car has to go around the race",()=>{
  const {s,w}=open();s.build("grid");s.build("box");
  // A palm of the city at 9,-437 leaves no room for a van to be steered this carelessly.
  for(const model of ["coupe","taxi","comet"])drive(w,model,[[22,-500],[21,-488],[16.5,-475],[7.5,-462],[7.5,-454],[7.5,-446],[13,-432],[24,-416],[28,-390]],1.2,10);
  for(const x of [20.8,24,28,32,35.2])drive(w,"coupe",[[x,-495],[x,-470],[x,-440],[x,-415]],1.2,30);
  for(const [x,z] of [[32,-460],[24,-465],[32,-470],[24,-475]])parked(w,"coupe",x,z,1.2,0);
  free(w,39.2,-459,1.2);free(w,4.4,-456,1.2);parked(w,"van",7.5,-454,1.2,0);
  assert.ok(Math.abs(w.floor(40.9,-459,2.2)-2)<.01,"nobody can stand on the top step");
});
test("cars drive on and off the ferry, park in all twelve slots, and stay aboard at sea",()=>{
  const {s,w}=open(),p=s.build("ferry"),at=(x,z)=>{const o=offset(p,p.yaw,x,z);return [o.x,o.z]};
  assert.ok(w.hit(...at(0,16.9),.4,1.3,1.4,.4),"the bow is shut when nobody opened it");s.move("ferry",{t:1});
  for(const model of ["coupe","van"]){const b=drive(w,model,[[142,389],[156,389],[166,389],at(0,8),at(0,-2)],1.3,7);assert.ok(Math.abs(b.y-1.3)<.1,`${model} is at ${b.y}`);drive(w,model,[at(0,-2),at(0,8),[164,389],[148,389]],1.3,7)}
  const full=()=>{for(const [x,z] of berths){const [a,b]=at(x,z);parked(w,"coupe",a,b,1.3,p.yaw);assert.ok(Math.abs(w.floor(a,b,1.8)-1.3)<.01)}};full();
  s.move("ferry",{t:0,x:240,z:420,yaw:.7});full();assert.ok(!w.hit(184,389,2,1,1.5,.2),"the ferry left something behind");assert.ok(w.hit(...at(0,16.9),.4,1.3,1.4,.4));
});
test("the way through the freight yard is open for feet",()=>{
  const {s,w}=open();s.build("yard");
  for(const line of [[[-98,487],[-106,486],[-106,479],[-106,471.5],[-106,466],[-104,460],[-100,446]]])for(let i=1;i<line.length;i++)for(let k=0;k<=20;k++){const [a,b]=line[i-1],[c,d]=line[i];free(w,a+(c-a)*k/20,b+(d-b)*k/20,1.2,.4)}
});
test("the drive-in lane, the car park edge, the trolleys and the garage leave room",()=>{
  const {s,w}=open();for(const n of ["drivein","roof","garage","clapper","dish"])s.build(n);
  drive(w,"coupe",[[-338,121],[-331.3,111],[-331.3,98],[-331.3,87]],1.2,7);parked(w,"coupe",-328.9,74,1.2,Math.PI);
  drive(w,"coupe",[[-150,287],[-135,287],[-120,287]],12,14);
  for(const [x,z] of [[-29.5,-464.5],[-25,-464.6],[-27,-463.6]])free(w,x,z,1.2);
  s.strike("roof");const c=s.build("carts");free(w,c.x,c.z,1.2);
});
test("building, moving and striking everything puts the city back as it was",()=>{
  const {s,g,w}=open(),spots=[];for(const d of Object.values(sets))for(let i=-9;i<=9;i++)for(let j=-9;j<=9;j++)spots.push([d.x+i*2.1,d.z+j*2.1,d.y??0]);
  const look=()=>spots.map(([x,z,y])=>[w.hit(x,z,.5,y+.2,1.6,.3)?.depth??0,w.floor(x,z,y+3)].map(v=>+v.toFixed(3)).join());
  const before=look();for(const n of Object.keys(sets)){s.build(n);s.move(n,{t:1})}assert.notDeepEqual(look(),before);
  for(const n of Object.keys(sets)){const p=g.sets.get(n);s.move(n,{x:p.x+3,yaw:p.yaw+.4,t:0});s.strike(n)}assert.equal(g.sets.size,0);assert.deepEqual(look(),before);
});
test("the drive-in shows real projects, and nothing on a set is a word we do not use",()=>{
  const names=works.map(p=>p.title),shown=tour.slides.map(x=>x.name).filter(Boolean);assert.equal(shown.length,8);for(const n of shown)assert.ok(names.includes(n),n);
  for(const f of ["print","kit","props","stage","pages","acting","corners","lesson","indoors"]){const text=readFileSync(new URL(`../app/explore/_city/${f}.ts`,import.meta.url),"utf8");assert.ok(!/know training|wkt/i.test(text),f);assert.ok(!/[\u2013\u2014]/.test(text),f);
    // Anything in capitals, or with a space in it, is there to be read.
    for(const [,w] of text.matchAll(/"([^"\n]*)"/g))if(/[A-Z ]/.test(w)&&!w.split(" ").every(n=>n in sets))assert.ok(!/\b(tyres?|kerb|apologis|recognis|itemis)/i.test(w),f+": "+w)}
});
test("whatever anybody holds is a real thing, and there is enough of it to go round",()=>{
  // The pads are a set of their own, and only the arms are in here.
  for(const h of Object.keys(carries))if(h!=="pads")assert.ok(cast[prop(h)],"nothing to hold for "+h);
  for(const h of Object.keys(sheets))assert.ok(props[h],"a page with nothing behind it: "+h);
  for(const h of ["sleeve","record","card","form","can","bill","envelope","account"])assert.ok(sheets[h],h+" is blank");
  // The most that were ever counted at once in a scene and on the street around it, with some to spare.
  for(const [h,n] of Object.entries({phone:17,keys:9,envelope:8,foodie:11}))assert.ok(copies["prop:"+h]>=n*1.5,"too few of "+h+": "+copies["prop:"+h]);
  for(const [h,n] of Object.entries(copies))assert.ok(n>=4,h);
});
test("the boards carry the name of whoever is playing, cut short where it has to be",()=>{
  assert.equal(starring("Bartholomew the Third"),true);assert.equal(starring("Bartholomew the Third"),false);
  assert.equal(signs(),"Bartholomew the Third");assert.equal(billed(),"BARTHOLOMEW.");assert.ok(billed(9).length<=9);
  starring("Ada");assert.equal(billed(),"ADA");
  for(const f of ["props","pages","corners","lesson"]){const text=readFileSync(new URL(`../app/explore/_city/${f}.ts`,import.meta.url),"utf8");assert.ok(!/"[^"\n]*\bMAX\b(?! LOAD)[^"\n]*"/.test(text),"a fixed name in "+f)}
});
// A canvas that only remembers what was written on it.
const canvas=()=>{const said=[],g=new Proxy({},{get:(o,k)=>k==="said"?said:k in o?o[k]:k==="fillText"?t=>said.push(String(t)):k==="measureText"?t=>({width:String(t).length*9,actualBoundingBoxAscent:7,actualBoundingBoxDescent:2}):k==="createLinearGradient"||k==="createRadialGradient"?()=>({addColorStop(){}}):()=>{},set:(o,k,v)=>{o[k]=v;return true}});return g};
test("every ending shows the same meter, and it goes dark on the click",()=>{
  const read=words=>{const g=canvas();board(g,1024,512,words);return g.said};
  assert.ok(read("METER\n0").includes("48219.60"));assert.ok(read("METER\n-1").includes("48219.40"));assert.ok(!read("MUTE").some(t=>/^48\d/.test(t)),"a fare is still lit");
  const {key}=stock.meter().screens[0],fare=(t,at)=>key({t},at);fare(.3,500);assert.equal(fare(1,500.2),"48216.60");assert.equal(fare(1,503.2),"48217.20");assert.ok(+fare(1,9000)<48219.4,"the meter is ahead of the ending");
});
test("whoever listens in a film stands still, and does something with their hands when nobody is watching",()=>{
  const at=(who,t,film)=>{const p=new Pose();p.start();return [rest(p,{who,t,dt,calm:false,talks:false,size:1,go:0,film}),p.a.slice(0,45)]},hands=[4,5,6,7,8,9,10,11,12,13,14,15].filter(j=>j<15);
  for(const who of ["khan","vale","invoice","gupta","pip","crew","mechanic","duke","nana","ferro","moxie","skeet"]){
    const [key,first]=at(who,0,true);let seen=0;
    for(let t=.5;t<60;t+=.5){const [k,a]=at(who,t,true);assert.equal(k,key,who+" changes pose at "+t);for(const j of hands)for(let i=0;i<3;i++)seen=Math.max(seen,Math.abs(a[j*3+i]-first[j*3+i]))}
    assert.ok(seen<.45,who+" moves "+seen.toFixed(2)+" while somebody else talks");
  }
  const free=new Set();for(let t=0;t<60;t+=.5)free.add([...at("khan",t,false)[1]].map(v=>v.toFixed(1)).join());assert.ok(free.size>2,"nobody fidgets on the street either");
});
test("the statement can be held and read like the form",()=>{assert.ok(sheets.statement&&sheets.form);assert.ok(prop("statement")!==prop("form"))});
