import Link from "next/link";
import {lazy,useEffect,useRef,useState} from "react";
import { byId,type Place } from "../../../city/atlas";
import { climates,type Weather } from "../../../city/profile";
import { schedule } from "../../../city/encounters";
import { offer } from "../../../city/jobs";
import { forecast,itinerary } from "../../../city/sim";
import { timeString } from "../../../city/time";
import {phoneApps,type Runtime} from "./runtime";
import Screen from "./Screen";
import Icon from "./Icon";
import Portrait from "./Portrait";
import { Find,Fleet,Transit,Visit } from "./Places";
import Settings,{Controls} from "./Settings";
import {stations} from "./stations";
import Job,{Messages} from "./Job";
import { notices } from "./store";

const Arcade=lazy(()=>import("./arcade/Arcade"));
const Wall=lazy(()=>import("./Wall"));
const Festival=lazy(()=>import("./Festival"));
const Desk=lazy(()=>import("./Desk"));
const Exhibit=lazy(()=>import("./work/Exhibit"));
const Compare=lazy(()=>import("./work/Compare"));
const Chapter=lazy(()=>import("./Chapter"));
const Editor=lazy(()=>import("./editor/Editor"));
const RaceDesk=lazy(()=>import("./RaceDesk"));
const Shelf=lazy(()=>import("./RaceDesk").then(m=>({default:m.Shelf})));
const Reader=lazy(()=>import("./Reader"));

