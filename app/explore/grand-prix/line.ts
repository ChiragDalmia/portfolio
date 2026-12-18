import { clamp, type Circuit } from "../circuit.ts";

export const mechanicalGrip = 29;
export const downforce = .0046;
export const braking = 29;

// Average curvature across a car's approach to the apex, then work backwards
// from each speed limit with v² = u² + 2as. This also covers linked corners.
export function racingLine(track: Circuit) {
  const { samples, step } = track, n = samples.length;
  const corner = samples.map((_, i) => {
    let bend = 0;
    for (let k = -6; k <= 6; k++) bend += samples[(i+k+n)%n].bend * (7 - Math.abs(k));
    return bend / 49;
  });
  const line = corner.map((bend, i) => {
    const before = corner[(i+n-20)%n], after = corner[(i+20)%n];
    const lane = clamp(230*bend - 98*after - 72*before, -4, 4);
    const speed = Math.sqrt(mechanicalGrip / Math.max(.004, Math.abs(bend) - downforce));
    return { bend, lane, speed: Math.min(77, speed) };
  });
  for (let i = 2*n-1; i >= 0; i--) {
    const point = line[i%n], next = line[(i+1)%n];
    point.speed = Math.min(point.speed, Math.sqrt(next.speed**2 + 2 * braking * step));
  }
  return (s: number) => line[(Math.round(s / step) % n + n) % n];
}
