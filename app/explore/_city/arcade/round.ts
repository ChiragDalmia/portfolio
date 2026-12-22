import { useEffect, useRef, useState } from "react";
import { stamp } from "../../../../city/cabinets";
import type { Runtime } from "../runtime";
import { beat } from "./juice";
import type { Round } from "./types";

// One play of a cabinet: its clock, its result and the record it leaves.
export function useRound(r: Runtime, n: number, limit = 0) {
  const [step, mode] = useState(r.setting.reduced || r.setting.patient), [playing, play] = useState(false);
  const [round, ended] = useState<Round>(), [attempt, reset] = useState(0), [now, update] = useState(0);
  const began = useRef(0), done = useRef(false);
  const finish = (score: number, won: boolean, text: string) => {
    if (done.current) return;
    done.current = true;
    beat(r, won ? "win" : "lose");
    if (won) { stamp(r.p, n, score, step && limit > 0); r.checkpoint(); r.notify(); }
    ended({ score, text, won });
  };
  useEffect(() => {
    if (!playing || round || step || !limit) return;
    const timer = window.setInterval(() => {
      if (document.hidden) { began.current += 100; return; }
      const elapsed = (performance.now()-began.current)/1000;
      update(elapsed);
      if (elapsed >= limit && !done.current) {
        done.current = true;
        beat(r, "lose");
        ended({ won: false, score: 0, text: "The shift ended. Try step mode to play without a clock." });
      }
    }, 100);
    return () => clearInterval(timer);
  }, [playing, round, step, limit, r]);
  return {
    step, mode, playing, round, attempt, now, finish,
    start() { if (!playing) { began.current = performance.now(); play(true); } },
    again() { reset(i => i+1); done.current = false; play(false); ended(undefined); update(0); },
  };
}
