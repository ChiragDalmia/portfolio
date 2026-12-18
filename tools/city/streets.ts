import { Mesh, shade, type XYZ } from "../../city/mesh.ts";
import { cell, clamp, corner, distance, hash, mix, nearestOn, offset, random, tile, type Point } from "../../city/spatial.ts";
import { shore, type Segment, type Terrain } from "../../city/terrain.ts";

const asphalt="#565d77",lime="#fff3b9",steel="#273854";
const minerals=["#efd2ab","#edcda8","#f1d5ac","#e8c9a2"];
export function publicSquare(x:number,z:number) {
  return (Math.abs(x+12)<99 && z>200&&z<329) || (x>54&&x<217&&z>103&&z<218) ||
    (x>72&&x<254 && z>270&&z<349) || (x>535&&x<889&&z>195&&z<291) ||
    (x> -866 && x< -587 && z>85&&z<185) || (x>41&&x<289 && z< -323&&z> -447);
}
function color(x:number,z:number,h:number,n:number) {
  if(h<1.05 || shore(x,z)<9)return "#f2cc84";
  if(z< -370&&x<0)return ["#e1efff","#deebfa","#e2edff","#e6f2ff"][n];
  if(publicSquare(x,z))return minerals[n];
  if(z< -172&&x< -318)return ["#84aa67","#80a466","#88a85c","#90ac68"][n];
  if(x>=-388&&x<443&&z>=-252&&z<376)return ["#abca8a","#b3cd8a","#acc887","#a8c688"][n];
  return ["#84c180","#8ac685","#8ac487","#7bbe80"][n];
}
export function ground(mesh:Mesh,land:Terrain,id:number) {
  const p=corner(id),size=4;
  const rand=random(hash(id,"stone"));
  function groundPoint(x:number,z:number):XYZ{return [x,land.ground(x,z),z]}
  for(let x=p.x;x<p.x+cell;x+=size) for(let z=p.z;z<p.z+cell;z+=size){
    const a=groundPoint(x,z),b=groundPoint(x,z+size),c=groundPoint(x+size,z+size),d=groundPoint(x+size,z);
    if(Math.max(a[1],b[1],c[1],d[1])<-.1)continue;
    const paint=color(x+size/2,z+size/2,a[1],Math.floor(rand()*4));
    const slope=(a[1]-c[1])/size;
    mesh.quad(a,b,c,d,paint,clamp(1+slope*.28,.53,1.1),publicSquare(x+2,z+2)?2:1);
  }
}
const crossing=(s:Segment)=>s.road.prefab==="crossing";
const bridge=(s:Segment)=>s.road.prefab==="bridge"||s.road.circuit!==undefined;
function strip(mesh:Mesh,land:Terrain,s:Segment,from:number,to:number,yaw:number,id:number) {
  const {a,b,road:r,length}=s;
  const deck=bridge(s),track=r.prefab==="rails",zebra=crossing(s),path=r.prefab==="path",course=r.circuit!==undefined;
  const u=Math.min(1,from/length),v=Math.min(1,to/length);
  const position=(t:number)=>({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t)});
  const mid=position((u+v)/2);
  if(tile(mid.x,mid.z)!==id)return;
  const hAt=(t:number,p:Point)=>deck?mix(s.from,s.to,t):land.ground(p.x,p.z);
  // Overlap neighbouring strips at turns, using a shared tangent at every
  // course sample. This avoids cracks in the Kerbs on tight hairpins.
  const tangent=(i:number)=>{
    const nodes=r.points;
    const prev=nodes[i-1]??(course?nodes.at(-2):undefined);
    const next=nodes[i+1]??(course?nodes[1]:undefined);
    if(!prev||!next)return yaw;
    return Math.atan2(next[0]-prev[0],next[1]-prev[1]);
  };
  const start=tangent(s.index),end=tangent(s.index+1);
  const point=(t:number,side:number,dy:number,extra=0):XYZ=>{
    const theta=(course||deck||track)?(t===0?start:t===1?end:yaw):yaw;
    const p=offset(position(t),theta,side,extra);
    return [p.x,hAt(t,p)+dy,p.z];
  };
  const band=(left:number,right:number,dy:number,col:string,extra=.025,glow=0)=>{
    mesh.quad(point(u,left,dy,-extra),point(v,left,dy,extra),point(v,right,dy,extra),point(u,right,dy,-extra),col,1,glow);
  };
  const side=(w:number,lo:number,hi:number,c:string)=>mesh.quad(point(u,w,lo),point(v,w,lo),point(v,w,hi),point(u,w,hi),c);
  const width=r.width/2;
  const close=(p:Point)=>land.near(p.x,p.z).some(t=>t.road.id!==r.id&&t.road.layer===r.layer&&
    t.road.prefab!=="rails" && (nearestOn(p,t.a,t.b).d2<(t.road.width*.5+.54)**2));
  if(track) {
    band(-width,width,.078,"#9d6163");
    for(const k of [-1,1]){
      band(k*1.35-.09,k*1.35+.09,.096,steel);
      band(k*1.35-.04,k*1.35+.04,.11,"#c2d8e0");
      band(k*width-.073,k*width+.073,.1,"#f9d17b");
    }
    return;
  }
  if(zebra){
    if(Math.abs(mid.x+12)<10){
      band(-width,width,.126,"#605872");
      for(let x=from;x<to;x+=1.32){
        const t=x/length,j=Math.min(to,x+.76)/length;
        mesh.quad(point(t,-width,.14),point(j,-width,.14),point(j,width,.14),point(t,width,.14),"#fff3dd");
      }
    } else{
      band(-width,width,.055,"#ffe4ae");
      for(const k of [-1,1])band(k*width-.08,k*width+.08,.069,"#e6a366");
    }
    return;
  }
  if(path){
    band(-width,width,.049,r.id==="boardwalk"?"#c28b5e":"#edc380",.23);
    for(const k of [-1,1])band(k*width-.12,k*width+.12,.062,"#f9dfb2");
    return;
  }
  const level=deck?.067:r.prefab==="avenue"?.056:.042;
  band(-width,width,level,course?"#48536a":r.prefab==="bridge"?"#bd7455":r.prefab==="snow"?"#c8d9ed":asphalt,deck?.017:.085);
  if(deck){
    for(const k of [-1,1]){
      band(k*width,k*(width+.59),.09,course&&(s.index%4>1)?"#e63737":"#fff1d5");
      side(k*(width+.59),-1,.08,steel);
      if(!course || r.circuit===0 && Math.abs(mid.x+720)<101&&mid.z< -57){
        const lateral=(width+.28)*k;
        side(lateral,.72,.95,course?"#e65635":steel);
        if(from===0 || Math.floor(from/7)!==Math.floor(to/7))mesh.rod(point(u,lateral,0),point(u,lateral,.95),.085,steel,4);
      }
    }
    if(!course)return;
  }
  if(!deck&&r.prefab!=="snow")for(const k of [-1,1]) {
    const kerb=offset(mid,yaw,(width+1.1)*k,0);
    if(close(kerb))continue;
    band(width*k,(width+2.35)*k,.17,"#f2d1a7");
    band(width*k,(width+.28)*k,.19,"#fff1d5");
    side(k*width,0,.18,"#936c69");
    side(k*(width+2.35),0,.17,"#978480");
    band((width-.37)*k,(width-.22)*k,level+.015,"#ffe8b6");
  }
  if(!course && !close(mid) && r.prefab!=="snow"){
    if(Math.floor(from/4)%2===0)band(-.085,.085,level+.014,lime);
    if(r.prefab==="avenue")for(const k of [-1,1])band(k*.19,k*.26,level+.016,"#fcb759");
  }
}
export function streets(mesh:Mesh,land:Terrain,id:number) {
  const corner0=corner(id);
  for(const s of land.all) {
    const {a,b,length}=s;
    if(Math.max(a.x,b.x)<corner0.x || Math.min(a.x,b.x)>corner0.x+cell ||
       Math.max(a.z,b.z)<corner0.z || Math.min(a.z,b.z)>corner0.z+cell)continue;
    const yaw=Math.atan2(b.x-a.x,b.z-a.z);
    const count=Math.ceil(length/(s.road.prefab==="crossing"?2.8:4.1));
    for(let j=0;j<count;j++)strip(mesh,land,s,j*length/count,(j+1)*length/count,yaw,id);
    // Sagging overhead wires and catenary poles for the 510.
    if(s.road.prefab==="rails") for(let n=0;n<length;n+=29){
      const p=offset(a,yaw,0,n);
      if(tile(p.x,p.z)!==id)continue;
      const y=land.ground(p.x,p.z);
      const q=offset(a,yaw,0,Math.min(length,n+29));
      const foot=offset(p,yaw,-3.18,0);
      const col="#2c4a5b";
      if(!land.near(foot.x,foot.z).some(t=>crossing(t)&&nearestOn(foot,t.a,t.b).d2<14)){
        mesh.cylinder(foot.x,y+3.41,foot.z,.1,6.8,col,6,.064);
        mesh.rod([foot.x,y+6.09,foot.z],[p.x,y+6.07,p.z],.06,col,4);
      }
      const e:XYZ=[(p.x+q.x)*.5,y+5.79,(p.z+q.z)*.5];
      mesh.rod([p.x,y+6.06,p.z],e,.027,col,3);mesh.rod(e,[q.x,y+6.06,q.z],.027,col,3);
    }
    if(s.road.prefab==="street"&&distance(a,b)>20 && tile(a.x,a.z)===id)mesh.disc(a.x,land.ground(a.x,a.z)+.042,a.z,s.road.width,s.road.width,shade(asphalt,.995),9);
  }
}
