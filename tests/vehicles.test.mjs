import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {test} from "node:test";
import {carList,grid,kinds,readCar,readHead} from "../city/cars.ts";
import {badges,mounts} from "../city/garage.ts";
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
test("every ride has a place for its speed plate, and whoever drives has a place to sit",()=>{
  for(const name of Object.keys(specs)){const [y,z,wide]=badges[name]??[];assert.ok(y>.2&&y<2.5&&z<0&&wide>=.2,name+" plate is out of place")}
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
