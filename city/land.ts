import { clamp,mix,smooth,type Point } from "./spatial.ts";

// The shape of the coast. X points out to sea, Z runs south along the beach.
export const west=-520,easternmost=640,north=-620,southern=620,cellSize=4;
export const nx=(easternmost-west)/cellSize+1,nz=(southern-north)/cellSize+1;
export const street=1.2;
const line=[[-620,40],[-520,96],[-430,122],[-352,130],[-308,120],[-262,129],[-230,130],[-130,124],[-30,120],[50,130],[100,170],[150,206],[210,226],[270,220],[325,190],[365,160],[420,150],[480,146],[540,118],[620,60]];
let row=NaN,edge=0;
export function coast(z:number){
  if(z===row)return edge;
  let i=1;
  while(i<line.length-2&&line[i+1][0]<z)i++;
  const [p,a,b,q]=[line[i-1],line[i],line[i+1],line[Math.min(line.length-1,i+2)]],t=clamp((z-a[0])/(b[0]-a[0]));
  const m0=(b[1]-p[1])/(b[0]-p[0])*(b[0]-a[0]),m1=(q[1]-a[1])/(q[0]-a[0]||1)*(b[0]-a[0]),u=t*t,v=u*t;
  row=z;return edge=(2*v-3*u+1)*a[1]+(v-2*u+t)*m0+(3*u-2*v)*b[1]+(v-u)*m1;
}
export const isle={x:452,z:-30,rx:96,rz:132};
export const basin={x0:66,x1:170,z0:392,z1:462};
export const hill={x:-268,z:-92,r:124,top:54};
const box=(x:number,z:number,b:typeof basin)=>{
  const dx=Math.max(b.x0-x,x-b.x1),dz=Math.max(b.z0-z,z-b.z1);
  return (dx>0||dz>0?Math.sqrt(Math.max(dx,0)**2+Math.max(dz,0)**2):0)+Math.min(Math.max(dx,dz),0);
};
// Metres to the waterline. Positive is dry land.
export function shore(x:number,z:number){
  let main=Math.min(coast(z)-x,box(x,z,basin));if(main>570-z)main=Math.min(main,578+8*Math.sin(x*.03)-z);
  // The hills to the north and the west have a sea behind them too.
  if(main>back(x,z))main=back(x,z);
  // Far from the key its own edge cannot matter, and most points are.
  const u=(x-isle.x)/isle.rx,v=(z-isle.z)/isle.rz;
  return (1-Math.max(Math.abs(u),Math.abs(v)))*isle.rx<=main?main:Math.max(main,(1-Math.hypot(u,v))*isle.rx);
}
const back=(x:number,z:number)=>Math.min(z+613+4*Math.sin(x*.05),x+513+4*Math.sin(z*.045+1));
const wave=(x:number,z:number)=>Math.sin(x*.043+z*.021)*.5+Math.sin(z*.057-x*.018+2)*.5;
export function rawHeight(x:number,z:number){
  const d=shore(x,z);
  if(d<0)return Math.max(-7,d*(z>basin.z0&&z<basin.z1&&x<coast(z)?.7:.17));
  const quay=d<22&&x>basin.x0-24&&x<basin.x1&&z>basin.z0-24&&z<basin.z1+24&&coast(z)>x;
  let y=quay?street*smooth((d-2)/2):d<22?street*Math.sin(d/22*Math.PI/2):street;
  const h=Math.sqrt((x-hill.x)**2+((z-hill.z)*1.04)**2)/hill.r;
  if(h<1)y+=(hill.top-street)*smooth((1-h)/.72);
  // Ridges close the city off to the north and the west.
  const edge=x>=84||x>-436&&z>-563?0:Math.max(-448-x-10*Math.sin(z*.013),-571-z-7*Math.sin(x*.017));
  if(edge>0)y+=Math.min(74,edge*2*(1+.2*wave(x,z)),d*3)*(z>470?clamp((575-z)/90):1)*smooth((84-x)/150);
  if(x>300){
    y+=2.2*smooth(d/40);
    y+=5.5*smooth(1-Math.hypot(x-430,z-66)/34);
  }
  return y;
}
const at=(h:Float32Array,i:number,j:number)=>h[j*nx+i];
// Two triangles per cell, split the same way as the drawn ground.
export function sample(h:Float32Array,x:number,z:number){
  const u=clamp((x-west)/cellSize,0,nx-1.001),v=clamp((z-north)/cellSize,0,nz-1.001),i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j;
  const a=at(h,i,j),b=at(h,i+1,j),c=at(h,i,j+1),d=at(h,i+1,j+1);
  return s+t<1?a+(b-a)*s+(c-a)*t:d+(c-d)*(1-s)+(b-d)*(1-t);
}
export type Way={id:string;name:string;width:number;walk:number;points:number[][];kind:"street"|"strip"|"loop"|"hill"|"bridge"|"track";traffic:boolean;marks:number};
export type Track={way:Way;x:Float32Array;z:Float32Array;y:Float32Array;s:Float32Array;yaw:Float32Array;boxes:Float64Array;n:number;length:number};
// So many pieces of a road share a box.
const run=12;
// Resamples a road every three metres. Bends are rounded, straights stay straight.
export function track(way:Way,step=3):Track{
  const p=way.points,out:number[][]=[],curved=way.kind==="loop"||way.kind==="hill"||way.kind==="track";
  for(let i=0;i<p.length-1;i++){
    const a=p[i],b=p[i+1],o=p[i-1]??a,q=p[i+2]??b,len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(len/step));
    for(let k=0;k<n;k++){
      const t=k/n;
      if(!curved){out.push([mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2]??street,b[2]??street,t)]);continue}
      const f=(j:number,d:number)=>{const A=a[j]??d,B=b[j]??d,O=o[j]??d,Q=q[j]??d,u=t*t,v=u*t;return .5*(2*A+(B-O)*t+(2*O-5*A+4*B-Q)*u+(3*A-O-3*B+Q)*v)};
      out.push([f(0,0),f(1,0),f(2,street)]);
    }
  }
  const last=p[p.length-1];out.push([last[0],last[1],last[2]??street]);
  const n=out.length,r:Track={way,x:new Float32Array(n),z:new Float32Array(n),y:new Float32Array(n),s:new Float32Array(n),yaw:new Float32Array(n),boxes:new Float64Array(Math.ceil((n-1)/run)*4),n,length:0};
  for(let i=0;i<n;i++){
    r.x[i]=out[i][0];r.z[i]=out[i][1];r.y[i]=out[i][2];
    if(i)r.s[i]=r.s[i-1]+Math.hypot(out[i][0]-out[i-1][0],out[i][1]-out[i-1][1]);
    const a=out[Math.max(0,i-1)],b=out[Math.min(n-1,i+1)];r.yaw[i]=Math.atan2(b[0]-a[0],b[1]-a[1]);
  }
  r.length=r.s[n-1];
  for(let i=0,k=0;i<n-1;i+=run){const x=r.x.subarray(i,i+run+1),z=r.z.subarray(i,i+run+1);for(const v of [Math.min(...x),Math.max(...x),Math.min(...z),Math.max(...z)])r.boxes[k++]=v}
  return r;
}
export function along(t:Track,s:number){
  let lo=0,hi=t.n-1;s=clamp(s,0,t.length);
  while(hi-lo>1){const m=(lo+hi)>>1;if(t.s[m]<=s)lo=m;else hi=m}
  const f=(s-t.s[lo])/(t.s[hi]-t.s[lo]||1),turn=Math.atan2(Math.sin(t.yaw[hi]-t.yaw[lo]),Math.cos(t.yaw[hi]-t.yaw[lo]));
  return {x:mix(t.x[lo],t.x[hi],f),z:mix(t.z[lo],t.z[hi],f),y:mix(t.y[lo],t.y[hi],f),yaw:t.yaw[lo]+turn*f};
}
// The nearest point of a road, or `most` when nothing is closer than that. A box further off than the best so far is never opened.
export function nearestAlong(t:Track,p:Point,most=Infinity){
  let best=most*most,s=0;
  for(let i=0,at=0;i<t.n-1;i++){
    if(i%run===0){const b=t.boxes,ox=Math.max(b[at]-p.x,p.x-b[at+1],0),oz=Math.max(b[at+2]-p.z,p.z-b[at+3],0);at+=4;if(ox*ox+oz*oz>best+1e-6){i+=run-1;continue}}
    const dx=t.x[i+1]-t.x[i],dz=t.z[i+1]-t.z[i],l=dx*dx+dz*dz||1,k=clamp(((p.x-t.x[i])*dx+(p.z-t.z[i])*dz)/l),d=(t.x[i]+dx*k-p.x)**2+(t.z[i]+dz*k-p.z)**2;
    if(d<best){best=d;s=t.s[i]+(t.s[i+1]-t.s[i])*k}
  }
  return {s,d:Math.sqrt(best)};
}

