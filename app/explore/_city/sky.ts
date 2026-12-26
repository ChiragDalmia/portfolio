import * as T from "./engine";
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
// Waves come in one after another, each with its own size, grow where it gets shallow and break in stretches. Height, how far through the wave, which wave, and how much of it is breaking.
export const surf=`
vec4 surf(vec2 p,float s){
  float q=s/15.+sin(p.y*.031+p.x*.02)*.16+sin(p.y*.083+1.)*.06-time*.07,id=floor(q),f=q-id,part=clamp(.62+.5*sin(p.y*.045+id*2.3)*sin(p.y*.017+id),0.,1.)*(.5+.5*fract(sin(id*91.7)*43.7));
  return vec4(pow(smoothstep(.1,.6,f),2.)*(1.-smoothstep(.6,.76,f))*part*smoothstep(-34.,-10.,s)*smoothstep(-.4,-6.,s)*.8,f,id,part*smoothstep(-15.,-7.,s));
}
// Foam that is thick closes over, and foam that is thin tears into threads and specks. Two turned layers keep it from repeating.
float lace(vec2 p,float much){
  vec2 q=mat2(.8,.6,-.6,.8)*p,bend=(texture2D(grain,q*.17).rg-.5)*.7;
  float big=texture2D(grain,p*.71+bend).g*.55+texture2D(grain,q*.47-bend).r*.45,fine=texture2D(grain,q*2.3+bend).b*.6+texture2D(grain,p*3.7).r*.4,wide=much*much*.2+much*.03;
  return (1.-smoothstep(wide*.45,wide+.02,abs(big-.5)+(fine-.5)*.16))*smoothstep(.66-.7*much,.84-.7*much,fine)*step(.02,much);
}
`;
const sea=`
varying vec3 world;
uniform vec3 swimmer;uniform sampler2D mirror;uniform mat4 mirrorMat;uniform float mirrorOn;
uniform vec4 lamps[LAMPS];uniform vec3 lamp;
${common}
#ifdef COAST
  uniform sampler2D coast;uniform vec4 coastBox;uniform float rolled;
  float shore(vec2 p){vec2 uv=(p-coastBox.xy)/coastBox.zw;vec2 e=abs(uv-.5);return max(e.x,e.y)>.499?-60.:texture2D(coast,uv).r*128.-64.;}
#else
  float shore(vec2 p){return -60.;}
#endif
${surf}
#ifdef ROLL
  varying float off;varying vec2 inland;
#endif
void main(){
  vec2 p=world.xz;
  vec3 away=world-cameraPosition;float d=length(away);vec3 v=away/d;
  float t=time;
  vec2 a=texture2D(grain,p*.0135+vec2(t*.011,t*.006)).rg-.5;
  vec2 b=texture2D(grain,p.yx*.047+vec2(-t*.019,t*.013)).gb-.5;
  vec2 c2=texture2D(grain,p*.163+vec2(t*.041,-t*.03)).ba-.5;
  // Close by, the wind's own ripples break the sun up into glitter.
  vec2 fine=texture2D(grain,p*.73+vec2(-t*.09,t*.07)).rg+texture2D(grain,p.yx*1.61+vec2(t*.12,-t*.08)).gb-1.;
  float fade=1./(1.+d*.011);
  vec2 slope=(a*.62+b*.4+c2*.3*fade)*mix(.5,.09,smoothstep(20.,320.,d))+fine*.21*smoothstep(70.,6.,d);
  #ifdef ROLL
    float s=off;vec4 w=surf(p,s);slope-=inland*(surf(p,s+.25).x-surf(p,s-.25).x)*1.7;
  #else
    float s=shore(p);vec4 w=surf(p,s);
    #ifdef COAST
      if(rolled>.5&&s>-27.&&p.x>40.&&p.x<270.&&p.y>-558.&&p.y<328.)discard;
    #endif
  #endif
  vec3 n=normalize(vec3(slope.x,1.,slope.y));
  if(dot(n,v)>-.02)n=normalize(n-v*(dot(n,v)+.02));
  float fres=.035+.965*pow(1.-clamp(-dot(v,n),0.,1.),4.4);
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
    vec3 deep=mix(vec3(.012,.07,.1),mix(vec3(.035,.15,.175),vec3(.17,.33,.29),smoothstep(-16.,-2.,s)),smoothstep(-70.,-6.,s))*light;
  #else
    vec3 deep=mix(vec3(.004,.05,.105),vec3(.02,.27,.3),shoal*.85)*light;
  #endif
  #ifdef COAST
    deep=mix(deep,vec3(.4,.36,.26)*light,smoothstep(-5.,.2,s)*.6);
  #endif
  // Crests carry a little light through the wave.
  deep+=vec3(.01,.16,.14)*light*smoothstep(-.12,.5,a.x+b.y)*(1.-shoal*.3)*smoothstep(160.,30.,d);
  deep+=vec3(.03,.16,.13)*light*smoothstep(.12,.6,w.x);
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
  // Foam is thick where a wave breaks, and what it leaves behind is torn into streaks.
  float turn=w.z*1.7,torn=texture2D(grain,vec2(p.y*.21+w.z*.37,p.x*.028)).r,gaps=smoothstep(.36,.62,texture2D(grain,p*.037+w.z*.13).r);
  vec2 q=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p*(.16+.3*fract(w.z*.37))+a*.25;
  float crest=smoothstep(.5,.62,w.y)*smoothstep(.86,.7,w.y)*w.w,trail=smoothstep(.04,.56,w.y)*step(w.y,.62)*w.w*smoothstep(.34,.66,torn)*(.25+.75*gaps);
  float wash=smoothstep(-5.5,-.4,s+(torn-.5)*4.)*(.3+.5*gaps),thick=max(crest*1.5,trail*.8);
  float foam=max(lace(q,min(thick,1.)),lace(vec2(p.x*.24,p.y*.38)+b*.2,wash))*(.66+.5*texture2D(grain,p*2.3+b*.3).r);
  float cap=smoothstep(.1,.42,a.x+b.x+c2.y*.7)*smoothstep(.48,.66,texture2D(grain,p*.62+vec2(t*.03,t*.02)).b*.5+texture2D(grain,mat2(.8,.6,-.6,.8)*p*.37-t*.02).r*.5);
  c=mix(c,(key*shade*.6+skyTop)*.74,clamp(foam,0.,.88));
  c+=(key*shade*.4+skyTop)*cap*.16*smoothstep(110.,12.,d);
  // Far water is a mirror for the sky just above it.
  c=mix(c,skyColor(normalize(vec3(v.x,.07,v.z)))*.86,smoothstep(60.,560.,d)*.62);
  float clear=1.;
  #ifdef COAST
    clear=max(clamp(foam,0.,1.),smoothstep(.2,-4.6,s));
  #endif
  #ifdef ROLL
    clear*=smoothstep(-34.,-28.,s)*smoothstep(.05,-1.6,s);
  #endif
  // Close to whoever swims, what is under the surface shows through.
  clear*=1.-swimmer.z*smoothstep(1.6,.3,length(p-swimmer.xy));
  gl_FragColor=emit(fogged(c,world),clear);
}
`;

