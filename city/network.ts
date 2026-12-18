import type { Street } from "./atlas.ts";
import { angle, distance, point, offset, type Point, type Solid } from "./spatial.ts";
import { baseGround } from "./terrain.ts";

export type Strip={a:Point;b:Point;n:Point[];road:Street};
export function intersection(a:Pick<Strip,"a"|"b">,b:Pick<Strip,"a"|"b">){
  const ux=a.b.x-a.a.x,uz=a.b.z-a.a.z,vx=b.b.x-b.a.x,vz=b.b.z-b.a.z;
  const cross=ux*vz-uz*vx;
  if(Math.abs(cross)<.01)return;
  const x=b.a.x-a.a.x,z=b.a.z-a.a.z;
  const t=(x*vz-z*vx)/cross,u=(x*uz-z*ux)/cross;
  if(t<-.0001||u<-.0001||t>1.0001||u>1.0001)return;
  return {x:a.a.x+t*ux,z:a.a.z+t*uz};
}
export function splitStreets(streets:Street[],avoid:string[]=[]) {
  const strips:Strip[]=[],closures:Strip[]=[];
  for(const road of streets) {
    const list=road.closed||avoid.includes(road.id)?closures:strips;
    for(let i=1;i<road.points.length;i++){
      const a=point(road.points[i-1]),b=point(road.points[i]);
      if(distance(a,b)>.03)list.push({a,b,n:[a,b],road});
    }
  }
  for(let i=0;i<strips.length;i++)for(let j=i+1;j<strips.length;j++){
    const a=strips[i],b=strips[j];
    if(a.road===b.road||a.road.layer!==b.road.layer)continue;
    const pt=intersection(a,b);
    if(pt){a.n.push(pt);b.n.push(pt)}
  }
  return {strips,closures};
}
export function blockedAt(roads:Street[],hour:number,extra:string[]=[]){
  return roads.filter(r=>r.closed||extra.includes(r.id)||r.hours&&
    (r.hours[0]<r.hours[1]?hour>=r.hours[0]&&hour<r.hours[1]:hour>=r.hours[0]||hour<r.hours[1])).map(r=>r.id);
}
// Two half-barriers keep the reserved rail corridor clear. Their front
// faces sit far enough inside a closure to leave the cross street usable.
export function roadWorks(roads:Street[],avoid:string[]){
  const result:Solid[]=[];
  for(const road of roads)if(avoid.includes(road.id)){
    const pts=road.points;
    for(const side of [0,1]){
      const a=point(side?pts.at(-1)!:pts[0]),b=point(side?pts.at(-2)!:pts[1]);
      const yaw=angle(a,b);
      for(const sign of [-1,1]){
        const pos=offset(a,yaw,sign*(road.width*.25+.82),Math.min(11,distance(a,b)*.35));
        result.push({...pos,yaw,base:baseGround(pos.x,pos.z),id:road.id,w:road.width*.5-1.64,d:.41,h:1.24});
      }
    }
  }
  return result;
}
