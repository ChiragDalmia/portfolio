import {useEffect,useState} from "react";
import { circuits,clock } from "../circuit";
import { gpKey,read } from "../campaign";
import { emptyCup,validCup } from "../cup";
import type { Runtime } from "./runtime";
import Screen from "./Screen";

const victories=[["grand-prix","Grand Prix"],["pit-wall-traffic","Pit Wall"],["pit-wall-original","Pit Wall · original"]];
export function Shelf({r}:{r:Runtime}){
  return <div className="p-stack"><h3>Trophy shelf</h3>
    <div className="p-list">{victories.map(([code,name])=>{
      const cup=r.p.scores["cup:"+code];
      const results=circuits.map(({name},i)=>[name,r.p.scores[code+"-best-"+i]] as const).filter(([,time])=>time);
      if(code==="pit-wall-original"&&!results.length)return null;
      return <div key={code}>
        <span>{cup?"Championship · P"+cup:results.length+" / 3 rounds"}</span>
        <strong>{name}</strong>
        {results.map(([title,time])=><p key={title}>{title} · {clock(time)}</p>)}
      </div>;
    })}</div>
    {circuits.map(({name},i)=>{
      const time=r.p.scores["practice-best-"+i]??r.p.scores["qualifying-best-"+i];
      return time?<p key={name}>{name} · best solo lap {clock(time)}</p>:null;
    })}
    <button onClick={()=>r.open("races")}>Race Control</button>
  </div>;
}
export default function RaceDesk({r,pit=false}:{r:Runtime;pit?:boolean}){
  const [next,set]=useState(0);
  useEffect(()=>{
    if(r.editor)return;
    const frame=requestAnimationFrame(()=>{
      try{set(read(localStorage,gpKey,emptyCup,validCup).value.races.length)}catch{}
    });
    return ()=>cancelAnimationFrame(frame);
  },[r]);
  const [selection,choose]=useState(r.place?.circuit??0);
  const gate=r.atlas.places.find(p=>p.circuit===(next%3)&&p.kind==="building")!;
  const venue=circuits[selection];
  const practice=(ride=false)=>r.open("gp",undefined,(ride?"ride-":"practice-")+selection);
  return <div className="p-stack">
    <Screen r={r} kind="monitor"><div className="p-stack">
      <span className="p-eyebrow">{pit?"Garage · Pit Wall":"Race Control · Car 27"}</span>
      <h3>{pit?"Call the strategy":venue.name}</h3>
      <p>{pit?"Six, eight and ten laps. Check Timing for the forecast, tyre life and your predicted pit exit.":venue.tip}</p>
      <div className="p-actions">
        {!r.flat&&!pit&&<button className="p-main" onClick={()=>r.open("gp")}>Resume championship</button>}
        <button className={pit||r.flat?"p-main":""} onClick={()=>r.open("pit")}>Open Pit Wall</button>
      </div>
      {r.flat?<p>City driving and the 3D Grand Prix need WebGL 2. Pit Wall can be played here.</p>:
        <><p>{next===3?"Cup completed · view standings or start over":"Next cup round · "+circuits[next].name}</p>
        {next!==3&&r.place!==gate&&<button onClick={()=>void r.travel(gate)}>Go to {gate.label}</button>}</>}
      </div></Screen>
    <label>Practice venue<select value={selection} onChange={e=>choose(Number(e.target.value))}>{circuits.map((c,i)=><option key={c.name} value={i}>{c.name}</option>)}</select></label>
    <div className="p-actions">
      {!r.flat&&<><button onClick={()=>practice()}>Practice {venue.name}</button>
        <button onClick={()=>practice(true)}>Passenger lap</button></>}
      <button onClick={()=>r.open("pit",undefined,"stint-"+selection)}>Single stint</button>
      <button onClick={()=>r.open("shelf")}>Trophy shelf</button>
    </div>
    <p>Practice and single stints leave both championships untouched.</p>
    <div className="p-actions">
      <a href="/explore/grand-prix" target="_blank" rel="noopener noreferrer">Standalone Grand Prix ↗</a>
      <a href="/explore/pit-wall" target="_blank" rel="noopener noreferrer">Standalone Pit Wall ↗</a>
    </div>
  </div>;
}
