import LikeButton from "@/components/LikeButton";
import ThemeToggle from "@/components/ThemeToggle";
import Marquee from "../Marquee";
import {progression} from "../../../city/progression";
import {itinerary} from "../../../city/sim";
import type {Runtime} from "./runtime";

export default function Desk({r,visitor}:{r:Runtime;visitor:boolean}){
  const {intro,timeline,social}=r.atlas.profile;
  const book=progression(r.p,r.atlas);
  return <div className="p-stack">
    {visitor?<div className="p-stack p-cinema">
      <span className="p-eyebrow">Visitor centre · Cinema programme</span>
      <Marquee compact cinema/>
      <h3>Play a chapter here</h3>
      {itinerary.map((id,i)=><button key={id} onClick={()=>r.open("play",id)}>0{i+1} · {r.atlas.work.find(w=>w.id===id)!.title}</button>)}
    </div>:<>
      <div className="p-note">
        <span className="p-eyebrow">Chirag’s desk · Dalmia Square</span>
        <h3>{intro.heading}</h3>
        <p>{intro.summary.map(item=>typeof item==="string"?item:item.text).join("")}</p>
      </div>
      <div className="p-actions">
        <span>Desk lamp · site theme</span><ThemeToggle/>
        <button onClick={()=>r.open("radio")}>World lighting</button>
      </div>
      <section className="p-note"><h3>{book.complete?"Completed City Pass":"On the desk"}</h3>
        <p>{book.tickets.length} transfers · {book.postcards.length} postcards · {book.medals.length} medals</p>
        {r.p.outcomes.includes("first-edition")&&<p>First Edition · Archived homepage, framed harbour sketch and brass date plate</p>}
        {book.complete&&<button onClick={()=>r.open("festival")}>See the collection on the wheel</button>}
      </section>
      <h3>Experience</h3>
      <div className="p-list">{timeline.map(item=><button key={item.id} onClick={()=>r.read(item.id)}>
        <span>{item.prefix}{item.linkText}{item.suffix}<small className="block mt-1">{item.dateRange}</small></span>
      </button>)}</div>
      <div className="p-actions">
        <button onClick={()=>r.open("shelf")}>Trophy shelf</button>
        {r.sim.complete&&<button onClick={()=>r.open("festival")}>Replay harbour show</button>}
        <button onClick={()=>r.open("wall")}>Read wall</button>
        {!r.editor&&<LikeButton slug="site"/>}
      </div>
      <div className="p-actions">{social.map(item=><a key={item.url} href={item.url} target="_blank" rel="noopener noreferrer">{item.name} ↗</a>)}</div>
    </>}
    <div className="p-actions">
      <button className="p-main" onClick={()=>r.open("work")}>Work directory</button>
      <button onClick={()=>r.open("links")}>Profile & links</button>
      <button onClick={()=>r.open("pass")}>City Pass</button>
    </div>
  </div>;
}
