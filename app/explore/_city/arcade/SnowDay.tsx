import {useState} from "react";
import type {Controls} from "./types";

const snowy=[1,3,5,7,9,10,11,13,14],stop=6;
export default function SnowDay({finish}:Controls){
  const [pos,drive]=useState(0),[moves,count]=useState(0),[cleared,clear]=useState<number[]>([]),[text,say]=useState("");
  function go(i:number){
    if(i===stop){say("Leave the bus stop open. Go around it.");return}
    if(Math.abs(i%4-pos%4)+Math.abs((i>>2)-(pos>>2))!==1){say("Choose a neighbouring square.");return}
    const done=snowy.includes(i)&&!cleared.includes(i)?[...cleared,i]:cleared;
    say("");clear(done);drive(i);count(moves+1);
    if(i===0&&done.length===snowy.length)finish(Math.round(1000*done.length/(moves+1)),true,"All nine blocks cleared in "+(moves+1)+" moves.");
    else if(moves===23)finish(done.length,false,"Out of fuel. Keep your return route short.");
  }
  return <>
    <div className="p-board">
      <p>{cleared.length} / 9 streets · {24-moves} moves left</p>
      <div className="p-blocks">{Array.from({length:16},(_,i)=>{
        const label=pos===i?"Plough":i===0?"Depot":i===stop?"Bus":snowy.includes(i)&&!cleared.includes(i)?"Snow":"Clear";
        return <button key={i} data-lit={pos===i} aria-label={"Block "+(i+1)+" "+label} onClick={()=>go(i)}>
          {{Plough:"▲",Bus:"B",Snow:"❄",Clear:"·",Depot:"D"}[label]}</button>;
      })}</div>
      <p role="status">{text||(cleared.length===snowy.length?"Return to D.":"Move one block up, down or sideways.")}</p>
    </div>
    <p>▲ Plough · D Depot · B Bus stop · ❄ Snow</p>
  </>;
}
