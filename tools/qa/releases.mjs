import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync,mkdirSync,lstatSync} from "node:fs";
import {join} from "node:path";
import {gunzipSync} from "node:zlib";
import {validName} from "../../city/transport.ts";
export const digest=bytes=>createHash("sha256").update(bytes).digest("hex").slice(0,40);
export function files(m,expected){
  assert.match(expected,/^[a-f0-9]{40}$/);
  assert.equal(m.revision,expected);
  assert.equal(digest(JSON.stringify({...m,revision:""})),expected,"Manifest hash mismatch");
  assert.equal(m.tiles.length,192);
  const keys=new Set([m.worker,m.index,m.licences,...Object.values(m.articles),...Object.values(m.models),...m.tiles,...Object.values(m.sound??{})]);
  for(const key of keys)assert.ok(validName.test(key)&&typeof key==="string");
  return [...keys];
}
// Fetches a published city from the live site by content hash. The manifest is
// committed, so nothing the host returns is trusted until its hash matches.
export async function restore(m,origin,root){
  const keys=files(m,m.revision),dir=join(root,"packs");
  mkdirSync(dir,{recursive:true});
  const load=async()=>{
    for(let name=keys.pop();name;name=keys.pop()){
      const response=await fetch(origin+"/port510/packs/"+name,{signal:AbortSignal.timeout(20_000)});
      assert.ok(response.ok,"Previous pack "+name+" returned "+response.status);
      const body=Buffer.from(await response.arrayBuffer());
      assert.equal(digest(body),name.slice(0,40),"Previous pack hash mismatch");
      writeFileSync(join(dir,name),body);
    }
  };
  await Promise.all(Array.from({length:12},load));
  writeFileSync(join(root,"current.json"),JSON.stringify(m));
  return m.revision;
}
export function validateIndex(body){
  const index=JSON.parse(gunzipSync(body));
  assert.ok(!index.places.some(p=>["proof-room","proof-run"].includes(p.id)||p.visible==="draft"));
  return index;
}
export function retain(root,expected,out){
  const m=JSON.parse(readFileSync(join(root,"current.json")));
  const keys=files(m,expected);
  const input=join(root,"packs");
  assert.ok(lstatSync(input).isDirectory());
  const checked=keys.map(name=>{
    const file=join(input,name);
    assert.ok(lstatSync(file).isFile());
    const body=readFileSync(file);
    assert.equal(digest(body),name.slice(0,40));
    if(name===m.index)validateIndex(body);
    return [name,body];
  });
  mkdirSync(out,{recursive:true});
  if(input!==out)for(const [name,body] of checked)writeFileSync(join(out,name),body);
  return keys.length;
}
