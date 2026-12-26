import * as T from "../core.js";
import { clamp,hash,random,smooth } from "../../../city/spatial";
import { coast,hill,north,nx,nz,cellSize,sample,shore,west } from "../../../city/land";
import type { Prop } from "../../../city/plan";
import { props,type PropKind } from "../../../city/props";
import { current,fetched,picture } from "../../../city/transport";
import { FAR,MOVING,color,type Caster } from "./daylight";
import { facade,type CityLight } from "./facade";
import { soft } from "./rig";
import type { Field,Scenery,Ware as Better } from "./scenery";
import { common,holes,shader,vertex } from "./shading";
import type { Press } from "./squeeze";

// The surfaces everything shares, in the order they are fetched. What stands on the beach comes first.
const shelf=["sand","trod","prints","rock","scrub","turf","bark","wood","canvas","smooth","concrete","scans","more","leaves","plants","fronds"],urgent=[0,1,2,8,9,7,6,15,14,13,3,5,4,10,11,12];
type Shape={n:number;low:number[];span:number;cuts:number[];near?:number[]};
type Skins={coat:{value:T.Texture|null};relief:{value:T.Texture|null}};

const at=/* glsl */`
attribute vec4 facing;attribute vec4 paint;
uniform vec3 eye;
varying vec4 tone;varying vec3 bend;varying vec3 away;varying vec2 lay;varying vec3 what;varying vec3 dyed;
void main(){
  float fade=instanceMatrix[0].w,flags=floor(facing.w+.5);
  mat4 put=instanceMatrix;put[0].w=0.;
  vec2 o=facing.xy/127.;vec3 n=vec3(o,1.-abs(o.x)-abs(o.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);
  vec4 world=modelMatrix*(put*vec4(position.xyz,1.));
  bend=normalize(mat3(modelMatrix)*(mat3(put)*n));
  // Whatever grows or hangs loose moves with the wind, the more the further it is from its root.
  float loose=position4.w;
  if(loose>0.){vec3 root=put[3].xyz;float gust=sin(time*1.1+root.x*.07+root.z*.05)*.6+sin(time*2.7+root.x*.31+position.y*3.)*.3,w=.25+wind;
    world.xz+=vec2(.05,.028)*gust*w*loose*3.2;world.xyz+=vec3(sin(time*3.7+world.z*2.1),sin(time*3.1+world.x*2.3),cos(time*3.3+world.x*1.9))*.02*w*loose;}
  away=world.xyz-cameraPosition;tone=paint;lay=uv/1024.;what=vec3(facing.z,flags,fade);
  dyed=vec3(1.);
  #ifdef USE_INSTANCING_COLOR
    // Dye fades in the sun: no cloth stays as pure as a swatch.
    if(mod(flags,2.)>.5)dyed=mix(vec3(dot(instanceColor,vec3(.3,.6,.1))),instanceColor,.74)*.9+.012;
  #endif
  gl_Position=projectionMatrix*viewMatrix*world;
}`.replace("attribute vec4 facing;","uniform float time;uniform float wind;attribute float sway;attribute vec4 facing;").replace("position4.w","sway");
// Leaves cover less and less of a small picture of them, so the cut moves with the size.
const cover=`
float leafy(float a){vec2 e=max(abs(dFdx(lay)),abs(dFdy(lay)))*vec2(textureSize(relief,0).xy);return a*(1.+.3*max(0.,log2(max(e.x,e.y))));}`;
const surfaceOf=/* glsl */`
varying vec4 tone;varying vec3 bend;varying vec2 lay;varying vec3 what;varying vec3 dyed;
uniform sampler2DArray coat;uniform sampler2DArray relief;uniform float blend;uniform vec4 subject;uniform vec3 lamp;
uniform vec4 beam;uniform vec3 beamDir;
${common}
${facade.slice(0,facade.indexOf("#ifdef DRESSED"))}
${cover}
void main(){
  float dist=length(away),night=1.-sun,open=1.,alpha=1.,screen=${holes},fade=what.z;
  // One kind thins out while the next comes in, each through the holes the other leaves.
  if(fade>0.?screen>=fade:screen<-fade)discard;
  vec3 v=away/dist,spot=away+cameraPosition,dx=dFdx(away),dy=dFdy(away),face=normalize(cross(dx,dy)),low=skyLow,extra=vec3(0.),sight=subject.xyz-cameraPosition;
  float along=dot(away,sight)/dot(sight,sight),off=length(away-sight*along),flags=floor(what.y+.5);
  bool leaf=mod(floor(flags/2.),2.)>.5,cloth=mod(floor(flags/4.),2.)>.5,lit=mod(floor(flags/8.),2.)>.5;float metal=mod(floor(flags/16.),2.);
  // Nothing comes between the lens and the player.
  if(max(1.-smoothstep(leaf?2.2:1.2,leaf?4.4:2.4,dist),(1.-smoothstep(.7,leaf?2.1:1.5,off))*.88*step(along,.9)*step(0.,along))*subject.w>screen)discard;
  if(dot(face,v)>0.)face=-face;
  float layer=floor(what.x+.5);vec4 skin=texture(coat,vec3(lay,layer)),r=texture(relief,vec3(lay,layer));
  if(leaf&&layer>12.5){
    float a=leafy(skin.a);if(layer<14.5)a*=smoothstep(.04,.24,abs(dot(face,v)));
    alpha=clamp((a-.5)/max(fwidth(a),.001)+.5,0.,1.);if(alpha<blend)discard;
  }
  vec3 n=normalize(bend);if(!leaf&&!gl_FrontFacing)n=-n;
  vec2 ux=dFdx(lay),uy=dFdy(lay);
  vec3 px=cross(dy,n),py=cross(n,dx),t=px*ux.x+py*uy.x,b=px*ux.y+py*uy.y;float size=inversesqrt(max(max(dot(t,t),dot(b,b)),1e-20));
  vec2 s=r.ag*2.-1.;float fine=1.-smoothstep(30.,90.,dist);
  n=normalize(n+(t*s.x-b*s.y)*size*(leaf?.55:.95)*fine);
  vec3 base=pow(max(vec3(0.),tone.rgb*skin.rgb*2.),vec3(2.2))*dyed;
  float shade=tone.a*(leaf||layer<10.5||layer>12.5?1.:.35+.65*skin.a),rough=clamp(1.-r.r,.1,1.);if(cloth||leaf)rough=max(rough,leaf?.52:.8);
  if(layer>5.5&&layer<8.5&&!leaf)rough=max(rough,.55);
  float grime=texture2D(grain,spot.xz*.31+spot.y*.23).g;
  if(!leaf&&!lit)base*=cloth?.94+.08*grime:.86+.22*grime;
  base*=1.-.3*wet*step(.2,n.y);rough=mix(rough,.24,wet*max(0.,n.y)*.7);
  around(spot,n,night,open,low,extra);extra*=base;open*=shade;low*=.35+.65*shade;
  float nl=dot(n,sunDir),lightOn=nl>0.?shadowAt(spot,face):0.;
  // The sun comes through leaves and awnings from behind.
  if(leaf){float c=shadowAt(spot,sunDir*3.);lightOn=nl>0.?mix(lightOn,c,.5):0.;extra+=base*(layer>13.5&&layer<14.5?vec3(.8,.7,.42):vec3(1.12,1.12,.5))*key*(max(0.,-nl)*.42+.12+pow(max(dot(v,sunDir),0.),4.)*.65)*c*shade;}
  else if(cloth)extra+=base*(.4+.6*base)*key*max(0.,-nl)*.62*shadowAt(spot+sunDir*.3,sunDir)*(.8+.2*skin.g);
  vec3 c=surface(base,rough,metal,n,v,lightOn,open,low);
  if(lit)extra+=base*(night*3.4+.12);
  if(beam.w>.01){vec3 d=spot-beam.xyz;float q=dot(d,d);if(q<2100.){float len=sqrt(q);extra+=base*vec3(1.5,1.4,1.2)*smoothstep(.76,.97,dot(d/len,beamDir))*beam.w*(1.-len/46.)*(1.-len/46.)*(.25+.75*max(0.,-dot(d/len,n)))*smoothstep(.4,3.,len);}}
  gl_FragColor=emit(fogged(c+extra,spot),alpha);
}`;
const shadowOf=/* glsl */`
varying vec2 lay;varying vec3 what;uniform sampler2DArray coat;
void main(){if(mod(floor(what.y/2.+.25),2.)>.5&&what.x>12.5&&texture(coat,vec3(lay,floor(what.x+.5))).a<.42)discard;if(abs(what.z)<.5)discard;gl_FragColor=vec4(1.);}`;

