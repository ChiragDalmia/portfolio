"use client";

import Link from "next/link";
import {returnToWall} from "@/components/commentStuff/returnToWall";
import { useEffect,useEffectEvent, useRef, useState, type ComponentType, type ReactNode } from "react";
import type { EntryProps, Launch, SessionProps } from "./entry";
import { placeFromHash } from "./entry";

type Visit = { request:Launch; Session:ComponentType<SessionProps> };
export default function Launcher({guide,flags,poster,children}:EntryProps & {poster:ReactNode;children:ReactNode}) {
  const [visit,setVisit]=useState<Visit>();
  const [arriving,setArriving]=useState(flags.enabled);
  const [loading,setLoading]=useState(false);
  const [fading,setFading]=useState(false);
  const [saved,setSaved]=useState(false);
  const [error,setError]=useState("");
  const [sound,setSound]=useState<boolean>();
  const [focus,setFocus]=useState<string>();
  const [query,setQuery]=useState("");
  const [district,setDistrict]=useState("");
  const original=useRef<HTMLElement|null>(null);
  const generation=useRef({id:0});
  const running=useRef(false);
  const direct=useRef(false);
  const port=useRef<HTMLElement>(null);
  const entry=useRef<HTMLButtonElement>(null);
  const filter=useRef<HTMLInputElement>(null);
  const restore=useRef(false);
  const returning=useRef<number|undefined>(undefined);
  useEffect(()=>{
    if(!restore.current||visit||loading)return;
    const frame=requestAnimationFrame(()=>{
      restore.current=false;
      const target=original.current?.isConnected?original.current:entry.current;
      target?.focus({preventScroll:true});
    });
    return ()=>cancelAnimationFrame(frame);
  },[visit,loading]);
  const savedKey="port510:continue";
  // The city opens by itself. Only the guide's own anchors land on the guide.
  const arrive=useEffectEvent(()=>{
    let resume=false,sound=false;
    try {resume=localStorage.getItem(savedKey)==="1";sound=localStorage.getItem("port510:sound")==="1"} catch {}
    setSaved(resume);setSound(sound);setArriving(false);
    if(!flags.enabled||running.current||/^#(?:directory|quayside)$/.test(location.hash))return false;
    const at=placeFromHash(location.hash,guide);
    setFocus(at);
    void start({sound,...returnToWall()??{at,resume,flat:false,wall:at==="guestlog"}},true);
    return true;
  });
  const pop=useEffectEvent(()=>{
    const at=history.state?.port510;
    if(at==="world"&&direct.current&&!running.current)settle();
    // Leaving for another page keeps the city up until that page is ready.
    if(at||location.pathname!=="/explore")return;
    if(running.current)leave(false);
    const y=returning.current;
    if(y!==undefined)requestAnimationFrame(()=>{
      if(running.current)return;
      returning.current=undefined;
      (original.current?.isConnected?original.current:entry.current)?.focus({preventScroll:true});
      window.scrollTo({top:y,behavior:"instant"});
    });
  });
  useEffect(()=>{
    const counter=generation.current;
    const hash=()=>{
      const place=placeFromHash(location.hash,guide);
      setFocus(place);
      if(place && !running.current){
        setDistrict(""); setQuery("");
        requestAnimationFrame(()=>{
          const target=document.getElementById("place/"+place)??entry.current;
          target?.focus({preventScroll:true});
          target?.scrollIntoView({block:"center"});
        });
      }
    };
    const start=requestAnimationFrame(()=>{if(!arrive())hash()});
    window.addEventListener("hashchange",hash);
    const back=()=>pop();
    window.addEventListener("popstate",back);
    return ()=>{
      counter.id++;
      cancelAnimationFrame(start);
      window.removeEventListener("hashchange",hash);
      window.removeEventListener("popstate",back);
    };
  },[guide]);

  // Nothing sits behind a direct visit, so its own entry becomes the guide.
  function settle(){direct.current=false;history.replaceState(null,"","/explore#directory")}
  function leave(back=true){
    ++generation.current.id;
    running.current=false;restore.current=true;
    setVisit(undefined);setLoading(false);
    try { setSaved(localStorage.getItem(savedKey)==="1") } catch {}
    const at=history.state?.port510;
    if(!back||!at)return;
    if(direct.current&&at==="world")settle();
    else history.go(at==="overlay"&&!direct.current?-2:-1);
  }
  async function start(request:Launch,first=false){
    if(running.current) return;
    if(!original.current?.isConnected)original.current=entry.current;
    returning.current=first?undefined:window.scrollY;
    const current=++generation.current.id;
    setError("");setLoading(true);
    running.current=true;
    direct.current=first;
    if(first)history.replaceState({port510:"world"},"");
    else history.pushState({port510:"world"},"","/explore");
    try {
      const mod=await import("./Session");
      if(current!==generation.current.id) return;
      setVisit({request:{sound,...request},Session:mod.default});
    } catch {if(current===generation.current.id) failed("Port 510 couldn’t load. Check the connection and try again.")}
  }
  function opened(){setLoading(false);setFading(true);window.setTimeout(()=>setFading(false),450)}
  function failed(reason:string){leave();setError(reason)}
  const q=query.toLocaleLowerCase().trim();
  const districts=new Map(guide.districts.map(d=>[d.id,d.name]));
  const matches=guide.work.filter(w=>(!district||w.district===district) &&
    [w.title,w.address,w.description,w.role,districts.get(w.district),...w.technologies].join(" ").toLocaleLowerCase().includes(q));
  const title=guide.work.find(w=>w.id===focus)?.title??districts.get(focus??"")??focus;
  return (
    <main ref={port} className="port" data-running={!!visit}>
      <div className="p-guide" onClickCapture={e=>{if(e.target instanceof Element)original.current=e.target.closest("button")}} hidden={!!visit && !loading} inert={loading}>
        <div className="p-landing">
          {poster}
          {children}
          <div className="p-invite">
            {flags.enabled && <>
              <button className="p-go" ref={entry} onClick={()=>start({at:focus,resume:saved,flat:false,wall:focus==="guestlog"})}>
                <svg aria-hidden width="19" height="20" viewBox="0 0 20 20"><path d="M4 2L18 10L4 18Z" fill="currentColor"/></svg>
                {focus?"Start here":saved?"Continue":"Enter Port 510"}
              </button>
              {saved && !focus && <button className="p-link" onClick={()=>start({resume:false,flat:false})}>Start at the quay</button>}
            </>}
            {flags.enabled && <button className="p-link" aria-pressed={!!sound} onClick={()=>setSound(!sound)}>
              <svg aria-hidden width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={"M3 9v6h4l6 5V4L7 9z"+(sound?"M17 8.5a5 5 0 0 1 0 7M19.6 5.6a9 9 0 0 1 0 12.8":"M16.5 9.3l5.4 5.4M21.9 9.3l-5.4 5.4")}/></svg>
              Sound {sound?"on":"off"}
            </button>}
            <a className="p-find" href="#directory" onClick={()=>requestAnimationFrame(()=>filter.current?.focus({preventScroll:true}))}>Find a project <span aria-hidden>↓</span></a>
            {title && <span className="p-chosen">{title}</span>}
          </div>
          {error && <div role="alert" className="p-alert">{error} <button onClick={()=>start({at:focus,resume:saved,flat:false})}>Retry</button> <button onClick={()=>start({at:focus,resume:saved,flat:true})}>Use 2D</button></div>}
        </div>
        <section id="directory" aria-labelledby="port-work" className="p-directory">
          <div className="p-section-head">
            <div><span className="kicker">Visitor centre</span><h2 id="port-work">Find a project</h2></div>
            <div className="p-options">
              {flags.enabled && <button onClick={()=>start({resume:saved,flat:true})}>Explore in 2D <i className="arrow"/></button>}
              <a href="/guestlog">Guestlog ↗</a>
            </div>
          </div>
          <div className="p-search">
            <label><span className="sr-only">Search work</span>
              <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
              <input type="search" ref={filter} placeholder="Name, technology or role" value={query} onChange={e=>setQuery(e.target.value)} />
            </label>
            <select aria-label="Filter districts" onChange={e=>setDistrict(e.target.value)} value={district}>
              <option value="">All districts</option>
              {guide.districts.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <p className="p-result" role="status">{matches.length===guide.work.length?"Projects and experience":matches.length+" results"}</p>
          <div className="p-results">
            {matches.map(w=><article key={w.id} id={"place/"+w.id} tabIndex={-1} data-selected={focus===w.id}>
              <span>{districts.get(w.district)} <b>·</b> {w.address}</span>
              <h3><a href={w.page??w.url}>{w.title} <span aria-hidden>{w.page?"→":"↗"}</span></a></h3>
              <p>{w.description}</p>
              <div>
                {w.page && <a href={w.page}>Case study</a>}
                {w.url && !w.page && <a href={w.url}>{w.url===w.source?"Source":"Visit site"} ↗</a>}
                {w.source && w.source!==w.url && <a href={w.source}>GitHub ↗</a>}
                {flags.enabled && <button onClick={()=>start({at:w.id,resume:true,flat:false})}>Start here <i className="arrow"/></button>}
              </div>
            </article>)}
          </div>
          {!matches.length && <div className="p-empty">No matching addresses. <button onClick={()=>{setDistrict("");setQuery("")}}>Show all work</button></div>}
          <h2 className="p-atlas-title">Across the city</h2>
          <ul className="p-atlas">{guide.districts.map((d,i)=><li key={d.id} id={"place/"+d.id} tabIndex={-1}>
            <h3><span>{String(i+1).padStart(2,"0")}</span>{d.name}</h3><p>{d.landmark}</p>
            {flags.enabled && <div><button onClick={()=>start({at:d.id,resume:true,flat:false})}>Visit {d.name}</button> <button onClick={()=>start({at:d.id,resume:true,flat:true})}>2D visit</button></div>}
          </li>)}</ul>
          <footer><Link prefetch={false} href="/">← Portfolio</Link><a href="#quayside">Back to the quay ↑</a></footer>
        </section>
      </div>
      {visit && <visit.Session guide={guide} flags={flags} launch={visit.request} exit={()=>leave()} ready={opened} fail={failed}/>}
      {(arriving||loading||fading) && <div className="p-loading" data-arriving={arriving||undefined} inert={fading&&!loading}>
        {poster}
        <div>
          <span className="p-name" aria-hidden>Port <em>510</em></span>
          <p role="status">{visit?"Rolling into the city…":"Boarding the 510…"}</p>
          <div className="p-rail" role="progressbar" aria-label="Loading the city"/>
        </div>
      </div>}
    </main>
  );
}