const spiral=()=>{
  // The road winds one and a half times round Sugar Hill.
  const out:number[][]=[];
  for(let i=2;i<=30;i++){
    const t=i/30,a=1.93-t*Math.PI*2.86,r=mix(118,34,t**.92);
    out.push([hill.x+Math.sin(a)*r,hill.z+Math.cos(a)*r/1.04,mix(4.5,hill.top,t)]);
  }
  return [[-114,-130,street],[-121,-130,1.5],[-131,-128.6,2.9],[-142,-122.6,4.8],[-150,-112,6.4],...out];
};
export const ways:Way[]=[
  {id:"strip",name:"Flamingo Drive",kind:"strip",width:20,walk:5,marks:4,traffic:true,points:[[28,-505],[28,486]]},
  {id:"loop",name:"The Kink",kind:"loop",width:22,walk:0,marks:4,traffic:true,points:[[28,-484],[28,-505],[12,-538],[-24,-550],[-90,-552],[-200,-552],[-292,-540],[-366,-494],[-402,-420],[-410,-300],[-404,-180],[-410,-60],[-400,60],[-388,120],[-396,230],[-388,350],[-352,440],[-290,496],[-200,522],[-90,532],[-20,532],[14,516],[28,486],[28,462]]},
  {id:"market",name:"Mango Street",kind:"street",width:13,walk:4,marks:2,traffic:true,points:[[-90,-552],[-90,532]]},
  {id:"west-n",name:"Orchard Row",kind:"street",width:12,walk:4,marks:2,traffic:true,points:[[-200,-552],[-200,-300]]},
  {id:"west-s",name:"Copper Lane",kind:"street",width:12,walk:4,marks:2,traffic:true,points:[[-200,120],[-200,522]]},
  {id:"crown",name:"Crown Row",kind:"street",width:14,walk:5,marks:2,traffic:true,points:[[112,120],[112,350]]},
  {id:"z420",name:"Pineapple Way",kind:"street",width:13,walk:4,marks:2,traffic:true,points:[[28,-420],[-402,-420]]},
  {id:"z300",name:"Coral Street",kind:"street",width:13,walk:4,marks:2,traffic:true,points:[[28,-300],[-410,-300]]},
  {id:"z130",name:"Sugar Hill Road",kind:"street",width:13,walk:4,marks:2,traffic:false,points:[[28,-130],[-114,-130]]},
  {id:"spiral",name:"Sugar Hill Road",kind:"hill",width:13,walk:0,marks:2,traffic:false,points:spiral()},
  {id:"z30",name:"Causeway Street",kind:"street",width:16,walk:4,marks:2,traffic:true,points:[[28,-30],[-90,-30]]},
  {id:"z30w",name:"Causeway Street",kind:"street",width:14,walk:4,marks:2,traffic:false,points:[[-90,-30],[-134,-30]]},
  {id:"causeway",name:"Lantern Causeway",kind:"bridge",width:16,walk:0,marks:2,traffic:false,points:[[28,-30],[40,-30,1.2],[90,-30,5.4],[210,-30,9.4],[242,-30,15],[256,-30,15],[288,-30,9.4],[366,-30,3.2]]},
  {id:"pier",name:"Pelican Pier",kind:"bridge",width:18,walk:0,marks:0,traffic:false,points:[[28,-250],[44,-250,1.24],[70,-250,4.1],[90,-250,5.3],[270,-250,5.3]]},
  {id:"z120",name:"Crown Avenue",kind:"street",width:15,walk:5,marks:2,traffic:true,points:[[112,120],[-388,120]]},
  {id:"z230",name:"Ledger Street",kind:"street",width:14,walk:5,marks:2,traffic:true,points:[[112,230],[-396,230]]},
  {id:"z350",name:"Harbour Road",kind:"street",width:14,walk:4,marks:2,traffic:true,points:[[112,350],[-388,350]]},
  {id:"runway",name:"Lantern Strip",kind:"track",width:20,walk:0,marks:1,traffic:false,points:[[478,-122,3.4],[478,64,3.4]]},
  {id:"key",name:"Lighthouse Lane",kind:"track",width:9,walk:0,marks:0,traffic:false,points:[[366,-30,3.2],[392,-28,3.4],[414,0,3.4],[420,34,4],[430,50,6.4]]},
  {id:"key-n",name:"Hangar Lane",kind:"track",width:9,walk:0,marks:0,traffic:false,points:[[392,-28,3.4],[424,-60,3.4],[456,-69,3.4],[475,-70,3.4]]},
];
export function heights(tracks:Track[]){
  const h=new Float32Array(nx*nz);
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)h[j*nx+i]=rawHeight(west+i*cellSize,north+j*cellSize);
  // Every road presses a level bed into the ground it crosses.
  const best=new Float32Array(nx*nz).fill(1e9),bed=new Float32Array(nx*nz);
  for(const t of tracks){
    if(t.way.kind==="bridge")continue;
    const inner=t.way.width/2+t.way.walk+4,reach=inner+(t.way.kind==="hill"?12:16),flat=t.y.every(y=>y===t.y[0]),hop=flat&&t.way.points.length===2?t.n-1:1;
    for(let k=0;k<t.n-1;k+=hop){
      const ax=t.x[k],az=t.z[k],dx=t.x[k+hop]-ax,dz=t.z[k+hop]-az,l=dx*dx+dz*dz||1;
      const i0=Math.floor((Math.min(ax,ax+dx)-reach-west)/cellSize),i1=Math.ceil((Math.max(ax,ax+dx)+reach-west)/cellSize),j0=Math.floor((Math.min(az,az+dz)-reach-north)/cellSize),j1=Math.ceil((Math.max(az,az+dz)+reach-north)/cellSize);
      for(let j=Math.max(0,j0);j<=Math.min(nz-1,j1);j++)for(let i=Math.max(0,i0);i<=Math.min(nx-1,i1);i++){
        const x=west+i*cellSize-ax,z=north+j*cellSize-az,g=clamp((x*dx+z*dz)/l),d=(Math.sqrt((x-dx*g)**2+(z-dz*g)**2)-inner)/(reach-inner),n=j*nx+i;
        // The closest road wins, so a climb is level across and never lags behind itself.
        if(d<best[n]){best[n]=d;bed[n]=flat?t.y[0]:mix(t.y[k],t.y[k+1],g)-.05}
      }
    }
  }
  for(let n=0;n<h.length;n++)if(best[n]<1&&h[n]>-.4)h[n]=mix(bed[n],h[n],smooth(Math.max(0,best[n])));
  // The sand dips where the beach runs on under the pier and the causeway.
  for(const [mid,edge] of [[-252,124],[-32,109]])for(let z=mid-28;z<=mid+32;z+=cellSize)for(let x=84;x<=124;x+=cellSize)h[(z-north)/cellSize*nx+(x-west)/cellSize]-=.7*smooth((30-Math.abs(z-mid-2))/18)*smooth((x-84)/5)*smooth((edge-x)/14);
  return h;
}

