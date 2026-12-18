import {useEffect,useRef,useState} from "react";
import {byId} from "../../../city/atlas";
import {itinerary} from "../../../city/sim";
import type {Runtime} from "./runtime";
import {progression} from "../../../city/progression";
import {printView} from "./postcard";
import {duration,paintShow,wheelShow} from "./show";

export default function Festival({r}:{r:Runtime}){
  const screen=useRef<HTMLCanvasElement>(null);
  const [run,replay]=useState(0);
  const [finished,finish]=useState(r.setting.reduced);
  const [failed,fail]=useState(false);
  const book=progression(r.p,r.atlas);
  const [wheel,select]=useState(book.complete);
  const unlocked=r.sim.complete||book.complete;
  useEffect(()=>{
    if(!unlocked)return;
    let done=false,frame=0,time=r.setting.reduced?duration-.39:0,last=0;
    const cards=wheel?progression(r.p,r.atlas).postcards.map(d=>printView(r,d.view!)):[];
    void (wheel?Promise.resolve(cards[0]):r.restoreDelivery()).then(image=>{
      if(!image||done)return;
      function draw(ms:number){
        if(done||!screen.current)return;
        if(!document.hidden&&(!last||ms-last>31)){
          time+=last?Math.min(.085,(ms-last)/1000):0;
          last=ms;
          if(wheel)wheelShow(screen.current,cards,r.p.scarf,time);
          else paintShow(screen.current,image!,time);
        }
        if(r.setting.reduced||time>=duration){finish(true);return}
        frame=requestAnimationFrame(draw);
      }
      frame=requestAnimationFrame(draw);
    }).catch(()=>{if(!done)fail(true)});
    return ()=>{done=true;cancelAnimationFrame(frame)};
  },[r,run,unlocked,wheel]);
  return <div className="p-stack">
    <span className="p-eyebrow">Lantern Harbour · The 5:10 run</span>
    {unlocked?<>{failed?<p role="alert">The picture didn’t load. Try the show again when you’re online.</p>:
      <canvas ref={screen} className="p-film" role="img" aria-label={wheel?"Your twelve district postcards around the harbour wheel.":"The Room 510 photo lights up the harbour. A red scarf sweeps over the skyline, revealing Port 510 Festival under the aurora."}/>}
      {book.complete&&<>
        <p>Harbour Suite is now available in Radio &amp; Forecast.</p>
        <div className="p-actions">
          {r.sim.complete&&<button onClick={()=>{select(!wheel);finish(r.setting.reduced)}}>{wheel?"Play the 5:10 run":"Show my twelve postcards"}</button>}
          {!r.flat&&<button className="p-main" onClick={()=>void r.boardFestival()}>Ride the Festival 510 from the Quay</button>}
          <button onClick={()=>r.open("radio")}>Choose a station</button>
        </div>
        {wheel&&<details><summary>Postcards on the wheel</summary><ol>{book.postcards.map(d=><li key={d.region.id}>{d.view!.label} · {d.region.name}</li>)}</ol></details>}
      </>}
      <p role="status">{wheel?"All twelve views are on the wheel.":finished?"Four stops stamped. Your picture is up on the big screen.":"The lights are on at the harbour."}</p>
      <div className="p-actions">
        {!finished&&<button className="p-main" onClick={()=>r.dismiss()}>Skip show</button>}
        <button onClick={()=>{finish(r.setting.reduced);fail(false);replay(run+1)}}>Replay show</button>
        {!r.flat&&<button onClick={()=>void r.travel(byId(r.atlas,"screen")!,false)}>Visit the screen</button>}
        <button onClick={()=>void r.travel(byId(r.atlas,"loft")!)}>Return to the desk</button>
        <button onClick={()=>r.dismiss()}>Back to my spot</button>
      </div>
    </>:<>
      <h3>Light the harbour</h3>
      <p>Complete these four stops in any order. Watch the show wherever you are.</p>
      {itinerary.map(id=><button key={id} onClick={()=>void r.travel(byId(r.atlas,id)!)}>{r.p.stories.includes(id)?"Stamped · ":""}{byId(r.atlas,id)!.label}</button>)}
    </>}
  </div>;
}
