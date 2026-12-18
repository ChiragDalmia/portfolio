import {useEffect,useRef,useState} from "react";
import {Lab,Pick,Stamp,type TaskProps} from "./Lab";

const pets=["cat","pup","bun"] as const;
const names=["Saffron","Scout","Hop"];
const coats=["#fb9d56","#c77849","#efdfce"];
function Portrait({n}:{n:number}){
  return <svg viewBox="0 0 100 116" aria-hidden="true">
    <g fill={coats[n]}>
      {n===0?<path d="M17 55V13l29 22h9l28-22v45"/>:null}
      {[-1,1].map(s=><g key={s}>
        {n===1&&<ellipse cx={50+s*33} cy="57" rx="14" ry="27" fill="#734230"/>}
        {n===2&&<ellipse cx={50+s*13} cy="30" rx="10" ry="29"/>}
      </g>)}
      <ellipse cx="50" cy="90" rx="26" ry="23"/>
      <ellipse cx="50" cy="63" rx="34" ry="32"/>
      {[-1,1].map(s=><g key={s}><ellipse cx={50+s*14} cy="62" rx="4" ry="5" fill="#152748"/><ellipse cx={50+s*7} cy="76" rx="11" ry="8" fill="#fff7d6"/></g>)}
      <ellipse cx="50" cy="72" rx="5" ry="3" fill="#482a3a"/>
      <path d="M31 94q19 7 38 0" stroke="#ed3543" strokeWidth="7"/>
      <circle cx="50" cy="98" r="5" fill="#ffcc40"/>
    </g>
  </svg>;
}
export default function Pet({r,done}:TaskProps){
  const [n,select]=useState(0),[surface,place]=useState(-1),[line,chat]=useState(-1),[yaw,turn]=useState(16);
  const canvas=useRef<HTMLCanvasElement>(null);
  const [missing,issue]=useState(false);
  useEffect(()=>{
    const view=r.view;
    if(!view||r.flat)return;
    let stale=false;
    void import("../cutaway").then(m=>m.petPortrait(view,canvas.current!,pets[n],yaw,()=>stale||r.disposed||r.contextGone))
      .catch(()=>{if(!stale)issue(true)});
    return ()=>{stale=true};
  },[r,n,yaw]);
  return <Lab title="A greenhouse friend" brief="Choose a prepared portrait and set your companion on a surface. No camera or microphone is used." stage={<>
    <div className="ex-puppy" data-side={surface}>
      <svg viewBox="0 0 400 277" aria-hidden="true">
        <rect width="400" height="277" fill="#6fbeac"/>
        <circle fill="#ffe2a3" cx="328" cy="43" r="31"/>
        <path d="M0 157Q127 44 254 139T400 107v109H0" fill="#4b896a"/>
        <path d="M100 0v190M200 0v190M300 0v190M0 85h400" stroke="#195064" strokeWidth="6"/>
        <path d="M0 180h400v97H0" fill="#c28858"/>
        <rect x="8" y="162" width="166" height="90" rx="7" fill="#784331"/><rect y="153" width="181" height="21" rx="6" fill="#f5c47a"/>
        <ellipse cx="302" cy="231" rx="81" ry="26" fill="#87485c"/><ellipse cx="302" cy="229" rx="68" ry="19" fill="#d56368"/>
      </svg>
      <div>{r.flat||missing?<Portrait n={n}/>:<canvas ref={canvas} aria-label={"3D preview of "+names[n]} role="img"/>}</div>
    </div>
    <div className="ex-portraits">{names.map((name,i)=><button key={name} aria-pressed={n===i} onClick={()=>{select(i);place(-1);chat(-1);issue(false)}}><Portrait n={i}/>{name}</button>)}</div>
    {!r.flat&&!missing&&<Pick items={["Turn left","Turn right"]} label="Preview angle" onPick={i=>turn(yaw+(i?45:-45))}/>}
  </>}>
    <strong>{names[n]} · {["Cat","Dog","Rabbit"][n]}</strong>
    <Pick items={["Place on bench","Place on rug"]} label="Pick a surface" chosen={surface} onPick={place}/>
    {surface>=0&&<Pick items={["Where shall we go?","What do you hear?"]} label="Talk" chosen={line} onPick={chat}/>}
    {line>=0&&<Stamp done={()=>{r.adopt(pets[n]);done()}}>
      {names[n]} says “{line===0?["Try the print shop. They have a window in the sun.","Cedar Park. I saw a ball there.","Let’s hop down to the market."][n]:"A bell, two clicks and a rumble. That’s the 510!"}”
      <p>Stamp your pass to walk together. You can change companions here or send them home from Settings.</p>
    </Stamp>}
  </Lab>;
}
