import assert from "node:assert/strict";
import { test } from "node:test";
import { along,junctions } from "../city/land.ts";
import { plan } from "../city/plan.ts";
import { Game,idle } from "../city/game.ts";
import { body,ride } from "../city/ride.ts";
import { shape } from "../city/shape.ts";
import { World } from "../city/world.ts";

const made=plan(Array.from({length:6},(_,i)=>({id:"w"+i,title:"Work "+i}))),chunks=shape(made),world=new World(made),cell=4,dt=1/60,grid=new Map();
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
test("cars glance off the pier walls and never climb or slip between them",()=>{
  for(const model of ["comet","gold","racer","moto","hatch","bus"])for(const x of [48,66,84,96,112,140,158,190,225])for(const off of [-4,0,4])for(let a=-.7;a<=.71;a+=.14){
    const b=body(model,x,world.floor(x,-250+off,8),-250+off,Math.PI/2+a);b.vx=Math.sin(b.yaw)*45;b.vz=Math.cos(b.yaw)*45;
    const say=`${model} from ${x},${off} at ${a.toFixed(2)}`;
    for(let i=0;i<60*4&&b.x<279;i++){
      ride(b,world,{go:1,steer:0,boost:i%50<25,hop:i%37===0},dt);
      if(b.x<44||b.x>279)break;
      const bay=b.x>150&&b.x<178&&b.z<-258;
      assert.ok(Math.abs(b.z+250)<(b.x<101?12:b.x<244?9:21)&&!bay,`${say} left the deck at ${b.x.toFixed(1)},${b.y.toFixed(1)},${b.z.toFixed(1)}`);
    }
    assert.ok(b.x>x+12||b.x<46,`${say} got no further than ${b.x.toFixed(1)},${b.z.toFixed(1)}`);
  }
});
test("a car on the beach slides along the pier ramp without catching on it",()=>{
  for(const model of ["comet","buggy","moto"])for(const s of [-1,1])for(const x of [58,72,86,91])for(const a of [-.5,0,.5]){
    const z=-250+s*34,b=body(model,x,world.floor(x,z,4),z,(s>0?Math.PI:0)+a);b.vx=Math.sin(b.yaw)*30;b.vz=Math.cos(b.yaw)*30;
    for(let i=0;i<60*3;i++){ride(b,world,{go:1,steer:i>70?.8:0,boost:false,hop:false},dt);if(b.x>46&&b.x<89)assert.ok(Math.abs(b.z+250)>11.4,`${model} from ${x} climbed on at ${b.x.toFixed(1)},${b.y.toFixed(1)},${b.z.toFixed(1)}`)}
    if(b.wet)continue;
    const from={x:b.x,z:b.z};let far=0;for(const [g,t] of [[-1,1],[1,-1],[-1,-1],[1,1]])for(let i=0;i<60;i++){ride(b,world,{go:g,steer:t,boost:false,hop:false},dt);far=Math.max(far,Math.hypot(b.x-from.x,b.z-from.z))}
    assert.ok(far>3,`${model} is stuck at ${b.x.toFixed(1)},${b.z.toFixed(1)}`);
  }
});
test("the first boat can be reached from the sand without a swim",()=>{
  const g=new Game(made),h=g.hero,boat=g.cars.find(c=>c.model==="launch"&&Math.hypot(c.x-h.x,c.z-h.z)<100);
  for(const [x,z] of [[113,-272],[boat.x,-273.2]])for(let i=0;i<60*25&&Math.hypot(x-h.x,z-h.z)>.7;i++){g.step(dt,{...idle,y:1,sprint:true,view:Math.atan2(x-h.x,z-h.z)});assert.equal(h.state,"foot","at "+h.x.toFixed(1)+","+h.z.toFixed(1))}
  for(let i=0;i<60*3&&h.state==="foot";i++)g.step(dt,{...idle,y:i<20?.4:0,view:Math.PI});
  for(let i=0;i<60*4;i++)g.step(dt,{...idle,y:1,view:Math.PI/2});
  assert.ok(boat.x>150,"boat stopped at "+boat.x.toFixed(1)+","+boat.z.toFixed(1));
  assert.equal(g.riding,boat,h.state+" at "+h.x.toFixed(1)+","+h.z.toFixed(1));
});
test("nobody can walk under a deck or a ramp and stay there",()=>{
  const g=new Game(made),h=g.hero,w=g.world,bad=[],turns=[0,1,2,3,4,5,6,7].map(i=>i*Math.PI/4),done=new Set();g.cars=[];
  const push=(x,y,z,view,n)=>{Object.assign(h,{x,y,z,vx:0,vz:0,vy:0,state:"foot",ground:true,stun:0});for(let i=0;i<n;i++){g.tick++;g.foot(dt,{...idle,y:1,view})}return [h.x,h.y,h.z]};
  for(const b of made.blocks)if(b.kind==="deck"||b.kind==="ramp"||b.fill){
    const s=Math.abs(Math.sin(b.yaw)),c=Math.abs(Math.cos(b.yaw)),rx=(b.w*c+b.d*s)/2+3,rz=(b.w*s+b.d*c)/2+3;
    for(let x=Math.ceil((b.x-rx)/2)*2;x<b.x+rx;x+=2)for(let z=Math.ceil((b.z-rz)/2)*2;z<b.z+rz;z+=2){
      const y=w.land(x,z);if(y<-.4||done.has(x+","+z)||w.hit(x,z,.36,y,1.7,.62))continue;done.add(x+","+z);
      for(const view of turns){
        const at=push(x,y,z,view,120);let far=0;
        for(const k of [4,3,5,2,6,1,7,0]){const [ex,,ez]=push(...at,view+turns[k],72);far=Math.max(far,Math.hypot(ex-at[0],ez-at[2]));if(far>=3)break}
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
