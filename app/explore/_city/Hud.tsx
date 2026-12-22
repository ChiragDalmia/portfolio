import { nextStation } from "../../../city/transit";
import {deed,pressable} from "../../../city/jobs";
import type { PointerEvent as Pointer } from "react";
import { fleet } from "../../../city/atlas";
import { night } from "../../../city/sim";
import { timeString } from "../../../city/time";
import type { Action } from "../../../city/profile";
import type { Runtime } from "./runtime";
import type { TouchAxis } from "./input";
import Icon from "./Icon";
import MapCanvas,{metres} from "./Map";

function Key({r,action}:{r:Runtime;action:Action}){
  const key=r.setting.keys[action].replace(/^(Key|Digit)/,"").replace(/(Left|Right)$/,"");
  if(r.input.using==="touch")return null;
  const pad:Partial<Record<Action,string>>={act:"X",phone:"↑",map:"View",pause:"☰",next:"RB",hop:"A",photo:"→",run:"LS",lift:"LB"};
  return <kbd aria-hidden>{r.input.using==="pad"?pad[action]??key:key}</kbd>;
}
function Touch({r}:{r:Runtime}){
  const input=r.input,ride=r.sim.at.ride;
  const axis=(which:TouchAxis)=>(e:Pointer<HTMLElement>)=>input.start(which,e.nativeEvent,e.currentTarget);
  const hold=(button:Action)=>({
    onPointerDown:(e:Pointer<HTMLButtonElement>)=>{e.currentTarget.setPointerCapture(e.pointerId);input.held.add(button)},
    onLostPointerCapture:()=>{input.held.delete(button)},onPointerCancel:()=>{input.held.delete(button)},
    onPointerUp:()=>{input.held.delete(button)},
    onKeyDown:(e:React.KeyboardEvent)=>{if(e.key===" "||e.key==="Enter")input.held.add(button)},
    onKeyUp:()=>{input.held.delete(button)},
  });
  return <div className="p-touch" data-drive={!!ride}>
    {!ride||r.setting.oneHand?
      <div className="p-stick" onPointerDown={axis("stick")} aria-label="Move" role="group"><span><i/></span></div>:
      <div className="p-split p-steer" role="group" aria-label="Slide to steer left or right" onPointerDown={axis("steer")}><i>‹</i><i>›</i></div>}
    {ride&&!r.setting.oneHand&&<div className="p-split p-pedals" role="group" aria-label="Slide between brake and accelerator" onPointerDown={axis("pedals")}><i>Brake</i><i>Go</i></div>}
    <div className="p-tap-actions">
      <button aria-label="Recenter camera" onClick={()=>r.command("centre")}><Icon name="reset"/></button>
      {!ride?<button aria-label="Toggle run" aria-pressed={input.toggled} onClick={()=>r.toggleRun()}><Icon name="walk"/></button>:
        <button onClick={()=>r.command("special")} aria-label={ride==="plough"?"Toggle blade":r.sim.platform?"Passenger doors":ride==="tram"?"Ring bell":"Use horn"}><Icon name="bell"/></button>}
      <button {...hold("hop")} aria-label={ride&&fleet[ride].family!=="wheels"?"Handbrake":"Jump"}>{ride&&fleet[ride].family!=="wheels"?"Stop":<Icon name="up"/>}</button>
      {ride==="plane"&&<><button {...hold("lift")}>Lift</button><button {...hold("dive")}>Down</button></>}
    </div>
  </div>;
}
export default function Hud({r}:{r:Runtime}){
  const sim=r.sim,prompt=sim.prompt,ride=sim.ride,car=fleet[sim.at.ride],s=r.setting;
  const dest=sim.goal,where=r.atlas.regions.find(d=>d.id===sim.region);
  const overlay=r.view?.overlay;
  const task=r.p.job;
  const guided=!!sim.guided?.length||!!sim.pilot;
  const auto=car&&(car.family==="street"||car.family==="utility");
  const help=r.input.using!=="touch"&&sim.elapsed<28&&!car&&!ride;
  const status=r.store.state==="visit"?"This visit only":r.store.state==="locked"||r.store.state==="conflict"?"Read-only":null;
  const j=r.task,offer=sim.encounters.invitation?.id===prompt?.p.id?undefined:sim.encounters.invitation;
  const wheel=sim.wheel;
  const action=wheel?(j?.near&&j.step.verb==="photo"?"Photograph skyline":"Skip to platform"):ride?ride.service.line.id==="festival-510"?"Return to 510 Quay":"Skip to "+ride.to.label:pressable(j,sim.at.ride)?deed(j):car?"Exit "+car.name:sim.seat?"Stand up":prompt?prompt.verb+" "+prompt.subject:"";
  const focus=ride?"Next stop":car?"Driving":task?"Tracked job":sim.complete?"Explore":"The 5:10 run";
  const route=task?r.atlas.places.find(t=>t.id===task.id)?.steps?.[task.stage]?.text:undefined;
  const next=ride?nextStation(ride):undefined;
  const objective=next?next.stop.label+" · "+next.seconds+" s":route??(dest?.content==="fleetview"?"Catch the 510 at FleetView":dest?.content==="quicture"?"Send the photo at Quicture":dest?.content==="hackcanada"?"Light the aurora gates":dest?.content==="wkt"?"Open the WKT workbench":dest?.label);
  const road=car&&r.nextTurn?r.nextTurn.onto||r.nextTurn.street:undefined;
  const detour=car&&sim.blocked.length&&r.route?.streets.includes("Paddock diversion");
  return (
    <div className="p-hud" data-device={r.input.using} data-handed={s.leftHand} data-ride={!!car} data-passenger={!!ride||!!wheel}>
      <div className="p-corner">
        <button className="p-location" onClick={()=>r.open("map")} aria-label={"Open map, "+where?.name}>
          <span className="p-tram"><Icon name="tram" size={23}/></span>
          <span>{where?.name}</span>
          <i/><Icon name={night(r.p.clock)?"moon":"sun"} size={18}/><time>{timeString(r.p.clock)}</time>
        </button>
        {wheel&&<div className="p-objective">
          <button onClick={()=>r.open("wheel",wheel.anchor.id)}>
            <span>Lantern wheel</span><strong>{["Pier view","Harbour view","Skyline view"][wheel.view]}</strong>
            <small>{s.reduced?"Step mode":Math.ceil(51-wheel.elapsed)+" s to platform"}</small>
          </button>
        </div>}
        {!wheel&&objective&&s.directions&&<div className="p-objective">
          <button onClick={()=>r.open(ride?"transit":task?"job":"map",ride?.from.id??task?.id??dest?.id)}>
            <span>{focus} {!task&&!ride&&!car&&<b>{r.p.stories.length} / 4</b>}</span>
            <strong>{objective}</strong>
            {ride&&<small>{ride.service.line.name}{next?.stop!==ride.to?" · "+ride.to.label:""}</small>}
            {road&&<small>{detour?"Detour · ":""}{road==="Walk to the curb"?"Park here":road}</small>}
          </button>
          {dest&&!ride&&(!car||auto)&&<button className="p-follow" onClick={()=>r.toggleFollow()}>
            <Icon name={guided?"pause":auto?"next":"walk"} size={17}/>{guided?"Stop":auto?"Drive assist":"Walk there"}
          </button>}
        </div>}
        {r.editor?.testing&&<button className="p-status" onClick={()=>r.editor?.stop()}>Stop playtest</button>}
        {status&&!r.editor&&<button className="p-status" onClick={()=>r.open("settings")}>{status}</button>}
      </div>
      <div className="p-tools">
        <button className="p-sound" aria-label={r.sound?"Turn sound off":"Turn sound on"} data-hint={!r.sound&&sim.elapsed<26&&!car} onClick={()=>void r.toggleSound()}>
          <Icon name={r.sound?"sound":"mute"}/><span aria-hidden>Sound</span>
        </button>
        <button aria-label="Open phone" onClick={()=>r.open("phone")}><Icon name="phone"/><Key action="phone" r={r}/></button>
        <button aria-label="Take a photo" onClick={()=>r.open("photo")}><Icon name="photo"/><Key action="photo" r={r}/></button>
        <button aria-label="Pause" onClick={()=>r.pause()}><Icon name="pause"/><Key action="pause" r={r}/></button>
      </div>
      {dest&&overlay&&overlay.distance>4&&s.directions&&s.arrows&&<button className="p-destination" data-away={overlay.away}
        style={{left:overlay.x+"%",top:overlay.y+"%"}} onClick={()=>r.open("map",dest.id)} aria-label={"Directions to "+dest.label}>
        <span><Icon name={overlay.away?overlay.side>0?"back":"next":"pin"} size={18}/>{metres(overlay.distance)}</span>
        {!overlay.away&&<i/>}
      </button>}
      {!ride&&<div className="p-map-group">
        <button className="p-map-toggle" onClick={()=>r.open("map")} aria-label="Map and transit">
          {s.minimap?<MapCanvas r={r}/>:<Icon name="map"/>}
          <Key r={r} action="map"/>
        </button>
        {!wheel&&s.directions&&dest&&r.nextTurn&&<div className="p-turn" aria-live="off"><Icon name={r.nextTurn.turn==="Left"?"back":r.nextTurn.turn==="Right"?"next": "pin"} size={15}/>{r.nextTurn.turn} · {metres(r.nextTurn.metres)}</div>}
      </div>}
      {car&&<div className="p-speed"><strong>{Math.round(Math.abs(sim.at.speed*3.6))}</strong> km/h <b>{sim.at.speed<-.1?"R":sim.at.speed<.1?"P":"D"}</b>{["air","water"].includes(car.family)&&<span>{Math.round((180-sim.at.yaw*180/Math.PI+360)%360)}°</span>}{car.family==="air"&&!sim.at.flying&&<span className="p-lift">{sim.at.speed<15?"Lift off above 54":<><Key r={r} action="lift"/> Hold to lift off</>}</span>}{sim.at.flying&&<span>{Math.round(sim.at.y)} m · {sim.at.speed>=24?"Slow to land":"Descend over water"}</span>}</div>}
      <div className="p-notice">
        {!r.toast&&r.caption&&s.captions&&<div className="p-toast" role="status">♪ {r.caption}</div>}
        {r.toast&&<div className="p-toast" role="status" key={r.toast}>{r.toast}</div>}
      </div>
      <div className="p-command">
        {offer&&!r.toast&&<div className="p-context">
          <button className="p-secondary" onClick={()=>r.acceptInvitation(offer.id)}>Talk to {offer.label}</button>
          <button className="p-secondary" onClick={()=>{sim.encounters.defer(sim,offer);r.notify()}}>Later</button>
        </div>}
        {sim.traffic.trackBlock&&sim.at.ride!=="tram"&&<button className="p-secondary" onClick={()=>sim.returnVehicle()}>Clear tracks · Return vehicle</button>}
        {sim.at.ride==="plough"&&<button className="p-secondary" onClick={()=>r.command("special")}>{sim.blade?"Raise":"Lower"} blade <Key r={r} action="special"/></button>}
        {car&&sim.platform&&<button className="p-secondary" onClick={()=>r.command("special")}>{sim.doors?"Close doors":"Open doors"} · {sim.platform.label} <Key r={r} action="special"/></button>}
        <div className="p-context">
          {action&&<button className="p-primary" data-quiet={!!car&&!pressable(j,sim.at.ride)} onClick={()=>r.action()}><Key r={r} action="act"/>{action}</button>}
          {car&&pressable(j,sim.at.ride)&&<button className="p-secondary" onClick={()=>r.command("next")}>Exit <Key r={r} action="next"/></button>}
          {wheel&&<button className="p-secondary" onClick={()=>r.advanceWheel()}>Advance</button>}
          {(ride||wheel)&&<button className="p-secondary" onClick={()=>r.command("special")}>View</button>}
          {!wheel&&!car&&!ride&&sim.candidates.length>1&&<button className="p-secondary" aria-label="Next nearby action" onClick={()=>r.command("next")}><Icon name="cycle" size={20}/><Key r={r} action="next"/></button>}
        </div>
        {help&&!wheel&&<button className="p-controls-hint" onClick={()=>r.open("help")}><b>WASD</b> Move <i/> Drag to look <i/><Key r={r} action="run"/> Run</button>}
      </div>
      {r.input.using==="touch"&&!ride&&!wheel&&<Touch r={r}/>}
      <div className="sr-only" role="status">{objective} {action}</div>
    </div>
  );
}
