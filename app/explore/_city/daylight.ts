import * as T from "three";
import { clamp,mix,smooth } from "../../../city/spatial";
import { grade } from "../cinema";

export const LAMPS=8;
// Layers: 0 the main view, 1 still objects that cast a shadow, 2 anything
// worth seeing in water, 3 moving objects that cast a shadow, 4 still objects
// too many to redraw every frame.
export const STILL=1,MIRROR=2,MOVING=3,FAR=4;
export const color=(hex:string)=>new T.Color(hex).convertLinearToSRGB();
const linear=(hex:string)=>new T.Color(hex);

let grain:T.DataTexture|undefined;
// One tiling value-noise texture serves paint grain, puddles, ripples and wind.
export function noise(){
  if(grain)return grain;
  const n=128,data=new Uint8Array(n*n*4);
  let seed=5107;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const sum=new Float64Array(n*n),ease=new Float64Array(n);
  // Each channel is four sizes of blotch laid over one another.
  [[4,8,16,32],[8,16,32,64],[16,32,64,128],[4,16,64,128]].forEach((sizes,k)=>{
    sum.fill(0);
    sizes.forEach((cells,l)=>{
      const g=Float64Array.from({length:cells*cells},rand),wide=n/cells,part=[.5,.27,.15,.08][l];for(let i=0;i<n;i++)ease[i]=smooth(i/wide%1);
      for(let y=0;y<n;y++){
        const j=Math.floor(y/wide),p=j*cells,q=(j+1)%cells*cells;
        for(let x=0;x<n;x++){const i=Math.floor(x/wide),e=(i+1)%cells,a=ease[x];sum[y*n+x]+=mix(mix(g[p+i],g[p+e],a),mix(g[q+i],g[q+e],a),ease[y])*part}
      }
    });
    for(let i=0;i<n*n;i++)data[i*4+k]=clamp((sum[i]-.5)*1.5+.5)*255;
  });
  grain=new T.DataTexture(data,n,n);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;
  grain.generateMipmaps=true;grain.needsUpdate=true;
  return grain;
}
export const lightRig=()=>({
  sun:{value:1},sunDir:{value:new T.Vector3(-.4,.7,.6).normalize()},key:{value:new T.Vector3(1.05,.98,.86)},
  skyTop:{value:new T.Vector3(.42,.47,.56)},skyLow:{value:new T.Vector3(.3,.27,.25)},
  mist:{value:new T.Color(.6,.7,.8)},glow:{value:new T.Color(1,.7,.4)},haze:{value:1},
  zenith:{value:new T.Color(.1,.3,.7)},
  wet:{value:0},snow:{value:0},time:{value:0},wind:{value:.4},
  grain:{value:noise() as T.Texture},
  nearMap:{value:null as T.Texture|null},farMap:{value:null as T.Texture|null},
  nearMat:{value:new T.Matrix4()},farMat:{value:new T.Matrix4()},casting:{value:new T.Vector4(0,0,0,0)},
  lamps:{value:Array.from({length:LAMPS},()=>new T.Vector4(0,0,0,0))},lamp:{value:new T.Vector3(1,.62,.27)},
  beam:{value:new T.Vector4(0,0,0,0)},beamDir:{value:new T.Vector3(0,0,1)},
  eye:{value:new T.Vector3()},reach:{value:250},subject:{value:new T.Vector4(0,0,0,0)},
  direct:{value:1},...grade(),
});
export type Light=ReturnType<typeof lightRig>;

