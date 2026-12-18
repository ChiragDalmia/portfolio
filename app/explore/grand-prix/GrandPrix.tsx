"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useMemo, useState } from "react";
import ExploreLink from "@/components/ExploreLink";
import type { GameHost } from "../host";
import {emptyCup as empty,validCup} from "../cup";
import {record,trial,trialKey,type Trial} from "./practice";
import { buildCircuit, circuits, clock, points } from "../circuit";
import { CircuitMap, Panel, Results, useProgress } from "../game";
import { useSound } from "../sound";
import type { Frame, RaceResult } from "./drive";
import poster from "../art/grand-prix.webp";
import "./grand-prix.css";

const Session = dynamic(() => import("./Session"), {
  loading: () => <div className="game preparing" role="status">Loading circuit…</div>,
});

export default function GrandPrix({host}:{host?:GameHost}={}) {
  const { progress,save,notice,canPlay,tools }=useProgress("grand-prix:1",empty,validCup,host?.isolated||host?.practice!==undefined);
  const [practice,select]=useState<number|undefined>(host?.practice);
  const [ghost,showGhost]=useState(false);
  const [trialData,setTrial]=useState<Trial>();
  const [confirm,ask]=useState(false);
  const Surface=host?"section":"main";
  const training=practice!==undefined;
  const { races, qualifying, records } = progress ?? empty;
  const [mode, setMode] = useState<"drive" | "replay" | "menu">("menu");
  const [recap, setRecap] = useState<{ index: number; film: Frame[]; stats: RaceResult } | null>(null);
  const sound = useSound();
  const complete = races.length === circuits.length;
  const index = practice??recap?.index ?? Math.min(races.length, circuits.length - 1);
  const course = useMemo(() => buildCircuit(index), [index]);
  const result = qualifying ?? races.at(-1);
  const place = result ? result.order.indexOf(0) + 1 : 0;

  function finishSession(stats: RaceResult, film: Frame[],trace:number[]) {
    if(training){
      if(!host?.passenger){
        if(!host?.isolated)setTrial(record(index,stats.time,trace));
        host?.record(trialKey(index),stats.time,trace);
        host?.result("practice",stats,index);
      }
      setRecap({index,film,stats});setMode("menu");return;
    }
    const best = [...records];
    const { order, time, bestLap } = stats;
    const result = { order, time, bestLap };
    best[index] = Math.min(bestLap, best[index] ?? Infinity);
    const stored=save(qualifying
      ? { races: [...races, result], qualifying: null, records: best }
      : { races, qualifying: result, records: best });
    if(stored)host?.result(qualifying?"grand-prix":"qualifying",result,index,qualifying?[...races,result]:undefined);
    if(stored)setRecap({ index, film, stats });
    setMode("menu");
  }

  function start(requalify = false) {
    if((complete||requalify)&&!confirm){ask(true);return}
    if(complete&&!save({...empty,records}))return;
    if(!complete&&requalify&&!save({races,qualifying:null,records}))return;
    ask(false);select(undefined);
    setRecap(null);
    setMode("drive");
  }

  const practiceMenu=<details className="insight">
    <summary>Practice any circuit</summary>
    <div className="actions">{circuits.map((venue,i)=><button className="quiet" key={venue.name}
      onClick={()=>{select(i);setTrial(host?.isolated?undefined:trial(i));setRecap(null)}}>{venue.name}</button>)}</div>
  </details>;
  const approval=confirm&&<div className="actions">
    <p>{complete?"Clear the cup and keep personal bests?":"Replace the current qualifying result?"}</p>
    <button className="quiet" onClick={()=>ask(false)}>Cancel</button>
    <button className="go" onClick={()=>start(!complete)}>Confirm</button>
  </div>;
  if (mode !== "menu") {
    return (
      <Session
        track={course} grid={training?undefined:qualifying?.order} host={host} practice={training}
        ghost={training&&ghost&&!host?.passenger?trialData?.ghost:undefined}
        film={mode === "replay" ? recap?.film : undefined}
        sound={sound} onFinish={finishSession} exit={() => setMode("menu")}
      />
    );
  }

  return (
    <Surface className="game intro">
      <Image className="poster" src={poster} alt="" fill placeholder="blur" sizes="(orientation: portrait) 100vh, 100vw" loading="eager" fetchPriority="high" />
      <header>
        {host?<button className="back" onClick={host.leave}>Return to city</button>:<ExploreLink className="back" href="/explore">Explore</ExploreLink>}
        {sound.button}
      </header>
      {training?<div className="report">
        <Panel label="Practice session">
          <span className="kicker">{host?.passenger?"Passenger lap":"Free practice"} · {course.name}</span>
          <h1>{recap?clock(recap.stats.time):course.name}</h1>
          <div className="round"><CircuitMap track={course}/><p>{course.tip}</p></div>
          <p>{host?.passenger?"Ride along with the demonstration driver.":"One lap without a time limit. Practice keeps a separate personal best."}</p>
          {trialData&&!host?.passenger&&<p>Practice best · {clock(trialData.time)}</p>}
          <div className="actions">
            <button className="go" onClick={()=>{
              setTrial(host?.isolated?undefined:trial(index));setRecap(null);setMode("drive");
            }}>{recap?"Another lap":host?.passenger?"Take a passenger lap":"Start practice"}</button>
            {!host?.passenger&&<button className="quiet" aria-pressed={ghost} onClick={()=>showGhost(v=>!v)}>Personal ghost · {ghost?"On":"Off"}</button>}
            {recap&&<button className="quiet" onClick={()=>setMode("replay")}>Watch replay</button>}
            <button className="quiet" onClick={()=>{if(host?.practice!==undefined)host.leave();else{select(undefined);setRecap(null)}}}>{host?.practice!==undefined?"Leave practice":"Championship"}</button>
          </div>
        </Panel></div>:(recap || complete)&&result&&canPlay ? (
        <div className="report">
          <Panel label="Session results">
            <span className="kicker">{course.name} · Round {index+1}</span>
            <h1>{qualifying ? place === 1 ? "Pole position!" : `P${place} on the grid` : place === 1 ? "Race won!" : `Finished P${place}`}</h1>
            <p>{qualifying
              ? `${clock(result.time)} · Two laps to race`
              : `${points[place-1]} ${points[place-1] === 1 ? "point" : "points"} · Best lap ${clock(result.bestLap)}`}
            </p>
            {!qualifying && !complete && <p className="muted">Up next · {circuits[index+1].name}</p>}
            {!qualifying && <details className="insight" open={complete}>
              <summary>Championship</summary>
              <Results races={races} />
            </details>}
            {recap && <details className="insight">
              <summary>Telemetry</summary>
              {recap.stats.lapTimes.map((time,i) => <p key={i}>Lap {i+1} · {clock(time)}</p>)}
              <p>Top speed · {Math.round(recap.stats.topSpeed*3.6)} km/h</p>
              <p>Off track · {recap.stats.offTime.toFixed(1)}s</p>
              {!qualifying && <p>Race time · {clock(result.time)}</p>}
            </details>}
            <div className="actions">
              <button className="go" onClick={() => start()}>
                {complete ? "New championship" : qualifying ? "Start race" : "Next qualifying"}
              </button>
              {recap && <button className="quiet" onClick={() => setMode("replay")}>Watch replay</button>}
              {qualifying && <button className="quiet" onClick={() => start(true)}>Retry lap</button>}
            </div>
            {approval}{practiceMenu}{tools}
          {notice && <p className="notice">{notice}</p>}
          </Panel>
        </div>
      ) : (
        <section className="brief">
          <span className="kicker">Round 0{index+1} / 03</span>
          <h1 className="billboard">Grand Prix</h1>
          <div className="round">
            <CircuitMap track={course} />
            <div>
              <strong>{course.name}</strong>
              <span>{qualifying ? "2 laps · 5 rivals" : "Qualifying · 1 flying lap"}</span>
            </div>
          </div>
          <div className="actions">
            <button className="go" disabled={!canPlay} onClick={() => start()}>
              {!progress ? "Loading…" : qualifying ? `Race from P${place}` : "Start qualifying"}<i className="arrow" aria-hidden="true" />
            </button>
            {qualifying && <button className="quiet" onClick={() => start(true)}>Retry qualifying</button>}
          </div>
          <p className="keys"><span className="keyboard">↑ Gas &nbsp; ↓ Brake &nbsp; ← → Steer &nbsp; Space Boost</span>
            <span className="touch">Hold Gas · Steer with ‹ › · Brake before turns</span>
          </p>
          <details className="insight">
            <summary>How to race</summary>
            <p>{course.tip}</p>
            <p>Qualify in one lap. Race five rivals over two laps. Most points across three circuits wins.</p>
            <p>Brake before the turn and ease back onto the gas as the road opens. Follow a rival to recharge boost.</p>
            <p className="keyboard">Arrow keys or WASD · Space to boost · P or Esc to pause</p>
          </details>
          {records[index] && <p className="muted record">Personal best · {clock(records[index])}</p>}
          {approval}{practiceMenu}{tools}
          {notice && <p className="notice">{notice}</p>}
        </section>
      )}
    </Surface>
  );
}
