import {useState} from "react";
import {beat} from "./juice";
import type {Controls} from "./types";

const snowy=[1,3,5,7,9,10,11,13,14],stop=6;
export default function SnowDay({finish,r}:Controls){
  const [pos,drive]=useState(0),[moves,count]=useState(0),[cleared,clear]=useState<number[]>([]),[text,say]=useState(""),[facing,turn]=useState(90),[held,hold]=useState(0);
  const refuse=(text:string)=>{say(text);hold(held+1);beat(r,"bad")};
  function go(i:number){
    if(i===stop)return refuse("Leave the bus stop open. Go around it.");
    const dx=i%4-pos%4,dy=(i>>2)-(pos>>2);
    if(Math.abs(dx)+Math.abs(dy)!==1)return refuse("Choose a neighbouring square.");
    const done=snowy.includes(i)&&!cleared.includes(i)?[...cleared,i]:cleared;
    // Take the short way round so the plough never spins through a full circle.
    const want=dx?dx>0?90:270:dy>0?180:0;
    turn(facing+((want-facing)%360+540)%360-180);
    beat(r,done===cleared?"tap":"move");
    say("");clear(done);drive(i);count(moves+1);
    if(i===0&&done.length===snowy.length)finish(Math.round(1000*done.length/(moves+1)),true,"All nine blocks cleared in "+(moves+1)+" moves.");
    else if(moves===23)finish(done.length,false,"Out of fuel. Keep your return route short.");
  }
  return <>
    <div className="p-board" data-jolt={held?held%2:undefined}>
      <p>{cleared.length} / 9 streets · {24-moves} moves left</p>
      <div className="p-blocks" onKeyDown={e=>{
        const step=({ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4} as Record<string,number>)[e.key];
        if(!step)return;
        e.preventDefault();
        const i=pos+step;
        if(i>=0&&i<16&&(Math.abs(step)===4||i>>2===pos>>2)){go(i);e.currentTarget.querySelectorAll("button")[i].focus()}
      }}>{Array.from({length:16},(_,i)=>{
        const label=pos===i?"Plough":i===0?"Depot":i===stop?"Bus":snowy.includes(i)&&!cleared.includes(i)?"Snow":"Clear";
        return <button key={i} data-block={i===0?"Depot":i===stop?"Bus":label==="Snow"?"Snow":"Clear"} aria-label={"Block "+(i+1)+" "+label} onClick={()=>go(i)}>
          {i===0?"D":i===stop?"B":""}</button>;
      })}
        <svg className="p-plough" viewBox="0 0 40 40" aria-hidden style={{transform:"translate("+(pos%4)*100+"%,"+(pos>>2)*100+"%)"}}>
          <g style={{rotate:facing+"deg"}}><path d="M4 11Q20 2 36 11L34 5Q20-3 6 5Z" fill="#dfe9f5"/><rect x="11" y="9" width="18" height="26" rx="4" fill="#ffc53d"/><rect x="13" y="13" width="14" height="7" rx="2" fill="#17305c"/><path d="M13 28h14" stroke="#c8782b" strokeWidth="4"/><circle cx="20" cy="24" r="2.4" fill="#ff6a3d"/></g>
        </svg>
      </div>
      <p role="status">{text||(cleared.length===snowy.length?"Return to D.":"Move one block up, down or sideways.")}</p>
    </div>
    <p>D is the depot and B is the bus stop. Tap a street or use the arrow keys.</p>
  </>;
}
