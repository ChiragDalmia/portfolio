"use client";

import { useEffect, useState } from "react";
import type { Kit } from "./_sound/kit";

// Create the context inside a real gesture, including on iOS. Leaving an
// experience releases its entire graph. No audio or samples load by default.
export const audioContext = () => new AudioContext({ latencyHint: "interactive" });

export function useSound() {
  const [audio, setAudio] = useState<AudioContext | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => () => { void audio?.close(); }, [audio]);

  function toggle() {
    if (audio) { setAudio(null); return; }
    try {
      const context = audioContext();
      setAudio(context);
      void context.resume().then(() => chime(context, [440,660])).catch(() => {
        setAudio(null);
        setFailed(true);
      });
    } catch { setFailed(true); }
  }

  const button = (
    <button type="button" className="sound" aria-pressed={!!audio} disabled={failed} onClick={toggle}>
      <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 9h4l5-4v14l-5-4H3z" />
        <path d={audio ? "M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" : "m16 10 5 5m0-5-5 5"} />
      </svg>
      Sound {failed ? "unavailable" : audio ? "on" : "off"}
    </button>
  );
  return { audio, button, toggle };
}

// One mixer for each context, fetched only once there is something to hear.
const kits = new WeakMap<AudioContext, Promise<Kit>>();
export function kit(context: AudioContext) {
  let ready = kits.get(context);
  if (!ready) kits.set(context, ready = import("./_sound/kit").then(m => m.open(context)));
  return ready;
}
export function chime(context: AudioContext | null, notes: number[]) {
  if (context?.state === "running") void kit(context).then(k => k.ring(notes)).catch(() => {});
}
