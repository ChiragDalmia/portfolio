import { clamp,mix } from "../../../city/spatial";

// Bones in the order tools/art/people.mjs writes them. Every one is straight in the shared rest pose, so a turn of nothing is that pose, x is to the left and z ahead.
export const PELVIS=0,SPINE=1,WAIST=2,CHEST=3,NECK=4,HEAD=5,CLAV=[6,10],ARM=[7,11],FORE=[8,12],HAND=[9,13],THIGH=[14,18],CALF=[15,19],FOOT=[16,20],TOE=[17,21],FINGER=[22,37],EYE=[52,53],LIDT=[54,55],LIDB=[56,57],JAW=58,CORNER=[59,60],BROW=[61,62],LIP=63,count=64,moved=52;
export const parents=[-1,0,1,2,3,4,3,6,7,8,3,10,11,12,0,14,15,16,0,18,19,20,...[9,13].flatMap(h=>Array.from({length:15},(_,i)=>i%3?-2:h)),5,5,52,53,52,53,5,5,5,5,5,5].map((p,i)=>p===-2?i-1:p);
type Head={name:string;n:number;fps:number;loop:boolean;dist:number;still:number[]};
export type Move=Head&{time:number;keys:Float32Array;at:Int32Array;roots:Float32Array;down:Uint8Array};
const {hypot,sqrt,sin,cos,abs,min,max,exp,PI}=Math;

