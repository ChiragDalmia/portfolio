"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import ExploreLink from "@/components/ExploreLink";
import { buildCircuit, circuits, clock, points } from "../circuit";
import { CircuitMap, Panel, Results, useProgress } from "../game";
import poster from "../art/pit-wall.webp";
import { classify, rounds, simulate, validSeason, type Call, type Season } from "./strategy";
import RaceControl from "./RaceControl";
import "./pit-wall.css";

const fresh: Season = [[]];

export default function PitWall() {
  const { progress, save, notice } = useProgress("pit-wall:1", fresh, validSeason);
  const [active, setActive] = useState(false);
  const season = progress ?? fresh;
  const index = season.length - 1;
  const track = useMemo(() => buildCircuit(index), [index]);
  const calls = season[index];
  const round = rounds[index];
  const laps = round.water.length;
  const finished = calls.length === laps;
  const final = season.length === circuits.length;
  const label = `Round ${index+1} of ${circuits.length}`;

  function enter(next: Season) {
    save(next);
    setActive(true);
  }

  function commit(call: Call) {
    save([...season.slice(0,index), [...calls,call]]);
    if (calls.length + 1 === laps) setActive(false);
  }

  if (active) {
    return (
      <RaceControl track={track} calls={calls} replay={finished} notice={notice}
        commit={commit} exit={() => setActive(false)} />
    );
  }

  function report() {
    const races = season.map((moves,i) => classify(simulate(i,moves)[moves.length]));
    const result = races[index];
    const rank = result.order.indexOf(0);
    const stops = calls.slice(1).filter(c => c.tire !== "Stay out").length;
    return (
      <div className="report">
        <Panel label="Pit Wall race results">
          <p className="muted">{track.name} · {label}</p>
          <h1>{rank ? `Finished P${rank+1}` : "Race won!"}</h1>
          <p>{points[rank]} {rank === points.length-1 ? "point" : "points"} earned in {clock(result.time)}.
            {" "}{stops ? `${stops} pit stop${stops === 1 ? "" : "s"}` : "No stops"}. Best lap {clock(result.bestLap)}.</p>
          <Results races={races}>
            {!final && <p className="muted">Up next · {circuits[index+1].name}</p>}
          </Results>
          <div className="actions">
            <button className="go" onClick={() => enter(final ? fresh : [...season,[]])}>
              {final ? "New campaign" : "Next round"}
            </button>
            <button className="quiet" onClick={() => setActive(true)}>Watch replay</button>
            <button className="quiet" onClick={() => enter([...season.slice(0,index),[]])}>Retry race</button>
          </div>
          {notice && <p className="notice">{notice}</p>}
        </Panel>
      </div>
    );
  }

  return (
    <main className="game intro pit-intro">
      <Image className="poster" src={poster} alt="" fill sizes="(orientation: portrait) 115vh, 100vw" loading="eager" fetchPriority="high" />
      <header>
        <ExploreLink className="back" href="/explore">Explore</ExploreLink>
      </header>
      {finished ? report() : (
        <section className="brief">
          <h1 className="billboard">Pit Wall</h1>
          <p>Call the strategy for car 27. Choose tires and pace before each lap. Beat five rivals on total time and score the most points over three races.</p>
          <div className="round">
            <CircuitMap track={track} />
            <div>
              <span>{label} · {laps} laps</span>
              <strong>{track.name}</strong>
              <p>{round.tip}</p>
            </div>
          </div>
          <p className="brief-help">Match your tires to the water on track. Push for speed or save tire life. The first set is free. Each stop here costs {round.pit} seconds.</p>
          <div className="actions">
            <button className="go" disabled={!progress} onClick={() => setActive(true)}>
              {!progress ? "Loading…" : calls.length ? `Resume lap ${calls.length+1}` : "Start race"}
            </button>
          </div>
          {notice && <p className="notice">{notice}</p>}
        </section>
      )}
    </main>
  );
}
