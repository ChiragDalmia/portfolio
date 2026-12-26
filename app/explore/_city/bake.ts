import * as T from "./engine";
import { cellSize,nx,north as top,west as edge } from "../../../city/land";
import type { Plan } from "../../../city/plan";
import { paintMaterial } from "./rig";
import { facade,turf,type CityLight } from "./facade";

// What makes the city look real but would hold up the first picture: surface textures and
// baked light. The graphics card draws both itself, a slice a frame, so nothing is downloaded.
const flat=`varying vec2 uv0;void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
// One small shader for each pattern: together in one they take ten seconds to build. Every pattern tiles. Red and green are the slope of its relief, blue is roughness and alpha how light it is.
const skins=`
varying vec2 uv0;const float layer=LAYER;
float h1(vec2 p){p=fract(p*vec2(.1031,.103)+.17);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*17.3);}
float vn(vec2 p,vec2 n){p*=n;vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);
  return mix(mix(h1(mod(i,n)),h1(mod(i+vec2(1.,0.),n)),f.x),mix(h1(mod(i+vec2(0.,1.),n)),h1(mod(i+1.,n)),f.x),f.y);}
float fbm(vec2 p,vec2 n){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p,n);n*=2.;a*=.5;}return s;}
// Nearest and second nearest pebble, and which one it is.
vec3 cell(vec2 p,float n){p*=n;vec2 i=floor(p),f=p-i;vec3 r=vec3(9.,9.,0.);
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),c=mod(i+g,n);vec2 o=g+vec2(h1(c),h1(c+71.))-f;float d=dot(o,o);if(d<r.x)r=vec3(d,r.x,h1(c+37.));else if(d<r.y)r.y=d;}
  return vec3(sqrt(r.xy),r.z);}
