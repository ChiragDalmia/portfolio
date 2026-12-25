// The harness, shown on a very short reel. A real mission's test looks like this without the reel.
import test from "node:test";
import assert from "node:assert/strict";
import { open,through } from "./run.mjs";

const reel={script:{"a-one":["khan","Drive."],"a-two":["max","I am {name}."]},sets:{},missions:[{
  id:"drive",title:"Drive",hour:20,pay:50,at:[93,-352,0],steps:[
    {film:[{from:()=>[90,3,-340,93,1,-352],say:["a-one","a-two"]}],end:s=>s.place(96,-352,0)},
    {mark:[96,-352,0],todo:"Get in",begin:s=>s.car("prop","coupe",96,-346,0),tick:(s,g)=>g.hero.ride==="prop"},
    {todo:"Wait",lost:["Cut!","Too slow."],tick:s=>s.time>2&&(s.takes===1?"fail":true)}]}]};
// Written the way a mission's test is: get in, lose the first take, get in again.
const play=({b,film,retry})=>{film();b.board("prop",{seconds:20});b.wait(2.3);retry();b.board("prop",{seconds:20});b.wait(2.3)};

test("a mission is played through, with one more take on the way",()=>{
  const r=through("drive",play,{seconds:60,reel});assert.equal(r.retries,1);assert.ok(r.time<30,"took "+r.time);assert.equal(r.town.game.cash,50);
});
test("a film can be sat through, and says all of its lines",()=>{
  assert.deepEqual(through("drive",play,{seconds:60,reel,films:"watch"}).lines,["a-one","a-two"]);
});
test("a mission that is not won, or runs over its time, fails the test",()=>{
  assert.throws(()=>through("drive",({film})=>film(),{reel}),/not finished/);
  assert.throws(()=>through("drive",play,{seconds:2,reel}),/took more than 2 s/);
});
test("a take can be opened on its own, as after a reload",()=>{
  const {story,game}=open("drive",{reel,take:1});assert.equal(story.step,1);assert.equal(story.film,undefined);assert.ok(Math.abs(game.hero.x-96)<1);
});
