import { clamp, drivers, type Result } from "../circuit.ts";

// Surface water in percent for each lap, from a dry line to standing water.
export const rounds = [
  {
    water: [0, 0, 0, 0, 18, 10], base: 32, pit: 7,
    tip: "A short shower is coming. Can one set of tires last the race?",
  },
  {
    water: [0, 6, 24, 47, 72, 85, 68, 46], base: 38, pit: 8,
    tip: "A storm is moving up the pass. Time your change from slicks to rain tires.",
  },
  {
    water: [58, 38, 14, 4, 0, 19, 51, 88, 96, 60], base: 42, pit: 9,
    tip: "The harbour dries out before a second storm. Watch the crossover laps.",
  },
];
export const compounds = {
  Soft: { color: "#ff666a", min: 0, max: 20, wear: 26, loss: 0 },
  Hard: { color: "#fffdf5", min: 0, max: 20, wear: 12.5, loss: .94 },
  Inter: { color: "#5de4a5", min: 20, max: 65, wear: 21, loss: .5 },
  Wet: { color: "#65c3ff", min: 65, max: 100, wear: 20, loss: .7 },
};
export const paces = {
  Save: { wear: .68, loss: .82 },
  Race: { wear: 1, loss: 0 },
  Push: { wear: 1.4, loss: -.94 },
};

export type Tire = keyof typeof compounds;
export type Pace = keyof typeof paces;
export type Call = { tire: Tire | "Stay out"; pace: Pace };
export type Season = Call[][];
export const tires = Object.keys(compounds) as Tire[];

export function validSeason(save: Season) {
  return Array.isArray(save) && save.length > 0 && save.length <= rounds.length &&
    save.every((calls, i) => Array.isArray(calls) &&
      (i === save.length - 1 ? calls.length <= rounds[i].water.length : calls.length === rounds[i].water.length) &&
      calls.every((call, lap) => call && typeof call.pace === "string" && Object.hasOwn(paces, call.pace) &&
        (call.tire === "Stay out" ? lap > 0 : tires.includes(call.tire))));
}

export function grid() {
  return drivers.map((_, id) => ({
    id, tire: "Hard" as Tire, life: 100, stops: 0, last: 0, best: Infinity,
    total: [3,0,1,2,4,5][id] * .18,
  }));
}
export type Timing = ReturnType<typeof grid>[number];

export function runLap(round: number, lap: number, car: Timing, call: Call) {
  const { water, pit, base } = rounds[round];
  const tire = call.tire === "Stay out" ? car.tire : call.tire;
  const stopped = lap > 0 && call.tire !== "Stay out";
  const life = stopped ? 100 : car.life;
  const { min, max, wear, loss } = compounds[tire];
  const pace = paces[call.pace];
  const mismatch = Math.max(min - water[lap], water[lap] - max, 0);
  const used = wear * pace.wear * (1 + mismatch / 100);
  const remaining = life - used;
  const worn = (1 - life / 100) ** 2 * 3.5 + Math.max(0, -remaining) * .37;
  const time = base + water[lap] * .065 + loss + pace.loss + worn + mismatch * .2 + (stopped ? pit : 0);
  const last = Math.round(time * 1000) / 1000;
  return {
    id: car.id, tire, life: clamp(remaining,0,100), stops: car.stops + Number(stopped),
    last, total: Math.round((car.total + last) * 1000) / 1000, best: Math.min(car.best,last),
  };
}

// Each rival picks a pit window, then adjusts pace to make it to the next stop.
const plans: Record<number, Tire>[][] = [
  [
    { 1: "Hard" }, { 1: "Soft", 4: "Soft" }, { 1: "Hard" },
    { 1: "Soft", 5: "Inter" }, { 1: "Hard", 5: "Soft" },
  ],
  [
    { 1: "Soft", 4: "Inter" }, { 1: "Soft", 4: "Wet" }, { 1: "Hard", 5: "Wet" },
    { 1: "Soft", 3: "Inter", 6: "Wet" }, { 1: "Inter", 5: "Wet" },
  ],
  [
    { 1: "Inter", 4: "Soft", 7: "Wet" }, { 1: "Inter", 3: "Hard", 8: "Wet" },
    { 1: "Inter", 3: "Soft", 7: "Inter" }, { 1: "Wet", 3: "Soft", 7: "Wet" },
    { 1: "Inter", 5: "Hard", 8: "Wet" },
  ],
];

function rival(round: number, lap: number, car: Timing): Call {
  const plan = plans[round][car.id - 1];
  const fresh = plan[lap+1];
  const end = Object.keys(plan).map(Number).find(n => n > lap+1) ?? rounds[round].water.length + 1;
  const budget = (fresh ? 100 : car.life) / (end - lap - 1);
  const wear = compounds[fresh ?? car.tire].wear;
  const attack = (lap + car.id) % (round ? 3 : 2) !== 0 && (car.id <= 2 || lap % 2 === 0);
  const pace = budget < wear ? "Save" : attack && budget >= wear * 1.28 ? "Push" : "Race";
  return { tire: fresh ?? "Stay out", pace };
}

export function simulate(round: number, calls: Call[]) {
  const history = [grid()];
  for (const [lap, call] of calls.entries()) {
    history.push(history[lap].map(car => runLap(round, lap, car, car.id ? rival(round, lap, car) : call)));
  }
  return history;
}

export function ranking(field: Timing[]) {
  return [...field].sort((a,b) => a.total - b.total || a.id - b.id);
}

export function classify(field: Timing[]): Result {
  return { order: ranking(field).map(car => car.id), time: field[0].total, bestLap: field[0].best };
}
