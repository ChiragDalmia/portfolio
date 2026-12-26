import * as T from "./engine";
import type { Light } from "./rig";
import { MIRROR } from "./daylight";
import { common } from "./shading";
import type { Mirrored } from "./rig";

export const v=`
varying vec3 world;
void main(){
  world=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}
`;
// Clouds are layered noise on a curved ceiling, lit by comparing the density
// here with the density a step toward the sun.
const sky=`
varying vec3 world;
uniform float cover;uniform float night;uniform float rush;uniform vec3 moonDir;uniform vec3 trueSun;
${common}
float star(vec2 p){
  vec2 g=floor(p);
  float n=fract(sin(dot(g,vec2(49.71,166.13)))*13841.25);
  return step(.974,n)*smoothstep(.16,0.,length(fract(p)-.5))*max(0.,.45+.55*sin(time*(.8+n*2.)+n*400.))*(n-.96)*32.;
}
// Each size of billow is turned a little from the last, so the noise never shows its grid.
float puffs(vec2 p){
  const mat2 turn=mat2(.8,.6,-.6,.8);
  float s=texture2D(grain,p*.021).r*.5;p=turn*p;s+=texture2D(grain,p*.049+.31).r*.27;p=turn*p;
  s+=texture2D(grain,p*.117+.7).g*.14;p=turn*p;return s+texture2D(grain,p*.31+.13).b*.09;
}
void main(){
  vec3 v=normalize(world-cameraPosition);
  float up=max(0.,v.y);
  vec3 c=skyColor(vec3(v.x,up,v.z));
  float veil=0.;
  if(v.y>.012){
    vec2 p=v.xz/(v.y+.2)*3.1+vec2(time*.009,time*.0032);
    float shut=smoothstep(.6,1.,cover),low=mix(.56,.34,cover)-.3*shut,d=puffs(p),mass=max(0.,d-low);
    // Beer's law through the cloud, then toward the sun, with a bright silver lining.
    vec2 lit=normalize(sunDir.xz+vec2(.0001));
    float deep=max(0.,puffs(p+lit*.5)-low)+max(0.,puffs(p+lit*1.3)-low)*1.3,horizon=smoothstep(.012,.16,v.y);
    veil=(1.-exp(-mass*26.))*horizon;
    float light=exp(-deep*7.)*(.55+.45*(1.-exp(-mass*16.)));
    float rim=pow(max(dot(v,sunDir),0.),8.)*exp(-mass*14.)*step(.02,sun);
    vec3 cloud=mist*.42+zenith*.3+skyTop*.16+key*light*.46+glow*rim*1.6;cloud*=mix(1.,.45+.8*d,shut);
    c=mix(c,mix(mist,cloud,.35+.65*horizon),veil);
    float wisp=smoothstep(.5,.85,texture2D(grain,v.xz/(v.y+.35)*vec2(.09,.32)+time*.0004).r);
    c+=(mist*.3+key*.06)*wisp*(1.-veil)*horizon*.5;
  }
  float disc=dot(v,trueSun);
  c+=glow*(smoothstep(.99982,.99990,disc)*26.+pow(max(0.,disc),3200.)*3.4+pow(max(0.,disc),380.)*.75)*(1.-veil*.93)*step(-.02,v.y);
  float open=night*(1.-veil);
  float moon=dot(v,moonDir);
  float crater=texture2D(grain,v.xy*5.).g;
  c+=vec3(.86,.92,1.)*(smoothstep(.99955,.99968,moon)*(1.7+crater*.8)+pow(max(0.,moon),700.)*.16)*night*(1.-veil*.8);
  vec2 dome=vec2(atan(v.z,v.x)*46.,asin(clamp(v.y,-1.,1.))*46.);
  c+=vec3(.82,.9,1.)*(star(dome)+star(dome*1.7+9.)*.6)*open*(1.-smoothstep(.01,.09,rush))*smoothstep(.03,.34,v.y);
  gl_FragColor=emit(c,1.);
}
`;
// The sea of the first moments and of the circuits. The city's own stands up in waves once ocean.ts is here.
const sea=`
varying vec3 world;
uniform sampler2D mirror;uniform mat4 mirrorMat;uniform float mirrorOn;
uniform vec4 lamps[LAMPS];uniform vec3 lamp;
${common}
#ifdef COAST
  uniform sampler2D coast;uniform vec4 coastBox;
#endif
void main(){
  vec2 p=world.xz;
  vec3 away=world-cameraPosition;float d=length(away),t=time,s=-60.;vec3 v=away/d;
  vec2 a=texture2D(grain,vec2(p.x*.029+t*.02,p.y*.013)).rg-.5,b=texture2D(grain,p*.083+vec2(t*.031,t*.009)).gb-.5,c2=texture2D(grain,p.yx*.27+vec2(-t*.05,t*.04)).ba-.5;
  // Close by, the wind's own ripples break the sun up into glitter.
  vec2 fine=texture2D(grain,p*.73+vec2(-t*.09,t*.07)).rg+texture2D(grain,p.yx*1.61+vec2(t*.12,-t*.08)).gb-1.;
  vec2 slope=(a*.4+b*.5+c2*.4)*mix(.36,.1,smoothstep(20.,320.,d))+fine*.2*smoothstep(70.,6.,d);
  #ifdef COAST
    vec2 uv=(p-coastBox.xy)/coastBox.zw,e=abs(uv-.5);if(max(e.x,e.y)<.499)s=texture2D(coast,uv).r*128.-64.;
  #endif
  vec3 n=normalize(vec3(slope.x,1.,slope.y));
  if(dot(n,v)>-.02)n=normalize(n-v*(dot(n,v)+.02));
  // Far off, waves too small to see still keep the water from being a clean mirror.
  float rough=mix(.03,.16,smoothstep(10.,300.,d)),fres=.02+.98*pow(1.-clamp(-dot(v,n),0.,1.),5.*exp(-2.69*rough))/(1.+22.7*pow(rough,1.5));
  vec3 r=reflect(v,n);r.y=abs(r.y)+rough*.9;
  vec3 image=skyColor(normalize(r));
  if(mirrorOn>.5){
    vec4 m=mirrorMat*vec4(world,1.);
    vec2 uv=clamp(m.xy/m.w+slope*vec2(.22,.42)*clamp(d*.06,.25,1.),vec2(.002),vec2(.998));
    vec4 still=texture2D(mirror,uv);
    image=mix(image,still.rgb,still.a);
  }
  vec3 light=key*max(0.,sunDir.y)*.8+skyTop*.9,deep=mix(vec3(.0035,.03,.052),mix(vec3(.028,.135,.16),vec3(.17,.33,.29),smoothstep(-16.,-2.,s)),smoothstep(-64.,-7.,s)*(.35+.65*smoothstep(-60.,-14.,s)));
  deep=mix(deep,vec3(.4,.36,.26),smoothstep(-5.,.2,s)*.6)*light;
  float shade=shadowAt(vec3(world.x,.05,world.z),vec3(0.,1.,0.));
  vec3 c=mix(deep*(.55+.45*shade),image,fres);
  float glint=pow(max(dot(n,normalize(sunDir-v)),0.),mix(620.,140.,smoothstep(30.,500.,d)))*step(.02,sunDir.y);
  c+=key*glint*(4.5+6.*smoothstep(.3,.0,sunDir.y))*shade;
  for(int i=0;i<LAMPS;i++){
    vec4 l=lamps[i];if(l.w<=0.)break;
    vec3 to=normalize(l.xyz-world);
    c+=lamp*l.w*pow(max(dot(normalize(to-v),n),0.),220.)*1.4*smoothstep(60.,8.,length(l.xyz-world));
  }
  float clear=1.;
  #ifdef COAST
    float foam=smoothstep(.5,.75,texture2D(grain,p*.31+b*.2).g+.35*smoothstep(2.6,0.,abs(s+1.8+a.x*6.)));
    foam*=smoothstep(-6.,-2.,s);c=mix(c,(key*shade*.6+skyTop)*.74,foam*.8);clear=max(foam,smoothstep(.2,-4.6,s));
  #endif
  gl_FragColor=emit(fogged(c,world),clear);
}
`;

