import { along,nearestAlong,sample,shore,type Track } from "./land.ts";
import type { Block,Plan } from "./plan.ts";

// Everything solid, in a grid the whole city shares.
const cell=16,key=(x:number,z:number)=>(Math.floor(x/cell)+512)*2048+Math.floor(z/cell)+512;
export type Hit={nx:number;nz:number;depth:number;block:Block};
export const surface=(b:Block,x:number,z:number)=>{
  if(!b.rise)return b.top;
  const along=(x-b.x)*Math.sin(b.yaw)+(z-b.z)*Math.cos(b.yaw);
  return b.top+b.rise*Math.max(-.5,Math.min(.5,along/b.d));
};
export class World {
  grid=new Map<number,Block[]>();heights:Float32Array;tracks:Track[];
  constructor(plan:Pick<Plan,"heights"|"blocks">&{tracks?:Track[]}){
    this.heights=plan.heights;this.tracks=plan.tracks??[];
    for(const b of plan.blocks){
      const s=Math.abs(Math.sin(b.yaw)),c=Math.abs(Math.cos(b.yaw)),w=(b.w*c+b.d*s)/2+3,d=(b.w*s+b.d*c)/2+3;
      for(let x=Math.floor((b.x-w)/cell);x<=Math.floor((b.x+w)/cell);x++)for(let z=Math.floor((b.z-d)/cell);z<=Math.floor((b.z+d)/cell);z++){
        const k=key(x*cell,z*cell),list=this.grid.get(k);if(list)list.push(b);else this.grid.set(k,[b]);
      }
    }
  }
  near(x:number,z:number){return this.grid.get(key(x,z))??none}
  land(x:number,z:number){return sample(this.heights,x,z)}
  // The highest thing to stand on that a step can reach.
  floor(x:number,z:number,y:number,step=.6){
    let top=this.land(x,z);
    for(const b of this.near(x,z)){
      if(b.kind==="rail")continue;
      const dx=x-b.x,dz=z-b.z,s=Math.sin(b.yaw),c=Math.cos(b.yaw);
      if(Math.abs(dx*c-dz*s)>b.w/2||Math.abs(dx*s+dz*c)>b.d/2)continue;
      const t=surface(b,x,z);if(t>top&&t<=y+step)top=t;
    }
    return top;
  }
  // Pushes an upright round body out of the deepest thing it touches.
  hit(x:number,z:number,r:number,y:number,tall:number,step=.6):Hit|undefined{
    let best:Hit|undefined;
    for(const b of this.near(x,z)){
      if(b.base>y+tall)continue;
      const dx=x-b.x,dz=z-b.z,s=Math.sin(b.yaw),c=Math.cos(b.yaw),lx=dx*c-dz*s,lz=dx*s+dz*c,w=b.w/2,d=b.d/2;
      if(Math.abs(lx)>w+r||Math.abs(lz)>d+r)continue;
      const qx=Math.max(-w,Math.min(w,lx)),qz=Math.max(-d,Math.min(d,lz));
      if(b.top+(b.rise?b.rise*qz/b.d:0)<=y+step)continue;
      let nx=lx-qx,nz=lz-qz,depth:number;
      const far=Math.hypot(nx,nz);
      if(far>1e-6){if(far>=r)continue;nx/=far;nz/=far;depth=r-far}
      else{
        const px=w-Math.abs(lx),pz=d-Math.abs(lz);
        if(px<pz){nx=lx<0?-1:1;nz=0;depth=px+r}else{nx=0;nz=lz<0?-1:1;depth=pz+r}
      }
      if(!best||depth>best.depth)best={nx:nx*c+nz*s,nz:nz*c-nx*s,depth,block:b};
    }
    return best;
  }
  road(x:number,z:number){
    let best=Infinity,at:ReturnType<typeof along>|undefined;
    for(const t of this.tracks){
      if(t.way.kind==="bridge")continue;
      const n=nearestAlong(t,{x,z});if(n.d<best){best=n.d;at=along(t,n.s)}
    }
    return at;
  }
  water(x:number,z:number){return shore(x,z)<0}
}
const none:Block[]=[];
