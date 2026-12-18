import assert from "node:assert/strict";
import test from "node:test";
import { act, cleared, inZone, start, tick } from "../app/explore/tour/play.ts";

function seconds(s, duration, rate=60) {
  for (let i=0;i<Math.round(duration*rate);i++) tick(s,1/rate);
}

test("the 510 fires one entry on the drawn polygon and keeps the captured position", () => {
  assert.equal(inZone(.2,.5),false);
  assert.equal(inZone(.92,.5),true);
  assert.equal(inZone(.92,1.2),false);
  const s=start(0);
  act(s,.83); tick(s,.02);
  assert.equal(cleared(s),false);
  act(s,.9); tick(s,.02);
  assert.equal(cleared(s),true);
  act(s,.2); seconds(s,1);
  assert.equal(s.value,.9);
  assert.equal(s.step,1);
  const auto=start(0);
  act(auto,"activate"); seconds(auto,3);
  assert.ok(cleared(auto) && inZone(auto.value,.5));
});

test("picking up a photo can be cancelled, and a drop carries its location into delivery", () => {
  const s=start(1);
  act(s,"activate");
  act(s,"return");
  assert.equal(s.step,0);
  act(s,"activate");
  s.drag={x:416,y:271};
  act(s,"activate");
  assert.deepEqual(s.release,{x:416,y:271});
  seconds(s,.5);
  assert.ok(s.value>0 && s.value<1 && !cleared(s));
  seconds(s,.7);
  assert.ok(cleared(s));
});

test("a missed light waits, and the sled can finish on both fast and slow displays", () => {
  for (const rate of [24,60,120]) {
    const s=start(2);
    act(s,"lift"); seconds(s,11,rate);
    assert.equal(s.step,1);
    assert.equal(s.travel,2);
    act(s,"drop"); seconds(s,5,rate);
    assert.equal(s.step,2);
    act(s,"lift"); seconds(s,1,rate);
    assert.ok(cleared(s));
  }
});

test("reduced motion completes all chapters with untimed actions and no world drift", () => {
  for (let chapter=0;chapter<4;chapter++) {
    const s=start(chapter,true);
    const moves=[
      ["activate"],
      ["activate","activate"],
      ["lift","drop","lift"],
      [1,1,"activate","generic","specific"],
    ][chapter];
    for (const move of moves) {
      act(s,move);
      seconds(s,3);
      if (move==="generic") {
        assert.ok(s.wrong);
        assert.equal(s.step,4);
      }
    }
    assert.equal(s.time,0);
    assert.ok(cleared(s));
  }
});
