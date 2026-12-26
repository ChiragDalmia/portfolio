import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname,join } from "node:path";
import * as T from "three";

const here=createRequire(import.meta.url);
export const sharp=createRequire(here.resolve("next/package.json"))("sharp");
const kinds={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},parts={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
// One object of a scan, in place: its corners, and which pictures it wears.
export function readScan(file){
  const root=dirname(file),g=JSON.parse(readFileSync(file,"utf8")),bins=g.buffers.map(b=>readFileSync(join(root,decodeURIComponent(b.uri))));
  const list=i=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView],n=parts[a.type],K=kinds[a.componentType],raw=bins[v.buffer],from=raw.byteOffset+(v.byteOffset??0)+(a.byteOffset??0),step=v.byteStride??0;if(!step||step===n*K.BYTES_PER_ELEMENT)return new K(raw.buffer.slice(from,from+a.count*n*K.BYTES_PER_ELEMENT));const o=new K(a.count*n);for(let j=0;j<a.count;j++)o.set(new K(raw.buffer.slice(from+j*step,from+j*step+n*K.BYTES_PER_ELEMENT)),j*n);return o};
  const image=t=>t&&join(root,decodeURIComponent(g.images[g.textures[t.index].source].uri)),out=[];
  const walk=(i,above)=>{const n=g.nodes[i],m=new T.Matrix4();if(n.matrix)m.fromArray(n.matrix);else m.compose(new T.Vector3(...(n.translation??[0,0,0])),new T.Quaternion(...(n.rotation??[0,0,0,1])),new T.Vector3(...(n.scale??[1,1,1])));m.premultiply(above);
    if(n.mesh!==undefined)for(const p of g.meshes[n.mesh].primitives){const q=g.materials[p.material]??{},r=q.pbrMetallicRoughness??{};out.push({name:n.name,material:q.name,at:m,P:list(p.attributes.POSITION),N:list(p.attributes.NORMAL),U:p.attributes.TEXCOORD_0===undefined?undefined:list(p.attributes.TEXCOORD_0),I:Uint32Array.from(list(p.indices)),color:image(r.baseColorTexture),arm:image(r.metallicRoughnessTexture),normal:image(q.normalTexture)})}
    for(const c of n.children??[])walk(c,m)};
  for(const i of g.scenes[g.scene??0].nodes)walk(i,new T.Matrix4());return out;
}
export const bounds=parts=>{const b=new T.Box3(),v=new T.Vector3();for(const {P,at} of parts)for(let i=0;i<P.length;i+=3)b.expandByPoint(v.set(P[i],P[i+1],P[i+2]).applyMatrix4(at));return b};
const cache=new Map();
export async function pixels(file,size){const key=file+size;if(!cache.has(key)){let s=sharp(file);if(size)s=s.resize(size,size,{fit:"fill"});const {data,info}=await s.ensureAlpha().raw().toBuffer({resolveWithObject:true});cache.set(key,{data,w:info.width,h:info.height})}return cache.get(key)}
// A flat picture of a plant, seen straight on: colour, cover and the way each leaf faces. +Y up, looking down -Z.
export async function snap(parts,size,{turn=new T.Matrix4(),box,fine=3,dark=0}={}){
  const n=size*fine,ink=new Float32Array(n*n*4),way=new Float32Array(n*n*3),deep=new Float32Array(n*n).fill(-1e9),v=new T.Vector3();
  const all=parts.map(p=>({...p,at:turn.clone().multiply(p.at)})),b=box??bounds(all),wide=Math.max(b.max.x-b.min.x,b.max.y-b.min.y)||1,x0=(b.min.x+b.max.x-wide)/2,y0=b.min.y;
  for(const p of all){
    const map=p.color&&await pixels(p.color),bump=p.normal?await pixels(p.normal,map.w):undefined,nm=new T.Matrix3().getNormalMatrix(p.at),q=[];
    for(let i=0;i<p.P.length/3;i++){v.fromArray(p.P,i*3).applyMatrix4(p.at);const a=[(v.x-x0)/wide*n,(1-(v.y-y0)/wide)*n,v.z,p.U?p.U[i*2]:0,p.U?p.U[i*2+1]:0];v.fromArray(p.N,i*3).applyMatrix3(nm).normalize();a.push(v.x,v.y,v.z,...(p.C?[p.C[i*3],p.C[i*3+1],p.C[i*3+2]]:[]));q.push(a)}
    for(let t=0;t<p.I.length;t+=3){
      const [A,B,C]=[q[p.I[t]],q[p.I[t+1]],q[p.I[t+2]]],area=(B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]);if(Math.abs(area)<1e-9)continue;
      const l=Math.max(0,Math.floor(Math.min(A[0],B[0],C[0]))),r=Math.min(n-1,Math.ceil(Math.max(A[0],B[0],C[0]))),top=Math.max(0,Math.floor(Math.min(A[1],B[1],C[1]))),low=Math.min(n-1,Math.ceil(Math.max(A[1],B[1],C[1])));
      for(let y=top;y<=low;y++)for(let x=l;x<=r;x++){
        const px=x+.5,py=y+.5,c=((B[0]-A[0])*(py-A[1])-(px-A[0])*(B[1]-A[1]))/area,b_=((px-A[0])*(C[1]-A[1])-(C[0]-A[0])*(py-A[1]))/area,a=1-b_-c;if(a<0||b_<0||c<0)continue;
        const z=a*A[2]+b_*B[2]+c*C[2],k=y*n+x;if(z<=deep[k])continue;let s=0;
        if(map){const u=a*A[3]+b_*B[3]+c*C[3],w=a*A[4]+b_*B[4]+c*C[4];s=(((Math.floor(w*map.h)%map.h+map.h)%map.h)*map.w+(Math.floor(u*map.w)%map.w+map.w)%map.w)*4;if(map.data[s]+map.data[s+1]+map.data[s+2]<dark)continue}
        deep[k]=z;for(let i=0;i<3;i++)ink[k*4+i]=map?map.data[s+i]:a*A[8+i]+b_*B[8+i]+c*C[8+i];ink[k*4+3]=255;const flip=a*A[7]+b_*B[7]+c*C[7]<0?-1:1;for(let i=0;i<3;i++)way[k*3+i]=(a*A[5+i]+b_*B[5+i]+c*C[5+i])*flip+(bump?(bump.data[s+i]/127.5-1)*(i<2?.6:0):0);
      }
    }
  }
  const out={w:size,h:size,data:new Float32Array(size*size*4),way:new Float32Array(size*size*3),wide,x0,y0};
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){let c=0;const s=[0,0,0,0,0,0];for(let j=0;j<fine;j++)for(let i=0;i<fine;i++){const k=(y*fine+j)*n+x*fine+i;if(!ink[k*4+3])continue;c++;for(let e=0;e<3;e++){s[e]+=ink[k*4+e];s[e+3]+=way[k*3+e]}}const o=y*size+x;if(c)for(let e=0;e<3;e++){out.data[o*4+e]=s[e]/c;out.way[o*3+e]=s[e+3]/c}out.data[o*4+3]=c/fine/fine*255}
  return out;
}
