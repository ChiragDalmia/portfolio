import { useEffect, useRef, useState } from "react";
import { key } from "../../../../../city/cabinets";
import type { GameHost } from "../../../host";
import { menus } from "../../../pad";
import { cue } from "../../../stage/cue";
import Theatre, { Hold, type Drag } from "../../../stage/Theatre";
import type { Runtime } from "../../runtime";
import { beat } from "../juice";
import { useRound } from "../round";
import { Yard, platforms } from "./yard";
import "./switchyard.css";

const order = [1, 3, 2, 0, 3], limit = 36;

export default function Switchyard({ r, host }: { r: Runtime; host: GameHost }) {
  const { step, mode, playing, round, now, start, finish, again } = useRound(r, 7, limit);
  const [turn, advance] = useState(0), [mask, set] = useState(0), [miss, wrong] = useState(0);
  const [yard, open] = useState<Yard>(), [leaving, go] = useState(false);
  const drawn = useRef(0), target = platforms[order[turn]];
  useEffect(menus, []);
  useEffect(() => { if (yard) { yard.timed(!step); yard.tell(0); } }, [yard, step]);
  useEffect(() => { yard?.tell(now/limit); }, [yard, now]);
  useEffect(() => {
    if (!yard) return;
    const wants = mask^order[turn];
    yard.hint(turn || round ? -1 : wants&2 ? 0 : wants&1 ? 1 : 2);
  }, [yard, mask, turn, round]);

  const lever = (i: number, right = !(mask&(i ? 1 : 2))) => {
    const bit = i ? 1 : 2, next = right ? mask|bit : mask&~bit;
    if (next === mask || round) return;
    start();
    set(next);
    yard!.route(next);
    yard!.stage.shake(.12);
    beat(r, "tap");
    cue("lever", "steel", .7, i*.6-.3);
  };
  const haul = (i: number, { dx, phase }: Drag) => {
    const right = yard!.haul(i, dx, phase);
    if (right !== !!(mask&(i ? 1 : 2))) lever(i, right);
  };
  const release = () => {
    if (round) return;
    start();
    const track = order[turn], home = track === mask, last = turn === order.length-1;
    yard!.fire();
    yard!.stage.shake(home ? .2 : .55);
    beat(r, home ? "good" : "bad");
    cue("plunger", "brass", .8, .6);
    yard!.depart(turn, mask, home, () => cue(home ? "tram-home" : "tram-held", "steel", home ? .5 : .8, mask*.4-.6));
    if (!home) { yard!.misses(miss+1); wrong(miss+1); return; }
    if (last) { yard!.celebrate(); finish(Math.max(0, 5-miss), true, miss ? "Five trams home. "+miss+" held at a wrong signal." : "Five trams home, none held at a signal."); }
    else { yard!.arrive(turn+1, order[turn+1], .32); advance(turn+1); }
  };
  const draw = ({ dy, phase }: Drag) => {
    const amount = Math.min(1, Math.max(0, dy/90));
    if (phase !== "end") { yard!.draw(amount); drawn.current = amount; }
    else if (drawn.current > .3) release();
    else yard!.fire();
  };
  const restart = () => {
    again();
    advance(0); set(0); wrong(0);
    yard!.route(0);
    yard!.reset(0, order[0]);
    cue("ticket-tear", "card", .5);
  };
  const back = () => {
    if (leaving) return;
    go(true);
    if (yard) yard.stage.leave(host.leave); else host.leave();
  };
  const best = r.p.scores[key(7, step)];
  return (
    <Theatre host={host} label="Switchyard" make={stage => new Yard(stage)}
      onShow={yard => { open(yard); yard.reset(0, order[0]); }}>
      <Hold grip="exit" back label="Back to arcade" onPress={back} />
      <Hold grip="A" keys="a" pad={4} label={"Point A, "+(mask&2 ? "right" : "left")} pressed={!!(mask&2)} disabled={!!round}
        onPress={() => lever(0)} onDrag={d => haul(0, d)} onPull={(_, y) => { if (y) lever(0); return !!y; }} />
      <Hold grip="B" keys="b" pad={5} label={"Point B, "+(mask&1 ? "right" : "left")} pressed={!!(mask&1)} disabled={!!round}
        onPress={() => lever(1)} onDrag={d => haul(1, d)} onPull={(_, y) => { if (y) lever(1); return !!y; }} />
      <Hold grip="release" go autoFocus={!round} label={"Release tram for "+target} disabled={!!round} onPress={release} onDrag={draw} />
      <Hold grip="clock" label={step ? "Step mode, no clock. Switch to timed" : "Timed, 36 seconds. Switch to step mode"} pressed={step}
        disabled={playing} onPress={() => { mode(!step); beat(r, "move"); cue("clock", "glass", .4, .8); }} />
      <p className="said" role="status">Tram {turn+1} of 5 for {target}. Tracks set for {platforms[mask]}. {miss} held.</p>
      {round && <div className="ticket" data-won={round.won} role="status">
        <div>
          <h2>{round.won ? "Round complete" : "Shift over"} <b>{round.score}</b></h2>
          <p>{round.text}</p>
          <ol aria-hidden="true">{order.map((_, i) => <li key={i} data-lit={round.won && i < round.score} />)}</ol>
          {round.won && best !== undefined && <p>{step ? "Best without the clock" : "Best against the clock"} <b>{best}</b></p>}
          {round.won && r.p.unlocks.includes("neon-paint") && <p>East aisle lit. Neon paint is in the garage.</p>}
        </div>
        <button type="button" className="go" ref={node => node?.focus({ preventScroll: true })} onClick={restart}>Play again</button>
      </div>}
    </Theatre>
  );
}
