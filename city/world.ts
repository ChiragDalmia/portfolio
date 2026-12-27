import { along,cellSize,nearestAlong,north,nx,sample,shore,west,type Track } from "./land.ts";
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
  // How wet the ground is, from 0 to 1: rain sets it.
  wet=0;
  // As high as he steps without a jump. Indoors he does not walk up onto the furniture.
  step=.62;zone?:Uint8Array;grid=new Map<number,Block[]>();slopes=new Map<number,[Track,number][]>();heights:Float32Array;tracks:Track[];strip?:Track;
  static made=new WeakMap<object,World>();
  static of(plan:Pick<Plan,"heights"|"blocks">&{tracks?:Track[]}){return World.made.get(plan)??new World(plan)}
  constructor(plan:Pick<Plan,"heights"|"blocks">&{tracks?:Track[];zone?:Uint8Array}){
    this.zone=plan.zone;
    // The newest city on a plan is the one routes are asked about, with whatever sets stand in it.
    World.made.set(plan,this);
    this.heights=plan.heights;this.tracks=plan.tracks??[];this.strip=this.tracks.find(t=>t.way.id==="runway");
    for(const t of this.tracks)if(t.way.kind==="hill"||t.way.kind==="track")for(let i=0;i<t.n-1;i++)for(const a of [-9,0,9])for(const b of [-9,0,9]){
      const k=key(t.x[i]+a,t.z[i]+b),list=this.slopes.get(k)??[];if(!list.some(o=>o[0]===t&&o[1]===i))list.push([t,i]);this.slopes.set(k,list);
    }
    this.add(plan.blocks);
  }
  // Sets come and go. Everything else is here for good.
  add(blocks:Block[]){this.file(blocks,(k,b)=>{const list=this.grid.get(k);if(list)list.push(b);else this.grid.set(k,[b])})}
  remove(blocks:Block[]){this.file(blocks,(k,b)=>{const list=this.grid.get(k),i=list?.indexOf(b)??-1;if(i>=0)list!.splice(i,1)})}
  file(blocks:Block[],go:(k:number,b:Block)=>void){
    for(const b of blocks){
      const s=Math.abs(Math.sin(b.yaw)),c=Math.abs(Math.cos(b.yaw)),w=(b.w*c+b.d*s)/2+3,d=(b.w*s+b.d*c)/2+3;
      for(let x=Math.floor((b.x-w)/cell);x<=Math.floor((b.x+w)/cell);x++)for(let z=Math.floor((b.z-d)/cell);z<=Math.floor((b.z+d)/cell);z++)go(key(x*cell,z*cell),b);
    }
  }
  // A road up a hill is flatter across than the land it is cut into.
  paved(x:number,z:number,top:number){
    for(const [t,i] of this.slopes.get(key(x,z))??[]){
      const w=t.way.width/2+.1,ax=Math.cos(t.yaw[i])*w,az=-Math.sin(t.yaw[i])*w,bx=Math.cos(t.yaw[i+1])*w,bz=-Math.sin(t.yaw[i+1])*w,dx=t.x[i+1]-t.x[i],dz=t.z[i+1]-t.z[i],px=x-t.x[i],pz=z-t.z[i];
      // The same two triangles the road is drawn with, from the left kerb to the far right one.
      const go=slope(px+ax,pz+az,2*ax,2*az,dx+bx+ax,dz+bz+az)??slope2(px+ax,pz+az,dx+bx+ax,dz+bz+az,dx-bx+ax,dz-bz+az);
      if(go!==undefined)top=Math.max(top,t.y[i]+(t.y[i+1]-t.y[i])*go+(t.way.kind==="hill"?.06:.02));
    }
    return top;
  }
  near(x:number,z:number){return this.grid.get(key(x,z))??none}
  land(x:number,z:number){return sample(this.heights,x,z)}
  // The highest thing to stand on that a step can reach.
  floor(x:number,z:number,y:number,step=.6){
    let top=this.land(x,z);if(this.slopes.has(key(x,z)))top=this.paved(x,z,top);
    let wade=0;
    for(const b of this.near(x,z)){
      if(b.kind==="rail")continue;
      const dx=x-b.x,dz=z-b.z,s=Math.sin(b.yaw),c=Math.cos(b.yaw);
      if(Math.abs(dx*c-dz*s)>b.w/2||Math.abs(dx*s+dz*c)>b.d/2)continue;
      if(b.kind==="pool"){wade=b.top;continue}
      const t=surface(b,x,z);if(t>top&&t<=y+step)top=t;
    }
    return wade&&Math.abs(top-wade)<.1?top-.4:top;
  }
  // Pushes an upright round body out of the deepest thing it touches.
  hit(x:number,z:number,r:number,y:number,tall:number,step=.6):Hit|undefined{
    let best:Hit|undefined;
    for(const b of this.near(x,z)){
      const dx=x-b.x,dz=z-b.z,s=Math.sin(b.yaw),c=Math.cos(b.yaw),lx=dx*c-dz*s,lz=dx*s+dz*c,w=b.w/2,d=b.d/2;
      // A lens has no body: it looks past a thin post.
      if(Math.abs(lx)>w+r||Math.abs(lz)>d+r||b.thin&&!step)continue;
      const qx=Math.max(-w,Math.min(w,lx)),qz=Math.max(-d,Math.min(d,lz));
      const top=b.top+(b.rise?b.rise*qz/b.d:0),up=b.wave?Math.max(step,.9):b.kind==="pool"?Math.max(step,.62):step;if(top<=y+up||(b.hang?top-b.hang:b.base)>y+tall)continue;
      let nx=lx-qx,nz=lz-qz,depth:number;
      const far=Math.hypot(nx,nz);
      if(far>1e-6){if(far>=r)continue;nx/=far;nz/=far;depth=r-far}
      else{
        const px=w-Math.abs(lx),pz=d-Math.abs(lz),down=b.kind==="ramp"&&b.rise?(top-y-up)*b.d/Math.abs(b.rise):Infinity;
        // Partway up a slope the short way out is back down it.
        if(down<Math.min(px,pz)){nx=0;nz=b.rise>0?-1:1;depth=down+.01}
        else if(px<pz){nx=lx<0?-1:1;nz=0;depth=px+r}else{nx=0;nz=lz<0?-1:1;depth=pz+r}
      }
      if(!best||depth>best.depth)best={nx:nx*c+nz*s,nz:nz*c-nx*s,depth,block:b};
    }
    return best;
  }
  // The nearest road on land, however far off it is.
  street(x:number,z:number){
    let d=Infinity,on:Track|undefined,s=0;
    for(const t of this.tracks)if(t.way.kind!=="bridge"){const n=nearestAlong(t,{x,z},d);if(n.d<d){d=n.d;on=t;s=n.s}}
    return on&&along(on,s);
  }
  // The middle of the road whose tarmac or pavement is under a point, or nothing when that is off the road.
  road(x:number,z:number){
    for(const t of this.tracks)if(t.way.kind!=="bridge"){const r=t.way.width/2+t.way.walk,n=nearestAlong(t,{x,z},r);if(n.d<r)return along(t,n.s)}
  }
  water(x:number,z:number){return shore(x,z)<0}
  // The runway and the grass beside it.
  airfield(x:number,z:number){const t=this.strip;return !!t&&nearestAlong(t,{x,z},22).d<t.way.width/2+7}
  // What is under a tyre.
  ground(x:number,z:number,y:number):"asphalt"|"pavement"|"wood"|"sand"|"grass"{
    if(!this.zone)return "asphalt";
    const top=this.land(x,z);if(y-top>.18){for(const b of this.near(x,z))if(b.kind!=="rail"&&Math.abs(surface(b,x,z)-y)<.4&&(Math.abs(z+250)<28&&x>47||x>52&&x<68&&z>-487&&z<-47))return "wood";if(y-top>.35)return "asphalt"}
    for(const t of this.tracks){const half=t.way.width/2,n=nearestAlong(t,{x,z},half+t.way.walk);if(n.d<half+t.way.walk&&Math.abs(along(t,n.s).y-top)<2)return n.d<half?"asphalt":"pavement"}
    return laid[this.zone[Math.floor((z-north)/cellSize)*nx+Math.floor((x-west)/cellSize)]??0]||(x>49&&z<108&&z>-512||shore(x,z)<11?"sand":"grass");
  }
}
const none:Block[]=[],laid=["","pavement","pavement","grass","asphalt","sand","pavement","pavement"] as const;
// How far a point lies up a triangle whose near side, or near corner, is at the bottom of a climb.
function weights(x:number,z:number,ux:number,uz:number,vx:number,vz:number){
  const n=ux*vz-uz*vx,u=(x*vz-z*vx)/n,v=(ux*z-uz*x)/n;return u<-.002||v<-.002||u+v>1.002?undefined:[u,v];
}
const slope=(x:number,z:number,ux:number,uz:number,vx:number,vz:number)=>weights(x,z,ux,uz,vx,vz)?.[1];
const slope2=(x:number,z:number,ux:number,uz:number,vx:number,vz:number)=>{const w=weights(x,z,ux,uz,vx,vz);return w&&w[0]+w[1]};
