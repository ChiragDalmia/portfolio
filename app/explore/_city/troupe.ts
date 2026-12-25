import * as T from "three";
import type { ModelData } from "../../../city/model";
import { MIRROR,MOVING } from "./daylight";
import { facade } from "./facade";
import { jointed,Puppet,type Light } from "./rig";
import { depthFragment,shader,vertex } from "./shading";

const width=102;
// A body in the way of the lens thins out through a fixed screen, and still casts its shadow. Below nothing, only its windows do (dark blue rubber counts as glass, so they go by how pale they are), so whoever is inside can be seen. At minus two it is one of them, under a roof: a little light finds them through the windows and off the dials.
const thin=vertex.replace("void main(){","varying float veil;\nvoid main(){\n  veil=cell(96).a;if(veil<0.&&veil>-1.5&&paint.g<.2)veil=0.;"),screen=shader(facade).replace("void main(){",`varying float veil;
float mesh(vec2 p){p=floor(p);return fract(p.x*.5+p.y*p.y*.75);}
void main(){
  if(veil>.01&&mesh(gl_FragCoord.xy*.5)*.25+mesh(gl_FragCoord.xy)<veil||veil<-.5&&veil>-1.5&&kind>13.5&&kind<14.5)discard;`).replace("gl_FragColor=emit(","if(veil<-1.5)c+=base*(skyTop*.55+key*.16+vec3(.1,.125,.15));gl_FragColor=emit(");
// One draw for every copy of a model. Poses, places and paint live in a texture.
export class Troupe {
  max:number;pane?:T.Mesh;open=false;over=0;n=0;near=0;shown=0;cast=0;cells:Float32Array;map:T.DataTexture;
  mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>&{shade?:T.ShaderMaterial};
  constructor(data:ModelData,light:Light,max:number,fine:boolean){
    this.max=max;this.cells=new Float32Array(width*max*4);
    this.map=new T.DataTexture(this.cells,width,max,T.RGBAFormat,T.FloatType);this.map.needsUpdate=true;
    const g=new T.InstancedBufferGeometry(),from=jointed(data);
    for(const [k,v] of Object.entries(from.attributes))g.setAttribute(k,v as T.BufferAttribute);g.setIndex(from.index);g.instanceCount=0;
    const uniforms={...light,troupe:{value:this.map},ratio:{value:1/data.scale}},defines={RIG:1,BONES:1,CITY:1,...fine?{SOFT:1}:{}};
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({side:T.DoubleSide,vertexShader:thin,fragmentShader:screen,defines,uniforms})) as Troupe["mesh"];
    this.mesh.shade=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:vertex,fragmentShader:depthFragment,defines:{BONES:1},uniforms,colorWrite:false,polygonOffset:true,polygonOffsetFactor:1.2,polygonOffsetUnits:2});
    this.mesh.onBeforeRender=(_r,_s,eye)=>{g.instanceCount=(eye as T.OrthographicCamera).isOrthographicCamera?this.cast:this.shown};
    this.mesh.frustumCulled=false;this.mesh.layers.enable(MOVING);this.mesh.layers.enable(MIRROR);
  }
  // Near bodies are kept at the front, because only those cast a shadow.
  add(p:Puppet,at:T.Matrix4,near=true,veil=0){
    if(this.n>=this.max){this.over++;return}
    const c=this.cells,row=width*4,w=at.elements;let o=this.n++*row;
    if(near){const i=this.near++*row;if(i<o){c.copyWithin(o,i,i+row);o=i}}
    for(let j=0;j<p.joints.length;j++){
      const m=p.joints[j].transform.elements,i=o+j*12;
      for(let r=0;r<3;r++){
        const a=w[r],b=w[r+4],d=w[r+8],k=i+r*4;
        c[k]=a*m[0]+b*m[1]+d*m[2];c[k+1]=a*m[4]+b*m[5]+d*m[6];c[k+2]=a*m[8]+b*m[9]+d*m[10];c[k+3]=a*m[12]+b*m[13]+d*m[14]+w[r+12];
      }
    }
    c[o+387]=veil;if(veil<0)this.open=true;
    for(let d=1;d<6;d++){const q=p.dyes[d],k=o+(96+d)*4;c[k]=q.r;c[k+1]=q.g;c[k+2]=q.b}
  }
  end(){if(this.pane)this.pane.visible=this.open;this.open=false;this.shown=this.n;this.cast=this.near;this.near=0;this.mesh.geometry.instanceCount=this.n;this.mesh.visible=this.n>0;if(this.n)this.map.needsUpdate=true;this.n=0}
  dispose(){this.mesh.removeFromParent();(this.pane?.material as T.Material|undefined)?.dispose();this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.shade?.dispose();this.map.dispose()}
}
