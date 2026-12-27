import * as T from "./engine";
import { clamp,hash,random,smooth } from "../../../city/spatial";
import { coast,hill,north,sample,west } from "../../../city/land";
import type { Prop } from "../../../city/plan";
import { props,type PropKind } from "../../../city/props";
import { views,type Kind as Trade } from "../../../city/trades";
import { current,fetched,picture } from "../../../city/transport";
import { FAR,MOVING,color,type Caster } from "./daylight";
import { facade,type CityLight } from "./facade";
import { halls } from "./halls";
import { soft } from "./rig";
import { Sea,deepsea,net,ripples,stand,surf,swimmers } from "./ocean";
import type { Field,Scenery,Ware as Better } from "./scenery";
import { common,shader,thin,vertex } from "./shading";
import type { Press } from "./squeeze";

// The surfaces everything shares, and the order they are fetched in: whatever is nearest and fills most of the view comes first, on the beach or in the streets.
const PANES=4;
const shelf=["sand","trod","prints","rock","scrub","turf","bark","wood","canvas","smooth","concrete","scans","more","leaves","plants","fronds",...views.map((_,i)=>"shop"+i)],trades=["courier","hotel","sunset","project","laundry","records","food","tattoo","cafe","salon","pawn","raft","gear","mango","taco","cup","dentist","crown","school"].map(k=>16+views.indexOf(k as Trade)),soils=[0,1,2,3,4,5,10],faces=[7,10,...trades.slice(0,8)];
export const urgent=(sand:boolean)=>sand?[0,1,2,8,9,7,6,15,14,13,3,5,4,10,...trades,11,12]:[10,15,14,7,3,5,4,1,0,2,...trades,6,13,9,8,11,12];
type Shape={n:number;low:number[];span:number;cuts:number[];near?:number[]};
type Skins={coat:{value:T.Texture|null};relief:{value:T.Texture|null}};

const f1=(v:number)=>v.toFixed(2);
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

