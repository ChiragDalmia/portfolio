import * as T from "three";
import {Workshop,lightRig,type PaintKit} from "./rig";
import type {View} from "./view";

export type Angle="room"|"reader"|"object";
type Slot={x:number;y:number};
export type Layout={reader:Slot;object:Slot};

// One still at each selected viewpoint. The active DOM monitor can keep the
// visible canvas and its geometry while the city renders the diorama once.
export function photograph(view:View,canvas:HTMLCanvasElement,scene:T.Scene,camera:T.Camera,width:number,height:number){
  const {renderer}=view;
  const before=renderer.getRenderTarget(),color=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
  const auto=renderer.autoClear;
  const shot=new T.WebGLRenderTarget(width,height,{samples:view.stream.small?0:2});
  const data=new Uint8Array(width*height*4);
  try{
    renderer.autoClear=true;
    renderer.setClearColor(0,0);
    renderer.setRenderTarget(shot);
    renderer.render(scene,camera);
    renderer.readRenderTargetPixels(shot,0,0,width,height,data);
  }finally{
    renderer.setRenderTarget(before);renderer.autoClear=auto;
    renderer.setClearColor(color,alpha);shot.dispose();
  }
  canvas.width=width;canvas.height=height;
  const c=canvas.getContext("2d")!;
  const paper=c.createImageData(width,height);
  for(let y=0;y<height;y++){
    const row=width*(height-y-1)*4;
    paper.data.set(data.subarray(row,row+width*4),y*width*4);
  }
  c.putImageData(paper,0,0);
}

function placard(word:string){
  const canvas=document.createElement("canvas");
  canvas.width=512;canvas.height=160;
  const c=canvas.getContext("2d")!;
  c.fillStyle="#142442";c.fillRect(0,0,512,160);
  c.textAlign="center";c.fillStyle="#ffcf52";c.font="bold 29px monospace";c.fillText("P O R T   5 1 0",256,47);
  c.font="italic 900 70px Arial";c.fillStyle="#fff7db";
  c.fillText(word.toUpperCase(),256,124,485);
  const texture=new T.CanvasTexture(canvas);
  return new T.Mesh(new T.PlaneGeometry(2.491,.796),new T.MeshBasicMaterial({map:texture}));
}
export async function cutaway(view:View,canvas:HTMLCanvasElement,key:string,word:string,angle:Angle,stale:()=>boolean){
  const pet=key==="conservatory";
  await Promise.all([view.stream.model(key),...(pet?[view.stream.model("cat")]:[])]);
  if(stale())return;
  const light=lightRig(),scene=new T.Scene();
  light.haze.value=0;light.casting.value.set(0,0,0,0);
  const shop=new Workshop(view.stream,light);
  shop.begin();
  const room=shop.borrow(key,"room",scene)!;
  const start={x:0,y:0,z:0,yaw:0};
  room.put(start);
  const plaque=placard(word);plaque.position.set(-.241,3.353,-2.719);scene.add(plaque);
  if(pet)shop.borrow("cat","pet",scene)?.put({x:3.234,y:1.332,z:.712,yaw:.32});
  const resident=shop.borrow("avatar","hero",scene,{scarf:view.sim.profile.scarf});
  resident?.put({x:1.314,y:.176,z:1.57,yaw:-2.23});
  resident?.person("idle",.39,0,true);
  const shaded=new T.Mesh(new T.CircleGeometry(.483,16),new T.MeshBasicMaterial({color:"#7a2934",transparent:true,opacity:.44}));
  shaded.position.set(1.313,.174,1.52);shaded.rotation.x=-Math.PI/2;scene.add(shaded);
  try{
    const focus=angle==="room"?new T.Vector3(0,1.86,0):room.socket(angle==="reader"?"Reading":"Object");
    const width=angle==="room"?13.48:6.51;
    const camera=new T.OrthographicCamera(-width/2,width/2,width*.296,-width*.296,.02,45);
    camera.position.copy(room.socket("Camera"));
    if(angle==="reader")camera.position.set(1.057,5.403,8.388);
    if(angle==="object")camera.position.set(4.772,4.711,9.715);
    camera.lookAt(focus);
    const w=view.stream.small?760:1050;
    photograph(view,canvas,scene,camera,w,Math.round(w*.592));
    function slot(name:string){
      const p=room.socket(name).project(camera);
      return {x:(p.x+1)*50,y:(1-p.y)*50};
    }
    return {reader:slot("Reading"),object:slot("Object")};
  }finally{
    plaque.material.map?.dispose();plaque.material.dispose();plaque.geometry.dispose();
    shaded.material.dispose();shaded.geometry.dispose();shop.sweep(true);
  }
}

export async function portrait(view:View,canvas:HTMLCanvasElement,key:string,kit:PaintKit,car:boolean,stale:()=>boolean){
  await view.stream.model(key);
  if(stale())return;
  const scene=new T.Scene(),light=lightRig(),shop=new Workshop(view.stream,light);
  light.haze.value=0;
  shop.begin();
  const rig=shop.borrow(key,"sitter",scene,kit)!;
  rig.put({x:0,y:0,z:0,yaw:car?0:.36});
  if(!car)rig.person("idle",.4,0,true);
  rig.update();
  const width=car?720:360,height=car?400:360,camera=new T.OrthographicCamera(-1,1,1,-1,.1,200);
  if(car){
    camera.position.set(34,17,44);camera.lookAt(0,0,0);camera.updateMatrixWorld();
    const eye=camera.matrixWorldInverse,p=new T.Vector3(),box=new T.Box3(),spots=rig.node.geometry.attributes.position;
    rig.data.joints.forEach((j,n)=>{
      for(let i=j.first;i<j.first+j.count;i++)box.expandByPoint(p.fromBufferAttribute(spots,i).divideScalar(rig.data.scale).applyMatrix4(rig.joints[n].transform).applyMatrix4(eye));
    });
    const middle=box.getCenter(new T.Vector3()),span=box.getSize(p);
    const half=Math.max(span.x*.5,span.y*.5*width/height)*1.13;
    camera.left=middle.x-half;camera.right=middle.x+half;
    camera.top=middle.y+half*height/width;camera.bottom=middle.y-half*height/width;
  }else{
    camera.position.set(0,1.8,6);camera.lookAt(0,1.56,0);
    camera.left=-.62;camera.right=.62;camera.top=.62;camera.bottom=-.62;
  }
  camera.updateProjectionMatrix();
  try{photograph(view,canvas,scene,camera,width,height)}
  finally{shop.sweep(true)}
}
export async function petPortrait(view:View,canvas:HTMLCanvasElement,key:string,yaw:number,stale:()=>boolean){
  await view.stream.model(key);
  if(stale())return;
  const scene=new T.Scene(),shop=new Workshop(view.stream,lightRig());
  shop.begin();
  const pet=shop.borrow(key,"pet",scene)!;
  pet.put({x:0,y:0,z:0,yaw:yaw*Math.PI/180});
  pet.rotate("Head",0,-.125,.11);pet.update();
  const camera=new T.OrthographicCamera(-.81,.81,1.35,-.14,.01,10);
  camera.position.set(0,.92,4);
  camera.lookAt(0,0,0);
  try{photograph(view,canvas,scene,camera,504,464)}
  finally{shop.sweep(true)}
}
