import {useState} from "react";
import {Lab,Pick,Stamp,type TaskProps} from "./Lab";

const layers=["Rib cage","Hips","Skull"];
const areas=["Head","Chest","Pelvis"];
const targets=[1,2,0];
export default function Mannequin({done}:TaskProps){
  const [piece,select]=useState(0),[mask,place]=useState(0),[angle,rotate]=useState(0),[msg,say]=useState(""),[correct,show]=useState(false);
  const a=angle*Math.PI/180,wide=.45+.55*Math.abs(Math.cos(a)),dx=Math.sin(a)*12,behind=angle>=100;
  const body=<g transform={"translate(146 0) scale("+wide+" 1)"} strokeLinecap="round">
    <ellipse cx="0" cy="42" rx="27" ry="31" fill="#8bbfca"/>
    <path d="M0 66v173M-39 96l-21 81-8 44m107-125 21 81 8 44M-20 229l-6 104m46-104 6 104" stroke="#79afc6" strokeWidth="23"/>
    <path d="M-35 83Q0 71 35 83L24 165Q18 184 32 218L20 233h-40l-12-15 8-52Z" fill="#80b7c9"/>
    {behind&&<path d="M0 81v128" stroke="#325977" strokeWidth="7" strokeDasharray="5 3"/>}
  </g>;
  function fit(i:number){
    if(i!==targets[piece]){say("Try another region. Match the silhouette to the guide on the model.");return}
    const next=mask|1<<piece;
    place(next);say(layers[piece]+" placed.");
    if(next!==7)select(layers.findIndex((_,n)=>!(next&1<<n)));
  }
  return <Lab title="On the model" brief="Position three illustrated layers on a teaching mannequin. Turn it around and check which parts the body hides." stage={<>
    <svg role="img" aria-label={(behind?"Back":"Front")+" view. "+layers.filter((_,i)=>mask&1<<i).join(", ")} viewBox="0 0 292 351" style={{maxHeight:"36vh"}}>
      <g stroke="#385579" fill="none">{[40,129,214].map(y=><path key={y} d={"M12 "+y+"h270"} strokeDasharray="3 4"/>)}</g>
      {!behind&&body}
      <g transform={"translate("+(146+dx)+" 0) scale("+wide+" 1)"} fill="#fdf1c7">
        {mask&4?<><ellipse cy="38" rx="23" ry="25"/><rect x="-12" y="48" width="24" height="20" rx="6"/><circle cx="-10" cy="42" r="6" fill="#3d5b7e"/><circle cx="10" cy="42" r="6" fill="#3d5b7e"/></>:null}
        {mask&1?<g fill="none" stroke="#fff0ca" strokeWidth="5" strokeLinecap="round">
          <path d="M0 88v69"/>{Array.from({length:6},(_,j)=><path key={j} d={"M-25 "+(103+j*10)+"q25 -22 50 0"}/>)}
        </g>:null}
        {mask&2?<path d="M-24 195Q0 214 24 195L20 220 0 228-20 220Z"/>:null}
      </g>
      {behind&&body}
      {[40,129,214].map((y,i)=><text key={y} x="7" y={y-6} fontSize="12" fill="#fff1cb">{areas[i]}</text>)}
    </svg>
    <label>Rotate · {angle}°<input aria-label="Rotate model" type="range" value={angle} min={0} max={180} onChange={e=>rotate(+e.target.value)}/></label>
  </>}>
    {mask!==7?<><Pick label="Layer" items={layers} chosen={piece} onPick={select}/><strong>Place {layers[piece].toLowerCase()} on</strong><Pick label="Region" items={areas} onPick={fit}/></>:angle<160?<button className="p-main" onClick={()=>rotate(180)}>Turn to the back</button>:correct?<Stamp done={done}>The nearer surface hides the front overlays. Tracking puts the model in place and depth controls occlusion.</Stamp>:<>
      <strong>What should the back surface hide?</strong>
      <Pick label="Depth" items={["The front overlays","The nearer surface"]} onPick={i=>{show(!i);say(i?"The back is closer to the camera now.":"")}}/>
    </>}
    <p role="status">{msg}</p>
  </Lab>;
}