// The dome and the sea, for the city and for every circuit.
export function heavens(light:Light&Mirrored,fine:boolean,coast?:{map:T.Texture;box:T.Vector4}){
  const uniforms={...light,cover:{value:0},night:{value:0},rush:{value:0},
    moonDir:{value:new T.Vector3(-.42,.68,.6).normalize()},trueSun:{value:new T.Vector3(0,1,0)},coast:{value:coast?.map??null},rolled:{value:0},heave:{value:new T.Vector4()},dip:{value:new T.Vector2()},swimmer:{value:new T.Vector3()},coastBox:{value:coast?.box??new T.Vector4()}};
  const defines:Record<string,number>={LAMPS:8,...coast?{COAST:1}:{},...fine?{SOFT:1}:{}};
  const dome=new T.Mesh(new T.SphereGeometry(983,32,18),new T.ShaderMaterial({vertexShader:v,fragmentShader:sky,uniforms,defines,
    depthWrite:false,side:T.BackSide}));
  dome.renderOrder=-4;dome.frustumCulled=false;dome.layers.enable(MIRROR);
  const water=new T.Mesh(new T.PlaneGeometry(4600,3700),new T.ShaderMaterial({vertexShader:v,fragmentShader:sea,uniforms,defines,transparent:!!coast}));
  water.rotation.x=-Math.PI/2;water.position.y=.012;water.renderOrder=coast?-1:3;
  return {uniforms,dome,water};
}
