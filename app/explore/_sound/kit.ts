import {address,current} from "../../../city/transport";
import type {Cue} from "../stage/cue";
import {Bank} from "./bank";
import {prop,ring} from "./cues";
import {Race} from "./race";
import {Stage} from "./stage";
import {midi} from "./tuning";

const levels={volume:.4,music:0,engine:.7,ambience:.76,ui:.84};
// The same mixer for the games that run outside the city.
export class Kit {
  stage:Stage;bank:Bank;ends=new AbortController();
  constructor(context:AudioContext,render:string,live:string){
    this.stage=new Stage(context,matchMedia("(pointer:coarse)").matches||navigator.hardwareConcurrency<=4);
    this.bank=new Bank(context,render,this.stage.small);
    this.stage.adjust(levels,false);
    void this.stage.load(live);
    const {signal}=this.ends;
    addEventListener("port510:cue",e=>prop(this.stage,this.bank,(e as CustomEvent<Cue>).detail),{signal});
    context.addEventListener("statechange",()=>{if(context.state==="closed"){this.ends.abort();this.bank.dispose()}},{signal});
  }
  ring(pitches:number[]){ring(this.stage,this.bank,pitches.map(midi))}
  race(){return new Race(this.stage,this.bank)}
}
export async function open(context:AudioContext){
  const {sound}=await current();
  if(!sound||context.state==="closed")throw new Error("Sound is unavailable");
  return new Kit(context,address(sound.render),address(sound.live));
}