// Ground from photographs of sand, turf and rock. Everything the city laid itself, roads and squares, keeps the skin it has.
const land=/* glsl */`
uniform sampler2DArray coat;uniform sampler2DArray relief;uniform float arrive;
vec4 colorOf(float l,vec2 q,vec2 a,vec2 b){return textureGrad(coat,vec3(q,l),a,b);}
vec4 shapeOf(float l,vec2 q,vec2 a,vec2 b){vec4 s=textureGrad(relief,vec3(q,l),a,b);return vec4(s.a*2.-1.,1.-s.g*2.,s.r,1.);}
// One surface laid three times at sizes and turns that never line up again.
void blended(float l,vec2 p,vec2 a,vec2 b,float k,float seed,out vec3 c,out vec2 s,out float shine){
  mat2 m=mat2(.8,-.6,.6,.8),o=mat2(.28,.96,-.96,.28);
  vec4 g=shapeOf(l,p*k,a*k,b*k),h=shapeOf(l,m*p*k*.37,m*a*k*.37,m*b*k*.37);
  c=mix(colorOf(l,p*k,a*k,b*k).rgb,colorOf(l,m*p*k*.37,m*a*k*.37,m*b*k*.37).rgb,.35+.35*seed)*mix(vec3(1.),colorOf(l,o*p*k*.083,o*a*k*.083,o*b*k*.083).rgb*2.,.5);
  s=mix(g.xy,h.xy*m,.4);shine=mix(g.z,h.z,.4);
}
void dress(vec3 spot,vec3 v,vec3 face,float dist,vec3 dx,vec3 dy,float night,inout vec3 n,inout vec3 base,inout float rough,inout float metal,inout vec3 extra){
  if(arrive<${holes})discard;
  bool cliff=mark>6.5&&mark<7.5,bare=mark<.5;
  if(!cliff&&!bare){plainly(spot,v,face,dist,dx,dy,night,n,base,rough,metal,extra);return;}
  vec2 p=spot.xz,hillside=p-vec2(${hill.x}.,${hill.z}.);
  vec4 g=texture2D(grain,p*.021),f=texture2D(grain,p.yx*.173),m=texture2D(grain,p*.0043);
  bool lawn=bare&&base.g>base.r*1.04;metal=0.;rough=.94;
  vec3 given=base,c;vec2 s;float shine,near=1.-smoothstep(9.,34.,dist);
  if(bare&&!lawn&&spot.y<4.5&&p.x>-20.){
    // Sand: lumps that feet left, the wind's own slow shapes, single grains close to the lens, and prints of bare feet.
    blended(1.,p,dx.xz,dy.xz,.42,g.g,c,s,shine);
    float tide=spot.y+(g.g-.5)*.34+(f.r-.5)*.05,damp=1.-smoothstep(.12,.52,tide),soaked=1.-smoothstep(-.02,.2,tide),dry=1.-damp;
    vec2 k=s*mix(.5,1.05,smoothstep(.3,.75,m.g+(f.g-.5)*.4));
    float busy=smoothstep(.36,.6,texture2D(grain,p*.013+.3).b)*(1.-soaked);
    vec4 foot=shapeOf(2.,p*.25,dx.xz*.25,dy.xz*.25);float pressed=textureGrad(coat,vec3(p*.25,2.),dx.xz*.25,dy.xz*.25).a;
    vec2 q=mat2(.8,.6,-.6,.8)*p*.19+.37;mat2 turn=mat2(.8,.6,-.6,.8);vec4 other=shapeOf(2.,q,turn*dx.xz*.19,turn*dy.xz*.19);
    k=mix(k,k*.35,pressed*busy);k+=(foot.xy+other.xy*turn*.8)*busy*1.25*(1.-smoothstep(18.,55.,dist));
    if(near>0.){vec4 e=shapeOf(0.,p*2.3,dx.xz*2.3,dy.xz*2.3);k+=e.xy*.5*near*(1.-damp*.6);c*=mix(vec3(1.),colorOf(0.,p*2.3,dx.xz*2.3,dy.xz*2.3).rgb*2.,near*.8);
      // Bright and dark grains, and now and then one that flashes.
      vec2 cell=p*340.;float foot2=max(length(dx.xz),length(dy.xz))*340.,one=rnd(floor(cell)),show=near*smoothstep(1.6,.5,foot2);c*=1.+(one-.5)*.34*show;extra+=key*.5*step(.9975,one)*show*dry*step(.5,fract(one*913.+dot(v.xz,vec2(9.,7.))));}
    // Weed and broken shell lie where the last high water left them.
    float line=smoothstep(.05,.0,abs(tide-.6-.09*sin(p.y*.17+g.r*7.)))*smoothstep(.42,.66,f.b);
    vec3 pale=given*vec3(1.02,.99,.95);
    base=pale*pow(c*2.,vec3(1.35))*(.86+.3*(g.b-.5)+.26*(m.r-.5)+.12);base*=mix(vec3(1.),vec3(.88,.93,1.02),smoothstep(.45,.75,m.b)*.4);
    base*=1.-.12*pressed*busy;base=mix(base,base*vec3(.42,.36,.27),line*.6*(1.-smoothstep(30.,80.,dist)));
    base*=mix(vec3(1.),vec3(.56,.52,.49),smoothstep(0.,1.,damp));k*=1.-damp*.75;
    n=normalize(n+vec3(k.x,0.,k.y)*(1.-smoothstep(70.,190.,dist)));rough=mix(.93,mix(.5,.1,soaked),damp);
  }else{
    // Hills: turf that is lush in the hollows and burnt on the ridges, bare earth where it is steep, and rock under it all.
    float apart=length(hillside),knoll=smoothstep(190.,170.,apart),steep=1.-n.y;
    vec3 round=normalize(vec3(hillside/max(1.,apart)*.9,.55).xzy);if(cliff)n=normalize(mix(n,round,.35*knoll));
    vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;
    float wide=texture2D(grain,p*.0019+.17).r,mid=texture2D(grain,p*.0087).b;
    blended(5.,p,dx.xz,dy.xz,lawn&&spot.y<3.?.5:.36,g.r,c,s,shine);
    float moist=clamp(.5+(wide-.5)*1.5+(mid-.5)*.9+(g.g-.5)*.4,0.,1.);
    vec3 lush=mix(vec3(.105,.135,.036),vec3(.062,.1,.028),f.g),burnt=mix(vec3(.3,.235,.105),vec3(.235,.2,.085),g.b),green=mix(burnt,lush,lawn&&spot.y<3.?.45+.55*smoothstep(.2,.55,moist):smoothstep(.34,.7,moist));
    vec3 grass=green*pow(c*2.,vec3(1.8));vec2 slope=s*.9;
    if(!lawn||spot.y>3.){
      vec2 e=p*.085;vec4 soil=colorOf(4.,e,dx.xz*.085,dy.xz*.085);vec4 lump=shapeOf(4.,e,dx.xz*.085,dy.xz*.085);
      float bald=smoothstep(.42,.78,(1.-soil.a)*.55+steep*1.7+(mid-.5)*.6+(f.b-.5)*.25);
      grass=mix(grass,vec3(.27,.19,.115)*pow(soil.rgb*2.,vec3(1.6))*(.8+.4*g.b),bald*.85);slope=mix(slope,lump.xy,.5);
    }
    if(!cliff&&!lawn&&spot.y<3.)grass=given*pow(c*2.,vec3(1.3))*(.85+.35*(g.b-.5)+.15);
    base=grass;vec3 lumps=vec3(slope.x,0.,slope.y);rough=.92;
    float stone=cliff?smoothstep(.2,.42,steep+(g.r-.5)*.28+(f.r-.5)*.16):smoothstep(.36,.5,steep+(g.r-.5)*.2);
    if(stone>0.){
      vec3 k=vec3(0.);vec3 ink=vec3(0.);
      for(int i=0;i<2;i++){float z=i==0?.19:.051,part=i==0?.6:.4;
        vec4 ax=colorOf(3.,spot.zy*z,dx.zy*z,dy.zy*z),ay=colorOf(3.,p*z,dx.xz*z,dy.xz*z),az=colorOf(3.,spot.xy*z,dx.xy*z,dy.xy*z);ink+=part*(ax.rgb*w.x+ay.rgb*w.y+az.rgb*w.z);
        vec2 sx=shapeOf(3.,spot.zy*z,dx.zy*z,dy.zy*z).xy,sy=shapeOf(3.,p*z,dx.xz*z,dy.xz*z).xy,sz=shapeOf(3.,spot.xy*z,dx.xy*z,dy.xy*z).xy;k+=part*(vec3(0.,sx.y,sx.x)*w.x+vec3(sy.x,0.,sy.y)*w.y+vec3(sz.x,sz.y,0.)*w.z);}
      float band=texture2D(grain,vec2(p.x+p.y,spot.y*3.4)*.012).r;
      vec3 rock=mix(vec3(.33,.262,.2),vec3(.27,.235,.205),g.g)*pow(ink*2.,vec3(1.7))*(.7+.55*band);rock=mix(rock,rock*vec3(.7,.78,.55),smoothstep(.5,.8,n.y+(f.g-.5)*.5)*.6);
      base=mix(base,rock,stone);lumps=mix(lumps,k*1.7,stone);
    }
    n=normalize(n+lumps*(1.-.6*smoothstep(60.,260.,dist)));
  }
  if(wet>.01){base*=mix(1.,.55,wet*(lawn?.4:.7));rough=mix(rough,.5,wet*.6);}
}`;

