"use client";

import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from "react";
import ExploreLink from "@/components/ExploreLink";
import { useSound } from "../sound";
import { createWorld, type Status } from "./world";
import { slugs, type Action } from "./play";

const locations = ["Toronto","GDSC Hacks","Winter 2024"];
const work = ["Frontend","Motion","Analytics","Analytics","SEO","SEO"];
const descriptions = [
  "A Toronto streetcar approaches a marked downtown geofence. Drag the slider right, press Right Arrow or press Enter to follow the 510.",
  "Your photo is on the phone. Drag it to the laptop or use the pick up and send buttons.",
  "Ride the sled through three lights. Rise to the first light, dip to the second and rise to the third. Each one waits for you.",
  "Resize a page, animate a ReadyEngine explainer, test a signup event locally and pick a page title for Relo.",
];

const first:Status = {chapter:0,step:0,wrong:false,reduced:false,lift:false,loading:true,failed:false,crossing:false};
type Props = { details:ReactNode[]; names:string[]; employer:{ name:string; url:string }; role:string };

function cue({chapter,step,failed,loading,wrong}:Status) {
  if (failed) return "Scene unavailable";
  if (loading) return "Loading scene…";
  if (chapter===0) return step ? "510 entered Downtown" : "Slide the 510 into the geofence";
  if (chapter===1) return ["Drag the photo to the laptop","Laptop connected","Sending…","Full quality · Delivered"][step];
  if (chapter===2) return ["Fly through the lights","Catch the low light","One light left","All three lights"][step];
  return wrong ? "Name the course and location" :
    ["Fit the page to a phone","Scrub the explainer","Test the signup","Test event received","Choose a search title","Title updated",""][step];
}

