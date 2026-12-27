import * as T from "./engine";
import { FOOT,NECK,PELVIS } from "./motion";
import type { Scene } from "./scene";
import { common } from "./shading";
import type { Cast } from "./skin";
import type { Town } from "../../../city/town";

// Where somebody touches the ground it is dark: tight under the shoes, wide and faint under the hips, and all along whoever lies down.
// The shadow maps end a few steps away, so past them the sun lays one soft streak for each person as well. One draw for each kind of body.
const under={
  vertexShader:`uniform highp sampler2D troupe;uniform vec3 rest[4];uniform sampler2D groundMap;uniform vec4 field;uniform vec3 sunDir;uniform vec3 key;uniform vec3 skyTop;uniform mat4 nearMat;uniform vec4 casting;uniform float sun;uniform vec4 flier;
flat varying vec3 p0;flat varying vec3 p1;flat varying vec3 p2;flat varying vec3 p3;flat varying vec4 fall;varying vec3 world;varying vec2 q;
vec3 joint(int b,vec3 r){vec4 v=vec4(r,1.);return vec3(dot(texelFetch(troupe,ivec2(b*3,gl_InstanceID),0),v),dot(texelFetch(troupe,ivec2(b*3+1,gl_InstanceID),0),v),dot(texelFetch(troupe,ivec2(b*3+2,gl_InstanceID),0),v));}
void main(){
  p0=joint(${FOOT[0]},rest[0]);p1=joint(${FOOT[1]},rest[1]);p2=joint(${PELVIS},rest[2]);p3=joint(${NECK},rest[3]);
  float low=min(min(p0.y,p1.y),min(p2.y,p3.y)),tall=min(rest[0].y,rest[1].y)*.99,ground=low-tall;vec4 g=field.w>0.?textureLod(groundMap,(p2.xz-field.xy)*field.z,0.):vec4(0.);
  // Whoever is in the air leaves the shadow on the ground, unless a roof hides it.
  float drop=low-abs(g.a);if(field.w>0.&&drop>.4&&drop<9.)ground=abs(g.a);
  p0.y-=ground+tall;p1.y-=ground+tall;p2.y-=ground+.15;p3.y-=ground+.15;p0.y=max(0.,p0.y);p1.y=max(0.,p1.y);
  vec2 foot=(p0.xz+p1.xz)*.5,way=-sunDir.xz/max(.3,sunDir.y);way*=min(1.,1.9/length(way))*max(.25,p3.y);
  vec3 seen=(nearMat*vec4(foot.x,ground,foot.y,1.)).xyz;vec2 off=abs(seen.xy-.5);
  fall=vec4(foot+way,smoothstep(.44,.5,max(off.x,off.y))+step(casting.x,.1),0.);fall.z=min(1.,fall.z)*smoothstep(.1,.6,sun)*smoothstep(.25,1.1,key.x)*step(sunDir.y,.985);
  vec2 a=min(min(min(p0.xz,p1.xz),min(p2.xz,p3.xz)),foot+way*step(.01,fall.z))-.75,b=max(max(max(p0.xz,p1.xz),max(p2.xz,p3.xz)),foot+way*step(.01,fall.z))+.75;
  q=position.xy;world=vec3(mix(a,b,q*.5+.5),ground+min(.03,.002*distance(vec3(foot.x,ground,foot.y),cameraPosition))).xzy;// The map of the ground knows no roofs, so whoever flies says so himself.
  gl_Position=low<-.35||flier.w>0.&&length(vec3(p2.x,low,p2.z)-flier.xyz)<3.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(world,1.);
}`,
  fragmentShader:`flat varying vec3 p0;flat varying vec3 p1;flat varying vec3 p2;flat varying vec3 p3;flat varying vec4 fall;varying vec3 world;varying vec2 q;
${common}
float spot(vec3 p,float r,float k){vec2 d=world.xz-p.xz;r+=p.y*.2;return 1.-k*exp(-dot(d,d)/(r*r))/(1.+p.y*2.6);}
void main(){
  float a=spot(p0,.17,.62)*spot(p1,.17,.62)*spot(p2,.27,.6)*spot(p3,.24,.6)*spot((p2+p3)*.5,.27,.5);
  if(fall.z>.01){vec2 f=(p0.xz+p1.xz)*.5,w=fall.xy-f,d=world.xz-f;float t=clamp(dot(d,w)/max(.01,dot(w,w)),0.,1.);d-=w*t;a*=1.-.5*fall.z*exp(-dot(d,d)/(.03+.05*t))*shadowAt(world,vec3(0.,1.,0.));}
  vec2 rim=smoothstep(1.,.55,abs(q));a=(1.-a)*rim.x*rim.y*smoothstep(90.,60.,distance(world,cameraPosition));if(a<.01)discard;gl_FragColor=vec4(0.,0.,0.,a);
}`};
const known=new WeakSet<Cast>(),flier={value:new T.Vector4()};
export function soles(view:Scene,h:Town["game"]["hero"],high:boolean){
  flier.value.set(h.x,h.y,h.z,high?1:0);
  for(const c of view.people.casts.values()){
    if(known.has(c))continue;known.add(c);
    const g=new T.InstancedBufferGeometry(),b=c.fig.bones,at=(i:number)=>new T.Vector3(b[i*3],b[i*3+1],b[i*3+2]);g.setAttribute("position",new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,2,1,0,3,2]);
    const mesh=new T.Mesh(g,new T.ShaderMaterial({...under,uniforms:{...view.light,flier,troupe:{value:c.map},rest:{value:[...FOOT,PELVIS,NECK].map(at)}},transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3}));
    mesh.frustumCulled=false;mesh.renderOrder=1;mesh.onBeforeRender=()=>{g.instanceCount=c.seen};c.map.addEventListener("dispose",()=>{g.dispose();mesh.material.dispose()});
    void view.ready(mesh).then(()=>{if(!view.gone)c.group.add(mesh)});
  }
}
