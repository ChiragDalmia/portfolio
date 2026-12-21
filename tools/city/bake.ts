import { Mesh, type XYZ } from "../../city/mesh.ts";
import { delta,pack } from "../../city/binary.ts";
import { cell, cols, rows, contacts, corner, distance, hash, inside, nearestOn, offset, onSolid, random, tile, type Solid } from "../../city/spatial.ts";
import type { CityRecord } from "../../city/records.ts";
import { areaAt, type Skyline, type TileHeader } from "../../city/atlas.ts";
import { Terrain } from "../../city/terrain.ts";
import type { World } from "../../city/projection.ts";
import { block,building,prop } from "./kits.ts";
import { bakeShade } from "./shade.ts";
import { dress,furnish,type Item } from "./dressing.ts";
import { ground,streets } from "./streets.ts";

type Facade={b:Solid;color:string;glass:boolean};
type Cell={trees:number[][];blocks:Facade[];bounds:Solid[];refs:number[];owned:number[];items:Item[]};
const nearCell=(id:number,b:Solid,radius:number)=>{
  const c=corner(id),m=Math.hypot(b.w,b.d)*.5+radius;
  return b.x>=c.x-m && b.z>=c.z-m && b.x<c.x+cell+m && b.z<c.z+cell+m;
};
const colours=["#f7cd8b","#b9574c","#e48962","#e8b695","#6c9aae","#f3cd8f","#d46c4a","#da8ca2"];
const windows=["#4188ae","#5382a9","#7aaabe","#68b1ba","#397799"];
export function lots(world:World,records:CityRecord[]) {
  const {atlas}=world,land=new Terrain(atlas.roads);
  const cells:Cell[]=Array.from({length:cols*rows},()=>({trees:[],blocks:[],bounds:[],refs:[],owned:[],items:[]}));
  const buildings=[...world.bounds];
  const skyline:Skyline[]=[];
  for(const p of atlas.places) {
    const owner=cells[p.tile];
    owner.owned.push(p.handle);
    if(["maple","tree"].includes(p.prefab))owner.trees.push([p.x,land.ground(p.x,p.z),p.z,p.scale??1,p.prefab==="tree"?0:1]);
    const b=buildings.find(b=>b.id===p.id);
    if(p.kind==="building" && b) {
      skyline.push([b.x,b.z,b.w,b.d,b.h,p.color??areaAt(atlas.regions,p).color]);
    }
    if(b)for(let id=0;id<cells.length;id++)if(nearCell(id,b,5))cells[id].refs.push(p.handle);
  }
  const districts=atlas.regions;
  const occupied=atlas.places.filter(p=>p.handler);
  const queue=records.filter(r=>r.kind==="scatter" && r.visible!=="draft").sort((a,b)=>a.id<b.id?-1:1);
  for(const r of queue) {
    const rand=random(hash(r.seed!,r.id));
    const block=r.prefab==="block",flowers=r.prefab==="flowers";
    let assigned=0;
    for(let n=0;n<r.count!*5&&assigned<r.count!;n++) {
      const yaw=rand()*Math.PI*2,len=Math.sqrt(rand())*r.radius!;
      const q=offset(r,yaw,0,len);
      const x=Math.round(q.x),z=Math.round(q.z);
      if(!inside(x,z,14))continue;
      const p={x,z},area=areaAt(districts,p).id;
      const glass=block && (area==="exchange"||area==="harbour"||rand()<.22);
      const w=block?10+Math.floor(rand()*11):.63,d=block?10+Math.floor(rand()*9):.63;
      const margin=block?Math.hypot(w,d)*.55:1.46;
      const h=block?glass?21+Math.floor(rand()*47):7.4+Math.floor(rand()*3)*3.4:6;
      const base=land.ground(x,z);
      if(base<1.1 || (block&&(base>10 || Math.abs(x+12)<74&&z>245&&z<326)))continue;
      if(!block&&x> -46&&x<25&&z>267&&z<308)continue;
      const s=land.near(x,z);
      if(s.some(e=>nearestOn(p,e.a,e.b).d2<(margin+e.road.width/2+(e.road.circuit!==undefined?25:3))**2))continue;
      if(occupied.some(t=>distance(t,p)<margin+(t.kind==="building"?5.5:3.2) || distance(t.approach,p)<margin+2))continue;
      const id=tile(x,z);
      const b:Solid={...p,id:r.id+"."+n,w,d,h,base,yaw:rand()<.5?Math.PI:0};
      if(buildings.some(o=>Math.abs(x-o.x)<margin+26&&Math.abs(z-o.z)<margin+26&&contacts(b,o,block?4.5:2.3)))continue;
      const c=cells[id];
      if(block){
        if(c.blocks.length>=9)continue;
        const pool=glass?windows:colours;
        const color=r.color??pool[Math.floor(rand()*pool.length)];
        c.blocks.push({b,color,glass});
        skyline.push([x,z,w,d,h,color]);
      } else {
        if(c.trees.length>=43)continue;
        const kind=flowers?3:area==="ridge"?2:area==="pass"||rand()<.22?1:0;
        c.trees.push([x,Math.round(base*100)*.01,z,Math.round((.68+rand()*.71)*100)*.01,kind]);
      }
      if(!flowers)buildings.push(b);
      assigned++;
    }
  }
  const set=dress(atlas,land,buildings,cells.flatMap(c=>c.trees));
  for(const item of set.items)cells[tile(item.x,item.z)].items.push(item);
  buildings.push(...set.solids);
  for(let i=0;i<cells.length;i++)cells[i].bounds=buildings.filter(b=>nearCell(i,b,11));
  atlas.skyline=skyline;
  atlas.barriers=buildings.filter(b=>(b.w>=1.2||b.d>=1.2)&&!b.id.startsWith("dress."));
  return {cells,land,buildings,plants:cells.flatMap(c=>c.trees),
    lamps:set.items.filter(i=>i.kind==="lamp").map(i=>{const p=offset(i,i.yaw,0,1.06);return [p.x,i.y,p.z]})};
}

