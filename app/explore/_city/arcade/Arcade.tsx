import {lazy,useEffect,useRef,useState,type ComponentType} from "react";
import {cabinets,key,numberOf,stamp} from "../../../../city/cabinets";
import {itinerary} from "../../../../city/sim";
import type {Runtime} from "../runtime";
import {beat} from "./juice";
import type {Controls,Round} from "./types";
import "./arcade.css";

const machines:Record<number,ComponentType<Controls>>={
  7:lazy(()=>import("./Switchyard")),8:lazy(()=>import("./Breakpoint")),9:lazy(()=>import("./WheelCrew")),
  10:lazy(()=>import("./SnowDay")),11:lazy(()=>import("./Lights")),12:lazy(()=>import("./Parcel")),
};
const colors=["#ef5350","#fab63c","#de4a36","#55d9bf","#96b7ff","#f47b94","#66ddb4","#ff9971","#ffcc43","#76d5fd","#db94f8","#8bdb90"];
const art=[
 "M3 29h34l-4-12H18L5 23Zm2 0v6h6v-6m18 0v6h6v-6M17 18v-5h8v5",
 "M6 6h28v24H6ZM10 25l5-12 7 8 8-11M20 30v6m-8 0h16",
 "M9 29V9h22v20ZM11 13h18v9H11Zm5 17-6 6m14-6 6 6M20 9V4h6",
 "M5 8h30v24H5Zm0 19 9-10 6 6 4-4 11 10M26 14h1",
 "M2 32 14 13l8 13 6-10 10 16M10 6l8 3 12-4",
 "M4 11h32v20H4Zm11 4-6 6 6 6m10-12 6 6-6 6m-4-11-3 10",
 "M20 36V23L7 10V4m13 19 13-13V4M2 4h10m16 0h10",
 "M3 6h34v26H3Zm1 7h32M10 20h6v6h-6Zm14 0h6v6h-6Z",
 "M20 4a16 16 0 1 0 .1 0M20 12a8 8 0 1 0 .1 0M20 12v16M12 20h16",
 "M20 3v34M5 12l30 16M5 28l30-16M14 7l6 5 6-5M14 33l6-5 6 5",
 "M20 4a14 14 0 1 0 .1 0M20 4v14L11 37m18 0-9-19L7 12m13 6 13-6",
 "M4 12 20 5l16 7v17l-16 7-16-7ZM4 12l16 7 16-7M20 19v17M13 9l16 7v6",
];
function best(r:Runtime,n:number){
  const value=r.p.scores[key(n)],steps=r.p.scores[key(n,true)];
  const record=(v:number)=>n<3?v.toFixed(3)+" s":String(v);
  return value===undefined&&steps===undefined?"No play yet":[value!==undefined?"Best "+record(value):"",steps!==undefined?"Steps "+record(steps):""].filter(Boolean).join(" · ");
}
function directory(r:Runtime){
  const top=r.stack.findLast(v=>v.page==="arcade"&&!v.detail);
  if(top){while(r.panel!==top)r.stack.pop();r.notify()}
  else r.open("arcade");
}
function Game({r,n}:{r:Runtime;n:number}){
  const Game=machines[n],info=cabinets[n-1];
  const [step,mode]=useState(r.setting.reduced||r.setting.patient),[playing,play]=useState(false);
  const [round,ended]=useState<Round>();
  const [attempt,reset]=useState(0),[now,update]=useState(0);
  const start=useRef(0),done=useRef(false);
  const timed=n===7||n===9;
  const limit=n===7?36:24;
  const finish=(score:number,won:boolean,text:string)=>{
    if(done.current)return;
    done.current=true;
    beat(r,won?"win":"lose");
    if(won){stamp(r.p,n,score,step&&timed);r.checkpoint();r.notify()}
    ended({score,text,won});
  };
  useEffect(()=>{
    if(!playing||round||step||!timed)return;
    const timer=window.setInterval(()=>{
      if(document.hidden){start.current+=100;return}
      const elapsed=(performance.now()-start.current)/1000;
      update(elapsed);
      if(elapsed>=limit&&!done.current){
        done.current=true;beat(r,"lose");
        ended({won:false,score:0,text:"The shift ended. Try step mode to play without a clock."});
      }
    },100);
    return ()=>clearInterval(timer);
  },[playing,round,step,timed,limit,r]);
  const playAgain=()=>{reset(i=>i+1);done.current=false;play(false);ended(undefined);update(0);start.current=0};
  return <div className="p-stack p-cabinet" style={{"--paint":colors[n-1]} as React.CSSProperties}>
    <div className="p-marquee"><b>{numberOf(n)}</b><h3>{info[0]}</h3><span>{info[2]}<br/>{best(r,n)}</span></div>
    <p>{info[1]}</p>
    {round?<div className="p-verdict" data-won={round.won} role="status">
      {round.won&&<div className="p-confetti" aria-hidden>{Array.from({length:22},(_,i)=><i key={i} style={{"--i":i,background:colors[i%12]} as React.CSSProperties}/>)}</div>}
      <h3>{round.won?"Round complete":"Try again"} · {round.score}</h3>
      <p>{round.text}</p>
      {round.won&&r.p.unlocks.includes("neon-paint")&&<p>East aisle lit · Neon paint available in the garage.</p>}
      <button className="p-main" onClick={playAgain}>Play again</button>
    </div>:<>
      {timed&&(!playing?<button aria-pressed={step} onClick={()=>mode(!step)}>{step?"Step mode · Switch to timed":"Timed · Switch to step mode"}</button>:
        <span className="p-eyebrow">{step?"Step mode":Math.max(0,limit-Math.floor(now))+" s remaining"}</span>)}
      <Game key={attempt} step={step} r={r} finish={finish} start={()=>{if(!playing){start.current=performance.now();play(true)}}}/>
    </>}
    <div className="p-actions"><button onClick={()=>directory(r)}>Back to arcade</button>
      {!round&&<button onClick={playAgain}>Restart round</button>}
      <button onClick={()=>r.dismiss()}>Leave arcade</button></div>
  </div>;
}
function Floor({r}:{r:Runtime}){
  const [spot,set]=useState(r.arcadeSpot),[seated,sit]=useState(false);
  const play=(i:number)=>{
    r.selectCabinet(i);
    if(i<2)r.open("races",i?"garage":undefined);
    else if(i<6)r.open("play",itinerary[i-2]);
    else r.open("arcade",undefined,String(i+1));
  };
  const move=(i:number)=>{r.selectCabinet(i);set(i)};
  const row=(side:number)=>r.p.unlocks.includes(side?"neon-paint":"arcade-scarf");
  return <div className="p-stack p-arcade">
    <div className="p-actions">
      <button aria-pressed={!seated} onClick={()=>sit(false)}>Walk the aisles</button>
      <button aria-pressed={seated} onClick={()=>sit(true)}>Seated directory</button>
    </div>
    {seated?<div className="p-list">{cabinets.map(([name,info],i)=><div key={name}>
      <button onClick={()=>play(i)}>{numberOf(i+1)} · {name}</button>
      <p>{info}</p><span>{best(r,i+1)}</span>
    </div>)}</div>:<>
      <div className="p-machines" onKeyDown={e=>{
        const delta=({ArrowLeft:-1,ArrowRight:1,ArrowUp:-6,ArrowDown:6} as Record<string,number>)[e.key];
        if(delta){
          e.preventDefault();const id=(spot+delta+12)%12;move(id);e.currentTarget.querySelectorAll("button")[id].focus();
        }
      }}>
        {cabinets.map(([name],i)=><button key={name} aria-label={numberOf(i+1)+" · "+name} aria-pressed={spot===i}
          onFocus={()=>move(i)} onClick={()=>play(i)} onPointerEnter={()=>move(i)}
          style={{"--paint":colors[i]} as React.CSSProperties}>
          <b>{numberOf(i+1)}</b>
          <svg viewBox="0 0 40 40" aria-hidden><path d={art[i]} stroke="currentColor" strokeWidth="2.6" fill="none" strokeLinejoin="round" strokeLinecap="round"/></svg>
          <i>{r.p.outcomes.includes(key(i+1))?"★":"● •"}</i>
        </button>)}
        <div aria-hidden className="p-runner" style={{left:(spot%6+.5)*100/6+"%",top:spot>5?"55%":"43%"}}>
          <svg viewBox="0 0 36 54"><path d="M7 29L0 34l15 1" fill="#ff5548"/><path d="M10 31h18v19h-7v-8h-4v8h-7" fill="#728bb7"/>
            <rect x="7" y="20" width="23" height="16" rx="6" fill="#5192db"/><circle cx="18" cy="13" r="10" fill="#bb7043"/>
            <path d="M8 15V7L12 2h13l5 10-8-3-11 4M8 46h9v6H8zm13 0h9v6h-9z" fill="#222038"/><path stroke="#ff573e" strokeWidth="5" d="M7 23h22"/></svg>
        </div>
      </div>
      <div className="p-elevator">
        <button aria-label="Previous machine" onClick={()=>move((spot+11)%12)}>‹</button>
        <button className="p-main" onClick={()=>play(spot)}>Play {cabinets[spot][0]}</button>
        <button aria-label="Next machine" onClick={()=>move((spot+1)%12)}>›</button>
      </div>
      <span className="p-eyebrow">{numberOf(spot+1)} · {cabinets[spot][2]} · {best(r,spot+1)}</span>
      <p>{cabinets[spot][1]}</p>
      <p>Move with the arrow keys or the aisle buttons. Select a machine to play.</p>
    </>}
    <div className="p-grid">{[0,1].map(i=><div key={i} className="p-note"><b>{i?"East":"West"} aisle · {cabinets.slice(0,6).filter((_,j)=>r.p.outcomes.includes(key(i*6+j+1))).length}/6</b>
      <span>{i?"Neon paint":"Arcade scarf"} {row(i)?"unlocked":""}</span>
      {row(i)&&<button onClick={()=>{if(i)r.p.paints.hatch="#ce5cf5";else r.p.scarf="#4ce9ce";r.checkpoint();r.notify()}}>{i?"Paint hatchback":"Wear scarf"}</button>}
    </div>)}</div>
    <button onClick={()=>void r.travel(r.sim.map.get("wheel")!)}>Visit the wheel</button>
  </div>;
}
export default function Arcade({r}:{r:Runtime}){
  const n=Number(r.panel?.detail);
  return n>6&&n<=12?<Game key={n} n={n} r={r}/>:<Floor r={r}/>;
}
