import {useCallback,useEffect,useRef,useState} from "react";
import {audioContext,chime} from "../../sound";
import {beat} from "./juice";
import type {Controls} from "./types";

const lamps=["Diamond","Moon","Star","Circle"];
const symbols=["◆","☾","★","●"];
const tones=[392,523,659,784];
export default function Lights({finish,r}:Controls){
  const [sequence,add]=useState([0,3]),[watch,show]=useState(-1),[guesses,remember]=useState<number[]>([]);
  const [hit,flash]=useState<{i:number;n:number}>({i:-1,n:0});
  const [ready,enable]=useState(false),[best,record]=useState(0),[audio,toggle]=useState(false);
  const index=watch<0?-1:sequence[watch];
  const own=useRef<AudioContext|null>(null);
  useEffect(()=>()=>{void own.current?.close()},[]);
  const play=useCallback((n:number)=>{
    if(r.sound)r.sound.ring([tones[n]],.5);else chime(own.current,[tones[n]]);
  },[r]);
  const manual=r.setting.reduced||r.setting.patient;
  useEffect(()=>{
    if(watch<0||manual)return;
    const timer=window.setTimeout(()=>{
      const i=watch+1;
      if(i>=sequence.length){show(-1);enable(true)}
      else {show(i);if(audio)play(sequence[i])}
    },810);
    return ()=>clearTimeout(timer);
  },[watch,sequence,manual,play,audio]);
  function guess(i:number){
    if(audio)play(i);
    flash({i,n:hit.n+1});
    if(i!==sequence[guesses.length]){
      beat(r,"bad");finish(best,false,"The sequence was "+sequence.map(n=>lamps[n]).join(", ")+".");return;
    }
    if(guesses.length+1<sequence.length){remember([...guesses,i]);return}
    if(sequence.length===5){finish(5,true,"All five lights answered in sequence.");return}
    beat(r,"good");record(sequence.length);remember([]);enable(false);
    add([...sequence,sequence.length===2?1:sequence.length===3?2:0]);
  }
  return <>
    <div className="p-board">
      <svg viewBox="0 0 400 200" aria-hidden>
        <path d="M0 158H400V200H0z" fill="#132a55"/><path d="M20 168h80m30 9h110m40-6h90M60 188h90m70 2h120" stroke="#5f8fd0" strokeWidth="2" opacity=".55"/>
        <path d="M0 158V128h34v-16h26v28h30v-44h28v62zM400 158V120h-30v18h-26v-38h-30v58z" fill="#1d2c58"/>
        <g transform="translate(60 0)">
        <path d="M113 188l27-99 27 99M140 24v130M75 89h130" fill="none" stroke="#547297" strokeWidth="6"/>
        <circle cx="140" cy="89" r="65" fill="none" stroke="#d76562" strokeWidth="7"/>
        <g className="p-spin">{Array.from({length:12},(_,i)=><circle key={i} r="3.4" cx={140+65*Math.cos(i*Math.PI/6)} cy={89+65*Math.sin(i*Math.PI/6)} fill={["#ffd86a","#ff8fae","#7fe3ff"][i%3]}/>)}</g>
        {symbols.map((s,i)=><g key={i} transform={"translate("+[140,205,140,75][i]+" "+[24,89,154,89][i]+")"}>
          {(index===i||hit.i===i)&&<circle key={hit.n+"/"+watch} className="p-ring" r="24" fill="none" stroke="#ffe25c" strokeWidth="5"/>}
          <circle r="22" className="p-lamp" fill={index===i?"#ffe25c":"#284772"} stroke={index===i?"#fff8d6":"#6d8fc4"} strokeWidth="3"/>
          <text y="8" textAnchor="middle" style={{fontSize:24,fill:index===i?"#121b41":"white"}}>{s}</text>
        </g>)}
        </g>
      </svg>
      <p role="status">{index>=0?"Lamp "+(watch+1)+" · "+lamps[index]:ready?"Repeat · "+guesses.map(n=>lamps[n]).join(" "):"Next · "+sequence.length+" lamps"}</p>
    </div>
    <div className="p-grid">{lamps.map((v,i)=><button key={v} disabled={!ready} onClick={()=>guess(i)}>{symbols[i]} {v}</button>)}</div>
    <div className="p-actions">
      {watch<0&&<button className="p-main" onClick={()=>{enable(false);remember([]);show(0);if(audio)play(sequence[0])}}>{ready?"Show again":"Show pattern"}</button>}
      {manual&&watch>=0&&<button onClick={()=>{
        if(watch+1===sequence.length){show(-1);enable(true)}
        else{show(watch+1);if(audio)play(sequence[watch+1])}
      }}>Next lamp</button>}
      <button aria-pressed={audio} onClick={()=>{
        if(audio){void own.current?.close();own.current=null;toggle(false);return}
        try{
          if(!r.sound)own.current=audioContext();
          toggle(true);void own.current?.resume().then(()=>play(0));
          if(r.sound)play(0);
        }catch{r.say("Audio unavailable. Use the symbols.")}
      }}>Lamp tones</button>
    </div>
  </>;
}
