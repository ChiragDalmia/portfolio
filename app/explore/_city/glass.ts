import * as T from "./engine";
import type { Room } from "../../../city/rooms";

const at=new T.Vector3(),n=new T.Vector3(),to=new T.Vector3(),plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4(),bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
// The looking glasses on the back wall of a room. They hang in one line, so one picture of the room does for all of them.
export class Glass {
  group=new T.Group();target?:T.WebGLRenderTarget;camera=new T.PerspectiveCamera();
  material=new T.ShaderMaterial({uniforms:{seen:{value:null as T.Texture|null},onto:{value:new T.Matrix4()}},
    vertexShader:"uniform mat4 onto;varying vec4 at;void main(){vec4 w=modelMatrix*vec4(position,1.);at=onto*w;gl_Position=projectionMatrix*viewMatrix*w;}",
    // Old glass: a little green, a little dark, and never sharper than the room.
    fragmentShader:"uniform sampler2D seen;varying vec4 at;void main(){gl_FragColor=vec4(texture2DProj(seen,at).rgb*vec3(.86,.9,.87)+.004,1.);}"});
  set(room?:Room){
    for(const m of this.group.children)(m as T.Mesh).geometry.dispose();this.group.clear();
    for(const t of room?.layout.things??[])if(t.as==="mirror"){const m=new T.Mesh(new T.PlaneGeometry(t.w,t.h),this.material);m.position.set(-t.x,t.y+t.h/2,t.z-.04);m.rotation.y=Math.PI;this.group.add(m)}
  }
  // What the glass shows from where the lens is, before the room itself is drawn.
  draw(renderer:T.WebGLRenderer,scene:T.Scene,eye:T.PerspectiveCamera,wide:number,tall:number){
    const first=this.group.children[0];if(!first)return;first.updateWorldMatrix(true,false);at.setFromMatrixPosition(first.matrixWorld);n.set(0,0,1).transformDirection(first.matrixWorld);
    const far=to.copy(eye.position).sub(at).dot(n);if(far<.05)return;
    const w=Math.max(2,Math.round(wide*.7)),h=Math.max(2,Math.round(tall*.7)),{camera}=this;if(this.target?.width!==w||this.target.height!==h){this.target?.dispose();this.target=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,samples:2});this.material.uniforms.seen.value=this.target.texture}
    camera.position.copy(eye.position).addScaledVector(n,-2*far);camera.up.set(0,1,0).applyQuaternion(eye.quaternion).reflect(n);camera.lookAt(eye.getWorldDirection(to).reflect(n).add(camera.position));camera.near=eye.near;camera.far=40;camera.projectionMatrix.copy(eye.projectionMatrix);camera.updateMatrixWorld();
    (this.material.uniforms.onto.value as T.Matrix4).copy(bias).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    // The near plane lies in the glass, or the wall behind it would be all there is to see.
    plane.setFromNormalAndCoplanarPoint(n,at.addScaledVector(n,.02)).applyMatrix4(camera.matrixWorldInverse);clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    const p=camera.projectionMatrix.elements;q.set((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1,(1+p[10])/p[14]);clip.multiplyScalar(2/clip.dot(q));p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1;p[14]=clip.w;camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    this.group.visible=false;renderer.setRenderTarget(this.target);renderer.render(scene,camera);renderer.setRenderTarget(null);this.group.visible=true;
  }
  dispose(){this.set();this.target?.dispose();this.material.dispose()}
}
