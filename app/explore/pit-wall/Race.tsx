import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { drivers, type Circuit } from "../circuit";
import { rumble } from "../pad";
import { rules as simulator, type Revision } from "../rules";
import { chime } from "../sound";
import { cue } from "../stage/cue";
import { Hold, type Drag } from "../stage/Theatre";
import { compounds, paces, ranking, rounds, suggested, suited, tires, weather, type Call, type Pace, type Timing, type Tire } from "./strategy";
import type { Phase, Running } from "./table";
import TimingSheet, { deltaText } from "./Timing";
import type { Wall } from "./wall";

const modes = Object.keys(paces) as Pace[];
const behind = (car: Timing) => car.ahead < 0 ? "clear track" : `${car.gap.toFixed(1)}s behind ${drivers[car.ahead].name}${car.gap < 1.8 ? ", in traffic" : ""}`;

export default function Race({ wall, track, calls, rules, replay, sound, commit, done }: {
  wall: Wall; track: Circuit; calls: Call[]; rules: Revision; replay: boolean; sound: AudioContext | null; commit: (call: Call) => void; done: () => void;
}) {
  const { simulate, stints, nextLap } = simulator(rules), { index } = track, { water, base } = rounds[index];
  const [cursor, seek] = useState(0), [decision, decide] = useState<Call>(), [queue, line] = useState<Call["tire"]>();
  const [moving, roll] = useState(!replay || !wall.stage.reduced), [timing, sheet] = useState(false);
  const [pace, shift] = useState<Pace>(calls.at(-1)?.pace ?? "Race"), [aimed, aim] = useState<{ lap: number; tire: Tire }>();
  const [live, tell] = useState<{ place: number; phase: Phase }>({ place: 4, phase: "racing" });
  const heard = useRef(live), from = useRef(0);
  const count = replay ? cursor : calls.length, atEnd = count === water.length, lap = Math.min(count, water.length-1), fresh = count === 0;
  const history = useMemo(() => simulate(index, calls), [index, calls, simulate]);
  const field = history[count], player = field[0], order = useMemo(() => ranking(field), [field]), place = order.indexOf(player)+1;
  const stops = useMemo(() => stints(index, calls.slice(0, count), history), [index, calls, count, history, stints]);
  const choice = aimed?.lap === count ? aimed.tire : suggested(water, count);
  const boxes = useMemo(() => Object.fromEntries(tires.map(tire => [tire, nextLap(index, lap, field, { tire, pace })])) as Record<Tire, Timing[]>, [index, lap, field, pace, nextLap]);
  const stay = useMemo(() => nextLap(index, lap, field, { tire: "Stay out", pace }), [index, lap, field, pace, nextLap]);
  const next = useMemo(() => replay ? history[count+1] : decision && nextLap(index, lap, field, decision), [replay, history, count, decision, index, lap, field, nextLap]);
  const bad = !fresh && (!suited(player.tire, water[lap]) || !stay[0].life), waiting = !replay && !decision, tempo = (decision ?? calls[count])?.pace;
  const close = !replay && !!decision && !wall.stage.reduced && (live.phase === "pit" || live.phase === "service");

  const finish = useEffectEvent(() => {
    if (replay) {
      seek(count+1);
      if (count+1 === calls.length || wall.stage.reduced) roll(false);
      return;
    }
    if (!decision) return;
    const last = count+1 === water.length;
    chime(sound, last ? [523, 659, 784, 1047] : [659, 880]);
    cue(last ? "chequered-flag" : "lap-bell", "brass", last ? 1 : .5);
    if (last) rumble(.2, .7, 320, true);
    commit(decision);
    decide(undefined);
    tell({ place, phase: "racing" });
  });
  const split = useEffectEvent((place: number, phase: Phase, running: Running[]) => {
    wall.rank(running, next!.map((car, id) => car.pitLoss && !running.find(r => r.id === id)!.pit && wall.t < wall.table.runners[id].exit ? field[id] : car), true);
    const was = heard.current;
    if (was.place === place && was.phase === phase) return;
    heard.current = { place, phase };
    if (phase === "service" && was.phase !== phase) { cue("wheel-gun", "steel", .9); if (!replay) rumble(.5, .3, 180, true); }
    if (phase === "exit" && was.phase !== phase) { chime(sound, [554, 740]); cue("car-drop", "rubber", .8); }
    else if (place !== was.place) { chime(sound, place < was.place ? [659, 988] : [392, 294]); cue(place < was.place ? "place-gained" : "place-lost", "enamel", .5, -.7); }
    tell({ place, phase });
  });
  useEffect(() => { wall.onLap = finish; wall.onSplit = split; wall.base = base; wall.length = replay ? 2.4 : 4.6; }, [wall, base, replay]);
  useEffect(() => { wall.moving = moving && !timing; }, [wall, moving, timing]);
  useEffect(() => {
    wall.grid(field, !!count);
    wall.rank(order.map(({ id, total }) => ({ id, gap: total-order[0].total, pit: false })), field, false);
    wall.forecast(water, lap);
  }, [wall, field, order, count, water, lap]);
  useEffect(() => { wall.run(field, next ?? (fresh ? field : stay), !!next); }, [wall, field, next, stay, fresh]);
  useEffect(() => { wall.shift(pace); }, [wall, pace]);
  useEffect(() => { wall.queued = queue; wall.stage.dirty = true; }, [wall, queue]);
  useEffect(() => { wall.table.promise(waiting && !fresh ? boxes[choice][0].rejoin : undefined); wall.stage.dirty = true; }, [wall, waiting, fresh, boxes, choice]);
  useEffect(() => {
    wall.idle = 0;
    wall.tempt = !waiting ? undefined : fresh || bad ? suggested(water, count) : count === 1 ? "board" : undefined;
  }, [wall, waiting, fresh, bad, water, count]);
  useEffect(() => {
    const car = next?.[0], stopped = !!car?.pitLoss, moved = !waiting && (moving || !!decision);
    const ahead = order[place-2];
    wall.write({
      place: moved ? live.place : place, lap: lap+1, laps: water.length,
      note: atEnd ? "CHEQUERED FLAG" : moved && live.phase === "service" ? "FITTING "+car!.tire.toUpperCase() : moved && live.phase === "exit" ? "REJOINED P"+car!.rejoin :
        !moved && fresh ? "PICK A TIRE" : moved ? tempo?.toUpperCase()+" PACE" : ahead ? "+"+(player.total-ahead.total).toFixed(1)+"S TO "+drivers[ahead.id].name.toUpperCase() : "LEADING THE RACE",
      tire: stopped && live.phase !== "racing" && live.phase !== "pit" ? car!.tire : player.tire, life: stopped && (live.phase === "exit" || live.phase === "warming") ? 100 : player.life,
      after: (next ?? stay)[0].life, box: waiting && bad, grid: fresh && !moved,
    });
  }, [wall, next, waiting, moving, decision, order, place, live, lap, water, atEnd, fresh, player, stay, bad, tempo]);
  useEffect(() => {
    if (!queue || decision || replay || !count) return;
    const frame = requestAnimationFrame(() => run(queue));
    return () => cancelAnimationFrame(frame);
  });

  function run(tire: Call["tire"]) {
    line(undefined);
    roll(true);
    heard.current = { place, phase: "racing" };
    tell(heard.current);
    decide({ tire, pace });
    chime(sound, [440]);
    rumble(.2, .5, 70, true);
    if (tire === "Stay out") { wall.swing(); cue("pit-board", "wood", .7, -.8); }
    else { wall.fit(tire, fresh); cue("tire", "rubber", .8, tires.indexOf(tire)*.35-.5); }
  }
  const call = (tire: Call["tire"]) => {
    if (replay) return;
    if (!decision) { run(tire); return; }
    if (lap === water.length-1) return;
    line(queue === tire ? undefined : tire);
    cue("queue", tire === "Stay out" ? "wood" : "rubber", .3);
  };
  const lever = (step: number, wrap = false) => {
    const at = modes.indexOf(pace)+step, to = wrap ? (at+3)%3 : Math.max(0, Math.min(2, at));
    if (modes[to] === pace) return;
    shift(modes[to]);
    rumble(.1, .4, 40, true);
    cue("pace-lever", "steel", .5, .6);
  };
  const haul = ({ dy, phase }: Drag) => {
    if (phase === "start") from.current = modes.indexOf(pace);
    lever(Math.max(0, Math.min(2, from.current-Math.round(dy/46)))-modes.indexOf(pace));
  };
  const carry = (tire: Tire, { dx, dy, phase }: Drag) => {
    if (phase === "start") aim({ lap: count, tire });
    if (wall.carry(tire, dx, dy, phase) && phase === "end") call(tire);
  };
  const turn = () => { if (atEnd) seek(0); roll(!moving || atEnd); cue("stopwatch", "brass", .4, .8); };
  const queued = (tire: Call["tire"]) => queue === tire ? ", called for next lap" : "";
  const change = water.findIndex((w, i) => i > lap && weather(w) !== weather(water[lap])), last = stops.at(-1);

  return <>
    {!replay && <>
      <Hold grip="stay" keys="s" go={!fresh && !bad} label={"Stay out"+queued("Stay out")} disabled={fresh} pressed={queue === "Stay out"} onPress={() => call("Stay out")}
        onDrag={({ dy, phase }) => { if (phase === "end" && dy < -40) call("Stay out"); }} />
      {tires.map((tire, i) => <Hold key={tire} grip={tire} keys={String(i+1)} go={(fresh || bad) && tire === suggested(water, count)} autoFocus={fresh && tire === suggested(water, 0)}
        label={(fresh && waiting ? "Start on " : "Pit for ")+tire+", "+compounds[tire].label.replace(" · ", ", ").toLowerCase()+(waiting && !fresh ? ". Rejoin P"+boxes[tire][0].rejoin : "")+queued(tire)}
        pressed={queue === tire} onPress={() => call(tire)} onDrag={drag => carry(tire, drag)} onAim={() => aim({ lap: count, tire })} />)}
      <Hold grip="pace" keys="r" pad={3} label={"Pace: "+pace} onPress={() => lever(1, true)} onDrag={haul} onPull={(_, y) => { if (y) lever(-y); return !!y; }} />
    </>}
    {(replay || decision) && <Hold grip="watch" keys="p" pad={2} label={replay ? moving ? "Pause replay" : atEnd ? "Play again" : "Play replay" : moving ? "Pause" : "Resume"} go={replay} onPress={turn} />}
    {replay && <input type="range" className="hold" data-grip="laps" aria-label="Laps complete" min="0" max={calls.length} value={cursor} onChange={e => { roll(false); seek(+e.target.value); }} />}
    <TimingSheet classic={rules === "original"} history={history.slice(0, count+1)} water={water} stops={stops} open={timing} onToggle={sheet} />
    {decision && <Hold grip={close ? "all" : "skip"} keys="n" pad={5} label="Skip lap" onPress={() => wall.skip()} />}
    {replay && <button type="button" className="tag back-to-results" onClick={done}>Results</button>}
    <p className="said" role="status">
      {track.name}. Lap {lap+1} of {water.length}. P{decision ? live.place : place}. {weather(water[lap])}{change < 0 ? "" : `, ${weather(water[change]).toLowerCase()} on lap ${change+1}`}.{" "}
      {waiting && fresh && `Pick a tire to start. ${suggested(water, 0)} suits this forecast.`}
      {waiting && !fresh && `${player.tire} at ${Math.round(player.life)}%, ${Math.round(stay[0].life)}% after this lap. ${bad ? "Low grip, change tires. " : ""}Pit for ${choice} and rejoin P${boxes[choice][0].rejoin}, ${behind(boxes[choice][0])}. ${last ? `Your last stop: ${deltaText(last.gain)}.` : ""}`}
      {decision && live.phase === "service" && `Fitting ${decision.tire}.`}
    </p>
  </>;
}
