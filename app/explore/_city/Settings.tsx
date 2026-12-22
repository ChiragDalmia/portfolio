import {useState} from "react";
import { controls,fresh,labels,parseExport,type Action,type Preferences,type Profile } from "../../../city/profile";
import { notices } from "./shelf";
import type { Runtime } from "./runtime";

export function exportFile(name:string,data:Blob) {
  const link=document.createElement("a"),url=URL.createObjectURL(data);
  link.download=name;link.href=url;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1200);
}
const cap=(code:string)=>code.replace(/^(Key|Digit)/,"").replace(/^Shift.*/,"Shift");
const moves:[string,Action[],string][]=[
  ["Move and steer",["up","left","down","right"],"Left stick"],["Look around",["orbitL","orbitR"],"Right stick"],
  ["Run",["run"],"Left stick press"],["Jump or handbrake",["hop"],"A"],["Accelerate, reverse",["up","down"],"Triggers"],
  ["Use, talk, board",["act"],"X"],["Next action",["next"],"RB"],["Climb, descend in the air",["lift","dive"],"LB, D-pad down"],
  ["Phone",["phone"],"D-pad up"],["Map",["map"],"View"],["Camera",["photo"],"D-pad right"],["Wave",["wave"],""],
];
export function Controls({r}:{r:Runtime}){
  const [error,set]=useState("");
  return <div className="p-stack">
    <table className="p-keys"><thead><tr><th scope="col">Action</th><th scope="col">Keyboard</th><th scope="col">Controller</th></tr></thead>
      <tbody>{moves.map(([label,keys,pad])=><tr key={label}><th scope="row">{label}</th>
        <td>{keys.map(k=><kbd key={k}>{cap(r.setting.keys[k])}</kbd>)}{label==="Look around"&&" or drag"}</td><td>{pad}</td></tr>)}</tbody></table>
    <p>Escape pauses or goes back. On a touchscreen, drag the left stick to move, drag the street to look and tap the running figure to sprint.</p>
    <details><summary>Remap keyboard controls</summary>
      <p>Focus a key, then press the replacement. Escape and browser shortcuts stay available.</p>
      <div className="p-pairs">
        {Object.entries(labels).map(([k,label])=><label key={k}>{label}
          <input aria-label={"Rebind "+label} value={r.setting.keys[k as Action]} readOnly
            onKeyDown={e=>{
              if(e.key==="Tab"||e.key==="Escape"||e.ctrlKey||e.altKey||e.metaKey||e.nativeEvent.isComposing)return;
              e.preventDefault();
              if(!/^(?:Key[A-Z]|Digit\d|Space|Shift(?:Left|Right)|Comma|Period|Semicolon|Slash|Minus|Equal)$/.test(e.code)){set("Use a letter, number, Shift, Space or punctuation.");return}
              const used=(Object.keys(controls) as Action[]).find(key=>key!==k&&r.setting.keys[key]===e.code);
              if(used){set("Already assigned to "+labels[used]);return}
              set("");r.edit({keys:{...r.setting.keys,[k]:e.code}});
            }}/>
        </label>)}
      </div><p role="alert">{error}</p><button onClick={()=>r.edit({keys:{...controls}})}>Reset keys</button>
    </details>
  </div>;
}
export default function Settings({r}:{r:Runtime}){
  const [confirm,ask]=useState(""),[error,report]=useState("");
  const [next,choose]=useState<Profile>();
  const s=r.setting,store=r.store;
  function toggles(items:Partial<Record<keyof Preferences,string>>){
    return <div className="p-pairs">{Object.entries(items).map(([k,label])=><label key={k}>{label}
      <input type="checkbox" checked={!!s[k as keyof Preferences]} onChange={e=>r.edit({[k]:e.target.checked})}/></label>)}</div>;
  }
  async function apply(profile:Profile) {
    try{
      await r.restoreProfile(profile);
    }catch{report("Could not restore this profile.")}
  }
  return <div className="p-stack">
    <div className="p-actions">
      <button onClick={()=>r.open("help")}>Controls & keys</button>
      <button onClick={()=>void r.recover()}>Recover</button>
      <button onClick={r.quit}>Exit to guide</button>
    </div>
    <h3>Display and comfort</h3>
    <div className="p-pairs"><label>Graphics<select value={s.graphics} onChange={e=>r.edit({graphics:e.target.value as Preferences["graphics"]})}>
      {["Auto","Battery","Balanced","High"].map(v=><option key={v}>{v}</option>)}</select></label>
      <label>Text size · {Math.round(s.text*100)}%<input type="range" min=".85" max="1.5" step=".05" value={s.text} onChange={e=>r.edit({text:+e.target.value})}/></label>
      <label>Stick dead zone<input type="range" min=".05" max=".6" step=".01" value={s.deadzone} onChange={e=>r.edit({deadzone:+e.target.value})}/></label>
    </div>
    {toggles({cap:"Limit to 30 fps",reduced:"Reduce motion",steady:"Steady high camera",lock:"Lock camera",highContrast:"High contrast",
      captions:"Sound captions",plain:"Plain HTML screens"})}
    <h3>Running and driving</h3>
    {toggles({autoRun:"Always run",toggleRun:"Toggle run",steering:"Steering assist",autoBrake:"Brake assist",oneHand:"One-hand driving",leftHand:"Left-handed layout",
      patient:"Untimed activities"})}
    <h3>Map and guidance</h3>
    {toggles({showGuide:"Track the 5:10 run",minimap:"Show minimap",north:"Keep north up",directions:"Directions",arrows:"Show destination arrows",
      invitations:"Nearby invitations"})}
    {r.p.pet&&<label>Walk with my companion<input type="checkbox" checked={r.p.companion} onChange={e=>r.adopt(e.target.checked?r.p.pet:undefined)}/></label>}
    <h3>Local save</h3><p role="status">{notices[store.state]}</p>
    <div className="p-actions">
      <button onClick={()=>exportFile("port-510.json",new Blob([JSON.stringify(r.p)],{type:"application/json"}))}>Export progress</button>
      {store.raw&&<button onClick={()=>exportFile("port-510-original.json",new Blob([JSON.stringify(store.raw?.data)],{type:"application/json"}))}>Export original</button>}
      {store.old&&<button onClick={()=>{choose(store.old);ask("Restore the previous snapshot?")}}>Previous save</button>}
      {(store.state==="locked"||store.state==="conflict")&&<button onClick={async()=>{await store.acquire(true);if(store.data)await apply(store.data)}}>Take over from other tab</button>}
      <button onClick={()=>{choose(fresh(r.stream.manifest.revision,r.atlas.seed,matchMedia("(prefers-reduced-motion: reduce)").matches));ask("Reset city progress and preferences? Photos and championships will stay.")}}>Reset city</button>
    </div>
    <label>Import city progress<input type="file" accept=".json,application/json" onChange={async e=>{
      const file=e.target.files?.[0];if(!file)return;
      try{
        if(file.size>512000)throw new Error("Choose a file smaller than 500 KiB.");
        choose(parseExport(await file.text()));ask("Replace this city profile with the imported one?");
      }catch(e){report((e as Error).message)}
    }}/></label>
    {confirm&&<div className="p-note"><p>{confirm}</p><div className="p-actions">
      <button onClick={()=>ask("")}>Cancel</button><button onClick={()=>{if(next)void apply(next);ask("")}}>Confirm</button>
    </div></div>}
    {error&&<p role="alert">{error}</p>}
  </div>;
}
