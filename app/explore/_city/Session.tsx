"use client";

import { Component,lazy,Suspense,useEffect,useRef,useState,useSyncExternalStore,type CSSProperties,type ReactNode } from "react";
import { Runtime,phoneApps,type Page } from "./runtime";
import type { SessionProps } from "./entry";
import Hud from "./Hud";
import Icon from "./Icon";
import "./city.css";

const panels=()=>import("./Panels");
const Panels=lazy(panels);
const Arena=lazy(()=>import("./Arena"));
const Flat=lazy(()=>import("./Flat"));
const names:Partial<Record<Page,string>>={
  ...Object.fromEntries(phoneApps),shelf:"Trophy shelf",phone:"Port 510",pause:"Paused",lost:"Graphics interrupted",rescue:"Road closed",
  help:"Controls",rest:"Take a break",talk:"Conversation",wall:"Guestlog",arcade:"Arcade 27",festival:"Festival night",taxi:"City taxi",results:"In the book",editor:"City editor",
};
class Boundary extends Component<{r:Runtime;children:ReactNode},{failed:boolean}>{
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed?<div role="alert" className="p-stack"><p>This panel couldn’t open. Your place is safe.</p>
    <button onClick={()=>this.props.r.dismiss()}>Back to the city</button><button onClick={this.props.r.quit}>Exit to guide</button></div>:this.props.children}
}
function Dialog({r}:{r:Runtime}){
  const node=useRef<HTMLDialogElement>(null);
  const panel=r.panel!;
  const label=panel.page==="talk"?r.place?.label:names[panel.page]??r.place?.label??"Port 510";
  useEffect(()=>{
    const el=node.current!;
    if(!el.open)el.showModal();
    return ()=>el.close();
  },[]);
  useEffect(()=>{
    const el=node.current!;
    el.scrollTop=0;
    el.querySelector<HTMLElement>("[data-title]")?.focus({preventScroll:true});
  },[panel.key]);
  return <dialog ref={node} data-panel={panel.page} className="p-dialog" aria-labelledby="city-title" onCancel={e=>{e.preventDefault();r.back()}}
    onClick={e=>{
      if(e.target!==node.current)return;
      const b=e.currentTarget.getBoundingClientRect();
      if(e.clientX<b.left||e.clientY<b.top||e.clientX>b.right||e.clientY>b.bottom)r.back();
    }}>
    <header>
      {r.stack.length>1&&<button aria-label="Back" onClick={()=>r.back()}><Icon name="back"/></button>}
      <h2 id="city-title" data-title tabIndex={-1}>{label}</h2>
      <button aria-label="Close and return" onClick={()=>r.dismiss()}><Icon name="close"/></button>
    </header>
    <div className="p-body" key={panel.key}>
      <Boundary r={r}><Suspense fallback={<p role="status">Opening…</p>}><Panels r={r}/></Suspense></Boundary>
    </div>
    {r.pending&&<Transfer r={r}/>}
  </dialog>;
}
function Transfer({r}:{r:Runtime}){
  return <div className="p-transfer"><div role="status">Travelling to {r.pending}…</div><button onClick={()=>r.cancelTravel()}>Cancel</button></div>;
}
function Interface({r}:{r:Runtime}){
  useSyncExternalStore(r.subscribe,r.snapshot,r.snapshot);
  if(!r.ready)return null;
  const s=r.setting;
  return <div className="p-interface" data-reduce={s.reduced} data-contrast={s.highContrast}
    style={{"--text":s.text} as CSSProperties}>
    {r.flat?<Suspense fallback={<p>Opening the directory…</p>}><Flat r={r}/></Suspense>:!r.panel&&<Hud r={r}/>}
    {r.panel?.page==="gp"||r.panel?.page==="pit"?<Boundary r={r}><Suspense fallback={<p role="status">Opening the track…</p>}><Arena r={r}/></Suspense></Boundary>:r.panel?<Dialog r={r}/>:r.pending&&<Transfer r={r}/>}
  </div>;
}
export default function Session(props:SessionProps){
  const canvas=useRef<HTMLCanvasElement>(null);
  const [run,set]=useState<Runtime>();
  const [initial]=useState(()=>props);
  useEffect(()=>{
    const r=new Runtime(canvas.current!,initial);
    let warm=0;
    const timeout=window.setTimeout(()=>{if(!r.ready&&!r.disposed)initial.fail("The city took too long to load. Retry or switch to 2D.")},22000);
    void r.boot().then(()=>{
      if(!r.disposed){set(r);window.clearTimeout(timeout);warm=window.setTimeout(()=>void panels().catch(()=>{}),4500)}
    }).catch((e:Error)=>{
      if(!r.disposed){
        console.error("Port 510 entry",e);
        initial.fail("The city couldn’t start. Your guide and direct links are still available.");
      }
    });
    return ()=>{window.clearTimeout(timeout);window.clearTimeout(warm);r.dispose()};
  },[initial]);
  return <div className="p-world">
    <canvas className="p-canvas" aria-label="Port 510 street view. Move with WASD or arrows. Press F for the phone, P to pause." tabIndex={0} ref={canvas}/>
    {run&&<Interface r={run}/>}
  </div>;
}
