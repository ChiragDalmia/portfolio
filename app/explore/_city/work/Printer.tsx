import {useState} from "react";
import {Lab,Stamp,type TaskProps} from "./Lab";

function Print({edits}:{edits:number}){
  return <g>
    <rect width="480" height="305" fill="#feb36d"/><circle cx="365" cy="93" r="54" fill="#fff1b5"/>
    <path fill="#945775" d="M0 164 75 119l53 23 52-28 127 42 53-26 120 18v109H0"/>
    {Array.from({length:17},(_,i)=><rect key={i} x={i*32} y={124+i*87%70} width="30" height="100" fill={i%2?"#365478":"#273c69"}/>)}
    <path d="M0 231h480v74H0Z" fill="#3981a2"/><path d="M0 251h480M0 261h480" stroke="#183b5e" strokeWidth="5"/>
    <path d="M0 114 480 54M144 151l51-62 48 23-19 41" fill="none" stroke="#283e62" strokeWidth="4"/>
    <rect x="56" y="148" width="364" height="91" rx="25" fill={edits&4?"#238379":"#e43937"}/>
    <path d="M56 213h364" stroke="#ffefd1" strokeWidth="10"/>
    {Array.from({length:8},(_,i)=><rect key={i} x={67+43*i} y="162" width="37" height="38" rx="4" fill={i===7?"#ffd24e":"#12314f"}/>)}
    {[92,134,323,366].map(x=><circle key={x} cx={x} cy="239" r="13" fill="#1d2948"/>)}
    {!(edits&2)&&<g><path d="M350 152v122" stroke="#132441" strokeWidth="12"/><circle cx="350" cy="150" r="37" fill="#ff5649" stroke="white" strokeWidth="4"/><path stroke="#fff" strokeWidth="10" d="M326 150h48"/></g>}
    {!(edits&1)&&<path d="M116 0 142 77 117 116 168 148 151 213 189 305 179 305 137 214 151 151 99 118 127 79 92 0" fill="#fff5da"/>}
  </g>;
}
export default function Printer({done}:TaskProps){
  const [mask,edit]=useState(0),[at,compare]=useState(22),[past,save]=useState(0);
  const tools=["Restore tear","Remove sign","Recolour tram"];
  const left=tools.filter((_,i)=>!(mask&1<<i)).length;
  return <Lab title="The three-credit print" brief="Each change costs one fictional credit. Inspect the latest repair with the divider." stage={<>
    <svg viewBox="0 0 480 305" role="img" aria-label={tools.filter((_,i)=>mask&1<<i).join(", ")||"A torn print with a sign obscuring a red tram"}>
      <defs><clipPath id="proof"><rect width={4.8*at} height="305"/></clipPath></defs>
      <Print edits={mask}/><g clipPath="url(#proof)"><Print edits={past}/></g>
      <path stroke="white" strokeWidth="4" d={"M"+4.8*at+" 0v305"}/>
    </svg>
    <label>Before<input type="range" aria-label="Compare print" value={at} onChange={e=>compare(+e.target.value)}/>After</label>
  </>}>
    <strong role="status">{left} / 3 credits left</strong>
    <div className="p-actions">{tools.map((item,i)=><button key={item} disabled={!!(mask&1<<i)} onClick={()=>{save(mask);edit(mask|1<<i);compare(14)}}>{item}</button>)}</div>
    {left===0&&<Stamp done={done}>The print is ready. All three changes used exactly one credit apiece.</Stamp>}
    <button onClick={()=>{edit(0);save(0);compare(22)}}>Reset print and credits</button>
  </Lab>;
}