${common}
${facade.slice(0,facade.indexOf("#ifdef DRESSED"))}
${cover}
${thin}
void main(){
  float dist=length(away),night=1.-sun,open=1.,alpha=1.,screen,fade=what.z;
  vec3 v=away/dist,spot=away+cameraPosition,dx=dFdx(away),dy=dFdy(away),face=normalize(cross(dx,dy)),low=skyLow,extra=vec3(0.);
  float flags=floor(what.y+.5);
  bool leaf=mod(floor(flags/2.),2.)>.5,cloth=mod(floor(flags/4.),2.)>.5,lit=mod(floor(flags/8.),2.)>.5;float metal=mod(floor(flags/16.),2.);
  // Nothing comes between the lens and the player, and a post goes as a whole.
  vec3 way=vec3(1.,leaf||cloth?1.:.1,1.),sight=(subject.xyz-cameraPosition)*way,lie=away*way;float along=dot(lie,sight)/dot(sight,sight),off=length(lie-sight*along);
  screen=thin(fade*(1.-max(1.-smoothstep(leaf?1.5:.9,leaf?2.6:1.4,dist),(1.-smoothstep(.5,leaf?1.3:.85,off))*step(along,.9)*step(0.,along))*subject.w));
  if(dot(face,v)>0.)face=-face;
  float layer=floor(what.x+.5);vec4 skin=texture(coat,vec3(lay,layer)),r=texture(relief,vec3(lay,layer));
  if(leaf&&layer>12.5){
    float a=leafy(skin.a);if(layer<14.5)a*=smoothstep(.04,.24,abs(dot(face,v)));
    alpha=clamp((a-.5)/max(fwidth(a),.001)+.5,0.,1.);if(alpha<blend)discard;
  }
  alpha=min(alpha,screen);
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
  base*=1.-.3*wet*smoothstep(-.3,.7,n.y);rough=mix(rough,.24,wet*max(0.,n.y)*.7);
  around(spot,n,night,open,low,extra);extra*=base;open*=shade;low*=.35+.65*shade;
  float nl=dot(n,sunDir),lightOn=nl>0.?shadowAt(spot,face):0.;
  // The sun comes through leaves and awnings from behind.
  if(leaf){float c=shadowAt(spot,sunDir*3.);lightOn=nl>0.?mix(lightOn,c,.5):0.;extra+=base*(layer>13.5&&layer<14.5?vec3(.8,.7,.42):vec3(.82,.98,.4))*key*(max(0.,-nl)*.3+.06+pow(max(dot(v,sunDir),0.),6.)*.2)*c*shade;}
  else if(cloth)extra+=base*(.4+.6*base)*key*max(0.,-nl)*.62*shadowAt(spot+sunDir*.3,sunDir)*(.8+.2*skin.g);
  vec3 c=surface(base,rough,metal,n,v,lightOn,open,low);
  if(lit)extra+=base*(night*3.4+.12);
  extra+=base*beams(spot,n);
  gl_FragColor=emit(fogged(c+extra,spot),alpha);
}`;
const shadowOf=/* glsl */`
varying vec2 lay;varying vec3 what;uniform sampler2DArray coat;
void main(){if(mod(floor(what.y/2.+.25),2.)>.5&&what.x>12.5&&texture(coat,vec3(lay,floor(what.x+.5))).a<.42)discard;if(what.z<.5)discard;gl_FragColor=vec4(1.);}`;

// Ground from photographs of sand, turf and rock. Everything the city laid itself, roads and squares, keeps the skin it has.
const rain=/  if\(wet>\.01\)\{\n[\s\S]*?\n  \}/.exec(facade)![0];
const land=/* glsl */`
uniform sampler2DArray coat;uniform sampler2DArray relief;uniform float arrive;
${surf}
vec4 colorOf(float l,vec2 q,vec2 a,vec2 b){return textureGrad(coat,vec3(q,l),a,b);}
vec4 shapeOf(float l,vec2 q,vec2 a,vec2 b){vec4 s=textureGrad(relief,vec3(q,l),a,b);return vec4(s.a*2.-1.,1.-s.g*2.,s.r,1.);}
vec2 gully(vec2 u){return pow(abs(sin(u*.13+sin(u*.047)*2.2)),vec2(.7))*(.7+.3*abs(sin(u*.41+1.)));}
// One surface laid three times at sizes and turns that never line up again.
void blended(float l,vec2 p,vec2 a,vec2 b,float k,float seed,out vec3 c,out vec2 s,out float shine){
  mat2 m=mat2(.8,-.6,.6,.8),o=mat2(.28,.96,-.96,.28);
  vec4 g=shapeOf(l,p*k,a*k,b*k),h=shapeOf(l,m*p*k*.37,m*a*k*.37,m*b*k*.37);
  c=mix(colorOf(l,p*k,a*k,b*k).rgb,colorOf(l,m*p*k*.37,m*a*k*.37,m*b*k*.37).rgb,.35+.35*seed)*mix(vec3(1.),colorOf(l,o*p*k*.083,o*a*k*.083,o*b*k*.083).rgb*2.,.5);
  s=mix(g.xy,h.xy*m,.4);shine=mix(g.z,h.z,.4);
}
// Tar, the lines on it and the kerb beside it. A stretch of road knows how long and how wide it is from its own corners.
void street(vec2 p,vec3 spot,vec3 given,vec3 worn,vec4 g,vec4 f,vec4 m,float dist,float soft,vec3 dx,vec3 dy,bool tar,bool line,inout vec2 s,inout vec3 base,inout float rough,inout float metal){
  vec2 on=rim.yx,ex=dFdx(on),ey=dFdy(on);float det=ex.x*ey.y-ey.x*ex.y,run=0.,broad=0.;vec3 a=vec3(0.),b=a;
  if(on.x>-1.&&abs(det)>1e-12){a=(dx*ey.y-dy*ex.y)/det;b=(dy*ex.x-dx*ey.x)/det;run=length(a);broad=length(b);}
  if(line){float chip=smoothstep(.5,.66,f.r*.55+g.g*.3+(1.2-worn.g)*.3);base=mix(given*(.72+.3*g.r)*(.6+.4*worn),vec3(.06)*worn,chip*.8);rough=mix(.6,.85,chip);return;}
  if(!tar){
    base=given*worn*(.72+.3*g.g);rough=.85;
    if(broad>0.&&broad<1.){float j=abs(fract(on.x*run)-.5)*2.,e=min(on.y,1.-on.y)*broad;base*=1.-.55*smoothstep(.975,.99,j)*soft;base*=1.-.45*smoothstep(.05,.0,e);base*=1.-.25*smoothstep(.5,.75,f.b);}
    return;
  }
  float grey=dot(given,vec3(.333));vec3 dust=vec3(.17,.14,.105)*worn;
  base=mix(vec3(grey),given,.35)*.62*mix(vec3(1.),worn,.8)*(.78+.36*g.r+.34*(m.g-.5));rough=.88;
  // Stones in the tar: one pattern laid three times, turned and sized so that no two ever line up.
  if(detail>0.){
    mat2 t1=mat2(.829,.559,-.559,.829)*1.37,t2=mat2(-.358,.934,-.934,-.358)*.53,t3=mat2(.98,-.199,.199,.98)*.131;
    vec4 h1=skin(t1*p,t1*dx.xz,t1*dy.xz,7.),h2=skin(t2*p,t2*dx.xz,t2*dy.xz,7.),h3=skin(t3*p,t3*dx.xz,t3*dy.xz,7.);float seen=detail*(1.-smoothstep(70.,190.,dist));
    base*=mix(1.,(h1.a*.9+h2.a*.7+h3.a*.4)*(.75+.5*f.g),.85*seen);s=((h1.rg*2.-1.)*t1*.5+(h2.rg*2.-1.)*t2*.9)*seen;rough=clamp(rough+(h1.b-.5)*.3*seen,.4,1.);
  }
  float split=texture2D(grain,p*.031+.2).g,fill=smoothstep(.0065,.003,abs(split-.5))*smoothstep(.5,.58,g.b)*soft;base*=1.-.55*fill;rough-=.3*fill;
  if(given.g>max(given.r,given.b)*1.04&&broad>5.){
    float u=(on.y-.5)*broad,w=broad/(broad>11.5?4.:2.),l=(fract(u/w)-.5)*w,side=broad*.5-abs(u),track=exp(-pow((abs(l)-.8)/.3,2.))*soft,oil=exp(-l*l*9.)*(.3+g.b)*soft;
    // Tyres polish two paths in every lane, engines drip between them, and dust gathers at the kerb.
    base*=1.+.15*track-.3*oil;rough-=.16*track;s*=1.-.5*track;
    base=mix(base,dust,smoothstep(1.,.05,side+(f.r-.5)*.7)*.6*soft);
    if(run>14.&&soft>0.){
      vec3 corner=spot-a*on.x-b*on.y;float r=rnd(floor(corner.xz+.25)),way=r>.5?1.:-1.;
      vec2 o=vec2((on.x-.25-.5*r)*run,u-way*w*.5);float e=length(o),z=abs((on.x-fract(r*7.3))*run);
      if(z<.75&&u*way<0.){base*=z>.7?.45:.74;s*=.6;}
      if(e<.47){base=e>.38?vec3(.13,.125,.115)*worn:vec3(.075,.07,.066)*(.55+.75*step(.42,fract((o.x+o.y)*8.))*step(.42,fract((o.x-o.y)*8.)))*(e>.33?.45:1.);rough=e>.38?.85:.42;metal=e>.38?0.:.55;}
      vec2 k=abs(vec2((on.x-fract(r*3.7)*.9-.05)*run,side-.3));if(k.x<.45&&k.y<.2){base=k.x>.41||k.y>.17||fract(k.x*11.)>.5?vec3(.085,.08,.075):vec3(.006);rough=.5;metal=.4;}
    }
  }
}
// A pool: small tiles on the floor, bent by the ripples, with the light that the ripples gather running over them. A pale one is a tub that boils.
void pond(vec3 spot,vec3 v,float dist,vec3 dx,vec3 dy,vec3 given,float night,inout vec3 n,inout vec3 base,inout float rough,inout vec3 extra){
  vec2 p=spot.xz;float hot=step(.25,given.r),t=time*(1.+2.*hot),calm=1.-smoothstep(12.,70.,dist);
  vec2 s=(texture2D(grain,p*.083+vec2(t*.013,-t*.009)).rg+texture2D(grain,p.yx*.19+vec2(-t*.021,t*.017)).gb-1.)*(.16+.3*hot)+(texture2D(grain,p*.61+t*.05).rg-.5)*.07*calm;
  n=normalize(vec3(s.x,1.,s.y));vec3 r=refract(v,n,.75);float path=min(3.4,1.1/max(.2,-r.y));vec2 q=p+r.xz*path,w=(abs(dx.xz)+abs(dy.xz))*3.4,c=q*3.4,e=abs(fract(c)-.5)*2.;
  float fine=smoothstep(.7,.15,max(w.x,w.y)),joint=max(smoothstep(.84-w.x,.94,e.x),smoothstep(.84-w.y,.94,e.y))*fine;
  float a=texture2D(grain,q*.11+vec2(t*.011,t*.014)).r,b=texture2D(grain,q.yx*.137+vec2(-t*.015,t*.009)).g,net=pow(1.-min(1.,abs(a-b)*3.2),7.);
  base=mix(vec3(.3,.6,.66)*(.82+.36*mix(.5,rnd(floor(c)),fine)),vec3(.55,.66,.66),joint*.6)*(.62+.85*net*(1.-smoothstep(25.,90.,dist)))*exp(-path*vec3(.62,.1,.07));
  if(hot>.5)base=mix(base,vec3(.72,.8,.82),smoothstep(.5,.72,texture2D(grain,p*.31+t*.03).b*.6+texture2D(grain,p.yx*.83-t*.05).r*.4+.05)*.75);
  // Lamps under the water come on at dusk.
  rough=mix(.05,.3,hot);extra=base*vec3(.5,.95,1.1)*(.35+.3*hot)*night;
}
uniform float settle;
void dress(vec3 spot,vec3 v,vec3 face,float dist,vec3 dx,vec3 dy,float night,inout vec3 n,inout vec3 base,inout float rough,inout float metal,inout vec3 extra){
  bool cliff=mark>6.5&&mark<7.5,bare=mark<.5;
  vec2 p=spot.xz,hillside=p-vec2(${hill.x}.,${hill.z}.);
  vec4 g=texture2D(grain,p*.021),f=texture2D(grain,p.yx*.173),m=texture2D(grain,p*.0043);
  bool lawn=bare&&base.g>base.r*1.04&&spot.y>.1;metal=0.;rough=.94;
  if(!cliff&&!bare){
    bool tar=mark<1.5,line=mark>5.5&&mark<6.5,kerb=mark>4.5&&mark<5.5;vec3 given=base,c;vec2 s;float shine;
    if(mark>7.5){pond(spot,v,dist,dx,dy,given,night,n,base,rough,extra);return;}
    if(!tar&&!line&&!kerb)plainly(spot,v,face,dist,dx,dy,night,n,base,rough,metal,extra);
    if(face.y<.5)return;
    blended(10.,p,dx.xz,dy.xz,.62,g.g,c,s,shine);vec3 worn=pow(c*2.,vec3(1.25));float soft=1.-smoothstep(50.,150.,dist);
    if(!tar&&!line&&!kerb){base*=mix(vec3(1.),worn,.75);n=normalize(n+vec3(s.x,0.,s.y)*.6*soft);return;}
    street(p,spot,given,worn,g,f,m,dist,soft,dx,dy,tar,line,s,base,rough,metal);
    n=normalize(vec3(s.x*soft,1.,s.y*soft));
${rain}
    return;
  }
  vec3 given=bare&&p.x>-20.&&spot.y<.1?vec3(.68,.56,.36):base,c;vec2 s;float shine,near=1.-smoothstep(9.,34.,dist);
  if(bare&&!lawn&&spot.y<4.5&&p.x>-20.){
    vec3 first=base,flat0=n;
    // Sand: lumps that feet left, the wind's own slow shapes, single grains close to the lens, and prints of bare feet.
    blended(1.,p,dx.xz,dy.xz,.42,g.g,c,s,shine);
    float tide=spot.y+(g.g-.5)*.34+(f.r-.5)*.05,since;
    // Each wave runs up the sand, thins out at an uneven lip and slides back, and leaves a shine that dries.
    vec4 last=surf(p,-.2);since=fract(.68-last.y);float reach=.05+.4*last.w*smoothstep(0.,.16,since)*(1.-smoothstep(.16,.95,since))+(texture2D(grain,p*.057).r-.5)*.16+(f.g-.5)*.05,film=smoothstep(-.004,.012,reach-spot.y),damp=max(film,1.-smoothstep(.3,.66,tide)),soaked=max(film,(1.-smoothstep(.1,.46,tide))*(1.-.6*since)),dry=1.-damp;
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
    base*=mix(vec3(1.),vec3(.56,.52,.49),smoothstep(0.,1.,damp));k*=1.-max(damp*.6,film*.96);
    float lip=reach-spot.y,patchy=smoothstep(.4,.66,texture2D(grain,p*.031+last.z*.37).b*.6+texture2D(grain,vec2(p.y*.11,p.x*.034)+last.z*.21).r*.5)*(1.-.55*smoothstep(.1,.34,lip)),edge=smoothstep(-.004,.006,lip)*smoothstep(.05,.008,lip),froth=clamp(max(edge*(.55+.6*f.r),lace(vec2(p.x*.24,p.y*.38),(1.-since)*patchy)*smoothstep(0.,.06,lip)*.8),0.,1.);
    base=mix(base,vec3(.78,.75,.7),froth*(1.-smoothstep(120.,220.,dist)));
    n=normalize(mix(n,vec3(0.,1.,0.),soaked)+vec3(k.x,0.,k.y)*(1.-smoothstep(70.,190.,dist)));rough=mix(mix(.93,mix(.55,.13,soaked),damp),.7,froth);
    // It starts out as the sand of the first picture and turns into this over a quarter of a minute.
    float turned=max(settle,max(film,froth));if(turned<1.){float r0=rough,m0=0.;vec3 e0=vec3(0.);plainly(spot,v,face,dist,dx,dy,night,flat0,first,r0,m0,e0);base=mix(first,base,turned);n=normalize(mix(flat0,n,turned));rough=mix(r0,rough,turned);extra*=turned;}
  }else{
    // Hills: turf that is lush in the hollows and burnt on the ridges, bare earth where it is steep, and rock under it all.
    float apart=length(hillside),knoll=smoothstep(190.,170.,apart),steep=1.-n.y;
    vec3 round=normalize(vec3(hillside/max(1.,apart)*.9,.55).xzy);if(cliff)n=normalize(mix(n,round,.35*knoll));
    vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;
    // From far off a small pattern shows as rows of scales, so it gives way to one laid at an angle and many times as wide.
    float away=smoothstep(45.,140.,dist)*smoothstep(2.,5.,spot.y);if(away>0.){f=mix(f,texture2D(grain,mat2(.829,.559,-.559,.829)*p*.0171+.6),away);g=mix(g,texture2D(grain,mat2(.358,.934,-.934,.358)*p*.0093+.1),away*.6);}
    float wide=texture2D(grain,p*.0019+.17).r,mid=texture2D(grain,p*.0087).b;
    blended(5.,p,dx.xz,dy.xz,lawn&&spot.y<3.?.5:.36,g.r,c,s,shine);
    float moist=clamp(.5+(wide-.5)*1.5+(mid-.5)*.9+(g.g-.5)*.4,0.,1.);
    vec3 lush=mix(vec3(.105,.135,.036),vec3(.062,.1,.028),f.g),burnt=mix(vec3(.3,.235,.105),vec3(.235,.2,.085),g.b),green=mix(burnt,lush,lawn&&spot.y<3.?.45+.55*smoothstep(.2,.55,moist):smoothstep(.34,.7,moist));
    vec3 grass=green*pow(c*2.,vec3(1.8));float cleft2=1.;vec2 slope=s*.9;float high=smoothstep(3.,9.,spot.y),cleft=1.;vec3 folds=vec3(0.);
    if(high>0.){
      // Rain has cut gullies down every steep side, and green follows the water.
      float wx=abs(n.x)/(abs(n.x)+abs(n.z)+.001),cutin=smoothstep(.04,.24,steep)*high;
      vec2 u=vec2(p.y,p.x)+(g.r-.5)*34.+(f.b-.5)*3.,here=gully(u);vec2 fall=(gully(u+.6)-gully(u-.6))*3.4*cutin;
      cleft=mix(1.,mix(here.y,here.x,wx),cutin);cleft2=smoothstep(0.,.55,cleft);folds=-vec3(fall.y*(1.-wx),0.,fall.x*wx);grass=mix(grass,lush*(.75+.5*f.g),(1.-smoothstep(.1,.5,cleft))*.75);
    }
    if(!lawn||spot.y>3.){
      // The same soil twice, turned and sized so that it never lines up with itself across a whole hillside.
      mat2 t=mat2(.829,.559,-.559,.829)*.0523;vec2 e=p*.085,o=t*p+.31;float which=smoothstep(.4,.6,texture2D(grain,p.yx*.0113+.43).g);
      vec4 soil=mix(colorOf(4.,e,dx.xz*.085,dy.xz*.085),colorOf(4.,o,t*dx.xz,t*dy.xz),which);vec4 lump=shapeOf(4.,e,dx.xz*.085,dy.xz*.085);
      float bald=smoothstep(.42,.78,(1.-soil.a)*mix(.55,.3,smoothstep(80.,260.,dist))+steep*1.7+(mid-.5)*mix(.6,1.2,smoothstep(80.,260.,dist))+(m.b-.5)*.5+(f.b-.5)*.25);
      grass=mix(grass,vec3(.27,.19,.115)*pow(soil.rgb*2.,vec3(1.6))*(.8+.4*g.b),bald*.85);slope=mix(slope,lump.xy,.5);
    }
    if(!cliff&&!lawn&&spot.y<3.)grass=given*pow(c*2.,vec3(1.3))*(.85+.35*(g.b-.5)+.15);
    base=grass;vec3 lumps=vec3(slope.x,0.,slope.y)+folds;rough=.92;float layer=texture2D(grain,vec2((p.x+p.y)*.0023,spot.y*.021+g.r*.05)).g+(f.r-.5)*.12;
    float high2=smoothstep(4.,11.,spot.y),stone=cliff?smoothstep(.2,.42,steep+(g.r-.5)*.28+(f.r-.5)*.16):smoothstep(.36,.5,steep+(g.r-.5)*.2);
    // Harder layers stand out of the slope as bands of bare rock.
    stone=max(stone,smoothstep(.55,.63,layer)*smoothstep(.13,.27,steep+(g.b-.5)*.12)*high2);
    if(stone>0.){
      vec3 k=vec3(0.);vec3 ink=vec3(0.);
      for(int i=0;i<2;i++){float z=i==0?.19:.051,part=i==0?.6:.4;
        vec4 ax=colorOf(3.,spot.zy*z,dx.zy*z,dy.zy*z),ay=colorOf(3.,p*z,dx.xz*z,dy.xz*z),az=colorOf(3.,spot.xy*z,dx.xy*z,dy.xy*z);ink+=part*(ax.rgb*w.x+ay.rgb*w.y+az.rgb*w.z);
        vec2 sx=shapeOf(3.,spot.zy*z,dx.zy*z,dy.zy*z).xy,sy=shapeOf(3.,p*z,dx.xz*z,dy.xz*z).xy,sz=shapeOf(3.,spot.xy*z,dx.xy*z,dy.xy*z).xy;k+=part*(vec3(0.,sx.y,sx.x)*w.x+vec3(sy.x,0.,sy.y)*w.y+vec3(sz.x,sz.y,0.)*w.z);}
      float band=texture2D(grain,vec2(p.x+p.y,spot.y*3.4)*.012).r;
      vec3 rock=mix(vec3(.33,.262,.2),vec3(.27,.235,.205),g.g)*pow(ink*2.,vec3(1.7))*(.7+.55*band);rock=mix(rock,rock*vec3(.7,.78,.55),smoothstep(.5,.8,n.y+(f.g-.5)*.5)*.6);
      base=mix(base,rock*(.72+.5*smoothstep(.55,.75,layer)),stone);lumps=mix(lumps,k*1.9+folds*.7,stone);
    }
    // Scrub too small and too far to be a plant of its own.
    bool side=steep>.28;vec2 lie=side?vec2(w.x>w.z?p.y:p.x,spot.y*1.15):p;lie+=(texture2D(grain,lie*.0117+.2).rg-.5)*26.+(texture2D(grain,lie.yx*.047).gb-.5)*7.;
    float wild=high2*(1.-stone*.75)*smoothstep(34.,100.,dist)*smoothstep(0.,.05,abs(steep-.28))*(side?smoothstep(0.,.25,abs(w.x-w.z)):1.),leafy=texture2D(grain,lie*.61).g-.5;
    if(wild>0.){
      for(int i=0;i<2;i++){float z=i==0?.34:.19;vec2 q=lie*z+float(i)*7.3,c=floor(q);float r=rnd(c);vec2 o=(fract(q)-.5-(vec2(fract(r*7.1),fract(r*13.7))-.5)*.56)/(.12+.3*fract(r*3.3));float d=dot(o,o),bush=step(r,.2+.62*moist)*smoothstep(1.,.72,d+leafy*1.5)*wild,under=step(r,.2+.62*moist)*smoothstep(1.9,.4,dot(o+sunDir.xz*.7,o+sunDir.xz*.7))*wild;
        base*=1.-.45*under;base=mix(base,mix(vec3(.05,.075,.026),vec3(.12,.125,.045),fract(r*5.7))*(.85+1.3*leafy),bush*.92);lumps=mix(lumps,vec3(o.x,.2-leafy,side?0.:o.y)*1.1,bush);}
    }
    base*=.55+.45*cleft2;
    n=normalize(n+lumps*(1.-.6*smoothstep(60.,260.,dist)));
  }
  if(wet>.01){// Sand drinks the rain and only turns dark.
    float full=lawn||cliff||bare&&p.x>-20.||spot.y>4.5?0.:soak(g,f,m)*wet*smoothstep(42.,20.,dist);base*=mix(vec3(1.),vec3(.45,.41,.37),wet*(lawn?.4:1.))*(1.-.4*full);rough=mix(mix(rough,.5,wet*.6),.07,full);n=normalize(mix(n,vec3(0.,1.,0.),full*.97));}
}`;

const glass=`uniform sampler2DArray coat;uniform sampler2DArray relief;uniform float arrive;
// The room behind the door, photographed. What hugs its walls is in the picture of the room; what stands free, and who stands by it, is on two upright cards at the places they have inside, so a stool stands on its foot from wherever it is seen. A layer for each trade: the room, the nearer card, the farther one, and the goods on the sill.
// Half a width, a height, a depth and how far in the cards stand, in metres: see halls.ts.
const vec3 halls[${halls.length}]=vec3[](${halls.map(([w,h,d])=>`vec3(${f1(w)},${f1(h)},${f1(d)})`)});
const vec2 stands[${halls.length}]=vec2[](${halls.map(h=>`vec2(${f1(h[3])},${f1(h[4])})`)});
const vec3 paints[${halls.length}]=vec3[](${halls.map(h=>{const v=parseInt((h[5] as string).slice(1),16);return `vec3(${[v>>16,v>>8&255,v&255].map(c=>((c/255)**2.2).toFixed(3))})`})});
float ink=0.;bool bare=false;
vec4 sheet(vec2 q,float top,float rows,float theme,float lod){return textureLod(coat,vec3(clamp(q.x,.002,.998),(top+clamp(q.y,1./rows,1.-1./rows)*rows)/1024.,16.+theme),lod);}
vec3 clean(vec3 c){return pow(c,vec3(2.2));}
vec4 stood(vec2 at,float half_,float top,float theme,float lod){if(at.y<0.||abs(at.x)>half_)return vec4(0.);vec4 c=sheet(vec2(.5+.5*at.x/half_,1.-at.y/3.),top,256.,theme,lod);return vec4(clean(c.rgb),smoothstep(.3,.7,c.a));}
vec3 shopfront(vec2 p,float w,vec3 d,float awake,float dist,float theme){
  float cells=ceil(w/19.),cw=w/cells,id=min(floor(p.x/cw),cells-1.),s=rnd(vec2(id+1.3+ink*53.,floor(w*16.+.5))),x=p.x-(id+.5)*cw,px=length(fwidth(p));int k=int(theme+.5);
  vec3 hall=halls[k],dip=d/d.z,e=vec3(x,p.y+.5,0.);hall.x=max(hall.x,cw*.5+.05);vec2 stand=stands[k];float half_=halls[k].x,lod=log2(max(1.,px*512./half_)),turned=mod(id,2.)>.5!=s>.5?-1.:1.;
  // Nearest first: goods on a shelf just inside, whose board is seen from above, then the cards, then the walls.
  vec2 m=vec2(x,p.y)+dip.xy*.4;vec3 space=vec3(0.);float left=1.,board=d.y<0.?(.05-p.y)/d.y*d.z:9.;
  if(!bare&&m.y>.05&&m.y<.85){vec4 c=sheet(vec2(fract(m.x/6.4+.5+floor(s*4.)*.25),1.-(m.y-.05)/.8),896.,128.,theme,log2(max(1.,px*160.)));float a=smoothstep(.35,.65,c.a)*step(.4,board);space=clean(c.rgb)*a;left-=a;}
  if(board<.75){space+=left*vec3(.34,.24,.16)*(.55+.45*smoothstep(.36,.1,board));left=0.;}
  // The next length of glass belongs to the same shop, so nobody stands in it twice. A hotel says which of its two windows it is in the last bit of green.
  if(left>.01&&id<.5&&!(k==7&&mod(floor(ink*63.75+.01),2.)>.5)){vec2 q=e.xy+dip.xy*stand.x;vec4 c=stood(vec2(q.x*turned,q.y),half_,384.,theme,lod)*step(abs(q.x),hall.x);space+=left*c.a*c.rgb;left*=1.-c.a;}
  if(left>.01){vec2 q=e.xy+dip.xy*stand.y;vec4 c=stood(q,half_,640.,theme,lod)*step(abs(q.x),hall.x);space+=left*c.a*c.rgb;left*=1.-c.a;}
  if(left>.01){
    // The picture was taken from two and a half depths in front, of all that lies more than .8 m behind the glass.
    vec3 r=vec3(max(abs(d.xy),.0001)*(step(0.,d.xy)*2.-1.),d.z),h=e+r*min(min(((r.x>=0.?hall.x:-hall.x)-e.x)/r.x,((r.y>=0.?hall.y:0.)-e.y)/r.y),hall.z/r.z);
    float far=(2.5*hall.z+.8)/(2.5*hall.z+max(.8,h.z));vec4 c=sheet(vec2(.5+.5*h.x/hall.x*far,.55-(h.y/hall.y-.45)*far),0.,384.,theme,lod);
    float n=floor(ink*255.+.5);vec3 own=n<.5?paints[k]:clean(vec3(floor(n/32.)/7.,mod(floor(n/4.),8.)/7.,mod(n,4.)/3.)*.72+.28);
    space+=left*clean(c.rgb)*mix(vec3(1.),own+.06,c.a)*(.8+.2*smoothstep(0.,.4*hall.z,h.z));
  }
  // Seen along the street a pane is all mirror, and nobody can look in.
  float flat_=1.-d.z/length(d);flat_*=flat_;
  return space*(1.-flat_*flat_)*mix(vec3(.4,.41,.43)*(.3+sun),vec3(1.22,1.,.74),.12+.88*awake)*(cells>1.5?.1+.9*smoothstep(.05,.07,cw*.5-abs(x)):1.);
}
`;

// Where a car went through, a pane is gone but for the teeth in its frame, and the ones beside it are cracked from side to side.
const gap=`rough=.04;
      {float cw=size.x/cells,off=(fract(p.x/size.x*cells)-.5)*cw;
      for(int i=0;i<${PANES};i++){vec4 b=broken[i];float along=dot(b.xyz,t),miss=abs(along-uv.x+off)-cw*.5;if(b.w==0.||miss>b.w+1.6||abs(dot(b.xyz-spot,q))>1.||abs(b.y-spot.y)>5.)continue;
        vec2 h=vec2(uv.x-along,spot.y-b.y+.6);float a=(off+spot.y)*4.3,c=floor(a),bite=.05+(.1+.62*rnd(vec2(c,floor(along)))*rnd(vec2(c,9.)))*(1.-abs(fract(a)-.5)*2.);
        if(miss<b.w){if(edge>bite+.012){base=vec3(0.);rough=1.;bare=true;extra=shopfront(p,size.x,d,smoothstep(.02,.3,night),dist,mark-36.)*.8;return;}base=edge>bite-.012?vec3(.85,.95,.93):vec3(.3,.42,.41)*(.7+.6*rnd(vec2(c,5.)));rough=.12;return;}
        else{
          // The one beside it was struck at its edge: straight lines from there, and here and there a line across from one to the next.
          h=vec2(off-sign(along-uv.x+off)*cw*.5,h.y-.5-.6*rnd(vec2(floor(along),4.)));float r=length(h),w=atan(h.y,h.x)*1.9,s=floor(w),ray=(s+.2+.6*rnd(vec2(s,3.)))/1.9;
          if(abs(sin(w/1.9-ray))*r<.004+.4*foot&&r<.5+2.4*rnd(vec2(s,8.))||abs(r*cos(w/1.9-ray)-.35-.9*rnd(vec2(s,6.)))<.004+.4*foot&&rnd(vec2(s,1.))>.35){base=vec3(.8,.9,.88);rough=.4;return;}}}}
      `;

// Walls and boards near the eye take their grain from photographs: plaster that has cracked and been patched, planks that have greyed.
const worn=`
  float close=1.-smoothstep(14.,60.,dist);
  if(close>0.&&up<.8&&(kind<.5||kind>3.5&&kind<6.5)){
    bool board=kind>3.5&&kind<4.5;float l=board?7.:10.,z=board?.62:.4;vec2 w=board?uv.yx*z:uv*z,wx=(board?vec2(dot(dx,b),dot(dx,t)):vec2(dot(dx,t),dot(dx,b)))*z,wy=(board?vec2(dot(dy,b),dot(dy,t)):vec2(dot(dy,t),dot(dy,b)))*z;
    vec3 c=textureGrad(coat,vec3(w,l),wx,wy).rgb*2.;vec4 r=textureGrad(relief,vec3(w,l),wx,wy);vec2 s=vec2(r.a,r.g)*2.-1.;if(board)s=s.yx;
    base*=mix(vec3(1.),pow(c,vec3(board?1.5:1.1)),close*(board?.85:.7));n=normalize(n+(t*s.x-b*s.y)*(board?.8:.5)*close);
    float peel=smoothstep(.6,.72,texture2D(grain,uv*.13+.4).b+dirt*.5+.16*smoothstep(1.4,0.,spot.y))*close;base=mix(base,base*vec3(.72,.68,.62),peel*.55);rough=clamp(rough+.12*peel,.1,1.);
  }
