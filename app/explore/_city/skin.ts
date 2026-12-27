import * as T from "./engine";
import { MIRROR,MOVING } from "./daylight";
import { facade } from "./facade";
import { CALF,CHEST,count,HEAD,PELVIS,SPINE,spin,THIGH,times,V,WAIST,type Pose } from "./motion";
import type { Light } from "./rig";
import { common } from "./shading";

// A person as tools/art/people.mjs wrote them: corners bound to bones, in two or three levels of detail that share one set of corners.
type Head={name:string;n:number;tris:number[];joints:number[][];layers:number;low:number;kinds?:1;tone?:number[]};
export type Figure=Head&{geometry:T.BufferGeometry;bones:Float32Array;hip:number;starts:number[]};
export function readFigure(data:ArrayBuffer):Figure{
  const cut=new DataView(data).getUint32(0,true)+4,head:Head=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,cut-4))),b=new Uint8Array(data,cut),{n}=head,all=head.tris.reduce((s,t)=>s+t,0);let at=0;
  const walk=(size:number,out:Uint16Array|Int16Array,from:number,by:number)=>{for(let i=0,last=0;i<size;i++){const v=b[at+i]|b[at+size+i]<<8;out[from+i*by]=last+=v>>>1^-(v&1)}at+=size*2};
  const bytes=(out:Uint8Array,from:number)=>{for(let i=0;i<n;i++)out[from+i*4]=b[at+i];at+=n};
  const pos=new Int16Array(n*4),nor=new Uint8Array(n*4),uv=new Uint16Array(n*2),bone=new Uint8Array(n*4),load=new Uint8Array(n*4),more=new Uint8Array(n*4),index=new Uint16Array(all);
  for(let k=0;k<3;k++)walk(n,pos,k,4);for(let k=0;k<3;k++)bytes(nor,k);for(let k=0;k<2;k++)walk(n,uv,k,2);for(let k=0;k<4;k++)bytes(bone,k);for(let k=0;k<4;k++)bytes(load,k);for(let k=0;k<3;k++)bytes(more,k);walk(all,index,0,1);
  // The oldest file does not say which corners are eyes and which the inside of the mouth. There they are told by where they lie on the picture.
  if(!head.kinds)for(let i=0;i<n;i++)if(more[i*4]===1){const u=uv[i*2]/65535,v=uv[i*2+1]/65535;more[i*4+2]=v>.8&&u>.17&&u<.36?3:v>.6&&u<.17?4:0}
  const g=new T.BufferGeometry(),bones=Float32Array.from(head.joints.flat());
  g.setAttribute("position",new T.BufferAttribute(pos,4));g.setAttribute("facing",new T.BufferAttribute(new Int8Array(nor.buffer),4,true));g.setAttribute("place",new T.BufferAttribute(uv,2,true));g.setAttribute("bone",new T.BufferAttribute(bone,4));g.setAttribute("load",new T.BufferAttribute(load,4,true));g.setAttribute("more",new T.BufferAttribute(more,4));g.setIndex(new T.BufferAttribute(index,1));
  // Lids turn about the middle of the eye, so they slide over it.
  for(let i=0;i<4;i++)bones.copyWithin((54+i)*3,(52+i%2)*3,(53+i%2)*3);
  // The cards their hair is made of are lit as one round head of hair, not each on its own.
  if(head.name!=="max"){const h=HEAD*3,out=new Int8Array(nor.buffer),mid=bones[h+1]+.1;for(let i=0;i<n;i++)if(more[i*4]>1){const o=i*4,x=pos[o]/4096-bones[h],y=pos[o+1]/4096,z=pos[o+2]/4096-bones[h+2]-.01,u=y-Math.min(mid,y),l=Math.hypot(x,u,z)||1;[x,u,z].forEach((d,k)=>{out[o+k]=Math.round(d/l*105+out[o+k]*.17)})}}
  let from=0;const starts=head.tris.map(t=>(from+=t)-t);return {...head,geometry:g,bones,hip:bones[1],starts};
}
// Texels for the bones of one body, then the dyes for what it wears above and below the waist, how see-through it is and the dye for its hair.
const wide=count*3+3;
const bent=`
uniform highp sampler2D troupe;attribute vec4 facing;attribute vec4 bone;attribute vec4 load;attribute float row;
void bend(out vec3 spot,out vec3 way){
  ivec4 b=ivec4(bone+.5)*3;vec4 x=vec4(0.),y=vec4(0.),z=vec4(0.);
  for(int i=0;i<4;i++){float w=load[i];if(w<=0.)break;x+=w*texelFetch(troupe,ivec2(b[i],int(row+.1)),0);y+=w*texelFetch(troupe,ivec2(b[i]+1,int(row+.1)),0);z+=w*texelFetch(troupe,ivec2(b[i]+2,int(row+.1)),0);}
  vec4 p=vec4(position/4096.,1.);spot=vec3(dot(x,p),dot(y,p),dot(z,p));way=vec3(dot(x.xyz,facing.xyz),dot(y.xyz,facing.xyz),dot(z.xyz,facing.xyz));
}`;
const vertex=`${bent}
attribute vec2 place;attribute vec4 more;
varying vec3 away;varying vec3 side;varying vec3 where;varying vec3 make;varying vec4 dye;varying float veil;
#ifdef CLOSE
varying float above;
#endif
void main(){
#ifdef CLOSE
  above=more.z>.5&&more.z<1.5?1.:0.;
#endif
  vec3 spot;bend(spot,side);away=spot-cameraPosition;where=vec3(place,more.x);make=vec3(more.y/255.,max(0.,more.z-2.),0.);vec4 last=texelFetch(troupe,ivec2(${count*3+2},int(row+.1)),0);
  dye=more.z>2.5?vec4(0.):more.z>.5?texelFetch(troupe,ivec2(${count*3}+int(more.z-.5),int(row+.1)),0):more.x>.5?vec4(last.yzw,min(9.,last.y*999.)):vec4(0.);veil=last.x;
  // Somebody who performs in stripes has a white face, long white gloves and black tights.
  if(texelFetch(troupe,ivec2(${count*3},int(row+.1)),0).a>20.)make.z=abs(more.x-1.)<.5?1.:abs(bone.x-8.)<1.5||abs(bone.x-12.)<1.5||abs(bone.x-36.5)<15.?2.:bone.x>13.5&&bone.x<21.5?-1.:0.;
  if(make.z>1.5)for(int i=0;i<4;i++)if(abs(bone[i]-8.)<.5||abs(bone[i]-12.)<.5)make.z+=min(1.,load[i]*5.);
  gl_Position=projectionMatrix*viewMatrix*vec4(spot,1.);
}`;
const shadowVertex=`${bent}
attribute vec2 place;attribute vec4 more;varying vec3 where;
void main(){vec3 spot,way;bend(spot,way);where=vec3(place,more.x);gl_Position=projectionMatrix*viewMatrix*vec4(spot,1.);}`;
const shadowFragment=`precision mediump sampler2DArray;uniform sampler2DArray coat;varying vec3 where;
void main(){if(where.z>1.5&&texture(coat,where).a<.4)discard;gl_FragColor=vec4(1.);}`;
// Skin lets light in and gives it back a little further on, redder. Hair shines across its strands, cloth along its edge, and an eye like wet glass.
const fragment=`precision mediump sampler2DArray;
${common}
uniform sampler2DArray coat;uniform sampler2DArray relief;uniform vec3 lamp;
varying vec3 side;varying vec3 where;varying vec3 make;varying vec4 dye;varying float veil;
#ifdef CLOSE
// How wet the player is, and how far round the colour wheel the hoodie has been dyed.
uniform float damp;uniform float hue;varying float above;
uniform float level;
#endif
${facade}
float screen(vec2 p){p=floor(p);return fract(p.x*.5+p.y*p.y*.75);}
void main(){
  if(veil>.01&&screen(gl_FragCoord.xy*.5)*.25+screen(gl_FragCoord.xy)<veil)discard;
  float dist=length(away),night=1.-sun,open=1.,layer=floor(where.z+.5);vec3 v=away/dist,spot=away+cameraPosition,dx=dFdx(away),dy=dFdy(away),low=skyLow,extra=vec3(0.),q=vec3(where.xy,layer);
  vec4 c=texture(coat,q),r=texture(relief,q);bool loose=layer>1.5,head=layer>.5&&!loose;
  float alpha=1.;
#ifdef CLOSE
  if(loose){alpha=clamp((c.a-.4)/max(fwidth(c.a),.35)+.5,0.,1.);if(alpha<.12)discard;}
#else
  if(loose&&c.a<.45)discard;
#endif
  vec2 u=where.xy;bool eye=make.y>.5&&make.y<1.5,mouth=make.y>1.5&&make.y<2.5,plain=make.y<.5;
  float skin=loose||!plain?0.:c.a,hair=loose?1.:head&&plain?1.-skin:0.;
  vec3 g=normalize(side);if(loose?dot(g,v)>0.:!gl_FrontFacing)g=-g;vec3 n=g;
  // The slopes of the relief are laid along the way the picture runs over the body.
  vec3 grain=vec3(0.);if(dist<40.&&!eye){vec2 e=dFdx(u),f=dFdy(u);vec3 a=cross(dy,g),b=cross(g,dx),t=a*e.x+b*f.x,s=a*e.y+b*f.y;grain=s;float k=inversesqrt(max(1e-12,max(dot(t,t),dot(s,s))));vec2 w=vec2(r.a,r.g)*2.-1.;w*=1.-smoothstep(18.,40.,dist);n=normalize(g+(t*w.x-s*w.y)*k*1.15);}
  vec3 paint=c.rgb;if(dye.a>0.){float l=dot(paint,vec3(.3,.59,.11)),part=eye||mouth?0.:head||loose?hair:1.-c.a;if(head){vec2 lip=(u-vec2(.5,.402))/vec2(.062,.034);part*=smoothstep(.8,1.3,dot(lip,lip));}
    // Under a dark suit is a white shirt, and that stays white.
    vec3 to=dye.a>20.?mix(vec3(.05),dye.rgb*.36,smoothstep(.52,.76,l)):l*dye.rgb;to*=min(1.,.93/max(to.r,max(to.g,max(to.b,.01))));paint=mix(paint,to,part*(1.-smoothstep(dye.a,dye.a*1.25,l)));}
  if(make.z<-.5){paint=mix(paint,vec3(.05+.1*dot(paint,vec3(.33))),skin);skin=0.;}
  // The picture does not call the shadow in the crook of an elbow skin, but everything that moves with the forearm is glove.
  if(make.z>1.5)skin=max(skin,smoothstep(2.1,2.6,make.z)*smoothstep(.0,.05,c.r-c.b));
  if(make.z>.5&&skin>.01){float l=dot(paint,vec3(.3,.59,.11));if(make.z>1.5){paint=mix(paint,vec3(.55+.5*max(l,dot(c.rgb,vec3(.3,.59,.11)))),skin);skin=0.;}else{vec2 lip=(u-vec2(.5,.402))/vec2(.062,.034);paint=mix(paint,vec3(.93,.9,.87)*min(1.,.3+1.05*l),skin*.82*smoothstep(.7,1.2,dot(lip,lip)));}}
#ifdef CLOSE
  if(hue>0.&&above>.5&&layer<.5){vec3 k=vec3(.57735);float a=cos(hue),b=sin(hue),l=dot(paint,vec3(.3,.59,.11));vec3 to=max(vec3(0.),paint*a+cross(k,paint)*b+k*dot(k,paint)*(1.-a));to*=mix(1.,l/max(.02,dot(to,vec3(.3,.59,.11))),.7);paint=mix(paint,min(to,vec3(1.)),1.-c.a);}
#endif
  vec3 base=pow(paint,vec3(2.2)),deep;
#ifdef CLOSE
  // Dyed cotton gives back far less light than a screen does.
  if(above>.5&&layer<.5)base*=mix(mix(.72,.42,night),1.,c.a);
#endif
  deep=base;float shine=r.r,rough=mix(mix(.86,.62,shine),mix(.56,.4,shine),skin);
  if(eye){rough=.1;base*=.8;}if(mouth){rough=.3;base*=vec3(.74,.6,.54);}if(hair>.5)rough=loose||plain?1.:.62;
  if(wet>.01){rough=mix(rough,.32,wet*.6*(1.-hair));base*=1.-.35*wet*(1.-skin);}
#ifdef CLOSE
  if(damp>.01&&plain){float cloth=(1.-skin)*(1.-hair);base*=1.-damp*(.8*cloth+.55*hair);rough=mix(rough,mix(.5,.26,skin),damp*(1.-.7*cloth)*(1.-hair));shine=mix(shine,1.6,damp*skin);}
#endif
  around(spot,n,night,open,low,extra);extra*=base;
  float shut=mix(1.,make.x,.9);if(eye)shut=.75;open*=shut;walls*=shut;low*=mix(1.,shut,.8);
  float nl=dot(n,sunDir),gl=dot(g,sunDir),cover=max(nl,gl)>-.3?shadowAt(spot,g):0.;
  vec3 lit=surface(base*(1.-skin),rough,0.,n,v,cover*smoothstep(-.05,.1,gl),open,low);
  if(skin>.01){
    // Red travels furthest under the skin, so the edge of the light is warm, and soft where blue is still sharp.
    vec3 wrap=vec3(.34,.13,.07),soft=mix(vec3(nl),vec3(gl),vec3(.55,.25,.1)),d=clamp((soft+wrap)/((1.+wrap)*(1.+wrap)),0.,1.);
    vec3 shade=mix(vec3(cover),vec3(1.),vec3(.045,.012,.0)*smoothstep(.0,.35,gl));
    vec3 amb=mix(low,skyTop*open+walls*(1.-open),(n.y*.7+g.y*.3)*.5+.5);
    vec3 bounce=mix(vec3(1.),vec3(1.12,.97,.92),1.-shut);
    lit+=skin*base*(key*d*shade+amb*bounce);
    // Ears and fingertips glow with the sun behind them.
    lit+=skin*base*vec3(.9,.22,.1)*key*pow(max(0.,dot(v,sunDir)),4.)*max(0.,-gl)*.12*cover;
    vec3 h=normalize(sunDir-v);float nh=max(0.,dot(n,h)),fres=.028+.972*pow(1.-max(0.,dot(sunDir,h)),5.);
    lit+=skin*key*cover*max(0.,nl)*fres*(pow(nh,28.)*1.6+pow(nh,110.)*3.2*shine);
  }
  if(hair>.05){
#ifdef CLOSE
    // His hair is drawn strand by strand, so the light runs along each: a pale streak, and further down the strand a wider one in the colour of the hair.
    if(loose){vec3 l=normalize(grain+g*.0001),h=normalize(sunDir-v);float off=(r.r-.5)*.34,a=dot(normalize(l-g*(.10+off)),h),b=dot(normalize(l+g*(.16-off)),h),one=pow(max(0.,1.-a*a),46.),two=pow(max(0.,1.-b*b),11.),side_=smoothstep(-.25,.5,gl);
      lit+=key*cover*side_*shut*(.15+1.9*r.r*r.r)*(one*(base*2.+vec3(.03,.0265,.023))+two*(base*2.6+.004))+base*key*cover*pow(max(0.,dot(v,sunDir)),6.)*max(0.,.5-gl)*2.2*make.x;
      float up=dot(l,vec3(0.,1.,0.)),sheen=pow(max(0.,1.-up*up),8.)*shut;lit+=skyTop*open*sheen*(.008+base*1.2);}else
#endif
    {vec3 along=normalize(cross(g,cross(vec3(0.,1.,0.)+g*.01,g))+n*.25),h=normalize(sunDir-v);float th=dot(along,h),s=sqrt(max(0.,1.-th*th)),ring=pow(s,38.)*.5,wide=pow(s,9.)*.16;
#ifdef CLOSE
    ring*=plain?.05:.18;wide*=plain?.15:.4;
#endif
    lit+=hair*key*cover*smoothstep(-.2,.4,gl)*(ring*(base*1.4+.035)+wide*(base*1.6+.004))+hair*base*key*pow(max(0.,dot(v,sunDir)),5.)*max(0.,.4-gl)*.9*cover;}
  }
  float nv=max(0.,-dot(n,v)),rim=1.-nv;
#ifdef CLOSE
  // Water on a face shows whatever light there is, day or night.
  if(damp>.01)lit+=damp*shut*(skin+.06*(1.-skin)*(1.-hair))*(.03+.1*rim*rim*rim)*(skyTop*open*1.3+low+extra/max(vec3(.05),base)*.9);
#endif
  // Fine fibres catch the light round the edge of cloth.
  float fuzz=1.;
#ifdef CLOSE
  fuzz-=damp;
#endif
  if(!head&&!loose)lit+=fuzz*(1.-skin)*(base*.7+.012)*rim*rim*rim*(skyTop*open*.55+key*cover*max(0.,gl+.35)*.22);
  if(eye){vec3 m=reflect(v,g);lit+=mirrored(m,.06)*(.03+.5*pow(rim,4.))*open+key*cover*pow(max(0.,dot(m,sunDir)),260.)*5.;}
  // Pale ground gives a little back to a face with the sun behind it.
  extra+=base*key*(1.-cover*smoothstep(0.,.4,gl))*max(0.,dot(v,sunDir))*nv*.12*shut;
  if(night>.02)extra+=night*(base*vec3(.12,.13,.165)*(.45+.55*nv)*(.75+.25*n.y)+(base*.5+.04)*vec3(.26,.36,.56)*rim*rim*rim*(.55+.45*n.y))*shut;
  extra+=base*beams(spot,n);
#ifdef WADE
  // What is under the surface is drawn over the water, bluer and fainter with every hand's breadth the light has to go.
  float under=cameraPosition.y>level?max(0.,level-spot.y)/max(.3,-v.y):0.;lit=(lit+extra)*exp(-under*vec3(1.7,.5,.38));extra=vec3(0.);if(alpha<.45)discard;alpha=exp(-under*1.9)*mix(1.,.8,smoothstep(0.,.08,under));
#endif
  gl_FragColor=emit(fogged(lit+extra,spot),alpha);
}`;
export type Clothes={coat:T.Texture;relief:T.Texture};
type Mesh=T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>&{shade?:T.ShaderMaterial};
const R=new Float32Array(4);
// What is thicker on one person than on the next: hips, back, chest and legs.
const stout=new Uint8Array(count);for(const b of [PELVIS,SPINE,WAIST,CHEST,...THIGH,...CALF])stout[b]=1;
// Everybody who has the same body: one draw for each level of detail, with every pose in one texture.
export class Cast {
  group=new T.Group();meshes:Mesh[]=[];cells:Float32Array;map:T.DataTexture;max:number;fig:Figure;rows:T.InstancedBufferAttribute[]=[];drawn:number[]=[];lists:number[][];used=0;seen=0;uniforms:Record<string,T.IUniform>;material:T.ShaderMaterial;shade:T.ShaderMaterial;wade?:T.ShaderMaterial[];
  constructor(fig:Figure,light:Light,clothes:Clothes,max:number,fine:boolean){
    this.fig=fig;this.max=max;this.cells=new Float32Array(wide*max*4);this.map=new T.DataTexture(this.cells,wide,max,T.RGBAFormat,T.FloatType);
    this.uniforms={...light,troupe:{value:this.map},coat:{value:clothes.coat},relief:{value:clothes.relief},damp:{value:0},hue:{value:0},level:{value:0}};this.lists=fig.tris.map(()=>[]);
    this.material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:this.uniforms,defines:{BONES:1,CITY:1,...fine?{SOFT:1}:{},...fig.name==="max"?{CLOSE:1}:{}},side:T.DoubleSide,alphaToCoverage:fig.name==="max"});this.shade=new T.ShaderMaterial({vertexShader:shadowVertex,fragmentShader:shadowFragment,uniforms:this.uniforms,side:T.DoubleSide,colorWrite:false,polygonOffset:true,polygonOffsetFactor:1.2,polygonOffsetUnits:2});
    // Shadows and water make do with the second level, which is also the whole crowd's from a few steps away.
    const cheap=fig.tris.length>2?1:0;
    fig.tris.forEach((n,i)=>{
      const g=new T.InstancedBufferGeometry(),row=new T.InstancedBufferAttribute(new Float32Array(max),1);row.setUsage(T.DynamicDrawUsage);for(const [k,v] of Object.entries(fig.geometry.attributes))g.setAttribute(k,v);g.setAttribute("row",row);g.setIndex(fig.geometry.index);g.setDrawRange(fig.starts[i],n);g.instanceCount=0;this.rows.push(row);
      const mesh=new T.Mesh(g,this.material) as Mesh;mesh.shade=this.shade;mesh.frustumCulled=false;if(i===cheap){mesh.layers.enable(MOVING);mesh.layers.enable(MIRROR);mesh.onBeforeRender=(_r,_s,eye)=>{g.instanceCount=(eye as T.OrthographicCamera).isOrthographicCamera||eye.layers.mask===1<<MIRROR?this.drawn[i]+(this.drawn[i-1]??0):this.drawn[i]}}
      this.meshes.push(mesh);this.group.add(mesh);
    });
  }
  // One body for this frame. Level 0 is the closest.
  add(p:Pose,x:number,y:number,z:number,turn:Float32Array,size:number,level:number,veil=0,dyes?:readonly number[],broad=1){
    if(this.used>=this.max)return;const row=this.used++,c=this.cells,{bones}=this.fig;let o=row*wide*4;this.lists[Math.min(this.lists.length-1,Math.max(0,level-(3-this.lists.length)))].push(row);
    const {w,p:at}=p;
    for(let b=0;b<count;b++,o+=12){
      times(turn,0,w,b*4,R,0);const [a,d,e,f]=R,aa=a*2,dd=d*2,ee=e*2,ad=a*dd,ae=a*ee,de=d*ee,fa=f*aa,fd=f*dd,fe=f*ee,xx=a*aa,yy=d*dd,zz=e*ee,j=b*3,jx=bones[j],jy=bones[j+1],jz=bones[j+2],thick=stout[b]?size*broad:size;
      const m0=(1-yy-zz)*thick,m1=(ad-fe)*size,m2=(ae+fd)*thick,m4=(ad+fe)*thick,m5=(1-xx-zz)*size,m6=(de-fa)*thick,m8=(ae-fd)*thick,m9=(de+fa)*size,m10=(1-xx-yy)*thick;
      spin(turn,0,at[j]*size,at[j+1]*size,at[j+2]*size);
      c[o]=m0;c[o+1]=m1;c[o+2]=m2;c[o+3]=x+V[0]-m0*jx-m1*jy-m2*jz;c[o+4]=m4;c[o+5]=m5;c[o+6]=m6;c[o+7]=y+V[1]-m4*jx-m5*jy-m6*jz;c[o+8]=m8;c[o+9]=m9;c[o+10]=m10;c[o+11]=z+V[2]-m8*jx-m9*jy-m10*jz;
    }
    for(let i=0;i<8;i++)c[o+i]=dyes?.[i]??0;c[o+8]=veil;for(let i=8;i<11;i++)c[o+i+1]=dyes?.[i]??0;
  }
  end(){
    this.lists.forEach((l,i)=>{const near=i===(this.lists.length>2?1:0)&&i?this.lists[i-1]:[],a=this.rows[i];let k=0;for(const r of l)a.array[k++]=r;for(const r of near)a.array[k++]=r;if(k)a.needsUpdate=true;this.drawn[i]=l.length;this.meshes[i].geometry.instanceCount=l.length;this.meshes[i].visible=k>0});
    for(const l of this.lists)l.length=0;if(this.used)this.map.needsUpdate=true;this.seen=this.used;this.used=0;
  }
  // The player in the water is drawn after it. His other paint is made ready while he is still dry.
  async soak(ready:(root:T.Object3D)=>Promise<void>){const {vertexShader,fragmentShader,uniforms,defines,side}=this.material,m=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,defines:{...defines,WADE:1},side,transparent:true,forceSinglePass:true});await ready(new T.Mesh(this.meshes[0].geometry,m));
    // First only how near he is, then his colours: so nobody sees through his sleeve to his arm.
    const solid=m.clone();solid.uniforms=uniforms;solid.colorWrite=false;for(const {geometry:g} of this.meshes)for(const i of [0,1])g.addGroup(0,Infinity,i);this.wade=[solid,m]}
  into(level?:number){const m=level!==undefined&&this.wade||this.material;if(level!==undefined)this.uniforms.level.value=level;if(this.meshes[0].material!==m)for(const o of this.meshes){(o as T.Mesh).material=m;o.renderOrder=m===this.wade?2:0}}
  // The same people in better clothes, once those have arrived.
  wear(c:Clothes){this.uniforms.coat.value.dispose();this.uniforms.relief.value.dispose();this.uniforms.coat.value=c.coat;this.uniforms.relief.value=c.relief}
  dispose(){this.group.removeFromParent();for(const m of this.meshes)m.geometry.dispose();this.material.dispose();this.wade?.forEach(m=>m.dispose());this.shade.dispose();this.map.dispose();this.uniforms.coat.value.dispose();this.uniforms.relief.value.dispose()}
}
