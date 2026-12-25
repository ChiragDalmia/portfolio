import {randomBytes} from "node:crypto";
import {spawn} from "node:child_process";
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {once} from "node:events";
import {setTimeout as wait} from "node:timers/promises";
import assert from "node:assert/strict";
import {audit} from "../city/scripts.mjs";

const port=Number(process.env.PORT510_TEST_PORT??3521),base="http://127.0.0.1:"+port;
const env={...process.env,NODE_ENV:"production",AUTH_SECRET:randomBytes(32).toString("hex"),AUTH_URL:base,AUTH_TRUST_HOST:"true",
 AUTH_GITHUB_ID:"",AUTH_GITHUB_SECRET:"",PORT510_SQL_FIXTURE:"memory",
 POSTGRES_URL:"postgresql://pilot:pilot@demo.test.invalid/port",NEXT_TELEMETRY_DISABLED:"1"};
const server=spawn(process.execPath,["--import","./tools/qa/guestlog.mjs","node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],
 {env,windowsHide:true,stdio:["ignore","pipe","inherit"]});
let ready=false;
server.stdout.on("data",chunk=>{if(/ready|localhost|127\.0\.0\.1/i.test(chunk.toString()))ready=true});
try{
 for(let i=0;i<150&&!ready&&server.exitCode===null;i++)await wait(150);
 assert.ok(ready&&server.exitCode===null,"Could not start isolated Next server on "+port);
 for(const path of ["/explore","/guestlog"]){
   const page=await fetch(base+path);assert.equal(page.status,200);
   assert.match(await page.text(),path==="/explore"?/Play Port 510/:/Guestlog/i);
 }
 const results=await audit(base);
 mkdirSync(".port510",{recursive:true});writeFileSync(".port510/scripts.json",JSON.stringify(results,null,2));
 assert.deepEqual(results.filter(r=>!r.ok),[]);
 const {revision}=JSON.parse(readFileSync("public/port510/current.json"));
 const check=spawn(process.execPath,["tools/qa/verify-live.mjs",base,revision],{env,windowsHide:true,stdio:"inherit"});
 const [code]=await once(check,"exit");assert.equal(code,0);
}finally{
 if(server.exitCode===null&&server.signalCode===null){
   const closed=once(server,"exit");server.kill();await closed;
 }
}