export function readMoves(data:ArrayBuffer):Move[]{
  const cut=new DataView(data).getUint32(0,true)+4,heads:Head[]=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,cut-4))),body=new Uint8Array(data,cut);
  const steps=heads.reduce((s,h)=>s+3*h.n+3*(h.still.length+(moved-h.still.length)*h.n),0);let i=0,mark=steps*2;
  const run=(n:number,out:Float32Array,from:number,by:number,scale:number)=>{for(let k=0,last=0;k<n;k++,i++){const v=body[i]|body[steps+i]<<8;last+=v>>>1^-(v&1);out[from+k*by]=last/scale}};
  return heads.map(h=>{
    const roots=new Float32Array(h.n*3),at=new Int32Array(moved),keys=new Float32Array(4*(h.still.length+(moved-h.still.length)*h.n));
    for(let k=0;k<3;k++)run(h.n,roots,k,3,8192);
    for(let b=0,o=0;b<moved;b++){
      const n=h.still.includes(b)?1:h.n;at[b]=n>1?o:-1-o;for(let k=0;k<3;k++)run(n,keys,o+k,4,4096);
      for(let f=0;f<n;f++){const j=o+f*4;keys[j+3]=sqrt(max(0,1-keys[j]**2-keys[j+1]**2-keys[j+2]**2));
        // Neighbouring keys sit on the same side, so a blend between them never goes the long way round.
        if(f&&keys[j]*keys[j-4]+keys[j+1]*keys[j-3]+keys[j+2]*keys[j-2]+keys[j+3]*keys[j-1]<0)for(let k=0;k<4;k++)keys[j+k]*=-1}
      o+=n*4;
    }
    const down=body.slice(mark,mark+h.n);mark+=h.n;return {...h,time:h.n/h.fps,keys,at,roots,down};
  });
}
const Q=new Float32Array(4),R=new Float32Array(4);
// One body at one moment: how each bone is turned against its parent, and where the hips are, in hip heights.
export class Pose {
  q=new Float32Array(count*4);x=0;y=1;z=0;left=0;right=0;total=0;
  // World turns and places, once they have been worked out, with the feet of the body at nothing.
  w=new Float32Array(count*4);p=new Float32Array(count*3);
  constructor(){for(let i=0;i<count;i++)this.q[i*4+3]=1}
  start(){this.q.fill(0);this.x=this.y=this.z=this.left=this.right=this.total=0}
  // Lay a share of a clip over what is there. `t` counts whole times through it.
  add(m:Move,t:number,share:number,mask?:Float32Array){
    if(share<=0)return;const {n,keys,at,roots}=m,f=m.loop?(t-Math.floor(t))*n:clamp(t)*(n-1),i=min(n-1,Math.floor(f)),j=m.loop?(i+1)%n:min(n-1,i+1),k=f-i,q=this.q;
    for(let b=0;b<moved;b++){
      const s=mask?share*mask[b]:share;if(s<=0)continue;const o=b*4,c=at[b];let x,y,z,w;
      if(c<0){const a=-1-c;x=keys[a];y=keys[a+1];z=keys[a+2];w=keys[a+3]}
      else{const a=c+i*4,d=c+j*4,side=j<i&&keys[a]*keys[d]+keys[a+1]*keys[d+1]+keys[a+2]*keys[d+2]+keys[a+3]*keys[d+3]<0?-k:k,l=1-k;x=keys[a]*l+keys[d]*side;y=keys[a+1]*l+keys[d+1]*side;z=keys[a+2]*l+keys[d+2]*side;w=keys[a+3]*l+keys[d+3]*side}
      const e=q[o]*x+q[o+1]*y+q[o+2]*z+q[o+3]*w<0?-s:s;q[o]+=x*e;q[o+1]+=y*e;q[o+2]+=z*e;q[o+3]+=w*e;
    }
    if(mask)return;
    this.x+=mix(roots[i*3],roots[j*3],k)*share;this.y+=mix(roots[i*3+1],roots[j*3+1],k)*share;this.z+=mix(roots[i*3+2],roots[j*3+2],k)*share;
    const d=m.down[Math.round(f)%n];if(d&1)this.left+=share;if(d&2)this.right+=share;this.total+=share;
  }
  // Every turn back to full length after a mix.
  even(){
    const q=this.q;for(let o=0;o<count*4;o+=4){const l=hypot(q[o],q[o+1],q[o+2],q[o+3]);if(l<1e-6){q[o]=q[o+1]=q[o+2]=0;q[o+3]=1}else{q[o]/=l;q[o+1]/=l;q[o+2]/=l;q[o+3]/=l}}
    if(this.total>0){this.x/=this.total;this.y/=this.total;this.z/=this.total;this.left/=this.total;this.right/=this.total;this.total=1}else this.y=this.total=1;
  }
  copy(o:Pose){this.q.set(o.q);this.x=o.x;this.y=o.y;this.z=o.z;this.left=o.left;this.right=o.right;this.total=1}
  // Part of the way to another pose, everywhere or only where the mask says.
  toward(o:Pose,share:number,mask?:Float32Array){
    if(share<=0)return;const q=this.q,r=o.q;
    for(let b=0;b<count;b++){const s=mask?share*mask[b]:share;if(s<=0)continue;const i=b*4,e=q[i]*r[i]+q[i+1]*r[i+1]+q[i+2]*r[i+2]+q[i+3]*r[i+3]<0?-s:s,l=1-s;const x=q[i]*l+r[i]*e,y=q[i+1]*l+r[i+1]*e,z=q[i+2]*l+r[i+2]*e,w=q[i+3]*l+r[i+3]*e,d=hypot(x,y,z,w)||1;q[i]=x/d;q[i+1]=y/d;q[i+2]=z/d;q[i+3]=w/d}
    if(mask)return;this.x=mix(this.x,o.x,share);this.y=mix(this.y,o.y,share);this.z=mix(this.z,o.z,share);this.left=mix(this.left,o.left,share);this.right=mix(this.right,o.right,share);
  }
  // Turn a bone a little more, pitch then yaw then roll, in the frame of its parent.
  bend(b:number,x:number,y=0,z=0){euler(x,y,z);const q=this.q,o=b*4;times(q,o,Q,0,q,o)}
  set(b:number,x:number,y=0,z=0){euler(x,y,z);this.q.set(Q,b*4)}
  // Part of the way from how a joint stands to how it should.
  ease(b:number,x:number,y:number,z:number,k:number){euler(x,y,z);const q=this.q,o=b*4,s=(q[o]*Q[0]+q[o+1]*Q[1]+q[o+2]*Q[2]+q[o+3]*Q[3]<0?-1:1)*k;let l=0;for(let i=0;i<4;i++){q[o+i]+=Q[i]*s-q[o+i]*k;l+=q[o+i]**2}l=1/Math.sqrt(l||1);for(let i=0;i<4;i++)q[o+i]*=l}
  // Fingers from open to a fist.
  grip(side:number,k:number){for(let i=0;i<15;i++){const a=(i<3?(i?.35:.1):i%3?1.35:1.05)*k,s=side?-1:1;this.set(FINGER[side]+i,i<3?a*.5:0,i<3?-s*a*.6:0,i<3?-s*a*.4:-s*a)}}
  // Work every bone out from the hips up.
  solve(joints:Float32Array,hip:number){
    const {q,w,p}=this;w.set(q.subarray(0,4));p[0]=this.x*hip;p[1]=this.y*hip;p[2]=this.z*hip;for(let b=1;b<count;b++)this.link(b,joints);
  }
  link(b:number,joints:Float32Array){
    const {q,w,p}=this,a=parents[b],o=b*3,c=a*3;times(w,a*4,q,b*4,w,b*4);spin(w,a*4,joints[o]-joints[c],joints[o+1]-joints[c+1],joints[o+2]-joints[c+2]);p[o]=p[c]+V[0];p[o+1]=p[c+1]+V[1];p[o+2]=p[c+2]+V[2];
  }
  // The other way about: from turns in the world to turns between bones.
  // A turn that is not quite a turn would grow a little every frame until the body burst, so each is made whole first.
  unfold(){const {q,w}=this;for(let i=0;i<count*4;i+=4){const l=hypot(w[i],w[i+1],w[i+2],w[i+3])||1;w[i]/=l;w[i+1]/=l;w[i+2]/=l;w[i+3]/=l}for(let b=1;b<count;b++){const a=parents[b]*4;R[0]=-w[a];R[1]=-w[a+1];R[2]=-w[a+2];R[3]=w[a+3];times(R,0,w,b*4,q,b*4)}q.set(w.subarray(0,4))}
  // Bend a leg or an arm so its end lands on a point, keeping the way its middle joint already points unless told otherwise.
  reach(a:number,b:number,c:number,x:number,y:number,z:number,pole?:readonly number[]){
    const {w,p}=this,A=a*3,B=b*3,C=c*3,ax=p[A],ay=p[A+1],az=p[A+2],u=hypot(p[B]-ax,p[B+1]-ay,p[B+2]-az),v=hypot(p[C]-p[B],p[C+1]-p[B+1],p[C+2]-p[B+2]);
    let dx=x-ax,dy=y-ay,dz=z-az;const d=hypot(dx,dy,dz)||1e-6,l=clamp(d,abs(u-v)+.01,(u+v)*.9985);dx/=d;dy/=d;dz/=d;
    let kx=pole?pole[0]:p[B]-ax,ky=pole?pole[1]:p[B+1]-ay,kz=pole?pole[2]:p[B+2]-az;
    const on=kx*dx+ky*dy+kz*dz;kx-=dx*on;ky-=dy*on;kz-=dz*on;const k=hypot(kx,ky,kz);if(k<1e-5){kx=0;ky=0;kz=1}else{kx/=k;ky/=k;kz/=k}
    const t=clamp((u*u+l*l-v*v)/(2*u*l),-1,1),s=sqrt(1-t*t),bx=ax+(dx*t+kx*s)*u,by=ay+(dy*t+ky*s)*u,bz=az+(dz*t+kz*s)*u,ex=ax+dx*l,ey=ay+dy*l,ez=az+dz*l;
    between(p[B]-ax,p[B+1]-ay,p[B+2]-az,bx-ax,by-ay,bz-az);const cx=p[C]-p[B],cy=p[C+1]-p[B+1],cz=p[C+2]-p[B+2];times(Q,0,w,a*4,w,a*4);times(Q,0,w,b*4,w,b*4);spin(Q,0,cx,cy,cz);
    between(V[0],V[1],V[2],ex-bx,ey-by,ez-bz);times(Q,0,w,b*4,w,b*4);p[B]=bx;p[B+1]=by;p[B+2]=bz;p[C]=ex;p[C+1]=ey;p[C+2]=ez;
  }
  // What hangs from a bone follows it after a reach has moved it. Its own turn in the world stays unless `loose`.
  trail(b:number,joints:Float32Array){for(let i=b;i<count;i++)if(i!==b&&under(i,b))this.link(i,joints)}
}
const family=Array.from({length:count},(_,i)=>{const s=new Set<number>();for(let a=parents[i];a>=0;a=parents[a])s.add(a);return s}),under=(i:number,b:number)=>family[i].has(b);
export const V=new Float32Array(3);
function euler(x:number,y:number,z:number){const a=sin(x/2),b=cos(x/2),c=sin(y/2),d=cos(y/2),e=sin(z/2),f=cos(z/2);Q[0]=a*d*f+b*c*e;Q[1]=b*c*f-a*d*e;Q[2]=b*d*e-a*c*f;Q[3]=b*d*f+a*c*e}
export function times(a:Float32Array,i:number,b:Float32Array,j:number,out:Float32Array,k:number){
  const ax=a[i],ay=a[i+1],az=a[i+2],aw=a[i+3],bx=b[j],by=b[j+1],bz=b[j+2],bw=b[j+3];
  out[k]=aw*bx+ax*bw+ay*bz-az*by;out[k+1]=aw*by-ax*bz+ay*bw+az*bx;out[k+2]=aw*bz+ax*by-ay*bx+az*bw;out[k+3]=aw*bw-ax*bx-ay*by-az*bz;
}
export function spin(q:Float32Array,i:number,x:number,y:number,z:number){
  const a=q[i],b=q[i+1],c=q[i+2],w=q[i+3],tx=2*(b*z-c*y),ty=2*(c*x-a*z),tz=2*(a*y-b*x);V[0]=x+w*tx+b*tz-c*ty;V[1]=y+w*ty+c*tx-a*tz;V[2]=z+w*tz+a*ty-b*tx;
}
// The shortest turn from one direction to another, left in Q.
function between(ax:number,ay:number,az:number,bx:number,by:number,bz:number){
  const l=hypot(ax,ay,az)*hypot(bx,by,bz)||1,w=1+(ax*bx+ay*by+az*bz)/l;if(w<1e-5){Q[0]=1;Q[1]=Q[2]=Q[3]=0;return}
  Q[0]=(ay*bz-az*by)/l;Q[1]=(az*bx-ax*bz)/l;Q[2]=(ax*by-ay*bx)/l;Q[3]=w;const n=hypot(Q[0],Q[1],Q[2],w);for(let i=0;i<4;i++)Q[i]/=n;
}
export const aim=(ax:number,ay:number,az:number,bx:number,by:number,bz:number,out:Float32Array,at:number)=>{between(ax,ay,az,bx,by,bz);times(Q,0,out,at,out,at)};
// Only the arms, neck and back, for whatever the hands do while the legs walk on.
const only=(f:(b:number)=>number)=>Float32Array.from({length:count},(_,b)=>f(b));
export const upper=only(b=>b>=CHEST&&b<14||b>=22?1:b===WAIST?.6:b===SPINE?.25:0),arms=only(b=>b>=6&&b<14||b>=22&&b<52?1:0),right=only(b=>b>=10&&b<14||b>=37&&b<52?1:0);
// Walking, jogging and running share one clock, so any two of them can be mixed and both feet still land together.
export type Gait={at:[speed:number,move:string][]};
export const gaits:Record<string,Gait>={m:{at:[[1.35,"walk"],[1.9,"stride"],[2.7,"jog"],[3.9,"run"],[7,"sprint"]]},f:{at:[[1.3,"fwalk"],[1.8,"fstride"],[2.7,"fjog"],[3.9,"frun"],[7,"sprint"]]}};
// Which two clips a speed lies between, and how far one whole cycle of the mix carries a body this tall.
export function gait(moves:Map<string,Move>,kind:string,v:number,hip:number):[Move,Move,number,number]|undefined{
  let l=gaits[kind].at;if(!l.every(([,m])=>moves.has(m)))l=gaits.m.at;let i=0;while(i<l.length-2&&v>l[i+1][0])i++;
  const a=moves.get(l[i][1]),b=moves.get(l[i+1][1]);if(!a||!b)return;const k=clamp((v-l[i][0])/(l[i+1][0]-l[i][0]));return [a,b,k,mix(a.dist,b.dist,k)*hip];
}
// A value that swings after what it follows, like weight does.
export class Spring {
  x=0;v=0;step(to:number,stiff:number,damp:number,dt:number){for(let n=Math.ceil(dt/.017),h=dt/n;n--;){this.v+=((to-this.x)*stiff-this.v*damp)*h;this.x+=this.v*h}return this.x}
}
// Where one foot is on the ground, and when it lets go.
type Sole={held:boolean;x:number;z:number;yaw:number;ox:number;oz:number;turn:number;up:number;step:number};
const wrapped=(a:number)=>a-2*PI*Math.round(a/(2*PI));
export class Feet {
  soles:Sole[]=[0,1].map(()=>({held:false,x:0,z:0,yaw:0,ox:0,oz:0,turn:0,up:0,step:0}));drop=0;fresh=true;
  // A foot that is down stays where it landed. One that is up catches up with the body. Standing still, a foot that has been left behind takes a step.
  plant(p:Pose,joints:Float32Array,o:{x:number;y:number;z:number;yaw:number;size:number;go:number;dt:number;floor(x:number,z:number):number;firm:number}){
    const {x,y,z,yaw,size,go,dt,firm}=o,s=sin(yaw),c=cos(yaw),still=go<.25,ease=1-exp(-dt*(still?9:13)),want=[0,0];
    for(const i of [0,1]){
      const f=this.soles[i],F=FOOT[i]*3,lx=p.p[F]*size,lz=p.p[F+2]*size,wx=x+lx*c+lz*s,wz=z-lx*s+lz*c,down=(i?p.right:p.left)>.5&&firm>.5;
      if(this.fresh){f.held=down;f.x=wx;f.z=wz;f.yaw=yaw;f.ox=f.oz=f.turn=f.step=0}
      if(f.step>0){f.step=max(0,f.step-dt/.3);const k=1-exp(-dt*16);f.ox-=f.ox*k;f.oz-=f.oz*k;f.turn-=f.turn*k;if(!f.step){f.held=true;f.x=wx+f.ox;f.z=wz+f.oz;f.yaw=yaw+f.turn}}
      else if(down){
        if(!f.held){f.held=true;f.x=wx+f.ox;f.z=wz+f.oz;f.yaw=yaw+f.turn}
        f.ox=f.x-wx;f.oz=f.z-wz;f.turn=wrapped(f.yaw-yaw);const far=hypot(f.ox,f.oz);
        if(still){if((far>.13||abs(f.turn)>.5)&&!this.soles[1-i].step){f.step=1;f.held=false}}
        // Dragged further than a leg can explain, it slips along rather than stretching.
        if(far>.34||abs(f.turn)>1){const k=min(.34/(far||1),1);f.ox*=k;f.oz*=k;f.turn=clamp(f.turn,-1,1);f.x=wx+f.ox;f.z=wz+f.oz;f.yaw=yaw+f.turn}
      }else{f.held=false;f.ox-=f.ox*ease;f.oz-=f.oz*ease;f.turn-=f.turn*ease}
      const ground=o.floor(wx+f.ox,wz+f.oz)-y,tall=clamp(ground,-.45,.45);f.up+=(tall-f.up)*(this.fresh?1:1-exp(-dt*22));want[i]=f.up;
    }
    this.drop+=(min(want[0],want[1],0)-this.drop)*(this.fresh?1:1-exp(-dt*14));this.fresh=false;
    return this;
  }
  // The hips move by some amount and the feet stay where they are.
  apply(p:Pose,joints:Float32Array,yaw:number,size:number,firm:number,mx=0,my=0,mz=0){
    const s=sin(yaw),c=cos(yaw);my+=this.drop*firm/size;for(let i=0;i<count*3;i+=3){p.p[i]+=mx;p.p[i+1]+=my;p.p[i+2]+=mz}
    for(const i of [0,1]){
      const f=this.soles[i],F=FOOT[i],o=F*3,ox=(f.ox*c-f.oz*s)/size*firm,oz=(f.ox*s+f.oz*c)/size*firm,lift=f.step>0?.09*sin(PI*f.step):0;
      p.reach(THIGH[i],CALF[i],F,p.p[o]-mx+ox,p.p[o+1]-my+(f.up+lift)*firm/size,p.p[o+2]-mz+oz);
      if(f.turn*firm){euler(0,f.turn*firm,0);times(Q,0,p.w,F*4,p.w,F*4);times(Q,0,p.w,TOE[i]*4,p.w,TOE[i]*4)}
      spin(p.w,F*4,joints[TOE[i]*3]-joints[o],joints[TOE[i]*3+1]-joints[o+1],joints[TOE[i]*3+2]-joints[o+2]);for(let k=0;k<3;k++)p.p[TOE[i]*3+k]=p.p[o+k]+V[k];
    }
  }
}
// A turn whose left and up are given.
export function frame(x:number[],y:number[],out:Float32Array){
  const l=Math.hypot(...y)||1;const uy=y.map(v=>v/l),d=x[0]*uy[0]+x[1]*uy[1]+x[2]*uy[2];let ux=x.map((v,i)=>v-uy[i]*d);const m=Math.hypot(...ux)||1;ux=ux.map(v=>v/m);
  const [a,b,c]=ux,[e,f,g]=uy,h=b*g-c*f,i=c*e-a*g,j=a*f-b*e,t=a+f+j;
  if(t>0){const s=.5/Math.sqrt(t+1);out[3]=.25/s;out[0]=(g-i)*s;out[1]=(h-c)*s;out[2]=(b-e)*s}
  else if(a>f&&a>j){const s=2*Math.sqrt(1+a-f-j);out[3]=(g-i)/s;out[0]=.25*s;out[1]=(e+b)/s;out[2]=(h+c)/s}
  else if(f>j){const s=2*Math.sqrt(1+f-a-j);out[3]=(h-c)/s;out[0]=(e+b)/s;out[1]=.25*s;out[2]=(i+g)/s}
  else{const s=2*Math.sqrt(1+j-a-f);out[3]=(b-e)/s;out[0]=(h+c)/s;out[1]=(i+g)/s;out[2]=.25*s}
}
