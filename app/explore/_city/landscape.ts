import * as T from "three";
import { Mesh,type XYZ } from "../../../city/mesh";
import { baseGround,shore,soil,Terrain } from "../../../city/terrain";
import type { Place,TileData } from "../../../city/atlas";
import { cell,clamp,cols,corner,distance,offset,rad,rows,tile,type Point } from "../../../city/spatial";
import type { Stream } from "./stream";
import type { Simulation } from "../../../city/sim";
import {castMaterial,geometry,paintMaterial,streetsMaterial,type Light,type Mirrored} from "./rig";
import {MIRROR,STILL,type Caster} from "./daylight";
import { plant } from "./flora";

const mat=new T.Matrix4(),tint=new T.Color(),tint3=new T.Vector3();
type Chunk={node:T.Group;ground:Caster;mask:T.DataTexture;material:T.ShaderMaterial;g:T.BufferGeometry;trees:(T.InstancedMesh&Caster)[];tris:number;lamps:number[][]};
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
    const c=document.createElement("canvas");c.width=c.height=stream.small?1024:2048;
    const g=c.getContext("2d")!;g.scale(c.width/1024,c.width/1024);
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
    this.mat=new T.MeshBasicMaterial({map:this.tex,transparent:true,alphaTest:.06});
  }
  label(p:Place,height:number,coords:number[],uv:number[],index:number[]) {
    const n=this.keys.get(p.id);
    // The festival screen shows its own poster.
    if(n===undefined||p.prefab==="screen")return;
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
// The land beyond the streamed blocks. Each block's share is a run of the
// index, so a block that has arrived takes its own piece of the sheet away.
function hillside(land:Terrain) {
  const m=new Mesh({x:0,z:0},23),runs:number[]=[],size=32;
  const point=(x:number,z:number):XYZ=>[x,land.ground(x,z),z];
  const plot=(x:number,z:number,s:number)=>{
    const a=point(x,z),b=point(x,z+s),c=point(x+s,z+s),d=point(x+s,z),low=Math.min(a[1],b[1],c[1],d[1]),high=Math.max(a[1],b[1],c[1],d[1]);
    if(s>8&&low<1.1&&shore(x+s/2,z+s/2)> -s){for(const [i,j] of [[0,0],[0,1],[1,0],[1,1]])plot(x+i*s/2,z+j*s/2,s/2);return}
    if(high<-.1)return;
    m.quad(a,b,c,d,soil(x+s/2,z+s/2,a[1],0),clamp(1+(a[1]-c[1])/s*.28,.53,1.1));
  };
  for(let id=0;id<cols*rows;id++){
    runs.push(m.indices.length);
    const p=corner(id);
    for(let i=0;i<cell/size;i++)for(let j=0;j<cell/size;j++)plot(p.x+i*size,p.z+j*size,size);
  }
  const mesh=geometry(m.build()),order=mesh.index!.array.slice();mesh.scale(1/23,1/23,1/23);
  return {mesh,show(drawn:(id:number)=>boolean){
    const index=mesh.index!;let n=0;
    runs.forEach((from,id)=>{if(drawn(id))return;const part=order.subarray(from,runs[id+1]??order.length);index.array.set(part,n);n+=part.length});
    index.needsUpdate=true;mesh.setDrawRange(0,n);
  }};
}
export class Landscape {
  scene:T.Scene;stream:Stream;
  chunks=new Map<number,Chunk>();
  paint:T.ShaderMaterial;
  leaves:T.ShaderMaterial;solid:T.ShaderMaterial;leafShade:T.ShaderMaterial;
  light:Light&Mirrored;version=0;
  plants:T.BufferGeometry[];
  letters:Letters;
  terrain:T.Mesh;hills:ReturnType<typeof hillside>;
  towers:T.InstancedMesh;
  last="";
  avenues:T.Mesh;
  groundTris=0;
  constructor(scene:T.Scene,stream:Stream,light:Light&Mirrored,display:string){
    this.scene=scene;this.stream=stream;this.light=light;
    const fine=!stream.small;
    this.paint=paintMaterial(light,{},fine);
    this.leaves=paintMaterial(light,{SWAY:"1.",RAMP:"34."},fine);
    this.leafShade=castMaterial(light,{SWAY:"1.",RAMP:"34."});this.solid=castMaterial(light);
    this.plants=[0,1,2,3].map(k=>plant(k,fine));
    this.letters=new Letters(stream,display);
    this.hills=hillside(new Terrain(stream.atlas.roads));this.terrain=new T.Mesh(this.hills.mesh,this.paint);this.terrain.frustumCulled=false;scene.add(this.terrain);
    const m=new Mesh();m.box(0,.5,0,1,1,1,"#f4f4f4");
    m.box(0,.97,0,1.02,.07,1.02,"#ffffff");
    m.box(0,.5,0,1.015,.84,.86,"#4d8096",0,11);m.box(0,.5,0,.86,.84,1.015,"#4d8096",0,11);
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
    this.towers.setColorAt(0,tint.set("#ffffff"));this.towers.layers.enable(MIRROR);
    this.terrain.layers.enable(MIRROR);
    this.towers.frustumCulled=false;this.towers.count=0;scene.add(this.towers);
    stream.cleanup=id=>this.drop(id);
  }
  add(data:TileData,sim:Simulation) {
    const side=data.shade?512:1;
    const pixels=data.shade?new Uint8Array(data.mask):new Uint8Array(1);
    const mask=new T.DataTexture(pixels,side,side,data.shade===512*512*2?T.RGFormat:T.RedFormat);
    mask.magFilter=mask.minFilter=T.LinearFilter;mask.needsUpdate=true;
    const p=corner(data.id),material=streetsMaterial(this.light,p,mask,!this.stream.small);
    const node=new T.Group(),g=geometry(data),m=new T.Mesh(g,material) as T.Mesh as Caster;
    m.shade=this.solid;m.layers.enable(STILL);m.layers.enable(MIRROR);
    m.scale.setScalar(.01);m.position.set(p.x,0,p.z);node.add(m);
    const signs=this.letters.make(data,sim);
    if(signs){signs.layers.enable(MIRROR);node.add(signs)}
    const trees:Chunk["trees"]=[];
    for(let k=0;k<4;k++){
      const group=data.trees.filter(v=>v[4]===k);
      if(!group.length)continue;
      const batch=new T.InstancedMesh(this.plants[k],this.leaves,group.length) as T.InstancedMesh as Chunk["trees"][number];
      batch.shade=this.leafShade;batch.layers.enable(MIRROR);if(k<3)batch.layers.enable(STILL);
      group.forEach(([x,y,z,size],i)=>{
        const scale=size*.01;
        mat.makeRotationY((x*7.3+z*3.1)%6.283);mat.scale(tint3.set(scale,scale*(.94+.12*((x*13+z*7)%1)),scale));
        mat.setPosition(x,y,z);batch.setMatrixAt(i,mat);
      });
      batch.computeBoundingSphere();node.add(batch);trees.push(batch);
    }
    this.scene.add(node);
    this.version++;
    this.chunks.set(data.id,{node,ground:m,mask,material,g,trees,tris:data.indices/3,lamps:data.lamps??[]});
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
    const key=tile(location.x,location.z)+"/"+this.chunks.size+"/"+stream.drawn.size+"/"+level+"/"+aerial;
    if(this.last!==key){
      this.last=key;
      let n=0;
      this.hills.show(id=>this.chunks.has(id)&&stream.drawn.has(id));
      for(const [x,z,w,d,h,paint] of sim.atlas.skyline){
        const id=tile(x,z);
        if(this.chunks.has(id)&&stream.drawn.has(id)||Math.hypot(location.x-x,location.z-z)>(aerial?881:425))continue;
        const y=baseGround(x,z);
        mat.makeScale(w*.01,(h+1)*.01,d*.01);mat.setPosition(x,y-1,z);this.towers.setMatrixAt(n,mat);
        this.towers.setColorAt(n++,tint.set(String(paint)));
      }
      this.towers.count=n;this.towers.instanceMatrix.needsUpdate=true;
      if(this.towers.instanceColor)this.towers.instanceColor.needsUpdate=true;
    }
    this.groundTris=0;
    const reach=(stream.small?168:252)-clamp(level-2,0,3)*19;
    this.light.reach.value=reach;
    for(const [id,chunk] of this.chunks){
      const shown=stream.drawn.has(id);
      if(chunk.node.visible!==shown){chunk.node.visible=shown;this.version++}
      if(!chunk.node.visible)continue;
      this.groundTris+=chunk.tris;
      const p=corner(id);
      const near=distance({x:p.x+64,z:p.z+64},location)<reach+92;
      for(const t of chunk.trees)t.visible=near;
    }
  }
  lamps(p:Point){
    const list:{x:number;y:number;z:number;w:number}[]=[];
    for(const [id,c] of this.chunks){
      const q=corner(id);
      if(c.node.visible&&distance({x:q.x+64,z:q.z+64},p)<150)for(const [x,y,z] of c.lamps)if(Math.hypot(x-p.x,z-p.z)<46)list.push({x,y,z,w:1});
    }
    return list;
  }
  *casters():Iterable<Caster>{
    for(const c of this.chunks.values())if(c.node.visible){yield c.ground;for(const t of c.trees)if(t.visible)yield t}
  }
  drop(id:number) {
    const entry=this.chunks.get(id);
    if(!entry)return;
    for(const obj of entry.node.children)if(obj instanceof T.Mesh&&!(obj instanceof T.InstancedMesh))obj.geometry.dispose();
    for(const b of entry.trees)b.dispose();
    entry.mask.dispose();entry.material.dispose();
    entry.node.removeFromParent();this.chunks.delete(id);this.last="";this.version++;
  }
  dispose(){
    this.stream.cleanup=undefined;
    for(const id of this.chunks.keys())this.drop(id);
    for(const g of this.plants)g.dispose();
    this.paint.dispose();this.leaves.dispose();this.solid.dispose();this.leafShade.dispose();this.letters.dispose();
    this.avenues.geometry.dispose();this.avenues.removeFromParent();
    this.terrain.geometry.dispose();this.terrain.removeFromParent();
    this.towers.geometry.dispose();this.towers.dispose();this.towers.removeFromParent();
  }
}
