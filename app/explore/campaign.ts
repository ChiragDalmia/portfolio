import type { Revision } from "./rules.ts";

type Disk=Pick<Storage,"setItem"|"getItem"|"removeItem">;
type Stamp={decisions:string;rules:Revision};
type Pair={before:string|null;tag:string|null;after:string;rules:Revision};
export type Campaign<T>={
  value:T;raw:string|null;rules:Revision;choose:boolean;
  invalid:boolean;unavailable:boolean;conflict:boolean;previous?:string;previousTag?:string|null;
};
const version=(value:unknown):value is Revision=>value==="original"||value==="traffic";
export const pitKey="pit-wall:1",gpKey="grand-prix:1";
export const tag=(key:string)=>key+":revision";
const journal=(key:string)=>key+":journal";
const previous=(key:string)=>key+":previous";
export const stamp=(raw:string,rules:Revision)=>JSON.stringify({decisions:raw,rules} satisfies Stamp);
export function tagged(text:string|null,raw:string|null):Revision|undefined{
  if(!text||raw===null)return;
  try{
    const v:Stamp=JSON.parse(text);
    if(v.decisions===raw&&version(v.rules))return v.rules;
  }catch{}
}
function parse<T>(text:string|null,valid:(v:T)=>boolean):T|undefined{
  if(text===null||text.length>64000)return;
  try{const data:T=JSON.parse(text);if(valid(data))return data}catch{}
}
export function empty<T>(value:T):Campaign<T>{
  return {value,raw:null,rules:"traffic",choose:false,invalid:false,unavailable:false,conflict:false};
}
export function read<T>(disk:Disk,key:string,initial:T,valid:(v:T)=>boolean):Campaign<T>{
  const state=empty(initial);
  try{
    const raw=state.raw=disk.getItem(key);
    const stored=disk.getItem(previous(key));
    if(stored)try{
      const old:Pair=JSON.parse(stored);
      if(old.before!==null&&parse(old.before,valid)){state.previous=old.before;state.previousTag=old.tag}
    }catch{}
    let tagText=disk.getItem(tag(key));
    if(key===pitKey){
      // The calls and revision use two keys to preserve the exact public
      // payload. A pending write identifies either side of the transaction.
      const pending=disk.getItem(journal(key));
      if(pending){
        const j:Pair=JSON.parse(pending);
        if(!version(j.rules)||!parse(j.after,valid)){state.conflict=true;return state}
        if(raw===j.after&&(!tagText||tagText===j.tag||tagText===stamp(j.after,j.rules))){
          tagText=stamp(j.after,j.rules);
          try{disk.setItem(tag(key),tagText);disk.removeItem(journal(key))}catch{state.unavailable=true}
        }else if(raw===j.before&&tagText===j.tag){
          try{disk.removeItem(journal(key))}catch{state.unavailable=true}
        }else state.conflict=true;
      }
    }
    if(raw===null)return state;
    const value=parse(raw,valid);
    if(!value){state.invalid=true;return state}
    state.value=value;
    if(key===pitKey){
      const revision=tagged(tagText,raw);
      if(revision)state.rules=revision;
      else if(tagText!==null||raw!=="[[]]"){
        state.rules="original";state.choose=true;
      }
    }
  }catch(e){if(e instanceof SyntaxError)state.conflict=true;else state.unavailable=true}
  return state;
}
export function write<T>(disk:Disk,key:string,state:Campaign<T>,next:T,valid:(v:T)=>boolean,rules=state.rules,confirm=false):Campaign<T>{
  if(!valid(next)||!version(rules))throw new Error("Invalid campaign");
  const after=JSON.stringify(next);
  if(!parse(after,valid))throw new Error("Invalid saved campaign");
  if(state.conflict||!confirm&&(state.invalid||state.choose))return state;
  const changed={...empty(next),raw:after,rules,previous:state.previous,previousTag:state.previousTag};
  if(state.unavailable)return {...changed,unavailable:true};
  try{
    const before=disk.getItem(key),prior=disk.getItem(tag(key));
    const oldRules=tagged(prior,before);
    if(before!==state.raw||key===pitKey&&
      (disk.getItem(journal(key))!==null||oldRules&&oldRules!==state.rules||state.choose&&oldRules))return {...state,conflict:true};
    const pair:Pair={before,after,tag:prior,rules};
    if(before!==null){
      if(!disk.getItem(key+":original"))disk.setItem(key+":original",JSON.stringify({raw:before,tag:prior}));
      disk.setItem(previous(key),JSON.stringify(pair));
      if(parse(before,valid)){changed.previous=before;changed.previousTag=prior}
    }
    if(key===pitKey)disk.setItem(journal(key),JSON.stringify(pair));
    disk.setItem(key,after);
    if(key===pitKey){disk.setItem(tag(key),stamp(after,rules));disk.removeItem(journal(key))}
    if(disk.getItem(key)!==after)return {...state,conflict:true};
    return changed;
  }catch{return {...changed,unavailable:true}}
}
