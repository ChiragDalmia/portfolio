import * as T from "./engine";

// Pictures travel as small AVIF files and are packed into the blocks a graphics card reads by the card itself, so a street full of people costs a quarter of the memory and no thread stops to do it.
const cover=`#version 300 es
void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`;
// What one corner of the finished picture holds. COAT is colour and skin, the other is shine and the two slopes of the relief.
const source=`precision highp float;precision highp int;uniform sampler2D paint;uniform sampler2D plain;uniform float layer;uniform float layers;uniform float side;uniform float mip;
float plane(vec2 uv,float k){float s=float(textureSize(plain,0).x)*.5,m=max(0.,log2(s*2./side));uv.y=clamp(uv.y,.5/side,1.-.5/side);return textureLod(plain,vec2(uv.x,(layer*4.+k+uv.y)/(4.*layers)),m).r;}
vec4 read(vec2 uv){
#ifdef COAT
  float m=max(0.,log2(float(textureSize(paint,0).x)/side));vec2 w=vec2(uv.x,(layer+clamp(uv.y,.5/side,1.-.5/side))/layers);return vec4(textureLod(paint,w,m).rgb,plane(uv,0.));
#else
  return vec4(plane(uv,3.),plane(uv,2.),0.,plane(uv,1.));
#endif
}`;
const flat=`#version 300 es
${source}
out vec4 o;void main(){o=read(gl_FragCoord.xy/side);}`;
const block=`#version 300 es
${source}
out uvec4 o;vec4 p[16];
void gather(){vec2 at=floor(gl_FragCoord.xy)*4.;for(int i=0;i<16;i++)p[i]=clamp(read((at+vec2(i&3,i>>2)+.5)/side),0.,1.)*255.;}`;
const s3tc=`${block}
uint five(vec3 c){uvec3 u=uvec3(clamp(c/255.*vec3(31.,63.,31.)+.5,vec3(0.),vec3(31.,63.,31.)));return u.r<<11|u.g<<5|u.b;}
vec3 back(uint c){return vec3(float(c>>11&31u)*255./31.,float(c>>5&63u)*255./63.,float(c&31u)*255./31.);}
void main(){
  gather();vec3 m=vec3(0.);float a=0.,b=255.;for(int i=0;i<16;i++){m+=p[i].rgb;a=max(a,p[i].a);b=min(b,p[i].a);}m/=16.;
  // The line through the colours of the block, found by walking toward it.
  vec3 xx=vec3(0.),xy=vec3(0.);for(int i=0;i<16;i++){vec3 d=p[i].rgb-m;xx+=d*d;xy+=d*d.gbr;}
  vec3 v=xx+.001;for(int i=0;i<4;i++){v=vec3(xx.r*v.r+xy.r*v.g+xy.b*v.b,xy.r*v.r+xx.g*v.g+xy.g*v.b,xy.b*v.r+xy.g*v.g+xx.b*v.b);v/=max(1e-6,max(abs(v.r),max(abs(v.g),abs(v.b))));}
  v/=max(1e-6,length(v));float lo=1e9,hi=-1e9;for(int i=0;i<16;i++){float t=dot(p[i].rgb-m,v);lo=min(lo,t);hi=max(hi,t);}
  float in_=(hi-lo)/24.;uint c0=five(m+v*(hi-in_)),c1=five(m+v*(lo+in_));if(c0<c1){uint t=c0;c0=c1;c1=t;}
  vec3 e0=back(c0),e1=back(c1),d=e0-e1;float q=dot(d,d);uint bits=0u;
  if(c0!=c1)for(int i=0;i<16;i++){int k=int(clamp(dot(p[i].rgb-e1,d)/q*3.+.5,0.,3.));bits|=uint(k==3?0:k==2?2:k==1?3:1)<<uint(i*2);}
  uint A=uint(a+.5),B=uint(b+.5);uvec2 al=uvec2(A|B<<8,0u);
  if(A>B)for(int i=0;i<16;i++){int k=int(clamp((float(A)-p[i].a)/float(A-B)*7.+.5,0.,7.));uint c=k==0?0u:k==7?1u:uint(k+1);int s=16+i*3;if(s<32){al.x|=c<<uint(s);if(s>29)al.y|=c>>uint(32-s);}else al.y|=c<<uint(s-32);}
  o=uvec4(al,c0|c1<<16,bits);
}`;
const etc=`${block}
const ivec2 pairs[8]=ivec2[](ivec2(2,8),ivec2(5,17),ivec2(9,29),ivec2(13,42),ivec2(18,60),ivec2(24,80),ivec2(33,106),ivec2(47,183));
const ivec4 low[16]=ivec4[](ivec4(3,6,9,15),ivec4(3,7,10,13),ivec4(2,5,8,13),ivec4(2,4,6,13),ivec4(3,6,8,12),ivec4(3,7,9,11),ivec4(4,7,8,11),ivec4(3,5,8,11),ivec4(2,6,8,10),ivec4(2,5,8,10),ivec4(2,4,8,10),ivec4(2,5,7,10),ivec4(3,4,7,10),ivec4(1,2,3,10),ivec4(4,6,8,9),ivec4(3,5,7,9));
uint swap(uint v){return v>>24|(v>>8&0xff00u)|(v<<8&0xff0000u)|v<<24;}
float best(vec3 base,int from,bool tall,out int table,out uint hi,out uint lo){
  float win=1e12;table=0;hi=lo=0u;
  for(int t=0;t<8;t++){float sum=0.;uint h=0u,l=0u;
    for(int k=0;k<8;k++){int x=tall?from*2+(k&1):k&3,y=tall?k>>1:from*2+(k>>2),i=y*4+x;float near=1e12;int pick=0;
      for(int j=0;j<4;j++){float s=float((j&1)==0?pairs[t].x:pairs[t].y)*(j>1?-1.:1.);vec3 d=clamp(base+s,0.,255.)-p[i].rgb;float e=dot(d*d,vec3(.3,.59,.11));if(e<near){near=e;pick=j;}}
      sum+=near;uint at=uint(x*4+y);h|=uint(pick>>1)<<at;l|=uint(pick&1)<<at;}
    if(sum<win){win=sum;table=t;hi=h;lo=l;}}
  return win;
}
void main(){
  gather();float win=1e12;uvec2 c=uvec2(0u);
  for(int f=0;f<2;f++){bool tall=f==0;vec3 a=vec3(0.),b=vec3(0.);for(int i=0;i<16;i++){bool one=tall?(i&3)<2:i<8;if(one)a+=p[i].rgb;else b+=p[i].rgb;}a/=8.;b/=8.;
    ivec3 A=ivec3(a/255.*31.+.5),B=ivec3(b/255.*31.+.5),D=B-A;bool near=all(greaterThanEqual(D,ivec3(-4)))&&all(lessThanEqual(D,ivec3(3)));uint head;vec3 u,v;
    if(near){u=vec3((A<<3)|(A>>2));v=vec3((B<<3)|(B>>2));uvec3 E=uvec3(A),F=uvec3(D&7);head=E.r<<27|F.r<<24|E.g<<19|F.g<<16|E.b<<11|F.b<<8|2u;}
    else{A=ivec3(a/17.+.5);B=ivec3(b/17.+.5);u=vec3(A*17);v=vec3(B*17);uvec3 E=uvec3(A),F=uvec3(B);head=E.r<<28|F.r<<24|E.g<<20|F.g<<16|E.b<<12|F.b<<8;}
    int s,t;uint h0,l0,h1,l1;float e=best(u,0,tall,s,h0,l0)+best(v,1,tall,t,h1,l1);if(e<win){win=e;c=uvec2(head|uint(s)<<5|uint(t)<<2|uint(f),(h0|h1)<<16|l0|l1);}}
  float lo=255.,hi=0.;for(int i=0;i<16;i++){lo=min(lo,p[i].a);hi=max(hi,p[i].a);}
  float least=1e12;uvec2 al=uvec2(0u);
  for(int t=0;t<16;t++){float top=float(low[t].w),mul=clamp(floor((hi-lo)/(top*2.-1.)+.5),1.,15.),base=clamp(floor((hi+lo+mul)*.5+.5),0.,255.),sum=0.;uint x=0u,y=0u;
    for(int i=0;i<16;i++){float near=1e12;int pick=0;for(int j=0;j<8;j++){int m=low[t][j&3];float d=clamp(base+float(j<4?-m:m-1)*mul,0.,255.)-p[i].a;if(d*d<near){near=d*d;pick=j;}}
      sum+=near;int s=45-((i&3)*4+(i>>2))*3;uint k=uint(pick);if(s>=32)x|=k<<uint(s-32);else{y|=k<<uint(s);if(s>29)x|=k>>uint(32-s);}}
    if(sum<least){least=sum;al=uvec2(uint(base)<<24|uint(mul)<<20|uint(t)<<16|x,y);}}
  o=uvec4(swap(al.x),swap(al.y),swap(c.x),swap(c.y));
}`;
export class Press {
  gl:WebGL2RenderingContext;kind:number;made=new Map<string,WebGLProgram>();line:Promise<unknown>=Promise.resolve();renderer:T.WebGLRenderer;way:"s3tc"|"etc"|"flat";closed=false;
  constructor(renderer:T.WebGLRenderer,way?:"flat"){
    this.renderer=renderer;const gl=this.gl=renderer.getContext() as WebGL2RenderingContext,a=way?null:gl.getExtension("WEBGL_compressed_texture_s3tc"),b=a||way?null:gl.getExtension("WEBGL_compressed_texture_etc");
    this.kind=a?a.COMPRESSED_RGBA_S3TC_DXT5_EXT:b?(b as {COMPRESSED_RGBA8_ETC2_EAC:number}).COMPRESSED_RGBA8_ETC2_EAC:gl.RGBA8;this.way=a?"s3tc":b?"etc":"flat";
  }
  // Once the graphics card has dropped everything, whatever was still on its way stops here: it belongs to a picture that is gone.
  private async turn(){await breath();if(this.closed)await new Promise<never>(()=>{})}
  private program(coat:boolean){
    const id=this.way+coat,old=this.made.get(id);if(old)return old;const {gl}=this,p=gl.createProgram()!;
    for(const [k,s] of [[gl.VERTEX_SHADER,cover],[gl.FRAGMENT_SHADER,{s3tc,etc,flat}[this.way].replace("300 es\n","300 es\n"+(coat?"#define COAT\n":""))]] as const){const o=gl.createShader(k)!;gl.shaderSource(o,s);gl.compileShader(o);gl.attachShader(p,o)}
    gl.linkProgram(p);this.made.set(id,p);return p;
  }
  // The packing programs are long. Where the card can build them on its own time, the page does not wait.
  private async built(){
    const {gl}=this,slow=gl.getExtension("KHR_parallel_shader_compile"),both=[this.program(true),this.program(false)];gl.flush();if(!slow)return;
    for(const p of both)for(const end=performance.now()+8000;!this.closed&&!gl.isContextLost()&&!gl.getProgramParameter(p,slow.COMPLETION_STATUS_KHR)&&performance.now()<end;)await new Promise(done=>setTimeout(done,16));
  }
  // Room for a stack that is filled one layer at a time, for surfaces that repeat.
  pile(side:number,layers:number){const t=this.shelf(side,layers),{gl}=this;for(const w of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D_ARRAY,w,gl.REPEAT);this.renderer.resetState();const out=this.wrap(t);out.userData.side=side;return out}
  add(paint:ImageBitmap,plain:ImageBitmap,coat:T.Texture,relief:T.Texture,layer:number){return this.press(paint,plain,1,{coat,relief,layer})}
  // The two pictures of a set, both already unpacked, become two stacks of blocks. One stack a turn, so no frame has to wait for more.
  press(paint:ImageBitmap|undefined,plain:ImageBitmap,layers:number,into?:{coat:T.Texture;relief:T.Texture;layer:number}):Promise<{coat:T.Texture;relief:T.Texture}>{
    const next=this.line.then(async()=>{
      await this.turn();await this.built();await this.turn();
      // A tall picture goes over in strips, one a turn.
      const {gl,renderer}=this,load=async(b:ImageBitmap,inner:number,format:number)=>{
        const t=gl.createTexture(),w=b.width,h=b.height,step=Math.max(4,Math.floor(1048576/w));
        for(let y=0;y<h;y+=step){
          gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);if(!y)gl.texStorage2D(gl.TEXTURE_2D,1+Math.floor(Math.log2(Math.max(w,h))),inner,w,h);
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,y);gl.texSubImage2D(gl.TEXTURE_2D,0,0,y,w,Math.min(step,h-y),format,gl.UNSIGNED_BYTE,b);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,0);
          if(y+step>=h){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)}
          renderer.resetState();if(h>step)await this.turn();
        }
        b.close();return t;
      };
      const wide=paint?.width??0,small=plain.width,a=paint&&await load(paint,gl.RGBA8,gl.RGBA),b=await load(plain,gl.R8,gl.RED);await this.turn();
      const coat=this.stack(a??b,b,into?.coat.userData.side??(wide||small),layers,true,into&&[into.coat,into.layer]);renderer.resetState();await this.turn();const relief=this.stack(a??b,b,into?.relief.userData.side??small,layers,false,into&&[into.relief,into.layer]);if(a)gl.deleteTexture(a);gl.deleteTexture(b);renderer.resetState();return {coat,relief};
    });
    this.line=next.catch(()=>{});return next;
  }
  private wrap(out:WebGLTexture){const t=new T.ExternalTexture(out);t.addEventListener("dispose",()=>this.gl.deleteTexture(out));return t}
  private shelf(side:number,layers:number){
    const {gl}=this,out=gl.createTexture();gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D_ARRAY,out);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,Math.log2(side)-(this.way==="flat"?0:1),this.kind,side,side,layers);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    const e=gl.getExtension("EXT_texture_filter_anisotropic");if(e)gl.texParameterf(gl.TEXTURE_2D_ARRAY,e.TEXTURE_MAX_ANISOTROPY_EXT,4);return out;
  }
  private stack(paint:WebGLTexture,plain:WebGLTexture,side:number,layers:number,coat:boolean,into?:[T.Texture,number]){
    const {gl}=this,flat=this.way==="flat",levels=Math.log2(side)-(flat?0:1),p=this.program(coat),out=into?(into[0] as T.ExternalTexture).sourceTexture as WebGLTexture:this.shelf(side,layers),view=gl.createFramebuffer(),n=side/4,u=(k:string)=>gl.getUniformLocation(p,k);
    gl.bindVertexArray(null);gl.useProgram(p);for(const k of [gl.BLEND,gl.DEPTH_TEST,gl.CULL_FACE,gl.SCISSOR_TEST,gl.STENCIL_TEST])gl.disable(k);gl.colorMask(true,true,true,true);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,paint);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,plain);gl.uniform1i(u("paint"),0);gl.uniform1i(u("plain"),1);gl.uniform1f(u("layers"),layers);
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D_ARRAY,out);
    gl.bindFramebuffer(gl.FRAMEBUFFER,view);let cells:WebGLTexture|null=null,wait:WebGLBuffer|null=null;
    if(!flat){cells=gl.createTexture();gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,cells);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32UI,n,n);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,cells,0);wait=gl.createBuffer();gl.bindBuffer(gl.PIXEL_PACK_BUFFER,wait);gl.bufferData(gl.PIXEL_PACK_BUFFER,n*n*16,gl.STREAM_COPY);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);gl.activeTexture(gl.TEXTURE2)}
    for(let l=0;l<layers;l++)for(let m=0;m<levels;m++){
      const s=side>>m;gl.uniform1f(u("layer"),l);gl.uniform1f(u("side"),s);
      if(flat){gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,out,m,l+(into?.[1]??0));gl.viewport(0,0,s,s);gl.drawArrays(gl.TRIANGLES,0,3);continue}
      const k=s/4;gl.viewport(0,0,k,k);gl.drawArrays(gl.TRIANGLES,0,3);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,wait);gl.readPixels(0,0,k,k,gl.RGBA_INTEGER,gl.UNSIGNED_INT,0);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
      gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,wait);gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY,m,0,0,l+(into?.[1]??0),s,s,1,this.kind,k*k*16,0);gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(view);if(cells)gl.deleteTexture(cells);if(wait)gl.deleteBuffer(wait);
    return into?into[0]:this.wrap(out);
  }
}
const breath=()=>new Promise(done=>setTimeout(done));
