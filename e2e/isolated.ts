import {cp,mkdir,mkdtemp,realpath,rm,readdir} from "node:fs/promises";
import {resolve,dirname,basename} from "node:path";
import {spawn} from "node:child_process";
import {randomBytes} from "node:crypto";
import {createServer} from "node:net";
import {once} from "node:events";
import {encode} from "next-auth/jwt";
import type {BrowserContext} from "@playwright/test";

export async function isolated(env:Record<string,string>={},preload="./tools/qa/guestlog.mjs"){
  const listener=createServer();
  listener.listen(0,"127.0.0.1");
  await once(listener,"listening");
  const port=(listener.address() as {port:number}).port;
  listener.close();await once(listener,"close");
  const secret=randomBytes(32).toString("hex");
  const base="http://127.0.0.1:"+port;
  // Next's persistent tag cache belongs to a particular SQL fixture, too.
  // Copy the compiled output alone into a private server root per run.
  await mkdir(".port510",{recursive:true});
  const parent=await realpath(".port510");
  if(dirname(parent)!==await realpath("."))throw Error("Unexpected test directory");
  const root=await mkdtemp(resolve(parent,"social-"));
  const cleanup=async()=>{
    const absolute=await realpath(root);
    if(absolute!==root||dirname(absolute)!==parent||!/^social-[a-zA-Z0-9]{6}$/.test(basename(absolute)))throw Error("Wrong fixture root");
    await rm(absolute,{recursive:true,force:true,maxRetries:4});
  };
  try{
    const files=(await readdir(".next",{withFileTypes:true})).filter(f=>f.isFile()||["server","static"].includes(f.name)).map(f=>".next/"+f.name);
    await mkdir(resolve(root,".next"));
    for(const file of ["next.config.mjs","package.json","public",...files])await cp(file,resolve(root,file),{recursive:true});
  }catch(e){await cleanup();throw e}
  const child=spawn(process.execPath,["--import",preload,"node_modules/next/dist/bin/next","start",root,"-H","127.0.0.1","-p",String(port)],{
    env:{...process.env,NODE_ENV:"production",NEXT_TELEMETRY_DISABLED:"1",AUTH_SECRET:secret,AUTH_URL:base,AUTH_TRUST_HOST:"true",
      AUTH_GITHUB_ID:"",AUTH_GITHUB_SECRET:"",PORT510_SQL_FIXTURE:"memory",POSTGRES_URL:"postgresql://pilot:pilot@demo.test.invalid/port",...env},
    windowsHide:true,stdio:["ignore","pipe","pipe"],
  });
  const stop=async()=>{
    if(child.exitCode===null&&child.signalCode===null){
      const exit=once(child,"exit");child.kill();await exit;
    }
    await cleanup();
  };
  let log="";
  child.stderr.on("data",m=>{log+=m});
  child.stdout.on("data",m=>{log+=m});
  const end=Date.now()+20000;
  try{
    for(;;){
      if(Date.now()>end||child.exitCode!==null)throw new Error("Fixture did not start. "+log.slice(-1700));
      if(await fetch(base+"/explore").then(r=>r.ok).catch(()=>false))break;
      await new Promise(r=>setTimeout(r,150));
    }
  }catch(err){await stop();throw err}
  async function login(context:BrowserContext,username:string,githubId?:string){
    const name="authjs.session-token";
    const value=await encode({secret,salt:name,token:{sub:"test-"+username,username,name:username,githubId},maxAge:600});
    await context.addCookies([{name,value,url:base,httpOnly:true,sameSite:"Lax"}]);
  }
  return {base,login,stop,logs:()=>log.slice(-16000)};
}
