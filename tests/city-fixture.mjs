import { entries,profile } from "../city/content.ts";
import { readSource } from "../city/source.ts";
import { project, validate } from "../city/projection.ts";
import { Terrain } from "../city/terrain.ts";
import { Path } from "../city/path.ts";
export const records=readSource();
export const compile=(source=records)=>validate(project(source,entries(),profile));
export const {atlas,bounds}=compile();
export const ground={land:new Terrain(atlas.roads),solid:()=>bounds,ready:()=>true,
  track:new Path(atlas.lines.find(l=>l.model==="tram").points),wet:0};