function Apps({r}:{r:Runtime}){
  return <div className="p-stack">
    <div className="p-phone-grid">
      {phoneApps.map(([page,title])=><button key={page} onClick={()=>r.open(page)}>
        <i><Icon name={page} size={28}/></i><span>{title}</span>
      </button>)}
    </div>
    <div className="p-actions p-footer">
      <button onClick={()=>r.open("help")}>Controls</button>
      <button onClick={r.quit}>Exit to guide</button>
    </div>
  </div>;
}
export function Picture({image}:{image?:HTMLCanvasElement}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const c=ref.current;
    if(image&&c){
      c.width=image.width;c.height=image.height;c.getContext("2d")!.drawImage(image,0,0);
    }
  },[image]);
  return image?<canvas className="p-picture" role="img" aria-label="Port 510 postcard" ref={ref}/>:null;
}
const Photo=lazy(()=>import("./Camera"));
function Forecast({r}:{r:Runtime}){
  const controls=["volume","music","engine","ambience","ui"] as const;
  return <div className="p-stack">
    <h3>{timeString(r.p.clock)} · {r.sim.weather}</h3>
    <label>Time <input type="range" min={0} max={1439} value={r.p.clock} onChange={e=>r.setTime(+e.target.value)}/></label>
    <div className="p-actions">
      <button onClick={()=>{r.sim.clearWeather();r.setTime(770)}}>Clear daylight</button>
      <button aria-pressed={r.sim.clockFrozen} onClick={()=>r.freeze()}>Freeze time</button>
    </div>
    <label>Weather <select value={r.p.automatic?"automatic":r.p.weather} onChange={e=>r.setWeather(e.target.value as Weather|"automatic")}><option value="automatic">Automatic</option>{climates.map(c=><option key={c}>{c}</option>)}</select></label>
    <p>{r.p.automatic?forecast(r.sim.time,r.p.seed).slice(0,3).map(({start,weather})=>timeString(start)+" "+(r.sim.region==="ridge"&&weather==="rain"?"snow":weather)).join(" · "):"Manual forecast until you choose Automatic."}</p>
    <h3>Port 510 radio</h3>
    <button aria-pressed={!!r.sound} onClick={()=>void r.toggleSound()}>Sound {r.sound?"on":"off"}</button>
    {!r.sound&&r.toast&&<p role="alert">{r.toast}</p>}
    <label>Station<select value={r.setting.station} onChange={e=>r.edit({station:+e.target.value})}>{stations.slice(0,r.p.unlocks.includes("harbour-suite")?6:5).map((label,i)=><option key={i} value={i}>{label}</option>)}</select></label>
    <div className="p-pairs">{controls.map((key,i)=><label key={key}>{["Master","Music","Engine","Ambience","Interface"][i]} · {Math.round(r.setting[key]*100)}%<input type="range" min="0" max="1" step=".05" value={r.setting[key]} onChange={e=>r.edit({[key]:+e.target.value})}/></label>)}</div>
    <p>Enable sound for this visit. Music plays on the street.</p>
    <button className="p-main" onClick={()=>r.dismiss()}>Return to the street</button>
  </div>;
}
function Results({r,id}:{r:Runtime;id:string}){
  const goal=r.sim.goal;
  const work=r.atlas.work.find(w=>w.id===id)!;
  const text:Record<string,string>={
    fleetview:"One entry, one alert. Chirag built FleetView’s map, ten-second TTC polling and WebSocket updates. The real tracker uses placeholder camera feeds. This streetcar and your picture are simulated.",
    quicture:"Delivered. Chirag built the room interface you just used. His teammates handled the peer-to-peer transfer and backend. This photo stayed in your browser.",
    hackcanada:"Three ribbons lit. Chirag helped organise HackCanada 2024 and built frontend interactions for the event site.",
    wkt:"Four examples complete. The signup stayed in this local simulation. Read about Chirag’s actual frontend, analytics and SEO work at We Know Training.",
  };
  return <div className="p-stack">
    <span className="p-eyebrow">{itinerary.includes(id)?"The 5:10 run · "+r.p.stories.length+" / 4":"City Pass · "+r.p.work.length+" / "+r.atlas.work.length+" addresses"}</span>
    {(id==="fleetview"||id==="quicture")&&<Picture image={id==="quicture"?r.sent:r.picture}/>}
    <p className="p-lead">{text[id]??work.title+" stamped. "+work.description}</p>
    {id==="quicture"&&r.sent&&<Compare image={r.sent}/>}
    {id==="canudance"&&<p>Stage print · Best rehearsal {r.p.scores["stage-photo"]} / 4</p>}
    {r.task&&<button className="p-main" onClick={()=>r.open("job",r.task!.owner.id)}>Continue {r.task.owner.label}</button>}
    <div className="p-actions">
      {id==="quicture"&&!r.flat&&<button className="p-main" onClick={()=>{r.view?.showBoard();r.dismiss()}}>See the street display</button>}
      {r.sim.complete&&<button className="p-main" onClick={()=>r.open("festival")}>Watch from here</button>}
      {goal&&<button className="p-main" onClick={()=>void r.travel(goal)}>Go to {goal.label} <Icon name="next"/></button>}
      {goal&&!r.flat&&<button onClick={()=>r.pin(goal,true)}>Walk to {goal.label}</button>}
      <button onClick={()=>r.read(id)}>Read {r.atlas.work.find(w=>w.id===id)?.title}</button>
      <button onClick={()=>r.open("play",id,undefined,true)}>Replay</button>
      <button onClick={()=>r.dismiss()}>Return to my spot</button>
    </div>
  </div>;
}
const Pass=lazy(()=>import("./Pass"));
function Talk({r,p}:{r:Runtime;p:Place}){
  const [more,show]=useState(false);
  const done=r.p.contacts.includes(p.id),reason=offer(r.sim,p);
  const reunion=p.id==="mira"&&r.p.stories.includes("quicture")&&r.sim.region!=="bay";
  if(reunion&&(done||r.p.delivered?.source==="crossing"))return <div className="p-stack">
    <p className="p-lead">{done?p.after:p.ending}</p>
    <p>The whole crew is at the square before tonight’s race. You can see the print from the 510.</p>
    {!done&&<button className="p-main" onClick={()=>r.givePrint(p)}>Give Mira the print</button>}
    <button onClick={()=>r.open("races")}>Meet at the circuit</button>
    <button onClick={()=>r.open("wall")}>Read wall</button>
  </div>;
  return <div className="p-stack">
    <div className="p-talk"><Portrait r={r} p={p}/><p className="p-lead">{done?p.after:p.opening}</p></div>
    {more?<p>{p.reply}</p>:p.branch&&<button onClick={()=>show(true)}>{p.branch}</button>}
    <div className="p-actions">
      {reason?<><p>{reason}</p><button className="p-main" onClick={()=>{schedule(r.sim,p);r.checkpoint();r.notify()}}>Meet now</button></>:<button className="p-main" onClick={()=>{if(r.p.job&&r.p.job.id!==p.id)r.open("job",p.id);else if(p.id==="mira"&&p.steps?.[0].target){r.beginJob(p,r.flat);void r.travel(byId(r.atlas,p.steps[0].target)!)}else r.beginJob(p,r.flat)}}>{done?"Replay with":"Help"} {p.label}</button>}
      <button onClick={()=>void r.travel(p,false)}>Meet in person</button>
      <button onClick={()=>{r.sim.encounters.defer(r.sim,p);r.checkpoint();r.dismiss()}}>Maybe later</button>
    </div>
  </div>;
}
function Pause({r}:{r:Runtime}){
  useEffect(()=>{void r.checkEditor()},[r]);
  return <div className="p-stack">
    <button className="p-main" onClick={()=>r.dismiss()}><Icon name="play" size={19}/> Resume</button>
    <div className="p-grid">
      <button onClick={()=>r.open("phone")}>Phone</button><button onClick={()=>r.open("help")}>Controls</button>
      <button onClick={()=>r.open("settings")}>Settings</button><button onClick={()=>void r.recover()}>Recover</button>
      <button onClick={()=>r.open("work")}>Work</button><button aria-pressed={!!r.sound} onClick={()=>void r.toggleSound()}><Icon name={r.sound?"sound":"mute"} size={19}/>Sound {r.sound?"on":"off"}</button>
      <button onClick={r.quit}>Exit to guide</button>
    </div>
    {r.editor?.testing?<button className="p-main" onClick={()=>r.editor?.stop()}>Stop playtest</button>:
      r.editAccess&&<button onClick={()=>void r.editCity()}>Edit City</button>}
    <p>{notices[r.store.state]}</p>
    <div className="p-actions">
      <a href="/explore/tour">Tour</a><a href="/explore/grand-prix">Grand Prix</a><a href="/explore/pit-wall">Pit Wall</a>
    </div>
  </div>;
}

