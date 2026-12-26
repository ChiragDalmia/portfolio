import * as T from "three";

// A small modeller for the things that stand about in the city: metres, +Y up, +Z the front. Every corner says what it is made of, so all of them share the same few surfaces.
export const layers=["sand","trod","prints","rock","scrub","turf","bark","wood","canvas","smooth","concrete","scans","more","leaves","plants","fronds"];
export const flags={dye:1,leaf:2,cloth:4,glow:8,metal:16,wild:32};
// How often each surface repeats in a metre.
const often={sand:.55,trod:.4,prints:.4,rock:.35,scrub:.3,turf:.5,bark:1.1,wood:.9,canvas:3,smooth:1.4,concrete:.6,scans:1,more:1,leaves:1,plants:1,fronds:1};
export const rgb=c=>typeof c==="string"?[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)):c;
export function random(seed){return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
const {sin,cos,PI,hypot,abs,max,min,pow,sqrt,floor}=Math,TAU=PI*2;
const mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a=0,b=1)=>min(b,max(a,v)),smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
const h3=(x,y,z)=>{const s=sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-floor(s)};
export const noise=(x,y,z=0)=>{const i=floor(x),j=floor(y),k=floor(z),f=smooth(x-i),g=smooth(y-j),h=smooth(z-k),c=(a,b,d)=>h3(i+a,j+b,k+d);return mix(mix(mix(c(0,0,0),c(1,0,0),f),mix(c(0,1,0),c(1,1,0),f),g),mix(mix(c(0,0,1),c(1,0,1),f),mix(c(0,1,1),c(1,1,1),f),g),h)*2-1};
export class Kit {
  P=[];N=[];U=[];C=[];W=[];L=[];F=[];I=[];at=new T.Matrix4();stack=[];look={of:"smooth",color:[255,255,255],dye:0,flag:0,sway:0};
  // Everything drawn inside is moved, turned (degrees) and sized together.
  put([x=0,y=0,z=0]=[],[a=0,b=0,c=0]=[],k,make){this.stack.push(this.at.clone());const s=Array.isArray(k)?k:[k??1,k??1,k??1];this.at.multiply(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(a*PI/180,b*PI/180,c*PI/180,"YXZ")),new T.Vector3(...s)));make();this.at=this.stack.pop();return this}
  of(of,color="#ffffff",more={}){this.look={of,color:rgb(color),dye:0,flag:0,sway:0,...more};return this}
  corner(p,n,u,color,sway){
    const v=new T.Vector3(...p).applyMatrix4(this.at),w=new T.Vector3(...n).applyMatrix3(new T.Matrix3().getNormalMatrix(this.at)).normalize(),l=this.look;
    this.P.push(v.x,v.y,v.z);this.N.push(w.x,w.y,w.z);this.U.push(...u);const c=color?rgb(color):l.color;this.C.push(...c);this.W.push(sway??l.sway);this.L.push(layers.indexOf(l.of));this.F.push((l.dye?flags.dye:0)|l.flag);return this.P.length/3-1;
  }
  tri(a,b,c){this.I.push(a,b,c)}
  // Any surface that can be written as one line: f(u, v) gives a place. Seen from outside, u runs right and v runs up.
  grid(nu,nv,f,{wide=1,tall=1,color,flip=false,sway,uv,us,vs}={}){
    const k=often[this.look.of],e=1e-3,base=[],shift=[(h3(this.P.length,1,2)*4)%1,(h3(this.P.length,3,5)*4)%1];
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      const u=us?us[i]:i/nu,v=vs?vs[j]:j/nv,p=f(u,v),d=(a,b)=>{const q=f(u+a,v+b),r=f(u-a,v-b);return [q[0]-r[0],q[1]-r[1],q[2]-r[2]]};
      let n;for(const nudge of [0,.004,-.004,.03,-.03]){const g=(a,b)=>{const q=f(u+a,v+nudge+b),r=f(u-a,v+nudge-b);return [q[0]-r[0],q[1]-r[1],q[2]-r[2]]},a=nudge?g(e,0):d(e,0),b=nudge?g(0,e):d(0,e);n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];if(hypot(...n)>1e-9)break}
      if(flip)n=n.map(x=>-x);base.push(this.corner(p,n,uv?uv(u,v):[u*wide*k+shift[0],v*tall*k+shift[1]],color?.(u,v),sway?.(u,v)));
    }
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=base[j*(nu+1)+i],b=base[j*(nu+1)+i+1],c=base[(j+1)*(nu+1)+i+1],d=base[(j+1)*(nu+1)+i];if(flip){this.tri(a,c,b);this.tri(a,d,c)}else{this.tri(a,b,c);this.tri(a,c,d)}}
    return this;
  }
  // Points of a profile [radius, height] from the foot outside to the top. It stays smooth unless it turns by more than the crease.
  lathe(profile,seg=16,{crease=40,color,warp}={}){
    const k=often[this.look.of],n=profile.length,dir=[];for(let i=0;i<n-1;i++){const x=profile[i+1][0]-profile[i][0],y=profile[i+1][1]-profile[i][1],l=hypot(x,y)||1;dir.push([y/l,-x/l])}
    let far=0;const wide=TAU*max(...profile.map(p=>p[0])),shift=h3(this.P.length,7,1);
    for(let i=0;i<n-1;i++){
      const at=j=>{const a=dir[i],b=dir[j];if(!b||a[0]*b[0]+a[1]*b[1]<cos(crease*PI/180))return a;const x=a[0]+b[0],y=a[1]+b[1],l=hypot(x,y)||1;return [x/l,y/l]},lo=at(i-1),hi=at(i+1),long=hypot(profile[i+1][0]-profile[i][0],profile[i+1][1]-profile[i][1]),rows=[];
      for(const [p,m,s] of [[profile[i],lo,far],[profile[i+1],hi,far+long]]){const row=[];for(let j=0;j<=seg;j++){const a=j/seg*TAU,q=warp?warp(p[0],p[1],a):[p[0]*sin(a),p[1],p[0]*cos(a)];row.push(this.corner(q,[m[0]*sin(a),m[1],m[0]*cos(a)],[j/seg*max(1,Math.round(wide*k)),s*k+shift],color?.(p[1],a,i)))}rows.push(row)}
      for(let j=0;j<seg;j++){const [a,b]=rows;if(profile[i][0]>1e-5)this.tri(a[j],a[j+1],b[j+1]);if(profile[i+1][0]>1e-5)this.tri(a[j],b[j+1],b[j])}
      far+=long;
    }
    return this;
  }
  tube(path,r,seg=8,{caps=true,flat=1,closed=false,color,grain}={}){
    const k=often[this.look.of],pts=path.map(p=>new T.Vector3(...p)),n=pts.length,rad=typeof r==="function"?r:()=>r,t=pts.map((p,i)=>(closed?pts[(i+1)%n].clone().sub(pts[(i-1+n)%n]):pts[min(n-1,i+1)].clone().sub(pts[max(0,i-1)])).normalize());
    let a=new T.Vector3(abs(t[0].y)>.9?1:0,abs(t[0].y)>.9?0:1,0);a.sub(t[0].clone().multiplyScalar(a.dot(t[0]))).normalize();const rows=[];let far=0;
    const m=closed?n+1:n;for(let q=0;q<m;q++){
      const i=q%n;if(q){a.sub(t[i].clone().multiplyScalar(a.dot(t[i]))).normalize();far+=pts[i].distanceTo(pts[(q-1)%n])}const b=t[i].clone().cross(a),w=rad(q/(m-1)),row=[];
      for(let j=0;j<=seg;j++){const g=j/seg*TAU,d=a.clone().multiplyScalar(cos(g)).addScaledVector(b,sin(g)*flat),o=a.clone().multiplyScalar(cos(g)*flat).addScaledVector(b,sin(g)).normalize();row.push(this.corner(pts[i].clone().addScaledVector(d,w).toArray(),o.toArray(),grain?[.025+j/seg*.15,far*k]:[j/seg*max(1,Math.round(TAU*w*k)),far*k],color?.(q/(m-1),g)))}rows.push(row);
    }
    for(let i=0;i<m-1;i++)for(let j=0;j<seg;j++){this.tri(rows[i][j],rows[i][j+1],rows[i+1][j+1]);this.tri(rows[i][j],rows[i+1][j+1],rows[i+1][j])}
    if(caps&&!closed)for(const e of [0,n-1]){const s=e?1:-1,c=this.corner(pts[e].toArray(),t[e].clone().multiplyScalar(s).toArray(),[0,0]),ring=rows[e].map(i=>this.again(i,t[e].clone().multiplyScalar(s)));for(let j=0;j<seg;j++)if(e)this.tri(c,ring[j],ring[j+1]);else this.tri(c,ring[j+1],ring[j])}
    return this;
  }
  again(i,n){const w=n.applyMatrix3(new T.Matrix3().getNormalMatrix(this.at)).normalize();for(const [l,s] of [[this.P,3],[this.U,2],[this.C,3],[this.W,1],[this.L,1],[this.F,1]])for(let k=0;k<s;k++)l.push(l[i*s+k]);this.N.push(w.x,w.y,w.z);return this.P.length/3-1}
  // A box whose edges are rounded off, because nothing real has a sharp one.
  box([x,y,z],[w,h,d],r=.008,{turn=[0,0,0],grain=-1,steps=1}={}){
    const half=[w/2,h/2,d/2];r=min(r,...half.map(v=>v*.98));const k=often[this.look.of],s=[h3(this.P.length,2,9),h3(this.P.length,5,3)];
    return this.put([x,y,z],turn,1,()=>{for(let a=0;a<3;a++)for(const e of [-1,1]){
      const b=(a+1)%3,c=(a+2)%3,line=q=>{const H=half[q],out=[];for(let i=0;i<=steps;i++)out.push(-H+r*(i/steps));for(let i=0;i<=steps;i++)out.push(H-r+r*(i/steps));return out},B=line(b),C=line(c),rows=C.map(v=>B.map(u=>{
        const p=[0,0,0];p[a]=e*half[a];p[b]=u;p[c]=v;const q=p.map((o,i)=>clamp(o,-half[i]+r,half[i]-r)),n=p.map((o,i)=>o-q[i]),l=hypot(...n)||1,o=q.map((c,i)=>c+n[i]/l*r);
        // The grain of wood runs the long way, one board to a slat.
        let t=[u*k+s[0],v*k+s[1]];if(grain>=0){const long=grain===b?u:grain===c?v:0,across=grain===b?v:u,size=grain===b?half[c]:half[b];t=[long*k+s[0],(floor(s[1]*5)+.12+.76*(across/size*.5+.5)*min(1,size*2/.2)+.1)/5]}
        return this.corner(o,n.map(v=>v/l),this.look.of==="wood"&&grain>=0?[t[1],t[0]]:t)}));
      for(let j=0;j<C.length-1;j++)for(let i=0;i<B.length-1;i++){const [p,q,m,o]=[rows[j][i],rows[j][i+1],rows[j+1][i+1],rows[j+1][i]];if(e>0){this.tri(p,q,m);this.tri(p,m,o)}else{this.tri(p,m,q);this.tri(p,o,m)}}
    }});
  }
  ball([x,y,z],a,b=a,c=a,nu=16,nv=10,more={}){return this.grid(nu,nv,(u,v)=>{const s=sin(v*PI);return [x+a*s*sin(u*TAU),y-b*cos(v*PI),z+c*s*cos(u*TAU)]},{wide:TAU*a,tall:PI*b,...more})}
  // A flat shape with a thickness, cut out with rounded edges.
  plate(points,thick,bevel=.004,curve=6){
    const s=new T.Shape(points.map(p=>new T.Vector2(...p))),g=new T.ExtrudeGeometry(s,{depth:max(.0005,thick-bevel*2),bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,bevelOffset:-bevel,curveSegments:curve});g.translate(0,0,-thick/2+bevel);return this.three(g);
  }
  three(g){const k=often[this.look.of],{position:p,normal:n,uv:u}=g.attributes,base=[];for(let i=0;i<p.count;i++)base.push(this.corner([p.getX(i),p.getY(i),p.getZ(i)],[n.getX(i),n.getY(i),n.getZ(i)],[(u?.getX(i)??0)*k,(u?.getY(i)??0)*k]));const o=g.index?.array??Array.from({length:p.count},(_,i)=>i);for(let i=0;i<o.length;i++)this.I.push(base[o[i]]);return this}
  // A blade or a ribbon: a strip that narrows along a path, bent about its own middle.
  strip(path,width,{side=[1,0,0],fold=0,color,sway,uv,flip=false}={}){const n=path.length-1;return this.grid(2,n,(u,v)=>{const f=clamp(v)*n,i=min(n-1,floor(f)),t=f-i,p=[0,1,2].map(k=>mix(path[i][k],path[i+1][k],t)),w=width(clamp(v))*(u-.5),e=[v-clamp(v),u];return [p[0]+side[0]*w,p[1]+side[1]*w-fold*abs(w)*2+e[0]*(path[n][1]-path[n-1][1])*n,p[2]+side[2]*w]},{color,sway,uv,flip})}
}
export { mix,clamp,smooth,TAU };
