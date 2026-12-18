import {useState} from "react";
import type { CityRecord,Step } from "../../../../city/records";
import { catalogue,kitFor } from "../../../../city/catalogue";
import { fields,parseRecord,verbs } from "../../../../city/schema";
import { fleet } from "../../../../city/atlas";
import { depends,owned } from "../../../../city/revision";
import { nearestOn } from "../../../../city/spatial";
import type {Studio} from "./studio";

function Instructions({s,row}:{s:Studio;row:CityRecord}){
  const steps=row.steps??[];
  const save=(next:Step[])=>s.edit(row.id,{steps:next});
  return <details><summary>Errand · {steps.length} steps</summary>
    {steps.map((step,i)=>{
      const update=(patch:Partial<Step>)=>save(steps.map((v,n)=>n===i?{...v,...patch}:v));
      return <fieldset key={i}><legend>Step {i+1}</legend>
        <label>Action<select value={step.verb} onChange={e=>update({verb:e.target.value as Step["verb"]})}>
          {verbs.map(verb=><option key={verb}>{verb}</option>)}</select></label>
        <label>Text<input value={step.text} onChange={e=>update({text:e.target.value})}/></label>
        <label>Destination<select value={step.target??""} onChange={e=>update({target:e.target.value||undefined})}>
          <option value="">Here</option>{s.atlas.places.map(p=><option key={p.id} value={p.id}>{p.label} · {p.id}</option>)}
          {s.atlas.work.map(p=><option key={p.id} value={p.id}>{p.title} · work</option>)}
        </select></label>
        <button onClick={()=>save(steps.filter((_,n)=>n!==i))}>Remove step</button>
      </fieldset>;
    })}
    <button onClick={()=>save([...steps,{verb:"reach",text:"Reach the tram.",target:"stop-quay"}])}>Add step</button>
  </details>;
}
function Dependencies({s,row}:{s:Studio;row:CityRecord}){
  const [ask,show]=useState(false),[replace,set]=useState("");
  const ids=owned(s.rows,s.pick),related=s.rows.filter(r=>depends(r,ids)&&!ids.has(r.id));
  const road=s.atlas.roads.find(r=>r.id===row.id);
  const adjacent=new Set<string>();
  if(road)for(const place of s.atlas.places)if(road.points.some(([x,z],i,pts)=>{
    if(!i)return false;
    return nearestOn(place,{x,z},{x:pts[i-1][0],z:pts[i-1][1]}).d2<(road.width*.5+6)**2;
  }))adjacent.add(place.id);
  const nearby=s.rows.filter(r=>adjacent.has(r.id)||depends(r,adjacent));
  return <>
    {road&&<details><summary>Road access · {nearby.length} addresses & jobs</summary>{nearby.map(r=><button key={r.id} onClick={()=>s.choose(r.id)}>{r.name??r.id}</button>)}</details>}
    {ask?<div className="p-note">
      <p>Delete {Array.from(ids).join(", ")}?</p>
      {related.length>0&&<>
        <p>Uses this selection · {related.map(r=>r.id).join(", ")}</p>
        <label>Dependants<select value={replace} onChange={e=>set(e.target.value)}>
          <option value="">Remove together</option>
          {s.atlas.places.filter(p=>!ids.has(p.id)).map(p=><option key={p.id} value={p.id}>Reassign to {p.label} · {p.id}</option>)}
        </select></label>
      </>}
      <div className="p-actions">
        <button onClick={()=>show(false)}>Keep</button>
        <button onClick={()=>s.delete(replace||undefined)}>Confirm delete</button>
      </div>
    </div>:<button onClick={()=>show(true)}>Delete selection</button>}
  </>;
}
function Raw({s,row}:{s:Studio;row:CityRecord}){
  const [error,tell]=useState("");
  return <details><summary>Source JSON</summary><form onSubmit={e=>{
    e.preventDefault();
    try{
      const value=parseRecord(JSON.parse(String(new FormData(e.currentTarget).get("source"))));
      if(value.id!==row.id||value.kind!==row.kind)throw new Error("ID and type are immutable. Clone to create a new object.");
      s.send(s.rows.map(r=>r.id===row.id?value:r));tell("");
    }catch(e){tell((e as Error).message)}
  }}>
    <textarea name="source" aria-label="Source JSON" defaultValue={JSON.stringify(row,null,2)} rows={13}/>
    <button>Apply JSON</button>{error&&<p role="alert">{error}</p>}
  </form></details>;
}
export default function Inspector({s,row}:{s:Studio;row:CityRecord}){
  const kit=kitFor(row),base=catalogue[row.kind+"/"+row.prefab];
  const work=s.atlas.work.find(w=>w.id===row.content);
  const patch=(v:Partial<CityRecord>)=>s.edit(row.id,v);
  const act=row.kind==="npc"||row.kind==="activity";
  const num=(k:"x"|"z"|"yaw"|"scale"|"radius"|"count"|"seed"|"width"|"speed"|"height",defaultValue=0)=>{
    const schema=fields[k];
    return <label key={k}>{k.toUpperCase()}<input aria-label={k} type="number" step={k==="scale"?.05:k==="yaw"?5:1}
      min={schema.minimum} max={schema.maximum} value={row[k]??defaultValue} onChange={e=>patch({[k]:+e.target.value})}/></label>;
  };
  const prose=(k:"brief"|"opening"|"branch"|"reply"|"ending"|"after"|"hint"|"reward")=>
    <label key={k}>{k}<input value={row[k]??""} maxLength={fields[k].maxLength} onChange={e=>patch({[k]:e.target.value||undefined})}/></label>;
  return <>
    <div className="ed-title"><strong>{row.id}</strong><small>{s.pick.length>1?s.pick.length+" selected":row.kind}</small></div>
    <div className="p-actions">
      <button onClick={()=>s.clone()}>Clone</button>
      <button onClick={()=>s.transform(0,0,15)}>Rotate 15°</button>
      <button onClick={()=>s.align()}>{s.pick.length>1?"Align":"Grid snap"}</button>
      <button onClick={()=>s.align(true)}>Façade snap</button>
      <button onClick={()=>patch({x:s.cursor.x,z:s.cursor.z})}>Move to cursor</button>
    </div>
    <label>Name<input value={row.name??""} maxLength={fields.name.maxLength} onChange={e=>patch({name:e.target.value||undefined})}/></label>
    <label>Prefab<select value={row.prefab} onChange={e=>patch({prefab:e.target.value})}>
      {Object.keys(catalogue).filter(key=>key.startsWith(row.kind+"/")).map(key=><option key={key}>{key.split("/")[1]}</option>)}
    </select></label>
    {row.socket&&<p>Offsets in {row.parent}’s local frame</p>}
    <div className="ed-coords">{num("x")}{num("z")}{num("yaw")}</div>
    <small>Ground snap · {s.r.sim.ground.land.ground(row.x,row.z).toFixed(2)} m</small>
    {row.kind==="scatter"?<>{num("count")}{num("seed")}{num("radius")}</>:row.kind==="road"?<>{num("width",10)}{num("speed",16)}
      {row.points&&<><label>Node<select value={s.node} onChange={e=>s.change(x=>x.node=+e.target.value)}>
        {row.points.map(([x,z],i)=><option value={i} key={i}>{i+1} · {x}, {z}</option>)}</select></label>
        <button onClick={()=>s.setTool("nodes")}>Move road point</button>
        <button onClick={()=>patch({points:[...row.points!,[s.cursor.x,s.cursor.z]]})}>Extend to cursor</button>
        {row.points.length>2&&<button onClick={()=>patch({points:row.points!.filter((_,i)=>i!==s.node)})}>Remove node</button>}</>}
    </>:<>
      {["prop","building"].includes(row.kind)&&num("scale",1)}
      <label>Paint<input type="color" value={kit.color} onChange={e=>patch({color:e.target.value})}/></label>
    </>}
    {row.kind==="building"&&<>
      <label>Exhibit<select value={row.content??""} onChange={e=>patch({content:e.target.value||undefined,handler:e.target.value||"visitor",primary:undefined})}>
        <option value="">Civic service</option>{s.atlas.work.map(w=><option key={w.id} value={w.id}>{w.title}</option>)}</select></label>
      {work&&<>
        <label>Primary entrance<input type="checkbox" checked={!!row.primary} onChange={e=>patch({primary:e.target.checked})}/></label>
        <strong className="ed-sign" style={{background:kit.color}}>{work.title}</strong>
        <p>{work.role??work.description}</p>
        {work.page&&<a href={work.page} target="_blank" rel="noopener noreferrer">Case study ↗</a>}
      </>}
    </>}
    {row.kind==="ticket"&&prose("hint")}
    {act&&<>{row.kind==="npc"?<>{prose("opening")}{prose("branch")}{prose("reply")}</>:prose("brief")}
      {prose("ending")}{prose("after")}{prose("reward")}
      <label>Vehicle<select value={row.vehicle??""} onChange={e=>patch({vehicle:e.target.value||undefined})}>
        <option value="">Any</option>{Object.keys(fleet).map(id=><option value={id} key={id}>{fleet[id].name}</option>)}</select></label>
      <Instructions row={row} s={s}/>
    </>}
    <details><summary>Inherited values</summary>
      <p>{base.w} × {base.d} × {base.h} m · {base.solid?"Solid":"Passable"} · {base.action} {base.handler}</p>
      <p>Overrides · {Object.keys(row).filter(k=>!fields[k]||fields[k].default!==undefined&&row[k as keyof CityRecord]!==fields[k].default||!["id","kind","prefab","x","z","version"].includes(k)&&fields[k].default===undefined).join(", ")||"none"}</p>
      <button onClick={()=>patch({color:undefined,scale:undefined,yaw:undefined})}>Use default appearance</button>
    </details>
    <Raw key={JSON.stringify(row)} row={row} s={s}/>
    <button className="p-main" onClick={()=>void s.play(row.id)}>{row.kind==="npc"?"Test conversation":row.kind==="vehicle"?"Test vehicle":row.kind==="activity"?"Test errand":"Test here"}</button>
    <Dependencies row={row} s={s}/>
  </>;
}
