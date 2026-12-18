import {useRef,useState} from "react";
import {Lab,Pick,Stamp,type TaskProps} from "./Lab";

const examples=[
  ["Harbour lights","L-510","12 brass fittings","17 Dec 2026","$348.00"],
  ["Market plates","M-027","80 ceramic tiles","04 Jan 2027","$620.50"],
];
export default function Manifest({done}:TaskProps){
  const [doc,choose]=useState(0),[mode,set]=useState(0),[ran,run]=useState(false),[linked,mark]=useState(0);
  const [focus,point]=useState(-1),refs=useRef<(HTMLSpanElement|null)[]>([]);
  const [name,code,items,date,amount]=examples[doc];
  const lines=["Invoice  "+code,"Cargo  "+items,"Due  "+date,"Total  "+amount];
  const fields=mode?[...lines.join("\n").matchAll(/^(Due|Total)  (.+)$/gm)].map(v=>v[2]):[date,amount];
  function jump(i:number){
    point(i);mark(linked|1<<i);refs.current[i]?.focus({preventScroll:true});refs.current[i]?.scrollIntoView({block:"nearest"});
  }
  return <Lab title="Find the source" brief="Choose a sample manifest. Extract both fields, then follow each value back to its line on the page. Try the pattern fallback too." stage={<>
    <div className="ex-invoice"><small>PORT 510 · FREIGHT CO.</small><h3>{name}</h3>
      {lines.map((text,i)=><span key={text} data-lit={focus===i-2&&i>1} tabIndex={-1} ref={node=>{if(i>=2)refs.current[i-2]=node}}>{text}</span>)}
    </div>
  </>}>
    <Pick label="Manifest" items={examples.map(v=>v[0])} chosen={doc} onPick={i=>{choose(i);point(-1);mark(0);run(false);set(0)}}/>
    <div className="p-actions">
      <button className="p-main" onClick={()=>{run(true);set(0);point(-1)}}>Extract fields</button>
      <button onClick={()=>{run(true);set(1);point(-1)}}>Try fallback</button>
    </div>
    {ran&&<><p role="status">{mode?"Fallback matched the Due and Total labels with a regular expression.":"Prepared structured extraction · 2 values"}</p>
    {fields.map((field,i)=><button key={field} aria-pressed={focus===i} onClick={()=>jump(i)}>{i?"Total":"Due date"} · {field} → line {i+3}</button>)}</>}
    {linked===3&&mode===1&&<Stamp done={done}>Both values trace to the source. A label-based fallback works here because both forms follow the same layout.</Stamp>}
  </Lab>;
}