const cm=new T.Matrix4(),m=new T.Matrix4();
// One kind of thing at its three sizes. The first is for close by, the last for the end of the street.
class Stock implements Better {
  swap=0;due=false;meshes:T.InstancedMesh[]=[];box:number[];near:number;mid:number;far:number;room:number;
  constructor(shape:Shape,solids:T.BufferGeometry[],field:Field,paint:T.Material,cast:T.Material,small:boolean){
    const [a,b]=shape.near??[small?7:13,small?20:38];this.near=small?a*.7:a;this.mid=small?b*.7:b;this.far=field.far;this.box=[...shape.low.map(v=>v*100),shape.span*100];this.room=field.seen.instanceMatrix.count;
    for(const g of solids){const o=new T.InstancedMesh(g,paint,this.room) as T.InstancedMesh&{shade?:T.Material};o.instanceColor=new T.InstancedBufferAttribute(new Float32Array(this.room*3).fill(1),3);o.shade=cast;o.frustumCulled=false;o.layers.enable(MOVING);o.count=0;o.visible=false;this.meshes.push(o)}
  }
  sort(from:Float32Array,tint:Float32Array|undefined,n:number,x:number,z:number){
    const {near,mid,far,box,meshes}=this,s=this.swap,count=[0,0,0];
    if(s>0)for(let i=0;i<n;i++){
      const o=i*16,d=Math.hypot(from[o+12]-x,from[o+14]-z);
      const put=(l:number,fade:number)=>{
        const a=meshes[l].instanceMatrix.array as Float32Array,k=count[l]*16,q=box[3];if(count[l]>=this.room)return;
        for(let c=0;c<3;c++){a[k+c]=from[o+c]*q;a[k+4+c]=from[o+4+c]*q;a[k+8+c]=from[o+8+c]*q;a[k+12+c]=from[o+12+c]+from[o+c]*box[0]+from[o+4+c]*box[1]+from[o+8+c]*box[2]}
        a[k+3]=fade;a[k+7]=a[k+11]=0;a[k+15]=1;if(tint)(meshes[l].instanceColor!.array as Float32Array).set(tint.subarray(i*3,i*3+3),count[l]*3);count[l]++;
      };
      const l=d<near?0:d<mid?1:2;
      if(s<1){put(l,s);continue}
      const edge=l?d<near*1.12&&l===1?near:d<mid*1.12&&l===2?mid:0:0;
      if(edge){const k=clamp((d-edge)/(edge*.12));put(l,Math.max(.001,k));if(k<1)put(l-1,-Math.max(.001,k))}
      else put(l,d>far*.86?Math.max(.001,1-(d-far*.86)/(far*.14)):1);
    }
    meshes.forEach((o,l)=>{const n=count[l];o.count=n;o.visible=n>0;if(!n)return;const a=o.instanceMatrix,c=o.instanceColor!;a.clearUpdateRanges();a.addUpdateRange(0,n*16);a.needsUpdate=true;if(tint){c.clearUpdateRanges();c.addUpdateRange(0,n*3);c.needsUpdate=true}});
  }
}
// What only dresses a place: nobody bumps into it, so it is laid out here and never slows the game down.
type Bit={kind:string;x:number;z:number;yaw?:number;size?:number;tint?:string;y?:number};
const cloths=["#ff7a66","#4fb0b0","#ffc857","#6d86c9","#f28fb0","#8fc7a0"];
function dressing(scenery:Scenery,small:boolean){
  const {plan}=scenery,out:Bit[]=[],r=random(510),h=(x:number,z:number)=>sample(plan.heights,x,z),zone=(x:number,z:number)=>plan.zone[Math.round((z-north)/cellSize-.5)*nx+Math.round((x-west)/cellSize-.5)];
  const grid=new Map<number,Prop[]>(),cell=(x:number,z:number)=>Math.floor(x/6)*4096+Math.floor(z/6);for(const p of plan.props){const k=cell(p.x,p.z);(grid.get(k)??grid.set(k,[]).get(k)!).push(p)}
  const free=(x:number,z:number,q:number)=>{for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const p of grid.get(cell(x+i*6,z+j*6))??[])if((p.x-x)**2+(p.z-z)**2<(props[p.kind][0]+q)**2)return false;return true};
  const roads=plan.tracks.map(t=>({t,half:t.way.width/2+(t.way.walk||1)+.6})),off=(x:number,z:number)=>roads.every(({t,half})=>{for(let k=0;k<t.n;k++){const a=t.x[k]-x,b=t.z[k]-z;if(a*a+b*b<half*half)return false}return true});
  const built=(x:number,z:number,q:number)=>plan.blocks.some(b=>{const a=Math.abs(b.x-x),c=Math.abs(b.z-z);if(a>40||c>40)return false;const s=Math.sin(b.yaw),o=Math.cos(b.yaw),u=x-b.x,w=z-b.z;return Math.abs(u*o-w*s)<b.w/2+q&&Math.abs(u*s+w*o)<b.d/2+q})||plan.pads.some(p=>{const u=x-p.x,w=z-p.z;return Math.hypot(u,w)<Math.max(p.w,p.d)*.72+q});
  const near=(x:number,z:number,list:[string,number,number,number?,string?,number?][])=>{for(const [kind,dx,dz,yaw,tint,size] of list)out.push({kind,x:x+dx,z:z+dz,yaw,tint,size})};
  // The first thing anyone sees: somebody's morning on the sand.
  near(93,-352,[["towel",7.2,3.6,.5,cloths[0]],["towel",9,5.4,.2,cloths[1]],["cooler",8.6,7.6,.4,"#4b78bf"],["flops",6.2,2.1,1.1,"#ffc857"],["bucket",4.6,3.1,2,"#f28fb0"],["ringbuoy",-3.4,6.4,.3],["shell",2.1,-1.6,.4],["shell",5.2,.6,2.1],["shell",-1.9,5.2,1],["shell",-5.6,2.2,3],["star",4.5,2.4,.3],["star",-6.4,4.6,1.8],["drift",-9.2,1.8,.8],["weed",3.1,-4.2,.6],["tuft",11.6,-1.4,.2],["tuft",12.2,.1,1.7,undefined,.8],["tuft",-9.8,-2.4,2.6],["tuft",-10.6,-1.2,.5,undefined,.75],["tuft",11.2,8.6,1.2]]);
  // Dune grass in clumps along the back of the beach, and what the tide brought in along its front.
  for(let i=0;i<(small?150:420);i++){const z=-486+r()*540,x=71+r()*r()*17,clump=Math.sin(z*.31)+Math.sin(z*.083+2)+Math.sin(x*.4);if(clump<.2||!free(x,z,.3)||built(x,z,.2))continue;out.push({kind:r()<.12?"bloom":"tuft",x,z,yaw:r()*6.3,size:.6+r()*.75})}
  for(let i=0;i<(small?110:300);i++){const z=-486+r()*540,edge=coast(z),k=r(),x=edge-(k<.4?6.5+r()*3.5:9+r()*22);if(x<74||!free(x,z,.3)||built(x,z,.1))continue;out.push({kind:k<.4?"weed":k<.72?"shell":k<.8?"star":k<.9?"stone":"drift",x,z,yaw:r()*6.3,size:k>=.8&&k<.9?.25+r()*.4:.8+r()*.6})}
  for(const p of plan.props){if(p.x<72||p.z>60||p.z<-486)continue;const k=r(),a=r()*6.3,x=p.x+Math.sin(a)*1.7,z=p.z+Math.cos(a)*1.7;if(p.kind==="parasol"&&free(x,z,.5))out.push({kind:k<.55?"towel":k<.8?"cooler":"flops",x,z,yaw:a+(r()-.5),tint:cloths[Math.floor(r()*6)]});else if(p.kind==="castle"&&free(x,z,.2))out.push({kind:"bucket",x:p.x+Math.sin(a)*1.3,z:p.z+Math.cos(a)*1.3,yaw:a,tint:cloths[Math.floor(r()*6)]})}
  // The hills: shrubs in drifts, grass between them, and stones where it is steep.
  for(let i=0,n=0;i<9000&&n<(small?420:1500);i++){
    const x=west+20+r()*(64-west),z=north+20+r()*(600-north),y=h(x,z);if(y<3.2||!off(x,z))continue;const slope=Math.abs(h(x+3,z)-h(x-3,z))+Math.abs(h(x,z+3)-h(x,z-3)),drift=Math.sin(x*.061+z*.043)+Math.sin(z*.09-x*.037+1)+Math.sin(x*.21)*.5;
    if(!free(x,z,.5)||built(x,z,.8))continue;const k=r();
    if(slope>4.6){if(k<.3){out.push({kind:k<.1?"crag":"stone",x,z,yaw:r()*6.3,size:.6+r()*1.3});n++}else if(k<.55){out.push({kind:"shrub",x,z,yaw:r()*6.3,size:.6+r()*.7});n++}}
    else if(drift>.1&&k<.75){out.push({kind:k<.34?"shrub":k<.62?"tuft":k<.68?"stone":"bloom",x,z,yaw:r()*6.3,size:.7+r()*.9});n++}
  }
  // Pots beside the doors of shops.
  for(const b of plan.buildings){if(b.style!=="shop"&&b.style!=="deco"||out.length>4200)continue;for(const s of [-1,1]){const u=s*(b.w/2-.7),w=b.d/2+.55,x=b.x+Math.cos(b.yaw)*u+Math.sin(b.yaw)*w,z=b.z-Math.sin(b.yaw)*u+Math.cos(b.yaw)*w;if(hash(b.seed+s,b.style)%5<2&&free(x,z,.4)&&off(x,z))out.push({kind:"pot",x,z,yaw:b.seed*7,y:b.base})}}
  void clamp;void shore;void smooth;void nz;void zone;return out.map(b=>({...b,y:b.y??h(b.x,b.z)}));
}
const ranges:Record<string,number>={shell:26,star:26,flops:30,weed:42,bucket:45,tuft:75,bloom:75,stone:120,shrub:220,crag:260};
export class Wares {
  skins:Skins={coat:{value:null},relief:{value:null}};paint!:T.ShaderMaterial;cast!:T.ShaderMaterial;earth!:T.ShaderMaterial;stock:Stock[]=[];arrive={value:0};gone=false;scenery:Scenery;light:CityLight;small:boolean;fine:boolean;group=new T.Group();over?:T.Group;
  constructor(scenery:Scenery,light:CityLight,small:boolean,fine:boolean){this.scenery=scenery;this.light=light;this.small=small;this.fine=fine;scenery.better=this;scenery.loose.add(this.group)}
  // Everything comes in one after another, and whatever is complete takes its place while the rest is still on the road.
  async open(press:Press,ready:(root:T.Object3D)=>Promise<void>,dirty:()=>void){
    const {small,skins,light,scenery}=this,files=(await current()).world,size=small?".s":"",data=await fetched(files["things"+size]);if(this.gone)return;
    skins.coat.value=press.pile(small?512:1024,shelf.length);skins.relief.value=press.pile(small?256:512,shelf.length);
    const u={...light,...skins},def=soft(this.fine);
    this.paint=new T.ShaderMaterial({uniforms:u,defines:{...def,CITY:1},vertexShader:at,fragmentShader:surfaceOf,side:T.DoubleSide,alphaToCoverage:true});
    this.cast=new T.ShaderMaterial({uniforms:u,vertexShader:at,fragmentShader:shadowOf,side:T.DoubleSide,colorWrite:false,polygonOffset:true,polygonOffsetFactor:1.4,polygonOffsetUnits:2});
    this.earth=new T.ShaderMaterial({uniforms:{...u,arrive:this.arrive},defines:{...def,CITY:1,DRESSED:1,EARTH:1},vertexShader:vertex,fragmentShader:shader(facade.replace("void dress(","void plainly(").replace(/#else\n#ifdef GLASS/,land+"\n#else\n#ifdef GLASS")),side:T.DoubleSide});
    const kinds=unpack(data),have=new Set<number>();await pause();
    const extra=dressing(scenery,small);await pause();
    for(const kind of new Set(extra.map(b=>b.kind)))if(kinds.has(kind))this.field(kind as PropKind,extra.filter(b=>b.kind===kind),kinds.get(kind)!.shape);
    const waiting=scenery.fields.filter(f=>kinds.has(f.kind)).map(f=>{const k=kinds.get(f.kind)!,s=new Stock(k.shape,k.solids,f,this.paint,this.cast,small);this.stock.push(s);this.group.add(...s.meshes);for(const o of s.meshes)scenery.moving.push(o as unknown as Caster);return {f,s,k}});
    let first=true;
    for(const l of urgent){
      const [a,b]=await Promise.all([picture(files[shelf[l]+size+".color"]),picture(files[shelf[l]+size+".relief"])]);if(this.gone)return;await press.add(a,b,skins.coat.value,skins.relief.value,l);if(this.gone)return;have.add(l);
      if(first){first=false;const probe=this.stock[0].meshes[0].clone(false) as T.InstancedMesh,dark=probe.clone(false) as T.InstancedMesh;dark.material=this.cast;const g=new T.Group();g.add(probe,dark);await ready(g);if(this.gone)return}
      for(const w of waiting)if(!w.f.ware&&[...w.k.of].every(i=>have.has(i))){w.f.ware=w.s;w.s.due=true;this.shadow(w.f,w.k);dirty()}
      if(have.has(0)&&have.has(1)&&have.has(2)&&have.has(3)&&have.has(4)&&have.has(5)&&!this.over)await this.ground(ready);
    }
  }
  // The far shadow map holds every one of a kind, so it is drawn from the plainest shape.
  private shadow(f:Field,k:Kind){
    const {low,span}=k.shape,deep=f.deep=f.base.slice();cm.makeScale(span*100,span*100,span*100).setPosition(low[0]*100,low[1]*100,low[2]*100);
    for(let i=0;i<f.list.length;i++)m.fromArray(deep,i*16).multiply(cm).toArray(deep,i*16);
    f.cast.geometry=k.solids[2];(f.cast as T.InstancedMesh).material=this.cast;(f.cast as unknown as Caster).shade=this.cast;
    f.list.forEach((p,i)=>{if(!this.scenery.hid.has(p))f.cast.setMatrixAt(i,m.fromArray(deep,i*16))});f.cast.instanceMatrix.needsUpdate=true;
  }
  private async ground(ready:(root:T.Object3D)=>Promise<void>){
    const {scenery}=this,old=scenery.chunks.filter(o=>(o as T.Mesh).material===scenery.earth) as T.Mesh[];if(!old.length)return;const over=this.over=new T.Group();
    await ready(new T.Mesh(old[0].geometry,this.earth));if(this.gone)return;
    for(const o of old){const n=new T.Mesh(o.geometry,this.earth);n.matrixAutoUpdate=false;n.matrix.copy(o.matrix);n.matrixWorldNeedsUpdate=true;n.renderOrder=1;over.add(n)}scenery.group.add(over);
  }
  private field(kind:PropKind,list:(Bit&{y:number})[],shape:Shape){
    const n=list.length,upright=["shrub","tuft","bloom","pot"].includes(kind),base=new Float32Array(n*16),tint=new Float32Array(n*3).fill(1),tall=shape.span,seen=new T.InstancedMesh(new T.BufferGeometry(),this.paint,n) as unknown as Field["seen"],cast=new T.InstancedMesh(new T.BufferGeometry(),this.cast,n);
    const plain:Prop[]=list.map(b=>({kind,x:b.x,z:b.z,y:b.y,yaw:b.yaw??0,size:b.size??1,tint:b.tint??"#ffffff"})),q=new T.Quaternion(),up=new T.Vector3(0,1,0),lean=new T.Quaternion(),v=new T.Vector3(),{heights}=this.scenery.plan;
    plain.forEach((p,i)=>{const e=.6;v.set(sample(heights,p.x-e,p.z)-sample(heights,p.x+e,p.z),2*e,sample(heights,p.x,p.z-e)-sample(heights,p.x,p.z+e)).normalize();q.setFromAxisAngle(up,p.yaw);if(!upright)q.premultiply(lean.setFromUnitVectors(up,v));m.compose(v.set(p.x,p.y,p.z),q,new T.Vector3().setScalar(.01*p.size)).toArray(base,i*16);const c=color(p.tint);tint.set([c.r**2.2,c.g**2.2,c.b**2.2],i*3)});
    seen.instanceColor=new T.InstancedBufferAttribute(new Float32Array(n*3),3);cast.visible=false;cast.layers.set(FAR);
    this.scenery.fields.push({kind,list:plain,far:Math.min(this.scenery.reach.value,(ranges[kind]??95)*(this.small?.7:1)),tall,base,ink:tint,seen,cast});
  }
  // A little further every frame, and the plain shapes go once nothing of them shows.
  ease(dt:number){
    for(const s of this.stock)if(s.due&&s.swap<1)s.swap=Math.min(1,s.swap+dt*1.4);
    if(this.over&&this.arrive.value<1){this.arrive.value=Math.min(1,this.arrive.value+dt*.9);if(this.arrive.value>=1){const {scenery}=this;for(const o of scenery.chunks as T.Mesh[])if(o.material===scenery.earth)o.material=this.earth;this.over.removeFromParent()}}
  }
  dispose(){this.gone=true;this.skins.coat.value?.dispose();this.skins.relief.value?.dispose();this.earth?.dispose()}
}
const pause=()=>new Promise(done=>setTimeout(done));
type Kind={shape:Shape;solids:T.BufferGeometry[];of:Set<number>};
// Shapes travel as differences between one corner and the next, low bytes first, which is what packs smallest.
function unpack(data:ArrayBuffer){
  const all=new Uint8Array(data),long=new DataView(data).getUint32(0,true),head:Record<string,Shape>=JSON.parse(new TextDecoder().decode(all.subarray(4,4+long))),out=new Map<string,Kind>();let o=4+long;
  for(const [name,shape] of Object.entries(head)){
    const {n,cuts}=shape,place=new Uint16Array(n*4),turn=new Int8Array(n*4),lay=new Int16Array(n*2),paint=new Uint8Array(n*4),sway=new Uint8Array(n),of=new Set<number>();
    const wide=(to:Uint16Array|Int16Array,k:number,step:number)=>{let v=0;for(let i=0;i<n;i++){const z=all[o+i]|all[o+n+i]<<8;v=v+((z>>>1)^-(z&1))&65535;to[i*step+k]=v}o+=n*2},slim=(to:Uint8Array|Int8Array,k:number,step:number)=>{let v=0;for(let i=0;i<n;i++){const z=all[o+i];v=v+((z>>>1)^-(z&1))&255;to[i*step+k]=v}o+=n};
    for(let e=0;e<3;e++)wide(place,e,4);for(let e=0;e<2;e++)slim(turn,e,4);for(let e=0;e<2;e++)wide(lay,e,2);for(let e=0;e<4;e++)slim(paint,e,4);slim(sway,0,1);slim(turn,2,4);slim(turn,3,4);
    for(let i=0;i<n;i++)of.add(turn[i*4+2]);
    const total=cuts.reduce((s,c)=>s+c,0),index=new Uint16Array(total);let v=0;for(let i=0;i<total;i++){const z=all[o+i]|all[o+total+i]<<8;v=v+((z>>>1)^-(z&1))&65535;index[i]=v}o+=total*2;
    const parts:Record<string,T.BufferAttribute>={position:new T.BufferAttribute(place,4,true),facing:new T.BufferAttribute(turn,4),uv:new T.BufferAttribute(lay,2),paint:new T.BufferAttribute(paint,4,true),sway:new T.BufferAttribute(sway,1,true)},whole=new T.BufferAttribute(index,1);let from=0;
    const solids=cuts.map(c=>{const g=new T.BufferGeometry();for(const [k,a] of Object.entries(parts))g.setAttribute(k,a);g.setIndex(whole);g.setDrawRange(from,c);g.boundingSphere=new T.Sphere(new T.Vector3(.5,.5,.5),1);from+=c;return g});
    out.set(name,{shape,solids,of});
  }
  return out;
}
