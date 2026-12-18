import * as T from "three";
import type { Geometry } from "../../../city/mesh";
import type { ModelData } from "../../../city/model";
import { clamp, type Pose } from "../../../city/spatial";
import type { Stream } from "./stream";

export const color=(hex:string)=>new T.Color(hex).convertLinearToSRGB();
export const lightRig=()=>({
  sun:{value:1},mist:{value:new T.Color(.92,.84,.74)},haze:{value:1},
  tint:{value:new T.Vector3(1,.96,.92)},wet:{value:0},snow:{value:0},time:{value:0},
});
export type Light=ReturnType<typeof lightRig>;
export function geometry(data:Geometry) {
  const g=new T.BufferGeometry(),n=data.vertices;
  g.setAttribute("position",new T.BufferAttribute(new Int16Array(data.geometry,0,n*3),3));
  g.setAttribute("paint",new T.BufferAttribute(new Uint8Array(data.geometry,n*6,n*4),4,true));
  g.setIndex(new T.BufferAttribute(new Uint16Array(data.geometry,n*10),1));
  g.computeBoundingSphere();
  return g;
}
const vertex=`
attribute vec4 paint;
uniform float sun;
uniform vec3 tint;
uniform float haze;
uniform float wet;
varying vec3 ink;
varying float fog;
#ifdef DISTRICT
  uniform vec2 corner;
  varying vec2 streetUV;
  varying float street;
#endif
#ifdef RIG
  attribute float joint;
  attribute float dye;
  uniform float ratio;
  uniform mat4 bones[32];
  uniform vec3 dyes[6];
#endif
void main() {
  vec3 pigment=paint.rgb;
  vec4 local=vec4(position,1.);
  #ifdef RIG
    local=bones[int(joint+0.1)]*vec4(position*ratio,1.);
    if(dye>.1){
      vec3 replacement=dyes[int(dye+.1)];
      float k=max(pigment.r,max(pigment.g,pigment.b));
      pigment=replacement*(.64+.47*k);
    }
  #endif
  #ifdef USE_INSTANCING
    local=instanceMatrix*local;
  #endif
  vec4 world=modelMatrix*local;
  #ifdef DISTRICT
    streetUV=(world.xz-corner)/128.;
    street=paint.a*255.;
  #endif
  vec4 view=viewMatrix*world;
  gl_Position=projectionMatrix*view;
  vec3 sky=vec3(.27,.34,.55);
  vec3 day=vec3(1.,.99,.97)*tint;
  float lit=(1.-sun)*paint.a;
  ink=mix(pigment*mix(sky,day,sun)+vec3(.043,.05,.115)*(1.-sun),pigment*(1.4+.11*sun),lit);
  ink*=1.-wet*.083;
  float depth=length(view.xyz)*haze;
  fog=clamp(1.-exp(-.000016*depth*depth),0.,.99);
}
`;
const fragment=`
uniform vec3 mist;
varying vec3 ink;
varying float fog;
#ifdef DISTRICT
  uniform float sun;
  uniform float wet;
  uniform float snow;
  uniform sampler2D groundShade;
  varying vec2 streetUV;
  varying float street;
#endif
void main(){
  vec3 lit=ink;
  #ifdef DISTRICT
    if(street>.5 && street<2.5){
      vec2 mask=texture2D(groundShade,streetUV).rg;
      float shadow=mask.r;
      lit*=1.-shadow*mix(vec3(.34,.34,.25),vec3(.78,.75,.47),sun);
      lit+=vec3(1.,.65,.26)*mask.g*.52*(1.-sun);
      if(wet>.006){
        vec2 uv=streetUV*vec2(231.,54.);
        float bars=fract(sin(dot(floor(uv),vec2(19.71,123.31)))*826.37);
        float shine=smoothstep(.63,.96,bars)*(1.-abs(fract(uv.y)*2.-1.));
        lit=mix(lit,lit*vec3(.77,.84,.94)+mist*shine*.39+vec3(.49,.27,.09)*mask.g,wet);
      }
      if(snow>.01){
        float dust=.55+.24*sin(streetUV.x*91.)*sin(streetUV.y*73.);
        lit=mix(lit,vec3(.88,.937,1.)*(.41+.59*sun)*(1.-shadow*.45),dust*snow);
      }
      if(street>1.5&&fog<.09){
        vec2 tile=streetUV*64.;
        vec2 seam=abs(fract(tile-.5)-.5);
        vec2 width=max(fwidth(tile)*.85,vec2(.003));
        vec2 edge=1.-smoothstep(vec2(0.),width,seam);
        lit-=vec3(.13,.138,.117)*max(edge.x,edge.y)*(1.-smoothstep(.001,.03,fog));
      }
    }
  #endif
  gl_FragColor=vec4(mix(lit,mist,fog),1.);
}
`;
export function streetsMaterial(light:Light,at:{x:number;z:number},mask:T.DataTexture) {
  return new T.ShaderMaterial({uniforms:{...light,corner:{value:new T.Vector2(at.x,at.z)},groundShade:{value:mask}},
    defines:{DISTRICT:1},side:T.DoubleSide,vertexShader:vertex,fragmentShader:fragment});
}
export function paintMaterial(light:Light) {
  return new T.ShaderMaterial({uniforms:light,side:T.DoubleSide,vertexShader:vertex,fragmentShader:fragment});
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
export class Rig {
  data:ModelData;node:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;
  joints:Joint[];byName:Map<string,Joint>;dyes:T.Color[];
  ref:Resource;
  frame=-1;
  constructor(shared:Resource,light:Light){
    this.ref=shared;shared.users++;
    const data=this.data=shared.data;
    this.joints=data.joints.map(j=>({at:new T.Vector3(...j.offset),q:new T.Quaternion(),transform:new T.Matrix4(),name:j.name}));
    this.byName=new Map(this.joints.map(j=>[j.name,j]));
    this.dyes=["#ffffff","#ef4934","#ef332e","#ce7e53","#392632","#34639b"].map(color);
    const mat=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:vertex,fragmentShader:fragment,defines:{RIG:1},
      uniforms:{...light,dyes:{value:this.dyes},bones:{value:Array.from({length:32},(_,i)=>this.joints[i]?.transform??this.joints[0].transform)},ratio:{value:1/data.scale}}});
    this.node=new T.Mesh(shared.g,mat);
    this.node.frustumCulled=false;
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
  person(clip:string,seconds:number,speed=0,reduced=false) {
    this.clip("idle",reduced?0:seconds);
    if(clip!=="idle"){
      this.clip(clip,seconds,clip==="walk"?clamp(speed*.85,.15,1):1);
      if(clip==="walk"&&speed>2.4)this.clip("sprint",seconds,clamp((speed-2.4)/2.8));
    }
    if(reduced){
      this.rotate("Scarf",-.84);this.rotate("Hem",-.25);
      if(clip==="idle")this.rotate("Chest",0);
    }
    this.update();
  }
  drive(travel:number,steer:number,time:number,doors=0) {
    for(const j of this.joints){
      if(j.name.startsWith("Wheel")){
        const v=this.data.joints[this.joints.indexOf(j)].offset;
        const angle=travel/Math.max(.064,v[1]);
        j.q.setFromEuler(rotate.set(angle,j.name.includes("Front")?steer:0,0,"YXZ"));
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
  socket(name:string) {
    const local=new T.Vector3().setFromMatrixPosition(this.byName.get(name)?.transform??this.joints[0].transform);
    return this.node.localToWorld(local);
  }
  put(p:Pose,extra=0,pitch=0,roll=0) {
    this.node.position.set(p.x,p.y+extra,p.z);
    this.node.rotation.set(-pitch,p.yaw,roll,"YXZ");
    this.node.visible=true;
  }
  dispose(){
    this.node.removeFromParent();this.node.material.dispose();this.ref.users--;
  }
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
      shared={g,data,users:0};this.shared.set(key,shared);
    }
    const rig=new Rig(shared,this.light);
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
