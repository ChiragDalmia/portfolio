import * as T from "three";

// Everything is lit in linear light. This is the only place that turns it
// into display colour, so the city, the circuits and a fallback frame match.
export const finish=`
uniform float exposure;
uniform vec3 shadeTint;
uniform vec3 lightTint;
vec3 finish(vec3 c){
  c=max(c,vec3(0.))*exposure;
  // A neutral shoulder keeps the paint palette honest below the highlights.
  float lo=min(c.r,min(c.g,c.b));
  float toe=lo<.08?lo-6.25*lo*lo:.04;
  c-=toe*.55;
  float peak=max(c.r,max(c.g,c.b));
  const float start=.72;
  if(peak>start){
    float room=1.-start,next=1.-room*room/(peak+room-start);
    c*=next/peak;
    c=mix(vec3(next),c,1./(.13*(peak-next)+1.));
  }
  c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));
  float grey=dot(c,vec3(.299,.587,.114));
  c=mix(vec3(grey),c,1.1);
  c=mix(c,c*c*(3.-2.*c),.2);
  return clamp(c*mix(shadeTint,lightTint,smoothstep(.05,.8,grey)),0.,1.);
}
`;
export const grade=()=>({exposure:{value:1},shadeTint:{value:new T.Vector3(.965,.985,1.05)},lightTint:{value:new T.Vector3(1.03,1.,.965)}});
export type Grade=ReturnType<typeof grade>;

const triangle=`varying vec2 uv0;void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
const occlusion=`
uniform sampler2D depth;uniform mat4 unproject;uniform vec2 size;uniform vec2 lens;uniform float far;varying vec2 uv0;
vec3 place(vec2 uv){vec4 p=unproject*vec4(vec3(uv,textureLod(depth,uv,0.).r)*2.-1.,1.);return p.xyz/p.w;}
void main(){
  vec3 p=place(uv0);
  if(-p.z>far){gl_FragColor=vec4(1.);return;}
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
  gl_FragColor=vec4(mix(ao,1.,smoothstep(far*.55,far,-p.z)),0.,0.,1.);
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
const composite=`
uniform sampler2D map;uniform sampler2D glow;uniform sampler2D shade;uniform vec2 shadeTexel;
uniform float bloom;uniform float occlude;uniform vec3 sun;uniform vec3 shaft;uniform float speed;uniform float mute;uniform float aspect;uniform float time;
varying vec2 uv0;
${finish}
void main(){
  vec2 uv=uv0;
  vec3 c;
  if(speed>.004){
    vec2 v=(uv-.5)*speed*smoothstep(.16,.75,length((uv-.5)*vec2(min(1.,aspect),1.)))*smoothstep(.16,.5,length((uv-vec2(.5,.22))*vec2(aspect,1.)));
    float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    c=(texture2D(map,uv).rgb*2.+texture2D(map,uv-v*.333*j).rgb+texture2D(map,uv-v*(.333+.333*j)).rgb+texture2D(map,uv-v*(.667+.333*j)).rgb)*.2;
  }else c=texture2D(map,uv).rgb;
  if(occlude>0.){
    vec2 s=shadeTexel;
    float ao=0.;for(int i=0;i<9;i++)ao+=texture2D(shade,uv+s*(vec2(float(i%3),float(i/3))-1.)*1.34).r;ao/=9.;
    float lum=dot(c,vec3(.3,.59,.11));
    ao=mix(ao,1.,smoothstep(.55,1.7,lum)*.7);
    c*=mix(vec3(1.),mix(vec3(.2,.17,.34),vec3(1.),ao),occlude);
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
  vec2 q=(uv-.5)*vec2(mix(1.,aspect,.35),1.);
  c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(.86,.9,1.02),mute*smoothstep(-.1,.6,length(q)));
  c*=1.-smoothstep(.38,1.1,length(q))*(.2+mute*.5);
  c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy+time*61.,vec2(.06711056,.00583715))))-.5)/170.;
  gl_FragColor=vec4(c,1.);
}`;

export type Look={bloom:number;occlude:number;speed:number;mute?:number;shaft:T.Vector3;sun?:T.Vector3;knee:number};
export const look=():Look=>({bloom:.55,occlude:1,speed:0,shaft:new T.Vector3(.1,.075,.04),knee:.92});
const camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
const project=new T.Vector3();

// Without a graphics card the processor draws every pixel, so start at the lowest quality.
export function emulated(gl:WebGL2RenderingContext){
  const name=String(gl.getParameter(gl.RENDERER)),info=name==="WebKit WebGL"&&gl.getExtension("WEBGL_debug_renderer_info");
  return /swiftshader|llvmpipe|softpipe|basic render/i.test(info?String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)):name);
}

export class Cinema {
  renderer:T.WebGLRenderer;
  capable:boolean;
  small:boolean;
  scene=new T.Scene();
  quad:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;
  main?:T.WebGLRenderTarget;
  shade?:T.WebGLRenderTarget;
  chain:T.WebGLRenderTarget[]=[];
  key="";
  passes:Record<"ao"|"down"|"up"|"mix",T.ShaderMaterial>;
  grade:Grade;
  constructor(renderer:T.WebGLRenderer,small:boolean,light:Grade=grade()){
    this.renderer=renderer;this.small=small;this.grade=light;
    const gl=renderer.getContext();
    this.capable=!!gl.getExtension("EXT_color_buffer_float")||!!gl.getExtension("EXT_color_buffer_half_float");
    const pass=(fragmentShader:string,uniforms:Record<string,T.IUniform>,defines={})=>new T.ShaderMaterial({vertexShader:triangle,fragmentShader,uniforms,defines,depthTest:false,depthWrite:false,toneMapped:false});
    this.passes={
      ao:pass(occlusion,{depth:{value:null},unproject:{value:new T.Matrix4()},size:{value:new T.Vector2()},lens:{value:new T.Vector2()},far:{value:80}},{TAPS:small?6:10}),
      down:pass(down,{map:{value:null},texel:{value:new T.Vector2()},knee:{value:0}}),
      up:pass(up,{map:{value:null},texel:{value:new T.Vector2()}}),
      mix:pass(composite,{map:{value:null},glow:{value:null},shade:{value:null},shadeTexel:{value:new T.Vector2()},bloom:{value:0},occlude:{value:0},
        sun:{value:new T.Vector3()},shaft:{value:new T.Vector3()},speed:{value:0},mute:{value:0},aspect:{value:1},time:{value:0},
        exposure:light.exposure,shadeTint:light.shadeTint,lightTint:light.lightTint}),
    };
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
    this.main=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples,depthTexture,generateMipmaps:false});
    if(ao)this.shade=new T.WebGLRenderTarget(Math.ceil(w/2),Math.ceil(h/2),{format:T.RedFormat,depthBuffer:false,generateMipmaps:false});
    let x=w,y=h;
    for(let i=0;i<(this.small?4:5);i++){
      x=Math.max(2,x>>1);y=Math.max(2,y>>1);
      this.chain.push(new T.WebGLRenderTarget(x,y,{type:T.HalfFloatType,depthBuffer:false,generateMipmaps:false}));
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
      this.run(passes.ao,this.shade);
    }
    const mix=passes.mix.uniforms;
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
    this.run(passes.mix,null);
    renderer.autoClear=clear;
  }
  release(){
    this.main?.depthTexture?.dispose();this.main?.dispose();this.shade?.dispose();
    for(const t of this.chain)t.dispose();
    this.main=this.shade=undefined;this.chain=[];this.key="";
  }
  dispose(){
    this.release();this.quad.geometry.dispose();for(const p of Object.values(this.passes))p.dispose();
  }
}
