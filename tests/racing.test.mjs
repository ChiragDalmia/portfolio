import assert from "node:assert/strict";
import test from "node:test";
import { buildCircuit, circuits, clamp, clock, drivers, standings } from "../app/explore/circuit.ts";
import { advance, capture, finish, idle, replay, startRace } from "../app/explore/grand-prix/drive.ts";

const courses = circuits.map((_, i) => buildCircuit(i));
const grid = drivers.map((_, id) => id);

test("the racing line and minimap wrap continuously across the start line", () => {
  for (const track of courses) {
    const first = track.map(-1), last = track.map(track.length - 1);
    assert.ok(Math.hypot(first[0] - last[0], first[1] - last[1]) < 1e-6);
    for (const [i, p] of track.samples.entries()) {
      const [x, y] = track.map(i * track.step);
      assert.ok(x >= 19 && x <= 341 && y >= 19 && y <= 201);
      assert.ok(Math.abs(p.bend) * 10 < 1, "the inner barrier must clear the apex");
    }
  }
});

test("a tow recharges boost and braking overrides the throttle", () => {
  const race = startRace(courses[0], [1, 2, 0, 3, 4, 5]);
  const player = race.cars[0];
  player.speed = 20;
  const gas = { ...idle, gas: true };
  advance(race, gas);
  assert.ok(race.drafting);
  const energy = race.energy;
  advance(race, { ...gas, boost: true });
  assert.ok(race.boosting && race.energy < energy);
  const speed = player.speed;
  advance(race, { ...gas, boost: true, brake: true });
  assert.ok(!race.boosting && player.speed < speed);
});

test("replays interpolate recorded positions without changing the race or the film", () => {
  const race = startRace(courses[1]);
  const first = capture(race);
  advance(race, { ...idle, gas: true });
  const second = capture(race), frames = [first, second];
  const middle = replay(frames, .5);
  assert.equal(middle.cars.length, 1);
  assert.equal(middle.cars[0].s, second.cars[0].s / 2);
  assert.deepEqual(replay(frames, 99), second);
  assert.deepEqual(capture(race), second);
});

function run(track, grid) {
  const race = startRace(track, grid);
  const car = race.cars[0];
  while (!car.finish && race.time < 120) {
    const bend = track.sample(car.s + 22).bend;
    const error = car.x + car.side * .15 - clamp(bend * 165, -3, 3);
    advance(race, {
      ...idle, gas: true, boost: Math.abs(bend) < .012 && race.energy > .03,
      left: error > .18, right: error < -.18,
    });
  }
  const result = finish(race);
  assert.ok(result.time > 0 && result.bestLap > 0);
  assert.deepEqual(result.order.toSorted(), [0,1,2,3,4,5]);
  advance(race, idle);
  assert.deepEqual(finish(race), result);
  return result;
}

test("a driver can qualify, overtake and win a full championship", () => {
  const races = courses.map(track => {
    const pole = run(track);
    assert.equal(pole.time, pole.bestLap);
    const race = run(track, pole.order);
    assert.ok(race.time >= 2 * race.bestLap);
    return race;
  });
  assert.equal(standings(races)[0].id, 0);
  assert.ok(run(courses[0], grid.toReversed()).order.indexOf(0) < 5);
});

test("points ties go to best finish, then last race, and times round at minute boundaries", () => {
  const races = [{ order: grid }, { order: [1,0,2,3,4,5] }];
  assert.deepEqual(standings(races).slice(0,2).map(d => [d.id, d.total]), [[1,17],[0,17]]);
  assert.equal(clock(59.9999), "1:00.000");
});