function suspensionBridge(m:Mesh,id:number) {
  const col="#f05228",pale="#ffab52";
  for(const x of [-800,-640])if(tile(x,-90)===id){
    for(const z of [-100,-80]){
      m.box(x,23.6,z,3.62,48,3.6,col);
      m.box(x,47.68,z,4.3,.78,4.23,pale);
      m.box(x,48.33,z,.47,.72,.47,"#fff1b6",0,250);
    }
    for(const y of [16,32,45])m.box(x,y,-90,3.2,2.6,18,col,0,0,true);
  }
  for(const z of [-100,-80]){
    const node=(x:number):XYZ=>[x,17.32+28.6*((x+720)/80)**2,z];
    for(let x=-800;x< -640;x+=5){
      if(tile(x,z)!==id)continue;
      m.rod(node(x),node(x+5),.34,col,7);
      m.rod(node(x),[x,8.22+(x+720)*.057,z],.097,col,4);
    }
    for(const k of [-1,1])if(tile(-720+k*80,z)===id)m.rod(node(-720+k*80),[-720+k*152,6,z],.32,col,6);
  }
}
export function bake(world:World,grid:ReturnType<typeof lots>,id:number) {
  const {cells,land}=grid,cell=cells[id],m=new Mesh(corner(id));
  ground(m,land,id);streets(m,land,id);
  for(let i=3;i<m.colors.length;i+=4)if(m.colors[i]===0)m.colors[i]=1;
  suspensionBridge(m,id);
  for(const f of cell.blocks)block(m,f.b,f.color,f.glass);
  for(const item of cell.items)furnish(m,item);
  for(const index of cell.owned){
    const p=world.atlas.places[index];
    if(p.kind==="building")building(m,p,land.ground(p.x,p.z));
    if(p.kind==="prop"||p.kind==="activity")prop(m,p,land.sample(p.x,p.z).y);
  }
  const {geometry,vertices,indices}=m.build();
  const mask=bakeShade(id,grid.buildings,grid.plants,world.atlas.places,grid.lamps);
  const lamps=cell.items.filter(i=>i.kind==="lamp").map(i=>{const p=offset(i,i.yaw,0,1.06);return [p.x,i.y+4.9,p.z].map(n=>Math.round(n*100)/100)});
  const header:TileHeader={id,version:2,shade:mask.length,bounds:cell.bounds,owned:cell.owned,refs:cell.refs,trees:cell.trees,lamps,vertices,indices};
  const body=new Uint8Array(geometry.byteLength+mask.byteLength);
  body.set(new Uint8Array(delta({geometry,vertices,indices})));body.set(mask,geometry.byteLength);
  return {raw:pack(header,body.buffer),header};
}

export function access(world:World,grid:ReturnType<typeof lots>) {
  const errors:string[]=[];
  for(const p of world.atlas.places){
    const q=p.approach;
    if(p.handler && grid.cells[tile(q.x,q.z)].bounds.some(b=>b.id!==p.id&&onSolid(q,b,.4)))errors.push(p.id+" has a blocked placement");
  }
  for(const b of grid.buildings)if(!grid.cells[tile(b.x,b.z)].bounds.includes(b))errors.push("Missing owner "+b.id);
  if(errors.length)throw new Error(errors.join("\n"));
}
