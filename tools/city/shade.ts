import { cell,corner,offset,rad,clamp,type Point,type Solid } from "../../city/spatial.ts";
import type { Place } from "../../city/atlas.ts";

// A ground-only, quarter-metre mask. The first channel records contact
// occlusion. The sun's own shadows move with the clock and are drawn live. An optional second channel encodes pools of
// lamplight. Rasterizing in world coordinates gives adjacent tiles the same
// texel origins.
const rate=4,side=cell*rate;
type Tree=number[];
export function bakeShade(id:number,bounds:Solid[],plants:Tree[],props:Place[],lamps:number[][]=[]){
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
  const cast=(x:number,z:number,w:number,d:number,yaw:number,deep=150)=>{
    const c={x,z};
    const box=(e:number)=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>offset(c,yaw,a*(w/2+e),b*(d/2+e)));
    for(const [e,v] of [[1.9,.14],[1.45,.25],[1.05,.38],[.7,.54],[.4,.74],[.17,1]])mask(box(e*Math.min(1,.3+Math.max(w,d)*.08)),v*deep);
  };
  function pool(x:number,z:number){
    pixels=pools??=new Uint8Array(side*side);
    for(let n=16;n>=1;n--)oval(x,z,n*.5,n*.5,255*(1-n/17)**1.7);
    pixels=shadows;
  }
  for(const b of bounds){
    if(!range(b,(b.w+b.d)*.5+3)||Math.max(b.w,b.d)<.2)continue;
    cast(b.x,b.z,b.w,b.d,b.yaw);
  }
  for(const [x,,z,size,k] of plants) {
    if(!range({x,z},13)||k===3)continue;
    for(const [r,v] of [[2.6,18],[2,32],[1.3,52],[.75,92],[.45,135]])oval(x,z,r*size,r*size,v);
  }
  for(const p of props) {
    if(!range(p,10))continue;
    const k=p.prefab;
    if(k==="post"||k==="switch"||k==="flag")cast(p.x,p.z,.23,.23,0,110);
    if(k==="post")pool(p.x,p.z);
    if(k==="stop"){
      const a=(p.yaw??0)*rad,q=offset(p,a,0,-2.5);cast(q.x,q.z,5.29,2.75,a,120);
    }
  }
  for(const [x,,z] of lamps)if(range({x,z},9))pool(x,z);
  if(!pools)return pixels.some(v=>v)?pixels:new Uint8Array();
  const combined=new Uint8Array(side*side*2);
  for(let i=0;i<pixels.length;i++){combined[i*2]=shadows[i];combined[i*2+1]=pools[i]}
  return combined;
}
