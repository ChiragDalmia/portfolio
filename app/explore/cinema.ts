import * as T from "three";

// Everything is lit in linear light. This is the only place that turns it
// into display colour, so the city, the circuits and a fallback frame match.
export const finish=`
uniform float exposure;
// A film curve after AgX: colours bleach toward white as they brighten, the way film and eyes see them.
vec3 finish(vec3 c){
  c=mat3(.8425,.0423,.0424,.0784,.8785,.0784,.0792,.0792,.8791)*(max(c,vec3(0.))*exposure);
  c=clamp((log2(max(c,vec3(1e-10)))+12.4739)/16.5,0.,1.);
  vec3 a=c*c,b=a*a;
  c=15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;
  c=pow(max(c,vec3(0.)),vec3(1.5));
  c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.38);
  return clamp(mat3(1.1969,-.0529,-.053,-.098,1.1519,-.098,-.099,-.099,1.1511)*c,0.,1.);
}
`;
export const grade=()=>({exposure:{value:1}});
export type Grade=ReturnType<typeof grade>;

const triangle=`varying vec2 uv0;void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
const occlusion=`
uniform sampler2D depth;uniform mat4 unproject;uniform vec2 size;uniform vec2 lens;uniform float far;uniform vec4 sun;varying vec2 uv0;
vec3 place(vec2 uv){vec4 p=unproject*vec4(vec3(uv,textureLod(depth,uv,0.).r)*2.-1.,1.);return p.xyz/p.w;}
void main(){
  vec3 p=place(uv0);
  if(-p.z>far){gl_FragColor=vec4(1.);return;}
  // A short walk toward the sun finds the thin dark line where one thing touches another.
  float touch=1.;
  vec2 px=1./size;
  vec3 r=place(uv0+vec2(px.x,0.)),l=place(uv0-vec2(px.x,0.)),t=place(uv0+vec2(0.,px.y)),b=place(uv0-vec2(0.,px.y));
  vec3 dx=abs(r.z-p.z)<abs(l.z-p.z)?r-p:p-l,dy=abs(t.z-p.z)<abs(b.z-p.z)?t-p:p-b;
  vec3 n=normalize(cross(dx,dy));
  float spin=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float reach=.95,sum=0.;
  vec2 scale=lens*reach/max(.4,-p.z);
  scale=min(scale,vec2(.16));
  for(int i=0;i<TAPS;i++){
    float k=(float(i)+.5)/float(TAPS),a=spin+float(i)*2.3999632;
    vec3 q=place(uv0+vec2(cos(a),sin(a))*scale*k)-p;
    float d2=dot(q,q);
    sum+=max(0.,dot(q,n)-.012*-p.z*.12-.018)/(d2+.06)*smoothstep(reach*reach*1.6,0.,d2);
  }
  float ao=max(0.,1.-sum*2.1/float(TAPS));
  if(sun.w>0.&&-p.z<26.)for(int i=0;i<5;i++){
    vec3 q=p+n*.012+sun.xyz*(.03+.07*(float(i)+spin*.16));float gap=place(.5+q.xy*lens/-q.z).z-q.z;
    if(gap>.015&&gap<.3){touch=smoothstep(14.,26.,-p.z)+float(i)*.12;break;}
  }
  gl_FragColor=vec4(mix(ao,1.,smoothstep(far*.55,far,-p.z)),min(1.,touch),0.,1.);
}`;
const down=`
uniform sampler2D map;uniform vec2 texel;uniform float knee;varying vec2 uv0;
vec3 tap(vec2 o){return min(texture2D(map,uv0+o*texel).rgb,vec3(24.));}
void main(){
  vec3 a=tap(vec2(-1.,-1.)),b=tap(vec2(1.,-1.)),c=tap(vec2(-1.,1.)),d=tap(vec2(1.,1.)),e=tap(vec2(0.));
  if(knee>0.){
    // Weigh by luminance once so that a single glint cannot flicker.
    #define W(v) (1./(1.+max(v.r,max(v.g,v.b))))
    vec3 s=(a*W(a)+b*W(b)+c*W(c)+d*W(d)+e*W(e))/(W(a)+W(b)+W(c)+W(d)+W(e));
    float k=max(s.r,max(s.g,s.b));
    gl_FragColor=vec4(s*max(0.,k-knee)/max(k,.001),1.);
  }else gl_FragColor=vec4((a+b+c+d)*.2+e*.2,1.);
}`;
const up=`
uniform sampler2D map;uniform vec2 texel;varying vec2 uv0;
void main(){
  vec4 d=texel.xyxy*vec4(1.,1.,-1.,0.);
  vec3 s=texture2D(map,uv0-d.xy).rgb+texture2D(map,uv0-d.wy).rgb*2.+texture2D(map,uv0-d.zy).rgb
    +texture2D(map,uv0+d.zw).rgb*2.+texture2D(map,uv0).rgb*4.+texture2D(map,uv0+d.xw).rgb*2.
    +texture2D(map,uv0+d.zy).rgb+texture2D(map,uv0+d.wy).rgb*2.+texture2D(map,uv0+d.xy).rgb;
  gl_FragColor=vec4(s*.0625,1.);
}`;
const composite=(finish:string)=>`
uniform sampler2D map;uniform sampler2D glow;uniform sampler2D shade;uniform vec2 shadeTexel;
uniform float bloom;uniform float occlude;uniform vec3 sun;uniform vec3 shaft;uniform float speed;uniform float mute;uniform float aspect;uniform float time;
varying vec2 uv0;
${finish}
#ifdef FILM
uniform sampler2D soft;uniform sampler2D depth;uniform vec4 lens;uniform float under;
// How far out of focus this spot is. Only what lies behind the subject softens.
float haze(vec2 uv){float d=1./(lens.z*(texture2D(depth,uv).r*2.-1.)+lens.w);return clamp((d-lens.x)/d*lens.y-.1,0.,1.);}
#endif
void main(){
  vec2 uv=uv0;
  vec3 c;
  if(speed>.004){
    vec2 v=(uv-.5)*speed*smoothstep(.16,.75,length((uv-.5)*vec2(min(1.,aspect),1.)))*smoothstep(.16,.5,length((uv-vec2(.5,.22))*vec2(aspect,1.)));
    float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    c=(texture2D(map,uv).rgb*2.+texture2D(map,uv-v*.333*j).rgb+texture2D(map,uv-v*(.333+.333*j)).rgb+texture2D(map,uv-v*(.667+.333*j)).rgb)*.2;
  }else c=texture2D(map,uv).rgb;
  #ifdef FILM
  if(lens.x>0.){
    float k=haze(uv);
    if(k>.01){
      // Anything sharp stays out of the blur behind it, so no outline glows.
      vec3 s=textureLod(soft,uv,k*1.4).rgb*k;float w=k,a=.4;
      for(int i=0;i<8;i++){vec2 at=uv+vec2(cos(a)/aspect,sin(a))*sqrt((float(i)+.7)/8.)*k*.0105;float b=haze(at);s+=textureLod(soft,at,k*1.4).rgb*b;w+=b;a+=2.3999632;}
      c=mix(c,s/w,smoothstep(0.,.22,k));
    }
  }
  #endif
  if(occlude>0.){
    vec2 s=shadeTexel;
    vec2 ao=vec2(0.);for(int i=0;i<9;i++)ao+=texture2D(shade,uv+s*(vec2(float(i%3),float(i/3))-1.)*1.34).rg;ao/=9.;
    // Sunlit and glowing places are lit from one side, so a corner hides less of it.
    float lum=dot(c,vec3(.3,.59,.11)),dark=.6*smoothstep(.2,.9,lum);
    #ifdef FILM
      dark=max(dark,under);
    #endif
    c*=mix(1.,ao.r,occlude*(1.-.55*smoothstep(.7,2.4,lum)))*mix(1.,ao.g,dark);
  }
  if(bloom>0.){
    vec3 g=texture2D(glow,uv).rgb;
    c+=g*bloom;
    if(sun.z>0.){
      vec2 d=(sun.xy-uv)*.14;vec3 rays=vec3(0.);float w=1.;
      for(int i=1;i<7;i++){rays+=min(texture2D(glow,uv+d*float(i)).rgb,vec3(1.6))*w;w*=.8;}
      c+=rays*shaft*sun.z*(1.-smoothstep(.1,1.25,length((sun.xy-uv)*vec2(aspect,1.))));
    }
  }
  c=finish(c);
  #ifdef FILM
    const float film=1.;c=mix(c,c*c*(3.-2.*c),.3);
  #else
    const float film=0.;
  #endif
  vec2 q=(uv-.5)*vec2(mix(1.,aspect,.35),1.);
  c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(.86,.9,1.02),mute*smoothstep(-.1,.6,length(q)));
  c*=1.-smoothstep(.38,1.1,length(q))*(.2+mute*.5+film*.16);
  c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy+time*61.,vec2(.06711056,.00583715))))-.5)/mix(170.,48.,film);
  gl_FragColor=vec4(c,1.);
}`;

export type Look={bloom:number;occlude:number;speed:number;mute?:number;shaft:T.Vector3;sun?:T.Vector3;knee:number;
  // For a film: whether it is one, how far away its subject is, and how dark it is under things at night.
  film?:boolean;focus?:number;under?:number};
export const look=():Look=>({bloom:.55,occlude:1,speed:0,shaft:new T.Vector3(.1,.075,.04),knee:.92});
const camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
const project=new T.Vector3(),overhead=new T.Vector3(.12,1,.08).normalize();

// Without a graphics card the processor draws every pixel, so start at the lowest quality.
export function emulated(gl:WebGL2RenderingContext){
  const name=String(gl.getParameter(gl.RENDERER)),info=name==="WebKit WebGL"&&gl.getExtension("WEBGL_debug_renderer_info");
  return /swiftshader|llvmpipe|softpipe|basic render/i.test(info?String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)):name);
}

export class Cinema {
  renderer:T.WebGLRenderer;
  capable:boolean;
  // Three packed floats take half the memory of four, and the picture needs no fourth.
  light:{type:T.TextureDataType;format:T.PixelFormat};
  small:boolean;
  scene=new T.Scene();
  quad:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;
  main?:T.WebGLRenderTarget;
  shade?:T.WebGLRenderTarget;
  soft?:T.WebGLRenderTarget;
  chain:T.WebGLRenderTarget[]=[];
  key="";
  passes:Record<"ao"|"down"|"up"|"mix"|"film",T.ShaderMaterial>;
  constructor(renderer:T.WebGLRenderer,small:boolean,light:Grade=grade(),curve=finish){
    this.renderer=renderer;this.small=small;
    const gl=renderer.getContext();
    this.capable=!!gl.getExtension("EXT_color_buffer_float")||!!gl.getExtension("EXT_color_buffer_half_float");
    this.light=gl.getExtension("EXT_color_buffer_float")?{type:T.UnsignedInt101111Type,format:T.RGBFormat}:{type:T.HalfFloatType,format:T.RGBAFormat};
    const pass=(fragmentShader:string,uniforms:Record<string,T.IUniform>,defines={})=>new T.ShaderMaterial({vertexShader:triangle,fragmentShader,uniforms,defines,depthTest:false,depthWrite:false,toneMapped:false});
    this.passes={
      ao:pass(occlusion,{depth:{value:null},unproject:{value:new T.Matrix4()},size:{value:new T.Vector2()},lens:{value:new T.Vector2()},far:{value:80},sun:{value:new T.Vector4()}},{TAPS:small?6:10}),
      down:pass(down,{map:{value:null},texel:{value:new T.Vector2()},knee:{value:0}}),
      up:pass(up,{map:{value:null},texel:{value:new T.Vector2()}}),
      mix:pass(composite(curve),{map:{value:null},glow:{value:null},shade:{value:null},shadeTexel:{value:new T.Vector2()},bloom:{value:0},occlude:{value:0},
        sun:{value:new T.Vector3()},shaft:{value:new T.Vector3()},speed:{value:0},mute:{value:0},aspect:{value:1},time:{value:0},
        exposure:light.exposure}),
      film:pass(composite(curve),{},{FILM:1}),
    };
    // The lens a film is shot through is the same one with more glass in it, so play never pays for that.
    Object.assign(this.passes.film.uniforms,this.passes.mix.uniforms,{soft:{value:null},depth:{value:null},lens:{value:new T.Vector4()},under:{value:0}});
    this.passes.up.blending=T.AdditiveBlending;this.passes.up.transparent=true;
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    this.quad=new T.Mesh(g,this.passes.mix);this.quad.frustumCulled=false;this.scene.add(this.quad);
    this.scene.matrixWorldAutoUpdate=false;
  }
  allocate(w:number,h:number,samples:number,ao:boolean){
    const key=[w,h,samples,ao].join();
    if(this.key===key)return;
    this.release();this.key=key;
    const depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType);
    this.main=new T.WebGLRenderTarget(w,h,{...this.light,samples,depthTexture,generateMipmaps:false});
    if(ao)this.shade=new T.WebGLRenderTarget(Math.ceil(w/2),Math.ceil(h/2),{format:T.RGFormat,depthBuffer:false,generateMipmaps:false});
    let x=w,y=h;
    for(let i=0;i<(this.small?4:5);i++){
      x=Math.max(2,x>>1);y=Math.max(2,y>>1);
      this.chain.push(new T.WebGLRenderTarget(x,y,{...this.light,depthBuffer:false,generateMipmaps:false}));
    }
  }
  private run(pass:T.ShaderMaterial,target:T.WebGLRenderTarget|null){
    this.quad.material=pass;this.renderer.setRenderTarget(target);this.renderer.render(this.scene,camera);
  }
  render(scene:T.Scene,eye:T.PerspectiveCamera,width:number,height:number,options:Look,samples:number,time:number){
    const {renderer,passes}=this;
    this.allocate(width,height,samples,options.occlude>0);
    const main=this.main!;
    renderer.setRenderTarget(main);renderer.render(scene,eye);
    const clear=renderer.autoClear;renderer.autoClear=false;
    if(this.shade){
      const u=passes.ao.uniforms;
      u.depth.value=main.depthTexture;u.unproject.value.copy(eye.projectionMatrixInverse);
      u.size.value.set(width,height);u.lens.value.set(eye.projectionMatrix.elements[0]*.5,eye.projectionMatrix.elements[5]*.5);
      const from=options.under?overhead:options.sun;if(from)project.copy(from).transformDirection(eye.matrixWorldInverse);u.sun.value.set(project.x,project.y,project.z,from?1:0);
      this.run(passes.ao,this.shade);
    }
    const mix=passes.mix.uniforms,film=passes.film.uniforms,near=options.focus??0;film.under.value=options.under??0;film.lens.value.x=0;
    if(options.film&&near>0&&near<30){
      const u=passes.down.uniforms,e=eye.projectionMatrixInverse.elements,[{width:w,height:h}]=this.chain;this.soft??=new T.WebGLRenderTarget(w,h,{...this.light,depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
      u.map.value=main.texture;u.texel.value.set(1/width,1/height);u.knee.value=0;this.run(passes.down,this.soft);
      // The nearer the subject, the softer what lies behind it.
      film.soft.value=this.soft.texture;film.depth.value=main.depthTexture;film.lens.value.set(near,T.MathUtils.clamp(5/near,0,1.1),e[11],e[15]);
    }
    if(options.bloom>0){
      let from=main.texture,w=width,h=height;
      for(const [i,to] of this.chain.entries()){
        const u=passes.down.uniforms;
        u.map.value=from;u.texel.value.set(1/w,1/h);u.knee.value=i?0:options.knee;
        this.run(passes.down,to);from=to.texture;w=to.width;h=to.height;
      }
      for(let i=this.chain.length-1;i>0;i--){
        const u=passes.up.uniforms,s=this.chain[i];
        u.map.value=s.texture;u.texel.value.set(1/s.width,1/s.height);
        this.run(passes.up,this.chain[i-1]);
      }
    }
    mix.map.value=main.texture;mix.glow.value=this.chain[0].texture;
    mix.bloom.value=options.bloom/this.chain.length*1.6;
    mix.shade.value=this.shade?.texture??null;mix.occlude.value=this.shade?options.occlude:0;
    if(this.shade)mix.shadeTexel.value.set(1/this.shade.width,1/this.shade.height);
    mix.speed.value=options.speed;mix.mute.value=options.mute??0;mix.aspect.value=width/height;mix.time.value=time%7;
    mix.shaft.value.copy(options.shaft);
    mix.sun.value.set(0,0,0);
    if(options.sun){
      project.copy(options.sun).multiplyScalar(600).add(eye.position).project(eye);
      const edge=Math.max(Math.abs(project.x),Math.abs(project.y));
      if(project.z<1&&edge<1.7)mix.sun.value.set(project.x*.5+.5,project.y*.5+.5,1-T.MathUtils.smoothstep(edge,.9,1.7));
    }
    this.run(options.film?passes.film:passes.mix,null);
    renderer.autoClear=clear;
  }
  release(){
    this.main?.depthTexture?.dispose();this.main?.dispose();this.shade?.dispose();this.soft?.dispose();
    for(const t of this.chain)t.dispose();
    this.main=this.shade=this.soft=undefined;this.chain=[];this.key="";
  }
  dispose(){
    this.release();this.quad.geometry.dispose();for(const p of Object.values(this.passes))p.dispose();
  }
}