const day=linear("#a5d2ee"),dusk=linear("#ffb27c"),dark=linear("#141f45"),grey=linear("#a7b6c4"),greyDark=linear("#1b2438");
const noon=linear("#1674cf"),even=linear("#3f6fc0"),night=linear("#060b22"),cover=linear("#6e87a3");
const amber=linear("#ff8a3a"),pale=linear("#fff0cd"),tmp=new T.Color();
export const rise=5.9,set=18.9;
export function sunAt(hour:number,out=new T.Vector3(),sea=false){
  const t=(hour-rise)/(set-rise),a=t*Math.PI;
  const high=t>=0&&t<=1?.94*Math.sin(a)**1.25:-.5*Math.min(1,(t<0?-t:t-1)*3.2);
  const flat=Math.cos(high);
  // Evening light rakes the front of the Quay rather than hiding behind it.
  return out.set((sea?Math.abs(Math.cos(a)):-Math.cos(a))*flat,Math.sin(high),Math.max(sea&&t<.5?.16:.34,Math.sin(a))*flat).normalize();
}
const real=new T.Vector3(),moon=new T.Vector3(-.42,.68,.6).normalize();
// Sets every light in the scene from the clock and the weather.
export function daylight(u:Light,hour:number,weather:{cover:number;fog:number;rain:number;snow:number;sea?:boolean}){
  sunAt(hour,real,weather.sea);
  const h=real.y,up=smooth((h+.06)/.2),low=1-smooth((h-.1)/.52),golden=smooth((h+.16)/.2)*low;
  const c=weather.cover,clear=1-c;
  u.sun.value=smooth((h+.15)/.3);
  const nightly=1-u.sun.value,direct=smooth((h-.005)/.09);
  u.sunDir.value.copy(direct>.001?real:moon);
  const s=direct>.001?direct*(1.42-.12*golden)*(1-c*.84):smooth((-h-.03)/.14)*.27*(1-c*.7);
  if(direct>.001)u.key.value.set(1.06*s,(.97-.17*golden)*s,(.86-.42*golden)*s);
  else u.key.value.set(.52*s,.72*s,1.25*s);
  const amb=mix(.165,.56,u.sun.value)*(1+.32*c*u.sun.value);
  u.skyTop.value.set(mix(.62,mix(.82,.8,golden),up)*amb,mix(.78,mix(.93,.8,golden),up)*amb,mix(1.5,mix(1.14,1.16,golden),up)*amb);
  u.skyLow.value.set(mix(.55,mix(.78,.98,golden),up)*amb*.78,mix(.55,mix(.72,.7,golden),up)*amb*.78,mix(1.05,mix(.72,.72,golden),up)*amb*.78);
  u.mist.value.copy(dark).lerp(day,u.sun.value).lerp(dusk,golden*.74*clear);
  u.mist.value.lerp(tmp.copy(greyDark).lerp(grey,u.sun.value),c*.82);
  u.glow.value.copy(pale).lerp(amber,golden).multiplyScalar(up*clear*(1+golden*.35));
  u.zenith.value.copy(night).lerp(noon,u.sun.value).lerp(even,golden*.75*u.sun.value);
  u.zenith.value.lerp(tmp.copy(greyDark).lerp(cover,u.sun.value),c*.85);
  u.lamp.value.set(1.9,1.1,.44).multiplyScalar(smooth((.2-h)/.24+c*.16));
  u.exposure.value=mix(1.32,1.02+.03*golden,u.sun.value);
  u.shadeTint.value.set(mix(.93,mix(.975,.985,golden),up),mix(.97,.985,up),mix(1.1,1.045,up));
  u.lightTint.value.set(1.012+.022*golden,1-.004*golden,.985-.035*golden);
  return {up,golden,nightly,height:h,real};
}

