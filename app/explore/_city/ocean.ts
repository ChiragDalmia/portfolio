import type { Game,Vehicle } from "../../../city/game";
import { shore } from "../../../city/land";
import { specs,speed,swell } from "../../../city/ride";
import { clamp,random,smooth } from "../../../city/spatial";
import * as T from "./engine";
import { common } from "./shading";

// The swell that runs in from the open sea: the way it goes, how long it is from crest to crest and how high, both in metres. A picture and a hull read the same table, so a boat sits in the water that is drawn.
const trains=[[-.96,.28,46,.46],[-.78,-.63,29,.36],[-.99,-.12,17.5,.23],[-.62,.78,11.5,.125],[-.9,-.44,7.2,.062]];
const f=(n:number)=>n.toFixed(4),pace=(k:number)=>Math.sqrt(9.81*k)*.9;
// "heave" holds how high the sea stands in all and where the swimmer is. "dip" how far the sea is let down round him, and how flat it lies there.
export const tide=/* glsl */`
uniform vec4 heave;uniform vec2 dip;
const vec4 runs[${trains.length}]=vec4[](${trains.map(([x,z,l,h])=>`vec4(${f(x)},${f(z)},${f(Math.PI*2/l)},${f(h)})`).join()});
float force(vec2 p,float s){return heave.x*smoothstep(-22.,-58.,s)*(.62+.38*smoothstep(200.,420.,p.x));}
// Height, slope, and how much of it is too small for steps this wide. Crests bend and come in groups, and are sharper than the troughs.
vec4 tide(vec2 p,float wide){
  vec4 o=vec4(0.);
  for(int i=0;i<${trains.length};i++){
    vec4 w=runs[i];float n=float(i),l=6.2832/w.z,keep=smoothstep(l*.36,l*.13,wide);
    float a=w.w*(.66+.34*sin(dot(p,vec2(w.x*.6-w.y,w.y*.6+w.x))*.026+n*1.9-time*.13)),q=w.z*dot(w.xy,p)-sqrt(9.81*w.z)*.9*time+1.1*sin(dot(p,vec2(-w.y,w.x))*(.021+.009*n)+n*2.),e=exp(sin(q)-1.)*2.3;
    o.x+=a*(e-1.072)*keep;o.yz+=a*e*cos(q)*w.z*w.xy*keep;o.w+=a*a*w.z*w.z*.5*(1.-keep*keep);
  }
  return o;
}
float lifted(vec2 p,float s,float wide){float k=force(p,s),e=length(p-heave.yz);return k<=0.?0.:(tide(p,wide).x*k-dip.x*smoothstep(40.,3.,e))*(1.-dip.y*smoothstep(4.5,1.2,e));}
`;
// One square of wind waves that joins up with itself: slopes in red and green, height in blue. Sixty small trains, all but a few running with the wind.
export function ripples(){
  const n=256,sum=new Float32Array(n*n*3),r=random(83),curve=Array.from({length:n},(_,i)=>{const a=i/n*Math.PI*2,e=Math.exp(1.15*(Math.sin(a)-1));return [e,e*1.15*Math.cos(a)]});
  for(let w=0;w<60;w++){
    const size=3*2**(4.1*w/60),turn=(r()+r()+r()-1.5)*1.5,x=Math.round(Math.cos(turn)*size),z=Math.round(Math.sin(turn)*size),l=Math.hypot(x,z)||1,from=Math.floor(r()*n),k=size**-.12;
    for(let j=0,o=0;j<n;j++)for(let i=0;i<n;i++,o+=3){const [h,d]=curve[x*i+z*j+from&255];sum[o]+=d*x/l*k;sum[o+1]+=d*z/l*k;sum[o+2]+=(h-.5)/l*4}
  }
  const map=new T.DataTexture(Uint8Array.from({length:n*n*4},(_,i)=>i%4<3?clamp(128+sum[(i>>2)*3+i%4]*22,0,255):255),n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=8;map.needsUpdate=true;return map;
}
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
// Foam is thick or thin, never cut out: bubbles in a soft cloud that tears as it thins.
export const froth=/* glsl */`
float froth(vec2 p,float much){
  const mat2 turn=mat2(.8,.6,-.6,.8);vec2 q=turn*p,o=(texture2D(grain,p*.23).rg-.5)*.5;
  float n=texture2D(grain,q*.36+o).g*.5+texture2D(grain,p*1.07-o).b*.32+texture2D(grain,turn*q*2.9).r*.18;
  n=clamp((n-.5)*2.1+.5,0.,1.);much=clamp(much,0.,1.);
  return smoothstep(1.-much,1.55-much*.75,n+much*.18)*(.62+.38*smoothstep(.3,.75,texture2D(grain,q*2.1-o).b))*smoothstep(0.,.12,much);
}
`;
export const stand=/* glsl */`
varying vec3 world;varying float tall;
uniform float time;uniform sampler2D grain;uniform sampler2D coast;uniform vec4 coastBox;
${tide}
void main(){
  // The net goes with the lens: fine at your feet, coarse out at the horizon.
  vec2 p=cameraPosition.xz+position.xz,uv=(p-coastBox.xy)/coastBox.zw,e=abs(uv-.5);float s=max(e.x,e.y)>.499?-60.:texture2D(coast,uv).r*128.-64.;
  tall=lifted(p,s,position.y);world=vec3(p.x,.012+tall,p.y);gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
export const swimmers=10;
export const deepsea=/* glsl */`
varying vec3 world;
uniform vec4 lamps[LAMPS];uniform vec3 lamp;uniform sampler2D coast;uniform vec4 coastBox;uniform float rolled;uniform vec4 swimmers[${swimmers*2}];uniform sampler2D ripples;
${common}
float shore(vec2 p){vec2 uv=(p-coastBox.xy)/coastBox.zw;vec2 e=abs(uv-.5);return max(e.x,e.y)>.499?-60.:texture2D(coast,uv).r*128.-64.;}
${surf}
${tide}
${froth}
#ifdef ROLL
  varying float off;varying vec2 inland;const float tall=0.;
#else
  varying float tall;
#endif
void main(){
  vec2 p=world.xz,px=vec2(length(dFdx(p)),length(dFdy(p)));vec3 toward=world-cameraPosition;float d=length(toward),wide=max(px.x,px.y),t=time;vec3 v=toward/d;
  #ifdef ROLL
    float s=off;
  #else
    float s=shore(p);
    if(rolled>.5&&s>-27.&&p.x>40.&&p.x<270.&&p.y>-558.&&p.y<328.)discard;
  #endif
  vec4 w=surf(p,s);float k=force(p,s);vec4 big=tide(p,wide);
  // Wind on the water: gusts that roughen it in long patches, and small waves in three sizes that run with the swell.
  float gust=.72+.56*texture2D(grain,vec2(p.x*.0061+t*.004,p.y*.0037)).r+.5*murk.w;
  const mat2 m0=mat2(.966,-.259,.259,.966),m1=mat2(.94,.342,-.342,.94);
  vec2 a=texture2D(ripples,p*.041+vec2(t*.055,t*.008)).rg-.5,b=(texture2D(ripples,m0*p*.127+vec2(t*.12,-t*.03)).rg-.5)*m0,c0=(texture2D(ripples,m1*p*.39+vec2(t*.21,t*.05)).rg-.5)*m1;
  vec2 slope=big.yz*k+(a*.36+b*.32+c0*.24*smoothstep(60.,12.,d))*gust;
  #ifdef ROLL
    slope=mix(slope,slope*.7,smoothstep(-20.,-4.,s))+inland*(surf(p,s+.25).x-surf(p,s-.25).x)*1.7;
  #endif
  // What is too small to draw still makes the water rough, and rough water mirrors less at the edge of the eye.
  float rough=sqrt(.0011*gust+big.w*k*k+.0042*gust*gust*smoothstep(.05,2.6,wide)),facing;
  vec3 n=normalize(vec3(-slope.x,1.,-slope.y));if(dot(n,v)>-.02)n=normalize(n-v*(dot(n,v)+.02));facing=clamp(-dot(v,n),0.,1.);
  float fres=.02+.98*pow(1.-facing,5.*exp(-2.69*rough))/(1.+22.7*pow(rough,1.5));
  vec3 r=reflect(v,n);r.y=abs(r.y)+rough*.9;r=normalize(r);vec3 image=skyColor(r);
  vec3 light=key*max(0.,sunDir.y)*.8+skyTop*.9;float cover=shadowAt(vec3(p.x,world.y+.05,p.y),vec3(0.,1.,0.));
  // Blue where it is deep, green where the sand under it sends light back.
  vec3 deep=mix(vec3(.0035,.03,.052),mix(vec3(.028,.135,.16),vec3(.17,.33,.29),smoothstep(-16.,-2.,s)),smoothstep(-64.,-7.,s)*(.35+.65*smoothstep(-60.,-14.,s)));
  // The thin top of a wave lets the light through, most of all against the sun.
  float back=.35+.65*pow(max(0.,dot(normalize(v.xz+1e-5),normalize(sunDir.xz+1e-5))),2.);
  deep+=vec3(.012,.115,.105)*(smoothstep(.0,.75,tall)*.55+max(0.,dot(slope,normalize(v.xz+1e-5)))*.9)*back*k+vec3(.03,.16,.13)*smoothstep(.12,.6,w.x);
  deep=mix(deep*light,vec3(.4,.36,.26)*light,smoothstep(-5.,.2,s)*.6);
  // A body goes on under the surface: darker, bent by the ripples, and lost a metre down.
  vec3 down=refract(v,normalize(vec3(-slope.x*1.6,1.,-slope.y*1.6)),.752);
  for(int i=0;i<${swimmers};i++){
    vec4 a4=swimmers[i*2],b4=swimmers[i*2+1];if(a4.w<=0.)break;vec3 o=world-a4.xyz,w3=b4.xyz-a4.xyz;if(dot(o,o)>12.)continue;
    float e=dot(down,w3),l=dot(w3,w3),s1=clamp((dot(w3,o)-e*dot(down,o))/max(.001,l-e*e),0.,1.),deepness=max(0.,dot(w3*s1-o,down)),off3=length(o+down*deepness-w3*s1),thick=a4.w*mix(1.,.5,s1);
    deep=mix(deep,mix(mix(vec3(.03,.05,.085),vec3(.42,.25,.17),min(b4.w,1.)),vec3(.16,.06,.34),max(0.,b4.w-1.))*light*(1.-.45*s1),smoothstep(thick+.05,thick-.07,off3)*exp(-deepness*1.15)*.9*(1.-.5*s1*s1));
  }
  vec3 c=mix(deep*(.5+.5*cover),image,fres);
  // The sun breaks into sparks close by and lies in one broad path further off.
  float lobe=2./(.0012+2.*rough*rough);c+=key*pow(max(0.,dot(n,normalize(sunDir-v))),lobe)*min(9.,lobe*.02)*(.25+1.6*fres)*step(.02,sunDir.y)*cover;
  for(int i=0;i<LAMPS;i++){vec4 l=lamps[i];if(l.w<=0.)break;vec3 to=normalize(l.xyz-world);c+=lamp*l.w*pow(max(dot(normalize(to-v),n),0.),220.)*1.4*smoothstep(60.,8.,length(l.xyz-world));}
  // Foam is thick where a wave breaks on the sand, and what it leaves behind is torn into streaks.
  float turn=w.z*1.7,torn=texture2D(grain,vec2(p.y*.21+w.z*.37,p.x*.028)).r,gaps=smoothstep(.36,.62,texture2D(grain,p*.037+w.z*.13).r);
  vec2 q=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p*(.16+.3*fract(w.z*.37));
  float crest=smoothstep(.5,.62,w.y)*smoothstep(.86,.7,w.y)*w.w,trail=smoothstep(.04,.56,w.y)*step(w.y,.62)*w.w*smoothstep(.34,.66,torn)*(.25+.75*gaps),wash=smoothstep(-5.5,-.4,s+(torn-.5)*4.)*(.3+.5*gaps),thick=max(crest*1.5,trail*.8);
  float foam=max(lace(q,min(thick,1.)),lace(vec2(p.x*.24,p.y*.38)+b*.1,wash))*(.66+.5*texture2D(grain,p*2.3+b*.1).r);
  // It thins to lace before the sand cuts the water off in a straight line.
  foam*=smoothstep(.1,-1.9,s+1.4+(texture2D(grain,p*.31).r+texture2D(grain,p*.09).r-1.)*3.2);
  // Out at sea a crest that grows too steep tips over, and drags its foam down its back.
  float caps=0.;for(int i=1;i<4;i++){
    vec4 g=runs[i];float z=float(i),y=g.z*dot(g.xy,p)-sqrt(9.81*g.z)*.9*t+1.1*sin(dot(p,vec2(-g.y,g.x))*(.021+.009*z)+z*2.),age=fract((1.75-y+(texture2D(grain,p*.13+z*.4).r-.5)*2.4)/6.2832),spot=texture2D(grain,p*(.0085+.004*z)+vec2(t*.0021,z*.37)).r+.25*(texture2D(grain,p*.05+z*.21).g-.5);
    caps=max(caps,smoothstep(.66-.2*murk.w,.86-.12*murk.w,spot)*(exp(-age*7.5)+smoothstep(.965,1.,age)));
  }
  caps*=k*smoothstep(500.,120.,d);float froths=froth(p*.8+big.yz*2.,caps*.95);
  c=mix(c,mix(c,vec3(.2,.42,.42)*light,.5),caps*.45*(1.-froths));
  vec3 white=(key*(.3+.5*max(0.,dot(n,sunDir)))*cover+skyTop)*.72;foam=max(clamp(foam,0.,.88),froths*.9);c=mix(c,white,foam);
  float clear=max(clamp(foam,0.,1.),smoothstep(.2,-4.6,s));
  #ifdef ROLL
    clear*=smoothstep(-34.,-28.,s)*smoothstep(.05,-1.6,s);
  #endif
  gl_FragColor=emit(fogged(c,world),clear);
}
`;
// Rings round the lens, each a little wider than the last. The height of a point is how far it is to the next.
export function net(small:boolean){
  const part=small?.08:.05,n=small?72:112,first=small?.8:.5,pos=[0,first,0],index:number[]=[];let r=0,step=first,row=0;
  while(r<2600){r+=step;step=r<290?Math.max(first,r*part):r*.45;for(let i=0;i<n;i++){const a=i/n*Math.PI*2;pos.push(Math.sin(a)*r,Math.max(first,r*part),Math.cos(a)*r)}
    for(let i=0;i<n;i++){const j=(i+1)%n,a=1+row*n,b=a-n;if(row)index.push(b+i,a+i,a+j,b+i,a+j,b+j);else index.push(0,a+i,a+j)}row++}
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setIndex(index);return g;
}
type Swim={sky:{uniforms:{rolled:{value:number};heave:{value:T.Vector4};dip:{value:T.Vector2}}};time:number;light:{murk:{value:T.Vector4}};eye:T.Object3D;scenery:{fields:{kind:string;list:{x:number;z:number}[];base:Float32Array}[]}};
// The breakers near the sand, as the shader above draws them.
const step=(a:number,b:number,v:number)=>smooth((v-a)/(b-a)),part=(v:number)=>v-Math.floor(v);
export function breaker(x:number,z:number,s:number,time:number){
  if(s<-34||s>0||x<40||x>270||z<-558||z>328)return 0;
  const q=s/15+Math.sin(z*.031+x*.02)*.16+Math.sin(z*.083+1)*.06-time*.07,id=Math.floor(q),f=q-id,much=clamp(.62+.5*Math.sin(z*.045+id*2.3)*Math.sin(z*.017+id))*(.5+.5*part(Math.sin(id*91.7)*43.7));
  return step(.1,.6,f)**2*(1-step(.6,.76,f))*much*step(-34,-10,s)*(1-step(-6,-.4,s))*.8;
}
export class Sea {
  high=0;ease=0;part:number;constructor(small:boolean){this.part=small?.08:.05}
  // How high the water that is drawn stands over the flat sea of the game.
  rise(view:Swim,x:number,z:number,near=true){
    const {heave,dip,rolled}=view.sky.uniforms,h=heave.value,s=shore(x,z),k=h.x*smooth((-22-s)/36)*(.62+.38*smooth((x-200)/220)),roll=rolled.value>.5&&s>-27?breaker(x,z,s,view.time):0;if(k<=0)return roll;
    const wide=Math.max(.5,Math.hypot(x-view.eye.position.x,z-view.eye.position.z)*this.part),t=view.time;let y=0;
    trains.forEach(([a,b,l,high],i)=>{const w=Math.PI*2/l,keep=1-smooth((wide/l-.13)/.23);if(keep)y+=keep*high*(.66+.34*Math.sin((x*(a*.6-b)+z*(b*.6+a))*.026+i*1.9-t*.13))*(Math.exp(Math.sin(w*(a*x+b*z)-pace(w)*t+1.1*Math.sin((z*a-x*b)*(.021+.009*i)+i*2))-1)*2.3-1.072)});
    if(!near)return y*k;const e=Math.hypot(x-h.y,z-h.z);return roll+(y*k-dip.value.x*smooth((40-e)/37))*(1-dip.value.y*smooth((4.5-e)/3.3));
  }
  crest(view:Swim,x:number,z:number){return view.sky.uniforms.rolled.value>.5?breaker(x,z,shore(x,z),view.time):0}
  // The game knows a sea that stands still. For as long as a picture is made its boats are set on the waves instead, and put back after.
  lift(view:Swim,game:Game,dt:number,calm:boolean){
    const {heave,dip}=view.sky.uniforms,{hero}=game,swims=hero.state==="swim"&&!game.city;this.high+=((calm?.35:1+.35*view.light.murk.value.w)-this.high)*Math.min(1,dt*.5);this.ease=clamp(this.ease+(swims?dt:-dt)*1.4);
    heave.value.x=this.high;if(swims||!this.ease){heave.value.y=hero.x;heave.value.z=hero.z}const soft=smooth(this.ease);dip.value.set(soft?this.rise(view,heave.value.y,heave.value.z,false)*soft:0,soft);
    const back:[Vehicle,number,number,number][]=[],deep=hero.y;
    // A breaker carries whoever swims in it up with it, though no higher than the water under his head and his feet.
    if(swims)hero.y+=Math.min(...[-.9,0,.6].map(k=>this.crest(view,hero.x+Math.sin(hero.yaw)*k,hero.z+Math.cos(hero.yaw)*k)));
    for(const c of game.cars){
      const s=specs[c.model],boat=s.kind==="boat",{x,z}=c;if(c.y>4||shore(x,z)>-2||!boat&&s.kind!=="plane"&&!c.wet&&!c.sunk||Math.hypot(x-view.eye.position.x,z-view.eye.position.z)>420)continue;
      const long=(s.spots.at(-1)??1)+s.r*.5,half=s.kind==="plane"?1.6:s.r,sin=Math.sin(c.yaw),cos=Math.cos(c.yaw),[bow,stern,right,left]=[[sin*long,cos*long],[-sin*long,-cos*long],[cos*half,-sin*half],[-cos*half,sin*half]].map(([a,b])=>this.rise(view,x+a,z+b)),felt=boat&&!c.sunk?swell(x,z)*clamp((speed(c)-7)/15):0,on=clamp((4-c.y+felt)/3),lies=c.ground?.85:0;
      back.push([c,c.y,c.pitch,c.roll]);c.y+=((bow+stern+right+left)/4-felt)*on;c.pitch-=Math.atan2(bow-stern,long*2)*lies;c.roll+=Math.atan2(right-left,half*2)*lies*.7;
    }
    const floats=view.scenery.fields.find(f=>f.kind==="buoy");floats?.list.forEach((p,i)=>{floats.base[i*16+13]=this.rise(view,p.x,p.z)});
    return ()=>{hero.y=deep;for(const [c,y,pitch,roll] of back)Object.assign(c,{y,pitch,roll})};
  }
}
