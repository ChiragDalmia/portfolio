import * as T from "./engine";
import { clamp,mix,smooth } from "../../../city/spatial";
import { grade } from "./engine";

export const LAMPS=8,BEAMS=3;
// Layers: 0 the view, 1 still casters, 2 seen in water, 3 moving casters, 4 still casters too many to redraw every frame.
export const STILL=1,MIRROR=2,MOVING=3,FAR=4;
export const color=(hex:string)=>new T.Color(hex).convertLinearToSRGB();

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
  sun:{value:1},sunDir:{value:new T.Vector3(-.4,.7,.6).normalize()},key:{value:new T.Vector3(2.8,2.6,2.3)},
  skyTop:{value:new T.Vector3(.42,.47,.56)},skyLow:{value:new T.Vector3(.3,.27,.25)},
  mist:{value:new T.Color(.6,.7,.8)},glow:{value:new T.Color(1,.7,.4)},haze:{value:1},
  zenith:{value:new T.Color(.1,.3,.7)},
  // Fog and rain: where the fog is thickest, how much there is, and how hard it rains.
  wet:{value:0},murk:{value:new T.Vector4(-142,476,0,0)},time:{value:0},wind:{value:.4},
  grain:{value:noise() as T.Texture},
  nearMap:{value:null as T.Texture|null},farMap:{value:null as T.Texture|null},
  nearMat:{value:new T.Matrix4()},farMat:{value:new T.Matrix4()},casting:{value:new T.Vector4(0,0,0,0)},
  lamps:{value:Array.from({length:LAMPS},()=>new T.Vector4(0,0,0,0))},lamp:{value:new T.Vector3(1,.62,.27)},
  beam:{value:Array.from({length:BEAMS},()=>new T.Vector4(0,0,0,0))},beamDir:{value:Array.from({length:BEAMS},()=>new T.Vector3(0,0,1))},
  eye:{value:new T.Vector3()},reach:{value:250},subject:{value:new T.Vector4(0,0,0,0)},
  // The face of the house he has his back to, while the lens is in there: which way it looks and how far out it is, then the middle of the house, half its length and the ground.
  wall:{value:new T.Vector4(0,0,0,0)},plot:{value:new T.Vector4(0,0,0,0)},
  direct:{value:1},...grade(),
});
export type Light=ReturnType<typeof lightRig>;

const day=new T.Color(.82,1,1.2),dusk=new T.Color(1.06,.69,.4),dark=new T.Color(.03,.036,.062),grey=new T.Color(.52,.57,.62),greyDark=new T.Color(.024,.028,.042);
const noon=new T.Color(.15,.34,.78),even=new T.Color(.25,.4,.58),night=new T.Color(.005,.009,.026),cover=new T.Color(.26,.31,.38);
const amber=new T.Color(1.5,.62,.16),pale=new T.Color(1,.92,.76),tmp=new T.Color();
export const rise=5.9,set=18.9;
// Over the sea it comes up left of the pier, and goes down to the right of where the day begins.
export function sunAt(hour:number,out=new T.Vector3(),sea=false){
  const t=(hour-rise)/(set-rise),a=t*Math.PI;
  const high=t>=0&&t<=1?.94*Math.sin(a)**1.25:-.5*Math.min(1,(t<0?-t:t-1)*3.2);
  const flat=Math.cos(high);
  return out.set((sea?Math.abs(Math.cos(a)):-Math.cos(a))*flat,Math.sin(high),(sea&&t<.5?mix(-1,Math.sin(a),smooth(t*2)):Math.max(.34,Math.sin(a)))*flat).normalize();
}
const real=new T.Vector3(),moon=new T.Vector3(-.42,.68,.6).normalize();
// Sets every light in the scene from the clock and the weather.
export function daylight(u:Light,hour:number,weather:{cover:number;sea?:boolean}){
  sunAt(hour,real,weather.sea);
  const h=real.y,up=smooth((h+.06)/.2),low=1-smooth((h-.1)/.52),golden=smooth((h+.16)/.2)*low;
  const c=weather.cover,clear=1-c;
  u.sun.value=smooth((h+.15)/.3);
  const nightly=1-u.sun.value,direct=smooth((h-.005)/.09);
  u.sunDir.value.copy(direct>.001?real:moon);
  // Low sun crosses more air, so it loses its blue long before its strength.
  const s=direct>.001?direct*(3.1-.5*golden)*(1-c*.97):smooth((-h-.03)/.14)*.15*(1-c*.7);
  if(direct>.001)u.key.value.set(s,(.92-.28*golden)*s,(.8-.5*golden)*s);
  else u.key.value.set(.55*s,.74*s,1.1*s);
  const amb=mix(.08,.8,u.sun.value)*(1+.3*c*u.sun.value);
  u.skyTop.value.set(mix(.62,mix(.76,.84,golden),up)*amb,mix(.8,mix(.94,.84,golden),up)*amb,mix(1.45,mix(1.12,1.02,golden),up)*amb);
  u.skyLow.value.set(mix(.6,mix(.66,.72,golden),up)*amb,mix(.58,mix(.6,.5,golden),up)*amb,mix(.9,mix(.52,.4,golden),up)*amb);
  u.mist.value.copy(dark).lerp(day,u.sun.value).lerp(dusk,golden*.74*clear);
  u.mist.value.lerp(tmp.copy(greyDark).lerp(grey,u.sun.value),c*.82);
  u.glow.value.copy(pale).lerp(amber,golden).multiplyScalar(up*clear*(1+golden*.35));
  u.zenith.value.copy(night).lerp(noon,u.sun.value).lerp(even,golden*.75*u.sun.value);
  u.zenith.value.lerp(tmp.copy(greyDark).lerp(cover,u.sun.value),c*.85);
  u.lamp.value.set(1.55,1.1,.64).multiplyScalar(smooth((.2-h)/.24+c*.16));
  // The eye opens up after dark, though never enough to turn night into day.
  u.exposure.value=mix(2.3,1.06-.02*golden,u.sun.value);
  return {up,golden,nightly,real};
}

