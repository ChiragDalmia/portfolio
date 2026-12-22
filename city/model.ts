import type { Geometry, XYZ } from "./mesh.ts";
export { readModel } from "./binary.ts";

export type Joint={name:string;parent:number;offset:XYZ;first:number;count:number};
export type Clip={duration:number;frames:number;tracks:[number,number[]][]};
export type ModelInfo={name:string;lod:number;scale:number;vertices:number;indices:number;
  joints:Joint[];clips:Record<string,Clip>;size:XYZ;bound:XYZ};
export type ModelData=ModelInfo & Geometry & {dye:Uint8Array};
// One pack holds every model. Steps between neighbouring corners and indices
// are zigzag coded, one axis at a time, with the low bytes before the high ones.
export function readModels(data:ArrayBuffer) {
  const at=new DataView(data).getUint32(0,true)+4,list=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,at-4))) as ModelInfo[];
  const corners=list.reduce((n,m)=>n+m.vertices,0),steps=list.reduce((n,m)=>n+m.indices,corners*3),body=new Uint8Array(data,at);
  if(body.length!==steps*2+corners*5)throw new Error("Unreadable models");
  const step=(i:number)=>{const n=body[i]|body[steps+i]<<8;return n>>>1^-(n&1)};
  const models=new Map<string,ModelData>();
  let v=0,index=corners*3;
  for(const info of list){
    const {vertices,indices}=info,geometry=new ArrayBuffer(vertices*10+indices*2);
    const points=new Int16Array(geometry,0,vertices*3),order=new Uint16Array(geometry,vertices*10),paint=steps*2+v*4,dye=steps*2+corners*4+v;
    for(let axis=0;axis<3;axis++)for(let i=0,last=0;i<vertices;i++)points[i*3+axis]=last+=step(corners*axis+v+i);
    for(let i=0,last=0;i<indices;i++)order[i]=last+=step(index++);
    new Uint8Array(geometry).set(body.subarray(paint,paint+vertices*4),vertices*6);
    models.set(info.name,{...info,geometry,dye:body.slice(dye,dye+vertices)});v+=vertices;
  }
  return models;
}
