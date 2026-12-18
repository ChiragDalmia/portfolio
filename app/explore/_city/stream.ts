import type { Atlas, Manifest, TileData } from "../../../city/atlas";
import { address,bytes,compute,current,type Answer,type Job,type Reply } from "../../../city/transport";
import { readModel, type ModelData } from "../../../city/model";
import { directions, type Directions, type RouteRequest } from "../../../city/route";
import { cell,cols,corner, distance, inside, offset,rows,tile,type Point,type Pose } from "../../../city/spatial";

const cancelled=()=>new DOMException("Cancelled","AbortError");
type Request={
  id:number;epoch:number;priority:number;job:Job;abort:AbortController;
  resolve:(data:Answer)=>void;reject:(e:Error)=>void;timer?:number;
};
type Resource={state:"requested"|"decoded"|"safe"|"visible"|"cooling"|"failed";data?:TileData;used:number;promise?:Promise<TileData>;request?:Request};
const now=()=>performance.now();
const tileAt=(p:Point)=>tile(p.x,p.z);
export function windowAt(p:Point,radius:number) {
  const id=tileAt(p),x=id%cols,z=Math.floor(id/cols);
  const list:number[]=[];
  for(let u=Math.max(0,x-radius);u<=Math.min(cols-1,x+radius);u++)
    for(let v=Math.max(0,z-radius);v<=Math.min(rows-1,z+radius);v++)list.push(v*cols+u);
  return list.sort((a,b)=>{
    const mid=(id:number)=>{const q=corner(id);return {x:q.x+cell/2,z:q.z+cell/2}};
    return distance(p,mid(a))-distance(p,mid(b));
  });
}
export class Stream {
  atlas:Atlas;
  manifest:Manifest;
  small:boolean;
  slow:boolean;
  max:number;
  worker?:Worker;
  active=new Map<number,Request>();
  queue:Request[]=[];
  epoch=0;
  serial=0;
  resources=new Map<number,Resource>();
  models=new Map<string,ModelData>();
  pending=new Map<string,Promise<ModelData>>();
  modelBudget=new Map<string,number>();
  wanted=new Set<number>();
  drawn=new Set<number>();
  ring=new Set<number>();
  failed=new Set<number>();
  lifetime=new AbortController();
  stale=false;
  next=0;
  cleanup?:(id:number)=>void;
  bakeDraft?:(id:number)=>TileData;
  constructor(atlas:Atlas,manifest:Manifest,small:boolean,flat:boolean) {
    this.atlas=atlas;this.manifest=manifest;this.small=small;
    this.slow=!!(navigator as Navigator & {connection?:{saveData:boolean}}).connection?.saveData;
    this.max=this.slow?1:small?2:4;
    if(!flat)try {
      const worker=new Worker(address(manifest.worker),{type:"module",name:"Port 510 streets"});
      worker.onmessage=(message:MessageEvent<Reply>)=>{
        const {n,epoch,answer,error}=message.data;
        const req=this.active.get(n);
        if(!req||req.epoch!==epoch)return;
        this.finish(req,answer,error?new Error(error):undefined);
      };
      worker.onerror=e=>{e.preventDefault();this.fallback()};
      worker.onmessageerror=()=>this.fallback();
      worker.postMessage({set:{roads:atlas.roads,lines:atlas.lines,barriers:atlas.barriers}});
      this.worker=worker;
    }catch {this.fallback()}
  }
  fallback() {
    this.worker?.terminate();this.worker=undefined;this.max=1;
    for(const r of this.active.values()){
      window.clearTimeout(r.timer);this.queue.push(r);
    }
    this.active.clear();this.pump();
  }
  pump(){
    while(this.active.size<this.max&&this.queue.length) {
      this.queue.sort((a,b)=>a.priority-b.priority||a.id-b.id);
      const req=this.queue.shift()!;
      if(req.abort.signal.aborted)continue;
      this.active.set(req.id,req);
      if(this.worker) {
        req.timer=window.setTimeout(()=>{if(this.active.has(req.id))this.fallback()},9500);
        this.worker.postMessage({n:req.id,epoch:req.epoch,job:req.job});
      }else{
        // One fallback task per turn, leaving input and paint between decodes.
        window.setTimeout(()=>{
          if(req.abort.signal.aborted)return;
          if(this.bakeDraft&&req.job.kind==="tile"){
            try{this.finish(req,this.bakeDraft(req.job.id))}
            catch(e){this.finish(req,undefined,e as Error)}
            return;
          }
          compute(this.atlas,req.job,req.abort.signal,directions).then(a=>this.finish(req,a),e=>this.finish(req,undefined,e));
        },1);
      }
    }
  }
  finish(req:Request,answer?:Answer,error?:Error){
    if(!this.active.delete(req.id))return;
    window.clearTimeout(req.timer);
    if(error||!answer)req.reject(error??cancelled());else req.resolve(answer);
    this.pump();
  }
  cancel(req?:Request){
    if(!req)return;
    if(this.active.delete(req.id))this.worker?.postMessage({cancel:req.id});
    this.queue=this.queue.filter(q=>q!==req);req.abort.abort();window.clearTimeout(req.timer);req.reject(cancelled());
  }
  request<T extends Answer>(job:Job,priority:number,save?:(r:Request)=>void) {
    return new Promise<T>((resolve,reject)=>{
      if(this.lifetime.signal.aborted){reject(cancelled());return}
      const req:Request={id:++this.serial,epoch:this.epoch,job,priority,abort:new AbortController(),resolve:a=>resolve(a as T),reject};
      this.queue.push(req);save?.(req);this.pump();
    });
  }
  route(query:RouteRequest){
    for(const req of [...this.queue,...this.active.values()])if(req.job.kind==="route")this.cancel(req);
    return this.request<Directions>({kind:"route",query},-2);
  }
  ensure(id:number,priority=1):Promise<TileData>{
    const old=this.resources.get(id);
    if(old?.data){old.used=now();return Promise.resolve(old.data)}
    if(old?.promise){if(old.request)old.request.priority=Math.min(priority,old.request.priority);return old.promise}
    const r:Resource={state:"requested",used:now()};
    this.resources.set(id,r);
    r.promise=this.request<TileData>({kind:"tile",id,key:this.manifest.tiles[id]},priority,req=>r.request=req).then(data=>{
      if(this.resources.get(id)!==r)throw cancelled();
      r.state="decoded";r.data=data;r.used=now();
      r.promise=undefined;r.request=undefined;
      this.failed.delete(id);r.state="safe";
      return data;
    }).catch((e:Error)=>{
      if(this.resources.get(id)===r)this.resources.delete(id);
      if(e.name!=="AbortError"&&!this.lifetime.signal.aborted){
        this.failed.add(id);void this.check();
      }
      throw e;
    });
    return r.promise;
  }
  async check(){
    try{const m=await current(this.lifetime.signal);this.stale=m.revision!==this.manifest.revision}catch{}
  }
  model(key:string):Promise<ModelData>{
    const m=this.models.get(key);
    this.modelBudget.set(key,now());
    if(m)return Promise.resolve(m);
    if(this.pending.has(key))return this.pending.get(key)!;
    const task=bytes(this.manifest.models[key],this.lifetime.signal).then(data=>{
      if(this.lifetime.signal.aborted)throw cancelled();
      const decoded=readModel(data);
      if(decoded.name+(decoded.lod?"-mid":"")!==key)throw new Error("Mismatched model");
      this.models.set(key,decoded);
      return decoded;
    }).finally(()=>this.pending.delete(key));
    this.pending.set(key,task);
    return task;
  }
  ready(p:Point){return inside(p.x,p.z)&&!!this.resources.get(tileAt(p))?.data}
  missing(p:Point){return !inside(p.x,p.z)||this.failed.has(tileAt(p))}
  solids(p:Point){return this.resources.get(tileAt(p))?.data?.bounds??[]}
  async arrive(p:Point){
    if(!inside(p.x,p.z,1))throw new Error("Outside the service area");
    ++this.epoch;
    const central=tileAt(p);
    const near=windowAt(p,1).filter(id=>{
      const {x,z}=corner(id);
      return p.x>x-35&&p.x<x+cell+35&&p.z>z-35&&p.z<z+cell+35;
    });
    await this.ensure(central,-5);
    await Promise.all(near.filter(id=>id!==central).map(id=>this.ensure(id,-4).catch(()=>undefined)));
    this.next=0;
  }
  update(p:Pose,speed:number,brake:number,height:number,pin:Point[],level:number) {
    const stamp=now();
    if(stamp<this.next)return;
    this.next=stamp+210;
    const r=height>27||this.small||level>=4||this.slow?1:2;
    const forward=Math.max(4*Math.abs(speed),speed*speed/(2*Math.max(2,brake))+22);
    const ids=windowAt(p,r);
    this.drawn=new Set(ids);
    this.ring=new Set(windowAt(p,r+1));
    const forecast=new Set<number>([tileAt(p),...pin.filter(q=>inside(q.x,q.z)).map(tileAt)]);
    for(let d=0;d<forward+32;d+=42){
      const q=offset(p,p.yaw,0,d*Math.sign(speed));
      if(!inside(q.x,q.z))break;
      forecast.add(tileAt(q));
      if(d>=forward-46)for(const id of windowAt(q,1))forecast.add(id);
    }
    this.wanted=new Set([...forecast,...ids]);
    for(const [id,entry] of this.resources) {
      if(this.wanted.has(id)){
        entry.used=stamp;
        if(entry.data)entry.state=this.drawn.has(id)?"visible":"safe";
      }else if(entry.request ||stamp-entry.used>2200 ||this.resources.size>(this.small?28:58)){
        this.cancel(entry.request);this.cleanup?.(id);this.resources.delete(id);
      }else entry.state="cooling";
    }
    for(const id of this.wanted)if(!this.failed.has(id)&&!this.resources.get(id)?.data)
      void this.ensure(id,forecast.has(id)?0:2+ids.indexOf(id)*.1).catch(()=>undefined);
    this.pump();
  }
  get allocation(){
    let total=0;
    for(const r of this.resources.values())total+=r.data?.bytes??0;
    for(const m of this.models.values())total+=m.geometry.byteLength+m.dye.byteLength;
    return total;
  }
  shrink(keep?:Point){
    this.next=0;this.epoch++;
    for(const [id,e] of this.resources)if(!keep||id!==tileAt(keep)){
      this.cancel(e.request);this.cleanup?.(id);this.resources.delete(id);
    }
  }
  dispose(){
    this.lifetime.abort();this.shrink();
    for(const r of [...this.queue,...this.active.values()])this.cancel(r);
    this.worker?.terminate();this.models.clear();this.pending.clear();this.worker=undefined;
  }
}
