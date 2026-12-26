import * as T from "../core.js";
import { paintMaterial,type Light } from "./rig";

// What a lawn is coloured, seen from above.
export const turf=`vec3 turf(vec2 p){vec4 g=texture2D(grain,p*.021);return mix(vec3(.085,.125,.036),mix(vec3(.15,.155,.055),vec3(.055,.1,.028),texture2D(grain,p.yx*.173).g),smoothstep(.3,.7,g.r));}`;
// Where rain gathers: low places in the road, the same for the road itself and for the lights lying on it.
export const soak=`float soak(vec4 g,vec4 f,vec4 m){return smoothstep(.53,.63,g.b*.55+f.r*.2+m.g*.25);}`;
// Only the city uses these: textures and baked light that arrive once the game is running, and a finish for walls, windows and ground.
export const facade=`
uniform mediump sampler2DArray skins;uniform float detail;
uniform sampler2D openMap;uniform sampler2D lampMap;
float rnd(vec2 p){return fract(sin(dot(p,vec2(41.7,289.3)))*43758.5453);}
// Baked once, true at every hour. How much sky each place can see is kept at four heights, then lit by whatever sky and sun there are now.
void around(vec3 p,vec3 n,float night,inout float open,inout vec3 low,inout vec3 pool){
  // Rooms are built far above the city.
  if(field.w<=0.||p.y>150.)return;
  walls=vec3(.34,.31,.28)*(key*.34+skyTop*.5);
  vec2 uv=(p.xz+n.xz*1.6-field.xy)*field.z;
  vec4 o=texture2D(openMap,uv),g=textureLod(groundMap,uv,2.6);
  float y=p.y,k=y<6.?mix(o.r,o.g,clamp((y-.4)/5.6,0.,1.)):y<18.?mix(o.g,o.b,(y-6.)/12.):mix(mix(o.b,o.a,clamp((y-18.)/27.,0.,1.)),1.,clamp((y-45.)/25.,0.,1.));
  open*=mix(1.,min(1.,k/(.52+.48*max(0.,n.y))),field.w);
  low=mix(low,g.rgb*g.rgb*(key*max(0.,sunDir.y)*k+skyTop*k)+low*.12,field.w);
  if(night>.02){
    pool+=texture2D(lampMap,uv).rgb*lamp*1.5*smoothstep(12.,3.,y-abs(textureLod(groundMap,uv,0.).a))*(.5+.5*max(0.,n.y))*field.w;
  }
}
#ifdef DRESSED
vec4 skin(vec2 uv,vec2 gx,vec2 gy,float layer){return textureGrad(skins,vec3(uv,layer),gx,gy);}
#ifdef EARTH
${turf}${soak}
// Skins: 0 wild ground, 1 tar, 2 paving, 3 wave mosaic, 4 checks, 5 concrete, 6 line paint, 7 rock, 8 water.
void dress(vec3 spot,vec3 v,vec3 face,float dist,vec3 dx,vec3 dy,float night,inout vec3 n,inout vec3 base,inout float rough,inout float metal,inout vec3 extra){
  vec2 p=spot.xz,hill=p-vec2(-268.,-92.);
  vec4 g=texture2D(grain,p*.021),f=texture2D(grain,p.yx*.173),m=texture2D(grain,p*.0043);
  float seen=detail*(1.-smoothstep(90.,220.,dist)),near=1.-smoothstep(16.,85.,dist),apart=length(hill),knoll=smoothstep(190.,170.,apart);
  metal=0.;rough=.94;
  if(mark>7.5){
    vec2 w=vec2(sin(time*.9+p.x*1.7+g.r*9.),cos(time*.8+p.y*1.9+g.g*9.));
    float net=abs(sin(p.x*2.3+w.y*1.1+time*.4)+sin(p.y*2.7+w.x*1.1-time*.5));
    base*=.55+.6*smoothstep(.34,.0,net)*near;n=normalize(vec3(w.x*.04+f.r*.05-.025,1.,w.y*.04+f.g*.05-.025));rough=.05;return;
  }
  float layer=9.,scale=.42,bump=1.,stain=1.;
  vec3 rock=vec3(.3,.235,.18)*mix(vec3(1.),vec3(1.25,.95,.75),g.b),green=turf(p);
  bool cliff=mark>6.5&&mark<7.5,lawn=mark<.5&&base.g>base.r*1.04;
  if(cliff){
    // Rock is projected from three sides, and grass takes the ledges.
    vec3 w=pow(abs(face),vec3(4.));w/=w.x+w.y+w.z;
    vec4 a=skin(spot.zy*.07,dx.zy*.07,dy.zy*.07,11.),b=skin(p*.07,dx.xz*.07,dy.xz*.07,11.),c=skin(spot.xy*.07,dx.xy*.07,dy.xy*.07,11.),s=a*w.x+b*w.y+c*w.z;
    vec3 round=normalize(vec3(hill/apart*.9,.55).xzy);
    n=normalize(mix(n,round,.45*knoll)+(vec3(0.,a.g*2.-1.,a.r*2.-1.)*w.x+vec3(b.r*2.-1.,0.,b.g*2.-1.)*w.y+vec3(c.r*2.-1.,c.g*2.-1.,0.)*w.z)*1.2*detail);
    float band=texture2D(grain,vec2(p.x+p.y,spot.y*3.4)*.012).r;
    base=rock*mix(1.,s.a*2.,detail)*(.75+.5*band);
    float ledge=smoothstep(.62,.8,n.y+(f.r-.5)*.5)+smoothstep(-.6,.6,max(4.2,4.4+16.*(g.r-.4)+6.*(f.r-.5))-spot.y)*knoll;
    base=mix(base,green*(.8+.4*f.b),min(1.,ledge));
    return;
  }
  if(mark<.5)n=normalize(mix(n,normalize(vec3(hill.x/apart*.4,1.,hill.y/apart*.4)),smoothstep(.985,.93,n.y)*knoll));
  if(face.y<.5)return;
  if(lawn)base=green;
  else if(mark<.5){layer=10.;scale=.5;}
  else if(mark<1.5||mark>5.5){layer=7.;scale=.45;bump=.8;rough=.82;}
  else if(mark<2.5){layer=8.;scale=.4;rough=.8;}
  else{layer=3.;scale=.3;bump=.6;stain=.6;rough=.75;}
  // Two sizes of one texture, laid across each other, hide where it repeats.
  if(seen>0.){
    vec4 s=skin(p*scale,dx.xz*scale,dy.xz*scale,layer);
    if(mark<1.5)s=mix(s,skin(p.yx*scale*.31,dx.zx*scale*.31,dy.zx*scale*.31,layer).grba,.4);
    n=normalize(n+vec3(s.r*2.-1.,0.,s.g*2.-1.)*bump*seen);rough=clamp(rough+(s.b-.5)*.4*seen,.1,1.);
    if(mark>5.5){
      // Line paint wears down to the tar under it.
      float worn=smoothstep(.42,.66,s.a+(f.r-.5)*.7+(g.g-.5)*.3)*.75;base=mix(base,vec3(.075),worn*seen);rough=mix(.55,.85,worn);
    }else base*=mix(1.,s.a*2.,stain*seen);
  }
  if(mark<.5&&!lawn){
    float damp=1.-smoothstep(.1,.5,spot.y+(g.g-.5)*.3);
    base*=(.9+.24*(g.b-.5)+.2*(m.r-.5));
    vec2 q=p*mat2(.94,-.34,.34,.94);
    n=normalize(n+vec3(.94,0.,.34)*sin(q.x*7.4+g.r*21.+f.r*5.)*.12*near*(1.-damp));
    // Footprints, in pairs, wandering between the towels.
    vec2 c=floor(p/1.15),o=fract(p/1.15)-.5;float r=rnd(c),turn=r*6.28+g.a*3.;
    o=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*(o+vec2(fract(r*7.)-.5,fract(r*13.)-.5)*.3);o.x-=.09*(o.y>0.?1.:-1.);o.y=abs(o.y)-.17;
    base*=1.-.28*smoothstep(.012,.004,dot(o*vec2(1.7,.8),o*vec2(1.7,.8)))*step(r,.62)*(1.-smoothstep(5.,26.,dist))*(1.-damp*.5);
    base*=mix(vec3(1.),vec3(.5,.46,.44),damp);rough=mix(rough,.12,damp*damp);n=normalize(mix(n,vec3(0.,1.,0.),damp*.85));
  }else if(mark>.5&&mark<1.5){
    // Old tar: patches, seams, oil down the middle of the lane and a shine where tyres run.
    float patchy=smoothstep(.56,.6,texture2D(grain,floor(p*.35)*.137).r),seam=abs(fract(p.x*.05+g.r*.3)-.5)*20.;
    base*=(.82+.4*g.r+.3*(m.g-.5))*(1.-.22*patchy)*(1.-.35*smoothstep(.05,.02,seam)*near);rough-=.16*smoothstep(.5,.75,f.b);
  }else if(mark>1.5&&mark<5.5){
    if(mark>2.5&&mark<4.5){
      float k=sin(p.y*.785)*.55+p.x*.5,q=fract(k),aa=max(fwidth(k),.01);vec2 cell=floor(p*.5);
      base=mark<3.5?mix(base,vec3(.05,.055,.06),smoothstep(0.,aa,q)*smoothstep(.5+aa,.5,q)):base*mix(1.,.6,mod(cell.x+cell.y,2.));rough=.55;
    }
    base*=(.84+.26*g.g+.12*(f.r-.5))*(1.-.22*smoothstep(.62,.8,f.g*.6+m.b*.4));
  }
  if(wet>.01){
    // Rain darkens the ground, fills its low places and rings where it lands. What stands in them is found by mirrored().
    float hard=wet*(mark>.5?1.:lawn?.3:.5),full=mark>.5?soak(g,f,m)*wet*smoothstep(42.,20.,dist):0.,fine=1.-smoothstep(9.,24.,dist);
    base*=mix(vec3(1.),vec3(.4,.41,.44),hard);extra*=1.-.7*hard;rough=mix(mix(rough,.63,hard),.07,full);
    n=normalize(mix(n,vec3(0.,1.,0.),max(full*.97,hard*.72)));
    if(murk.w*fine>.01){
      vec2 q=p*2.6,c=floor(q);float r=rnd(c),t=fract(time*1.7+r),e;
      q=fract(q)-.5-vec2(r-.5,fract(r*9.7)-.5)*.5;e=length(q)-t*.34;
      n.xz+=q/(length(q)+.01)*sin(e*50.)*exp(-e*e*700.)*(1.-t)*(.12+.2*full)*murk.w*fine;
    }
  }
}
#else
#ifdef GLASS
// One ray into the room behind the glass. Its size is in metres.
vec3 room(vec2 p,vec2 size,vec3 d,float seed,float on){
  vec2 way=step(0.,d.xy),s=(way*size-p)/(max(abs(d.xy),.001)*(way*2.-1.));
  float z=3.6/d.z,k=min(min(s.x,s.y),z);
  vec3 h=vec3(p,0.)+d*k,tone=mix(vec3(.6,.55,.47),mix(vec3(.42,.47,.52),vec3(.55,.4,.3),fract(seed*7.3)),fract(seed*3.1));
  tone*=k==z?.8*(.4+.6*step(.75+.55*fract(sin(floor(h.x*1.1+seed*9.))*43.),h.y)):k==s.y?(d.y>0.?1.1:.3):.6;
  vec3 lampside=mix(vec3(1.,.62,.32),vec3(.95,.9,.8),step(.6,fract(seed*5.7)));
  return tone*(lampside*on*1.5+(key*.16+skyTop*.5)*exp(-h.z*.75))+lampside*on*2.*float(k==s.y&&d.y>0.)*step(abs(fract(h.x*.4)-.5),.16)*step(abs(h.z-1.5),.3);
}
// A shop behind the glass. Theme 0 is retail, 1 an arcade, 2 a workshop and 3 a studio.
vec3 shopfront(vec2 p,float w,vec3 d,float awake,float dist,float theme){
  float cells=max(1.,floor(w/3.1+.5)),cw=w/cells,id=min(floor(p.x/cw),cells-1.),x0=id*cw,s=rnd(vec2(id+1.3,floor(w*16.+.5)));
  vec2 slope=max(abs(d.xy),.001)*(step(0.,d.xy)*2.-1.);
  vec3 t=vec3(((d.x>=0.?x0+cw:x0)-p.x)/slope.x,((d.y>=0.?2.66:-.45)-p.y)/slope.y,2.3/d.z);
  float k=min(t.x,min(t.y,t.z)),fine=1.-smoothstep(26.,60.,dist);
  vec3 h=vec3(p,0.)+d*k,tone=s<.33?vec3(.5,.34,.22):s<.66?vec3(.3,.36,.35):vec3(.44,.38,.28);
  if(theme>2.5)tone=mix(tone,vec3(.72,.66,.55),.6);else if(theme>1.5)tone=vec3(.24,.26,.29);else if(theme>.5)tone=vec3(.08,.05,.13);
  vec3 space=tone;
  if(k==t.z){
    vec2 q=vec2(h.x/.27,h.y/.58),c=floor(q),f=fract(q);
    float r=rnd(c+s*17.);
    vec3 item=.08+.5*pow(vec3(.5+.5*cos(6.28*(r+vec3(0.,.33,.67)))),vec3(1.4));
    float on=step(theme<.5?.24:theme<1.5?2.:theme<2.5?.5:.72,r)*step(abs(f.x-.5),.36)*step(.08,f.y)*step(f.y,.32+.5*fract(r*7.3))*step(0.,h.y)*step(h.y,2.3);
    space=mix(space,item,on*fine*.9);
    if(theme<.5||theme>1.5&&theme<2.5)space*=1.-.62*step(f.y,.08)*fine;
    if(theme>.5&&theme<1.5)space+=vec3(1.6,.2,.75)*step(abs(h.y-2.1),.035)+vec3(.1,.95,1.2)*step(abs(h.y-1.86),.025);
  }else if(k==t.y)space=d.y>0.?vec3(1.,.9,.74)*(.5+2.2*step(abs(h.x-x0-cw*.5),cw*.3)*step(abs(h.z-1.2),.1)):vec3(.2,.14,.1)*(.8+.4*step(.5,fract(h.x*2.2)));
  else space*=.66;
  space*=1.18-.26*h.z;
  // Window dressing stands just behind the pane.
  vec2 m=p+d.xy*(.5/d.z)-vec2(x0+cw*.5,0.);
  float dress=fract(s*9.7),here=0.;vec3 prop=tone;
  if(theme>.5&&theme<1.5){
    vec2 q=vec2((fract(m.x/.86)-.5)*.86,m.y);
    float r=rnd(vec2(floor(m.x/.86),s*13.)),beat=.8+.2*sin(time*(2.+r*3.)+r*40.);
    vec3 neon=.5+.5*cos(6.28*(r+vec3(0.,.33,.67)));
    here=step(abs(q.x),.31)*step(q.y,1.72);
    prop=mix(vec3(.05,.05,.08),neon*.25,step(.23,abs(q.x)));
    prop=mix(prop,neon*2.1*beat*(.55+.45*step(.5,fract(q.y*13.+time*.7))),step(abs(q.x),.21)*step(abs(q.y-1.16),.17));
    prop=mix(prop,neon*2.4,step(abs(q.x),.29)*step(abs(q.y-1.62),.07));
  }else if(theme>1.5&&theme<2.5){
    vec2 q=vec2(m.x+cw*.22,m.y),u=vec2(m.x-cw*.24,fract(m.y/.27)*.27-.135);
    float chest=step(abs(q.x),.52)*step(q.y,1.02)*step(.06,q.y),tyre=step(abs(u.x),.36-1.6*u.y*u.y)*step(m.y,1.08);
    here=max(chest,tyre);
    prop=chest>.5?vec3(.4,.05,.04)*(1.-.5*step(fract(q.y*5.2),.12)):vec3(.03,.03,.035)*(1.+2.*step(abs(u.y),.025));
  }else if(theme>2.5&&dress>.2){
    vec2 q=vec2((fract(m.x/1.25)-.5)*1.25,m.y);
    float r=rnd(vec2(floor(m.x/1.25),s*23.)),desk=step(abs(m.y-.7),.035)+step(abs(abs(q.x)-.55),.022)*step(m.y,.7);
    float bezel=step(abs(q.x),.34)*step(abs(q.y-1.1),.23)+step(abs(q.x),.035)*step(abs(q.y-.8),.1),glass=step(abs(q.x),.31)*step(abs(q.y-1.1),.2);
    here=max(desk,bezel);prop=desk>.5?vec3(.36,.24,.15):vec3(.04,.04,.05);
    float code=step(abs(fract(q.y*17.)-.5),.24)*step(q.x,.24-.4*rnd(vec2(floor(q.y*17.),r*9.)))*step(-.26,q.x);
    prop=mix(prop,mix(vec3(.05,.16,.3),r<.5?vec3(.45,1.25,1.1):vec3(1.3,.85,.3),code),glass);
  }else if(dress<.7){
    vec2 q=vec2(abs(m.x)-cw*.27,m.y);
    float leaf=step(dot((q-vec2(0.,.98))*vec2(1.,.82),(q-vec2(0.,.98))*vec2(1.,.82)),.115+.02*sin(atan(q.y-.98,q.x)*9.)),pot=step(abs(q.x),.17+.05*q.y)*step(q.y,.52);
    here=max(leaf,pot);prop=leaf>.5?vec3(.05,.13,.05):vec3(.45,.25,.16);
    vec2 u=vec2(abs(fract(m.x/.8)-.5)*.8,m.y);
    if(step(abs(u.x),.17-.4*(u.y-1.92))*step(1.92,u.y)*step(u.y,2.14)>.5){here=1.;prop=vec3(1.5,1.1,.6);}
  }else{
    float top=step(abs(m.y-.62),.05)*step(abs(m.x),cw*.4),leg=step(abs(abs(m.x)-cw*.35),.03)*step(m.y,.6),r=rnd(vec2(floor(m.x/.34),s*31.));
    float ware=step(abs(fract(m.x/.34)-.5),.34)*step(.66,m.y)*step(m.y,.8+.42*r)*step(abs(m.x),cw*.38);
    here=max(max(top,leg),ware);prop=ware>.5?.1+.45*vec3(r,fract(r*5.1),fract(r*9.7)):vec3(.32,.2,.11);
  }
  space=mix(space,prop*(.85+.3*step(m.x,0.)),here*fine);
  return space*mix(vec3(.3,.31,.34)*(.3+sun),vec3(1.62,1.3,.92),.12+.88*awake);
}
#endif
void dress(vec3 spot,vec3 v,vec3 face,float dist,vec3 dx,vec3 dy,float night,inout vec3 n,inout vec3 base,inout float rough,inout float metal,inout vec3 extra){
  vec3 q=rim.x>-1.?n:face,t=abs(q.y)>.985?vec3(1.,0.,0.):normalize(vec3(q.z,0.,-q.x)),b=cross(q,t);
  vec2 ex=dFdx(rim),ey=dFdy(rim),uv=vec2(dot(spot,t),dot(spot,b));
  float drip=texture2D(grain,vec2(uv.x*.19,uv.y*.02)).g,dusk=smoothstep(0.,.35,night);
  if(kind>13.5&&kind<14.5){base*=.2;extra+=base*night;return;}
  // Only buildings have rooms and shops behind their glass, and a shader without them compiles in a third of the time.
  #ifdef GLASS
  if(kind>14.5&&kind<17.5){
    vec3 d=vec3(dot(v,t),dot(v,b),max(.05,-dot(v,n)));
    float far=smoothstep(60.,190.,dist),foot=length(fwidth(uv));
    if(kind<15.5){
      // A curtain wall. Each pane hangs a hair out of true, which is what breaks up a real reflection.
      vec2 g=vec2(uv.x/1.5,(spot.y-2.)/3.6),c=floor(g),f=g-c;
      float seed=rnd(c+floor(q.xz*9.)),crew=rnd(vec2(c.y,floor(q.x*5.)+floor(g.x/12.)));
      float bar=max(smoothstep(.46-foot,.47,abs(f.x-.5)),max(step(f.y,.2),step(.94,f.y))),on=step(seed,mix(.12,.6,step(.72,crew)))*smoothstep(.0,.4,night-.25*crew);
      vec3 inside=far<1.?room(vec2(mod(g.x,2.)*1.5,(f.y-.2)*3.6),vec2(3.,2.7),d,rnd(vec2(floor(g.x*.5),c.y)),on):vec3(0.);
      extra=mix(inside*(.2+.4*night),vec3(1.,.72,.42)*.4*on,far)*(1.-step(.5,bar));
      if(bar>.5){base*=.28;rough=f.y<.2||f.y>.94?.16:.35;metal=.3;}
      else{base=mix(vec3(.24),pigment*1.7,.4);metal=1.;rough=.05;n=normalize(n+(t*(seed-.5)+b*(fract(seed*17.)-.5))*.022);}
      return;
    }
    vec2 size=pigment.rg*21.25,p=rim*size;
    float seed=pigment.b;
    vec3 trim=mark<.5||mark>35.?vec3(.72,.7,.66):mark<1.5?vec3(.05,.05,.055):mark<2.5?vec3(.03,.15,.15):vec3(.3,.31,.32);
    if(kind>16.5){
      float cells=max(1.,floor(size.x/3.1+.5)),post=abs(fract(p.x/size.x*cells+.5)-.5)*size.x/cells,edge=min(min(p.y,size.y-p.y),post);
      if(edge<.05){base=trim*.12;rough=.35;metal=.6;return;}
      base=vec3(0.);rough=.04;extra=shopfront(p+d.xy/d.z*.05,size.x,d,smoothstep(.02,.3,night),dist,mark-36.);return;
    }
    // Casing, then a reveal cut back into the wall, sashes, glass and whoever lives behind it.
    vec2 deep=p+d.xy/d.z*.13,e=min(p,size-p),i=min(deep,size-deep)-.09;
    float wide=min(e.x,e.y),bars=min(abs(deep.x-size.x*.5),size.y>1.55?abs(deep.y-size.y*.66):9.);
    base=trim;rough=.5;metal=0.;extra=vec3(0.);
    if(wide<.09){base*=.8+.2*smoothstep(0.,.02,wide);if(wide>.075)base*=.6;return;}
    if(min(i.x,i.y)<0.){base*=i.y<i.x&&d.y<0.?.8:.42;n=normalize(i.x<i.y?t*sign(size.x*.5-deep.x)+n*.2:b*sign(size.y*.5-deep.y)+n*.2);return;}
    if(min(i.x,i.y)<.045||size.x>1.2&&bars<.028){base*=.86;return;}
    float lit=mark>7.5?1.:step(seed,.34),on=lit*smoothstep(.0,.35,night-.3*fract(seed*37.)),drape=fract(seed*13.7),blind=fract(seed*23.1);
    vec3 inside=far<1.?room(deep+vec2(.4,.7),size+vec2(.8,1.1),d,seed,on):vec3(.02);
    vec2 cloth=p+d.xy/d.z*.24;
    float fold=.75+.25*sin(cloth.x*38.),veil=step(abs(cloth.x/size.x-.5),.5-.34*drape);
    if(drape>.35&&veil<.5)inside=vec3(.6,.55,.48)*fold*(on*vec3(1.1,.75,.45)+(key*.12+skyTop*.4));
    else if(blind>.6&&cloth.y>size.y*(1.6-blind))inside=vec3(.6,.58,.52)*(.6+.4*step(.3,fract(cloth.y*14.)))*(on*vec3(1.,.72,.45)+(key*.14+skyTop*.45));
    base=vec3(.004);rough=.05;extra=mix(inside*.8,vec3(1.,.66,.36)*.55*on+skyTop*.03,far);
    n=normalize(n+(t*(fract(seed*51.)-.5)+b*(fract(seed*71.)-.5))*.03);
    return;
  }
  #endif
  float seen=detail*(1.-smoothstep(70.,160.,dist)),up=abs(n.y),dirt=0.;
  base*=1.-.2*wet;
  // Until the skins are baked a brick wall draws its own courses, laid out as the skin has them, so no wall turns to brick while somebody watches.
  if(detail<1.&&kind>12.5&&kind<13.5){
    vec2 g=uv*make.y*vec2(8.,24.);g.x+=.5*mod(floor(g.y),2.);
    vec2 f=fract(g),m=min(f,1.-f)*vec2(.25,.083);float foot=max(length(dx),length(dy))*make.y;
    base*=mix(mix(mix(1.24,.7+.4*rnd(mod(floor(g),vec2(8.,24.))),smoothstep(.003-foot*.5,.0075+foot*.5,min(m.x,m.y))),1.,smoothstep(.02,.08,foot)),1.,detail);
  }
  if(seen>0.&&(kind<13.5||kind>17.5&&kind<18.5)){
    vec4 s=skin(uv*make.y,vec2(dot(dx,t),dot(dx,b))*make.y,vec2(dot(dy,t),dot(dy,b))*make.y,make.x);
    n=normalize(n+(t*(s.r*2.-1.)+b*(s.g*2.-1.))*touch.x*seen);
    rough=clamp(rough+(s.b-.5)*.5*seen,.08,1.);base*=mix(1.,s.a*2.,touch.y*seen);dirt=s.a-.5;
  }
  #ifdef SOFT
    // Rain draws streaks down a wall, the street splashes the foot of it.
    if(kind<.5||kind>3.5&&kind<6.5)base*=1.-(1.-up)*(.32*smoothstep(.52,.85,drip+dirt*.3)+.22*smoothstep(1.3,.0,spot.y+drip)*step(-.5,spot.y));
    float det=ex.x*ey.y-ey.x*ex.y;
    if(rim.x>-1.&&dist<30.&&abs(det)>1e-14){
      // The four corners give back the sides of this face, so its edges can be rounded and worn.
      vec3 a=(dx*ey.y-dy*ex.y)/det,c=(dy*ex.x-dx*ey.x)/det;
      float la=length(a),lc=length(c),w=clamp(min(la,lc)*.12,.006,.03),foot=max(length(dx),length(dy));
      vec2 k=(1.-smoothstep(vec2(0.),vec2(w),min(rim,1.-rim)*vec2(la,lc)))*(1.-smoothstep(w*.4,w*1.6,foot));
      n=normalize(n+a/la*sign(rim.x-.5)*k.x*.8+c/lc*sign(rim.y-.5)*k.y*.8);
      base=mix(base,base*1.3+(kind>1.5&&kind<2.5?.16:.03),max(k.x,k.y)*smoothstep(.4,.62,drip+dirt)*.7);
    }
  #endif
}
#endif
#endif
`;
let twig:T.DataTexture|undefined;
// One spray of leaves: red cuts it out, green shades each leaf.
export function sprig(){
  if(twig)return twig;
  const n=256,data=new Uint8Array(n*n*4);let seed=71;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<340;i++){
    const a=i*2.4,r=Math.sqrt(i/340)*.44+rand()*.03,x=(.5+Math.cos(a)*r)*n,y=(.5+Math.sin(a)*r)*n,t=a+(rand()-.5)*1.6,c=Math.cos(t),s=Math.sin(t),long=9+rand()*6,wide=long*.36,tone=95+rand()*130;
    for(let v=Math.max(0,Math.floor(y-long));v<Math.min(n,y+long);v++)for(let u=Math.max(0,Math.floor(x-long));u<Math.min(n,x+long);u++){
      const p=((u-x)*c+(v-y)*s)/long,q=(-(u-x)*s+(v-y)*c)/wide;if(p*p+q*q*q*q>1||q*q>1)continue;
      const k=1-Math.abs(p)**1.6-q*q,o=(v*n+u)*4;
      if(k>0){data[o]=Math.max(data[o],Math.min(255,k*520));if(k>.12){data[o+1]=tone*(Math.abs(q)<.1?1.2:q>0?1:.82);data[o+3]=255}}
    }
  }
  for(let i=0;i<n*n;i++)if(!data[i*4+3])data[i*4+1]=130;
  twig=new T.DataTexture(data,n,n);twig.magFilter=T.LinearFilter;twig.minFilter=T.LinearMipmapLinearFilter;twig.generateMipmaps=true;twig.needsUpdate=true;return twig;
}
export const cityRig=()=>({
  skins:{value:null as T.Texture|null},detail:{value:0},openMap:{value:null as T.Texture|null},groundMap:{value:null as T.Texture|null},lampMap:{value:null as T.Texture|null},
  field:{value:new T.Vector4(0,0,0,0)},sprig:{value:null as T.Texture|null},blend:{value:.5},
});
export type CityLight=Light&ReturnType<typeof cityRig>;
export const cityMaterial=(light:Light,defines:Record<string,number|string>={},fine=true)=>{const m=paintMaterial(light,{CITY:1,DRESSED:1,...defines},fine,facade);m.alphaToCoverage="SWAY" in defines;return m};
