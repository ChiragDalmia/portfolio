import { type Profile,type Picture, verify } from "../../../city/profile.ts";

const limit=12*1024*1024;
type Lease={tab:string;until:number};
type Snapshot={version:number;data:Profile};
export type Shot={id:string;name:string;at:number;image:Blob;thumb:Blob;info?:Picture};
export type State="saved"|"visit"|"locked"|"invalid"|"newer"|"conflict"|"saving";
export const notices:Record<State,string>={
  saved:"Saved on this device",saving:"Saving…",visit:"This visit only",locked:"Another tab is saving. This visit is read-only.",
  invalid:"The saved city could not be read. Its original is preserved.",newer:"Newer save preserved. This visit is read-only.",
  conflict:"Progress changed in another tab. Reload or export this visit.",
};
const database="port510";
const request=<T>(r:IDBRequest<T>)=>new Promise<T>((resolve,reject)=>{
  r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
});
function complete(t:IDBTransaction) {
  return new Promise<void>((resolve,reject)=>{
    t.oncomplete=()=>resolve();t.onabort=t.onerror=()=>reject(t.error??new Error("Interrupted save"));
  });
}
const index=(key:"continue"|"revision",value:string)=>{try{localStorage.setItem("port510:"+key,value)}catch{}};

export class Store {
  tab=globalThis.crypto?.randomUUID?.()??Math.random().toString(36).slice(2);
  db?:IDBDatabase;
  state:State="visit";
  version=0;
  data?:Profile;
  old?:Profile;
  raw?:Snapshot;
  lease=false;
  closed=false;
  timer?:ReturnType<typeof setInterval>;
  chain:Promise<void>=Promise.resolve();
  change?:()=>void;
  shots:Shot[]=[];
  get usage(){return this.shots.reduce((n,v)=>n+v.image.size+v.thumb.size,0)}
  set(state:State){if(this.state!==state){this.state=state;this.change?.()}}
  async open() {
    try {
      const req=indexedDB.open(database,1);
      req.onupgradeneeded=()=>{
        const db=req.result;
        db.createObjectStore("state");
        db.createObjectStore("album",{keyPath:"id"});
      };
      const db=await new Promise<IDBDatabase>((resolve,reject)=>{
        let late=false;
        const timer=setTimeout(()=>{late=true;reject(new Error("Storage timed out"))},1500);
        req.onblocked=req.onerror=()=>{clearTimeout(timer);late=true;reject(new Error("No local storage"))};
        req.onsuccess=()=>{clearTimeout(timer);if(late||this.closed)req.result.close();else resolve(req.result)};
      });
      this.db=db;
      db.onversionchange=()=>{db.close();this.set("visit");this.db=undefined};
      await this.acquire(false);
      this.shots=await request(db.transaction("album").objectStore("album").getAll());
      this.timer=setInterval(()=>{if(this.lease)void this.renew()},6000);
    }catch{this.set("visit")}
    return this.data;
  }
  async acquire(takeover:boolean) {
    if(!this.db)return;
    const t=this.db.transaction("state","readwrite");
    const rows=t.objectStore("state");
    const [lease,snap,previous]=await Promise.all([
      request<Lease>(rows.get("lease")),request<Snapshot>(rows.get("current")),request<Snapshot>(rows.get("previous"))
    ]);
    this.raw=snap;
    try {this.old=previous?verify(previous.data):undefined}catch{this.old=undefined}
    this.version=snap?.version??0;
    if(snap){
      try{this.data=verify(snap.data)}catch{
        this.data=this.old;this.set(snap.data?.version>3?"newer":"invalid");return;
      }
    }
    if(!takeover&&lease?.tab!==this.tab&&lease?.until>Date.now()){
      this.lease=false;this.set("locked");return;
    }
    const done=complete(t);
    rows.put({tab:this.tab,until:Date.now()+18000},"lease");
    await done;
    this.lease=true;this.set("saved");
  }
  async renew(){
    if(!this.db||!this.lease)return;
    try{
      const tx=this.db.transaction("state","readwrite"),s=tx.objectStore("state");
      const l=await request<Lease>(s.get("lease"));
      if(l?.tab!==this.tab){this.set("conflict");this.lease=false;return}
      await request(s.put({tab:this.tab,until:Date.now()+18000},"lease"));
    }catch{this.set("visit")}
  }
  save(value:Profile,force=false) {
    if(!this.db||this.closed||(!this.lease&&!force)||this.state==="newer")return Promise.resolve();
    const data=structuredClone(value);
    this.chain=this.chain.then(async()=>{
      if(!this.db||!this.lease&&!force)return;
      try {
        const verified=verify(data);
        this.set("saving");
        const tx=this.db.transaction("state","readwrite"),rows=tx.objectStore("state");
        const [lease,prev]=await Promise.all([request<Lease>(rows.get("lease")),request<Snapshot>(rows.get("current"))]);
        if((lease?.tab!==this.tab&&(!force||lease?.until>Date.now()))||(prev?.version??0)!==this.version){
          this.lease=false;this.set("conflict");return;
        }
        const done=complete(tx);
        if(prev){
          try{this.old=verify(prev.data);rows.put(prev,"previous")}
          catch{rows.put(prev,"unreadable")}
        }
        rows.put({tab:this.tab,until:Date.now()+18000},"lease");
        const snap={version:this.version+1,data:verified};
        rows.put(snap,"current");
        await done;
        this.data=verified;this.raw=snap;this.lease=true;this.version++;
        index("continue","1");index("revision",String(this.version));
        this.set("saved");
      }catch{this.set("visit")}
    });
    return this.chain;
  }
  async album(image?:Shot,remove?:string){
    if(!this.db||!this.lease)throw new Error("A writable local profile is needed to keep photos. You can export the image.");
    if(image && (this.usage+image.thumb.size+image.image.size>limit||this.shots.length>=120))throw new Error("Album full. Export or remove a photo before adding more.");
    const tx=this.db.transaction(["state","album"],"readwrite");
    const lease=await request<Lease>(tx.objectStore("state").get("lease"));
    if(lease?.tab!==this.tab)throw new Error("The album is open in another tab.");
    const done=complete(tx),s=tx.objectStore("album");
    if(image)s.add(image);
    else if(remove)s.delete(remove);
    else s.clear();
    await done;
    this.shots=image?[...this.shots,image]:remove?this.shots.filter(x=>x.id!==remove):[];
    this.change?.();
  }
  async close(){
    this.closed=true;clearInterval(this.timer);
    await this.chain;
    const db=this.db;
    if(!db)return;
    try{
      if(this.lease){
        const rows=db.transaction("state","readwrite").objectStore("state");
        const lease=await request<Lease>(rows.get("lease"));
        if(lease?.tab===this.tab)await request(rows.delete("lease"));
      }
    }finally{db.close();this.db=undefined;this.lease=false}
  }
}
