// No application route imports this file. Only the local editor command binds
// this writer, on loopback, separately from next dev and next start.
import { createServer,type IncomingMessage,type ServerResponse } from "node:http";
import { randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";
import { LocalSource,Stale } from "./local.ts";
import { bundle } from "./legacy.ts";
import { checkBatch } from "../../city/revision.ts";

const secret=()=>randomBytes(32).toString("hex");
const sessions=new Map<string,{token:string;expires:number}>();
const cookie="port510edit";
export function localRequest(req:IncomingMessage,port:number){
  const host=req.headers.host;
  return req.method==="POST"&&req.socket.remoteAddress==="127.0.0.1"&&
    (host==="127.0.0.1:"+port||host==="localhost:"+port)&&req.headers.origin==="http://"+host&&
    req.headers["x-port510"]==="editor"&&req.headers["content-type"]==="application/json"&&
    !req.headers.forwarded&&!Object.keys(req.headers).some(k=>k.startsWith("x-forwarded-"))&&
    (!req.headers["sec-fetch-site"]||req.headers["sec-fetch-site"]==="same-origin");
}
export function writer(source:LocalSource,port:number,recompile=true){
  let writing=false;
  return async(req:IncomingMessage,res:ServerResponse)=>{
    const send=(code:number,value:object)=>{
      res.writeHead(code,{"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
      res.end(JSON.stringify(value));
    };
    if(!localRequest(req,port))return send(403,{error:"Use the local editor from the loopback development site."});
    try{
      const parts:Buffer[]=[];let bytes=0;
      for await(const chunk of req){
        bytes+=chunk.length;
        if(bytes>256*1024)return send(413,{error:"Save a smaller batch."});
        parts.push(chunk);
      }
      const data=JSON.parse(Buffer.concat(parts).toString("utf8"));
      const current=Date.now();
      for(const [key,s] of sessions)if(s.expires<current)sessions.delete(key);
      let sid=req.headers.cookie?.split(/;\s*/).find(v=>v.startsWith(cookie+"="))?.slice(cookie.length+1)??"";
      let session=sessions.get(sid);
      if(data?.op==="open"){
        if(!session){
          if(sessions.size>=64)return send(429,{error:"Too many editor sessions."});
          sid=secret();session={token:secret(),expires:current+3600000};sessions.set(sid,session);
          res.setHeader("Set-Cookie",cookie+"="+sid+"; HttpOnly; SameSite=Strict; Path=/api/city; Max-Age=3600");
        }
        return send(200,{mode:"local",token:session.token,...source.inspect()});
      }
      if(!session||data?.token!==session.token)return send(403,{error:"Reopen the editor to start a fresh session."});
      if(data.op!=="save"||typeof data.revision!=="string")return send(400,{error:"Unknown operation."});
      if(writing)return send(409,{error:"A save is already running. Your draft is safe."});
      writing=true;
      try{
        const changes=checkBatch(data.changes);
        const records=source.prepare(data.revision,changes);
        // Exercise all kit, reachability and budget checks before replacing
        // source files. Keep the current manifest live until publication.
        if(recompile)await bundle({records,emit:false,silent:true});
        const next=source.commit(data.revision,changes);
        if(recompile)await bundle({records:next.records});
        console.info("Port 510 local save",next.revision,next.paths);
        return send(200,{...next,mode:"local",token:session.token});
      }finally{writing=false}
    }catch(e){
      if(e instanceof Stale)return send(409,{error:e.message,latest:e.latest});
      return send(422,{error:e instanceof Error?e.message:"Source update failed."});
    }
  };
}
async function serve(){
  if(!process.argv.includes("--loopback")||process.env.NODE_ENV==="production"||process.env.VERCEL)throw new Error("Use pnpm city:edit on your local checkout.");
  const port=Number(process.env.PORT510_EDITOR_PORT??3511),hostname="127.0.0.1";
  if(!Number.isInteger(port)||port<1024||port>65535)throw new Error("Choose an unprivileged editor port.");
  process.env.PORT510_LOCAL_EDIT="1";
  const source=new LocalSource();
  if(source.recover())console.info("Restored the interrupted source transaction.");
  await bundle();
  const {default:next}=await import("next");
  const app=next({dev:true,hostname,port,dir:process.cwd()});
  const handle=app.getRequestHandler();
  const save=writer(source,port);
  await app.prepare();
  const server=createServer((req,res)=>{
    if(req.url==="/api/city"){void save(req,res);return}
    void handle(req,res);
  });
  server.requestTimeout=20000;
  server.listen(port,hostname,()=>console.info("Local Port 510 editor http://"+hostname+":"+port+"/explore"));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await serve();
