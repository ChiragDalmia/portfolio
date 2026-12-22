import type {Cue} from "../stage/cue";
import type {Bank} from "./bank.ts";
import type {Cast,Stage} from "./stage.ts";
import {nearest} from "./tuning.ts";

const vary=(by:number)=>1+by*(Math.random()*2-1);
// Things on the desk and in the garage that have a sound of their own.
// Anything else sounds like a tap on whatever it is made of.
export const props=["lever","plunger","tram-home","tram-held","clock","ticket-tear","tire","pit-board","pace-lever","stopwatch","wheel-gun","car-drop","place-gained","place-lost","lap-bell","chequered-flag","clipboard"];
export function once(stage:Stage,bank:Bank,key:string,cast:Cast={},patience=.9){
  const {level=1,rate=1}=cast;
  bank.soon(key,buffer=>stage.play(buffer,{bus:"ui",...cast,level:level*vary(.12),rate:rate*vary(.03),cut:(cast.cut??17000)*vary(.12)}),patience);
}
export const prop=(stage:Stage,bank:Bank,{name,material,force,pan}:Cue)=>once(stage,bank,props.includes(name)?name:"tap:"+material,{level:.35+.65*force,pan:pan*.8,echo:.2});
// Struck bars, one after another and slightly uneven, as a hand would play.
// The phrase waits until every bar in it has been drawn.
export function ring(stage:Stage,bank:Bank,notes:number[],level=.5,gap=.072){
  const bars=notes.map(note=>nearest("bar",note)),keys=new Set(bars.map(b=>b.key));
  let left=keys.size;
  for(const key of keys)bank.soon(key,()=>{
    if(--left)return;
    let delay=0;
    bars.forEach(({key,rate},i)=>{
      stage.play(bank.pick(key),{bus:"ui",level:level*(.8+.2*i/bars.length)*vary(.1),rate:rate*vary(.0012),delay,pan:(i-(bars.length-1)/2)*.16,cut:14000*vary(.2),echo:.35});
      delay+=gap*vary(.12);
    });
  },1.6);
}
