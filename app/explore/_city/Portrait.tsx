import {useEffect,useRef} from "react";
import {fleet,type Place} from "../../../city/atlas";
import type {Runtime} from "./runtime";
import {outfit} from "./view";

let queue=Promise.resolve();
// The real model, photographed once by the city's own renderer when it scrolls into view.
export default function Portrait({r,p,paint,small}:{r:Runtime;p:Place;paint?:string;small?:boolean}){
  const ref=useRef<HTMLCanvasElement>(null);
  const {view,flat}=r,ride=p.kind==="vehicle";
  useEffect(()=>{
    const canvas=ref.current;
    if(!canvas||!view||flat)return;
    let stale=false;
    const gone=()=>stale||r.disposed||r.contextGone;
    const watch=new IntersectionObserver(entries=>{
      if(!entries.some(e=>e.isIntersecting))return;
      watch.disconnect();
      queue=queue.then(async()=>{
        if(gone())return;
        const m=await import("./cutaway");
        await m.portrait(view,canvas,ride?p.prefab:"resident",ride?{body:paint}:outfit(p),ride,gone);
        canvas.dataset.ready="true";
      }).catch(()=>{});
    },{rootMargin:"160px"});
    watch.observe(canvas);
    return ()=>{stale=true;watch.disconnect()};
  },[r,view,flat,p,ride,paint]);
  return view&&!flat?<canvas className="p-portrait" data-small={small} data-family={ride?fleet[p.prefab].family:"person"} ref={ref} width={2} height={1} aria-hidden/>:null;
}
