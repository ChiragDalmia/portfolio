import type { Street } from "./atlas.ts";
import { clamp, mix, nearestOn, point, smooth, type Point } from "./spatial.ts";

// Height is continuous at tile boundaries. Public piers and the western
// islands share a datum. Signed shore distance drives both sand and swim.
export function shore(x:number,z:number) {
  const quay=432+6*Math.sin(x*.032);
  const coast=x< -411?232+10*Math.sin(x*.026):x>395?699+6*Math.sin(x*.034):quay;
  const mainland=Math.max(coast-z,Math.min(x+413,quay-z),Math.min(x-392,700-z));
  const oval=(cx:number,cz:number,w:number,d:number)=>(1-Math.hypot((x-cx)/w,(z-cz)/d))*Math.min(w,d);
  return Math.max(mainland,oval(-732,457,210,79),oval(-886,516,71,25),oval(-600,512,56,38),oval(-384,620,70,38),oval(119,644,58,33));
}
export function publicSquare(x:number,z:number) {
  return (Math.abs(x+12)<99 && z>200&&z<329) || (x>54&&x<217&&z>103&&z<218) ||
    (x>72&&x<254 && z>270&&z<349) || (x>535&&x<889&&z>195&&z<291) ||
    (x> -866 && x< -587 && z>85&&z<185) || (x>41&&x<289 && z< -323&&z> -447);
}
const minerals=["#efd2ab","#edcda8","#f1d5ac","#e8c9a2"];
export function soil(x:number,z:number,h:number,n:number) {
  if(h<1.05 || shore(x,z)<9)return "#f2cc84";
  if(z< -370&&x<0)return ["#e1efff","#deebfa","#e2edff","#e6f2ff"][n];
  if(publicSquare(x,z))return minerals[n];
  if(z< -172&&x< -318)return ["#84aa67","#80a466","#88a85c","#90ac68"][n];
  if(x>=-388&&x<443&&z>=-252&&z<376)return ["#abca8a","#b3cd8a","#acc887","#a8c688"][n];
  return ["#84c180","#8ac685","#8ac487","#7bbe80"][n];
}
export function baseGround(x:number,z:number) {
  const d=shore(x,z);
  const sea=clamp(d*.23,-4,1.1);
  if(sea<1.1) return sea;
  const west=smooth((145-x)/370);
  const hill=smooth((-z-175)/335);
  const crown=west*hill*(46+21*smooth((-x-350)/200)+38*smooth((-z-485)/234));
  return sea+crown+smooth((-z-168)/300)*(1-west)*6;
}

export type Segment = {a:Point;b:Point;from:number;to:number;road:Street;index:number;length:number};
export function segments(road:Street) {
  const p=road.points;
  return p.slice(1).map((v,i):Segment=>{
    const a=point(p[i]),b=point(v);
    const level=(u:number[])=>u[2]??(road.prefab==="bridge"?road.height??4:baseGround(u[0],u[1]));
    return {a,b,from:level(p[i]),to:level(v),road,index:i,length:Math.hypot(a.x-b.x,a.z-b.z)};
  });
}
export type Surface = { y:number; layer:number; material:string; grip:number; road:string; yaw:number; width:number; normalX:number; normalZ:number };
const key=(x:number,z:number)=>Math.floor((x+1024)/32)+Math.floor((z+768)/32)*128;
export class Terrain {
  cells = new Map<number,Segment[]>();
  all:Segment[]=[];
  constructor(roads:Street[]) {
    for(const road of roads) for(const s of segments(road)) {
      const r=s.road.circuit!==undefined?38:road.width/2+5;
      const {a,b}=s;
      this.all.push(s);
      for(let i=Math.floor((Math.min(a.x,b.x)-r)/32);i<=Math.floor((Math.max(a.x,b.x)+r)/32);i++)
        for(let j=Math.floor((Math.min(a.z,b.z)-r)/32);j<=Math.floor((Math.max(a.z,b.z)+r)/32);j++){
          const k=key(i*32,j*32);
          if(!this.cells.has(k)) this.cells.set(k,[]);
          this.cells.get(k)!.push(s);
        }
    }
  }
  near(x:number,z:number) {return this.cells.get(key(x,z))??[];}
  // Earth embankments rise to meet race road, except for the bridge span.
  ground(x:number,z:number) {
    const base=baseGround(x,z);
    let closest=Infinity,top=base;
    for(const s of this.near(x,z)) {
      if(s.road.circuit===undefined) continue;
      if(s.road.circuit===0 && Math.abs(x+720)<106 && z< -57) continue;
      const q=nearestOn({x,z},s.a,s.b);
      if(q.d2>=closest || q.d2>38*38) continue;
      closest=q.d2;
      top=mix(mix(s.from,s.to,q.t)-.18,base,smooth((Math.sqrt(q.d2)-12)/26));
    }
    return top;
  }
  sample(x:number,z:number,height=Infinity,layer=-1):Surface {
    const earth=this.ground(x,z);
    const water=earth<0;
    let y=water?0:earth, material=water?"water":z< -365&&x<0?"snow":earth<1?"sand":"grass";
    let id="",level=0,yaw=0,width=0,score=Infinity;
    for(const s of this.near(x,z)){
      const {road,a,b}=s;
      const q=nearestOn({x,z},a,b);
      const path=road.prefab==="path"||road.prefab==="crossing";
      const pavement=!path && road.prefab!=="course" && road.prefab!=="bridge" && road.prefab!=="rails";
      if(q.d2>(road.width/2+(pavement?2.35:0))**2) continue;
      const deck=road.circuit!==undefined||road.prefab==="bridge";
      const side=pavement && q.d2>(road.width/2)**2;
      const h=deck?mix(s.from,s.to,q.t):earth;
      if(deck && h-height>1.25 && layer!==road.layer) continue;
      const weight=(deck?-12:0)+(road.prefab==="crossing"?-2:0)+q.d2/(road.width*road.width)+(side?2:0);
      if(weight>=score) continue;
      score=weight;
      material=side?"kerb":road.prefab==="snow"?"snow":road.prefab==="rails"?"rail":road.prefab==="path"?"path":"asphalt";
      level=road.layer; id=road.id; y=h+(side?.18:.04); width=road.width;
      yaw=Math.atan2(b.x-a.x,b.z-a.z);
    }
    const grip=material==="snow"?.52:material==="grass"?.73:material==="sand"?.6:1;
    return {y,material,layer:level,grip,road:id,yaw,width,
      normalX:this.ground(x-.5,z)-this.ground(x+.5,z),normalZ:this.ground(x,z-.5)-this.ground(x,z+.5)};
  }
}
