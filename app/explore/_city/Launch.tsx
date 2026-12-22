"use client";

import { Component,useEffect,useEffectEvent,useLayoutEffect,useRef,useState,type ComponentType,type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { SessionProps,Work } from "./entry";

const trouble={
  graphics:["This browser can’t draw the beach","It needs WebGL 2, which is missing or switched off here. Every project below works without it."],
  network:["The beach didn’t load","Something dropped out on the way. Try again, or read the projects below."],
};
class Net extends Component<{on:boolean;fail:()=>void;children:ReactNode}>{
  state={down:false};
  static getDerivedStateFromError(){return {down:true}}
  componentDidCatch(){if(this.props.on)this.props.fail()}
  componentDidUpdate(was:{on:boolean}){if(this.state.down&&this.props.on&&!was.on)this.setState({down:false})}
  render(){return this.state.down?null:this.props.children}
}
// The address decides: a bare /explore plays, and any anchor in the guide reads.
export default function Launch({works,poster,bar,children}:{works:Work[];poster:ReactNode;bar:ReactNode;children:ReactNode}){
  const stage=useRef<HTMLElement>(null),[Session,setSession]=useState<ComponentType<SessionProps>>();
  const [playing,setPlaying]=useState(true),[at,setAt]=useState<string>(),[ready,setReady]=useState(false),[slow,setSlow]=useState(false),[fault,setFault]=useState<keyof typeof trouble>();
  const sync=useEffectEvent(()=>{
    const hash=location.hash.slice(1),known=(id:string)=>works.some(w=>w.id===id),place=hash.replace("place/","");
    if(known(place))setAt(place);
    if(hash&&document.getElementById(hash)){setPlaying(false);return hash}
    if(hash)history.replaceState(null,"",location.pathname);
    setFault(undefined);setReady(false);setSlow(false);setPlaying(true);
  });
  const fail=(reason:keyof typeof trouble)=>{setFault(reason);location.replace("#directory")},lost=useEffectEvent(fail);
  useLayoutEffect(()=>{sync()},[]);
  useEffect(()=>{
    const turn=()=>{let id:string|undefined;flushSync(()=>{id=sync()});const el=id&&document.getElementById(id);if(el){el.scrollIntoView();el.focus({preventScroll:true})}};
    window.addEventListener("hashchange",turn);
    return ()=>window.removeEventListener("hashchange",turn);
  },[]);
  useEffect(()=>{
    if(!playing)return;
    let here=true;const late=window.setTimeout(()=>setSlow(true),8000),face=getComputedStyle(stage.current!).getPropertyValue("--display").split(",")[0];
    // Signs and speech are drawn with the display face, so it has to arrive first.
    Promise.all([import("./Session"),document.fonts.load("italic 800 1em "+face).catch(()=>{})]).then(([m])=>{if(here)setSession(()=>m.default)},()=>{if(here)lost("network")});
    return ()=>{here=false;window.clearTimeout(late)};
  },[playing]);
  function open(){
    setReady(true);const node=stage.current;
    if(node&&!node.contains(document.activeElement))node.querySelector("canvas")?.focus({preventScroll:true});
  }
  return <main className="port">
    <section ref={stage} className="p-stage" aria-label="Port 510" hidden={!playing}>
      <Net on={playing} fail={()=>fail("network")}>{playing&&Session&&<>
        <h1 className="sr-only">Port 510</h1>
        <Session works={works} at={at} exit={place=>{location.hash=place&&works.some(w=>w.id===place)?place:"directory"}} ready={open} fail={fail}/>
      </>}</Net>
      <div className="p-poster" data-gone={ready||undefined}>
        {poster}
        <p role="status" className="sr-only">{ready?"":"Loading the beach"}</p>
        {slow&&!ready&&<div className="p-slow"><p>Slow connection. The beach is still on its way.</p><a href="#directory">Read the project list</a><a href="/explore">Try again</a></div>}
      </div>
      <a className="p-skip" href="#directory">Read the project list</a>
      <div id="p-live" className="sr-only" aria-live="polite" aria-atomic="true"/>
    </section>
    <div className="p-guide">
      <header>{bar}<a className="p-play" href={"#"+(at?"place/"+at:"play")}>{Session?"Back to the beach":"Play Port 510"}</a></header>
      {fault&&<div role="alert" className="p-fault"><p><strong>{trouble[fault][0]}</strong>{trouble[fault][1]}</p><a href="/explore">Try again</a></div>}
      {children}
    </div>
  </main>;
}
