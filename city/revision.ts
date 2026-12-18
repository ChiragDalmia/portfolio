import { kinds,parseRecord } from "./schema.ts";
import type { CityRecord } from "./records.ts";
import { offset,rad } from "./spatial.ts";

export type Change={kind:CityRecord["kind"];id:string;after:CityRecord|null};
export type Snapshot={revision:string;records:CityRecord[]};
export type EditSession=Snapshot&{token:string;mode:"local"|"hosted";published?:string;preview?:string};
export type Conflict={id:string;key:string;old:unknown;mine:unknown;theirs:unknown};
export type Selection=Record<string,"mine"|"theirs">;
export const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export function diff(before:CityRecord[],after:CityRecord[]){
  const a=new Map(before.map(r=>[r.id,r])),b=new Map(after.map(r=>[r.id,r]));
  const changes:Change[]=[];
  for(const id of new Set([...a.keys(),...b.keys()])){
    const old=a.get(id),next=b.get(id);
    if(!same(old,next))changes.push({kind:(old??next)!.kind,id,after:next??null});
  }
  return changes;
}
export function pathFor(c:Pick<Change,"kind"|"id">){
  if(!c||!kinds.includes(c.kind)||typeof c.kind!=="string"||typeof c.id!=="string"||
    !/^[a-z][a-z0-9-]{0,51}$/.test(c.id)||/^(?:con|prn|aux|nul|com\d|lpt\d)$/.test(c.id))throw new Error("Unsupported record address");
  return "city/source/"+c.kind+"/"+c.id+".json";
}
export function checkBatch(input:unknown){
  if(!Array.isArray(input)||!input.length||input.length>64)throw new Error("Save between 1 and 64 records at a time.");
  const ids=new Set<string>();
  return input.map((c:Change)=>{
    pathFor(c);
    if(ids.has(c.id)||Object.keys(c).some(k=>!["kind","id","after"].includes(k)))throw new Error("Duplicate or invalid change");
    ids.add(c.id);
    if(c.after!==null){
      const row=parseRecord(c.after);
      if(row.kind!==c.kind||row.id!==c.id||new TextEncoder().encode(serialize(row)).length>32768)throw new Error("Invalid record identity or size");
    }
    return c;
  });
}
export const serialize=(row:CityRecord)=>JSON.stringify(row,null,2)+"\n";
export function apply(records:CityRecord[],changes:Change[]){
  const map=new Map(records.map(r=>[r.id,r]));
  for(const c of checkBatch(changes)){
    const prior=map.get(c.id);
    if(prior&&prior.kind!==c.kind||!prior&&!c.after)throw new Error("Unknown object or changed type "+c.id);
    if(c.after)map.set(c.id,c.after);
    else map.delete(c.id);
  }
  return Array.from(map.values());
}
export function combine(base:CityRecord[],local:CityRecord[],remote:CityRecord[],selection:Selection={}){
  const result=new Map(remote.map(r=>[r.id,r])),original=new Map(base.map(r=>[r.id,r]));
  const conflicts:Conflict[]=[];
  const resolve=(id:string,key:string,old:unknown,mine:unknown,theirs:unknown)=>{
    if(same(mine,old))return theirs;
    if(same(mine,theirs)||same(theirs,old))return mine;
    const decision=selection[id+"."+key];
    if(!decision)conflicts.push({id,key,old,mine,theirs});
    return decision==="theirs"?theirs:mine;
  };
  for(const change of diff(base,local)){
    const {id}=change,old=original.get(id),mine=change.after??undefined,theirs=result.get(id);
    if(!mine||!old||!theirs){
      const record=resolve(id,"record",old,mine,theirs) as CityRecord|undefined;
      if(record)result.set(id,record);else result.delete(id);
      continue;
    }
    const merged:Record<string,unknown>={};
    for(const key of new Set([...Object.keys(old),...Object.keys(mine),...Object.keys(theirs)])){
      const k=key as keyof CityRecord;
      const v=resolve(id,key,old[k],mine[k],theirs[k]);
      if(v!==undefined)merged[k]=v;
    }
    result.set(id,parseRecord(merged));
  }
  return {records:Array.from(result.values()),conflicts};
}
export function owned(records:CityRecord[],ids:Iterable<string>){
  const all=new Set(ids);
  let last=-1;
  while(last!==all.size){
    last=all.size;for(const r of records)if(r.parent&&all.has(r.parent))all.add(r.id);
  }
  return all;
}
export function depends(r:CityRecord,ids:Set<string>){
  return !!(r.prerequisite&&ids.has(r.prerequisite)||r.stops?.some(s=>ids.has(s))||r.steps?.some(s=>s.target&&ids.has(s.target)));
}
export function remove(records:CityRecord[],ids:Iterable<string>,replacement?:string){
  let deleted=owned(records,ids);
  if(replacement&&(deleted.has(replacement)||!records.some(r=>r.id===replacement)))throw new Error("Select a remaining address.");
  if(!replacement){
    let old=-1;
    while(deleted.size!==old){
      old=deleted.size;
      for(const r of records)if(depends(r,deleted))deleted.add(r.id);
      deleted=owned(records,deleted);
    }
  }
  const change=(key:string)=>deleted.has(key)?replacement!:key;
  return records.filter(r=>!deleted.has(r.id)).map(r=>{
    if(!depends(r,deleted))return r;
    const next={...r};
    if(r.prerequisite)next.prerequisite=change(r.prerequisite);
    if(r.stops)next.stops=r.stops.map(change);
    if(r.steps)next.steps=r.steps.map(s=>s.target?{...s,target:change(s.target)}:s);
    return next;
  });
}
export function translate(r:CityRecord,dx:number,dz:number,yaw=0){
  const round=(n:number)=>Math.round(n*100)/100;
  const next={...r,x:round(r.x+dx),z:round(r.z+dz)};
  if(yaw)next.yaw=(((r.yaw??0)+yaw)%360+360)%360;
  for(const key of ["points","boundary"] as const)if(r[key])next[key]=r[key].map(([x,z,...tail])=>{
    const point=offset(next,yaw*rad,x-r.x,z-r.z);return [round(point.x),round(point.z),...tail];
  });
  return next;
}
