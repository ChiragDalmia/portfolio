import { useRef } from "react";
import { drivers } from "../circuit";
import { Hold } from "../stage/Theatre";
import { compounds, ranking, stints, weather, type Timing } from "./strategy";

export function WeatherIcon({ water }: { water: number }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" strokeLinecap="round" strokeWidth="2" aria-hidden="true">
      {water <= 20 && <g stroke="#d87a0a">
        <circle cx="14" cy="13" r="5.8" fill="#d87a0a" />
        <path d="M14 2v2m0 18v2M3 13h2m18 0h2M6 5l2 2m12 12 2 2M6 21l2-2M20 7l2-2" />
      </g>}
      {water > 0 && <path transform={water <= 20 ? "translate(5,6) scale(.82)" : undefined}
        fill={water > 65 ? "#2b3f78" : "#6f87ad"} d="M7 17a5.5 5.5 0 0 1 0-11A7 7 0 0 1 20 8a4.6 4.6 0 1 1 1 9Z" />}
      {water > 20 && <path d="M10 20l-2 4m9-4-2 4" stroke="#1d6fb8" />}
      {water > 65 && <path d="M5 20l-2 5m20-5-2 5" stroke="#1d6fb8" />}
    </svg>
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
      <h2>Lap times <span>You<i /> Fastest rival<i /></span></h2>
      {laps.length ? (
        <svg viewBox="0 0 300 58" role="img" aria-label={`Lap times in seconds. You ${you.join(", ")}. Fastest rival ${rival.join(", ")}.`}>
          <path d="M0 5h300M0 29h300M0 53h300" stroke="#14193a2e" />
          {[rival, you].map((times,i) => (
            <g key={i} color={i ? "#b3231c" : "#1d6fb8"}>
              <polyline points={points(times).join(" ")} fill="none" stroke="currentColor" strokeWidth="2" />
              {points(times).map(([x,y],j) => <circle key={j} fill="currentColor" cx={x} cy={y} r="3" />)}
            </g>
          ))}
        </svg>
      ) : <p>Waiting for the first lap</p>}
    </section>
  );
}

export function deltaText(seconds: number) {
  const value = Math.abs(seconds);
  return value < .005 ? "Even" : `${seconds > 0 ? "Gained" : "Lost"} ${value.toFixed(value < 1 ? 2 : 1)}s`;
}

export function StintReview({ stops,classic }: { classic?:boolean; stops: ReturnType<typeof stints> }) {
  return (
    <section className="stints" aria-label="Pit analysis">
      {stops.map(({ start,end,exit,paid,gain }) => (
        <details key={start} className="insight">
          <summary>Lap {start}, {exit.tire}: {deltaText(gain).toLowerCase()}</summary>
          <p>Rejoined P{exit.rejoin}. Pit lane +{exit.pitLoss}s.</p>
          {!classic&&<p>Warm-up +{exit.warmup.toFixed(2)}s. Traffic +{exit.traffic.toFixed(2)}s.</p>}
          <p>{deltaText(gain)} through lap {end} vs keeping the old tires at the same pace.{paid ? ` First ahead on lap ${paid}.` : ""}</p>
        </details>
      ))}
    </section>
  );
}

export default function TimingSheet({ history, water, stops, open, onToggle, classic }: {
  classic?:boolean;
  history: Timing[][]; water: number[]; stops: ReturnType<typeof stints>; open: boolean; onToggle: (open:boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = history.at(-1)!;
  const board = ranking(field);
  const lap = history.length-1;
  return (
    <>
      <Hold grip="timing" keys="t" pad={4} label="Timing" onPress={() => { onToggle(true); dialog.current?.showModal(); }} />
      <dialog ref={dialog} aria-label="Race timing" className="clip" onClose={()=>onToggle(false)}>
        <header><h2>Race timing</h2>
          <button type="button" className="back" onClick={() => dialog.current?.close()}>Close</button>
        </header>
        {open && <>
        <ol className="tower" aria-label="Gaps to leader">
          {board.map(({ id,total,tire,life },rank) => (
            <li key={id} className={id ? "" : "own-car"}>
              <b>{rank+1}</b><i style={{ background: drivers[id].color }} />{drivers[id].name}
              <span>{lap ? tire+" "+Math.round(life)+"%" : "Grid"}</span>
              <strong>{rank ? `+${(total-board[0].total).toFixed(2)}` : lap ? "Lead" : "Pole"}</strong>
            </li>
          ))}
        </ol>
        <h3>Track water</h3>
        <ol className="outlook">
          {water.map((w,i) => (
            <li key={i} aria-label={`Lap ${i+1}, ${weather(w)}, ${w}% water`} aria-current={i===lap ? "step" : undefined}>
              L{i+1}<WeatherIcon water={w} /><b>{w}%</b>
            </li>
          ))}
        </ol>
        <p>Dry tires up to 20%, Inter 20 to 65%, Wet above that.</p>
        {lap>0 && <>
          <LapChart history={history} />
          <p>Last lap {field[0].last.toFixed(2)}s, best {field[0].best.toFixed(2)}s</p>
          <p>{field[0].tire}{!classic&&", "+Math.round(field[0].heat*100)+"% warm"}, {compounds[field[0].tire].wear}% wear at race pace</p>
          <StintReview classic={classic} stops={stops} />
        </>}
        </>}
      </dialog>
    </>
  );
}
