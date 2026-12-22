"use client";

import { useEffect,useRef,useState } from "react";
import type { SessionProps } from "./entry";
import { Play } from "./play";
import "./city.css";

export default function Session(props:SessionProps){
  const canvas=useRef<HTMLCanvasElement>(null),glass=useRef<HTMLDivElement>(null),[initial]=useState(props);
  useEffect(()=>{
    const play=new Play(canvas.current!,glass.current!,initial),slow=window.setTimeout(()=>{if(!play.ready&&!play.gone)initial.fail("network")},22000);
    void play.boot().catch((e:Error)=>{if(!play.gone){console.error("Port 510",e);initial.fail(e.message==="webgl"?"graphics":"network")}}).finally(()=>window.clearTimeout(slow));
    if(process.env.NODE_ENV!=="production"||location.search.includes("qa"))Object.assign(window,{port510:play});
    return ()=>{window.clearTimeout(slow);play.dispose()};
  },[initial]);
  return <div className="p-world"><canvas ref={canvas} className="p-canvas" tabIndex={0} aria-label="Port 510, an open beach city. Move with WASD or the arrow keys and hold Shift to run. E gets into vehicles, goes through doors and talks, Space jumps or gets out, M opens the map and R puts you back on your feet."/><div ref={glass} className="p-hud"/></div>;
}
