import type { GameHost } from "../host";
import { Presentation,Quality } from "../../../city/time";
import { ghostHz,passenger } from "./practice";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState, type PointerEvent } from "react";
import ExploreLink from "@/components/ExploreLink";
import { clamp, clock, drivers, type Circuit } from "../circuit";
import { CircuitMap, Panel } from "../game";
import { controller, rumble } from "../pad";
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
// Triggers and stick are analogue. Keys and thumbs still count beside them.
function blend(held: Controls, pad: Gamepad): Controls {
  const x = pad.axes[0] ?? 0, stick = Math.sign(x)*Math.max(0,Math.abs(x)-.12)/.88;
  const turn = Number(pad.buttons[15]?.pressed)-Number(pad.buttons[14]?.pressed) || stick*(.55+.45*Math.abs(stick));
  const pull = (i: number) => { const v = pad.buttons[i]?.value ?? 0; return v > .06 ? v : 0; };
  return {
    gas: Math.max(Number(held.gas),pull(7)), brake: Math.max(Number(held.brake),pull(6)),
    left: Math.max(Number(held.left),-turn), right: Math.max(Number(held.right),turn),
    boost: held.boost || !!pad.buttons[0]?.pressed || !!pad.buttons[5]?.pressed, touch: held.touch,
  };
}
const keys: Record<string, Action> = {
  ArrowUp: "gas", KeyW: "gas", ArrowDown: "brake", KeyS: "brake",
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", Space: "boost",
};

function dashboard(r: Race, delay: number) {
  const p = r.cars[0], rank = order(r), place = rank.indexOf(0), rival = r.cars[rank[place-1] ?? rank[1]];
  return {
    gap: r.qualifying || !r.time || p.finish ? "" : `${place ? "+" : "-"}${(Math.abs(rival.s-p.s)/Math.max(12,p.speed)).toFixed(1)} ${drivers[rival.id].name}`,
    cars: (r.qualifying ? [p] : r.cars).map(c => c.s),
    speed: Math.round(p.speed*3.6), lap: clamp(1+Math.floor(p.s/r.track.length),1,r.laps),
    position: place+1, energy: Math.round(r.energy*100), boosting: r.boosting,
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
    const own=new Quality(matchMedia("(pointer: coarse)").matches?30:60,60),budget=host?.quality??own;
    const trace:number[]=[];
    const reduced=()=>motion.matches||!!host?.reduced;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const race = startRace(track,grid);
    const tape: Frame[] = [];
    let view: ReturnType<typeof import("./scene").createView> = null;
    let active = true, raf = 0, last = 0, delta = 0, ticks = 0;
    const countdown = 2.7;
    let delay = film ? 0 : countdown, elapsed = 0, impact = 0, outro = 0;
    // The button that started the race should not also spend the boost.
    let armed = !controller()?.buttons[0]?.pressed;
    let result: RaceResult | undefined;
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

      let frame: Frame, shot = 0, phase = 0, intro = 0;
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
      } else if (result) {
        // Coast under the flag before the results come up.
        outro += dt;
        if (outro > 1.9) { finishRace(result,tape,trace); return; }
        for (const c of race.cars) { c.s += c.speed*dt*.75; c.speed *= Math.exp(-dt*.5); c.throttle = 0; }
        race.impact = 0; race.boosting = false;
        frame = race; shot = 4; phase = outro/1.9;
      } else {
        const lights = Math.ceil(delay);
        delta += Math.max(0,dt-delay);
        delay = Math.max(0,delay-dt);
        if (lights !== Math.ceil(delay)) {
          light(!delay);
          if (!reduced()) rumble(delay ? 0 : .5,.3,delay ? 60 : 180);
        }
        intro = delay/countdown;
        const pad = controller();
        armed ||= !pad?.buttons[0]?.pressed;
        const input = pad && armed ? blend(control.current,pad) : control.current;
        while (delta >= tick && !race.cars[0].finish) {
          if(practice&&!host?.passenger&&ticks%Math.round(1/(tick*ghostHz))===0&&trace.length<2160)
            trace.push(+race.cars[0].s.toFixed(2),+race.cars[0].x.toFixed(2));
          advance(race,host?.passenger?passenger(race):input);
          delta -= tick;
          if (++ticks % Math.round(1/(tick*filmRate)) === 0) {
            tape.push(capture(race));
            if (tape.length > filmRate*14) tape.shift();
          }
        }
        if (race.cars[0].finish) {
          tape.push(capture(race));
          result = finish(race);
          if (reduced()) { finishRace(result,tape,trace); return; }
          view.cheer();
          rumble(.3,.6,260,control.current.touch);
          setHud(old => ({ ...old, lights: 0, gap: "", time: clock(result!.time), hint: grid ? `P${result!.order.indexOf(0)+1}` : clock(result!.time) }));
        }
        frame = race;
        const { x, slip, speed } = race.cars[0];
        if (!reduced()) {
          if (race.impact > impact+.05) rumble(.8,.5,170,control.current.touch);
          else if (Math.abs(x) > 8.8 && speed > 8) rumble(.4,.2,90);
          else if (Math.abs(x) > 7.9 && speed > 8) rumble(.12,.45,70);
          else if (slip > .3) rumble(.05,.2+slip*.3,90);
        }
        impact = race.impact;
        if (!result && (now-elapsed >= 75 || !elapsed || lights !== Math.ceil(delay))) {
          setHud(dashboard(race,delay));
          elapsed = now;
        }
      }
      view.draw(frame,reduced(),shot,phase,dt,intro);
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
        own.level = view.level;
        await Promise.race([view.ready(),new Promise(done => window.setTimeout(done,5000))]);
        if (!active) return;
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
            {hud.gap && <span className="gap">{hud.gap}</span>}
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
                <p>WASD also works. On a controller, use the triggers, left stick and A to boost. On touch, slide between pedals. Follow a rival or brake to recharge boost.</p>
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
