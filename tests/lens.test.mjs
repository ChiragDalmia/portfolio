import "../city/later.ts";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import test from "node:test";
import {build} from "esbuild";
import {works} from "../city/guide.ts";
import {plan} from "../city/plan.ts";
import {props} from "../city/props.ts";
import {specs} from "../city/ride.ts";
import {shape} from "../city/shape.ts";
import {Town} from "../city/town.ts";

const load=async file=>{const at=new URL("../app/explore/_city/",import.meta.url).pathname.replace(/^\/(\w:)/,"$1"),o=await build({stdin:{contents:`import "./within";export * from "./${file}"`,resolveDir:at},bundle:true,write:false,format:"cjs",platform:"node",logLevel:"error",external:["three","./wing"]});const m={exports:{}};new Function("module","exports","require",o.outputFiles[0].text)(m,m.exports,createRequire(import.meta.url));return m.exports};
const {Lens,Walls}=await load("lens.ts"),T=await import("three"),city=plan(works),chunks=shape(city),walls=new Walls().add(chunks),town=new Town(city),game=town.game,{hero,world}=game;

// Everything that is drawn near a place, worked out here rather than by the camera.
const solid=chunks.filter(c=>c.layer==="solid").map(c=>({p:new Int16Array(c.geometry,0,c.vertices*3),ix:new Uint16Array(c.geometry,c.vertices*10,c.indices),x:c.x,z:c.z}));
const around=(x,y,z,r=15)=>{
  const out=[],quad=(a,b,c,d)=>out.push([a,b,c],[a,c,d]),from=[x,y,z];
  for(const {p,ix,x:cx,z:cz} of solid){if(Math.abs(cx-x)>130+r||Math.abs(cz-z)>130+r)continue;for(let i=0;i<ix.length;i+=3){const v=[0,1,2].map(k=>{const a=ix[i+k]*3;return [cx+p[a]/100,p[a+1]/100,cz+p[a+2]/100]});if([0,1,2].every(k=>!v.every(q=>q[k]>from[k]+r)&&!v.every(q=>q[k]<from[k]-r)))out.push(v)}}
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
  // Of a house he leans on, whatever has a corner behind his back is not drawn.
  const b=l.back;if(b)list=list.filter(t=>!t.some(([x,y,z])=>y>b.y&&x*b.nx+z*b.nz<b.at&&Math.abs((x-b.x)*b.nz-(z-b.z)*b.nx)<b.half));
  const c=game.riding,look=[Math.sin(l.yaw)*Math.cos(l.pitch),-Math.sin(l.pitch),Math.cos(l.yaw)*Math.cos(l.pitch)],spots=c?[[0,1.1],[.55,1],[-.55,1],[0,.6],[0,1.35]]:[[0,1.6],[.2,1.3],[-.2,1.3],[.15,.9],[-.15,.9]];
  return spots.filter(([a,h])=>{const d=[hero.x-Math.cos(l.yaw)*a-l.x,hero.y+h-l.y,hero.z+Math.sin(l.yaw)*a-l.z],deep=d[0]*look[0]+d[1]*look[1]+d[2]*look[2];return deep<=l.near||crosses(list,[l.x,l.y,l.z],d,l.near,deep,l.inside)}).length>3;
};
const camera=(yaw,{calm=false,aspect=1.6,seconds=.6}={})=>{const l=new Lens(game);l.walls=walls;l.yaw=yaw;l.pitch=.1;l.still=true;for(let i=0;i<seconds*60;i++)l.update(game,1/60,aspect,calm);return l};
const stand=(x,z,y)=>{hero.ride="";for(const c of game.cars)if(c.driver==="hero")c.driver="";Object.assign(hero,{x,z,y:y??world.floor(x,z,world.land(x,z)+1.5),vx:0,vy:0,vz:0,state:"foot",ground:true});return !world.hit(x,z,.33,hero.y,1.7)};
// Every way round, with motion on and off, on a wide screen and an upright phone.
const sweep=(places,modes=[{},{calm:true,aspect:.46}])=>{let seen=0;const bad=[];for(const [x,z,y] of places){if(!stand(x,z,y))continue;const list=around(x,hero.y+1,z);for(const mode of modes)for(let k=0;k<8;k++){seen++;const l=camera(k*Math.PI/4,mode);if(blind(l,list))bad.push([x.toFixed(1),z.toFixed(1),k,mode.calm?"calm":""].join(" "))}}return {seen,bad}};
const beside=(d,a,b)=>[d.x+Math.cos(d.yaw)*a+Math.sin(d.yaw)*b,d.z-Math.sin(d.yaw)*a+Math.cos(d.yaw)*b,d.y];
const shops=town.doors.filter(d=>d.building.style==="shop");

