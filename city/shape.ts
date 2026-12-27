import { lobby,panes,tenant,view } from "./trades.ts";
import { Mesh,shade,stuff,type Geometry,type Paint,type XYZ } from "./mesh.ts";
import { cellSize,isle,junctions,north,nx,nz,sample,shore,straight,street,west,type Track } from "./land.ts";
import { planter,rooftop,type Bit,type Block,type Building,type Plan } from "./plan.ts";
import { type PropKind } from "./props.ts";
import { clamp,mix,offset,random,smooth } from "./spatial.ts";
// Who rents the ground floor of a tower, and the quiet colours of their walls: red and green in eighths, blue in quarters.
const calm=[[6,5,2],[4,5,2],[5,5,3],[6,4,2],[5,5,2],[3,4,2],[6,6,2]].map(([r,g,b])=>r<<5|g<<2|b);

const ink="#2b313b",milk="#ece6da",cream="#ffd28e",glass="#24506e",lemon="#e0a63a",red="#c9463c",wood="#a0744f",plank="#b48a63",sand="#e6d2a8";
const planks=["#b9906a",plank,"#a87f5a","#c19a74"],paving="#b3aca0",tarry="#5b605b",yard="#5d5d60",kerb="#c2beb5",line="#e6e3da",amber="#d9a13c";
export type Chunk=Geometry&{x:number;z:number;layer:"ground"|"solid";parts?:number[];trim?:number[]};
const tile={ground:320,solid:160};
// Hands out a fresh mesh before one can overflow its 16-bit indices.
// A tile's triangles in sixteen squares, one after another, so a shadow can draw the squares it needs.
// Eight numbers each: the first index, how many, and the box they fill in metres. Faces no bigger than a hand come last, as the trim.
function sorted(m:Mesh){
  const {positions:p,indices:I,origin}=m,side=tile.solid/4,bins:number[][]=Array.from({length:32},()=>[]),parts:number[]=[],trim:number[]=[],cell=(v:number)=>clamp(Math.floor(v/300/side)+2,0,3);
  for(let i=0;i<I.length;i+=3){const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3;const u=[0,1,2].map(n=>p[b+n]-p[a+n]),v=[0,1,2].map(n=>p[c+n]-p[a+n]),fine=Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])<1600;bins[(fine?16:0)+cell(p[a]+p[b]+p[c])*4+cell(p[a+2]+p[b+2]+p[c+2])].push(I[i],I[i+1],I[i+2])}
  let n=0;for(const [k,list] of bins.entries()){
    if(!list.length)continue;const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],from=n;
    for(const i of list){I[n++]=i;for(let k=0;k<3;k++){const v=p[i*3+k]/100;if(v<lo[k])lo[k]=v;if(v>hi[k])hi[k]=v}}
    (k<16?parts:trim).push(from,list.length,lo[0]+origin.x,lo[1],lo[2]+origin.z,hi[0]+origin.x,hi[1],hi[2]+origin.z);
  }
  return {parts,trim};
}
export class Sink {
  open=new Map<number,Mesh>();done:Chunk[]=[];
  at(x:number,z:number,layer:Chunk["layer"]="solid"){
    const size=tile[layer],i=Math.floor(x/size),j=Math.floor(z/size),k=(i*4096+j)*2+(layer==="ground"?1:0);let m=this.open.get(k);
    if(m&&m.positions.length>3*54000){this.close(m,layer);m=undefined}
    if(!m){m=new Mesh({x:(i+.5)*size,z:(j+.5)*size});if(layer==="ground")m.of=0;this.open.set(k,m)}
    return m;
  }
  close(m:Mesh,layer:Chunk["layer"]){if(!m.indices.length)return;const cut=layer==="solid"?sorted(m):{};this.done.push({...m.build(),x:m.origin.x,z:m.origin.z,layer,...cut})}
  finish(){for(const [k,m] of this.open)this.close(m,k&1?"ground":"solid");this.open.clear();return this.done}
}
// Every face is drawn from its front only while the lens stands inside a wall, so a mirrored one goes round the other way.
const facing=(s:number,p:XYZ[])=>s>0?p:p.reverse();
function local(m:Mesh,x:number,y:number,z:number,yaw:number){
  const at=(dx:number,dy:number,dz:number):XYZ=>{const p=offset({x,z},yaw,dx,dz);return [p.x,y+dy,p.z]};
  const box=(dx:number,dy:number,dz:number,w:number,h:number,d:number,c:Paint,glow=0,base=false)=>m.box(...at(dx,dy,dz),w,h,d,c,yaw,glow,base);
  const plane=(dx:number,dy:number,dz:number,w:number,h:number,c:Paint,glow=0)=>m.quad(at(dx-w/2,dy-h/2,dz),at(dx+w/2,dy-h/2,dz),at(dx+w/2,dy+h/2,dz),at(dx-w/2,dy+h/2,dz),c,1,glow,Math.min(w,h));
  const window=(dx:number,dy:number,dz:number,w:number,h:number,seed:number,style:number)=>m.window([at(dx-w/2,dy-h/2,dz),at(dx+w/2,dy-h/2,dz),at(dx+w/2,dy+h/2,dz),at(dx-w/2,dy+h/2,dz)],w,h,seed,style);
  const shop=(dx:number,dz:number,w:number,theme=0,sill=.5,h=2.6,ink=0)=>m.window([at(dx-w/2,sill,dz),at(dx+w/2,sill,dz),at(dx+w/2,sill+h,dz),at(dx-w/2,sill+h,dz)],w,h,ink,36+theme,stuff.shop);
  const bar=(a:XYZ,b:XYZ,r:number,c:Paint,sides=5,glow=0)=>m.rod(at(...a),at(...b),r,c,sides,glow);
  const drum=(dx:number,dy:number,dz:number,r:number,h:number,c:Paint,sides=10,top=r,glow=0)=>m.cylinder(...at(dx,dy,dz),r,h,c,sides,top,glow);
  return {at,box,plane,window,shop,bar,drum};
}
// The outline of a board, nose and tail drawn in, as thick in the middle as it is thin at the rim, with a stringer down the deck.
function surfboard(m:Mesh,at:(u:number,v:number,d:number)=>XYZ,long:number,color:Paint){
  const n=9,wide=(t:number)=>.29*Math.pow(Math.sin(Math.PI*Math.min(1,.05+t*.95)**.86),.62),rows=Array.from({length:n+1},(_,i)=>{const t=i/n;return [t*long,t===1?.012:wide(t)] as const});
  for(let i=0;i<n;i++){const [a,p]=rows[i],[b,q]=rows[i+1];
    for(const s of [1,-1]){const face=(l:XYZ[],c:Paint,k=1)=>m.face(s>0?l:l.reverse(),c,k);
      for(const e of [1,-1]){const l=[at(0,a,s*.035),at(e*p,a,s*.012),at(e*q,b,s*.012),at(0,b,s*.035)];face(e>0?l:l.reverse(),color)}
      face([at(-.012,a,s*.037),at(.012,a,s*.037),at(.012,b,s*.037),at(-.012,b,s*.037)],"#f6efdf");
      const rim=[at(s*p,a,.012),at(s*p,a,-.012),at(s*q,b,-.012),at(s*q,b,.012)];face(rim,color,.85)}
  }
}
const noise=(x:number,z:number)=>Math.sin(x*.071+z*.033)+Math.sin(z*.083-x*.041+1.7);

