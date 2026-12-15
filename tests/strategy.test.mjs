import assert from "node:assert/strict";
import test from "node:test";
import { standings } from "../app/explore/circuit.ts";
import { classify, grid, rounds, runLap, simulate, validSeason } from "../app/explore/pit-wall/strategy.ts";

const race = { tire: "Soft", pace: "Race" };
const stay = { tire: "Stay out", pace: "Race" };

test("the first tire set is free and a later change costs the full pit delay", () => {
  const gridCar = grid()[0];
  const first = runLap(0,0,gridCar,race);
  const refresh = runLap(0,1,first,race);
  const worn = runLap(0,1,first,stay);
  assert.equal(first.stops, 0);
  assert.equal(refresh.stops, 1);
  assert.equal(refresh.last - first.last, rounds[0].pit);
  assert.equal(first.life, refresh.life);
  assert.ok(worn.life < refresh.life && worn.last < refresh.last);
});

test("pushing trades tire life for time and rain reverses the dry tire advantage", () => {
  const car = grid()[0];
  const push = runLap(0,0,car,{ ...race, pace: "Push" });
  const save = runLap(0,0,car,{ ...race, pace: "Save" });
  assert.ok(push.life < save.life && push.last < save.last);
  const wet = { ...race, tire: "Wet" };
  assert.ok(runLap(1,0,car,race).last < runLap(1,0,car,wet).last);
  assert.ok(runLap(1,5,car,race).last > runLap(1,5,car,wet).last);
});

function plan(round, stops, push) {
  return rounds[round].water.map((_,i) => ({
    tire: stops[i+1] ?? "Stay out", pace: push.includes(i+1) ? "Push" : "Race",
  }));
}

const season = [
  plan(0, {1: "Hard"}, [3,4,5,6]),
  plan(1, {1: "Soft", 3: "Inter", 6: "Wet"}, [1,2,4,5,7,8]),
  plan(2, {1: "Inter", 4: "Soft", 7: "Wet"}, [1,2,3,5,6,7,10]),
];

test("a saved strategy reproduces every lap and can win the three-race cup", () => {
  const results = season.map((calls,i) => {
    const history = simulate(i,calls);
    const restored = simulate(i,JSON.parse(JSON.stringify(calls)));
    assert.deepEqual(restored,history);
    assert.equal(history.length, rounds[i].water.length+1);
    for (const field of history) for (const car of field) assert.ok(car.life >= 0 && car.life <= 100);
    return classify(history.at(-1));
  });
  const winner = standings(results)[0];
  assert.deepEqual([winner.id,winner.total], [0,30]);
  const neverPit = plan(2, {1: "Soft"}, []);
  assert.notEqual(classify(simulate(2,neverPit).at(-1)).order[0], 0);
});

test("Pit Wall accepts a partial final race and rejects incomplete or invalid saves", () => {
  assert.ok(validSeason([[]]));
  assert.ok(validSeason([season[0],season[1].slice(0,2)]));
  assert.ok(validSeason(season));
  for (const save of [null, [], [[],[]], [[null]], [[stay]], [[{ ...race, pace: "Fly" }]],
    [[{ ...race, tire: "Ice" }]], [[...season[0],stay]], [...season,[]]]) {
    assert.ok(!validSeason(save));
  }
});
