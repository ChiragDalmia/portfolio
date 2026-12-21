import {useState} from "react";
import { byId,fleet,type Place } from "../../../city/atlas";
import { schedule,convoy } from "../../../city/encounters";
import { deed,offer } from "../../../city/jobs";
import type { Runtime } from "./runtime";
import Icon from "./Icon";
import Portrait from "./Portrait";

export function Messages({r}:{r:Runtime}){
  const current=r.task;
  const [filter,show]=useState("all");
  const jobs=r.atlas.places.filter(x=>x.steps?.length&&(filter==="all"||filter==="done"&&r.p.outcomes.includes(x.id)||filter===x.kind));
  return <div className="p-stack">
    {current&&<button className="p-main" onClick={()=>r.open("job",current.owner.id)}>{current.step.text}<Icon name="next"/></button>}
    <p>Call a resident or replay a completed errand. Choose Meet now to arrange the right time and weather.</p>
    <label>Show<select value={filter} onChange={e=>show(e.target.value)}><option value="all">All invitations</option>
      <option value="npc">Contacts</option><option value="activity">Challenges</option><option value="done">Completed</option></select></label>
    <div className="p-list p-contacts">{jobs.map(x=><button key={x.id} onClick={()=>r.open(x.kind==="npc"&&x.id!==current?.owner.id?"talk":"job",x.id)}>
      {x.kind==="npc"?<Portrait r={r} p={x} small/>:<i><Icon name="pin"/></i>}
      <strong>{x.label}</strong><span>{r.atlas.regions.find(d=>d.id===x.area)?.name}</span><Icon name={r.p.outcomes.includes(x.id)?"done":"next"}/></button>)}</div>
  </div>;
}