const look=new T.Matrix4(),q=new T.Quaternion(),centre=new T.Vector3(),back=new T.Vector3(),upward=new T.Vector3(0,1,0),origin=new T.Vector3();
const bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
type Cascade={target:T.WebGLRenderTarget;camera:T.OrthographicCamera;key:string};
export type Caster=T.Mesh&{shade?:T.Material;parts?:number[];trim?:boolean};
// The runs of a tile's squares that a camera can see, in one matrix from the world to its picture.
export function inside(parts:number[],m:ArrayLike<number>){
  const runs:{start:number;count:number;materialIndex:number}[]=[];
  for(let i=0;i<parts.length;i+=8){
    const x=(parts[i+2]+parts[i+5])/2,y=(parts[i+3]+parts[i+6])/2,z=(parts[i+4]+parts[i+7])/2,a=parts[i+5]-x,b=parts[i+6]-y,c=parts[i+7]-z;
    let seen=true;for(let k=0;k<2&&seen;k++)for(const s of [-1,1]){const p=m[3]+s*m[k],q=m[7]+s*m[k+4],r=m[11]+s*m[k+8];if(p*x+q*y+r*z+m[15]+s*m[k+12]+Math.abs(p)*a+Math.abs(q)*b+Math.abs(r)*c<0)seen=false}
    if(!seen)continue;const last=runs[runs.length-1];if(last&&last.start+last.count===parts[i])last.count+=parts[i+1];else runs.push({start:parts[i],count:parts[i+1],materialIndex:0});
  }
  return runs;
}
// A tile in the picture draws from its first square in sight to its last.
export function pare(mesh:Caster,parts:number[]){
  mesh.parts=parts;
  mesh.onBeforeRender=(_r,_s,eye)=>{
    const g=mesh.geometry;if(!(eye as T.PerspectiveCamera).isPerspectiveCamera){g.setDrawRange(0,Infinity);return}
    const runs=inside(parts,look.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse).elements),last=runs[runs.length-1];g.setDrawRange(runs[0]?.start??0,last?last.start+last.count-runs[0].start:0);
  };
}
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
    matrix.multiplyMatrices(bias,look.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
  }
  // With nothing that moves to draw, high in the air, the map close by is left out. Whatever is drawn in it without its own shade would read the very map it draws.
  draw(scene:T.Scene,focus:T.Vector3,ahead:T.Vector3,still:Iterable<Caster>,moving:Iterable<Caster>|undefined,version:number,level:number,high:number,room=0){
    const {light,renderer}=this,on=light.key.value.length()>.02,near=!!moving&&level<5,all=level<3||room>0;
    light.casting.value.set(0,0,1/this.near.target.width,1/this.far.target.width);
    // The very first time it goes on in the dark as well, so the shadow shaders are built while the page loads.
    if(!on&&this.far.key)return;
    // Quantized light. A second of game time moves it by less than a texel.
    const d=light.sunDir.value;
    this.dir.set(Math.round(d.x*700)/700,Math.max(.07,Math.round(d.y*700)/700),Math.round(d.z*700)/700).normalize();
    const reach=room?room*2.4:high>27?430:this.small?150:225;
    const fx=Math.round(focus.x/40)*40,fz=Math.round(focus.z/40)*40;
    const key=[this.dir.x,this.dir.y,this.dir.z].map(n=>n.toFixed(4)).join()+"/"+fx+"/"+fz+"/"+version+"/"+reach;
    const drawFar=this.far.key!==key;
    if(!drawFar&&!near){light.casting.value.y=1;return}
    const swapped:[T.Mesh,T.Material|T.Material[]][]=[];
    const swap=(list:Iterable<Caster>)=>{for(const m of list)if(m.shade){swapped.push([m,m.material]);m.material=m.shade}};
    swap(still);
    if(moving&&near)swap(moving);
    const clear=renderer.autoClear;renderer.autoClear=true;
    try{
      if(drawFar){
        this.far.key=key;
        this.aim(this.far,centre.set(room?focus.x:fx,room?focus.y:Math.min(40,focus.y),room?focus.z:fz).clone(),reach,900,light.farMat.value);
        const fine=[...still].filter(m=>m.trim&&m.visible);for(const m of fine)m.visible=false;
        renderer.setRenderTarget(this.far.target);renderer.render(scene,this.far.camera);for(const m of fine)m.visible=true;
      }
      if(near){
        // Lower down only what moves is drawn again, close by: without a shadow of their own people hang in the air.
        const half=room||(all?this.small?21:34:13);if(all)this.near.camera.layers.enable(STILL);else this.near.camera.layers.disable(STILL);
        this.aim(this.near,centre.copy(focus).addScaledVector(ahead,room?0:half*.62).clone(),half,460,light.nearMat.value);
        look.multiplyMatrices(this.near.camera.projectionMatrix,this.near.camera.matrixWorldInverse);
        for(const m of still)if(m.parts&&m.shade){m.geometry.groups=inside(m.parts,look.elements);m.material=[m.shade]}
        renderer.setRenderTarget(this.near.target);renderer.render(scene,this.near.camera);
      }
    }finally{for(const [m,old] of swapped)m.material=old;for(const m of still)if(m.parts)m.geometry.groups=[];renderer.autoClear=clear}
    light.casting.value.x=near?all?1:.5:0;light.casting.value.y=1;
  }
  dispose(){for(const c of [this.near,this.far]){c.target.depthTexture?.dispose();c.target.dispose()}}
}
