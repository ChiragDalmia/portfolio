import assert from "node:assert/strict";
import {createRequire} from "node:module";
import test from "node:test";
import {build} from "esbuild";
import {works} from "../city/guide.ts";
import {plan} from "../city/plan.ts";
import * as reels from "../city/reels/index.ts";
import {specs} from "../city/ride.ts";
import {shape} from "../city/shape.ts";
import {Town} from "../city/town.ts";
import {open} from "./reels/run.mjs";

const load=async file=>{const o=await build({entryPoints:[new URL("../app/explore/_city/"+file,import.meta.url).pathname.replace(/^\/(\w:)/,"$1")],bundle:true,write:false,format:"cjs",platform:"node",logLevel:"error",external:["three","./wing","./framing"]});const m={exports:{}};new Function("module","exports","require",o.outputFiles[0].text)(m,m.exports,createRequire(import.meta.url));return m.exports};
const {Lens,Walls}=await load("lens.ts"),T=await import("three"),city=plan(works),chunks=shape(city),walls=new Walls().add(chunks),town=new Town(city,{name:"Max"}),game=town.game,{hero,world}=game,{story}=town;
story.load(reels);story.started=story.prompt=false;

// Everything that is drawn near a place, worked out here rather than by the camera.
const solid=chunks.filter(c=>c.layer==="solid").map(c=>({p:new Int16Array(c.geometry,0,c.vertices*3),ix:new Uint16Array(c.geometry,c.vertices*10,c.indices),x:c.x,z:c.z}));
const around=(x,y,z,r=15)=>{
  const out=[],quad=(a,b,c,d)=>out.push([a,b,c],[a,c,d]),from=[x,y,z];
  for(const {p,ix,x:cx,z:cz} of solid){if(Math.abs(cx-x)>130+r||Math.abs(cz-z)>130+r)continue;for(let i=0;i<ix.length;i+=3){const v=[0,1,2].map(k=>{const a=ix[i+k]*3;return [cx+p[a]/100,p[a+1]/100,cz+p[a+2]/100]});if([0,1,2].every(k=>!v.every(q=>q[k]>from[k]+r)&&!v.every(q=>q[k]<from[k]-r)))out.push(v)}}
  for(const list of story.solid.values())for(const b of list)if(b.kind==="wall"&&Math.min(b.w,b.d)>.13&&Math.hypot(b.x-x,b.z-z)<r+20){
    const s=Math.sin(b.yaw),c=Math.cos(b.yaw),at=(i,h,j)=>[b.x+i*b.w/2*c+j*b.d/2*s,h?b.top:b.base,b.z-i*b.w/2*s+j*b.d/2*c];
    for(const [i,j,k,l] of [[-1,1,1,1],[1,1,1,-1],[1,-1,-1,-1],[-1,-1,-1,1]])quad(at(i,0,j),at(k,0,l),at(k,1,l),at(i,1,j));quad(at(-1,1,1),at(1,1,1),at(1,1,-1),at(-1,1,-1));
  }
  for(const o of city.signs)if((o.back||o.h>5)&&Math.hypot(o.x-x,o.z-z)<r+30){const w=((o.wide??o.text.length*o.h*.55)+o.h*.5)/2,c=Math.cos(o.yaw)*w,s=Math.sin(o.yaw)*w,h=o.h*.72;quad([o.x-c,o.y-h,o.z+s],[o.x+c,o.y-h,o.z-s],[o.x+c,o.y+h,o.z-s],[o.x-c,o.y+h,o.z+s])}
  return out;
};
const crosses=(list,o,d,near,deep,front)=>list.some(([a,b,c])=>{
  const e=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],f=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],h=[d[1]*f[2]-d[2]*f[1],d[2]*f[0]-d[0]*f[2],d[0]*f[1]-d[1]*f[0]],det=e[0]*h[0]+e[1]*h[1]+e[2]*h[2];if(Math.abs(det)<1e-9||front&&det<0)return false;
  const q=[o[0]-a[0],o[1]-a[1],o[2]-a[2]],u=(q[0]*h[0]+q[1]*h[1]+q[2]*h[2])/det;if(u<0||u>1)return false;
  const r=[q[1]*e[2]-q[2]*e[1],q[2]*e[0]-q[0]*e[2],q[0]*e[1]-q[1]*e[0]],v=(d[0]*r[0]+d[1]*r[1]+d[2]*r[2])/det;if(v<0||u+v>1)return false;
  const t=(f[0]*r[0]+f[1]*r[1]+f[2]*r[2])/det;return t*deep>near&&t<.985;
});
// Most of him has to show: head, shoulders and hips. So close that he is not drawn, the view is his own.
const blind=(l,list)=>{
  if(Math.hypot(l.x-hero.x,l.y-hero.y-1,l.z-hero.z)<.85)return false;
  const c=game.riding,look=[Math.sin(l.yaw)*Math.cos(l.pitch),-Math.sin(l.pitch),Math.cos(l.yaw)*Math.cos(l.pitch)],spots=c?[[0,1.1],[.55,1],[-.55,1],[0,.6],[0,1.35]]:[[0,1.6],[.2,1.3],[-.2,1.3],[.15,.9],[-.15,.9]];
  return spots.filter(([a,h])=>{const d=[hero.x-Math.cos(l.yaw)*a-l.x,hero.y+h-l.y,hero.z+Math.sin(l.yaw)*a-l.z],deep=d[0]*look[0]+d[1]*look[1]+d[2]*look[2];return deep<=l.near||crosses(list,[l.x,l.y,l.z],d,l.near,deep,l.inside)}).length>3;
};
const camera=(yaw,{calm=false,aspect=1.6,seconds=.6}={})=>{const l=new Lens(game);l.walls=walls;l.yaw=yaw;l.pitch=.1;l.still=true;for(let i=0;i<seconds*60;i++)l.update(game,1/60,aspect,calm);return l};
const stand=(x,z,y)=>{hero.ride="";for(const c of game.cars)if(c.driver==="hero")c.driver="";Object.assign(hero,{x,z,y:y??world.floor(x,z,world.land(x,z)+1.5),vx:0,vy:0,vz:0,state:"foot",ground:true});return !world.hit(x,z,.33,hero.y,1.7)};
// Every way round, with motion on and off, on a wide screen and an upright phone.
const sweep=(places,modes=[{},{calm:true,aspect:.46}])=>{let seen=0;const bad=[];for(const [x,z,y] of places){if(!stand(x,z,y))continue;const list=around(x,hero.y+1,z);for(const mode of modes)for(let k=0;k<8;k++){seen++;const l=camera(k*Math.PI/4,mode);if(blind(l,list))bad.push([x.toFixed(1),z.toFixed(1),k,mode.calm?"calm":""].join(" "))}}return {seen,bad}};
const beside=(d,a,b)=>[d.x+Math.cos(d.yaw)*a+Math.sin(d.yaw)*b,d.z-Math.sin(d.yaw)*a+Math.cos(d.yaw)*b,d.y];
const shops=town.doors.filter(d=>d.building.style==="shop");

