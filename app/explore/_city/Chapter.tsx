import { useEffect,useRef,useState } from "react";
import { createWorld, crossingPhoto,type Status } from "../tour/world";
import type { Action } from "../tour/play";
import { stamp } from "../../../city/cabinets";
import { itinerary } from "../../../city/sim";
import { onLine, scheduled } from "../../../city/transit";
import type { Runtime } from "./runtime";
import Icon from "./Icon";

const prompt=[
  ["Slide the 510 into the geofence","One entry. Photo captured."],
  ["Drag the photo to the laptop or pick it up.","Laptop connected. Send the photo or put it back.","Sending the original…","Delivered at full quality."],
  ["Rise to catch the first ribbon.","Dip through the middle light.","Rise for the last gate.","All three lights are on."],
  ["Fit the page to a phone.","Scrub the ReadyEngine explainer.","Send a local test signup.","Follow the event through GTM to GA4.","Choose a useful search title.","The new title names both subject and location.","All four tasks complete."],
];
const complete=[1,3,3,6];
function Vehicles({r}:{r:Runtime}){
  const [t,set]=useState(0);
  useEffect(()=>{const time=setInterval(()=>set(x=>x+1),1000);return ()=>clearInterval(time)},[]);
  return <div className="p-stack">
    <p>In-game services · an accelerated dispatch replay. Live TTC feeds stay off.</p>
    <div className="p-list">{r.sim.services.map(s=>{
      const state=scheduled(s,r.sim.elapsed+t),q=onLine(s,state.s,state.direction);
      return <div key={s.line.id}><strong>{s.line.name}</strong>
        <span>{state.waiting?"Boarding at "+state.at.label:"Next · "+state.next.label} · {Math.ceil(state.due)} s</span>
        <small>East {q.x.toFixed(0)} m · South {q.z.toFixed(0)} m</small>
      </div>;
    })}</div>
  </div>;
}
export default function Chapter({r,id}:{r:Runtime;id:string}){
  const chapter=itinerary.indexOf(id);
  const canvas=useRef<HTMLCanvasElement>(null),range=useRef<HTMLInputElement>(null);
  const world=useRef<ReturnType<typeof createWorld>|null>(null);
  const [status,set]=useState<Status>({chapter,step:0,wrong:false,lift:false,loading:true,failed:false,reduced:r.setting.reduced,crossing:false});
  const [fleet,setFleet]=useState(false);
  const [layers,show]=useState(7);
  const [attempt,reset]=useState(0);
  const [last,position]=useState([0,0]);
  const wrong=useRef(false),holds=useRef(0);
  const [untimed,patient]=useState(r.setting.patient||r.setting.reduced);
  const {step,loading,failed,reduced,lift}=status;
  const instruction=prompt[chapter][step];
  useEffect(()=>{
    let ended=false;
    const owner=r.panel?.key;
    async function init(){
      if(chapter===1&&r.p.photo&&!r.picture){
        const picture=await (await import("./postcard")).recoverPrint(r,r.p.photo);
        if(ended)return;
        r.setPhoto(picture);
      }
      if(ended||!canvas.current)return;
      const instance=createWorld(canvas.current,update,()=>range.current,()=>null,{chapter,reduced:untimed,photo:r.picture});
      world.current=instance;
      function update(signal:Status){
        if(ended)return;
        if(signal.wrong)wrong.current=true;
        set(signal);
        if(!signal.loading&&!signal.failed&&signal.step===complete[chapter]){
          void finish().catch(()=>{if(!ended)set({...signal,failed:true})});
        }
      }
      async function finish(){
        const sample={seed:9200,district:"quay",border:0,sky:r.sim.weather,time:r.p.clock,source:"sample" as const};
        if(chapter===0){
          const seed=Math.round(instance.position()*10000);
          const picture=await crossingPhoto(seed/10000);
          if(ended||owner!==r.panel?.key)return;
          r.setPhoto(picture,{...sample,seed,source:"crossing"});
          r.sim.cue("bell");
        }
        if(chapter===1) {
          const photo=instance.picture()??await crossingPhoto();
          if(ended||owner!==r.panel?.key)return;
          r.deliver(photo,sample);
        }
        if(!ended&&owner===r.panel?.key){
          if(r.stack.some(p=>p.page==="arcade")){
            const score=chapter===0?Math.max(0,100-Math.round(Math.abs(instance.position()-.87)*500)):
              chapter===1?1:chapter===2?Math.max(0,3-Math.max(0,holds.current-3)):wrong.current?3:4;
            stamp(r.p,chapter+3,score,chapter===2&&untimed);
          }
          r.outcome(id,true);
        }
      }
    }
    void init().catch(()=>{if(!ended)set(s=>({...s,loading:false,failed:true}))});
    return ()=>{ended=true;world.current?.destroy();world.current=null};
  },[chapter,r,id,untimed,attempt]);
  useEffect(()=>{if(!loading)world.current?.layers(layers)},[loading,layers]);
  function send(input:Action){
    if(typeof input==="number")position(([,current])=>[current,Math.round(input*100)]);
    if(chapter===2)holds.current++;
    world.current?.send(input);
  }
  const slider=chapter===0||chapter===3&&step<2;
  return (
    <div className="p-chapter" data-fleet={fleet}>
      <div className="p-chapter-view">
        <canvas ref={canvas} aria-hidden="true"/>
        {fleet&&<div className="p-live"><Vehicles r={r}/></div>}
      </div>
      <div className="p-chapter-tools">
        <div>
          <span className="p-eyebrow">{chapter===3?"Local simulation · no data sent":chapter===1&&!r.p.photo?"Room 510 · sample photo":"Port 510 · simulation"}</span>
          <p role="status">{failed?"The scene couldn’t load.":loading?"Opening the exhibit…":fleet?"Vehicle monitor":instruction}</p>
          {chapter===0&&!fleet&&<small>Previous {last[0]}% · now {last[1]}% · alerts {step}</small>}
          {status.wrong&&<p>“Home” could describe any page. Name the course and its location.</p>}
        </div>
        <div className="p-actions">
          {failed?<button onClick={()=>reset(x=>x+1)}>Retry</button>:!loading&&!fleet&&<>
            {slider&&<><input ref={range} aria-label={instruction} type="range" min={0} max={100} defaultValue={0}
              onInput={e=>send(e.currentTarget.valueAsNumber/100)} dir={chapter===3&&step===0?"rtl":"ltr"}/>
              <button className="p-main" onClick={()=>send("activate")}><Icon name="play" size={18}/>{chapter===0?"Play recorded pass":step?"Play motion":"Resize"}</button></>}
            {chapter===1&&step<2&&<><button className="p-main" onClick={()=>send("activate")}>{step?"Send photo":"Pick up"}</button>
              {step===1&&<button onClick={()=>send("return")}>Put back</button>}</>}
            {chapter===2&&<>
              <button className="p-main" onClick={()=>send(reduced?"activate":lift?"drop":"lift")}>{(reduced?step===1:lift)?"Dip ↓":"Rise ↑"}</button>
              <button aria-pressed={untimed} onClick={()=>patient(!untimed)}>{untimed?"Untimed":"Switch to steps"}</button>
              <details className="p-layers"><summary>Behind the layers</summary>
                <p>Chirag built the 2024 winter hero with lightweight SVGs. The live site has since changed. Try hiding layers in this illustration.</p>
                {["Aurora","Snowfall","Animated marks"].map((name,i)=><button key={name} aria-pressed={!!(layers&(1<<i))} onClick={()=>show(layers^(1<<i))}>{name}</button>)}
              </details>
            </>}
            {chapter===3&&step===2&&<button className="p-main" onClick={()=>send("activate")}>Sign up · test only</button>}
            {chapter===3&&step===4&&<><button onClick={()=>send("generic")}>Home</button><button onClick={()=>send("specific")}>Alberta real estate courses</button></>}
          </>}
          {chapter===0&&<button onClick={()=>setFleet(!fleet)}>{fleet?"Back to crossing":"Vehicles"}</button>}
        </div>
      </div>
    </div>
  );
}
