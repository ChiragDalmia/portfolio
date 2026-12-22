import * as T from "three";
import type { Geometry } from "../../../city/mesh";
import type { ModelData } from "../../../city/model";
import { clamp,wrap,type Pose } from "../../../city/spatial";
import { color,lightRig,type Light } from "./daylight";
import { depthFragment,fragment,vertex } from "./shading";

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
  g.setIndex(new T.BufferAttribute(new Uint16Array(data.geometry,n*10),1));
  g.boundingSphere=bound(data);
  return g;
}
export const soft=(on:boolean):Record<string,number>=>on?{SOFT:1}:{};
export const mirrorRig=()=>({mirror:{value:null as T.Texture|null},mirrorMat:{value:new T.Matrix4()},mirrorOn:{value:0}});
export type Mirrored=ReturnType<typeof mirrorRig>;
export function paintMaterial(light:Light,defines:Record<string,number|string>={},fine=true) {
  return new T.ShaderMaterial({uniforms:light,side:T.DoubleSide,defines:{...soft(fine),...defines},vertexShader:vertex,fragmentShader:fragment});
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
// Vertex data for a model, with the joint and dye each vertex follows.
export function jointed(data:ModelData){
  const g=geometry(data),joint=new Uint8Array(data.vertices);
  data.joints.forEach((j,i)=>joint.fill(i,j.first,j.first+j.count));
  g.setAttribute("joint",new T.BufferAttribute(joint,1));g.setAttribute("dye",new T.BufferAttribute(data.dye,1));
  return g;
}
