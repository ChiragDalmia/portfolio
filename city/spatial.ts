// World X points east, Z south. Yaw zero faces south, positive rotation
// turns towards east. A frontage pivot is the public approach to the door.
export type Point = { x: number; z: number };
export type Pose = Point & { y: number; yaw: number };
export type Pair = [number, number];
export type Solid = Point & { w: number; d: number; base: number; h: number; yaw: number; id: string; vault?: boolean };
export const cell = 128, cols = 16, rows = 12, east = cell*cols/2, south = cell*rows/2;
export const rad = Math.PI/180;
export const distance = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.z-b.z);
export const angle = (a:Point,b:Point) => Math.atan2(b.x-a.x,b.z-a.z);
export const wrap = (r:number) => Math.atan2(Math.sin(r),Math.cos(r));
export const mix = (a:number,b:number,f:number) => a+(b-a)*f;
export const clamp = (n:number,lo=0,hi=1) => Math.min(hi,Math.max(lo,n));
export const smooth = (t:number) => clamp(t)**2*(3-2*clamp(t));
export const point = ([x,z]:number[]): Point => ({x,z});
export const tile = (x:number,z:number) => Math.floor((z+south)/cell)*cols+Math.floor((x+east)/cell);
export const corner = (id:number) => ({ x: (id%cols)*cell-east, z: Math.floor(id/cols)*cell-south });
export const inside = (x:number,z:number,margin=0) => Math.abs(x)<east-margin && Math.abs(z)<south-margin;
let turned=0,sin=0,cos=1;
export function offset(p:Point, yaw:number, right:number, forward:number):Point {
  if(yaw!==turned){turned=yaw;sin=Math.sin(yaw);cos=Math.cos(yaw)}
  return { x:p.x+cos*right+sin*forward, z:p.z-sin*right+cos*forward };
}
export function local(p: Point, box:Point & {yaw:number}):Point {
  return offset({x:0,z:0},-box.yaw,p.x-box.x,p.z-box.z);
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
export function nearestOn(p:Point,a:Point,b:Point) {
  const dx=b.x-a.x, dz=b.z-a.z;
  const t=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1));
  const x=a.x+t*dx,z=a.z+t*dz;
  return {x,z,t,d2:(x-p.x)**2+(z-p.z)**2};
}
export function onSolid(p: Point,b:Solid,margin=0) {
  const q=local(p,b);
  return Math.abs(q.x)<b.w*.5+margin && Math.abs(q.z)<b.d*.5+margin;
}
export function contacts(a:Solid,b:Solid,margin=0) {
  if(a.base+a.h<=b.base||b.base+b.h<=a.base) return false;
  const c=Math.abs(Math.cos(a.yaw-b.yaw)),s=Math.abs(Math.sin(a.yaw-b.yaw));
  const separates=(u:Solid,v:Solid)=>{
    const p=local(u,v);
    return Math.abs(p.x)*2>=v.w+c*u.w+s*u.d+margin*2 || Math.abs(p.z)*2>=v.d+s*u.w+c*u.d+margin*2;
  };
  return !separates(a,b) && !separates(b,a);
}
// A swept disk against an oriented box. Return first time and contact
// normal. The same query protects door sockets and the camera's near plane.
export function sweep(a:Point,b:Point,box:Solid,r:number) {
  const pa=local(a,box),pb=local(b,box);
  let entry=-Infinity,exit=Infinity,nx=0,nz=0;
  for(const axis of ["x","z"] as const) {
    const half=(axis==="x"?box.w:box.d)*.5+r;
    const d=pb[axis]-pa[axis];
    if(Math.abs(d)<1e-9) {
      if(Math.abs(pa[axis])>=half) return;
      continue;
    }
    const near=(-Math.sign(d)*half-pa[axis])/d;
    if(near>entry) { entry=near; nx=axis==="x"?-Math.sign(d):0; nz=axis==="z"?-Math.sign(d):0; }
    exit=Math.min(exit,(Math.sign(d)*half-pa[axis])/d);
  }
  if(exit<Math.max(entry,0)||entry>1) return;
  if(entry<-.0001) {
    // Already touching. A shallow overlap may leave but never go deeper.
    const dx=box.w*.5+r-Math.abs(pa.x),dz=box.d*.5+r-Math.abs(pa.z);
    if(Math.min(dx,dz)>.24)return;
    nx=dx<=dz?Math.sign(pa.x):0;nz=dx<=dz?0:Math.sign(pa.z);
    if((pb.x-pa.x)*nx+(pb.z-pa.z)*nz>=-1e-9)return;
    entry=0;
  }
  const normal=offset({x:0,z:0},box.yaw,nx,nz);
  return {t:Math.max(0,entry),nx:normal.x,nz:normal.z,box};
}
export function polygon(p:Point,vertices:number[][]) {
  let hit=false;
  for(let i=0,j=vertices.length-1;i<vertices.length;j=i++){
    const [x,z]=vertices[i],[u,v]=vertices[j];
    if((z>p.z)!==(v>p.z) && p.x < x+(u-x)*(p.z-z)/(v-z)) hit=!hit;
  }
  return hit;
}
