import {createHmac, randomBytes, timingSafeEqual} from "node:crypto";
import {checkBatch} from "../city/revision.ts";
import {readSource} from "../city/source.ts";
import {siteConfig} from "./config.ts";
import {CityRepository, DraftError, StaleDraft, hostedApp, installationRequest, type AppConfig} from "./city-repository.ts";

const origin = new URL(siteConfig.site.url);
const cookie = "__Host-port510";
const limit = 256 * 1024;
const minute = 60_000;
const ttl = 60 * minute;
const forbidden = () => new DraftError("Reopen the editor with an authorised GitHub session.",403);

function reply(body:object,status=200,nonce?:string){
  const headers = new Headers({
    "Cache-Control":"private, no-store", "X-Robots-Tag":"noindex", "Vary":"Cookie, Origin",
  });
  if(nonce)headers.set("Set-Cookie",cookie+"="+nonce+"; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age="+ttl/1000);
  if(status===429)headers.set("Retry-After","60");
  return Response.json(body,{headers,status});
}
async function readRequest(req:Request){
  if(!req.body)throw new DraftError("Missing request.",400);
  const reader=req.body.getReader();
  const parts:Uint8Array[]=[];
  let size=0;
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    size+=value.byteLength;
    if(size>limit){
      await reader.cancel();
      throw new DraftError("Split this save into smaller changes.",413);
    }
    parts.push(value);
  }
  try{
    const data=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(parts)));
    const fields = data.op==="open"?["op"]:data.op==="save"?["op","revision","token","changes"]:
      data.op==="publish"?["op","revision","token"]:[];
    if(fields.length&&Object.keys(data).length===fields.length&&fields.every(k=>Object.hasOwn(data,k)))return data;
  }catch{}
  throw new DraftError("Invalid editor request.",400);
}
function csrf(req:Request,author:string,secret:string,op:string,input:unknown){
  const raw=req.headers.get("cookie")?.split(/;\s*/).find(s=>s.startsWith(cookie+"="))?.slice(cookie.length+1);
  const now=Date.now();
  const nonce=raw&&/^\d{13}-[\w-]{43}$/.test(raw)&&Number(raw.slice(0,13))<=now&&Number(raw.slice(0,13))>now-ttl
    ?raw:undefined;
  if(!nonce&&op!=="open")throw forbidden();
  const key=nonce??now+"-"+randomBytes(32).toString("base64url");
  const token=createHmac("sha256",secret).update("port510:"+author+":"+key).digest("base64url");
  if(op!=="open"&&(typeof input!=="string"||Buffer.byteLength(input)!==token.length||
    !timingSafeEqual(Buffer.from(input),Buffer.from(token))))throw forbidden();
  return {token,set:nonce?undefined:key};
}

type Owner=()=>Promise<string|undefined>;
const connection=(config:AppConfig)=>new CityRepository(installationRequest(config),readSource());
type Audit={author:string;op:string;revision:string;status:number};
export function editorEndpoint(owner:Owner,env=process.env,connect=connection,
  audit=(event:Audit)=>console.info("port510/editor",event)){
  const usage=new Map<string,number[]>();
  return async function post(req:Request){
    const config=hostedApp(env);
    const secret=env.AUTH_SECRET;
    const ids=env.PORT510_OWNER_IDS?.split(",").map(id=>id.trim()).filter(id=>/^[1-9]\d{0,19}$/.test(id));
    if(!config||!secret||!ids?.length)return reply({error:"Unavailable."},404);
    const h=req.headers;
    let author="",op="access",revision="",status=500;
    try{
      if(req.method!=="POST"||h.get("host")!==origin.host||h.get("origin")!==origin.origin||
        h.get("x-port510")!=="editor"||h.get("content-type")?.split(";")[0].trim()!=="application/json"||
        h.has("content-encoding")||h.has("sec-fetch-site")&&h.get("sec-fetch-site")!=="same-origin"||
        h.has("x-forwarded-host")&&h.get("x-forwarded-host")!==origin.host||
        h.has("x-forwarded-proto")&&h.get("x-forwarded-proto")!=="https")throw forbidden();
      author=await owner()??"";
      if(!ids.includes(author))throw forbidden();
      const now=Date.now(),recent=(usage.get(author)??[]).filter(t=>now-t<minute);
      if(recent.length>=30)throw new DraftError("Too many editor requests. Retry in one minute.",429);
      usage.set(author,[...recent,now]);
      const data=await readRequest(req);
      op=data.op;
      const {token,set}=csrf(req,author,secret,op,data.token);
      if(op!=="open"){
        if(typeof data.revision!=="string"||!/^[a-f0-9]{40}$/.test(data.revision))throw new DraftError("Invalid base revision.",400);
        revision=data.revision;
      }
      if(op==="save"){
        try{checkBatch(data.changes)}catch{throw new DraftError("Invalid record update. Check the selected records.")}
      }
      const repo=connect(config);
      if(op==="publish"){
        const pr=await repo.publish(revision);
        status=200;
        return reply(pr);
      }
      const result=op==="open"?await repo.current():await repo.save(revision,data.changes,author);
      revision=result.revision;
      status=200;
      return reply({revision,records:result.records,mode:"hosted",token,preview:config.preview,
        paths:"paths" in result?result.paths:undefined},status,set);
    }catch(e){
      status=e instanceof DraftError?e.status:503;
      return reply({error:e instanceof DraftError?e.message:"Unable to verify the source. Your local draft is safe.",
        latest:e instanceof StaleDraft?e.latest:undefined},status);
    }finally{
      if(author&&ids.includes(author))audit({op,author,revision,status});
    }
  };
}
