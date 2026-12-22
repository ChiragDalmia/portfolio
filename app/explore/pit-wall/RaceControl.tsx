import { useEffect, useMemo, useRef, useState } from "react";
import ExploreLink from "@/components/ExploreLink";
import { drivers, type Circuit } from "../circuit";
import { chime, type useSound } from "../sound";
import { rules as simulator,type Revision } from "../rules";
import type { GameHost } from "../host";
import { compounds, paces, ranking, rounds, suggested, suited, tires, weather,
  type Call, type Pace, type Tire, type Timing } from "./strategy";
import Track, { type Phase, type Running } from "./Track";
import TimingSheet, { deltaText, WeatherIcon } from "./Timing";

type Props = {
  track: Circuit;
  calls: Call[];
  host?: GameHost;
  rules: Revision;
  replay: boolean;
  notice: string;
  sound: ReturnType<typeof useSound>;
  commit: (call: Call) => void;
  exit: () => void;
};

function gap(car: Timing) {
  return car.ahead < 0 ? "Clear track" :
    `${car.gap.toFixed(1)}s behind ${drivers[car.ahead].name}${car.gap<1.8 ? " · Traffic" : ""}`;
}

function Forecast({ water,lap }: { water: number[]; lap: number }) {
  const change = water.findIndex((w,i)=>i>lap && weather(w)!==weather(water[lap]));
  return (
    <div className="conditions">
      <WeatherIcon water={water[lap]} />
      <strong>{weather(water[lap])}</strong>
      <span>{change<0 ? lap === water.length-1 ? "Final lap" : "Holding steady" : `${weather(water[change])} · L${change+1}`}</span>
    </div>
  );
}

