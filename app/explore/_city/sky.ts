import * as T from "three";
import type { Light } from "./rig";
import { MIRROR } from "./daylight";
import { common } from "./shading";
import type { Mirrored } from "./rig";

const v=`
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
uniform float cover;uniform float aurora;uniform float night;uniform vec3 moonDir;uniform vec3 trueSun;uniform float overcast;
${common}
float star(vec2 p){
  vec2 g=floor(p);
  float n=fract(sin(dot(g,vec2(49.71,166.13)))*13841.25);
  return step(.974,n)*smoothstep(.16,0.,length(fract(p)-.5))*(.45+.55*sin(time*(.8+n*2.)+n*400.))*(n-.96)*32.;
}
float puffs(vec2 p){
  vec4 a=texture2D(grain,p*.055),b=texture2D(grain,p*.17+.31),c=texture2D(grain,p*.53+.7);
  return a.r*.58+b.g*.27+c.b*.15;
}
void main(){
  vec3 v=normalize(world-cameraPosition);
  float up=max(0.,v.y);
  vec3 c=skyColor(vec3(v.x,up,v.z));
  float veil=0.;
  if(v.y>.012){
    vec2 p=v.xz/(v.y+.16)*1.35+vec2(time*.0045,time*.0016);
    float low=mix(.53,.3,cover),d=puffs(p);
    float mass=smoothstep(low,low+.17,d);
    vec2 lit=normalize(sunDir.xz+vec2(.0001))*.34;
    float edge=clamp((d-puffs(p+lit))*3.4+.52,0.,1.);
    float horizon=smoothstep(.012,.13,v.y);
    veil=mass*horizon*mix(.9,.97,cover);
    vec3 shade=mix(mist*.62+zenith*.2,mist*.34,overcast);
    vec3 bright=mist*.45+key*mix(.86,.3,overcast)+glow*.24;
    float rim=pow(max(dot(v,sunDir),0.),6.)*(1.-smoothstep(.2,.95,mass))*step(.02,sun);
    vec3 cloud=mix(shade,bright,smoothstep(.1,.9,edge)*(1.-.38*smoothstep(low+.1,low+.36,d)))+glow*rim*1.5;
    c=mix(c,cloud,veil);
  }
  float disc=dot(v,trueSun);
  c+=glow*(smoothstep(.99885,.9992,disc)*16.+pow(max(0.,disc),900.)*2.6)*(1.-veil*.93)*step(-.02,v.y);
  float open=night*(1.-veil)*(1.-overcast);
  float moon=dot(v,moonDir);
  float crater=texture2D(grain,v.xy*5.).g;
  c+=vec3(.86,.92,1.)*(smoothstep(.99955,.99968,moon)*(1.7+crater*.8)+pow(max(0.,moon),700.)*.16)*night*(1.-veil*.8)*(1.-overcast);
  vec2 dome=vec2(atan(v.z,v.x)*46.,asin(clamp(v.y,-1.,1.))*46.);
  c+=vec3(.82,.9,1.)*(star(dome)+star(dome*1.7+9.)*.6)*open*smoothstep(.03,.34,v.y);
  // Curtains hang from a wandering ribbon and fade upward, all in view.
  if(aurora>.01&&v.y>.03){
    float a=atan(v.z,v.x);
    vec3 band=vec3(0.);
    for(int i=0;i<3;i++){
      float f=float(i);
      float line=.13+f*.07+.055*sin(a*(2.+f)+time*.05+f*2.1)+.03*sin(a*(7.-f)+time*.09);
      float t=v.y-line;
      float fold=.45+.55*texture2D(grain,vec2(a*1.9+f*.37+time*.004,time*.006+f*.2)).r;
      float ray=.6+.4*texture2D(grain,vec2(a*7.3+time*.012,f*.31)).g;
      band+=mix(vec3(.09,.95,.55),vec3(.48,.2,.95),clamp(t*3.1,0.,1.))*smoothstep(0.,.018,t)*exp(-max(t,0.)*8.5)*fold*ray*(1.-f*.22);
    }
    c+=band*aurora*(1.-veil*.75);
  }
  gl_FragColor=emit(c,1.);
}
`;
const sea=`
varying vec3 world;
uniform sampler2D mirror;uniform mat4 mirrorMat;uniform float mirrorOn;
uniform float rainfall;uniform float calm;uniform vec4 lamps[LAMPS];uniform vec3 lamp;
${common}
float oval(vec2 p,vec2 c,vec2 r){return (1.-length((p-c)/r))*min(r.x,r.y);}
#ifdef COAST
  uniform sampler2D coast;uniform vec4 coastBox;
  float shore(vec2 p){vec2 uv=(p-coastBox.xy)/coastBox.zw;vec2 e=abs(uv-.5);return max(e.x,e.y)>.499?-60.:texture2D(coast,uv).r*128.-64.;}
#else
float shore(vec2 p){
  #ifdef OPEN
    return -60.;
  #endif
  float quay=432.+6.*sin(p.x*.032);
  float coast=p.x<-411.?232.+10.*sin(p.x*.026):p.x>395.?699.+6.*sin(p.x*.034):quay;
  float land=max(coast-p.y,max(min(p.x+413.,quay-p.y),min(p.x-392.,700.-p.y)));
  land=max(land,max(oval(p,vec2(-732.,457.),vec2(210.,79.)),oval(p,vec2(-886.,516.),vec2(71.,25.))));
  return max(land,max(oval(p,vec2(-600.,512.),vec2(56.,38.)),max(oval(p,vec2(-384.,620.),vec2(70.,38.)),oval(p,vec2(119.,644.),vec2(58.,33.)))));
}
#endif
void main(){
  vec2 p=world.xz;
  vec3 away=world-cameraPosition;float d=length(away);vec3 v=away/d;
  float t=time;
  vec2 a=texture2D(grain,p*.0135+vec2(t*.011,t*.006)).rg-.5;
  vec2 b=texture2D(grain,p.yx*.047+vec2(-t*.019,t*.013)).gb-.5;
  vec2 c2=texture2D(grain,p*.163+vec2(t*.041,-t*.03)).ba-.5;
  float fade=1./(1.+d*.011);
  vec2 slope=(a*.62+b*.4+c2*.3*fade)*mix(.52,.24,smoothstep(20.,420.,d))*calm;
  vec3 n=normalize(vec3(slope.x,1.,slope.y));
  if(dot(n,v)>-.02)n=normalize(n-v*(dot(n,v)+.02));
  float fres=.035+.965*pow(1.-clamp(-dot(v,n),0.,1.),4.4);
  float s=shore(p);
  vec3 r=reflect(v,n);r.y=abs(r.y);
  vec3 image=skyColor(normalize(r));
  if(mirrorOn>.5){
    vec4 m=mirrorMat*vec4(world.x,world.y,world.z,1.);
    vec2 uv=clamp(m.xy/m.w+slope*vec2(.22,.42)*clamp(d*.06,.25,1.),vec2(.002),vec2(.998));
    vec4 still=texture2D(mirror,uv);
    image=mix(image,still.rgb,still.a);
  }
  float shoal=smoothstep(-34.,-1.,s);
  vec3 light=key*max(0.,sunDir.y)*.8+skyTop*.9;
  #ifdef COAST
    vec3 deep=mix(vec3(.005,.085,.16),mix(vec3(.012,.3,.36),vec3(.12,.62,.55),smoothstep(-14.,-.5,s)),smoothstep(-95.,-3.,s))*light;
  #else
    vec3 deep=mix(vec3(.004,.05,.105),vec3(.02,.27,.3),shoal*.85)*light;
  #endif
  // Crests carry a little light through the wave.
  deep+=vec3(.01,.16,.14)*light*smoothstep(.02,.3,a.x+b.y)*(1.-shoal*.3);
  float shade=shadowAt(vec3(world.x,.05,world.z),vec3(0.,1.,0.));
  #ifdef COAST
    fres*=.74;
  #endif
  vec3 c=mix(deep*(.55+.45*shade),image,fres*.93);
  vec3 h=normalize(sunDir-v);
  float glint=pow(max(dot(n,h),0.),mix(620.,140.,smoothstep(30.,500.,d)))*step(.02,sunDir.y);
  c+=key*glint*(4.5+6.*smoothstep(.3,.0,sunDir.y))*shade;
  for(int i=0;i<LAMPS;i++){
    vec4 l=lamps[i];if(l.w<=0.)break;
    vec3 to=normalize(l.xyz-world);
    c+=lamp*l.w*pow(max(dot(normalize(to-v),n),0.),220.)*1.4*smoothstep(60.,8.,length(l.xyz-world));
  }
  // Two foam fronts roll up to the sand and break against walls and piers.
  float churn=texture2D(grain,p*.09+vec2(t*.013,-t*.02)).r,lace=texture2D(grain,p*.31-vec2(t*.02,0.)).g;
  float swell=s+churn*5.-2.6;
  float roll=fract(swell*.11-t*.075);
  float foam=smoothstep(-1.5,-.1,s+churn*1.7-.5)*smoothstep(.2,.55,lace+.24);
  foam+=smoothstep(.86,.97,roll)*smoothstep(-15.,-3.,s)*smoothstep(.36,.62,lace);
  float cap=smoothstep(.1,.42,a.x+b.x+c2.y*.7)*smoothstep(.5,.74,texture2D(grain,p*.62+vec2(t*.03,t*.02)).b);
  c=mix(c,(key*shade*.62+skyTop)*.92,clamp(foam,0.,.92));
  c+=(key*shade*.4+skyTop)*cap*.16*smoothstep(110.,12.,d)*calm;
  if(rainfall>.02&&d<46.){
    vec2 q=p*1.7,cell=floor(q);
    float seed=fract(sin(dot(cell,vec2(12.98,78.23)))*4375.5),age=fract(t*1.4+seed);
    float ring=length(fract(q)-.5-(vec2(seed,fract(seed*7.))-.5)*.4);
    c+=skyTop*smoothstep(.05,0.,abs(ring-age*.42))*(1.-age)*rainfall*.7;
  }
  gl_FragColor=emit(fogged(c,world),1.);
}
`;

