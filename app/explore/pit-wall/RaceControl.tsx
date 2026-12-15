import { useEffect, useMemo, useRef, useState } from "react";
import ExploreLink from "@/components/ExploreLink";
import { drivers, type Circuit } from "../circuit";
import { compounds, paces, ranking, rounds, runLap, simulate, tires, type Call, type Pace, type Timing } from "./strategy";
import Track from "./Track";

function weather(water: number) {
  if (water > 65) return "Heavy rain";
  if (water > 20) return "Light rain";
  return water ? "Damp" : "Dry";
}

function WeatherIcon({ water }: { water: number }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" strokeLinecap="round" strokeWidth="2" aria-hidden="true">
      {water <= 20 && <g stroke="#ffd260">
        <circle cx="14" cy="13" r="5.8" fill="#ffd260" />
        <path d="M14 2v2m0 18v2M3 13h2m18 0h2M6 5l2 2m12 12 2 2M6 21l2-2M20 7l2-2" />
      </g>}
      {water > 0 && <path transform={water <= 20 ? "translate(5,6) scale(.82)" : undefined}
        fill={water > 65 ? "#9ab8f5" : "#e8f5ff"} d="M7 17a5.5 5.5 0 0 1 0-11A7 7 0 0 1 20 8a4.6 4.6 0 1 1 1 9Z" />}
      {water > 20 && <path d="M10 20l-2 4m9-4-2 4" stroke="#78d4ff" />}
      {water > 65 && <path d="M5 20l-2 5m20-5-2 5" stroke="#78d4ff" />}
    </svg>
  );
}

function Forecast({ water, lap }: { water: number[]; lap: number }) {
  return (
    <section className="forecast">
      <h2>Track water <span>{weather(water[lap])} · {water[lap]}%</span></h2>
      <ol>
        {water.map((w,i) => (
          <li key={i} aria-label={`Lap ${i+1}, ${weather(w)}, ${w}% water`} aria-current={i === lap ? "step" : undefined}>
            L{i+1}<WeatherIcon water={w} /><b>{w}%</b>
          </li>
        ))}
      </ol>
    </section>
  );
}

function LapChart({ history }: { history: Timing[][] }) {
  const laps = history.slice(1);
  const you = laps.map(field => field[0].last);
  const rival = laps.map(field => Math.min(...field.slice(1).map(car => car.last)));
  const min = Math.min(...you, ...rival), max = Math.max(...you, ...rival);
  const points = (series: number[]) => series.map((time,i) =>
    [5 + i * 290 / Math.max(1,laps.length-1), 4 + (time-min) * 49 / Math.max(1,max-min)]
  );
  return (
    <section className="splits">
      <h2>Lap times <span>You <i /> Fastest rival</span></h2>
      {laps.length ? (
        <svg viewBox="0 0 300 58" role="img" aria-label={`Lap times in seconds. You ${you.join(", ")}. Fastest rival ${rival.join(", ")}.`}>
          <path d="M0 5h300M0 29h300M0 53h300" stroke="#ffffff24" />
          {[rival, you].map((times,i) => (
            <g key={i} color={i ? "#ffd25b" : "#80d9ff"}>
              <polyline points={points(times).join(" ")} fill="none" stroke="currentColor" strokeWidth="2" />
              {points(times).map(([x,y],j) => <circle key={j} fill="currentColor" cx={x} cy={y} r="3" />)}
            </g>
          ))}
        </svg>
      ) : <p>Complete a lap to compare your times with the field.</p>}
    </section>
  );
}

function advice(round: number, lap: number, next: Timing, stop: boolean) {
  const { water } = rounds[round];
  const { min, max, wear } = compounds[next.tire];
  if (water[lap] > max || water[lap] < min) return `${next.tire} tires lose grip in these conditions. Check the water range.`;
  if (!next.life) return "This pace wears the tires out before the line. Slow down or fit a new set.";
  if (lap === water.length - 1) return "Final lap. Use your remaining grip to chase the fastest time.";
  if (water[lap+1] < min || water[lap+1] > max) return "Conditions change next lap. Plan your stop before the weather turns.";
  if (next.life < wear) return "You’ll be low on grip next lap. Save the tires or plan a stop.";
  if (stop) return `Fresh ${next.tire} tires. This estimate includes ${rounds[round].pit} seconds in the pits.`;
  if (!lap) return round ? rounds[round].tip : "Soft tires are quick. Hard tires last twice as long. A stop costs 7 seconds.";
  return `At race pace, expect about ${Math.floor(next.life / wear)} more full lap${next.life < wear*2 ? "" : "s"} before the tires wear out.`;
}

type Props = {
  track: Circuit;
  calls: Call[];
  replay: boolean;
  notice: string;
  commit: (call: Call) => void;
  exit: () => void;
};

