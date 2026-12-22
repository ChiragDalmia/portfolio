// Static kits and moving scenery use one compact vertex format. Colours are
// sRGB paint swatches. The fourth byte controls the night light contribution.
import { clamp, offset, type Point } from "./spatial.ts";
export type XYZ=[number,number,number];
export type RGB=[number,number,number];
export type Paint=string|RGB;
export function rgb(color:Paint):RGB {
  if(typeof color!=="string")return color;
  const n=Number.parseInt(color.slice(1),16);
  return [n>>16,(n>>8)&255,n&255];
}
export function shade(color:Paint,k=1):RGB{
  const [r,g,b]=rgb(color);
  const blue=Math.max(0,1-k);
  return [clamp(Math.round(r*k+25*blue),0,255),clamp(Math.round(g*k+44*blue),0,255),clamp(Math.round(b*k+87*blue),0,255)];
}
export type Geometry={vertices:number;indices:number;geometry:ArrayBuffer};
export class Mesh {
  positions:number[]=[];
  colors:number[]=[];
  indices:number[]=[];
  origin:Point;
  scale:number;
  constructor(origin:Point={x:0,z:0},scale=100){this.origin=origin;this.scale=scale}
  face(points:XYZ[],color:Paint,light=1,glow=0) {
    const i=this.positions.length/3;
    const [r,g,b]=shade(color,light);
    for(const [x,y,z] of points){
      this.positions.push((x-this.origin.x)*this.scale,y*this.scale,(z-this.origin.z)*this.scale);
      this.colors.push(r,g,b,glow);
    }
    for(let n=1;n<points.length-1;n++)this.indices.push(i,i+n,i+n+1);
  }
  // A shop window. Its colour bytes carry position and width in metres, and
  // the shader builds the room behind the glass.
  window(a:XYZ,b:XYZ,c:XYZ,d:XYZ,width:number,theme=0){
    const i=this.positions.length/3,size=clamp(Math.round(width*16),1,255);
    for(const [[x,y,z],u,v] of [[a,0,0],[b,255,0],[c,255,255],[d,0,255]] as [XYZ,number,number][]){
      this.positions.push((x-this.origin.x)*this.scale,y*this.scale,(z-this.origin.z)*this.scale);
      this.colors.push(u,v,size,36+theme);
    }
    this.indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  quad(a:XYZ,b:XYZ,c:XYZ,d:XYZ,color:Paint,k=1,glow=0){this.face([a,b,c,d],color,k,glow)}
  // yaw in radians, +Z is the front. A closed underside is only useful
  // where the player can actually look up from below the object.
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:Paint,yaw=0,glow=0,base=false) {
    const centre={x,z},s=Math.sin(yaw),c=Math.cos(yaw);
    const corners=[[-1,1],[1,1],[1,-1],[-1,-1]].map(([u,v])=>offset(centre,yaw,w*u/2,d*v/2));
    const top:XYZ[]=corners.map(p=>[p.x,y+h/2,p.z]),bottom:XYZ[]=corners.map(p=>[p.x,y-h/2,p.z]);
    this.face(top,color,1.105,glow);
    if(base)this.face(bottom,color,.52,glow);
    if(h<.014)return;
    const light=[s*.55+c*.45,c*.55-s*.45,-s*.55-c*.45,-c*.55+s*.45];
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      this.quad(bottom[i],bottom[j],top[j],top[i],color,light[i]>.06?1:light[i]>-.1?.83:.68,glow);
    }
  }
  cylinder(x:number,y:number,z:number,r:number,h:number,color:Paint,sides=8,rTop=r,glow=0) {
    const ring=(i:number,t:number):XYZ=>[x+Math.sin(i*Math.PI*2/sides)*t*r,y-h/2,z+Math.cos(i*Math.PI*2/sides)*t*r];
    const upper:XYZ[]=[];
    for(let i=0;i<sides;i++){
      const a=ring(i,1),b=ring(i+1,1),c=ring(i+1,rTop/r),d=ring(i,rTop/r);
      c[1]+=h;d[1]+=h;upper.push(d);
      this.face(rTop===0?[a,b,c]:[a,b,c,d],color,.85+.18*Math.cos((i+.5)*Math.PI*2/sides-.8),glow);
    }
    if(rTop>0)this.face(upper,color,1.1,glow);
  }
  rod(a:XYZ,b:XYZ,r:number,color:Paint,sides=5,glow=0){
    const [x,y,z]=a,dx=b[0]-x,dy=b[1]-y,dz=b[2]-z;
    const len=Math.hypot(dx,dy,dz);
    if(len<.001)return;
    const yaw=Math.atan2(dx,dz),s=Math.sin(yaw),c=Math.cos(yaw);
    const ring=(i:number,p:XYZ):XYZ=>{
      const co=r*Math.cos(Math.PI*2*i/sides),si=r*Math.sin(Math.PI*2*i/sides);
      return [p[0]+co*c-si*s*dy/len,p[1]+si*Math.hypot(dx,dz)/len,p[2]-co*s-si*c*dy/len];
    };
    for(let i=0;i<sides;i++)this.quad(ring(i,a),ring(i+1,a),ring(i+1,b),ring(i,b),color,.88+.16*Math.sin(i*Math.PI*2/sides),glow);
  }
  disc(x:number,y:number,z:number,w:number,d:number,color:Paint,sides=10,glow=0) {
    const pts:XYZ[]=Array.from({length:sides},(_,i)=>[x+w*.5*Math.sin(i*Math.PI*2/sides),y,z+d*.5*Math.cos(i*Math.PI*2/sides)]);
    this.face(pts,color,1,glow);
  }
  build():Geometry {
    const vertices=this.positions.length/3,indices=this.indices.length;
    if(vertices>=65536)throw new Error("16-bit geometry overflow ("+vertices+" vertices)");
    if(this.positions.some(n=>!Number.isFinite(n)||Math.abs(n)>32767))throw new Error("Geometry outside the coordinate bounds.");
    const geometry=new ArrayBuffer(vertices*10+indices*2);
    const pos=new Int16Array(geometry,0,vertices*3);
    for(let i=0;i<pos.length;i++)pos[i]=Math.round(this.positions[i]);
    new Uint8Array(geometry,vertices*6,vertices*4).set(this.colors);
    new Uint16Array(geometry,vertices*10).set(this.indices);
    return {vertices,indices,geometry};
  }
}