export default function Chapters({details,names,employer,role}:Props) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const controls=useRef<HTMLDivElement>(null);
  const world=useRef<ReturnType<typeof createWorld>|null>(null);
  const info=useRef<HTMLDialogElement>(null);
  const [status,setStatus]=useState<Status>(first);
  const { audio,button }=useSound();
  const { chapter,step,crossing,loading,failed,reduced,lift }=status;
  const chapters=[...names,"Where I am now"];
  const done=chapter===3 && step===6;
  const resize=chapter===3 && step===0;
  const slider=(chapter===0 && !step) || (chapter===3 && step<2);
  const disabled=loading || crossing;
  const prompt=cue(status);
  const getAudio=useEffectEvent(()=>audio);

  useEffect(()=>{
    const instance=createWorld(canvas.current!,setStatus,()=>controls.current?.querySelector("input") ?? null,getAudio);
    world.current=instance;
    const detail=()=>{
      const index=slugs.slice(0,3).findIndex(slug=>location.hash==="#detail-"+slug);
      if(index<0){info.current?.close();return}
      instance.pause(true);
      info.current?.showModal();
    };
    window.addEventListener("hashchange",detail);
    detail();
    return ()=>{ window.removeEventListener("hashchange",detail);world.current=null; instance.destroy(); };
  },[]);

  useEffect(()=>{
    if (disabled || document.activeElement?.closest("dialog")) return;
    if (document.activeElement===document.body || document.activeElement?.closest(".tour-bar nav,.skip") ||
        controls.current?.contains(document.activeElement)) {
      controls.current?.querySelector<HTMLElement>("button, input, a")?.focus({preventScroll:true});
    }
  },[chapter,step,disabled]);

  function about(){
    world.current?.pause(true);
    if(chapter<3)history.replaceState(history.state,"","#detail-"+slugs[chapter]);
    info.current?.showModal();
  }
  function closeAbout(){
    if(location.hash.startsWith("#detail-"))history.replaceState(history.state,"","#"+slugs[chapter]);
    world.current?.pause(false);
  }
  function send(input:Action) { world.current?.send(input); }
  function glide() {
    send(reduced?"activate":lift?"drop":"lift");
  }
  const keys=useEffectEvent((e:KeyboardEvent)=>{
    if (disabled || failed || done || e.metaKey || e.ctrlKey || e.altKey || info.current?.open) return;
    const target=e.target;
    if (chapter===1 && e.key==="Escape") { send("return"); return; }
    if (chapter===2 && (e.key==="ArrowUp" || e.key==="ArrowDown")) {
      e.preventDefault();
      if (!e.repeat) send(e.key==="ArrowUp"?"lift":"drop");
      return;
    }
    if (target instanceof Element && target.closest("button,a")) return;
    const range=controls.current?.querySelector("input");
    if (slider && range && (e.key==="ArrowRight" || e.key==="ArrowLeft")) {
      e.preventDefault();
      const forward=e.key===(resize?"ArrowLeft":"ArrowRight");
      // Keep repeated keys responsive even if a frame hasn't painted yet.
      range.valueAsNumber+=forward?8:-8;
      send(range.valueAsNumber/100);
    } else if (e.key==="Enter" || e.key===" ") {
      if (chapter===3 && step===4) return;
      e.preventDefault();
      if (!e.repeat) { if (chapter===2) glide(); else send("activate"); }
    }
  });
  useEffect(()=>{
    const listen=(e:KeyboardEvent)=>keys(e);
    window.addEventListener("keydown",listen);
    return ()=>window.removeEventListener("keydown",listen);
  },[]);

  function actions() {
    if (failed) return <button className="action" onClick={()=>world.current?.jump(chapter)}>Try again</button>;
    if (loading || crossing) return null;
    if (done) return (
      <div className="closing">
        <ExploreLink id="all-work" className="action" href="/projects">All projects<i className="arrow"/></ExploreLink>
        <ExploreLink id="tour-guestlog" href="/guestlog">Guestlog</ExploreLink>
        <button onClick={()=>world.current?.jump(0)}>Replay</button>
      </div>
    );
    if (slider) return (
      <div className="rail">
        <input key={chapter+"-"+step} id="journey-range" type="range" min="0" max="100" step="1" defaultValue="0"
          dir={resize?"rtl":"ltr"} aria-label={prompt} aria-describedby="scene-description"
          onInput={e=>send(+e.currentTarget.value/100)}/>
        <span aria-hidden="true">{resize?"‹‹":"››"}</span>
      </div>
    );
    if (chapter===1 && step<2) return (
      <button className="action" onClick={()=>send("activate")}>{step?"Send photo":"Pick up"}<i className="arrow"/></button>
    );
    if (chapter===2 && step<3) {
      const down=reduced?step===1:lift;
      return (
        <div className="flight">
          <span aria-label={step+" of 3 lights collected"} role="img">
            {[0,1,2].map(i=><i key={i} data-lit={i<step}/>)}
          </span>
          <button className="action" aria-describedby="scene-description" onClick={glide}>
            {down?"Dip":"Rise"} <span aria-hidden="true">{down?"↓":"↑"}</span>
          </button>
        </div>
      );
    }
    if (chapter===3 && step===2) return (
      <button className="test-event" aria-label="Sign up · Test event only" onClick={()=>send("activate")}>Sign up</button>
    );
    if (chapter===3 && step===4) return (
      <div className="titles">
        <button onClick={()=>send("generic")}>Home</button>
        <button onClick={()=>send("specific")}>Alberta real estate courses</button>
      </div>
    );
    return null;
  }

  return (
    <main className="tour" data-world={slugs[chapter]} data-crossing={crossing}>
      <h1 className="sr-only">Chirag Dalmia’s playable portfolio</h1>
      <canvas ref={canvas} aria-hidden="true"/>
      <header className="tour-bar">
        <ExploreLink className="back" href="/explore">Explore</ExploreLink>
        <nav aria-label="Tour chapters">
          {chapters.map((name,i)=>(
            <button key={name} aria-label={name} title={name} aria-current={i===chapter?"step":undefined}
              onClick={()=>world.current?.jump(i)}>
              <span>0{i+1}</span>
            </button>
          ))}
        </nav>
        <div>
          {button}
          {!done && <button className="skip" aria-label={"Skip "+chapters[chapter]} onClick={()=>world.current?.skip()}>
            Skip <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2 3L9 8 2 13Z" fill="currentColor"/><path d="M12 3v10" stroke="currentColor" strokeWidth="2"/>
            </svg>
          </button>}
        </div>
      </header>
      <div className="scene-title">
        <span className="kicker">{locations[chapter] ?? employer.name}</span>
        <h2>{chapters[chapter]}</h2>
        <div className="tour-study-links">{chapter<3 && (
          <ExploreLink id={"study-"+slugs[chapter]} href={"/projects/"+slugs[chapter]} className="study">
            Case study<span className="sr-only"> for {chapters[chapter]}</span><i className="arrow"/>
          </ExploreLink>
        )}
          <button className="study" onClick={about}>{chapter<3?"Behind the scenes":"My work"} <i className="arrow"/></button>
          <ExploreLink className="study" href={"/explore#place/"+(chapter===3?"wkt":slugs[chapter])}>Visit in Port 510</ExploreLink>
        </div>
      </div>
      <div className="tour-controls" aria-busy={disabled} ref={controls}>
        <div className="directive">
          <span id="scene-description" className="sr-only">{descriptions[chapter]}</span>
          {done ? <p className="sr-only" role="status">{role} at {employer.name}. Tour complete.</p> : <p role="status" aria-atomic="true">
            <span className="sr-only">{chapters[chapter]}. </span>
            {chapter===3 && !loading && !failed && <b>{work[step]}</b>}{prompt}
          </p>}
          {actions()}
        </div>
      </div>
      <dialog className="now-work" ref={info} onClose={closeAbout} aria-label={chapters[chapter]+" · Behind the scenes"}>
        <form method="dialog"><button>Close</button></form>
        {details.map((node,i)=><div key={slugs[i]} hidden={chapter!==i}>{node}</div>)}
        {chapter===3&&<>
        <span className="kicker">{role}</span>
        <h2 id="work-title">{employer.name}</h2>
        <p>I build responsive pages and product stories for WKT’s Next.js site. For ReadyEngine, I animate explainers with HTML, CSS and SVG.</p>
        <p>I also work on GA4 and Google Tag Manager events, form integrations, and technical SEO across sites including Relo and Business Career College.</p>
        <p>These are interactive examples. The signup and search preview stay on this page.</p>
        <a href={employer.url}>Visit {employer.name}<i className="arrow"/></a>
        </>}
        <ExploreLink href={"/explore#place/"+(chapter===3?"wkt":slugs[chapter])}>Visit in Port 510 <i className="arrow"/></ExploreLink>
      </dialog>
    </main>
  );
}