// Where two straight streets meet. An arm points away from the middle; cars come in along its positive side.
// 0 red, 1 amber, 2 green. The two streets of a junction take turns, with a moment in between when nobody goes.
export const phases=26,phase=(time:number,axis:0|1)=>{const t=(time+axis*phases/2)%phases;return t<10?2:t<12?1:0};
export type Arm={yaw:number;half:number;gap:number;walk:number;t:Track};
export type Junction=Point&{hv:number;hh:number;wv:number;wh:number;arms:Arm[]};
export const straight=(t:Track)=>(t.way.kind==="street"||t.way.kind==="strip")&&t.y.every(y=>Math.abs(y-street)<.01);
export function junctions(tracks:Track[]):Junction[]{
  const list=tracks.filter(straight),out:Junction[]=[];
  for(const v of list)for(const h of list){
    if(Math.abs(v.x[0]-v.x[v.n-1])>1||Math.abs(h.z[0]-h.z[h.n-1])>1)continue;
    const x=v.x[0],z=h.z[0],z0=Math.min(v.z[0],v.z[v.n-1]),z1=Math.max(v.z[0],v.z[v.n-1]),x0=Math.min(h.x[0],h.x[h.n-1]),x1=Math.max(h.x[0],h.x[h.n-1]);
    if(x<x0-1||x>x1+1||z<z0-1||z>z1+1)continue;
    let j=out.find(o=>o.x===x&&o.z===z);if(!j)out.push(j={x,z,hv:v.way.width/2,hh:h.way.width/2,wv:v.way.walk,wh:h.way.walk,arms:[]});
    const arm=(t:Track,o:Track,yaw:number)=>{if(!j.arms.some(a=>a.yaw===yaw))j.arms.push({yaw,half:t.way.width/2,gap:o.way.width/2,walk:t.way.walk,t})};
    if(z1>z+20)arm(v,h,0);if(x1>x+20)arm(h,v,Math.PI/2);if(z0<z-20)arm(v,h,Math.PI);if(x0<x-20)arm(h,v,-Math.PI/2);
  }
  // The pier opens straight off the strip, wider than any street.
  const strip=tracks.find(t=>t.way.kind==="strip"),pier=tracks.find(t=>t.way.id==="pier");
  if(strip&&pier)out.push({x:pier.x[0],z:pier.z[0],hv:strip.way.width/2,hh:12,wv:strip.way.walk,wh:0,arms:[0,Math.PI].map((yaw):Arm=>({yaw,half:10,gap:12,walk:5,t:strip})).concat({yaw:Math.PI/2,half:12,gap:10,walk:0,t:pier})});
  return out;
}
