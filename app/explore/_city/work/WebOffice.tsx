import {useState} from "react";
import {Lab,Pick,Stamp,type TaskProps} from "./Lab";
const labels=["Find course","Choose section","Enrol"];
const paths=["/courses/old-art","/courses/art","/events/art"];
export default function WebOffice({done}:TaskProps){
  const [sequence,order]=useState<number[]>([]),[link,route]=useState(0),[fixed,wrap]=useState(false),[msg,say]=useState("");
  const step=sequence.length!==3?0:link!==1?1:fixed?3:2;
  function tab(i:number){
    if(sequence.length!==i){say("Start with Find course, then choose a section before enrolling.");order([]);return}
    order([...sequence,i]);say("Focus moved to "+labels[i]);
  }
  return <Lab title="Student web office" brief="Work through a fictional help ticket. Repair the keyboard order, the course link and a card that spills off a small screen." stage={<>
    <div className="ex-invoice">
      <small>EXAMPLE CAMPUS · {step>=2?"320 px":"DESKTOP"}</small>
      <h3>Art & design</h3>
      <div className="ex-path">{labels.map((v,i)=><span key={v} data-lit={sequence.includes(i)}>{sequence.includes(i)?i+1:"○"} {v}</span>)}</div>
      <span>{paths[link]} · {link===1?"200 OK":"404"}</span>
      <div className={"ex-fit"+(fixed?" fixed-width":"")}><strong>Illustration</strong><strong>Thursday</strong><strong>Studio 204</strong></div>
    </div>
  </>}>
    <span className="p-eyebrow">{step} / 3 fixes</span>
    {step===0?<><strong>Choose the controls in the right focus order.</strong>
      <Pick items={[labels[1],labels[2],labels[0]]} label="Focus order" onPick={i=>tab((i+1)%3)}/></>:step===1?<><strong>The valid course page is /courses/art. Repair the broken link.</strong>
      <Pick items={paths} chosen={link} label="Repair target" onPick={i=>{route(i);say(i===1?"Course found.":"That link returned 404.")}}/></>:step===2?<><strong>Keep the whole room number visible on a narrow phone.</strong>
      <Pick items={["Hide overflow","Allow the rows to wrap","Set width to 900 px"]} label="Layout fix" onPick={i=>{wrap(i===1);say(i===1?"The content fits.":"The class location still falls outside the card.")}}/></>:<Stamp done={done}>The keyboard path, course link and 320-pixel layout all pass. This is a training example. The internship details are in the reader.</Stamp>}
    <p role="status">{msg}</p>
  </Lab>;
}
