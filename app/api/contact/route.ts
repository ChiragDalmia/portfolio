import { createHash, randomBytes, randomUUID } from "node:crypto";
import { check, maxBytes } from "../../../lib/contact.ts";

// Two tries of ten seconds each must fit.
export const maxDuration=30;

// Per instance, so approximate across instances: enough to stop one sender filling an inbox, with no new service.
const span=10*60_000,most=5,quickest=2500,salt=randomBytes(16),seen=new Map<string,number[]>();
// Seconds to wait, or 0. Only the platform's own entry (the last) in x-forwarded-for can be trusted.
function wait(request:Request){
  const from=request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim()||request.headers.get("x-real-ip")||"unknown";
  const key=createHash("sha256").update(salt).update(from).digest("base64"),now=Date.now();
  const times=(seen.get(key)??[]).filter(t=>now-t<span);
  if(times.length>=most)return Math.ceil((times[0]+span-now)/1000);
  if(seen.size>500){for(const [k,v] of seen)if(now-v[v.length-1]>=span)seen.delete(k);if(seen.size>500)seen.delete(seen.keys().next().value!)}
  seen.set(key,[...times,now]);return 0;
}
const reply=(status:number,body:object,headers?:HeadersInit)=>Response.json(body,{status,headers:{"Cache-Control":"no-store",...headers}});

function ours(request:Request){
  const site=request.headers.get("sec-fetch-site"),origin=request.headers.get("origin");
  if(site&&site!=="same-origin"||!origin)return false;
  try{return new URL(origin).host===(request.headers.get("host")??new URL(request.url).host)}catch{return false}
}
// Stops reading at the cap, whatever Content-Length claims.
async function read(request:Request){
  if(Number(request.headers.get("content-length"))>maxBytes)return;
  const parts:Uint8Array[]=[];let size=0;
  const reader=request.body?.getReader();
  while(reader){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>maxBytes){void reader.cancel();return}parts.push(value)}
  return Buffer.concat(parts).toString("utf8");
}
// One more try when the fault may pass. The same key both times, so it cannot arrive twice.
async function send(key:string,apiKey:string,body:string){
  for(let attempt=0;attempt<2;attempt++){
    try{
      const res=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json","Idempotency-Key":key},body,signal:AbortSignal.timeout(10_000)});
      if(res.ok)return true;
      // Status only: the reply body can quote the visitor's address.
      console.error("contact: mail service status",res.status);
      if(res.status<500)return false;
    }catch(error){console.error("contact: mail service unreachable",error instanceof Error?error.name:"")}
  }
  return false;
}

export async function POST(request:Request){
  if(request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")return reply(415,{error:"type"});
  if(!ours(request))return reply(403,{error:"origin"});
  let input:Record<string,unknown>;
  try{
    const text=await read(request);if(text===undefined)return reply(413,{error:"size"});
    const parsed:unknown=JSON.parse(text);if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw new Error();
    input=parsed as Record<string,unknown>;
  }catch{return reply(400,{error:"body"})}
  // A filled trap field means a robot: tell it that it worked.
  if(input.extra)return reply(200,{ok:true});
  const {ok,values,errors}=check(input);
  if(!ok)return reply(422,{error:"invalid",fields:errors});
  const {RESEND_API_KEY:apiKey,CONTACT_TO:to,CONTACT_FROM:from}=process.env;
  if(!apiKey||!to)return reply(503,{error:"unavailable"});
  if(!(typeof input.ms==="number"&&input.ms>=quickest))return reply(429,{error:"slow"},{"Retry-After":"3"});
  const held=wait(request);if(held)return reply(429,{error:"slow"},{"Retry-After":String(held)});
  const body=JSON.stringify({from:from||"Port 510 <onboarding@resend.dev>",to:[to],reply_to:values.email,subject:"Port 510: "+values.name,text:`${values.message}\n\nFrom ${values.name} <${values.email}>`});
  // The form's id plus the words: a resend of the same message is one email, an edited one is a new email.
  const id=typeof input.id==="string"&&input.id?input.id.slice(0,64):randomUUID();
  const sent=await send("contact-"+createHash("sha256").update(id).update(body).digest("hex"),apiKey,body);
  return sent?reply(200,{ok:true}):reply(502,{error:"failed"});
}
