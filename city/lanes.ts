import type { Atlas, Street } from "./atlas.ts";
import { splitStreets } from "./network.ts";
import { angle, clamp, distance, hash, mix, offset, point, wrap, type Point } from "./spatial.ts";
import { Path } from "./path.ts";

export type Junction = Point & {
  key: string; exits: Lane[]; light: boolean; offset: number;
  crossing: boolean; reservation?: {id: number; until: number};
};
export type Lane = {
  road: Street; from: Junction; to: Junction; length: number; yaw: number;
  a: Point; b: Point; shift: number; vertical: boolean;
};
export type Walk = {a: Point; b: Point; crossing?: Junction; shelter?: Point};
export const vertical=(yaw:number)=>Math.abs(Math.cos(yaw))>.707;
export const laneOffset=(width:number)=>-clamp(width*.253,1.72,4.25);

export function network(atlas:Atlas) {
  const junctions=new Map<string,Junction>(),lanes:Lane[]=[],walks:Walk[]=[];
  const {strips}=splitStreets(atlas.roads.filter(r=>r.circuit===undefined&&r.modes.includes("car")));
  const node=(p:Point,r:Street)=>{
    const key=Math.round(p.x*10)+"/"+Math.round(p.z*10)+"/"+r.layer;
    let q=junctions.get(key);
    if(!q){
      q={x:p.x,z:p.z,key,exits:[],offset:hash(atlas.seed,key)%180/10,light:false,crossing:false};
      junctions.set(key,q);
    }
    return q;
  };
  for(const {a,n,road} of strips){
    n.sort((p,q)=>distance(a,p)-distance(a,q));
    for(let i=1;i<n.length;i++){
      const first=node(n[i-1],road),last=node(n[i],road);
      const len=distance(first,last);
      if(len<.2)continue;
      for(const [from,to] of [[first,last],[last,first]]){
        if(from.exits.some(e=>e.to===to))continue;
        const yaw=angle(from,to),shift=laneOffset(road.width);
        const inset=Math.min(7,len*.33);
        const a=offset(from,yaw,shift,inset),b=offset(to,yaw,shift,-inset);
        const lane={from,to,yaw,shift,a,b,road,length:distance(a,b),vertical:vertical(yaw)};
        lanes.push(lane);from.exits.push(lane);
        if(len>28&&road.prefab!=="underpass"){
          const side=-road.width*.5-1.26;
          const pavement={a:offset(from,yaw,side,10),b:offset(to,yaw,side,-10)};
          walks.push(pavement);
        }
      }
    }
  }
  const lights:Junction[]=[];
  for(const j of junctions.values()){
    const zebra=atlas.roads.find(r=>r.prefab==="crossing"&&r.points.some(p=>distance(point(p),j)<.15));
    j.crossing=!!zebra;
    j.light=!!zebra||j.exits.length>=3&&j.exits.some(e=>e.road.prefab==="avenue"||e.road.speed>=15);
    if(!j.light)continue;
    lights.push(j);
    if(zebra){
      const path=zebra.points;
      walks.push({a:point(path[0]),b:point(path.at(-1)!),crossing:j});
    }else{
      const e=j.exits.find(e=>e.vertical&&e.length>8)??j.exits[0];
      const half=e.road.width*.5+1.2;
      walks.push({a:offset(j,e.yaw,half,9),b:offset(j,e.yaw,-half,9),crossing:j});
    }
  }
  const shelters=atlas.places.filter(p=>p.prefab==="stop"||p.kind==="building");
  for(const w of walks){
    for(const b of shelters)if(distance(b,w.a)<12||distance(b,w.b)<12){w.shelter=b.prefab==='stop'?b:b.approach;break}
  }
  return {junctions,lanes,walks,lights};
}
export function phase(j:Junction,now:number,walk:boolean){
  if(j.crossing)return walk?"walk":"vertical";
  const t=(now+j.offset)%24;
  return t<8?"vertical":t<9?"hold":t<17?"horizontal":t<18?"hold":t<23?"walk":"hold";
}
export function green(j:Junction,yaw:number,now:number,walk:boolean) {
  if(!j.light)return true;
  return phase(j,now,walk)===(vertical(yaw)?"vertical":"horizontal");
}
const xy=(p:Point)=>[p.x,p.z];
// Cubic connections keep the wheel tangent aligned to each lane at both
// joins. A wider pair of tangents is needed for a U-turn at a terminus.
export function connect(a:Point,yaw:number,b:Point,next:number) {
  const d=distance(a,b);
  const u=Math.abs(wrap(next-yaw))>2.78;
  const arm=u?Math.max(5,d*.8):Math.min(d*.49,7);
  const c=offset(a,yaw,0,arm),e=offset(b,next,0,-arm);
  const steps=u?13:Math.abs(wrap(next-yaw))<.02?1:7;
  const list=[xy(a)];
  for(let k=1;k<=steps;k++){
    const f=k/steps,v=1-f;
    list.push([a.x*v**3+3*c.x*v*v*f+3*e.x*f*f*v+b.x*f**3,a.z*v**3+3*c.z*v*v*f+3*e.z*f*f*v+b.z*f**3]);
  }
  return list;
}
export function connector(a:Lane,b:Lane){return new Path(connect(a.b,a.yaw,b.a,b.yaw))}
export function laneTrip(points:Point[],names:string[],roads:Street[]) {
  const list:number[][]=[];
  let last:Point|undefined,heading=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],len=distance(a,b);
    if(len<.21)continue;
    const road=roads.find(o=>o.name===names[i-1]);
    const yaw=angle(a,b),shift=road?laneOffset(road.width):0;
    const inset=Math.min(7,len*.34);
    const start=offset(a,yaw,shift,i===1?0:inset);
    const end=offset(b,yaw,shift,i===points.length-1?0:-inset);
    if(last)list.push(...connect(last,heading,start,yaw).slice(1));
    else list.push(xy(start));
    list.push(xy(end));last=end;heading=yaw;
  }
  return list;
}
export function walkingPoint(w:Walk,t:number) {
  return {x:mix(w.a.x,w.b.x,t),z:mix(w.a.z,w.b.z,t)};
}
