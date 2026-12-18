import {useState} from "react";
import type {Controls} from "./types";

const widths=[320,620,920];
export default function Breakpoint({finish}:Controls){
  const [i,set]=useState(0),[cols,change]=useState(3),[errors,fault]=useState(0),[message,say]=useState("");
  const w=widths[i],card=(w-20*(cols+1))/cols,fit=card>=270&&card<=310;
  function check(){
    if(!fit){
      fault(errors+1);say(card<270?"Too narrow. Remove a column.":"Too much empty space. Add a column.");return;
    }
    if(i===2)finish(Math.max(0,9-errors),true,"All three windows passed with "+errors+" revisions.");
    else{say("Fits. Try the next window.");set(i+1)}
  }
  return <>
    <div className="p-board">
      <p>{w} px window · Each card must be 270–310 px wide.</p>
      <svg viewBox={"0 0 "+w+" "+(Math.ceil(3/cols)*115+75)} aria-label="Storefront preview" role="img">
        <rect width={w} height="46" fill="#ff9e60"/><path stroke="#ffedb0" strokeWidth="36" strokeDasharray="30 23" d={"M0 29h"+w}/>
        {["PRINT","PRESS","PACK"].map((v,j)=><g key={v} transform={"translate("+(20+(j%cols)*(card+20))+" "+(65+Math.floor(j/cols)*115)+")"}>
          <rect width={card} height="96" rx="9" fill={fit?"#286a72":"#813d50"}/>
          <path d={"M10 61h"+(card*.8)+"M10 75h"+(card*.45)} stroke="#bceaf5" strokeWidth="7"/>
          <text x="9" y="38" style={{fontSize:"24px"}}>{v}</text>
        </g>)}
      </svg>
      <p role="status">{cols} columns · {Math.floor(card)} px per card. {message}</p>
    </div>
    <div className="p-actions">{[1,2,3].map(n=><button aria-pressed={n===cols} key={n} onClick={()=>{say("");change(n)}}>{n} column{n>1?"s":""}</button>)}</div>
    <button className="p-main" onClick={check}>Check layout</button>
  </>;
}
