import { readFileSync } from "node:fs";
import { Mesh, type XYZ } from "../../city/mesh.ts";
import type { Clip, Joint, ModelData } from "../../city/model.ts";

type Document={
  extras:{model:string;axis:string;units:string;licence:string};
  nodes:{name:string;mesh?:number;translation:XYZ;children?:number[]}[];
  meshes:{primitives:{attributes:Record<string,number>;indices:number}[]}[];
  animations?:{name:string;channels:{sampler:number;target:{node:number;path:string}}[];samplers:{input:number;output:number}[]}[];
  accessors:{bufferView:number;type:string;componentType:number;count:number}[];
  bufferViews:{byteOffset:number}[];
};
export const names=["resident","hatch","sedan","taxi","convertible","coupe","wagon","pickup","camper","van","racer","moto","bike","bmx","launch","jetski","plane","tug","cart","bus"];
export const motions=["idle","walk","sprint","wave","sit","drive","cycle","paddle","swim","board"];
export function readGlb(name:string):ModelData {
  const file=readFileSync("city/art/glb/"+name+".glb"),length=file.readUInt32LE(12),doc:Document=JSON.parse(file.toString("utf8",20,20+length));
  const fail=(why:string):never=>{throw new Error(name+" · "+why)};
  const {licence,model,units,axis}=doc.extras;
  if(licence!=="Port 510 original"||model!==name||units!=="m"||axis!=="+Y up, +Z forward")fail("Check the licence, name, units and axes");
  const read=(index:number)=>{
    const a=doc.accessors[index],size=a.count*({VEC4:4,VEC3:3}[a.type]??1),start=file.byteOffset+28+length+doc.bufferViews[a.bufferView].byteOffset;
    return new ({5126:Float32Array,5123:Uint16Array,5121:Uint8Array}[a.componentType]??fail("Unknown number type"))(file.buffer.slice(start) as ArrayBuffer,0,size);
  };
  const person=name==="resident",scale=person?6000:1200,mesh=new Mesh(undefined,scale);
  const dye:number[]=[],joints:Joint[]=[],bind:XYZ[]=[],low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity],clips:Record<string,Clip>={};
  for(const [i,node] of doc.nodes.entries()){
    const parent=doc.nodes.findIndex(n=>n.children?.includes(i)),offset=node.translation,first=dye.length;
    if(parent>=i||i&&parent<0)fail("Bad hierarchy at "+node.name);
    bind.push(offset.map((v,k)=>v+(bind[parent]?.[k]??0)) as XYZ);
    for(const part of node.mesh===undefined?[]:doc.meshes[node.mesh].primitives){
      const position=read(part.attributes.POSITION),colour=read(part.attributes.COLOR_0),swap=read(part.attributes._DYE);
      // Equal corners inside one rigid part become a single vertex.
      const seen=new Map<string,number>(),start=dye.length;
      for(const n of read(part.indices)){
        const at=[0,1,2].map(k=>Math.round(position[3*n+k]*scale)),paint=[...colour.subarray(n*4,n*4+4)],key=[...at,...paint,swap[n]].join();
        let v=seen.get(key);
        if(v===undefined){
          seen.set(key,v=start+seen.size);mesh.positions.push(...at);mesh.colors.push(...paint);dye.push(swap[n]);
          at.forEach((c,k)=>{const world=c/scale+bind[i][k];low[k]=Math.min(low[k],world);high[k]=Math.max(high[k],world)});
        }
        mesh.indices.push(v);
      }
    }
    joints.push({name:node.name,parent,offset,first,count:dye.length-first});
  }
  for(const clip of doc.animations??[]){
    const times=read(clip.samplers[0].input),frames=times.length;
    if(clip.channels.some(c=>c.target.path!=="rotation"||read(clip.samplers[c.sampler].output).length!==frames*4))fail("Malformed clip "+clip.name);
    clips[clip.name]={duration:times[frames-1],frames,tracks:clip.channels.map(c=>[c.target.node,Array.from(read(clip.samplers[c.sampler].output),v=>Math.round(v*32767))])};
  }
  for(const joint of person?["Camera","HandL","HandR","Seat"]:["Camera","EntryL","Seat"])if(!joints.some(j=>j.name===joint))fail("Missing joint "+joint);
  if(person&&motions.some(m=>!clips[m]))fail("Missing clip");
  const built=mesh.build();
  if(joints.length>32||built.indices/3>(person?3000:12000))fail("Too detailed");
  return {...built,name,lod:0,scale,joints,clips,size:high.map((v,k)=>v-low[k]) as XYZ,bound:low as XYZ,dye:Uint8Array.from(dye)};
}
export function packModels(list:ModelData[]) {
  const head=new TextEncoder().encode(JSON.stringify(list,(key,value)=>key==="geometry"||key==="dye"?undefined:value));
  const steps:number[]=[],paint:number[]=[],dye:number[]=[],walk=(values:ArrayLike<number>,from:number,by:number)=>{
    for(let i=from,last=0;i<values.length;last=values[i],i+=by){const d=(values[i]-last)<<16>>16;steps.push((d<<1^d>>31)&65535)}
  };
  for(let axis=0;axis<3;axis++)for(const m of list)walk(new Int16Array(m.geometry,0,m.vertices*3),axis,3);
  for(const m of list){
    walk(new Uint16Array(m.geometry,m.vertices*10,m.indices),0,1);
    paint.push(...new Uint8Array(m.geometry,m.vertices*6,m.vertices*4));dye.push(...m.dye);
  }
  const out=new Uint8Array(4+head.length+steps.length*2+paint.length+dye.length);
  new DataView(out.buffer).setUint32(0,head.length,true);out.set(head,4);
  let at=4+head.length;
  for(const part of [steps.map(n=>n&255),steps.map(n=>n>>8),paint,dye]){out.set(part,at);at+=part.length}
  return out;
}