test("on foot no wall, awning or sign hides him for long: at every door, under awnings, in garages, under the pier",()=>{
  const {seen,bad}=sweep([...town.doors.map(d=>[d.x,d.z,d.y]),...shops.filter((_,i)=>i%3===0).flatMap(d=>[beside(d,-3,-.5),beside(d,4,.4)])],[{}]);assert.ok(seen>1200,"places "+seen);assert.deepEqual(bad,[]);
  const rest=[...[100,124,170].flatMap(x=>[-262,-250,-239].map(z=>[x,z,Math.max(0,world.land(x,z))])),[-150,262],[-150,300],[-186,268.6],[-119,281],[-262,402],[-267,411],[-251,404]];assert.deepEqual(sweep(rest).bad,[]);
});
test("on a hillside he stays in the picture, with the slope rising behind the camera or falling away",()=>{
  let seen=0;const bad=[];
  for(let i=0;i<4000&&seen<1500;i++){
    const x=-400+i*37.7%860,z=-480+i*91.3%990,y=world.land(x,z);if(y<4||!stand(x,z))continue;
    for(let k=0;k<8;k++){seen++;const l=camera(k*Math.PI/4),dx=hero.x-l.x,dz=hero.z-l.z,dy=hero.y+1.3-l.y,low=Math.hypot(dx,dz)>.85&&Math.abs(-Math.atan2(dy,Math.hypot(dx,dz))-l.pitch)>l.fov*Math.PI/360*.9;let hid=false;for(let n=1;n<10;n++)if(world.land(l.x+dx*n/10,l.z+dz*n/10)>l.y+dy*n/10)hid=true;if(low||hid)bad.push([x.toFixed(1),z.toFixed(1),k,low?"out of the picture":"behind the hill"].join(" "))}
  }
  assert.ok(seen>=1500,"places "+seen);assert.deepEqual(bad,[]);
});
test("walking along the shops he is never lost for more than a blink",()=>{
  const walk=(path,y)=>{const list=around(path[0][0],(y??1.2)+1,path[0][1],24);stand(...path[0],y);const l=camera(Math.atan2(path[1][0]-path[0][0],path[1][1]-path[0][1]));let run=0,most=0;
    for(const [x,z] of path.slice(1)){const yaw=Math.atan2(x-hero.x,z-hero.z);while(Math.hypot(x-hero.x,z-hero.z)>.1){hero.vx=Math.sin(yaw)*4.2;hero.vz=Math.cos(yaw)*4.2;hero.x+=hero.vx/60;hero.z+=hero.vz/60;hero.y=world.floor(hero.x,hero.z,hero.y+.5);hero.yaw=yaw;l.update(game,1/60,1.6,false);run=blind(l,list)?run+1:0;most=Math.max(most,run)}}return most/60};
  let seen=0;for(const d of shops.slice(0,24)){const p=[beside(d,-6,.3),beside(d,6,.3),beside(d,5,3)];if(p.every(([x,z,y])=>stand(x,z,y))){seen++;assert.ok(walk(p,d.y)<.25,d.name)}}assert.ok(seen>9,"walked past "+seen);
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
test("a post that hides one side of a parked rider sends the camera round it",()=>{
  const post=city.blocks.filter(b=>b.kind==="wall"&&!b.thin&&b.w<1&&b.d<1&&b.top-b.base>4&&b.base<3);let seen=0;const bad=[];assert.ok(post.length>5,"posts "+post.length);
  for(const p of post)for(let n=0;n<8;n++){
    const a=n*Math.PI/4,x=p.x+Math.sin(a)*2.2,z=p.z+Math.cos(a)*2.2,y=world.floor(x,z,p.base+1.5);if(world.hit(x,z,.9,y,1.7,.7)||world.land(x,z)<-1)continue;
    const c=game.car("lens post","moto",x,z,a+1.6,"#fff",y);c.driver="hero";Object.assign(hero,{ride:c.id,state:"ride",x:c.x,y:c.y,z:c.z,yaw:c.yaw,vx:0,vy:0,vz:0});const list=around(x,y+1,z,9);
    for(const off of [-.2,0,.2]){const l=camera(a+off,{seconds:1.6,aspect:.46}),look=[Math.sin(l.yaw),Math.cos(l.yaw)];seen++;
      if([[0,1.1],[.5,1],[-.5,1]].filter(([a,h])=>{const d=[hero.x-Math.cos(l.yaw)*a-l.x,hero.y+h-l.y,hero.z+Math.sin(l.yaw)*a-l.z];return crosses(list,[l.x,l.y,l.z],d,l.near,d[0]*look[0]+d[2]*look[1],l.inside)}).length)bad.push([x.toFixed(1),z.toFixed(1),off].join(" "))}
    hero.ride="";hero.state="foot";game.cars.splice(game.cars.indexOf(c),1);
  }
  assert.ok(seen>60,"seen "+seen);assert.ok(bad.length<=seen*.03,bad.length+" of "+seen+": "+bad.slice(0,12).join(", "));
});
test("with reduced motion the riding camera never turns faster than 120 degrees a second, whatever the boat bounces off",()=>{
  const c=game.car("lens boat","launch",330,0,0,"#fff",0);c.driver="hero";Object.assign(hero,{ride:c.id,state:"ride",x:c.x,y:c.y,z:c.z,yaw:0});const l=camera(0,{calm:true});let most=0,was=l.yaw;
  for(let i=0;i<600;i++){const a=i%90<20?Math.PI:0,yaw=Math.floor(i/90)*2.1;c.yaw=yaw;c.vx=hero.vx=Math.sin(yaw+a)*16;c.vz=hero.vz=Math.cos(yaw+a)*16;l.update(game,1/60,1.6,true);most=Math.max(most,Math.abs(Math.atan2(Math.sin(l.yaw-was),Math.cos(l.yaw-was)))*60*180/Math.PI);was=l.yaw}
  hero.ride="";hero.state="foot";game.cars.splice(game.cars.indexOf(c),1);assert.ok(most>60&&most<121,"turned at "+most.toFixed(0));
});
test("a stranger's words stop at a wall, and carry across an open street",async()=>{
  const {Talk}=await load("lettering.ts"),d=shops[0],[ax,az]=beside(d,0,6),[bx,bz]=beside(d,2,-14),[cx,cz]=beside(d,7,6),at=(x,z)=>new T.Vector3(x,d.y+2.2,z),walled=(a,b)=>Talk.prototype.walled(world,a,b);
  assert.equal(walled(at(ax,az),at(bx,bz)),true);assert.equal(walled(at(ax,az),at(cx,cz)),false);
});

test("a block is drawn in parts, and no part in sight is left out",async()=>{
  const {inside}=await load("daylight.ts"),tiles=chunks.filter(c=>c.layer==="solid"),m=new T.Matrix4(),v=new T.Vector3();let drawn=0,all=0;
  for(const c of tiles){const all=[...c.parts,...c.trim];let n=0;for(let i=0;i<all.length;i+=8){assert.equal(all[i],n);n+=all[i+1]}assert.equal(n,c.indices)}
  const wide=new T.PerspectiveCamera(60,16/9,.1,2000),flat=new T.OrthographicCamera(-30,30,30,-30,0,400);
  for(const eye of [wide,flat])for(let k=0;k<6;k++){
    eye.position.set(93-k*40,eye===flat?90:3,-352+k*90);eye.lookAt(eye.position.x+Math.sin(k*1.3)*50,0,eye.position.z+Math.cos(k*1.3)*50);eye.updateMatrixWorld();m.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
    for(const c of tiles){
      const runs=[...inside(c.parts,m.elements),...inside(c.trim,m.elements)],p=new Int16Array(c.geometry,0,c.vertices*3),at=new Uint16Array(c.geometry,c.vertices*10,c.indices);all+=c.indices;for(const r of runs)drawn+=r.count;
      for(let i=0;i<at.length;i+=3){v.set(p[at[i]*3]/100+c.x,p[at[i]*3+1]/100,p[at[i]*3+2]/100+c.z);const front=v.clone().applyMatrix4(eye.matrixWorldInverse).z<0;v.applyMatrix4(m);if(front&&Math.abs(v.x)<1&&Math.abs(v.y)<1&&!runs.some(r=>i>=r.start&&i<r.start+r.count))assert.fail("a wall in sight is not drawn")}
    }
  }
  assert.ok(drawn<all*.35,"too much is drawn: "+(drawn/all).toFixed(2));
});
test("a bus is a wall to the lens, a low car drives by beneath it, and it never ends inside either",()=>{
  const old=game.cars;for(const [riding,model,side] of [[false,"taxi",3.4],[false,"bus",3.6],[true,"bus",7],[true,"van",6]]){
    const x=28,z=-330;stand(x,z);game.cars=[];const mine=riding&&game.car("lens mine","coupe",x,z,0,"#fff",hero.y);if(mine){mine.driver="hero";Object.assign(hero,{ride:mine.id,state:"ride"})}
    const l=camera(0,{seconds:1}),far=Math.hypot(l.x-hero.x,l.z-hero.z),s=specs[model],c=game.car("lens other",model,x+30,z-side-1,-Math.PI/2,"#fff",hero.y);c.vx=-9;let most=0,least=99;
    for(let i=0;i<60*7;i++){
      const was=[l.x,l.y,l.z];c.x+=c.vx/60;l.yaw=0;l.pitch=.1;l.hold=2;l.update(game,1/60,.46,false);most=Math.max(most,Math.hypot(l.x-was[0],l.y-was[1],l.z-was[2]));least=Math.min(least,Math.hypot(l.x-hero.x,l.z-hero.z));
      const u=l.x-c.x,w=l.z-c.z,a=Math.sin(c.yaw),b=Math.cos(c.yaw),in_=Math.abs(u*b-w*a)<s.r&&Math.abs(u*a+w*b)<s.spots.at(-1)+s.r&&l.y<c.y+s.tall;assert.ok(!in_,`${model} at ${(c.x-x).toFixed(1)}: the lens is inside it`);
    }
        assert.ok(most<.6,`${model}: the lens jumped ${most.toFixed(2)} m`);if(s.tall>(riding?2.6:1.9))assert.ok(least<far-.5,model+" did not matter");else if(riding)assert.ok(least>far*.8,model+" behind him pushed the lens onto his own roof");else assert.ok(most<.05&&least>far-.2,`${model} going by moved the lens`);assert.ok(Math.hypot(l.x-hero.x,l.z-hero.z)>far-.4,"it never came back");game.cars=old;hero.ride="";hero.state="foot";
  }
});
test("getting out of a car never brings the lens up to his head, and it stays out of the car",()=>{
  const old=game.cars;for(const model of ["comet","hatch","pickup"])for(const side of [-1,1])for(const yaw of [0,.9,1.8,2.7,-.9,-1.8]){
    const x=28,z=-330;stand(x,z);game.cars=[];const s=specs[model],c=game.car("lens left",model,x-side*(s.r+.6),z,0,"#fff",hero.y);
    const l=camera(yaw,{seconds:2}),far=Math.hypot(l.x-hero.x,l.z-hero.z,l.y-hero.y-1.5);game.cars=old;
    assert.ok(far>1.9,`${model}, side ${side}, yaw ${yaw}: ${far.toFixed(2)} m from his head`);
    const u=l.x-c.x,w=l.z-c.z;assert.ok(!(Math.abs(u)<s.r&&Math.abs(w)<s.spots.at(-1)+s.r&&l.y<c.y+s.tall),`${model}, side ${side}, yaw ${yaw}: the lens is inside it`);
  }
});
test("at the start of the cone course the lens is behind the car, and nobody stands before it",()=>{
  const town=new Town(city);town.enter(town.doors.find(d=>d.kind==="school"));town.school.drive();
  const g=town.game,l=new Lens(g);l.yaw=1;for(let i=0;i<60;i++){town.step(1/60,{x:0,y:0,sprint:false,jump:false,act:false,view:0});l.update(g,1/60,16/9,false)}
  const c=g.riding,off=Math.atan2(Math.sin(l.yaw-c.yaw),Math.cos(l.yaw-c.yaw));assert.ok(Math.abs(off)<.1,"it looks "+off.toFixed(2)+" away from where the car points");
  for(const a of g.actors){const x=a.x-l.x,z=a.z-l.z,s=Math.sin(l.yaw),k=Math.cos(l.yaw),far=x*s+z*k,side=Math.abs(x*k-z*s);assert.ok(far<0||far>9||side>1.2,a.name+" blocks the view")}
});
test("whoever is thrown out of a car stays in the picture until he is up again",()=>{
  const town=new Town(city),g=town.game,c=g.cars.find(c=>c.id==="comet"),h=g.hero;g.put(c,28,-300,0);Object.assign(h,{x:30,z:-300,y:c.y});g.enter(c);const l=new Lens(g);l.walls=walls;let low=0,n=0;
  for(let i=0;i<360;i++){if(i===60)c.vz=30;if(i===80)g.leave(true);town.step(1/60,{x:0,y:0,sprint:false,jump:false,act:false,view:l.yaw});l.update(g,1/60,16/9,false);
    if(i<90||h.state!=="tumble")continue;n++;const x=h.x-l.x,z=h.z-l.z,go=x*Math.sin(l.yaw)+z*Math.cos(l.yaw),turn=Math.atan2(h.y+.2-l.y,go)+l.pitch;if(go<1.5||Math.abs(turn)>l.fov*Math.PI/360)low++}
  assert.ok(n>20,"he never fell");assert.ok(low<n*.1,`out of the picture for ${low} of ${n} frames`);
});
test("in an alley with a wall right at his shoulder the camera changes sides instead of standing in the wall",()=>{
  let seen=0;const bad=[];
  for(const b of city.blocks){if(b.kind!=="wall"||b.top<9||b.base>1||b.w<14||b.d<14||seen>400)continue;
    for(const s of [-1,1])for(const t of [-.25,.1,.3]){const c=Math.cos(b.yaw),n=Math.sin(b.yaw),a=s*(b.w/2+.36),k=b.d*t,x=b.x+c*a+n*k,z=b.z-n*a+c*k;if(!stand(x,z))continue;
      // Along the wall, either way, there is always room behind him.
      for(const yaw of [0,.35,-.35].flatMap(o=>[b.yaw+o,b.yaw+Math.PI+o])){const back=[1,2,3,4,5].some(i=>world.hit(x-Math.sin(yaw)*i,z-Math.cos(yaw)*i,.3,hero.y,1.7));if(back)continue;seen++;const l=camera(yaw);if(l.inside||l.near>.3)bad.push([x.toFixed(1),z.toFixed(1),yaw.toFixed(1),l.near.toFixed(1)].join())}}}
  assert.ok(seen>60,"places "+seen);assert.deepEqual(bad,[]);
});
test("whoever waits behind his bike does not push the camera into his back",()=>{
  const far={};for(const model of ["","sedan","taxi","van"]){
    const e=model&&game.car("tail-"+model,model,24,-66,0);if(e)game.put(e,24,-65.5,0);const c=game.cars.find(c=>c.id==="first");game.put(c,24,-60,0);game.enter(c);Object.assign(hero,{x:24,z:-60});
    const l=camera(0,{aspect:.46,seconds:2});far[model]=Math.hypot(l.x-hero.x,l.z-hero.z);game.leave();if(e)game.cars.splice(game.cars.indexOf(e),1);
  }
  for(const [m,d] of Object.entries(far))assert.ok(d>far[""]*.9,m+" leaves "+d.toFixed(1)+" m of "+far[""].toFixed(1));
});
test("the lens stays out of the arches, the lamps, the trunks and the stalls, and nothing slim fills the screen",()=>{
  let seen=0;const bad=[];
  // The feet of the arch at the start of the strip are as solid as they look.
  for(const x of [16.6,39.4])for(const z of [-478,290])assert.ok(world.hit(x,z,.3,1.2,1.7),`the foot of the arch at ${x}, ${z} is air`);
  stand(40.6,-474);for(const yaw of [0,.1,.2,.3,.4,.5])for(const aspect of [1.6,.46]){const l=camera(yaw,{aspect});assert.ok(Math.abs(l.x-39.4)>.6||Math.abs(l.z+478)>.6,"inside the foot of the arch, looking "+yaw)}
  for(const kind of ["lamp","palm","tree","stall","signal","board","pump"])for(const p of city.props.filter(p=>p.kind===kind).slice(0,14))for(let k=0;k<4;k++){
    const [r,tall]=props[kind],R=r*p.size;for(const far of [2,2.6,3.2,3.8,4.4,5])for(const aspect of [1.6,.46]){
      const a=k*Math.PI/2+.3,x=p.x+Math.sin(a)*(far+R),z=p.z+Math.cos(a)*(far+R);if(!stand(x,z)||Math.abs(hero.y-p.y)>.8||game.near(x,z).some(o=>Math.hypot(o.x-x,o.z-z)<props[o.kind][0]*o.size+.33))continue;
      const l=camera(a,{aspect}),ex=p.x-l.x,ez=p.z-l.z,f=ex*Math.sin(l.yaw)+ez*Math.cos(l.yaw),side=Math.abs(ex*Math.cos(l.yaw)-ez*Math.sin(l.yaw));if(l.y>p.y+tall*p.size)continue;seen++;
      if(Math.hypot(ex,ez)<R+.2||f>0&&f<.9&&side<R+.2)bad.push(`${kind} ${far} m behind him at ${p.x.toFixed()},${p.z.toFixed()} aspect ${aspect}`);
    }}
  assert.ok(seen>900,"seen "+seen);assert.ok(bad.length<=seen*.01,bad.length+" of "+seen+": "+bad.slice(0,10).join("; "));
});
test("a car that stops behind him never fills the picture: the lens comes in or goes up, without a jump",()=>{
  const old=game.cars;for(const model of ["pickup","sedan","comet"])for(const gap of [.6,1.2,1.8,2.4,3.2])for(const aspect of [1.6,.46]){
    stand(28,-330);game.cars=[];const s=specs[model],l=camera(0,{seconds:1.5,aspect}),c=game.car("lens tail",model,28,-330-gap-s.spots.at(-1)-s.r-9,0,"#fff",hero.y);let most=0;
    for(let i=0;i<260;i++){const was=[l.x,l.y,l.z];c.vz=i<60?9:0;c.z+=c.vz/60;l.update(game,1/60,aspect,false);most=Math.max(most,Math.hypot(l.x-was[0],l.y-was[1],l.z-was[2]))}
    // How much of the picture is that car.
    let n=0,hit=0;const t=Math.tan(l.fov*Math.PI/360);for(let i=-4;i<=4;i++)for(let j=-8;j<=8;j++){
      const u=i/4.5*t*aspect,v=j/8.5*t,cp=Math.cos(l.pitch),sp=Math.sin(l.pitch),dy=v*cp-sp,dz=cp+v*sp,dx=-u;n++;
      let from=.2,to=40;for(const [p,d,m] of [[l.x-c.x,dx,s.r],[l.z-c.z,dz,s.spots.at(-1)+s.r],[l.y-c.y-s.tall/2,dy,s.tall/2]]){const a=(-m-p)/(d||1e-6),b=(m-p)/(d||1e-6);from=Math.max(from,Math.min(a,b));to=Math.min(to,Math.max(a,b))}if(from<to)hit++}
    const what=`${model}, ${gap} m behind him, aspect ${aspect}`;assert.ok(hit/n<.36,`${what}: ${(hit/n*100).toFixed()}% of the picture is car`);assert.ok(most<.35,`${what}: jumped ${most.toFixed(2)} m`);
    const look=Math.atan2(l.y-hero.y-1,Math.hypot(l.x-hero.x,l.z-hero.z))-l.pitch;assert.ok(Math.abs(look)<l.fov*Math.PI/360*.8,what+": he is out of the picture");
    game.cars=old;
  }
});
test("backing up at a crawl the camera stays behind, on two wheels, on the water and in a car",()=>{
  for(const [model,v] of [["moto",1.4],["jetski",1.4],["launch",1.4],["hatch",3.9],["hatch",7]]){
    const old=game.cars;game.cars=[];const at=/jet|lau/.test(model)?[330,0]:[28,-330],c=game.car("lens back",model,at[0],at[1],0,"#fff");c.driver="hero";Object.assign(hero,{ride:c.id,state:"ride",x:c.x,y:c.y,z:c.z,yaw:0});const l=camera(0,{seconds:1});
    c.vz=hero.vz=-v;hero.vx=c.vx=.02;let most=0;for(let i=0;i<60;i++){c.z=hero.z-=v/60;l.update(game,1/60,1.6,false);most=Math.max(most,Math.abs(l.yaw))}
    assert.ok(most<.2,`${model} at ${v} m/s: the camera went round by ${most.toFixed(2)}`);hero.ride="";hero.state="foot";hero.vz=hero.vx=0;game.cars=old;
  }
});
test("a parasol he has walked past never pulls the camera out to the side",()=>{
  for(let n=0;n<160;n++){
    const x=68+n*7.3%20,z=-308+n*3.7%18,yaw=n*2.4%6.28;if(!stand(x,z))continue;const l=camera(yaw,{seconds:.5});let most=0;
    for(let i=0;i<150;i++){hero.vx=Math.sin(yaw)*5;hero.vz=Math.cos(yaw)*5;hero.x+=hero.vx/60;hero.z+=hero.vz/60;hero.y=world.floor(hero.x,hero.z,hero.y+.5,.2);l.update(game,1/60,.46,false);most=Math.max(most,Math.abs((l.x-hero.x)*Math.cos(l.yaw)-(l.z-hero.z)*Math.sin(l.yaw)))}
    hero.vx=hero.vz=0;assert.ok(most<2,`from ${x.toFixed(1)}, ${z.toFixed(1)}, ${yaw.toFixed(2)}: ${most.toFixed(1)} m to the side`);
  }
});

test("with a wall at his back the house steps out of the shot up to that wall, and not past him",()=>{
  for(const yaw of [1.2,1.57,2]){assert.ok(stand(50.7,-377));const l=camera(yaw,{seconds:1.5});assert.ok(l.inside,"the lens is in the hut");assert.ok(l.back&&l.back.nx>.99,"which way the wall looks");assert.ok(l.back.at<hero.x&&l.back.at>hero.x-.3);assert.ok(Math.abs(hero.z-l.back.z)<l.back.half)}
  assert.ok(stand(84,-334));assert.equal(camera(1.57).back,undefined);
});

test("at a counter the lens steps aside, so that he does not hide who he is talking to",()=>{
  const who=game.actors.find(a=>a.id==="ferro");assert.ok(stand(who.x,who.z+1.6));const to=Math.PI,l=new Lens(game);l.walls=walls;l.yaw=to;l.pitch=.1;l.still=true;for(let i=0;i<90;i++){l.chat=true;l.update(game,1/60,1.6,false)}
  assert.ok(Math.abs(Math.atan2(Math.sin(l.yaw-to),Math.cos(l.yaw-to)))>.4,"still right behind him");
});
