import test from "node:test";
import assert from "node:assert/strict";
import { Quality } from "../city/time.ts";

const play=(q,seconds,frame)=>{const seen=[];for(let i=0;i<seconds*60;i++){const [gap,cost]=frame(i,q.level);if(q.observe(gap,cost))seen.push(q.level)}return seen};
test("one stutter does not leave a good machine on the worst picture",()=>{
  const q=new Quality(60);q.level=5;
  const seen=play(q,100,i=>i%40===0?[16.7,12]:[16.7,5]);
  assert.deepEqual(seen,[4,3,2,1,0]);
});
test("a machine at its limit settles instead of flickering",()=>{
  const q=new Quality(60);q.level=3;
  const seen=play(q,600,(i,level)=>level<3?[i%4?16.7:33.4,9]:[16.7,6]);
  assert.ok(seen.length<=10,seen.join(" "));assert.equal(q.fps,60);
});
test("a machine that falls behind steps down within three seconds",()=>{
  const q=new Quality(60);play(q,3,()=>[40,30]);
  assert.ok(q.level>=1,String(q.level));
});
