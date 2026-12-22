import { accepts } from "../../../city/depot";
import { useState } from "react";
import { byId, fleet, type Place } from "../../../city/atlas";
import { arrivalBoard, nextStation } from "../../../city/transit";
import { distance } from "../../../city/spatial";
import Room from "./Room";
import type { Runtime } from "./runtime";
import MapCanvas,{metres} from "./Map";
import Icon from "./Icon";
import Screen from "./Screen";
import Portrait from "./Portrait";

export function Find({r,workOnly=false,flat=false}:{r:Runtime;workOnly?:boolean;flat?:boolean}){
  const [term,setTerm]=useState(""),[filter,setFilter]=useState(workOnly?"work":"all"),[where,area]=useState("");
  const {atlas,sim}=r;
  const [pin,select]=useState(r.panel?.id??sim.goal?.id);
  const active=byId(atlas,pin);
  const district=(p:Place)=>atlas.regions.find(d=>d.id===p.area)!.name;
  const q=term.trim().toLocaleLowerCase();
  const rank=(p:Place)=>!q?0:p.label.toLocaleLowerCase()===q?0:p.label.toLocaleLowerCase().startsWith(q)?1:2;
  const choices=atlas.places.filter(p=>{
    if(!p.handler||where&&p.area!==where||p.content&&!p.primary&&workOnly)return false;
    if(filter==="work"&&!p.content||filter!=="all"&&filter!=="work"&&p.kind!==filter&&p.prefab!==filter)return false;
    if(!sim.canSee(p)&&!p.content)return false;
    const w=atlas.work.find(w=>w.id===p.content);
    return !q||[p.name,p.label,district(p),p.prefab,p.content,...p.tags??[],w?.role,w?.description,...w?.technologies??[]].join(" ").toLocaleLowerCase().includes(q);
  }).sort((a,b)=>rank(a)-rank(b)||(workOnly?a.label.localeCompare(b.label):Number(b.id===active?.id)-Number(a.id===active?.id)||distance(sim.place(a),sim.at)-distance(sim.place(b),sim.at)));
  return <div className="p-stack">
    <div className="p-filters">
      <label><Icon name="search" size={19}/><input aria-label="Search the city" type="search" value={term} onChange={e=>setTerm(e.target.value)} placeholder="Work, technologies, names…"/></label>
      {!workOnly&&<select aria-label="Show" value={filter} onChange={e=>setFilter(e.target.value)}>
        {[["all","All places"],["work","Work"],["building","Buildings"],["stop","Transit"],["npc","People"],["vehicle","Vehicles"],["activity","Challenges"],["ticket","Transfers"],["prop","Street objects"]].map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select>}
      <select aria-label="District" value={where} onChange={e=>area(e.target.value)}>
        <option value="">All districts</option>{atlas.regions.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}
      </select>
    </div>
    <div className={workOnly||flat?"p-find-list":"p-full-map"}>
      {!workOnly&&!flat&&<div className="p-map-column">
        <MapCanvas r={r} large focus={active?sim.place(active):undefined}/>
        {active&&<div className="p-map-pin">
          <h3>{active.label}</h3>
          <p>{district(active)} · {metres(distance(sim.at,sim.place(active)))}</p>
          <div className="p-actions">
            <button className="p-main" onClick={()=>void r.travel(active)}>Go now</button>
            {!r.flat&&<button onClick={()=>r.pin(active)}>Pin directions</button>}
            <button onClick={()=>r.open("taxi",active.id)}>Taxi</button>
          </div>
          {sim.blocked.map(id=><p className="p-warning" key={id}>{atlas.roads.find(t=>t.id===id)?.brief??"Street closed for repairs"}</p>)}
          {r.route&&<details><summary>Directions · {sim.goal?.label}</summary>
            <select aria-label="Route mode" value={r.p.mode} onChange={e=>r.setMode(e.target.value as typeof r.p.mode)}>
              {["walk","step-free","bike","car","transit","water"].map(id=><option key={id}>{id}</option>)}
            </select>
            <ol>{r.route.streets.map((name,i,array)=>name===array[i-1]?null:<li key={i}>{name}</li>)}</ol><p>{r.route.note}</p>
          </details>}
        </div>}
      </div>}
      <div className="p-list">
        <span className="p-eyebrow" role="status">{choices.length} matches</span>
        {choices.map(p=>{
          const w=p.content?atlas.work.find(w=>w.id===p.content):undefined;
          const d=metres(distance(sim.place(p),sim.at));
          return <div key={p.id} data-picked={p===active&&!flat&&!workOnly}>
            <span>{district(p)} {!workOnly&&"· "+d}</span>
            <strong>{p.label}</strong>
            {w&&<p>{w.description}</p>}
            {w?.role&&<p>{w.role}</p>}
            <div className="p-actions">
              {w&&<button onClick={()=>r.read(w.id)}>Read {w.page?"case study":"summary"}</button>}
              {!workOnly&&!flat&&<button onClick={()=>select(p.id)} aria-pressed={p===active}>Locate</button>}
              {sim.canSee(p)&&<button onClick={()=>void r.travel(p)}>{workOnly?"Visit":flat?p.action:"Go"} <span className="sr-only">{p.label}</span><Icon name="next" size={16}/></button>}
              {workOnly&&w?.source&&<a href={w.source} target="_blank" rel="noopener noreferrer">Source ↗</a>}
            </div>
          </div>;
        })}
        {!choices.length&&<p>No matching addresses. Clear the search or choose another district.</p>}
      </div>
    </div>
  </div>;
}
export function Visit({r,p}:{r:Runtime;p:Place}){
  const w=r.atlas.work.find(w=>w.id===p.content);
  const area=r.atlas.regions.find(d=>d.id===p.area)!;
  const line:Record<string,string>={
    fleetview:"Catch a 510 as it enters the marked block. Keep the picture for Mira’s race board.",
    quicture:"Move one full-size photo from the phone to the laptop in Room 510.",
    hackcanada:"Sled through three light gates under the aurora.",
    wkt:"Resize a page, scrub an explainer, trace a test signup and tune a search title.",
  };
  return <div className={w?"p-address":"p-stack"}>
    {w&&<Room r={r} w={w}/>}
    <div className="p-stack">
    <Screen r={r} kind="monitor"><div className="p-stack">
    <span className="p-eyebrow">{area.name} · {p.content?"Work by Chirag Dalmia":"Port 510"}</span>
    <p className="p-lead">{w?.description??p.brief??area.landmark}</p>
    {w?.role&&<p>{w.role}</p>}
    {p.id==="beacon"&&r.p.unlocks.includes("beacon-panorama")&&<button onClick={()=>r.open("photo",p.id,"panorama")}>Lighthouse panorama</button>}
    {w&&<div className="p-actions">
      <button className="p-main" onClick={()=>r.read(w.id)}>Read {w.page?"case study":"summary"}</button>
      <button onClick={()=>r.open("play",w.id)}><Icon name="play" size={17}/>Try {w.title}</button>
      <button onClick={()=>r.open("map",p.id)}>Find on map</button>
    </div>}
    </div></Screen>
    {w&&(line[w.id]||p.brief)&&<div className="p-note"><strong>Interactive exhibit</strong><p>{line[w.id]??p.brief}</p></div>}
    {w?<div className="p-actions">
      {w.page&&<a href={w.page} target="_blank" rel="noopener noreferrer">Original article ↗</a>}
      {w.url&&w.url!==w.source&&<a href={w.url} target="_blank" rel="noopener noreferrer">Visit site ↗</a>}
      {w.source&&<a href={w.source} target="_blank" rel="noopener noreferrer">Source ↗</a>}
    </div>:<div className="p-actions">
      {p.id==="loft"&&<button onClick={()=>r.open("shelf")}>Trophy shelf</button>}
      <button onClick={()=>r.open("work")}>Work directory</button>
      <button onClick={()=>r.open("links")}>Profile & links</button>
      <button onClick={()=>r.open("pass")}>City Pass</button>
    </div>}
    </div>
  </div>;
}
export function Transit({r,p}:{r:Runtime;p:Place}){
  const ride=r.sim.ride;
  if(ride){
    const {stop,seconds}=nextStation(ride);
    return <div className="p-stack">
      <h3>{ride.service.line.name} · {ride.to.label}</h3>
      <p>Next stop · {stop.label} in {seconds} s</p>
      <div className="p-actions">
        {["Follow","Window seat","Wide view"].map((label,i)=><button key={label} aria-pressed={ride.view===i} onClick={()=>{ride.view=i;r.dismiss()}}>{label}</button>)}
        <button onClick={()=>void r.travel(stop,false)}>Get off at {stop.label}</button>
        {stop.id!==ride.to.id&&<button onClick={()=>void r.travel(ride.to,false)}>Skip to {ride.to.label}</button>}
        <button className="p-main" onClick={()=>r.dismiss()}>Keep riding</button>
      </div>
    </div>
  }
  const lines=r.sim.services.filter(s=>s.line.stops.includes(p.id));
  return <div className="p-stack">
    {lines.map(s=><div key={s.line.id}>
      <span className="p-eyebrow">{s.line.model}</span><h3>{s.line.name}</h3>
      {s.hold>0&&<p role="status">Delayed · waiting for the track to clear</p>}
      {arrivalBoard(s,p,r.sim.elapsed).map(({due,via})=><p key={via.id}>{due<1?"At the platform":Math.ceil(due)+" s"} · via {via.label}</p>)}<p>Take the next departure immediately or skip the trip.</p>
      <div className="p-list">{s.line.stops.map(id=>{
        const stop=byId(r.atlas,id)!;
        return <div key={id}>
          <strong>{stop.label}</strong>{p.id===id?<span>Here</span>:<div className="p-actions">
            {!r.flat&&<button onClick={()=>{r.sim.board(s,p,stop);r.dismiss()}}>Ride to {stop.label}</button>}
            <button onClick={()=>{
              if(r.task?.step.verb==="board"&&r.task.target.id===p.id)r.passStop(p,stop,s);
              else void r.travel(stop,false);
            }}>Skip to {stop.label}</button>
          </div>}
        </div>;
      })}</div>
    </div>)}
    <div className="p-actions"><button onClick={()=>r.open("map")}>Find a destination</button><button onClick={()=>r.open("garage",p.id)}>Borrow a vehicle</button></div>
  </div>;
}
const yards:Record<string,string[]>={All:[],Pedal:["wheels"],Road:["street","utility","race"],Water:["water"],Air:["air"],Snow:["snow"],Rail:["rail"]};
export function Fleet({r}:{r:Runtime}){
  const [yard,show]=useState("All");
  const bay=r.place??r.atlas.places.filter(p=>p.handler==="depot"||p.prefab==="stop").sort((a,b)=>distance(a,r.sim.at)-distance(b,r.sim.at))[0];
  return <div className="p-stack">
    <p>{r.flat?"City driving requires WebGL2. You can still travel by name or use a stop.":bay?"Borrow a vehicle where it is parked, or have one brought to "+bay.label+".":"Borrow any parked vehicle. Find the nearest stop, dock or trail on your map."}</p>
    {r.toast&&<p role="status">{r.toast}</p>}
    <div className="p-tabs" role="group" aria-label="Vehicle type">{Object.keys(yards).map(k=><button key={k} aria-pressed={yard===k} onClick={()=>show(k)}>{k}</button>)}</div>
    <div className="p-fleet">{r.atlas.places.filter(p=>p.kind==="vehicle"&&(yard==="All"||yards[yard].includes(fleet[p.prefab].family))).map(p=>{
      const v=fleet[p.prefab];
      return <div key={p.id}><Portrait r={r} p={p} paint={r.p.paints[p.prefab]??v.color}/>
        <strong>{p.label}</strong><p>{v.tip} {v.seats} {v.seats>1?"seats":"seat"}.</p><div className="p-actions">
          {!r.flat&&<button className="p-main" onClick={()=>void r.travel(p)}>Borrow {v.name}</button>}
          {!r.flat&&bay&&accepts(bay,p.prefab)&&<button onClick={()=>void r.requestVehicle(bay,p)}>Request here</button>}
          <button onClick={()=>r.open("map",p.id)}>Locate</button>
          <label className="p-paint" title="Paint"><span className="sr-only">Paint {v.name}</span><input type="color" value={r.p.paints[p.prefab]??v.color} onChange={e=>r.paint(p.prefab,e.target.value)}/></label>
        </div></div>;
    })}</div>
    <button onClick={()=>void r.recover()}>Recover to safe ground</button>
  </div>;
}
