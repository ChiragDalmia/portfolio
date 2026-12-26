import { mission as drive } from "./drive.ts";
import { mission as sheet } from "./sheet.ts";
import { mission as wrecks } from "./wrecks.ts";
import { mission as bolt } from "./bolt.ts";
import { mission as sideb } from "./sideb.ts";
import { mission as boat } from "./boat.ts";
import { mission as weather } from "./weather.ts";
import { mission as unit } from "./unit.ts";
import { mission as take } from "./take.ts";
import { mission as wanted } from "./wanted.ts";
import type { Mission } from "../story.ts";
import { people,script } from "../script.ts";
import { sets } from "../sets.ts";
import { corners } from "./corners.ts";

// The whole story, in the order it is told. It travels after the city is open.
export const missions:Mission[]=[drive,sheet,wrecks,bolt,sideb,boat,weather,unit,take,wanted];
export { corners,people,script,sets };
