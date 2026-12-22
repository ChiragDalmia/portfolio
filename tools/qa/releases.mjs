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
