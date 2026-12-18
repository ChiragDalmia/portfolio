import {useState} from "react";
import {Lab,Stamp,type TaskProps} from "./Lab";
const records=[
  ["Maple · P04","Hana · P04","6 Cedar Road · P04","Carrier · P04"],
  ["Ripple · P27","Toby · P27","8 Pier Street · P27","Blanket · P27"],
  ["Chai · P13","Neel · P13","2 Oak Grove · P13","Kibble · P13"],
];
const keys=["Rescue","Volunteer","Address","Donation"];
export default function Shelter({done}:TaskProps){
  const [selection,set]=useState([1,2,1,0]),[log,deliver]=useState<number[]>([]),[warning,warn]=useState("");
  const target=selection[0],invalid=keys.filter((_,i)=>selection[i]!==target);
  function send(){
    if(invalid.length){warn("Held at the shelter. Check "+invalid.join(" and ").toLowerCase()+" against the rescue ID.");return}
    const updated=[...log,target];deliver(updated);warn("");
    const next=[0,1,2].find(n=>!updated.includes(n));
    if(next!==undefined)set([next,...selection.slice(1)]);
  }
  return <Lab title="Dispatch the donations" brief="Match each pet to a volunteer, address and parcel by rescue ID. A parcel stays here if any record points to another pet." stage={<>
    <div className="ex-invoice"><small>CEDAR PARK · PARCEL {log.length+1>3?3:log.length+1}</small>
      {keys.map((key,i)=><span key={key} data-lit={!!warning&&selection[i]!==target}>{records[selection[i]][i]}</span>)}
    </div>
    <div className="p-actions">{records.map(([pet],i)=><span key={pet}>{log.includes(i)?"✓":"○"} {pet}</span>)}</div>
  </>}>
    {log.length===3?<Stamp done={done}>Three parcels delivered. Each rescue, volunteer, address and donation shared a valid relationship.</Stamp>:<>
      {keys.map((key,i)=><label key={key}>{key}<select value={selection[i]} onChange={e=>{warn("");set(selection.map((v,j)=>i===j?+e.target.value:v))}}>
        {records.map((row,j)=><option disabled={i===0&&log.includes(j)} key={row[0]} value={j}>{row[i]}</option>)}
      </select></label>)}
      <button className="p-main" onClick={send}>Dispatch parcel</button>
      <p role="status">{warning||log.length+" / 3 delivered"}</p>
    </>}
  </Lab>;
}
