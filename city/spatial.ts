// X points east, Z south. Yaw zero faces south and grows towards east.
export type Point = { x: number; z: number };
export type Pose = Point & { y: number; yaw: number };
export const angle = (a:Point,b:Point) => Math.atan2(b.x-a.x,b.z-a.z);
export const wrap = (r:number) => Math.atan2(Math.sin(r),Math.cos(r));
export const mix = (a:number,b:number,f:number) => a+(b-a)*f;
export const clamp = (n:number,lo=0,hi=1) => Math.min(hi,Math.max(lo,n));
export const smooth = (t:number) => clamp(t)**2*(3-2*clamp(t));
let turned=0,sin=0,cos=1;
export function offset(p:Point, yaw:number, right:number, forward:number):Point {
  if(yaw!==turned){turned=yaw;sin=Math.sin(yaw);cos=Math.cos(yaw)}
  return { x:p.x+cos*right+sin*forward, z:p.z-sin*right+cos*forward };
}
export function hash(seed:number,name:string) {
  let x = seed ^ 0x811c9dc5;
  for (let i=0;i<name.length;i++) x = Math.imul(x^name.charCodeAt(i),16777619);
  return x >>> 0;
}
export type Rng=()=>number;
export function random(seed:number):Rng {
  let n=seed|0;
  return () => {
    n=(n+0x6D2B79F5)|0;
    let t=Math.imul(n^(n>>>15),1|n);
    t^=t+Math.imul(t^(t>>>7),61|t);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}
