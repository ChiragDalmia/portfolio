import {useState} from "react";
import {beat} from "./juice";
import type {Controls} from "./types";

const places=["Depot","Print","Arcade","Lodge","Campus"];
const parcels=[["Posters","Print"],["Keys","Lodge"],["Books","Campus"],["Tokens","Arcade"]];
const points=[[200,100],[70,42],[330,42],[70,158],[330,158]],goods=["#ffd042","#7fe3ff","#ff8f6b","#9df0a8"];
function Box({n,x,y}:{n:number;x:number;y:number}){
  return <g transform={"translate("+x+" "+y+")"}><rect x="-7" y="-7" width="14" height="14" rx="2.5" fill={goods[n]}/><path d="M0-7V7M-7-1H7" stroke="#14213f" strokeWidth="1.6"/></g>;
}
export default function Parcel({finish,r}:Controls){
  const [at,move]=useState(0),[bag,pack]=useState<number[]>([]),[sent,drop]=useState<number[]>([]),[fuel,burn]=useState(6);
  const [note,say]=useState("Load two parcels on the same side of the map.");
  function route(i:number){
    const cost=at===0||i===0||Math.abs(at-i)===2?1:2;
    if(cost>fuel){finish(sent.length,false,"The last crossing took two moves. Try two stops on the same side.");return}
    const n=parcels.findIndex(p=>p[1]===places[i]),delivered=bag.includes(n);
    beat(r,delivered?"good":"move");
    if(delivered){drop([...sent,n]);pack(bag.filter(v=>v!==n))}
    move(i);burn(fuel-cost);
    say(!i?"Load the next pair.":delivered?parcels[n][0]+" delivered.":"This stop has no matching parcel in the bag.");
    if(!i&&sent.length===4)finish(4,true,"Two paired trips and four correct deliveries.");
    else if(fuel===cost)finish(sent.length+Number(delivered),false,"Keep one last move for the depot.");
  }
  return <>
    <div className="p-board"><p>{fuel} moves left · {sent.length} / 4 orders</p>
      <svg viewBox="0 0 400 200" aria-label="Print and Lodge on the west. Arcade and Campus on the east." role="img">
        <path d="M0 0H400V200H0z" fill="#1c3a4c"/><path d="M186 0h28v200h-28z" fill="#20588a"/><path d="M190 30h12m4 34h8m-22 92h14" stroke="#7fc4ea" strokeWidth="2"/>
        {[[120,20],[150,176],[250,22],[284,180],[24,100],[376,100],[128,98],[272,98]].map(([x,y])=><path key={x+"/"+y} d={"M"+(x-8)+" "+(y+8)+"l8-18 8 18z"} fill="#2f7d63"/>)}
        {["#0d1c33","#5b7196"].map((c,i)=><path key={c} d="M70 42V158L330 42V158L70 42" fill="none" strokeWidth={i?11:16} stroke={c} strokeLinejoin="round"/>)}
        <path d="M70 42V158L330 42V158L70 42" fill="none" strokeWidth="1.6" stroke="#ffe9a8" strokeDasharray="7 6"/>
        {points.map(([x,y],i)=><g key={i}><rect x={x-43} y={y-19} width="86" height="38" rx="10" stroke={i===at?"#ffc35c":"#7099af"} strokeWidth="3" fill={i===at?"#964043":"#182946"}/><text x={x} y={y+5} textAnchor="middle">{places[i]}</text>
          {i?sent.filter(n=>parcels[n][1]===places[i]).map(n=><g key={n} className="p-pop"><Box n={n} x={x+(x<200?-54:54)} y={y}/></g>):
            parcels.map((_,n)=>!sent.includes(n)&&!bag.includes(n)&&<Box key={n} n={n} x={x-24+n*16} y={y-30}/>)}
        </g>)}
        <g className="p-van" style={{transform:"translate("+points[at][0]+"px,"+(points[at][1]+29)+"px)"}}>
          <rect x="-23" y="-11" width="46" height="21" rx="5" fill="#f5533d"/><path d="M12-8h7l3 8H12z" fill="#bfe8ff"/><circle cx="-12" cy="11" r="5" fill="#0c1428"/><circle cx="13" cy="11" r="5" fill="#0c1428"/>
          {bag.map((n,i)=><Box key={n} n={n} x={-14+i*16} y={-3}/>)}
        </g>
      </svg>
      <p role="status">{note}</p>
    </div>
    {!at&&<div className="p-grid">{parcels.map(([v,to],i)=><button key={v} aria-pressed={bag.includes(i)} disabled={sent.includes(i)||bag.length===2&&!bag.includes(i)}
      onClick={()=>{beat(r,"tap");pack(bag.includes(i)?bag.filter(j=>j!==i):[...bag,i])}}>{v} · {to}</button>)}</div>}
    <p>Bag · {bag.map(i=>parcels[i][0]).join(", ")||"empty"}. Each road costs one move. Crossing the depot costs two.</p>
    <div className="p-actions">{places.map((v,i)=>i!==at&&<button key={v} disabled={!at&&!bag.length} onClick={()=>route(i)}>To {v}</button>)}</div>
  </>;
}
