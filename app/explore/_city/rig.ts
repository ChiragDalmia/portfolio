import * as T from "./engine";
import type { Geometry } from "../../../city/mesh";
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
  return new T.ShaderMaterial({uniforms:light,side:T.DoubleSide,defines:{DARK:1,...defines},vertexShader:vertex,fragmentShader:depthFragment,
    colorWrite:false,polygonOffset:true,polygonOffsetFactor:1.4,polygonOffsetUnits:2});
}
