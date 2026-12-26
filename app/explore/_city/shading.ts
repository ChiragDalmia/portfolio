import { finish } from "../cinema";
import { LAMPS } from "./daylight";

// Light shared by everything outdoors: sun, sky, shadows, air and one physically based surface.
export const common=`
uniform float sun;uniform vec3 sunDir;uniform vec3 key;uniform vec3 skyTop;uniform vec3 skyLow;
uniform vec3 mist;uniform vec3 glow;uniform vec3 zenith;uniform float haze;
uniform float wet;uniform vec4 murk;uniform float time;uniform sampler2D grain;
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
  float near=1.,far=1.,k=0.;
  if(casting.x>.5){
    vec3 s=(nearMat*vec4(p+n*.045,1.)).xyz;
    vec2 e=abs(s.xy-.5);
    k=smoothstep(.5,.42,max(e.x,e.y));
    if(k>0.)near=hit(nearMap,vec3(s.xy,s.z-.00016),casting.z*1.45);
  }
  // The wide map is only read where the sharp one runs out.
  if(k<1.){
    vec3 s=(farMat*vec4(p+n*.24,1.)).xyz;
    vec2 e=abs(s.xy-.5);
    float edge=smoothstep(.5,.43,max(e.x,e.y));
    if(edge>0.)far=mix(1.,hit(farMap,vec3(s.xy,s.z-.0006),casting.w*1.1),edge);
  }
  return mix(far,near,k);
}
vec3 skyColor(vec3 v){
  float h=clamp(v.y,0.,1.);
  vec3 c=mix(mist,zenith,1.-pow(1.-h,3.2));
  float s=max(dot(v,sunDir),0.);
  return c+glow*(pow(s,5.)*.2+pow(s,48.)*.5)*step(.02,sun);
}
// Air takes the blue out of a view first and hands back the light of the sky.
vec3 fogged(vec3 c,vec3 world){
  vec3 v=world-cameraPosition;float d=length(v);
  float k=haze*(.5+.5*exp(-max(0.,world.y-2.)*.03));
  vec3 f=1.-exp(-(.0000115*d*d*k*k+.0005*d*k)*vec3(.72,.95,1.3));
  float s=max(dot(v/d,sunDir),0.);
  c=mix(c,mist+glow*(pow(s,6.)*.38)*step(.02,sun),min(f,.985));
  // Fog lies low, deepest over water and round one place that wants hiding, and drifts in banks.
  if(murk.z>0.){
    float a=max(0.,cameraPosition.y)*.19,b=max(0.,world.y)*.19,e=b-a,thin=abs(e)<.01?exp(-a):(exp(-a)-exp(-b))/e;vec2 o=world.xz-murk.xy;float sea=smoothstep(40.,150.,mix(cameraPosition.x,world.x,.6));
    c=mix(c,mist*1.15,(1.-exp(-murk.z*d*thin*(.4+1.2*texture2D(grain,world.xz*.0071+time*vec2(.0011,.0007)).r)*(.022+.05*sea+.06*exp(-dot(o,o)*.00016))))*.96);
  }
  return c;
}
vec4 emit(vec3 c,float a){return vec4(direct>.5?finish(c):c,a);}
#ifdef CITY
  #ifdef SOFT
    #define STEPS 10
    #define STRIDE 1.5
  #else
    #define STEPS 5
    #define STRIDE 2.3
  #endif
  // People and cars are small and many, so only the near ones look up what is around them.
  #ifdef BONES
    #define FAR2 1600.
  #else
    #define FAR2 1e6
  #endif
  uniform sampler2D groundMap;uniform vec4 field;varying vec3 away;
#endif
// What a surface sees when it looks along r.
vec3 mirrored(vec3 r,float rough){
  vec3 c=mix(skyLow*.6,skyColor(vec3(r.x,abs(r.y),r.z)),smoothstep(-.3,.12,r.y));
  if(rough<.2&&r.y>0.)c=mix(c,mist,smoothstep(.48,.7,texture2D(grain,r.xz/(r.y+.3)*.1+time*.0004).r)*.6*smoothstep(0.,.25,r.y));
  #ifdef CITY
    // Follow the ray over the baked map of the city until it runs into something.
    if(field.w>0.&&rough<.3&&r.y<.94&&dot(away,away)<FAR2){
      vec3 p=away+cameraPosition;float t=2.4;
      #ifdef BONES
      // On paint and glass the town is a soft shape, never a picture: heights are blurred, every step adds a little, and a ray on its way up meets walls and undersides instead of the colour of a roof.
      float most=field.w*.55,left=most;vec3 seen=vec3(0.);
      #endif
      for(int i=0;i<STEPS;i++){
        vec3 q=p+r*t;vec4 g=textureLod(groundMap,(q.xz-field.xy)*field.z,
          #ifdef BONES
          3.);
          #else
          rough*5.);
          #endif
        #ifdef BONES
        float hit=left*smoothstep(0.,2.6,abs(g.a)-q.y);
        if(hit>0.){float lift=max(smoothstep(0.,8.,q.y),smoothstep(0.,.1,r.y));seen+=hit*mix(g.rgb*g.rgb*(key*max(0.,sunDir.y)*.8+skyTop),vec3(.36,.34,.32)*(key*.2+skyTop*.6)+wet*(1.-sun)*vec3(.07,.05,.03),lift);left-=hit;if(left<.03)break;}
        #else
        if(q.y<abs(g.a)){float lift=smoothstep(0.,8.,q.y);c=mix(c,mix(g.rgb*g.rgb*(key*max(0.,sunDir.y)*.8+skyTop),vec3(.36,.34,.32)*(key*.2+skyTop*.6)+wet*(1.-sun)*vec3(.07,.05,.03),lift),field.w*(1.-.35*smoothstep(40.,160.,t)));break;}
        #endif
        t*=STRIDE;
      }
      #ifdef BONES
      c=c*(1.-most+left)+seen;
      #endif
    }
  #endif
  return c;
}
// Light that comes off the walls around a place, where they hide the sky.
vec3 walls=vec3(0.);
// Diffuse and microfacet light from the sun, then the sky and its reflection. "low" is what the ground gives back.
vec3 surface(vec3 base,float rough,float metal,vec3 n,vec3 v,float cover,float open,vec3 low){
  float nv=max(.03,-dot(n,v)),nl=clamp(dot(n,sunDir),0.,1.)*cover,a=max(.0016,rough*rough*rough*rough);
  vec3 h=normalize(sunDir-v),f=mix(vec3(.04),base,metal),amb=mix(low,skyTop*open+walls*(1.-open),n.y*.5+.5);
  float nh=clamp(dot(n,h),0.,1.),lh=clamp(dot(sunDir,h),0.,1.),q=nh*nh*(a-1.)+1.;
  vec4 r=rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);
  vec2 e=vec2(-1.04,1.04)*(min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y)+r.zw;
  vec3 c=base*(1.-metal)*(key*nl+amb)+key*nl*f*min(60.,a/(q*q*max(.1,lh*lh)*(rough*4.+2.)));
  if(rough<.62)amb=mix(mirrored(reflect(v,n),rough)*(.35+.65*open),amb,smoothstep(.0,.62,rough));
  return c+amb*(f*e.x+e.y);
}
`;
export const vertex=`
attribute vec4 paint;attribute vec4 facing;
varying vec3 pigment;
// From the lens to here. Slopes taken from it stay exact however far the city runs.
varying vec3 away;
varying vec3 bend;
varying float mark;
varying vec2 rim;
// The same at every corner of a face. Marking them "flat" would make Windows rebuild every triangle.
varying float kind;
varying vec4 make;
varying vec2 touch;
// Texture, repeats a metre, roughness, metal. Then how deep its relief is and how much it stains.
const vec4 makes[23]=vec4[](vec4(0.,.34,.88,0.),vec4(1.,.5,.44,0.),vec4(1.,.5,.4,.45),vec4(2.,.5,.6,0.),vec4(3.,.3,.86,0.),vec4(4.,.5,.72,0.),vec4(5.,.5,.46,.3),
  vec4(6.,1.6,.92,0.),vec4(9.,.6,.6,0.),vec4(12.,.8,.95,0.),vec4(11.,.2,.9,0.),vec4(1.,1.,.78,0.),vec4(1.,.6,.2,1.),vec4(13.,.5,.86,0.),vec4(1.,.2,.06,0.),vec4(1.,.2,.05,0.),
  vec4(1.,.5,.4,0.),vec4(1.,.5,.4,0.),vec4(10.,.6,.96,0.),vec4(1.,1.,.34,.15),vec4(1.,1.,.5,0.),vec4(1.,1.,.42,0.),vec4(1.,1.,.62,0.));
const vec2 touches[14]=vec2[](vec2(.55,.6),vec2(.2,.3),vec2(.2,.3),vec2(.8,1.),vec2(.8,.8),vec2(1.5,1.),vec2(1.4,.6),vec2(.5,.4),vec2(.3,.5),vec2(1.3,1.),vec2(1.6,1.),vec2(.2,.2),vec2(.1,.1),vec2(1.2,1.));
#ifdef BONES
  attribute float joint;
  attribute float dye;
  uniform float ratio;
  uniform highp sampler2D troupe;
  vec4 cell(int i){return texelFetch(troupe,ivec2(i,gl_InstanceID),0);}
#endif
#ifdef SWAY
  #ifndef RAMP
    #define RAMP 60.
  #endif
  uniform float time;uniform float wind;uniform vec3 eye;uniform float reach;uniform vec2 leaf;
#endif
void main(){
  vec3 ink=paint.rgb;
  mark=paint.a*255.;
  float code=floor(facing.w*127.+.5);
  kind=min(22.,floor(code*.2));code-=kind*5.;
  rim=code<.5||kind>21.5?vec2(-9.):vec2(code>1.5&&code<3.5?1.:0.,code>2.5?1.:0.);
  #ifdef SWAY
    if(kind>7.5&&kind<8.5){if(rim.x>-1.)rim.y=paint.a;mark=0.;}
  #endif
  make=makes[int(kind)];touch=touches[min(int(kind),13)];
  bend=facing.xyz;
  vec4 local=vec4(position,1.);
  #ifdef BONES
    // The bone, and over 32 how many 64ths of the way to the next one, which turns about the same point. What lies between keeps most of its distance from that point: less and the arm is pinched, more and its skin crosses itself.
    int b=int(joint+.1),far=b/32;b=(b-far*32)*3;
    vec4 at=vec4(position*ratio,1.),p=cell(b),q=cell(b+1),r=cell(b+2);
    float span=0.;vec3 hub=vec3(p.w,q.w,r.w);
    if(far>0){float k=float(far)/64.;span=length(p.xyz)*length(at.xyz);p=mix(p,cell(b+3),k);q=mix(q,cell(b+4),k);r=mix(r,cell(b+5),k);}
    local=vec4(dot(p,at),dot(q,at),dot(r,at),1.);
    if(far>0)local.xyz=hub+(local.xyz-hub)*pow(span/max(1e-5,length(local.xyz-hub)),.6);
    bend=vec3(dot(p.xyz,bend),dot(q.xyz,bend),dot(r.xyz,bend));
    if(dye>.1)ink*=cell(96+int(dye+.1)).rgb;
  #endif
  #ifdef USE_INSTANCING
    #ifdef SWAY
      vec3 root=instanceMatrix[3].xyz;
      #ifdef GRASS
        float tall=position.y*.05;
      #else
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
    bend=mat3(instanceMatrix)*bend;
  #endif
  vec4 world=modelMatrix*local;
  bend=mat3(modelMatrix)*bend;bend/=max(1e-6,length(bend));
  away=world.xyz-cameraPosition;
  // Paint is stored as display colour and light works on linear values. No real paint is as pure as a swatch.
  pigment=pow(ink,vec3(2.2));
  #ifdef USE_INSTANCING_COLOR
    pigment*=instanceColor;
  #endif
  if(kind>15.5&&kind<17.5)pigment=ink;
  else if(mark<49.5)pigment=mix(vec3(dot(pigment,vec3(.25,.65,.1))),pigment,.7)*.86;
  gl_Position=projectionMatrix*viewMatrix*world;
  #ifdef EARTH
    // Paint sits on tar and tar on turf at any distance.
    gl_Position.z-=gl_Position.w*3e-6*(mark<.5||mark>6.5&&mark<7.5?0.:mark<1.5?2.:mark<5.5?1.:mark<6.5?4.:3.);
  #endif
}
`;
// Leaves and fronds are cut from cards. "rim" runs across and along each one.
export const cut=`
float cutout(vec2 q,sampler2D map,float palm){
  float a=texture2D(map,q).r;
  if(palm>.5){
    float x=abs(q.x-.5)*2.,rib=fract(q.y*26.-x*3.4),w=fwidth(q.y)*26.;
    float edge=x-.95*pow(max(0.,1.-q.y),.45)*smoothstep(-.02,.2,q.y);
    a=min(smoothstep(fwidth(edge),0.,edge),mix(smoothstep(.0,.2,rib)*smoothstep(1.,.72,rib)*1.5,.75,smoothstep(.4,1.2,w))+step(x,.05));
  }
  return a;
}`;
export const depthFragment=`
#if defined(SWAY)&&defined(CITY)
  varying vec2 rim;uniform sampler2D sprig;uniform vec2 leaf;
  ${cut}
#endif
void main(){
  #if defined(SWAY)&&defined(CITY)
    if(rim.x>-1.&&cutout(rim,sprig,step(.7,leaf.x))<.5)discard;
  #endif
  gl_FragColor=vec4(1.);
}`;
// A screen of holes, for whatever thins out in front of the lens.
const holes="fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))";
export const shader=(city="")=>`
varying vec3 pigment;
#ifndef CITY
  varying vec3 away;
#endif
varying vec3 bend;
varying float mark;
varying vec2 rim;
// The same at every corner of a face. Marking them "flat" would make Windows rebuild every triangle.
varying float kind;
varying vec4 make;
varying vec2 touch;
${common}
uniform vec4 lamps[${LAMPS}];uniform vec3 lamp;uniform vec4 beam;uniform vec3 beamDir;
#if defined(SWAY)||defined(PROP)
  uniform vec4 subject;
#endif
#if defined(SWAY)&&defined(CITY)
  #define CARDS
  uniform sampler2D sprig;uniform vec2 leaf;uniform float blend;
  ${cut}
#endif
${city}
void main(){
  float dist=length(away),night=1.-sun,open=1.,alpha=1.;
  vec3 v=away/dist,spot=away+cameraPosition,dx=dFdx(away),dy=dFdy(away),face=normalize(cross(dx,dy)),low=skyLow,extra=vec3(0.);
  #if defined(SWAY)||defined(PROP)
    vec3 sight=subject.xyz-cameraPosition;
    float along=dot(away,sight)/dot(sight,sight),off=length(away-sight*along);
  #endif
  #ifdef PROP
    // A parasol never comes between the lens and the player.
    if(max(1.-smoothstep(1.4,2.8,dist),(1.-smoothstep(.7,1.5,off))*.9*step(along,.88)*step(0.,along))*subject.w>${holes})discard;
  #endif
  #if defined(SWAY)&&!defined(GRASS)
    // Leaves in front of the lens, or between it and the player, thin out.
    if(max(1.-smoothstep(2.2,4.4,dist),(1.-smoothstep(.8,2.1,off))*.86*step(along,.93)*step(0.,along))*subject.w>${holes})discard;
    #ifdef CARDS
      if(rim.x>-1.){
        float a=cutout(rim,sprig,step(.7,leaf.x));
        alpha=clamp((a-.5)/max(fwidth(a),.001)+.5,0.,1.);
        if(alpha<blend)discard;
      }
    #endif
    // The sun never reaches the middle of a crown.
    open=.45+.55*smoothstep(-.5,.7,bend.y);
  #endif
  if(dot(face,v)>0.)face=-face;
  vec3 n=dot(bend,bend)<.2?face:normalize(bend);
  #if !defined(SWAY)&&!defined(BLADE)
    float square=dot(n,face);if(square<0.)n=-n;
    #ifdef BONES
      // Where a joint bends cloth out of its own smooth shading, the cloth itself says which way it faces. Nothing flips from light to dark at an edge.
      n=normalize(mix(face,n,smoothstep(0.,.5,abs(square))));
    #endif
  #endif
  vec3 base=pigment;
  #ifdef CARDS
    if(rim.x>-1.)base*=leaf.x>.7?.75+.4*rim.y:.55+.9*texture2D(sprig,rim).g;
  #endif
  float rough=make.z,metal=make.w;
  #ifdef COAT
    metal=.15;rough=.34;base*=.4+.6*base;
  #endif
  #ifdef RIG
    if(kind>18.5&&kind<19.5)base*=.4+.6*base;
    if(kind>13.5&&kind<14.5)base*=.08;
  #endif
  #ifdef CITY
    around(spot,n,night,open,low,extra);
    extra*=base;
  #endif
  #ifdef DRESSED
    dress(spot,v,face,dist,dx,dy,night,n,base,rough,metal,extra);
  #endif
  float nl=dot(n,sunDir),cover=nl>0.?shadowAt(spot,face):0.;
  #ifdef SWAY
    // Thin leaves let the sun through from behind.
    if(kind>7.5&&kind<8.5){cover=shadowAt(spot,sunDir);extra+=base*vec3(1.1,1.25,.5)*key*(max(0.,-nl)*.5+pow(max(dot(v,sunDir),0.),3.)*.5)*cover;}
  #endif
  vec3 c=surface(base,rough,metal,n,v,cover,open,low);
  #if defined(RIG)||defined(COAT)
    // Lacquer over paint, and the light that creeps round an edge of skin or cloth.
    #ifndef COAT
      if(kind>18.5&&kind<19.5||kind>13.5&&kind<14.5)
    #endif
    {
      vec3 r=reflect(v,n);
      float f=.04+.96*pow(1.-clamp(-dot(v,n),0.,1.),5.);
      c+=mirrored(r,.05)*f*(.3+.7*open)+key*cover*min(24.,pow(max(dot(r,sunDir),0.),900.)*20.);
    }
    extra+=mark/255.*pigment*night*2.6;
    if(kind>19.5&&kind<20.5)extra+=base*vec3(.5,.19,.1)*key*smoothstep(-.6,.08,nl)*smoothstep(.5,-.05,nl)*.24;
  #else
    if(mark>49.5&&(kind<15.5||kind>17.5)){
      // Lights come on one by one as evening settles.
      float a=mark/255.,awake=smoothstep(.0,.35,night-.12*fract(a*97.3));
      extra+=pigment*(a*(mark>165.?3.:1.75)*awake+step(200.,mark)*a*.35*(1.-awake));
    }
  #endif
  #ifdef BONES
    // With the sun behind somebody, the pale ground in front of them gives a little back to the face.
    if(kind>19.5||kind>10.5&&kind<11.5)extra+=base*key*(1.-cover*smoothstep(0.,.4,nl))*max(0.,dot(v,sunDir))*max(0.,-dot(n,v))*.16;
    // People keep a little of the night sky on the side you see, and a cool edge from above, so a face never sinks into the dark. Behind the glass of a car (see the veil in troupe.ts) the dials warm them from below, and the street puts a cold line down one side.
    if(night>.02&&(kind>19.5||kind>6.5&&kind<7.5||kind>10.5&&kind<11.5)){
      float facing=max(0.,-dot(n,v)),edge=1.-facing;
      if(veil<-1.5)extra+=night*(base*(vec3(.62,.6,.62)*(.45+.55*facing)+vec3(1.9,1.15,.6)*(kind>19.5?1.:.4)*smoothstep(.55,-.75,n.y))+(base*.6+.05)*vec3(.55,.85,1.35)*edge*(.3+edge)*max(0.,dot(n,normalize(vec3(-v.z,.35,v.x)))));
      else extra+=night*(base*vec3(.22,.235,.29)*(kind>19.5&&kind<20.5?1.65:1.)*(.45+.55*facing)*(.75+.25*n.y)+(base*.5+.05)*vec3(.3,.4,.62)*edge*edge*edge*(.55+.45*n.y));
    }else if(night>.02&&(kind<13.5||kind>14.5||n.y<-.5)){
      // A car keeps its colour at night, with the sky along its edges and the street under it.
      float edge=1.-max(0.,-dot(n,v));
      extra+=night*(base*vec3(.12,.12,.15)+(base+.03)*vec3(.42,.6,1.)*edge*edge*edge*min(1.,1.+n.y)+vec3(.12,.072,.038)*max(0.,-n.y)*(kind>13.5&&kind<14.5?.4:1.));
    }
  #endif
  #ifndef CITY
    if(lamp.r>.01)for(int i=0;i<${LAMPS};i++){
      vec4 l=lamps[i];if(l.w<=0.)break;
      vec3 d=l.xyz-spot;float q=dot(d,d);
      if(q<196.){float fall=1.-q/196.;extra+=base*lamp*l.w*fall*fall*fall*(.3+.7*max(0.,dot(n,d*inversesqrt(q))));}
    }
  #endif
  if(beam.w>.01){
    vec3 d=spot-beam.xyz;float q=dot(d,d);
    if(q<2100.){
      float len=sqrt(q),cone=smoothstep(.76,.97,dot(d/len,beamDir));
      extra+=base*vec3(1.5,1.4,1.2)*cone*beam.w*(1.-len/46.)*(1.-len/46.)*(.25+.75*max(0.,-dot(d/len,n)))*smoothstep(.4,3.,len);
    }
  }
  #ifdef USE_INSTANCING_COLOR
    extra+=max(vec3(0.),pigment-1.)*1.6;
  #endif
  gl_FragColor=emit(fogged(c+extra,spot),alpha);
}
`;
