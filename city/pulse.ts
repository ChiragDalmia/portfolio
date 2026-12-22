import { clamp } from "./spatial.ts";

// One number for how much is going on, from a stroll at nothing to everything at once. The score follows it.
export type Signs={speed:number;chase:number;time:number;danger:number};
export const rise=.35,ease=3.6;
export class Pulse {
  level=0;
  // Each reason fills part of whatever room the others left, so two together feel like more than one.
  static want({speed,chase,time,danger}:Signs){return 1-(1-.62*clamp(speed))*(1-.6*clamp(chase))*(1-.5*clamp(time))*(1-.5*clamp(danger))}
  step(dt:number,signs:Signs){const to=Pulse.want(signs);this.level+=(to-this.level)*(1-Math.exp(-dt/(to>this.level?rise:ease)));return this.level}
}
