"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import ExploreLink from "@/components/ExploreLink";
import { clamp, clock, type Circuit, type Result } from "../circuit";
import { CircuitMap, Panel } from "../game";
import { advance, capture, finish, guide, idle, order, replay, startRace, tick, type Controls, type Frame, type Race } from "./drive";
import { motor } from "./motor";

type Props = {
  track: Circuit;
  grid?: number[];
  film?: Frame[];
  sound: boolean;
  setSound: (next: boolean) => void;
  onFinish: (result: Result, film: Frame[]) => void;
  exit: () => void;
};

const keys: Record<string, keyof Controls> = {
  ArrowUp: "gas", KeyW: "gas", ArrowDown: "brake", KeyS: "brake",
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", Space: "boost",
};

function dashboard(r: Race, delay: number) {
  const player = r.cars[0];
  const cars = r.qualifying ? [player.s] : r.cars.map(c => c.s);
  return {
    cars, speed: Math.round(player.speed * 3.6), lap: clamp(1 + Math.floor(player.s / r.track.length),1,r.laps),
    position: order(r).indexOf(0)+1, energy: Math.round(r.energy*100), boosting: r.boosting,
    time: clock(r.time), lights: Math.ceil(delay),
    hint: !r.time ? "" : player.speed < 1 ? "Hold gas to drive" : guide(r),
  };
}

function SpeedInk() {
  return (
    <svg className="speed-ink" aria-hidden="true" viewBox="0 0 1000 600" preserveAspectRatio="none">
      {Array.from({ length: 51 }, (_, i) => (
        <path key={i} transform={`rotate(${i*137.5} 500 292)`}
          d={`M1140 274L${735 + i*79%195} ${289+i%5}l${58+i%42} -1 -20 2 93 2 -44 1L1170 296Z`}
          fill={i%6 ? "#fffdf1" : "#ffdb65"} opacity={.16+(i%5)*.14} />
      ))}
    </svg>
  );
}

