"use client";

import { useEffect,useRef,useState } from "react";
import type { SessionProps } from "./entry";
import { Play } from "./play";
import "./city.css";

export default function Session(props:SessionProps){
  const canvas=useRef<HTMLCanvasElement>(null),glass=useRef<HTMLDivElement>(null),game=useRef<Play>(null),[initial]=useState(props),{away=false,at}=props;
  useEffect(()=>{
    const play=game.current=new Play(canvas.current!,glass.current!,initial);
    void play.boot().catch((e:Error)=>{if(!play.gone){console.error("Port 510",e);initial.fail(e.message==="webgl"?"graphics":"network")}});
    if(process.env.NODE_ENV!=="production"||location.search.includes("qa"))Object.assign(window,{port510:play});
    return ()=>{play.dispose()};
  },[initial]);
  useEffect(()=>{game.current?.rest(away,at)},[away,at]);
  return <div className="p-world"><canvas ref={canvas} className="p-canvas" tabIndex={0} aria-label="Port 510, an open beach city. Move with WASD or the arrow keys and hold Shift to run. E gets into vehicles, goes through doors and talks, Space jumps or gets out, M opens the map and R puts you back on your feet."/><div ref={glass} className="p-hud"/></div>;
}
