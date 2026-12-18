import { delta, unpack, verifyGeometry } from "./binary.ts";
import type { Geometry, XYZ } from "./mesh.ts";

export type Joint={name:string;parent:number;offset:XYZ;first:number;count:number};
export type Clip={duration:number;frames:number;tracks:[number,number[]][]};
export type ModelInfo={name:string;lod:number;scale:number;vertices:number;indices:number;
  joints:Joint[];clips:Record<string,Clip>;size:XYZ;bound:XYZ};
export type ModelData=ModelInfo & Geometry & {dye:Uint8Array};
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
