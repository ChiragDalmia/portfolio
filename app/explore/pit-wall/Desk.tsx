import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { buildCircuit, circuits, clock, points } from "../circuit";
import { Results, type useProgress } from "../game";
import type { GameHost } from "../host";
import { rules as simulator, standingsFor, type Revision } from "../rules";
import { cue } from "../stage/cue";
import Theatre, { Hold } from "../stage/Theatre";
import { useSound } from "../sound";
import Race from "./Race";
import { classify, rounds, type Call, type Season } from "./strategy";
import { StintReview } from "./Timing";
import { Wall } from "./wall";

type Campaign = Omit<ReturnType<typeof useProgress<Season>>, "progress"> & { progress: Season };

export default function Desk({ host, campaign }: { host?: GameHost; campaign: Campaign }) {
  const { progress: season, save, notice, rules, choose, tools, canPlay } = campaign;
  const router = useRouter(), sound = useSound();
  const practice = host?.practice !== undefined, index = host?.practice ?? season.length-1;
  const [wall, open] = useState<Wall>(), [leaving, go] = useState(false), [film, watch] = useState(false), [attempt, reset] = useState(0);
  const [preview, select] = useState<Revision>("original");
  const [undo, keep] = useState<{ season: Season; rules: Revision }>();
  const track = useMemo(() => buildCircuit(index), [index]);
  const calls = practice ? season[0] : season[index], laps = rounds[index].water.length;
  const finished = calls.length === laps, final = season.length === circuits.length;

  useEffect(() => { wall?.load(track); }, [wall, track]);
  useEffect(() => { wall?.sound(!!sound.audio); }, [wall, sound.audio]);
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => keep(undefined), 9000);
    return () => clearTimeout(timer);
  }, [undo]);

  function start(next: Season, version = rules, revert = false) {
    const before = { season, rules };
    if (!save(next, version)) return;
    keep(revert ? before : undefined);
    watch(false);
    reset(n => n+1);
    cue("clipboard", "wood", .6, .4);
  }
  function commit(call: Call) {
    const next = [...season.slice(0, practice ? 0 : index), [...calls, call]];
    if (!save(next)) return;
    keep(undefined);
    if (calls.length+1 < laps) return;
    if (!classify(simulator(rules).simulate(index, next.at(-1)!).at(-1)!).order.indexOf(0)) wall?.cheer();
    if (practice) {
      const score = classify(simulator(rules).simulate(index, next[0]).at(-1)!);
      host?.record("stint-"+index+"-"+rules, score.time);
      host?.result("stint", score, index);
    } else {
      const races = standingsFor(next, rules);
      host?.result("pit-wall-"+rules, races[index], index, races);
    }
  }
  function leave() {
    if (leaving) return;
    go(true);
    const out = host?.leave ?? (() => router.push("/explore"));
    if (wall) wall.stage.leave(out); else out();
  }

  function report() {
    const races = practice ? [classify(simulator(rules).simulate(index, calls).at(-1)!)] : standingsFor(season, rules);
    const result = races[practice ? 0 : index], rank = result.order.indexOf(0), stops = simulator(rules).stints(index, calls);
    return (
      <section className="clip" aria-label="Pit Wall race results">
        <h1>{rank ? `Finished P${rank+1}` : "Race won!"}</h1>
        <dl>
          <div><dt>{track.name}</dt><dd>{clock(result.time)}</dd></div>
          <div><dt>Best lap</dt><dd>{clock(result.bestLap)}</dd></div>
          <div><dt>{points[rank] === 1 ? "Point" : "Points"}</dt><dd>{points[rank]}</dd></div>
        </dl>
        <div className="calls">
          <button type="button" className="go" ref={node => node?.focus({ preventScroll: true })}
            onClick={() => practice ? start([[]]) : final ? start([[]], "traffic", true) : start([...season, []])}>
            {practice ? "Try another stint" : final ? "New campaign" : "Next round"}
          </button>
          <button type="button" onClick={() => watch(true)}>Watch replay</button>
          {!practice && <button type="button" onClick={() => start([...season.slice(0, index), []], rules, true)}>Retry race</button>}
        </div>
        {!final && !practice && <p>Next: {circuits[index+1].name}. {rounds[index+1].tip}.</p>}
        {stops.length ? <><h2>Did the stop pay?</h2><StintReview classic={rules === "original"} stops={stops} /></> : <p>No stops. {calls[0].tire} to the flag.</p>}
        {!practice && <Results races={races} />}
        {tools}
      </section>
    );
  }

  return (
    <Theatre<Wall> host={host} label="Pit Wall" make={stage => new Wall(stage, track, host ? "City" : "Explore")} onShow={open}>
      <Hold grip="exit" back label={host ? "Return to city" : "Back to Explore"} onPress={leave} />
      <Hold grip="sound" keys="m" label={"Sound "+(sound.audio ? "on" : "off")} pressed={!!sound.audio} onPress={sound.toggle} />
      {wall && canPlay && (!finished || film) && <Race key={index+"/"+attempt+"/"+film} wall={wall} track={track} calls={calls} rules={rules} replay={film}
        sound={sound.audio} commit={commit} done={() => watch(false)} />}
      {canPlay && finished && !film && report()}
      {choose && <section className="clip" aria-label="Select season rules">
        <h1>Which rules did you play?</h1>
        <p>This save has no rules label. Check both results, then keep the one you remember.</p>
        {(["original", "traffic"] as const).map(v => {
          const history = standingsFor(season, v);
          return <button type="button" key={v} className="choice" aria-pressed={preview === v} onClick={() => select(v)}>
            <b>{v === "original" ? "Original rules" : "Warm-up & traffic"}</b>
            {history.map((result, i) => <span key={i}>{circuits[i].name} · {season[i].length ? "P"+(result.order.indexOf(0)+1)+" · "+clock(result.time) : "On the grid"}</span>)}
          </button>;
        })}
        <div className="calls"><button type="button" className="go" onClick={() => save(season, preview, true)}>Continue with {preview === "original" ? "original" : "newer"} rules</button></div>
        {tools}
      </section>}
      {!canPlay && !choose && <section className="clip" aria-label="Save"><h1>Check this save</h1><p>{notice}</p>{tools}</section>}
      {canPlay && notice && <p className="tag" role="status">{notice}</p>}
      {undo && <button type="button" className="tag" onClick={() => start(undo.season, undo.rules)}>Undo, put the last result back</button>}
    </Theatre>
  );
}
