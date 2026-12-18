import {useState} from "react";
import type {Controls} from "./types";

const places=["Depot","Print","Arcade","Lodge","Campus"];
const parcels=[["Posters","Print"],["Keys","Lodge"],["Books","Campus"],["Tokens","Arcade"]];
const points=[[148,99],[52,41],[246,40],[55,154],[248,152]];
export default function Parcel({finish}:Controls){
  const [at,move]=useState(0),[bag,pack]=useState<number[]>([]),[sent,drop]=useState<number[]>([]),[fuel,burn]=useState(6);
  const [note,say]=useState("Load two parcels on the same side of the map.");
  function route(i:number){
    const cost=at===0||i===0||Math.abs(at-i)===2?1:2;
    if(cost>fuel){finish(sent.length,false,"The last crossing took two moves. Try two stops on the same side.");return}
    const n=parcels.findIndex(p=>p[1]===places[i]),delivered=bag.includes(n);
    if(delivered){drop([...sent,n]);pack(bag.filter(v=>v!==n))}
    move(i);burn(fuel-cost);
    say(!i?"Load the next pair.":delivered?parcels[n][0]+" delivered.":"This stop has no matching parcel in the bag.");
    if(!i&&sent.length===4)finish(4,true,"Two paired trips and four correct deliveries.");
    else if(fuel===cost)finish(sent.length+Number(delivered),false,"Keep one last move for the depot.");
  }
  return <>
    <div className="p-board"><p>{fuel} moves left · {sent.length} / 4 orders</p>
      <svg viewBox="0 0 300 194" aria-label="Print and Lodge on the west. Arcade and Campus on the east." role="img">
        <path d="M52 41V154L246 40V152L52 41" fill="none" strokeWidth="7" stroke="#476289"/>
        {points.map(([x,y],i)=><g key={i}><rect x={x-41} y={y-18} width="82" height="36" rx="10" stroke={i===at?"#ffc35c":"#7099af"} strokeWidth="3" fill={i===at?"#964043":"#182946"}/><text x={x} y={y+5} textAnchor="middle">{places[i]}</text></g>)}
      </svg>
      <p role="status">{note}</p>
    </div>
    {!at&&<div className="p-grid">{parcels.map(([v,to],i)=><button key={v} aria-pressed={bag.includes(i)} disabled={sent.includes(i)||bag.length===2&&!bag.includes(i)}
      onClick={()=>pack(bag.includes(i)?bag.filter(j=>j!==i):[...bag,i])}>{v} · {to}</button>)}</div>}
    <p>Bag · {bag.map(i=>parcels[i][0]).join(", ")||"empty"}. Each road costs one move. Crossing the depot costs two.</p>
    <div className="p-actions">{places.map((v,i)=>i!==at&&<button key={v} disabled={!at&&!bag.length} onClick={()=>route(i)}>To {v}</button>)}</div>
  </>;
}
