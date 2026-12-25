import test from "node:test";
import assert from "node:assert/strict";
import { check, clean, maxBytes } from "../lib/contact.ts";
import * as route from "../app/api/contact/route.ts";

const good={name:"Ada Vance",email:"ada@example.com",message:"Let us make a short film.",extra:"",ms:9000,id:"abc"};
let n=0;
// Each call comes from its own address unless a test says otherwise, so the limit stays out of the way.
const call=(body=good,{headers={},raw}={})=>route.POST(new Request("https://site.test/api/contact",{method:"POST",
  headers:{"content-type":"application/json",origin:"https://site.test","sec-fetch-site":"same-origin","x-forwarded-for":"10.0.0."+n++,...headers},
  body:raw??JSON.stringify(body)}));
function setup(t,...answers){
  process.env.RESEND_API_KEY="test-key";process.env.CONTACT_TO="inbox@example.com";delete process.env.CONTACT_FROM;
  const calls=[],logs=[];t.mock.method(console,"error",(...a)=>logs.push(a.join(" ")));
  t.mock.method(globalThis,"fetch",async(url,init)=>{calls.push({url,...init});const a=answers.length>1?answers.shift():answers[0]??200;
    if(a==="timeout")throw new DOMException("timed out","TimeoutError");if(a==="down")throw new TypeError("fetch failed");return new Response("{}",{status:a})});
  return {calls,logs};
}

test("validation trims, bounds and explains every field",()=>{
  assert.equal(check(good).ok,true);
  for(const [field,value,ok] of [["name","",false],["name","   ",false],["name","A",true],["name","a".repeat(80),true],["name","a".repeat(81),false],["name",7,false],
    ["email","",false],["email","ada",false],["email","ada@host",false],["email","a b@example.com",false],["email","a@b.co",true],["email","a@b..com",false],
    ["email","a,b@example.com",false],["email","<a@example.com>",false],["email","a@exämple.de",true],["email","a".repeat(64)+"@"+"b".repeat(186)+".com",false],
    ["message","123456789",false],["message","  123456789   ",false],["message","1234567890",true],["message","x".repeat(4000),true],["message","x".repeat(4001),false]])
    assert.equal(check({...good,[field]:value}).ok,ok,field+" "+String(value).slice(0,30));
  assert.equal(check({}).errors.email,"Enter your email so Chirag can reply.");
});

test("control characters go, message line breaks stay",()=>{
  assert.equal(clean(" a\u0000b\u202ec\r\nd "),"abc d");
  assert.equal(clean("one\r\ntwo\u0007",true),"one\ntwo");
});

test("a good message is sent once, with the visitor as reply_to and plain text",async t=>{
  const {calls}=setup(t,200),res=await call();
  assert.equal(res.status,200);assert.deepEqual(await res.json(),{ok:true});assert.equal(calls.length,1);
  const sent=JSON.parse(calls[0].body);
  assert.equal(calls[0].url,"https://api.resend.com/emails");
  assert.equal(sent.from,"Port 510 <onboarding@resend.dev>");assert.deepEqual(sent.to,["inbox@example.com"]);
  assert.equal(sent.reply_to,"ada@example.com");assert.match(sent.text,/short film/);assert.equal(sent.html,undefined);
  assert.equal(calls[0].headers.Authorization,"Bearer test-key");
  await call();await call({...good,message:"A different message now."});
  const keys=calls.map(c=>c.headers["Idempotency-Key"]);
  assert.equal(keys[0],keys[1]);assert.notEqual(keys[0],keys[2]);
});

test("nothing typed can add a mail header",async t=>{
  const {calls}=setup(t,200);
  await call({...good,name:"Ada\r\nBcc: x@example.com"});
  assert.doesNotMatch(JSON.parse(calls[0].body).subject,/[\r\n]/);
  const res=await call({...good,email:"ada@example.com\r\nBcc: x@example.com"});
  assert.equal(res.status,422);assert.equal(calls.length,1);
});

test("the trap field gets a fake success and sends nothing",async t=>{
  const {calls}=setup(t,200),res=await call({...good,extra:"http://spam"});
  assert.equal(res.status,200);assert.equal(calls.length,0);
});

test("only same-origin JSON within the size cap is read",async t=>{
  const {calls}=setup(t,200);
  assert.equal((await call(good,{headers:{origin:"https://evil.test"}})).status,403);
  assert.equal((await call(good,{headers:{origin:""}})).status,403);
  assert.equal((await call(good,{headers:{"sec-fetch-site":"cross-site"}})).status,403);
  assert.equal((await call(good,{headers:{"content-type":"text/plain"}})).status,415);
  assert.equal((await call(good,{headers:{"content-type":"application/json; charset=utf-8"}})).status,200);
  assert.equal((await call({...good,message:"x".repeat(maxBytes)})).status,413);
  assert.equal((await call(good,{headers:{"content-length":String(maxBytes+1)}})).status,413);
  for(const raw of ["{","null","[]",'"hi"'])assert.equal((await call(good,{raw})).status,400,raw);
  assert.equal(calls.length,1);
  // Next answers every other method with 405 because nothing else is exported.
  assert.deepEqual(Object.keys(route).filter(k=>/^[A-Z]+$/.test(k)),["POST"]);
});

test("invalid fields come back by name",async t=>{
  setup(t,200);const res=await call({...good,name:""});
  assert.equal(res.status,422);assert.deepEqual(Object.keys((await res.json()).fields),["name"]);
});

test("without the key or the inbox the route says unavailable",async t=>{
  const {calls}=setup(t,200);
  for(const name of ["RESEND_API_KEY","CONTACT_TO"]){const old=process.env[name];delete process.env[name];
    const res=await call();assert.equal(res.status,503);assert.deepEqual(await res.json(),{error:"unavailable"});process.env[name]=old}
  assert.equal(calls.length,0);
});

test("a refusal is not retried and logs carry no message",async t=>{
  const {calls,logs}=setup(t,422),res=await call();
  assert.equal(res.status,502);assert.equal(calls.length,1);
  assert.doesNotMatch(logs.join(" "),/ada|short film|test-key/i);
});

test("one retry after a 500 or a network error, with the same key",async t=>{
  for(const first of [500,"down"]){
    const {calls}=setup(t,first,200);
    assert.equal((await call()).status,200);assert.equal(calls.length,2);
    assert.equal(calls[0].headers["Idempotency-Key"],calls[1].headers["Idempotency-Key"]);
    t.mock.restoreAll();
  }
  const {calls}=setup(t,500);
  assert.equal((await call()).status,502);assert.equal(calls.length,2);
});

test("each try gives up after ten seconds",async t=>{
  const limit=t.mock.method(AbortSignal,"timeout",()=>new AbortController().signal),{calls}=setup(t,"timeout");
  assert.equal((await call()).status,502);assert.equal(calls.length,2);
  assert.deepEqual(limit.mock.calls.map(c=>c.arguments[0]),[10000,10000]);
});

test("too fast and too often are held back",async t=>{
  const {calls}=setup(t,200);
  assert.equal((await call({...good,ms:100})).status,429);
  assert.equal((await call({...good,ms:undefined})).status,429);
  const same={headers:{"x-forwarded-for":"spoofed, 192.0.2.9"}};
  for(let i=0;i<5;i++)assert.equal((await call(good,same)).status,200);
  const res=await call(good,{headers:{"x-forwarded-for":"other, 192.0.2.9"}});
  assert.equal(res.status,429);assert.ok(Number(res.headers.get("retry-after"))>500);assert.equal(calls.length,5);
  assert.equal((await call()).status,200);
});
