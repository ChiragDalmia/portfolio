import { entries } from "./content.ts";
import { readSource } from "./source.ts";
import { polygon } from "./spatial.ts";
import release from "./release.json" with {type:"json"};

export function makeGuide() {
  const source=readSource(undefined,["district","building"]);
  const districts=release.districts.map(id=>{
    const region=source.find(d=>d.id===id)!;
    return {id,name:region.name!,landmark:region.landmark!};
  });
  const work=entries().map(item=>{
    const door=source.find(r=>r.kind==="building" && r.content===item.id && r.primary && r.visible!=="draft");
    const district=door && source.find(r=>r.kind==="district"&&polygon(door,r.boundary!));
    return {...item,district:district?.id??"square",address:door?.name??"Visitor centre"};
  });
  return {work,districts,aliases:release.aliases};
}
export type Guide = ReturnType<typeof makeGuide>;
