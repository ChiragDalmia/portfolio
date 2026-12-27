import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {test} from "node:test";
import {carList,grid,kinds,readCar,readHead} from "../city/cars.ts";
import {mounts} from "../city/garage.ts";
import {specs} from "../city/ride.ts";

const shed="city/art/cars/",drawn=readdirSync(shed).filter(n=>n.endsWith(".near.bin")).map(n=>n.slice(0,-9));
const file=(name,how)=>new Uint8Array(readFileSync(shed+name+"."+how+".bin")),make=f=>{const job=readCar(f);for(;;){const r=job.next();if(r.done)return r.value}};
const most={near:46000,mid:10500,far:1700};
for(const name of drawn)test(name+" is whole in all three degrees of detail",()=>{
  let size;
  for(const how of ["near","mid","far"]){
    const m=make(file(name,how)),corners=m.place.length/4,tris=m.index.length/3;
    assert.equal(m.name,name);assert.ok(tris<most[how],`${how}: ${tris} triangles`);assert.ok(m.index.every(i=>i<corners),how);assert.ok(m.solid<=m.index.length&&m.solid%3===0);
    for(let i=0;i<corners;i++){const w=m.place[i*4+3];assert.ok(w%32<m.joints.length&&w>>5<kinds.length,how+" has a corner of nothing")}
    // A ray that missed the body once came out as a spike a car long. Every corner stays inside the box.
    const [low,high]=m.box;assert.ok(high.every((v,k)=>Number.isFinite(v)&&v<[5,4.4,8][k]*1.0001)&&low[1]>-.65&&low[2]>-6&&low[0]>-5,how+" sticks out: "+m.box);
    for(let i=0;i<corners;i++)for(let k=0;k<3;k++){const v=m.place[i*4+k]/grid;assert.ok(v>=-8&&v<=8)}
    size??=high;for(let k=0;k<3;k++)assert.ok(Math.abs(high[k]-size[k])<.2,`${how} is another size: ${high} and ${size}`);
  }
});
test("from far off a door mirror is part of the car, not a flake beside it",()=>{
  for(const name of drawn){
    const m=make(file(name,"far")),n=m.place.length/4,at=i=>[0,1,2].map(k=>m.place[i*4+k]/grid+(m.place[i*4+3]%32?m.joints[m.place[i*4+3]%32][2][k]:0)),all=Array.from({length:n},(_,i)=>at(i)),up=[],one=new Map(),top=a=>{while(up[a]!==a)a=up[a]=up[up[a]];return a};
    const id=all.map(p=>{const k=p.map(v=>Math.round(v*400)).join();if(!one.has(k)){one.set(k,up.length);up.push(up.length)}return one.get(k)});for(let i=0;i<m.solid;i+=3)for(const k of [1,2])up[top(id[m.index[i+k]])]=top(id[m.index[i]]);
    const parts=new Map();all.forEach((p,i)=>{const t=top(id[i]);if(!parts.has(t))parts.set(t,[]);parts.get(t).push(p)});
    for(const [t,l] of parts){
      const low=[0,1,2].map(k=>Math.min(...l.map(p=>p[k]))),high=[0,1,2].map(k=>Math.max(...l.map(p=>p[k])));if(l.length!==24||high[0]<.95||low[0]<.6||low[1]<.8||high[0]-low[0]>.45||high[1]-low[1]>.5||high[2]-low[2]>.25)continue;
      let gap=9;for(let i=0;i<m.solid;i+=3){if(top(id[m.index[i]])===t)continue;const [a,b,c]=[0,1,2].map(k=>all[m.index[i+k]]);for(let u=0;u<=8;u++)for(let v=0;u+v<=8;v++)gap=Math.min(gap,Math.hypot(...[0,1,2].map(k=>{const q=(a[k]*u+b[k]*v+c[k]*(8-u-v))/8;return Math.max(low[k]-q,0,q-high[k])})))}
      assert.ok(gap<.02,name+" has a piece "+gap.toFixed(2)+" m off its side");
    }
  }
});
test("whoever drives has a place to sit",()=>{
  for(const [name,m] of Object.entries(mounts)){assert.ok(specs[name],name);assert.ok(m.hands[1]>m.feet[1],name+" is upside down")}
  for(const name of drawn.filter(n=>mounts[n])){const {joints}=make(file(name,"mid")),helm=joints.find(j=>j[0]==="Steer"||j[0]==="Fork");assert.ok(helm,name+" has nothing to steer with")}
});
test("vehicles travel together and come apart again",()=>{
  const a=file("coupe","far"),l=Buffer.alloc(4);l.writeUInt32LE(a.length);const out=[...carList(new Uint8Array(Buffer.concat([l,a,l,a])))];
  assert.equal(out.length,2);assert.deepEqual(out[1],a);assert.equal(readHead(a)[0].name,"coupe");
  assert.throws(()=>make(a.slice(0,-1)),/Unreadable/);
});
test("handlebars have both their halves on the part that steers",()=>{
  for(const name of ["moto","bmx","jetski"])for(const how of ["near","mid"]){const m=make(file(name,how)),fork=m.joints.findIndex(j=>j[0]==="Fork");let low=0,high=0;for(let i=0;i<m.place.length/4;i++)if(m.place[i*4+3]%32===fork){low=Math.min(low,m.place[i*4]);high=Math.max(high,m.place[i*4])}assert.ok(high/grid>.25&&-low>high*.9,`${name} ${how}: ${low} to ${high}`)}
});
// The dark of a seam once ran out over whole doors and roofs, because a big triangle spreads what each of its corners knows.
test("no smudge runs over the paint of a smooth body",()=>{
  for(const name of ["comet","gold","coupe","sedan","hatch","van"])for(const how of ["near","mid"]){
    const m=make(file(name,how)),p=v=>[0,1,2].map(k=>m.place[v*4+k]/grid);let all=0,dark=0;
    for(let i=0;i<m.index.length;i+=3){
      const t=[0,1,2].map(k=>m.index[i+k]);if(m.place[t[0]*4+3]>>5)continue;const [a,b,c]=t.map(p),u=b.map((v,k)=>v-a[k]),w=c.map((v,k)=>v-a[k]),size=Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])/2;
      if(size<.004)continue;const light=t.map(v=>(m.ink[v*4+3]/255)**2);all+=size;if(Math.max(...light)-Math.min(...light)>.3)dark+=size;
    }
    assert.ok(dark<all*.08,`${name} ${how}: ${(dark/all*100).toFixed(1)}% of the paint`);
  }
});
// A star of crooked light once stood under the back window of the hatch, and a zigzag along the boot of the others, wherever a rounded lip had been thinned away beside a big panel.
test("the light lies as flat on a big panel as the panel is",()=>{
  const way=(m,v)=>{let x=m.slope[v*2]/2047,y=m.slope[v*2+1]/2047;const z=1-Math.abs(x)-Math.abs(y);if(z<0)[x,y]=[(1-Math.abs(y))*(x<0?-1:1),(1-Math.abs(x))*(y<0?-1:1)];const l=Math.hypot(x,y,z);return [x/l,y/l,z/l]};
  for(const name of ["hatch","sedan","coupe","taxi","wagon","pickup","van","comet","gold","convertible"]){
    const m=make(file(name,"mid")),p=v=>[0,1,2].map(k=>m.place[v*4+k]/grid);let all=0,bent=0;
    for(let i=0;i<m.index.length;i+=3){
      const t=[0,1,2].map(k=>m.index[i+k]);if(m.place[t[0]*4+3]>>5)continue;const [a,b,c]=t.map(p),u=b.map((v,k)=>v-a[k]),w=c.map((v,k)=>v-a[k]),n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...n);
      if(l<.004)continue;all+=l;if(t.some(v=>{const q=way(m,v);return (q[0]*n[0]+q[1]*n[1]+q[2]*n[2])/l<Math.cos(.35)}))bent+=l;
    }
    assert.ok(bent<all*.055,`${name}: ${(bent/all*100).toFixed(1)}% of the paint`);
  }
});