export default function Session({ track, grid, film, sound, setSound, onFinish, exit }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const control = useRef<Controls>({ ...idle });
  const [status, setStatus] = useState<"loading" | "running" | "unavailable" | "lost" | "error">("loading");
  const [paused, setPaused] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [hud, setHud] = useState(() => dashboard(startRace(track,grid),3));
  const engine = useRef<ReturnType<typeof motor> | null>(null);
  const main = useRef<HTMLElement>(null);
  const pausedNow = useRef(false);

  function pause(value: boolean) {
    pausedNow.current = value;
    setPaused(value);
    control.current = { ...idle };
    if (value) engine.current?.update(0,false,false);
    else main.current?.focus({ preventScroll: true });
  }

  function restart() {
    pause(false);
    setStatus("loading");
    setAttempt(n => n+1);
  }

  const finishRace = useEffectEvent(onFinish);
  const closeReplay = useEffectEvent(exit);
  const updateAudio = useEffectEvent((frame: Frame) => {
    if (sound && !engine.current) {
      try { engine.current = motor(); }
      catch { setSound(false); }
    }
    engine.current?.update(frame.cars[0].speed, frame.boosting, sound);
  });

  useEffect(() => {
    const surface = canvas.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const race = startRace(track, grid);
    const tape: Frame[] = [];
    let view: ReturnType<typeof import("./scene").createView> = null;
    let active = true, raf = 0, last = 0, delta = 0, ticks = 0;
    let delay = film ? 0 : 2.9, elapsed = 0, slow = 0;
    const key = (e: KeyboardEvent) => {
      if (!active || !view || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.code === "Escape" || e.code === "KeyP") {
        if (e.type === "keydown" && !e.repeat) pause(!pausedNow.current);
        return;
      }
      const action = keys[e.code];
      if (!action || pausedNow.current || film) return;
      if (e.code === "Space" && e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      control.current[action] = e.type === "keydown";
    };
    const blur = () => { if (view && active) pause(true); };
    const hide = () => { if (document.hidden) blur(); };
    const lost = (event: Event) => {
      event.preventDefault();
      active = false;
      pause(false);
      engine.current?.update(0,false,false);
      setStatus("lost");
    };

    function animate(now: number) {
      if (!view || !active) return;
      const dt = last ? Math.min((now - last) / 1000, .15) : 0;
      last = now;
      if (pausedNow.current) {
        raf = requestAnimationFrame(animate);
        return;
      }
      if (dt > .038) slow++;
      else slow = Math.max(0, slow-1);
      if (slow > 20) { view.reduceQuality(); slow = 0; }

      let frame: Frame, shot = 0, phase = 0;
      if (film) {
        elapsed += dt;
        const at = elapsed * 15 * .86;
        if (at >= film.length) { closeReplay(); return; }
        frame = replay(film, at);
        if (!motion.matches) {
          const cut = at/film.length*4;
          shot = [2,3,1,0][Math.floor(cut)];
          phase = cut % 1;
        }
      } else {
        delay = Math.max(0, delay-dt);
        if (!delay) delta += dt;
        while (delta >= tick && !race.cars[0].finish) {
          const input = control.current;
          advance(race, input.boost ? { ...input, gas: true } : input);
          delta -= tick;
          if (++ticks % 4 === 0) {
            tape.push(capture(race));
            if (tape.length > 210) tape.shift();
          }
        }
        if (race.cars[0].finish) {
          tape.push(capture(race));
          finishRace(finish(race),tape);
          return;
        }
        frame = race.qualifying ? capture(race) : race;
        if (now - elapsed >= 75 || !elapsed) {
          setHud(dashboard(race,delay));
          elapsed = now;
        }
      }
      view.draw(frame,motion.matches,shot,phase);
      updateAudio(frame);
      raf = requestAnimationFrame(animate);
    }

    async function load() {
      try {
        const { createView } = await import("./scene");
        if (!active) return;
        view = createView(surface,track);
        if (!view) { setStatus("unavailable"); return; }
        setStatus("running");
        main.current?.focus({ preventScroll: true });
        if (document.hidden) pause(true);
        raf = requestAnimationFrame(animate);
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
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown",key);
      window.removeEventListener("keyup",key);
      window.removeEventListener("blur",blur);
      document.removeEventListener("visibilitychange",hide);
      surface.removeEventListener("webglcontextlost",lost);
      view?.dispose();
      engine.current?.close();
      engine.current = null;
    };
  }, [attempt, track, grid, film]);

  function pad(action: keyof Controls, text: string, symbol = text) {
    return (
      <button type="button" className={action} aria-label={text}
        onPointerDown={event => {
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          control.current[action] = true;
        }}
        onLostPointerCapture={() => { control.current[action] = false; }}
        onPointerCancel={() => { control.current[action] = false; }}
        onPointerUp={() => { control.current[action] = false; }}
        onContextMenu={event => event.preventDefault()}
      >{symbol}</button>
    );
  }

  const running = status === "running";
  return (
    <main ref={main} tabIndex={-1} className="game drive" aria-label={film ? "Grand Prix replay" : "Grand Prix"}>
      <h1 className="sr-only">Grand Prix · {track.name}</h1>
      <canvas key={attempt} ref={canvas} aria-label={`3D circuit at ${track.name}`} role="img" />
      {running && !paused && !film && (
        <>
          {hud.boosting && <SpeedInk />}
          <div className="timing">
            <div className="timing-info">
              <strong>{grid ? `P${hud.position}/6` : "Qualifying"}</strong>
              <span>{grid ? `Lap ${hud.lap}/2` : "Flying lap"}</span>
              <div>{hud.time}</div>
            </div>
            <CircuitMap track={track} cars={hud.cars} />
          </div>
          <div className="gauge">
            <strong>{hud.speed}</strong> km/h
            <div className="energy" role="meter" aria-label="Boost" aria-valuenow={hud.energy} aria-valuemin={0} aria-valuemax={100}><i style={{width: hud.energy+"%"}} /></div>
            <span>Boost</span>
          </div>
          <div className="signal" role="status">
            {hud.lights > 0 ? <strong>{hud.lights}</strong> : hud.hint && <span>{hud.hint}</span>}
          </div>
          <div className="pads" aria-label="Driving controls">
            <div>{pad("left","Steer left","‹")}{pad("right","Steer right","›")}</div>
            <div>{pad("boost","Boost")}{pad("brake","Brake")}{pad("gas","Gas")}</div>
          </div>
        </>
      )}
      {running && !paused && (
        <div className="drive-actions">
          {film && <button className="quiet" onClick={exit}>End replay</button>}
          <button className="quiet" onClick={() => pause(true)}>Pause</button>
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
              <h2>Paused</h2>
              <p>{track.name} · {film ? "Replay" : grid ? "Race" : "Qualifying"}</p>
              {!film && <p className="muted">Hold Gas or ↑ to accelerate. Steer with ← and →. Brake with ↓. Boost with Space. W, A, S and D also work.</p>}
              <div className="actions">
                <button className="go" onClick={() => pause(false)}>Resume</button>
                <button className="quiet" onClick={restart}>Restart {film ? "replay" : grid ? "race" : "qualifying"}</button>
                <button className="quiet" aria-pressed={sound} onClick={() => setSound(!sound)}>Sound {sound ? "on" : "off"}</button>
                <button className="quiet" onClick={exit}>{film ? "End replay" : "Back to briefing"}</button>
                <ExploreLink href="/explore" className="back">Exit to Explore</ExploreLink>
              </div>
            </Panel>
          ) : (
            <Panel label="Graphics unavailable">
              <h2>{status === "unavailable" ? "WebGL 2 is unavailable" : status === "lost" ? "Graphics interrupted" : "Circuit couldn’t load"}</h2>
              <p role="alert">{status === "unavailable" ? "Grand Prix needs a browser with WebGL 2. You can still play Pit Wall or take the portfolio tour." : "Your completed sessions are saved. Retry this session or return to Explore."}</p>
              <div className="actions">
                <button className="go" onClick={restart}>Retry</button>
                <Link href="/explore/pit-wall" className="quiet" prefetch={false}>Play Pit Wall</Link>
                <ExploreLink href="/explore" className="back">Explore</ExploreLink>
              </div>
            </Panel>
          )}
        </div>
      )}
    </main>
  );
}
