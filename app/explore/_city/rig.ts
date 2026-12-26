import * as T from "three";
import { guess,stuff,type Geometry,type RGB } from "../../../city/mesh";
import type { ModelData } from "../../../city/model";
import { clamp,wrap,type Pose } from "../../../city/spatial";
import { color,lightRig,type Light } from "./daylight";
import { depthFragment,shader,vertex } from "./shading";

export { color,lightRig,type Light };
// The ball three would work out, straight from the whole numbers.
function bound(data:Geometry){
  const p=new Int16Array(data.geometry,0,data.vertices*3);let a=Infinity,b=a,c=a,d=-a,e=d,f=d,far=0;
  for(let i=0;i<p.length;i+=3){const x=p[i],y=p[i+1],z=p[i+2];if(x<a)a=x;if(x>d)d=x;if(y<b)b=y;if(y>e)e=y;if(z<c)c=z;if(z>f)f=z}
  const x=(a+d)/2,y=(b+e)/2,z=(c+f)/2;for(let i=0;i<p.length;i+=3)far=Math.max(far,(p[i]-x)**2+(p[i+1]-y)**2+(p[i+2]-z)**2);
  return new T.Sphere(new T.Vector3(x,y,z),Math.sqrt(far));
}
export function geometry(data:Geometry) {
  const g=new T.BufferGeometry(),n=data.vertices;
  g.setAttribute("position",new T.BufferAttribute(new Int16Array(data.geometry,0,n*3),3));
  g.setAttribute("paint",new T.BufferAttribute(new Uint8Array(data.geometry,n*6,n*4),4,true));
  g.setIndex(new T.BufferAttribute(new Uint16Array(data.geometry,n*10,data.indices),1));
  if(data.geometry.byteLength>=n*14+data.indices*2)g.setAttribute("facing",new T.BufferAttribute(new Int8Array(data.geometry,n*10+data.indices*2),4,true));
  g.boundingSphere=bound(data);
  return g;
}
export const soft=(on:boolean):Record<string,number>=>on?{SOFT:1}:{};
export const mirrorRig=()=>({mirror:{value:null as T.Texture|null},mirrorMat:{value:new T.Matrix4()},mirrorOn:{value:0}});
export type Mirrored=ReturnType<typeof mirrorRig>;
export function paintMaterial(light:Light,defines:Record<string,number|string>={},fine=true,more="") {
  return new T.ShaderMaterial({uniforms:light,side:T.DoubleSide,defines:{...soft(fine),...defines},vertexShader:vertex,fragmentShader:shader(more)});
}
export function castMaterial(light:Light,defines:Record<string,number|string>={}) {
  return new T.ShaderMaterial({uniforms:light,side:T.DoubleSide,defines,vertexShader:vertex,fragmentShader:depthFragment,
    colorWrite:false,polygonOffset:true,polygonOffsetFactor:1.4,polygonOffsetUnits:2});
}
type Joint={at:T.Vector3;q:T.Quaternion;transform:T.Matrix4;name:string};
const one=new T.Vector3(1,1,1);
const rotate=new T.Euler();
export type PaintKit={body?:string;scarf?:string;skin?:string;hair?:string;coat?:string};
export class Puppet {
  data:ModelData;joints:Joint[];byName:Map<string,Joint>;dyes:T.Color[];
  // A sprung body over wheels that stay on the road.
  sus={x:0,z:0,y:0,yaw:0,speed:0,rise:0,heave:0,dive:0,lean:0,vh:0,vd:0,vl:0,live:false};
  constructor(data:ModelData){
    this.data=data;
    this.joints=data.joints.map(j=>({at:new T.Vector3(...j.offset),q:new T.Quaternion(),transform:new T.Matrix4(),name:j.name}));
    this.byName=new Map(this.joints.map(j=>[j.name,j]));
    this.dyes=["#ffffff","#ef4934","#ef332e","#ce7e53","#392632","#34639b"].map(color);
    this.update();
  }
  // Where it was last drawn.
  world=new T.Matrix4();
  lastKit: (string|undefined)[]=[];
  set(kit:PaintKit) {
    const list=[kit.body,kit.scarf,kit.skin,kit.hair,kit.coat];
    list.forEach((v,i)=>{if(v&&this.lastKit[i]!==v)this.dyes[i+1].copy(color(v))});this.lastKit=list;
  }
  rotate(name:string,x:number,y=0,z=0){
    this.byName.get(name)?.q.setFromEuler(rotate.set(x,y,z));
  }
  settle(p:Pose,dt:number,weight=1,grounded=true){
    const s=this.sus;
    if(dt<=0)return;
    const dx=p.x-s.x,dz=p.z-s.z;
    const reset=!s.live||dt>.12||dx*dx+dz*dz>16||Math.abs(p.y-s.y)>2;
    const speed=reset?0:(dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw))/dt,turn=reset?0:clamp(wrap(p.yaw-s.yaw)/dt,-2.6,2.6);
    const rise=reset?0:(p.y-s.y)/dt,gain=reset?0:clamp((speed-s.speed)/dt,-15,15);
    if(reset)s.heave=s.dive=s.lean=s.vh=s.vd=s.vl=0;
    s.x=p.x;s.y=p.y;s.z=p.z;s.yaw=p.yaw;s.speed=speed;s.live=true;
    const h=Math.min(dt,.034),pull=112/weight,damp=9.4/Math.sqrt(weight);
    s.vd+=(pull*(gain*.0041*weight-s.dive)-damp*s.vd)*h;s.dive=clamp(s.dive+s.vd*h,-.09,.09);
    s.vl+=(pull*(clamp(speed*turn,-17,17)*.0042*weight-s.lean)-damp*s.vl)*h;s.lean=clamp(s.lean+s.vl*h,-.12,.12);
    s.vh+=(-pull*1.5*s.heave-damp*1.1*s.vh)*h-(grounded?clamp(rise-s.rise,-3,3)*.55:0);s.heave=clamp(s.heave+s.vh*h,-.11,.11);
    s.rise=rise;
  }
  update(){
    for(let i=0;i<this.joints.length;i++){
      const j=this.joints[i],parent=this.data.joints[i].parent;
      j.transform.compose(j.at,j.q,one);
      if(parent>=0)j.transform.premultiply(this.joints[parent].transform);
    }
  }
}
// What each part of a body or a car is made of, from the dye it takes and the paint it wears.
function made(dye:number,paint:RGB,person:boolean){
  const [r,g,b]=paint,hi=Math.max(r,g,b),lo=Math.min(r,g,b);
  if(person)return dye===3?stuff.skin:dye===4?stuff.hair:dye||hi>=70?stuff.cloth:stuff.rubber;
  if(dye===1)return stuff.coat;
  if(hi<70)return b>r*1.6&&b>32?stuff.glass:stuff.rubber;
  return hi-lo<hi*.14&&hi<240?stuff.chrome:hi-lo>hi*.4&&b===hi&&r<130?stuff.glass:guess(paint);
}
// All of a job that can also be done a little at a time.
export const run=<R>(g:Generator<void,R>)=>{for(;;){const r=g.next();if(r.done)return r.value}};
// Vertex data for a model: the joint and dye each vertex follows, and normals that run
// smoothly over every bend and break at every crease.
export function* jointed(data:ModelData&{made?:Uint8Array;low?:Uint16Array;lean?:Uint8Array}):Generator<void,T.BufferGeometry>{
  const n=data.vertices,count=data.indices,from=new Int16Array(data.geometry,0,n*3),ink=new Uint8Array(data.geometry,n*6,n*4),order=new Uint16Array(data.geometry,n*10,count),owner=new Uint8Array(n),person=data.joints.some(j=>j.name==="Head");
  // A sheet may run from one joint to the next, so its slope is taken with every joint where it hangs.
  const rest=new Float32Array(data.joints.length*3);
  data.joints.forEach((j,i)=>{owner.fill(i,j.first,j.first+j.count);for(let k=0;k<3;k++)rest[i*3+k]=(j.offset[k]+(j.parent<0?0:rest[j.parent*3+k]/data.scale))*data.scale});
  // Vertices in one place on one joint share a spot, found through a table of plain numbers because every model passes here before the first picture.
  const size=2<<32-Math.clz32(n),table=new Int32Array(size).fill(-1),spot=new Int32Array(n);
  for(let v=0;v<n;v++){
    const x=from[v*3],y=from[v*3+1],z=from[v*3+2];let h=(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791)^owner[v])>>>0&size-1,o=table[h];
    while(o>=0&&(from[o*3]!==x||from[o*3+1]!==y||from[o*3+2]!==z||owner[o]!==owner[v]))o=table[h=h+1&size-1];
    if(o<0)table[h]=o=v;spot[v]=o;
  }
  // Each spot lists the triangles that meet there, in order.
  const flat=new Float32Array(count),long=new Float64Array(count),head=new Int32Array(n).fill(-1),next=new Int32Array(count);
  for(let i=count-3;i>=0;i-=3){
    if(i%12288===0)yield;const a=order[i]*3,b=order[i+1]*3,c=order[i+2]*3,A=owner[a/3]*3,B=owner[b/3]*3,C=owner[c/3]*3,to=(v:number,V:number,k:number)=>from[v+k]-from[a+k]+(V===A?0:rest[V+k]-rest[A+k]),x=to(b,B,0),y=to(b,B,1),z=to(b,B,2),p=to(c,C,0),q=to(c,C,1),r=to(c,C,2);
    flat[i]=y*r-z*q;flat[i+1]=z*p-x*r;flat[i+2]=x*q-y*p;long[i]=Math.sqrt(flat[i]*flat[i]+flat[i+1]*flat[i+1]+flat[i+2]*flat[i+2]);
    for(let k=i+2;k>=i;k--){const o=spot[order[k]];next[k]=head[o];head[o]=k}
  }
  const index=new Uint16Array(count),first=new Int32Array(n).fill(-1),more=new Int32Array(count),places=new Int16Array(count*3),paint=new Uint8Array(count*4),facing=new Int8Array(count*4),joint=new Uint16Array(count),dye=new Uint8Array(count);let total=0;
  for(let i=0;i<count;i++){
    if(i%12288===0)yield;const v=order[i],t=i-i%3,x=flat[t],y=flat[t+1],z=flat[t+2],crease=(data.made?.15:.62)*(long[t]||1);let u=0,w=0,o=0;
    for(let k=head[spot[v]];k>=0;k=next[k]){
      const f=k-k%3,a=flat[f],b=flat[f+1],c=flat[f+2],dot=a*x+b*y+c*z,near=crease*long[f],s=dot>near?1:dot<-near?-1:0;
      u+=a*s;w+=b*s;o+=c*s;
    }
    const unit=127/(Math.sqrt(u*u+w*w+o*o)||1);u=Math.round(u*unit);w=Math.round(w*unit);o=Math.round(o*unit);
    let at=first[v];while(at>=0&&(facing[at*4]!==u||facing[at*4+1]!==w||facing[at*4+2]!==o))at=more[at];
    if(at<0){
      at=total++;more[at]=first[v];first[v]=at;const p=at*3,q=at*4,m=v*3,c=v*4;
      for(let j=0;j<3;j++)places[p+j]=from[m+j];for(let j=0;j<4;j++)paint[q+j]=ink[c+j];
      facing[q]=u;facing[q+1]=w;facing[q+2]=o;facing[q+3]=(data.made?.[v]??made(data.dye[v],[ink[c],ink[c+1],ink[c+2]],person))*5;joint[at]=owner[v]+32*(data.lean?.[v]??0);dye[at]=data.dye[v];
    }
    index[i]=at;
  }
  const g=new T.BufferGeometry(),set=(name:string,array:T.TypedArray,size:number,share=false)=>g.setAttribute(name,new T.BufferAttribute(array.slice(0,total*size),size,share));
  set("position",places,3);set("paint",paint,4,true);set("facing",facing,4,true);set("joint",joint,1);set("dye",dye,1);
  // The coarse way through the same corners follows the fine one.
  const all=new Uint16Array(count+(data.low?.length??0));all.set(index);data.low?.forEach((v,i)=>{all[count+i]=first[v]});g.setIndex(new T.BufferAttribute(all,1));
  return g;
}
