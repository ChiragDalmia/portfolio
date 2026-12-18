import { project,validate } from "../../city/projection.ts";
import { entries,profile } from "../../city/content.ts";
import { lots, access } from "./bake.ts";
import { directions } from "../../city/route.ts";
import { byId } from "../../city/atlas.ts";
import type { CityRecord } from "../../city/records.ts";

export function validateSource(records:CityRecord[],draft=false):ReturnType<typeof project>{
  if(!draft&&records.some(r=>r.visible==="draft"))validateSource(records,true);
  const world=validate(project(records,entries(),profile,{draft})),a=world.atlas;
  const grid=lots(world,records);
  access(world,grid);
  for(const p of a.places){
    if(p.handler&&directions(a,{from:byId(a,a.spawn)!.approach,to:p.approach,mode:"step-free",avoid:[]}).note)
      throw new Error(p.id+" — can't reach this address from the tram.");
  }
  return world;
}
