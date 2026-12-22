export type Material = "steel" | "brass" | "wood" | "enamel" | "rubber" | "glass" | "card";
// One event for every physical moment: what it was, how hard, where from -1 left to 1 right, and what it was made of.
export type Cue = { name: string; force: number; pan: number; material: Material };
export function cue(name: string, material: Material, force = .5, pan = 0) {
  dispatchEvent(new CustomEvent<Cue>("port510:cue", { detail: { name, material, force, pan } }));
}
