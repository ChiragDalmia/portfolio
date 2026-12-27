import { plan, type Plan, type Work } from "./plan.ts";
import { shape, type Chunk } from "./shape.ts";
import { furnish } from "./stock.ts";

// Plans and builds the city on a thread of its own, so the page stays free while it loads. What stands nearest to the start is sent first.
export type Order={works:Work[];x:number;z:number};
export type Load={plan:Plan}|{chunks:Chunk[];left:number}|{fault:string};
const post=(load:Load,transfer:Transferable[]=[])=>(self as unknown as Worker).postMessage(load,transfer);
self.onmessage=(e:MessageEvent<Order>)=>{
  try{
    const {works,x,z}=e.data,made=plan(works);const full=furnish(made);post({plan:full},[...Object.values(full.stock.things).map(g=>g.geometry),full.stock.coast.buffer]);
    const chunks=shape(made).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z));
    for(let i=0;i<chunks.length;i+=8){const some=chunks.slice(i,i+8);post({chunks:some,left:Math.max(0,chunks.length-i-8)},some.map(c=>c.geometry as ArrayBuffer))}
  }catch(error){post({fault:String(error)})}
};
