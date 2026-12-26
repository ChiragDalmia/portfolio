import * as T from "three";
import type { Vehicle } from "../../../city/game";
import { specs } from "../../../city/ride";
import { shore } from "../../../city/land";
import { clamp,mix,smooth } from "../../../city/spatial";
import type { Town } from "../../../city/town";
import { finish,type Cinema,type Look } from "../cinema";
import { soak } from "./facade";
import { phase } from "./scenery";
import type { Scene } from "./scene";
import { common } from "./shading";

// Rain, the clouds you can fly through, and every light that shines on a wet road or into the fog.
// Three draws and three shaders, all of it loaded after the first picture.

// Each drop finds its own place round the lens, falls past it and stays put in the world while the lens moves. One in five is a splash.
const drops={
  vertexShader:`
    uniform float time;uniform vec4 murk;uniform vec3 drift;uniform vec3 heading;uniform float wind;uniform vec3 skyTop;uniform vec3 key;uniform vec3 lamp;uniform float sun;
    uniform sampler2D groundMap;uniform sampler2D lampMap;uniform vec4 field;uniform vec4 beam;uniform vec3 beamDir;
    varying vec2 q;varying vec4 ink;varying float kind;
    float r(float n){return fract(sin(n*12.9898)*43758.5453);}
    void main(){
      float i=float(gl_InstanceID),hit=step(mod(i,5.),.5),near=step(mod(i,2.),.5);q=position.xy;kind=hit;
      vec3 e=cameraPosition,s=vec3(r(i+.1),r(i+31.7),r(i+77.2)),box=hit>.5?vec3(20.,1.,20.):near>.5?vec3(9.,8.,9.):vec3(34.,17.,34.);
      vec3 fall=vec3(-.9-wind,-10.-3.*s.y,.8),mid=e+vec3(heading.x,0.,heading.z)*box.x*.38,p,w;
      float t=time*2.4+s.x*7.,life=fract(t);
      if(hit>.5)s=vec3(r(i+floor(t)*7.3),0.,r(i+floor(t)*3.1+5.));
      p=s*box+(hit>.5?vec3(0.):fall*time);p=mod(p-mid,box)-box*.5+mid;
      vec4 g=field.w>0.?textureLod(groundMap,(p.xz-field.xy)*field.z,0.):vec4(0.,0.,0.,hit>.5?99.:-9.);
      float floor0=abs(g.a),d=distance(p,e),a;vec3 to=normalize(p-e);
      if(hit>.5){p.y=floor0+.02;vec3 side=normalize(cross(to,vec3(0.,1.,0.)));float k=.012+.03*life;w=p+side*q.x*k+vec3(0.,1.,0.)*(q.y*.5+.5)*k*1.7;d=distance(p,e);a=(1.-life)*.6*step(floor0,e.y);}
      else{
        vec3 way=fall-drift*.85;float speed=length(way),run=clamp(speed*(near>.5?.02:.038),.18,1.7);way/=speed;
        w=p+way*run*q.y*.5+normalize(cross(way,to))*q.x*max(near>.5?.0028:.006,d*.0011);
        a=(near>.5?.36:.34)*step(field.w>0.?floor0:-9.,p.y);
      }
      // A drop is only as bright as the light behind it.
      vec3 c=skyTop*.55+key*.1;
      if(field.w>0.)c+=texture2D(lampMap,(p.xz-field.xy)*field.z).rgb*lamp*(1.-sun)*smoothstep(11.,3.,p.y-floor0)*1.1;
      vec3 b=p-beam.xyz;float len=length(b);if(beam.w>.01)c+=vec3(1.5,1.4,1.2)*beam.w*smoothstep(.8,.97,dot(b/len,beamDir))*max(0.,1.-len/40.);
      ink=vec4(c,a*murk.w*smoothstep(.45,1.3,d));
      gl_Position=ink.a>.004?projectionMatrix*viewMatrix*vec4(w,1.):vec4(2.,2.,2.,1.);
    }`,
  fragmentShader:`varying vec2 q;varying vec4 ink;varying float kind;uniform float direct;${finish}
    void main(){
      float a=(1.-q.x*q.x)*(1.-q.y*q.y);
      a*=ink.a;gl_FragColor=vec4((direct>.5?finish(ink.rgb):ink.rgb)*a,a*.45);
    }`,
};
// Every lamp, sign and car light is up to four quads: a glow that faces the lens, a shaft through the air, a pool on the road and its reflection in the wet, or in the sea.
const GLOW=0,SHAFT=1,POOL=2,STREAK=3,SEA=4;
const lights={
  vertexShader:`
    attribute vec4 at;attribute vec4 aim;attribute vec4 ink;uniform sampler2D groundMap;uniform vec4 field;
    varying vec3 at0;varying vec3 c;varying vec3 spot;varying vec3 from;varying float kind;
    void main(){
      vec2 q=position.xy;float wide=1.;kind=aim.w;c=ink.rgb;from=at.xyz;vec3 e=cameraPosition,to=at.xyz-e;float t=q.y*.5+.5,d=length(to);
      if(kind<.5){vec3 r=normalize(cross(to,vec3(0.,1.,0.)));spot=at.xyz+(r*q.x+cross(r,to/d)*q.y)*at.w-to/d*min(.4,d*.3);}
      else if(kind<1.5){vec3 way=normalize(aim.xyz),side=normalize(cross(way,to+aim.xyz*.5));wide=mix(ink.a,at.w,t);spot=at.xyz+aim.xyz*t+side*q.x*wide;c*=1.-pow(abs(dot(way,to/d)),6.);}
      else if(kind<2.5){wide=at.w*mix(.55,1.,t);spot=at.xyz+aim.xyz*t+normalize(vec3(aim.z,0.,-aim.x))*q.x*wide;}
      else{
        // The shine lies between your feet and the foot of the light, as wide as a rough mirror makes it.
        float y=ink.a;c*=smoothstep(.12,.5,e.y-y)*step(y,at.y);vec2 way=at.xz-e.xz;float far=length(way),mid=far*max(.1,e.y-y)/max(.2,e.y+at.y-2.*y),s=mix(mid*(kind>3.5?.12:.3),mix(mid,far,kind>3.5?1.:.8)*1.08,t);way/=max(.01,far);
        wide=at.w+(kind>3.5?.6:.23)*mix(max(.3,e.y-y),at.y-y,min(1.,s/far));spot=vec3(e.xz+way*s+vec2(way.y,-way.x)*q.x*wide,y).xzy;
        if(field.w>0.&&kind<3.5)for(int i=1;i<8;i++){vec3 p=mix(e,at.xyz,float(i)*.12);if(abs(textureLod(groundMap,(p.xz-field.xy)*field.z,0.).a)>p.y+.4)c*=.0;}
      }
      // A quad that widens along its length needs its width along with its place across it, or its picture kinks on the diagonal.
      at0=vec3(q.x*wide,q.y,wide);gl_Position=dot(c,c)>1e-7?projectionMatrix*viewMatrix*vec4(spot,1.):vec4(2.,2.,2.,1.);
    }`,
  fragmentShader:`
    uniform sampler2D grain;uniform sampler2D groundMap;uniform vec4 field;uniform float time;uniform vec4 murk;uniform float direct;
    varying vec3 at0;varying vec3 c;varying vec3 spot;varying vec3 from;varying float kind;${finish}${soak}
    void main(){
      vec2 q=vec2(at0.x/at0.z,at0.y);vec2 e=dFdx(spot.xz),f=dFdy(spot.xz);float a,t=clamp(q.y*.5+.5,0.,1.),x=max(0.,1.-q.x*q.x);vec3 v=spot-cameraPosition;float d=length(v);v/=d;
      if(kind<.5){float r=length(q);a=max(0.,1.-r);a=a*a*a;}
      else if(kind<1.5)a=x*x*pow(1.-t,1.3)*smoothstep(0.,.05,t)*(.45+1.1*texture2D(grain,spot.xz*.045+vec2(spot.y*.03+time*.013,time*.008)).r);
      else if(kind<2.5)a=(exp(-pow(abs(q.x)-.3,2.)*14.)+.35*x)*x*pow(1.-t,1.5)*smoothstep(0.,.14,t);
      else{
        vec3 h=normalize(from-spot)-v;vec2 p=spot.xz,n=h.xz/h.y;float sea=step(3.5,kind),wet=0.,k;
        // Puddles fade out by forty metres, like the ones on the road.
        if(sea<.5&&d<42.)wet=soak(textureGrad(grain,p*.021,e*.021,f*.021),textureGrad(grain,p.yx*.173,e.yx*.173,f.yx*.173),textureGrad(grain,p*.0043,e*.0043,f*.0043))*smoothstep(42.,20.,d);
        k=mix(.115,.034,wet);
        // Grit breaks the shine up, and rain shivers it.
        if(sea<.5)n+=(texture2D(grain,p*.9+time*vec2(.09,-.07)*murk.w).rg-.5)*(mix(.2,.03,wet)+.06*murk.w);
        // With its slopes given, Windows can skip this for the streets instead of working both out.
        else{n+=(textureGrad(grain,p*.047+time*vec2(-.019,.013),e*.047,f*.047).gb-.5)*.3+(textureGrad(grain,p*.163+time*vec2(.041,-.03),e*.163,f*.163).ba-.5)*.26*exp(-d*.012);k=.085+.0001*d;}
        a=1./(1.+dot(n,n)/(k*k));a=a*a*mix(1.,3.4,wet)*(.035+.965*pow(1.-max(0.,-v.y),5.))*x*smoothstep(0.,.08,t)*smoothstep(1.,.86,t);
        // Sand and planks drink the rain.
        if(sea<.5&&field.w>0.){vec4 g=textureLod(groundMap,(p-field.xy)*field.z,0.);a*=1.-.97*smoothstep(.08,.17,g.r-g.b)*smoothstep(.5,.6,g.r)*step(0.,g.a);}
      }
      vec3 o=c*a*exp(-d*murk.z*mix(.012,.03,step(3.5,kind)));
      // Straight to the glass there is no light left to add up, only colour, and that never adds up to more than white.
      gl_FragColor=vec4(direct>.5?min(finish(o)-finish(vec3(0.)),o*1.7):o,1.);
    }`,
};
// Domes heaped on domes, the way a cloud grows: a few wide ones, then smaller ones on whatever is there already. One tile is TILE metres.
const TILE=1500;
function billows(){
  const n=512,h=new Float32Array(n*n),m=TILE/n;let seed=7;const r=()=>((seed=Math.imul(seed,48271)%2147483647)&0xffffff)/0x1000000;
  for(const [many,small,big,sink] of [[95,55,125,.25],[620,20,46,.3],[3000,8,18,.35],[7000,4,8,.4]])for(let k=0;k<many;k++){
    const x=Math.floor(r()*n),y=Math.floor(r()*n),s=small+(big-small)*r()**2,on=h[y*n+x],R=Math.ceil(s/m);if(big<100&&!on)continue;const base=on-s*sink;
    for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){const q=s*s-(i*i+j*j)*m*m;if(q<=0)continue;const at=(y+j+n)%n*n+(x+i+n)%n,v=base+Math.sqrt(q);if(v>h[at])h[at]=v}
  }
  const map=new T.DataTexture(Uint8Array.from(h,v=>Math.min(255,v*1.4+r())),n,n,T.RedFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.unpackAlignment=1;map.needsUpdate=true;return map;
}
// Its depth keeps one straight line past the far end of the lens, or planes above it would be drawn over.
// The cloud layer lies between DECK and TOP, over every roof in town. From outside it is a flat sheet, from within a card thirty metres out, and either way a short walk along the line of sight finds the cloud.
const DECK=165,TOP=218;
const clouds={
  vertexShader:`uniform vec4 bank;varying vec3 way;
    void main(){
      vec3 p=vec3(position.x*7000.+cameraPosition.x,bank.z,position.y*7000.+cameraPosition.z);
      if(bank.w>.5){way=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);vec4 z=projectionMatrix*vec4(0.,0.,-30.,1.);gl_Position=vec4(position.xy,z.z/z.w,1.);}
      else{way=p-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);gl_Position.z=gl_Position.w+projectionMatrix[3][2];}
    }`,
  fragmentShader:`varying vec3 way;uniform vec4 bank;uniform sampler2D billow;uniform float amount;uniform float white;${common}
    float swell(vec2 p,float blur){return textureLod(billow,(p+time*vec2(2.6,.9))/${TILE}.,blur).r*56.;}
    void main(){
      vec3 e=cameraPosition,v=normalize(way);float up=1./(abs(v.y)<1e-4?1e-4:v.y),a=(${DECK}.-e.y)*up,b=(${TOP}.-e.y)*up,t=max(0.,min(a,b)),end=min(max(a,b),2600.),left=1.,far=0.;
      vec2 lit=normalize(sunDir.xz+vec2(1e-4))*22.;float rise=max(0.,sunDir.y)/max(.05,length(sunDir.xz))*22.,toSun=max(0.,dot(v,sunDir));
      vec3 c=vec3(0.),shade=mix(mist,zenith,.6)*.52+skyTop*.17,sunlit=key*.52+glow*.17,rim=glow*(pow(toSun,9.)*.8+pow(toSun,3.)*.16)+key*.08,air=mist+glow*pow(toSun,6.)*.38*step(.02,sun);
      // Every pixel starts a little further along than its neighbour, which turns steps into grain.
      float dice=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));t+=dice*(3.+t*.012);
      for(int i=0;i<STEPS;i++){
        if(t>end||left<.03)break;vec3 p=e+v*t;float y=p.y-${DECK}.,blur=log2(max(1.,t*.0022)),out0=smoothstep(120.,620.,t),low=mix(bank.x,bank.y,out0),tall=1.-.42*out0,h=swell(p.xz,blur)*tall-low,in0=h-y;
        if(in0<-9.){t+=max(2.5+t*.01,-in0*(.62+.2*dice));continue;}
        in0+=(textureLod(grain,p.xz*.019+y*.011,0.).r-.5)*13.+(textureLod(grain,p.zx*.071-y*.03,0.).g-.5)*6.;
        float ds=2.2+t*.011,thick=smoothstep(-1.,9.,in0)*smoothstep(-1.,5.,y+(textureLod(grain,p.xz*.013,0.).b-.5)*9.),hide=1.-exp(-thick*ds*.17);
        if(hide>.004){
          float over=max(0.,in0),next=swell(p.xz+lit,blur+1.)*tall-low-y-rise,light=exp(-over*.1-max(0.,next)*.14);
          vec3 tint=shade*mix(.5,1.15,clamp(y*.024,0.,1.))+sunlit*light*(1.+.35*(1.-thick))+rim*exp(-over*.12);
          c+=left*hide*mix(tint,air,smoothstep(420.,2100.,t)*.9);left*=1.-hide;far+=hide;
        }
        t+=ds*(.85+.3*dice);
      }
      // Far out there is nothing but cloud, all the way to the sky.
      float full=e.y>${DECK}.&&v.y<0.?smoothstep(500.,1100.,t):0.;c+=left*full*air;left*=1.-full;c=mix(c,air*(1.-left),smoothstep(1500.,2500.,t));
      float open=(1.-left)*amount;c*=amount;vec3 mid=mix(mist,skyTop*.7+key*.34,.4+.5*texture2D(grain,gl_FragCoord.xy*.0004+time*vec2(.05,.21)).r);
      c=mix(c,mid,white);open=mix(open,1.,white);if(open<.005)discard;gl_FragColor=vec4(emit(c/open,1.).rgb,open);
    }`,
};
type Glim={d:number;x:number;y:number;z:number;c:T.Color;size:number;ground:number;tall:number;axis?:0|1;hue?:number;off?:()=>boolean};
const card=()=>{const g=new T.InstancedBufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);return g};
const bulb=["#ff3b2f","#ffb52e","#3fe08a"].map(c=>new T.Color(c)),white=new T.Color(1.5,1.38,1.15),red=new T.Color(1.7,.07,.05),was=new T.Vector3(),look=new T.Vector3(),p0=new T.Vector3(),p1=new T.Vector3();
// The lens for films: the city's own last pass with more glass in front of it, so play never pays for that.
const glass=(at:string)=>[
  ["void main(){",`uniform sampler2D soft;uniform sampler2D depth;uniform vec4 lens;uniform float under;
// How far out of focus this spot is. Only what lies behind the subject softens.
float haze(vec2 uv){float d=1./(lens.z*(textureLod(depth,uv,0.).r*2.-1.)+lens.w);return clamp((d-lens.x)/d*lens.y-.1,0.,1.);}
void main(){`],
  ["  if(occlude>0.){",`  if(lens.x>0.){
    float k=haze(uv);
    if(k>.01){
      // Anything sharp stays out of the blur behind it, so no outline glows.
      vec3 s=textureLod(soft,uv,k*1.4).rgb*k;float w=k,a=.4;
      for(int i=0;i<8;i++){vec2 at=uv+vec2(cos(a)/aspect,sin(a))*sqrt((float(i)+.7)/8.)*k*.0105;float b=haze(at);s+=textureLod(soft,at,k*1.4).rgb*b;w+=b;a+=2.3999632;}
      c=mix(c,s/w,smoothstep(0.,.22,k));
    }
  }
  if(occlude>0.){`],
  [".6*smoothstep(.2,.9,lum)","max(under,.6*smoothstep(.2,.9,lum))"],
  ["  c=finish(c);","  c=finish(c);c=mix(c,c*c*(3.-2.*c),.3);"],
  ["(.2+mute*.5)","(.36+mute*.5)"],["/170.;","/48.;"],
].reduce((t,[a,b])=>t.replace(a,()=>b),at);
export function filmed(cinema:Cinema){
  const {passes,light}=cinema,{vertexShader,fragmentShader,uniforms}=passes.mix,own={soft:{value:null as T.Texture|null},depth:{value:null as T.Texture|null},lens:{value:new T.Vector4()},under:{value:0}};
  const pass=new T.ShaderMaterial({vertexShader,fragmentShader:glass(fragmentShader),uniforms:{...uniforms,...own},depthTest:false,depthWrite:false});
  const soft=new T.WebGLRenderTarget(4,4,{...light,depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  return {pass,dispose(){pass.dispose();soft.dispose()},aim(eye:T.PerspectiveCamera,{focus:near=0,under=0}:Look){
    const main=cinema.main!,u=passes.down.uniforms,e=eye.projectionMatrixInverse.elements;own.under.value=under;own.lens.value.x=0;if(!near||near>30)return;
    soft.setSize(main.width>>1,main.height>>1);u.map.value=main.texture;u.texel.value.set(1/main.width,1/main.height);u.knee.value=0;cinema.run(passes.down,soft);
    // The nearer the subject, the softer what lies behind it.
    own.soft.value=soft.texture;own.depth.value=main.depthTexture;own.lens.value.set(near,clamp(5/near,0,1.1),e[11],e[15]);
  }};
}

export class Weather {
  scene:Scene;group=new T.Group();ready=false;max:number;n=0;list:Glim[]=[];data:Float32Array[];drift=new T.Vector3();
  rain:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>;glims:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>;deck:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;
  lens:ReturnType<typeof filmed>;city:Set<{at:T.Vector4}>;floods=new Map<{at:T.Vector4},Glim>();
  constructor(scene:Scene,town:Town){
    this.scene=scene;this.lens=scene.cinema.lens=filmed(scene.cinema);this.city=new Set(scene.scenery.lampAt);const {light,small}=scene,{plan,world}=town.game;
    const mesh=<G extends T.BufferGeometry>(g:G,m:T.ShaderMaterialParameters,order:number)=>{const o=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,...m}));o.frustumCulled=false;o.renderOrder=order;o.visible=false;this.group.add(o);return o};
    this.rain=mesh(card(),{...drops,uniforms:{...light,drift:{value:this.drift},heading:{value:new T.Vector3()}},blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor},6);
    this.max=small?110:300;this.data=[0,1,2].map(()=>new Float32Array(this.max*4));const g=card();["at","aim","ink"].forEach((k,i)=>g.setAttribute(k,new T.InstancedBufferAttribute(this.data[i],4).setUsage(T.DynamicDrawUsage)));
    this.glims=mesh(g,{...lights,uniforms:{...light},blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6},4);
    this.deck=mesh(new T.PlaneGeometry(2,2),{...clouds,defines:{STEPS:small?18:30},uniforms:{...light,bank:{value:new T.Vector4()},billow:{value:billows()},amount:{value:0},white:{value:0}}},4);
    const add=(x:number,y:number,z:number,c:T.Color,size:number,more:Partial<Glim>={})=>{const ground=Math.max(.02,world.floor(x,z,y,0));this.list.push({d:0,x,y,z,c,size,ground,tall:0,...more});};
    const lamp=new T.Color(1.35,.92,.5);
    for(const {at,of} of scene.scenery.lampAt)if(of)add(at.x,at.y-.1,at.z,lamp,.16,{tall:1,off:()=>scene.scenery.hid.has(of)});
    // A word in neon is one light as wide as the word.
    for(const s of plan.signs)if(s.glow>.8&&s.y<30)add(s.x+Math.sin(s.yaw)*.4,s.y,s.z+Math.cos(s.yaw)*.4,new T.Color(s.color).multiplyScalar(Math.min(2.4,s.glow)*.55),Math.min(2.6,(s.wide??s.text.length*s.h*.4)*.4));
    for(const s of plan.signals)for(const [k,x,y] of [[0,-4.6,5.35],[1,-.02,3.4]])add(s.x+Math.cos(s.yaw)*x+Math.sin(s.yaw)*.4,s.y+y,s.z-Math.sin(s.yaw)*x+Math.cos(s.yaw)*.4,bulb[0],.16,{axis:s.axis,hue:k});
    scene.scene.add(this.group);void scene.ready(new T.Mesh(scene.cinema.quad.geometry,this.lens.pass));void scene.ready(this.group).then(()=>{this.ready=true});
  }
  // Lights the crew has put up, on top of the city's own.
  private put(kind:number,x:number,y:number,z:number,w:number,ax:number,ay:number,az:number,c:T.Color,k:number,more=0){
    if(this.n>=this.max||k<.002)return;const i=this.n++*4,[a,b,d]=this.data;a[i]=x;a[i+1]=y;a[i+2]=z;a[i+3]=w;b[i]=ax;b[i+1]=ay;b[i+2]=az;b[i+3]=kind;d[i]=c.r*k;d[i+1]=c.g*k;d[i+2]=c.b*k;d[i+3]=more;
  }
  // Where the lamps of a model are, front then back, read once from the paint that glows. A bike has one of each.
  private lampsOf(model:string,g:T.BufferGeometry,scale:number){
    let l=this.ends.get(model);if(l)return l;const at=g.getAttribute("position"),ink=g.getAttribute("paint"),joint=g.getAttribute("joint"),sum=[[0,0,0,0],[0,0,0,0]];let long=0;
    for(let i=0;i<at.count;i++)if(joint.getX(i)<.5)long=Math.max(long,at.getZ(i)*scale);
    for(let i=0;i<at.count;i++){const z=at.getZ(i)*scale,y=at.getY(i)*scale;if(joint.getX(i)<.5&&ink.getW(i)>.7&&y<1.5&&Math.abs(z)>long*.7){const s=sum[z>0?0:1];s[0]+=Math.abs(at.getX(i)*scale);s[1]+=y;s[2]+=z;s[3]++}}
    l=sum.map(([x,y,z,n],i)=>n?new T.Vector3(x/n<.2?0:x/n,y/n,z/n):new T.Vector3(.6,.6,i?-long:long));this.ends.set(model,l);return l;
  }
  private car(c:Vehicle,own:boolean,night:number,far:number,ground:number){
    // The glow sits where the body was drawn this frame, springs, nose dive, roll and all.
    const crew=this.scene.players.crews.get(c.model);if(!crew)return;const m=crew.cells,row=crew.map.image.width*4;let o=-1,near=4;
    for(let i=0;i<crew.shown;i++){const j=i*row,d=(m[j+3]-c.x)**2+(m[j+7]-c.y)**2+(m[j+11]-c.z)**2;if(d<near){near=d;o=j}}if(o<0)return;
    const at=(to:T.Vector3,x:number,{y,z}:T.Vector3)=>to.set(m[o]*x+m[o+1]*y+m[o+2]*z+m[o+3],m[o+4]*x+m[o+5]*y+m[o+6]*z+m[o+7],m[o+8]*x+m[o+9]*y+m[o+10]*z+m[o+11]);
    const [front,back]=this.lampsOf(c.model,crew.mesh.geometry,crew.mesh.material.uniforms.ratio.value as number),wide=front.x,{wet,rain,fog}=this.scene.mood,{x:ex,z:ez}=this.scene.eye.position,air=clamp(fog+rain*.45),sin=m[o+2],up=m[o+6],cos=m[o+10];
    const d=Math.hypot(ex-c.x,ez-c.z)||1,face=((ex-c.x)*sin+(ez-c.z)*cos)/d,seen=clamp(face),behind=clamp(-face),k=night*(1-smooth((far-65)/35)),low=c.y-ground<2.5;
    for(const i of wide?[-1,1]:[0]){
      const f=at(p0,wide*i,front),b=at(p1,back.x*i,back);
      if(!own)this.put(GLOW,f.x,f.y,f.z,.3+air*.35+far*.011,0,0,0,white,k*Math.sqrt(seen)*(.6+air*.4));
      this.put(GLOW,b.x,b.y,b.z,.22+air*.25+far*.006,0,0,0,red,k*behind*(.34+air*.3));
      // Only where the lamp itself shines: from the front the car stands in the way, and from the side a red streak belongs to nobody.
      if(wet>.02&&low)this.put(STREAK,b.x,b.y,b.z,.12,0,0,0,red,k*wet*behind*2.9,ground+.035);
    }
    const f=at(p0,0,front),b=at(p1,0,back);
    if(air>.02)this.put(SHAFT,f.x,f.y,f.z,own?1.9:1.7,sin*14,up*14-.45,cos*14,white,k*air*(own?.07:.12),.5);
    if(!own&&wet>.02&&low)this.put(STREAK,f.x,f.y,f.z,Math.max(.12,wide*.6),0,0,0,white,k*wet*seen*3.2,ground+.035);
    if(!c.ground||!low)return;
    if(!own)this.put(POOL,f.x+sin*.3,c.y+.05,f.z+cos*.3,2.6,sin*15,up*15,cos*15,white,k*.085*(1-.4*wet));
    this.put(POOL,b.x,c.y+.05,b.z,1.7,-sin*4.2,-up*4.2,-cos*4.2,red,k*(.045+.05*behind));
  }
  update(town:Town,night:number,dt:number,snap:boolean){
    const {scene}=this,{eye,mood,small,lens}=scene,{game}=town,{x,y,z}=eye.position,out=!town.room&&this.ready,{wet,rain,fog}=mood;
    // The lens may jump. Rain leans with how it moves, not with where it went.
    look.set(Math.sin(lens.yaw),0,Math.cos(lens.yaw));if(!snap&&dt>0&&was.distanceTo(eye.position)<6)this.drift.lerp(was.sub(eye.position).multiplyScalar(-1/dt),1-Math.exp(-dt*9));else this.drift.set(0,0,0);was.copy(eye.position);
    this.rain.visible=out&&rain>.02&&y<DECK;if(this.rain.visible){this.rain.geometry.instanceCount=Math.ceil((small?250:700)*Math.min(1,rain*1.3));(this.rain.material.uniforms.heading.value as T.Vector3).copy(look)}
    // Lamps and signs, nearest first, then the eight nearest cars.
    this.n=0;const air=clamp(fog+rain*.4),dark=smooth(night/.35);
    if(out&&dark>.01){
      const reach=small?60:85,time=scene.time;this.watch(x,y,z,reach,snap,dt);
      for(const [c,d] of game.cars.filter(c=>(c.driver||c.id===game.hero.ride)&&!c.sunk&&/car|bike/.test(specs[c.model].kind)).map(c=>[c,Math.hypot(c.x-x,c.z-z)] as const).filter(([c,d])=>d<100&&((c.x-x)*look.x+(c.z-z)*look.z>-14)).sort((a,b)=>a[1]-b[1]).slice(0,small?5:8))this.car(c,c.id===game.hero.ride&&!scene.shot,dark,d,game.world.floor(c.x,c.z,c.y+.5,0));
      // The shine lies on the road in front of the lens, also when the lamp stands on something higher.
      const road=wet>.02?game.world.floor(x,z,y,0):0;
      if(air>.02||wet>.02)for(const g of this.near){
        const d=Math.hypot(g.x-x,g.z-z);if(this.n>this.max-4)break;if(d>reach||(g.x-x)*look.x+(g.z-z)*look.z<-3||g.off?.())continue;if(Number.isNaN(g.ground)){g.ground=game.world.floor(g.x,g.z,g.y,0);if(g.y-g.ground<3.4){g.off=()=>true;continue}}
        const on=g.axis===undefined?2:phase(time,g.axis),c=g.axis===undefined?g.c:bulb[on],k=dark*smooth((reach-d)/(reach*.35)),h=g.axis===undefined?g.y:g.y+(1-on)*.38;
        if(wet>.02)this.put(STREAK,g.x,h,g.z,g.size,0,0,0,c,k*wet*(g.tall?2.2:1.5),Math.min(g.ground,road)+.035);
        if(air>.02){this.put(GLOW,g.x,h,g.z,(g.tall?1.9:.7)+g.size*.9+fog*2.6,0,0,0,c,k*air*(g.tall?.5:.24));if(g.tall)this.put(SHAFT,g.x,h,g.z,2.4*g.tall,0,(g.ground-h)*.98,0,c,k*air*(.14+.14*fog)*g.tall,.14)}
      }
      // Whatever stands along the shore is seen in the sea.
      for(const g of this.sea){const c=g.axis===undefined?g.c:bulb[phase(time,g.axis)];this.put(SEA,g.x,g.y,g.z,g.size*1.3,0,0,0,c,dark*(1-.8*fog)*(g.tall?2.6:2)*smooth((460-g.d)/200),.05)}
    }
    const g=this.glims.geometry;this.glims.material.blendDst=scene.light.direct.value>.5?T.OneMinusSrcColorFactor:T.OneFactor;g.instanceCount=this.n;this.glims.visible=this.n>0;if(this.n)for(const k of ["at","aim","ink"]){const a=g.getAttribute(k) as T.InstancedBufferAttribute;a.clearUpdateRanges();a.addUpdateRange(0,this.n*4);a.needsUpdate=true}
    // The clouds on the dome give way to the ones you can fly through.
    const u=this.deck.material.uniforms,rise=out?smooth((y-55)/70):0,over=smooth((y-DECK)/30);this.deck.visible=rise>0;
    if(rise){const rainy=Math.max(over,rain),within=y>DECK-2&&y<TOP+1;(u.bank.value as T.Vector4).set(mix(17,8,rainy),mix(12,-18,rainy),y>DECK?TOP:DECK,within?1:0);u.amount.value=rise;u.white.value=smooth((y-DECK-2)/14)*(1-smooth((y-DECK-24)/14))*.9;scene.sky.uniforms.cover.value=mix(scene.sky.uniforms.cover.value,-1.6,smooth((y-70)/70))}
  }
  ends=new Map<string,T.Vector3[]>();near:Glim[]=[];sea:Glim[]=[];beat=0;
  // Four times a second the lights near enough to matter are picked out, nearest first.
  private watch(x:number,y:number,z:number,reach:number,snap:boolean,dt:number){
    if((this.beat-=dt)>0&&!snap)return;this.beat=.25;const {floods,city}=this,now=new Set(this.scene.scenery.lampAt);
    // Lamps that were not there when the city was built belong to a set: they come and go with it. A low one lights a room, and has no beam.
    for(const l of floods.keys())if(!now.has(l))floods.delete(l);for(const l of now)if(!city.has(l)&&!floods.has(l))floods.set(l,{d:0,x:l.at.x,y:l.at.y,z:l.at.z,c:new T.Color(1.6,1.42,1.15).multiplyScalar(Math.min(1.5,l.at.w*3)),size:.3,ground:NaN,tall:1.7});
    const bay=shore(x,z)<70&&y<60,near=(a:Glim,b:Glim)=>a.d-b.d;for(const l of [this.list,floods.values()])for(const g of l)g.d=Math.hypot(g.x-x,g.z-z);
    this.near=[...floods.values(),...this.list].filter(g=>g.d<reach+15).sort(near);
    this.sea=bay?this.list.filter(g=>{const k=y/(y+g.y);return g.d<460&&g.d>6&&(g.x-x)*look.x+(g.z-z)*look.z>0&&shore(x+(g.x-x)*k,z+(g.z-z)*k)<-1}).sort(near).slice(0,this.scene.small?24:70):[];
  }
  dispose(){this.group.removeFromParent();this.lens.dispose();for(const m of [this.rain,this.glims,this.deck]){m.geometry.dispose();m.material.dispose()}(this.deck.material.uniforms.billow.value as T.Texture).dispose()}
}
