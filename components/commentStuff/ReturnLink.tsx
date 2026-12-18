"use client";

import {useEffect,useState} from "react";
import {backToWall,wallReference} from "./returnToWall";

export default function ReturnLink(){
  const [href,set]=useState<string>();
  useEffect(()=>{
    let timer=0;
    const check=()=>{
      clearTimeout(timer);
      const ref=wallReference();
      set(ref?backToWall(ref.id):undefined);
      if(ref)timer=window.setTimeout(check,Math.max(1,ref.until-Date.now()));
    };
    const frame=requestAnimationFrame(check);
    window.addEventListener("pageshow",check);
    return ()=>{cancelAnimationFrame(frame);clearTimeout(timer);window.removeEventListener("pageshow",check)};
  },[]);
  return href?<p><a className="underline" href={href}>Back to my spot</a> · Port 510</p>:null;
}
