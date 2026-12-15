"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import ExploreLink from "@/components/ExploreLink";
import { buildCircuit, circuits, clock, points, type Result } from "../circuit";
import { CircuitMap, Panel, Results, useProgress, validResult } from "../game";
import type { Frame } from "./drive";
import Session from "./Session";
import poster from "../art/grand-prix.webp";
import "./grand-prix.css";

type Cup = { races: Result[]; qualifying: Result | null; records: number[] };
const empty: Cup = { races: [], qualifying: null, records: [] };

function validCup(cup: Cup) {
  return cup && Array.isArray(cup.races) && cup.races.length <= circuits.length &&
    cup.races.every(validResult) &&
    (cup.qualifying === null || (cup.races.length < circuits.length && validResult(cup.qualifying))) &&
    Array.isArray(cup.records) && cup.records.length >= cup.races.length && cup.records.length <= circuits.length &&
    cup.records.every(n => Number.isFinite(n) && n > 0);
}

export default function GrandPrix() {
  const { progress, save, notice } = useProgress("grand-prix:1", empty, validCup);
  const { races, qualifying, records } = progress ?? empty;
  const [mode, setMode] = useState<"drive" | "replay" | "menu">("menu");
  const [recap, setRecap] = useState<{ index: number; film: Frame[] } | null>(null);
  const [sound, setSound] = useState(false);
  const complete = races.length === circuits.length;
  const showResult = !!recap || complete;
  const index = recap?.index ?? Math.min(races.length, circuits.length - 1);
  const course = useMemo(() => buildCircuit(index), [index]);
  const result = qualifying ?? races.at(-1);
  const place = result ? result.order.indexOf(0) + 1 : 0;

  function finishSession(result: Result, film: Frame[]) {
    const best = [...records];
    best[index] = Math.min(result.bestLap, best[index] ?? Infinity);
    save(qualifying
      ? { races: [...races, result], qualifying: null, records: best }
      : { races, qualifying: result, records: best });
    setRecap({ index, film });
    setMode("menu");
  }

  function start(requalify = false) {
    if (complete) save({ ...empty, records });
    else if (requalify) save({ races, qualifying: null, records });
    setRecap(null);
    setMode("drive");
  }

  if (mode !== "menu") {
    return (
      <Session
        track={course} grid={qualifying?.order}
        film={mode === "replay" ? recap?.film : undefined}
        sound={sound} setSound={setSound} onFinish={finishSession}
        exit={() => setMode("menu")}
      />
    );
  }

  return (
    <main className="game intro">
      <Image className="poster" src={poster} alt="" fill sizes="(orientation: portrait) 115vh, 100vw" loading="eager" fetchPriority="high" />
      <header>
        <ExploreLink className="back" href="/explore">Explore</ExploreLink>
        <button className="quiet" aria-pressed={sound} onClick={() => setSound(!sound)}>Sound {sound ? "on" : "off"}</button>
      </header>
      {showResult && result ? (
        <div className="report">
          <Panel label="Session results">
            <p className="muted">{course.name} · Round {index+1} of {circuits.length}</p>
            <h1>{qualifying ? place === 1 ? "Pole position!" : `P${place} on the grid` : place === 1 ? "Race won!" : `Finished P${place}`}</h1>
            <p>{qualifying
              ? `Flying lap ${clock(result.time)}. Two laps to race. Slipstream behind a rival to refill boost.`
              : `${points[place-1]} points earned. Race time ${clock(result.time)}. Best lap ${clock(result.bestLap)}.`}
            </p>
            {!qualifying && <Results races={races}>
              {!complete && <p className="muted">Up next · {circuits[index+1].name}</p>}
            </Results>}
            <div className="actions">
              <button className="go" onClick={() => start()}>
                {complete ? "New championship" : qualifying ? "Start race" : "Next qualifying"}
              </button>
              {recap && <button className="quiet" onClick={() => setMode("replay")}>Watch replay</button>}
              {qualifying && <button className="quiet" onClick={() => start(true)}>Retry lap</button>}
            </div>
            {notice && <p className="notice">{notice}</p>}
          </Panel>
        </div>
      ) : (
        <section className="brief">
          <h1 className="billboard">Grand Prix</h1>
          <p>Set your grid spot in one flying lap. Race five rivals over two laps. Take the most points across three circuits to win the cup.</p>
          <div className="round">
            <CircuitMap track={course} />
            <div>
              <span>Round {index + 1} of 3 · {(course.length/1000).toFixed(2)} km</span>
              <strong>{course.name}</strong>
              <p>{course.tip}</p>
            </div>
          </div>
          <div className="instructions">
            <span className="keyboard">Drive with the arrow keys or WASD. Hold Space for boost. Press P to pause.</span>
            <span className="touch">Hold Gas to drive. Steer with the arrows. Hold Boost on straights and brake before tight turns.</span>
          </div>
          <div className="actions">
            <button className="go" disabled={!progress} onClick={() => start()}>
              {!progress ? "Loading…" : qualifying ? `Start race from P${place}` : "Start qualifying"}
            </button>
            {qualifying && <button className="quiet" onClick={() => start(true)}>Retry qualifying</button>}
          </div>
          {records[index] && <p className="muted record">Your best lap · {clock(records[index])}</p>}
          {notice && <p className="notice">{notice}</p>}
        </section>
      )}
    </main>
  );
}