export default function Job({r,p}:{r:Runtime;p:Place}){
  const [feedback,tell]=useState(""),[aborting,confirm]=useState(false);
  const j=r.task,active=j?.owner.id===p.id,complete=r.p.outcomes.includes(p.id),end=r.panel?.detail==="complete";
  const reason=offer(r.sim,p);
  const title=p.kind==="npc"?"Conversation":p.prefab==="route"?"District route":"City errand";
  const rides=p.vehicle?r.atlas.places.find(t=>t.kind==="vehicle"&&t.prefab===p.vehicle):null;
  const start=(assisted:boolean)=>r.beginJob(p,assisted);
  const go=(answer?:number)=>tell(r.doTask(answer));
  return <div className="p-stack">
    <span className="p-eyebrow">{title} · {active?"Step "+(j.state.stage+1)+" / "+p.steps!.length:complete?"Completed":"Available"}</span>
    {end&&<div className="p-note">
      {p.kind==="npc"&&<Portrait r={r} p={p} small/>}
      <h3>{p.kind==="npc"?p.label: "Delivered"}</h3>
      <p className="p-lead">{p.ending}</p>
      {p.duration&&r.p.scores["shift-"+p.id]>0&&<p>Best service score · {r.p.scores["shift-"+p.id]} / 1000</p>}
      {p.reward&&<p>City Pass · {p.reward.replaceAll("-"," ")}</p>}
      {r.p.medals[p.id]>0&&<p>{["","Bronze","Silver","Gold"][r.p.medals[p.id]]} medal</p>}
    </div>}
    {active?<><h3>{j.step.text}</h3>
      {p.id==="ren"&&j.state.stage>0&&<>
        <span className="p-eyebrow">Exchange · Pinned record</span>
        <table><thead><tr><th>Route</th><th>Bus</th><th>Time</th></tr></thead><tbody>{convoy.map(v=><tr key={v.id}><td>{v.line}</td><td>{v.id}</td><td>{v.time}</td></tr>)}</tbody></table>
        {j.state.faults>0&&<p>Look at the blue rows. Three different buses passed within fifteen seconds.</p>}
      </>}
      {p.id!=="ren"&&j.state.items.length>0&&<p>Carrying {j.state.items.map(id=>byId(r.atlas,id)?.label).join(", ")}</p>}
      {p.prefab==="route"&&<p>Gold {p.gold}s · Silver {p.silver}s · {j.state.elapsed.toFixed(1)}s elapsed{j.state.faults?" · Clean run lost":""}</p>}
      {j.target.prefab==="buoy"&&<p>Chart station · {r.sim.staging(j.target)?.label}</p>}
      {p.id==="two-size-sign"&&<div className="p-note"><strong>Studio Row →</strong><strong style={{width:"6ch"}}>Studio<br/>Row →</strong></div>}
      {p.id==="signal-shift"&&<div className="p-note"><span>Requests per hour</span>{[8,42,7].map((n,i)=><label key={i}>{i+4} pm <meter min={0} max={45} value={n}/> {n}</label>)}</div>}
      <div className="p-actions">
        {!r.flat&&!j.state.assisted&&j.step.verb==="board"&&j.step.vehicle&&<button className="p-main" onClick={()=>void r.loan()}>Borrow {j.target.label} at start</button>}
        {j.near&&j.step.options?.map((v,i)=><button key={i} onClick={()=>go(i)}>{v}</button>)}
        {j.near&&!j.step.options&&<button className="p-main" onClick={()=>go()}>{p.id==="last-ferry"&&j.step.verb==="event"?"Signal next sailing at "+j.target.label:deed(j)}</button>}
        {!j.near&&<button className="p-main" onClick={()=>void r.assist()}>Go to {j.target.label}</button>}
        {!r.flat&&<button onClick={()=>r.pin(j.target)}>Show directions</button>}
        {!r.flat&&!r.sim.at.ride&&<button onClick={()=>r.pin(j.target,true)}>Walk there</button>}
        {rides&&!j.validVehicle&&j.step.verb!=="board"&&<button onClick={()=>void r.travel(rides)}>Borrow {fleet[p.vehicle!].name}</button>}
      </div>
      {feedback&&<p role="alert">{feedback}</p>}
      {j.step.hint&&<details><summary>Hint</summary><p>{j.step.hint}</p></details>}
      <p>{j.state.assisted?"Touring · take each step by name.":"Follow the map or use Go to for assisted play."}</p>
    </>:!end&&<p className="p-lead">{p.brief??p.opening}</p>}
    {!end&&<ol className="p-itinerary">{p.steps?.map((s,i)=><li key={i} aria-current={active&&j.state.stage===i?"step":undefined}>
      {s.text}{active&&i<j.state.stage?" ✓":""}
    </li>)}</ol>}
    {active?<div className="p-actions">
      {!r.flat&&<button className="p-main" onClick={()=>r.dismiss()}>Keep going</button>}
      <button onClick={()=>{r.retryJob();tell("")}}>Retry step</button>
      <button onClick={()=>{schedule(r.sim,p);start(j.state.assisted)}}>Restart errand</button>
      {aborting?<><button onClick={()=>confirm(false)}>Keep errand</button><button onClick={()=>r.endJob()}>Confirm abandon</button></>:<button onClick={()=>confirm(true)}>Abandon</button>}
    </div>:<>
      {j&&<p>This replaces your current errand, {j.owner.label}.</p>}
      {reason?<><p>{reason}</p>{!p.prerequisite&&<button onClick={()=>{schedule(r.sim,p);r.checkpoint();r.notify()}}>Meet now</button>}<button onClick={()=>r.open("radio")}>Radio & Forecast</button></>:<div className="p-actions">
        {end&&<button className="p-main" onClick={()=>r.dismiss()}>Back to the city</button>}
        {!r.flat&&<button className={end?"":"p-main"} onClick={()=>start(false)}>{complete?"Replay":j?"Replace and start":"Start errand"}</button>}
        <button onClick={()=>start(true)}>Tour by name</button>
        {complete&&<button onClick={()=>r.open("pass")}>City Pass</button>}
      </div>}
    </>}
  </div>;
}
