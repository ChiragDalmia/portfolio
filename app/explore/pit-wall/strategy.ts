import { clamp, drivers, type Result } from "../circuit.ts";

// A lap's water level is reproducible from its round, including in replays.
export const rounds = [
  { water: [0,0,0,0,18,10], base: 32, pit: 7, tip: "Short shower on lap 5" },
  { water: [0,6,24,47,72,85,68,46], base: 38, pit: 8, tip: "Rain moves in on lap 3" },
  { water: [58,38,14,4,0,19,51,88,96,60], base: 42, pit: 9, tip: "A dry window between storms" },
];
export const compounds = {
  Soft: { color: "#ff686f", min: 0, max: 20, wear: 26, loss: 0, warm: .63, label: "Fast · 3 laps" },
  Hard: { color: "#fffdf5", min: 0, max: 20, wear: 12.5, loss: 1.08, warm: .39, label: "Long · 8 laps" },
  Inter: { color: "#5de4a5", min: 20, max: 65, wear: 21, loss: .5, warm: .56, label: "Light rain" },
  Wet: { color: "#65c3ff", min: 65, max: 100, wear: 20, loss: .7, warm: .51, label: "Heavy rain" },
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
export const pitExit = .075;

export function validSeason(save: Season, first = 0) {
  return Array.isArray(save) && save.length > 0 && first+save.length <= rounds.length &&
    save.every((calls, i) => Array.isArray(calls) &&
      (i === save.length - 1 ? calls.length <= rounds[first+i].water.length : calls.length === rounds[first+i].water.length) &&
      calls.every((call, lap) => call && typeof call.pace === "string" && Object.hasOwn(paces, call.pace) &&
        (call.tire === "Stay out" ? lap > 0 : tires.includes(call.tire))));
}

export function weather(water: number) {
  if (water > 65) return "Heavy rain";
  if (water > 20) return "Light rain";
  return water ? "Damp" : "Dry";
}

export function suited(tire: Tire, water: number) {
  const { min, max } = compounds[tire];
  return water >= min && water <= max;
}

export function suggested(water: number[], lap: number): Tire {
  return water[lap]>65 ? "Wet" : water[lap]>20 ? "Inter" :
    water.slice(lap,lap+4).filter(w=>w<=20).length > 3 ? "Hard" : "Soft";
}

const ms = (value: number) => Math.round(value*1000)/1000;

export function grid() {
  return drivers.map((_, id) => ({
    id, tire: "Hard" as Tire, life: 100, heat: .45, stops: 0, last: 0, best: Infinity,
    total: [3,0,1,2,4,5][id] * .2, pitLoss: 0, warmup: 0, traffic: 0, exitTime: 0,
    rejoin: 0, ahead: -1, gap: 0,
  }));
}
export type Timing = ReturnType<typeof grid>[number];

// First compute the lap in free air. The same calculation prices a stop in
// the preview, the race, a rival's plan and the stay-out comparison.
export function runLap(round: number, lap: number, car: Timing, call: Call): Timing {
  const { water, pit, base } = rounds[round];
  const tire = call.tire === "Stay out" ? car.tire : call.tire;
  const fresh = call.tire !== "Stay out";
  const pitLoss = lap && fresh ? pit : 0;
  const life = fresh ? 100 : car.life;
  const { min, max, wear, loss, warm } = compounds[tire];
  const pace = paces[call.pace];
  const mismatch = Math.max(min - water[lap], water[lap] - max, 0);
  const startHeat = fresh ? .38 : car.heat;
  const warmup = ms((1-startHeat) * (1.92-warm) * (1+water[lap]/220));
  const heat = clamp(startHeat + warm * pace.wear - water[lap]*.0017 - mismatch*.002, .15, 1);
  const remaining = life - wear * pace.wear * (1 + mismatch / 85);
  const worn = (1 - life/100)**2 * 4.3 + Math.max(0,-remaining)*.42;
  const paceLoss = pace.loss * (call.pace==="Push" ? startHeat : 1);
  const paceSpread = car.id ? .12 + ((car.id*7+lap*3+round)%5)*.042 : 0;
  const moving = base + water[lap]*.065 + loss + paceLoss + worn + mismatch*.24 + paceSpread;
  const last = ms(moving + warmup + pitLoss);
  return {
    id: car.id, tire, life: clamp(remaining,0,100), heat, stops: car.stops + Number(!!pitLoss),
    last, total: ms(car.total+last), best: Math.min(car.best,last), pitLoss, warmup, traffic: 0,
    exitTime: ms(car.total + pitLoss + moving*pitExit + warmup*.45), rejoin: 0, ahead: -1, gap: 0,
  };
}

// Rivals have different risk tolerances and forecast horizons. Every lap
// they price a fresh set against the tires they have left, before seeing
// the player's call. The nearest car changes their undercut and pace choices.
const styles = [
  { horizon: 3, risk: .78, opening: "Hard" },
  { horizon: 2, risk: .94, opening: "Soft" },
  { horizon: 4, risk: .37, opening: "Hard" },
  { horizon: 2, risk: .67, opening: "Soft" },
  { horizon: 3, risk: .24, opening: "Hard" },
] as const;

function rival(round: number, lap: number, car: Timing, field: Timing[]): Call {
  const { water } = rounds[round];
  const { horizon, risk, opening } = styles[car.id-1];
  const close = field.some(c => car.total > c.total && car.total-c.total < 1.2);
  const end = Math.min(lap+horizon,water.length);
  const candidates: Call["tire"][] = lap ? ["Stay out", ...tires] :
    round === 0 ? [opening] : [suggested(water,0), car.id===5 ? "Inter" : opening];
  function price(start: number, from: Timing, tire: Call["tire"]) {
    let test = from;
    for (let i=start; i<end; i++) test = runLap(round,i,test,{ tire:i===start ? tire : "Stay out",pace:"Race" });
    const bias = tire==="Stay out" ? 0 : 2.4*(1-risk) - (close ? 1.25*risk : 0);
    return test.total + bias;
  }
  let best: Call["tire"] = candidates[0], cost = Infinity;
  for (const tire of candidates) {
    let estimate = price(lap,car,tire);
    if (tire === "Stay out" && lap+1<end) {
      const wait = runLap(round,lap,car,{tire,pace:"Race"});
      for (const next of tires) estimate = Math.min(estimate,price(lap+1,wait,next));
    }
    if (estimate < cost) { best = tire; cost = estimate; }
  }
  const current = best === "Stay out" ? car.tire : best;
  const life = best === "Stay out" ? car.life : 100;
  const change = water.findIndex((w,i)=>i>lap && !suited(current,w));
  const stint = (change===-1 ? water.length : change) - lap;
  const wear = compounds[current].wear;
  const attack = close || (lap + 2*car.id)%4 < risk*3;
  const canPush = life >= wear*(Math.min(stint,4) + .4);
  const pace = attack && canPush ? "Push" : life < wear*stint && life > wear*.68 && risk<.8 ? "Save" : "Race";
  return { tire:best, pace };
}

export function nextLap(round: number, lap: number, field: Timing[], call: Call) {
  const next = field.map(car => runLap(round,lap,car,car.id ? rival(round,lap,car,field) : call));
  const exits = [...next].sort((a,b)=>a.exitTime-b.exitTime || a.id-b.id);
  // Pit exit is a timing line, not the lap result. Coming out in a pack
  // costs time while cold tires warm up and a passing opportunity opens.
  exits.forEach((car,i) => {
    car.rejoin = i+1;
    if (!i) return;
    const ahead = exits[i-1];
    car.ahead = ahead.id;
    car.gap = ms(car.exitTime-ahead.exitTime);
    const closing = (ahead.last-ahead.pitLoss) - (car.last-car.pitLoss);
    const blocked = clamp(1 - car.gap/1.8,0,1);
    car.traffic = ms(blocked * ((car.pitLoss ? .7 : .1) + Math.min(.85,Math.max(0,closing)*.4)));
    car.last = ms(car.last + car.traffic);
    car.total = ms(car.total + car.traffic);
    car.best = Math.min(field[car.id].best,car.last);
  });
  return next;
}

export function simulate(round: number, calls: Call[]) {
  const history = [grid()];
  for (const [lap, call] of calls.entries()) history.push(nextLap(round,lap,history[lap],call));
  return history;
}

// Fork the same field immediately before each stop. Keep weather and pace
// identical until the next stop. Rivals can still respond to changed gaps.
export function stints(round: number, calls: Call[], history = simulate(round,calls)) {
  const stops = calls.flatMap((call,i) => i && call.tire !== "Stay out" ? [i] : []);
  return stops.map((start,i) => {
    const end = stops[i+1] ?? calls.length;
    const exit = history[start+1][0];
    let alternate = history[start], paid = 0;
    for (let lap=start; lap<end; lap++) {
      alternate = nextLap(round,lap,alternate,{ tire:"Stay out", pace:calls[lap].pace });
      if (!paid && alternate[0].total > history[lap+1][0].total) paid = lap+1;
    }
    return { start:start+1, end, exit, paid, gain:ms(alternate[0].total-history[end][0].total) };
  });
}

export function ranking(field: Timing[]) {
  return [...field].sort((a,b) => a.total - b.total || a.id - b.id);
}

export function classify(field: Timing[]): Result {
  return { order: ranking(field).map(car => car.id), time: field[0].total, bestLap: field[0].best };
}
