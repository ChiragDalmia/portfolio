"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import ExploreLink from "@/components/ExploreLink";
import { buildCircuit, circuits, clock, points } from "../circuit";
import { CircuitMap, Panel, Results, useProgress } from "../game";
import poster from "../art/pit-wall.webp";
import type { GameHost } from "../host";
import { rules as simulator, standingsFor, type Revision } from "../rules";
import { classify, rounds, validSeason, type Call, type Season } from "./strategy";
import { useSound } from "../sound";

import "./pit-wall.css";

const StintReview = dynamic(() => import("./Timing").then(module => module.StintReview));
const fresh: Season = [[]];
const RaceControl = dynamic(() => import("./RaceControl"), {
  loading: () => <div className="game preparing" role="status">Loading track…</div>,
});

export default function PitWall({host}:{host?:GameHost}={}) {
  const practice=host?.practice!==undefined;
  const {progress,save,notice,rules,choose,tools,canPlay}=useProgress("pit-wall:1",fresh,validSeason,practice||host?.isolated);
  const [preview,select]=useState<Revision>("original");
  const [confirm,ask]=useState<"reset"|"retry"|null>(null);
  const Surface=host?"section":"main";
  const {stints}=simulator(rules);
  const [active, setActive] = useState(false);
  const sound = useSound();
  const season = progress ?? fresh;
  const index = host?.practice??season.length-1;
  const track = useMemo(() => buildCircuit(index), [index]);
  const calls = practice?season[0]:season[index];
  const round = rounds[index];
  const laps = round.water.length;
  const finished = calls.length === laps;
  const final = season.length === circuits.length;
  const label = `Round ${index+1} of ${circuits.length}`;

  function enter(next: Season,reset=false) {
    if(save(next,reset?"traffic":rules)){ask(null);setActive(true)}
  }

  function commit(call: Call) {
    const next=[...season.slice(0,practice?0:index),[...calls,call]];
    if(!save(next)){setActive(false);return}
    if(calls.length+1===laps){
      setActive(false);
      const results=practice?[simulator(rules).simulate(index,next[0]).at(-1)!]:[];
      if(practice){
        const score=classify(results[0]);
        host?.record("stint-"+index+"-"+rules,score.time);
        host?.result("stint",score,index);
      }else{
        const races=standingsFor(next,rules);
        host?.result("pit-wall-"+rules,races[index],index,races);
      }
    }
  }

  if (active) {
    return (
      <RaceControl host={host} rules={rules} track={track} calls={calls} replay={finished} notice={notice} sound={sound}
        commit={commit} exit={() => setActive(false)} />
    );
  }

  function report() {
    const races = practice?[classify(simulator(rules).simulate(index,calls).at(-1)!)]:standingsFor(season,rules);
    const result = races[practice?0:index];
    const rank = result.order.indexOf(0);
    const stops = stints(index,calls);
    return (
      <div className="report">
        <Panel label="Pit Wall race results">
          <span className="kicker">{track.name} · Round {index+1}</span>
          <h1>{rank ? `Finished P${rank+1}` : "Race won!"}</h1>
          <p>{points[rank]} {rank === points.length-1 ? "point" : "points"} · {clock(result.time)} · Best {clock(result.bestLap)}</p>
          {stops.length ? <>
            <h2 className="stint-title">Stops vs staying out</h2>
            <StintReview classic={rules==="original"} stops={stops} />
          </> : <p className="muted">No stops · {calls[0].tire} to the flag</p>}
          {!practice&&<details className="insight" open={final}>
            <summary>Championship</summary>
            <Results races={races}>
              {!final && <p className="muted">Up next · {circuits[index+1].name}</p>}
            </Results>
          </details>}
          <div className="actions">
            <button className="go" onClick={() => practice?enter(fresh):final?ask("reset"):enter([...season,[]])}>
              {practice?"Try another stint":final?"New campaign":"Next round"}
            </button>
            <button className="quiet" onClick={() => setActive(true)}>Watch replay</button>
            {!practice&&<button className="quiet" onClick={()=>ask("retry")}>Retry race</button>}
          </div>
          {confirm&&<div className="actions"><p>{confirm==="reset"?"Start a new season with traffic and warm-up?":"Clear this round and keep the previous results?"}</p>
            <button className="quiet" onClick={()=>ask(null)}>Cancel</button>
            <button className="go" onClick={()=>enter(confirm==="reset"?fresh:[...season.slice(0,index),[]],confirm==="reset")}>Confirm</button></div>}
          {tools}
          {notice&&<p className="notice">{notice}</p>}
        </Panel>
      </div>
    );
  }

  return (
    <Surface className="game intro pit-intro">
      <Image className="poster" src={poster} alt="" fill placeholder="blur" sizes="(orientation: portrait) 100vh, 100vw" loading="eager" fetchPriority="high" />
      <header>
        {host?<button className="back" onClick={host.leave}>Return to city</button>:<ExploreLink className="back" href="/explore">Explore</ExploreLink>}
        {sound.button}
      </header>
      {choose?<div className="report"><Panel label="Select season rules">
        <span className="kicker">Pit Wall · Existing save</span>
        <h1>Which rules did you play?</h1>
        <p>This save has no matching rules label. The original season used fixed rival plans. The newer version includes warm-up and traffic. Preview both before continuing.</p>
        {(["original","traffic"] as const).map(v=>{
          const history=standingsFor(season,v);
          return <div key={v}>
            <button className={preview===v?"go":"quiet"} aria-pressed={preview===v} onClick={()=>select(v)}>{v==="original"?"Original rules":"Warm-up & traffic"}</button>
            {history.map((result,i)=><p key={i}>{circuits[i].name} · {season[i].length?"P"+(result.order.indexOf(0)+1)+" · "+clock(result.time):"On the grid"}</p>)}
          </div>;
        })}
        <div className="actions"><button className="go" onClick={()=>save(season,preview,true)}>Continue with {preview==="original"?"original":"newer"} rules</button></div>
        {tools}{notice&&<p className="notice">{notice}</p>}
      </Panel></div>:finished&&canPlay ? report() : (
        <section className="brief">
          <span className="kicker">{practice?"Single stint · practice":label} · {rules==="original"?"Original rules":"Warm-up & traffic"}</span>
          <h1 className="billboard">Pit Wall</h1>
          <div className="round">
            <CircuitMap track={track} />
            <div>
              <strong>{track.name}</strong>
              <span>{laps} laps · {round.tip}</span>
            </div>
          </div>
          <div className="actions">
            <button className="go" disabled={!canPlay} onClick={() => {if(save(season,rules))setActive(true)}}>
              {!progress ? "Loading…" : calls.length ? `Resume lap ${calls.length+1}` : "Start race"}
              <i className="arrow" aria-hidden="true" />
            </button>
          </div>
          <p className="keys">Choose tires. Time your stops. Beat five rivals.</p>
          <details className="insight">
            <summary>How to play</summary>
            <p>Each lap pauses for your call. The first set is free. A stop here costs {round.pit}s{rules==='traffic'?', plus warm-up and traffic':''}.</p>
            <p>Push for speed or save tire life. Check Timing for the weather and gaps. Most points over three rounds wins.</p>
          </details>
          {notice && <p className="notice">{notice}</p>}
          {tools}
        </section>
      )}
    </Surface>
  );
}