export default function RaceControl({ track, calls, replay, notice, commit, exit }: Props) {
  const { index } = track;
  const { water, pit } = rounds[index];
  const [cursor, setCursor] = useState(0);
  const [moving, setMoving] = useState(() => replay && !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [choice, setChoice] = useState<Call>({
    tire: calls.length ? "Stay out" : water[0] > 20 ? "Inter" : "Hard",
    pace: calls.at(-1)?.pace ?? "Race",
  });
  const heading = useRef<HTMLHeadingElement>(null);
  const count = replay ? cursor : calls.length;
  const lap = Math.min(count,water.length - 1);
  const history = useMemo(() => simulate(index,calls), [index,calls]);
  const field = history[count];
  const player = field[0];
  const board = ranking(field);
  const projected = runLap(index,lap,player,choice);
  const options: Call["tire"][] = count ? ["Stay out", ...tires] : tires;
  const stop = count > 0 && choice.tire !== "Stay out";
  const target = useMemo(() => {
    if (replay) return history[count+1];
    if (moving) return simulate(index,[...calls,choice])[count+1];
  }, [calls, choice, count, history, index, moving, replay]);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  function completeLap() {
    if (replay) {
      setCursor(count+1);
      if (count+1 === calls.length || matchMedia("(prefers-reduced-motion: reduce)").matches) setMoving(false);
    } else {
      commit(choice);
      setChoice({ ...choice, tire: "Stay out" });
      setMoving(false);
    }
  }

  function review() {
    const atEnd = cursor === calls.length;
    const call = calls[lap];
    return (
      <div className="film">
        <h2>{atEnd ? "Chequered flag" : `Replay · Lap ${lap+1}`}</h2>
        <p>{call.tire === "Stay out" ? `Stayed out on ${player.tire}` : `${lap ? "Pitted for" : "Started on"} ${call.tire}`} · {call.pace} pace</p>
        <label>Completed laps · {cursor}/{calls.length}
          <input type="range" min="0" max={calls.length} value={cursor}
            onChange={e => { setMoving(false); setCursor(+e.target.value); }} />
        </label>
        <div className="actions">
          <button className="go" onClick={() => {
            if (atEnd) setCursor(0);
            setMoving(!moving);
          }}>{moving ? "Pause replay" : atEnd ? "Play again" : "Play replay"}</button>
          <button className="quiet" onClick={exit}>End replay</button>
        </div>
      </div>
    );
  }

  return (
    <main className="game pit-wall">
      <header>
        <ExploreLink className="back" href="/explore">Explore</ExploreLink>
        <span>Pit Wall <b>·</b> {replay ? "Replay" : `Round ${index+1} / 3`}</span>
        <button className="quiet" onClick={exit}>{replay ? "Results" : "Briefing"}</button>
      </header>
      <div className="desk">
        <div className="meeting">
          <h1 tabIndex={-1} ref={heading}>{track.name}</h1>
          <strong>Lap {lap+1} <span>/ {water.length}</span></strong>
        </div>
        <div className="broadcast">
          <div className="live-feed">
            <Track track={track} water={water[lap]} field={field} target={target} replay={replay} moving={moving} onFinish={completeLap} />
            <ol className="tower" aria-label="Running order and gaps to leader">
              {board.map(({ id, total, tire, stops },rank) => (
                <li key={id} className={id ? "" : "own-car"}>
                  <b>{rank+1}</b><i style={{ background: drivers[id].color }} />{drivers[id].name}
                  <span>{rank ? `+${(total-board[0].total).toFixed(2)}` : count ? "Lead" : "Pole"}</span>
                  <small>{count ? `${tire} · ${stops} ${stops === 1 ? "stop" : "stops"}` : `Grid · P${rank+1}`}</small>
                </li>
              ))}
            </ol>
          </div>
          <dl className="readout" aria-live="polite" aria-atomic="true">
            <div><dt>Position</dt><dd>P{board.indexOf(player)+1}</dd></div>
            <div><dt>Last lap</dt><dd>{count ? `${player.last.toFixed(2)}s` : "Grid"}</dd></div>
            <div><dt>{count ? player.tire : "Tire"} life</dt><dd>{Math.round(player.life)}%</dd></div>
            <div><dt>Pit stops</dt><dd>{player.stops}</dd></div>
          </dl>
          <LapChart history={history.slice(0,count+1)} />
        </div>
        <div className="calls">
          <Forecast water={water} lap={lap} />
          {replay ? review() : (
            <>
              <fieldset disabled={moving}>
                <legend>{count ? "Pit call" : "Starting tires"} <span>{count ? `Stop +${pit}s` : "First set free"}</span></legend>
                <div className="rubber">
                  {options.map(tire => (
                    <label key={tire}>
                      <input type="radio" name="tire" value={tire} checked={choice.tire === tire}
                        onChange={() => setChoice({ ...choice,tire })} />
                      {tire === "Stay out" ? <i className="keep">→</i> : <i style={{ borderColor: compounds[tire].color }} />}
                      {tire}
                      <small>{tire === "Stay out" ? player.tire : `${compounds[tire].min}–${compounds[tire].max}%`}</small>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset disabled={moving}>
                <legend>Pace <span>{count ? `On ${player.tire} · ${Math.round(player.life)}%` : "Save tires or push"}</span></legend>
                <div>
                  {(Object.keys(paces) as Pace[]).map(pace => (
                    <label key={pace}>
                      <input type="radio" name="pace" value={pace} checked={choice.pace === pace}
                        onChange={() => setChoice({ ...choice,pace })} />
                      {pace}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="prediction">
                <p>Lap estimate <b>{projected.last.toFixed(2)}s</b> · Tire life <b>{Math.round(projected.life)}%</b></p>
                <p>{advice(index,lap,projected,stop)}</p>
              </div>
              <button className="go" onClick={moving ? completeLap : () => setMoving(true)}>
                {moving ? "Skip animation" : `${stop ? "Pit & run" : "Run"} lap ${lap+1}`}
              </button>
            </>
          )}
          {notice && <p className="notice">{notice}</p>}
        </div>
      </div>
    </main>
  );
}
