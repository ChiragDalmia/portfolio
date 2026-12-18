import {useState} from "react";
import {Lab,Pick,Stamp,type TaskProps} from "./Lab";

const shelf=[
  {name:"Glass juice",score:38,note:"The fictional supplier reuses the bottle but ships it a long way.",color:"#ffb12e"},
  {name:"Local pears",score:87,note:"A nearby orchard ships this batch in return crates.",color:"#a6dd6b"},
  {name:"Berry tin",score:64,note:"The tin can be recycled. Cooking the fruit takes energy.",color:"#fa727c"},
  {name:"Oat bag",score:73,note:"Dry oats travel without refrigeration in a paper pack.",color:"#ffde99"},
];
export default function Market({done}:TaskProps){
  const [at,set]=useState(0),[seen,scan]=useState(-1),[baskets,pack]=useState<number[][]>([[],[]]),[guess,choose]=useState(-1);
  const product=shelf[at],scores=baskets.map(b=>Math.round(b.reduce((v,id)=>v+shelf[id].score,0)/(b.length||1)));
  const both=baskets.every(b=>b.length);
  const high=scores[0]===scores[1]?2:scores[0]>scores[1]?0:1;
  function add(i:number){
    if(baskets[i].includes(at))return;
    pack(baskets.map((v,j)=>i===j?[...v,at]:v));choose(-1);
  }
  return <Lab title="The green basket" brief="These play scores are invented. Scan different products, fill two baskets and compare their average scores. Higher is better in this market." stage={<>
    <svg viewBox="0 0 350 230" role="img" aria-label={"Sample barcode for "+product.name}>
      <rect fill={product.color} x="79" y="14" width="192" height="199" rx="18"/>
      <path fill="#fff1d7" d="M79 62h192v113H79z"/>
      <text fontSize="23" fontWeight="bold" fill="#1b3144" x="175" y="96" textAnchor="middle">{product.name}</text>
      {Array.from({length:36},(_,i)=><rect key={i} x={106+4*i} y={111} width={1+(i*i+at*i)%3} height={i%4===0?51:44} fill="#0f2646"/>)}
      <path d="M59 48V29h18m196 0h18v19m0 129v19h-18m-196 0H59v-19" stroke="#88f5e3" strokeWidth="4" fill="none"/>
      {seen===at&&<path key={at} className="ex-scan" d="M36 130H314" stroke="#ed3543" strokeWidth="4"/>}
    </svg>
    <div className="p-grid">{baskets.map((b,i)=><div key={i}><strong>{i?"B":"A"} · {b.length?scores[i]+" / 100":"Empty"}</strong><p>{b.map(v=>shelf[v].name).join(" · ")}</p></div>)}</div>
  </>}>
    <Pick label="Product" items={shelf.map(p=>p.name)} chosen={at} onPick={i=>{set(i);scan(-1)}}/>
    <button className="p-main" onClick={()=>scan(at)}>Scan barcode</button>
    {at===seen&&<><p role="status">{product.score} / 100 · {product.note}</p><Pick label="Add product" items={["Add to A","Add to B"]} onPick={add}/></>}
    {both&&new Set(baskets.flat()).size>1&&<>
      <strong>Which basket scores higher?</strong>
      <Pick label="Compare" items={["A","B","Equal"]} onPick={choose} chosen={guess}/>
      {guess===high?<Stamp done={done}>Basket A averaged {scores[0]} and basket B averaged {scores[1]}. Each product counts once in its basket.</Stamp>:guess>=0&&<p role="status">Check both averages again.</p>}
    </>}
    <button onClick={()=>{pack([[],[]]);choose(-1)}}>Empty baskets</button>
  </Lab>;
}
