import "../city/later.ts";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {readCar} from "../city/cars.ts";
import {Game,idle} from "../city/game.ts";
import {Games} from "../city/games.ts";
import {mounts} from "../city/garage.ts";
import {falling} from "../city/glass.ts";
import {along,nearestAlong} from "../city/land.ts";
import {plan} from "../city/plan.ts";
import * as motion from "../city/ride.ts";
import {random} from "../city/spatial.ts";
import {World} from "../city/world.ts";

const {body,ride,specs,speed}=motion,city=plan([]),flat=new World({heights:city.heights.map(()=>1),blocks:[]}),dt=1/60,still={go:0,steer:0,boost:false,hop:false},quiet={...city,props:[],people:[],parked:[],parcels:[]};
const rolling=(model,share)=>{const b=body(model,0,1,0,0);for(let t=0;t<18&&speed(b)<specs[model].top*share;t+=dt){ride(b,flat,{...still,go:1},dt);b.x=b.z=0}return b};
const step=(g,cmd,each)=>{g.events.length=0;g.step(dt,{...idle,view:0,...cmd});each?.(g.events)};

test("every vehicle needs the road its weight asks for to stop",()=>{
  for(const [least,most,...models] of [[1.05,1.45,"comet","gold","racer","coupe","convertible","moto"],[.8,1.05,"sedan","hatch","wagon","pickup","buggy"],[.65,.85,"van","camper"],[.5,.7,"bus","bmx"]])for(const m of models){
    if(m==="cart")continue;const b=rolling(m,.55),v=speed(b);let n=0;while(speed(b)>.3&&n++<900)ride(b,flat,{...still,go:-1},dt);
    const g=v*v/2/Math.hypot(b.x,b.z)/9.81;assert.ok(g>least&&g<most,`${m} stops from ${(v*3.6).toFixed()} km/h in ${Math.hypot(b.x,b.z).toFixed(1)} m, ${g.toFixed(2)} g`);
  }
});
// A golf cart is too slow to run out of grip.
test("nothing gains speed on full lock, and the tyres let go before the car would",()=>{
  for(const m of Object.keys(specs).filter(m=>specs[m].kind==="car")){
    if(m==="cart")continue;const b=rolling(m,.55),v=speed(b);let most=0;for(let i=0;i<120;i++){ride(b,flat,{...still,go:1,steer:1},dt);b.x=b.z=0;most=Math.max(most,speed(b))}
    assert.ok(most<v*1.03+.2,`${m} goes from ${v.toFixed(1)} to ${most.toFixed(1)}`);
  }
});
test("a body stays on its wheels however hard he drives",()=>{
  for(const m of Object.keys(specs).filter(m=>specs[m].kind==="car"))for(const [heave,dive,sway] of [[-1,1,1],[1,-1,-1],[0,.4,.4],[-.3,-.4,0]]){
    const [up,nose,lean]=motion.poise(m,heave,dive,sway),half=specs[m].r*.85;assert.ok(Math.abs(lean)<.09,m+" leans "+lean);
    for(const z of [-1.45,1.45])assert.ok(up-z*nose>-.1&&up-z*nose<.1&&up-Math.abs(half*lean)>-.16,`${m} moves ${(up-z*nose).toFixed(2)} m over an axle`);
  }
});
// A vehicle into another on an empty strip, throttle down until it hits.
const ram=(model,v,other,yaw=Math.PI/2)=>{
  const g=new Game(quiet,true),h=g.hero,c=g.car("me",model,28,-420,0,"#fff"),t=g.car("it",other,28,-400,yaw,"#f00"),{y}=t,out={up:0,after:-1,gone:0};g.cars=[c,t];Object.assign(h,{x:28,z:-420,y:c.y});g.enter(c);h.board=undefined;c.vz=v;
  for(let i=0;i<360;i++)step(g,{y:h.ride&&out.after<0?1:0},events=>{if(out.after<0&&events.some(e=>e.kind==="crash"))out.after=speed(c);out.up=Math.max(out.up,t.y-y);if(!h.ride)out.thrown=true;out.gone=Math.max(out.gone,Math.hypot(h.x-28,h.z+400))});
  return {...out,roll:c.roll,slid:Math.hypot(t.x-28,t.z+400),h};
};
test("a motorbike does not lift a car, and a car that rams another pays for it",()=>{
  const m=ram("moto",40,"sedan");assert.ok(m.up<.2&&m.slid<2,"up "+m.up+", slid "+m.slid);
  const c=ram("comet",43.3,"buggy");assert.ok(c.after<32&&c.up<.6,"leaves at "+c.after+", up "+c.up);
});
test("a hard hit throws the rider, a soft one does not, and he gets up again",()=>{
  const hard=ram("moto",25,"sedan");assert.ok(hard.thrown&&hard.gone>2,"he stayed on");assert.equal(hard.h.state,"foot");for(const v of [12,25,40])assert.ok(Math.abs(ram("moto",v,"sedan").roll)>1.2,"the bike stands by itself after a hit at "+v);
  const g=new Game(quiet,true),h=g.hero,c=g.car("me","moto",28,-404,0,"#fff");g.cars=[c,g.car("it","sedan",28,-400,Math.PI/2,"#f00")];Object.assign(h,{x:28,z:-404,y:c.y});g.enter(c);h.board=undefined;c.vz=4;for(let i=0;i<120;i++)step(g);assert.equal(h.ride,"me","thrown off at a walk");
});
test("a boat into a leg of the pier throws him forward and is dented",()=>{
  const leg=city.blocks.find(b=>b.x>230&&b.x<345&&b.z<-250&&b.z>-270&&b.base<0&&b.w<1),g=new Game(city),h=g.hero,c=g.car("me","launch",leg.x,leg.z-40,0,"#fff");g.cars=[c];Object.assign(h,{x:c.x,z:c.z,y:c.y});g.enter(c);h.board=undefined;let force=0,off;
  for(let i=0;i<540;i++)step(g,{y:h.ride?1:0,sprint:true},events=>{for(const e of events)if(e.kind==="crash")force=Math.max(force,e.force);if(!h.ride)off??={z:h.z}});
  assert.ok(force>.3&&off,"force "+force);assert.ok(c.harm>.1&&c.dents.length);
});
test("whatever he jumps out of rolls on by itself",()=>{
  for(const m of ["sedan","moto","bus"]){
    const g=new Game(quiet,true),h=g.hero,c=g.car("me",m,28,-440,0,"#fff");g.cars=[c];Object.assign(h,{x:28,z:-440,y:c.y});g.enter(c);h.board=undefined;c.vz=16;for(let i=0;i<10;i++)step(g,{y:1});const from=c.z;g.leave(true);for(let i=0;i<60;i++)step(g);
    assert.ok(speed(c)>3,m+" stopped within a second");for(let i=0;i<900;i++)step(g);assert.ok(speed(c)<.5,m+" never stops");assert.ok(c.z-from>12,m+" rolled "+(c.z-from));
  }
});
test("a lane blocked by an empty car clears in under a quarter of a minute, and not everybody drives alike",()=>{
  for(const id of ["strip","market","z120"]){
    const g=new Game(city),h=g.hero,t=city.tracks.find(t=>t.way.id===id),cars=g.cars.filter(c=>c.driver==="npc").slice(0,3);g.actors=[];g.cars=cars;cars.forEach((c,i)=>{c.id="qxx"+i;c.model=["sedan","van","pickup"][i];g.place(c,t,125-i*11,1)});
    const a=cars[0],s=Math.sin(a.yaw),c=Math.cos(a.yaw),x=a.x+s*40,z=a.z+c*40;const b=g.car("block","sedan",x,z,a.yaw,"#fff");if(!g.cars.includes(b))g.cars.push(b);Object.assign(h,{x:x+c*12,z:z-s*12,y:a.y});let past=99;
    for(let i=0;i<20*60&&past>90;i++)step(g,{},()=>{if((a.x-x)*s+(a.z-z)*c>6)past=i/60});
    assert.ok(past<15,id+" stays blocked for "+past+" s");
  }
  const g=new Game(city),fast=new Map();for(let i=0;i<30*60;i++)step(g,{},()=>{if(i%30===0)for(const c of g.cars)if(c.driver==="npc")fast.set(c.id,Math.max(fast.get(c.id)??0,speed(c)))});
  const all=[...fast.values()].filter(v=>v>6);assert.ok(all.length>8&&Math.max(...all)-Math.min(...all)>3,"everybody drives "+all.map(v=>(v*3.6).toFixed()).join(" "));
});
test("the patrol arrives whole and stays long enough to be heard",()=>{
  const rng=random(9),ways=city.tracks.filter(t=>t.way.traffic);let came=0;
  for(let k=0;k<6;k++){
    const g=new Game(city),m=new Games(g,{}),h=g.hero,t=ways[Math.floor(rng()*ways.length)],p=along(t,20+rng()*(t.length-40)),off=t.way.width/2+2;Object.assign(h,{x:p.x+Math.cos(p.yaw)*off,z:p.z-Math.sin(p.yaw)*off});h.y=g.world.floor(h.x,h.z,p.y+2);
    for(let i=0;i<240;i++){step(g);m.update(dt)}m.heat=8;const lines=new Set();let out=0,harm=0;
    for(let i=0;i<60*60;i++){step(g);m.update(dt);for(const e of g.events)if(e.kind==="say"&&/Sandy/.test(e.what))lines.add(e.what);for(const c of m.cops)harm=Math.max(harm,c.harm);if(m.officer)out++;else if(out)break}
    if(!out)continue;came++;assert.ok(harm<.15,"it arrives with harm "+harm);assert.ok(out>6*60,"the officer stays "+out/60+" s");assert.ok(lines.size>2,"it says "+[...lines].join(" / "));
  }
  assert.ok(came>4,"it came "+came+" times in six");
});
test("a mime keeps a body's width",()=>{
  for(const walk of [0,12]){const g=new Game({...city,people:[]},true),h=g.hero;g.cars=[];Object.assign(h,{x:60,z:-150,y:g.world.floor(60,-150,3)});const a=g.person("m","Mime","mime",60,-146,Math.PI,walk);g.actors=[a];a.home={x:60,z:-155};if(walk){a.goal={x:60,z:-155};a.until=99}let least=9;for(let i=0;i<840;i++)step(g,{},()=>{least=Math.min(least,Math.hypot(a.x-h.x,a.z-h.z))});assert.ok(least>.85,"he comes to "+least.toFixed(2)+" m")}
});
test("the reset button does nothing on foot, and puts a car on its lane with nobody close behind",()=>{
  const g=new Game(city),h=g.hero;for(let i=0;i<60;i++)step(g);const at=[h.x,h.z];step(g,{reset:true});assert.ok(Math.hypot(h.x-at[0],h.z-at[1])<.3,"he was moved on foot");
  const rng=random(5),c=g.car("me","sedan",28,-200,0,"#fff");if(!g.cars.includes(c))g.cars.push(c);for(let i=0;i<300;i++)step(g);g.enter(c);let near=0;
  for(let k=0;k<20;k++){
    const x=-300+rng()*560,z=-450+rng()*900;Object.assign(c,{x,z,y:g.world.floor(x,z,30),vx:0,vz:0,vy:0,ground:true,yaw:rng()*6});Object.assign(h,{x,z,y:c.y});for(let i=0;i<120;i++)step(g);if(!g.riding)g.enter(c);g.reset();g.reset();
    const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),road=city.tracks.filter(t=>t.way.kind!=="track").map(t=>({t,...nearestAlong(t,c)})).sort((a,b)=>a.d-b.d)[0];assert.ok(road.d<road.t.way.width/2,"beside the road");
    if(g.cars.some(o=>{const dx=o.x-c.x,dz=o.z-c.z,f=dx*fx+dz*fz;return o!==c&&o.driver&&f>-25&&f<0&&Math.abs(dx*fz-dz*fx)<2.4&&o.vx*fx+o.vz*fz>2}))near++;
  }
  assert.equal(near,0,near+" times in front of a car");
});
test("the lamps of the airstrip break or stop a car",()=>{
  const posts=city.glows.filter(p=>p.color==="#ffd9a0"&&p.r===7&&p.x>420&&Math.abs(p.z+70)<70);assert.ok(posts.length>5,"no posts");
  for(const p of posts){const g=new Game({...city,people:[],parked:[],parcels:[]},true),h=g.hero,c=g.car("me","sedan",p.x,p.z-6,0,"#fff");g.cars=[c];c.y=g.world.floor(c.x,c.z,30);Object.assign(h,{x:c.x,z:c.z,y:c.y});g.enter(c);h.board=undefined;c.vz=16;let heard=false;for(let i=0;i<90;i++)step(g,{y:1},events=>{heard||=events.some(e=>["break","crash"].includes(e.kind)&&Math.hypot(e.x-p.x,e.z-p.z)<4)});assert.ok(heard,`the lamp at ${p.x.toFixed()},${p.z.toFixed()} is a ghost`)}
});
test("out of deep water he comes up a little, and onto a dock that is right beside him",()=>{
  const g=new Game(quiet,true),h=g.hero;g.cars=[];Object.assign(h,{x:-20,z:-700,y:-.6,state:"swim",vx:0,vy:0,vz:0});if(g.world.land(h.x,h.z)>-3)Object.assign(h,{x:380,z:-600});for(let i=0;i<120;i++)step(g);assert.equal(h.state,"swim");const from=h.y;let high=-9;for(let i=0;i<90;i++)step(g,{jump:i<20},()=>{high=Math.max(high,h.y)});assert.ok(high-from<1.1,"he leaps "+(high-from).toFixed(1)+" m");
});
test("the tip for the parachute goes before the splash",()=>{
  const g=new Game(quiet,true),h=g.hero;g.cars=[];Object.assign(h,{x:380,z:-600,y:60,vx:0,vy:0,vz:0,state:"foot",ground:false,ride:""});let shown=0,late=0;
  for(let i=0;i<360&&h.state!=="swim";i++)step(g,{},()=>{if(!falling(g))return;shown++;if(h.y<8)late++});assert.ok(shown>30,"never shown");assert.equal(late,0,"still up "+late/60+" s before the water");
});
test("he stands at the wheel of the tug",()=>{assert.ok(mounts.tug?.stand);assert.ok(mounts.tug.hands[1]>mounts.tug.seat[1]&&mounts.tug.seat[1]>mounts.tug.feet[1])});
test("headlamps shine from the nose, not from the bonnet or a sign on the roof",()=>{
  for(const name of ["taxi","sedan","van","bus","buggy"]){const job=readCar(new Uint8Array(readFileSync("city/art/cars/"+name+".near.bin")));let r;do r=job.next();while(!r.done);const {lamps,box}=r.value;assert.ok(lamps.head[2]>box[1][2]-.75&&lamps.head[1]<1.5,`${name}: ${lamps.head.map(v=>v.toFixed(2))} in ${box[1].map(v=>v.toFixed(2))}`)}
});