// What each zone of the city is laid with: colour, then the skin the shader draws on it.
export const soils:[string,number][]=[["",0],[paving,2],["#a8a398",5],["#84a062",0],[tarry,1],["#c8ab84",0],["#c4a48c",4],["#d8d2c6",3]];
export function ground(plan:Plan,sink:Sink){
  const h=plan.heights,Y=(i:number,j:number)=>h[j*nx+i];
  // How far inside the sand a corner lies, in metres and a little uneven. Below nothing it is grass or rock.
  const beaches:number[]=new Array(nx*nz),beach=(i:number,j:number)=>{
    const x=west+i*cellSize,z=north+j*cellSize;return beaches[j*nx+i]??=Math.max(Math.min(11-shore(x,z),(5-Y(i,j))*2),Math.min(x-49,108-z,z+512),x>330?Math.hypot((x-isle.x)/isle.rx,(z-isle.z)/isle.rz)*90-65:-9)+noise(x,z);
  };
  // How much bare earth is round a corner, more than grass. The line between the two is drawn through that, so it bends where the squares would step.
  const bare=(i:number,j:number)=>{let n=0;for(let v=-3;v<3;v++)for(let u=-3;u<3;u++){const k=plan.zone[(j+v)*nx+i+u];n+=k===5?1:k?0:-1}return n/18+noise(west+i*cellSize,north+j*cellSize)*.12+.001};
  // Earth pales into sand toward the sea.
  const earth=(x:number,z:number):[string,number]=>{const t=Math.round(smooth((x-30)/28)*smooth((Math.abs(z)-600)/-80)*(1+noise(x*3,z*3)*.12)*10)/10;const a=shade(soils[5][0]),b=shade(sand);return ["#"+a.map((v,i)=>Math.round(mix(v,b[i],clamp(t))).toString(16).padStart(2,"0")).join(""),0]};
  const tone=(x:number,z:number,slope:number,sandy:boolean):[string,number]=>{
    const n=noise(x,z);
    if(sandy)return [n>.9?"#ecdab3":sand,0];
    if(slope>3.1)return ["#a08468",7];
    return [["#7c9a5c","#88a266","#6f8f56"][n>.6?1:n<-.7?2:0],0];
  };
  // Slopes are smooth from cell to cell. Only a real step keeps its edge.
  const leans:XYZ[]=new Array(nx*nz),lean=(i:number,j:number)=>{
    const k=j*nx+i;if(leans[k])return leans[k];
    const at=(di:number,dj:number)=>clamp(Y(clamp(i+di,0,nx-1),clamp(j+dj,0,nz-1))-Y(i,j),-3.4,3.4),x=(at(-1,0)-at(1,0))/2/cellSize,z=(at(0,-1)-at(0,1))/2/cellSize,l=Math.sqrt(x*x+1+z*z);return leans[k]=[x/l,1/l,z/l];
  };
  // How much flatter than rock a corner is, in the metres a square climbs.
  const easy=(i:number,j:number)=>{const [x,y,z]=lean(i,j);return 3.11-(Math.abs(x)+Math.abs(z))/y*cellSize};
  // At the foot of a hill the earth ends where it gets steep, wherever the yard was marked out, and the top is green.
  const toe=(i:number,j:number)=>Math.min(bare(i,j),(13-Y(i,j))*.1,easy(i,j)*.45+noise(west+i*cellSize,north+j*cellSize)*.12);
  for(let j=0;j<nz-1;j++){
    const z=north+j*cellSize;let from=-1,paint="",skin=0,level=0;
    const flush=(to:number)=>{
      if(from<0)return;
      for(let a=from;a<to;a+=16){const b=Math.min(to,a+16),x0=west+a*cellSize,x1=west+b*cellSize;sink.at((x0+x1)/2,z,"ground").quad([x0,level,z],[x0,level,z+cellSize],[x1,level,z+cellSize],[x1,level,z],paint,1,skin)}
      from=-1;
    };
    for(let i=0;i<nx-1;i++){
      const x=west+i*cellSize,a=Y(i,j),b=Y(i+1,j),c=Y(i,j+1),d=Y(i+1,j+1),lo=Math.min(a,b,c,d),hi=Math.max(a,b,c,d);
      if(hi<-5){flush(i);continue}
      const zone=plan.zone[j*nx+i],spill=(zone===5||!zone)&&![beach(i,j),beach(i,j+1),beach(i+1,j),beach(i+1,j+1)].some(r=>r>0),yard=spill||zone===5&&hi-lo<4.5,edge=spill?toe:yard?easy:beach,rim=spill?[edge(i,j),edge(i,j+1),edge(i+1,j),edge(i+1,j+1)]:zone&&!yard&&hi-lo<2.6||yard&&hi-lo<1.5?[]:[edge(i,j),edge(i,j+1),edge(i+1,j),edge(i+1,j+1)],soil=yard?!rim.length||rim[0]>0:zone&&hi-lo<2.6,mixed=rim.some(r=>r>0)&&rim.some(r=>r<=0)&&(a+d)/2>=-.6,[p,s]=soil?yard||zone===5?earth(x+2,z+2):soils[zone]:tone(x+2,z+2,hi-lo,rim[0]>0);
      if(hi-lo<.004&&!mixed){if(from>=0&&(p!==paint||s!==skin||Math.abs(a-level)>.004))flush(i);if(from<0){from=i;paint=p;skin=s;level=a}continue}
      flush(i);
      const m=sink.at(x+2,z+2,"ground"),soft=hi-lo<3.4||s===7?[lean(i,j),lean(i,j+1),lean(i+1,j),lean(i+1,j+1)]:undefined;
      if(mixed){
        // Sand and grass, or a yard and the hill behind it, share this square: the line between them runs from edge to edge, so it is a curve and not a staircase.
        const at:XYZ[]=[[x,a,z],[x,c,z+cellSize],[x+cellSize,b,z],[x+cellSize,d,z+cellSize]],by=soft??at.map(():XYZ=>[0,1,0]),mid=(u:XYZ,v:XYZ,t:number):XYZ=>[u[0]+(v[0]-u[0])*t,u[1]+(v[1]-u[1])*t,u[2]+(v[2]-u[2])*t];
        for(const [side,[paint,skin]] of [[1,yard?earth(x+2,z+2):tone(x+2,z+2,hi-lo,true)],[-1,tone(x+2,z+2,yard&&!spill?4:hi-lo,false)]] as const)for(const three of [[0,1,2],[2,1,3]]){
          const pts:XYZ[]=[],up:XYZ[]=[];three.forEach((k,n)=>{const o=three[(n+1)%3];if(rim[k]>0===side>0){pts.push(at[k]);up.push(by[k])}if(rim[k]>0!==rim[o]>0){const t=rim[k]/(rim[k]-rim[o]);pts.push(mid(at[k],at[o],t));up.push(mid(by[k],by[o],t))}});
          if(pts.length>2)m.face(pts,paint,1,skin,0,up);
        }
        continue;
      }
      m.face([[x,a,z],[x,c,z+cellSize],[x+cellSize,b,z]],p,1,s,0,soft&&[soft[0],soft[1],soft[2]]);m.face([[x+cellSize,b,z],[x,c,z+cellSize],[x+cellSize,d,z+cellSize]],p,1,s,0,soft&&[soft[2],soft[1],soft[3]]);
    }
    flush(nx-1);
  }
  for(const p of plan.pads){
    const m=sink.at(p.x,p.z,"ground"),at=(u:number,v:number):XYZ=>{const q=offset(p,p.yaw,u*p.w/2,v*p.d/2);return [q.x,p.y,q.z]};
    if(p.round)m.face(Array.from({length:p.round},(_,i)=>at(Math.sin(i/p.round!*6.2832),Math.cos(i/p.round!*6.2832))),p.color,1,p.skin);
    else m.quad(at(-1,-1),at(-1,1),at(1,1),at(1,-1),p.color,1,p.skin);
  }
}
export function roads(plan:Plan,sink:Sink){
  const {tracks}=plan,joints=junctions(tracks),loops=tracks.filter(t=>t.way.kind==="loop");
  const crosses=(t:Track,x:number,z:number,m:number)=>tracks.some(o=>{
    if(o===t||o.way.kind==="bridge")return false;
    const near=(o.way.width/2+m)**2;for(let k=0;k<o.n;k++)if((o.x[k]-x)**2+(o.z[k]-z)**2<near)return true;return false;
  });
  const rect=(x0:number,z0:number,x1:number,z1:number,y:number,c:Paint,skin:number)=>sink.at((x0+x1)/2,(z0+z1)/2,"ground").quad([x0,y,z0],[x0,y,z1],[x1,y,z1],[x1,y,z0],c,1,skin);
  // Heights are kept in whole centimetres, so whatever may overlap is at least one apart: the lawn, tar, crossings, paint, pavements, kerbs.
  const tar=street+.01,paint=street+.03,path=street+.04,edge=street+.05;
  // The first edge of every piece of road runs across it. The shader finds the lanes by that.
  for(const t of tracks){
    if(t.way.kind==="bridge")continue;
    const half=t.way.width/2,walk=t.way.walk,lift=t.way.kind==="hill"?.06:t.way.id==="key-n"?.05:.02;
    const p=(i:number,side:number,up:number):XYZ=>[t.x[i]+Math.cos(t.yaw[i])*side,t.y[i]+up,t.z[i]-Math.sin(t.yaw[i])*side];
    const strip=(i:number,a:number,b:number,up:number,c:Paint,skin:number)=>sink.at(t.x[i],t.z[i],"ground").quad(p(i,a,up),p(i,b,up),p(i+1,b,up),p(i+1,a,up),c,1,skin);
    if(straight(t)){
      const u=t.x[0]===t.x[t.n-1],X=t.x[0],Z=t.z[0],lo=u?Math.min(Z,t.z[t.n-1]):Math.min(X,t.x[t.n-1]),hi=u?Math.max(Z,t.z[t.n-1]):Math.max(X,t.x[t.n-1]);
      const lay=(a:number,b:number,s0:number,s1:number,y:number,c:Paint,skin:number)=>{for(let k=a;k<b-.01;k+=48){const e=Math.min(b,k+48);if(u)sink.at(X+(s0+s1)/2,(k+e)/2,"ground").quad([X+s0,y,e],[X+s1,y,e],[X+s1,y,k],[X+s0,y,k],c,1,skin);else rect(k,Z+s0,e,Z+s1,y,c,skin)}};
      const met=joints.filter(j=>u?j.x===X&&j.z>=lo-1&&j.z<=hi+1:j.z===Z&&j.x>=lo-1&&j.x<=hi+1).map(j=>({at:u?j.z:j.x,gap:u?j.hh:j.hv,walk:u?0:j.wv})).sort((a,b)=>a.at-b.at);
      // The tar runs on a little under the kerbs, or the lawn below shows between the two.
      const out=half+(walk?.5:0);lay(lo,hi,-out,out,tar,tarry,1);
      // Pavements and paint stop wherever another road needs the space.
      const spans=(pad:number,side:number,corner=0)=>{
        let a=lo,b=hi;const wet=(k:number)=>loops.some(o=>{const x=u?X+side:k,z=u?k:Z+side;for(let i=0;i<o.n;i++)if((o.x[i]-x)**2+(o.z[i]-z)**2<(o.way.width/2+pad+.3)**2)return true;return false});
        while(a<hi&&wet(a))a+=.5;while(b>lo&&wet(b))b-=.5;
        const out:[number,number][]=[];for(const m of met){const g=m.gap+pad+m.walk*corner;if(m.at-g>a)out.push([a,m.at-g]);a=Math.max(a,m.at+g)}if(b>a+.5)out.push([a,b]);return out;
      };
      // The pavement round a corner belongs to the road that runs north.
      if(walk)for(const s of [-1,1]){for(const [a,b] of spans(0,s*(half+walk/2),1))lay(a,b,Math.min(s*half,s*(half+walk)),Math.max(s*half,s*(half+walk)),path,paving,2);for(const [a,b] of spans(0,s*(half+walk/2)))lay(a,b,Math.min(s*half,s*(half+.4)),Math.max(s*half,s*(half+.4)),edge,kerb,5)}
      for(const [a,b] of spans(5.4,0)){
        if(t.way.marks===4){
          for(const s of [-.18,.18])lay(a,b,s-.08,s+.08,paint,amber,6);
          for(let k=a+2;k<b-3;k+=12)for(const s of [-1,1])lay(k,k+5,s*half*.5-.08,s*half*.5+.08,paint,line,6);
          for(const s of [-1,1])lay(a,b,s*(half-.42)-.07,s*(half-.42)+.07,paint,line,6);
        }else for(let k=a+1;k<b-2;k+=9)lay(k,Math.min(b,k+4),-.09,.09,paint,line,6);
      }
      continue;
    }
    const tint=t.way.kind==="hill"?"#616561":t.way.id==="runway"?"#6a6a6e":t.way.kind==="track"?"#c0a27a":tarry,soft=t.way.kind==="track"&&t.way.id!=="runway";
    for(let i=0;i<t.n-1;i++){
      {const out=half+(walk?.5:0);strip(i,-out,out,lift,tint,soft?0:1)}
      const x=(t.x[i]+t.x[i+1])/2,z=(t.z[i]+t.z[i+1])/2,busy=crosses(t,x,z,2.5),up=lift+.01;
      if(walk)for(const s of [-1,1]){
        const o=offset({x:t.x[i],z:t.z[i]},t.yaw[i],s*(half+walk/2),1.5);
        if(crosses(t,o.x,o.z,1.2))continue;
        strip(i,s*half,s*(half+walk),lift+.03,paving,2);strip(i,s*half,s*(half+.4),lift+.04,kerb,5);
      }
      if(busy||!t.way.marks)continue;
      const centre=t.way.marks===4||t.way.kind==="hill",bend=Math.sin(t.yaw[i+1]-t.yaw[i]);
      if(centre)for(const s of [-.18,.18])strip(i,s-.08,s+.08,up,amber,6);
      if(t.way.marks===4){if(i%4<2)for(const s of [-1,1])strip(i,s*half*.5-.08,s*half*.5+.08,up,line,6)}
      else if(!centre&&i%3===0)strip(i,t.way.id==="runway"?-.3:-.09,t.way.id==="runway"?.3:.09,up,line,6);
      if(!centre&&t.way.id!=="runway")continue;
      for(const s of [-1,1])strip(i,s*(half-.6),s*(half-.42),up,line,6);
      // Every bend worth braking for gets a painted kerb.
      if(t.way.kind==="loop"&&Math.abs(bend)>.022)for(const s of [-1,1])if(!crosses(t,...q2(p(i,s*(half+1),0)),1.5))strip(i,s*(half-.2),s*(half+.9),up+.02,i%2?"#c8412f":"#e9e6de",6);
    }
  }
  for(const j of joints){
    const {x,z,hv,hh,wv,wh}=j,has=(yaw:number)=>j.arms.some(a=>a.yaw===yaw),gate=tracks.some(t=>t.way.kind==="bridge"&&Math.hypot(t.x[0]-x,t.z[0]-z)<9);
    rect(x-hv-.5,z-hh-.5,x+hv+.5,z+hh+.5,tar+.01,yard,1);if(gate)rect(x+hv-.5,z-hh,x+hv+wv+1.3,z+hh,edge,yard,1);
    for(const [yaw,s] of [[0,1],[Math.PI,-1]])if(!has(yaw)){const a=z+s*hh,b=z+s*(hh+wh),k=z+s*(hh+.4);rect(x-hv-wv,Math.min(a,b),x+hv+wv,Math.max(a,b),path,paving,2);rect(x-hv,Math.min(a,k),x+hv,Math.max(a,k),edge,kerb,5)}
    for(const [yaw,s] of [[Math.PI/2,1],[-Math.PI/2,-1]])if(!has(yaw)&&!(gate&&s>0)){const a=x+s*hv,b=x+s*(hv+wv),k=x+s*(hv+.4);rect(Math.min(a,b),z-hh,Math.max(a,b),z+hh,path,paving,2);rect(Math.min(a,k),z-hh,Math.max(a,k),z+hh,edge,kerb,5)}
    // Rounded kerbs, ladders for walkers, a stop line and an arrow for drivers.
    for(const sx of [-1,1])for(const sz of [-1,1]){
      if(!has(sx>0?Math.PI/2:-Math.PI/2)&&!(gate&&sx>0)||!has(sz>0?0:Math.PI))continue;
      const r=2.8,cx=x+sx*(hv+r),cz=z+sz*(hh+r),arc=(k:number,q:number):XYZ=>[cx-sx*Math.sin(k*Math.PI/12)*q,edge+.01,cz-sz*Math.cos(k*Math.PI/12)*q],m=sink.at(cx,cz,"ground"),corner:XYZ=[x+sx*hv,edge+.01,z+sz*hh];
      {const e=x+sx*(hv+.5),f=z+sz*(hh+.5);rect(Math.min(e,cx),Math.min(f,cz),Math.max(e,cx),Math.max(f,cz),tar,yard,1)}
      for(let k=0;k<6;k++){m.face([corner,arc(k,r),arc(k+1,r)],yard,1,1);m.quad(arc(k,r-.4),arc(k,r),arc(k+1,r),arc(k+1,r-.4),kerb,1,5)}
    }
    if(j.arms.length<3)continue;
    for(const a of j.arms){
      const m=sink.at(x,z,"ground"),at=(side:number,f:number):XYZ=>{const q=offset(j,a.yaw,side,a.gap+f);return [q.x,paint,q.z]},bar=(s0:number,s1:number,f0:number,f1:number)=>m.quad(at(s0,f0),at(s0,f1),at(s1,f1),at(s1,f0),line,1,6);
      const n=Math.floor((a.half*2-1)/1.25);for(let i=0;i<n;i++){const s=(i-(n-1)/2)*1.25;bar(s-.34,s+.34,.7,3.5)}
      if(a.t.way.kind==="bridge")continue;
      bar(a.t.way.marks===4?.4:.25,a.half-.3,4.4,4.95);
      for(const s of a.t.way.marks===4?[a.half*.25,a.half*.75]:[a.half*.5]){bar(s-.13,s+.13,9.3,12);m.face([at(s-.55,9.3),at(s,7.9),at(s+.55,9.3)],line,1,6)}
    }
  }
}
const q2=(p:XYZ):[number,number]=>[p[0],p[2]];
export function building(m:Mesh,b:Building){
  const {w,d,h,yaw,style,color,base}=b,f=d/2,rand=random(b.seed),{box,plane,window,shop,bar,drum,at}=local(m,b.x,base,b.z,yaw),seed=()=>Math.floor(rand()*256);
  // Walls are one material from the pavement to the roof. Trim is guessed piece by piece.
  const wall=(of:number,make:()=>void)=>{m.of=of;make();m.of=-1};
  const side=(j:number)=>({g:local(m,b.x,base,b.z,yaw+j*Math.PI/2),width:j%2?d:w,deep:(j%2?w:d)/2});
  const windows=(j:number,from:number,step:number,pitch:number,ww:number,wh:number,frame=0,skip=9e9)=>{
    const {g,width,deep}=side(j),n=Math.max(1,Math.floor((width-1.2)/pitch));
    for(let y=from;y<h-1.1;y+=step)for(let i=0;i<n;i++){
      const x=(i-(n-1)/2)*(width-1)/n;if(style==="mansion"&&!j&&y<4&&x>0&&x<4||y<4&&Math.abs(x-skip)<ww/2+.9)continue;g.window(x,y,deep+.03,ww+.2,wh+.2,seed(),frame);
      if(j<1||j%2)g.box(x,y-wh/2-.16,deep+.06,ww+.36,.1,.2,milk);
    }
  };
  // The foot of a wall is a rim, open in the middle: whoever looks from behind a wall sees the ground there, not a slab.
  const foot=(over:number,high:number,c:Paint)=>{
    const u=w/2+over,v=d/2+over,rim=[[-u,v],[u,v],[u,-v],[-u,-v]],own=[[-1,1],[1,1],[1,-1],[-1,-1]].map(([a,b])=>[a*w/2,b*d/2]);
    rim.forEach(([a,b],i)=>{const j=(i+1)%4,[e,g]=rim[j];m.quad(at(a,0,b),at(e,0,g),at(e,high,g),at(a,high,b),c);m.quad(at(a,high,b),at(e,high,g),at(own[j][0],high,own[j][1]),at(own[i][0],high,own[i][1]),c)});
  };
  // Every door that opens has a lamp over it and a mat in front. A building without one is shut.
  const door=(x:number,z:number,c:Paint,wide=1.3,tall=2.5)=>{
    // A frame, a leaf with a pane let into it, a plate where feet kick it, and a long handle to pull.
    const was=m.of,t=z+.1,low=.92,pane=tall-low-.18;m.of=-1;box(x,tall/2+.06,z,wide+.36,tall+.22,.2,c);box(x,tall/2+.01,t,wide,tall,.05,ink);
    m.of=stuff.coat;for(const s of [-1,1])box(x+s*(wide/2-.1),tall/2+.01,t+.03,.17,tall-.05,.06,shade(c,.78));box(x,low/2+.01,t+.03,wide-.36,low-.03,.06,shade(c,.78));box(x,tall-.09,t+.03,wide-.36,.16,.06,shade(c,.78));
    m.of=stuff.glass;box(x,low+pane/2,t+.025,wide-.36,pane,.03,glass);m.of=stuff.chrome;box(x,.17,t+.065,wide-.16,.24,.012,"#b9c0c6");for(const y of [.98,1.5])box(x+wide/2-.13,y,t+.09,.03,.03,.07,"#c9ced2");bar([x+wide/2-.13,.9,t+.13],[x+wide/2-.13,1.58,t+.13],.018,"#d6dadd",8);m.of=was;
    box(x,tall+.42,z+.2,.6,.22,.32,"#ffe2a0",240);box(x,.06,z+.8,wide+.5,.08,1.1,"#24304a")};
  if(style==="deco"){
    wall(stuff.plaster,()=>{box(0,h/2-1.5,0,w,h+3,d,color);foot(.1,.7,shade(color,.7));box(0,h/2+1.4,f+.35,2.4,h+2.8,.9,shade(color,1.06))});
    const trim=["#c98a94","#5f9a96","#d3ac63","#e8e2d6"][b.seed%4],fin=2.2+b.seed%3;box(0,h+.2,0,w+.3,.4,d+.3,trim);
    box(0,h+fin,f-.6,1.5,fin*2,1.5,trim);box(0,h/2+5.1,f+.86,.34,h-4.2,.12,"#ff9ad0",226);
    for(let y=4.4;y<h;y+=3.4){const e=Math.min(y+2.55,h-.12);box(0,e,0,w+.5,.16,d+.5,e<y+2.55?milk:trim);for(const s of [-1,1])box(s*(w/4+.6),e+.15,f+.45,w/2-2,.14,1.1,milk,0,true)}
    for(const s of [-1,1]){const n=Math.max(1,Math.floor((w/2-1.6)/2.7));for(let y=5.9;y<h-1;y+=3.4)for(let i=0;i<n;i++)window(s*(2+(i+.5)*(w/2-2.2)/n),y,f+.03,1.9,2,seed(),0)}
    // The lobby is behind the whole front, and somebody else rents a side along a street, which has doors and glass as well.
    for(let j=1;j<4;j++){
      const {g,width,deep}=side(j),l=panes(b,j);windows(j,l.length?5.9:2.5,3.4,3.3,1.5,1.6,0,width>9?-width/4:undefined);
      for(const [i,p] of l.entries()){g.shop(p.x,deep+.06,p.w,tenant(false,b.seed+j*2+i+1),.5,2.6,calm[(b.seed+j+i*3)%calm.length]);g.box(p.x,3.5,deep+.7,p.w+.8,.2,1.5,i?milk:trim,0,true);for(const s of [-1,1])g.box(p.x+s*(p.w/2+.12),1.8,deep+.1,.2,2.7,.18,milk)}
      if(l.length){g.box(0,1.2,deep+.05,1.5,2.4,.12,trim);g.box(0,1.15,deep+.12,1.16,2.2,.06,"#3d4a4c");g.box(.42,1.1,deep+.17,.06,.3,.05,"#d6b26a");g.box(0,2.95,deep+.2,.5,.16,.3,"#fff1ce",200);g.bar([width/2-.4,.1,deep+.12],[width/2-.4,h,deep+.12],.09,shade(color,.8),6)}
      else{for(const s of [-1,1])g.bar([s*(width/2-.4),.1,deep+.12],[s*(width/2-.4),h,deep+.12],.09,shade(color,.8),6);if(width>9){g.box(-width/4,1.2,deep+.04,1.35,2.4,.1,milk);g.box(-width/4,1.13,deep+.08,1.11,2.24,.08,"#5a6668");for(const y of [.62,1.62])g.box(-width/4,y,deep+.13,.78,y<1?.66:.86,.02,"#4c575a");g.box(-width/4+.43,1.06,deep+.15,.05,.26,.05,"#c3c8c6");g.box(-width/4,2.6,deep+.2,.4,.16,.26,"#fff1ce",160);for(let i=0;i<2;i++){g.box(width*(.12+i*.2),.75,deep+.2,1,.8,.36,"#c3c8c6");g.box(width*(.12+i*.2),.75,deep+.39,.7,.62,.04,"#4a5053")}}}
    }
    const seen=view(style,b.name),[q,e,o]=[1,3,5].map(i=>Math.max(0,parseInt(lobby(b.name).slice(i,i+2),16)-71)/184),paint=seen===view(style)?Math.round(q*7)<<5|Math.round(e*3)*2<<2|Math.round(o*3):0;for(const [i,p] of panes(b).entries()){shop(p.x,f+.06,p.w,seen,.5,2.6,paint&&paint|i<<2);box(p.x,3.5,f+.8,p.w+.8,.22,1.8,trim,0,true)}
    door(0,f+.86,trim,1.9,2.7);box(0,3.3,f+1.4,4,.3,2.4,trim,60,true);
    for(const s of [-1,1]){const e=planter(b,s);m.box(...at(e.x,.45,e.z),e.w,1,.5,trim,yaw+e.turn);m.of=stuff.leaf;m.box(...at(e.x,1.22,e.z),e.w-.2,.56,.38,"#4c6b38",yaw+e.turn);m.of=-1}
  }else if(style==="shop"){
    wall(b.seed%3?stuff.plaster:stuff.brick,()=>box(0,h/2-1.5,0,w,h+3,d,b.seed%3?color:["#a5644c","#94664f","#b07a5a"][b.seed%9/3]));wall(stuff.concrete,()=>{box(0,h+.15,0,w+.3,.34,d+.3,milk);foot(.07,.6,shade(color,.6))});
    for(let j=0;j<4;j++)windows(j,j?2.6:5.9,3.3,3.2,1.6,1.8,b.seed%4);
    if(b.name){door(-w/4+.2,f+.06,shade(color,.55),1.2,2.3);const [q,e,o]=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));for(const p of panes(b))shop(p.x,f+.06,p.w,view(style,b.name),.5,2.6,(q>>5)<<5|(e>>5)<<2|o>>6)}else wall(stuff.ribbed,()=>box(0,1.9,f+.04,w-1.2,2.7,.08,"#b4babd"));
    const n=Math.max(4,Math.round(w/1.1)),a=[red,"#3c8a86","#d19a3c","#46659a"][b.seed%4];m.of=stuff.cloth;
    for(let i=0;i<n;i++){const l=(i/n-.5)*(w-.3),r=((i+1)/n-.5)*(w-.3),c=i%2?milk:a;m.quad(at(l,3.05,f+1.7),at(r,3.05,f+1.7),at(r,3.75,f+.05),at(l,3.75,f+.05),c)}m.of=-1;
  }else if(style==="tower"||style==="crown"){
    const gold=style==="crown",stone=!gold&&parseInt(color.slice(1,3),16)>parseInt(color.slice(5,7),16),rib=b.seed%3;
    wall(gold?stuff.plaster:stuff.tower,()=>box(0,h/2-1.5,0,w,h+3,d,gold?"#cfa96a":color));wall(stuff.concrete,()=>box(0,2.4,0,w+.5,4.8,d+.5,gold?"#7a6250":"#6a6d70"));
    if(gold)for(let y=6;y<h;y+=4)box(0,y,0,w+.22,.3,d+.22,milk);
    for(let j=0;j<4;j++){
      const {g,width,deep}=side(j),n=Math.floor(width/(gold?6:5));
      wall(stone?stuff.plaster:stuff.metal,()=>{if(gold||stone||rib)for(let i=0;i<=n;i++)g.box((i/n-.5)*(width-.4),h/2,deep+.12,gold?.34:stone?.6:.16,h,stone?.5:.34,gold?"#d6b26a":stone?shade(color,1.05):"#8d949b")});
      if(!gold&&rib<2)for(let y=5.4;y<h;y+=rib?14.4:3.6)g.box(0,y,deep+.1,width+.2,rib?.7:.3,.36,stone?shade(color,.9):"#aab0b2");
      if(gold)for(let y=7.6;y<h-1;y+=4)for(let i=0;i<n;i++)g.window((i+.5)/n*(width-.4)-(width-.4)/2,y,deep+.06,width/n-1,2.9,seed(),1);
      // Behind every pane somebody else has the ground floor, and no two of them painted alike.
      for(const [i,p] of panes(b,j).entries()){const n=b.seed+j+i;g.shop(p.x,deep+.3,p.w,gold?view(style):tenant(true,n),.6,3,gold?0:calm[(b.seed+j*3+i*2)%calm.length])}
    }
    if(gold){door(0,f+.36,"#d6a83f",2.6,3.4);box(0,4.5,f+1.5,6,.3,2.6,"#d6a83f",60,true)}
    if(gold){box(0,h+.03,0,w-1,.06,d-1,kerb);m.disc(b.x,base+h+.09,b.z,11,11,red,24);m.disc(b.x,base+h+.12,b.z,9.6,9.6,milk,24)}
    else{
      box(0,h+.2,0,w+.5,.4,d+.5,[yard,"#8b867b","#77807f"][b.seed%3]);for(const s of [-1,1]){box(s*(w/2+.05),h+.65,0,.4,.6,d+.5,"#9a9a94");box(0,h+.65,s*(d/2+.05),w+.5,.6,.4,"#9a9a94")}
      for(const [i,[kind,x,z,p,q,t]] of rooftop(b).entries()){
        if(kind==="hut"){wall(stuff.plaster,()=>box(x,h+t/2,z,p,t,q,shade(color,1.15)));box(x,h+t+.08,z,p+.4,.18,q+.4,"#5d6063");box(x,h+1.45,z+q/2+.04,1,2.1,.08,"#46565a");if(b.seed%2)bar([x,h+t,z],[x,h+t+7,z],.12,red,5,220);else{bar([x,h+t,z],[x,h+t+1.4,z],.09,"#8d949b");bar([x-.7,h+t+1.4,z],[x+.9,h+t+2.2,z],.05,"#8d949b")}}
        else if(kind==="tank"){for(const u of [-1,1])for(const v of [-1,1])box(x+u*p*.3,h+.8,z+v*p*.3,.16,1.6,.16,"#4d5154");wall(i%2?stuff.wood:stuff.ribbed,()=>drum(x,h+1.5+(t-2.4)/2,z,p*.46,t-2.4,i%2?"#8a6a4a":"#a9b0b2",16));drum(x,h+t-.45,z,p*.5,.9,i%2?"#5e4a38":"#7c8486",16,.08)}
        else if(kind==="fan"){box(x,h+.75,z,p,1.1,q,"#b4b9b8");drum(x,h+1.32,z,p*.42,.12,"#3b4043",14)}
        else{wall(stuff.ribbed,()=>box(x,h+t/2,z,p,t,q,"#8f9698"));for(let k=0;k<3;k++)drum(x+(k-1)*p*.3,h+t+.1,z,q*.3,.3,"#3b4043",14);bar([x-p/2,h+.7,z],[x-p/2-2.4,h+.7,z],.22,"#a9b0b2",8)}
      }
    }
  }else if(style==="house"){
    const roof=["#a8573f","#8c5a48","#b57649","#6d6a68"][b.seed%4];
    wall(stuff.plaster,()=>{box(0,h/2-1.5,0,w,h+3,d,color);for(const s of [-1,1])m.face(facing(s,[at(s*w/2,h,f),at(s*w/2,h,-f),at(s*w/2,h+2.15,0)]),color)});m.of=stuff.tile;
    for(const s of [-1,1])m.face(facing(s,[at(-w/2-.6,h-.1,s*(f+.7)),at(w/2+.6,h-.1,s*(f+.7)),at(w/2+.6,h+2.3,0),at(-w/2-.6,h+2.3,0)]),roof);m.of=-1;
    for(let j=0;j<4;j++)windows(j,1.9,3.2,3.6,1.7,1.5);
    box(0,.24,f+1,w*.62,.48,1.5,"#7d5a40");wall(stuff.leaf,()=>box(0,.52,f+1,w*.6,.3,1.3,"#4c6b38"));for(const s of [-1,1])box(s*w*.27,1.6,f+2.1,.18,3,.18,milk);box(0,3.1,f+1.3,w*.64,.18,2.4,roof,0,true);
  }else if(style==="shed"||style==="hangar"||style==="garage"){
    const open=style==="garage";
    if(open){
      m.of=stuff.concrete;for(const s of [-1,1])box(s*12.6,h/2,0,.8,h,d,color);box(0,h/2,-9.7,w,h,.8,color);box(0,h-.6,0,w,1.2,d,"#a9a69c",0,true);
      // A painted shop inside: a green skirt, a yellow line, pale walls, beams, a lift with two posts and a bench with a board of tools.
      for(const [y,t,c] of [[.75,1.5,"#2f6f6a"],[1.58,.16,lemon],[4.5,5.7,"#e6dfcf"]] as const){for(const s of [-1,1])box(s*12.17,y,.3,.08,t,d-1,c);box(0,y,-9.27,w-1.6,t,.08,c)}m.of=-1;
      for(let i=0;i<4;i++)box(0,h-1.35,i*5-7.6,w-1.8,.34,.3,"#d8573f",0,true);for(const s of [-1,1]){box(s*2.1,1.9,-3.4,.34,3.8,.42,"#3a6fd0");box(s*1.35,.34,-3.4,1.3,.1,.16,ink)}
      box(-3.6,.9,-8.8,6,.12,.9,plank);for(const s of [-1,1])box(-3.6+s*2.7,.42,-8.8,.3,.84,.8,ink);box(-3.6,2.9,-9.2,5.6,1.7,.08,ink);for(let i=0;i<11;i++)box(-6+i*.48,2.95+i%3*.12,-9.13,.09,.55+i*7%4*.16,.06,i%4?"#c4c9cc":red);box(0,h+.2,0,w+.6,.4,d+.6,lemon);
      box(0,7.1,f+.2,w,2.4,.5,ink);for(let i=0;i<9;i++)box((i-4)*2.8,8.95,f+.3,.5,.4,.4,cream,226);
      for(let i=0;i<4;i++)drum(-10,.5+i*.62,-6.4,.7,.6,ink,10);box(9,1.1,-7,5,2.2,2.4,red);for(let i=0;i<3;i++)box(9,.6+i*.7,-5.76,4.4,.5,.06,milk);
      door(5,-9.2,lemon);for(const z of [-6,-1,4])box(0,6.9,z,14,.12,.4,milk,240,true);m.disc(b.x,base+.08,b.z,11,11,"#5f6166",18);m.disc(b.x,base+.1,b.z,9.8,9.8,"#d0a04c",18);m.disc(b.x,base+.12,b.z,9,9,"#5f6166",18);
    }else{
      wall(b.seed%2?stuff.ribbed:stuff.brick,()=>{
        const c=b.seed%2?color:"#a06a52";box(0,h/2-1.5,0,w,h+3,d,c);for(const s of [-1,1])m.face(facing(-s,[at(s*w/2,h,f),at(s*w/2,h+1.5,-f),at(s*w/2,h,-f)]),c);m.face(facing(-1,[at(-w/2,h,-f),at(w/2,h,-f),at(w/2,h+1.5,-f),at(-w/2,h+1.5,-f)]),c);
      });
      wall(stuff.ribbed,()=>{m.quad(at(-w/2-.2,h,f+.2),at(w/2+.2,h,f+.2),at(w/2+.2,h+1.52,-f-.2),at(-w/2-.2,h+1.52,-f-.2),"#a3a8a9");plane(0,2.3,f+.08,Math.min(w*.6,7)-.4,4.4,"#aeb4b6")});
      plane(0,2.3,f+.05,Math.min(w*.6,7),4.6,ink);for(let j=1;j<4;j++)windows(j,h-1.6,9,4.4,2.6,1,3);if(style==="hangar")door(0,f+.12,lemon);
    }
  }else if(style==="container"){
    wall(stuff.ribbed,()=>{box(0,h/2,0,w,h-.06,d,color);for(const s of [-1,1])for(let i=0;i<9;i++)box(s*w/2,h/2,(i-4)*1.2,.1,h-.5,.42,color)});bar([0,.3,f+.08],[0,h-.3,f+.08],.05,milk,4);
  }else if(style==="parking"){
    wall(stuff.concrete,()=>{for(let y=0;y<h;y+=h/4)box(0,y+h/4-.4,0,w,.8,d,color,0,true);box(0,h/2,0,w-3,h-.4,d-3,"#4d4e52");for(let i=0;i<9;i++)for(const s of [-1,1])box((i-4)*w/8.6,h/2,s*(f-.4),.6,h,.6,color)});
    for(let i=0;i<10;i++){box((i-4.5)*5.4,h+.04,-f+3.4,.14,.03,5,milk);box((i-4.5)*5.4,h+.04,f-3.4,.14,.03,5,milk)}
    box(-w/2+3,h+3.4,f-1,4.4,4.4,.5,"#2f6fd0",60);plane(-w/2+3,h+3.4,f-.73,1,2.8,milk,200);box(0,1.7,f-.5,3.4,3.4,1.1,"#2f6fd0");door(0,f+.1,milk,1.5);
  }else if(style==="mansion"){
    wall(stuff.plaster,()=>box(0,h/2-1.5,0,w,h+3,d,color));box(0,h+.2,0,w+1.6,.5,d+1.6,"#c9a157");for(let j=0;j<4;j++)windows(j,2.6,4.6,4.2,2.4,3);
    door(2.5,f+.1,"#c9a157",2,3);for(let i=0;i<5;i++)drum((i-2)*5,h/2,f+2.6,.5,h,milk,10);box(0,h+.1,f+1.6,w*.82,.7,4.4,milk,0,true);
    const pool=at(-3,.06,f+15);m.disc(pool[0],pool[1],pool[2],15,9,milk,16);wall(stuff.glass,()=>m.disc(pool[0],pool[1]+.03,pool[2],13.4,7.4,"#35bfd0",16));
  }else if(style==="shack"||style==="hut"||style==="guard"){
    if(style==="guard"){
      for(const a of [-1,1])for(const c of [-1,1])bar([a*1.5,0,c*1.5],[a*1.1,1.6,c*1.1],.12,milk);box(0,1.6,0,3.8,.2,3.8,plank,0,true);box(0,2.7,0,2.5,2.1,2.5,color);
      for(let j=0;j<4;j++)side(j).g.window(0,2.9,1.28,1.7,1.1,seed(),0);for(const s of [-1,1])m.face(facing(s,[at(-1.9,3.7,s*1.9),at(1.9,3.7,s*1.9),at(1.9,4.7,0),at(-1.9,4.7,0)]),milk);
      bar([0,4.6,0],[0,6.6,0],.05,ink);plane(.6,6.2,0,1.2,.7,red);m.quad(at(-.7,0,4),at(.7,0,4),at(.7,1.7,1.9),at(-.7,1.7,1.9),plank);
    }else{
      wall(stuff.wood,()=>{box(0,h/2-1,0,w,h+2,d,color);const n=Math.round(w/.9);for(let i=0;i<n;i+=2)box((i-(n-1)/2)*w/n,h/2,f+.02,w/n,h,.05,milk);for(const s of [-1,1])m.face(facing(s,[at(s*w/2,h,f),at(s*w/2,h,-f),at(s*w/2,h+1.7,0)]),color)});m.of=stuff.ribbed;
      for(const s of [-1,1])m.face(facing(s,[at(-w/2-.5,h-.1,s*(f+.8)),at(w/2+.5,h-.1,s*(f+.8)),at(w/2+.5,h+1.8,0),at(-w/2-.5,h+1.8,0)]),shade(color,.75));m.of=-1;
      for(const u of [-1,1])for(const v of [-1,1])box(u*w/2,h/2,v*f,.16,h,.16,milk);bar([-w/2-.52,h+1.82,0],[w/2+.52,h+1.82,0],.07,shade(color,.6),6);
      for(const u of [-1,1])for(const v of [-1,1])bar([u*(w/2+.5),h-.16,v*(f+.82)],[u*(w/2+.5),h+1.76,0],.06,milk,4);box(0,h-.06,f+.8,w+1,.16,.06,milk);box(w*.17,.82,f+.2,w*.5+.2,.08,.34,milk);box(-w*.26,.09,f+.75,1.5,.18,.7,plank);
      door(-w*.26,f+.08,shade(color,.5),1.2,2.2);const [q,e,o]=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));shop(w*.17,f+.08,w*.5,view(style),.9,1.7,style==="hut"?(q>>5)<<5|(e>>5)<<2|o>>6:0);
      if(style==="hut"){
        // The street sees the backs: each has its own paint, a way out, a meter, a vent and what nobody wants to look at from the beach.
        const g=local(m,b.x,base,b.z,yaw+Math.PI),k=Math.round((b.z+478)/12),c=["#2f9c96","#d95b4a","#e2a336","#4a6fa8","#dc86a2","#6f9e5a","#8a6fb0"][k*3%7],e=k%2?1:-1,grey="#8b9196",way=k%4;
        wall(stuff.wood,()=>{if(way===1)for(let i=0;i<4;i++)g.box((i-1.5)*w/3.6,h/2,f+.02,w/7,h,.05,c);else g.box(0,way?h/2:.8,f+.02,w-.1,way?h:1.6,.05,c)});
        if(way===2)mural(m,{kind:"mural",x:g.at(-e*.9,0,f+.06)[0],y:base+.4,z:g.at(-e*.9,0,f+.06)[2],yaw:yaw+Math.PI,w:3.6,h:2.9,d:0,color:c,glow:0,sides:k+1>>2});
        else{g.box(-e*1.1,3.03,f+.05,1,.56,.06,ink);for(let i=0;i<4;i++)g.box(-e*1.1,2.84+i*.13,f+.1,.94,.05,.1,milk);
          if(way!==1){g.window(-e*.6,1.75,f+.09,1.1,.95,seed(),0);for(const s of [-1,1])g.box(-e*.6+s*.86,1.75,f+.09,.5,1,.07,shade(c,.62))}}
        g.box(e*1.9,1.12,f+.05,1.2,2.24,.12,milk);g.box(e*1.9,1.06,f+.1,.96,2.04,.1,shade(c,.6));g.box(e*1.55,1.05,f+.18,.07,.16,.08,grey);g.box(e*1.9,.08,f+.36,1.3,.16,.66,"#a9a59c");g.box(e*1.9,2.44,f+.2,.24,.18,.28,"#ffe2a0",200);
        g.box(-e*2.86,1.5,f+.13,.4,.58,.2,grey);g.box(-e*2.86,1.58,f+.24,.2,.2,.03,milk);g.bar([-e*2.86,1.8,f+.1],[-e*2.86,h,f+.1],.03,grey);g.bar([e*3.06,0,f+.12],[e*3.06,h-.1,f+.12],.05,milk);
        if(k%3){for(let i=0;i<k%3;i++){const x=-e*(2+i*.72);g.box(x,.52,f+.44,.58,.92,.56,i?"#46659a":"#3f6a50");g.box(x,1.01,f+.46,.64,.08,.64,ink)}}else for(let i=0;i<2;i++)g.drum(-e*(1.9+i*.42),.5,f+.34,.17,.98,i?milk:"#e2a336",8,.13);
      }
      if(style==="shack")for(let i=0;i<5;i++)surfboard(m,(u,v,d)=>at(-w/2-.62+v*.16-d,v,-f+1+i*1.6+u),2.5+i%3*.16,[red,"#d19a3c","#3c8a86","#c98a94","#46659a"][i]);
    }
  }else if(style==="lighthouse"){
    wall(stuff.plaster,()=>{for(let i=0;i<5;i++)drum(0,i*5+2.5,0,4.3-i*.42,5,i%2?red:milk,20,3.88-i*.42)});door(0,4.2,red);box(0,25.35,0,7.4,.5,7.4,ink,0,true);drum(0,24.7,0,2.2,.8,milk,14,3.5);drum(0,26.05,0,1.75,.9,milk,12);
    // The lamp stands behind bars, with a lens in rings round it, and the roof is shut from below.
    drum(0,26.75,0,.5,.5,ink,12);for(let i=0;i<5;i++)drum(0,27.1+i*.22,0,.52+.2*Math.sin((i+.5)*.628),.17,cream,14,.52+.2*Math.sin((i+.5)*.628),255);drum(0,28.25,0,.42,.14,ink,12);bar([0,28.2,0],[0,28.5,0],.06,ink);
    for(let i=0;i<12;i++){const a=i*Math.PI/6,x=Math.sin(a)*1.62,z=Math.cos(a)*1.62;bar([x,26.4,z],[x,28.5,z],.045,milk,6);const c=(i+1)*Math.PI/6;for(const y of [27.15,27.85])bar([x,y,z],[Math.sin(c)*1.62,y,Math.cos(c)*1.62],.025,milk,4)}
    drum(0,28.52,0,1.8,.16,red,16);m.face(Array.from({length:16},(_,i):XYZ=>at(Math.sin(-i*Math.PI/8)*2.2,28.44,Math.cos(i*Math.PI/8)*2.2)),milk);drum(0,29.55,0,2.2,2.2,red,16,.1);drum(0,30.75,0,.2,.3,"#d6b26a",10);
    for(const [p,q] of [[0,1],[1,0],[0,-1],[-1,0]]){const o=(u:number,y:number):XYZ=>[p*3.6+q*u,y,q*3.6-p*u];for(const y of [26.1,26.65])bar(o(-3.6,y),o(3.6,y),.045,milk);for(let i=-2;i<3;i++)bar(o(i*1.8,25.6),o(i*1.8,26.65),.04,milk)}
  }else if(style==="school"){
    // Safe Enough: white walls, a teal band, daylight in every room and a checkered band over the door.
    const teal="#1f6f73";wall(stuff.plaster,()=>box(0,h/2-1.5,0,w,h+3,d,color));foot(.08,.7,teal);box(0,h+.2,0,w+1.4,.4,d+1.4,teal);box(0,h+.46,0,w+.4,.16,d+.4,milk);box(0,3.95,f+.05,w,.5,.2,teal);
    for(const s of [-1,1]){shop(s*5.1,f+.08,5,view(style),.7,2.9);for(const e of [2.4,7.8])box(s*e,2.1,f+.16,.2,3.4,.34,teal)}
    for(let j=1;j<4;j++)windows(j,2.1,9,3.4,2.4,2,2);door(0,f+.1,teal,2.2,2.8);box(0,3.75,f+1.2,4.6,.22,2.4,teal,0,true);for(const s of [-1,1])bar([s*2.1,0,f+2.2],[s*2.1,3.7,f+2.2],.08,milk);
    const n=Math.round(w/.4),z=f+.09;box(0,5.2,f+.04,w,.8,.08,ink);for(let i=0;i<n;i++){const x=-w/2+i*.4,y=4.8+i%2*.4;m.face([at(x,y,z),at(x+.4,y,z),at(x+.4,y+.4,z),at(x,y+.4,z)],milk)}
  }else if(style==="sail"){
    // A sloop at her berth. The hull is one smooth skin, its sails are put away: one under a cover on the boom, the other rolled round its stay.
    const o=at(0,0,0),way=(a:XYZ):XYZ=>{const p=at(...a),l=Math.hypot(...a)||1;return [(p[0]-o[0])/l,(p[1]-o[1])/l,(p[2]-o[2])/l]};
    const skin=(rows:XYZ[][],paint:(i:number,j:number)=>Paint)=>{
      const n=rows.map((r,i)=>r.map((_,j)=>{const a=rows[Math.max(0,i-1)][j],b=rows[Math.min(rows.length-1,i+1)][j],c=r[Math.max(0,j-1)],d=r[Math.min(r.length-1,j+1)],[x,y,z]=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],[u,v,w]=[d[0]-c[0],d[1]-c[1],d[2]-c[2]];return way([y*w-z*v,z*u-x*w,x*v-y*u])}));
      for(let i=0;i<rows.length-1;i++)for(let j=0;j<rows[i].length-1;j++)m.face([at(...rows[i][j]),at(...rows[i+1][j]),at(...rows[i+1][j+1]),at(...rows[i][j+1])],paint(i,j),1,0,0,[n[i][j],n[i+1][j],n[i+1][j+1],n[i][j+1]]);
    };
    const beam=(t:number)=>1.55*(t<.42?.74+.26*Math.sin(t/.42*1.571):Math.cos((t-.42)/.58*1.57)**.72),sheer=(t:number)=>1.02+.5*(t-.35)**2+.22*t*t,long=(t:number)=>-5.1+10.5*t,steps=14;
    m.of=stuff.coat;for(const s of [-1,1])skin(Array.from({length:steps+1},(_,i)=>{const t=i/steps,b=Math.max(.015,beam(t)),y=sheer(t);return Array.from({length:7},(_,j)=>{const u=j/6,k=s>0?u:1-u;return [s*b*Math.cos(k*1.45)**.55,y-(y+.55*Math.sin(Math.min(1,t*1.6+.35)*1.571))*k**1.15,long(t)+(1-k)*.35*t**5] as XYZ})}),(_,j)=>{const k=s>0?j:5-j;return k===0?color:k===3?"#23324a":milk});
    // The stern is shut, with steps down to the water.
    const back=beam(0);m.face([at(-back,sheer(0),-5.1),at(-back*.8,.1,-5.1),at(0,-.3,-5.1),at(back*.8,.1,-5.1),at(back,sheer(0),-5.1)].reverse(),milk);box(0,.42,-5.25,1.2,.08,.4,plank);m.of=-1;
    for(let i=0;i<steps;i++){const a=i/steps,b=(i+1)/steps,p=(t:number,k:number):XYZ=>at(k*Math.max(.015,beam(t)),sheer(t)-.02,long(t)+.35*t**5);if(long(b)>-1.6||i===0)m.face([p(a,-1),p(b,-1),p(b,1),p(a,1)].reverse(),planks[i%2]);else for(const k of [-1,1]){const l=[p(a,k),p(b,k),p(b,k*.62),p(a,k*.62)];m.face(k>0?l.reverse():l,planks[i%2])}}
    // The well you sit in, two benches and the wheel.
    box(0,.5,-3,1.7,.06,2.9,plank);for(const s of [-1,1]){box(s*.86,.8,-3,.06,.62,2.9,milk);box(s*.66,.82,-3,.4,.08,2.7,color)}box(0,.8,-1.62,1.8,.62,.06,milk);box(0,1.05,-3.9,.22,1.05,.22,milk);for(let i=0;i<14;i++){const a=i*.4488,b=a+.4488;bar([Math.sin(a)*.42,1.5+Math.cos(a)*.42,-3.74],[Math.sin(b)*.42,1.5+Math.cos(b)*.42,-3.74],.022,"#c9ced2");if(i%3===0)bar([0,1.5,-3.74],[Math.sin(a)*.42,1.5+Math.cos(a)*.42,-3.74],.012,"#c9ced2")}
    // The cabin has rounded shoulders, a dark strip of windows and a hatch.
    m.of=stuff.coat;const roof=(t:number)=>.3+.18*Math.sin(Math.min(1,(1-t)*2.4)*1.571);
    skin(Array.from({length:9},(_,i)=>{const t=i/8,w=1.02*(1-.45*t*t),q=roof(t)*(t===1?.2:1),y=sheer(.35+.33*t)-.05;return Array.from({length:11},(_,j)=>{const a=-1.57+3.14*j/10;return [-w*Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.5,y+q*1.15*Math.cos(a)**.42,-1.6+3.7*t] as XYZ})}),(i,j)=>(j===1||j===8)&&i>0&&i<6?"#1b2836":milk);
    box(0,1.52,-1.6,.7,.62,.06,"#5b3a24");box(0,1.6,1,.7,.08,.6,"#31404c");m.of=-1;
    // Mast, spreaders, stays, and the boom.
    const steel="#b9c0c6",top=11.2;bar([0,1.3,.5],[0,top,.5],.075,"#dfe3e6",10);for(const y of [4.6,7.8])bar([-.75,y,.42],[.75,y,.42],.03,"#dfe3e6");
    for(const s of [-1,1]){bar([s*1.42,1.1,.2],[s*.75,4.6,.42],.012,steel);bar([s*.75,4.6,.42],[s*.75,7.8,.42],.012,steel);bar([s*.75,7.8,.42],[0,top-.1,.5],.012,steel);bar([s*.5,1.1,-5],[0,top-.1,.5],.01,steel)}
    m.of=stuff.cloth;skin(Array.from({length:13},(_,i)=>{const t=i/12,r=(.24-.1*t+.022*Math.sin(i*2.6))*(i===0||i===12?.35:1);return Array.from({length:9},(_,j)=>{const a=j*.7854;return [Math.sin(a)*r*.72,2.5+.06*t+Math.cos(a)*r*1.15-.03*Math.sin(i*1.7),.36-4*t] as XYZ})}),()=>color);
    skin(Array.from({length:12},(_,i)=>{const t=i/11,r=(.1*(1-t)+.035)*(i===0?.5:1);return Array.from({length:7},(_,j)=>{const a=-j*1.0472;return [Math.sin(a)*r,1.75+(top-2.1)*t,5.4-4.75*t+Math.cos(a)*r] as XYZ})}),i=>i%3===2?color:milk);m.of=-1;bar([0,2.36,.4],[0,2.42,-3.9],.05,"#dfe3e6",8);
    // Rails at the bow and round the stern, and fat fenders where she lies against the pontoon.
    for(const s of [-1,1]){const p=(t:number,y:number):XYZ=>[s*Math.max(.05,beam(t)-.08),sheer(t)+y,long(t)+.35*t**5];for(const t of [.02,.2,.4,.6,.8,.95])bar(p(t,0),p(t,.62),.016,steel);for(let i=0;i<10;i++)for(const y of [.32,.62])bar(p(.02+.093*i,y),p(.113+.093*i,y),.01,steel);for(const t of [.25,.55]){const q=p(t,0);drum(q[0]+s*.2,.62,q[2],.12,.55,"#23324a",10);bar([q[0]+s*.14,.9,q[2]],[q[0],sheer(t)+.3,q[2]],.01,milk)}}
    bar([0,sheer(1)+.6,5.72],[-.12,sheer(.95)+.62,long(.95)+.27],.016,steel);bar([0,sheer(1)+.6,5.72],[.12,sheer(.95)+.62,long(.95)+.27],.016,steel);bar([0,sheer(1),5.6],[0,sheer(1)+.6,5.72],.016,steel);
  }else if(style==="yacht"){
    m.of=stuff.coat;for(const s of [-1,1]){m.quad(at(s*5.6,-1,-30),at(s*5.6,-1,18),at(s*6,2.7,20),at(s*6,2.7,-18),milk);m.quad(at(s*5.6,-1,18),at(s*3.4,-1,26),at(s*4.9,2.95,25.4),at(s*6,2.7,20),milk);m.quad(at(s*3.4,-1,26),at(s*2,-1,30),at(s*3.6,3.2,30.8),at(s*4.9,2.95,25.4),milk);m.face([at(s*2,-1,30),at(0,3.3,33.4),at(s*3.6,3.2,30.8)],milk);m.quad(at(s*6,2.05,-19),at(s*6,2.05,20),at(s*6.05,2.4,20),at(s*6.05,2.4,-19),"#d8a63a")}
    m.face([at(-2,-1,30),at(2,-1,30),at(0,3.3,33.4)],milk);m.of=-1;m.face([at(-6,2.7,20),at(-4.9,2.95,25.4),at(-3.6,3.2,30.8),at(0,3.3,33.4),at(3.6,3.2,30.8),at(4.9,2.95,25.4),at(6,2.7,20)],plank);for(let i=0;i<10;i++)m.quad(at(-6,2.69,-18+i*1.6),at(-6,2.69,-16.4+i*1.6),at(6,2.69,-16.4+i*1.6),at(6,2.69,-18+i*1.6),planks[i%2]);box(0,.2,-26,10,.9,8,plank);
    box(0,4.2,13.5,12,3,15,milk);box(0,4.2,23.2,9.4,3,4.4,milk);wall(stuff.glass,()=>{box(0,4.4,13.8,12.06,1.3,12.6,glass);box(0,4.4,23.2,9.46,1.3,3.2,glass);box(0,7.3,19.9,5.1,.9,1.7,glass);box(0,7.52,19.9,4.4,.7,2.3,glass)});box(0,5.65,13.5,12,.3,15,milk);box(0,5.65,23.2,9.4,.3,4.4,milk);
    // Two stairs with a lit edge on the wide one so it reads from the stern at night.
    const stair=(w:number,z0:number,y0:number,z1:number,y1:number)=>{
      const n=Math.round((y1-y0)/.17),k=Math.sign(z1-z0),y=(t:number)=>y0+(y1-y0)*clamp(t)+.02,z=(t:number)=>z0+(z1-z0)*t;
      const slab=(ya:number,za:number,yb:number,zb:number,c:Paint)=>m.quad(at(-w/2*k,ya,za),at(-w/2*k,yb,zb),at(w/2*k,yb,zb),at(w/2*k,ya,za),c);
      // White risers, planked treads and a dark strip along every edge. Each tread lies half a step above and below the slope that feet follow.
      for(let i=0;i<=n;i++){const h=y((i+.5)/n);slab(y((i-.5)/n),z(i/n),h,z(i/n),milk);if(i<n){slab(h,z(i/n),h,z((i+.16)/n),ink);slab(h,z((i+.16)/n),h,z((i+1)/n),planks[i%2])}}
      for(const s of [-1,1]){m.face(s*k>0?[at(s*w/2,y0,z0),at(s*w/2,y0,z1),at(s*w/2,y1,z1)]:[at(s*w/2,y0,z0),at(s*w/2,y1,z1),at(s*w/2,y0,z1)],milk);bar([s*(w/2-.12),y0+.06,z0],[s*(w/2-.12),y1+.06,z1],.09,"#ffe2a0",4,200)}
    };
    stair(12,-2.6,2.7,6,5.8);stair(7,30.8,3.2,25.4,5.8);
    box(0,7,19.9,5,2.4,2.2,milk);box(0,8.32,19.9,6,.24,3.4,milk);bar([0,8.4,20.2],[0,12,20.2],.12,ink);box(0,10.6,20.2,3,.3,.4,milk);
    // The safe: gold edges, a dial and a wheel, with a lamp of its own.
    const gold="#ffc23d",front=17.68;box(0,6.52,18.3,1.5,1.3,1.1,"#2fa6a0",60);for(const y of [5.9,7.18])box(0,y,18.28,1.64,.12,1.2,gold,90);for(const s of [-1,1])box(s*.76,6.52,18.28,.12,1.36,1.2,gold,90);
    box(0,6.54,front+.03,1.2,1,.1,"#3fc4bb",60);bar([-.24,6.62,front],[-.24,6.62,front-.12],.25,milk,14,120);bar([-.24,6.62,front-.12],[-.24,6.62,front-.2],.1,red,10,120);
    for(const a of [0,1.05,2.09])bar([.32+Math.cos(a)*.22,6.5+Math.sin(a)*.22,front-.12],[.32-Math.cos(a)*.22,6.5-Math.sin(a)*.22,front-.12],.045,gold,6,120);bar([.32,6.5,front],[.32,6.5,front-.16],.07,gold,8,120);box(0,8.02,18.6,.9,.14,.3,"#ffe2a0",240);
  }
}
export function platform(m:Mesh,b:Block){
  const {box,at}=local(m,b.x,0,b.z,b.yaw),hw=b.w/2,hd=b.d/2;
  if(b.kind==="wall"&&b.fill&&b.fill!=="padded"){
    // Brick piers and arches, one bay after another.
    const n=Math.max(1,Math.round(b.d/4)),y=(z:number)=>b.top+b.rise*z/b.d;m.of=stuff.brick;
    for(let i=0;i<n;i++){const z0=-hd+i*b.d/n,z1=z0+b.d/n;for(const s of [-1,1]){const p=s>0?z1:z0,q=s>0?z0:z1;m.quad(at(s*hw,b.base,p),at(s*hw,b.base,q),at(s*hw,y(q),q),at(s*hw,y(p),p),b.fill)}}
    for(const s of [-1,1])m.quad(at(-s*hw,b.base,s*hd),at(s*hw,b.base,s*hd),at(s*hw,y(s*hd),s*hd),at(-s*hw,y(s*hd),s*hd),b.fill);
    m.of=-1;return;
  }
  if(b.kind==="wall"&&!b.fill||b.kind==="pool")return;
  if(b.kind==="deck"){
    const boards=Math.min(60,Math.round(b.d/1.6)),thick=b.top-b.base>1.6?b.top-b.base:Math.min(.5,b.top-b.base);m.of=stuff.wood;
    box(0,b.top-thick/2-.03,0,b.w,thick,b.d,shade(wood,.8),0,true);
    for(let i=0;i<boards;i++){const z0=-hd+i*b.d/boards,z1=z0+b.d/boards-.07;m.quad(at(-hw,b.top,z0),at(-hw,b.top,z1),at(hw,b.top,z1),at(hw,b.top,z0),planks[i*7%4])}
    if(b.base>1||b.base<-.3)for(let i=0;i<=Math.floor(b.d/9);i++)for(const s of [-1,1]){const p=at(s*(hw-.4),0,-hd+.5+i*(b.d-1)/Math.max(1,Math.floor(b.d/9)));m.cylinder(p[0],(b.top-6.1)/2,p[2],.32,b.top+5.9,"#6f5440",8)}
    m.of=-1;return;
  }
  const lo=b.top-b.rise/2,hi=b.top+b.rise/2;
  if(b.kind==="rail"&&b.w>.5||b.fill==="padded"){
    // A padded wall with a rope of light along the top.
    const n=Math.max(1,Math.round(b.d/3)),y=(t:number,up:number)=>lo+(hi-lo)*t-2.2+up;
    for(let i=0;i<n;i++){
      const t=i/n,k=(i+1)/n,z0=-hd+t*b.d,z1=-hd+k*b.d,c=i%2?milk:"#cf6154",p=at(0,y(t,1.1),z0);
      for(const s of [-1,1]){const g=s>0?k:t,h=s>0?t:k,p=s>0?z1:z0,q=s>0?z0:z1;m.quad(at(s*hw,y(g,-.5),p),at(s*hw,y(h,-.5),q),at(s*hw,y(h,1),q),at(s*hw,y(g,1),p),c)}
      m.quad(at(-hw,y(t,1),z0),at(-hw,y(k,1),z1),at(hw,y(k,1),z1),at(hw,y(t,1),z0),"#3c8a86");m.box(...p,.2,2.2,.2,milk,b.yaw);m.box(p[0],p[1]+1.16,p[2],.34,.3,.34,"#ffe08a",b.yaw,235);
    }
    for(const q of [1.55,2.15])m.rod(at(0,y(0,q),-hd),at(0,y(1,q),hd),.05,q>2?"#ffe08a":milk,4,q>2?160:0);
    for(const e of [-1,1]){const g=e<0?0:1;m.quad(at(-e*hw,y(g,-.5),e*hd),at(e*hw,y(g,-.5),e*hd),at(e*hw,y(g,1),e*hd),at(-e*hw,y(g,1),e*hd),"#2fa6a0")}
    return;
  }
  if(b.kind==="rail"){
    const n=Math.max(2,Math.round(b.d/4)),y=(t:number)=>lo+(hi-lo)*t;
    for(let i=0;i<=n;i++){const t=i/n,p=at(0,y(t)-.5,-hd+t*b.d);m.box(...p,.14,1,.14,milk,b.yaw)}
    for(const k of [0,.45])m.rod(at(0,lo-k,-hd),at(0,hi-k,hd),.06,milk,4);
    return;
  }
  const stripes=Math.max(3,Math.round(b.d/2)),bridge=b.w===17,stunt=b.w>=5&&b.w<=16&&b.w!==9,floor=Math.min(b.base,lo-.3);
  if(b.w===24){
    const n=Math.round(b.d/1.1),q=(x0:number,x1:number,a:number,c:number,up:number,col:Paint)=>m.quad(at(x0,lo+(hi-lo)*a+up,-hd+a*b.d),at(x0,lo+(hi-lo)*c+up,-hd+c*b.d),at(x1,lo+(hi-lo)*c+up,-hd+c*b.d),at(x1,lo+(hi-lo)*a+up,-hd+a*b.d),col);
    for(let i=0;i<n;i++)for(let j=0;j<3;j++)q(-hw+j*8+.03,-hw+j*8+7.97,i/n+.0025,(i+1)/n-.0025,.005,planks[(i*3+j*5+i*j)%4]);
    q(-hw,hw,0,1,-.03,shade(wood,.6));
    for(const s of [-1,1]){q(s*10.7-.12,s*10.7+.12,0,1,.035,milk);for(let k=1;k<b.d/2-1;k+=2)q(s*3.6-.1,s*3.6+.1,k*2/b.d,(k*2+2)/b.d,.035,milk)}
    // Chevrons point the way up.
    for(let z=2;z<b.d-3;z+=6)for(const s of [-1,1]){const p=(x:number,f:number)=>at(x,lo+(hi-lo)*(z+f)/b.d+.04,-hd+z+f);m.quad(p(0,2.4),p(0,1),p(s*2.4,0),p(s*2.4,1.4),z%12<6?"#cf6154":lemon)}
  }else if(stunt){
    // A stunt ramp says so from the far end of the beach: two fat chevrons, a striped lip and a flag on each corner.
    const y=(z:number)=>lo+(hi-lo)*z/b.d+.03,q=(x0:number,x1:number,a:number,c:number,k:number,up:number,col:Paint)=>m.quad(at(x0,y(a)+up,-hd+a),at(x0,y(c)+up,-hd+c),at(x1,y(c+k)+up,-hd+c+k),at(x1,y(a+k)+up,-hd+a+k),col),u=b.d/11,rim=b.d-1.1*u;
    q(-hw,hw,0,b.d,0,0,"#cf4030");
    for(const z of [.5,4.6])for(const s of [-1,1]){const z0=z*u,drop=-1.9*u,p=[at(0,y(z0+3.9*u)+.02,-hd+z0+3.9*u),at(0,y(z0+1.9*u)+.02,-hd+z0+1.9*u),at(s*(hw-.5),y(z0+1.9*u+drop)+.02,-hd+z0+1.9*u+drop),at(s*(hw-.5),y(z0+3.9*u+drop)+.02,-hd+z0+3.9*u+drop)] as [XYZ,XYZ,XYZ,XYZ];if(s<0)p.reverse();m.quad(...p,milk)}
    for(let i=0;i<8;i++)q(-hw+i*b.w/8,-hw+(i+1)*b.w/8,rim,b.d,0,.025,i%2?ink:"#e8bd3c");
    for(const s of [-1,1]){const p=at(s*(hw+.3),hi-2.4,hd-.4),t=hi+2.5,o=(x:number,h:number)=>at(s*(hw+.3)+x,h,hd-.4),a=o(0,t),c=o(0,t-1.3),e=o(s*2,t-.65);m.rod(p,o(0,t),.08,milk,4);m.of=stuff.cloth;m.face([a,c,e],s>0?"#e8bd3c":"#3c8a86");m.of=-1}
  }else for(let i=0;i<stripes;i++){
    const a=i/stripes,c=(i+1)/stripes,z0=-hd+a*b.d,z1=-hd+c*b.d,y0=lo+(hi-lo)*a,y1=lo+(hi-lo)*c;
    m.quad(at(-hw,y0+.03,z0),at(-hw,y1+.03,z1),at(hw,y1+.03,z1),at(hw,y0+.03,z0),bridge?tarry:plank);
    if(bridge&&i%3===0)m.quad(at(-.1,y0+.05,z0),at(-.1,y1+.05,z1),at(.1,y1+.05,z1),at(.1,y0+.05,z0),amber);
  }
  const skin=bridge?"#a34f3e":b.w===9&&b.d>60?"#3c8a86":stunt?lemon:shade(wood,.9);
  const built=bridge&&!b.hang;if(built)m.of=stuff.brick;
  for(const s of [-1,1]){const y=(z:number)=>z>0?hi:lo,u=s*hd;m.quad(at(s*hw,b.hang?y(u)-1.2:floor,u),at(s*hw,b.hang?y(-u)-1.2:floor,-u),at(s*hw,y(-u)+.03,-u),at(s*hw,y(u)+.03,u),skin)}
  const end=hi>lo?hd:-hd;const e=hi>lo?hw:-hw,high=Math.max(lo,hi);m.quad(at(-e,b.hang?high-1.2:floor,end),at(e,b.hang?high-1.2:floor,end),at(e,high+.03,end),at(-e,high+.03,end),skin);
  m.of=-1;
  // Where the causeway stands in the water it is built: brick, a stone lip under the rail, piers, and between them the shade of an arch over a line of weed.
  if(built){
    const n=Math.round(b.d/8.2),y=(z:number)=>b.top+b.rise*z/b.d;
    for(const s of [-1,1]){
      const face=(l:[number,number][],out:number,c:Paint)=>{const p=l.map(([z,h]):XYZ=>at(s*(hw+out),h,z));m.face(s>0?p.reverse():p,c)};
      m.of=stuff.concrete;face([[-hd,y(-hd)-.75],[hd,y(hd)-.75],[hd,y(hd)+.02],[-hd,y(-hd)+.02]],.16,"#c9b898");m.of=-1;
      for(let i=0;i<=n;i++){
        const z=-hd+i*b.d/n,g=Math.min(hd-.6,Math.max(-hd+.6,z)),h=y(g)-.7,low=Math.max(floor,-7),q=at(s*(hw+.12),(h+low)/2,g);if(h<.4)continue;m.of=stuff.concrete;m.box(...q,.7,h-low,1.2,"#b9a68a",b.yaw);m.of=-1;
        if(i<n&&y(z+b.d/n/2)>2.6){const c=z+b.d/n/2,r=b.d/n/2-1.15,t=y(c)-1.5,arch=(k:number,o:number)=>{const l:[number,number][]=[[c-r-k,-3],[c+r+k,-3]];for(let j=0;j<=10;j++){const a=j*Math.PI/10;l.push([c+Math.cos(a)*(r+k),t-Math.min(r*.62,t-.3)+Math.sin(a)*(Math.min(r*.62,t-.3)+k)])}face(l,o,k?"#cdb89a":"#231b1a")};arch(.28,.02);arch(0,.04)}
      }
      face([[-hd,-1],[hd,-1],[hd,.32],[-hd,.32]],.05,"#3d4a38");
    }
  }
  if(b.hang){m.quad(at(-hw,lo-1.2,-hd),at(-hw,hi-1.2,hd),at(hw,hi-1.2,hd),at(hw,lo-1.2,-hd),skin);if(b.d>70)for(const t of [-.3,.1,.42]){const p=at(0,0,t*b.d),y=b.top+t*b.rise-1.2;m.box(p[0],(y-8)/2,p[2],15,y+8,2,"#aaa59b",b.yaw)}}
}
// Loose pieces: walls, posts, roofs, paintings and strings of lights.
export function piece(m:Mesh,b:Bit){
  const {w,h,d,color,glow}=b,{at,box,plane,window,shop,drum}=local(m,b.x,b.y,b.z,b.yaw);
  if(b.kind==="box")box(0,h/2,0,w,h,d,color,glow,b.y>1.9);
  else if(b.kind==="drum")drum(0,h/2,0,w,h,color,b.sides||12,d,glow);
  else if(b.kind==="ball"){const n=b.sides||(w<.6?7:10),p=(i:number,j:number):XYZ=>at(Math.sin(j*Math.PI/5)*Math.sin(i*6.2832/n)*w,(1-Math.cos(j*Math.PI/5))*h/2,Math.sin(j*Math.PI/5)*Math.cos(i*6.2832/n)*w);for(let j=0;j<5;j++)for(let i=0;i<n;i++)m.face([p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1)],color,1,glow,w,[[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([a,c])=>{const s=Math.sin(c*Math.PI/5),q=offset({x:0,z:0},b.yaw,Math.sin(a*6.2832/n)*s,Math.cos(a*6.2832/n)*s);return [q.x,-Math.cos(c*Math.PI/5),q.z]}))}
  else if(b.kind==="gable"){for(const s of [-1,1]){m.quad(at(-w/2,0,s*d/2),at(w/2,0,s*d/2),at(w/2,h,0),at(-w/2,h,0),color,1,glow,2);m.face([at(s*w/2,0,d/2),at(s*w/2,0,-d/2),at(s*w/2,h,0)],color,1,glow,2)}}
  else if(b.kind==="wedge"){m.quad(at(w/2,0,-d/2),at(-w/2,0,-d/2),at(-w/2,h,d/2),at(w/2,h,d/2),color,1,glow);m.quad(at(-w/2,0,d/2),at(w/2,0,d/2),at(w/2,h,d/2),at(-w/2,h,d/2),color,1,glow);for(const s of [-1,1])m.face([at(s*w/2,0,-s*-d/2),at(s*w/2,0,s*-d/2),at(s*w/2,h,d/2)],color,1,glow)}
  else if(b.kind==="pane"){if(glow)window(0,h/2,0,w,h,Math.floor(Math.abs(b.x*7.3+b.y*31+b.z*3.1)),0);else plane(0,h/2,0,w,h,color)}
  else if(b.kind==="shop")shop(0,0,w,b.sides,0,h);
  else if(b.kind==="rod"){
    // A rod that is wider than it is long is a wheel, and a wheel is closed at both ends.
    const r=b.sides,ends:XYZ[]=[[b.x,b.y,b.z],[b.x+w,b.y+h,b.z+d]],l=Math.hypot(w,h,d);m.rod(ends[0],ends[1],r,color,r>.3?14:6,glow);
    if(l<r){const u=[d/l,0,-w/l];for(const e of [0,1])m.face(Array.from({length:14},(_,i)=>{const a=(e?1:-1)*i/14*6.2832,c=Math.cos(a)*r,s=Math.sin(a)*r;return [ends[e][0]+u[0]*c,ends[e][1]+s,ends[e][2]+u[2]*c] as XYZ}),color,1,glow)}
  }
  else if(b.kind==="wire"){
    const n=Math.max(3,Math.round(Math.hypot(w,d)/2.2)),p=(i:number):XYZ=>[b.x+w*i/n,b.y+h*i/n-Math.sin(i/n*Math.PI)*n*.12,b.z+d*i/n];
    for(let i=0;i<n;i++){m.rod(p(i),p(i+1),.025,ink,3);if(i){const q=p(i);m.box(q[0],q[1]-.14,q[2],.17,.22,.17,color,0,235,true)}}
  }else mural(m,b);
}
// Big flat paintings for the walls nobody built a window in.
function mural(m:Mesh,b:Bit){
  const {w,h}=b,{at}=local(m,b.x,b.y,b.z,b.yaw),kind=b.sides%5;
  const quad=(x0:number,y0:number,x1:number,y1:number,c:Paint,z=0)=>m.quad(at(x0*w,y0*h,z),at(x1*w,y0*h,z),at(x1*w,y1*h,z),at(x0*w,y1*h,z),c,1,b.glow);
  const poly=(c:Paint,z:number,...a:number[])=>{const p:XYZ[]=[];for(let i=0;i<a.length;i+=2)p.push(at(a[i]*w,a[i+1]*h,z));m.face(p,c,1,b.glow)};
  const disc=(x:number,y:number,k:number,c:Paint,z:number,from=0,to=6.2832)=>m.face(Array.from({length:17},(_,i)=>{const a=from+(to-from)*i/16;return at(clamp(x*w+Math.cos(a)*k*h,-w/2,w/2),clamp(y*h+Math.sin(a)*k*h,0,h),z)}),c,1,b.glow);
  if(kind===0){["#ff6f61","#ff9a5a","#ffc56b"].forEach((c,i)=>quad(-.5,.3+i*.23,.5,.55+i*.23,c));disc(.08,.3,.42,"#fff1ce",.02,0,Math.PI);for(let i=0;i<3;i++)quad(-.2,.36+i*.1,.36,.385+i*.1,"#ff8a5c",.04);quad(-.5,0,.5,.3,"#1f8f93",.05);for(let i=0;i<4;i++)quad(-.42+i*.24,.06+(i%2)*.1,-.28+i*.24,.1+(i%2)*.1,"#bff4ff",.07);poly("#24304a",.08,-.4,0,-.37,0,-.33,.66,-.36,.66);for(let i=0;i<5;i++){const a=.3+i*.62;poly("#24304a",.09,-.345,.66,-.345+Math.cos(a)*.13,.66+Math.sin(a)*.22,-.345+Math.cos(a+.3)*.09,.62+Math.sin(a+.3)*.13)}}
  else if(kind===1){for(let i=0;i<7;i++)disc(-.5,0,1.5-i*.2,["#24304a","#f0483e","#ff8a3c","#ffc64a","#fff1ce","#2fa6a0","#1f6f73"][i],.01+i*.012,0,Math.PI/2)}
  else if(kind===2){quad(-.5,0,.5,1,"#2fa6a0");for(let r=0;r<3;r++)for(let i=0;i<7;i++)disc(-.5+i/6,.02+r*.26,.24,["#fff1ce","#ff7a5c","#24304a"][r],.05-r*.015,0,Math.PI);disc(.24,.8,.15,"#ffc64a",.03)}
  else if(kind===3){quad(-.5,0,.5,1,"#ff9ec0");for(let i=0;i<9;i++)poly(i%2?"#fff1ce":"#ff6f91",.02,-.5+i/8,0,-.5+(i+.5)/8,0,-.2+(i+.5)/8,1,-.2+i/8,1);disc(0,.5,.3,"#24304a",.04);poly("#ffc64a",.06,-.06,.32,.1,.5,-.06,.68)}
  else{quad(-.5,0,.5,1,"#2b3a63");disc(.22,.68,.17,"#fff1ce",.02);for(let i=0;i<6;i++)quad(-.5+i*.17,0,-.36+i*.17,.24+((i*7)%4)*.12,["#3d5a9a","#ff7a5c","#2fa6a0"][i%3],.04);for(let i=0;i<12;i++){const x=-.46+((i*37)%50)/54,y=.06+((i*23)%30)/100;quad(x,y,x+.02,y+.04,"#ffd873",.06)}}
}
// One small model for each kind of street clutter, drawn many times over.
export function clutter(kind:PropKind):Geometry{
  const m=new Mesh(),{box,bar,drum,plane}=local(m,0,0,0,0),white="#ffffff",leaf="#5d8a45";
  const wall=(of:number,make:()=>void)=>{m.of=of;make();m.of=-1};
  // A crown is leafy cards round a dark heart. Their light comes from the shape of the whole crown.
  const crown=(blobs:number[][],each:number,size:number,rand=random(7))=>{
    for(const [x,y,z,r] of blobs){
      wall(stuff.leaf,()=>drum(x,y,z,r*.62,r*1.05,"#5a5f52",7,r*.42));
      for(let i=0;i<each;i++){
        const up=1-1.75*(i+.5)/each,a=i*2.4+x*5,s=Math.sqrt(1-up*up),n:XYZ=[Math.sin(a)*s,up,Math.cos(a)*s],q=size*(.8+rand()*.45),t=rand()*6.28,lean=(rand()-.5)*1.1;
        // Two directions across the card, turned a little out of the surface so no crown looks like a ball.
        const u:XYZ=[Math.cos(a)*Math.cos(t)-n[0]*up*Math.sin(t)/(s||1)+n[0]*lean,s*Math.sin(t)+up*lean,-Math.sin(a)*Math.cos(t)-n[2]*up*Math.sin(t)/(s||1)+n[2]*lean],w:XYZ=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]];
        const p=(j:number,k:number):XYZ=>[x+n[0]*r*.8+(u[0]*j+w[0]*k)*q/2,y+n[1]*r*.72+(u[1]*j+w[1]*k)*q/2,z+n[2]*r*.8+(u[2]*j+w[2]*k)*q/2],g=(j:number,k:number):XYZ=>{const v=[n[0]+(u[0]*j+w[0]*k)*.35,n[1]+.25+(u[1]*j+w[1]*k)*.35,n[2]+(u[2]*j+w[2]*k)*.35],l=Math.hypot(...v);return [v[0]/l,v[1]/l,v[2]/l]};
        m.card([p(-1,-1),p(1,-1),p(1,1),p(-1,1)],[g(-1,-1),g(1,-1),g(1,1),g(-1,1)],shade(white,.78+rand()*.22));
      }
    }
  };
  if(kind==="palm"){
    let x=0,y=0;m.of=stuff.bark;for(let i=0;i<6;i++){const nx=x+.1+i*.05,ny=y+1.35;m.cylinder(x,y+.05,0,.27-i*.018,.1,"#8d7a62",8,.25-i*.018);m.rod([x,y,0],[nx,ny,0],.23-i*.018,i%2?"#94826a":"#a08d73",8);x=nx;y=ny}m.of=-1;
    for(let i=0;i<19;i++){
      // Young fronds stand up, old ones hang and the oldest are dry.
      const old=i/18,a=i*2.4,s=Math.sin(a),c=Math.cos(a),long=2.9+Math.sin(i*1.7)*.35,rise=1.25-old*1.75,g=i>16?"#a08a58":["#5f8a3c","#6c9645","#557d38"][i%3];
      const at=(t:number):[number,number]=>[long*Math.sin(t*(1.35-old*.25))*.86,rise*long*t*.62-long*t*t*(.36+old*.3)];
      for(let j=0;j<4;j++){
        const t=j/4,q=(j+1)/4,[r0,h0]=at(t),[r1,h1]=at(q),l=Math.hypot(r1-r0,h1-h0),n=[-(h1-h0)/l,(r1-r0)/l],wide=.62;
        const p=(r:number,h:number,k:number):XYZ=>[x+s*r+c*k,y+.05+h-Math.abs(k)*.22,c*r-s*k],o=(k:number):XYZ=>{const v=[s*n[0]+c*k,n[1],c*n[0]-s*k],l=Math.hypot(...v);return [v[0]/l,v[1]/l,v[2]/l]};
        m.card([p(r0,h0,-wide),p(r0,h0,wide),p(r1,h1,wide),p(r1,h1,-wide)],[o(-.5),o(.5),o(.5),o(-.5)],g,t,q);
      }
    }
    for(let i=0;i<4;i++)m.cylinder(x+Math.sin(i*1.6)*.26,y-.12,Math.cos(i*1.6)*.26,.13,.26,i%2?"#7d8a45":"#7a5a3c",6,.08);
  }else if(kind==="lamp"){const c="#39504f",a=(t:number):XYZ=>[0,5.38+.72*Math.sin(t*1.95),1.98*t**1.15];drum(0,.18,0,.2,.36,c,8,.165);drum(0,.6,0,.13,.5,c,8,.085);drum(0,3.1,0,.075,4.7,c,6,.046);for(let i=0;i<4;i++)bar(a(i/4),a(i/4+.25),.04,c);drum(0,5.98,2.08,.33,.18,c,10,.07);drum(0,5.83,2.08,.12,.13,"#fff0c4",10,.27,240)}
  else if(kind==="tree"){wall(stuff.bark,()=>{drum(0,1.2,0,.22,2.4,"#7d6a58",8,.15);bar([0,2.2,0],[.75,3.3,.4],.09,"#7d6a58");bar([0,2.1,0],[-.7,3.3,-.5],.09,"#7d6a58")});crown([[0,3.95,0,1.6],[.95,3.35,.5,1.1],[-.85,3.4,-.6,1.15],[.1,3.3,-.95,.95]],17,1.3)}
  else if(kind==="parasol"){bar([0,0,0],[0,2.3,0],.03,"#d8d4ca");m.of=stuff.cloth;for(let i=0;i<8;i++){const a=i*Math.PI/4,b=a+Math.PI/4;m.face([[Math.sin(a)*1.5,1.95,Math.cos(a)*1.5],[Math.sin(b)*1.5,1.95,Math.cos(b)*1.5],[0,2.55,0]],white,i%2?1:.62)}m.of=-1}
  else if(kind==="lounger"){box(0,.34,.25,.66,.09,1.3,white);m.quad([-.33,.34,-.4],[.33,.34,-.4],[.33,.86,-.92],[-.33,.86,-.92],white);for(const s of [-1,1])for(const z of [-.5,.7])box(s*.27,.15,z,.06,.3,.06,"#e8d9c0")}
  else if(kind==="bin"){drum(0,.48,0,.28,.92,"#3f6e64",12,.32);drum(0,.98,0,.34,.1,ink,8)}
  else if(kind==="bench"){box(0,.46,0,1.8,.1,.5,wood);box(0,.85,-.25,1.8,.44,.09,plank);for(const s of [-1,1])box(s*.7,.22,0,.1,.44,.46,ink)}
  else if(kind==="hydrant"){drum(0,.35,0,.17,.7,red,8);drum(0,.76,0,.2,.16,red,8,.06);bar([-.28,.5,0],[.28,.5,0],.08,lemon)}
  else if(kind==="lantern"){drum(0,.55,0,.06,1.1,"#3d4a50",6,.05);drum(0,1.2,0,.13,.2,"#ffd9a0",8,.11,200);drum(0,1.33,0,.18,.07,"#3d4a50",8,.05)}
  else if(kind==="meter"){bar([0,0,0],[0,1.05,0],.045,ink);box(0,1.22,0,.24,.36,.18,"#8fa3b0");plane(0,1.27,.1,.15,.13,cream,170)}
  else if(kind==="crate"){box(0,.45,0,.9,.9,.9,plank);for(const s of [-1,1]){box(0,.45+s*.36,0,.96,.12,.96,wood)}}
  else if(kind==="cone"){box(0,.03,0,.44,.06,.44,ink);drum(0,.36,0,.17,.62,"#dd6a2a",10,.03);drum(0,.42,0,.13,.14,milk,8,.1)}
  else if(kind==="stall"){box(0,.5,0,2.2,1,1.1,white);box(0,1.04,0,2.3,.08,1.2,"#f4e4c4");for(const s of [-1,1])bar([s*1,1,0],[s*1,2.3,0],.04,ink);m.of=stuff.cloth;for(let i=0;i<6;i++){const l=(i/6-.5)*2.6,r=((i+1)/6-.5)*2.6;m.quad([l,2.2,.95],[r,2.2,.95],[r,2.62,0],[l,2.62,0],white,i%2?1:.62);m.quad([l,2.2,-.95],[r,2.2,-.95],[r,2.62,0],[l,2.62,0],white,i%2?1:.62)}m.of=-1;for(let i=0;i<5;i++)drum(-.8+i*.4,1.17,.2,.12,.18,["#ffb52e","#f0483e","#8ccf5a"][i%3],6,.06)}
  else if(kind==="cafe"){drum(0,.4,0,.05,.8,ink,5);drum(0,.8,0,.55,.06,"#f4efe2",10);bar([0,.8,0],[0,2.4,0],.035,ink);m.of=stuff.cloth;for(let i=0;i<8;i++){const a=i*Math.PI/4,b=a+Math.PI/4;m.face([[Math.sin(a)*1.25,2.1,Math.cos(a)*1.25],[Math.sin(b)*1.25,2.1,Math.cos(b)*1.25],[0,2.6,0]],white,i%2?1:.62)}m.of=-1;for(const s of [-1,1]){box(s*.9,.42,0,.4,.06,.4,wood);box(s*1.08,.68,0,.05,.5,.4,wood)}}
  else if(kind==="barrel"||kind==="drum"){drum(0,.5,0,.36,1,kind==="drum"?white:"#b0683c",10);for(const y of [.2,.8])drum(0,y,0,.38,.07,ink,10)}
  else if(kind==="board")surfboard(m,(u,v,d)=>[u,v,d],2.25,white);
  else if(kind==="castle"){m.of=stuff.sand;box(0,.2,0,1,.4,1,"#ecca88");for(const a of [-1,1])for(const c of [-1,1]){drum(a*.45,.35,c*.45,.2,.7,"#f3d79c",8);drum(a*.45,.8,c*.45,.24,.24,"#ecca88",8,.02)}bar([0,.4,0],[0,1.1,0],.02,ink,3);plane(.14,1,0,.28,.18,red)}
  else if(kind==="bush")crown([[0,.5,0,.72],[.5,.36,.2,.5],[-.42,.33,.3,.46]],9,.85);
  else if(kind==="flower"){box(0,.25,0,1.2,.5,1.2,"#c9744f");box(0,.52,0,1.28,.08,1.28,"#e08f63");const q=random(4);for(let i=0;i<9;i++){const x=(q()-.5)*.9,z=(q()-.5)*.9;drum(x,.68,z,.12,.3,leaf,5,.08);drum(x,.88,z,.13,.1,["#ff7a5c","#ffc648","#ff9ec0"][i%3],6,.06)}}
  else if(kind==="box"){box(0,.62,0,.56,1.1,.46,white);wall(stuff.glass,()=>plane(0,.85,.24,.42,.34,"#5b7386"));box(0,1.2,0,.6,.08,.5,ink)}
  else if(kind==="buoy"){drum(0,.4,0,.5,1,red,8,.24,70);drum(0,1.1,0,.18,.5,milk,6,.1,220)}
  else if(kind==="pin"){m.face(Array.from({length:10},(_,i):XYZ=>[Math.sin(-i*.6283)*.42,0,Math.cos(i*.6283)*.42]),milk);drum(0,.8,0,.42,1.6,milk,10,.6);drum(0,1.95,0,.6,.7,milk,10,.27);drum(0,2.42,0,.28,.24,red,10);drum(0,2.95,0,.27,.82,milk,10,.3);drum(0,3.4,0,.3,.14,milk,10,.1)}
  else if(kind==="tyres"){for(let i=0;i<3;i++){drum(0,.2+i*.38,0,.6,.34,i%2?milk:ink,10)}}
  else if(kind==="flamingo"){bar([0,0,0],[0,.8,0],.025,ink,3);box(0,.95,0,.22,.28,.5,white);bar([0,1,.22],[0,1.4,.36],.05,white,5);box(0,1.42,.42,.11,.12,.24,white)}
  else if(kind==="fence"){for(const y of [.4,.8])box(0,y,0,1.9,.1,.06,milk);for(const s of [-1,0,1])box(s*.8,.5,0,.1,1,.1,milk)}
  else if(kind==="signal"){drum(0,.2,0,.24,.4,ink,8,.18);bar([0,.3,0],[0,5.3,0],.1,ink,6);bar([0,5.15,0],[-5.2,5.4,0],.07,ink);for(const x of [-4.6,-.02]){const y=x<-1?5.35:3.4;box(x,y,.12,.46,1.3,.26,"#ffc64a",0,true);box(x,y,.2,.36,1.18,.24,"#232a3c",0,true)}box(.2,1.2,0,.22,.34,.2,lemon)}
  else if(kind==="hedge")wall(stuff.leaf,()=>{box(0,.55,0,1.92,1.1,.8,white);box(.1,1.12,0,1.5,.12,.6,"#e6eedc");box(-.3,.6,.05,.7,.9,.88,"#dfe8d4")});
  else if(kind==="pump"){box(0,.12,0,1,.24,.7,milk);box(0,1,0,.7,1.6,.5,red);box(0,1.95,0,.76,.34,.56,milk,120);for(const s of [-1,1])plane(0,1.3,s*.27,.5,.42,"#bff4ff",s>0?190:0);bar([.38,1.4,0],[.5,.6,.1],.04,ink);box(.42,1.35,0,.12,.3,.2,ink)}
  else if(kind==="speaker"){bar([0,0,0],[0,1.05,0],.07,milk);box(0,1.18,0,.34,.3,.22,kerb);plane(0,1.18,.12,.22,.18,ink);box(0,.06,0,.36,.12,.36,"#d3c6b2")}
  else if(kind==="chair"){box(0,.45,0,.5,.06,.5,white);box(0,.74,-.24,.5,.5,.05,white);for(const s of [-1,1])for(const z of [-.2,.2])bar([s*.22,0,z],[s*.22,.45,z],.02,ink,3)}
  else if(kind==="duck"){drum(0,.3,0,.9,.6,"#ffd23f",10,1);drum(0,.68,.0,1,.18,"#ffdf6b",10,.7);drum(0,1.1,.4,.42,.7,"#ffd23f",10,.44);drum(0,1.5,.4,.44,.16,"#ffdf6b",10,.2);box(0,1.08,.86,.36,.12,.3,"#ff7a2e");for(const s of [-1,1])box(s*.24,1.28,.76,.1,.12,.06,ink);box(0,.8,-.85,.5,.3,.36,"#ffd23f")}
  else if(kind==="mast"){bar([0,0,0],[0,9,0],.16,"#ff7a4d",7);drum(0,9.1,0,.3,.4,lemon,8,.05,220)}
  else if(kind==="rock")wall(stuff.rock,()=>{drum(0,.4,0,1.2,.9,"#9c9184",7,.85);drum(.1,1,0,.85,.4,"#aaa092",7,.35);drum(1,.2,.5,.5,.5,"#8f857a",6,.3)});
  else if(kind==="cactus"){drum(0,1,0,.24,2,leaf,8,.2);for(const s of [-1,1]){bar([0,.9+s*.2,0],[s*.55,1+s*.2,0],.12,leaf,6);bar([s*.55,1+s*.2,0],[s*.55,1.7+s*.2,0],.12,leaf,6)}drum(0,2.05,0,.1,.12,"#ff7fa5",6)}
  else if(kind==="ball"){for(let j=0;j<14;j++)for(let i=0;i<24;i++){const s=Math.PI/12,u=Math.PI/14,a=i*s,b=j*u,way=[[a,b],[a+s,b],[a+s,b+u],[a,b+u]].map(([a,b]):XYZ=>[Math.sin(b)*Math.sin(a),-Math.cos(b),Math.sin(b)*Math.cos(a)]);m.face(way.map(([x,y,z]):XYZ=>[x*1.1,1.1+y*1.1,z*1.1]),["#fbf6ec",white,"#fbf6ec","#f2c75a","#fbf6ec","#4fa7b5"][i>>2],1,0,0,way)}}
  else if(kind==="melon"){drum(0,.13,0,.2,.26,"#3f8a4c",8,.34);drum(0,.36,0,.34,.2,"#58ab57",8,.18)}
  return m.build();
}
// Where the boardwalk stops: a beam across the boards, a step down in the middle, posts, and sand blown up over the corners.
function landing(sink:Sink,plan:Plan,z:number,s:number){
  const x=60,top=street+.24,m=sink.at(x,z-s),{box,at}=local(m,x,0,z,s>0?0:Math.PI),beam=shade(wood,.82);m.of=stuff.wood;
  box(0,top-.2,.09,15.3,.44,.18,beam);box(0,top+.012,-.17,15.3,.045,.36,"#a98660");
  box(0,top-.21,.52,4.6,.07,.62,"#a98660");box(0,top-.32,.52,4.4,.2,.5,beam);
  for(const u of [-7.5,-2.6,2.6,7.5]){box(u,top+.2,.1,.2,1.5,.2,shade(wood,.9),0,true);box(u,top+.97,.1,.28,.07,.28,milk)}m.of=-1;
  // Only the far end lies on open sand.
  if(s<0)for(const [from,to] of [[-7.9,-3],[2.9,7.9]]){
    const e=sink.at(x,z-s,"ground"),wide=9,long=8,spots:XYZ[]=[],up:XYZ[]=[];
    const height=(u:number,v:number)=>{const [px,,pz]=at(u,0,v),low=sample(plan.heights,px,pz)-.07,k=(u-from)/(to-from),rise=Math.sin(Math.PI*clamp(k,0,1))**.5*(1+.13*Math.sin(u*2.1+z)),r=clamp((1.7-v)/1.6,0,1),q=clamp(-v/(1.5+.7*Math.sin(u*1.3+z*.2)),0,1);return low+(top+.06-low)*Math.min(1.02,rise*r*r*(3-2*r))-.2*q*q};
    for(let j=0;j<=long;j++)for(let i=0;i<=wide;i++){const u=from+(to-from)*i/wide,v=1.8-j*3.9/long,y=height(u,v),a=(height(u-.1,v)-height(u+.1,v))/.2,b=(height(u,v-.1)-height(u,v+.1))/.2,l=Math.hypot(a,1,b);spots.push(at(u,y,v));up.push([a*s/l,1/l,b*s/l])}
    for(let j=0;j<long;j++)for(let i=0;i<wide;i++){const k=j*(wide+1)+i,four=[k,k+1,k+wide+2,k+wide+1];e.face(four.map(n=>spots[n]),soils[5][0],1,0,0,four.map(n=>up[n]))}
  }
}
export function shape(plan:Plan){
  const sink=new Sink();ground(plan,sink);roads(plan,sink);
  for(const b of plan.buildings)building(sink.at(b.x,b.z),b);
  for(const b of plan.blocks)if(!b.plain)platform(sink.at(b.x,b.z),b);
  for(const b of plan.bits)piece(sink.at(b.x,b.z),b);
  landing(sink,plan,-486,-1);landing(sink,plan,-48,1);
  return sink.finish();
}
