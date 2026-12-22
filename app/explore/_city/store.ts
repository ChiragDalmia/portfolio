import { fresh,readable,verify,version as latest,type Save } from "../../../city/save.ts";

export type State="opening"|"saved"|"saving"|"invalid"|"away"|"newer"|"visit";
type Lease={tab:string;until:number};
type Snapshot={version:number;tab?:string;data:{version?:unknown}};
const ask=<T>(r:IDBRequest<T>)=>new Promise<T>((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
const finish=(t:IDBTransaction)=>new Promise<void>((resolve,reject)=>{t.oncomplete=()=>resolve();t.onabort=t.onerror=()=>reject(t.error??new Error("Interrupted save"))});
const note=(key:"continue"|"sound",value:string)=>{try{localStorage.setItem("port510:"+key,value)}catch{}};
export const hushed=()=>{try{return localStorage.getItem("port510:sound")==="0"}catch{return false}};
const asked=()=>{try{return localStorage.getItem("port510:sound")!==null}catch{return true}};
// What a closing page had no time to store waits here for the next visit.
const kept=():Snapshot|undefined=>{try{return JSON.parse(localStorage.getItem("port510:late")??"null")??undefined}catch{}};
const late=(tab:string,row?:Snapshot)=>{try{if(row)localStorage.setItem("port510:late",JSON.stringify(row));else if(kept()?.tab===tab)localStorage.removeItem("port510:late")}catch{}};
const hidden=()=>!!globalThis.document?.hidden;
const read=(rows:IDBObjectStore)=>Promise.all([ask<Lease|undefined>(rows.get("lease")),ask<Snapshot|undefined>(rows.get("current")),ask<Snapshot|undefined>(rows.get("previous"))]);
// The tab in front owns the save. Opening the game takes it over, and so does coming back to it.
export class Store {
  state:State="opening";tab=Date.now().toString(36)+Math.random().toString(36).slice(2);db?:IDBDatabase;version=0;gone=false;busy=false;last="";took="";chain:Promise<void>=Promise.resolve();
  // True while nothing the player does can be kept.
  get stuck(){return this.state==="away"||this.state==="newer"||this.state==="visit"}
  // Tabs still running the first city look at the time to see that the save is taken.
  get claim():Lease{return {tab:this.tab,until:Date.now()+18000}}
  // The saved game, or nothing on a first visit or when storage is off.
  async open():Promise<Save|undefined>{
    try{
      const t=(await this.connect()).transaction("state","readwrite"),rows=t.objectStore("state"),[lease,current,previous]=await read(rows),waiting=kept();
      this.version=current?.version??0;
      if(Number(current?.data?.version)>latest){this.state="newer";return}
      const last=waiting&&waiting.tab===lease?.tab&&waiting.version+1>=this.version&&readable(waiting.data)?waiting:undefined,good=last??[current,previous].find(s=>s&&readable(s.data));
      // Opened behind another tab, it only looks. Coming to the front takes the save.
      if(hidden())this.state="away";
      else try{
        const done=finish(t);if(last)this.put(rows,current,last.data);
        rows.put(this.claim,"lease");await done;if(last?.tab)late(last.tab);this.state=good===current||last?"saved":"invalid";
      }catch{
        // A full disk can still be read, so the game goes on from there.
        this.state="visit";this.version=current?.version??0;this.took=last?.tab??"";
      }
      if(!good)return;
      // The first city opened silent. Only a player who chose silence keeps it.
      const save=verify(good.data);if(Number(good.data.version)<4&&!save.settings.sound){if(asked())save.settings.music=0;else save.settings.sound=fresh().settings.sound}
      return save;
    }catch{this.state="visit"}
  }
  async connect(){
    if(this.db)return this.db;
    const db=await new Promise<IDBDatabase>((resolve,reject)=>{
      const r=indexedDB.open("port510",1);let gone=false;
      // The second wait lets an answer through that a busy start had queued behind the first.
      const fail=()=>{gone=true;reject(new Error("No local storage"))},timer=setTimeout(()=>setTimeout(fail,200),1500);
      r.onupgradeneeded=()=>{r.result.createObjectStore("state");r.result.createObjectStore("album",{keyPath:"id"})};
      r.onblocked=r.onerror=()=>{clearTimeout(timer);fail()};
      r.onsuccess=()=>{clearTimeout(timer);if(gone||this.gone){r.result.close();fail()}else resolve(r.result)};
    });
    const drop=()=>{db.close();this.db=undefined;this.state="visit"};db.onversionchange=drop;db.onclose=drop;
    return this.db=db;
  }
  // For a page that returns to the front. True means the game went on elsewhere, so load it again.
  async back():Promise<boolean>{
    if(this.gone||this.state==="opening"||this.state==="newer")return false;
    try{
      const db=await this.connect(),[holder]=await read(db.transaction("state").objectStore("state"));
      if(holder?.tab===this.tab){if(this.stuck)this.state="saved";return false}
      this.state="away";
      // The tab just left may still be storing its last moments.
      await new Promise(done=>setTimeout(done,250));if(this.gone||hidden())return false;
      const t=db.transaction("state","readwrite"),rows=t.objectStore("state"),[lease,current]=await read(rows),waiting=kept();
      if((current?.version??0)!==this.version||waiting&&waiting.tab===lease?.tab&&waiting.tab!==this.took)return true;
      const done=finish(t);rows.put(this.claim,"lease");await done;this.last="";this.state="saved";return false;
    }catch{this.state="visit";return false}
  }
  // Pass now when the page may be about to go. Otherwise a busy store skips a turn.
  save(data:Save,now=false):Promise<void>{
    if(!this.db||this.gone||this.state==="away"||this.state==="newer"||this.busy&&!now)return this.chain;
    const next=verify(data),text=JSON.stringify(next);if(now&&(this.busy||text!==this.last))late(this.tab,{version:this.version,tab:this.tab,data:next});
    if(text===this.last)return this.chain;
    this.last=text;this.busy=true;
    return this.chain=this.chain.then(()=>this.write(next)).then(ok=>{this.busy=false;if(!ok)this.last="";if(this.last===text||this.state==="away")late(this.tab)});
  }
  async write(data:Save){
    if(!this.db)return false;
    try{
      const t=this.db.transaction("state","readwrite"),rows=t.objectStore("state"),[lease,current]=await read(rows);
      if(lease?.tab!==this.tab){this.state="away";return false}
      this.state="saving";const done=finish(t);this.put(rows,current,data);rows.put(this.claim,"lease");await done;
      note("continue","1");note("sound",data.settings.sound?"1":"0");this.state="saved";return true;
    }catch{this.state="visit";return false}
  }
  // A save from the first city is kept whole beside the new one.
  put(rows:IDBObjectStore,current:Snapshot|undefined,data:Snapshot["data"]){
    if(current)rows.put(current,current.data?.version===latest?"previous":"original");
    this.version=(current?.version??0)+1;rows.put({version:this.version,data} satisfies Snapshot,"current");
  }
  async close(){
    if(this.gone)return;this.gone=true;await this.chain;
    this.db?.close();this.db=undefined;
  }
}
