// Static kits and moving scenery use one compact vertex format: place, sRGB paint
// with a night light byte, the order, then which way it faces and what it is made of.
import { clamp, offset, type Point } from "./spatial.ts";
export type XYZ=[number,number,number];
export type RGB=[number,number,number];
export type Paint=string|RGB;
// The shader keeps a texture and a finish for each of these.
export const stuff={plaster:0,paint:1,metal:2,wood:3,concrete:4,tile:5,ribbed:6,cloth:7,leaf:8,bark:9,rock:10,rubber:11,chrome:12,brick:13,glass:14,tower:15,window:16,shop:17,sand:18,coat:19,skin:20,hair:21};
const known=new Map<string,RGB>();
export function rgb(color:Paint):RGB {
  if(typeof color!=="string")return color;
  let c=known.get(color);
  if(!c){const n=Number.parseInt(color.slice(1),16);known.set(color,c=[n>>16,(n>>8)&255,n&255])}
  return c;
}
export function shade(color:Paint,k=1):RGB{
  const c=rgb(color);
  return k===1?c:c.map(v=>clamp(Math.round(v*k),0,255)) as RGB;
}
// Nobody says what a plank or a post is made of. Its colour and its size do.
export function guess([r,g,b]:RGB,size=0){
  const hi=Math.max(r,g,b),span=hi-Math.min(r,g,b),warm=(g-b)/(span||1);
  if(hi<92)return stuff.metal;
  if(r===hi&&span>hi*.3&&hi<235&&warm>.26&&warm<.62)return stuff.wood;
  if(span<hi*.17&&hi<205)return size>1.5?stuff.concrete:stuff.metal;
  return size>1.5?stuff.plaster:stuff.paint;
}
// Four small numbers kept as one, because a city holds a quarter of a million of them.
export const four=(a:number,b:number,c:number,d:number)=>a&255|(b&255)<<8|(c&255)<<16|d<<24;
export type Geometry={vertices:number;indices:number;geometry:ArrayBuffer};
export class Mesh {
  positions:number[]=[];
  colors:number[]=[];
  facing:number[]=[];
  indices:number[]=[];
  origin:Point;
  scale:number;
  // A jointed model is rounded off later, once it is whole.
  sided:boolean;
  // Set while everything drawn is one material. Otherwise each piece is guessed.
  of=-1;
  constructor(origin:Point={x:0,z:0},scale=100,sided=true){this.origin=origin;this.scale=scale;this.sided=sided}
  face(points:XYZ[],color:Paint,k=1,glow=0,size=0,normals?:XYZ[]) {
    const {positions,colors,facing,indices,origin,scale}=this,i=positions.length/3,c=shade(color,k),ink=four(c[0],c[1],c[2],glow),count=points.length;
    for(let n=0;n<count;n++){
      const p=points[n];positions.push((p[0]-origin.x)*scale,p[1]*scale,(p[2]-origin.z)*scale);colors.push(ink);
      if(n>1)indices.push(i,i+n-1,i+n);
    }
    if(!this.sided)return;
    // Four corners get a number each, so the shader can round and wear the edges between them.
    const kind=(this.of<0?guess(c,size):this.of)*5,[a,b]=points;let u=0,v=127,w=0;
    if(!normals)for(let n=2;n<count;n++){
      const e=points[n],x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],p=e[0]-a[0],q=e[1]-a[1],r=e[2]-a[2],s=y*r-z*q,t=z*p-x*r,o=x*q-y*p,l=127/Math.sqrt(s*s+t*t+o*o);
      if(l<1e9){u=s*l;v=t*l;w=o*l;break}
    }
    for(let n=0;n<count;n++)if(normals){const e=normals[n];facing.push(four(e[0]*127,e[1]*127,e[2]*127,kind))}else facing.push(four(u,v,w,count===4?kind+n+1:kind));
  }
  // A strip of leaves. Its light byte says how far along the frond each end is, and the shader cuts out what lies between.
  card(points:XYZ[],normals:XYZ[],color:Paint,from=0,to=1){
    const i=this.positions.length/3,c=rgb(color);
    points.forEach((p,n)=>{
      this.positions.push((p[0]-this.origin.x)*this.scale,p[1]*this.scale,(p[2]-this.origin.z)*this.scale);this.colors.push(four(c[0],c[1],c[2],(n<2?from:to)*255));
      const [x,y,z]=normals[n%normals.length];this.facing.push(four(x*127,y*127,z*127,stuff.leaf*5+(n===1||n===2?2:1)));
    });
    this.indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  // A window or a shopfront. Its colour bytes carry its size and a seed, and the
  // shader builds the frame, the glass and the room behind it.
  window(points:XYZ[],w:number,h:number,seed:number,style:number,kind=stuff.window){
    const was=this.of;this.of=kind;this.face(points,[clamp(Math.round(w*12),1,255),clamp(Math.round(h*12),1,255),seed&255],1,style);this.of=was;
  }
  quad(a:XYZ,b:XYZ,c:XYZ,d:XYZ,color:Paint,k=1,glow=0,size=0){this.face([a,b,c,d],color,k,glow,size)}
  // yaw in radians, +Z is the front. A closed underside is only useful
  // where the player can actually look up from below the object.
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:Paint,yaw=0,glow=0,base=false) {
    const centre={x,z},size=w+h+d-Math.max(w,h,d)-Math.min(w,h,d);
    const corners=[[-1,1],[1,1],[1,-1],[-1,-1]].map(([u,v])=>offset(centre,yaw,w*u/2,d*v/2));
    const top:XYZ[]=corners.map(p=>[p.x,y+h/2,p.z]),bottom:XYZ[]=corners.map(p=>[p.x,y-h/2,p.z]);
    this.face(top,color,1,glow,size);
    if(base)this.face([...bottom].reverse(),color,1,glow,size);
    if(h<.014)return;
    for(let i=0;i<4;i++){const j=(i+1)%4;this.face([bottom[i],bottom[j],top[j],top[i]],color,1,glow,size)}
  }
  cylinder(x:number,y:number,z:number,r:number,h:number,color:Paint,sides=8,rTop=r,glow=0) {
    const lean=(r-rTop)/h,l=Math.hypot(1,lean),upper:XYZ[]=[];
    const way=(i:number):XYZ=>[Math.sin(i*Math.PI*2/sides)/l,lean/l,Math.cos(i*Math.PI*2/sides)/l],at=(n:XYZ,t:number,up:number):XYZ=>[x+n[0]*l*t,y+up*h/2,z+n[2]*l*t];
    for(let i=0;i<sides;i++){
      const a=way(i),b=way(i+1);upper.push(at(a,rTop,1));
      this.face(rTop===0?[at(a,r,-1),at(b,r,-1),at(b,0,1)]:[at(a,r,-1),at(b,r,-1),at(b,rTop,1),at(a,rTop,1)],color,1,glow,r,[a,b,b,a]);
    }
    if(rTop>0)this.face(upper,color,1,glow,r);
  }
  rod(a:XYZ,b:XYZ,r:number,color:Paint,sides=5,glow=0){
    const [x,y,z]=a,dx=b[0]-x,dy=b[1]-y,dz=b[2]-z,len=Math.hypot(dx,dy,dz);
    if(len<.001)return;
    const yaw=Math.atan2(dx,dz),s=Math.sin(yaw),c=Math.cos(yaw),up=Math.hypot(dx,dz)/len;
    const way=(i:number):XYZ=>{const co=Math.cos(Math.PI*2*i/sides),si=Math.sin(Math.PI*2*i/sides);return [co*c-si*s*dy/len,si*up,-co*s-si*c*dy/len]};
    const at=(n:XYZ,p:XYZ):XYZ=>[p[0]+n[0]*r,p[1]+n[1]*r,p[2]+n[2]*r];
    for(let i=0;i<sides;i++){const n=way(i),o=way(i+1);this.face([at(n,a),at(o,a),at(o,b),at(n,b)],color,1,glow,0,[n,o,o,n])}
  }
  disc(x:number,y:number,z:number,w:number,d:number,color:Paint,sides=10,glow=0) {
    const pts:XYZ[]=Array.from({length:sides},(_,i)=>[x+w*.5*Math.sin(i*Math.PI*2/sides),y,z+d*.5*Math.cos(i*Math.PI*2/sides)]);
    this.face(pts,color,1,glow,w);
  }
  build():Geometry {
    const vertices=this.positions.length/3,indices=this.indices.length;
    if(vertices>=65536)throw new Error("16-bit geometry overflow ("+vertices+" vertices)");
    const geometry=new ArrayBuffer(vertices*10+indices*2+this.facing.length*4);
    const pos=new Int16Array(geometry,0,vertices*3);
    for(let i=0;i<pos.length;i++){const n=this.positions[i];if(!(Math.abs(n)<=32767))throw new Error("Geometry outside the coordinate bounds.");pos[i]=Math.round(n)}
    const bytes=(list:number[],at:number)=>new Uint8Array(geometry,at,list.length*4).set(new Uint8Array(new Int32Array(list).buffer));
    bytes(this.colors,vertices*6);bytes(this.facing,vertices*10+indices*2);
    new Uint16Array(geometry,vertices*10,indices).set(this.indices);
    return {vertices,indices,geometry};
  }
}
