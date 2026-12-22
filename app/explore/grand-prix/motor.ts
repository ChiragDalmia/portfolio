import type { Frame } from "./drive";
import type { Race } from "../_sound/race";
import { kit } from "../sound";

// The car's sound arrives a moment after it is asked for. Until then it is silent.
export function motor(context: AudioContext) {
  let race: Race | undefined, gone = false;
  void kit(context).then(k => { if (!gone) race = k.race(); }).catch(() => {});
  return {
    update(frame: Frame) { race?.update(frame); },
    mute() { race?.mute(); },
    dispose() { gone = true; race?.dispose(); },
  };
}
