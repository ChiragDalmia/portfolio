import * as T from "./engine";
import { kinds } from "../../../city/cars";
import { facade } from "./facade";
import { picture,sheet } from "./lettering";
import { common } from "./shading";

// Every vehicle on the road has one row of a shared table:
// 0-2 where it is, 3 paint and dirt, 4 trim and harm, 5 lamps (head, brake, left, right), 6 reverse, tail, seed and how far it thins out,
// 7 upholstery, 8-13 dents (place and depth), 14 speed, revs, dash light and wet, 15 half its size and how close the road is, then two for each joint: how it is turned and where it sits.
export const width=64,first=16,dents=6;
// Metal, and whether there is lacquer on top, for each kind in city/cars.ts.
const feel:Record<string,[metal:number,lacquer:number]>={paint:[.5,1],trim:[.35,1],gloss:[0,1],chrome:[1,0],alloy:[1,0],glass:[0,1],lens:[0,1],red:[0,1],head:[0,1],tail:[0,1],amber:[0,1],reverse:[0,1],dial:[0,1],disc:[1,0],wood:[0,1],flat:[0,1],screen:[0,1],mirror:[1,0],pane:[0,1]};
const makes=kinds.flatMap(k=>feel[k]??[0,0]).map(n=>n.toFixed(2)).join();
export const body=`
attribute vec4 place;attribute vec2 slope;attribute vec4 ink;attribute vec4 skin;attribute vec2 row;
uniform highp sampler2D fleet;
varying vec3 away;centroid varying vec3 bend;varying vec3 spot;centroid varying vec4 tone;centroid varying vec4 finishes;varying vec4 state;varying vec4 lit;varying float shown;
vec4 cell(int i){return texelFetch(fleet,ivec2(i,int(row.x+.5)),0);}
vec3 turned(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){
  int code=int(place.w+.5),kind=code/32,joint=code-kind*32;
  vec3 p=place.xyz*.00025,n=vec3(slope/2047.,0.);n.z=1.-abs(n.x)-abs(n.y);
  if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);
  spot=p;float round=0.;
  if(joint>0){vec4 q=cell(${first}+joint*2),t=cell(${first+1}+joint*2);if(kind==18)round=length(p.yz)/t.w;p=turned(q,p)+t.xyz;n=turned(q,n);if(kind!=18&&kind!=5)spot=p;}
  vec4 trim=cell(4),glow=cell(5),more=cell(6),ride=cell(14);float crush=0.;
  if(trim.w>.0&&(joint==0||kind!=18&&kind!=5&&kind!=19)){
    vec3 half0=cell(15).xyz;float tail=0.;
    // The metal goes in where it was hit, towards the middle, and folds on the way.
    for(int i=0;i<${dents};i++){
      vec4 d=cell(8+i);if(d.w<=0.)break;vec3 a=d.xyz/half0;bool end=abs(a.z)>=abs(a.x);
      // A hard knock from the front or the back buckles the lid, and tears one side of the bumper loose.
      if(end&&d.w>.14){float q=abs(p.z-d.z),near=smoothstep(1.15,.2,abs(p.x-d.x));p.y+=step(.42,n.y)*smoothstep(.62,.72,p.y)*smoothstep(1.7,1.3,p.y)*near*(d.w-.1)*.4*smoothstep(.22,.62,q)*smoothstep(1.35,.72,q);
        if(i==0&&d.w>.2){float side=clamp(.5+p.x*(more.z>.5?.55:-.55),0.,1.),low=1.-smoothstep(.5,.62,p.y);tail=low*side*side*smoothstep(.8,.15,q)*min(.2,d.w*.5);p.y-=tail;p.z+=sign(d.z)*tail*.55;}
      }
      float reach=.3+d.w*1.7,far=distance(p*vec3(1.,.8,1.),d.xyz*vec3(1.,.8,1.));if(far>reach)continue;
      float k=1.-far/reach;k*=k*(3.-2.*k);vec3 way=abs(a.y)>max(abs(a.x),abs(a.z))?vec3(0.,-1.,0.):abs(a.x)>abs(a.z)?vec3(-sign(a.x),0.,0.):vec3(0.,0.,-sign(a.z));
      float fold=.74+.26*sin(p.x*17.+p.y*29.+d.x*9.)*sin(p.z*21.-p.y*13.+d.y*40.)+.1*sin(p.x*43.-p.z*37.+p.y*31.);p+=way*d.w*k*fold+vec3(0.,-.18,0.)*d.w*k*abs(way.z);crush=max(crush,k*min(1.,d.w*7.));
    }
  }
  vec3 world=vec3(dot(cell(0),vec4(p,1.)),dot(cell(1),vec4(p,1.)),dot(cell(2),vec4(p,1.)));
  #ifndef CAST
    shown=row.y;
    away=world-cameraPosition;bend=vec3(dot(cell(0).xyz,n),dot(cell(1).xyz,n),dot(cell(2).xyz,n));
    vec4 coat=cell(3);vec3 c=pow(ink.rgb,vec3(2.2));c=kind==0?c*coat.rgb*(.55+.45*coat.rgb):kind==1?trim.rgb:kind==13?c*cell(7).rgb:c;
    if(crush>.3&&kind>8&&kind<13)c*=.18;tone=vec4(c,ink.a);finishes=vec4(skin.xyz,float(kind));state=vec4(crush,trim.w,more.zw);
    // What each lamp gives off. One that has been hit stays dark.
    float on=kind==9?glow.x:kind==10||kind==8?max(more.y*.8,glow.y*5.):kind==11?(p.x>0.?glow.z:glow.w):kind==12?more.x:0.;
    lit=vec4(crush>.3?0.:on,ride.xyz);
    if(kind==0||kind==1)finishes.y=coat.w;if(kind==18)finishes.y=round;
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
// The road under a car sees hardly any sky.
export const under={vertexShader:`uniform highp sampler2D fleet;attribute float row;varying vec2 at;varying vec2 wide;varying float dark;varying vec3 world;
vec4 cell(int i){return texelFetch(fleet,ivec2(i,int(row+.5)),0);}
void main(){vec4 s=cell(15);wide=s.xz-vec2(.08,0.);at=position.xz*(wide+.45);dark=s.w;vec4 p=vec4(at.x,.035,at.y,1.);world=vec3(dot(cell(0),p),dot(cell(1),p),dot(cell(2),p));gl_Position=s.w>.01?projectionMatrix*viewMatrix*vec4(world,1.):vec4(2.,2.,2.,1.);}`,
fragmentShader:`varying vec2 at;varying vec2 wide;varying float dark;varying vec3 world;
void main(){vec2 q=abs(at)-wide+.3;float d=length(max(q,0.))+min(max(q.x,q.y),0.);gl_FragColor=vec4(0.,0.,0.,dark*.78*smoothstep(.62,-.35,d)*smoothstep(90.,50.,distance(world,cameraPosition)));}`};
export const shade=`void main(){gl_FragColor=vec4(1.);}`;
export const look=`
centroid varying vec3 bend;varying vec3 spot;centroid varying vec4 tone;centroid varying vec4 finishes;varying vec4 state;varying vec4 lit;varying float shown;
uniform vec3 lamp;uniform samplerCube round;uniform float rounded;uniform sampler2D prints;
${common}
${facade}
const float makes[${kinds.length*2}]=float[](${makes});
float mesh(vec2 p){p=floor(p);return fract(p.x*.5+p.y*p.y*.75);}
// The street as it is right now, seen from beside the nearest car. Without that picture, the sky and the baked map.
float spread=0.;
vec3 seen(vec3 r,float rough){return rounded>.5?textureLod(round,r,max(spread,sqrt(rough)*6.2)).rgb:mirrored(r,max(rough,.05));}
float cell2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
// Glass that has been hit: straight lines out from a point, each as long as it likes, and pieces of ring between them.
float cracks(vec2 p){float a=atan(p.y,p.x),r=length(p),s=floor(a*3.2),o=0.;for(int i=0;i<3;i++){float k=float(i)-1.,c=(s+k+.5+.35*(cell2(vec2(s+k,3.))-.5))/3.2;o=max(o,smoothstep(.0045,.0015,abs(sin(a-c+.05*sin(floor(r*7.)*2.+c*7.)))*r)*step(r,.2+.9*cell2(vec2(s+k,5.)))*step(0.,cos(a-c)));}
  return max(o,smoothstep(.004,.001,abs(fract(r*7.+.3*cell2(vec2(s,7.)))-.5)/7.)*step(.35,cell2(vec2(s,floor(r*7.)))));}
