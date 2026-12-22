import { project,type World,type Diagnostic } from "../../../../city/projection";
import { bake,lots,access } from "../../../../tools/city/bake";
import { tileFrom } from "../../../../city/binary";
import { byId } from "../../../../city/atlas";
import { distance,offset,rad,type Point } from "../../../../city/spatial";
import type { CityRecord } from "../../../../city/records";
import { checkBatch,combine,diff,owned,remove,translate,type Conflict,type EditSession,type Selection,type Snapshot } from "../../../../city/revision";
import { parseRecord } from "../../../../city/schema";
import { kitFor } from "../../../../city/catalogue";
import { Simulation } from "../../../../city/sim";
import { start,canStand } from "../../../../city/motion";
import type { Weather } from "../../../../city/profile";
import type { Runtime } from "../runtime";
import { Store } from "../shelf";
import { Stream } from "../stream";
import { newId,stamp } from "./presets";

export type Tool="select"|"move"|"rotate"|"pan"|"orbit"|"stamp"|"nodes";
export type Tab="objects"|"inspect"|"layers"|"review";
export const layers=["Grid","Addresses","Footprints","Colliders","Doors","Portal links","Traffic","Spawn clearance","Camera clearance","Tile boundaries","LOD","Performance"] as const;
export type Layer=typeof layers[number];
type Original=Pick<Runtime,"sim"|"stream"|"store"|"picture"|"sent"|"nextTurn"|"route"|"routeFor">;
const floor=(n:number)=>Math.round(n*100)/100;
export class Studio{
  r:Runtime;
  primary:Original;
  session:EditSession;
  rows:CityRecord[];
  pick:string[]=[];
  undo:CityRecord[][]=[];redo:CityRecord[][]=[];
  cursor:Point;
  camera:{centre:Point;range:number;pitch:number;yaw:number};
  layer=new Set<Layer>(["Addresses","Grid","Footprints","Doors","Tile boundaries"]);
  tab:Tab="objects";tool:Tool="select";
  search="";kind="all";preset="building/kiosk";node=0;
  snap=1;
  status="";saving=false;testing=false;
  issues:Diagnostic[]=[];
  ahead?:Snapshot;
  choices:Selection={};conflicts:Conflict[]=[];
  draftKey="";available:string[]=[];
  world?:World;time=1030;weather:Weather="clear";
  refresh=0;timer=0;seq=0;closed=false;revision=0;
  listeners=new Set<()=>void>();
  constructor(r:Runtime,session:EditSession){
    this.r=r;this.session=session;this.rows=session.records;
    const {sim,stream,store,picture,sent,nextTurn,route,routeFor}=r;
    this.primary={sim,stream,store,picture,sent,nextTurn,route,routeFor};
    this.cursor={x:Math.round(sim.safe.x),z:Math.round(sim.safe.z)};
    this.camera={centre:{...this.cursor},range:83,pitch:1.568,yaw:0};
    this.time=Math.floor(r.p.clock);this.weather=r.sim.weather;
    this.pick=[r.sim.prompt?.p.id??r.atlas.spawn];
    this.draftKey="port510:draft:"+crypto.randomUUID();
    try{this.available=Object.keys(localStorage).filter(k=>k.startsWith("port510:draft:"))}catch{}
    this.build();
  }
  get selected(){return this.rows.find(row=>row.id===this.pick[0])}
  get changes(){return diff(this.session.records,this.rows)}
  get dirty(){return this.changes.length>0}
  get atlas(){return this.world?.atlas??this.primary.sim.atlas}
  get editable(){return !this.saving&&!this.conflicts.length}
  subscribe=(fn:()=>void)=>{this.listeners.add(fn);return ()=>{this.listeners.delete(fn)}};
  snapshot=()=>this.revision;
  notify=()=>{this.revision++;for(const fn of this.listeners)fn()};
  change(fn:(s:Studio)=>void){fn(this);this.notify()}
  info(s:string){this.status=s;this.notify()}
  grid(p:Point){return {x:floor(Math.round(p.x/this.snap)*this.snap),z:floor(Math.round(p.z/this.snap)*this.snap)}}
  choose(id:string,append=false,centre=true){
    const row=this.rows.find(r=>r.id===id);
    if(!row)return;
    this.pick=append?(this.pick.includes(id)?this.pick.filter(v=>v!==id):[id,...this.pick]):[id];
    const p=byId(this.atlas,id)??row;
    this.cursor={x:p.x,z:p.z};if(centre)this.camera.centre={...this.cursor};
    this.node=0;this.tab="inspect";this.notify();
  }
  setTool(v:Tool){this.tool=v;this.notify()}
  layerToggle(key:Layer){
    if(this.layer.has(key))this.layer.delete(key);else this.layer.add(key);
    this.notify();
  }
  send(rows:CityRecord[]){
    if(!this.editable||!diff(this.rows,rows).length)return;
    this.undo=[...this.undo.slice(-59),this.rows];this.redo=[];
    this.rows=rows;this.changed();
  }
  changed(){
    this.pick=this.pick.filter(k=>this.rows.some(r=>r.id===k));
    this.status=this.dirty?"Unsaved · recovery draft on this device":"Up to date";
    try{
      if(this.dirty)localStorage.setItem(this.draftKey,this.export());
      else localStorage.removeItem(this.draftKey);
    }catch{this.status="Unsaved · local storage unavailable. Export a copy."}
    clearTimeout(this.timer);this.timer=window.setTimeout(()=>this.build(),145);
    this.notify();
  }
  history(forward=false){
    if(!this.editable)return;
    const take=forward?this.redo:this.undo,put=forward?this.undo:this.redo;
    const next=take.pop();if(next){put.push(this.rows);this.rows=next;this.changed()}
  }
  edit(id:string,fields:Partial<CityRecord>){
    this.send(this.rows.map(row=>row.id===id?JSON.parse(JSON.stringify({...row,...fields})):row));
  }
  transform(dx:number,dz:number,yaw=0){
    const ids=new Set(this.pick);
    this.send(this.rows.map(row=>ids.has(row.id)?translate(row,dx,dz,yaw):row));
  }
  align(facade=false){
    const anchor=this.selected;if(!anchor)return;
    if(!facade){
      this.send(this.rows.map(row=>this.pick.includes(row.id)?translate(row,this.grid(row).x-row.x,this.pick.length>1?anchor.z-row.z:this.grid(row).z-row.z):row));return;
    }
    const wall=this.atlas.places.filter(r=>r.kind==="building"&&r.id!==anchor.id).sort((a,b)=>distance(anchor,a)-distance(anchor,b))[0];
    if(!wall)return;
    const pos=offset(wall,(wall.yaw??0)*rad,kitFor(wall).w*.29,1.3);
    this.edit(anchor.id,{x:floor(pos.x),z:floor(pos.z),yaw:wall.yaw??0});
  }
  add(point=this.cursor){
    if(!this.editable)return;
    const entry=stamp(this.rows,this.preset,this.grid(point));
    this.send([...this.rows,entry]);this.choose(entry.id,false,false);this.tool="select";this.notify();
  }
  clone(){
    const adds:CityRecord[]=[];
    const ids=owned(this.rows,this.pick),map=new Map<string,string>();
    for(const r of this.rows.filter(row=>ids.has(row.id))){
      const id=newId([...this.rows,...adds],r.id);
      map.set(r.id,id);
      const n={...translate(r,r.socket?0:Math.max(3,kitFor(r).w+1),0),id};
      if(n.primary)n.primary=false;
      if(n.name)n.name=n.name.slice(0,40)+" copy";
      adds.push(n);
    }
    for(const n of adds){
      if(n.parent)n.parent=map.get(n.parent)??n.parent;
      if(n.steps)n.steps=n.steps.map(s=>s.target?{...s,target:map.get(s.target)??s.target}:s);
    }
    this.pick=this.pick.map(k=>map.get(k)!);this.send([...this.rows,...adds]);
  }
  delete(replacement?:string){
    try{this.send(remove(this.rows,this.pick,replacement));this.pick=[];this.tab="objects";this.notify()}catch(e){this.info((e as Error).message)}
  }
  build(){
    if(this.closed||this.testing)return false;
    clearTimeout(this.timer);
    try{
      const r=this.r,base=this.primary.sim.atlas;
      const world=project(this.rows,base.work,base.profile,{draft:true});
      this.issues=world.issues;
      if(this.issues.length){this.notify();return false}
      const grid=lots(world,this.rows);
      access(world,grid);
      this.world=world;
      const next=new Stream(world.atlas,this.primary.stream.manifest,r.small,true);
      next.max=1;
      for(const [key,data] of this.primary.stream.models)next.models.set(key,data);
      next.bakeDraft=id=>{
        const raw=bake(world,grid,id).raw;
        return tileFrom(id,Uint8Array.from(raw).buffer);
      };
      const data=structuredClone(this.primary.sim.profile);data.automatic=false;
      data.job=undefined;data.route="";data.clock=this.time;data.weather=this.weather;data.preferences.showGuide=false;
      const sim=new Simulation(world.atlas,data,{ready:p=>next.ready(p),solids:p=>next.solids(p)},byId(world.atlas,world.atlas.spawn));
      sim.clockFrozen=true;
      if(r.stream!==this.primary.stream)r.stream.dispose();
      r.store=new Store();r.stream=next;r.sim=sim;r.input.sim=sim;
      r.picture=r.sent=r.route=r.nextTurn=undefined;r.routeFor="";
      r.view!.rebind(next,sim);
      r.view!.survey=this.camera;
      this.refresh++;this.notify();return true;
    }catch(e){
      const message=(e as Error).message;
      this.issues=[{id:this.rows.find(v=>message.startsWith(v.id))?.id??"world",message,fix:"Correct the highlighted values or undo this edit."}];this.notify();return false;
    }
  }
  draw(){
    const {r,camera}=this;
    if(this.testing||!this.world||!r.view?.owned||r.contextGone||r.sim===this.primary.sim)return;
    const sim=r.sim;
    sim.at=start(camera.centre,sim.ground.land);sim.previous={...sim.at};
    sim.profile.clock=this.time;sim.weather=sim.profile.weather=this.weather;sim.blend=1;
    sim.district();r.view.survey=camera;r.view.draw(1,r.quality);
  }
  async play(id?:string){
    if(this.testing||!this.build())return;
    const r=this.r,sim=r.sim;
    const p=byId(this.atlas,id);
    const pos=p?.approach??this.cursor;
    this.testing=true;
    try{
      await r.stream.arrive(pos);
      if(this.closed)return;
      if(!p&&!canStand(pos,sim.ground,sim.ground.land.sample(pos.x,pos.z).y))throw new Error("Choose a clear start on dry ground.");
      if(p)sim.goto(p);else sim.reset(start(pos,sim.ground.land));
      sim.safe={...sim.at};sim.clockFrozen=false;sim.events=[];
      r.view!.survey=undefined;r.view!.first=true;
      if(p?.kind==="npc"){sim.weather=sim.profile.weather=p.weather??this.weather;sim.profile.clock=(p.hours?.[0]??(this.time/60))*60}
      if(p?.handler)r.visit(p);
      if(r.panel?.page==="editor")r.dismiss();
      else if(r.panel)r.stack=[r.panel];
      r.focus();
    }catch(e){this.testing=false;this.info((e as Error).message)}
  }
  stop(){
    this.testing=false;this.r.stack=this.r.stack.slice(-1);
    this.build();this.r.open("editor",undefined,undefined,true);
  }
  close(){
    clearTimeout(this.timer);this.closed=true;
    const r=this.r;
    if(r.stream!==this.primary.stream)r.stream.dispose();
    Object.assign(r,this.primary);r.input.sim=r.sim;
    if(r.view&&!r.disposed){
      r.view.survey=undefined;r.view.rebind(r.stream,r.sim);
      if(r.sent)r.view.display(r.sent);
    }
    r.editor=undefined;r.editAccess=undefined;
  }
  export(){
    return JSON.stringify({version:1,revision:this.session.revision,base:this.session.records,records:this.rows});
  }
  restore(text:string){
    try{
      if(text.length>3000000)throw new Error("Draft exceeds 3 MB.");
      const obj=JSON.parse(text);
      if(obj.version!==1||!Array.isArray(obj.records)||!Array.isArray(obj.base)||obj.records.length>2500)throw new Error("Unsupported draft");
      const rows=obj.records.map(parseRecord),base=obj.base.map(parseRecord);
      const merged=combine(base,rows,this.session.records);
      if(merged.conflicts.length){
        this.ahead=this.session;this.session={...this.session,revision:obj.revision,records:base};this.rows=rows;
        this.conflicts=merged.conflicts;this.choices={};this.tab="review";this.notify();
      }else this.send(merged.records);
    }catch(e){this.info((e as Error).message)}
  }
  resolve(key?:string,value?:"mine"|"theirs"){
    if(!this.ahead)return;
    if(key&&value)this.choices[key]=value;
    const result=combine(this.session.records,this.rows,this.ahead.records,this.choices);
    this.conflicts=result.conflicts;
    if(!this.conflicts.length){
      this.session={...this.session,...this.ahead};
      this.rows=result.records;this.ahead=undefined;this.choices={};this.undo=[];this.redo=[];
      this.changed();this.info("Combined with the newer draft. Review before saving.");
    }
    this.tab="review";this.notify();
  }
  async save(publish=false){
    if(!this.editable||!this.build())return;
    this.saving=true;this.info(publish?"Opening review…":"Validating changes…");
    try{
      const changes=publish?undefined:checkBatch(this.changes);
      const res=await fetch("/api/city",{method:"POST",headers:{"Content-Type":"application/json","X-Port510":"editor"},
        body:JSON.stringify({op:publish?"publish":"save",token:this.session.token,revision:this.session.revision,changes}),cache:"no-store"});
      const data=await res.json();
      if(!res.ok){
        if(res.status===409&&data.latest){this.ahead=data.latest;this.resolve();return}
        throw new Error(data.error??"Save rejected");
      }
      if(publish){this.session.published=data.url;this.info("Review is open.");return}
      this.session=data;this.rows=data.records;this.r.editAccess=this.session;
      this.undo=[];this.redo=[];
      try{localStorage.removeItem(this.draftKey)}catch{}
      this.info("Saved "+data.revision.slice(0,9)+" · "+data.paths.join(", "));
    }catch(e){this.info("Unsaved · "+(e as Error).message)}
    finally{this.saving=false;this.notify()}
  }
}
