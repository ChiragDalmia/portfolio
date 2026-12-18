import {useEffect,useState,useSyncExternalStore} from "react";
import type {Runtime} from "../runtime";
import {layers,type Studio,type Tab,type Tool} from "./studio";
import {kinds} from "../../../../city/schema";
import {climates,type Weather} from "../../../../city/profile";
import {timeString} from "../../../../city/time";
import {clamp} from "../../../../city/spatial";
import {stamps} from "./presets";
import Viewport from "./Viewport";
import Review from "./Review";
import Inspector from "./Inspector";
import "./editor.css";

const tools:[Tool,string][]=[["select","Select"],["pan","Pan"],["orbit","Orbit"],["move","Move"],["rotate","Rotate"],["stamp","Stamp"],["nodes","Nodes"]];
const tabs:[Tab,string][]=[["objects","Objects"],["inspect","Inspect"],["layers","Layers"],["review","Review"]];
function shortcuts(s:Studio){
  const press=(e:KeyboardEvent)=>{
    if(e.target instanceof Element&&e.target.closest("input,select,textarea,[contenteditable=true]"))return;
    if(e.ctrlKey||e.metaKey){
      if(e.code==="KeyZ"){e.preventDefault();s.history(e.shiftKey)}
      if(e.code==="KeyY"){e.preventDefault();s.history(true)}
      if(e.code==="KeyD"){e.preventDefault();s.clone()}
      return;
    }
    const d=e.shiftKey?10:s.snap;
    const dx=e.key==="ArrowLeft"?-d:e.key==="ArrowRight"?d:0,dz=e.key==="ArrowUp"?-d:e.key==="ArrowDown"?d:0;
    if(dx||dz){e.preventDefault();s.transform(dx,dz)}
    if(e.code==="KeyR")s.transform(0,0,e.shiftKey?-15:15);
  };
  window.addEventListener("keydown",press);return ()=>window.removeEventListener("keydown",press);
}
function Objects({s}:{s:Studio}){
  const data=s.rows.filter(r=>(s.kind==="all"||s.kind===r.kind)&&[r.name,r.id,r.prefab,r.content].join(" ").toLowerCase().includes(s.search.toLowerCase()));
  return <>
    <label>Stamp<select aria-label="Stamp prefab" value={s.preset} onChange={e=>s.change(a=>a.preset=e.target.value)}>
      {stamps.map(v=><option value={v} key={v}>{v.replace("/"," · ")}</option>)}
    </select></label>
    <div className="p-actions">
      <button onClick={()=>s.add()} className="p-main">Add at cursor</button>
      <button aria-pressed={s.tool==="stamp"} onClick={()=>s.setTool("stamp")}>Place on map</button>
    </div>
    <small>Select a scatter preset to paint a seeded grove, flowers or a block.</small>
    <label>Search<input type="search" value={s.search} onChange={e=>s.change(a=>a.search=e.target.value)} placeholder="Name or ID"/></label>
    <label>Layer<select value={s.kind} onChange={e=>s.change(a=>a.kind=e.target.value)}>
      <option value="all">All · {s.rows.length}</option>{kinds.map(v=><option key={v}>{v}</option>)}
    </select></label>
    <small>{data.length} matching records</small>
    <div className="ed-list">{data.map(r=><div key={r.id}>
      <input aria-label={"Select "+r.id} type="checkbox" checked={s.pick.includes(r.id)} onChange={()=>{
        s.choose(r.id,true,false);s.change(a=>a.tab="objects");
      }}/>
      <button onClick={()=>s.choose(r.id)}><strong>{r.name??r.id}</strong><small>{r.id} · {r.kind}</small></button>
    </div>)}</div>
  </>;
}
function Layers({s}:{s:Studio}){
  return <>
    <label>Grid (m)<select value={s.snap} onChange={e=>s.change(a=>a.snap=+e.target.value)}>
      {[.05,.25,.5,1,2,5,10].map(n=><option key={n}>{n}</option>)}
    </select></label>
    {layers.map(key=><label key={key}>{key}<input type="checkbox" checked={s.layer.has(key)} onChange={()=>s.layerToggle(key)}/></label>)}
    <label>{timeString(s.time)}<input aria-label="Preview time" type="range" min="0" max="1439" value={s.time} onChange={e=>s.change(x=>x.time=+e.target.value)}/></label>
    <label>Weather<select value={s.weather} onChange={e=>s.change(x=>x.weather=e.target.value as Weather)}>
      {climates.map(k=><option key={k}>{k}</option>)}
    </select></label>
    <p>Arrow keys nudge the selection, Shift nudges 10 m, R rotates. Drag with the right button to orbit. Use Shift to select multiple markers.</p>
  </>;
}
export default function Editor({r}:{r:Runtime}){
  const s=r.editor!;
  useSyncExternalStore(s.subscribe,s.snapshot,s.snapshot);
  useEffect(()=>shortcuts(s),[s]);
  const [hidden,hide]=useState(false);
  return <div className="ed" data-hide={hidden}>
    <Viewport s={s}/>
    <div className="ed-tools">
      {tools.map(([key,name])=><button key={key} aria-pressed={s.tool===key} onClick={()=>s.setTool(key)}>{name}</button>)}
      <button onClick={()=>s.change(x=>x.camera.pitch=1.568)}>Top</button>
      <button aria-label="Zoom in" onClick={()=>s.change(x=>x.camera.range=clamp(x.camera.range*.67,12,500))}>+</button>
      <button aria-label="Zoom out" onClick={()=>s.change(x=>x.camera.range=clamp(x.camera.range*1.5,12,500))}>−</button>
      <button onClick={()=>hide(!hidden)}>{hidden?"Show panel":"Hide panel"}</button>
    </div>
    <aside hidden={hidden}>
      <div className="ed-status">
        <div className="ed-title"><b>{s.session.mode==="local"?"Local":"Draft"} · {s.session.revision.slice(0,8)}</b>
          <strong>{s.dirty?"Unsaved":"Saved"}</strong></div>
        <small role="status">{s.status||"Changes stay here until you save."}</small>
        <div className="ed-history">
          <button disabled={!s.undo.length||!s.editable} onClick={()=>s.history()}>Undo</button>
          <button disabled={!s.redo.length||!s.editable} onClick={()=>s.history(true)}>Redo</button>
          <button disabled={s.saving||!!s.issues.length} onClick={()=>void s.play()}>Play here</button>
        </div>
        <div className="ed-tabs">{tabs.map(([key,name])=><button key={key} aria-pressed={key===s.tab} onClick={()=>s.change(a=>a.tab=key)}>{name}{key==="review"&&s.dirty?" "+s.changes.length:""}</button>)}</div>
      </div>
      <div className="ed-main" key={s.tab+(s.tab==="inspect"?s.selected?.id:"")}>
        {s.issues.length>0&&<div className="ed-issues" role="alert"><strong>Check these addresses</strong>{s.issues.map((issue,i)=>
          <button key={i} onClick={()=>s.choose(issue.id)}>{issue.id} · {issue.message} {issue.fix}</button>)}</div>}
        {s.tab==="objects"?<Objects s={s}/>:s.tab==="layers"?<Layers s={s}/>:s.tab==="review"?<Review s={s}/>:
          s.selected?<Inspector s={s} row={s.selected}/>:<p>Select a marker or an object in the list.</p>}
      </div>
    </aside>
    <div className="ed-coord"><span>{s.cursor.x}, {s.cursor.z} m · {s.pick.length} selected</span>
      <button onClick={()=>s.change(a=>a.camera.centre={...a.cursor})}>Centre</button>
    </div>
  </div>;
}
