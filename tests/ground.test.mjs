import "../city/later.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { along,junctions,nearestAlong,shore } from "../city/land.ts";
import { plan } from "../city/plan.ts";
import { mooring,props } from "../city/props.ts";
import { Game,idle } from "../city/game.ts";
import { body,ride } from "../city/ride.ts";
import { shape } from "../city/shape.ts";
import { random } from "../city/spatial.ts";
import { route } from "../city/trail.ts";
import { Town } from "../city/town.ts";
import { Bot } from "./bot.mjs";
import { World } from "../city/world.ts";

const made=plan(Array.from({length:6},(_,i)=>({id:"w"+i,title:"Work "+i}))),chunks=shape(made),world=new World(made),cell=4,dt=1/60,grid=new Map();
// Holds a direction and presses jump whenever something stops him, as anybody would. The second is E beside a boat or a car.
const walk=(g,input)=>{const h=g.hero,m=g.mark;if(!m||Math.hypot(h.x-m.x,h.z-m.z)>2)g.mark={x:h.x,z:h.z,t:0};const t=g.mark.t++;g.step(dt,{...idle,y:1,...input,jump:t%60>36&&t%60<52});g.events.length=0};
const board=g=>{const c=g.beside();if(c&&!g.hero.ride)g.enter(c)};
for(const c of chunks){
  const p=new Int16Array(c.geometry,0,c.vertices*3),index=new Uint16Array(c.geometry,c.vertices*10,c.indices);
  for(let i=0;i<index.length;i+=3){
    const v=[0,1,2].map(k=>{const n=index[i+k]*3;return [p[n]/100+c.x,p[n+1]/100,p[n+2]/100+c.z]}),[a,b,d]=v;
    const area=(b[2]-a[2])*(d[0]-a[0])-(b[0]-a[0])*(d[2]-a[2]);if(Math.abs(area)<1e-4)continue;
    const xs=v.map(q=>q[0]),zs=v.map(q=>q[2]);
    for(let x=Math.floor(Math.min(...xs)/cell);x<=Math.floor(Math.max(...xs)/cell);x++)for(let z=Math.floor(Math.min(...zs)/cell);z<=Math.floor(Math.max(...zs)/cell);z++){const k=x*4096+z,l=grid.get(k);if(l)l.push(v);else grid.set(k,[v])}
  }
}
// The highest drawn surface a pair of feet could be sunk under.
function drawn(x,z,top){
  let best=-Infinity;
  for(const [a,b,c] of grid.get(Math.floor(x/cell)*4096+Math.floor(z/cell))??[]){
    const n=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]),u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/n,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/n;
    if(u<-1e-4||v<-1e-4||u+v>1.0001)continue;
    const y=u*a[1]+v*b[1]+(1-u-v)*c[1];if(y<=top&&y>best)best=y;
  }
  return best;
}
const report=(points)=>{
  const bad=[];
  for(const [name,x,z,y] of points){const floor=world.floor(x,z,y+.4);if(world.hit(x,z,.35,floor,1.6))continue;const seen=drawn(x,z,floor+3);if(!(Math.abs(seen-floor)<=.06))bad.push(name+" at "+x.toFixed(1)+","+z.toFixed(1)+": floor "+floor.toFixed(2)+" drawn "+seen.toFixed(2))}
  return bad;
};

