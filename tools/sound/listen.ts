// Local listening page: old and new sound side by side. Loopback only.
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {createServer} from "node:http";
import {join,resolve} from "node:path";
import {build,type BuildOptions} from "esbuild";

const port=+(process.env.PORT??3610),before=process.env.BEFORE??"8bc5b2d",here=import.meta.dirname;
const script=async(options:BuildOptions)=>Buffer.from((await build({bundle:true,write:false,format:"esm",target:"es2022",define:{"process.env.NODE_ENV":'"production"'},...options})).outputFiles![0].contents);
const file="app/explore/_city/audio.ts";
const old=execFileSync("git",["show",before+":"+file],{encoding:"utf8"});
const [page,was,render,live]=await Promise.all([
  script({entryPoints:[join(here,"page","page.ts")],external:["/old.js"]}),
  script({stdin:{contents:old,resolveDir:resolve("app/explore/_city"),loader:"ts"}}),
  script({entryPoints:["app/explore/_sound/worker.ts"]}),
  script({entryPoints:["app/explore/_sound/live.ts"]}),
]);
const js="text/javascript; charset=utf-8";
const files:Record<string,[string,Buffer]>={
  "/":["text/html; charset=utf-8",readFileSync(join(here,"page","index.html"))],
  "/page.css":["text/css; charset=utf-8",readFileSync(join(here,"page","page.css"))],
  "/page.js":[js,page],"/old.js":[js,was],"/render.js":[js,render],"/live.js":[js,live],
};
createServer((req,res)=>{
  const found=files[(req.url??"/").split("?")[0]];
  res.writeHead(found?200:404,{"Content-Type":found?.[0]??"text/plain","Cache-Control":"no-store","X-Content-Type-Options":"nosniff",
    "Content-Security-Policy":"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; worker-src 'self'; media-src 'self'; object-src 'none'; frame-ancestors 'none'"});
  res.end(found?.[1]??"Not found");
}).listen(port,"127.0.0.1",()=>console.log("Listening page: http://127.0.0.1:"+port));