`;
const slope=/* glsl */`
attribute vec3 lean;varying vec3 world;varying float off;varying vec2 inland;uniform float time;uniform sampler2D grain;
${surf}
void main(){
  world=(modelMatrix*vec4(position.x,0.,position.z,1.)).xyz;off=lean.z;inland=lean.xy*position.y;
  vec4 w=surf(world.xz,off);float h=w.x*position.y;world.y+=.004+h;world.xz+=lean.xy*h*h*1.1*smoothstep(.3,.6,w.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
const cm=new T.Matrix4(),m=new T.Matrix4();
// One kind of thing at its three sizes. The first is for close by, the last for the end of the street.
class Stock implements Better {
  swap=0;due=false;meshes:T.InstancedMesh[]=[];box:number[];near:number;mid:number;far:number;room:number;soft:number;
  constructor(shape:Shape,solids:T.BufferGeometry[],field:Field,paint:T.Material,cast:T.Material,small:boolean){
    const [a,b]=shape.near??[small?7:10,small?20:34];this.near=small?a*.6:a;this.mid=small?b*.5:b;this.far=field.far;this.soft=small?1:1.06;this.box=[...shape.low.map(v=>v*100),shape.span*100];this.room=field.seen.instanceMatrix.count;
    for(const g of solids){const o=new T.InstancedMesh(g,paint,this.room) as T.InstancedMesh&{shade?:T.Material};o.instanceColor=new T.InstancedBufferAttribute(new Float32Array(this.room*3).fill(1),3);o.shade=cast;o.frustumCulled=false;o.layers.enable(MOVING);o.count=0;o.visible=false;this.meshes.push(o)}
  }
  sort(from:Float32Array,tint:Float32Array|undefined,n:number,x:number,z:number){
    const {near,mid,far,box,meshes,soft}=this,s=this.swap,count=[0,0,0];
    if(s>0)for(let i=0;i<n;i++){
      const o=i*16,d=Math.hypot(from[o+12]-x,from[o+14]-z);
      const put=(l:number,fade:number)=>{
        const a=meshes[l].instanceMatrix.array as Float32Array,k=count[l]*16,q=box[3];if(count[l]>=this.room)return;
        for(let c=0;c<3;c++){a[k+c]=from[o+c]*q;a[k+4+c]=from[o+4+c]*q;a[k+8+c]=from[o+8+c]*q;a[k+12+c]=from[o+12+c]+from[o+c]*box[0]+from[o+4+c]*box[1]+from[o+8+c]*box[2]}
        a[k+3]=fade;a[k+7]=a[k+11]=0;a[k+15]=1;if(tint)(meshes[l].instanceColor!.array as Float32Array).set(tint.subarray(i*3,i*3+3),count[l]*3);count[l]++;
      };
      const l=d<near?0:d<mid?1:2;
      if(s<1){put(l,s);continue}
      // The next size comes in over the last one, which stays whole until it is covered.
      const edge=l?d<near*soft&&l===1?near:d<mid*soft&&l===2?mid:0:0;
      if(edge){const k=clamp((d-edge)/(edge*(soft-1)));put(l,Math.max(.001,k));if(k<1)put(l-1,1)}
      else put(l,d>far*.86?Math.max(.001,1-(d-far*.86)/(far*.14)):1);
    }
    meshes.forEach((o,l)=>{const n=count[l];o.count=n;o.visible=n>0;if(!n)return;const a=o.instanceMatrix,c=o.instanceColor!;a.clearUpdateRanges();a.addUpdateRange(0,n*16);a.needsUpdate=true;if(tint){c.clearUpdateRanges();c.addUpdateRange(0,n*3);c.needsUpdate=true}});
  }
}
// What only dresses a place: nobody bumps into it, so it is laid out here and never slows the game down.
type Bit={kind:string;x:number;z:number;yaw?:number;size?:number;tint?:string;y?:number};
const cloths=["#ff7a66","#4fb0b0","#ffc857","#6d86c9","#f28fb0","#8fc7a0"];
async function dressing(scenery:Scenery,small:boolean){
  const {plan}=scenery,out:Bit[]=[],r=random(510),h=(x:number,z:number)=>sample(plan.heights,x,z);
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
  await pause();
  // The hills: shrubs in drifts, grass between them, and stones where it is steep.
  for(let i=0,n=0;i<26000&&n<(small?700:2600);i++){
    if(i%600===599)await pause();
    const x=west+20+r()*(64-west),z=north+20+r()*(600-north),y=h(x,z);if(y<3.2||!off(x,z))continue;const slope=Math.abs(h(x+3,z)-h(x-3,z))+Math.abs(h(x,z+3)-h(x,z-3)),drift=Math.sin(x*.061+z*.043)+Math.sin(z*.09-x*.037+1)+Math.sin(x*.21)*.5;
    if(!free(x,z,.5)||built(x,z,.8))continue;const k=r();
    if(slope>3.4){if(k<.12){out.push({kind:k<.07?"crag":"stone",x,z,yaw:r()*6.3,size:.6+r()*1.5});n++}else if(k<.3){out.push({kind:"tree",x,z,yaw:r()*6.3,size:.35+r()*.4,tint:["#7d8a4a","#6b7b42","#8b8a50"][Math.floor(r()*3)]});n++}else if(k<.8&&drift>-.5){out.push({kind:"shrub",x,z,yaw:r()*6.3,size:.8+r()*1.5});n++}}
    else if(drift>.1&&k<.75){out.push({kind:k<.34?"shrub":k<.62?"tuft":k<.68?"stone":"bloom",x,z,yaw:r()*6.3,size:.7+r()*.9});n++}
  }
  // Pots beside the doors of shops.
  for(const b of plan.buildings){if(b.style!=="shop"&&b.style!=="deco"||out.length>4200)continue;for(const s of [-1,1]){const u=s*(b.w/2-.7),w=b.d/2+.55,x=b.x+Math.cos(b.yaw)*u+Math.sin(b.yaw)*w,z=b.z-Math.sin(b.yaw)*u+Math.cos(b.yaw)*w;if(hash(b.seed+s,b.style)%5<2&&free(x,z,.4)&&off(x,z))out.push({kind:"pot",x,z,yaw:b.seed*7,y:b.base})}}
  return out.map(b=>({...b,y:b.y??h(b.x,b.z)}));
}
const ranges:Record<string,number>={shell:26,star:26,flops:30,weed:42,bucket:45,tuft:75,bloom:75,stone:120,shrub:420,crag:420,tree:420};
export class Wares {
  skins:Skins={coat:{value:null},relief:{value:null}};paint!:T.ShaderMaterial;cast!:T.ShaderMaterial;earth!:T.ShaderMaterial;front!:T.ShaderMaterial;stock:Stock[]=[];arrive={value:0};glaze={value:0};settle={value:0};gone=false;scenery:Scenery;light:CityLight;small:boolean;fine:boolean;group=new T.Group();coats:{was:T.ShaderMaterial;now:T.ShaderMaterial;on:{value:number};over:T.Group}[]=[];
  water:T.Mesh;
  // The open sea, from the moment it stands up in waves.
  sea?:Sea;
  broken={value:Array.from({length:PANES},()=>new T.Vector4())};shards?:T.Mesh;next=0;
  constructor(scenery:Scenery,light:CityLight,small:boolean,fine:boolean,water:T.Mesh){this.water=water;this.scenery=scenery;this.light=light;this.small=small;this.fine=fine;scenery.better=this;scenery.loose.add(this.group)}
  // The sea lies flat, but for a strip along the beach where the waves stand up.
  private roll(){
    const flat=this.water.material as T.ShaderMaterial,step=this.small?4:2.2,wide=this.small?14:26,from=-560,to=330,rows=Math.round((to-from)/step),piece=Math.ceil(rows/6),g=new T.Group();
    const paint=new T.ShaderMaterial({uniforms:flat.uniforms,defines:{...flat.defines,ROLL:1},vertexShader:slope,fragmentShader:flat.fragmentShader,transparent:true,depthWrite:false});
    for(let a=0;a<rows;a+=piece){
      const n=Math.min(piece,rows-a),pos:number[]=[],lean:number[]=[],index:number[]=[];
      for(let j=0;j<=n;j++){const z=from+(a+j)*step,x=coast(z),e=(coast(z+1)-coast(z-1))/2,l=Math.hypot(1,e),calm=smooth((z-from)/40)*smooth((to-z)/40);
        for(let i=0;i<=wide;i++){const d=34*(i/wide)**1.25;pos.push(x+d/l,calm,z-e*d/l);lean.push(-1/l,e/l,-d);if(j<n&&i<wide){const o=j*(wide+1)+i;index.push(o,o+wide+1,o+1,o+1,o+wide+1,o+wide+2)}}}
      const b=new T.BufferGeometry();b.setAttribute("position",new T.Float32BufferAttribute(pos,3));b.setAttribute("lean",new T.Float32BufferAttribute(lean,3));b.setIndex(index);b.computeBoundingSphere();const o=new T.Mesh(b,paint);o.renderOrder=0;g.add(o);
    }
    g.rotation.x=Math.PI/2;return g;
  }
  // Everything comes in one after another, and whatever is complete takes its place while the rest is still on the road.
  async open(press:Press,ready:(root:T.Object3D)=>Promise<void>,dirty:()=>void){
    const {small,skins,light,scenery}=this,files=(await current()).world,size=small?".s":"",data=await fetched(files["things"+size],2);if(this.gone)return;
    skins.coat.value=press.pile(small?512:1024,shelf.length);skins.relief.value=press.pile(small?256:512,shelf.length);
    const u={...light,...skins},def=soft(this.fine);
    this.paint=new T.ShaderMaterial({uniforms:u,defines:{...def,CITY:1},vertexShader:at,fragmentShader:surfaceOf,side:T.DoubleSide,alphaToCoverage:true});
    this.cast=new T.ShaderMaterial({uniforms:u,vertexShader:at,fragmentShader:shadowOf,side:T.DoubleSide,colorWrite:false,polygonOffset:true,polygonOffsetFactor:1.4,polygonOffsetUnits:2});
    this.earth=new T.ShaderMaterial({uniforms:{...u,settle:this.settle},defines:{...def,CITY:1,DRESSED:1,EARTH:1},vertexShader:vertex,fragmentShader:shader(facade.replace("void dress(","void plainly(").replace(/#else\n#ifdef GLASS/,land+"\n#else\n#ifdef GLASS")),side:T.DoubleSide});
    this.front=new T.ShaderMaterial({uniforms:{...u,broken:this.broken},defines:{...def,CITY:1,DRESSED:1,GLASS:1},vertexShader:vertex,fragmentShader:shader(facade.replace(/vec3 shopfront\([\s\S]*?(?=#endif)/,()=>`uniform vec4 broken[${PANES}];
`+glass).replace("base=vec3(0.);rough=.04;extra=shopfront(",()=>"ink=pigment.b;"+gap+"base=vec3(0.);extra=shopfront(").replace("  #ifdef SOFT\n    if(kind<.5",()=>worn+"  #ifdef SOFT\n    if(kind<.5")),side:T.DoubleSide});
    // Laid over the plain city like a coat of paint that dries, so no dot of it shows. Once it is dry the plain one goes.
    for(const [m,on] of [[this.earth,this.arrive],[this.front,this.glaze]] as const){m.uniforms.arrive=on;m.fragmentShader=m.fragmentShader.replace("spot),alpha);",()=>"spot),arrive);");Object.assign(m,{transparent:true,forceSinglePass:true,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor})}
    // Seen from the beach the sea comes first. In the streets it can wait.
    const beach=this.light.subject.value.x>66;if(beach)await this.tide(ready);if(this.gone)return;
    const kinds=await unpack(data),have=new Set<number>();await pause();
    const extra=await dressing(scenery,small);await pause();
    for(const kind of new Set(extra.map(b=>b.kind)))if(kinds.has(kind)){this.field(kind as PropKind,extra.filter(b=>b.kind===kind),kinds.get(kind)!.shape);await pause()}
    if(this.gone)return;const waiting:{f:Field;s:Stock;k:Kind}[]=[];
    for(const f of scenery.fields){const k=kinds.get(f.kind);if(!k)continue;const s=new Stock(k.shape,k.solids,f,this.paint,this.cast,small);this.stock.push(s);this.group.add(...s.meshes);for(const o of s.meshes)scenery.moving.push(o as unknown as Caster);waiting.push({f,s,k});if(waiting.length%6===5){await pause();if(this.gone)return}}
    // The shaders of the ground and the fronts take longest, so they are made while the pictures travel. The next few pictures are always on the road.
    const coats=[this.coat(scenery.earth,this.earth,this.arrive,ready),this.coat(scenery.paint,this.front,this.glaze,ready)],order=urgent(beach),load=(l:number)=>{const p=Promise.all([picture(files[shelf[l]+size+".color"],2),picture(files[shelf[l]+size+".relief"],2)]);p.catch(()=>{});return p},road:ReturnType<typeof load>[]=[];
    for(const [i,l] of order.entries()){
      while(road.length<4&&i+road.length<order.length)road.push(load(order[i+road.length]));
      const [a,b]=await road.shift()!;if(this.gone)return;await press.add(a,b,skins.coat.value,skins.relief.value,l);if(this.gone)return;have.add(l);
      if(!i){await ready(this.every(waiting[0].k.solids[0]));if(this.gone)return}
      for(const w of waiting)if(!w.f.ware&&[...w.k.of].every(i=>have.has(i))){w.f.ware=w.s;w.s.due=true;this.shadow(w.f,w.k);dirty()}
      for(const [k,need] of [soils,faces].entries())if(need.includes(l)&&need.every(i=>have.has(i)))void coats[k].then(lay=>lay?.());
    }
    if(!beach)await this.tide(ready);
  }
  private async tide(ready:(root:T.Object3D)=>Promise<void>){
    const calm=this.water.material as T.ShaderMaterial;calm.uniforms.swimmers={value:Array.from({length:swimmers*2},()=>new T.Vector4())};
    const clear=new T.ShaderMaterial({uniforms:calm.uniforms,defines:calm.defines,vertexShader:stand,transparent:true,fragmentShader:deepsea});
    calm.uniforms.ripples={value:ripples()};const far=net(this.small);await ready(new T.Mesh(far,clear));if(this.gone)return;this.water.material=clear;calm.dispose();this.water.geometry.dispose();this.water.geometry=far;this.sea=new Sea(this.small);
    const waves=this.roll();await ready(waves.children[0]);if(this.gone)return;this.water.add(waves);clear.uniforms.rolled.value=1;
  }
  // One of each way these paints are ever drawn, so no shader is made on the first step.
  private every(g:T.BufferGeometry){
    const all=new T.Group();for(const m of [this.paint,this.cast])for(const dyed of [true,false]){const o=new T.InstancedMesh(g,m,1);if(dyed)o.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3),3);all.add(o)}return all;
  }
  // The far shadow map holds every one of a kind, so it is drawn from the plainest shape.
  private shadow(f:Field,k:Kind){
    const {low,span}=k.shape,deep=f.deep=f.base.slice();cm.makeScale(span*100,span*100,span*100).setPosition(low[0]*100,low[1]*100,low[2]*100);
    for(let i=0;i<f.list.length;i++)m.fromArray(deep,i*16).multiply(cm).toArray(deep,i*16);
    f.cast.geometry=k.solids[2];(f.cast as T.InstancedMesh).material=this.cast;(f.cast as unknown as Caster).shade=this.cast;
    f.list.forEach((p,i)=>{if(!this.scenery.hid.has(p))f.cast.setMatrixAt(i,m.fromArray(deep,i*16))});f.cast.instanceMatrix.needsUpdate=true;
  }
  // One coat of the finer city, ready to be laid.
  private async coat(was:T.ShaderMaterial,now:T.ShaderMaterial,on:{value:number},ready:(root:T.Object3D)=>Promise<void>){
    const {scenery}=this,old=(scenery.chunks as T.Mesh[]).filter(o=>o.material===was);if(!old.length)return;await ready(new T.Mesh(old[0].geometry,now));if(this.gone)return;
    return ()=>{const over=new T.Group();for(const o of old){const n=new T.Mesh(o.geometry,now);n.matrixAutoUpdate=false;n.matrix.copy(o.matrix);n.matrixWorldNeedsUpdate=true;n.renderOrder=-3;over.add(n)}scenery.group.add(over);this.coats.push({was,now,on,over})};
  }
  // The last few panes that were driven into stay out, and their glass lies on the pavement until nobody is near.
  shatter(e:{x:number;y:number;z:number;force:number;yaw?:number},floor:(x:number,z:number)=>number){
    if(!this.front||this.broken.value.some(b=>b.w&&Math.hypot(b.x-e.x,b.z-e.z)<1.2))return;
    const each=this.small?50:170,slot=this.next++%this.broken.value.length,s=Math.sin(e.yaw!),c=Math.cos(e.yaw!),r=Math.random;
    if(!this.shards){
      const n=each*this.broken.value.length*3,g=new T.BufferGeometry();g.setAttribute("position",new T.BufferAttribute(new Float32Array(n*3),3));g.setAttribute("paint",new T.BufferAttribute(new Uint8Array(n*4),4,true));g.setAttribute("facing",new T.BufferAttribute(new Int8Array(n*4),4,true));
      this.shards=new T.Mesh(g,this.front);this.shards.frustumCulled=false;this.group.add(this.shards);
    }
    const {position,paint,facing}=this.shards.geometry.attributes as Record<string,T.BufferAttribute>;
    for(let i=0;i<each;i++){
      const u=(r()+r()-1)*2.6,o=.1+r()**2.4*3,x=e.x+c*u+s*o,z=e.z-s*u+c*o,y=floor(x,z)+.02,size=.03+r()**2*.17,turn=r()*6.28,lean=[(r()-.5)*.5,(r()-.5)*.5],light=190+r()*60;
      for(let k=0;k<3;k++){const a=turn+k*2.1+r()*.8,v=(slot*each+i)*3+k,px=Math.cos(a)*size*(.4+r()*.6),pz=Math.sin(a)*size*(.4+r()*.6);position.setXYZ(v,x+px,y+Math.abs(px*lean[0]+pz*lean[1]),z+pz);(paint.array as Uint8Array).set([light*.86,light,light*.97,0],v*4);(facing.array as Int8Array).set([-lean[0]*110,110,-lean[1]*110,5],v*4)}
    }
    for(const a of [position,paint,facing])a.needsUpdate=true;this.broken.value[slot].set(e.x,e.y,e.z,.3+e.force);this.shards.visible=true;
  }
  private field(kind:PropKind,list:(Bit&{y:number})[],shape:Shape){
    const n=list.length,upright=["shrub","tuft","bloom","pot"].includes(kind),base=new Float32Array(n*16),tint=new Float32Array(n*3).fill(1),tall=shape.span,seen=new T.InstancedMesh(new T.BufferGeometry(),this.paint,n) as unknown as Field["seen"],cast=new T.InstancedMesh(new T.BufferGeometry(),this.cast,n);
    const plain:Prop[]=list.map(b=>({kind,x:b.x,z:b.z,y:b.y,yaw:b.yaw??0,size:b.size??1,tint:b.tint??"#ffffff"})),q=new T.Quaternion(),up=new T.Vector3(0,1,0),lean=new T.Quaternion(),v=new T.Vector3(),{heights}=this.scenery.plan;
    plain.forEach((p,i)=>{const e=.6;v.set(sample(heights,p.x-e,p.z)-sample(heights,p.x+e,p.z),2*e,sample(heights,p.x,p.z-e)-sample(heights,p.x,p.z+e)).normalize();q.setFromAxisAngle(up,p.yaw);if(!upright)q.premultiply(lean.setFromUnitVectors(up,v));m.compose(v.set(p.x,p.y,p.z),q,new T.Vector3().setScalar(.01*p.size)).toArray(base,i*16);const c=color(p.tint);tint.set([c.r**2.2,c.g**2.2,c.b**2.2],i*3)});
    seen.instanceColor=new T.InstancedBufferAttribute(new Float32Array(n*3),3);cast.visible=false;cast.layers.set(FAR);
    this.scenery.fields.push({kind,list:plain,far:Math.min(this.scenery.reach.value,(ranges[kind]??95)*(this.small?.7:1)),tall,base,ink:tint,seen,cast,shy:new Uint8Array(n).fill(1)});
  }
  // A little further every frame, and the plain shapes go once nothing of them shows.
  ease(dt:number,near:{x:number;z:number}){
    if(this.shards?.visible){let left=false;for(const b of this.broken.value)if(b.w){if(Math.hypot(b.x-near.x,b.z-near.z)>150)b.w=0;else left=true}this.shards.visible=left}
    for(const s of this.stock)if(s.due&&s.swap<2)s.swap=Math.min(2,s.swap+dt*2);
    for(const c of this.coats){
      if(c.on.value>=1)continue;if((c.on.value=Math.min(1,c.on.value+dt*.8))<1)continue;
      const {scenery}=this;Object.assign(c.now,{transparent:false,blending:T.NoBlending});for(const o of scenery.chunks as T.Mesh[])if(o.material===c.was)o.material=c.now;if(scenery.earth===c.was)scenery.earth=c.now;if(scenery.paint===c.was)scenery.paint=c.now;c.over.removeFromParent();
    }
    if(this.arrive.value>=1&&this.settle.value<1)this.settle.value=Math.min(1,this.settle.value+dt/15);
  }
  dispose(){this.gone=true;this.skins.coat.value?.dispose();this.skins.relief.value?.dispose();this.earth?.dispose();this.front?.dispose()}
}
const pause=()=>new Promise(done=>setTimeout(done));
type Kind={shape:Shape;solids:T.BufferGeometry[];of:Set<number>};
// Shapes travel as differences between one corner and the next, low bytes first, which is what packs smallest.
async function unpack(data:ArrayBuffer){
  const all=new Uint8Array(data),long=new DataView(data).getUint32(0,true),head:Record<string,Shape>=JSON.parse(new TextDecoder().decode(all.subarray(4,4+long))),out=new Map<string,Kind>();let o=4+long;
  for(const [name,shape] of Object.entries(head)){
    const {n,cuts}=shape,place=new Uint16Array(n*4),turn=new Int8Array(n*4),lay=new Int16Array(n*2),paint=new Uint8Array(n*4),sway=new Uint8Array(n),of=new Set<number>();
    const wide=(to:Uint16Array|Int16Array,k:number,step:number)=>{let v=0;for(let i=0;i<n;i++){const z=all[o+i]|all[o+n+i]<<8;v=v+((z>>>1)^-(z&1))&65535;to[i*step+k]=v}o+=n*2},slim=(to:Uint8Array|Int8Array,k:number,step:number)=>{let v=0;for(let i=0;i<n;i++){const z=all[o+i];v=v+((z>>>1)^-(z&1))&255;to[i*step+k]=v}o+=n};
    for(let e=0;e<3;e++)wide(place,e,4);for(let e=0;e<2;e++)slim(turn,e,4);for(let e=0;e<2;e++)wide(lay,e,2);for(let e=0;e<4;e++)slim(paint,e,4);slim(sway,0,1);slim(turn,2,4);slim(turn,3,4);
    for(let i=0;i<n;i++)of.add(turn[i*4+2]);
    const total=cuts.reduce((s,c)=>s+c,0),index=new Uint16Array(total);let v=0;for(let i=0;i<total;i++){const z=all[o+i]|all[o+total+i]<<8;v=v+((z>>>1)^-(z&1))&65535;index[i]=v}o+=total*2;
    const parts:Record<string,T.BufferAttribute>={position:new T.BufferAttribute(place,4,true),facing:new T.BufferAttribute(turn,4),uv:new T.BufferAttribute(lay,2),paint:new T.BufferAttribute(paint,4,true),sway:new T.BufferAttribute(sway,1,true)},whole=new T.BufferAttribute(index,1);let from=0;
    const solids=cuts.map(c=>{const g=new T.BufferGeometry();for(const [k,a] of Object.entries(parts))g.setAttribute(k,a);g.setIndex(whole);g.setDrawRange(from,c);g.boundingSphere=new T.Sphere(new T.Vector3(.5,.5,.5),1);from+=c;return g});
    out.set(name,{shape,solids,of});if(out.size%4===3)await pause();
  }
  return out;
}
