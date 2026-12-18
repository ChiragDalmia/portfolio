import {useState} from "react";
import {Lab,Pick,Stamp,type TaskProps} from "./Lab";

const roles=["Visitor","Tutor","Caretaker"],doors=["Lobby","Classroom","Plant room"];
const rules=[1,3,5],issued=[1,7,5];
export default function Badges({done}:TaskProps){
  const [person,select]=useState(0),[log,test]=useState([0,0,0]),[printed,print]=useState<number[]>([]);
  const [msg,say]=useState(""),[fixed,fix]=useState(false);
  const active=printed.includes(person),bad=person===1&&!fixed;
  const permissions=bad?issued[person]:rules[person];
  const checked=log.every(v=>v===7);
  function swipe(i:number){
    test(prev=>prev.map((row,key)=>key===person?row|1<<i:row));
    say(roles[person]+" at the "+doors[i].toLowerCase()+" · "+(permissions&1<<i?"Open":"Locked"));
  }
  return <Lab title="Who gets a key?" brief="Everyone can enter the lobby. Only the tutor can enter the classroom and only the caretaker can enter the plant room. Issue and test all three fictional passes." stage={<>
    <div className="ex-badge" data-ready={active}>
      <span>Sheridan · Practice hall</span>
      <strong>{active?roles[person]:"Blank pass"}</strong>
      <span>{active?"GATE 0"+(person+1):"Ready to issue"}</span>
    </div>
    <table><caption>Door tests</caption><thead><tr><th>Badge</th>{doors.map(door=><th key={door}>{door}</th>)}</tr></thead>
    <tbody>{roles.map((role,i)=><tr key={role}><th>{role}</th>{doors.map((door,j)=>
      <td key={door}>{log[i]&1<<j?((fixed?rules:issued)[i]&1<<j?"Open":"Locked"):"—"}</td>)}</tr>)}</tbody></table>
  </>}>
    {!checked?<><Pick label="Badge holder" items={roles} chosen={person} onPick={i=>{select(i);say("")}}/>
    {active?<Pick items={doors} label="Test a door" onPick={swipe}/>:<button className="p-main" onClick={()=>print([...printed,person])}>Issue {roles[person]} pass</button>}
    {log[person]===7&&<p>Badge tested. Select the next holder.</p>}</>:fixed?<Stamp done={done}>The tutor’s plant-room permission is gone. The badges now open only the rooms their holders need.</Stamp>:<>
      <strong>Which badge opens one door too many?</strong>
      <Pick items={roles} label="Revoke excess permission" onPick={i=>{if(i===1){fix(true);say("")}else say("This pass matches the door rules. Check the plant room again.")}}/>
    </>}
    <p role="status">{msg}</p>
  </Lab>;
}
