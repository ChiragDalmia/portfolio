import {useState} from "react";
import {Lab,Pick,Stamp,type TaskProps} from "./Lab";

const before="changes.subscribe(term => {\n  search(term).subscribe(show)\n})";
const after="changes.pipe(\n  switchMap(term => search(term))\n).subscribe(show)";
export default function Review({done}:TaskProps){
  const [phase,step]=useState(0),[mistake,explain]=useState("");
  function choose(i:number){
    if(phase===0&&i!==1)explain("Look at the order the two requests finish. Which result stays on screen?");
    else if(phase===1&&i!==0)explain("Waiting before sending can reduce requests. A slow old request could still overwrite the latest result.");
    else{step(phase+1);explain("")}
  }
  return <Lab title="The late reply" brief="Review a prepared search component. The visitor typed “tram” after “train”." stage={<>
    <span className="p-eyebrow">search.ts · Review 27</span>
    <pre className={phase===2?"ex-remove":""}>{before}</pre>
    {phase===2&&<pre className="ex-add">{after}</pre>}
    <div className="ex-lines">
      <div>train <span style={{width:"72%",opacity:phase===2?.3:1,background:"#ff8270"}}/>{phase===2?"cancelled":"800 ms"}</div>
      <div>tram <span style={{width:"26%",marginLeft:"16%"}}/>220 ms</div>
    </div>
    <output>Last painted · {phase===2?"tram":"train"}</output>
  </>}>
    {phase<2?<><strong>{phase?"Pick the refactor.":"What is wrong?"}</strong>
      <Pick label="Code review" onPick={choose} items={phase?["Switch to the latest request","Wait 100 ms before searching","Keep every subscription"]:["Two results are identical","An old result replaces a newer one","Search never starts"]}/>
      <p role="status">{mistake}</p></>:<Stamp done={done}>The green change unsubscribes from the previous search. That keeps the latest answer on screen. Orders or payments that must finish would need a different approach.</Stamp>}
  </Lab>;
}
