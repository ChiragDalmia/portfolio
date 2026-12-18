import {useState} from "react";
import {Lab,Pick,Stamp,type TaskProps} from "./Lab";

const objects=["Archive monitor with v1 bookmark","Port 510 brass ticket","Postcard from Room 510"];
export default function Archive({done,work}:TaskProps){
  const [split,set]=useState(44),[placed,place]=useState(0),[msg,say]=useState("");
  const [looked,look]=useState(false);
  function file(i:number){
    if(i!==(placed===0?0:1)){say(placed?"The city’s ticket and photo belong at the present-day desk.":"Look for the v1 bookmark on the old monitor.");return}
    place(n=>n+1);say("Filed · "+objects[placed]);
  }
  return <Lab title="Two desks, three keepsakes" brief="Move the divider. File the illustrated keepsakes with the archive or the current city desk." stage={<>
    <span className="p-eyebrow">Desk study · Then and now</span>
    <svg viewBox="0 0 440 276" role="img" aria-label="The archive desk has a v1 bookmark. The Port 510 desk has a ticket and a photo.">
      <defs><clipPath id="past"><rect width={4.4*split} height="276"/></clipPath></defs>
      <rect width="440" height="276" fill="#4a7ca9"/>
      <path d="M0 183h440v93H0" fill="#f69c61"/>
      <rect x="100" y="28" width="244" height="146" rx="9" fill="#121e3e"/>
      <rect x="111" y="40" width="222" height="122" fill="#ffce6d"/>
      <path d="M111 147l49-33 60 20 62-53 51 36v45H111" fill="#245078"/>
      <text x="128" y="84" fill="#14223d" fontSize="33" fontWeight="900">PORT 510</text>
      <path d="M209 173v18h-38v8h98v-8h-38v-18Z" fill="#26436a"/>
      <g transform="translate(298 174) rotate(14)"><rect width="99" height="65" fill="#fffadf"/><rect x="5" y="5" width="89" height="43" fill="#294573"/><path d="M5 48l24-22 14 14 17-7 34 15" fill="#ee645d"/></g>
      <rect x="55" y="215" width="84" height="36" rx="5" fill="#ffde76"/><text x="72" y="239" fontWeight="bold" fill="#4a3151">510</text>
      <g clipPath="url(#past)">
        <rect width="440" height="276" fill="#a76b56"/><path d="M0 166h440v110H0" fill="#603644"/>
        <rect x="108" y="18" width="224" height="171" rx="14" fill="#eacdaa"/>
        <rect x="126" y="34" width="186" height="126" rx="12" fill="#212d40"/>
        <text x="142" y="92" fill="#63eec2" fontSize="27" fontFamily="monospace">v1.0 _</text>
        <path d="M58 210h219l22 47H37Z" fill="#f7dabc"/><path d="M66 220h204m-210 10h214m-203 11h196" stroke="#805452" strokeWidth="5" strokeDasharray="14 4"/>
      </g>
      <path d={"M"+split*4.4+" 0v276"} stroke="white" strokeWidth="4"/>
    </svg>
    <label>Archive {split}%<input aria-label="Compare desks" type="range" min="0" max="100" value={split} onChange={e=>{set(+e.target.value);look(true)}}/></label>
  </>}>
    {placed<3?<><strong>{objects[placed]}</strong><Pick items={["Archive","City desk"]} onPick={file} label="Choose an era"/><p role="status">{msg}</p></>:looked?<Stamp done={done}>All three objects are on their desks. The First Edition display is ready.</Stamp>:<p role="status">Move the comparison slider to inspect both desks.</p>}
    <a href={work.url} target="_blank" rel="noopener noreferrer">Open the original portfolio ↗</a>
  </Lab>;
}
