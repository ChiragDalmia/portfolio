import {useState,useEffect} from "react";
import {Lab,Pick,Stamp,type TaskProps} from "./Lab";
const moves=["Reach left","Reach right","Hands up","Dip"];
const routine=[1,2,0,3];
function Dancer({pose,x,coat}:{pose:number;x:number;coat:string}){
  const right=pose===1||pose===2,left=pose===0||pose===2,low=pose===3;
  return <g transform={"translate("+x+" "+(low?55:22)+")"} strokeLinecap="round">
    <path d={low?"M-10 131l-32 14 14 49m38-63 32 14-14 49":"M-10 131l-6 58-10 42m36-100 6 58 10 42"} fill="none" stroke="#101832" strokeWidth="19"/>
    <path d={low?"M-26 194h-17m69 0h17":"M-26 231h-17m69 0h17"} stroke="#ffc041" strokeWidth="13"/>
    <path d="M-22 68Q0 58 22 68l-3 73h-38Z" fill={coat}/>
    {[-1,1].map(s=>{
      const lifted=s<0?left:right;
      const elbow=lifted?44:low?112:108,hand=lifted?7:low?127:144;
      return <g key={s} transform={"scale("+s+" 1)"}><path d={"M17 79L44 "+elbow+" 60 "+hand} stroke={coat} strokeWidth="16" fill="none"/><circle cx="60" cy={hand} r="10" fill="#e19a62"/></g>;
    })}
    <circle cx="0" cy="39" r="24" fill="#e19a62"/><path d="M-26 38Q-32 7 2 8Q31 10 23 38L6 25-6 35-10 29Z" fill="#281c2c"/>
    <path d="M-8 46q8 8 16 0" stroke="#712e39" strokeWidth="3" fill="none"/>
    <path d="M-17 68l34 1" stroke="#fa6355" strokeWidth="10"/>
  </g>;
}
export default function Dance({r,done}:TaskProps){
  const [patient,slow]=useState(r.setting.patient||r.setting.reduced),[answers,append]=useState<number[]>([]);
  const [playing,begin]=useState(false),n=answers.length;
  const finished=n===4,score=answers.filter((v,i)=>v===routine[i]).length;
  function move(i:number){if(n<4&&playing)append(a=>a.length===n?[...a,i]:a)}
  useEffect(()=>{
    if(!playing||finished)return;
    function key(e:KeyboardEvent){
      const i=["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].indexOf(e.key);
      if(i<0||e.repeat||e.altKey||e.metaKey||e.ctrlKey)return;
      e.preventDefault();
      append(a=>a.length===n?[...a,i]:a);
    }
    window.addEventListener("keydown",key);
    const timer=patient?undefined:window.setTimeout(()=>{if(document.hidden){begin(false);return}append(a=>a.length===n?[...a,-1]:a)},2800);
    const pause=()=>{if(document.hidden)begin(false)};
    document.addEventListener("visibilitychange",pause);
    return ()=>{clearTimeout(timer);document.removeEventListener("visibilitychange",pause);window.removeEventListener("keydown",key)};
  },[n,patient,playing,finished]);
  return <Lab title="Night Market soundcheck" brief="Mirror the instructor on the left using the buttons or arrow keys. Four poses. Untimed turns give you the same routine." stage={<>
    <svg viewBox="0 0 400 290" role="img" aria-label={"Instructor · "+moves[routine[Math.min(3,n)]]+". Your most recent pose · "+(moves[answers[n-1]]??"rest")}>
      <rect width="400" height="290" fill="#62418d"/><path fill="#8667bb" d="M40 0h43l90 275H3Zm293 0h38l25 275H232Z"/>
      <path fill="#342e61" d="M0 229h400v61H0z"/>
      <path d="M0 249h400m-400 22h400M30 229l-30 61m130-61-15 61m155-61 15 61m85-61 30 61" stroke="#d687e8" strokeWidth="2"/>
      <Dancer x={101} pose={routine[Math.min(3,n)]} coat="#ffc646"/>
      <Dancer x={298} pose={answers[n-1]??-1} coat="#4ed8de"/>
    </svg>
    <ol className="ex-list">{answers.map((v,i)=><li key={i}>{i+1} · {moves[routine[i]]} — {routine[i]===v?"Matched":moves[v]??"Missed beat"}</li>)}</ol>
  </>}>
    {finished?<><Stamp done={()=>{r.souvenir("stage-photo",score);done()}}>Matched {score} of 4. Keep your local stage print with your best result.</Stamp>
      <button onClick={()=>{append([]);begin(false)}}>Rehearse again</button></>:<>
      <label>Untimed turns<input type="checkbox" checked={patient} onChange={e=>slow(e.target.checked)}/></label>
      {playing?<><h3 role="status">Pose {n+1} · {moves[routine[n]]}</h3>
        {!patient&&<div className="ex-beat" key={n}/>}
        <Pick label="Copy this pose" items={moves} onPick={move}/>
        <button onClick={()=>begin(false)}>Pause rehearsal</button></>:<button className="p-main" onClick={()=>begin(true)}>{n?"Resume routine":"Start routine"}</button>}
    </>}
  </Lab>;
}
