import { clamp, drivers, type Circuit, type Result } from "../circuit.ts";
import { downforce, mechanicalGrip, racingLine } from "./line.ts";

export const tick = 1 / 120;
export const raceLaps = 2;
export const filmRate = 15;
export type Controls = {
  gas: boolean | number; brake: boolean | number; left: boolean | number; right: boolean | number; boost: boolean; touch?: boolean;
};
export const idle: Controls = { gas: false, brake: false, left: false, right: false, boost: false };

export function startRace(track: Circuit, grid?: number[]) {
  const cars = drivers.map((_, id) => {
    const slot = grid?.indexOf(id) ?? 0;
    return {
      id, s: -slot * 6, x: grid ? (slot % 2 ? 2.4 : -2.4) : 0,
      speed: grid ? 0 : 42, side: 0, finish: 0, lapStart: 0, bestLap: Infinity,
      wheel: 0, throttle: 0, brake: 0, load: 0, roll: 0, slip: 0, pass: 0, hold: 0,
    };
  });
  return {
    track, line: racingLine(track), cars, qualifying: !grid, laps: grid ? raceLaps : 1, time: 0,
    energy: .7, boosting: false, drafting: false, impact: 0, topSpeed: 0, offTime: 0,
    lapTimes: [] as number[],
  };
}
export type Race = ReturnType<typeof startRace>;
export type Car = Race["cars"][number];

type Pose = Pick<Car, "s" | "x" | "side" | "speed" | "wheel" | "throttle" | "brake" | "load" | "roll" | "slip">;
export type Frame = Pick<Race, "time" | "boosting" | "impact" | "qualifying"> & { cars: Pose[] };

export function capture({ time, boosting, impact, qualifying, cars }: Race): Frame {
  return {
    time, boosting, impact, qualifying,
    cars: cars.slice(0, qualifying ? 1 : cars.length).map(
      ({ s, x, side, speed, wheel, throttle, brake, load, roll, slip }) =>
        ({ s, x, side, speed, wheel, throttle, brake, load, roll, slip })
    ),
  };
}

export function replay(frames: Frame[], at: number): Frame {
  const i = clamp(Math.floor(at), 0, frames.length - 1);
  const a = frames[i], b = frames[i+1] ?? a, t = clamp(at-i,0,1);
  const cars = a.cars.map((c,j) => {
    const pose = { ...c };
    for (const key of Object.keys(pose) as (keyof Pose)[]) pose[key] += (b.cars[j][key]-pose[key])*t;
    return pose;
  });
  return { ...a, cars, time: a.time + (b.time-a.time)*t };
}

export function order(race: Race) {
  return [...race.cars].sort((a, b) => {
    if (a.finish || b.finish) return (a.finish || Infinity) - (b.finish || Infinity);
    return b.s - a.s;
  }).map(c => c.id);
}

export type RaceResult = Result & { lapTimes: number[]; topSpeed: number; offTime: number };
export function finish(r: Race): RaceResult {
  const { lapTimes, topSpeed, offTime } = r, player = r.cars[0];
  return { order: order(r), time: player.finish, bestLap: player.bestLap, lapTimes, topSpeed, offTime };
}

export function guide(race: Race) {
  const { s, x, speed, brake, slip } = race.cars[0];
  if (Math.abs(x) > 7.65) return x < 0 ? "Right →" : "← Left";
  // Allow a beat to react. A small overspeed only needs a lift.
  const approach = race.line(s + speed * .42);
  if (brake < .35 && speed > approach.speed + 5 && approach.speed < 66) return "Brake";
  if (slip > .48 && speed > 26 && brake < .1) return "Lift";
  if (race.drafting && speed>22 && !race.boosting && race.energy > .2) return "Slipstream";
  return "";
}

function approach(current: number, target: number, rate: number) {
  return current + clamp(target-current, -rate*tick, rate*tick);
}

// Air resistance is small at launch. Build the tow over the same speed
// range for the player and rivals, reaching full effect at 126 km/h.
const towFactor = (speed: number) => clamp((speed-15)/20,0,1);

