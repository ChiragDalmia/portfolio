"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { circuits, drivers, standings, type Circuit, type Result } from "./circuit";
import "./game.css";

export function validResult(value: Result) {
  return value && Number.isFinite(value.time) && value.time > 0 && Number.isFinite(value.bestLap) &&
    value.bestLap > 0 && Array.isArray(value.order) && value.order.length === drivers.length &&
    drivers.every((_, i) => value.order.includes(i));
}

// Saves contain decisions and results only. An interrupted lap can be restarted
// without persisting the renderer, input state, or a browser-specific timestamp.
export function useProgress<T>(key: string, initial: T, valid: (value: T) => boolean) {
  const [progress, setProgress] = useState<T | null>(null);
  const [notice, setNotice] = useState("");
  const unavailable = "Storage is off. Progress lasts until you leave this game.";
  const invalid = "That save couldn’t be read. You can start a new campaign.";

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      let data = initial;
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const saved = JSON.parse(raw);
          if (valid(saved)) data = saved;
          else setNotice(invalid);
        }
      } catch (error) {
        setNotice(error instanceof SyntaxError ? invalid : unavailable);
      }
      setProgress(data);
    });
    return () => cancelAnimationFrame(frame);
  }, [key, initial, valid]);

  function save(next: T) {
    setProgress(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setNotice("");
    } catch {
      setNotice(unavailable);
    }
  }
  return { progress, save, notice };
}

export function CircuitMap({ track, cars = [] }: { track: Circuit; cars?: number[] }) {
  const [x,z] = track.map(0);
  return (
    <svg className="course-map" viewBox="0 0 360 220" aria-hidden="true">
      <path d={track.path} fill="none" stroke="#07132b" strokeWidth="16" />
      <path d={track.path} fill="none" stroke="currentColor" strokeWidth="8" />
      <path d={`M${x} ${z-11}v22`} stroke="#ffca32" strokeWidth="8" />
      {cars.map((s,i) => {
        const [cx,cy] = track.map(s);
        return <circle key={i} cx={cx} cy={cy} r={i ? 9 : 13} fill={drivers[i].color} stroke={i ? "#10142b" : "white"} strokeWidth="4" />;
      }).reverse()}
    </svg>
  );
}

export function Results({ races, children }: { races: Result[]; children: ReactNode }) {
  const table = standings(races);
  const rank = table.findIndex(row => row.id === 0) + 1;
  const complete = races.length === circuits.length;
  return (
    <section className="results" aria-label="Championship standings">
      <h2>{complete ? rank === 1 ? "You won the cup!" : `Championship finish · P${rank}` : "Championship standings"}</h2>
      {children}
      <ol>
        {table.map(({ name, id, color, total }, i) => (
          <li key={id} className={id === 0 ? "player-row" : ""}>
            <span>{i+1}</span><i style={{ background: color }} />{name}<strong>{total} pts</strong>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Panel({ children, label }: { children: ReactNode; label: string }) {
  const node = useRef<HTMLDivElement>(null);
  useEffect(() => {
    node.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="panel" aria-label={label} role="region" tabIndex={-1} ref={node}>
      {children}
    </div>
  );
}
