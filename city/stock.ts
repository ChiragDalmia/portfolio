import { basin,coast,easternmost,north,shore,southern,west } from "./land.ts";
import type { Geometry } from "./mesh.ts";
import type { Plan } from "./plan.ts";
import { props,type PropKind } from "./props.ts";
import { clutter } from "./shape.ts";
import { clamp } from "./spatial.ts";

export type Stock={things:Record<PropKind,Geometry>;coast:Uint8Array<ArrayBuffer>};
// Metres to the waterline for every point of the bay, small enough to sample in a shader. A walled basin is deep right up to its walls, so there it falls away at once.
const off=(x:number,z:number)=>{const m=shore(x,z);return m<0&&z>basin.z0&&z<basin.z1?Math.min(m,Math.max(-60,m*(1+39*clamp((coast(z)+12-x)/12)))):m};
export function coastline(n=384){
  const data=new Uint8Array(n*n),w=easternmost-west+160,d=southern-north+160;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++)data[j*n+i]=clamp((off(west-80+(i+.5)/n*w,north-80+(j+.5)/n*d)+64)/128)*255;
  return data;
}
// The plan with one small model for each kind of thing in it, and the shape of the shore.
export const furnish=(plan:Plan):Plan&{stock:Stock}=>({...plan,stock:{things:Object.fromEntries((Object.keys(props) as PropKind[]).map(k=>[k,clutter(k)])) as Stock["things"],coast:coastline()}});
