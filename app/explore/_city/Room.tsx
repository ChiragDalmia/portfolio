import {useEffect,useRef,useState} from "react";
import interiors from "../../../city/interiors.json";
import type {Work} from "../../../city/content";
import type {Angle,Layout} from "./cutaway";
import type {Runtime} from "./runtime";

function Plan({color,accent}:{color:string;accent:string}){
  return <svg aria-hidden="true" viewBox="0 0 570 337" fill="none">
    <g stroke="#ffefd3" strokeWidth="6" strokeLinejoin="round">
      <path d="M239 307H32V25h506v282H329m-88 0v-77" fill={color}/>
      <path d="M241 228q81 0 87 79" strokeDasharray="7 7" strokeWidth="2"/>
      <rect x="172" y="48" width="225" height="72" rx="7" fill={accent}/>
      <path d="M212 79h53m29 0h55"/>
      <rect x="248" y="139" width="66" height="45" rx="13"/>
      <path d="M54 62h72v137H54zm7 155h68v49H61zM435 134h76v110h-76Z" fill={accent}/>
      <path d="M64 86h52M64 102h52M64 118h52M453 152h37v39h-37Z" strokeWidth="3"/>
    </g>
  </svg>;
}
export default function Room({r,w}:{r:Runtime;w:Work}){
  const [key,color,accent,label]=interiors[w.id as keyof typeof interiors]??interiors.wkt;
  const [angle,look]=useState<Angle>("room");
  const [layout,show]=useState<Layout>();
  const canvas=useRef<HTMLCanvasElement>(null);
  const [failed,fail]=useState(false);
  useEffect(()=>{
    if(!r.view||r.flat)return;
    let stale=false;
    const view=r.view;
    void import("./cutaway").then(m=>m.cutaway(view,canvas.current!,key,w.title,angle,()=>stale||r.disposed||r.contextGone))
      .then(l=>{if(!stale)show(l)}).catch(()=>{if(!stale)fail(true)});
    return ()=>{stale=true};
  },[angle,r,key,w.title]);
  const plan=r.flat||failed;
  const spots=plan?{reader:{x:17,y:48},object:{x:83,y:55}}:layout;
  return <div className="p-room" data-angle={angle}>
    <div className="p-diorama" style={{background:"radial-gradient(ellipse at 50% 75%, #"+color+" 0%,#11203a 72%)"}}>
      {plan?<Plan color={"#"+color} accent={"#"+accent}/>:<canvas ref={canvas} role="img" aria-label={w.title+" interior with a reading corner and "+label.toLowerCase()}/>}
      {spots&&angle==="room"&&(["reader","object"] as const).map((side,i)=>
        <button key={side} title={i?label:"Reading corner"} aria-label={"Look at the "+(i?label:"reading corner")} style={{left:spots[side].x+"%",top:spots[side].y+"%"}} onClick={()=>look(side)}>{i+1}</button>)}
      {angle!=="room"&&<button className="p-overview" onClick={()=>look("room")}>Whole room</button>}
    </div>
    <div className="p-room-buttons">
      {(angle==="room"||angle==="reader")&&<button onClick={()=>angle==="room"?look("reader"):r.read(w.id)}>{angle==="reader"?"Open reader":"1 · Reading corner"}</button>}
      {(angle==="room"||angle==="object")&&<button onClick={()=>angle==="room"?look("object"):r.open("play",w.id)}>{angle==="object"?"Use "+label:"2 · "+label}</button>}
    </div>
  </div>;
}
