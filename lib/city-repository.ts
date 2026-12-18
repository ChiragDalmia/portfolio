import {createHash,sign} from "node:crypto";
import {apply,checkBatch,diff,pathFor,serialize,type Change,type Snapshot} from "../city/revision.ts";
import {parseRecord} from "../city/schema.ts";
import type {CityRecord} from "../city/records.ts";
import {validateSource} from "../tools/city/preflight.ts";

export const repository="ChiragDalmia/portfolio";
export const draftBranch="port510/draft";
const branch="main",api="/repos/"+repository;
const isSha=(s:string)=>/^[0-9a-f]{40}$/.test(s);
export class DraftError extends Error {
  status:number;
  constructor(message:string,status=422){super(message);this.status=status}
}
export class StaleDraft extends DraftError{
  latest:Snapshot;
  constructor(latest:Snapshot){super("The source changed. Review the new draft.",409);this.latest=latest}
}
type Reference={object:{sha:string;type:string}};
type GitEntry={path:string;type:string;size?:number;mode:string;sha:string};
type Tree={sha:string;tree:GitEntry[];truncated:boolean};
type Commit={sha:string;tree:{sha:string}};
type Review={number:number;head:{sha:string}};
export type GitRequest=<T>(path:string,method?:"GET"|"POST"|"PATCH",data?:unknown)=>Promise<T>;
export type AppConfig={client:string;installation:string;key:string;preview?:string};
export function hostedApp(env:NodeJS.ProcessEnv):AppConfig|undefined{
  const client=env.PORT510_APP_CLIENT_ID,installation=env.PORT510_APP_INSTALLATION_ID,key=env.PORT510_APP_PRIVATE_KEY;
  if(env.PORT510_HOSTED_EDIT!=="1"||env.VERCEL_ENV!=="production"||!client||!installation||!key||!/^\d+$/.test(installation))return;
  const address=env.PORT510_PREVIEW_ORIGIN;
  const preview=address&&/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(address)?address+"/explore":undefined;
  return {client,installation,key:key.replaceAll("\\n","\n"),preview};
}

export function installationRequest(config:AppConfig,send:typeof fetch=fetch):GitRequest {
  let token:Promise<string>|undefined;
  const fetchJSON=async <T>(path:string,credential:string,method:string,body?:unknown):Promise<T>=>{
    const response=await send("https://api.github.com"+path,{
      method,body:body===undefined?undefined:JSON.stringify(body),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000),
      headers:{Accept:"application/vnd.github+json","Content-Type":"application/json","User-Agent":"Port510-City-Editor",
        "X-GitHub-Api-Version":"2026-03-10",Authorization:"Bearer "+credential},
    });
    if(!response.ok)throw new DraftError("GitHub could not complete this operation. Your local draft is safe.",response.status);
    return await response.json() as T;
  };
  async function issue(){
    const now=Math.floor(Date.now()/1000);
    const encode=(v:object)=>Buffer.from(JSON.stringify(v)).toString("base64url");
    const claims=encode({alg:"RS256",typ:"JWT"})+"."+encode({iat:now-60,exp:now+480,iss:config.client});
    const jwt=claims+"."+sign("RSA-SHA256",Buffer.from(claims),config.key).toString("base64url");
    const result=await fetchJSON<{token:string}>("/app/installations/"+config.installation+"/access_tokens",jwt,"POST",{
      repositories:["portfolio"],permissions:{contents:"write",pull_requests:"write"},
    });
    if(!result.token)throw new DraftError("The installation is unavailable.",503);
    return result.token;
  }
  return async <T>(path:string,method="GET",body?:unknown)=>{
    token??=issue();
    return fetchJSON<T>(api+path,await token,method,body);
  };
}
const blobHash=(raw:string)=>createHash("sha1").update("blob "+Buffer.byteLength(raw)+"\0"+raw).digest("hex");
const oid=(value:string)=>{
  if(!isSha(value))throw new DraftError("Invalid object in repository.");
  return value;
};
async function pooled<T,U>(list:T[],fn:(v:T)=>Promise<U>){
  const out=new Array<U>(list.length);
  let cursor=0;
  await Promise.all(Array.from({length:Math.min(5,list.length)},async()=>{
    while(cursor<list.length){const i=cursor++;out[i]=await fn(list[i])}
  }));
  return out;
}