// The dome and the sea, for the city and for every circuit.
export function heavens(light:Light&Mirrored,fine:boolean,open=false,coast?:{map:T.Texture;box:T.Vector4}){
  const uniforms={...light,cover:{value:0},overcast:{value:0},aurora:{value:0},night:{value:0},rainfall:{value:0},calm:{value:1},
    moonDir:{value:new T.Vector3(-.42,.68,.6).normalize()},trueSun:{value:new T.Vector3(0,1,0)},coast:{value:coast?.map??null},coastBox:{value:coast?.box??new T.Vector4()}};
  const defines:Record<string,number>={LAMPS:8,...coast?{COAST:1}:{},...fine?{SOFT:1}:{},...open?{OPEN:1}:{}};
  const dome=new T.Mesh(new T.SphereGeometry(983,32,18),new T.ShaderMaterial({vertexShader:v,fragmentShader:sky,uniforms,defines,
    depthWrite:false,side:T.BackSide}));
  dome.renderOrder=-4;dome.frustumCulled=false;dome.layers.enable(MIRROR);
  const water=new T.Mesh(new T.PlaneGeometry(4600,3700),new T.ShaderMaterial({vertexShader:v,fragmentShader:sea,uniforms,defines}));
  water.rotation.x=-Math.PI/2;water.position.y=.012;water.renderOrder=3;
  return {uniforms,dome,water};
}
