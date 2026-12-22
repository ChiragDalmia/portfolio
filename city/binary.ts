import type { TileData, TileHeader } from "./atlas.ts";
import type { Geometry } from "./mesh.ts";
import type { ModelInfo } from "./model.ts";

export function pack(header:object,body:ArrayBuffer):Uint8Array {
  const string=new TextEncoder().encode(JSON.stringify(header));
  const bytes=new Uint8Array(4+string.length+body.byteLength);
  new DataView(bytes.buffer).setUint32(0,string.length,true);
  bytes.set(string,4);bytes.set(new Uint8Array(body),4+string.length);
  return bytes;
}
export function unpack<T>(data:ArrayBuffer) {
  const offset=new DataView(data).getUint32(0,true)+4;
  if(offset>data.byteLength||offset>1048576)throw new Error("Unreadable header");
  const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,offset-4))) as T;
  return {meta,geometry:data.slice(offset)};
}
export function verifyGeometry(g:Geometry) {
  if(!Number.isInteger(g.vertices) || g.vertices>65535 || g.vertices<0 ||
     !Number.isInteger(g.indices)||g.indices<0 || g.indices%3 || g.vertices*10+g.indices*2!==g.geometry.byteLength)throw new Error("Invalid mesh size");
  if(new Uint16Array(g.geometry,g.vertices*10).some(n=>n>=g.vertices))throw new Error("Invalid index");
}
// Delta-code adjacent vertex components and index walks before gzip. Values
// wrap modulo 2^16, including signed positions. No browser codec or WASM.
export function delta({geometry,vertices}:Geometry,restore=false) {
  const values=new Uint16Array(geometry);
  const start=vertices*5;
  if(restore){
    for(let i=3;i<vertices*3;i++)values[i]+=values[i-3];
    for(let i=start+1;i<values.length;i++)values[i]+=values[i-1];
  }else{
    for(let i=vertices*3-1;i>=3;i--)values[i]-=values[i-3];
    for(let i=values.length-1;i>start;i--)values[i]-=values[i-1];
  }
  return geometry;
}
export function tileFrom(id:number,data:ArrayBuffer):TileData {
  const {meta,geometry:body}=unpack<TileHeader>(data);
  if(meta.id!==id||meta.version!==2||meta.shade!==0&&meta.shade!==512*512&&meta.shade!==512*512*2)throw new Error("Incompatible district tile");
  const end=body.byteLength-meta.shade;
  const tile={...meta,geometry:meta.shade?body.slice(0,end):body,mask:body.slice(end),bytes:data.byteLength};
  delta(tile,true);
  verifyGeometry(tile);
  return tile;
}
export function readModel(data:ArrayBuffer) {
  const {meta,geometry:all}=unpack<ModelInfo>(data);
  const size=meta.vertices*10+meta.indices*2;
  const geometry=all.slice(0,size),dye=new Uint8Array(all,size);
  if(meta.vertices!==dye.length||meta.joints.length>32 || meta.joints.some((j,i)=>j.parent>=i||j.first+j.count>meta.vertices))throw new Error("Invalid model rig");
  const out={...meta,geometry,dye};
  delta(out,true);
  verifyGeometry(out);
  return out;
}
