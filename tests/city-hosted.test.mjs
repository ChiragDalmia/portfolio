import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync,verify} from "node:crypto";
import {editorEndpoint} from "../lib/city-editor.ts";
import {CityRepository,DraftError,installationRequest,draftBranch,repository} from "../lib/city-repository.ts";
import {diff,combine,pathFor,serialize} from "../city/revision.ts";
import {records} from "./city-fixture.mjs";
import {bundle} from "../tools/city/legacy.ts";
import {siteConfig} from "../lib/config.ts";

const env={PORT510_HOSTED_EDIT:"1",VERCEL_ENV:"production",PORT510_OWNER_IDS:"51,52",AUTH_SECRET:"only-in-test",
  PORT510_APP_CLIENT_ID:"app",PORT510_APP_INSTALLATION_ID:"111",PORT510_APP_PRIVATE_KEY:"never-load",
  PORT510_PREVIEW_ORIGIN:"https://port510-preview.vercel.app"};
const host=new URL(siteConfig.site.url);
const request=(data,cookie="",headers={})=>new Request(new URL("/api/city",host),{method:"POST",body:JSON.stringify(data),
  headers:{host:host.host,origin:host.origin,"x-port510":"editor","content-type":"application/json",cookie,...headers}});
const hash=s=>createHash("sha1").update(s).digest("hex");
function remote(){
  const blobs=new Map(),trees=new Map(),commits=new Map();
  const blob=raw=>{
    const sha=hash("blob "+Buffer.byteLength(raw)+"\0"+raw);
    blobs.set(sha,raw);return {sha};
  };
  function tree(rows){
    const sha=hash(JSON.stringify(rows));
    trees.set(sha,{sha,tree:rows.map(r=>({...r,size:Buffer.byteLength(blobs.get(r.sha))})),truncated:false});
    return {sha};
  }
  function commit(data){
    const sha=hash(JSON.stringify(data)),result={sha,tree:{sha:data.tree},parents:data.parents};
    commits.set(sha,result);
    return result;
  }
  const parent=tree(records.map(r=>({path:pathFor(r),...blob(serialize(r)),type:"blob",mode:"100644"})));
  const repo={base:commit({tree:parent.sha}).sha,tip:undefined,prs:[],seen:[],files:[{filename:"city/source/building/proof-room.json"}]};
  repo.git=async(path,method="GET",data)=>{
    repo.seen.push([method,path]);
    const ref=sha=>({object:{sha,type:"commit"}});
    if(path==="/git/ref/heads/main")return ref(repo.base);
    if(path==="/git/ref/heads/"+draftBranch){
      if(!repo.tip)throw new DraftError("missing",404);
      return ref(repo.tip);
    }
    if(path==="/compare/"+repo.base+"..."+repo.tip)return {status:"ahead",files:repo.files};
    const sha=path.split("/").pop().split("?")[0];
    if(path.startsWith("/git/commits/"))return commits.get(sha);
    if(path.startsWith("/git/trees/"))return trees.get(sha);
    if(path.startsWith("/git/blobs/"))return {encoding:"base64",content:Buffer.from(blobs.get(sha)).toString("base64")};
    if(path==="/git/blobs"&&method==="POST")return blob(data.content);
    if(path==="/git/trees"&&method==="POST"){
      const map=new Map(trees.get(data.base_tree).tree.map(r=>[r.path,r]));
      for(const row of data.tree){if(row.sha)map.set(row.path,row);else map.delete(row.path)}
      return tree([...map.values()]);
    }
    if(path==="/git/commits"&&method==="POST"){
      assert.match(data.message,/owner 51$/);return commit(data);
    }
    if(path==="/git/refs"&&method==="POST"){
      assert.equal(data.ref,"refs/heads/"+draftBranch);
      assert.equal(repo.tip,undefined);
      return ref(repo.tip=data.sha);
    }
    if(path==="/git/refs/heads/"+draftBranch&&method==="PATCH"){
      assert.equal(data.force,false);
      if(repo.fail||commits.get(data.sha).parents[0]!==repo.tip)throw new DraftError("conflict",409);
      return ref(repo.tip=data.sha);
    }
    if(path.startsWith("/pulls?"))return repo.prs;
    if(path==="/pulls"&&method==="POST"){
      assert.equal(data.base,"main");assert.equal(data.head,draftBranch);
      const item={number:1,head:{sha:repo.tip}};repo.prs.push(item);return item;
    }
    assert.fail(path);
  };
  return repo;
}
test("production owner checks precede reads and mutations, including cross-origin, stale and oversized bodies",async()=>{
  let owner,reads=0;
  const endpoint=editorEndpoint(async()=>owner,env,()=>{reads++;throw new Error("unexpected")},()=>{});
  const open={op:"open"};
  assert.equal((await editorEndpoint(async()=>"51",{...env,VERCEL_ENV:"preview"})(request(open))).status,404);
  for(owner of [undefined,"chiragdalmia","99","051"])assert.equal((await endpoint(request(open))).status,403);
  owner="51";
  for(const header of [{origin:"https://example.org"},{host:"localhost"},{"sec-fetch-site":"cross-site"},
    {"x-forwarded-host":"example.com"},{"x-port510":""},{"content-type":"text/plain"}])
    assert.equal((await endpoint(request(open,"",header))).status,403);
  assert.equal((await endpoint(request({...open,branch:"main"}))).status,400);
  assert.equal((await endpoint(request({op:"publish",revision:"a".repeat(40),token:"f".repeat(43)}))).status,403);
  assert.equal((await endpoint(request({op:"open",note:"x".repeat(262144)}))).status,413);
  let last;
  for(let i=0;i<31;i++)last=await endpoint(request({op:"delete"}));
  assert.equal(last.status,429);assert.equal(reads,0);
});
test("app credentials sign only the installation request and scoped tokens stay server-side",async()=>{
  const {privateKey,publicKey}=generateKeyPairSync("rsa",{modulusLength:2048});
  let issues=0;
  const git=installationRequest({key:privateKey,installation:"111",client:"test-client"},async(url,options)=>{
    const auth=options.headers.Authorization;
    assert.equal(options.redirect,"error");assert.equal(options.cache,"no-store");
    if(url==="https://api.github.com/app/installations/111/access_tokens"){
      issues++;
      const [header,body,signature]=auth.slice(7).split(".");
      assert.ok(verify("RSA-SHA256",Buffer.from(header+"."+body),publicKey,Buffer.from(signature,"base64url")));
      const claims=JSON.parse(Buffer.from(body,"base64url"));assert.equal(claims.iss,"test-client");assert.ok(claims.exp-claims.iat<=600);
      assert.deepEqual(JSON.parse(options.body),{repositories:["portfolio"],permissions:{contents:"write",pull_requests:"write"}});
      return Response.json({token:"scoped"});
    }
    assert.equal(auth,"Bearer scoped");assert.ok(url.startsWith("https://api.github.com/repos/"+repository+"/git/"));
    return Response.json({ok:true});
  });
  await Promise.all([git("/git/ref/heads/main"),git("/git/ref/heads/"+draftBranch)]);
  assert.equal(issues,1);
});
test("protected branches, two stale tabs, preview delivery, explicit review and rollback without touching main",async()=>{
  const repo=remote(),main=repo.base,log=[];
  let owner="51";
  const endpoint=editorEndpoint(async()=>owner,env,()=>new CityRepository(repo.git,records),event=>log.push(event));
  const res=await endpoint(request({op:"open"}));
  assert.equal(res.status,200);assert.match(res.headers.get("cache-control"),/no-store/);
  const set=res.headers.get("set-cookie");assert.match(set,/HttpOnly; Secure; SameSite=Strict/);
  const cookie=set.split(";")[0],first=await res.json();
  const other=await (await endpoint(request({op:"open"},cookie))).json();
  assert.equal(first.token,other.token);
  const call=(session,changes)=>request({op:changes?"save":"publish",changes,token:session.token,revision:session.revision},cookie);
  const room=first.records.find(r=>r.id==="proof-room");
  const change=name=>diff([room],[{...room,name}]);
  const a=change("Blue proof room"),b=change("New proof room");
  owner="52";assert.equal((await endpoint(call(first,a))).status,403);
  owner="51";assert.equal((await endpoint(call(first,[{...a[0],id:"../secret"}]))).status,422);
  const saved=await (await endpoint(call(first,a))).json();
  assert.deepEqual(saved.paths,[pathFor(room)]);assert.equal(saved.revision,repo.tip);
  assert.equal(saved.preview,env.PORT510_PREVIEW_ORIGIN+"/explore");
  const stale=await endpoint(call(other,b));
  assert.equal(stale.status,409);
  const {latest}=await stale.json();
  assert.equal(combine([room],[b[0].after],latest.records).conflicts[0].key,"name");
  assert.equal(latest.revision,saved.revision);
  assert.equal(repo.prs.length,0);
  const build=async(records,draft)=>bundle({records,draft,emit:false,silent:true});
  const live=await build(first.records,false),preview=await build(latest.records,true);
  assert.ok(!live.world.atlas.places.some(p=>p.id==="proof-room"));
  assert.equal(preview.world.atlas.places.find(p=>p.id==="proof-room").label,"Blue proof room");
  assert.equal(preview.world.atlas.places.find(p=>p.id==="proof-run").steps[0].target,"proof-room");
  for(let i=0;i<2;i++)assert.deepEqual(await (await endpoint(call(saved))).json(),{url:"https://github.com/"+repository+"/pull/1"});
  assert.equal(repo.prs.length,1);assert.equal(main,repo.base);
  const undo=diff(saved.records,first.records);
  repo.fail=true;assert.equal((await endpoint(call(saved,undo))).status,409);assert.equal(repo.tip,saved.revision);
  repo.fail=false;const rolled=await (await endpoint(call(saved,undo))).json();
  assert.notEqual(rolled.revision,repo.tip===main?main:saved.revision);
  assert.deepEqual(rolled.records,first.records);
  assert.equal((await build(rolled.records,false)).manifest.revision,live.manifest.revision);
  assert.ok(log.some(e=>e.op==="publish"&&e.author==="51"&&e.revision===saved.revision&&e.status===200));
  assert.ok(!JSON.stringify(log).includes(first.token));
  repo.files.push({filename:"next.config.mjs"});
  assert.equal((await endpoint(request({op:"open"},cookie))).status,409);
});
