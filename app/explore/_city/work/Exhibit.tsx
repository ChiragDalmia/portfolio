import {lazy,type ComponentType} from "react";
import type {Runtime} from "../runtime";
import type {TaskProps} from "./Lab";
import "./exhibit.css";

const activities:Record<string,ComponentType<TaskProps>>={
  "codementor-ai":lazy(()=>import("./Review")),
  "portfolio-v1":lazy(()=>import("./Archive")),
  "photosynthai":lazy(()=>import("./Printer")),
  "custom-auth":lazy(()=>import("./Badges")),
  "docintelligence":lazy(()=>import("./Manifest")),
  "dataflow-dashboard":lazy(()=>import("./Metrics")),
  "petrescue":lazy(()=>import("./Shelter")),
  "anatomyar":lazy(()=>import("./Mannequin")),
  "scanterra":lazy(()=>import("./Market")),
  "archatpet":lazy(()=>import("./Pet")),
  "canudance":lazy(()=>import("./Dance")),
  "sheridan":lazy(()=>import("./WebOffice")),
};
export default function Exhibit({r,id}:{r:Runtime;id:string}){
  const Game=activities[id],work=r.atlas.work.find(item=>item.id===id);
  if(!Game||!work)return <div className="p-stack"><p>This address has moved.</p><button onClick={()=>r.open("work")}>Find work</button></div>;
  return <div className="p-exhibit">
    <div className="p-exhibit-head">
      <span className="p-eyebrow">Interactive example · Local simulation</span>
      <button onClick={()=>r.read(id)}>Read {work.page?"case study":"summary"}</button>
    </div>
    <Game r={r} work={work} done={()=>r.outcome(id,true)}/>
  </div>;
}
