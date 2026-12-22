import interiors from "../../city/interiors.json" with {type:"json"};
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { fleet } from "../../city/atlas.ts";
import { delta, pack } from "../../city/binary.ts";
import { Mesh, type XYZ } from "../../city/mesh.ts";
import { type Clip,type Joint,type ModelInfo,readModel } from "../../city/model.ts";

type Node={name:string;mesh?:number;translation:XYZ;children?:number[]};
type Document={
  asset:{version:string};extras:{model:string;lod:number;axis:string;units:string;licence:string;assetVersion:number;sockets:string[]};
  nodes:Node[];materials:unknown[];textures?:unknown[];buffers:{byteLength:number;uri?:string}[];
  meshes:{primitives:{attributes:{POSITION:number;COLOR_0:number;_DYE:number};indices:number;material:number}[]}[];
  animations?:{name:string;channels:{sampler:number;target:{node:number;path:string}}[];samplers:{input:number;output:number}[]}[];
  accessors:{bufferView:number;type:string;componentType:number;count:number}[];
  bufferViews:{byteOffset:number;byteLength:number;buffer:number}[];
};
export const motions=["idle","walk","sprint","wave","sit","drive","cycle","paddle","swim","board"];
export const models=[...Object.keys(fleet),"bellows","avatar","resident",...Object.values(interiors).map(v=>v[0]),"ferry","funicular","chair","cat","pup","bun","lodge","wheel"];
// This is a deliberately closed subset of GLB 2. Files with external
// buffers, textures, extra channels or third-party provenance cannot ship.
export function modelPack(file:Buffer,name:string,lod:number) {
  const fail=(why:string):never=>{throw new Error(name+" · "+why)};
  if(file.toString("ascii",0,4)!=="glTF"||file.readUInt32LE(4)!==2||file.readUInt32LE(8)!==file.length ||
    file.toString("ascii",16,20)!=="JSON")fail("Bad glTF header");
  const length=file.readUInt32LE(12);
  const doc:Document=JSON.parse(file.toString("utf8",20,20+length));
  const binary=file.subarray(28+length);
  if(file.toString("ascii",24+length,28+length)!=="BIN\0"||doc.buffers.length!==1||doc.buffers[0].byteLength!==binary.length||
    doc.buffers[0].uri||doc.textures?.length||doc.materials.length!==1)fail("Unsupported textures, materials or dependencies");
  const info=doc.extras;
  if(info.licence!=="Port 510 original"||info.model!==name||info.lod!==lod||info.units!=="m"||
     info.axis!=="+Y up, +Z forward"||info.assetVersion!==1||doc.asset.version!=="2.0")fail("Check provenance, version, dimensions and axes");
  function read(index:number,type:string,component:number){
    const a=doc.accessors[index],view=doc.bufferViews[a.bufferView];
    const width=type==="VEC4"?4:type==="VEC3"?3:1,bytes=component===5126?4:component===5123?2:1;
    if(a.type!==type||a.componentType!==component||view.buffer!==0||view.byteLength!==a.count*width*bytes||
      view.byteOffset+view.byteLength>binary.length)fail("Invalid accessor "+index);
    const start=binary.byteOffset+view.byteOffset;
    const output=component===5126?new Float32Array(binary.buffer,start,a.count*width):
      component===5123?new Uint16Array(binary.buffer,start,a.count*width):new Uint8Array(binary.buffer,start,a.count*width);
    if(output.some(n=>!Number.isFinite(n)))fail("Non-finite accessor");
    return output;
  }
  const character=name==="avatar"||name==="resident";
  const scale=character?6000:name==="wheel"?370:1200;
  const mesh=new Mesh(undefined,scale);
  const dye:number[]=[],joints:Joint[]=[],bind:XYZ[]=[],mins=[Infinity,Infinity,Infinity],maxs=[-Infinity,-Infinity,-Infinity];
  const clips:Record<string,Clip>={};
  let hullWidth=0;
  for(const [i,node] of doc.nodes.entries()){
    const parent=doc.nodes.findIndex(n=>n.children?.includes(i));
    if(parent>=i || i&&parent<0 || joints.some(j=>j.name===node.name))fail("Bad hierarchy at "+node.name);
    const offset=node.translation;
    bind.push(offset.map((v,k)=>v+(bind[parent]?.[k]??0)) as XYZ);
    const first=dye.length;
    if(node.mesh!==undefined)for(const part of doc.meshes[node.mesh].primitives) {
      const attrs=part.attributes;
      const pos=read(attrs.POSITION,"VEC3",5126),colour=read(attrs.COLOR_0,"VEC4",5121);
      const swap=read(attrs._DYE,"SCALAR",5121),index=read(part.indices,"SCALAR",5123);
      if(part.material!==0 || swap.length*3!==pos.length || swap.length*4!==colour.length || swap.some(n=>n>5))fail("Paint attribute mismatch");
      const base=dye.length;
      // Coalesce identical corners within each rigid part, retaining hard
      // shading boundaries, material selection and warm-light values.
      const unique=new Map<string,number>();
      for(const n of index){
        if(n>=swap.length)fail("Triangle outside mesh");
        const xyz=[0,1,2].map(k=>Math.round(pos[3*n+k]*scale));
        const rgba=colour.subarray(n*4,n*4+4);
        const key=xyz.join("/")+"-"+rgba.join("/")+"-"+swap[n];
        let v=unique.get(key);
        if(v===undefined){
          v=base+unique.size;unique.set(key,v);
          mesh.positions.push(...xyz);mesh.colors.push(...rgba);dye.push(swap[n]);
          for(let k=0;k<3;k++){
            const coordinate=xyz[k]/scale+bind[i][k];
            if(k===0 && node.name!=="Paddle")hullWidth=Math.max(hullWidth,2*Math.abs(coordinate));
            mins[k]=Math.min(mins[k],coordinate);maxs[k]=Math.max(maxs[k],coordinate);
          }
        }
        mesh.indices.push(v);
      }
    }
    joints.push({name:node.name,parent,offset,first,count:dye.length-first});
  }
  for(const anim of doc.animations??[]){
    if(!motions.includes(anim.name))fail("Animation is not registered");
    const tracks:Clip["tracks"]=[];
    let duration=0,frames=0;
    for(const channel of anim.channels){
      const sampler=anim.samplers[channel.sampler];
      const times=read(sampler.input,"SCALAR",5126),q=read(sampler.output,"VEC4",5126);
      if(q.length!==times.length*4||times[0]!==0||times.length<2||channel.target.path!=="rotation")fail("Malformed clip");
      frames=times.length;duration=times[frames-1];
      tracks.push([channel.target.node,Array.from(q,v=>Math.round(v*32767))]);
    }
    clips[anim.name]={duration,frames,tracks};
  }
  const sockets=["Camera",...character?["HandL","HandR","Seat"]:["EntryL"],...fleet[name]?["Seat"]:[]];
  for(const key of sockets)if(!info.sockets.includes(key)||!joints.some(j=>j.name===key))fail("Missing socket "+key);
  if(character&&motions.some(id=>!clips[id]))fail("Missing character clip");
  const {vertices,indices,geometry}=mesh.build();
  const size=maxs.map((v,i)=>v-mins[i]) as XYZ;
  if(size.some(v=>v<=0||v>90)||character&&(size[1]<1.6||size[1]>2.1))fail("Scale outside collision proxy");
  const v=fleet[name];
  if(v&&name!=="tram"&&(hullWidth>v.w*1.8||size[2]>v.d*1.52||size[2]<v.d*.7))fail("Model does not fit its vehicle hull");
  if(indices/3>(character?name==="avatar"?8000:3000:12000))fail("Triangle ceiling");
  const meta:ModelInfo={name,lod,scale,vertices,indices,joints,clips,size,bound:mins as XYZ};
  const body=Buffer.concat([new Uint8Array(delta({vertices,indices,geometry})),Uint8Array.from(dye)]);
  const packed=pack(meta,body.buffer.slice(body.byteOffset,body.byteOffset+body.byteLength) as ArrayBuffer);
  readModel(Uint8Array.from(packed).buffer);
  return gzipSync(packed,{level:9});
}
export function modelLibrary(put:(body:Uint8Array)=>string) {
  const result:Record<string,string>={};
  for(const model of models)for(const lod of [0,1]){
    const key=model+(lod?"-mid":"");
    result[key]=put(modelPack(readFileSync(join("city/art/glb",key+".glb")),model,lod));
  }
  return result;
}
