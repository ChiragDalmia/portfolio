import {useRef,useState} from "react";
import type {Controls} from "./types";

const order=["Front left","Front right","Rear right","Rear left"];
const tyres=["Slick","Wet","Intermediate"];
export default function WheelCrew({step,finish,start}:Controls){
  const [wheel,set]=useState(0),[choice,pick]=useState(0),[penalty,miss]=useState(0),[clear,signal]=useState(false);
  const [note,say]=useState("");
  const time=useRef(0);
  const fail=(text:string)=>{say(text);miss(penalty+1)};
  function fit(i:number,now:number){
    if(!wheel&&!time.current){time.current=now;start()}
    if(choice!==1)return fail("Standing water. Fit full wets.");
    if(i!==wheel)return fail("Follow the highlighted corner first.");
    say("");set(wheel+1);
  }
  return <>
    <div className="p-board">
      <p>Heavy rain · standing water · {penalty} crew errors</p>
      <svg viewBox="0 0 300 198" aria-hidden>
        <rect x="133" y="10" width="34" height="169" rx="12" fill="#ed4841"/>
        <rect x="102" y="66" width="96" height="74" rx="16" fill="#ea5746"/>
        <ellipse cx="150" cy="90" rx="23" ry="31" fill="#222946"/><circle cx="150" cy="98" r="16" fill="#ffbd45"/>
        <path d="M89 15h122 M96 176h108" stroke="#71bfbc" strokeWidth="15"/>
        {order.map((name,i)=><g transform={"translate("+(i===0||i===3?86:214)+" "+(i<2?45:146)+")"} key={name}>
          <rect x="-14" y="-21" width="28" height="42" rx="7" stroke={i<wheel?"#73e6c2":i===wheel?"#fabc40":"#455372"} strokeWidth="4" fill="#080f1d"/>
          <text x="-5" y="6">{i<wheel?"✓":i+1}</text>
        </g>)}
      </svg>
      <p role="status">{wheel<4?"Next · "+order[wheel]:clear?"Exit clear":"Pit lane occupied"} {note}</p>
    </div>
    {wheel<4?<><div className="p-actions">{tyres.map((v,i)=><button key={v} aria-pressed={i===choice} onClick={e=>{pick(i);start();if(!time.current)time.current=e.timeStamp}}>{v}</button>)}</div>
      <div className="p-grid">{[0,1,3,2].map(i=><button key={i} disabled={i<wheel} onClick={e=>fit(i,e.timeStamp)}>{order[i]}</button>)}</div></>:
      <div className="p-grid">
        <button onClick={()=>{signal(true);say("")}}>Check pit lane</button>
        <button className="p-main" onClick={e=>{
          if(!clear)return fail("Hold for the marshal.");
          const ms=e.timeStamp-time.current;
          finish(Math.max(0,4-penalty)*1000+(step?0:Math.max(0,Math.floor(999-ms/25))),true,
            "Four wets fitted. "+penalty+" errors"+(step?".":" · "+(ms/1000).toFixed(2)+" seconds."));
        }}>Release car</button>
      </div>}
  </>;
}
