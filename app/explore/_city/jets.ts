import type { Plan } from "../../../city/plan";
import * as T from "./engine";
import { common } from "./shading";

// Water thrown up in arcs. Each one is a ribbon that turns to the lens, whole where it leaves the pipe and torn into drops where it lands.
export type Jet={x:number;y:number;z:number;yaw:number;reach:number;high:number;drop?:number};
// Round pools are fountains: a ring of jets that all lean to the middle.
export const jets=(plan:Plan):Jet[]=>plan.pads.filter(p=>p.skin===8&&p.round===18).flatMap(p=>Array.from({length:10},(_,i)=>{const a=(i+.5)*Math.PI/5,r=p.w*.42;return {x:p.x+Math.sin(a)*r,y:p.y,z:p.z+Math.cos(a)*r,yaw:a+Math.PI,reach:p.w*.2,high:1.5}}));
export function fountain(list:Jet[],uniforms:Record<string,T.IUniform>){
  const n=18,at:number[]=[],from:number[]=[],way:number[]=[],index:number[]=[];
  for(const j of list)for(let i=0;i<=n;i++)for(const s of [-1,1]){at.push(s,i/n,(j.x*7.3+j.z)%1);from.push(j.x,j.y,j.z,j.drop??0);way.push(Math.sin(j.yaw)*j.reach,j.high,Math.cos(j.yaw)*j.reach);if(i<n&&s<0){const k=at.length/3-1;index.push(k,k+1,k+2,k+1,k+3,k+2)}}
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(at,3));g.setAttribute("root",new T.Float32BufferAttribute(from,4));g.setAttribute("way",new T.Float32BufferAttribute(way,3));g.setIndex(index);
  const mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`attribute vec4 root;attribute vec3 way;varying vec3 world;varying vec3 q;uniform float time;
vec3 arc(float t){return root.xyz+vec3(way.x*t,way.y*4.*t*(1.-t)-root.w*t*t,way.z*t);}
void main(){
  float t=position.y*1.03;vec3 p=arc(t),along=normalize(arc(t+.03)-p),side=normalize(cross(along,cameraPosition-p));
  world=p+side*position.x*(.05+.17*t*t);q=vec3(position.x,t,position.z);gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`,
    fragmentShader:`varying vec3 world;varying vec3 q;
${common}
void main(){
  float run=q.y*3.-time*2.6+q.z*9.,n=texture2D(grain,vec2(q.x*.09+q.z,run*.11)).r*.6+texture2D(grain,vec2(q.x*.21-q.z,run*.37)).g*.4,edge=1.-abs(q.x);
  float a=smoothstep(.0,.35,edge)*smoothstep(.3+.32*q.y,.5+.28*q.y,n+edge*.16)*mix(.62,.85,q.y);if(a<.02)discard;
  gl_FragColor=emit(fogged(vec3(.72,.8,.84)*(key*(.3+.35*n)+skyTop*1.05*vec3(1.,1.-.1*sun,.72+.28*sun)+vec3(.06,.2,.2)*(1.-sun)),world),a);
}`}));
  mesh.frustumCulled=false;mesh.renderOrder=2;return mesh;
}