// Both input types have a short initial response and more lock on a hold.
// Touch needs time to move a thumb between pedals and a quicker reversal.
function drive(r: Race, input: Controls, p: Car) {
  const turn = Number(input.right) - Number(input.left);
  const release = !turn || turn * p.wheel < 0;
  p.wheel = approach(p.wheel, turn, release ? 9.5 : input.touch ? 4.3 : 5.7);
  p.brake = approach(p.brake, Number(input.brake), input.brake ? (input.touch ? 4.4 : 5.6) : 8);
  p.throttle = approach(p.throttle, input.brake ? 0 : Math.max(Number(input.gas),Number(input.boost)), input.touch ? 6 : 8);
  const off = Math.abs(p.x) > 7.5;
  r.drafting = !r.qualifying && towFactor(p.speed)>0 && !off && r.cars.some(c =>
    !c.finish && c.s > p.s + 4.8 && c.s < p.s + 32 && Math.abs(c.x - p.x) < 2.2
  );
  r.boosting = input.boost && !input.brake && !off && r.energy > 0;
  const charge = .013 + p.brake * .16 + (r.drafting ? .19 : 0);
  r.energy = clamp(r.energy + tick * (r.boosting ? -.25 : input.boost ? 0 : charge), 0, 1);
  if (off) r.offTime += tick;
  move(r,p, input.touch ? .9 : 1, r.boosting ? 17 : r.drafting ? 4*towFactor(p.speed) : 0);
  r.topSpeed = Math.max(r.topSpeed, p.speed);
}

// Use track coordinates, in metres. Steering requests lateral acceleration
// relative to the bend. An assisted car follows the road below the grip limit,
// but excess cornering demand still carries it wide.
function move(r: Race, c: Car, steering: number, extra: number) {
  const { speed, x } = c;
  const { bend } = r.line(c.s);
  const surface = clamp((Math.abs(x)-7.3)/1.2, 0, 1);
  const grip = (mechanicalGrip + downforce * speed**2) * (1 - .42*surface);
  const throttle = c.throttle * (1 - Math.min(1,c.brake*9));
  const drag = 1.65 + .00395 * speed**2 + surface * (6 + 1.15*speed);
  const driveForce = throttle * (21 - .043*speed + extra);
  const brakeForce = c.brake * Math.min(grip * .93, 25 + speed*.18);
  const traction = Math.min(driveForce, grip * (.74 - c.load*.16)) - brakeForce;
  const accel = traction - drag - r.track.sample(c.s).slope * 9.81;
  c.speed = clamp(speed + accel*tick, 0, 81);
  // Forward load builds under braking. Trail braking sharpens turn-in, but a
  // fully loaded front axle has less lateral force left in the friction circle.
  c.load += (clamp(-accel/34,-.66,1) - c.load) * tick * 10;
  const lateralGrip = Math.sqrt(Math.max(0,grip**2 - traction**2)) * (1 + c.load*.07);
  const corner = bend * speed**2 / clamp(1 - x*bend, .84, 1.16);
  const steer = c.wheel * (1 + .16*c.load) * steering;
  const assist = c.id ? 0 : (1-Math.abs(c.wheel)) * (x*1.6 + Math.sign(x)*Math.max(0,Math.abs(x)-5)*6);
  const target = steer * (12.6 - speed*.053) - assist*.1;
  const demand = corner * (c.id ? 1 : .72) + (target - c.side) * 6.5;
  const force = clamp(demand, -lateralGrip, lateralGrip);
  // Scrub speed as the tires saturate. Limit the sideways impulse in the
  // tightest hairpins so that a late brake remains recoverable on a phone.
  const excess = Math.max(0, Math.abs(corner) - grip * (1 - .06*throttle));
  const slip = clamp(excess / grip,0,1);
  // A sliding tire regains purchase much faster when the driver lifts.
  c.slip += (slip - c.slip) * tick * (slip > c.slip ? 11 : 6 - 5.2*throttle);
  c.roll += (force/grip - c.roll) * tick * 9;
  const scrub = excess*.5 + c.slip * (10 + throttle*43) * Math.min(1,speed/30);
  c.speed = Math.max(0, c.speed - tick * Math.min(48,scrub));
  const lateralSpeed = Math.min(11,c.speed*.55);
  const wash = clamp(force-corner,-38,38) - c.side * (1.15 + c.slip*2);
  c.side = clamp(c.side + wash*tick, -lateralSpeed,lateralSpeed);
  c.x += c.side*tick;
  if (Math.abs(c.x) > 9.1) {
    c.x = Math.sign(c.x)*9.1;
    if (Math.abs(c.side) > 2.5) {
      if (!c.id) r.impact = .3;
      c.speed *= .84;
    }
    c.side *= -.22;
  }
  c.s += c.speed*tick / clamp(1 - c.x*bend,.85,1.15);
}

