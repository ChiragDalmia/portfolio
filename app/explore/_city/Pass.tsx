import {useState} from "react";
import {byId,type Place} from "../../../city/atlas";
import {itinerary} from "../../../city/sim";
import {cabinets,key} from "../../../city/cabinets";
import {progression} from "../../../city/progression";
import {distance} from "../../../city/spatial";
import type {Runtime} from "./runtime";
import Icon from "./Icon";
import {printView} from "./postcard";

const categories=["All","Transfers","Postcards","Medals","Diversions","Stories","Work","Arcade"];
function category(x:Place){
  if(x.kind==="ticket")return "Transfers";
  if(x.prefab==="lookout")return "Postcards";
  if(x.prefab==="route")return "Medals";
  if(x.prefab==="diversion")return "Diversions";
  if(x.kind==="npc")return "Stories";
  if(x.primary&&x.content)return "Work";
}
const rank=["Touring earns bronze","Bronze","Silver","Gold"];
export default function Pass({r}:{r:Runtime}){
  const {p,atlas,sim}=r;
  const [area,select]=useState(sim.region),[filter,show]=useState("All");
  const b=progression(p,atlas);
  const places=atlas.places.filter(x=>category(x)&&(!area||area===x.area)&&(filter==="All"||category(x)===filter));
  const next=atlas.places.filter(x=>category(x)&&x.prefab!=="diversion"&&!b.collected(x)&&sim.canSee(x))
    .sort((a,b)=>distance(sim.at,sim.place(a))-distance(sim.at,sim.place(b)))[0];
  const district=b.districts.find(d=>d.region.id===area);
  const counts=[b.tickets.length,b.postcards.length,b.medals.length,b.diversions.length,b.residents.length,b.work.length,b.machines.length];
  const totals=[48,12,12,12,24,16,12];
  return <div className="p-stack">
    <h3>The 5:10 run</h3>
    <div className="p-run">{itinerary.map(id=>{
      const place=byId(atlas,id)!,done=p.stories.includes(id);
      return <button key={id} data-done={done} onClick={()=>void r.travel(place)}><i><Icon name={done?"done":"tram"}/></i>{place.label}</button>;
    })}</div>
    {sim.complete&&<button className="p-main" onClick={()=>r.open("festival")}>Watch from here</button>}
    <div className="p-stats">{counts.map((n,i)=><div key={i}><strong>{n} / {totals[i]}</strong><span>{categories[i+1]}</span><meter min={0} max={totals[i]} value={n} aria-hidden/></div>)}</div>
    <div className="p-note">
      <strong>{b.complete?"Book complete · Harbour Suite":"Complete the book to unlock Harbour Suite"}</strong>
      <p>Collect the transfers, views, medals, stories, work and both arcade aisles. Bronze counts. Diversions are optional.</p>
      {next?<button onClick={()=>r.open("map",next.id)}>Nearest missing · {next.label}</button>:!b.complete&&<button onClick={()=>r.open("arcade","arcade")}>Visit Arcade 27</button>}
      {b.complete&&<button onClick={()=>r.open("festival")}>Watch the wheel finale</button>}
    </div>
    {p.unlocks.includes("arcade-scarf")&&<button onClick={()=>r.applyReward("scarf")}>Wear the arcade scarf</button>}
    {p.unlocks.includes("neon-paint")&&<button onClick={()=>r.applyReward("paint")}>Apply neon paint to the coupe</button>}
    <div className="p-filters">
      <label>District<select value={area} onChange={e=>select(e.target.value)}><option value="">All districts</option>
        {b.districts.map(d=><option value={d.region.id} key={d.region.id}>{d.region.name}{d.painted?" ✓":""}</option>)}</select></label>
      <label>Category<select value={filter} onChange={e=>{show(e.target.value);if(e.target.value!=="All")select("")}}>
        {categories.map(c=><option key={c}>{c}</option>)}</select></label>
    </div>
    {district&&<p>{district.painted?"Shelter repainted":"Four transfers and a postcard repaint the shelter"} · {district.shelter?.label}</p>}
    <div className="p-list">{places.map(x=>{
      const done=b.collected(x),medal=p.medals[x.id]??0;
      return <div key={x.id}>
        <span>{category(x)} · {done?"Collected":"Missing"}</span><strong>{x.label}</strong>
        {x.prefab==="route"&&<p>{rank[medal]} · Silver {x.silver}s · Gold {x.gold}s {p.scores[x.id]?"· Best "+p.scores[x.id].toFixed(1)+"s":""}</p>}
        {x.reward&&<p>Reward · {x.reward.replaceAll("-"," ")}</p>}
        {x.hint&&<p>{p.visited.includes(x.area)?x.hint:"Visit the district to reveal the hint."}</p>}
        {done&&x.prefab==="lookout"&&<canvas className="p-picture" width={960} height={540} role="img" aria-label={x.label}
          ref={c=>{if(c)c.getContext("2d")?.drawImage(printView(r,x),0,0)}}/>}
        {sim.canSee(x)?<div className="p-actions">
          <button onClick={()=>r.open("map",x.id)}>Directions</button>
          <button onClick={()=>void r.travel(x,x.kind!=="ticket"||r.flat)}>{x.kind==="ticket"&&r.flat?"Collect by name":"Go to"} {x.label}</button>
          {x.steps&&<button onClick={()=>r.open(x.kind==="npc"?"talk":"job",x.id)}>Instructions</button>}
        </div>:<p>District closed. Your progress is saved.</p>}
      </div>;
    })}</div>
    {(filter==="Arcade"||filter==="All")&&<>
      <h3>Arcade 27</h3>
      <p>First aisle · {p.unlocks.includes("arcade-scarf")?"Scarf earned":"Unlock the arcade scarf"}<br/>Second aisle · {p.unlocks.includes("neon-paint")?"Paint earned":"Unlock neon paint"}</p>
      {cabinets.map(([title],i)=><button key={title} onClick={()=>r.open("arcade","arcade")}>{b.machines.includes(key(i+1))?"✓ ":""}{title}</button>)}
    </>}
    <button onClick={()=>r.open("map")}>Browse the atlas</button>
    <button onClick={()=>r.open("shelf")}>Trophy shelf</button>
  </div>;
}
