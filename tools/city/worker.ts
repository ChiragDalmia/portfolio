import { compute, type Envelope, type NavData, type Reply } from "../../city/transport.ts";
import { directions } from "../../city/route.ts";
const jobs=new Map<number,AbortController>();
let nav:NavData;
self.onmessage=async(e:MessageEvent<Envelope|{set:NavData}|{cancel:number}>)=>{
  if("set" in e.data){nav=e.data.set;return}
  if("cancel" in e.data){jobs.get(e.data.cancel)?.abort();return}
  const {n,epoch,job}=e.data;
  const controller=new AbortController();
  jobs.set(n,controller);
  try {
    const answer=await compute(nav,job,controller.signal,directions);
    if(!controller.signal.aborted)postMessage({n,epoch,answer} satisfies Reply,{transfer:"geometry" in answer?[answer.geometry,answer.mask]:[]});
  }catch(e){
    if(!controller.signal.aborted)postMessage({n,epoch,error:(e as Error).message} satisfies Reply);
  }finally{jobs.delete(n)}
};
