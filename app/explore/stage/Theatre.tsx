"use client";

import { createContext, useContext, useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import type { GameHost } from "../host";
import { prepare } from "./build";
import { Stage, type Show } from "./stage";
import "./stage.css";

const Boards = createContext<Stage | undefined>(undefined);
export type Drag = { phase: "start" | "move" | "end"; dx: number; dy: number; x: number; y: number };

// A real button laid over a prop. The prop carries the look, the button carries
// the name, the focus and every way of pressing it.
export function Hold({ grip, label, onPress, onDrag, onPull, onAim, pressed, disabled, autoFocus, keys, pad: button, go, back }: {
  grip: string; label: string; onPress: () => void; onDrag?: (drag: Drag) => void; onPull?: (x: number, y: number) => boolean; onAim?: () => void;
  pressed?: boolean; disabled?: boolean; autoFocus?: boolean; keys?: string; pad?: number; go?: boolean; back?: boolean;
}) {
  const stage = useContext(Boards), node = useRef<HTMLButtonElement>(null);
  const held = useRef<{ x: number; y: number; id: number; far: boolean } | null>(null), dragged = useRef(false);
  const pull = useEffectEvent((x: number, y: number) => onPull?.(x, y) ?? false);
  useEffect(() => {
    const el = node.current!;
    const pad = (e: Event) => { const [x, y] = (e as CustomEvent<[number, number]>).detail; if (pull(x, y)) e.preventDefault(); };
    el.addEventListener("pad", pad);
    return () => el.removeEventListener("pad", pad);
  }, []);
  useEffect(() => {
    if (autoFocus && stage) node.current?.focus({ preventScroll: true, ...matchMedia("(pointer: coarse)").matches && { focusVisible: false } });
  }, [autoFocus, stage]);
  const drag = (e: React.PointerEvent, phase: Drag["phase"]) => {
    const from = held.current!;
    onDrag?.({ phase, dx: e.clientX-from.x, dy: e.clientY-from.y, x: e.clientX, y: e.clientY });
  };
  const drop = (e: React.PointerEvent) => {
    if (held.current?.id !== e.pointerId) return;
    if (held.current.far) { dragged.current = true; drag(e, "end"); }
    held.current = null;
    delete node.current!.dataset.held;
  };
  return (
    <button ref={node} type="button" className={"hold"+(go ? " go" : "")+(back ? " back" : "")} data-grip={grip} data-keys={keys} data-pad={button}
      aria-label={label} aria-pressed={pressed} aria-keyshortcuts={keys} disabled={disabled}
      onClick={() => { if (!dragged.current) onPress(); dragged.current = false; }}
      onFocus={onAim} onPointerEnter={onAim}
      onKeyDown={e => {
        const x = +(e.key === "ArrowRight")-+(e.key === "ArrowLeft"), y = +(e.key === "ArrowDown")-+(e.key === "ArrowUp");
        if ((x || y) && onPull?.(x, y)) { e.preventDefault(); e.stopPropagation(); }
      }}
      onPointerDown={e => {
        dragged.current = false;
        if (e.button || !onDrag) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.dataset.held = "";
        held.current = { x: e.clientX, y: e.clientY, id: e.pointerId, far: false };
      }}
      onPointerMove={e => {
        const from = held.current;
        if (from?.id !== e.pointerId) return;
        if (!from.far) {
          if (Math.hypot(e.clientX-from.x, e.clientY-from.y) < 6) return;
          from.far = true;
          drag(e, "start");
        }
        drag(e, "move");
      }}
      onPointerUp={drop} onPointerCancel={drop} />
  );
}

export default function Theatre<S extends Show>({ host, make, onShow, children, label }: {
  host?: Pick<GameHost, "surface" | "borrow" | "release" | "small" | "reduced" | "quality" | "flat">;
  make: (stage: Stage) => S; onShow: (show: S, stage: Stage) => void; children: ReactNode; label: string;
}) {
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [stage, set] = useState<Stage>(), [lost, lose] = useState(false);
  const flat = lost || !!host?.flat, own = !host || flat;
  const build = useEffectEvent(async (alive: () => boolean, keep: (stage: Stage) => void) => {
    await prepare(root.current!, flat);
    if (!alive()) return;
    const next = new Stage({ canvas: own ? canvas.current! : host.surface, borrow: own ? undefined : host.borrow, quality: host?.quality, flat,
      small: host?.small ?? matchMedia("(pointer: coarse)").matches, reduced: host?.reduced ?? matchMedia("(prefers-reduced-motion: reduce)").matches });
    keep(next);
    const show = make(next);
    next.moved = () => {
      for (const el of root.current?.querySelectorAll<HTMLElement>("[data-grip]") ?? []) {
        const grip = show.grips[el.dataset.grip!];
        if (!grip) continue;
        const { x, y, w, h } = next.rect(grip), wide = Math.max(48, w), high = Math.max(48, h);
        const spot = [x-(wide-w)/2, y-(high-h)/2, wide, high].map(Math.round), code = spot.join();
        if (el.dataset.spot === code) continue;
        el.dataset.spot = code;
        el.style.transform = `translate(${spot[0]}px,${spot[1]}px)`;
        el.style.width = spot[2]+"px";
        el.style.height = spot[3]+"px";
      }
    };
    await next.open(show);
    if (!alive()) return;
    onShow(show, next);
    set(next);
  });
  useEffect(() => {
    let live = true, held: Stage | undefined;
    const screen = canvas.current, gone = () => { set(undefined); lose(true); };
    void build(() => live, stage => { held = stage; });
    screen?.addEventListener("webglcontextlost", gone);
    return () => {
      live = false;
      screen?.removeEventListener("webglcontextlost", gone);
      held?.dispose();
      if (!own) host?.release();
    };
  }, [host, own, flat]);
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (root.current?.querySelector("dialog[open]")) return;
      root.current?.querySelector<HTMLElement>(`[data-keys="${CSS.escape(e.key.toLowerCase())}"]`)?.click();
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, []);
  return (
    <div ref={root} className="theatre" data-ready={!!stage} aria-label={label} role="group"
      onPointerMove={e => { if (e.pointerType === "mouse") stage?.point(e.clientX/innerWidth*2-1, 1-e.clientY/innerHeight*2); }}>
      {own && <canvas key={String(flat)} ref={canvas} aria-hidden="true" />}
      {!stage && <div className="curtain"><p role="status">{label}</p></div>}
      <Boards value={stage}>{stage && children}</Boards>
    </div>
  );
}
