import {useState} from "react";
import {beat} from "./juice";
import type {Controls} from "./types";

const widths=[320,620,920],names=["Phone","Tablet","Laptop"],wares=["M14 0h36v30H14zM22 9h20M22 17h13","M8 26 32-2l24 28zM22 26V14h20v12","M10 4 32-6l22 10v22L32 36 10 26zM10 4l22 10L54 4M32 14v22"];
export default function Breakpoint({finish,r}:Controls){
  const [i,set]=useState(0),[cols,change]=useState(3),[errors,fault]=useState(0),[message,say]=useState("");
  const w=widths[i],card=(w-20*(cols+1))/cols,fit=card>=270&&card<=310;
  const rows=Math.ceil(3/cols),scale=Math.min(1,380/w,176/(rows*132+70));
  function check(){
    beat(r,fit?"good":"bad");
    if(!fit){
      fault(errors+1);say(card<270?"Too narrow. Remove a column.":"Too much empty space. Add a column.");return;
    }
    if(i===2)finish(Math.max(0,9-errors),true,"All three windows passed with "+errors+" revisions.");
    else{say("Fits. Try the next window.");set(i+1)}
  }
  return <>
    <div className="p-board" data-jolt={errors?errors%2:undefined}>
      <p>{names[i]} · {w} px window · Each card must be 270 to 310 px wide.</p>
      <svg viewBox="0 0 400 200" aria-label="Storefront preview" role="img">
        <g className="p-window" style={{transform:"translate("+(200-w*scale/2)+"px,8px) scale("+scale+")"}}>
          <rect x="-7" y="-7" width={w+14} height={rows*132+84} rx="18" fill="#050b1a" stroke="#8d9cc4" strokeWidth="5"/>
          <rect width={w} height={rows*132+70} rx="9" fill="#24375f"/>
          <path stroke="#ff8a52" strokeWidth="44" d={"M0 22h"+w}/><path stroke="#ffedb0" strokeWidth="44" strokeDasharray="30 30" d={"M0 22h"+w}/>
          {["PRINT","PRESS","PACK"].map((v,j)=><g key={v} className="p-window" style={{transform:"translate("+(20+(j%cols)*(card+20))+"px,"+(64+Math.floor(j/cols)*132)+"px)"}}>
            <rect width={card} height="116" rx="11" fill={fit?"#1f7d76":"#8d3a50"} stroke={fit?"#7ff0cd":"#ff8f9e"} strokeWidth="4"/>
            <g transform="translate(12 58)"><path d={wares[j]} fill="none" stroke="#fff4cf" strokeWidth="4" strokeLinejoin="round"/></g>
            <text x="13" y="38" style={{fontSize:"28px"}}>{v}</text>
            {card>130&&<path d={"M88 68h"+(card-106)+"M88 86h"+(card-140)} stroke="#d5f3f4" strokeWidth="8" strokeLinecap="round" opacity=".8"/>}
          </g>)}
        </g>
      </svg>
      <p role="status">{cols} columns · {Math.floor(card)} px per card. {message}</p>
    </div>
    <div className="p-actions">{[1,2,3].map(n=><button aria-pressed={n===cols} key={n} onClick={()=>{beat(r,"tap");say("");change(n)}}>{n} column{n>1?"s":""}</button>)}</div>
    <button className="p-main" onClick={check}>Check layout</button>
  </>;
}
