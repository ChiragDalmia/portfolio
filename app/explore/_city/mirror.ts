import * as T from "../core.js";
import { MIRROR } from "./daylight";
import type { Mirrored } from "./rig";

const normal=new T.Vector3(0,1,0),target=new T.Vector3(),forward=new T.Vector3(),plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4();
const bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
// One planar reflection feeds the sea and, in rain, the streets.
export class Mirror {
  target?:T.WebGLRenderTarget;
  camera=new T.PerspectiveCamera();
  light:Mirrored;
  constructor(light:Mirrored){this.light=light;this.camera.layers.set(MIRROR)}
  draw(renderer:T.WebGLRenderer,scene:T.Scene,eye:T.PerspectiveCamera,height:number,width:number,tall:number){
    const w=Math.max(2,width>>1),h=Math.max(2,tall>>1),{light,camera}=this;
    if(!this.target||this.target.width!==w||this.target.height!==h){
      this.target?.dispose();
      this.target=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,generateMipmaps:false});
    }
    eye.getWorldDirection(forward);
    camera.position.set(eye.position.x,2*height-eye.position.y,eye.position.z);
    camera.up.set(0,1,0).applyQuaternion(eye.quaternion).reflect(normal);
    camera.lookAt(target.copy(camera.position).add(forward.reflect(normal)));
    camera.near=eye.near;camera.far=eye.far;
    camera.projectionMatrix.copy(eye.projectionMatrix);camera.updateMatrixWorld();
    light.mirrorMat.value.copy(bias).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    // Oblique near plane keeps anything under the surface out of the picture.
    plane.setFromNormalAndCoplanarPoint(normal,target.set(0,height+.02,0)).applyMatrix4(camera.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    const p=camera.projectionMatrix.elements;
    q.set((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1,(1+p[10])/p[14]);
    clip.multiplyScalar(2/clip.dot(q));
    p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1;p[14]=clip.w;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    light.mirror.value=null;light.mirrorOn.value=0;
    // Where nothing is reflected the water shows its own sky.
    const alpha=renderer.getClearAlpha();
    renderer.setClearAlpha(0);renderer.setRenderTarget(this.target);renderer.render(scene,camera);renderer.setClearAlpha(alpha);
    light.mirror.value=this.target.texture;light.mirrorOn.value=1;
  }
  rest(){this.light.mirrorOn.value=0}
  dispose(){this.target?.dispose();this.target=undefined;this.light.mirror.value=null}
}
