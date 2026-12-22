import { finish } from "../cinema";
import { LAMPS } from "./daylight";

export const common=`
uniform float sun;uniform vec3 sunDir;uniform vec3 key;uniform vec3 skyTop;uniform vec3 skyLow;
uniform vec3 mist;uniform vec3 glow;uniform vec3 zenith;uniform float haze;
uniform float wet;uniform float snow;uniform float time;uniform sampler2D grain;
uniform sampler2DShadow nearMap;uniform sampler2DShadow farMap;uniform mat4 nearMat;uniform mat4 farMat;uniform vec4 casting;
uniform float direct;
${finish}
float hit(sampler2DShadow map,vec3 s,float r){
  #ifdef SOFT
    float d=r*.7;
    return .3*texture(map,s)+.175*(texture(map,s+vec3(d,r,0.))+texture(map,s+vec3(-r,d,0.))+texture(map,s+vec3(-d,-r,0.))+texture(map,s+vec3(r,-d,0.)));
  #else
    return texture(map,s);
  #endif
}
float shadowAt(vec3 p,vec3 n){
  if(casting.y<.5)return 1.;
  float far=1.,k=0.;
  vec3 f=(farMat*vec4(p+n*.24,1.)).xyz;
  vec2 e=abs(f.xy-.5);
  float edge=smoothstep(.5,.43,max(e.x,e.y));
  if(edge>0.)far=mix(1.,hit(farMap,vec3(f.xy,f.z-.0006),casting.w*1.1),edge);
  if(casting.x>.5){
    vec3 s=(nearMat*vec4(p+n*.045,1.)).xyz;
    e=abs(s.xy-.5);
    k=smoothstep(.5,.42,max(e.x,e.y));
    if(k>0.)far=mix(far,hit(nearMap,vec3(s.xy,s.z-.00016),casting.z*1.45),k);
  }
  return far;
}
vec3 skyColor(vec3 v){
  float h=clamp(v.y,0.,1.);
  vec3 c=mix(mist,zenith,1.-pow(1.-h,2.6));
  float s=max(dot(v,sunDir),0.);
  return c+glow*(pow(s,5.)*.24+pow(s,48.)*.5)*step(.02,sun);
}
vec3 fogged(vec3 c,vec3 world){
  vec3 v=world-cameraPosition;float d=length(v);
  float k=haze*(.55+.45*exp(-max(0.,world.y-2.)*.045));
  float f=clamp(1.-exp(-.0000115*d*d*k*k-.00042*d*k),0.,.985);
  float s=max(dot(v/d,sunDir),0.);
  return mix(c,mist+glow*(pow(s,6.)*.38)*step(.02,sun),f);
}
vec4 emit(vec3 c,float a){return vec4(direct>.5?finish(c):c,a);}
`;
export const vertex=`
attribute vec4 paint;
varying vec3 pigment;
varying vec3 spot;
varying float mark;
#ifdef DISTRICT
  uniform vec2 corner;
  varying vec2 streetUV;
#endif
#ifdef BONES
  attribute float joint;
  attribute float dye;
  uniform float ratio;
  #ifdef CROWD
    uniform highp sampler2D troupe;
    varying vec3 flash;
    vec4 cell(int i){return texelFetch(troupe,ivec2(i,gl_InstanceID),0);}
  #else
    uniform mat4 bones[32];
    uniform vec3 dyes[6];
  #endif
#endif
#ifdef SWAY
  #ifndef RAMP
    #define RAMP 60.
  #endif
  uniform float time;uniform float wind;uniform vec3 eye;uniform float reach;uniform vec2 leaf;
  varying vec3 puff;
#endif
void main(){
  vec3 ink=paint.rgb;
  mark=paint.a*255.;
  vec4 local=vec4(position,1.);
  #ifdef BONES
    #ifdef CROWD
      int b=int(joint+.1)*3;
      vec4 at=vec4(position*ratio,1.);
      local=vec4(dot(cell(b),at),dot(cell(b+1),at),dot(cell(b+2),at),1.);
      flash=cell(96).rgb;
    #else
      local=bones[int(joint+0.1)]*vec4(position*ratio,1.);
    #endif
    if(dye>.1){
      #ifdef CROWD
        vec3 replacement=cell(96+int(dye+.1)).rgb;
      #else
        vec3 replacement=dyes[int(dye+.1)];
      #endif
      float k=max(ink.r,max(ink.g,ink.b));
      ink=replacement*(.64+.47*k);
    }
  #endif
  #ifdef USE_INSTANCING
    #ifdef SWAY
      vec3 root=instanceMatrix[3].xyz;
      #ifdef GRASS
        puff=vec3(0.,1.,0.);
        float tall=position.y*.05;
      #else
        puff=normalize(position-vec3(0.,leaf.y,0.)+vec3(.001));
        float tall=max(0.,position.y*.01-.7);
      #endif
      // Foliage grows in at the edge of its range. Nothing pops.
      local.xyz*=1.-smoothstep(reach-RAMP,reach,distance(root.xz,eye.xz));
      float gust=sin(time*1.1+root.x*.07+root.z*.05)*.6+sin(time*2.7+root.x*.31+position.y*.004)*.3;
      local=instanceMatrix*local;
      local.xz+=vec2(.05,.028)*gust*wind*tall*leaf.x;
      local.y+=.018*sin(time*3.1+position.x*.03+root.z)*wind*step(.01,tall);
    #else
      local=instanceMatrix*local;
    #endif
  #endif
  vec4 world=modelMatrix*local;
  spot=world.xyz;
  #ifdef DISTRICT
    streetUV=(world.xz-corner)/128.;
  #endif
  // Paint is stored as display colour. Light works on linear values.
  pigment=pow(ink,vec3(2.2));
  #ifdef USE_INSTANCING_COLOR
    pigment*=instanceColor;
  #endif
  gl_Position=projectionMatrix*viewMatrix*world;
  #ifdef EARTH
    // Paint sits on tar and tar on turf at any distance.
    gl_Position.z-=gl_Position.w*3e-6*(mark<.5||mark>6.5&&mark<7.5?0.:mark<1.5?2.:mark<5.5?1.:mark<6.5?4.:3.);
  #endif
}
`;
export const depthFragment=`void main(){gl_FragColor=vec4(1.);}`;
export const fragment=`
varying vec3 pigment;
varying vec3 spot;
varying float mark;
${common}
uniform vec4 lamps[${LAMPS}];uniform vec3 lamp;uniform vec4 beam;uniform vec3 beamDir;
#ifdef RIG
  uniform float gloss;
  #ifdef CROWD
    varying vec3 flash;
  #else
    uniform vec3 flash;
  #endif
#endif
#ifdef DISTRICT
  uniform sampler2D groundShade;
  uniform sampler2D mirror;uniform mat4 mirrorMat;uniform float mirrorOn;
  varying vec2 streetUV;
#endif
#if defined(SWAY)||defined(PROP)
  varying vec3 puff;
  uniform vec4 subject;
#endif
#ifndef RIG
float dot2(vec2 p){return dot(p,p);}
float rnd(vec2 p){return fract(sin(dot(p,vec2(41.7,289.3)))*43758.5453);}
// A curtain wall: floors, mullions and offices drawn from where it stands.
vec3 offices(vec3 face,float night,inout vec3 pane){
  vec2 front=normalize(floor(face.xz*48.+.5)+vec2(1e-4));
  vec2 uv=vec2(dot(spot.xz,vec2(front.y,-front.x)),spot.y)/vec2(1.333,3.4);
  vec2 w=fwidth(uv),cell=floor(uv),f=abs(fract(uv)-.5);
  float blur=smoothstep(.3,.9,max(w.x,w.y));
  float frame=max(smoothstep(.46-w.x,.46+w.x,f.x)*.6,smoothstep(.36-w.y,.36+w.y,f.y));
  pane*=mix(1.-.5*frame,.82,blur);
  float side=floor(front.x*3.+front.y*7.+.5),r=rnd(cell+side),level=rnd(vec2(cell.y+side*13.,floor(uv.x/24.)));
  float on=step(r,mix(.17,.66,step(.84,level)))*smoothstep(.0,.35,night-.2*rnd(cell*1.3));
  vec3 tint=mix(vec3(1.,.5,.19),vec3(1.,.79,.5),rnd(cell*1.7+3.));
  float up=fract(uv.y);
  return mix(tint*on*(1.-frame)*(.3+.7*rnd(cell+9.))*(.6+.7*up),vec3(1.,.66,.35)*.13*smoothstep(.0,.35,night),blur);
}
// A shop behind the glass: one ray into a small box, no extra geometry.
// Theme 0 is retail, 1 an arcade, 2 a workshop and 3 a studio.
vec3 shopfront(vec3 n,vec3 v,float awake,float dist,float theme){
  float w=pow(pigment.b,.4545)*15.94,cells=max(1.,floor(w/3.1+.5)),cw=w/cells;
  vec2 p=vec2(pigment.r*w,pigment.g*2.5);
  vec3 d=vec3(dot(v,vec3(n.z,0.,-n.x)),v.y,max(.05,-dot(v,n)));
  float id=min(floor(p.x/cw),cells-1.),x0=id*cw,s=rnd(vec2(id+1.3,floor(w*16.+.5)));
  vec2 slope=max(abs(d.xy),.001)*(step(0.,d.xy)*2.-1.);
  vec3 t=vec3(((d.x>=0.?x0+cw:x0)-p.x)/slope.x,((d.y>=0.?2.66:-.45)-p.y)/slope.y,2.3/d.z);
  float k=min(t.x,min(t.y,t.z));
  vec3 h=vec3(p,0.)+d*k;
  vec3 tone=s<.33?vec3(.62,.29,.13):s<.66?vec3(.13,.36,.37):vec3(.5,.36,.13);
  if(theme>2.5)tone=mix(tone,vec3(.72,.6,.44),.6);else if(theme>1.5)tone=vec3(.24,.27,.31);else if(theme>.5)tone=vec3(.12,.05,.2);
  vec3 room=tone;
  float fine=1.-smoothstep(26.,60.,dist);
  if(k==t.z){
    vec2 q=vec2(h.x/.27,h.y/.58),c=floor(q),f=fract(q);
    float r=rnd(c+s*17.);
    vec3 item=.12+.75*pow(vec3(.5+.5*cos(6.28*(r+vec3(0.,.33,.67)))),vec3(1.4));
    float on=step(theme<.5?.24:theme<1.5?2.:theme<2.5?.5:.72,r)*step(abs(f.x-.5),.36)*step(.08,f.y)*step(f.y,.32+.5*fract(r*7.3))*step(0.,h.y)*step(h.y,2.3);
    room=mix(room,item,on*fine*.9);
    if(theme<.5||theme>1.5&&theme<2.5)room*=1.-.62*step(f.y,.08)*fine;
    if(theme>.5&&theme<1.5){
      room+=vec3(1.6,.2,.75)*step(abs(h.y-2.1),.035)+vec3(.1,.95,1.2)*step(abs(h.y-1.86),.025);
    }
  }else if(k==t.y)room=d.y>0.?vec3(1.,.86,.62)*(.5+1.7*step(abs(h.x-x0-cw*.5),cw*.3)*step(abs(h.z-1.2),.16)):vec3(.2,.1,.06)*(.8+.4*step(.5,fract(h.x*2.2)));
  else room*=.66;
  room*=1.18-.26*h.z;
  // Window dressing stands just behind the pane.
  vec2 m=p+d.xy*(.5/d.z)-vec2(x0+cw*.5,0.);
  float kind=fract(s*9.7),here=0.;vec3 prop=tone;
  if(theme>.5&&theme<1.5){
    vec2 q=vec2((fract(m.x/.86)-.5)*.86,m.y);
    float r=rnd(vec2(floor(m.x/.86),s*13.)),beat=.8+.2*sin(time*(2.+r*3.)+r*40.);
    vec3 neon=.5+.5*cos(6.28*(r+vec3(0.,.33,.67)));
    here=step(abs(q.x),.31)*step(q.y,1.72);
    prop=mix(vec3(.09,.09,.16),neon*.45,step(.23,abs(q.x)));
    prop=mix(prop,neon*2.1*beat*(.55+.45*step(.5,fract(q.y*13.+time*.7))),step(abs(q.x),.21)*step(abs(q.y-1.16),.17));
    prop=mix(prop,neon*2.4,step(abs(q.x),.29)*step(abs(q.y-1.62),.07));
  }else if(theme>1.5&&theme<2.5){
    vec2 q=vec2(m.x+cw*.22,m.y);
    float chest=step(abs(q.x),.52)*step(q.y,1.02)*step(.06,q.y);
    vec2 u=vec2(m.x-cw*.24,fract(m.y/.27)*.27-.135);
    float tyre=step(abs(u.x),.36-1.6*u.y*u.y)*step(m.y,1.08);
    here=max(chest,tyre);
    prop=chest>.5?vec3(.62,.07,.05)*(1.-.5*step(fract(q.y*5.2),.12)):vec3(.035,.04,.05)*(1.+2.*step(abs(u.y),.025));
  }else if(theme>2.5&&kind>.2){
    vec2 q=vec2((fract(m.x/1.25)-.5)*1.25,m.y);
    float r=rnd(vec2(floor(m.x/1.25),s*23.));
    float desk=step(abs(m.y-.7),.035)+step(abs(abs(q.x)-.55),.022)*step(m.y,.7);
    float bezel=step(abs(q.x),.34)*step(abs(q.y-1.1),.23)+step(abs(q.x),.035)*step(abs(q.y-.8),.1);
    float glass=step(abs(q.x),.31)*step(abs(q.y-1.1),.2);
    here=max(desk,bezel);prop=desk>.5?vec3(.5,.26,.12):vec3(.05,.06,.09);
    float code=step(abs(fract(q.y*17.)-.5),.24)*step(q.x,.24-.4*rnd(vec2(floor(q.y*17.),r*9.)))*step(-.26,q.x);
    prop=mix(prop,mix(vec3(.05,.16,.3),r<.5?vec3(.45,1.25,1.1):vec3(1.3,.85,.3),code),glass);
  }else if(kind<.36){
    for(int i=0;i<2;i++){
      vec2 q=m-vec2(i==0?-.62:.5,0.);
      float wide=.2+.05*step(q.y,.75)-.07*step(1.22,q.y);
      float body=step(abs(q.x),wide)*step(q.y,1.32)*step(.3,q.y)+step(dot2(q-vec2(0.,1.53)),.021)+step(abs(q.x),.025)*step(q.y,.35);
      if(body>.5){here=1.;prop=q.y>1.36?vec3(.75,.6,.45):i==0?vec3(.72,.1,.09):vec3(.86,.62,.16);}
    }
  }else if(kind<.7){
    vec2 q=vec2(abs(m.x)-cw*.27,m.y);
    float leaf=step(dot2((q-vec2(0.,.98))*vec2(1.,.82)),.115+.02*sin(atan(q.y-.98,q.x)*9.));
    float pot=step(abs(q.x),.17+.05*q.y)*step(q.y,.52);
    here=max(leaf,pot);prop=leaf>.5?vec3(.07,.27,.1):vec3(.72,.3,.14);
    vec2 u=vec2(abs(fract(m.x/.8)-.5)*.8,m.y);
    if(step(abs(u.x),.17-.4*(u.y-1.92))*step(1.92,u.y)*step(u.y,2.14)>.5){here=1.;prop=vec3(1.5,1.02,.45);}
  }else{
    float top=step(abs(m.y-.62),.05)*step(abs(m.x),cw*.4),leg=step(abs(abs(m.x)-cw*.35),.03)*step(m.y,.6);
    float r=rnd(vec2(floor(m.x/.34),s*31.));
    float ware=step(abs(fract(m.x/.34)-.5),.34)*step(.66,m.y)*step(m.y,.8+.42*r)*step(abs(m.x),cw*.38);
    here=max(max(top,leg),ware);prop=ware>.5?.14+.7*vec3(r,fract(r*5.1),fract(r*9.7)):vec3(.42,.2,.09);
  }
  room=mix(room,prop*(.85+.3*step(m.x,0.)),here*fine);
  return room*mix(vec3(.4,.43,.5),vec3(1.62,1.24,.82),.16+.84*awake);
}
#endif
void main(){
  vec3 away=spot-cameraPosition;
  float dist=length(away);
  vec3 v=away/dist;
  vec3 n=normalize(cross(dFdx(spot),dFdy(spot)));
  if(dot(n,v)>0.)n=-n;
  vec3 face=n;
  #ifdef PROP
    // A parasol never comes between the lens and the player.
    vec3 sight=subject.xyz-cameraPosition;
    float along=dot(away,sight)/dot(sight,sight);
    if(max(1.-smoothstep(1.4,2.8,dist),(1.-smoothstep(.7,1.5,length(away-sight*along)))*.9*step(along,.88)*step(0.,along))*subject.w>fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;
  #endif
  #ifdef SWAY
    #ifdef GRASS
      n=vec3(0.,1.,0.);
    #else
      // Leaves in front of the lens, or between it and the player, thin out.
      vec3 sight=subject.xyz-cameraPosition;
      float along=dot(away,sight)/dot(sight,sight);
      float veil=max(gl_FrontFacing?1.-smoothstep(2.2,4.4,dist):1.-smoothstep(7.,9.,dist),(1.-smoothstep(.8,2.1,length(away-sight*along)))*.86*step(along,.93)*step(0.,along));
      if(veil*subject.w>fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;
      n=normalize(mix(n,puff,.62));
    #endif
  #endif
  vec3 base=pigment;
  float night=1.-sun,contact=1.,spec=0.;
  vec3 extra=vec3(0.);
  bool street=false;
  #ifdef DISTRICT
    street=mark>.5&&mark<2.5;
    if(street){
      vec2 mask=texture2D(groundShade,streetUV).rg;
      contact=1.-mask.r*.72;
      vec4 g=texture2D(grain,spot.xz*.021),f=texture2D(grain,spot.zx*.173);
      float lawn=smoothstep(.0,.05,base.g-max(base.r,base.b)*1.04);
      float speckle=(f.g-.5)*(1.-smoothstep(18.,70.,dist));
      vec3 meadow=mix(base*vec3(.6,.74,.52),base*vec3(1.17,1.1,.8),smoothstep(.3,.72,g.r+speckle*.35));
      base=mix(base*(1.+(g.g-.5)*.22+speckle*.16),meadow*(1.+speckle*.42),lawn);
      extra+=base*lamp*mask.g*.92;
      if(mark>1.5){
        vec2 tile=spot.xz*.5;
        vec2 cell=floor(tile);
        base*=.95+.1*fract(sin(dot(cell,vec2(12.98,78.23)))*4375.5);
        vec2 seam=abs(fract(tile-.5)-.5),width=max(fwidth(tile)*.9,vec2(.012));
        vec2 edge=1.-smoothstep(vec2(0.),width,seam);
        base*=1.-.24*max(edge.x,edge.y)*(1.-smoothstep(16.,64.,dist));
      }
      if(snow>.01)base=mix(base,vec3(.74,.83,.94),smoothstep(.18,.62,g.r*.6+f.r*.4+snow*.55-.2)*snow);
      if(wet>.01){
        float pool=smoothstep(.47,.6,g.b*.55+g.r*.45)*(1.-lawn*.86);
        base*=mix(1.,.55-.1*pool,wet);
        spec=wet*mix(.3,1.,pool)*(1.-lawn*.8);
      }
    }else if(face.y>.7&&snow>.01)base=mix(base,vec3(.76,.85,.95),snow*.85);
  #else
    if(n.y>.45&&snow>.01)base=mix(base,vec3(.76,.85,.95),snow*.62*smoothstep(.45,.8,n.y));
  #endif
  #ifdef EARTH
    // Skins: 0 wild ground, 1 tar, 2 paving, 3 wave mosaic, 4 checks, 5 concrete, 6 line paint, 7 rock, 8 water.
    float shine=0.;
    vec2 hill=spot.xz-vec2(-268.,-92.);float apart=length(hill);
    if(mark<.5&&n.y<.985)n=normalize(mix(n,vec3(hill.x/apart*.4,1.,hill.y/apart*.4),smoothstep(.985,.93,n.y)*smoothstep(190.,170.,apart)));
    if(mark>6.5&&mark<7.5){
      vec4 g=texture2D(grain,vec2(spot.x+spot.z,spot.y*2.3)*.009),f=texture2D(grain,vec2(spot.x-spot.z*.7,spot.y*3.)*.05);
      float y=spot.y*.19+g.r*2.6+g.b*.7,band=fract(y),r=rnd(vec2(floor(y),3.));
      base=mix(base,mix(vec3(.72,.27,.17),mix(vec3(.93,.62,.36),vec3(.62,.2,.19),step(.72,r)),smoothstep(.2,.55,r)),.8);
      base*=(.86+.2*smoothstep(0.,.16,band)+.1*smoothstep(1.,.7,band))*(.9+.24*f.g);
      // Sugar Hill is lit as one round rock with crags in it, not as the triangles it is made of.
      vec3 crag=normalize(vec3(hill.x/apart,.5,hill.y/apart)+(vec3(f.r,f.g,g.b)-.5)*vec3(1.1,.7,1.1));
      n=normalize(mix(n,crag,smoothstep(.93,.74,n.y)*smoothstep(190.,170.,apart)));
      base=mix(base,vec3(.93,.72,.5),.3*smoothstep(.35,.9,n.y));
      // Grass climbs the foot of the rock in tongues, painted and lit like the lawn it grows out of, so no triangle shows.
      float turf=smoothstep(-.6,.6,max(4.2,4.4+16.*(g.r-.4)+6.*(f.r-.5))-spot.y)*smoothstep(190.,170.,apart);
      if(turf>.01){
        vec3 lawn=mix(vec3(.74,.8,.78),vec3(1.16,1.08,1.02),smoothstep(.3,.72,texture2D(grain,spot.xz*.021).r+(texture2D(grain,spot.zx*.173).g-.5)*.4));
        base=mix(base,vec3(.212,.368,.217)*lawn*(1.+(texture2D(grain,spot.xz*.71).g-.5)*.42*(1.-smoothstep(16.,85.,dist))),turf);
        n=normalize(mix(n,vec3(hill.x/apart*.4,1.,hill.y/apart*.4),turf));
      }
    }else if(face.y>.5){
      vec4 g=texture2D(grain,spot.xz*.021),f=texture2D(grain,spot.zx*.173),h=texture2D(grain,spot.xz*.71);
      float near=1.-smoothstep(16.,85.,dist),close=1.-smoothstep(5.,26.,dist);
      if(mark>7.5){
        vec2 w=vec2(sin(time*.9+spot.x*1.7+g.r*9.),cos(time*.8+spot.z*1.9+g.g*9.));
        float net=abs(sin(spot.x*2.3+w.y*1.1+time*.4)+sin(spot.z*2.7+w.x*1.1-time*.5));
        base*=.9+.55*smoothstep(.34,.0,net)*near;n=normalize(vec3(w.x*.05,1.,w.y*.05));shine=.62;
      }else if(mark>5.5){base*=.92+.1*f.r+(h.g-.5)*.12*close;shine=.03;}
      else if(mark>1.5){
        float size=mark>4.5?.25:.5;
        vec2 tile=spot.xz*size,cell=floor(tile),seam=abs(fract(tile-.5)-.5),width=max(fwidth(tile)*.9,vec2(.024*size)),edge=1.-smoothstep(vec2(0.),width,seam);
        if(mark>4.5)base*=.86+.2*g.g+.1*f.r+(h.g-.5)*.1*close;
        else if(mark>3.5)base*=mix(1.,.72,mod(cell.x+cell.y,2.))*(.95+.1*f.r);
        else if(mark>2.5){
          float k=sin(spot.z*.785)*.55+spot.x*.5,q=fract(k),aa=max(fwidth(k),.01);
          base=mix(base,vec3(.045,.23,.24),smoothstep(.0,aa,q)*smoothstep(.5+aa,.5,q)*(1.-smoothstep(120.,330.,dist)*.5));
        }else base*=.93+.13*fract(sin(dot(cell,vec2(12.98,78.23)))*4375.5);
        if(mark<2.5||mark>4.5)base*=1.-.2*max(edge.x,edge.y)*near;
      }else if(mark>.5){base*=.88+.26*g.r+(h.g-.5)*.3*close+(f.r-.5)*.14*near;shine=.05;}
      else{
        float lawn=smoothstep(.0,.04,base.g-max(base.r,base.b)*1.04);
        if(lawn>.5)base*=mix(vec3(.74,.8,.78),vec3(1.16,1.08,1.02),smoothstep(.3,.72,g.r+(f.g-.5)*.4))*(1.+(h.g-.5)*.42*near);
        else{
          float damp=1.-smoothstep(.1,.5,spot.y+(g.g-.5)*.3);
          vec2 q=spot.xz*mat2(.94,-.34,.34,.94);
          float ripple=sin(q.x*7.4+g.r*21.+f.r*5.);
          base*=.94+.2*(g.b-.5)+(h.r-.5)*.24*close+(f.g-.5)*.12*near;
          n=normalize(n+vec3(.94,0.,.34)*ripple*.09*near*(1.-damp)+vec3(f.r-.5,0.,f.b-.5)*.2*near);
          // Footprints, in pairs, wandering between the towels.
          vec2 c=floor(spot.xz/1.15),o=fract(spot.xz/1.15)-.5;float r=rnd(c),turn=r*6.28+g.a*3.;
          o=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*(o+vec2(fract(r*7.)-.5,fract(r*13.)-.5)*.3);o.x-=.09*(o.y>0.?1.:-1.);o.y=abs(o.y)-.17;
          float dent=smoothstep(.012,.004,dot(o*vec2(1.7,.8),o*vec2(1.7,.8)))*step(r,.62)*close*(1.-damp*.5);
          base*=1.-.2*dent;
          base*=mix(vec3(1.),vec3(.6,.57,.6),damp);shine=damp*.34;
        }
      }
    }
  #endif
  float ndl=dot(n,sunDir);
  // Two-tone cel light with a soft shoulder, never a hard black side.
  float form=smoothstep(-.03,.2,ndl)*(.66+.34*clamp(ndl*1.25,0.,1.));
  #ifdef SWAY
    form=mix(form,smoothstep(-.35,.65,ndl),.7);
  #endif
  float cover=form>.003?shadowAt(spot,face):0.;
  float lit=form*cover;
  vec3 ambient=mix(skyLow,skyTop,n.y*.5+.5)*contact;
  #ifdef SWAY
    #ifndef GRASS
      ambient*=.74+.36*clamp(puff.y+.35,0.,1.);
    #endif
    // Low sun glows through leaves from behind.
    extra+=base*key*pow(max(dot(v,sunDir),0.),3.)*.5*cover*step(2.5,spot.y);
  #endif
  vec3 c=base*(key*lit+ambient);
  #ifdef EARTH
    if(shine>.01)c=mix(c,skyColor(reflect(v,vec3(0.,1.,0.))),shine*(.12+pow(1.-max(0.,-v.y),4.)));
  #endif
  float glass=0.;
  #ifndef RIG
    glass=(1.-step(50.,mark))*step(9.5,mark);
    float lamplit=step(49.5,mark);
    if(mark>9.5&&!street){
      float a=mark/255.;
      if(mark>35.5&&mark<39.5){
        vec3 r=reflect(v,n);r.y=abs(r.y)*.9+.04;
        float fres=.1+.8*pow(1.-clamp(-dot(v,n),0.,1.),4.);
        float lights=smoothstep(.02,.3,night);
        c=mix(shopfront(face,v,lights,dist,mark-36.),skyColor(normalize(r)),fres*(.45+.55*sun));
        c+=key*pow(max(dot(reflect(v,n),sunDir),0.),380.)*cover*3.;
        base=vec3(0.);
      }else if(glass>.5||mark>84.&&mark<166.){
        vec3 r=reflect(v,n);
        r.y=abs(r.y)*.9+.06;
        float fres=.26+.74*pow(1.-clamp(-dot(v,n),0.,1.),4.);
        #ifdef RESORT
          fres*=.5;
        #endif
        vec3 pane=mix(base*.32*(ambient+key*lit*.5),skyColor(normalize(r)),fres*(.7+.3*sun));
        float glint=pow(max(dot(normalize(reflect(v,n)+(texture2D(grain,(spot.xy+spot.z)*.09).rgb-.5)*.09),sunDir),0.),420.)*cover;
        pane+=key*glint*3.6;
        if(mark>10.5&&mark<11.5)extra+=offices(face,night,pane)*.95;
        c=mix(pane,c*.6+pane*.4,lamplit*.55);
      }
      // Rooms light up one by one as evening settles.
      float awake=smoothstep(.0,.35,night-.12*fract(a*97.3));
      extra+=base*(glass>.5?a*.5:a*(mark>165.?2.5:1.75))*awake+base*step(200.,mark)*a*.35*(1.-awake);
    }
  #else
    if(gloss>.001){
      vec3 r=reflect(v,n);
      float fres=pow(1.-clamp(-dot(v,n),0.,1.),3.);
      c+=skyColor(normalize(vec3(r.x,abs(r.y),r.z)))*gloss*(.06+.5*fres)*(.3+.7*contact);
      c+=key*pow(max(dot(r,sunDir),0.),42.)*cover*gloss*1.8;
    }
    extra+=(mark/255.)*pigment*night*2.2;
    // A thin back light separates people from the street behind them.
    float rim=pow(1.-clamp(-dot(v,n),0.,1.),3.2);
    c+=(key*(.35+.65*cover)*smoothstep(-.5,.6,dot(v,sunDir)+.35)*.42+skyTop*.16)*rim*(base*.6+.25);
    c=mix(c,flash,flash.r>0.?.55:0.);
  #endif
  if(lamp.r>.01&&!street)for(int i=0;i<${LAMPS};i++){
    vec4 l=lamps[i];if(l.w<=0.)break;
    vec3 d=l.xyz-spot;float q=dot(d,d);
    if(q<196.){
      float fall=1.-q/196.;
      extra+=base*lamp*l.w*fall*fall*fall*(.3+.7*max(0.,dot(n,d*inversesqrt(q))))*1.15;
    }
  }
  if(beam.w>.01){
    vec3 d=spot-beam.xyz;float q=dot(d,d);
    if(q<2100.){
      float len=sqrt(q),cone=smoothstep(.76,.97,dot(d/len,beamDir));
      extra+=base*vec3(1.5,1.32,1.)*cone*beam.w*(1.-len/46.)*(1.-len/46.)*(.25+.75*max(0.,-dot(d/len,n)))*smoothstep(.4,3.,len);
    }
  }
  #ifdef USE_INSTANCING_COLOR
    extra+=max(vec3(0.),pigment-1.)*1.6;
  #endif
  #ifdef DISTRICT
    if(spec>.01){
      vec3 r=reflect(v,vec3(0.,1.,0.));
      vec3 image=skyColor(r);
      vec2 ripple=(texture2D(grain,spot.xz*.31+time*.13).rg-.5)*.035*wet;
      if(mirrorOn>.5){
        vec4 m=mirrorMat*vec4(spot,1.);
        vec2 uv=m.xy/m.w+ripple;
        image=(texture2D(mirror,uv).rgb*2.+texture2D(mirror,uv+vec2(0.,.016)).rgb+texture2D(mirror,uv-vec2(0.,.016)).rgb)*.25;
      }
      float fres=.1+.72*pow(1.-max(0.,-v.y),3.);
      c=mix(c,image,spec*fres);
    }
  #endif
  gl_FragColor=emit(fogged(c+extra,spot),1.);
}
`;
