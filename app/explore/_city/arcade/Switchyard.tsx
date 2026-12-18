import {useState} from "react";
import type {Controls} from "./types";

const platforms=["Quay","Bay","Park","Pass"],colours=["#ff947a","#f7c54e","#87edb8","#9bc5ff"];
const order=[1,3,2,0,3];
export default function Switchyard({start,finish}:Controls){
  const [turn,advance]=useState(0),[mask,set]=useState(0),[miss,wrong]=useState(0);
  const track=order[turn];
  const target=platforms[track];
  function release(){
    start();
    if(track!==mask){wrong(v=>v+1);return}
    if(turn===order.length-1)finish(Math.max(0,5-miss),true,"Five trams home. "+miss+" held at a wrong signal.");
    else advance(turn+1);
  }
  return <>
    <div className="p-board">
      <p>Tram {turn+1} / 5 · Destination {target}</p>
      <svg viewBox="0 0 320 190" aria-hidden>
        {platforms.map((v,i)=>{const y=25+i*46;return <g key={v}>
          <path d={"M19 94 H68 L121 "+(i<2?48:140)+" H156 L202 "+y+" H235"} fill="none" stroke="#40557e" strokeWidth="8"/>
          <rect x="238" y={y-14} rx="6" width="78" height="28" fill={colours[i]} fillOpacity=".27" stroke={colours[i]}/>
          <text x="255" y={y+5}>{v}</text>
        </g>})}
        <path d={"M19 94 H68 L121 "+(mask<2?48:140)+" H156 L202 "+(25+mask*46)+" H235"} stroke="#fce5af" strokeWidth="4" fill="none"/>
        <rect x="2" y="75" width="44" height="35" rx="5" fill={colours[track]}/>
        <path d="M8 89H40" stroke="#121733" strokeWidth="11" strokeDasharray="8 3"/>
      </svg>
      <p role="status">Tracks set for {platforms[mask]} · {miss} holds</p>
    </div>
    <div className="p-grid">{[2,1].map((bit,i)=><button key={i} aria-pressed={!!(mask&bit)} onClick={()=>{start();set(mask^bit)}}>
      Point {i?"B":"A"} · {mask&bit?"Lower":"Upper"}
    </button>)}</div>
    <button className="p-main" onClick={release}>Release tram</button>
  </>;
}