function rival(r: Race, c: Car) {
  const seed = (c.id + 4 - r.track.index) % 5;
  const skill = 1 - seed*.029 + r.track.index*.009;
  const { speed, s, x } = c;
  const look = r.line(s + 7 + speed*.26);
  let lane = look.lane * (.86 - seed*.06);
  let pace = Math.min(64, r.line(s + 3 + speed*.11).speed) * skill;
  let tow = 0;
  if (!r.qualifying) {
    let front: Car | undefined, gap = 36;
    for (const other of r.cars) {
      const d = other.s - s;
      if (!other.finish && d > 0 && d < gap && Math.abs(other.x-x) < 2.65) {
        front = other;
        gap = d;
      }
    }
    c.hold = Math.max(0, c.hold-tick);
    if (front) {
      tow = gap > 6 ? 3*towFactor(speed) : 0;
      const closing = Math.max(0,speed-front.speed);
      if (gap < 14 + closing*.45 && !c.hold && (closing > .6 || gap < 8 || tow && speed > 25)) {
        // Commit to a clear side of the car ahead. Check the blind spot too.
        const direction = Math.abs(x-front.x) > .5 ? Math.sign(x-front.x) : front.x > 0 ? -1 : 1;
        for (const sign of [direction, -direction]) {
          const option = front.x + sign * 3.6;
          if (Math.abs(option)>6 || r.cars.some(o => o!==c && Math.abs(o.s-s)<9 && Math.abs(option-o.x)<2.6)) continue;
          c.pass = option;
          c.hold = .95 + .1 * seed;
          break;
        }
      }
      if (gap < 6.5 + closing*.42) pace = Math.min(pace, Math.max(3,front.speed-1.5));
      else if (tow) pace += 1.8;
    }
    if (c.hold) lane = c.pass;
    for (const other of r.cars) {
      if (c === other || Math.abs(other.s-s)>5.5 || other.finish) continue;
      const side = x > other.x ? 1 : -1;
      if ((lane-other.x)*side < 2.65) lane = clamp(other.x + side*2.8,-6.5,6.5);
    }
  }
  const error = lane - x - .13*c.side;
  c.wheel = approach(c.wheel, clamp(error*.36,-.86,.86), 5);
  c.throttle = approach(c.throttle,clamp((pace-speed)*.7,0,skill),6);
  c.brake = approach(c.brake,clamp((speed-pace)*.29,0,.92),7);
  move(r,c,1,tow);
}

function contact(r: Race, a: Car, b: Car) {
  const gap = Math.abs(a.s-b.s), side = Math.abs(a.x-b.x);
  if (gap >= 4.8 || side >= 2.28 || a.finish || b.finish) return;
  const rear = a.s <= b.s ? a : b, front = rear === a ? b : a;
  if (4.8-gap < 2.28-side) {
    rear.s = front.s - 4.8;
    rear.speed = Math.min(rear.speed, Math.max(rear.id ? 2.8 : 0, front.speed*.94));
  } else {
    const push = Math.sign(a.x-b.x || 1)*(2.29-side)*.5;
    a.x = clamp(a.x+push,-9.1,9.1);
    b.x = clamp(b.x-push,-9.1,9.1);
    a.side += push*3;
    b.side -= push*3;
  }
  if (!a.id && !r.impact) r.impact = .22;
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
    const last = c.s;
    if (c.id) rival(r, c);
    else drive(r, input, c);
    const n = Math.floor(c.s / r.track.length);
    if (n > 0 && Math.floor(last / r.track.length) < n) {
      const time = r.time - tick * (c.s - n * r.track.length) / (c.s - last);
      c.bestLap = Math.min(c.bestLap, time - c.lapStart);
      if (!c.id) r.lapTimes.push(time-c.lapStart);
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
