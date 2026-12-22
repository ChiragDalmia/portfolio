import {useState} from "react";
import {beat} from "./juice";
import type {Controls} from "./types";

const platforms=["Quay","Bay","Park","Pass"],colours=["#ff947a","#f7c54e","#87edb8","#9bc5ff"];
const order=[1,3,2,0,3];
const rail=(i:number)=>"M24 100 H86 L139 "+(i<2?52:148)+" H176 L222 "+(28+i*48)+" H312";
function Tram({color}:{color:string}){
  return <><rect x="-24" y="-13" width="48" height="26" rx="6" fill={color}/><path d="M-17-4H18" stroke="#121733" strokeWidth="10" strokeDasharray="8 3.6"/>
    <path d="M-20 9H20" stroke="#fff8dc" strokeWidth="2"/><circle cx="21" cy="5" r="2.4" fill="#fffbe0"/></>;
}
export default function Switchyard({start,finish,r}:Controls){
  const [turn,advance]=useState(0),[mask,set]=useState(0),[miss,wrong]=useState(0);
  const [trip,depart]=useState<{n:number;to:number;tram:number;home:boolean}>();
  const track=order[turn];
  const target=platforms[track];
  function release(){
    start();
    const home=track===mask;
    depart({n:(trip?.n??0)+1,to:mask,tram:track,home});
    beat(r,home?"good":"bad");
    if(!home){wrong(v=>v+1);return}
    if(turn===order.length-1)finish(Math.max(0,5-miss),true,"Five trams home. "+miss+" held at a wrong signal.");
    else advance(turn+1);
  }
  return <>
    <div className="p-board" data-jolt={trip&&!trip.home?trip.n%2:undefined}>
      <p>Tram {turn+1} / 5 · Destination {target}</p>
      <svg viewBox="0 0 400 200" aria-hidden>
        <defs><pattern id="sleepers" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M2 0V9" stroke="#2a3a63" strokeWidth="4"/></pattern></defs>
        <path d="M0 0H400V200H0z" fill="url(#sleepers)" opacity=".34"/>
        {platforms.map((v,i)=><path key={v} d={rail(i)} fill="none" stroke="#40557e" strokeWidth="10"/>)}
        <path d={rail(mask)} stroke="#fce5af" strokeWidth="4" fill="none" strokeDasharray="13 7" className="p-flow"/>
        {platforms.map((v,i)=>{const y=28+i*48,lit=trip?.home&&trip.to===i;return <g key={v}>
          <rect key={lit?trip.n:0} className={lit?"p-pop":""} x="312" y={y-17} rx="7" width="82" height="34" fill={colours[i]} fillOpacity={track===i?.42:.17} stroke={colours[i]} strokeWidth={track===i?3:1.2}/>
          <text x="353" y={y+5} textAnchor="middle">{v}</text>
        </g>})}
        {[[86,100,mask>1],[176,mask<2?52:148,!!(mask&1)]].map(([x,y,down],i)=><g key={i} transform={"translate("+x+" "+y+")"}>
          <circle r="12" fill="#121c3a" stroke="#ffdc66" strokeWidth="2.5"/><path d="M-5 0H7M3-4 7 0 3 4" className="p-lever" style={{rotate:down?"42deg":"-42deg"}} fill="none" stroke="#ffdc66" strokeWidth="3" strokeLinecap="round"/>
        </g>)}
        <g key={turn} className="p-arrive"><g transform="translate(32 100)"><Tram color={colours[track]}/></g></g>
        {trip&&<g key={"t"+trip.n} className={trip.home?"p-depart":"p-recall"} style={{offsetPath:"path('"+rail(trip.to)+"')"}}><Tram color={colours[trip.tram]}/></g>}
      </svg>
      <p role="status">Tracks set for {platforms[mask]} · {miss} hold{miss===1?"":"s"}</p>
    </div>
    <div className="p-grid">{[2,1].map((bit,i)=><button key={i} aria-pressed={!!(mask&bit)} onClick={()=>{start();beat(r,"tap");set(mask^bit)}}>
      Point {i?"B":"A"} · {mask&bit?"Lower":"Upper"}
    </button>)}</div>
    <button className="p-main" onClick={release}>Release tram</button>
  </>;
}
