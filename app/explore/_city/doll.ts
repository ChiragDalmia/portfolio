import { ARM,CALF,CHEST,FOOT,FORE,HAND,HEAD,NECK,PELVIS,THIGH,TOE,aim,frame,type Pose } from "./motion";

// A body nobody is holding up: fifteen weights and the bones between them, which fall, slide and fold where a joint folds.
const bones=[PELVIS,CHEST,HEAD,ARM[0],FORE[0],HAND[0],ARM[1],FORE[1],HAND[1],THIGH[0],CALF[0],FOOT[0],THIGH[1],CALF[1],FOOT[1]];
const heavy=[14,16,6,3,2,1,3,2,1,7,4,2,7,4,2],thick=[.13,.14,.1,.08,.05,.04,.08,.05,.04,.1,.07,.05,.1,.07,.05];
// Bones that never change length, then the ones that only keep two parts from folding through each other.
const links=[[0,1],[1,2],[1,3],[1,6],[3,6],[3,4],[4,5],[6,7],[7,8],[0,9],[0,12],[9,12],[9,10],[10,11],[12,13],[13,14],[1,9],[1,12],[0,3],[0,6],[2,3],[2,6]],apart:[number,number,number][]=[[2,0,.9],[5,3,.35],[8,6,.35],[11,9,.45],[14,12,.45],[10,13,.12],[4,1,.6],[7,1,.6],[10,1,.55],[13,1,.55]];
export class Doll {
  at=new Float32Array(45);was=new Float32Array(45);long:number[];least:number[];rest=0;age=0;
  // It starts exactly as the body stood, moving as the body moved.
  constructor(p:Pose,x:number,y:number,z:number,yaw:number,size:number,vx:number,vy:number,vz:number,spin:number,seed:number){
    const s=Math.sin(yaw),c=Math.cos(yaw),{at,was}=this,v=Math.hypot(vx,vz),ux=v>.5?vx/v:s,uz=v>.5?vz/v:c;
    bones.forEach((b,i)=>{const lx=p.p[b*3]*size,ly=p.p[b*3+1]*size,lz=p.p[b*3+2]*size;at[i*3]=x+lx*c+lz*s;at[i*3+1]=y+ly;at[i*3+2]=z-lx*s+lz*c;
      // The head leads the way it was thrown, so a blow in the face lays a body on its back.
      const h=1/60,up=ly-.9,on=(lx*c+lz*s)*ux+(lz*c-lx*s)*uz,wild=Math.sin(seed*7+i*2.4)*(i<3?.35:.35+Math.min(1.5,v*.13));was[i*3]=at[i*3]-(vx+(ux*up*spin)+wild*c)*h;was[i*3+1]=at[i*3+1]-(vy-on*spin*.5)*h;was[i*3+2]=at[i*3+2]-(vz+(uz*up*spin)-wild*s)*h});
    const d=(a:number,b:number)=>Math.hypot(at[a*3]-at[b*3],at[a*3+1]-at[b*3+1],at[a*3+2]-at[b*3+2]);this.long=links.map(([a,b])=>d(a,b));
    this.least=apart.map(([a,b,k])=>k*(d(a,b)>.2?Math.min(d(a,b),k*1.05/k):.3));
  }
  step(dt:number,floor:(x:number,z:number,y:number)=>number,hold?:{x:number;y:number;z:number},sea=false,wall?:(x:number,z:number,r:number,y:number)=>{nx:number;nz:number;depth:number}|undefined){
    // On a long way down it may tumble about, but never stays behind.
    if(hold){const d=this.at[1]-hold.y,o=d>1.7?1.7-d:d<-1.2?-1.2-d:0;if(o)for(let i=1;i<45;i+=3){this.at[i]+=o;this.was[i]+=o}}
    const {at,was}=this,n=Math.max(1,Math.min(4,Math.round(dt*120))),h=dt/n,damp=1-.35*h;this.age+=dt;
    for(let k=n;k--;){
      let moved=0;
      for(let i=0;i<15;i++){const o=i*3;for(let j=0;j<3;j++){// Water holds back whatever is in it and lifts it, the chest most.
        const deep=sea?Math.min(1,Math.max(0,.26-at[o+1])/.3):0,v=(at[o+j]-was[o+j])*damp*(1-deep*(j===1?8:3.2)*h);was[o+j]=at[o+j];at[o+j]+=v-(j===1?(24-deep*(i<3?62:i<9?42:33))*h*h:0);moved+=Math.abs(v)}}
      this.rest=moved/45/h<.05?this.rest+h:0;
      // The game decides where somebody ends up. The body is drawn along with it.
      if(hold){const g=1-Math.exp(-h*14),ox=(hold.x-at[0])*g,oz=(hold.z-at[2])*g;for(let i=0;i<15;i++){at[i*3]+=ox;at[i*3+2]+=oz;was[i*3]+=ox*.9;was[i*3+2]+=oz*.9}}
      for(let r=6;r--;){
        // A wall is as hard as the ground: whatever got into it comes out, and stops there.
        if(wall&&r%3===0)for(let i=0;i<15;i++){const o=i*3,hit=wall(at[o],at[o+2],thick[i]+.14,at[o+1]);if(!hit)continue;const {nx,nz}=hit,out=Math.min(hit.depth,.35),into=Math.min(0,(at[o]-was[o])*nx+(at[o+2]-was[o+2])*nz);at[o]+=nx*out;at[o+2]+=nz*out;was[o]+=nx*(out+into*1.35);was[o+2]+=nz*(out+into*1.35)}
        links.forEach(([a,b],i)=>this.pull(a,b,this.long[i],1));apart.forEach(([a,b],i)=>{const x=a*3,y=b*3;if(Math.hypot(at[x]-at[y],at[x+1]-at[y+1],at[x+2]-at[y+2])<this.least[i])this.pull(a,b,this.least[i],.5)});
        for(let i=0;i<15;i++){const o=i*3,f=floor(at[o],at[o+2],at[o+1])+thick[i];if(at[o+1]<f){at[o+1]=f;const slip=.86;was[o]=at[o]-(at[o]-was[o])*slip;was[o+2]=at[o+2]-(at[o+2]-was[o+2])*slip;if(was[o+1]<f)was[o+1]=f+(f-was[o+1])*.12}}
      }
    }
  }
  private pull(a:number,b:number,want:number,stiff:number){
    const {at}=this,x=a*3,y=b*3,dx=at[y]-at[x],dy=at[y+1]-at[x+1],dz=at[y+2]-at[x+2],d=Math.hypot(dx,dy,dz)||1e-6,wa=1/heavy[a],wb=1/heavy[b],k=(d-want)/d*stiff/(wa+wb);
    at[x]+=dx*k*wa;at[x+1]+=dy*k*wa;at[x+2]+=dz*k*wa;at[y]-=dx*k*wb;at[y+1]-=dy*k*wb;at[y+2]-=dz*k*wb;
  }
  get yaw(){const {at}=this;return Math.atan2(at[3]-at[0],at[5]-at[2])}
  // Whether it lies on its back.
  get back(){const {at}=this,u=sub(at,1,0),r=sub(at,3,6);return u[2]*r[0]-u[0]*r[2]>0}
  // The bones follow the weights. Everything between keeps the bend it had.
  dress(p:Pose,joints:Float32Array,x:number,y:number,z:number,yaw:number,size:number){
    const at=L,{w,p:to}=p,s=Math.sin(yaw),c=Math.cos(yaw);for(let i=0;i<45;i+=3){const dx=(this.at[i]-x)/size,dz=(this.at[i+2]-z)/size;at[i]=dx*c-dz*s;at[i+1]=(this.at[i+1]-y)/size;at[i+2]=dx*s+dz*c}
    const u=sub(at,9,12);frame(u,sub(at,1,0),Q);w.set(Q,0);for(let i=0;i<3;i++)to[i]=at[i];p.x=at[0]/joints[1];p.y=at[1]/joints[1];p.z=at[2]/joints[1];
    for(let b=1;b<64;b++)p.link(b,joints);
    // Shoulders and hips turn on their own, so the back between them twists.
    frame(sub(at,3,6),sub(at,1,0),Q);w.set(Q,CHEST*4);for(let b=NECK;b<64;b++)if(b<THIGH[0]||b>TOE[1])p.link(b,joints);
    const way=(b:number,to:number,i:number,j:number,from:number,end:number)=>{const g=sub(at,j,i);const o=b*4,rx=p.p[to*3]-p.p[b*3],ry=p.p[to*3+1]-p.p[b*3+1],rz=p.p[to*3+2]-p.p[b*3+2];aim(rx,ry,rz,g[0],g[1],g[2],w,o);for(let c=from;c<=end;c++)p.link(c,joints)};
    way(NECK,HEAD,1,2,HEAD,HEAD);for(let b=52;b<64;b++)p.link(b,joints);
    for(const s of [0,1]){const a=3+s*3,l=9+s*3,f=s?37:22;way(ARM[s],FORE[s],a,a+1,FORE[s],HAND[s]);way(FORE[s],HAND[s],a+1,a+2,HAND[s],HAND[s]);for(let b=f;b<f+15;b++)p.link(b,joints);way(THIGH[s],CALF[s],l,l+1,CALF[s],TOE[s]);way(CALF[s],FOOT[s],l+1,l+2,FOOT[s],TOE[s])}
    // Back to turns between bones, so that getting up can start from here.
    p.unfold();
  }
}
const Q=new Float32Array(4),L=new Float32Array(45),sub=(a:Float32Array,i:number,j:number)=>[a[i*3]-a[j*3],a[i*3+1]-a[j*3+1],a[i*3+2]-a[j*3+2]];
