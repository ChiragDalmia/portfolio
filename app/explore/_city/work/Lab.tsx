import type {ReactNode} from "react";
import type {Runtime} from "../runtime";
import type {Work} from "../../../../city/content";
export type TaskProps={r:Runtime;work:Work;done:()=>void};

export function Lab({title,brief,stage,children}:{title:string;brief:string;stage:ReactNode;children:ReactNode}){
  return <div className="p-lab">
    <div className="p-prop">{stage}</div>
    <div className="p-stack">
      <h3>{title}</h3><p>{brief}</p>{children}
    </div>
  </div>;
}
export function Stamp({done,children}:{done:()=>void;children:ReactNode}){
  return <div className="p-stack">
    <div className="p-note" role="status">{children}</div>
    <button className="p-main" onClick={done}>Stamp my pass</button>
  </div>;
}
export function Pick({items,chosen,onPick,label}:{items:readonly string[];chosen?:number;onPick:(i:number)=>void;label:string}){
  return <div className="p-actions" role="group" aria-label={label}>
    {items.map((item,i)=><button key={item} aria-pressed={chosen===undefined?undefined:i===chosen} onClick={()=>onPick(i)}>{item}</button>)}
  </div>;
}
