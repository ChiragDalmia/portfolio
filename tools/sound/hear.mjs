import {createServer} from "node:http";
import {mkdirSync,writeFileSync} from "node:fs";
import {chromium} from "@playwright/test";
import {build} from "esbuild";
import {bundle} from "../city/build.ts";
import {bands} from "./analyse.ts";

// Renders scenes from the game to WAV files and measures them: node tools/sound/hear.mjs <folder> [scene...]
const [folder,...only]=process.argv.slice(2),seconds=25,rate=48000;if(!folder)throw new Error("Say which folder the recordings go in");
mkdirSync(folder,{recursive:true});setTimeout(()=>{console.error("Gave up");process.exit(1)},600000).unref();
const {manifest,files}=await bundle(),script=(await build({entryPoints:["tools/sound/scenes.ts"],bundle:true,write:false,format:"iife",target:"es2022",logLevel:"error"})).outputFiles[0].text;
const server=createServer((q,r)=>{
  const {pathname}=new URL(q.url,"http://x"),name=pathname.split("/").pop();
  if(q.method==="POST"){const parts=[];q.on("data",d=>parts.push(d)).on("end",()=>{takes.set(name,Buffer.concat(parts));r.end()});return}
  const body=pathname==="/"?"<!doctype html><script src=/scenes.js></script>":name==="scenes.js"?script:name==="current.json"?JSON.stringify(manifest):files.get(name);
  r.writeHead(body?200:404,{"content-type":name.endsWith(".js")?"text/javascript":name.endsWith(".json")?"application/json":pathname==="/"?"text/html":"audio/mpeg"}).end(body);
}).listen(0,"127.0.0.1"),takes=new Map();await new Promise(r=>server.once("listening",r));
// Loudness the way broadcasters count it (ITU-R BS.1770): two filters, then gates that leave the silences out.
function lufs(sides){
  const shelf=[1.53512485958697,-2.69169618940638,1.19839281085285,-1.69065929318241,.73248077421585],pass=[1,-2,1,-1.99004745483398,.99007225036621],block=.4*rate,hop=block/4,power=new Float64Array(Math.max(1,Math.floor((sides[0].length-block)/hop)+1));
  for(const x of sides){let y=x;for(const [b0,b1,b2,a1,a2] of [shelf,pass]){let x1=0,x2=0,y1=0,y2=0;y=Float64Array.from(y,v=>{const w=b0*v+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=v;y2=y1;y1=w;return w})}for(let k=0;k<power.length;k++){let s=0;for(let i=k*hop;i<k*hop+block;i++)s+=y[i]*y[i];power[k]+=s/block}}
  const db=p=>-.691+10*Math.log10(p+1e-12),mean=l=>l.reduce((a,b)=>a+b,0)/(l.length||1),loud=[...power].filter(p=>db(p)>-70),gate=db(mean(loud))-10;return {all:db(mean(loud.filter(p=>db(p)>gate))),most:db(Math.max(...power)),least:db(Math.min(...power)),each:Array.from({length:Math.floor(power.length/10)},(_,i)=>db(mean([...power.slice(i*10,i*10+10)])).toFixed(0))};
}
// A click is one step far bigger than anything within ten milliseconds of it.
function clicks(x){const at=[];let calm=0;for(let i=2;i<x.length;i++){const d=Math.abs(x[i]-2*x[i-1]+x[i-2]);if(d>.12&&d>calm*14)at.push(+(i/rate).toFixed(3));calm+=(d-calm)*.004}return at.filter((t,i)=>!i||t-at[i-1]>.02)}
function wav(sides){const n=sides[0].length,b=Buffer.alloc(44+n*4);b.write("RIFF",0);b.writeUInt32LE(36+n*4,4);b.write("WAVEfmt ",8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write("data",36);b.writeUInt32LE(n*4,40);for(let i=0;i<n;i++)for(let c=0;c<2;c++)b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,sides[c][i]))*32767),44+i*4+c*2);return b}
const browser=await chromium.launch({channel:"chrome"}),page=await browser.newPage();page.on("pageerror",e=>console.error("page:",e.message));await page.goto("http://127.0.0.1:"+server.address().port+"/");
for(const name of await page.evaluate(()=>window.scenes)){
  if(only.length&&!only.includes(name))continue;
  const {log,...facts}=await page.evaluate(async([name,seconds])=>{const {sides,...rest}=await window.render(name,seconds);for(const [i,s] of sides.entries())await fetch("/"+name+i,{method:"POST",body:s});return rest},[name,seconds]);
  const sides=[0,1].map(i=>{const b=takes.get(name+i);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))}),l=lufs(sides),peak=20*Math.log10(Math.max(...sides.map(s=>s.reduce((m,v)=>Math.max(m,Math.abs(v)),0)))),centres=[63,125,250,500,1000,2000,4000,8000],tone=bands(sides[0],rate,centres,1),loudest=Math.max(...tone);
  writeFileSync(folder+"/"+name+".wav",wav(sides));
  console.log(name.padEnd(7),"loudness",l.all.toFixed(1),"LUFS, from",l.least.toFixed(1),"to",l.most.toFixed(1),"| peak",peak.toFixed(1),"dB | clicks",JSON.stringify(clicks(sides[0]).slice(0,8)),"| took",facts.took.toFixed(1)+"s, held",facts.memory+"MB, ended at",facts.end.join());
  console.log("        tone",centres.map((f,i)=>f+":"+(tone[i]-loudest).toFixed(0)).join(" "));console.log("        by the second",l.each.join(" "));console.log("       ",log.slice(0,24).join(", "));
}
await Promise.race([browser.close(),new Promise(r=>setTimeout(r,2500))]);server.close();process.exit(0);
