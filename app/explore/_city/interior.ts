import * as T from "./engine";
import { hash,random } from "../../../city/spatial";
import type { Kind,Room,Thing } from "../../../city/rooms";
import type { World } from "../../../city/world";
import { type Caster } from "./daylight";
import type { CityLight } from "./facade";
import { BRICK,CLOTH,GLOW,HIDE,PAINT,PANEL,PLANKS,PRINT,SLABS,STEEL,STONE,TILE,VIEW,WATER,WOOD,Solid,frame,guitar,pieces } from "./decor";
import { atlas } from "./posters";
import { soft } from "./rig";
import { common,holes } from "./shading";

const LIGHTS=8,PANES=3;
// How each kind of room is finished: floor, the lower part of the wall, the rest of it, and what is overhead.
type Finish=[floor:number,low:number,wall:number,ceiling:"beam"|"grid"|"coffer"|"bare"];
const fine:Finish=[SLABS,WOOD,PAINT,"coffer"],plain:Record<Kind,Finish>={
  dentist:[SLABS,TILE,PAINT,"grid"],tattoo:[PLANKS,WOOD,PAINT,"beam"],records:[PLANKS,WOOD,BRICK,"beam"],mango:[PLANKS,WOOD,BRICK,"beam"],food:[SLABS,TILE,PAINT,"grid"],taco:[SLABS,TILE,PAINT,"beam"],cafe:[PLANKS,TILE,PAINT,"beam"],cup:[SLABS,TILE,PAINT,"beam"],pawn:[PLANKS,WOOD,PAINT,"grid"],salon:[SLABS,TILE,PAINT,"grid"],gear:[PLANKS,WOOD,PAINT,"beam"],raft:[PLANKS,WOOD,PAINT,"beam"],laundry:[SLABS,TILE,PAINT,"grid"],
  hotel:fine,sunset:fine,crown:fine,villa:[PLANKS,WOOD,PAINT,"beam"],lift:[SLABS,WOOD,PAINT,"bare"],project:[PLANKS,WOOD,PAINT,"beam"],garage:[STONE,PAINT,BRICK,"bare"],courier:[STONE,PAINT,BRICK,"grid"],light:[PLANKS,PAINT,BRICK,"beam"],hangar:[STONE,PAINT,PAINT,"bare"],park:[STONE,PAINT,STONE,"bare"],school:[SLABS,PAINT,PAINT,"grid"],yard:[STONE,PAINT,PAINT,"bare"],
};
type Hole=[x0:number,x1:number,y0:number,y1:number];
const vertexShader=/* glsl */`
attribute vec3 turned;attribute vec4 ink;attribute vec4 stuff;
varying vec3 at;varying vec3 bend;varying vec4 tone;varying vec4 what;varying vec2 lay;varying vec3 from;varying vec3 away;
void main(){
  at=position;bend=turned;tone=ink;what=stuff;lay=uv;from=transpose(mat3(modelMatrix))*(cameraPosition-modelMatrix[3].xyz);
  vec4 world=modelMatrix*vec4(position,1.);away=world.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*world;
}`;
const fragmentShader=/* glsl */`
varying vec3 at;varying vec3 bend;varying vec4 tone;varying vec4 what;varying vec2 lay;varying vec3 from;varying vec3 away;
${common}
uniform vec3 size;uniform vec4 bulbs[${LIGHTS}];uniform vec3 tints[${LIGHTS}];uniform vec4 panes[${PANES}];uniform sampler2D plan;uniform sampler2D prints;uniform sampler2D view;uniform vec4 seen;uniform float stand;uniform vec4 daylit;uniform vec3 paper;uniform vec3 boards;uniform float loose;uniform vec4 subject;
float r1(vec2 p){return fract(sin(dot(p,vec2(41.7,289.3)))*43758.5453);}
// What lies outside, thrown back onto the street and the houses it was taken from.
vec3 street(vec3 o,vec3 d){
  float a=d.y<-.001?(-.12-o.y)/d.y:1e4,b=(-seen.w-o.z)/min(d.z,-.02);vec3 p=o+d*min(a,b)-vec3(0.,1.6,-stand);
  // Three pictures lie side by side: up the street, across it and down it. The paving at the very door is below all of them, so there the paving just beyond it is laid again, the other way round.
  bool ahead=-p.z>=abs(p.x);float m=max(.05,ahead?-p.z:abs(p.x));vec2 c=vec2(ahead?p.x:p.z*sign(p.x),p.y);if(m<-p.y)m=-2.*p.y-m;c=clamp(c/m*.5+.5,.003,.997);c.x=(c.x+(ahead?1.:p.x<0.?0.:2.))/3.;
  // Sun on white paint is bright, but not so bright that nothing is left to see.
  // The lens is set for the room, so the street is a little soft.
  vec3 l=textureLod(view,c,1.4).rgb*seen.x;return l*1.12/(1.+.24*max(l.r,max(l.g,l.b)));
}
// The room as a polished thing in it sees it.
vec3 around(vec3 p,vec3 r,float rough){
  vec3 w=vec3(size.x*.5,size.y,size.z),t=vec3(((r.x>0.?w.x:-w.x)-p.x)/(abs(r.x)>1e-4?r.x:1e-4),((r.y>0.?w.y:0.)-p.y)/(abs(r.y)>1e-4?r.y:1e-4),((r.z>0.?w.z:0.)-p.z)/(abs(r.z)>1e-4?r.z:1e-4));
  float k=min(t.x,min(t.y,t.z));vec3 h=p+r*k,c=paper*(.34+.12*sin(h.y*2.));
  if(k==t.y)c=r.y>0.?paper*.5:boards*.24;
  if(k==t.z&&r.z<0.)for(int i=0;i<${PANES};i++){vec4 q=panes[i];float e=.04+rough*1.2;c=mix(c,street(h,normalize(vec3(r.xy,-max(.1,-r.z)))),smoothstep(-e,e,h.x-q.x)*smoothstep(-e,e,q.y-h.x)*smoothstep(-e,e,h.y-q.z)*smoothstep(-e,e,q.w-h.y));}
  for(int i=0;i<${LIGHTS};i++){vec4 b=bulbs[i];if(b.w<=0.)break;vec3 l=b.xyz-p;float d=length(l),m=max(0.,dot(l/d,r));c+=tints[i]*b.w*.3*pow(m,mix(1600.,24.,sqrt(rough)))*mix(3.,.22,sqrt(rough));}
  return c;
}
vec2 brick(vec2 p,vec2 s,out vec2 id){p/=s;p.x+=.5*mod(floor(p.y),2.);id=floor(p);vec2 f=(.5-abs(fract(p)-.5))*s;return f;}
void main(){
  // From behind the front wall one looks straight through it, but the floor and the ceiling go on.
  if(from.z<.1&&at.z<.34&&at.y>.03&&at.y<size.y-.42&&abs(at.x)<size.x*.5-.1)discard;
  float dist=length(away);vec3 v=(at-from)/dist,n=normalize(bend),flat3=n;
  if(loose>.5){vec3 sight=subject.xyz-cameraPosition;float along=dot(away,sight)/dot(sight,sight),off=length(away-sight*along);if(max(1.-smoothstep(.5,1.,dist),(1.-smoothstep(.3,.7,off))*.9*step(along,.9)*step(0.,along))*subject.w>${holes})discard;}
  int mat=int(what.x+.5),axis=int(what.z+.5);if(!gl_FrontFacing)n=-n;
  vec3 base=pow(tone.rgb,vec3(2.2)),extra=vec3(0.),m=abs(n);float rough=what.y/255.,metal=0.,glow=what.w/32.,near=1.-smoothstep(3.,11.,dist),sheen=0.;
  // Seen along the nearest wall, with the grain running up.
  vec2 q=m.y>m.x&&m.y>m.z?(axis==2?at.xz:at.zx):m.x>m.z?(axis==2?at.yz:at.zy):(axis==0?at.yx:at.xy);
  vec2 fw=fwidth(q);float px=max(fw.x,fw.y);vec3 bump=vec3(0.);
  vec4 g=texture2D(grain,q*.23+at.y*.07),f=texture2D(grain,q.yx*1.7+.3);
  if(mat==${VIEW}){gl_FragColor=emit(street(from,v)*mix(1.,.86,smoothstep(.0,.6,1.-abs(v.z)))+around(at,reflect(v,vec3(0.,0.,1.)),.02)*.05,1.);return;}
  if(mat==${PRINT}){vec3 c=texture2D(prints,lay).rgb;base*=pow(c,vec3(2.2))*.92;}
  else if(mat==${WOOD}||mat==${PLANKS}){
    vec2 p=q;float gap=1.,tint=0.;
    if(mat==${PLANKS}){float row=floor(p.x/.145),r=r1(vec2(row,3.));p.y+=r*2.;float len=floor(p.y/1.9);tint=r1(vec2(row,len));vec2 e=vec2(.0725-abs(fract(p.x/.145)-.5)*.145,(.5-abs(fract(p.y/1.9)-.5))*1.9);gap=smoothstep(.0,.0025+px*.7,min(e.x,e.y));p+=vec2(tint*7.,tint*13.);}
    vec4 a=texture2D(grain,vec2(p.x*1.9,p.y*.085)),b=texture2D(grain,vec2(p.x*11.,p.y*.42));float ring=.5+.5*sin((a.g+p.x*1.6)*46.),fibre=mix(.5,b.g,near);
    base*=(.62+.34*a.b+.2*ring+.34*(fibre-.35))*(1.+.4*(tint-.5));base=mix(base,base*vec3(.72,.6,.5),.4*smoothstep(.55,.75,a.r));rough=clamp(rough+.16*(fibre-.5)+.1*(g.r-.5),.12,1.);
    if(mat==${PLANKS}){float way=exp(-pow(at.x*.75,2.))*smoothstep(size.z*.8,0.,at.z)*smoothstep(.35,.6,g.g*.6+f.r*.4);base=mix(base,vec3(dot(base,vec3(.34)))*1.25,.3*way);rough=mix(rough,.8,way*.6)*mix(1.,.9,f.g);base*=mix(.35,1.,gap);}
  }else if(mat==${CLOTH}){
    vec2 w=q*260.;float show=near*smoothstep(1.1,.3,max(fwidth(w.x),fwidth(w.y)));float x=sin(w.x)*sin(w.y);base*=(.86+.24*g.g)*(1.+.22*x*show);rough=.95;sheen=pow(1.-max(0.,-dot(n,v)),3.)*.35;
  }else if(mat==15){float x=texture2D(grain,q*7.).b;base=mix(base,vec3(dot(base,vec3(.34)))*vec3(1.1,.95,.8),.22)*(.42+.62*mix(.5,x,near)+.2*g.g);rough=1.;sheen=pow(1.-max(0.,-dot(n,v)),2.)*.25;}
  else if(mat==${STEEL}){metal=1.;float b=texture2D(grain,vec2(q.x*9.,q.y*.3)).g;base*=.8+.3*b;rough=clamp(rough+.16*(b-.5)*near+.12*(g.g-.5),.03,1.);}
  else if(mat==${HIDE}){float c=texture2D(grain,q*5.).g;base*=.8+.36*mix(.5,c,near);rough=clamp(rough+.25*(c-.5),.2,1.);sheen=.05;}
  else if(mat==${STONE}){float vein=smoothstep(.03,.0,abs(texture2D(grain,q*.21).g-.5+.06*(f.r-.5)));base*=.8+.24*g.b+.18*(f.g-.5);base*=1.-.16*vein;rough=clamp(rough+.24*(g.r-.4),.1,1.);if(rough>.6){float way=smoothstep(.5,.7,texture2D(grain,q*.09).b);base*=1.-.22*way;rough-=.2*way;}}
  else if(mat==${TILE}||mat==${SLABS}||mat==${BRICK}){
    vec2 id,s=mat==${TILE}?vec2(.2,.1):mat==${BRICK}?vec2(.23,.076):vec2(.45),e;
    if(mat==${SLABS}){id=floor(q/s);e=(.5-abs(fract(q/s)-.5))*s;}else e=brick(q,s,id);
    float w=mat==${BRICK}?.006:.0025,d=min(e.x,e.y),joint=smoothstep(w-px*.6,w+px*.8+.001,d),r=r1(id);
    if(mat==${BRICK}){base*=(.62+.5*r)*(.75+.5*f.g);base=mix(vec3(.42,.38,.33)*(.4+.6*dot(base,vec3(.4))),base,joint);rough=.92;}
    else if(mat==${TILE}){base*=.9+.14*r;base=mix(vec3(.5,.47,.42),base,joint);rough=mix(.8,.1+.08*r,joint);}
    else{float dark=mod(id.x+id.y,2.);base*=(dark>.5?.72:1.)*(.86+.22*g.b)*(.95+.1*r);float way=smoothstep(.42,.62,g.g*.5+f.b*.5)*exp(-pow(at.x*.6,2.));base*=1.-.14*way;rough=clamp(mix(.85,.16+.16*g.r+.3*way,joint),.08,1.);base*=mix(.6,1.,joint);}
    vec2 lip=near*smoothstep(w*3.4,w,d)*sign(fract(q/s)-.5)*vec2(step(e.x,e.y),step(e.y,e.x))*(mat==${SLABS}?.12:.4);if(m.y<.5)n=normalize(n+(m.x>m.z?vec3(0.,lip.y,lip.x):vec3(lip.x,lip.y,0.)));
  }else if(mat==${PANEL}){vec2 s=vec2(.62),e=(.5-abs(fract(at.xz/s)-.5))*s;float d=min(e.x,e.y),bar=smoothstep(.014+px,.014-px*.3,d),hole=smoothstep(.6,.72,texture2D(grain,at.xz*3.1).b)*near;base*=mix(1.-.3*hole-.05*r1(floor(at.xz/s)),1.12,bar);base*=1.-.35*smoothstep(.03,.014,d)*(1.-bar);rough=.95;}
  else if(mat==${PAINT}){base*=.93+.1*g.g+.06*(f.g-.5);rough=clamp(rough+.14*(g.r-.5),.05,1.);}
  else if(mat==13){base*=.7+.6*g.g;rough=.42;}
  // A pool: small waves that cross each other, the tiles under them bent by every one, and the light they gather.
  else if(mat==${WATER}){vec2 a=vec2(sin(at.x*4.7+time*1.3+sin(at.z*2.1))+.6*sin(at.x*9.+at.z*5.3-time*2.1),cos(at.z*5.3-time*1.2+sin(at.x*2.7))+.6*cos(at.z*8.1-at.x*6.+time*1.7))*.04;vec2 p=at.xz+v.xz/max(.25,-v.y)*.3+a*1.6,e=abs(fract(p/.3)-.5)*.3;
    float line=smoothstep(.150,.138,max(e.x,e.y)),web=pow(1.-abs(sin(p.x*5.+a.x*30.+sin(p.y*4.+time))*cos(p.y*5.+a.y*30.)),6.);base*=mix(1.35,.9,line)*(.9+.55*web);n=normalize(n+vec3(a.x,0.,a.y)*1.6);rough=.04;}
  // Where walls meet, and under whatever stands on the floor, less light arrives.
  vec3 w=vec3(size.x*.5-abs(at.x),at.y,min(at.z,size.z-at.z)),k=.42*exp(-max(vec3(0.),w)/vec3(.42,.3,.42));k*=1.-m;float top=.3*exp(-max(0.,size.y-at.y)/.5)*(1.-m.y),open=(1.-k.x)*(1.-k.y)*(1.-k.z)*(1.-top);
  vec4 under=texture2D(plan,vec2(at.x/size.x+.5,at.z/size.z));bool low=at.y<.03&&bend.y>.5;float reach=1.;if(low){open*=under.r;reach=under.g;}else open*=mix(mix(.62,1.,under.r),1.,smoothstep(0.,.35,at.y));
  float shade=mix(mix(1.,.5,smoothstep(.5,.9,n.y)),1.,shadowAt(away+cameraPosition,normalize(cross(dFdx(away),dFdy(away)))*sign(-dot(cross(dFdx(away),dFdy(away)),away))));
  float gloss=max(.0009,rough*rough*rough*rough);vec3 hot=mix(vec3(.04),base,metal),amb=mix(boards*.8+.08,paper*.5,n.y*.5+.5),lit=vec3(0.),shine=vec3(0.);
  float warm=0.;for(int i=0;i<${LIGHTS};i++){
    vec4 b=bulbs[i];if(b.w<=0.)break;vec3 l=b.xyz-at;float d=dot(l,l),r=sqrt(d);l/=r;float down=mix(.16,1.,smoothstep(-.1,.45,l.y)),fall=b.w*down/(d+.35);warm+=b.w;
    vec3 c=tints[i]*fall;lit+=c*(max(0.,dot(n,l))*.86+.14);vec3 h=normalize(l-v);float nh=max(0.,dot(n,h)),z=nh*nh*(gloss-1.)+1.;shine+=c*max(0.,dot(n,l))*min(9.,gloss/(z*z*(rough*4.+2.)*.6));
  }
  amb*=tints[0]*warm*8.6/(size.x*size.z);
  lit*=reach;
  // The door and the windows throw the colour of the hour into the room.
  for(int i=0;i<${PANES};i++){vec4 p=panes[i];float area=(p.y-p.x)*(p.w-p.z);if(area<=0.)continue;vec3 l=vec3((p.x+p.y)*.5,(p.z+p.w)*.5,0.)-at;float d=dot(l,l);l/=sqrt(d);vec3 c=daylit.rgb*area*max(0.,-l.z)/(d*3.14+area*.6);lit+=c*(max(0.,dot(n,l))*.8+.2)*(low?mix(1.,under.r,.6):1.);amb+=daylit.rgb*area*.006;}
  float nv=max(.03,-dot(n,v)),fres=pow(1.-nv,5.);vec3 c=base*(1.-metal)*(lit*shade*mix(1.,open,.45)+amb*open*mix(1.,shade,.35))+hot*shine*shade;
  if(rough<.62||metal>.5){vec3 r=around(at,reflect(v,n),rough);c+=r*mix(hot+(1.-hot)*fres*(1.-rough),hot,metal*.6)*mix(1.,smoothstep(.62,.2,rough),1.-metal)*(.4+.6*open);}
  c+=base*sheen*(amb*2.+lit*.4)+base*glow*(mat==${GLOW}?1.1:mat==${PRINT}?.62:.7);
  gl_FragColor=emit(c,1.);
}`;
const linear=(hex:string)=>{const v=parseInt(hex.slice(1),16);return new T.Vector3(((v>>16)/255)**2.2,((v>>8&255)/255)**2.2,((v&255)/255)**2.2)};
// Inside, a shop is painted like the front of its house, only paler.
export const tint=({door:{building:b},layout:l}:Room)=>b.style!=="shop"&&b.style!=="hut"||l.round?l.wall:"#"+[1,3,5].map(i=>Math.round(parseInt(b.color.slice(i,i+2),16)*.72+255*.28).toString(16).padStart(2,"0")).join("");
const eye=new T.PerspectiveCamera(90,1,1.7,1900);
// A room with its fittings, its lamps and the street in front of it.
export class Interior {
  group=new T.Group();shell:Caster;stuff:Caster;paint:T.ShaderMaterial;goods:T.ShaderMaterial;light:CityLight;small:boolean;view:T.WebGLRenderTarget;spare?:T.WebGLRenderTarget;day=.6;outside=1;lobby=false;
  constructor(light:CityLight,cast:T.Material,small:boolean,detail:boolean){
    this.light=light;this.small=small;this.view=new T.WebGLRenderTarget(small?1440:2400,small?480:800,{type:T.HalfFloatType,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true});
    const own={size:{value:new T.Vector3(1,1,1)},bulbs:{value:Array.from({length:LIGHTS},()=>new T.Vector4())},tints:{value:Array.from({length:LIGHTS},()=>new T.Vector3(1,.8,.55))},panes:{value:Array.from({length:PANES},()=>new T.Vector4())},plan:{value:null as T.Texture|null},prints:{value:null as T.Texture|null},view:{value:this.view.texture},seen:{value:new T.Vector4(1,0,0,14)},stand:{value:.4},daylit:{value:new T.Vector4()},paper:{value:new T.Vector3(1,1,1)},boards:{value:new T.Vector3(1,1,1)}};
    const make=(loose:number,side:T.Side)=>new T.ShaderMaterial({uniforms:{...light,...own,loose:{value:loose}},defines:soft(detail),vertexShader,fragmentShader,side});this.paint=make(0,T.FrontSide);this.goods=make(1,T.DoubleSide);
    const blank=new Solid().of(PAINT,"#ffffff").box(0,0,0,.1,.1,.1).build();this.shell=new T.Mesh(blank,this.paint);this.stuff=new T.Mesh(blank.clone(),this.goods);this.stuff.shade=cast;this.stuff.layers.enable(1);for(const o of [this.shell,this.stuff]){o.frustumCulled=false;this.group.add(o)}
  }
  // A picture of the street as it is right now, taken from the doorstep before the city is put away.
  take(renderer:T.WebGLRenderer,scene:T.Scene,keep:T.Object3D[],{door,yaw,kind}:Room,city:World,ground:number){
    // In front of the lift there is nothing to stand in the way, so it is taken from further back.
    const out=kind==="lift"?-.9:.4;this.shoot(renderer,scene,keep,door.x-Math.sin(yaw)*out,ground+1.6,door.z-Math.cos(yaw)*out,yaw);this.paint.uniforms.stand.value=out;this.lobby=false;this.outside=this.light.exposure.value;
    let far=4;while(far<46&&!city.hit(door.x+Math.sin(door.yaw)*far,door.z+Math.cos(door.yaw)*far,.3,ground+1.4,1,.2))far+=1;this.paint.uniforms.seen.value.w=far;
  }
  // The last picture may be in this one, so it is taken on a second sheet and the two change places.
  shoot(renderer:T.WebGLRenderer,scene:T.Scene,keep:T.Object3D[],x:number,y:number,z:number,yaw:number){
    const {direct}=this.light,was=renderer.getRenderTarget(),old=direct.value,hide=scene.children.filter(o=>o.visible&&!keep.includes(o));for(const o of hide)o.visible=false;eye.position.set(x,y,z);
    const at=this.light.eye.value.clone();this.light.eye.value.copy(eye.position);direct.value=0;const to=this.spare??=this.view.clone();const side=to.height;to.scissorTest=true;for(let i=0;i<3;i++){eye.rotation.set(0,yaw+(1-i)*Math.PI/2,0);eye.updateMatrixWorld();to.viewport.set(i*side,0,side,side);to.scissor.copy(to.viewport);renderer.setRenderTarget(to);renderer.clear();renderer.render(scene,eye)}renderer.setRenderTarget(was);this.spare=this.view;this.view=to;this.paint.uniforms.view.value=to.texture;direct.value=old;for(const o of hide)o.visible=true;this.light.eye.value.copy(at);
  }
  set(room:Room,name:string){
    const {kind}=room,{w,d,h}=room.layout,l={...room.layout,wall:tint(room),things:room.layout.things.map(t=>t.as==="lamp"?{...t,y:Math.max(t.y,h-1.05)}:t)},u=this.paint.uniforms,seed=hash(room.door.id,name),r=random(seed%9973+1),tall=kind==="mango"?3.5:kind==="lift"?3.2:2.5;
    const holes=this.front(kind,w,h,tall),lamps=l.things.filter(t=>t.as==="lamp"||t.as==="chandelier"||t.as==="spot"),each=lamps.map(t=>t.as==="chandelier"?2.4:1),strong=Math.min(9,.19*w*d/each.reduce((a,b)=>a+b,0));
    for(const [k,p] of (u.panes.value as T.Vector4[]).entries()){const q=holes[k];if(q)p.set(q[0],q[1],q[2],q[3]);else p.set(0,0,0,0)}
    for(let i=0;i<LIGHTS;i++){const t=lamps[i],b=u.bulbs.value[i] as T.Vector4;if(t){b.set(-t.x,t.y+.04,t.z,strong*each[i]*(t.y/3)**1.1);(u.tints.value[i] as T.Vector3).copy(linear(t.color)).lerp(new T.Vector3(1,.84,.64),.65)}else b.w=0}
    u.size.value.set(w,h,d);u.paper.value.copy(linear(l.wall)).addScalar(.1);u.boards.value.copy(linear(l.floor));u.prints.value?.dispose();u.prints.value=atlas(kind,name,seed%7,this.small);u.plan.value?.dispose();u.plan.value=this.shadows(l.things,w,d,lamps);
    this.shell.geometry.dispose();this.shell.geometry=this.walls(room,holes,r).build();
    const k=new Solid(),scene={kind,r,h,seed};for(const t of l.things){k.at(-t.x,t.y,t.z);(pieces[t.as??""]??(t.as==="guitar"?(s:Solid,g:Thing)=>{s.at(-g.x,g.y,g.z,g.x<0?Math.PI/2:-Math.PI/2);guitar(s,0,0,0,g.color)}:t.round?pieces.tub:pieces.box))(k,t,scene)}
    this.stuff.geometry.dispose();this.stuff.geometry=k.build();
  }
  // The door and a window on either side of it, as wide as the wall allows.
  private front(kind:Kind,w:number,h:number,tall:number):Hole[]{
    const out:Hole[]=[[-1.1,1.1,0,tall]],grand=h>4.5&&!["light","park","school"].includes(kind),a=grand?2:1.75,b=Math.min(w/2-.55,a+(grand?3.4:3)),top=grand?Math.min(4,h-1.3):2.55;if(kind!=="light"&&b-a>.7)for(const s of [-1,1])out.push(s<0?[-b,-a,grand?.35:.75,top]:[a,b,grand?.35:.75,top]);return out;
  }
  private walls(room:Room,holes:Hole[],r:()=>number){
    const {layout:{w,d,h,floor,trim,things,round},kind}=room,wall=tint(room),k=new Solid(),x=w/2,[ground,lower,upper,over]=plain[kind],dado=lower===TILE?1.35:1.05;
    k.of(ground,floor,ground===PLANKS?.36:ground===STONE?.7:.2,0,2).card([[x,0,-4],[-x,0,-4],[-x,0,d],[x,0,d]]);
    // A length of wall from a to b, as seen from inside.
    const side=(a:[number,number],b:[number,number],lo=0,hi=h)=>{const span=(p:number,q:number,mat:number,color:string,rough:number)=>{if(q>p)k.of(mat,color,rough,0,1).card([[b[0],p,b[1]],[a[0],p,a[1]],[a[0],q,a[1]],[b[0],q,b[1]]])};span(lo,Math.min(hi,dado),lower,lower===TILE?"#f1ece0":lower===WOOD?"#a5744a":trim,lower===TILE?.12:.45);span(Math.max(lo,dado),hi,upper,upper===BRICK&&kind!=="light"?(kind==="garage"?"#c98a70":"#d39a80"):wall,.85)};
    if(!round){side([-x,d],[x,d]);side([-x,-4],[-x,d]);side([x,d],[x,-4])}
    // A round room, from one side of the door all the way to the other, with a rail and a skirting of its own.
    else{const q=Math.asin(1.1/round),n=44,p=(i:number):[number,number]=>{const a=q+(Math.PI*2-q*2)*i/n;return [Math.sin(a)*round,d/2-Math.cos(a)*round]};for(let i=0;i<n;i++){const a=p(i),b=p(i+1);k.at(0,0,0);side(b,a);const o=(q:[number,number]):[number,number]=>[q[0]*.993,d/2+(q[1]-d/2)*.993],[e,f]=[o(a),o(b)];for(const [y,t] of [[0,.16],[1.02,.07],[h-.16,.16]])k.of(PAINT,trim,.4).card([[e[0],y,e[1]],[f[0],y,f[1]],[f[0],y+t,f[1]],[e[0],y+t,e[1]]])}k.at(0,0,0);side([-1.1,0],p(n));side(p(0),[1.1,0]);
      // From outside the door the eye goes past the ends of the wall, so there is more of the same behind it.
      const e=x+6;side([-e,d+1],[e,d+1]);side([-e,-4],[-e,d+1]);side([e,d+1],[e,-4]);side([e,-4],[-e,-4]);k.of(ground,floor,.4,0,2);for(const [a,b] of [[-e,-x],[x,e]])k.card([[b,0,-4],[a,0,-4],[a,0,d+1],[b,0,d+1]]);side([1.1,0],[-1.1,0],holes[0][3])}
    const cuts=[...holes].sort((a,b)=>a[0]-b[0]);let from=-x;if(!round){for(const [a,b,lo,hi] of cuts){side([a,0],[from,0]);if(lo>0)side([b,0],[a,0],0,lo);side([b,0],[a,0],hi,h);from=b}side([x,0],[from,0])}
    // Skirting, a rail at the height of a chair and a moulding under the ceiling.
    const run=(y:number,t:number,o:number,mat:number,color:string,rough=.4)=>{k.at(0,0,0).of(mat,color,rough).box(0,y,d-o/2,w,t,o,.008).box(-x+o/2,y,d/2,o,t,d,.008).box(x-o/2,y,d/2,o,t,d,.008);if(y<.4||y>2.4){let e=-x;for(const [a,b,lo,hi] of [...cuts,[x,x,0,0] as Hole]){if(y<lo||y>hi)continue;if(a-e>.05)k.box((e+a)/2,y,o/2,a-e,t,o,.008);e=b}}};
    if(kind!=="lift"&&!round){run(0,.14,.028,kind==="garage"||kind==="park"||kind==="hangar"?STONE:PAINT,lower===TILE?"#3a4048":trim);run(dado-.03,.06,.035,PAINT,trim);if(over!=="bare")run(h-.13,.13,.075,PAINT,over==="coffer"?"#f6efe2":trim)}
    // Overhead.
    const lid=over==="beam"?"#e9dcc4":over==="bare"?"#9c978d":"#f3eee4";k.of(over==="grid"?PANEL:over==="beam"?WOOD:over==="bare"?STONE:PAINT,lid,.9,0,0).card([[-x,h,-4],[x,h,-4],[x,h,d],[-x,h,d]]);
    if(over==="beam"){const n=Math.round(d/1.15);k.of(WOOD,"#b08560",.6);for(let i=-4;i<n;i++)k.box(0,h-.2,(i+.5)*d/n,w,.2,.13,.014);k.box(0,h-.34,d*.52,w,.16,.2,.016)}
    if(over==="coffer"){k.of(PAINT,"#f7f1e6",.5);const n=Math.round(w/2.6),m=Math.round(d/2.6);for(let i=1;i<n;i++)k.box(-x+i*w/n,h-.18,d/2,.24,.18,d,.03);for(let i=1;i<m;i++)k.box(0,h-.18,i*d/m,w,.18,.24,.03);k.of(STEEL,"#caa35a",.3);for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=-x+(i+.5)*w/n,b=(j+.5)*d/m;k.ring(a,h-.01,b,.5,.018,1,28)}}
    if(over==="bare"&&kind!=="lift"||kind==="taco"||kind==="cup"||kind==="mango"){const y=h-.42;k.of(STEEL,"#b3b9bd",.42).rod([x-.9,y,-.4],[x-.9,y,d],.2,20);for(let z=.8;z<d;z+=1.6)k.ring(x-.9,y,z,.205,.018,2,22).of(STEEL,"#7f868b",.5).rod([x-.9,y+.18,z],[x-.9,h,z],.01,5).of(STEEL,"#b3b9bd",.42);for(let z=1.4;z<d-1;z+=2.6)k.of(PAINT,"#24282d",.7).box(x-1.05,y-.2,z,.1,.16,.44,.02).of(STEEL,"#b3b9bd",.42);k.of(PAINT,"#c0473a",.4).rod([-x+.7,h-.24,-.4],[-x+.7,h-.24,d],.035,9).of(STEEL,"#8b6a4a",.4).rod([-x+.9,h-.22,-.4],[-x+.9,h-.22,d],.022,8)}
    if(over==="grid"){k.of(STEEL,"#e6e6e2",.4);for(const s of [-1,1]){k.box(s*w*.26,h-.02,d*.62,.56,.02,.56,.004);k.of(PAINT,"#3b4046",.7);for(let i=0;i<7;i++)k.box(s*w*.26,h-.026,d*.62-.21+i*.07,.48,.01,.028,.002);k.of(STEEL,"#e6e6e2",.4)}}
    // The street behind the glass, with the frames that hold it.
    for(const [i,[a,b,lo,hi]] of holes.entries()){
      const m=(a+b)/2,q=b-a,t=hi-lo;k.of(VIEW,"#ffffff").card([[a,lo,-.16],[b,lo,-.16],[b,hi,-.16],[a,hi,-.16]]);k.of(PAINT,i?"#efe8da":trim,.4);for(const s of [a,b])k.box(s,lo,-.06,.07,t,.24,.012);k.box(m,hi-.035,-.06,q+.07,.08,.24,.012);
      if(i){k.of(WOOD,"#8a5c3a",.4).box(m,lo-.05,.06,q+.24,.05,.34,.012).of(PAINT,"#efe8da",.4);const n=Math.max(2,Math.round(q/1.15));for(let j=1;j<n;j++)k.box(a+j*q/n,lo,-.1,.045,t,.05,.008);k.box(m,hi-.5,-.1,q,.045,.05,.008);
        if(kind==="hotel"||kind==="sunset"||kind==="villa"||kind==="crown"){k.of(STEEL,"#caa35a",.25).rod([a-.35,hi+.12,.13],[b+.35,hi+.12,.13],.02,9);for(const s of [-1,1]){const c=s<0?a-.1:b+.1;for(let j=0;j<8;j++){const o=c+s*(j-4)*.062;k.of(CLOTH,trim==="#ffc23d"?"#b8473f":kind==="villa"?"#d9603f":trim,.95).rod([o,.04,.13+.02*(j%2)],[o,hi+.1,.13+.02*(j%2)],.042,7)}}}
        else if(i===1&&kind!=="garage"&&kind!=="park"&&kind!=="hangar"){k.of(PAINT,"#c0694a",.8).turn(m,lo,.06,[[0,0],[.08,0],[.11,.14],[.1,.14],[.08,.03]],14).of(13,"#5b9a5c",.5).ball(m,lo+.2,.06,.13,.1)}
      }else if(kind!=="lift"){k.of(PAINT,trim,.4).box(m,2.5,-.06,q,.07,.2,.01);if(t>2.6)for(const s of [-.37,.37])k.box(s,2.55,-.08,.05,t-2.55,.06,.008);k.of(GLOW,"#8ff0b0",.4,2.4).box(m,Math.min(h-.42,hi+.14),.03,.42,.15,.05,.012);k.of(PAINT,"#23282d",.9).box(0,.012,.78,1.9,.018,1.1,.008);for(const s of [-1,1])k.of(STEEL,"#8f8576",.4).box(s*.95,.012,.78,.03,.022,1.1,.004)}
    }
    if(kind==="lift"){const a=x+2.4;k.of(PAINT,"#3a2c22",.9).card([[a,0,-4],[-a,0,-4],[-a,0,-.2],[a,0,-.2]]);for(const [y,s] of [[0,1],[h,-1]])for(const [b,c] of [[x,a],[-a,-x]])k.card(s>0?[[c,y,-4],[b,y,-4],[b,y,d+2.4],[c,y,d+2.4]]:[[b,y,-4],[c,y,-4],[c,y,d+2.4],[b,y,d+2.4]]);
      k.card([[a,0,d+2.4],[-a,0,d+2.4],[-a,h,d+2.4],[a,h,d+2.4]]).card([[-a,0,d+2.4],[-a,0,-4],[-a,h,-4],[-a,h,d+2.4]]).card([[a,0,-4],[a,0,d+2.4],[a,h,d+2.4],[a,h,-4]]);return k}
    if(round){k.at(0,0,0);return k}
    // Pictures wherever a side wall is bare, and what an inspector asks for by the door.
    const busy=(z:number,s:number)=>things.some(t=>t.y+t.h>1.25&&Math.abs(-t.x-s*x)<t.w/2+.75&&Math.abs(t.z-z)<t.d/2+.55),big=h>4.5?1.35:1,first=Math.floor(r()*4);let n=0;
    for(const s of [-1,1])for(let z=1.5+(s>0?.3:0);z<d-.7;z+=2.05*big)if(!busy(z,s)&&n<9)frame(k,s*(x-.02),1.42,z,s*Math.PI/2,first,n++,big);
    if(kind!=="project"&&!things.some(t=>t.z>d-1.2&&t.y+t.h>1.6&&Math.abs(-t.x+x-.8)<t.w/2+.5))frame(k,-x+.75,1.5,d-.02,0,first,n);
    k.at(x-.02,1.5,.55,Math.PI/2).of(PAINT,"#c8372e",.25).turn(0,-.62,-.09,[[0,0],[.075,0],[.075,.38],[.03,.45],[.03,.5],[0,.5]],14).of(PAINT,"#fbf6ea",.5).box(0,.12,-.01,.16,.2,.012,.004).at(-1.36,1.15,.012,Math.PI).of(PAINT,"#f4f0e6",.35).box(0,0,0,.09,.13,.016,.006).box(0,.045,-.012,.022,.04,.02,.004);
    for(const [a,b,c] of [[-x+.012,d*.36,-Math.PI/2],[x-.012,d*.7,Math.PI/2]])k.at(a,.32,b,c).of(PAINT,"#f4f0e6",.35).box(0,0,0,.09,.09,.014,.005);
    k.at(0,0,0);return k;
  }
  // Seen from above: how close every bit of floor is to something standing on it, and which lamps reach it.
  private shadows(things:Thing[],w:number,d:number,lamps:Thing[]){
    const n=this.small?72:112,m=Math.max(8,Math.round(n*d/w)),data=new Uint8Array(n*m*4),list=things.filter(t=>t.as!=="none"&&t.as!=="rug"&&t.as!=="lamp"&&t.as!=="chandelier"&&t.as!=="bay"&&t.y<2.4&&t.h>.12).map(t=>({x:-t.x,z:t.z,a:t.w/2,b:t.d/2,lo:t.as==="table"?.72:t.y,hi:t.as==="table"?.8:t.y+t.h,thin:t.as==="stool"||t.as==="barstool"||t.as==="chair"?.6:1}));
    for(let j=0;j<m;j++)for(let i=0;i<n;i++){
      const x=((i+.5)/n-.5)*w,z=(j+.5)/m*d;let open=1,got=0,all=0;
      for(const t of list){const a=Math.max(0,Math.abs(x-t.x)-t.a),b=Math.max(0,Math.abs(z-t.z)-t.b),e=Math.hypot(a,b),y=Math.max(0,t.lo);open*=1-(y<.12?.62:.42/(1+y*.8))*Math.exp(-e/(.12+y*.32))*t.thin}
      for(const [q,l] of lamps.entries())for(let s=0;s<(this.small?1:3);s++){
        const o=.13*Math.sin(s*2.1+q),p=.13*Math.cos(s*2.1+q),dx=-l.x+o-x,dz=l.z+p-z,dy=l.y,k=1/(dx*dx+dy*dy+dz*dz);all+=k;let clear=true;
        for(const t of list){let lo=t.lo/dy,hi=Math.min(1,t.hi/dy);if(lo>=1)continue;const f=(c:number,g:number,e:number)=>{if(Math.abs(g)<1e-5){if(Math.abs(c)>e)hi=-1;return}const a=(-e-c)/g,b=(e-c)/g;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))};f(x-t.x,dx,t.a);f(z-t.z,dz,t.b);if(hi>lo+.002){clear=false;break}}
        if(clear)got+=k;
      }
      const o=(j*n+i)*4;data[o]=open*255;data[o+1]=(all?.22+.78*got/all:1)*255;data[o+3]=255;
    }
    const t=new T.DataTexture(data,n,m);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t;
  }
  // "sun" is how much day there is, "sky" its colour. Called while the light still belongs to the street.
  hour(){
    const u=this.light,{daylit,seen}=this.paint.uniforms,day=u.sun.value;this.day+=(day-this.day)*.1;const k=1.7*day+.035;daylit.value.set(k*(.62+.5*u.key.value.x),k*(.62+.42*u.key.value.y),k*(.66+.36*u.key.value.z),day).multiplyScalar(1.15);daylit.value.w=day;seen.value.x=this.outside*(.7+.5*day);if(this.lobby){seen.value.x=1;daylit.value.set(.5,.38,.24,.5)}
  }
  dispose(){this.view.dispose();this.spare?.dispose();this.shell.geometry.dispose();this.stuff.geometry.dispose();for(const k of ["plan","prints"])this.paint.uniforms[k].value?.dispose();this.paint.dispose();this.goods.dispose()}
}
