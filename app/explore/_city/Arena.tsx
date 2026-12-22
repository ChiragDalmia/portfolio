import {useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {chunk} from "../chunk";
import type { GameHost } from "../host";
import {register} from "./trophies";
import type { Runtime } from "./runtime";
import { stamp } from "../../../city/cabinets";
import { playStep } from "../../../city/jobs";
import "./arena.css";

const opening=(path:string)=>function Opening({host}:{host?:GameHost}){
  return <div className="game preparing"><p role="status">Opening the circuit…</p>
    <button className="quiet" onClick={host?.leave}>Return to city</button>
    <a className="quiet" href={path} target="_blank" rel="noopener noreferrer">Open standalone</a></div>;
};
const GrandPrix=chunk(()=>import("../grand-prix/GrandPrix"),opening("/explore/grand-prix"));
const PitWall=chunk(()=>import("../pit-wall/PitWall"),opening("/explore/pit-wall"));
const Switchyard=chunk(()=>import("./arcade/switchyard/Switchyard"),()=><div className="theatre"/>);

function gameHost(r:Runtime):GameHost{
  const panel=r.panel!,practice=panel.detail?.split("-")[1];
  const line=r.stack.some(v=>v.page==="arcade");
  let didBorrow=false;
  const release=()=>{
    if(!didBorrow)return;
    didBorrow=false;
    if(r.disposed||!r.view)return;
    r.view.reset();r.view.size(r.quality);
    if(!r.contextGone)r.view.draw(1,r.quality);
  };
  return {
    surface:r.canvas,isolated:!!r.editor,practice:practice===undefined?undefined:Number(practice),
    passenger:panel.detail?.startsWith("ride-"),small:r.small,reduced:r.setting.reduced,flat:r.flat,
    quality:r.quality,skyline:r.atlas.skyline,roads:r.atlas.roads,terrain:(x,z)=>r.sim.ground.land.ground(x,z),
    borrow(){
      if(!r.view||r.disposed||r.contextGone)throw Error("The circuit needs WebGL2.");
      r.input.clear();r.clock.clear();didBorrow=true;
      if(r.small)r.stream.shrink(r.sim.at);
      return r.view.borrow();
    },
    release,
    leave(){r.back()},
    result(id,result,index,cup){
      if(register(r.p,id,result,index,cup))r.sim.cue("chime");
      if(line)stamp(r.p,panel.page==="gp"?1:2,result.bestLap);
      if(panel.id&&r.task?.target.id===panel.id&&r.task.target.circuit===index)playStep(r.sim,panel.id);
      else playStep(r.sim,panel.page==="gp"?"grand-prix":"pit-wall");
      r.checkpoint();
    },
    record(key,time){r.p.scores[key]=Math.min(time,r.p.scores[key]??Infinity);r.checkpoint()},
  };
}

export default function Arena({r}:{r:Runtime}){
  const [host]=useState(()=>gameHost(r));
  const ref=useRef<HTMLDialogElement>(null);
  const pit=r.panel?.page==="pit",cabinet=r.panel?.page==="arcade";
  useEffect(()=>{
    const el=ref.current!;
    el.showModal();el.focus();
    return ()=>{el.close();host.release();r.input.clear();r.clock.clear();r.lastFrame=0};
  },[host,r]);
  return createPortal(<dialog ref={ref} className="p-arena" aria-label={cabinet?"Switchyard":pit?"Pit Wall":"Grand Prix"}
    onCancel={e=>{
      if(e.target!==ref.current)return;
      e.preventDefault();
      const back=ref.current!.querySelector<HTMLElement>(".theatre .back");
      if(back)back.click();else if(r.view?.owned!==false)host.leave();
    }}>
    {cabinet?<Switchyard r={r} host={host}/>:pit?<PitWall host={host}/>:<GrandPrix host={host}/>}
  </dialog>,document.querySelector(".p-world")!);
}
