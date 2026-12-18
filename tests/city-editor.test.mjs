import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,cpSync,rmSync,realpathSync,readFileSync,writeFileSync,existsSync,linkSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,dirname} from "node:path";
import {createServer} from "node:http";
import {compile,records} from "./city-fixture.mjs";
import {byId} from "../city/atlas.ts";
import {LocalSource,Stale} from "../tools/city/local.ts";
import {writer} from "../tools/city/edit.ts";
import {diff,combine,remove,owned,translate,apply,pathFor} from "../city/revision.ts";
import {fresh,reconcile,verify} from "../city/profile.ts";
import {Simulation} from "../city/sim.ts";
import {begin,respond,task,tickJob} from "../city/jobs.ts";
import {neutral} from "../city/motion.ts";
import {tile} from "../city/spatial.ts";

function isolated(t){
  const base=realpathSync(tmpdir()),root=realpathSync(mkdtempSync(join(base,"port510-test-")));
  assert.equal(dirname(root),base);
  cpSync("city/source",join(root,"city/source"),{recursive:true});
  t.after(()=>{if(realpathSync(root)===root&&dirname(root)===base)rmSync(root,{recursive:true,force:true})});
  return root;
}
const rows=[
  {id:"my-kiosk",kind:"building",prefab:"kiosk",handler:"visitor",name:"Sundown",x:-141,z:289},
  {id:"my-bench",kind:"prop",prefab:"bench",x:-141,z:306},
  {id:"my-friend",kind:"npc",prefab:"resident",name:"Asha",x:-141,z:312,opening:"Do you have a moment?",ending:"Thanks!",after:"Good to see you.",steps:[{verb:"wave",text:"Wave back."}]},
  {id:"my-bike",kind:"vehicle",prefab:"bike",x:-141,z:318},
  {id:"my-job",kind:"activity",prefab:"job",x:-141,z:323,name:"Step out",steps:[{verb:"inspect",text:"Check the shop.",target:"my-kiosk"}]},
].map(r=>({version:1,...r}));
test("five editor stamps persist, move over a seam and leave no stale prompt or collider",t=>{
  const root=isolated(t),db=new LocalSource(root),base=db.inspect();
  const placed=db.commit(base.revision,diff(base.records,[...base.records,...rows]));
  assert.equal(placed.paths.length,5);
  const restart=new LocalSource(root).inspect();
  assert.equal(restart.revision,placed.revision);
  const moved=rows.map(r=>translate(r,18,0,90));
  const result=db.commit(restart.revision,diff(rows,moved));
  const {atlas}=compile(result.records);
  for(const r of moved){
    const p=byId(atlas,r.id);
    assert.equal(p.x,-123);assert.equal(p.yaw,90);assert.ok(p.action);
    assert.notEqual(p.tile,tile(-141,p.z));
    assert.ok(existsSync(join(root,pathFor(r))));
  }
  const {atlas:old}=compile(placed.records);
  const before=old.barriers.find(r=>r.id==="my-kiosk"),after=atlas.barriers.find(r=>r.id==="my-kiosk");
  assert.notEqual(before.x,after.x);
  const save=fresh(placed.revision,atlas.seed);save.anchor.id="my-kiosk";save.route="my-friend";
  const gone=db.commit(result.revision,diff(moved,[]));
  assert.equal(gone.revision,base.revision);
  const {atlas:publicCity}=compile(gone.records);
  const restored=reconcile(save,publicCity,gone.revision);
  assert.ok(byId(publicCity,restored.anchor.id));
  assert.equal(restored.route,"");
  for(const row of rows)assert.equal(byId(publicCity,row.id),undefined);
});
test("same-field conflicts require an explicit choice, disjoint updates merge",()=>{
  const original=rows[0],mine={...original,x:-136},theirs={...original,z:284};
  const merge=combine([original],[mine],[theirs]);
  assert.deepEqual(merge.conflicts,[]);assert.deepEqual(merge.records,[{...mine,z:284}]);
  const collision=combine([original],[mine],[{...theirs,x:-115}]);
  assert.deepEqual(collision.conflicts.map(c=>c.key),["x"]);
  assert.equal(combine([original],[mine],[{...theirs,x:-115}],{"my-kiosk.x":"theirs"}).records[0].x,-115);
  assert.equal(combine([original],[],[theirs]).conflicts[0].key,"record");
  assert.ok(owned(records,["kiosk"]).has("quay-shortcut"));
  const pruned=remove(records,["kiosk"]);
  assert.ok(!byId(compile(pruned).atlas,"courier"));
});
test("failed multi-file write rolls back byte-for-byte, rejects stale revisions, unsafe paths, links and unknown fields",t=>{
  const root=isolated(t),db=new LocalSource(root),base=db.inspect(),changes=diff([],rows);
  assert.throws(()=>db.commit(base.revision,changes,i=>{if(i===2)throw new Error("power failure")}),/power failure/);
  assert.equal(db.inspect().revision,base.revision);
  assert.ok(!existsSync(db.journal));
  const saved=db.commit(base.revision,changes.slice(0,1));
  assert.throws(()=>db.commit(base.revision,changes.slice(1)),Stale);
  for(const c of [{...changes[0],id:"../../.env"},{...changes[0],kind:"road/../building"},
    {...changes[0],after:{...rows[0],url:"file:hello"}},{...changes[0],after:{...rows[0],name:"<script>"}},{...changes[0],id:"nul"}])
    assert.throws(()=>apply(saved.records,[c]));
  // Simulate death after the first atomic rename, with no catch/finally.
  const entry=rows[0],dest=join(root,pathFor(entry)),before=readFileSync(dest,"utf8"),after=JSON.stringify({...entry,x:-133});
  writeFileSync(db.journal,JSON.stringify({id:"test",entries:[{kind:entry.kind,id:entry.id,before,after}]}));
  writeFileSync(dest,after);
  assert.equal(new LocalSource(root).recover(),true);
  assert.equal(db.inspect().revision,saved.revision);
  linkSync(dest,join(root,"linked-copy"));assert.throws(()=>db.inspect(),/Linked/);
});
test("local save requires loopback Host, same Origin, an actual CSRF session and a fresh revision",async t=>{
  const source=new LocalSource(isolated(t));
  let endpoint;
  const server=createServer((req,res)=>endpoint(req,res));
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));t.after(()=>server.close());
  const port=server.address().port,url="http://127.0.0.1:"+port;
  endpoint=writer(source,port,false);
  const post=(data,headers={})=>fetch(url+"/api/city",{method:"POST",headers:{origin:url,"content-type":"application/json","x-port510":"editor",...headers},body:JSON.stringify(data)});
  assert.equal((await post({op:"open"},{origin:"http://example.org"})).status,403);
  assert.equal((await post({op:"open"},{"x-forwarded-for":"127.0.0.1"})).status,403);
  const response=await post({op:"open"}),cookie=response.headers.get("set-cookie").split(";")[0];
  const {revision,token}=await response.json(),save={op:"save",revision,changes:diff([],rows.slice(0,1)),token};
  assert.equal((await post(save)).status,403);
  assert.equal((await post({...save,token:"wrong"},{cookie})).status,403);
  assert.equal((await post(save,{cookie})).status,200);
  assert.equal((await post(save,{cookie})).status,409);
});
test("courier uses a real pickup, arch and ticket. Repositioning the kiosk also moves its transfer",()=>{
  for(const offset of [0,-42]){
    const data=records.map(r=>r.id==="kiosk"?translate(r,offset,0):r);
    const {atlas}=compile(data);
    const sim=new Simulation(atlas,fresh("day",atlas.seed),{ready:()=>true,solids:()=>atlas.barriers});
    const owner=byId(atlas,"courier"),bike=byId(atlas,"ride-bike");
    assert.ok(begin(sim,owner));sim.mount(bike);tickJob(sim,1/60,0);
    assert.equal(task(sim).step.verb,"pickup");
    assert.match(respond(sim),/closer/);
    Object.assign(sim.at,task(sim).target.approach);
    assert.equal(respond(sim),"");assert.deepEqual(verify(sim.profile).job.items,["first-print"]);
    Object.assign(sim.at,task(sim).target.approach);sim.at.speed=4;sim.tick(neutral());
    assert.equal(task(sim).step.verb,"deliver");
    Object.assign(sim.at,task(sim).target.approach);sim.at.speed=0;
    assert.equal(respond(sim),"");
    assert.equal(task(sim).target.x,-92.9+offset);
    Object.assign(sim.at,task(sim).target.approach);
    assert.equal(respond(sim),"");assert.deepEqual(sim.profile.tickets,["quay-shortcut"]);
    assert.equal(sim.profile.job,undefined);
    assert.ok(begin(sim,owner,true));
    for(let i=0;i<5;i++){sim.goto(task(sim).target);assert.equal(respond(sim),"")}
    assert.deepEqual(sim.profile.unlocks,["bike-sticker"]);
    assert.equal(sim.profile.tickets.length,1);
  }
});
