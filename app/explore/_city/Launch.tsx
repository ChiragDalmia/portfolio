"use client";

import dynamic from "next/dynamic";
import { Component,Suspense,useEffect,useEffectEvent,useRef,useState,useSyncExternalStore,type ComponentType,type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { Hut } from "../../../city/guide";
import type { SessionProps } from "./entry";
import { send } from "../../../city/transport";
import { building,progress } from "./site";

const trouble={
  graphics:["This browser can’t draw the beach","It needs WebGL 2, which is missing or switched off here. Every project below works without it."],
  network:["The beach didn’t load","Something dropped out on the way. Try again, or read the projects below."],
};
type Fail=SessionProps["fail"];
// The address decides: any anchor in the guide reads, and everything else plays.
const place="place/";
const read=()=>{const hash=location.hash.slice(1);return hash&&(hash.startsWith(place)||document.getElementById(hash))?hash:""};
const plays=(hash:string)=>!hash||hash.startsWith(place);
// Next names the files behind this in the page, so the game sets off before any script runs. It draws nothing, and the game loads through it.
let whole!:()=>Promise<typeof import("./whole")>;
const ahead=(load:()=>Promise<unknown>)=>async()=>{if(typeof window==="undefined"||plays(read()))await load().catch(()=>{});return {default:()=>null}};
const Early=dynamic(ahead(whole=()=>import("./whole")));
const watch=(turn:()=>void)=>{window.addEventListener("hashchange",turn);return ()=>window.removeEventListener("hashchange",turn)};

class Net extends Component<{on:boolean;fail:()=>void;children:ReactNode}>{
  state={down:false};
  static getDerivedStateFromError(){return {down:true}}
  componentDidCatch(){if(this.props.on)this.props.fail()}
  componentDidUpdate(was:{on:boolean}){if(this.state.down&&this.props.on&&!was.on)this.setState({down:false})}
  render(){return this.state.down?null:this.props.children}
}
// The one thing worth saying while he waits, and only when it is true.
const silent=10000,words={dropped:"The line dropped. Trying again.",offline:"You’re offline. This carries on when you’re back.",late:"This is taking longer than it should."};
function Wait({on}:{on:boolean}){
  const bar=useRef<HTMLDivElement>(null),[why,setWhy]=useState<keyof typeof words>();
  useEffect(()=>{
    if(!on)return;const from=performance.now();
    const look=()=>{bar.current?.style.setProperty("--far",progress.best.toFixed(3));setWhy(!navigator.onLine?"offline":progress.stuck?"dropped":performance.now()-Math.max(from,progress.moved)>silent?"late":undefined)};
    look();const off=progress.listen(look),clock=setInterval(look,1000);return ()=>{off();clearInterval(clock)};
  },[on]);
  return <>
    <p role="status" className="sr-only">{on?"Loading the beach":""}</p>
    <div className="p-wait">
      <p className="p-name" aria-hidden>Port 510</p>
      <dl className="p-learn">{[["WASD","Walk"],["Shift","Run"],["E","Get in, open, talk"]].map(([k,what])=><div key={k}><dt>{(k==="WASD"?[...k]:[k]).map(c=><kbd key={c}>{c}</kbd>)}</dt><dd>{what}</dd></div>)}</dl>
      <dl className="p-learn" data-hand="touch"><div><dt>Left thumb</dt><dd>walks</dd></div><div><dt>Right thumb</dt><dd>looks</dd></div></dl>
      {why&&<div role="status" className="p-slow"><p>{words[why]}</p><a href="#directory">Read the project list</a>{why==="late"&&<a href="/explore">Try again</a>}</div>}
    </div>
    <div className="p-far" ref={bar}/>
  </>;
}
function Stage({works,at,away,poster,met,fail}:{works:Hut[];at?:string;away:boolean;poster:ReactNode;met:()=>void;fail:Fail}){
  const stage=useRef<HTMLElement>(null),[Session,setSession]=useState<ComponentType<SessionProps>>(),[ready,setReady]=useState(false),lost=useEffectEvent(fail);
  useEffect(()=>{
    if(!plays(read()))return;
    let here=true;const face=getComputedStyle(stage.current!).getPropertyValue("--display").split(",")[0];
    building(works);send();
    // Signs and speech are drawn with the display face, so it has to arrive first.
    Promise.all([progress.script(whole),document.fonts.load("italic 800 1em "+face).catch(()=>{})]).then(([m])=>{if(here){progress.set("script",1);setSession(()=>m.Session)}},()=>{if(here)lost("network")});
    return ()=>{here=false};
  },[works]);
  // The address goes back to the plain one, so that opening the list again is a step of its own.
  const plain=()=>{if(location.hash&&plays(read()))history.replaceState(history.state,"",location.pathname+location.search)};
  useEffect(()=>{if(ready&&!away)plain()},[ready,away]);
  function open(){
    flushSync(()=>{setReady(true);met()});const node=stage.current;plain();
    if(node&&!node.contains(document.activeElement))node.querySelector("canvas")?.focus({preventScroll:true});
  }
  return <section ref={stage} className="p-stage" aria-label="Port 510">
    {Session&&<>
      <h1 className="sr-only">Port 510</h1>
      <Session works={works} at={at} away={away} scene={whole} exit={to=>{location.hash=to&&works.some(w=>w.id===to)?to:"directory"}} ready={open} fail={fail}/>
    </>}
    <div className="p-poster" data-gone={ready||undefined}>
      {poster}
      <Wait on={!ready}/>
    </div>
    <a className="p-skip" href="#directory">Read the project list</a>
    <Suspense><Early/></Suspense>
    <div id="p-live" className="sr-only" aria-live="polite" aria-atomic="true"/>
  </section>;
}
export default function Launch({works,poster,bar,children}:{works:Hut[];poster:ReactNode;bar:ReactNode;children:ReactNode}){
  const hash=useSyncExternalStore(watch,read,()=>""),playing=plays(hash),at=works.find(w=>w.id===hash.replace(place,""))?.id;
  const [played,setPlayed]=useState(false),[fault,setFault]=useState<keyof typeof trouble>();
  const fail:Fail=reason=>{setFault(reason);location.replace("#directory")};
  useEffect(()=>{let mine=history.state;return watch(()=>{
    flushSync(()=>{});const el=document.getElementById(location.hash.slice(1));
    if(el){el.scrollIntoView();el.focus({preventScroll:true})}
    // The router skips a history entry it did not make, so a plain anchor borrows the state of the one before.
    // One without its mark, even an empty one, would make it load the whole page again.
    if(history.state?.__NA)mine=history.state;else if(mine)history.replaceState(mine,"");
  })},[]);
  return <main className="port">
    <Net on={playing} fail={()=>fail("network")}>{/* Once somebody has played, the city stays as it is behind the list, and nothing is loaded or built twice. */}{(playing||played&&!fault)&&<Stage works={works} at={at} away={!playing} poster={poster} met={()=>{setPlayed(true);setFault(undefined)}} fail={fail}/>}</Net>
    <div className="p-guide">
      <header>{bar}{!fault&&<a className="p-play" href={"#"+(at?place+at:"play")}>{played?"Back to the beach":"Play Port 510"}</a>}</header>
      {fault&&<div role="alert" className="p-fault"><p><strong>{trouble[fault][0]}</strong>{trouble[fault][1]}</p><a href="/explore">Try again</a></div>}
      {children}
    </div>
  </main>;
}
