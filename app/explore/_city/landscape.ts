import * as T from "three";
import { Mesh, shade,type XYZ } from "../../../city/mesh";
import { baseGround } from "../../../city/terrain";
import type { Place,TileData } from "../../../city/atlas";
import { clamp,corner,distance,offset,rad,tile,type Point } from "../../../city/spatial";
import type { Stream } from "./stream";
import type { Simulation } from "../../../city/sim";
import {geometry,paintMaterial,streetsMaterial,type Light} from "./rig";

function plant(kind:number) {
  const m=new Mesh();
  const bark="#744639";
  if(kind===3) {
    for(let j=0;j<4;j++){
      const x=Math.sin(j*1.51)*.34,z=Math.cos(j*1.51)*.37;
      m.cylinder(x,.21,z,.12,.41,"#469350",4,.066);
      m.cylinder(x,.463,z,.144,.102,j%2?"#ffb23b":"#f25157",5,.069);
    }
  } else {
    m.cylinder(0,1.685,0,.313,3.52,bark,6,.184);
    if(kind===2){
      for(let n=0;n<3;n++){
        m.cylinder(0,2.91+n*1.65,0,2.06-.32*n,3.76-.38*n,"#27685c",7,0);
        m.cylinder(0,3.23+n*1.65,0,1.74-.34*n,3.31-.36*n,"#e1f0ff",7,0);
      }
    }else{
      const colors=kind===0?["#31725a","#50a358","#7ec456","#94c94d"]:["#b53629","#e54828","#ff7028","#ffac33"];
      for(const [n,[x,y,z,r]] of [[0,4.67,0,2.33],[-1.44,4.06,.27,1.277],[.91,5.14,-.944,1.566],[.432,6.483,.08,1.541]].entries()){
        const c=colors[n];
        m.cylinder(x,y-r*.38,z,r*.65,r*.79,shade(c,.84),7,r);
        m.cylinder(x,y+r*.33,z,r,r*.66,c,7,r*.776);
        m.cylinder(x,y+r*.81,z,r*.776,r*.376,shade(c,1.12),7,.36*r);
      }
    }
  }
  return geometry(m.build());
}
const mat=new T.Matrix4();
type Chunk={node:T.Group;mask:T.DataTexture;material:T.ShaderMaterial;g:T.BufferGeometry;trees:T.InstancedMesh[];tris:number};
function poster(p:Place) {
  if(p.prefab==="stop")return p.label.toUpperCase();
  if(p.prefab==="dispatch")return "FLEETVIEW";
  if(p.content==="quicture")return "QUICTURE  /  510";
  return p.label.toUpperCase();
}
// A single text atlas, and one transparent draw call per visible block. The
// original text stays in the guide and in the keyboard-readable map list.
class Letters {
  tex:T.CanvasTexture;
  mat:T.MeshBasicMaterial;
  keys=new Map<string,number>();
  constructor(stream:Stream,display:string){
    const c=document.createElement("canvas");c.width=1024;c.height=1024;
    const g=c.getContext("2d")!;
    const places=stream.atlas.places.filter(p=>p.kind==="building"||p.prefab==="stop");
    places.forEach((p,i)=>{
      this.keys.set(p.id,i);
      const x=i%4*256,y=Math.floor(i/4)*56;
      g.save();g.translate(x+128,y+28);
      g.fillStyle=p.prefab==="dispatch"?"#fff4cf":p.prefab==="stop"?"#ffcd58":"#fff1ce";
      g.font="italic 800 45px "+display;
      g.textAlign="center";g.textBaseline="middle";
      g.fillText(poster(p),0,1,239);
      g.restore();
    });
    this.tex=new T.CanvasTexture(c);this.tex.colorSpace=T.SRGBColorSpace;
    this.tex.minFilter=T.LinearMipmapLinearFilter;this.tex.anisotropy=2;
    this.mat=new T.MeshBasicMaterial({map:this.tex,transparent:true,alphaTest:.41,side:T.DoubleSide,forceSinglePass:true});
  }
  label(p:Place,height:number,coords:number[],uv:number[],index:number[]) {
    const n=this.keys.get(p.id);
    if(n===undefined)return;
    const kind=p.prefab;
    const stop=kind==="stop",hero=kind==="dispatch"||kind==="loft";
    const w=stop?3.29:hero?7.561:kind==="kiosk"?4.78:kind==="wall"?12:kind==="wheel"?6:9.51;
    const h=stop?.363:hero?1.52:kind==="kiosk"?.89:1.31;
    const y=height+(stop?2.79:hero?5.38:kind==="kiosk"?3.21:kind==="wall"?4.77:kind==="screen"?6.4:kind==="lodge"?5.33:4.36);
    const forward=hero?.061:stop?-1.31:kind==="wall"?-1.571:kind==="lodge"?-.15:-1.082;
    const yaw=(p.yaw??0)*rad,i=coords.length/3;
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      const q=offset(p,yaw,(u-.5)*w,forward);coords.push(q.x,y+h*(v-.5),q.z);
      uv.push(((n%4)*256+u*256)/1024,1-(Math.floor(n/4)*56+(1-v)*56)/1024);
    }
    index.push(i,i+1,i+2,i,i+2,i+3);
  }
  make(tile:TileData,sim:Simulation){
    const coords:number[]=[],uv:number[]=[],index:number[]=[];
    for(const i of tile.owned){
      const p=sim.atlas.places[i];
      this.label(p,sim.ground.land.ground(p.x,p.z),coords,uv,index);
    }
    if(!coords.length)return;
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(coords,3));
    g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(index);
    return new T.Mesh(g,this.mat);
  }
  dispose(){this.tex.dispose();this.mat.dispose()}
}
function hillside() {
  const m=new Mesh({x:0,z:0},23);
  const point=(x:number,z:number):[number,number,number]=>[x,baseGround(x,z)-.35,z];
  for(let x=-1024;x<1024;x+=32)for(let z=-768;z<768;z+=32){
    const c=x<0&&z< -370?"#c4dcea":z< -179?"#73a376":"#94bd83";
    m.quad(point(x,z),point(x,z+32),point(x+32,z+32),point(x+32,z),c);
  }
  const mesh=geometry(m.build());mesh.scale(1/23,1/23,1/23);
  return mesh;
}
export class Landscape {
  scene:T.Scene;stream:Stream;
  chunks=new Map<number,Chunk>();
  paint:T.ShaderMaterial;
  light:Light;
  plants=[0,1,2,3].map(plant);
  letters:Letters;
  terrain:T.Mesh;
  towers:T.InstancedMesh;
  last="";
  avenues:T.Mesh;
  groundTris=0;
  constructor(scene:T.Scene,stream:Stream,light:Light,display:string){
    this.scene=scene;this.stream=stream;this.light=light;this.paint=paintMaterial(light);
    this.letters=new Letters(stream,display);
    this.terrain=new T.Mesh(hillside(),this.paint);scene.add(this.terrain);
    const m=new Mesh();m.box(0,.5,0,1,1,1,"#447194");
    m.box(0,.97,0,1.02,.07,1.02,"#8fa9bc",0,46);
    for(let j=1;j<=3;j++)m.box(0,j*.238,0,1.015,.07,1.015,"#91c6d6",0,76+j*29);
    const roads=new Mesh({x:0,z:0},24);
    for(const r of stream.atlas.roads){
      if(!r.modes.includes("car")&&r.circuit===undefined)continue;
      for(let i=1;i<r.points.length;i++){
        const [x,z,h]=r.points[i-1],[tx,tz,t]=r.points[i];
        const theta=Math.atan2(tx-x,tz-z);
        const count=Math.ceil(Math.hypot(tx-x,tz-z)/33);
        const corner=(u:number,sign:number):XYZ=>{
          const q=offset({x:x+(tx-x)*u,z:z+(tz-z)*u},theta,sign*r.width/2,0);
          const y=h!==undefined&&t!==undefined?h+(t-h)*u:baseGround(q.x,q.z);
          return [q.x,y-.14,q.z];
        };
        for(let k=0;k<count;k++)roads.quad(corner(k/count,-1),corner(k/count,1),corner((k+1)/count,1),corner((k+1)/count,-1),r.circuit===undefined?"#74808d":"#45486a",1,21);
      }
    }
    this.avenues=new T.Mesh(geometry(roads.build()),this.paint);
    this.avenues.scale.setScalar(1/24);scene.add(this.avenues);
    this.towers=new T.InstancedMesh(geometry(m.build()),this.paint,stream.atlas.skyline.length);
    this.towers.frustumCulled=false;this.towers.count=0;scene.add(this.towers);
    stream.cleanup=id=>this.drop(id);
  }
  add(data:TileData,sim:Simulation) {
    const side=data.shade?512:1;
    const pixels=data.shade?new Uint8Array(data.mask):new Uint8Array(1);
    const mask=new T.DataTexture(pixels,side,side,data.shade===512*512*2?T.RGFormat:T.RedFormat);
    mask.magFilter=mask.minFilter=T.LinearFilter;mask.needsUpdate=true;
    const p=corner(data.id),material=streetsMaterial(this.light,p,mask);
    const node=new T.Group(),g=geometry(data),m=new T.Mesh(g,material);
    m.scale.setScalar(.01);m.position.set(p.x,0,p.z);node.add(m);
    const signs=this.letters.make(data,sim);
    if(signs)node.add(signs);
    const trees:T.InstancedMesh[]=[];
    for(let k=0;k<4;k++){
      const group=data.trees.filter(v=>v[4]===k);
      if(!group.length)continue;
      const batch=new T.InstancedMesh(this.plants[k],this.paint,group.length);
      group.forEach(([x,y,z,size],i)=>{
        const scale=size*.01;
        mat.makeScale(scale,scale,scale);mat.setPosition(x,y,z);batch.setMatrixAt(i,mat);
      });
      batch.computeBoundingSphere();node.add(batch);trees.push(batch);
    }
    this.scene.add(node);
    this.chunks.set(data.id,{node,mask,material,g,trees,tris:data.indices/3});
    this.last="";
  }
  draw(sim:Simulation,location:Point,level:number) {
    const time=performance.now();
    const stream=this.stream;
    let uploads=0;
    for(const id of stream.drawn){
      const entry=stream.resources.get(id);
      if(entry?.data&&!this.chunks.has(id)){
        this.add(entry.data,sim);uploads++;
        if(uploads>=2||performance.now()-time>(stream.small?1.6:1.13))break;
      }
    }
    const aerial=sim.at.flying||!!sim.wheel;
    this.avenues.visible=aerial;
    const key=tile(location.x,location.z)+"/"+this.chunks.size+"/"+level+"/"+aerial;
    if(this.last!==key){
      this.last=key;
      let n=0;
      for(const [x,z,w,d,h] of sim.atlas.skyline){
        const id=tile(x,z);
        if(this.chunks.has(id)&&stream.drawn.has(id)||Math.hypot(location.x-x,location.z-z)>(aerial?881:425))continue;
        const y=baseGround(x,z);
        mat.makeScale(w*.01,(h+1)*.01,d*.01);mat.setPosition(x,y-1,z);this.towers.setMatrixAt(n++,mat);
      }
      this.towers.count=n;this.towers.instanceMatrix.needsUpdate=true;
    }
    this.groundTris=0;
    for(const [id,chunk] of this.chunks){
      chunk.node.visible=stream.drawn.has(id);
      if(!chunk.node.visible)continue;
      this.groundTris+=chunk.tris;
      const p=corner(id);
      const near=distance({x:p.x+64,z:p.z+64},location)<(stream.small?175:259)-clamp(level-2,0,3)*19;
      for(const t of chunk.trees)t.visible=near;
    }
  }
  drop(id:number) {
    const entry=this.chunks.get(id);
    if(!entry)return;
    for(const obj of entry.node.children)if(obj instanceof T.Mesh&&!(obj instanceof T.InstancedMesh))obj.geometry.dispose();
    for(const b of entry.trees)b.dispose();
    entry.mask.dispose();entry.material.dispose();
    entry.node.removeFromParent();this.chunks.delete(id);this.last="";
  }
  dispose(){
    this.stream.cleanup=undefined;
    for(const id of this.chunks.keys())this.drop(id);
    for(const g of this.plants)g.dispose();
    this.paint.dispose();this.letters.dispose();
    this.avenues.geometry.dispose();this.avenues.removeFromParent();
    this.terrain.geometry.dispose();this.terrain.removeFromParent();
    this.towers.geometry.dispose();this.towers.dispose();this.towers.removeFromParent();
  }
}
