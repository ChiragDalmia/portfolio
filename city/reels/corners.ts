import type { Story } from "../story.ts";
import type { Spot } from "../town.ts";

// Places nobody is told about. No marker, no reward but the line.
export const corners=(s:Story):Spot[]=>s.started?[]:[];
