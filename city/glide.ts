import type { Vehicle } from "./game.ts";
import { clamp } from "./spatial.ts";

// Flies a computer's plane along a smooth line through points in the air, x, height and z, and leans it into every bend the way a
// wing has to. The same moment always gives the same place, so a scene can start anywhere. Says how far along it is, from 0 to 1.
export function glide(c:Vehicle,points:number[][],t:number,speed=46):number{
  const n=points.length-1,at=(i:number)=>points[clamp(i,0,n)],long=points.slice(1).map((p,i)=>Math.hypot(...p.map((q,k)=>q-points[i][k]))||1),all=long.reduce((a,b)=>a+b,0);
  const spot=(s:number)=>{
    let i=0;s=clamp(s,0,all);while(i<n-1&&s>long[i])s-=long[i++];const k=s/long[i],a=at(i),b=at(i+1);
    // Slopes at both ends follow the spacing, so uneven points neither rush nor loop.
    return a.map((p,j)=>{const m=i?(b[j]-at(i-1)[j])/(long[i-1]+long[i])*long[i]:b[j]-p,q=i<n-1?(at(i+2)[j]-p)/(long[i]+long[i+1])*long[i]:b[j]-p;return p+k*(m+k*(3*(b[j]-p)-2*m-q+k*(m+q-2*(b[j]-p))))});
  };
  // Far enough apart that the lean comes on over half a second.
  const s=clamp(t*speed,0,all),h=Math.min(14,all/4),mid=clamp(s,h,all-h),[x,y,z]=spot(s),a=spot(mid-h),o=spot(mid),b=spot(mid+h),near=spot(Math.max(0,s-1)),far=spot(Math.min(all,s+1));
  const [dx,dy,dz]=far.map((p,i)=>(p-near[i])),d=Math.hypot(dx,dy,dz)||1,flat=Math.hypot(dx,dz)||1,bend=(speed/h)**2,ax=(b[0]+a[0]-2*o[0])*bend,az=(b[2]+a[2]-2*o[2])*bend,ay=(b[1]+a[1]-2*o[1])*bend;
  Object.assign(c,{x,y,z,vx:dx/d*speed,vy:dy/d*speed,vz:dz/d*speed,yaw:Math.atan2(dx,dz),pitch:-Math.atan2(dy,flat),roll:-Math.atan2((ax*dz-az*dx)/flat,Math.max(3,12+ay)),spin:0,ground:false,air:t,goal:undefined,track:undefined});
  return s/all;
}