const size=new T.Vector3(),look=new T.Matrix4(),q=new T.Quaternion(),centre=new T.Vector3(),back=new T.Vector3(),upward=new T.Vector3(0,1,0),origin=new T.Vector3();
const bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
type Cascade={target:T.WebGLRenderTarget;camera:T.OrthographicCamera;key:string};
export type Caster=T.Mesh&{shade?:T.Material};
export class Shadows {
  renderer:T.WebGLRenderer;light:Light;small:boolean;
  near:Cascade;far:Cascade;
  dir=new T.Vector3();
  constructor(renderer:T.WebGLRenderer,light:Light,small:boolean){
    this.renderer=renderer;this.light=light;this.small=small;
    this.near=this.cascade(small?1024:2048,[STILL,MOVING]);this.far=this.cascade(small?1024:2048,[STILL,FAR]);
    light.nearMap.value=this.near.target.depthTexture;light.farMap.value=this.far.target.depthTexture;
  }
  private cascade(side:number,layers:number[]):Cascade{
    const depthTexture=new T.DepthTexture(side,side,T.UnsignedIntType);
    depthTexture.compareFunction=T.LessEqualCompare;depthTexture.minFilter=depthTexture.magFilter=T.LinearFilter;
    const target=new T.WebGLRenderTarget(side,side,{depthTexture,format:T.RedFormat,generateMipmaps:false});
    // Low quality may never draw this map, yet its sampler still needs a texture.
    this.renderer.initRenderTarget(target);
    const camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
    camera.layers.disableAll();for(const l of layers)camera.layers.enable(l);
    return {target,camera,key:""};
  }
  private aim(c:Cascade,at:T.Vector3,half:number,depth:number,matrix:T.Matrix4){
    const cam=c.camera,texel=half*2/c.target.width;
    look.lookAt(this.dir,origin,upward);q.setFromRotationMatrix(look);
    // Snap the footprint to whole texels in light space: still edges stay still.
    back.copy(at).applyQuaternion(q.clone().invert());
    back.x=Math.round(back.x/texel)*texel;back.y=Math.round(back.y/texel)*texel;
    centre.copy(back).applyQuaternion(q);
    cam.position.copy(centre).addScaledVector(this.dir,depth*.72);cam.quaternion.copy(q);
    cam.left=cam.bottom=-half;cam.right=cam.top=half;cam.near=0;cam.far=depth;
    cam.updateProjectionMatrix();cam.updateMatrixWorld();
    matrix.multiplyMatrices(bias,size.length()?look.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse):look);
  }
  draw(scene:T.Scene,focus:T.Vector3,ahead:T.Vector3,still:Iterable<Caster>,moving:Iterable<Caster>,version:number,near:boolean,high:number){
    size.set(1,1,1);
    const {light,renderer}=this,on=light.key.value.length()>.02;
    light.casting.value.set(0,0,1/this.near.target.width,1/this.far.target.width);
    if(!on)return;
    // Quantized light. A second of game time moves it by less than a texel.
    const d=light.sunDir.value;
    this.dir.set(Math.round(d.x*700)/700,Math.max(.11,Math.round(d.y*700)/700),Math.round(d.z*700)/700).normalize();
    const reach=high>27?430:this.small?150:225;
    const fx=Math.round(focus.x/40)*40,fz=Math.round(focus.z/40)*40;
    const key=[this.dir.x,this.dir.y,this.dir.z].map(n=>n.toFixed(4)).join()+"/"+fx+"/"+fz+"/"+version+"/"+reach;
    const drawFar=this.far.key!==key;
    if(!drawFar&&!near){light.casting.value.y=1;return}
    const swapped:[T.Mesh,T.Material|T.Material[]][]=[];
    const swap=(list:Iterable<Caster>)=>{for(const m of list)if(m.shade){swapped.push([m,m.material]);m.material=m.shade}};
    swap(still);
    if(near)swap(moving);
    const clear=renderer.autoClear;renderer.autoClear=true;
    try{
      if(drawFar){
        this.far.key=key;
        this.aim(this.far,centre.set(fx,Math.min(40,focus.y),fz).clone(),reach,900,light.farMat.value);
        renderer.setRenderTarget(this.far.target);renderer.render(scene,this.far.camera);
      }
      if(near){
        const half=this.small?25:34;
        this.aim(this.near,centre.copy(focus).addScaledVector(ahead,half*.62).clone(),half,460,light.nearMat.value);
        renderer.setRenderTarget(this.near.target);renderer.render(scene,this.near.camera);
      }
    }finally{for(const [m,old] of swapped)m.material=old;renderer.autoClear=clear}
    light.casting.value.x=near?1:0;light.casting.value.y=1;
  }
  dispose(){for(const c of [this.near,this.far]){c.target.depthTexture?.dispose();c.target.dispose()}}
}
