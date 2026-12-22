import assert from "node:assert/strict";
import test from "node:test";
import { standings } from "../app/explore/circuit.ts";
import { classify, grid, nextLap, rounds, runLap, simulate, stints, validSeason } from "../app/explore/pit-wall/strategy.ts";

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
  for (const [i, calls] of season.entries()) assert.ok(validSeason([calls], i));
  assert.ok(!validSeason([season[1]]));
  for (const save of [null, [], [[],[]], [[null]], [[stay]], [[{ ...race, pace: "Fly" }]],
    [[{ ...race, tire: "Ice" }]], [[...season[0],stay]], [...season,[]]]) {
    assert.ok(!validSeason(save));
  }
});

test("the pit preview matches the exit line on replay, including traffic, before the finish line", () => {
  const calls = season[1];
  const history = simulate(1,calls);
  const before = structuredClone(history[2]);
  const field = nextLap(1,2,history[2],calls[2]);
  assert.deepEqual(history[2],before);
  assert.deepEqual(field,history[3]);
  const exits = [...field].sort((a,b)=>a.exitTime-b.exitTime);
  const car = field[0], ahead = exits[car.rejoin-2];
  assert.equal(exits.indexOf(car)+1,car.rejoin);
  assert.equal(car.ahead,ahead.id);
  assert.equal(car.gap,+(car.exitTime-ahead.exitTime).toFixed(3));
  assert.ok(car.traffic>0 && car.gap<1.8);
  assert.equal(car.last,+(runLap(1,2,before[0],calls[2]).last+car.traffic).toFixed(3));
  assert.ok(car.warmup > history[4][0].warmup);
  assert.ok(field.some(c=>!c.pitLoss) && field.slice(1).some(c=>c.pitLoss));
  const clear = simulate(0,[race,race])[2][0];
  assert.ok(clear.gap>1.8 && clear.traffic===0);
});

test("the stint comparison counts an expensive stop once and tracks the crossover lap", () => {
  const calls = plan(0,{1:"Soft",4:"Soft"},[]);
  const early = stints(0,calls.slice(0,4))[0];
  const full = stints(0,calls)[0];
  assert.ok(early.gain<0 && !early.paid);
  assert.equal(full.paid,5);
  assert.ok(full.gain>0);
  assert.equal(full.gain,+(simulate(0,plan(0,{1:"Soft"},[])).at(-1)[0].total - simulate(0,calls).at(-1)[0].total).toFixed(3));
  assert.deepEqual(stints(1,season[1]).map(s=>[s.start,s.end]),[[3,5],[6,8]]);
  assert.deepEqual(stints(0,season[0]),[]);
});

test("rivals react to gaps and weather without seeing the player's next choice", () => {
  const field = simulate(1,season[1].slice(0,2))[2];
  const pit = nextLap(1,2,field,season[1][2]);
  const out = nextLap(1,2,field,stay);
  const plans = cars => cars.slice(1).map(c=>[c.tire,c.life,c.pitLoss]);
  assert.deepEqual(plans(pit),plans(out));
  assert.ok(pit.some(c=>c.id && c.tire==="Inter"));

  const dry = simulate(0,season[0].slice(0,3))[3];
  const spread = dry.map(c=>({...c,total:c.total+c.id*10}));
  assert.ok(nextLap(0,3,dry,stay)[1].pitLoss);
  assert.equal(nextLap(0,3,spread,stay)[1].pitLoss,0);
});