// Base all changes on the exact reviewed tree. The route only supplies a
// session identity and validated record operations, never paths or Git refs.
export class CityRepository {
  git:GitRequest;
  known=new Map<string,CityRecord>();
  constructor(git:GitRequest,installed:CityRecord[]){
    this.git=git;
    for(const row of installed){
      const raw=serialize(row);
      this.known.set(blobHash(raw),row);
      this.known.set(blobHash(raw.replaceAll("\n","\r\n")),row);
      this.known.set(blobHash(JSON.stringify(row)+"\n"),row);
    }
  }
  private async head(ref:string){
    try{
      const value=await this.git<Reference>("/git/ref/heads/"+ref);
      if(value.object.type!=="commit")throw new DraftError("Unexpected source reference.");
      return oid(value.object.sha);
    }catch(e){if(ref===draftBranch&&e instanceof DraftError&&e.status===404)return;throw e}
  }
  private async source(sha:string){
    const commit=await this.git<Commit>("/git/commits/"+oid(sha));
    const hash=oid(commit.tree.sha);
    const tree=await this.git<Tree>("/git/trees/"+hash+"?recursive=1");
    if(tree.truncated||tree.sha!==hash||commit.sha!==sha)throw new DraftError("Incomplete source tree. No changes applied.");
    const files=tree.tree.filter(n=>n.type!=="tree"&&n.path.startsWith("city/source/"));
    if(files.length>2500||files.reduce((n,f)=>n+(f.size??32769),0)>3000000)throw new DraftError("Source tree exceeds the editor limits.");
    const records=await pooled(files,async file=>{
      if(file.mode!=="100644"||file.type!=="blob"||!file.size||file.size>32768||!/^city\/source\/[a-z]+\/[a-z][a-z0-9-]{0,51}\.json$/.test(file.path))
        throw new DraftError("Unexpected entry in city source.");
      let row=this.known.get(oid(file.sha));
      if(!row){
        const data=await this.git<{content:string;encoding:string}>("/git/blobs/"+file.sha);
        if(data.encoding!=="base64"||data.content.length>46000)throw new DraftError("Unsupported source encoding.");
        const raw=Buffer.from(data.content,"base64").toString("utf8");
        if(blobHash(raw)!==file.sha)throw new DraftError("Source checksum mismatch.");
        row=parseRecord(JSON.parse(raw));
      }
      if(pathFor(row)!==file.path)throw new DraftError("Record address does not match its file.");
      return row;
    });
    validateSource(records);
    return {records,tree:hash,revision:sha};
  }
  async current(){
    const [base,tip]=await Promise.all([this.head(branch),this.head(draftBranch)]);
    if(!base)throw new DraftError("Main branch unavailable.",503);
    let revision=tip??base;
    if(tip&&tip!==base){
      const comparison=await this.git<{status:string;files:{filename:string;previous_filename?:string}[]}>("/compare/"+base+"..."+tip);
      if(comparison.status==="behind")revision=base;
      else if(comparison.status!=="ahead"||!comparison.files?.length||comparison.files.length>=300||
        comparison.files.some(f=>![f.filename,f.previous_filename].every(p=>!p||p.startsWith("city/source/"))))
        throw new DraftError("Draft history needs a repository review. Preserve your local draft and reconcile the branch.",409);
    }
    const state=await this.source(revision);
    return {...state,base,tip};
  }
  private async fresh(revision:string){
    const state=await this.current();
    if(revision!==state.revision)throw new StaleDraft({revision:state.revision,records:state.records});
    return state;
  }
  async save(revision:string,input:Change[],author:string){
    const changes=checkBatch(input),state=await this.fresh(revision);
    const records=apply(state.records,changes);
    if(!diff(state.records,records).length)throw new DraftError("There are no changes to save.");
    if(records.length>2500||Buffer.byteLength(JSON.stringify(records))>3000000)throw new DraftError("Draft exceeds editor limits.");
    validateSource(records);
    const tree=await pooled(changes,async c=>{
      const path=pathFor(c);
      const data=c.after?serialize(c.after):null;
      const blob=data?await this.git<{sha:string}>("/git/blobs","POST",{content:data,encoding:"utf-8"}):null;
      if(data&&blob?.sha!==blobHash(data))throw new DraftError("GitHub did not confirm the saved content.");
      return {path,type:"blob",mode:"100644",sha:blob?.sha??null};
    });
    const next=await this.git<{sha:string}>("/git/trees","POST",{base_tree:state.tree,tree});
    const commit=await this.git<Commit>("/git/commits","POST",{
      message:"Update "+changes.length+" Port 510 record(s) · owner "+author,parents:[revision],tree:oid(next.sha),
    });
    const sha=oid(commit.sha);
    try{
      if(state.tip)await this.git("/git/refs/heads/"+draftBranch,"PATCH",{sha,force:false});
      else await this.git("/git/refs","POST",{ref:"refs/heads/"+draftBranch,sha});
    }catch(e){
      if(e instanceof DraftError&&[409,422].includes(e.status))await this.fresh(revision);
      throw e;
    }
    return {revision:sha,records,paths:tree.map(f=>f.path)};
  }
  async publish(revision:string){
    const state=await this.fresh(revision);
    if(state.tip!==revision||state.base===revision)throw new DraftError("Save a change on the draft first.");
    const lookup=()=>this.git<Review[]>("/pulls?state=open&base="+branch+"&head="+encodeURIComponent("ChiragDalmia:"+draftBranch));
    const verify=(pr:Review)=>{
      if(pr.head.sha!==revision||!Number.isSafeInteger(pr.number))throw new DraftError("The review has moved. Reopen the draft.",409);
      return {url:"https://github.com/"+repository+"/pull/"+pr.number};
    };
    const [existing]=await lookup();
    if(existing)return verify(existing);
    try{
      return verify(await this.git<Review>("/pulls","POST",{base:branch,head:draftBranch,title:"Review Port 510 city changes",
        body:"Review the changed city records and check the preview before merging. City checks validate each build and its budgets."}));
    }catch(e){
      if(e instanceof DraftError&&e.status===422){const [created]=await lookup();if(created)return verify(created)}
      throw e;
    }
  }
}
