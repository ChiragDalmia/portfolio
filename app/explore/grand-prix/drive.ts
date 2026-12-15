import { clamp, drivers, type Circuit, type Result } from "../circuit.ts";

export const tick = 1 / 60;
export const raceLaps = 2;
export type Controls = { gas: boolean; brake: boolean; left: boolean; right: boolean; boost: boolean };
export const idle: Controls = { gas: false, brake: false, left: false, right: false, boost: false };

export function startRace(track: Circuit, grid?: number[]) {
  const cars = drivers.map((_, id) => {
    const slot = grid?.indexOf(id) ?? 0;
    return {
      id, s: -slot * 6, x: grid ? (slot % 2 ? 2.4 : -2.4) : 0,
      speed: grid ? 0 : 42, side: 0, finish: 0, lapStart: 0, bestLap: Infinity,
    };
  });
  return {
    track, cars, qualifying: !grid, laps: grid ? raceLaps : 1, time: 0,
    energy: .7, boosting: false, drafting: false, impact: 0, steer: 0, braking: false,
  };
}
export type Race = ReturnType<typeof startRace>;
export type Car = Race["cars"][number];

// Store only the poses the camera needs. The same renderer can follow a live
// race or interpolate between recorded frames without rerunning the physics.
export type Frame = Pick<Race, "time" | "braking" | "boosting" | "steer" | "impact"> & {
  cars: Pick<Car, "s" | "x" | "side" | "speed">[];
};

export function capture(r: Race): Frame {
  const { time, braking, boosting, steer, impact } = r;
  const cars = (r.qualifying ? r.cars.slice(0,1) : r.cars).map(({ s, x, side, speed }) => ({ s, x, side, speed }));
  return { time, braking, boosting, steer, impact, cars };
}

export function replay(frames: Frame[], at: number): Frame {
  const i = clamp(Math.floor(at), 0, frames.length - 1);
  const a = frames[i], b = frames[i+1] ?? a, t = clamp(at-i,0,1);
  const cars = a.cars.map((c,j) => ({
    ...c, s: c.s+(b.cars[j].s-c.s)*t, x: c.x+(b.cars[j].x-c.x)*t,
  }));
  return { ...a, cars, time: a.time + (b.time-a.time)*t };
}

export function order(race: Race) {
  return [...race.cars].sort((a, b) => a.finish && b.finish ? a.finish - b.finish : b.s - a.s).map(c => c.id);
}

export function finish(race: Race): Result {
  const player = race.cars[0];
  return { order: order(race), time: player.finish, bestLap: player.bestLap };
}

function limit(bend: number) {
  return Math.sqrt(42 / Math.max(.007, Math.abs(bend)));
}

export function guide(race: Race) {
  const { s, x, speed } = race.cars[0];
  const ahead = race.track.sample(s + Math.max(24, speed * .72)).bend;
  if (Math.abs(x) > 7.4) return x < 0 ? "Off track · steer right" : "Off track · steer left";
  if (speed > limit(ahead) + 2) return ahead < 0 ? "Brake · left" : "Brake · right";
  if (race.boosting) return "Boost";
  if (race.drafting) return "Slipstream";
  if (Math.abs(ahead) > .013) return ahead < 0 ? "Turn left" : "Turn right";
  return "";
}

function drive(r: Race, input: Controls, p: Car) {
  const { bend, slope } = r.track.sample(p.s);
  const off = Math.abs(p.x) > 7.4;
  r.drafting = !r.qualifying && !off && r.cars.some(c =>
    c.s > p.s + 4 && c.s < p.s + 30 && Math.abs(c.x - p.x) < 2.1
  );
  r.braking = input.brake;
  r.boosting = input.boost && input.gas && !input.brake && !off && r.energy > 0;
  const charge = (input.brake ? .14 : .016) + (r.drafting ? .21 : 0);
  r.energy = clamp(r.energy + tick * (r.boosting ? -.27 : input.boost ? 0 : charge), 0, 1);
  const throttle = input.brake ? -32 : input.gas ? 18 - .19 * p.speed : -6;
  const drag = Math.max(0, p.speed - limit(bend)) * .83;
  const power = r.boosting ? 22 : r.drafting ? 6 : 0;
  const top = r.boosting ? 81 : r.drafting ? 69 : 63;
  const slowing = Math.max(0, p.speed - top) * 3.2;
  const rough = off ? 13 + Math.max(p.speed - 22, 0) * 1.5 : 0;
  p.speed = clamp(p.speed + (throttle + power - slowing - rough - drag - 12*slope) * tick, 0, 82);

  // Track-relative steering keeps the car pointing down the road. Excess
  // speed pushes it to the outside. A timed turn keeps the inside line.
  const steer = Number(input.right) - Number(input.left);
  r.steer += (steer - r.steer) * tick * 10;
  const drift = clamp(bend * p.speed ** 2 * .105, -13, 13);
  const centering = steer ? 0 : p.x * .82;
  const lateral = (r.steer * 13 - drift - centering) * Math.min(1, p.speed / 10);
  p.side += (lateral - p.side) * tick * (off ? 5 : 8);
}

