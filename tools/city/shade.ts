import { cell,corner,offset,rad,clamp,type Point,type Solid } from "../../city/spatial.ts";
import type { Place } from "../../city/atlas.ts";

// A ground-only, quarter-metre mask. The first channel records
// graphic shade and contact occlusion. An optional second channel encodes pools of
// lamplight. Rasterizing in world coordinates gives adjacent tiles the same
// texel origins. No shadow pass, scene traversal or runtime drawing is needed.
const rate=4,side=cell*rate;
type Tree=number[];
export function bakeShade(id:number,bounds:Solid[],plants:Tree[],props:Place[]){
  const shadows=new Uint8Array(side*side),origin=corner(id);
  let pixels=shadows,pools:Uint8Array<ArrayBuffer>|undefined;
  const east=origin.x+cell,south=origin.z+cell;
  const range=(p:Point,r:number)=>p.x+r>=origin.x&&p.z+r>=origin.z&&p.x-r<=east&&p.z-r<=south;
  const span=(z:number,x1:number,x2:number,value:number)=>{
    const start=Math.max(0,Math.ceil((x1-origin.x)*rate-.5)),end=Math.min(side,Math.ceil((x2-origin.x)*rate-.5));
    const base=z*side;
    for(let i=base+start;i<base+end;i++)if(value>pixels[i])pixels[i]=value;
  };
  function mask(points:Point[],v:number){
    const lo=Math.max(0,Math.ceil((Math.min(...points.map(p=>p.z))-origin.z)*rate-.5));
    const hi=Math.min(side,Math.ceil((Math.max(...points.map(p=>p.z))-origin.z)*rate-.5));
    for(let j=lo;j<hi;j++){
      const z=origin.z+(j+.5)/rate;
      let left=Infinity,right=-Infinity;
      for(let i=0;i<points.length;i++){
        const a=points[i],b=points[(i+1)%points.length];
        if(a.z<=z&&b.z>z||a.z>z&&b.z<=z){
          const x=a.x+(b.x-a.x)*(z-a.z)/(b.z-a.z);
          left=Math.min(left,x);right=Math.max(right,x);
        }
      }
      if(right>=left)span(j,left,right,v);
    }
  }
  const oval=(x:number,z:number,rx:number,rz:number,v:number)=>{
    const top=(z-origin.z)*rate-.5,b=rz*rate;
    const end=Math.min(side,Math.ceil(top+b));
    for(let j=Math.max(0,Math.ceil(top-b));j<end;j++){
      const w=Math.sqrt(clamp(1-((j-top)/b)**2))*rx;
      span(j,x-w,x+w,v);
    }
  };
  const cast=(x:number,z:number,w:number,d:number,yaw:number,h:number,strength=76)=>{
    const c={x,z};
    const box=(e:number)=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>offset(c,yaw,a*(w/2+e),b*(d/2+e)));
    const high=box(0),low=high.map(({x,z})=>({x:x-h*.72,z:z-h*.54}));
    // Footprints and the swept silhouette of each visible roof edge.
    mask(low,strength);
    for(let k=0;k<4;k++){
      const next=(k+1)%4;mask([high[k],high[next],low[next],low[k]],strength);
    }
    mask(box(.45),45);mask(box(.21),118);
  };
  for(const b of bounds){
    const height=Math.min(23,b.h);
    if(!range(b,(b.w+b.d)*.5+height+1)||Math.max(b.w,b.d)<1)continue;
    cast(b.x,b.z,b.w,b.d,b.yaw,height);
  }
  for(const [x,,z,size,k] of plants) {
    if(!range({x,z},13)||k===3)continue;
    oval(x,z,.85*size,.63*size,112);
    mask([{x:x-.19,z:z+.17},{x:x+.18,z:z-.17},{x:x-3.6*size+.2,z:z-2.9*size-.17},{x:x-3.6*size-.2,z:z-2.9*size+.18}],88);
    const s=k===2?size*.7:size;
    for(const [dx,dz,r] of [[0,0,2.02],[-1.67,.4,1.34],[1.05,-1.12,1.35],[-.5,-1.7,1.18]]){
      oval(x+size*(dx-3.4),z+size*(dz-2.57),r*s*1.05,r*s*.95,74);
    }
  }
  for(const p of props) {
    if(!range(p,10))continue;
    const k=p.prefab;
    if(k==="post"||k==="switch"||k==="flag"){
      const h=k==="switch"?2.51:5;
      cast(p.x,p.z,.23,.23,0,h,104);
      oval(p.x-h*.72,p.z-h*.54,.51,.39,91);
    }
    if(k==="post"){
      pixels=pools??=new Uint8Array(side*side);
      for(let n=6;n>=1;n--)oval(p.x,p.z,n*.53,n*.52,(7-n)*39);
      pixels=shadows;
    }
    if(k==="stop"){
      const a=(p.yaw??0)*rad,q=offset(p,a,0,-2.5);cast(q.x,q.z,5.29,2.75,a,3.25);
    }
  }
  if(!pools)return pixels.some(v=>v)?pixels:new Uint8Array();
  const combined=new Uint8Array(side*side*2);
  for(let i=0;i<pixels.length;i++){combined[i*2]=shadows[i];combined[i*2+1]=pools[i]}
  return combined;
}