// Height in metres of relief at one repeat a metre, roughness, tone.
void make(vec2 p,out vec3 o){
  o=vec3(0.);
  float n=fbm(p,vec2(8.)),fine=fbm(p,vec2(48.));
  if(layer<.5){o=vec3(fbm(p,vec2(22.))*.012+fine*.006,.5+.3*(n-.5),.5+.14*(n-.5)+.06*(fine-.5));return;}
  if(layer<1.5){float s=smoothstep(.72,.9,vn(p,vec2(5.,160.))*vn(p,vec2(9.,7.))*1.6);{o=vec3(fbm(p,vec2(64.))*.002-s*.0015,.5+.7*(n-.5)+s*.3,.5+.08*(n-.5));return;}}
  if(layer<2.5){
    float b=floor(p.x*8.),e=min(fract(p.x*8.),1.-fract(p.x*8.)),k=h1(vec2(b,3.)),g=fbm(vec2(p.x,p.y+k),vec2(96.,4.)),r=sin((g*3.+fbm(p,vec2(8.,2.))*2.+k)*14.);
    {o=vec3(smoothstep(0.,.07,e)*.006+g*.003,.5+.3*(g-.5),(.5+.26*(g-.5)+.05*r+.16*(k-.5))*mix(.5,1.,smoothstep(.0,.05,e)));return;}
  }
  if(layer<3.5){float pit=smoothstep(.1,.24,cell(p,34.).x+.2*vn(p,vec2(9.)));{o=vec3(fine*.005+pit*.004+n*.01,.5+.3*(n-.5),(.5+.24*(n-.5)+.1*(fine-.5))*mix(.82,1.,pit));return;}}
  if(layer<4.5){
    // Clay roof tiles in overlapping rows.
    vec2 q=p*vec2(8.,6.);q.x+=.5*mod(floor(q.y),2.);vec2 c=mod(floor(q),vec2(8.,6.)),f=fract(q);float k=h1(c),x=(f.x-.5)*2.;
    {o=vec3(sqrt(max(0.,1.-x*x*.92))*.05+(1.-f.y)*.03,.5+.3*(n-.5),(.5+.24*(k-.5)+.14*(n-.5))*mix(.55,1.,smoothstep(1.,.8,abs(x)))*mix(.62,1.,smoothstep(1.,.88,f.y)));return;}
  }
  if(layer<5.5){float w=.5+.5*cos(p.x*75.398);{o=vec3(w*.03+fine*.001,.5+.4*(n-.5),.5+.16*(vn(p,vec2(48.,3.))-.5)+.1*(w-.5));return;}}
  if(layer<6.5){vec2 q=p*56.;float w=mod(floor(q.x)+floor(q.y),2.),a=sin(3.1416*fract(q.x)),b=sin(3.1416*fract(q.y));{o=vec3((w>.5?a:b)*.004+n*.012,.5,.5+.14*((w>.5?a:b)-.6)+.1*(n-.5));return;}}
  if(layer<7.5){
    vec3 a=cell(p,46.),b=cell(p+.37,23.);float crack=smoothstep(.0,.035,abs(fbm(p,vec2(5.))-.5));
    {o=vec3((1.-a.x)*.006+(1.-b.x)*.005-(1.-crack)*.008,.5+.3*(a.z-.5),(.4+.3*a.z*(1.-a.x)+.16*(n-.5)+.12*step(.86,b.z)*(1.-b.x))*mix(.62,1.,crack));return;}
  }
  if(layer<8.5){
    vec2 q=p*vec2(4.,4.);q.x+=.5*mod(floor(q.y),2.);vec2 c=mod(floor(q),4.),f=fract(q);float k=h1(c+5.),e=min(min(f.x,1.-f.x),min(f.y,1.-f.y));
    {o=vec3(smoothstep(.0,.035,e)*.012+fine*.004+(k-.5)*.006*(f.x-.5),.5+.3*(n-.5),(.5+.16*(k-.5)+.18*(n-.5)+.1*(fine-.5))*mix(.6,1.,smoothstep(.0,.025,e)));return;}
  }
  if(layer<9.5){
    // Four lays of blades, each leaning its own way.
    vec2 w=vec2(vn(p,vec2(9.)),vn(p.yx,vec2(11.)))*.09;float h=0.;
    h=max(h,vn(p+w,vec2(190.,38.)));h=max(h,vn(p.yx-w,vec2(170.,41.))*.95);h=max(h,vn(vec2(p.x+p.y,p.y-p.x)+w,vec2(130.,29.)));h=max(h,vn(vec2(p.x-p.y,p.x+p.y)-w,vec2(140.,31.))*.95);
    {o=vec3(h*.024+n*.02,.5,.04+.62*h*h+.34*(n-.4)+.12*(fine-.5));return;}
  }
  if(layer<10.5){float r=.5+.5*sin(p.y*50.27+fbm(p,vec2(4.))*9.);{o=vec3(r*.006+n*.02+fine*.004,.5,.5+.1*(fbm(p,vec2(96.))-.5)+.1*(n-.5)+.04*(r-.5));return;}}
  if(layer<11.5){float a=abs(fbm(p,vec2(4.))-.5)*2.,b=abs(fbm(p,vec2(9.,14.))-.5)*2.,h=1.-a*.7-b*.4;{o=vec3(h*.22+fine*.02,.5,(.3+.36*h+.24*(fine-.5))*mix(.6,1.,smoothstep(0.,.09,a)));return;}}
  if(layer<12.5){float a=abs(fbm(p+vec2(fbm(p,vec2(4.))*.06,0.),vec2(18.,5.))-.5)*2.;{o=vec3(smoothstep(0.,.3,a)*.03+fine*.006,.5,(.34+.3*smoothstep(0.,.35,a)+.2*(fine-.5)));return;}}
  vec2 q=p*vec2(8.,24.);q.x+=.5*mod(floor(q.y),2.);vec2 c=mod(floor(q),vec2(8.,24.)),f=fract(q),m=min(f,1.-f)*vec2(.25,.083);
  float k=h1(c+9.),e=smoothstep(.003,.0075,min(m.x,m.y)+(fine-.5)*.004);
  {o=vec3(e*.012+fine*.004,.5+.3*(1.-e),mix(.62+.12*(fine-.5),.45+.3*(k-.5)+.2*(fine-.5),e));return;}
}
void main(){
  float e=1./SIDE;vec3 c,x,y;make(uv0,c);make(uv0+vec2(e,0.),x);make(uv0+vec2(0.,e),y);
  vec3 n=normalize(vec3((c.x-x.x)/e,(c.x-y.x)/e,1.6));
  gl_FragColor=vec4(n.xy*.5+.5,clamp(c.yz,0.,1.));
}`;
// From straight above: what colour everything is and how high it stands, with lawns marked by a minus.
const above={
  vertexShader:`attribute vec4 paint;varying vec3 c;varying float y;void main(){vec4 w=modelMatrix*vec4(position,1.);c=pow(paint.rgb,vec3(1.1));y=clamp(w.y,0.,90.)*(paint.a<.002&&paint.g>paint.r*1.04&&paint.b<paint.g*.78&&w.y>.3?-1.:1.);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`varying vec3 c;varying float y;void main(){gl_FragColor=vec4(c*.92,y);}`,
};
// How much of the sky reaches four heights over every spot, past whatever stands around it.
const open=`
varying vec2 uv0;uniform sampler2D map;uniform float size;
float high(vec2 p){return abs(textureLod(map,p,0.).a);}
void main(){
  float floor0=high(uv0)+.4;vec4 at=max(vec4(.4,6.,18.,45.),floor0),sum=vec4(0.);
  float spin=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
  for(int i=0;i<10;i++){
    float a=(float(i)+spin/6.2832)*.62832,far=1.6;vec2 d=vec2(cos(a),sin(a));vec4 top=vec4(0.);
    for(int j=0;j<10;j++){float h=high(uv0+d*far/size);top=max(top,(h-at)/far);far*=1.56;}
    sum+=1./(1.+top*top);
  }
  gl_FragColor=sum*.1;
}`;
// Red is what shines on the top of whatever stands there, green what reaches the space beneath it. A wire or a flag is thinner than a dot of this map, so green asks for the highest thing anywhere near.
// A lamp a shade weaker than the rest is a lantern, and lights a small round of its own.
const pools={
  vertexShader:`attribute vec4 at;uniform vec4 field;uniform sampler2D groundMap;varying vec2 q;varying float k;varying float high;varying float under;varying vec2 on;void main(){float r=at.w<.79?9.5:18.;q=position.xy;k=at.w;high=at.y;on=(at.xz+q*r-field.xy)*field.z;under=abs(textureLod(groundMap,(at.xz-field.xy)*field.z,0.).a);gl_Position=vec4(on*2.-1.,0.,1.);}`,
  fragmentShader:`varying vec2 q;varying float k;varying float high;varying float under;varying vec2 on;uniform sampler2D groundMap;void main(){float f=max(0.,1.-dot(q,q)),h=abs(textureLod(groundMap,on,0.).a),top=h;for(int i=0;i<64;i++)top=max(top,abs(textureLod(groundMap,on+(vec2(i%8,i/8)-3.5)/1024.,0.).a));f*=f*k*.42;gl_FragColor=vec4(f*step(h,high),high<h||top>h+2.?f:h>under-1.&&h-1.<under&&h>2.5?0.:f*smoothstep(8.,3.,high-h),0.,1.);}`,
};
// Blades of grass on whatever lawn is near. The graphics card plants them from the baked map as the lens moves.
const ROW=84,GAP=.4;
const blades=`
uniform sampler2D grain;uniform sampler2D groundMap;uniform vec4 field;uniform vec3 eye;uniform float time;uniform float wind;
varying vec3 pigment;varying vec3 away;varying vec3 bend;varying float mark;varying vec2 rim;
varying float kind;varying vec4 make;varying vec2 touch;
float r1(vec2 p){return fract(sin(dot(p,vec2(12.989,78.233)))*43758.5453);}
${turf}
void main(){
  vec2 cell=floor(eye.xz/${GAP})+vec2(gl_InstanceID%${ROW},gl_InstanceID/${ROW})-${ROW/2}.;
  float a=r1(cell),b=r1(cell+7.3);vec2 root=(cell+vec2(a,b))*${GAP};
  vec4 g=textureLod(groundMap,(root-field.xy)*field.z,0.);
  float off=distance(root,eye.xz),tall=(.1+.17*b)*(1.-smoothstep(${ROW*GAP*.3},${ROW*GAP*.49},off))*smoothstep(.2,.9,-g.a)*step(g.r*1.08,g.g);
  // No lawn ends in a drop: a green awning or a planter does.
  for(int i=0;i<4;i++){vec2 o=i<2?vec2(float(i)*4.-2.,0.):vec2(0.,float(i)*4.-10.);tall*=step(abs(textureLod(groundMap,(root+o-field.xy)*field.z,0.).a-g.a),1.1);}
  float t=position.y,turn=a*6.28;vec2 lean=vec2(sin(turn),cos(turn));
  vec3 p=vec3(position.x*lean.y+position.z*lean.x,0.,-position.x*lean.x+position.z*lean.y);
  p.xz+=(lean*(.3+.5*b)*tall+vec2(.05,.03)*wind*sin(time*1.7+root.x*.6+root.y*.4))*t*t;p.y=t*tall;
  vec3 world=vec3(root.x,-g.a-.03,root.y)+p*step(.02,tall);
  away=world-cameraPosition;pigment=turf(root)*(.6+.9*t)*vec3(1.,1.06,.8);bend=normalize(vec3(lean.x*.3,1.,lean.y*.3));
  mark=0.;rim=vec2(-9.);kind=22.;make=vec4(1.,1.,.7,0.);touch=vec2(0.);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
// The square of world that is baked: its corner, one over its side, and whether it is ready.
const west=-580,north=-640,side=1280,LAYERS=14,BAKED=5;
const camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
export class Bake {
  renderer:T.WebGLRenderer;light:CityLight;stage=new T.Scene();quad:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;small:boolean;
  grass:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>;textures:T.WebGLArrayRenderTarget;ground:T.WebGLRenderTarget;sky:T.WebGLRenderTarget;glow:T.WebGLRenderTarget;pools?:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>;ready=false;lit:T.ShaderMaterial;
  constructor(renderer:T.WebGLRenderer,light:CityLight,small:boolean){
    this.renderer=renderer;this.light=light;this.small=small;const n=small?256:512,map=(side:number,mips=false)=>new T.WebGLRenderTarget(side,side,{depthBuffer:mips,type:mips?T.HalfFloatType:T.UnsignedByteType,generateMipmaps:mips,minFilter:mips?T.LinearMipmapLinearFilter:T.LinearFilter});
    this.textures=new T.WebGLArrayRenderTarget(n,n,LAYERS,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,anisotropy:small?2:4});
    this.ground=map(1024,true);this.sky=map(small?512:1024);this.glow=map(512);
    const lawn=new T.InstancedBufferGeometry(),at:number[]=[],order:number[]=[];for(let i=0;i<5;i++){const x=Math.sin(i*2.4)*.13,z=Math.cos(i*2.4)*.13,w=.011+i%2*.005,n=i*5;at.push(x-w,0,z,x+w,0,z,x-w*.7,.55,z,x+w*.7,.55,z,x,1,z);order.push(n,n+1,n+2,n+1,n+3,n+2,n+2,n+3,n+4)}
    lawn.setIndex(order);lawn.setAttribute("position",new T.Float32BufferAttribute(at,3));lawn.instanceCount=ROW*ROW;
    const blade=paintMaterial(light,{CITY:1,BLADE:1},true,facade);blade.vertexShader=blades;this.grass=new T.Mesh(lawn,blade);this.grass.frustumCulled=false;this.grass.visible=false;
    const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    this.lit=new T.ShaderMaterial({...pools,uniforms:{field:light.field,groundMap:light.groundMap},blending:T.AdditiveBlending,transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
    this.quad=new T.Mesh(g,this.skin(0));this.quad.frustumCulled=false;this.stage.add(this.quad);this.stage.matrixWorldAutoUpdate=false;
  }
  private skin(i:number){return this.pass(skins,{},{SIDE:this.textures.width+".",LAYER:i+"."})}
  private pass(fragmentShader:string,uniforms:Record<string,T.IUniform>,defines={}){return new T.ShaderMaterial({vertexShader:flat,fragmentShader,uniforms,defines,depthTest:false,depthWrite:false})}
  private draw(scene:T.Scene,eye:T.Camera,target:T.WebGLRenderTarget,layer=0){const r=this.renderer;r.setRenderTarget(target,layer);r.render(scene,eye);r.setRenderTarget(null)}
  // Each step is small enough to hide inside one frame. The first few only start the shaders.
  *steps(scene:T.Scene,still:T.Object3D[],lamps:()=>Iterable<T.Vector4>):Generator<void>{
    const {light,quad,renderer,ground,sky}=this,paints=Array.from({length:LAYERS},(_,i)=>i?this.skin(i):quad.material),march=this.pass(open,{map:{value:ground.texture},size:{value:side}}),plain=new T.ShaderMaterial({...above,side:T.DoubleSide}),all=[...paints,march,plain,this.lit];
    const built=(m:T.Material)=>(renderer.properties.get(m) as {currentProgram?:{isReady():boolean}}).currentProgram?.isReady()??true;
    for(const m of all){quad.material=m as T.ShaderMaterial;renderer.compile(this.stage,camera);yield}
    // Copies of a thing are drawn by another shader than the thing alone.
    const met=new Set<string>();for(const o of still as T.InstancedMesh[]){const kind=!!o.isInstancedMesh+" "+!!o.instanceColor;if(!o.isMesh||met.has(kind))continue;met.add(kind);const one=o.clone(false),m=plain.clone();one.material=m;all.push(m);renderer.compile(one,camera);yield}
    if(!this.small){renderer.compile(this.grass,camera,scene);yield}
    while(!all.every(built))yield;
    for(const [i,p] of paints.entries()){quad.material=p;this.draw(this.stage,camera,this.textures,i);p.dispose();yield}
    light.skins.value=this.textures.texture;light.detail.value=.001;
    const down=new T.OrthographicCamera(side/2,-side/2,side/2,-side/2,0,300);
    // Looking down with north at the foot of the picture, so its corners match the map's.
    down.position.set(west+side/2,150,north+side/2);down.up.set(0,0,1);down.lookAt(down.position.x,0,down.position.z);down.updateMatrixWorld();down.layers.set(BAKED);
    for(const o of still)o.layers.enable(BAKED);
    scene.overrideMaterial=plain;const back=scene.background,alpha=renderer.getClearAlpha();scene.background=null;renderer.setClearAlpha(0);
    try{this.draw(scene,down,ground)}finally{scene.overrideMaterial=null;scene.background=back;renderer.setClearAlpha(alpha);for(const m of all)if(m!==march&&m!==this.lit)m.dispose()}
    light.groundMap.value=ground.texture;yield;
    quad.material=march;const strips=16,h=sky.height/strips,clear=renderer.autoClear;
    for(let i=0;i<strips;i++){sky.scissorTest=true;sky.scissor.set(0,i*h,sky.width,h);renderer.autoClear=false;this.draw(this.stage,camera,sky);renderer.autoClear=clear;yield}
    march.dispose();light.openMap.value=sky.texture;light.field.value.set(west,north,1/side,.001);this.lamps(lamps());this.ready=true;
    if(!this.small){while(!built(this.grass.material))yield;scene.add(this.grass)}
  }
  // Pools of light under every lamp still standing.
  lamps(list:Iterable<T.Vector4>){
    const at=[...list].flatMap(l=>l.toArray()),{light}=this;
    if(!this.pools){
      const g=new T.InstancedBufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);
      this.pools=new T.Mesh(g,this.lit);this.pools.frustumCulled=false;
    }
    const g=this.pools.geometry;g.dispose();g.setAttribute("at",new T.InstancedBufferAttribute(new Float32Array(at),4));g.instanceCount=at.length/4;
    this.stage.remove(this.quad);this.stage.add(this.pools);this.draw(this.stage,camera,this.glow);this.stage.remove(this.pools);this.stage.add(this.quad);light.lampMap.value=this.glow.texture;
  }
  // Whether any lawn lies near enough for its blades to show.
  lawn(plan:Plan,x:number,z:number){
    const i=Math.floor((x-edge)/cellSize),j=Math.floor((z-top)/cellSize);
    for(let b=j-4;b<=j+4;b++)for(let a=i-4;a<=i+4;a++)if(a>=0&&a<nx&&(plan.zone[b*nx+a]===3||plan.zone[b*nx+a]===0&&edge+a*cellSize<50))return true;
    return false;
  }
  // Detail and baked light ease in, so nobody sees the city change.
  ease(dt:number){const {detail,field}=this.light;if(detail.value)detail.value=Math.min(1,detail.value+dt*.8);if(this.ready)field.value.w=Math.min(1,field.value.w+dt*.6)}
  dispose(){this.grass.removeFromParent();this.grass.geometry.dispose();this.grass.material.dispose();for(const t of [this.textures,this.ground,this.sky,this.glow])t.dispose();this.quad.geometry.dispose();this.quad.material.dispose();this.pools?.geometry.dispose();this.lit.dispose()}
}
