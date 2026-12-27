import * as T from "three";
import { finish } from "./cinema";

// One pooled, instanced draw for every puff, spark, drop and leaf in a scene.
export type Puff={x:number;y:number;z:number;vx?:number;vy?:number;vz?:number;life?:number;size?:number;grow?:number;
  color?:string;alpha?:number;gravity?:number;drag?:number;shape?:0|1|2|3|4;glow?:number;spin?:number;floor?:number};
const paint=new T.Color();
const palette=new Map<string,[number,number,number]>();
const rgb=(hex:string)=>{
  let c=palette.get(hex);
  if(!c){paint.set(hex);c=[paint.r,paint.g,paint.b];palette.set(hex,c)}
  return c;
};
export type Air={key:{value:T.Vector3};skyTop:{value:T.Vector3};direct:{value:number}}&{exposure:T.IUniform};
export class Particles {
  max:number;n=0;next=0;
  state:Float32Array;// x y z vx vy vz age life size grow gravity drag alpha spin floor
  at:T.InstancedBufferAttribute;look:T.InstancedBufferAttribute;tint:T.InstancedBufferAttribute;
  mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>;
  base:Float32Array;kind:Float32Array;
  constructor(scene:T.Scene,light:Air,max=420){
    this.max=max;this.state=new Float32Array(max*15);this.base=new Float32Array(max*4);this.kind=new Float32Array(max);
    const g=new T.InstancedBufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);
    const dynamic=(size:number)=>{const a=new T.InstancedBufferAttribute(new Float32Array(max*size),size);a.setUsage(T.DynamicDrawUsage);return a};
    this.at=dynamic(4);this.look=dynamic(4);this.tint=dynamic(4);
    g.setAttribute("spot",this.at);g.setAttribute("look",this.look);g.setAttribute("tint",this.tint);
    const {key,skyTop,direct,exposure}=light;
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,
      uniforms:{key,skyTop,direct,exposure},
      vertexShader:`
        attribute vec4 spot;attribute vec4 look;attribute vec4 tint;
        varying vec2 uv0;varying vec4 ink;varying vec2 kind;varying float soft;varying float seed;varying float top;
        void main(){
          uv0=position.xy;ink=tint;kind=look.xy;
          vec4 eye=viewMatrix*vec4(spot.xyz,1.);
          float c=cos(look.z),s=sin(look.z);
          vec2 p=vec2(position.x*c-position.y*s,position.x*s+position.y*c);
          if(look.x>1.5&&look.x<3.5)p.x*=.55+.45*sin(look.z*2.3);
          eye.xy+=p*spot.w;top=p.y;
          gl_Position=projectionMatrix*eye;
          // A scrap or a spark up against the lens would be a coloured blot over the picture.
          ink.a*=look.x>.5?smoothstep(1.6,4.5,-eye.z):smoothstep(.8,5.,-eye.z);seed=fract(look.z*1.7+tint.a*13.)*40.;
          // Smoke thins out where it meets the ground instead of being cut.
          float up=spot.y+(p.x*viewMatrix[1][0]+p.y*viewMatrix[1][1])*spot.w-look.w;
          soft=look.x<.5?up/(spot.w*.9+.02):1.;
        }`,
      fragmentShader:`
        varying vec2 uv0;varying vec4 ink;varying vec2 kind;varying float soft;varying float seed;varying float top;
        // Smoke and dust are torn at the edges and thicker in places, and come apart as they age.
        float dot2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float cloud(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(dot2(i),dot2(i+vec2(1,0)),f.x),mix(dot2(i+vec2(0,1)),dot2(i+vec2(1,1)),f.x),f.y);}
        uniform vec3 key;uniform vec3 skyTop;uniform float direct;
        ${finish}
        void main(){
          float d=length(uv0),a=ink.a*smoothstep(0.,1.,soft);
          if(kind.x<.5){float n=cloud(uv0*1.9+seed)*.62+cloud(uv0*4.3-seed)*.38;a*=smoothstep(.0,.8,1.-d+(n-.5)*(.8+kind.x*2.4)-kind.x*.5)*(.35+n*.95);}
          else if(kind.x<1.5)a*=smoothstep(1.,.3,d);
          else if(kind.x<2.5)a*=step(abs(uv0.y),.6);
          // A handful of drops thrown together, which come apart as it widens.
          else if(kind.x>3.5){vec2 p=uv0*7.+seed,i=floor(p);float h=dot2(i);a*=smoothstep(1.,.1,d+(cloud(uv0*2.3+seed)-.5)*1.1)*(smoothstep(.04+.34*h*h*h,.01,length(fract(p)-.5-(vec2(h,dot2(i+7.))-.5)*.6))*1.3+.1);}
          // A splinter of glass or paint: a crooked triangle that catches the light as it turns.
          else a*=step(-.7,uv0.y)*step(uv0.y*.8+abs(uv0.x+uv0.y*.35)*1.7,.62);
          if(a<.004)discard;
          float form=.8+.32*top;
          vec3 c=ink.rgb*((key*.4+skyTop)*form*(1.-min(1.,kind.y))+kind.y*3.4);
          gl_FragColor=vec4(direct>.5?finish(c):c,a);
        }`}));
    this.mesh.frustumCulled=false;this.mesh.renderOrder=5;g.instanceCount=0;scene.add(this.mesh);
  }
  add(p:Puff){
    const i=this.n<this.max?this.n++:this.next++%this.max;
    const s=this.state,j=i*15;
    s[j]=p.x;s[j+1]=p.y;s[j+2]=p.z;s[j+3]=p.vx??0;s[j+4]=p.vy??0;s[j+5]=p.vz??0;
    s[j+6]=0;s[j+7]=p.life??.7;s[j+8]=p.size??.12;s[j+9]=p.grow??0;s[j+10]=p.gravity??0;s[j+11]=p.drag??1.5;s[j+12]=p.alpha??.6;s[j+13]=p.spin??0;s[j+14]=p.floor??-1e4;
    const [r,g,b]=rgb(p.color??"#e8d8bd");
    this.base[i*4]=r;this.base[i*4+1]=g;this.base[i*4+2]=b;this.base[i*4+3]=p.glow??0;this.kind[i]=p.shape??0;
  }
  // Clears the smoke round a point so what happens there is seen.
  hush(x:number,z:number,r:number,life:number){const s=this.state;for(let i=0;i<this.n;i++){const j=i*15;if(!this.kind[i]&&Math.hypot(s[j]-x,s[j+2]-z)<r)s[j+7]=Math.min(s[j+7],s[j+6]+life)}}
  burst(count:number,make:(i:number,rand:()=>number)=>Puff){for(let i=0;i<count;i++)this.add(make(i,Math.random))}
  step(dt:number){
    const s=this.state,at=this.at.array as Float32Array,look=this.look.array as Float32Array,tint=this.tint.array as Float32Array;
    for(let i=0;i<this.n;){
      const j=i*15;
      s[j+6]+=dt;
      if(s[j+6]>=s[j+7]){
        const last=--this.n;
        if(last!==i){
          s.copyWithin(j,last*15,last*15+15);this.base.copyWithin(i*4,last*4,last*4+4);this.kind[i]=this.kind[last];
        }
        continue;
      }
      const f=Math.exp(-s[j+11]*dt);
      s[j+3]*=f;s[j+4]=s[j+4]*f-s[j+10]*dt;s[j+5]*=f;
      // The breeze takes hold of smoke as it thins.
      if(!this.kind[i])s[j]-=s[j+6]*dt*.5;s[j]+=s[j+3]*dt;s[j+1]+=s[j+4]*dt;s[j+2]+=s[j+5]*dt;
      if(s[j+1]<s[j+14]){s[j+1]=s[j+14];s[j+4]*=-.32;s[j+3]*=.6;s[j+5]*=.6}
      const u=s[j+6]/s[j+7],k=i*4;
      at[k]=s[j];at[k+1]=s[j+1];at[k+2]=s[j+2];at[k+3]=s[j+8]+s[j+9]*Math.sqrt(u);
      look[k]=this.kind[i]||u*.45;look[k+1]=this.base[k+3];look[k+2]=i*2.4+s[j+13]*s[j+6];look[k+3]=s[j+14];
      tint[k]=this.base[k];tint[k+1]=this.base[k+1];tint[k+2]=this.base[k+2];
      tint[k+3]=s[j+12]*Math.min(1,Math.max(u,s[j+6]*.9)*9)*(1-u)*(1+u*.6);
      i++;
    }
    this.mesh.geometry.instanceCount=this.n;this.mesh.visible=this.n>0;
    if(this.n)for(const a of [this.at,this.look,this.tint]){a.clearUpdateRanges();a.addUpdateRange(0,this.n*4);a.needsUpdate=true}
  }
  dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose()}
}
