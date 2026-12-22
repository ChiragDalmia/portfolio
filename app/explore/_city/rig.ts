import * as T from "three";
import type { Geometry } from "../../../city/mesh";
import type { ModelData } from "../../../city/model";
import { clamp,smooth,wrap,type Pose } from "../../../city/spatial";
import type { Stream } from "./stream";
import { color,lightRig,MIRROR,MOVING,type Light } from "./daylight";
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
export function streetsMaterial(light:Light&Mirrored,at:{x:number;z:number},mask:T.DataTexture,fine=true) {
  return new T.ShaderMaterial({uniforms:{...light,corner:{value:new T.Vector2(at.x,at.z)},groundShade:{value:mask}},
    defines:{DISTRICT:1,...soft(fine)},side:T.DoubleSide,vertexShader:vertex,fragmentShader:fragment});
}
export function paintMaterial(light:Light,defines:Record<string,number|string>={},fine=true) {
  return new T.ShaderMaterial({uniforms:light,side:T.DoubleSide,defines:{...soft(fine),...defines},vertexShader:vertex,fragmentShader:fragment});
}
export function castMaterial(light:Light,defines:Record<string,number|string>={}) {
  return new T.ShaderMaterial({uniforms:light,side:T.DoubleSide,defines,vertexShader:vertex,fragmentShader:depthFragment,
    colorWrite:false,polygonOffset:true,polygonOffsetFactor:1.4,polygonOffsetUnits:2});
}
type Resource={g:T.BufferGeometry;data:ModelData;users:number};
type Joint={at:T.Vector3;q:T.Quaternion;transform:T.Matrix4;name:string};
const one=new T.Vector3(1,1,1);
const a=new T.Quaternion(),b=new T.Quaternion(),rotate=new T.Euler();
const quat=(array:number[],frame:number,q:T.Quaternion)=>{
  const j=frame*4;
  return q.set(array[j],array[j+1],array[j+2],array[j+3]).normalize();
};
export type PaintKit={body?:string;scarf?:string;skin?:string;hair?:string;coat?:string};
export class Puppet {
  data:ModelData;joints:Joint[];byName:Map<string,Joint>;dyes:T.Color[];
  flash={value:new T.Vector3()};
  // A sprung body over wheels that stay on the road.
  sus={x:0,z:0,y:0,yaw:0,speed:0,rise:0,heave:0,dive:0,lean:0,vh:0,vd:0,vl:0,live:false};
  clipName="";was=new Float32Array(128);mixed=1;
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
  clip(name:string,seconds:number,weight=1) {
    const clip=this.data.clips[name];
    if(!clip)return;
    const progress=(seconds/clip.duration%1+1)%1*(clip.frames-1);
    const f=Math.floor(progress);
    for(const [id,values] of clip.tracks){
      const q=this.joints[id].q;
      quat(values,f,a).slerp(quat(values,f+1,b),progress-f);
      if(weight>=1)q.copy(a);else q.slerp(a,weight);
    }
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
  person(clip:string,seconds:number,speed=0,reduced=false,beat=0,pose?:()=>void) {
    if(clip!==this.clipName){
      if(this.clipName&&beat&&!reduced){this.joints.forEach((j,i)=>j.q.toArray(this.was,i*4));this.mixed=0}
      this.clipName=clip;
    }
    this.clip("idle",reduced?0:seconds);
    if(clip!=="idle"){
      this.clip(clip,seconds,clip==="walk"?clamp(speed*.85,.15,1):1);
      if(clip==="walk"&&speed>2.4)this.clip("sprint",seconds,clamp((speed-2.4)/2.8));
    }
    if(reduced){
      this.rotate("Scarf",-.84);this.rotate("Hem",-.25);
      if(clip==="idle")this.rotate("Chest",0);
    }
    pose?.();
    if(this.mixed<1){
      this.mixed=Math.min(1,this.mixed+beat*7);
      const t=smooth(this.mixed);
      this.joints.forEach((j,i)=>{b.copy(j.q);j.q.slerpQuaternions(a.fromArray(this.was,i*4),b,t)});
    }
    this.update();
  }
  // Ease a joint toward an angle on top of the current clip.
  bend(name:string,weight:number,x:number,y=0,z=0){
    const j=this.byName.get(name);
    if(j&&weight>0)j.q.slerp(a.setFromEuler(rotate.set(x,y,z)),clamp(weight));
  }
  leap(weight:number,rise:number){
    const up=clamp(rise*.24+.5);
    this.bend("ThighL",weight,-1.12*up-.24);this.bend("KneeL",weight,.5+up*.92);
    this.bend("ThighR",weight,.42*up-.4);this.bend("KneeR",weight,.4+up*.46);
    this.bend("ArmL",weight,-.6-up*.7,0,-.72+up*.3);this.bend("ArmR",weight,.3-up*1.1,0,.82-up*.2);
    this.bend("ElbowL",weight,-.8);this.bend("ElbowR",weight,-.7);
    this.bend("Chest",weight,.18-up*.14);
  }
  drive(travel:number,steer:number,time:number,doors=0) {
    const {heave,dive,lean}=this.sus;
    for(const j of this.joints){
      if(j.name.startsWith("Wheel")){
        const v=this.data.joints[this.joints.indexOf(j)].offset;
        const angle=travel/Math.max(.064,v[1]);
        j.q.setFromEuler(rotate.set(angle,j.name.includes("Front")?steer:0,0,"YXZ"));
        j.at.y=v[1]-heave-v[2]*dive-v[0]*lean;
      }
      if(j.name.startsWith("Door")){
        if(this.data.name==="bellows"||this.data.name==="tram"){
          const offset=this.data.joints[this.joints.indexOf(j)].offset;
          j.at.z=offset[2]-clamp(doors/.52)*1.12;
        }else this.rotate(j.name,0,(j.name.endsWith("L")?1:-1)*doors);
      }
    }
    this.rotate("Propeller",0,0,time*(7+Math.abs(steer)*33));
    this.rotate("Paddle",0,.42*Math.sin(time*4),.58*Math.cos(time*4));
    this.update();
  }
  update(){
    for(let i=0;i<this.joints.length;i++){
      const j=this.joints[i],parent=this.data.joints[i].parent;
      j.transform.compose(j.at,j.q,one);
      if(parent>=0)j.transform.premultiply(this.joints[parent].transform);
    }
  }
}
export class Rig extends Puppet {
  node:T.Mesh<T.BufferGeometry,T.ShaderMaterial>&{shade?:T.ShaderMaterial};
  gloss={value:0};
  ref:Resource;
  constructor(shared:Resource,light:Light,fine=true){
    super(shared.data);this.ref=shared;shared.users++;
    const data=shared.data,uniforms={...light,dyes:{value:this.dyes},bones:{value:Array.from({length:32},(_,i)=>this.joints[i]?.transform??this.joints[0].transform)},ratio:{value:1/data.scale},
      gloss:this.gloss,flash:this.flash};
    const mat=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:vertex,fragmentShader:fragment,defines:{RIG:1,BONES:1,...soft(fine)},uniforms});
    this.node=new T.Mesh(shared.g,mat) as Rig["node"];
    this.node.shade=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:vertex,fragmentShader:depthFragment,defines:{BONES:1},uniforms,
      colorWrite:false,polygonOffset:true,polygonOffsetFactor:1.2,polygonOffsetUnits:2});
    this.node.layers.enable(MOVING);this.node.layers.enable(MIRROR);
  }
  socket(name:string) {
    const local=new T.Vector3().setFromMatrixPosition(this.byName.get(name)?.transform??this.joints[0].transform);
    return this.node.localToWorld(local);
  }
  // Volume-preserving squash and stretch around the feet.
  stretch(k=1){this.node.scale.set(1/Math.sqrt(k),k,1/Math.sqrt(k))}
  put(p:Pose,extra=0,pitch=0,roll=0) {
    const {heave,dive,lean}=this.sus;
    this.node.position.set(p.x,p.y+extra+heave,p.z);
    this.node.rotation.set(-pitch-dive,p.yaw,roll+lean,"YXZ");
    this.node.visible=true;
  }
  dispose(){
    this.node.removeFromParent();this.node.material.dispose();this.node.shade?.dispose();this.ref.users--;
  }
}
// Vertex data for a model, with the joint and dye each vertex follows.
export function jointed(data:ModelData){
  const g=geometry(data),joint=new Uint8Array(data.vertices);
  data.joints.forEach((j,i)=>joint.fill(i,j.first,j.first+j.count));
  g.setAttribute("joint",new T.BufferAttribute(joint,1));g.setAttribute("dye",new T.BufferAttribute(data.dye,1));
  return g;
}
export class Workshop {
  stream:Stream;light:Light;
  shared=new Map<string,Resource>();
  active=new Map<string,Rig>();
  touched=new Map<string,number>();
  unavailable=new Set<string>();
  start=0;
  constructor(stream:Stream,light:Light){this.stream=stream;this.light=light}
  begin(){
    this.start=performance.now();
    for(const rig of this.active.values())rig.node.visible=false;
  }
  *casters(){for(const rig of this.active.values())if(rig.node.visible)yield rig.node}
  borrow(key:string,id:string,parent:T.Object3D,kit?:PaintKit) {
    const old=this.active.get(id);
    if(old&&old.data.name+(old.data.lod?"-mid":"")===key) {
      this.touched.set(id,this.start);
      if(kit)old.set(kit);
      if(old.node.parent!==parent)parent.add(old.node);
      old.node.visible=true;return old;
    }
    const data=this.stream.models.get(key);
    if(!data){
      if(!this.unavailable.has(key)&&this.stream.pending.size<(this.stream.small?2:4))
        void this.stream.model(key).catch(()=>this.unavailable.add(key));
      if(old&&old.data.name===key.replace(/-mid$/,"")){
        this.touched.set(id,this.start);old.node.visible=true;return old;
      }
      return;
    }
    if(old){this.active.delete(id);old.dispose()}
    let shared=this.shared.get(key);
    if(!shared){
      const g=geometry(data);
      const joint=new Uint8Array(data.vertices);
      data.joints.forEach((j,i)=>joint.fill(i,j.first,j.first+j.count));
      g.setAttribute("joint",new T.BufferAttribute(joint,1));
      g.setAttribute("dye",new T.BufferAttribute(data.dye,1));
      // Vertices are fixed-point. Leave room for a swinging limb or door.
      const ball=g.boundingSphere!;ball.center.divideScalar(data.scale);ball.radius=ball.radius/data.scale*1.35+.4;
      shared={g,data,users:0};this.shared.set(key,shared);
    }
    const rig=new Rig(shared,this.light,!this.stream.small);
    if(kit)rig.set(kit);
    this.active.set(id,rig);this.touched.set(id,this.start);
    parent.add(rig.node);
    return rig;
  }
  sweep(all=false){
    for(const [id,rig] of this.active){
      if(!all && this.start-(this.touched.get(id)??0)<2200)continue;
      this.active.delete(id);this.touched.delete(id);rig.dispose();
    }
    for(const [key,s] of this.shared){
      if(s.users===0){s.g.dispose();this.shared.delete(key)}
    }
    if(this.stream.models.size>24)for(const key of this.stream.models.keys()){
      if(!this.shared.has(key)&&!["avatar","tram","resident","bellows"].includes(key))
        this.stream.models.delete(key);
    }
  }
}
