import {diff,pathFor,same} from "../../../../city/revision";
import {exportFile} from "../Settings";
import type {Studio} from "./studio";
const show=(value:unknown)=>value===undefined?"removed":typeof value==="string"?value:JSON.stringify(value);
export default function Review({s}:{s:Studio}){
  const edits=diff(s.session.records,s.rows);
  return <>
    <strong>{edits.length} source changes</strong>
    {s.conflicts.map(({id,key,mine,theirs,old})=><div className="p-note" key={id+key}>
      <h3>{id} · {key}</h3>
      <p>Original · {show(old)}</p>
      <button onClick={()=>s.resolve(id+"."+key,"mine")}>Mine · {show(mine)}</button>
      <button onClick={()=>s.resolve(id+"."+key,"theirs")}>Incoming · {show(theirs)}</button>
    </div>)}
    {edits.map(({id,kind,after})=>{
      const before=s.session.records.find(r=>r.id===id);
      const keys=Array.from(new Set([...Object.keys(before??{}),...Object.keys(after??{})]));
      return <details key={id} open><summary>{!before?"Add":!after?"Delete":"Edit"} · {id}</summary>
        <small>{pathFor({id,kind})}</small>
        {keys.map(k=>{
          const key=k as keyof typeof before & keyof NonNullable<typeof after>,a=before?.[key],b=after?.[key];
          if(same(a,b))return null;
          return <div className="ed-diff" key={key}><b>{k}</b><del>{show(a)}</del><ins>{show(b)}</ins></div>;
        })}
      </details>;
    })}
    <button className="p-main" disabled={!edits.length||!!s.issues.length||!s.editable} onClick={()=>void s.save()}>
      {s.session.mode==="local"?"Save source":"Save draft"}</button>
    {s.session.mode==="hosted"&&<>
      {s.session.preview&&<a href={s.session.preview} target="_blank" rel="noopener noreferrer">View preview ↗</a>}
      <button disabled={!!edits.length||!s.editable} onClick={()=>void s.save(true)}>Publish · open review</button>
      {s.session.published&&<a href={s.session.published} target="_blank" rel="noopener noreferrer">Review changes ↗</a>}
    </>}
    <button onClick={()=>exportFile("port-510-draft.json",new Blob([s.export()],{type:"application/json"}))}>Export draft</button>
    <label>Import<input type="file" accept="application/json,.json" onChange={async e=>{
      const file=e.target.files?.[0];if(!file)return;
      if(file.size>3000000)s.info("Choose a draft under 3 MB.");else s.restore(await file.text());
    }}/></label>
    {s.available.map((key,i)=><button key={key} onClick={()=>s.restore(localStorage.getItem(key)??"")}>Recover unsaved draft {i+1}</button>)}
  </>;
}
