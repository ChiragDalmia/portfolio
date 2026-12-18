import {useEffect,useState} from "react";
import {convoy} from "../../../../city/encounters";
import {Lab,Pick,Stamp,type TaskProps} from "./Lab";

const names=["Quay","Market","Square","Harbour"];
function sample(t:number){return [16+t*3%11,22+t*7%12,32+t*11%17,12+t*5%16]}
export default function Metrics({done,r}:TaskProps){
  const [live,start]=useState(false),[t,advance]=useState(0),[pinned,pin]=useState(-1),[answer,choose]=useState(-1);
  useEffect(()=>{
    if(!live||pinned>=0&&t>pinned)return;
    const timer=setInterval(()=>{if(!document.hidden)advance(v=>v+1)},r.setting.patient?1600:930);
    return ()=>clearInterval(timer);
  },[live,t,pinned,r]);
  const ready=pinned>=0&&t>pinned,peak=(pinned+1)%4;
  const values=sample(t).map((v,i)=>v+(ready&&i===peak?52:0));
  const saved=sample(pinned);
  return <Lab title="A rush at the tower" brief="Start the simulated feed, pin a reading and compare the next one. Find the district with the largest jump in vehicles per minute." stage={<>
    {r.p.contacts.includes("ren")&&<details>
      <summary>Ren’s diversion · held and released</summary>
      <table><thead><tr><th>Route</th><th>Bus</th><th>Before</th><th>After</th></tr></thead>
        <tbody>{convoy.map(v=><tr key={v.id}><td>{v.line}</td><td>{v.id}</td><td>{v.time}</td><td>{v.after}</td></tr>)}</tbody></table>
      <p>Three vehicles in fifteen seconds became one departure every four minutes.</p>
    </details>}
    <span className="p-eyebrow">Minute {t+1} · {ready?"Comparison held":live?"Streaming":"Standby"}</span>
    <svg viewBox="0 0 400 218" role="img" aria-label="Office windows light up in proportion to the traffic measurements in the table.">
      {[20,60,100,140,180].map(y=><path key={y} stroke="#456083" d={"M0 "+y+"h400"}/>)}
      {values.map((v,i)=><g key={names[i]} transform={"translate("+(i*100+10)+" 0)"}>
        <rect x="4" y={204-1.96*v} height={v*1.96} width="72" fill={ready&&answer===peak&&i===peak?"#ffc869":"#4ecdc4"}/>
        {Array.from({length:Math.floor(v/7)},(_,j)=><path key={j} d={"M10 "+(196-j*13.7)+"h62"} stroke="#12375e" strokeWidth="7" strokeDasharray="10 6"/>)}
        {pinned>=0&&<path d={"M0 "+(204-1.96*saved[i])+"h80"} strokeWidth="3" stroke="#fff2c8"/>}
      </g>)}
    </svg>
    <table><thead><tr><th>Cars/min</th><th>Pin</th><th>Live</th><th>Change</th></tr></thead>
      <tbody>{names.map((name,i)=><tr key={name}><th>{name}</th><td>{pinned<0?"—":saved[i]}</td><td>{values[i]}</td><td>{ready?Intl.NumberFormat("en",{signDisplay:"always"}).format(values[i]-saved[i]):"—"}</td></tr>)}</tbody>
    </table>
  </>}>
    {!live?<button className="p-main" onClick={()=>start(true)}>Start stream</button>:pinned<0?<button className="p-main" onClick={()=>pin(t)}>Pin snapshot</button>:!ready?<button onClick={()=>advance(t+1)}>Next reading</button>:<>
      <Pick items={names} label="Largest spike" onPick={choose} chosen={answer}/>
      {answer===peak?<Stamp done={done}>{names[peak]} rose by {values[peak]-saved[peak]} vehicles per minute. The pinned reading remains fixed while the stream moves on.</Stamp>:answer>=0&&<p role="status">Compare changes in the last column. Which positive value is largest?</p>}
      <button onClick={()=>{pin(-1);choose(-1)}}>Resume stream</button>
    </>}
  </Lab>;
}
