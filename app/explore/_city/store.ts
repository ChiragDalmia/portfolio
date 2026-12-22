import { fresh,readable,verify,version as latest,type Save } from "../../../city/save.ts";

export type State="saved"|"visit"|"locked"|"invalid"|"newer"|"conflict"|"saving";
type Lease={tab:string;until:number};
type Snapshot={version:number;data:{version?:unknown}};
const ask=<T>(r:IDBRequest<T>)=>new Promise<T>((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
const finish=(t:IDBTransaction)=>new Promise<void>((resolve,reject)=>{t.oncomplete=()=>resolve();t.onabort=t.onerror=()=>reject(t.error??new Error("Interrupted save"))});
const note=(key:"continue"|"sound",value:string)=>{try{localStorage.setItem("port510:"+key,value)}catch{}};
const asked=()=>{try{return localStorage.getItem("port510:sound")!==null}catch{return true}};
// What a closing page had no time to store waits here for the next visit.
const late=(row?:Snapshot)=>{try{if(row)localStorage.setItem("port510:late",JSON.stringify(row));else localStorage.removeItem("port510:late")}catch{}};
const kept=():Snapshot|undefined=>{try{return JSON.parse(localStorage.getItem("port510:late")??"null")??undefined}catch{}};
// A reload keeps its name, so it never waits for its own lease to run out.
function name(){
  let id="";try{id=sessionStorage.getItem("port510:tab")??""}catch{}
  if(!id){id=globalThis.crypto?.randomUUID?.()??Math.random().toString(36).slice(2);try{sessionStorage.setItem("port510:tab",id)}catch{}}
  return id;
}
// One tab writes at a time. Any other tab plays on without saving.
export class Store {
  state:State="visit";change?:(state:State)=>void;tab=name();db?:IDBDatabase;version=0;lease=false;gone=false;busy=false;last="";timer?:ReturnType<typeof setInterval>;chain:Promise<void>=Promise.resolve();
  set(state:State){if(this.state!==state){this.state=state;this.change?.(state)}}
  taken(l?:Lease){return !!l&&l.tab!==this.tab&&l.until>Date.now()}
  get claim():Lease{return {tab:this.tab,until:Date.now()+18000}}
  // The saved game, or nothing on a first visit or when storage is off.
  async open():Promise<Save|undefined>{
    try{
      const db=this.db=await this.connect();
      const drop=()=>{db.close();this.db=undefined;this.set("visit")};db.onversionchange=drop;db.onclose=drop;
      const t=db.transaction("state","readwrite"),rows=t.objectStore("state");
      const [lease,current,previous]=await Promise.all([ask<Lease>(rows.get("lease")),ask<Snapshot|undefined>(rows.get("current")),ask<Snapshot|undefined>(rows.get("previous"))]);
      this.version=current?.version??0;this.lease=!this.taken(lease);if(this.lease)rows.put(this.claim,"lease");
      if(!this.gone)this.timer=setInterval(()=>void this.renew(),6000);
      const ahead=Number(current?.data?.version)>latest,sound=[current,previous].find(s=>s&&readable(s.data)),last=kept();
      this.set(ahead?"newer":!this.lease?"locked":current&&sound!==current?"invalid":"saved");
      const good=!ahead&&last&&last.version+1>=this.version&&readable(last.data)?last:sound;
      if(!good)return;
      // The first city opened silent. Only a player who chose silence keeps it.
      const save=verify(good.data);if(good.data.version!==latest&&!save.settings.sound&&!asked())save.settings.sound=fresh().settings.sound;
      return save;
    }catch{this.set("visit")}
  }
  connect(){
    return new Promise<IDBDatabase>((resolve,reject)=>{
      const r=indexedDB.open("port510",1);let gone=false;
      // The second wait lets an answer through that a busy start had queued behind the first.
      const fail=()=>{gone=true;reject(new Error("No local storage"))},timer=setTimeout(()=>setTimeout(fail,200),1500);
      r.onupgradeneeded=()=>{r.result.createObjectStore("state");r.result.createObjectStore("album",{keyPath:"id"})};
      r.onblocked=r.onerror=()=>{clearTimeout(timer);fail()};
      r.onsuccess=()=>{clearTimeout(timer);if(gone||this.gone){r.result.close();fail()}else resolve(r.result)};
    });
  }
  async renew(){
    if(!this.db||!this.lease)return;
    try{
      const rows=this.db.transaction("state","readwrite").objectStore("state");
      if(this.taken(await ask<Lease>(rows.get("lease")))){this.lease=false;this.set("conflict")}else await ask(rows.put(this.claim,"lease"));
    }catch{this.set("visit")}
  }
  // Pass now when the page may be about to go. Otherwise a busy store skips a turn.
  save(data:Save,now=false):Promise<void>{
    if(!this.db||this.gone||this.state==="newer"||this.state==="conflict"||this.busy&&!now)return this.chain;
    const next=verify(data),text=JSON.stringify(next);if(now&&this.lease&&(this.busy||text!==this.last))late({version:this.version,data:next});
    if(text===this.last)return this.chain;
    this.last=text;this.busy=true;
    return this.chain=this.chain.then(()=>this.write(next)).then(ok=>{this.busy=false;if(!ok)this.last="";if(this.last===text||!this.lease)late()});
  }
  async write(data:Save){
    if(!this.db)return false;
    try{
      const t=this.db.transaction("state","readwrite"),rows=t.objectStore("state");
      const [lease,current]=await Promise.all([ask<Lease>(rows.get("lease")),ask<Snapshot|undefined>(rows.get("current"))]);
      if(this.taken(lease)&&!this.lease){this.set("locked");return false}
      if(this.taken(lease)||(current?.version??0)!==this.version){this.lease=false;this.set("conflict");return false}
      this.set("saving");const done=finish(t);
      // A save from the first city is kept whole beside the new one.
      if(current)rows.put(current,current.data?.version===latest?"previous":"original");
      rows.put(this.claim,"lease");rows.put({version:this.version+1,data} satisfies Snapshot,"current");await done;
      this.version++;this.lease=true;note("continue","1");note("sound",data.settings.sound?"1":"0");this.set("saved");return true;
    }catch{this.set("visit");return false}
  }
  async close(){
    if(this.gone)return;this.gone=true;clearInterval(this.timer);await this.chain;
    const db=this.db;this.db=undefined;if(!db)return;
    try{
      const rows=db.transaction("state","readwrite").objectStore("state"),lease=await ask<Lease>(rows.get("lease"));
      if(this.lease&&lease?.tab===this.tab)await ask(rows.delete("lease"));
    }catch{}finally{this.lease=false;db.close()}
  }
}
