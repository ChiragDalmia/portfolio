"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { circuits, drivers, standings, type Circuit, type Result } from "./circuit";
import { empty, read, write, tagged, pitKey, type Campaign } from "./campaign";
import type { Revision } from "./rules";
import "./game.css";
export {validResult} from "./cup";

// Both standalone routes and city hosts mount this hook. Practice does
// not even open the championship slot.
export function useProgress<T>(key:string,initial:T,valid:(value:T)=>boolean,isolated=false){
  const [state,set]=useState<Campaign<T>|null>(null);
  const current=useRef<Campaign<T>|null>(null);
  useEffect(()=>{
    const frame=requestAnimationFrame(()=>{
      let data=empty(initial);
      if(!isolated)try{data=read(localStorage,key,initial,valid)}catch{data.unavailable=true}
      current.current=data;set(data);
    });
    return ()=>cancelAnimationFrame(frame);
  },[key,initial,valid,isolated]);
  useEffect(()=>{
    let active=true,stop:(()=>void)|undefined;
    void import("./pad").then(m=>{if(active)stop=m.menus()}).catch(()=>{});
    return ()=>{active=false;stop?.()};
  },[]);
  const save=(next:T,rules?:Revision,confirm=false)=>{
    const before=current.current;
    if(!before||!valid(next))return false;
    let result=empty(next);
    if(!isolated)try{result=write(localStorage,key,before,next,valid,rules,confirm)}
    catch{result={...before,value:next,unavailable:true}}
    current.current=result;set(result);
    return !result.conflict&&!result.invalid&&!result.choose;
  };
  const notice=state?.conflict?"Another tab changed this save. Reload before continuing.":state?.unavailable?
    "Storage is off. This visit only.":state?.invalid?"This save couldn’t be read. Keep a copy before you reset it.":"";
  function restore() {
    const raw=state?.previous;if(!raw)return;
    const value:T=JSON.parse(raw);
    const revision=tagged(state.previousTag??null,raw);
    if(!revision&&key===pitKey){
      const next={...state!,value,choose:true,invalid:false,rules:"original" as const};
      current.current=next;set(next);return;
    }
    if(valid(value))save(value,revision,true);
  }
  const canPlay=!!state&&!state.invalid&&!state.conflict&&!state.choose;
  const backup=state?.invalid||state?.conflict?state.raw:state?.previous??state?.raw;
  const tools=state&&!isolated&&(backup!=null||state.unavailable||state.conflict)?
    <details className="insight campaign-tools" open={state.invalid||state.conflict}>
      <summary>Save &amp; recovery</summary>
      <div className="actions">
        <a className="quiet" href={"data:application/json;charset=utf-8,"+encodeURIComponent(backup??JSON.stringify(state.value))}
          download={key.split(":")[0]+"-save.json"}>Export save</a>
        {state.previous&&!state.conflict&&!state.choose&&<button className="quiet" onClick={()=>{
          if(window.confirm("Replace this campaign with its previous checkpoint?"))restore();
        }}>Restore previous</button>}
        {!state.conflict&&!state.choose&&<button className="quiet" onClick={()=>{
          if(window.confirm("Reset this campaign? Your city and the other championship are separate."))save(initial,"traffic",true);
        }}>Reset campaign</button>}
        {state.conflict&&<button className="quiet" onClick={()=>location.reload()}>Reload save</button>}
      </div>
    </details>:null;
  return {progress:state?.value??null,save,notice,canPlay,tools,choose:state?.choose,rules:state?.rules??"traffic"};
}

export function CircuitMap({ track, cars = [] }: { track: Circuit; cars?: number[] }) {
  const [x,z] = track.map(0);
  return (
    <svg className="course-map" viewBox="0 0 360 220" aria-hidden="true">
      <path d={track.path} fill="none" stroke="#07132b" strokeWidth="16" />
      <path d={track.path} fill="none" stroke="currentColor" strokeWidth="8" />
      <path d={`M${x} ${z-11}v22`} stroke="#ffca32" strokeWidth="8" />
      {cars.map((s,i) => {
        const [cx,cy] = track.map(s);
        return <circle key={i} cx={cx} cy={cy} r={i ? 9 : 13} fill={drivers[i].color} stroke={i ? "#10142b" : "white"} strokeWidth="4" />;
      }).reverse()}
    </svg>
  );
}

export function Results({ races, children }: { races: Result[]; children?: ReactNode }) {
  const table = standings(races);
  const rank = table.findIndex(row => row.id === 0) + 1;
  const complete = races.length === circuits.length;
  return (
    <section className="results" aria-label="Championship standings">
      <h2>{complete ? rank === 1 ? "You won the cup!" : `Championship finish · P${rank}` : "Championship standings"}</h2>
      {children}
      <ol>
        {table.map(({ name, id, color, total }, i) => (
          <li key={id} className={id === 0 ? "player-row" : ""}>
            <span>{i+1}</span><i style={{ background: color }} />{name}<strong>{total} pts</strong>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Panel({ children, label }: { children: ReactNode; label: string }) {
  const node = useRef<HTMLDivElement>(null);
  useEffect(() => {
    node.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="panel" aria-label={label} role="region" tabIndex={-1} ref={node}>
      {children}
    </div>
  );
}