// The dome and the sea, for the city and for every circuit.
export function heavens(light:Light&Mirrored,fine:boolean,coast?:{map:T.Texture;box:T.Vector4}){
  const uniforms={...light,cover:{value:0},night:{value:0},rush:{value:0},
    moonDir:{value:new T.Vector3(-.42,.68,.6).normalize()},trueSun:{value:new T.Vector3(0,1,0)},coast:{value:coast?.map??null},rolled:{value:0},swimmer:{value:new T.Vector3()},coastBox:{value:coast?.box??new T.Vector4()}};
  const defines:Record<string,number>={LAMPS:8,...coast?{COAST:1}:{},...fine?{SOFT:1}:{}};
  const dome=new T.Mesh(new T.SphereGeometry(983,32,18),new T.ShaderMaterial({vertexShader:v,fragmentShader:sky,uniforms,defines,
    depthWrite:false,side:T.BackSide}));
  dome.renderOrder=-4;dome.frustumCulled=false;dome.layers.enable(MIRROR);
  const water=new T.Mesh(new T.PlaneGeometry(4600,3700),new T.ShaderMaterial({vertexShader:v,fragmentShader:sea,uniforms,defines,transparent:!!coast}));
  // What is behind the legs of whoever swims: a bowl of deep water that hangs under the surface and goes along. It is made after the first picture.
  const pool=()=>{const o=new T.Mesh(new T.SphereGeometry(1.9,20,8,0,Math.PI*2,Math.PI/2,Math.PI/2),new T.ShaderMaterial({vertexShader:v,fragmentShader:`varying vec3 world;${common}
void main(){gl_FragColor=emit(fogged(mix(vec3(.018,.1,.125),vec3(.004,.03,.05),clamp(-world.y/1.9,0.,1.))*(key*max(0.,sunDir.y)*.8+skyTop*.9),world),1.);}`,uniforms,defines,side:T.BackSide}));o.visible=false;o.position.y=.005;return o};
  water.rotation.x=-Math.PI/2;water.position.y=.012;water.renderOrder=coast?-1:3;
  return {uniforms,dome,water,pool};
}