export default function Panels({r}:{r:Runtime}){
  const {page,id}=r.panel!,p=r.place!;
  switch(page){
    case "festival":return <Festival r={r}/>;
    case "editor":return <Editor r={r}/>;
    case "phone":return <Screen r={r} kind="phone"><Apps r={r}/></Screen>;
    case "work":return <Find r={r} workOnly/>;
    case "visit":return p.id==="visitor"||p.id==="loft"?<Desk r={r} visitor={p.id==="visitor"}/>:<Visit r={r} p={p}/>;
    case "map":return <Find r={r}/>;
    case "pause":return <Pause r={r}/>;
    case "help":return <Controls r={r}/>;
    case "read":return <Reader r={r} id={id!}/>;
    case "settings":return <Settings r={r}/>;
    case "play":return itinerary.includes(id!)?<Chapter r={r} id={id!}/>:<Exhibit r={r} id={id!}/>;
    case "results":return <Results r={r} id={id!}/>;
    case "talk":return <Talk r={r} p={p}/>;
    case "transit":return <Screen r={r} kind="monitor"><Transit r={r} p={p}/></Screen>;
    case "garage":return <Fleet r={r}/>;
    case "pass":return <Pass r={r}/>;
    case "photo":return <Photo r={r}/>;
    case "rest":case "radio":return <Forecast r={r}/>;
    case "taxi":return <div className="p-stack">
      <h3>Taxi to {p.label}</h3><p className="p-lead">Meet your driver at the nearest curb. Watch the route from your seat or skip to the entrance.</p>
      {r.sim.blocked.length>0&&<p>Roadworks are marked in red. The driver will use the open streets.</p>}
      <div className="p-actions">{!r.flat&&<button className="p-main" onClick={()=>void r.hail(p)}>Hail a taxi</button>}
      <button onClick={()=>void r.travel(p,false)}>Skip to arrival</button></div>
      {r.toast&&<p role="status">{r.toast}</p>}
      </div>;
    case "messages":return <Messages r={r}/>;
    case "job":return <Job r={r} p={p}/>;
    case "wall":return r.editor?<p>Playtest wall · social writes disabled in this preview.</p>:<Wall r={r}/>;
    case "links":return <div className="p-stack">
      <button className="p-main" onClick={()=>r.open("wall")}>Read wall</button>
      {r.atlas.profile.social.map(link=><a href={link.url} key={link.url} target="_blank" rel="noopener noreferrer">{link.name} ↗</a>)}
      <Link href="/" prefetch={false}>Back to the portfolio</Link>
    </div>;
    case "rescue":case "lost":return <div className="p-stack">
      <p>{r.error||"Graphics were interrupted. Your progress is safe."}</p>
      {r.stream.stale?<button onClick={()=>location.reload()}>Load new release</button>:!r.contextGone&&<button className="p-main" onClick={()=>{
        r.retry(p);
      }}>Retry</button>}
      <button onClick={()=>void r.recover()}>Recover</button>
      <button onClick={()=>r.useFlat()}>Explore in 2D</button><button onClick={r.quit}>Exit to guide</button>
    </div>;
    case "races":return <RaceDesk r={r} pit={p?.handler==="pit-wall"}/>;
    case "shelf":return <Shelf r={r}/>;
    case "wheel":return <div className="p-stack">
      <h3>Lantern Harbour · 76 m</h3>
      <p>One rotation takes 51 seconds. Choose a seat, skip ahead or step off at the platform whenever you like.</p>
      {r.flat?<p>Choose the 3D city from the guide to ride above the pier. The postcard collection is also available in the directory.</p>:
        <div className="p-actions">{["Pier view","Harbour view","Skyline view"].map((label,i)=>[i,label] as const).sort((a,b)=>Number(!a[0])-Number(!b[0])).map(([i,label])=><button key={i} className={i===1?"p-main":undefined} onClick={()=>{
          if(!r.sim.wheel)r.sim.boardWheel(p);
          r.sim.wheel!.view=i;if(r.setting.reduced)r.sim.gondola(.5);r.dismiss();
        }}>{label}</button>)}</div>}
      <button onClick={()=>r.open("photo")}>Frame a postcard</button>
      {r.sim.wheel&&<button onClick={()=>{r.sim.leaveWheel();r.dismiss()}}>Return to the platform</button>}
      <button onClick={()=>void r.travel(r.sim.map.get("arcade")!)}>Arcade 27</button>
    </div>;
    case "arcade":return <Arcade r={r}/>;
    default:return <Pass r={r}/>;
  }
}
