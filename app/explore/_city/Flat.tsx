import { Find } from "./Places";
import type { Runtime } from "./runtime";
import Icon from "./Icon";

export default function Flat({r}:{r:Runtime}){
  return <div className="p-flat" inert={!!r.panel} aria-hidden={!!r.panel}>
    <div className="p-flat-inner">
      <div className="p-flat-head">
        <h1>Port 510 <span>2D</span></h1>
        <button onClick={()=>r.open("phone")}><Icon name="phone"/> Phone</button>
        <button onClick={r.quit}>Exit to guide</button>
      </div>
      <p>{r.blocked?"WebGL2 is unavailable. ":""}Visit a place by name or follow the 510 by choosing a stop. Driving and Grand Prix need 3D graphics.</p>
      <div className="p-actions">
        <button className="p-main" onClick={()=>r.open("work")}>Find work</button>
        <button onClick={()=>r.open("pass")}>The 5:10 run</button>
        <button onClick={()=>r.open("transit","stop-quay")}>Board the 510</button>
        <button onClick={()=>r.open("wall")}>Guestlog</button>
        <a href="/explore/tour">Tour ↗</a><a href="/explore/pit-wall">Pit Wall ↗</a>
      </div>
      {r.toast&&<p role="status">{r.toast}</p>}
      <Find r={r} flat/>
    </div>
  </div>;
}
