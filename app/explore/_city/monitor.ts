import * as T from "three";
import type { Drawable,DrawableGL } from "./native";

// Three r187's HTMLTexture expects the previous canvas API. Only this adapter
// calls the revised subimage uploader. A focused screen is front-facing.
export function monitor(renderer:T.WebGLRenderer,canvas:Drawable) {
  const gl=renderer.getContext() as DrawableGL;
  const texture=gl.createTexture();
  if(!texture)throw new Error("No texture allocation");
  const external=new T.ExternalTexture(texture);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,5);
  camera.position.z=1;
  const quad=new T.PlaneGeometry(2,2);
  const material=new T.ShaderMaterial({uniforms:{face:{value:external}},depthTest:false,depthWrite:false,
    vertexShader:"varying vec2 v; void main(){v=vec2(uv.x,1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:"uniform sampler2D face;varying vec2 v;void main(){vec4 c=texture2D(face,v);gl_FragColor=vec4(mix(vec3(.0667,.1255,.2196),c.rgb,c.a),1.);}"});
  const screen=new T.Mesh(quad,material);
  scene.add(screen);
  let width=0,height=0;
  const project=(x:number,y:number)=>{
    const q=new T.Vector3(x,y,0).applyMatrix4(screen.matrixWorld).project(camera);
    return {x:(q.x+1)*canvas.clientWidth*.5,y:(1-q.y)*canvas.clientHeight*.5};
  };
  return {
    render(element:HTMLElement){
      const resolution=canvas.getElementImageDefaultSize(element);
      const w=Math.ceil(resolution.width),h=Math.ceil(resolution.height);
      if(w<1||h<1||w>769||h>433||gl.isContextLost())throw new Error("Screen too large or lost");
      const unit=gl.getParameter(gl.ACTIVE_TEXTURE);
      gl.activeTexture(gl.TEXTURE0);
      const previous=gl.getParameter(gl.TEXTURE_BINDING_2D);
      const flipped=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
      const premult=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
      try{
        gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
        if(width!==w||height!==h){
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
          width=w;height=h;
        }
        gl.texElementSubImage2D(gl.TEXTURE_2D,0,0,0,element);
        if(gl.getError()!==gl.NO_ERROR)throw new Error("Screen upload failed");
      }finally{
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,flipped);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,premult);
        gl.bindTexture(gl.TEXTURE_2D,previous);gl.activeTexture(unit);
        renderer.resetState();
      }
      renderer.setViewport(0,0,canvas.width,canvas.height);
      renderer.render(scene,camera);
      const tl=project(-1,1),tr=project(1,1),bl=project(-1,-1);
      const canvasTransform=new DOMMatrix([
        (tr.x-tl.x)/element.offsetWidth,(tr.y-tl.y)/element.offsetWidth,
        (bl.x-tl.x)/element.offsetHeight,(bl.y-tl.y)/element.offsetHeight,tl.x,tl.y]);
      canvas.updateElementGeometry(element,{canvasTransform});
    },
    dispose(){
      screen.removeFromParent();material.dispose();quad.dispose();external.dispose();gl.deleteTexture(texture);renderer.resetState();
    },
  };
}
