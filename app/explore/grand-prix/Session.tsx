import type { GameHost } from "../host";
import { Presentation,Quality } from "../../../city/time";
import { ghostHz,passenger } from "./practice";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState, type PointerEvent } from "react";
import ExploreLink from "@/components/ExploreLink";
import { clamp, clock, type Circuit } from "../circuit";
import { CircuitMap, Panel } from "../game";
import { chime, type useSound } from "../sound";
import { advance, capture, filmRate, finish, guide, idle, order, replay, startRace, tick,
  type Controls, type Frame, type Race, type RaceResult } from "./drive";
import { motor } from "./motor";

type Props = {
  track: Circuit;
  host?: GameHost;
  practice?: boolean;
  ghost?: number[];
  grid?: number[];
  film?: Frame[];
  sound: ReturnType<typeof useSound>;
  onFinish: (result: RaceResult, film: Frame[],trace:number[]) => void;
  exit: () => void;
};

type Action = Exclude<keyof Controls, "touch">;
const keys: Record<string, Action> = {
  ArrowUp: "gas", KeyW: "gas", ArrowDown: "brake", KeyS: "brake",
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", Space: "boost",
};

function dashboard(r: Race, delay: number) {
  const p = r.cars[0];
  return {
    cars: (r.qualifying ? [p] : r.cars).map(c => c.s),
    speed: Math.round(p.speed*3.6), lap: clamp(1+Math.floor(p.s/r.track.length),1,r.laps),
    position: order(r).indexOf(0)+1, energy: Math.round(r.energy*100), boosting: r.boosting,
    time: clock(r.time), lights: Math.ceil(delay),
    hint: !r.time ? "" : p.speed < 1 && !p.throttle ? "Hold gas" : guide(r),
  };
}