test("feet and wheels touch the road that is drawn",()=>{
  const points=[];
  for(const t of made.tracks)for(let s=1;s<t.length;s+=2){
    const p=along(t,s),half=t.way.width/2;
    // The bridge deck and the pier start past the road they leave.
    if(t.way.kind==="bridge"&&p.x<92||t.way.id==="causeway"&&p.x>234&&p.x<264)continue;
    for(const k of [0,-half/2,half/2,.4-half,half-.4]){const x=p.x+Math.cos(p.yaw)*k,z=p.z-Math.sin(p.yaw)*k,deck=t.way.kind==="bridge"?world.floor(x,z,20):p.y;points.push([t.way.id,x,z,deck])}
  }
  for(const j of junctions(made.tracks))for(let x=-11.25;x<=11.5;x+=1.5)for(let z=-11.25;z<=11.5;z+=1.5)points.push(["junction",j.x+x,j.z+z,1.2]);
  const bad=report(points);
  assert.equal(bad.length,0,bad.length+" of "+points.length+"\n"+bad.slice(0,30).join("\n"));
});
test("no lawn shows between the road and what is raised beside it",()=>{
  // Whatever stands a little higher than the tar beside it has tar under its edge, so a low eye sees no gap.
  const bad=[],tar=1.2+.025,tarred=(x,z)=>{const y=drawn(x,z,tar);return y>1.2+.005};let n=0;
  for(const j of junctions(made.tracks))for(let u=-11.4;u<=11.5;u+=.35)for(let v=-11.4;v<=11.5;v+=.35){
    const x=j.x+u,z=j.z+v;if(drawn(x,z,1.5)<1.2+.035||drawn(x,z,1.5)>1.265)continue;
    if(![[.2,0],[-.2,0],[0,.2],[0,-.2]].some(([a,b])=>{const y=drawn(x+a,z+b,1.5);return y>1.2+.005&&y<tar}))continue;
    n++;if(!tarred(x,z))bad.push(x.toFixed(1)+","+z.toFixed(1));
  }
  assert.ok(n>500,"only "+n);assert.equal(bad.length,0,bad.length+" of "+n+": "+bad.slice(0,20).join(" "));
});
test("nothing from the street lies on the planks of the pier",()=>{
  // Piles end below the boards they carry, and nobody paints lanes on wood.
  for(const p of made.pads)assert.ok(p.skin!==6||p.d>.3||Math.abs(p.z+250)>9||p.x<102||p.x>248,"paint on the pier at "+p.x+","+p.z);
  for(let x=104;x<246;x+=cell)for(const s of [-1,1])for(const v of grid.get(Math.floor(x/cell)*4096+Math.floor((s*8.6-250)/cell))??[])assert.ok(v.some(q=>Math.abs(q[1]-5.3)>.02)||Math.hypot(v[0][0]-v[1][0],v[0][2]-v[1][2])>.6,"something small lies flush with the boards at "+v[0]);
});
test("no two road surfaces lie in the same place",()=>{
  // Heights are kept in whole centimetres, so anything closer than that is one plane drawn twice, and it speckles.
  const bad=new Map();let n=0;
  const look=(name,x,z,floor)=>{
    const all=[];for(const [a,b,c] of grid.get(Math.floor(x/cell)*4096+Math.floor(z/cell))??[]){
      const k=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]),u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/k,v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/k;
      if(u<-.002||v<-.002||u+v>1.002)continue;if(u<.002||v<.002||u+v>.998)return;const y=u*a[1]+v*b[1]+(1-u-v)*c[1];if(Math.abs(y-floor)<.12)all.push([y,((a[1]-c[1])*(b[2]-c[2])-(b[1]-c[1])*(a[2]-c[2]))/k]);
    }
    all.sort((a,b)=>b[0]-a[0]);n++;if(all.length>1&&all[0][0]-all[1][0]<.006&&Math.abs(all[0][1]-all[1][1])<.003){const l=bad.get(name)??[];l.push(x.toFixed(1)+","+z.toFixed(1)+" at "+all.slice(0,3).map(([y])=>y.toFixed(3)).join("/"));bad.set(name,l)}
  };
  for(const t of made.tracks)if(t.way.kind!=="bridge")for(let s=.37;s<t.length;s+=1.03){const p=along(t,s),half=t.way.width/2+t.way.walk;for(let k=-half+.13;k<half;k+=.71)look(t.way.id,p.x+Math.cos(p.yaw)*k,p.z-Math.sin(p.yaw)*k,p.y)}
  for(const j of junctions(made.tracks))for(let u=-15.03;u<16;u+=.47)for(let v=-15.07;v<16;v+=.47)look("junction "+j.x+","+j.z,j.x+u,j.z+v,1.2);
  assert.equal(bad.size,0,n+" looked at\n"+[...bad].map(([k,l])=>k+": "+l.length+"  "+l.filter((_,i)=>i%Math.ceil(l.length/5)===0).join("  ")).join("\n"));
});
test("cars glance off the pier walls and never climb or slip between them",()=>{
  for(const model of ["comet","gold","racer","moto","hatch","bus"])for(const x of [48,66,84,96,112,140,158,190,225])for(const off of [-4,0,4])for(let a=-.7;a<=.71;a+=.14){
    const b=body(model,x,world.floor(x,-250+off,8),-250+off,Math.PI/2+a);b.vx=Math.sin(b.yaw)*45;b.vz=Math.cos(b.yaw)*45;
    const say=`${model} from ${x},${off} at ${a.toFixed(2)}`;
    for(let i=0;i<60*4&&b.x<279;i++){
      ride(b,world,{go:1,steer:0,boost:i%50<25,hop:i%37===0},dt);
      if(b.x<44||b.x>279||b.x>103&&b.x<127&&Math.abs(b.z+250)>8.4)break;
      const bay=b.x>150&&b.x<178&&b.z<-258;
      assert.ok(Math.abs(b.z+250)<(b.x<101?12:b.x<244?9:21)&&!bay,`${say} left the deck at ${b.x.toFixed(1)},${b.y.toFixed(1)},${b.z.toFixed(1)}`);
    }
    assert.ok(b.x>x+12||b.x<46||Math.abs(b.z+250)>8.4,`${say} got no further than ${b.x.toFixed(1)},${b.z.toFixed(1)}`);
  }
});
test("Sugar Hill Road holds a ride at full tilt, and only its openings let go",()=>{
  const t=made.tracks.find(t=>t.way.kind==="hill"),side=p=>{let best={d:1e9};for(let s=0;s<=t.length;s+=1){const c=along(t,s),d=Math.hypot(p.x-c.x,p.z-c.z);if(d<best.d)best={d,s,u:(p.x-c.x)*Math.cos(c.yaw)-(p.z-c.z)*Math.sin(c.yaw)}}return best};
  const cuts=[213.5,440,584],open=[105,331,...cuts],from=(model,s,u,turn,v)=>{const c=along(t,s),x=c.x+Math.cos(c.yaw)*u,z=c.z-Math.sin(c.yaw)*u,b=body(model,x,world.floor(x,z,c.y+.6),z,c.yaw+turn);b.vx=Math.sin(b.yaw)*v;b.vz=Math.cos(b.yaw)*v;return b};
  for(const model of ["moto","bmx","comet","gold","van"])for(const v of [25,40,60])for(const turn of [.1,.35,.7])for(let s=66;s<t.length-30;s+=7){
    if(open.some(o=>s>o-60&&s<o+22))continue;const b=from(model,s,3,turn,v);
    for(let i=0;i<40;i++){ride(b,world,{go:1,steer:0,boost:false,hop:i%17===0},dt);if(i%8===7){const p=side(b);assert.ok(p.u<7,`${model} at ${v} m/s from ${s} is ${p.u.toFixed(1)} m out at ${p.s}`)}}
  }
  for(const s of cuts)for(const model of ["moto","gold"]){const b=from(model,s,-3,Math.PI/2,16);for(let i=0;i<130;i++)ride(b,world,{go:1,steer:0,boost:false,hop:false},dt);const c=along(t,s);assert.ok((b.x-c.x)*Math.cos(c.yaw)-(b.z-c.z)*Math.sin(c.yaw)>40,`${model} could not take the short cut at ${s}`)}
});
test("the first ramp throws you over the pier from any decent run-up",()=>{
  for(const back of [30,45,60,80])for(const off of [-2,0,2])for(const boost of [false,true]){
    const yaw=.1,x=113+Math.sin(yaw)*back+off,z=-285.5-Math.cos(yaw)*back,b=body("moto",x,world.floor(x,z,5),z,-yaw);let hit=0,top=0;
    for(let i=0;i<60*8&&b.z<-215;i++){ride(b,world,{go:1,steer:0,boost,hop:false},dt);hit=Math.max(hit,b.crash);b.crash=0;top=Math.max(top,b.y)}
    assert.ok(b.z>=-215&&hit<.3&&top>5.8,`from ${back} m, ${off} off, boost ${boost}: reached ${b.x.toFixed()},${b.z.toFixed()}, hit ${hit.toFixed(2)}, top ${top.toFixed(1)}`);
  }
});
test("a car on the beach slides along the pier ramp without catching on it",()=>{
  for(const model of ["comet","buggy","moto"])for(const s of [-1,1])for(const x of [58,72,86,91])for(const a of [-.5,0,.5]){
    const z=-250+s*34,b=body(model,x,world.floor(x,z,4),z,(s>0?Math.PI:0)+a);b.vx=Math.sin(b.yaw)*30;b.vz=Math.cos(b.yaw)*30;
    for(let i=0;i<60*3;i++){ride(b,world,{go:1,steer:i>70?.8:0,boost:false,hop:false},dt);if(b.x>46&&b.x<89)assert.ok(Math.abs(b.z+250)>11.4,`${model} from ${x} climbed on at ${b.x.toFixed(1)},${b.y.toFixed(1)},${b.z.toFixed(1)}`)}
    if(b.wet)continue;
    const from={x:b.x,z:b.z};let far=0;for(const [g,t] of [[-1,1],[1,-1],[-1,-1],[1,1]])for(let i=0;i<(model==="moto"?200:100);i++){ride(b,world,{go:g,steer:t,boost:false,hop:false},dt);far=Math.max(far,Math.hypot(b.x-from.x,b.z-from.z))}
    assert.ok(far>3,`${model} is stuck at ${b.x.toFixed(1)},${b.z.toFixed(1)}`);
  }
});
test("the first boat can be reached from the sand without a swim",()=>{
  const g=new Game(made),h=g.hero;g.cars=g.cars.filter(c=>!c.driver);const boat=g.cars.find(c=>c.model==="launch"&&Math.hypot(c.x-h.x,c.z-h.z)<100);
  for(const [x,z] of [[113,-272],[boat.x,-273.6]])for(let i=0;i<60*25&&Math.hypot(x-h.x,z-h.z)>.7;i++){g.step(dt,{...idle,y:1,sprint:true,view:Math.atan2(x-h.x,z-h.z)});assert.equal(h.state,"foot","at "+h.x.toFixed(1)+","+h.z.toFixed(1))}
  assert.equal(g.beside(),boat);board(g);
  for(let i=0;i<60*4;i++)g.step(dt,{...idle,y:1,view:Math.PI/2});
  assert.ok(boat.x>150,"boat stopped at "+boat.x.toFixed(1)+","+boat.z.toFixed(1));
  assert.equal(g.riding,boat,h.state+" at "+h.x.toFixed(1)+","+h.z.toFixed(1));
});
test("nobody can walk under a deck or a ramp and stay there",()=>{
  const g=new Game(made),h=g.hero,w=g.world,bad=[],turns=[0,1,2,3,4,5,6,7].map(i=>i*Math.PI/4),done=new Set();g.cars=[];g.actors=[];
  const push=(x,y,z,view,n,room=99)=>{Object.assign(h,{x,y,z,vx:0,vz:0,vy:0,state:"foot",ground:true,stun:0});for(let i=0;i<n&&Math.hypot(h.x-x,h.z-z)<room;i++){g.tick++;g.foot(dt,{...idle,y:1,view})}return [h.x,h.y,h.z]};
  for(const b of made.blocks)if(b.kind==="deck"||b.kind==="ramp"||b.fill){
    const s=Math.abs(Math.sin(b.yaw)),c=Math.abs(Math.cos(b.yaw)),rx=(b.w*c+b.d*s)/2+3,rz=(b.w*s+b.d*c)/2+3;
    for(let x=Math.ceil((b.x-rx)/3)*3;x<b.x+rx;x+=3)for(let z=Math.ceil((b.z-rz)/3)*3;z<b.z+rz;z+=3){
      const y=w.land(x,z);if(y<-.4||done.has(x+","+z)||w.hit(x,z,.36,y,1.7,.62))continue;done.add(x+","+z);
      // Every other start tries the four corners of the compass.
      for(const view of turns.filter((_,i)=>(i+x/3+z/3)%2===0)){
        const at=push(x,y,z,view,120);let far=0;
        for(const k of [4,3,5,2,6,1,7,0]){const [ex,,ez]=push(...at,view+turns[k],72,3);far=Math.max(far,Math.hypot(ex-at[0],ez-at[2]));if(far>=3)break}
        if(far<3)bad.push(`from ${x},${z} heading ${view.toFixed(1)}: held at ${at.map(v=>v.toFixed(1))}, ${far.toFixed(1)} m of room (${b.kind} ${b.x.toFixed(0)},${b.z.toFixed(0)})`);
      }
    }
  }
  assert.ok(done.size>400,"only "+done.size+" starts");
  assert.equal(bad.length,0,bad.length+" of "+done.size*8+"\n"+bad.slice(0,40).join("\n"));
});
test("every road can be driven flat out in either lane without a surprise wall",()=>{
  const bad=new Set();
  for(const t of made.tracks)if(!["runway","spiral","pier"].includes(t.way.id))for(const model of ["comet","moto"])for(const dir of [1,-1])for(const lane of [.25,.4]){
    const at=s=>{const q=along(t,Math.max(0,Math.min(t.length,s))),k=dir*lane*t.way.width;return {x:q.x-Math.cos(q.yaw)*k,z:q.z+Math.sin(q.yaw)*k,y:q.y,yaw:q.yaw+(dir<0?Math.PI:0)}},turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
    let s=dir>0?12:t.length-12;const a=at(s),b=body(model,a.x,world.floor(a.x,a.z,a.y+1),a.z,a.yaw);
    for(let i=0;i<60*70;i++){
      let best=Infinity,step=0;for(let k=-3;k<=6;k++){const q=at(s+dir*k*1.5),d=Math.hypot(q.x-b.x,q.z-b.z);if(d<best){best=d;step=k}}
      s+=dir*step*1.5;if(dir>0?s>t.length-14:s<14)break;
      const v=Math.hypot(b.vx,b.vz),aim=at(s+dir*(8+v*.45)),bend=Math.abs(turn(at(s+dir*(14+v*1.1)).yaw-b.yaw)),cap=bend>.9?13:bend>.5?22:bend>.25?34:60;
      ride(b,world,{go:v<cap?1:-1,steer:Math.max(-1,Math.min(1,turn(Math.atan2(aim.x-b.x,aim.z-b.z)-b.yaw)*3)),boost:false,hop:false},dt);
      if(b.crash>.05||b.rescued||best>t.way.width){bad.add(`${t.way.id} ${model} at ${b.x.toFixed()},${b.z.toFixed()}`);break}
    }
  }
  assert.equal(bad.size,0,[...bad].join("\n"));
});
const strolling=()=>{const g=new Game(made);g.cars=[];g.actors=[];return g},put=(g,x,z,y)=>Object.assign(g.hero,{x,z,y,vx:0,vz:0,vy:0,state:"foot",stun:0,ground:true});
test("the painted trail can be walked to every place in the city",()=>{
  const g=strolling(),h=g.hero,rng=random(9),bad=[],goals=Object.entries(made.spots).filter(([k])=>!["roof","lift","lamp","spawn","yacht","deck","safe","wheel"].includes(k));goals.push(["boat",{...mooring,x:109,y:.8}]);
  for(const [name,to] of goals)for(let i=0;i<4;i++){
    let x=0,z=0,y=0,k=0;do{const a=rng()*6.28,d=30+rng()*110;x=to.x+Math.sin(a)*d;z=to.z+Math.cos(a)*d;y=world.floor(x,z,world.land(x,z)+.3)}while(k++<200&&(shore(x,z)<3||world.hit(x,z,.5,y,1.7,.62)));
    if(shore(x,z)<3)continue;put(g,x,z,y);let path,still=0;
    for(k=0;k<60*210;k++){
      if(k%80===0)path=route(made,h,to);const a=path.find(p=>Math.hypot(p.x-h.x,p.z-h.z)>1.6)??to,px=h.x,pz=h.z;if(Math.hypot(to.x-h.x,to.z-h.z)<4&&(to.y===undefined||Math.abs(h.y-to.y)<2.5))break;
      walk(g,{sprint:true,view:Math.atan2(a.x-h.x,a.z-h.z)});still=Math.hypot(h.x-px,h.z-pz)<.01?still+1:Math.max(0,still-1);if(still>90||h.state==="swim"&&name!=="boat")break;
    }
    if(still>90||h.state==="swim"&&name!=="boat"||k>=60*210)bad.push(`${name} from ${x.toFixed()},${z.toFixed()}: ${h.state} at ${h.x.toFixed(1)},${h.z.toFixed(1)}`);
  }
  assert.deepEqual(bad,[]);
});
test("Zip walks straight up onto the marina quay",()=>{
  const g=strolling();for(let x=70;x<=160;x+=9)if(Math.abs(x-131)>6)for(const sprint of [false,true]){put(g,x,374,world.floor(x,374,1.5));for(let i=0;i<480;i++)walk(g,{sprint,view:0});assert.ok(g.hero.z>385,`${x}: stopped at ${g.hero.z.toFixed(1)}`)}
});
test("the trail never turns back on a bridge and never leaves the sand for no reason",()=>{
  const ahead=(x,z,to)=>{const y=world.floor(x,z,14),p=route(made,{x,y,z},to),a=p.find(q=>Math.hypot(q.x-x,q.z-z)>6)??p[0];assert.ok(Math.sign(a.x-x)===Math.sign(to.x-x)&&Math.abs(a.z-z)<3,`${x},${z} to ${to.x},${to.z} points at ${a.x.toFixed()},${a.z.toFixed()}`)};
  for(const x of [45,70,90,120,150,200,270,300,350]){ahead(x,-30,{x:478,z:-60});ahead(x,-30,{x:-100,z:-30})}
  for(const x of [45,70,90,150,220]){ahead(x,-250,made.spots.pierEnd);ahead(x,-250,{x:28,z:0})}
  for(const p of route(made,{x:93,y:world.floor(93,-352,2),z:-352},made.spots.ring))assert.ok(p.x>70,`the beach trail leaves the sand at ${p.x.toFixed()},${p.z.toFixed()}`);
});
test("the trail swims for a boat instead of walking a kilometre round, and points back aboard from the yacht's side steps",()=>{
  const long=(from,to)=>{let d=0,at=from;for(const p of route(made,from,to)){d+=Math.hypot(p.x-at.x,p.z-at.z);at=p}return d};
  for(const x of [160,180,196,230]){const y=world.floor(x,-250,8),d=Math.hypot(303-x,24);assert.ok(long({x,y,z:-250},{x:303,z:-226})<d*1.5,`from the pier at ${x}`)}
  const s=made.spots.safe,to={x:s.x,y:s.y,z:s.z};for(const x of [345.2,358.8])for(const z of [184,190,196]){const from={x,y:.9,z};assert.ok(long(from,to)<90,`from ${x},${z} the way is ${long(from,to).toFixed()} m`)}
});
test("on foot the open drawbridge is no road, and a boat, a plane or a beach is the way over",()=>{
  for(const id of ["buoys","bowling","ring","jump","flat"])for(const [x,z,wet] of [[366,-30],[300,-30],[430,30],[478,-60],[254,-30,1],[270,-30,1],[424,-232,1],[352,190]]){
    const g=new Game(made),h=g.hero,to=made.spots[id],from=`${id} from ${x},${z}`;g.actors=[];put(g,x,z,wet?-1.05:world.floor(x,z,12));let path=[],k=0;
    for(;k<60*130&&!h.ride&&(world.land(h.x,h.z)<1||h.x>290);k++){if(k%30===0)path=route(g.plan,h,to,g.cars);const a=path.find(p=>Math.hypot(p.x-h.x,p.z-h.z)>1.6)??path.at(-1);walk(g,{sprint:true,view:Math.atan2(a.x-h.x,a.z-h.z)});board(g);assert.ok(wet||x===352||h.state!=="swim",`${from}: off the bridge at ${h.x.toFixed()},${h.z.toFixed()}`)}
    assert.ok(k<60*130,`${from}: still at ${h.x.toFixed()},${h.z.toFixed()}`);
  }
});
test("whoever follows the trail on the yacht reaches the safe in seconds",()=>{
  const {safe}=made.spots;
  for(const [x,z,y] of [[349.5,193,3],[349.7,190.5,3],[354,190,3],[347,199,4],[357,199,4],[347,186,3],[357,180,3],[352,168,1],[353.4,226.4,4],[352,227.4,4]])for(const look of [1.5,3,5])for(const sprint of [false,true]){
    const g=strolling(),h=g.hero;put(g,x,z,world.floor(x,z,y,1.5));let path=[],view=0,k=0;
    for(;k<60*13&&Math.hypot(h.x-safe.x,h.z-safe.z)>2.5;k++){
      if(k%20===0)path=route(g.plan,h,safe);while(path.length>1&&Math.hypot(path[0].x-h.x,path[0].z-h.z)<1.2)path.shift();
      let left=look,a=h,to=h;for(const b of path){const d=Math.hypot(b.x-a.x,b.z-a.z);if(d>=left){to={x:a.x+(b.x-a.x)*left/d,z:a.z+(b.z-a.z)*left/d};break}left-=d;a=to=b}
      const want=Math.atan2(to.x-h.x,to.z-h.z);view+=Math.atan2(Math.sin(want-view),Math.cos(want-view))*(k?7*dt:1);walk(g,{sprint,view});
    }
    assert.ok(k<60*13&&h.y>5,`from ${x},${z} looking ${look} m he is at ${h.x.toFixed(1)},${h.y.toFixed(1)},${h.z.toFixed(1)}`);
  }
});
test("every open square can be crossed at speed, and its high parcel caught",()=>{
  for(const [name,model,x,z,yaw,long,parcel] of [["market","comet",-206,152,Math.PI/2,90],["fountain","moto",-114,236,Math.PI,110,true],["stage","moto",-146,96,Math.PI/2,56],["art","comet",-205,124,Math.PI,90,true],["car show","comet",-52,274,Math.PI/2,72],["bumps","moto",-205,-218,Math.PI,76],["maze","comet",-294,-234,Math.PI,56],["yards","comet",-330,256,0,80]]){
    const g=new Game(made),c=g.cars.find(o=>o.model===model);g.cars=[c];Object.assign(c,{x,z,yaw,y:world.floor(x,z,5),vx:Math.sin(yaw)*15,vz:Math.cos(yaw)*15,price:0});Object.assign(g.hero,{x,z,y:c.y});g.enter(c);
    let far=0;for(let i=0;i<330&&far<long;i++){g.step(dt,{...idle,view:Math.atan2(x+Math.sin(yaw)*(far+9)-c.x,z+Math.cos(yaw)*(far+9)-c.z),y:1});far=Math.max(far,(c.x-x)*Math.sin(yaw)+(c.z-z)*Math.cos(yaw))}
    assert.ok(far>=long&&g.riding===c,`${name} stops after ${far.toFixed()} m`);if(parcel)assert.ok(g.parcels.size,`${name} parcel missed`);
  }
});
test("every jump at sea throws a boat, and the lane to the yacht is clear",()=>{
  for(const r of made.ramps.filter(r=>r.y<1&&shore(r.x,r.z)<-6))for(const model of ["launch","jetski"]){
    const g=new Game(made),c=g.cars.find(c=>c.model===model);g.cars=[c];g.put(c,r.x-Math.sin(r.yaw)*30,r.z-Math.cos(r.yaw)*30,r.yaw,0);c.price=0;g.enter(c);Object.assign(c,{vx:Math.sin(r.yaw)*26,vz:Math.cos(r.yaw)*26});let top=0;
    for(let i=0;i<150;i++){g.step(dt,{...idle,y:1,view:r.yaw});top=Math.max(top,c.y)}assert.ok(top>3.5,`${model} at ${r.x.toFixed()},${r.z.toFixed()} only rises ${top.toFixed(1)} m`);
  }
  const yaw=Math.atan2(170,-269);for(let s=0;s<288;s+=2)for(const u of [-4,0,4]){const x=182+Math.sin(yaw)*s+Math.cos(yaw)*u,z=440+Math.cos(yaw)*s-Math.sin(yaw)*u;assert.ok(!world.hit(x,z,1.4,0,2,.2)&&!made.parked.some(c=>Math.hypot(c.x-x,c.z-z)<7),`${x.toFixed()},${z.toFixed()}`)}
});
test("nothing beside the ring road stops a car that runs wide",()=>{
  const ring=made.tracks.filter(t=>t.way.kind==="loop");assert.ok(ring.length);
  assert.deepEqual(made.props.filter(p=>props[p.kind][2]>=99&&ring.some(t=>nearestAlong(t,p).d<t.way.width/2+13)).map(p=>`${p.kind} at ${p.x.toFixed()},${p.z.toFixed()}`),[]);
});
test("the sea floor off a beach is sand, so no green edge shows where the water begins",()=>{
  let seen=0;const lawn=[];
  for(const c of chunks.filter(c=>c.layer==="ground")){
    const p=new Int16Array(c.geometry,0,c.vertices*3),tint=new Uint8Array(c.geometry,c.vertices*6,c.vertices*4);
    for(let i=0;i<c.vertices;i++){const x=p[i*3]/100+c.x,y=p[i*3+1]/100,z=p[i*3+2]/100+c.z;if(y>-.2||x<60||x>320||shore(x,z)>1)continue;seen++;if(tint[i*4+1]>tint[i*4])lawn.push([x,y,z].map(v=>v.toFixed()).join())}
  }
  assert.ok(seen>400,"only "+seen+" corners looked at");assert.equal(lawn.length,0,lawn.length+" of "+seen+" green, such as "+lawn.slice(0,5).join(" "));
});
test("no box of flowers hangs on a cliff, and the pier ends in a rail with room to fly out between",()=>{
  const fall=o=>Math.max(...[[1,0],[0,1]].map(([a,b])=>Math.abs(world.land(o.x+a,o.z+b)-world.land(o.x-a,o.z-b))/2));
  for(const p of made.props)if(p.kind==="flower"&&Math.abs(world.land(p.x,p.z)-p.y)<.3)assert.ok(fall(p)<1.2,`${[p.x,p.z].map(Math.round)} falls ${fall(p).toFixed(1)}`);
  const end=made.spots.pierEnd,far=z=>!!world.hit(282.8,z,.3,end.y,1);for(const z of [-268,-262,-238,-232])assert.ok(far(z),"open at "+z);for(const z of [-254,-250,-246])assert.ok(!far(z),"shut at "+z);
});
test("one press of the climb button beside a jetty puts him on it, with no other key held",()=>{
  for(const [x,z] of [[136,-274.7],[139,-274.7],[142,-274.7],[130,-269.3]]){const town=new Town(made),b=new Bot(town),h=town.game.hero;Object.assign(h,{x,z,y:-1,vx:0,vy:0,vz:0,state:"swim"});b.wait(1);if(h.state!=="swim")continue;
    assert.ok(town.game.ledge()!==undefined,`nothing to climb at ${x},${z}`);b.step({jump:true});b.wait(2);assert.equal(h.state,"foot",`back in the sea at ${x},${z}`);assert.ok(h.y>.3)}
});
