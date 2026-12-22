import * as T from "three";
import type { ModelData } from "../../../city/model";
import { MIRROR,MOVING } from "./daylight";
import { jointed,Puppet,type Light } from "./rig";
import { depthFragment,fragment,vertex } from "./shading";

const width=102;
// One draw for every copy of a model. Poses, places and paint live in a texture.
export class Troupe {
  data:ModelData;max:number;n=0;cells:Float32Array;map:T.DataTexture;
  mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>&{shade?:T.ShaderMaterial};
  constructor(data:ModelData,light:Light,max:number,gloss:number,fine:boolean){
    this.data=data;this.max=max;this.cells=new Float32Array(width*max*4);
    this.map=new T.DataTexture(this.cells,width,max,T.RGBAFormat,T.FloatType);this.map.needsUpdate=true;
    const g=new T.InstancedBufferGeometry(),from=jointed(data);
    for(const [k,v] of Object.entries(from.attributes))g.setAttribute(k,v as T.BufferAttribute);g.setIndex(from.index);g.instanceCount=0;
    const uniforms={...light,troupe:{value:this.map},ratio:{value:1/data.scale},gloss:{value:gloss}},defines={RIG:1,BONES:1,CROWD:1,...fine?{SOFT:1}:{}};
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({side:T.DoubleSide,vertexShader:vertex,fragmentShader:fragment,defines,uniforms})) as Troupe["mesh"];
    this.mesh.shade=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:vertex,fragmentShader:depthFragment,defines:{BONES:1,CROWD:1},uniforms,colorWrite:false,polygonOffset:true,polygonOffsetFactor:1.2,polygonOffsetUnits:2});
    this.mesh.frustumCulled=false;this.mesh.layers.enable(MOVING);this.mesh.layers.enable(MIRROR);
  }
  add(p:Puppet,at:T.Matrix4){
    if(this.n>=this.max)return;
    const c=this.cells,o=this.n++*width*4,w=at.elements;
    for(let j=0;j<p.joints.length;j++){
      const m=p.joints[j].transform.elements,i=o+j*12;
      for(let r=0;r<3;r++){
        const a=w[r],b=w[r+4],d=w[r+8],k=i+r*4;
        c[k]=a*m[0]+b*m[1]+d*m[2];c[k+1]=a*m[4]+b*m[5]+d*m[6];c[k+2]=a*m[8]+b*m[9]+d*m[10];c[k+3]=a*m[12]+b*m[13]+d*m[14]+w[r+12];
      }
    }
    const f=p.flash.value;c[o+384]=f.x;c[o+385]=f.y;c[o+386]=f.z;
    for(let d=1;d<6;d++){const q=p.dyes[d],k=o+(96+d)*4;c[k]=q.r;c[k+1]=q.g;c[k+2]=q.b}
  }
  end(){this.mesh.geometry.instanceCount=this.n;this.mesh.visible=this.n>0;if(this.n)this.map.needsUpdate=true;this.n=0}
  dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.shade?.dispose();this.map.dispose()}
}