export default function Session({ track, grid, film, sound, onFinish, exit,host,practice,ghost }: Props) {
  const Surface=host?"section":"main";
  const canvas = useRef<HTMLCanvasElement>(null);
  const main = useRef<HTMLElement>(null);
  const control = useRef<Controls>({ ...idle });
  const pointers = useRef(new Map<number,Action>());
  const [status, setStatus] = useState<"loading" | "running" | "unavailable" | "lost" | "error">("loading");
  const [paused, setPaused] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [hud, setHud] = useState(() => dashboard(startRace(track,grid),3));
  const engine = useRef<ReturnType<typeof motor> | null>(null);
  const pausedNow = useRef(false);
  const resume = useRef<(() => void) | null>(null);
  const { audio } = sound;

  function pause(value: boolean) {
    const wasPaused = pausedNow.current;
    pausedNow.current = value;
    setPaused(value);
    pointers.current.clear();
    control.current = { ...idle };
    if (value) engine.current?.mute();
    else {
      main.current?.focus({ preventScroll: true });
      if (wasPaused) resume.current?.();
    }
  }

  function restart() {
    pause(false);
    setStatus("loading");
    setAttempt(n => n+1);
  }

  const finishRace = useEffectEvent(onFinish);
  const closeReplay = useEffectEvent(exit);
  const light = useEffectEvent((go: boolean) => chime(audio, go ? [880,1320] : [440]));

  useEffect(() => {
    if (!audio) return;
    const player = motor(audio);
    engine.current = player;
    return () => { player.dispose(); engine.current = null; };
  }, [audio]);

  useEffect(() => {
    const surface=host?.surface??canvas.current!;
    const limiter=new Presentation();
    const budget=host?.quality??new Quality(matchMedia("(pointer: coarse)").matches?30:60);
    const trace:number[]=[];
    const reduced=()=>motion.matches||!!host?.reduced;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const race = startRace(track,grid);
    const tape: Frame[] = [];
    let view: ReturnType<typeof import("./scene").createView> = null;
    let active = true, raf = 0, last = 0, delta = 0, ticks = 0;
    let delay = film ? 0 : 2.7, elapsed = 0;
    const key = (e: KeyboardEvent) => {
      if (!active || !view || e.altKey || e.ctrlKey || e.metaKey||e.isComposing||e.target instanceof HTMLElement&&e.target.closest("input,select,textarea,[contenteditable=true]")) return;
      if (e.code === "Escape" || e.code === "KeyP") {
        e.preventDefault();
        if (e.type === "keydown" && !e.repeat) pause(!pausedNow.current);
        return;
      }
      const action = keys[e.code];
      if (!action || pausedNow.current || film) return;
      if (e.code === "Space" && e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      control.current.touch = false;
      control.current[action] = e.type === "keydown";
    };
    const blur = () => { if (view && active) pause(true); };
    const hide = () => { if (document.hidden) blur(); };
    const lost = (event: Event) => {
      event.preventDefault();
      active = false;
      pause(false);
      engine.current?.mute();
      setStatus("lost");
    };

    function animate(now: number) {
      raf = 0;
      if (!view || !active || pausedNow.current) return;
      if(!limiter.due(now,budget.fps,!last)){raf=requestAnimationFrame(animate);return}
      const work=performance.now(),interval=last?now-last:0;
      const dt=clamp(interval/1000,0,.1);
      last=now;

      let frame: Frame, shot = 0, phase = 0;
      if (film) {
        elapsed += dt;
        const at = elapsed * filmRate * .86;
        if (at >= film.length) { closeReplay(); return; }
        frame = replay(film, at);
        if (!reduced()) {
          const cut = at/film.length*4;
          shot = [2,3,1,0][Math.floor(cut)];
          phase = cut % 1;
        }
      } else {
        const lights = Math.ceil(delay);
        delta += Math.max(0,dt-delay);
        delay = Math.max(0,delay-dt);
        if (lights !== Math.ceil(delay)) light(!delay);
        while (delta >= tick && !race.cars[0].finish) {
          if(practice&&!host?.passenger&&ticks%Math.round(1/(tick*ghostHz))===0&&trace.length<2160)
            trace.push(+race.cars[0].s.toFixed(2),+race.cars[0].x.toFixed(2));
          advance(race,host?.passenger?passenger(race):control.current);
          delta -= tick;
          if (++ticks % Math.round(1/(tick*filmRate)) === 0) {
            tape.push(capture(race));
            if (tape.length > filmRate*14) tape.shift();
          }
        }
        if (race.cars[0].finish) {
          tape.push(capture(race));
          finishRace(finish(race),tape,trace);
          return;
        }
        frame = race;
        if (now-elapsed >= 75 || !elapsed || lights !== Math.ceil(delay)) {
          setHud(dashboard(race,delay));
          elapsed = now;
        }
      }
      view.draw(frame,reduced(),shot,phase,dt);
      if(interval&&budget.observe(interval,performance.now()-work))view.quality(budget.level);
      engine.current?.update(frame);
      raf = requestAnimationFrame(animate);
    }

    async function load() {
      try {
        const { createView } = await import("./scene");
        if (!active) return;
        view = createView(surface,track,!film ? !grid : film[0].qualifying,race.line,host,film?undefined:ghost);
        if (!view) { setStatus("unavailable"); return; }
        setStatus("running");
        main.current?.focus({ preventScroll: true });
        if (document.hidden) pause(true);
        resume.current = () => {
          last = 0;
          if (!raf) raf = requestAnimationFrame(animate);
        };
        resume.current();
      } catch {
        if (active) setStatus("error");
      }
    }
    window.addEventListener("keydown",key);
    window.addEventListener("keyup",key);
    window.addEventListener("blur",blur);
    document.addEventListener("visibilitychange",hide);
    surface.addEventListener("webglcontextlost",lost);
    void load();
    return () => {
      active = false;
      resume.current = null;
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown",key);
      window.removeEventListener("keyup",key);
      window.removeEventListener("blur",blur);
      document.removeEventListener("visibilitychange",hide);
      surface.removeEventListener("webglcontextlost",lost);
      view?.dispose();
      host?.release();
    };
  }, [attempt, track, grid, film, host, practice, ghost]);

  // Each thumb owns one action. Slide from gas to brake or between arrows
  // without releasing the other thumb, even when the pointer leaves a pad.
  function hold(id: number, action?: Action) {
    const held = pointers.current, previous = held.get(id);
    if (previous === action) return;
    if (action) held.set(id,action);
    else held.delete(id);
    const display = (which: Action, pressed: boolean) => {
      control.current[which] = pressed;
      main.current?.querySelector(`[data-pad="${which}"]`)?.toggleAttribute("data-held",pressed);
    };
    if (previous) display(previous,Array.from(held.values()).includes(previous));
    if (action) display(action,true);
    control.current.touch = true;
  }

  function pad(action: Action, label: string, symbol = label) {
    const release = (e: PointerEvent) => hold(e.pointerId);
    return (
      <button type="button" className={action} data-pad={action} aria-label={label}
        onPointerDown={e => {
          e.preventDefault();
          if (e.isTrusted) e.currentTarget.setPointerCapture(e.pointerId);
          hold(e.pointerId,action);
        }}
        onPointerMove={e => {
          if (!pointers.current.has(e.pointerId)) return;
          const hit = document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>("[data-pad]");
          if (hit) hold(e.pointerId,hit.dataset.pad as Action);
        }}
        onPointerUp={release} onLostPointerCapture={release} onPointerCancel={release}
        onContextMenu={e => e.preventDefault()}
      >{symbol}</button>
    );
  }

  const running = status === "running";
  return (
    <Surface ref={main} tabIndex={-1} className="game drive" aria-label={film ? "Grand Prix replay" : "Grand Prix"}>
      <h1 className="sr-only">Grand Prix · {track.name}</h1>
      {!host&&<canvas key={attempt} ref={canvas} aria-label={`3D circuit at ${track.name}`} role="img" />}
      {running && !paused && !film && (
        <>
          <div className="timing">
            <strong>{grid ? `P${hud.position}` : host?.passenger?"Passenger":practice?"Practice":"Qualifying"}</strong>
            <span>{grid ? `Lap ${hud.lap}/2` : hud.time}</span>
          </div>
          <div className="gauge">
            <strong>{hud.speed}</strong> km/h
            <div className="energy" role="meter" aria-label="Boost" aria-valuenow={hud.energy} aria-valuemin={0} aria-valuemax={100}>
              <i style={{transform: `scaleX(${hud.energy/100})`}} />
            </div>
            <span>{hud.boosting ? "Boosting" : "Boost"}</span>
          </div>
          <div className="signal" role="status">
            {hud.lights > 0 ? (
              <strong><span className="sr-only">{hud.lights}</span>{[3,2,1].map(n => <i key={n} data-lit={n >= hud.lights} />)}</strong>
            ) : hud.hint && <span data-alert={hud.hint === "Brake"}>{hud.hint}</span>}
          </div>
          {!host?.passenger&&<div className="pads" aria-label="Driving controls">
            <div>{pad("left","Steer left","‹")}{pad("right","Steer right","›")}</div>
            <div>{pad("boost","Boost")}{pad("brake","Brake")}{pad("gas","Gas")}</div>
          </div>}
        </>
      )}
      {running && !paused && (
        <div className="drive-actions">
          {film && <button className="quiet" onClick={exit}>End replay</button>}
          <button className="pause" aria-label="Pause" onClick={() => pause(true)}><i /></button>
        </div>
      )}
      {film && running && <div className="replay-strip">Replay · {track.name}</div>}
      {(!running || paused) && (
        <div className="shade">
          {status === "loading" ? (
            <Panel label="Loading circuit">
              <h2>{track.name}</h2><p role="status">Preparing the circuit…</p>
              <div className="actions"><button className="quiet" onClick={exit}>Cancel</button></div>
            </Panel>
          ) : paused ? (
            <Panel label="Paused">
              <span className="kicker">{track.name} · {film ? "Replay" : grid ? "Race" : "Qualifying"}</span>
              <h2>Paused</h2>
              {!film && <div className="round">
                <CircuitMap track={track} cars={hud.cars} />
                <div><strong>{grid ? `P${hud.position} · Lap ${hud.lap}/2` : "Flying lap"}</strong>
                  <span>{hud.time} · Boost {hud.energy}%</span></div>
              </div>}
              <div className="actions">
                <button className="go" onClick={() => pause(false)}>Resume</button>
                <button className="quiet" onClick={restart}>Restart</button>
                {sound.button}
              </div>
              {!film && <details className="insight"><summary>Controls</summary>
                <p>↑ Gas · ↓ Brake · ← → Steer · Space Boost</p>
                <p>WASD also works. On touch, slide between pedals. Follow a rival or brake to recharge boost.</p>
              </details>}
              <div className="actions">
                <button className="quiet" onClick={exit}>{film ? "End replay" : "Back to grid"}</button>
                {host?<button className="back" onClick={host.leave}>Return to city</button>:<ExploreLink href="/explore" className="back">Explore</ExploreLink>}
              </div>
            </Panel>
          ) : (
            <Panel label="Graphics unavailable">
              <h2>{status === "unavailable" ? "WebGL 2 is unavailable" : status === "lost" ? "Graphics interrupted" : "Circuit couldn’t load"}</h2>
              <p role="alert">{status === "unavailable" ? "Grand Prix needs WebGL 2. Try Pit Wall or the portfolio tour." : "Your completed sessions are saved."}</p>
              <div className="actions">
                <button className="go" onClick={restart}>Retry</button>
                {host?<a href="/explore/grand-prix" className="quiet" target="_blank" rel="noopener noreferrer">Open standalone race</a>:<Link href="/explore/pit-wall" className="quiet" prefetch={false}>Play Pit Wall</Link>}
                {host?<button className="back" onClick={host.leave}>Return to city</button>:<ExploreLink href="/explore" className="back">Explore</ExploreLink>}
              </div>
            </Panel>
          )}
        </div>
      )}
    </Surface>
  );
}
