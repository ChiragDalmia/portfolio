import assert from "node:assert/strict";
import { test } from "node:test";
import { specs } from "../city/ride.ts";
import { badges, garage, mounts } from "../city/garage.ts";

const reach=d=>{const p=new Int16Array(d.geometry,0,d.vertices*3);let back=9e9;for(let i=2;i<p.length;i+=3)back=Math.min(back,p[i]);return back/d.scale};
test("every ride carries a speed plate on its own tail",()=>{
  for(const name of Object.keys(specs)){
    assert.ok(badges[name],name+" has no plate");
    const [y,z,wide]=badges[name];
    assert.ok(y>.2&&y<2.5&&z<0&&wide>.3,name+" plate is out of place");
    if(garage[name])assert.ok(z>reach(garage[name]())-.05,name+" plate floats behind the bodywork");
  }
});
test("open rides seat a driver and hold a column to steer with",()=>{
  for(const [name,mount] of Object.entries(mounts)){
    const model=garage[name]();
    assert.ok(model.joints.some(j=>j.name==="Helm"||j.name==="Fork"),name+" has nothing to steer with");
    assert.equal(model.joints.reduce((n,j)=>n+j.count,0),model.vertices,name+" leaves corners without a joint");
    assert.ok(mount.hands[1]>mount.feet[1],name+" is upside down");
  }
});
test("everything built here fits a phone",()=>{for(const [name,make] of Object.entries(garage))assert.ok(make().indices/3<3000,name+" is too heavy")});
