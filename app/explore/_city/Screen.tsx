import {useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import type {Runtime} from "./runtime";
import {capable,scaleCanvas,type Drawable2D} from "./native";

export default function Screen({r,kind,children}:{r:Runtime;kind:"phone"|"monitor";children:ReactNode}){
  const root=useRef<HTMLDivElement>(null);
  const [content]=useState(()=>document.createElement("div"));
  const plain=r.setting.plain||!r.props.flags.native;
  useLayoutEffect(()=>mountSurface(root.current!,content,kind,r,plain),[kind,r,content,plain]);
  return <div className="p-screen" ref={root}>{createPortal(children,content)}</div>;
}

function mountSurface(parent:HTMLDivElement,content:HTMLDivElement,kind:"phone"|"monitor",r:Runtime,plain:boolean){
    content.className="p-drawable";
    parent.appendChild(content);parent.dataset.presentation="html";
    const phone=kind==="phone",view=r.view;
    const canvas=phone?document.createElement("canvas"):view?.canvas;
    if(plain||!canvas||!capable(canvas,kind)||!phone&&(!view?.owned||r.contextGone)){
      return ()=>content.remove();
    }
    const original=canvas.parentElement,next=canvas.nextSibling;
    const aria=canvas.getAttribute("aria-label");
    let width=0,height=0,stopped=false,initial=true,timeout=0,frame=0;
    let upload:ReturnType<typeof import("./monitor").monitor>|undefined;
    const signal=new AbortController();
    const observer=new ResizeObserver(()=>resize());
    const probe=document.createElement("div");
    const poster=document.createElement("canvas");
    const two=phone?canvas.getContext("2d",{willReadFrequently:false}) as Drawable2D:null;
    function fallback(){
      if(stopped)return;
      stopped=true;
      const focused=document.activeElement instanceof HTMLElement&&content.contains(document.activeElement)?document.activeElement:null;
      clearTimeout(timeout);cancelAnimationFrame(frame);signal.abort();observer.disconnect();
      try{(canvas as import("./native").Drawable).clearElementGeometry(content)}catch{}
      probe.remove();content.removeAttribute("drawable");content.inert=false;
      parent.appendChild(content);parent.dataset.presentation="html";
      upload?.dispose();canvas!.removeAttribute("content");canvas!.classList.remove("p-surface");
      if(phone)canvas!.remove();
      else if(original&&view){
        original.insertBefore(canvas!,next?.parentNode===original?next:null);
        if(aria)canvas!.setAttribute("aria-label",aria);
        canvas!.tabIndex=0;
        if(!r.disposed&&!r.contextGone){view.reset();view.size(r.quality);view.draw(1,r.quality)}
      }
      poster.remove();parent.style.height="";
      focused?.focus({preventScroll:true});
    }
    function resize(){
      if(stopped)return;
      const w=parent.clientWidth,h=content.offsetHeight;
      if(!w||!h||w===width&&h===height)return;
      width=w;height=h;
      parent.style.height=h+"px";
      if(!scaleCanvas(canvas!,w,h,phone)){fallback();return}
      if(!phone&&view)view.renderer.setSize(canvas!.width,canvas!.height,false);
      (canvas as import("./native").Drawable).requestPaint();
    }
    const draw=()=>{
      if(stopped)return;
      try{
        if(initial){
          if(two){
            two.drawElementImage(probe,0,0,3,3);
            const dot=two.getImageData(1,1,1,1).data;
            if(dot[1]<180||dot[2]>140)throw new Error("Drawable probe failed");
          }else upload!.render(probe);
          canvas.clearElementGeometry(probe);probe.remove();initial=false;
        }
        if(two){
          two.clearRect(0,0,canvas.width,canvas.height);
          two.drawElementImage(content,0,0,canvas.width,canvas.height);
        }else upload!.render(content);
        cancelAnimationFrame(frame);
        frame=requestAnimationFrame(()=>{
          if(stopped)return;
          const b=content.getBoundingClientRect(),p=canvas.getBoundingClientRect();
          if([b.width-p.width,b.height-p.height,b.x-p.x,b.y-p.y].some(n=>Math.abs(n)>2.1)){fallback();return}
          parent.dataset.presentation=phone?"phone-2d":"monitor-gl";
          clearTimeout(timeout);
        });
      }catch{fallback()}
    };
    try{
      if(!phone&&view&&original){
        view.draw(1,r.quality);
        poster.width=canvas.width;poster.height=canvas.height;
        poster.getContext("2d")!.drawImage(canvas,0,0);
        poster.className="p-canvas-freeze";original.insertBefore(poster,canvas);
        view.owned=false;
        upload=view.monitor(canvas);
      }
      const first=content.offsetHeight;
      parent.style.height=first+"px";
      canvas.classList.add("p-surface");canvas.tabIndex=-1;canvas.removeAttribute("aria-label");
      canvas.setAttribute("content","drawable");
      content.setAttribute("drawable","");
      probe.setAttribute("drawable","");
      probe.style.cssText="position:absolute;inset:0 auto auto 0;width:3px;height:3px;background:#24e05c";
      parent.appendChild(canvas);canvas.append(content,probe);
      canvas.addEventListener("paint",draw,{signal:signal.signal});
      canvas.addEventListener(phone?"contextlost":"webglcontextlost",fallback,{signal:signal.signal});
      parent.dataset.presentation="checking";
      observer.observe(parent);observer.observe(content);
      timeout=window.setTimeout(fallback,700);
      resize();
    }catch{fallback()}
    return ()=>{fallback();content.remove()};
}