function rival(r: Race, c: Car) {
  const look = r.track.sample(c.s + 12 + .48 * c.speed);
  // Each venue has a different specialist. A fast follower can slingshot
  // past in the tow, but must pick a free lane before reaching the car ahead.
  const seed = (c.id - 1 - r.track.index + drivers.length - 1) % (drivers.length - 1);
  const skill = 1.039 - .033 * seed + r.track.index * .013;
  const target = Math.min(63, limit(look.bend) * 1.09) * skill;
  const offset = Math.sin(c.s * .025 + c.id * 5) * 1.25;
  let lane = clamp(look.bend * 120 + offset, -4, 4);
  let pace = target + 1.3 * Math.cos(r.time + c.id * 3);
  if (!r.qualifying) {
    const ahead = r.cars.find(other => other.s > c.s && other.s - c.s < 18 && Math.abs(other.x - lane) < 2.5);
    if (ahead) {
      pace += 3;
      lane = clamp(ahead.x + (ahead.x > 0 ? -3.6 : 3.6), -6.3, 6.3);
      if (ahead.s - c.s < 7 && Math.abs(ahead.x - c.x) < 2.2) pace = Math.min(pace, ahead.speed - 2);
    }
  }
  c.side = clamp((lane - c.x) * 2.8, -7, 7) * Math.min(1, c.speed / 15);
  c.speed = Math.max(0, c.speed + clamp((pace - c.speed) * 2, -24, 17 * skill) * tick);
}

function contact(r: Race, a: Car, b: Car) {
  const gap = Math.abs(a.s - b.s);
  if (gap >= 4.4 || Math.abs(a.x - b.x) >= 2.1 || a.finish || b.finish) return;
  const rear = a.s <= b.s ? a : b, front = rear === a ? b : a;
  if (gap >= 3.5) {
    rear.speed = Math.min(rear.speed, front.speed * .93);
  } else {
    const push = (a.x < b.x ? -1 : 1) * (2.12 - Math.abs(a.x-b.x)) * .5;
    a.x += push;
    b.x -= push;
  }
  if (!a.id && !r.impact) {
    r.impact = .36;
    a.speed *= .93;
  }
}

export function advance(r: Race, input: Controls) {
  if (r.cars[0].finish) return;
  r.time += tick;
  r.impact = Math.max(0, r.impact - tick);
  for (const c of r.cars) {
    if (c.finish) {
      c.speed = Math.max(0, c.speed - tick * 7);
      c.s += c.speed * tick;
      continue;
    }
    if (c.id) rival(r, c);
    else drive(r, input, c);
    c.x += c.side * tick;
    if (Math.abs(c.x) > 9.1) {
      c.x = Math.sign(c.x) * 9.1;
      if (Math.abs(c.side) > 3 && !c.id) {
        r.impact = .3;
        c.speed *= .78;
      }
      c.side *= -.35;
    }
    const last = c.s;
    const road = r.track.sample(c.s);
    c.s += c.speed * tick / clamp(1 - c.x * road.bend, .85, 1.15);
    const n = Math.floor(c.s / r.track.length);
    if (n > 0 && Math.floor(last / r.track.length) < n) {
      const time = r.time - tick * (c.s - n * r.track.length) / (c.s - last);
      c.bestLap = Math.min(c.bestLap, time - c.lapStart);
      c.lapStart = time;
      if (n === r.laps) c.finish = time;
    }
  }
  if (!r.qualifying) {
    for (let i = 0; i < r.cars.length; i++) {
      for (let j = i + 1; j < r.cars.length; j++) contact(r, r.cars[i], r.cars[j]);
    }
  }
}
