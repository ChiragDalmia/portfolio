import {useEffect,useMemo,useRef,useState} from "react";
import {type Picture} from "../../../city/profile";
import {distance,hash,rad} from "../../../city/spatial";
import {submitPhoto,type FramePoint} from "../../../city/jobs";
import type {Runtime} from "./runtime";
import {canvas,frame,illustrated,jpeg} from "./postcard";
import {exportFile} from "./Settings";
import type {Shot} from "./shelf";

function Thumb({shot}:{shot:Shot}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    let stale=false;
    void createImageBitmap(shot.thumb).then(b=>{
      if(!stale)ref.current?.getContext("2d")?.drawImage(b,0,0);b.close();
    }).catch(()=>{});
    return ()=>{stale=true};
  },[shot]);
  return <canvas ref={ref} width={160} height={90} className="p-picture" aria-hidden/>;
}
export default function Camera({r}:{r:Runtime}){
  const {sim,store}=r;
  const [base]=useState<Picture>(()=>({source:"album",district:sim.region,border:1,time:r.p.clock,sky:sim.weather,seed:hash(sim.atlas.seed,sim.region+sim.ticks)>>>0}));
  const task=r.task;
  const wheel=task?.owner.id==="pier-postcard"&&task.step.verb==="photo"&&task.near;
  const spot=r.atlas.places.find(p=>p.tags?.includes("postcard")&&p.area===base.district&&sim.canSee(p)&&
    (wheel||distance(p.approach,sim.at)<8&&Math.abs(sim.at.y-sim.ground.land.sample(p.x,p.z).y)<2));
  const directions=["south","east","north","west"];
  const desired=wheel?3:task?.owner.id==="flight-photo"?2:Math.round(((spot?.yaw??0)+360)/90)%4;
  const composition=!!spot||task?.step.verb==="photo"&&task.near;
  const [direction,face]=useState(-1);
  const [subjects,mark]=useState<FramePoint[]>();
  const [source,replace]=useState(()=>{
    if(r.panel?.detail==="delivery"&&r.sent)return r.sent;
    try{if(!r.editor&&r.view?.owned&&!r.contextGone)return r.view.capture(r.quality)}catch{}
    return illustrated(r,base);
  });
  const [border,set]=useState(1),[zoom,scale]=useState(1),[x,pan]=useState(.5),[y,tilt]=useState(.5);
  const [msg,report]=useState(""),[remove,ask]=useState(""),[busy,wait]=useState(false);
  const [kept,save]=useState<Shot>();
  const district=r.atlas.regions.find(d=>d.id===base.district)!;
  const [name]=useState(()=>spot?.label??district.name);
  const info=useMemo(()=>({...base,border}),[base,border]);
  const image=useMemo(()=>frame(source,name,info,zoom,x,y),[source,name,info,zoom,x,y]);
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{ref.current?.getContext("2d")?.drawImage(image,0,0)},[image]);
  function aim(i:number){
    face(i);save(undefined);mark(undefined);report("");
    if(!r.view||r.editor||r.contextGone)return;
    try{
      const print=r.view.captureFacing(r.quality,i===desired&&spot&&!wheel?(spot.yaw??0)*rad:i*Math.PI/2);
      replace(print.image);mark(print.points);
    }
    catch{replace(illustrated(r,base))}
  }
  function fits(){
    if(composition&&direction!==desired){report("Turn to face "+directions[desired]+" before taking this picture.");return false}
    return true;
  }
  const stamp=()=>{
    if(!fits())return;
    if(spot){r.collectView({...info,place:spot.id,x,y,zoom});report("Postcard added to City Pass · "+spot.label)}
    sim.cue("shutter");
  };
  async function keep(){
    if(busy||r.editor)return;
    wait(true);
    try{
      const small=canvas(160,90),id=crypto.randomUUID();
      small.getContext("2d")!.drawImage(image,0,0,160,90);
      const shot={id,name,info:{...info,shot:id},at:Date.now(),image:await jpeg(image),thumb:await jpeg(small)};
      await store.album(shot);save(shot);report("Kept in this device’s album.");stamp();
    }catch(e){report((e as Error).message)}finally{wait(false)}
  }
  async function erase(){
    wait(true);
    try{
      await store.album(undefined,remove==="*"?undefined:remove);
      if(remove==="*"||remove===kept?.id)save(undefined);
      ask("");report("Album updated.");
    }catch(e){report((e as Error).message)}finally{wait(false)}
  }
  async function send(shot?:Shot){
    try{
      if(shot){
        const bitmap=await createImageBitmap(shot.image),copy=canvas();
        copy.getContext("2d")!.drawImage(bitmap,0,0);bitmap.close();
        r.setPhoto(copy,shot.info??{...info,shot:shot.id});
      }else{stamp();r.setPhoto(image,kept?.info??info)}
      r.open("play","quicture");
    }catch{report("This photo could not be opened. Try another or export the original.")}
  }
  return <div className="p-stack">
    <span className="p-eyebrow">{name} · {base.sky}</span>
    <canvas className="p-picture" width={960} height={540} ref={ref} role="img" aria-label={name+" postcard preview"}/>
    <label>Border<select value={border} onChange={e=>{save(undefined);set(+e.target.value)}}>{["Full bleed","Cream","Midnight","Brass","Airmail"].map((s,i)=><option value={i} key={s}>{s}</option>)}</select></label>
    <div className="p-pairs">
      {([["Zoom",zoom,scale],["Horizontal",x,pan],["Vertical",y,tilt]] as const).map(([title,value,change],i)=>
        <label key={title}>{title}<input type="range" min={i?0:1} max={i?1:2.5} step=".05" value={value} disabled={!!i&&zoom===1} onChange={e=>{save(undefined);change(+e.target.value)}}/></label>)}
    </div>
    {(composition||r.panel?.detail==="panorama")&&<><p>{wheel?"Choose the skyline from the top of the wheel.":spot?.hint} Face {directions[desired]}.</p>
      <div className="p-actions">{directions.map((label,i)=><button key={label} aria-pressed={direction===i} onClick={()=>aim(i)}>Face {label}</button>)}</div></>}
    {spot&&<button className="p-main" onClick={stamp}>{r.p.postcards.includes(spot.area)?"Postcard collected":"Collect "+spot.label}</button>}
    {task?.near&&task.validVehicle&&task.step.verb==="photo"&&<button className="p-main" onClick={()=>{
      if(!fits())return;
      if(!submitPhoto(sim,task,direction,zoom,{points:subjects,x,y,border})){
        report("Keep both subjects inside the border. Zoom out or recenter the picture.");return;
      }
      stamp();r.setPhoto(image,kept?.info??info);r.afterTask(task.owner,task.state.assisted);
    }}>Use for {task.owner.label}</button>}
    <div className="p-actions">
      {!r.editor&&<button disabled={!!kept||busy} onClick={()=>void keep()}>{kept?"Kept":"Keep photo"}</button>}
      <button onClick={()=>void send()}>Send to Room 510</button>
      <button onClick={()=>image.toBlob(b=>{if(b)exportFile("port-510.png",b)})}>Export photo</button>
    </div>
    {msg&&<p role="status">{msg}</p>}
    <p>Only the city scene is captured. Photos stay in memory until you keep them. An unsaved scene becomes an illustrated postcard after reload.</p>
    {!r.editor&&<>
      <h3>On this device · {(store.usage/1048576).toFixed(1)} / 12 MiB</h3>
      {store.shots.length>0&&<div className="p-list">{store.shots.slice().reverse().map(shot=><div key={shot.id}>
        <strong>{shot.name}</strong><Thumb shot={shot}/>
        <div className="p-actions"><button onClick={()=>void send(shot)}>Send</button>
        <button onClick={()=>exportFile("port-510-"+shot.at+".jpg",shot.image)}>Export</button>
        <button onClick={()=>ask(shot.id)}>Remove</button></div>
        {remove===shot.id&&<div className="p-actions">Remove this photo?<button onClick={()=>ask("")}>Cancel</button><button disabled={busy} onClick={()=>void erase()}>Confirm removal</button></div>}
      </div>)}</div>}
      {store.shots.length>0&&(remove==="*"?<div className="p-actions">Delete all kept photos from this device?<button onClick={()=>ask("")}>Cancel</button><button onClick={()=>void erase()} disabled={busy}>Confirm clear album</button></div>:<button onClick={()=>ask("*")}>Clear album</button>)}
    </>}
    <button onClick={()=>r.open("play","fleetview")}>Catch a crossing</button>
  </div>;
}
