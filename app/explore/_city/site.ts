import type { Load } from "../../../city/mason";
import { mason } from "../../../city/pack";
import type { Plan,Work } from "../../../city/plan";
import { road } from "../../../city/road";
import type { Chunk } from "../../../city/shape";
import { address,bring,once,van } from "../../../city/transport";

// How far along the city is, from 0 to 1. Most of the wait is for files, then the city is built and painted.
const share={script:road,parcels:.05,city:.15,paint:.12,body:.08};
type Step=keyof typeof share;
class Progress {
  done:Record<Step,number>={script:0,parcels:0,city:0,paint:0,body:0};best=0;moved=0;ears=new Set<()=>void>();
  constructor(){
    van.heard=()=>this.set("parcels",van.part);
    if(typeof window!=="undefined"){const far=()=>this.set("script",Math.max(this.done.script,(window as {road?:number}).road??0));far();addEventListener("road",far)}
  }
  // It never runs backwards, also when a parcel has to be sent again.
  set(step:Step,part:number){this.done[step]=part;const n=(Object.keys(share) as Step[]).reduce((sum,k)=>sum+share[k]*this.done[k],0);if(n>this.best){this.best=n;this.moved=performance.now()}for(const ear of this.ears)ear()}
  dropped=false;
  drop(on:boolean){this.dropped=on;for(const ear of this.ears)ear()}
  get stuck(){return van.stuck||this.dropped}
  // Scripts get as many goes as parcels do. Being offline is not a failed one.
  async script<T>(load:()=>Promise<T>):Promise<T>{
    for(let turn=1;;turn++)try{const made=await load();if(this.dropped)this.drop(false);return made}catch(e){if(navigator.onLine&&turn>=5)throw e;this.drop(true);if(navigator.onLine)await new Promise(r=>setTimeout(r,Math.min(6000,400*2**turn)));else{turn--;await new Promise(r=>addEventListener("online",r,{once:true}))}}
  }
  listen(ear:()=>void){this.ears.add(ear);return ()=>void this.ears.delete(ear)}
}
export const progress=new Progress();

export type Site={plan:Promise<Plan>;chunks:Promise<Chunk[]>};
let site:Site|undefined;
// Should the thread fail to start, the page does the work itself.
async function byHand(works:Work[]){const [{plan},{shape},{furnish}]=await Promise.all([import("../../../city/plan"),import("../../../city/shape"),import("../../../city/stock")]),made=furnish(plan(works));return {made,chunks:()=>shape(made)}}
// The city is planned and built on another thread from the first moment, and once per visit.
export function building(works:Work[],from={x:0,z:0}):Site{
  if(site)return site;
  let planned!:(p:Plan)=>void,built!:(c:Chunk[])=>void,no!:(e:unknown)=>void;const list:Chunk[]=[];
  const plan=new Promise<Plan>((yes,fail)=>{planned=yes;no=fail}),chunks=new Promise<Chunk[]>((yes,fail)=>{built=yes;const was=no;no=e=>{was(e);fail(e);site=undefined}});chunks.catch(()=>{});plan.catch(()=>{});
  const start=(turn:number)=>{
    // A thread that says nothing for this long will not say anything any more.
    let heard=false,over=false;const quiet=setTimeout(()=>again(),15000),again=()=>{if(over)return;over=true;clearTimeout(quiet);worker.terminate();if(heard||turn>2)void byHand(works).then(({made,chunks})=>{planned(made);built(chunks());progress.set("city",1)}).catch(no);else setTimeout(()=>start(turn+1),300*turn)};
    const worker=new Worker(address(mason),{type:"module",name:"Port 510 city"});
    worker.onerror=e=>{e.preventDefault();again()};
    worker.onmessage=(e:MessageEvent<Load>)=>{
      const m=e.data;if("fault" in m){heard=true;again();return}heard=true;clearTimeout(quiet);
      if("plan" in m){planned(m.plan);progress.set("city",.5);return}
      list.push(...m.chunks);progress.set("city",.5+.5*list.length/(list.length+m.left));if(!m.left){worker.terminate();built(list)}
    };
    worker.postMessage({works,...from});
  };
  // The van brings its script too, which leaves the thread nothing to fetch.
  site={plan,chunks};void once(mason,key=>bring(key,r=>r.arrayBuffer())).catch(()=>{}).then(()=>start(1));return site;
}