void main(){
  float dist=length(away),night=1.-sun;int kind=int(finishes.w+.5);
  float grid=mesh(gl_FragCoord.xy*.5)*.25+mesh(gl_FragCoord.xy);
  // One degree of detail melts into the next, and a car in the way of the lens thins out.
  if(shown<.999&&(shown>=0.?grid>=shown:grid<1.+shown))discard;
  vec3 v=away/dist,at=away+cameraPosition,side=cross(dFdx(away),dFdy(away)),n=normalize(bend),face=dot(side,side)>0.?normalize(side):n; // A splinter thinner than a dot has no side, and one bad dot fills the whole picture.
  // Where the metal turns faster than the dots of the picture, what it mirrors is spread out instead of sparkling.
  vec3 tx=dFdx(n),ty=dFdy(n);float turn=min(.18,.5*(dot(tx,tx)+dot(ty,ty)));spread=clamp(6.8+.5*log2(turn+1e-9),0.,6.);
  // Which way it faces on the car itself, however the car is turned.
  vec3 m=cross(dFdx(spot),dFdy(spot));m=abs(m)/max(length(m),1e-9);
  if(dot(face,v)>0.)face=-face;if(dot(n,face)<0.)n=-n;
  float crush=state.x,rough=finishes.x,metal=makes[kind*2],coat=makes[kind*2+1],ao=tone.a*tone.a,alpha=1.;
  vec3 base=tone.rgb,extra=vec3(0.),low=skyLow;
  // A dent breaks the light along its folds.
  if(crush>.02&&kind!=18){vec3 g=texture2D(grain,spot.zy*1.9+spot.x).rgb+texture2D(grain,spot.xy*4.3).gbr-1.;n=normalize(mix(n,face,min(.75,crush*1.2))+g*crush*.4);}
  float close=1.-smoothstep(5.,16.,dist);
  if(kind<2){
    float dirt=finishes.y,dust=dirt*smoothstep(1.05,.15,spot.y)*(.35+.9*texture2D(grain,spot.zy*.7+spot.x*.3).r);
    // Scuffed paint goes pale, and only a deep scratch shows the steel.
    if(state.y>.0){float s=texture2D(grain,vec2(spot.z*.35+spot.x*.4,spot.y*9.)).g*.45+texture2D(grain,vec2(spot.z+spot.x,spot.y)*3.1).b*.55,k=smoothstep(.62,.68,s+crush*.17-.1+min(state.y,2.)*.015)*clamp(crush*9.+max(0.,state.y-.8)*.5,0.,1.);base=mix(base,mix(base*.6+.14,vec3(.42,.43,.45),smoothstep(.7,.78,s+crush*.12)),k);coat*=1.-k*.8;rough=mix(rough,.5,k);}
    base=mix(base,vec3(.17,.145,.115),dust);coat*=1.-dust;metal*=1.-dust;rough=mix(rough,.9,dust);
    // Flakes of metal in the paint, each at its own angle.
    if(kind==0&&close>0.){vec2 q=(m.y>.6?spot.xz:m.x>.6?spot.zy:spot.xy)*900.;vec3 f=vec3(cell2(floor(q)),cell2(floor(q)+7.),cell2(floor(q)+19.))-.5;n=n;extra+=base*key*close*(1.-dust)*pow(max(0.,dot(normalize(n+f*.55),normalize(sunDir-v))),240.)*6.*smoothstep(1.5,.2,length(fwidth(q))*.5);base*=1.+close*(f.x*.22)*smoothstep(2.,.3,length(fwidth(q))*.5);}
  }else if(kind==13||kind==14||kind==15||kind==3){
    vec2 q=m.y>.6?spot.xz:m.x>.6?spot.zy:spot.xy;float fine=(1.-smoothstep(1.2,4.5,dist))*(kind==15?1.4:kind==3?.3:.8);
    if(fine>0.){vec3 g=texture2D(grain,q*(kind==15?31.:23.)).rgb-.5,f=texture2D(grain,q.yx*3.1).rgb-.5;n=normalize(n+(g*.55+f*.12)*fine*.4);base*=1.+(g.x*.4+f.y*.12)*fine;}
  }else if(kind==18){
    // Grooves run round the tyre and cuts run across it.
    float r=length(spot.yz),a=atan(spot.y,spot.z),side=abs(dot(normalize(bend),normalize(away)));float k=1.-smoothstep(6.,22.,dist);
    if(abs(spot.x)<.13&&r>.0){float w=abs(fract(spot.x*24.+.5)-.5),c=abs(fract(a*17.+abs(spot.x)*9.)-.5),g=max(smoothstep(.12,.05,w),smoothstep(.09,.03,c)*step(.03,abs(spot.x)));base*=1.-.75*g*k*smoothstep(.955,.975,finishes.y);}
    base=mix(base,vec3(.13,.11,.085),.35*texture2D(grain,vec2(a*.7,r*2.)).r);
  }else if(kind==19){float r=length(spot.yz);base*=.8+.3*sin(r*900.)*close;}
  else if(kind==22){vec2 q=spot.xy*46.;q.x+=.5*floor(q.y);vec2 f=abs(fract(q)-.5);float hole=smoothstep(.34,.28,max(f.x,f.y));base*=mix(1.,.12,hole*close+.6*(1.-close));coat*=1.-hole*close;}
  else if(kind==21){float g=texture2D(grain,vec2(spot.x*1.2+spot.z*1.2,spot.y*14.)).r;base*=.6+.8*g;}
  else if(kind==16){
    vec2 q=finishes.yz;base=vec3(.012);float shape=texture2D(prints,vec2(q.x,.25+q.y*.25)).g;extra+=vec3(.85,.92,1.)*shape*(.35+1.4*lit.w);
    for(int i=0;i<2;i++){vec2 d=(q-vec2(i==0?.26:.74,.5))*vec2(2.8,1.);float a=mix(3.9,-.76,clamp(i==0?lit.z:lit.y,0.,1.));vec2 u=vec2(cos(a),sin(a));float on=dot(d,u);extra+=vec3(1.,.12,.04)*smoothstep(.016,.006,abs(d.x*u.y-d.y*u.x))*step(.04,on)*step(on,.36)*(.6+1.6*lit.w);}
    extra*=.55;
  }else if(kind==24){extra+=pow(texture2D(prints,vec2(finishes.y,.5+finishes.z*.5)).rgb,vec3(2.2))*(.45+.5*lit.w);base=vec3(.01);}
  else if(kind==17){
    // Six letters picked by the car's own number.
    vec2 q=finishes.yz;float x=(q.x-.09)/.82*6.,i=floor(x),pick=floor(fract(sin(state.z*91.7+i*37.3)*917.3)*8.)+(i>2.5?8.:0.);vec2 uv=vec2((mod(pick,8.)+clamp((x-i)*.86+.07,0.,1.))/8.,(1.-floor(pick/8.)+clamp((q.y-.14)/.62,0.,1.))*.125);
    float letter=i>=0.&&i<6.&&q.y>.14&&q.y<.76?texture2D(prints,uv).r:0.;base=mix(vec3(.72,.73,.7),vec3(.02,.05,.16),max(letter,step(.84,q.y)*step(q.y,.93)));if(!gl_FrontFacing)base=vec3(.05);extra+=base*night*lit.w*.1;
  }
  float open=ao;vec3 pool=vec3(0.);
  #ifdef CITY
    around(at,n,night,open,low,pool);
  #endif
  float nv=clamp(-dot(n,v),.02,1.),nl=clamp(dot(n,sunDir),0.,1.),cover=nl>0.?shadowAt(at,face):0.;
  vec3 r=reflect(v,n),h=normalize(sunDir-v),amb=mix(low*ao,skyTop*open+walls*(ao-open)*step(open,ao),n.y*.5+.5);
  // Under the sills the road is in the car's own shade.
  float sky=mix(.08,1.,smoothstep(.0,.8,ao))*mix(1.,mix(.3,1.,smoothstep(.1,1.2,spot.y)),smoothstep(.1,-.4,r.y));
  float fresnel=pow(1.-nv,5.);
  if(kind>5&&kind<9||kind==26){
    // A window that took the blow is gone, but for the splinters that stick in the frame.
    if(kind!=7&&kind!=8&&crush>.2){vec2 q=(m.x>.6?spot.zy:spot.xy)*7.;q=vec2(q.x+q.y*.6,q.y-q.x*.4);vec2 g=fract(q)-.5;if(crush>.24+.5*cell2(floor(q)+step(g.x,g.y)*31.))discard;}
    // Glass. The tint is what it takes away, the rest is what it gives back.
    float f=.075+.92*fresnel;if(!gl_FrontFacing&&kind!=26)f*=.45;
    vec3 c=seen(r,.0)*f*sky+key*cover*pow(max(dot(r,sunDir),0.),4000.)*9.*step(.0,dot(n,sunDir));
    alpha=kind==6?mix(.42,.7,fresnel):kind==7?.07+.2*fresnel:kind==8?.72:1.;alpha=max(alpha,f);
    vec3 own=kind==8?base*(key*nl*cover+amb)*.8+base*lit.x*1.6+vec3(lit.x*.35,0.,0.):base*(key*nl*cover*.25+amb*.5);
    if(crush>.04||state.y>.55&&kind==6&&spot.z>-.3){vec2 q=m.x>.6?spot.zy-vec2(state.z*.9-.45,1.02):(spot.xy-vec2(state.z*.9-.45,1.02))*vec2(1.,1.8);float k=max(cracks(q),state.y>1.2?cracks(q.yx*1.1+vec2(-.1,.42)):0.)*smoothstep(.0,.25,crush+state.y-.5);own=mix(own,vec3(.6)*(amb+key*nl*cover*.6),k*.8);alpha=max(alpha,k*.8);}
    c+=own*alpha;
    #ifndef GLASS
      gl_FragColor=emit(fogged(c,at),1.);return;
    #else
      float air=exp(-dist*.0025);gl_FragColor=vec4(emit(c,1.).rgb*air,alpha*air);return;
    #endif
  }
  float a2=min(1.,max(.0012,rough*rough*rough*rough)+turn),nh=clamp(dot(n,h),0.,1.),lh=clamp(dot(sunDir,h),.05,1.),q=nh*nh*(a2-1.)+1.;
  vec3 f0=mix(vec3(.04),base,metal);
  vec4 e4=rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);vec2 e=vec2(-1.04,1.04)*(min(e4.x*e4.x,exp2(-9.28*nv))*e4.x+e4.y)+e4.zw;
  // A low sun lights up an edge, not half the car.
  float hot=a2/(q*q*max(.1,lh*lh)*(rough*4.+2.));vec3 c=base*(1.-metal*(kind<2?.72:.9))*(key*nl*cover+amb)+key*nl*cover*f0*hot/(1.+hot*(kind<2?.45:.06));
  c+=seen(r,rough)*(f0*e.x+e.y*.5)*sky*mix(1.,.4,step(12.5,float(kind))*step(float(kind),15.5));
  if(coat>0.){float f=(.04+.96*fresnel)*coat;c*=1.-f;hot=pow(max(dot(r,sunDir),0.),.5/(.0003+turn))*.021/(.0003+turn);hot/=1.+hot*.09;c+=seen(r,.0)*f*sky+key*cover*nl*coat*.6*hot;}
  extra+=pool*base*(1.-metal*.5)*.7+pool*.02*coat;
  if(night>.02)extra+=night*(base*vec3(.05,.052,.07)*ao+(base+.03)*vec3(.1,.15,.26)*fresnel*open);
  if(kind>8&&kind<13){vec3 hue=kind==9?vec3(1.,.96,.9):kind==10?vec3(1.,.028,.012):kind==11?vec3(1.,.34,.02):vec3(1.,.97,.92);extra+=hue*lit.x;}
  // The dials light the cabin a little.
  if(night>.02&&kind>12&&kind<16)extra+=base*vec3(.5,.62,.8)*lit.w*night*.16*(1.-ao*.5);
  extra+=(base+.04)*beams(at,n);
  gl_FragColor=emit(max(fogged(c+extra,at),0.),1.);
}`;
// Letters for the number plates, the faces of the dials and what is on the screen in the dash. All of it made up.
let prints:T.Texture|undefined;
export function printed(){
  if(prints)return prints;const c=sheet(512,512),g=c.getContext("2d")!,cx=g;g.fillStyle="#000";g.fillRect(0,0,512,512);g.textAlign="center";g.textBaseline="middle";
  g.fillStyle="#f00";g.font="700 66px 'Arial Narrow',Arial,sans-serif";
  // From the bottom up: two rows of letters, the dials, the screen.
  [..."BKLMRTVX","0123456789".slice(1,9)].join("").split("").forEach((l,i)=>{g.save();g.translate(32+i%8*64,512-(i<8?96:32));g.scale(1,.94);g.fillText(l,0,4);g.restore()});
  const dial=(x:number,marks:string[])=>{const y=320,n=marks.length-1;for(let i=0;i<=n*4;i++){const a=-3.9+i/(n*4)*4.66,big=i%4===0,u=Math.cos(a),v=Math.sin(a);cx.strokeStyle="#0f0";cx.lineWidth=big?3:1.4;cx.beginPath();cx.moveTo(x+u*50,y+v*50);cx.lineTo(x+u*(big?41:45),y+v*(big?41:45));cx.stroke();if(big){cx.fillStyle="#0f0";cx.font="600 11px Arial,sans-serif";cx.fillText(marks[i/4],x+u*31,y+v*31)}}};
  dial(133,["0","1","2","3","4","5","6","7","8"]);dial(379,["0","40","80","120","160","200","240","280"]);g.fillStyle="#0f0";g.font="600 13px Arial,sans-serif";g.fillText("D",256,300);g.font="500 9px Arial,sans-serif";g.fillText("21°",256,330);
  const s=g.createLinearGradient(0,0,0,256);s.addColorStop(0,"#14202c");s.addColorStop(1,"#0b1117");g.fillStyle=s;g.fillRect(0,0,512,256);g.strokeStyle="#2f4a5e";g.lineWidth=5;
  for(let i=0;i<7;i++){g.beginPath();g.moveTo(0,20+i*42);g.lineTo(330,i*42-40);g.stroke();g.beginPath();g.moveTo(20+i*52,0);g.lineTo(i*52+70,256);g.stroke()}
  g.strokeStyle="#3fb6ff";g.lineWidth=9;g.beginPath();g.moveTo(128,256);g.lineTo(108,150);g.lineTo(250,118);g.lineTo(228,0);g.stroke();g.fillStyle="#fff";g.beginPath();g.arc(112,170,11,0,7);g.fill();
  g.fillStyle="#0f151b";g.fillRect(330,0,182,256);g.fillStyle="#e8eef2";g.textAlign="left";g.font="600 34px Arial,sans-serif";g.fillText("Harbour",350,52);g.font="500 24px Arial,sans-serif";g.fillStyle="#8fa3b0";g.fillText("1.4 km",350,92);g.fillText("92.6 FM",350,200);g.fillStyle="#3fb6ff";g.fillRect(350,222,120,6);
  return prints=picture(c);
}
