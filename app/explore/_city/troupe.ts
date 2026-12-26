import * as T from "three";
import type { ModelData } from "../../../city/model";
import { MIRROR,MOVING } from "./daylight";
import { facade } from "./facade";
import { jointed,Puppet,run,type Light } from "./rig";
import { depthFragment,shader,vertex } from "./shading";

const width=102;
// A body in the way of the lens thins out through a fixed screen, and still casts its shadow. Below nothing, only its windows do (dark blue rubber counts as glass, so they go by how pale they are), so whoever is inside can be seen. At minus two it is one of them, under a roof: a little light finds them through the windows and off the dials.
const thin=vertex.replace("void main(){","varying float veil;varying vec3 part;\nvoid main(){\n  veil=cell(96).a;part=joint<.5&&veil<-.5&&veil>-1.5?position*ratio:vec3(0.);if(veil<0.&&veil>-1.5&&paint.g<.2)veil=0.;"),screen=shader(facade).replace("void main(){",`varying float veil;varying vec3 part;uniform vec4 hatch;uniform vec4 well;
float mesh(vec2 p){p=floor(p);return fract(p.x*.5+p.y*p.y*.75);}
void main(){
  if(veil>.01&&mesh(gl_FragCoord.xy*.5)*.25+mesh(gl_FragCoord.xy)<veil||veil<-.5&&veil>-1.5&&kind>13.5&&kind<14.5)discard;
  // Most cars are solid up to their windows. This takes the paint out of the middle, so there is room in there for whoever is in it.
  if(abs(part.x)<well.x&&part.y>.21&&part.y<well.y&&part.z>well.z&&part.z<well.w)discard;
  // The hood and the roof edge near the lens go dark (see dim), so faces are what is lit.
  // A pane in the roof, so the camera behind a car can see who is in it. Its seal is black.
  float hole=part.y>hatch.y?max(abs(part.x)-hatch.x,max(hatch.z-part.z,part.z-hatch.w)):1.;if(hole<0.)discard;`).replace("gl_FragColor=emit(","if(hole<.03)c*=.1;if(veil<-1.5){vec3 v=normalize(away);float edge=1.-max(0.,-dot(v,n));c+=base*(skyTop*.55+key*.16+vec3(.1,.125,.15))+(skyTop+.05)*vec3(.5,.75,1.1)*edge*edge*max(0.,dot(n,normalize(vec3(-v.z,.35,v.x))))*.5;}if(part.y>max(.3,well.y-.3)){float dim=mix(1.,mix(.15,1.,smoothstep(3.2,8.,length(away))),smoothstep(well.w-2.4,well.w-1.5,part.z));c*=dim;extra*=dim;}gl_FragColor=emit(");
// The sun comes in through the windows.
const shadow="varying float kind;"+depthFragment.replace("void main(){","void main(){\n  if(kind>13.5&&kind<14.5)discard;");
// One draw for every copy of a model. Poses, places and paint live in a texture.
export class Troupe {
  max:number;pane?:T.Mesh;low?:Troupe;open=false;over=0;n=0;near=0;shown=0;cast=0;cells:Float32Array;map:T.DataTexture;
  mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>&{shade?:T.ShaderMaterial};
  // `kin` is the same figure close up. From further off, and in shadow and water, half as many lines each way are enough.
  constructor(data:ModelData&{low?:Uint16Array;cut?:T.BufferGeometry},light:Light,max:number,fine:boolean,kin?:Troupe){
    this.max=max;this.cells=new Float32Array(width*max*4);
    this.map=new T.DataTexture(this.cells,width,max,T.RGBAFormat,T.FloatType);this.map.needsUpdate=true;
    const g=new T.InstancedBufferGeometry(),from=kin?.mesh.geometry??data.cut??run(jointed(data)),many=data.indices,few=data.low?.length;
    for(const [k,v] of Object.entries(from.attributes))g.setAttribute(k,v as T.BufferAttribute);g.setIndex(from.index);g.instanceCount=0;
    const uniforms={...light,troupe:{value:this.map},ratio:{value:1/data.scale},hatch:{value:new T.Vector4(0,99,0,0)},well:{value:new T.Vector4()}},defines={RIG:1,BONES:1,CITY:1,...fine?{SOFT:1}:{}};
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({side:T.DoubleSide,vertexShader:thin,fragmentShader:screen,defines,uniforms})) as Troupe["mesh"];
    this.mesh.shade=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:vertex,fragmentShader:shadow,defines:{BONES:1},uniforms,colorWrite:false,polygonOffset:true,polygonOffsetFactor:1.2,polygonOffsetUnits:2});
    this.mesh.onBeforeRender=(_r,_s,eye)=>{const flat=(eye as T.OrthographicCamera).isOrthographicCamera;g.instanceCount=flat?this.cast:this.shown;if(few){const l=kin||flat||eye.layers.mask===1<<MIRROR;g.setDrawRange(l?many:0,l?few:many)}};
    this.mesh.frustumCulled=false;this.mesh.layers.enable(MOVING);this.mesh.layers.enable(MIRROR);
    if(few&&!kin){this.low=new Troupe(data,light,max,fine,this);this.mesh.add(this.low.mesh)}
  }
  // Near bodies are kept at the front, because only those cast a shadow.
  add(p:Puppet,at:T.Matrix4,near=true,veil=0,far=false){
    if(far&&this.low){this.low.add(p,at,near,veil);return}
    if(this.n>=this.max){this.over++;return}
    p.world.copy(at);const c=this.cells,row=width*4,w=at.elements;let o=this.n++*row;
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
  end(){if(this.pane)this.pane.visible=this.open;this.open=false;this.shown=this.n;this.cast=this.near;this.near=0;this.mesh.geometry.instanceCount=this.n;if(this.low){this.low.end();this.over+=this.low.over;this.low.over=0}this.mesh.visible=this.n>0||!!this.low?.shown;if(this.n)this.map.needsUpdate=true;this.n=0}
  dispose(){this.low?.dispose();this.mesh.removeFromParent();(this.pane?.material as T.Material|undefined)?.dispose();this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.shade?.dispose();this.map.dispose()}
}
