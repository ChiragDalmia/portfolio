import { existsSync, lstatSync, mkdirSync, openSync, fsyncSync, writeFileSync, closeSync, readFileSync, unlinkSync, realpathSync, renameSync } from "node:fs";
import { dirname,join,resolve } from "node:path";
import { createHash,randomUUID } from "node:crypto";
import { readSource } from "../../city/source.ts";
import { apply, checkBatch,pathFor,serialize,type Change,type Snapshot } from "../../city/revision.ts";
import { parseRecord } from "../../city/schema.ts";
import { validateSource } from "./preflight.ts";
export { validateSource } from "./preflight.ts";
import type { CityRecord } from "../../city/records.ts";

type Entry={id:string;kind:CityRecord["kind"];before:string|null;after:string|null};
type Transaction={id:string;entries:Entry[]};
export class Stale extends Error{
  latest:Snapshot;
  constructor(latest:Snapshot){super("The source changed. Compare revisions before saving.");this.latest=latest}
}
function stat(path:string){
  const s=lstatSync(path,{throwIfNoEntry:false});
  if(s&&(s.isSymbolicLink()||s.isFile()&&s.nlink>1))throw new Error("Linked paths are not editable");
  return s;
}
function folder(path:string){
  if(!stat(path))mkdirSync(path);
  if(!stat(path)?.isDirectory())throw new Error("Expected directory");
  return path;
}
function original(path:string){
  const s=stat(path);
  if(!s)return null;
  if(!s.isFile()||s.size>32768)throw new Error("Expected a small regular file");
  return readFileSync(path,"utf8");
}
function replace(path:string,value:string|null){
  if(value===null){if(stat(path))unlinkSync(path);return}
  const tmp=join(dirname(path),".port-"+randomUUID()+".part");
  const fd=openSync(tmp,"wx",0o600);
  try{
    try{writeFileSync(fd,value);fsyncSync(fd)}finally{closeSync(fd)}
    stat(path);renameSync(tmp,path);
  }catch(error){if(existsSync(tmp))unlinkSync(tmp);throw error}
}
// This writer runs only in the dedicated local development process. All paths
// are rebuilt from approved addresses, even when replaying a recovery journal.
export class LocalSource {
  root:string;
  source:string;
  journal:string;
  constructor(root=process.cwd()){
    this.root=realpathSync(root);
    this.source=join(folder(join(this.root,"city")),"source");
    if(!stat(this.source)?.isDirectory())throw new Error("World source is missing");
    this.journal=join(folder(join(this.root,".port510")),"transaction.json");
  }
  file(entry:Pick<Change,"id"|"kind">){
    const file=resolve(this.root,pathFor(entry));
    if(!stat(this.source)?.isDirectory()||!stat(dirname(this.source))?.isDirectory()||
      dirname(dirname(file))!==this.source)throw new Error("Unsafe world path");
    stat(dirname(file));stat(file);
    return file;
  }
  inspect(){
    const records=readSource(this.source),hash=createHash("sha256");
    for(const r of records)hash.update(pathFor(r)+"\0"+original(this.file(r))+"\0");
    return {records,revision:hash.digest("hex")};
  }
  recover(){
    const s=stat(this.journal);
    if(!s)return false;
    if(s.size>7000000)throw new Error("Invalid recovery file");
    const tx:Transaction=JSON.parse(readFileSync(this.journal,"utf8"));
    if(!Array.isArray(tx.entries)||!tx.entries.length||tx.entries.length>64)throw new Error("Invalid recovery file");
    for(const entry of tx.entries){
      const current=original(this.file(entry));
      for(const value of [entry.before,entry.after]){
        if(value!==null&&(typeof value!=="string"||pathFor(parseRecord(JSON.parse(value)))!==pathFor(entry)))throw new Error("Mismatched recovery file");
      }
      if(current!==entry.before&&current!==entry.after)throw new Error("Manual change during recovery. Preserved both versions of "+entry.id);
    }
    for(const entry of tx.entries.toReversed()){
      const file=this.file(entry);
      if(original(file)!==entry.before){folder(dirname(file));replace(file,entry.before)}
    }
    unlinkSync(this.journal);return true;
  }
  prepare(revision:string,changes:Change[]){
    this.recover();
    const previous=this.inspect();
    if(previous.revision!==revision)throw new Stale(previous);
    const next=apply(previous.records,changes);
    validateSource(next);
    return next;
  }
  commit(revision:string,input:Change[],onWrite?:(n:number)=>void){
    const changes=checkBatch(input);
    this.prepare(revision,changes);
    const entries=changes.map(c=>({id:c.id,kind:c.kind,before:original(this.file(c)),after:c.after?serialize(c.after):null}));
    const check=this.inspect();
    if(check.revision!==revision)throw new Stale(check);
    const transaction:Transaction={id:randomUUID(),entries};
    replace(this.journal,JSON.stringify(transaction));
    try{
      for(const [i,entry] of entries.entries()){
        const dest=this.file(entry);
        folder(dirname(dest));
        if(original(dest)!==entry.before)throw new Error("The source changed while writing "+entry.id);
        replace(dest,entry.after);
        onWrite?.(i);
      }
      const result=this.inspect();
      unlinkSync(this.journal);
      return {...result,paths:entries.map(pathFor)};
    }catch(error){
      this.recover();
      throw error;
    }
  }
}