test("on foot no wall, awning or sign hides him for long: at every door, under awnings, in huts and garages, under the pier",()=>{
  const {seen,bad}=sweep([...town.doors.map(d=>[d.x,d.z,d.y]),...shops.filter((_,i)=>i%3===0).flatMap(d=>[beside(d,-3,-.5),beside(d,4,.4)])],[{}]);assert.ok(seen>1200,"places "+seen);assert.deepEqual(bad,[]);
  const rest=[...[100,124,170].flatMap(x=>[-262,-250,-239].map(z=>[x,z,Math.max(0,world.land(x,z))])),[-150,262],[-150,300],[-186,268.6],[-119,281],[-262,402],[-267,411],[-251,404]];assert.deepEqual(sweep(rest).bad,[]);
  story.build("yard");const hut=sweep([[-103.64,469.96],[-105.4,466],[-106.9,469.8],[-103.7,462],[-105.4,469.5],[-106,473],[-102.2,466]]);story.strike("yard");assert.ok(hut.seen>90);assert.deepEqual(hut.bad,[]);
  story.build("garage");story.build("shutter");story.move("shutter",{t:1});const max=sweep([[-29.5,-467.2],[-31.5,-468],[-27,-466.5],[-34,-466]]);story.strike("garage");story.strike("shutter");assert.deepEqual(max.bad,[]);
});
test("on a hillside he stays in the picture, with the slope rising behind the camera or falling away",()=>{
  let seen=0;const bad=[];
  for(let i=0;i<4000&&seen<1500;i++){
    const x=-400+i*37.7%860,z=-480+i*91.3%990,y=world.land(x,z);if(y<4||!stand(x,z))continue;
    for(let k=0;k<8;k++){seen++;const l=camera(k*Math.PI/4),dx=hero.x-l.x,dz=hero.z-l.z,dy=hero.y+1.3-l.y,low=Math.abs(-Math.atan2(dy,Math.hypot(dx,dz))-l.pitch)>l.fov*Math.PI/360*.9;let hid=false;for(let n=1;n<10;n++)if(world.land(l.x+dx*n/10,l.z+dz*n/10)>l.y+dy*n/10)hid=true;if(low||hid)bad.push([x.toFixed(1),z.toFixed(1),k,low?"out of the picture":"behind the hill"].join(" "))}
  }
  assert.ok(seen>=1500,"places "+seen);assert.deepEqual(bad,[]);
});
test("walking in and out of the yard office and along the shops he is never lost for more than a blink",()=>{
  const walk=(path,y)=>{const list=around(path[0][0],(y??1.2)+1,path[0][1],24);stand(...path[0],y);const l=camera(Math.atan2(path[1][0]-path[0][0],path[1][1]-path[0][1]));let run=0,most=0;
    for(const [x,z] of path.slice(1)){const yaw=Math.atan2(x-hero.x,z-hero.z);while(Math.hypot(x-hero.x,z-hero.z)>.1){hero.vx=Math.sin(yaw)*4.6;hero.vz=Math.cos(yaw)*4.6;hero.x+=hero.vx/60;hero.z+=hero.vz/60;hero.y=world.floor(hero.x,hero.z,hero.y+.5);hero.yaw=yaw;l.update(game,1/60,1.6,false);run=blind(l,list)?run+1:0;most=Math.max(most,run)}}return most/60};
  story.build("yard");for(const p of [[[-106,474],[-105.4,470],[-105.4,462],[-103.8,461.5],[-104,458]],[[-104,458],[-103.8,461.5],[-103.7,469.9],[-105.4,469.5],[-105.4,474]]])assert.ok(walk(p)<.25,"yard "+p[0]);story.strike("yard");
  for(const d of shops.slice(0,24)){const p=[beside(d,-6,.3),beside(d,6,.3),beside(d,5,3)];if(p.every(([x,z,y])=>stand(x,z,y)))assert.ok(walk(p,d.y)<.25,d.name)}
});
test("whoever gets into something parked under an awning sees it a moment later, from the side of the street",()=>{
  let seen=0;const bad=[];
  for(const d of shops)for(const model of ["moto","hatch","van"]){
    const s=specs[model],[x,z]=beside(d,0,model==="moto"?.2:1.4),yaw=d.yaw+Math.PI/2;if(s.spots.some(k=>world.hit(x+Math.sin(yaw)*k,z+Math.cos(yaw)*k,s.r,d.y,s.tall,.7)))continue;
    stand(x,z,d.y);const c=game.car("lens "+model,model,x,z,yaw,"#fff",d.y);c.driver="hero";Object.assign(hero,{ride:c.id,state:"ride",x:c.x,y:c.y,z:c.z,yaw:c.yaw});const list=around(x,hero.y+1,z);
    for(const from of [0,Math.PI/2,Math.PI,-Math.PI/2]){seen++;if(blind(camera(d.yaw+from,{seconds:1.2}),list))bad.push(model+" at "+d.name+" from "+from.toFixed(1))}
    hero.ride="";hero.state="foot";game.cars.splice(game.cars.indexOf(c),1);
  }
  assert.ok(seen>400,"seen "+seen);assert.ok(bad.length<=seen*.005,bad.join(", "));
});
test("with reduced motion the riding camera never turns faster than 120 degrees a second, whatever the boat bounces off",()=>{
  const c=game.car("lens boat","launch",330,0,0,"#fff",0);c.driver="hero";Object.assign(hero,{ride:c.id,state:"ride",x:c.x,y:c.y,z:c.z,yaw:0});const l=camera(0,{calm:true});let most=0,was=l.yaw;
  for(let i=0;i<600;i++){const a=i%90<20?Math.PI:0,yaw=Math.floor(i/90)*2.1;c.yaw=yaw;c.vx=hero.vx=Math.sin(yaw+a)*16;c.vz=hero.vz=Math.cos(yaw+a)*16;l.update(game,1/60,1.6,true);most=Math.max(most,Math.abs(Math.atan2(Math.sin(l.yaw-was),Math.cos(l.yaw-was)))*60*180/Math.PI);was=l.yaw}
  hero.ride="";hero.state="foot";game.cars.splice(game.cars.indexOf(c),1);assert.ok(most>60&&most<121,"turned at "+most.toFixed(0));
});
test("with reduced motion no film shot turns faster either, and without it the camera looks exactly where the shot says",()=>{
  const wrap=r=>Math.atan2(Math.sin(r),Math.cos(r));
  for(const [id,take] of [["wrecks",7],["take",6],["drive",7],["unit",9]])for(const aspect of [1.6,.46]){
    const h=open(id,{take}),s=h.story;for(let i=0;i<30&&!s.film;i++)h.b.step();const film=s.film,calm=new Lens(h.game),free=new Lens(h.game);let cut=-1,most=0,asked=0,n=0;
    while(s.film===film&&n++<3000){
      const v=film.view(s,true,aspect);if(v){const snap=cut!==s.cuts,a=calm.yaw,p=calm.pitch,was=free.yaw;cut=s.cuts;calm.shoot(v,h.game,aspect,{},1/60,snap?9:2.1/60);free.shoot(v,h.game,aspect,{});
        assert.ok(Math.abs(wrap(free.yaw-Math.atan2(v[3]-v[0],v[5]-v[2])))<1e-6);if(!snap){most=Math.max(most,Math.hypot(wrap(calm.yaw-a),calm.pitch-p));asked=Math.max(asked,Math.abs(wrap(free.yaw-was)))}else assert.ok(Math.abs(wrap(calm.yaw-free.yaw))<1e-6,"a cut is not a turn")}
      h.b.step();
    }
    const deg=r=>r*60*180/Math.PI;assert.ok(deg(asked)>140,id+" has nothing to hold back");assert.ok(deg(most)<121,id+" turns at "+deg(most).toFixed(0));
  }
});
test("a stranger's words stop at a wall, and carry across an open street",async()=>{
  const {Talk}=await load("lettering.ts"),d=shops[0],[ax,az]=beside(d,0,6),[bx,bz]=beside(d,2,-14),[cx,cz]=beside(d,7,6),at=(x,z)=>new T.Vector3(x,d.y+2.2,z),walled=(a,b)=>Talk.prototype.walled(world,a,b);
  assert.equal(walled(at(ax,az),at(bx,bz)),true);assert.equal(walled(at(ax,az),at(cx,cz)),false);
});
test("a close-up ends with the eyes a third of the way down and no head cut off, and a good one is left alone",async()=>{
  const {frame}=await load("framing.ts");
  const take=(heads,{aspect=1.6,tall,aim=[0,1.6,3],fov=30,cars=[]}={})=>{
    const data={joints:[{name:"Head",first:0,count:1}],vertices:1,geometry:new Int16Array([0,3100,0]).buffer,scale:10000},eye=new T.PerspectiveCamera(fov,aspect,.2,100),lens={x:0,y:1.6,z:0,yaw:0,pitch:0,open:()=>1};eye.rotation.set(0,Math.PI,0,"YXZ");eye.position.set(0,1.6,0);eye.updateProjectionMatrix();eye.updateMatrixWorld();
    const bodies=heads.map(([x,y,z])=>({p:{data,world:new T.Matrix4().makeTranslation(x,y,z),byName:new Map([["Head",{transform:new T.Matrix4()}]])}}));frame(lens,{cars,sets:new Map()},{tall},[0,1.6,0,...aim],bodies,eye,1/60);
    const bar=Math.min(.16,Math.max(.11,(1-aspect/2.1)/2));return {fov:eye.fov,z:eye.position.z,at:heads.map(([x,y,z])=>[.15,.31].map(h=>((new T.Vector3(x,y+h,z).project(eye).y+1)/2-bar)/(1-2*bar)))};
  };
  // Low in the picture with nothing but sky above: lifted.
  const low=take([[0,1.3,3]]);assert.ok(low.at[0][0]>.6&&low.at[0][0]<.68&&low.at[0][1]<.97,"eyes "+low.at[0]);
  // Hair out of the picture: brought back into it.
  const cut=take([[0,1.75,2.4]],{aim:[0,1.7,2.4]});assert.ok(cut.at[0][1]<.98&&cut.at[0][0]>.5,"top "+cut.at[0]);
  // Already right, or a view of the street with somebody in it: not touched.
  const good=take([[0,1.62,3]],{aim:[0,1.7,3]});assert.equal(good.fov,30);assert.ok(good.at[0][0]>.6);const far=take([[0,.2,13]],{aim:[0,.2,30],fov:40});assert.equal(far.z,0);assert.equal(far.fov,40);
  // One small face alone on an upright phone comes nearer. A shot with a tall version of its own keeps it.
  assert.ok(take([[0,1.5,6]],{aspect:.46,aim:[0,1.6,6],fov:40}).fov<35);assert.equal(take([[0,1.5,6]],{aspect:.46,aim:[0,1.6,6],fov:40,tall:()=>0}).fov,40);
  // Two in the front seats, seen from beyond the hood: it goes in past the windscreen, and the faces are no smaller. From the side, or with somebody at the window, it stays out.
  const pair=[[-.36,1.5,4],[.36,1.5,4]],near=(yaw,more=[],aspect)=>take([...pair,...more],{aim:[0,1.6,4],aspect,cars:[{model:"sedan",driver:"hero",x:0,z:4.3,yaw}]}),wide=take(pair,{aim:[0,1.6,4]}).fov;
  for(const aspect of [1.6,.46]){const go=near(Math.PI,[],aspect);assert.ok(go.z>2.2&&go.z<3.2,"stands at "+go.z);assert.ok(go.at.every(([e,h])=>e>.55&&h<.99),"eyes "+go.at)}
  assert.ok((4-near(Math.PI).z)*Math.tan(near(Math.PI).fov*Math.PI/360)<=4*Math.tan(wide*Math.PI/360)*1.02);
  assert.ok(near(1.6).z<=0);assert.ok(near(Math.PI,[[.9,1.5,4.4]]).z<=0);
});