export default function RaceControl({ track,calls,replay,notice,sound,commit,exit,host,rules }: Props) {
  const {simulate,stints,nextLap}=simulator(rules);
  const Surface=host?"section":"main";
  const { index } = track, { water,pit } = rounds[index];
  const [cursor,setCursor] = useState(0);
  const [moving,setMoving] = useState(() => replay && !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [selecting,setSelecting] = useState(!calls.length);
  const [tire,setTire] = useState<Tire>(()=>suggested(water,calls.length));
  const [pace,setPace] = useState<Pace>(calls.at(-1)?.pace ?? "Race");
  const [live,setLive] = useState<{ rank:number; phase:Phase; running:Running[] }>({ rank:4,phase:"racing",running:[] });
  const [decision,setDecision] = useState<Call | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const controls = useRef<HTMLElement>(null);
  const [timing,setTiming] = useState(false);
  const count = replay ? cursor : calls.length;
  const atEnd = count === water.length;
  const lap = Math.min(count,water.length-1);
  const history = useMemo(()=>simulate(index,calls),[index,calls,simulate]);
  const field = history[count], player = field[0];
  const rank = ranking(field).indexOf(player)+1;
  const stops = useMemo(()=>stints(index,calls.slice(0,count),history),[index,calls,count,history,stints]);
  const stint = stops.at(-1);
  const box = useMemo(()=>nextLap(index,lap,field,{ tire,pace }),[index,lap,field,tire,pace,nextLap]);
  const stay = useMemo(()=>nextLap(index,lap,field,{ tire:"Stay out",pace }),[index,lap,field,pace,nextLap]);
  const projected = box[0];
  const next = replay ? history[count+1] : decision ? decision.tire==="Stay out" ? stay : box : undefined;
  const badGrip = !suited(player.tire,water[lap]) || !stay[0].life;
  const fresh = count===0;
  const preview = !fresh && !decision && !replay;
  const call = replay ? calls[lap] : decision;

  useEffect(() => {
    if (replay && controls.current?.contains(document.activeElement)) return;
    heading.current?.focus({ preventScroll:true });
    window.scrollTo({top:0,behavior:"instant"});
  },[count,replay]);

  useEffect(() => {
    if (selecting && count && !replay) {
      controls.current?.querySelector<HTMLInputElement>(".rubber :checked")?.focus({ preventScroll:true });
    }
  },[selecting,count,replay]);

  function run(tire: Call["tire"]) {
    setDecision({tire,pace});
    setLive({rank,phase:"racing",running:[]});
    setMoving(true);
    chime(sound.audio,[440]);
  }

  function completeLap() {
    if (replay) {
      setCursor(count+1);
      if (count+1===calls.length || matchMedia("(prefers-reduced-motion: reduce)").matches) setMoving(false);
    } else if (decision) {
      commit(decision);
      setTire(suggested(water,count+1));
      setDecision(null);
      setSelecting(false);
      setMoving(false);
      chime(sound.audio,count+1===water.length ? [523,659,784,1047] : [659,880]);
    }
  }

  function split(rank: number, phase: Phase, running: Running[]) {
    if (phase==="exit" && live.phase!=="exit") chime(sound.audio,[554,740]);
    else if (live.running.length && rank!==live.rank) chime(sound.audio,rank<live.rank ? [659,988] : [392,294]);
    setLive({ rank,phase,running });
  }

  function running() {
    const stop = next?.[0];
    const action = live.phase==="service" ? `Fitting ${stop?.tire}` : live.phase==="pit" ? "In pit lane" :
      live.phase==="exit" ? `Rejoined P${stop?.rejoin}` : live.phase==="warming"&&rules!=="original" ? "Warming tires" :
      call?.pace==="Push" ? "Pushing" : call?.pace==="Save" ? "Saving tires" : "Racing";
    return (
      <div className="running">
        <span className="kicker">{moving ? "Live" : "Paused"} · Lap {lap+1}</span>
        <h2>{action}</h2>
        <p>{stop && (live.phase==="exit" ? gap(stop) :
          live.phase==="warming" && stop.traffic ? `Traffic +${stop.traffic.toFixed(1)}s` :
          live.phase==="pit" || live.phase==="service" ? `Pit loss +${pit}s` : `${stop.tire} · ${weather(water[lap])}`)}</p>
        {next && <div className="live-order" aria-hidden="true">{next.map((car,id) => {
          const place = live.running.findIndex(v=>v.id===id), now = live.running[place];
          const spot = place<0 ? ranking(field).indexOf(field[id]) : place;
          return <div key={id} data-you={!id} style={{ transform:`translateY(${spot*100}%)` }}>
            <b>{spot+1}</b><i style={{ background:drivers[id].color }} /><span>{drivers[id].name}</span>
            <u style={{ borderColor:compounds[car.tire].color }} />
            <small>{now?.pit ? "In pit" : spot ? now ? `+${now.gap.toFixed(1)}` : "" : "Leader"}</small>
          </div>;
        })}</div>}
      </div>
    );
  }

  return (
    <Surface className="game pit-wall">
      <header>
        {host?<button className="back" onClick={host.leave}>Return to city</button>:<ExploreLink className="back" href="/explore">Explore</ExploreLink>}
        <div>{sound.button}<button className="quiet" onClick={exit}>{replay ? "Results" : "Briefing"}</button></div>
      </header>
      <div className="desk">
        <section className="broadcast" aria-label="Live race">
          <div className="meeting">
            <div>
              <span className="kicker">Pit Wall · {replay ? "Replay" : `Round 0${index+1}`}</span>
              <h1 tabIndex={-1} ref={heading}>{track.name}</h1>
            </div>
            <TimingSheet classic={rules==="original"} history={history.slice(0,count+1)} water={water} stops={stops} open={timing} onToggle={setTiming} />
          </div>
          <div className="map-stage">
            <Track track={track} water={water[lap]} field={field} target={next}
              preview={preview ? projected.rejoin : undefined} replay={replay} moving={moving && !timing}
              onFinish={completeLap} onSplit={split} />
          </div>
          <div className="ticker" aria-live="polite" aria-atomic="true">
            <b>P{moving || decision ? live.rank : rank}</b>
            <span>Lap {lap+1} / {water.length}</span>
            <span>{(moving || decision) && next ? next[0].tire : fresh ? "Grid" :
              player.pitLoss ? `Rejoined P${player.rejoin}` : `Last ${player.last.toFixed(1)}s`}</span>
            {stint && !moving && !decision && <span className="payoff" data-gain={stint.gain>0}>{deltaText(stint.gain)} <small>vs staying out</small></span>}
          </div>
        </section>
        <section ref={controls} className="calls" aria-label="Strategy">
          <Forecast water={water} lap={lap} />
          {replay ? (
            <div className="film">
              {moving ? running() : <h2>{atEnd ? "Chequered flag" : `Replay · Lap ${lap+1}`}</h2>}
              <label>Laps complete · {cursor}/{calls.length}
                <input type="range" min="0" max={calls.length} value={cursor}
                  onChange={e=>{ setMoving(false); setCursor(+e.target.value); }} />
              </label>
              <button className="go" onClick={()=>{ if (atEnd) setCursor(0); setMoving(!moving); }}>
                {moving ? "Pause replay" : atEnd ? "Play again" : "Play replay"}
              </button>
            </div>
          ) : decision ? (
            <>
              {running()}
              <div className="actions">
                <button className="quiet" onClick={()=>setMoving(!moving)}>{moving ? "Pause" : "Resume"}</button>
                <button className="quiet" onClick={completeLap}>Skip lap</button>
              </div>
            </>
          ) : (
            <>
              <h2>{fresh ? "Starting tires" : selecting ? "Choose tires" : "Pit this lap?"}</h2>
              {selecting ? (
                <fieldset className="rubber">
                  <legend className="sr-only">Tires</legend>
                  {tires.map(type => (
                    <label key={type}>
                      <input type="radio" name="tire" value={type} checked={tire===type} onChange={()=>setTire(type)} />
                      <i style={{borderColor:compounds[type].color}} />
                      {type}<small>{compounds[type].label}</small>
                    </label>
                  ))}
                </fieldset>
              ) : (
                <div className="condition">
                  <div><i style={{borderColor:compounds[player.tire].color}}/>{player.tire} · {Math.round(player.life)}% left</div>
                  <div className="wear"><i style={{width:player.life+"%",background:compounds[player.tire].color}} /></div>
                </div>
              )}
              <fieldset className="pace">
                <legend className="sr-only">Pace</legend>
                {(Object.keys(paces) as Pace[]).map(p=>(
                  <label key={p}><input type="radio" name="pace" value={p} checked={pace===p} onChange={()=>setPace(p)} />{p}</label>
                ))}
              </fieldset>
              <p className="cue" role="status">
                {!suited(selecting?tire:player.tire,water[lap]) ? "Low grip in these conditions" :
                  !(selecting ? projected : stay[0]).life ? "Tires won’t last this lap" :
                  `${Math.round((selecting ? projected : stay[0]).life)}% left after lap ${lap+1}`}
              </p>
              {!fresh && <div className="prediction" aria-live="polite">
                <strong>{selecting ? "Rejoin" : "Pit now →"} P{projected.rejoin}</strong><span>+{pit}s</span>
                <small>{gap(projected)}</small>
              </div>}
              <div className="decide">
                {selecting ? (
                  <>
                    <button className="go" onClick={()=>run(tire)}>{fresh ? "Run lap 1" : `Pit for ${tire}`}<i className="arrow" aria-hidden="true" /></button>
                    {!fresh && <button className="quiet" onClick={()=>setSelecting(false)}>Back</button>}
                  </>
                ) : (
                  <>
                    <button className={badGrip?"quiet":"go"} onClick={()=>run("Stay out")}>Stay out</button>
                    <button className={badGrip?"go":"quiet"} onClick={()=>setSelecting(true)}>Pit this lap</button>
                  </>
                )}
              </div>
            </>
          )}
          {notice && <p className="notice">{notice}</p>}
        </section>
      </div>
    </Surface>
  );
}
