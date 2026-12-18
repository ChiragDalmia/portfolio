import { angle, clamp, distance, mix, nearestOn, point, type Point, type Pose } from "./spatial.ts";
import { baseGround } from "./terrain.ts";

// All public transport, traffic, driving lessons and articulated sections share
// an arc-length sampler, so the rear bogie follows the same bend as the cab.
export class Path {
  nodes:Pose[];
  lengths:Float64Array;
  total:number;
  closed:boolean;
  constructor(nodes:number[][]) {
    this.lengths=new Float64Array(nodes.length);
    this.nodes=nodes.map(([x,z,y],i)=>{
      const p={x,z};
      if(i)this.lengths[i]=this.lengths[i-1]+distance(p,point(nodes[i-1]));
      return {x,z,y:y??Math.max(0,baseGround(x,z)),yaw:i+1<nodes.length?angle(p,point(nodes[i+1])):angle(point(nodes[i-1]),p)};
    });
    this.total=this.lengths.at(-1)!;
    this.closed=distance(this.nodes[0],this.nodes.at(-1)!)<.1;
  }
  on(s:number,extend=false):Pose {
    const n=this.nodes,d=this.lengths;
    if(this.closed)s=((s%this.total)+this.total)%this.total;
    else if(!extend)s=clamp(s,0,this.total);
    let l=0,r=n.length-1;
    while(l+1<r) {
      const m=(l+r)>>1;
      if(d[m]<=s)l=m;else r=m;
    }
    const a=n[l],b=n[l+1],t=(s-d[l])/(d[l+1]-d[l]||1);
    return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t),yaw:a.yaw};
  }
  body(s:number,length:number,direction=1):Pose {
    const a=this.on(s-length*.43*direction,true),b=this.on(s+length*.43*direction,true);
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2,yaw:angle(a,b)};
  }
  closest(p:Point,after=-1) {
    let d2=Infinity,s=0;
    for(let i=1;i<this.nodes.length;i++){
      const q=nearestOn(p,this.nodes[i-1],this.nodes[i]);
      const along=mix(this.lengths[i-1],this.lengths[i],q.t);
      if(q.d2<d2 && along>after){d2=q.d2;s=along}
    }
    return {s,distance:Math.sqrt(d2)};
  }
}
