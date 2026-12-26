import type { BufferGeometry } from "three";
import { rgb,stuff,type Paint,type RGB,type XYZ } from "../../../city/mesh";
import type { Joint,ModelData } from "../../../city/model";
import { clamp,mix,smooth } from "../../../city/spatial";
import { run } from "./rig";

// The people the camera comes close to. Each is modelled as whole sheets of cloth and skin over the same skeleton
// the street wears, with eyes, lids, brows, a jaw and fingers of their own. Made after the city is open.
const {cloth,skin:flesh,hair:mane,rubber,chrome,coat:gloss,metal,wood,paint:enamel}=stuff,{sin,cos,atan,PI,abs,floor,hypot,max,min,round,sign,sqrt}=Math,sides=[-1,1] as const;
export type Made=ModelData&{made:Uint8Array;low:Uint16Array;lean:Uint8Array;cut?:BufferGeometry};
// Every other line of a sheet, for a shadow or a figure across the street.
const thin=(n:number,loop=false)=>{const l=[];for(let i=0;i<n;i+=n>4?2:1)l.push(i);if(!loop&&l[l.length-1]!==n-1)l.push(n-1);return l};
type Dot=[x:number,y:number,z:number,c?:RGB,j?:number,d?:number,m?:number];
const hump=(v:number,s:number)=>Math.exp(-v*v/(s*s)),pow=(v:number,k:number)=>sign(v)*abs(v)**k;
export const tone=(c:RGB,k:number):RGB=>c.map(v=>clamp(v*k,0,255)) as RGB,blend=(a:RGB,b:RGB,k:number):RGB=>a.map((v,i)=>mix(v,b[i],clamp(k))) as RGB;
// A smooth line through a table of rows, read at any first number.
const curve=(t:number[][],v:number)=>{
  let i=1;while(i<t.length-1&&t[i][0]<v)i++;const a=t[i-1],b=t[i],p=t[max(0,i-2)],q=t[min(t.length-1,i+1)],h=b[0]-a[0],k=clamp((v-a[0])/h),k2=k*k,k3=k2*k;
  return a.slice(1).map((y,n)=>{const m=n+1,s0=i>1?(b[m]-p[m])/(b[0]-p[0])*h:b[m]-y,s1=i<t.length-1?(q[m]-y)/(q[0]-a[0])*h:b[m]-y;return (2*k3-3*k2+1)*y+(k3-2*k2+k)*s0+(3*k2-2*k3)*b[m]+(k3-k2)*s1});
};
// Folds that run where cloth would be pulled. Small, slow and never the same twice.
const crease=(x:number,y:number,z:number,k=1)=>k*(.5*sin(x*31+y*47+z*13)+.32*sin(y*83-x*29+1.7)+.18*sin(z*71+y*39+4));

export class Clay {
  at:number[]=[];ink:number[]=[];dye:number[]=[];own:number[]=[];mat:number[]=[];ix:number[]=[];low:number[]=[];bones:{name:string;parent:number;at:XYZ}[]=[];
  o:XYZ=[0,0,0];k=1;j=0;d=0;m:number=cloth;c:RGB=[255,255,255];
  bone(name:string,parent:number,at:XYZ){return this.bones.push({name,parent,at})-1}
  pen(j:number,m:number,c:Paint,d=0){this.j=j;this.m=m;this.c=rgb(c);this.d=d;return this}
  // Work in the space of one bone, at a size.
  on(j:number,k=1){this.o=this.bones[j].at;this.k=k;this.j=j;return this}
  // A bone and a part of the way to the next one, in small steps: 7.5 hangs halfway between bones 7 and 8.
  dot([x,y,z,c=this.c,j=this.j,d=this.d,m=this.m]:Dot){const {o,k}=this;this.at.push(o[0]+x*k,o[1]+y*k,o[2]+z*k);this.ink.push(c[0],c[1],c[2]);this.dye.push(d);this.own.push(j);this.mat.push(m);return this.own.length-1}
  tri(a:number,b:number,c:number){this.ix.push(a,b,c)}
  sheet(nu:number,nv:number,f:(u:number,v:number,i:number,k:number)=>Dot,loop=false){return run(this.weave(nu,nv,f,loop))}
  // The same, for a big one: a few rows and a pause.
  *weave(nu:number,nv:number,f:(u:number,v:number,i:number,k:number)=>Dot,loop=false){
    const first=this.own.length,n=loop?nu:nu-1;for(let k=0;k<nv;k++,k%8||(yield))for(let i=0;i<nu;i++)this.dot(f(i/n,k/(nv-1||1),i,k));
    for(let k=0;k<nv-1;k++)for(let i=0;i<n;i++){const a=first+k*nu+i,b=first+k*nu+(i+1)%nu;this.tri(a,b,b+nu);this.tri(a,b+nu,a+nu)}
    if(nu*nv>6){const U=thin(nu,loop),V=thin(nv);for(let k=1;k<V.length;k++)for(let i=loop?0:1;i<U.length;i++){const a=first+V[k-1]*nu,b=first+V[k]*nu,p=U[i],q=U[i?i-1:U.length-1];this.low.push(a+q,a+p,b+p,a+q,b+p,b+q)}}
    return first;
  }
  // Rings along a path. Each point: place, half width, half depth. `up` is roughly which way the width does not go.
  tube(path:[...XYZ,number,number?,RGB?][],n=8,up:XYZ=[0,0,1],cap=true,wave?:(a:number,k:number)=>number){
    const r=path.length,rings:[XYZ,XYZ,XYZ][]=path.map((p,i)=>{
      const a=path[max(0,i-1)],b=path[min(r-1,i+1)],t=unit([b[0]-a[0],b[1]-a[1],b[2]-a[2]]),w=unit(cross(up,t));return [t,w,cross(t,w)];
    });
    const f=(i:number,k:number):Dot=>{const e=cap?clamp(k-1,0,r-1):k,p=path[e],[t,w,q]=rings[e],end=cap&&(k===0?-1:k===r+1?1:0),a=i/n*PI*2,s=end?.55:1,g=1+(wave?.(a,e)??0),x=sin(a)*p[3]*s*g,y=cos(a)*(p[4]??p[3])*s*g,l=(end||0)*min(p[3],p[4]??p[3])*.75;return [p[0]+w[0]*x+q[0]*y+t[0]*l,p[1]+w[1]*x+q[1]*y+t[1]*l,p[2]+w[2]*x+q[2]*y+t[2]*l,p[5]]};
    const rows=cap?r+2:r,first=this.sheet(n,rows,(_u,_v,i,k)=>f(i,k),true);
    if(cap)for(const [k,e] of [[0,0],[rows-1,r-1]] as const){const [t]=rings[e],p=path[e],l=(k?1:-1)*min(p[3],p[4]??p[3])*.98,c=this.dot([p[0]+t[0]*l,p[1]+t[1]*l,p[2]+t[2]*l,p[5]]);for(let i=0;i<n;i++)this.tri(first+k*n+i,first+k*n+(i+1)%n,c)}
  }
  // A ball, or with a small `e` a box with soft edges.
  ball(x:number,y:number,z:number,w:number,h:number,d:number,e=1,nu=12,nv=8,f?:(x:number,y:number,z:number)=>Partial<Dot>|undefined){
    this.sheet(nu,nv+1,(u,v)=>{const a=(u+.5/nu)*PI*2,b=(v-.5)*PI,c=pow(cos(b),e),p:XYZ=[pow(sin(a),e)*c,pow(sin(b),e),pow(cos(a),e)*c],q=f?.(...p);return [x+(q?.[0]??p[0])*w,y+(q?.[1]??p[1])*h,z+(q?.[2]??p[2])*d,q?.[3]]},true);
  }
  brick(x:number,y:number,z:number,w:number,h:number,d:number,e=.22){this.ball(x,y,z,w/2,h/2,d/2,e,12,6)}
  *done(name:string,size:XYZ):Generator<void,Made>{
    const n=this.own.length,scale=6000,first=this.bones.map(()=>0),order=new Uint16Array(n),to=new Uint16Array(n),count=this.ix.length,geometry=new ArrayBuffer(n*10+count*2),pos=new Int16Array(geometry,0,n*3),ink=new Uint8Array(geometry,n*6,n*4),dye=new Uint8Array(n),made=new Uint8Array(n),lean=new Uint8Array(n),own=this.own.map(floor);
    if(n>65535)throw new Error(name+" has too many corners");
    for(const o of own)first[o]++;const count0=[...first];for(let i=0,at=0;i<first.length;i++){at+=count0[i];first[i]=at-count0[i]}const next=[...first];own.forEach((o,i)=>{order[next[o]++]=i});
    const joints:Joint[]=this.bones.map(({name,parent,at},i)=>({name,parent,offset:parent<0?at:at.map((v,k)=>v-this.bones[parent].at[k]) as XYZ,first:first[i],count:count0[i]}));
    for(let i=0;i<n;i++){if(i%4096===0)yield;const v=order[i];to[v]=i;const b=this.bones[own[v]].at;for(let k=0;k<3;k++){pos[i*3+k]=Math.round((this.at[v*3+k]-b[k])*scale);ink[i*4+k]=this.ink[v*3+k]}dye[i]=this.dye[v];made[i]=this.mat[v];lean[i]=round((this.own[v]-own[v])*64)}
    yield;const corners=new Uint16Array(geometry,n*10,count),low=new Uint16Array(this.low.length);for(let i=0;i<count;i++)corners[i]=to[this.ix[i]];for(let i=0;i<low.length;i++)low[i]=to[this.low[i]];return {name,scale,vertices:n,indices:count,geometry,joints,size,dye,made,lean,low};
  }
}
const cross=(a:XYZ,b:XYZ):XYZ=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=(v:XYZ):XYZ=>{const l=hypot(...v)||1;return [v[0]/l,v[1]/l,v[2]/l]};

// Half width, front and back of a head, from the chin to the crown, in metres above the neck joint.
const skull=[[.016,.030,.068,-.02],[.026,.047,.083,-.042],[.045,.060,.089,-.062],[.07,.071,.088,-.085],[.1,.080,.088,-.1],[.13,.0865,.0885,-.109],[.155,.0895,.0885,-.114],[.18,.091,.092,-.116],[.21,.0895,.0895,-.114],[.24,.081,.076,-.102],[.262,.062,.053,-.079],[.276,.036,.025,-.05],[.283,.002,-.01,-.014]];
// What a face is made of: height, across from the middle, how wide, up from the neck, how tall.
const bones=[[.0085,.030,.024,.1825,.0085],[-.017,.034,.02,.153,.0145],[.0045,.0585,.02,.121,.017],[-.004,.05,.02,.088,.02],[.0055,0,.018,.034,.012],[-.0045,0,.022,.0515,.005],[.0085,0,.021,.0745,.0052],[.0085,0,.0185,.0615,.0055],[-.0035,.0275,.005,.0685,.006],[-.0025,0,.0035,.082,.005],[.004,0,.03,.205,.02],[-.004,.075,.02,.19,.03]];
type Face={skin?:Paint;jaw?:number;wide?:number;long?:number;chin?:number;brow?:number;cheek?:number;nose?:[long:number,wide:number,bridge:number,hook?:number];eye?:[size:number,open:number,tilt?:number,bag?:number];iris?:Paint;white?:Paint;lips?:[thick:number,wide:number,curl:number,paint?:Paint];brows?:[thick:number,tilt:number,arch:number,paint?:Paint,low?:number];beard?:[Paint,(x:number,y:number,z:number)=>number];age?:number;ears?:boolean;more?:number[][];plain?:boolean;blush?:number};
// How far the head sits above the hips.
const neckline=.506;
// `lite` people are cut from fewer pieces, because twenty of them may be in one picture.
type Build={sh:number;wa:number;belly:number;hi:number;li:number;lg:number;big:number;bust:number;lite?:boolean};
type Parts=ReturnType<typeof skeleton>;
function skeleton(b:Build){
  const c=new Clay(),thigh=.37*b.lg,shin=.34*b.lg,H=thigh+shin+.12,far=.166*b.sh+.03*b.li,tx=.052+.043*b.hi,k=b.big,F=H+neckline;
  const root=c.bone("Root",-1,[0,0,0]),hips=c.bone("Hips",root,[0,H,0]),chest=c.bone("Chest",hips,[0,H+.09,0]),head=c.bone("Head",chest,[0,F,.005]),l:Record<string,number[]>={};
  for(const s of sides){const i=s<0?0:1,at=(n:string,p:number,v:XYZ)=>{(l[n]??=[])[i]=c.bone(n+(i?"R":"L"),p,v)};
    at("Thigh",hips,[s*tx,H,0]);at("Knee",l.Thigh[i],[s*tx,H-thigh,0]);at("Foot",l.Knee[i],[s*tx,.12,0]);at("Arm",chest,[s*far,H+.425,0]);at("Sleeve",chest,[s*far,H+.425,0]);at("Elbow",l.Arm[i],[s*far,H+.165,0]);at("Hand",l.Elbow[i],[s*far,H-.065,0]);const q=1.08*(.55+.45*b.li);at("Finger",l.Hand[i],[s*far,H-.065-.083*q,0]);at("Tip",l.Finger[i],[s*far,H-.065-.119*q,0])}
  const f=(x:number,y:number,z:number):XYZ=>[x*k,F+y*k,.005+z*k];
  const jaw=c.bone("Jaw",head,f(0,.108,-.012)),half=c.bone("Lip",head,f(0,.108,-.012)),eyes=sides.map((s,i)=>c.bone("Eye"+"LR"[i],head,f(s*.034,.153,.0605))),lids=c.bone("Lids",head,f(0,.153,.0605)),brows=sides.map((s,i)=>c.bone("Brow"+"LR"[i],head,f(s*.034,.18,.09)));
  return {c,b,H,thigh,shin,far,tx,fit:0,crease:0,root,hips,chest,head,jaw,half,eyes,lids,brows,l};
}

export function* head(p:Parts,o:Face){
  const {c,b}=p,{jaw=1,wide=1,long=1,chin=1,brow=1,cheek=1,age=0,blush=1}=o,[nl,nw,nb,hook=0]=o.nose??[1,1,1],[es,open,tilt=0,bag=0]=o.eye??[1,1],[lt,lw,curl,lp]=o.lips??[1,1,0],own=o.skin?rgb(o.skin):undefined,base:RGB=own??[255,255,255],D=own?0:3;
  c.on(p.head,b.big);const mouth=.0685,mw=.0265*lw;
  const list=[...bones.map(([h,x,w,y,t],i)=>[h*[brow,1,cheek,cheek,chin,chin,lt,lt,1,1,1,1][i],x*(i===8?lw:1),w*(i===6||i===7?lw:1),y,t]),...o.more??[]];
  const part=(y:number)=>{const [w,f,bk]=curve(skull,y);return [w*wide*mix(jaw,1,smooth((y-.02)/.1)),f*(y<.05?mix(1+(chin-1)*.1,1,(y-.02)/.03):1),bk]};
  // The nose is one ridge with its tip and wings.
  const nose=(x:number,y:number)=>{
    if(o.plain)return 0;const top=.168,tip=.1+.012*(1-nl),k=clamp((top-y)/(top-tip)),h=y>=tip?(.0045+.0065*nb)*smooth(k*5)+.0165*nl*k**1.5+hook*.004*hump(k-.45,.22):.0285*nl*smooth((y-(tip-.0135))/.0125),w=mix(.0088,.0145*nw,k*k);
    return h*hump(x,w)*(y>top?hump(y-top,.006):1)+.0095*nw*hump(abs(x)-.0125*nw,.0058)*hump(y-tip+.0025,.0065)+.0035*nl*hump(x,.009)*hump(y-tip-.001,.007);
  };
  const bump=(x:number,y:number)=>{if(o.plain)return 0;let z=nose(x,y);for(const [h,cx,w,cy,t] of list)z+=h*hump(cx?abs(x)-cx:x,w)*hump(y-cy,t);
    // Years: from the nose to the mouth, across the forehead, beside the eyes.
    if(age){const k=clamp((.094-y)/.028);if(y<.1&&y>.055)z-=.0032*age*hump(abs(x)-mix(.018,.034,k),.0032)*smooth((y-.055)/.01)*smooth((.1-y)/.01);for(const q of [.2,.211,.222])z-=.0013*age*hump(y-q-.002*cos(x*70),.0016)*smooth((.045-abs(x))/.02)}return z};
  // Any place on the face, a little way out.
  const front=(x:number,y:number,out=0):XYZ=>{const [w,f,bk]=part(y),q=(f+bk)/2+.004,z=q+(f-q)*max(0,1-abs(x/w)**2.35)**(1/2.35);return [x,y*long,z+bump(x,y)+out]};
  const cols=b.lite?39:61,every=[.016,.02,.025,.031,.037,.043,.0485,.0525,.056,.0592,.0622,.065,mouth-.0005,mouth,mouth+.0002,mouth+.0005,.0712,.0735,.0762,.079,.0825,.0862,.0895,.0925,.0955,.0985,.1015,.1048,.109,.1145,.12,.1265,.133,.139,.1445,.15,.1555,.161,.1665,.172,.1775,.183,.1885,.195,.204,.214,.225,.236,.247,.257,.2655,.2725,.278,.2815,.283],ys=b.lite?every.filter((_,i)=>i<20||i%2||i>52):every;
  const red=rgb(lp??(own?blend(base,rgb("#a8433c"),.42):"#e29a90")),dark=rgb("#2a1012");
  c.pen(p.head,flesh,base,D);
  yield* c.weave(cols,ys.length,(u,_v,_i,k)=>{
    const t=u*2-1,a=PI*(.36*t+.64*t**3),y=ys[k],[w,f,bk]=part(y),q=(f+bk)/2+.004,ca=cos(a),e=2/2.35,x=pow(sin(a),e)*w,z0=q+pow(ca,e)*(ca>0?f-q:q-bk),face=smooth(ca*3);
    const inner=k===13||k===14,seam=k>=12&&k<=15,on=ca>0&&abs(x)<mw?sqrt(1-(x/mw)**2):0;let yy=y+curl*min(1.6,(x/.028)**2)*hump(y-mouth,.014)*.004,z=z0+bump(x,y)*face;
    if(seam){if(inner)z-=.014*on;yy+=[.0005,-.002,.0035,-.0004][k-12]*on}
    // Paint. Blood nearer the surface on cheeks, nose and lips, shade in the corners.
    let col=base;const warm=.1*hump(abs(x)-.05,.022)*hump(y-.115,.022)+.42*hump(x,.016)*hump(y-.102,.012),X=abs(x);
    col=blend(col,own?blend(base,rgb("#a8503f"),.55):[255,206,192],warm*.55*blush*face);
    col=tone(col,1-.2*hump(X-.034,.02)*hump(y-.156,.013)*face-(.08+.08*age)*hump(X-mix(.018,.034,clamp((.094-y)/.028)),.004)*(y<.097&&y>.058?1:0)-.16*hump(y-.0515,.004)*hump(x,.02)-(.25*bag+.04)*hump(X-.035,.017)*hump(y-.135,.005)-.15*hump(X-.0075,.0045)*hump(y-.0885,.0028)-.22*smooth((.036-y)/.014));
    const lip=on&&(y>mouth?1-smooth((y-mouth-.0052*lt*(1-.5*(x/mw)**2))/.0022):1-smooth((mouth-y-.0075*lt*sqrt(on))/.0028));if(lip)col=blend(col,red,min(1,lip*1.25)*smooth(on*4));if(inner&&on>.12)col=dark;else if(seam)col=blend(col,dark,.55*on);
    if(o.beard){const [bc,g]=o.beard,n=g(X,y,ca);if(n>0){col=blend(col,rgb(bc),n);z+=n*n*.0032}}
    const reach=mix(.026,.09,smooth((mouth-y)/.034)),g=ca>-.1?1-smooth((X-reach*.5)/(reach*.62)):0,low=k<=13;
    return [x,yy*long,z,col,low?g>.66?p.jaw:g>.22?p.half:p.head:p.head];
  });
  if(o.plain)return {front,part};
  // Teeth wait behind the lips.
  yield;  c.pen(p.head,enamel,"#e6ddcf").sheet(11,3,(u,v)=>{const x=(u*2-1)*mw*.8;return [x,(.0742-v*.0062)*long,front(0,.0725)[2]-.0115-(x/mw)**2*.012,tone([232,224,210],1-.25*(u*2-1)**2)]});
  if(o.ears!==false)for(const s of sides)c.pen(p.head,flesh,base,D).sheet(14,6,(u,v)=>{const a=u*PI*2,r=[1,.98,.84,.66,.4,0][5-Math.round(v*5)],h=[0,.55,1,.35,.12,.1][5-Math.round(v*5)],y=.142+cos(a)*.033*r*(sin(a)*-1>0?1:1)-(cos(a)<0?0:-.002),z=-.013+sin(a)*(.0185-(cos(a)<0?.006:0)*abs(cos(a)))*r,w=part(clamp(y,.1,.18))[0];return [s*(w*.985+.015*h+(-z-.013)*.35),(y+h*.0)*long,z,tone(blend(base,own?rgb("#b5483a"):[255,190,176],.14),r<.7?.74:1)]},true);
  // Eyes: a wet ball with a painted iris, a lower lid that stays and an upper one that blinks.
  const R=.0176*es,white=rgb(o.white??"#f1ece3"),iris=rgb(o.iris??"#5a3a22");
  for(const s of sides){const i=s<0?0:1;yield;
    c.on(p.eyes[i],b.big).pen(p.eyes[i],gloss,white);const rows=[[0,0],[.25,0],[.265,1],[.4,2],[.56,3],[.59,4],[.66,5],[.95,5],[1.5,6],[2.1,6]],tint=[[8,7,8],tone(iris,.55),iris,tone(iris,1.35),tone(iris,.35),white,tone(white,.8)] as RGB[];
    c.sheet(b.lite?14:20,rows.length,(u,_v,_i,k)=>{const a=u*PI*2,[t,n]=rows[k];return [sin(a)*sin(t)*R,cos(a)*sin(t)*R*long,cos(t)*R+(t<.5?.0006:0),tint[n]]},true);
    const lid=(lo:boolean,edge:(f:number)=>number,over:number,shut:number)=>c.sheet(b.lite?11:15,7,(u,_v,_i,k)=>{const f=(u-.5)*2.95,e0=edge(f*s),e=k===0?e0:k===1?e0+(lo?-.07:.09):mix(e0+(lo?-.07:.09),over,(k-1)/5),r=R*(lo?1.05:1.095),d=shut;return [sin(f)*cos(e)*r+d,sin(e)*r*(lo?long:1),cos(f)*cos(e)*r,k===0?rgb(lo?"#6d4136":"#1c1214"):k===1&&!lo?blend(base,rgb("#3a211c"),own?.6:.35):tone(base,lo?.93:.86),undefined,k?D:0,k===0?rubber:flesh]});
    c.pen(p.head,flesh,base,D);lid(true,f=>-.43*open*cos(f)**.7+tilt*.1*f-.03,-1.5,0);
    c.on(p.lids,b.big).pen(p.lids,flesh,base,D);lid(false,f=>.34*open*cos(f*.96)**.8+tilt*.16*f+.02,2.3,s*.034);
    // Brows are hair on a ridge, thick at the nose and thin at the temple.
    const [bt,bl,ar,bp,low=0]=o.brows??[1,0,1],bc=rgb(bp??"#2a1d1a"),B=c.bones[p.brows[i]].at,H0=c.bones[p.head].at;
    c.on(p.head,b.big).pen(p.brows[i],mane,bc,bp?0:4);void B;void H0;
    c.sheet(17,5,(u,v)=>{const x=mix(.0095,.0575,u),y=.1795-low*.004+.006*ar*sin(u*2.3)+(u-.4)*bl*-.012,w=(.0072*bt)*(1-u*.66)*sqrt(smooth(u*4+.2))*(1+.06*sin(u*23)),a=v*2-1,f=front(s*x,y+a*w);return [f[0],f[1],f[2]+.0045*bt*(1-a*a)*(1-u*.5)-.0008,tone(bp?bc:[255,255,255],.88+.16*sin(u*31+v*5))]});
  }
  c.on(p.head,b.big);return {front,part};
}
type Skin=ReturnType<typeof head> extends Generator<void,infer R>?R:never;
// Short hair one hair at a time: slivers that lie along the skin and point down and back. `f` says how thick it grows.
export function* bristle(p:Parts,k:Skin,n:number,f:(x:number,y:number)=>number,paint:(x:number,y:number,r:number)=>RGB,o:{long?:number;w?:number;box?:[number,number,number]}={}){
  const {long=.011,w=.0011,box=[.082,.02,.15]}=o;p.c.on(p.head,p.b.big).pen(p.head,mane,[255,255,255]);
  for(let i=0,got=0;got<n&&i<n*6;i++){const r=(j:number)=>{const v=sin((i+1)*j)*43758.5453;return v-Math.floor(v)};if(i%400===399)yield;const x=(r(12.9898)*2-1)*box[0],y=mix(box[1],box[2],r(78.233)),X=abs(x);if(r(37.719)>f(X,y)||X>k.part(max(.016,y-long*.8))[0]*.93)continue;got++;
    const s=sign(x)||1,l=long*(.7+.6*r(4.898))*(1-.5*smooth((X-.045)/.03)),dx=s*l*(.12+X*5+.5*(r(9.17)-.5)),dy=-l*(.95-X*3),c=paint(X,y,r(21.3)),jaw=y<.0685&&X<.05,own=jaw?p.jaw:p.head,q=k.front(x,y,.0012),m=k.front(x+dx*.5,y+dy*.5,.0036),e=k.front(x+dx,y+dy,.0024);
    p.c.sheet(2,3,(u,_v,_i,t)=>{const h=[q,m,e][t],g=(u-.5)*2*w*[1,.9,.15][t];return [h[0]+g*Math.sqrt(max(.1,1-(X/.085)**2)),h[1],h[2]-g*s*X*6,tone(c,[.8,1,1.12][t]),own]})}
}
// From the middle of the head outward until the skin is met.
function crown(part:Skin["part"],dx:number,dy:number,dz:number,long=1){
  let a=0,b=.2;for(let i=0;i<13;i++){const r=(a+b)/2,x=dx*r,y=(.165+dy*r),z=-.012+dz*r;let on=false;if(y<.283&&y>.016){const [w,f,bk]=part(y),q=(f+bk)/2+.004;on=abs(x/w)**2.35+abs((z-q)/(z>q?f-q:q-bk))**2.35<1}if(on)a=r;else b=r}
  return [dx*a,(.165+dy*a)*long,-.012+dz*a] as XYZ;
}
const aim=(a:number,t:number):XYZ=>[sin(a)*sin(t),cos(t),cos(a)*sin(t)];
export type Do={line:(a:number)=>number;lift:(a:number,t:number)=>number;paint:(a:number,t:number)=>RGB;comb?:(a:number,t:number)=>number;d?:number};
// Hair as one combed shell that ends in a hairline, and locks laid over it.
export function* hair(p:Parts,k:Skin,o:Do,long=1){
  const {c,b}=p;c.on(p.head,b.big).pen(p.head,mane,[255,255,255],o.d??0);
  const N=b.lite?11:16;yield* c.weave(b.lite?36:64,N+1,(u,_v,_i,n)=>{const v=n/N,a=u*PI*2,end=o.line(a>PI?a-PI*2:a),t=n===N?end:end*v**.8,d=aim(a,max(.001,t)),s=crown(k.part,...d,long),w=a>PI?a-PI*2:a,h=n===N?-.004:o.lift(w,t)*smooth((1-v)*7+.12)+.0022*sin(o.comb?.(w,t)??w*34);return [s[0]+d[0]*h,s[1]+d[1]*h,s[2]+d[2]*h,tone(o.paint(w,t),.86+.2*sin((o.comb?.(w,t)??w*34)+.8)-(n>N-2?.12:0))]},true);
}
export function lock(p:Parts,k:Skin,way:[a:number,t:number,out:number][],w:number,th:number,c:RGB,long=1,d=0){
  const thin=w<.008||p.b.lite?2:3,tab=way.map((q,i)=>[i,...q]),fine=way.length*thin-thin+1;way=Array.from({length:fine},(_,i)=>curve(tab,i/thin) as [number,number,number]);
  const pts=way.map(([a,t,h])=>{const q=aim(a,t),s=crown(k.part,...q,long);return [s[0]+q[0]*h,s[1]+q[1]*h,s[2]+q[2]*h] as XYZ}),n=pts.length,m=way[n>>1],up=aim(m[0],m[1]);
  p.c.on(p.head,p.b.big).pen(p.head,mane,c,d).tube(pts.map((q,i)=>{const e=i/(n-1),r=sin(PI*(.14+.83*e))**.75;return [...q,w*r,th*r,tone(c,.82+.3*e)] as [...XYZ,number,number,RGB]}),thin*2,up);
}
// The neck grows out of the trunk in one piece, from as far down as a collar is open.
// A thick neck shows behind the head when it nods, so its top is closed.
export function neck(p:Parts,skin:Paint|undefined,r=1,low=.4){
  const {c,b,H}=p,g=b.big,B=body(p),top=neckline+.062*g,ys=[...Array.from({length:Math.ceil((.4-low)/.03)},(_,i)=>low+i*.03),.4,.425,.445,.46,.474,.487,.5,.514,.53,.55,top,top+.012];B.flat();c.pen(p.chest,flesh,skin??"#ffffff",skin?0:3);
  c.sheet(26,ys.length,(u,_v,_i,n)=>{const a=u*PI*2,y=ys[n],k=smooth((y-.462)/.056),q=B.at(a,min(y,.505),-.002),shut=n===ys.length-1?.1:1,w=.056*g*r*shut,d=.058*g*r*shut,cord=.004*hump(abs(sin(a))-.62,.18)*max(0,cos(a))*hump(y-.5,.05);return [mix(q[0],sin(a)*(w+cord),k),H+y,mix(q[2],cos(a)*(d+cord)-.013,k),tone(c.c,1-.12*hump(a>PI?a-PI*2:a,.12)*smooth((.4-y)*12)),y<.49?p.chest:p.head]},true);
}
// Trunk: half width, front and back at each height above the hip joint.
const trunk=(b:Build)=>{const w=(b.hi+b.wa)/2,q=(b.wa+b.sh)/2,d=b.sh>1.3?1.12:.94+.06*b.sh,B=b.belly;return [[-.15,.13*b.hi,.07,-.085],[-.1,.158*b.hi,.094,-.112],[-.05,.168*b.hi,.102+B*.02,-.12],[.02,.16*w,.102+B*.07,-.11],[.09,.15*b.wa,.1+B*.1,-.096],[.18,.157*q,(.108+B*.08)*d,-.1*d],[.27,.177*b.sh,(.122+B*.03+b.bust*.03)*d,-.113*d],[.33,.18*b.sh,.118*d,-.116*d],[.375,.174*b.sh,.104*d,-.111*d],[.408,.16*b.sh,.088*d,-.1*d],[.434,.141*b.sh,.076*d,-.09*d],[.46,.108*b.sh,.064,-.08],[.482,.086*(.6+.4*b.sh),.054,-.072],[.505,.066,.05,-.064],[.53,.06,.048,-.062]]};
type Wear={grow?:number;from:number;to:number;rows?:number;cols?:number;paint?:(a:number,y:number,x:number,z:number)=>RGB|undefined;fold?:number;gap?:(y:number)=>number;flare?:(y:number)=>number;j?:(a:number,y:number)=>number;hem?:number;dip?:(a:number)=>number;over?:number};
// Everything worn lies closer the nearer it comes to the neck.
const snug=(y:number)=>1-.55*smooth((y-.425)/.065);
export function body(p:Parts){
  const {c,b,H,tx}=p,T=trunk(b),n=2.5,at=(a:number,y:number,g=0,leg=0):XYZ=>{
    // Below the belt a coat has to clear the thighs inside it.
    let [w,f,k]=curve(T,y);g*=snug(y);if(leg){const q=smooth((.04-y)/.11),r=leg*(b.li*.45+.55)+.008;w=mix(w,max(w+g,tx+r)-g,q);f=mix(f,max(f+g,r*1.04)-g,q);k=mix(k,-max(g-k,r*1.04)+g,q)}
    const q=(f+k)/2,e=2/n,ca=cos(a);return [pow(sin(a),e)*(w+g),H+y,q+pow(ca,e)*((ca>0?f-q:q-k)+g)]};
  // A point on the front, or with a minus sign the back, by how far across it is.
  const face=(x:number,y:number,g=0,s=1):XYZ=>{const [w,f,k]=curve(T,y),q=(f+k)/2;g*=snug(y);x=clamp(x,-.965*(w+g),.965*(w+g));const z=max(0,1-abs(x/(w+g))**n)**(1/n);return [x,H+y,s>0?q+(f-q+g)*z:q-(q-k+g)*z]};
  const side=(y:number)=>y>.065?p.chest:p.hips,flat=()=>{c.o=[0,0,0];c.k=1};
  // Cloth is as thick as it looks: the neck, the hem and both front edges are turned in.
  const wrap=(o:Wear)=>{flat();const {grow=.012,from,to,rows=16,cols=34,fold=.004,gap,flare,dip}=o,lip=to>.43&&grow>.002?1:0,leg=o.over??(from<-.06?.098:0),long=from<-.06;if(lip&&grow>=p.fit){p.fit=grow;p.crease=fold}
    c.sheet(cols,rows+lip+(o.hem?1:0),(_u,_v,i,k0)=>{const k=k0-lip,v=clamp(k/(rows-1)),u=gap?clamp((i-1)/(cols-3)):i/cols,edge=gap&&(i===0||i===cols-1),y=mix(to-(dip?.(u*PI*2)??0),from,v),g=gap?.(y)??0,a=gap?g+u*(PI*2-2*g):u*PI*2,s=at(a,y,grow+(flare?.(y)??0)-(k===rows||k<0?.011:0)-(edge?.007:0)+(gap&&g<0?.0045*smooth(1-u*8):0),leg),q=crease(s[0],s[1],s[2],fold)*smooth(v*6),t=unit([sin(a),0,cos(a)]);
      return [s[0]+t[0]*q,s[1]+(k===rows?.002:k<0?-.007:0),s[2]+t[2]*q,tone(o.paint?.(a,y,s[0],s[2])??c.c,(k<0?.82:.96)+q*22),o.j?.(a,y)??(long&&y<-.05?p.l.Thigh[sin(a)<0?0:1]:side(y))]},!gap)};
  // Something sewn on: a pocket, a lapel, a tie. Its edge is turned under so it has a thickness.
  const sew=(nu:number,nv:number,g:number,f:(u:number,v:number)=>[x:number,y:number,lift?:number,c?:RGB],s=1,j?:number)=>{flat();
    c.sheet(nu+2,nv+2,(_u,_v,i,k)=>{const u=clamp((i-1)/(nu-1)),v=clamp((k-1)/(nv-1)),edge=i===0||k===0||i===nu+1||k===nv+1,[x,y,l=.005,col]=f(u,v),q=face(x,y,g+(edge?-.003:l),s);return [...q,col,j??side(y)]})};
  // A strap over the shoulder, from one height in front to another behind.
  const strap=(x:number,w:number,g:number,y0:number,y1=y0,lean=0,th=.0028)=>{flat();const top=.47,go=(y0:number,s:number)=>{const n=max(6,Math.ceil((top-y0)/.045));return Array.from({length:n+1},(_,i)=>{const e=i/n;return [...face(x+lean*(1-e),mix(y0,top,e),g,s),th,w] as [number,number,number,number,number]})},f=go(y0,1),k=go(y1,-1).reverse(),a=f[f.length-1],z=k[0];c.tube([...f,[(a[0]+z[0])/2,H+top+.006,(a[2]+z[2])/2,th,w],...k],8,[1,0,0])};
  return {at,face,wrap,sew,flat,side,strap};
}
const spline=(p:XYZ[],t:number)=>{const i=min(p.length-2,Math.floor(t)),k=t-i,a=p[max(0,i-1)],b=p[i],c=p[i+1],d=p[min(p.length-1,i+2)];return b.map((v,n)=>.5*(2*v+(c[n]-a[n])*k+(2*a[n]-5*v+4*c[n]-d[n])*k*k+(3*v-a[n]-3*c[n]+d[n])*k**3)) as XYZ};
// The shoulder: rings that start on the cloth of the trunk, where a sleeve is sewn in, and turn until they are the arm. Measured from the shoulder joint.
function shoulder(p:Parts,s:number,L:number,fit:number,fold:number){
  const {b,far}=p,B=body(p),q=.062*(.55+.45*b.li)*L,g=far/.196,sewn=(a:number,w:number,h:number,lift:number):XYZ=>{const u=s*sin(a),t=s*(PI/2-cos(a)*w),y=.36+u*h,e=B.at(t,y,fit),n=unit([sin(t),.35*smooth((y-.38)*12),cos(t)]),r=crease(e[0],e[1],e[2],fold)+lift;return [e[0]+n[0]*r-s*far,y-.425+n[1]*r,e[2]+n[2]*r]};
  // Where a broad chest would swallow the front of the shoulder, the shoulder lies on the chest instead.
  const bent=(a:number,[cx,cy,t,ry,rz]:number[]):XYZ=>{const r=sin(a)*q*ry,c=cos(a),x=s*cx*g+r*sin(t),y=cy*min(1.05,.6+.4*g)+s*r*cos(t),z=c*q*rz-.004,X=abs(x+s*far),e=B.face(X,y+.425,fit+.004,sign(c)||1),on=smooth((B.at(PI/2,y+.425,fit)[0]-X)/.035)*smooth(abs(c)*1.7-.3)*smooth(s*sin(a)*1.5+1.2);return [x,y,mix(z,c>0?max(z,e[2]):min(z,e[2]),on)]};
  return (a:number,end:XYZ):XYZ[]=>[sewn(a,.74,.078,fit?-.006:-.0015),sewn(a,.56,.066,(fit?.0035:.0008)-.007*smooth(-s*sin(a)*1.6-.2)),bent(a,[-.034,-.064,.62,1.03,1.12]),bent(a,[-.012,-.088,.95,1.02,1.1]),bent(a,[-.002,-.115,1.3,1.01,1.06]),end];
}
// Where a sleeve is sewn in it stays with the chest. From there down the arm, cloth and muscle go a little more with it at every ring, so they stretch and nothing opens up. The ring gives way by the angle at which the front of the arm is seen from the joint: any slower or later and a raised sleeve turns inside out over the shoulder.
const hung=(p:Parts,i:number,down:number)=>p.l.Arm[i]+round(64-64*min(1,atan(max(0,down-.02)/.065)/1.326))/64,drop=(step:number)=>curve([[0,0],[1,.045],[2,.064],[3,.088],[4,.115]],step)[0];
// `seam` is the edge of a vest: the sleeve wears it until it has come out from under.
export function arm(p:Parts,s:number,o:{r?:number;loose?:number;to?:number;c?:RGB;d?:number;m?:number;cuff?:[wide:number,c:RGB,d?:number,long?:number];fold?:number;bare?:[Paint|undefined];seam?:RGB}){
  const {c,b,l}=p,i=s<0?0:1,q=.062*b.li,{loose=1,to=.215,fold=.003}=o,A=l.Arm[i],E=l.Elbow[i],e=.053*b.li;
  const cap=(rows:number[][],L:number,fit:number,f=fold)=>{const path=shoulder(p,s,L,fit,fit?p.crease:0),steps=b.lite?[0,1,2,3,4]:o.seam?[0,.6,1.15,1.15,1.5,2,2.5,3,3.5,4]:[0,1,1.5,2,2.5,3,3.5,4],n=steps.length;c.sheet(b.lite?14:22,n+rows.length,(u,_v,_i,k)=>{
    const a=u*PI*2,ring=([y,r,z=0]:number[],last:boolean):Dot=>{const w=r+f*(sin(y*95+sin(a*2+s+3)*1.4+s+3)*.6+.4*sin(a*3+y*60+s*2+6))*(last?0:1);return [sin(a)*w,y,cos(a)*w*1.04+z,tone(c.c,.95+(w-r)*26),hung(p,i,-y)]};
    if(k>=n)return ring(rows[k-n],k===n+rows.length-1);const e=ring(rows[0],false),q=spline(path(a,[e[0],e[1],e[2]]),steps[k]);return [...q,o.seam&&k<3?o.seam:tone(c.c,mix(1,.96,steps[k]/4)-(k||!fit?0:.12)),hung(p,i,drop(steps[k]))]},true)};
  const put=(rows:number[][],J:number,seed:number,f=fold)=>c.sheet(b.lite?12:16,rows.length,(u,_v,_i,k)=>{const a=u*PI*2,[y,r,z=0]=rows[k],w=r+f*(sin(y*95+sin(a*2+seed)*1.4+seed)*.6+.4*sin(a*3+y*60+seed*2))*(k&&k<rows.length-1?1:0);return [sin(a)*w,y,cos(a)*w*1.04+z,tone(c.c,.95+(w-r)*26),J===A?hung(p,i,-y):J]},true);
  if(o.bare){c.on(A).pen(A,flesh,o.bare[0]??"#ffffff",o.bare[0]?0:3);if(o.c)put([[-.095,q*.55],[-.135,q*.8,.003],[-.2,q*.76],[-.26,e*.82],[-.29,e*.6],[-.304,.004]],A,1,0);else cap([[-.145,q*.93,.003],[-.175,q*.85,.002],[-.21,q*.76],[-.26,e*.82],[-.29,e*.6],[-.304,.004]],.98,0,0);
    c.on(E);put([[.044,.004],[.03,e*.6],[0,e*.82],[-.05,e*.88],[-.11,e*.74],[-.18,e*.56],[-.226,e*.5],[-.24,e*.46]],E,2,0)}
  if(o.c){const L=loose,z=o.to!;c.on(A).pen(A,o.m??cloth,o.c,o.d??0);
    if(z!==undefined&&z<.2)cap([[-.145,q*1.06*L],[-z-.03,q*1.1*L],[-z-.042,q*1.12*L],[-z-.04,q*.9*L]],L*.98,p.fit);
    else{cap([[-.145,q*.98*L],[-.175,q*.93*L],[-.2,q*.97*L],[-.225,e*1.03*L],[-.26,e*1*L],[-.29,e*.78*L],[-.312,.006]],L,p.fit);
      c.on(E);put([[.054,.006],[.034,e*.76*L],[0,e*1*L],[-.022,e*1.07*L],[-.045,e*.99*L],[-.075,e*1.04*L],[-.115,e*.95*L],[-.15,e*.94*L],[-.18,e*.9*L],[-to+.012,e*.8*L],[-to,e*.74*L],[-to+.004,e*.5*L]],E,s+5)}}
  if(o.cuff){const [wide,cc,cd=0,cl=.034]=o.cuff,w=wide*.76;c.on(E).pen(E,cloth,cc,cd);put([[-to+.004,e*.5],[-to+.002,e*w],[-to-cl*.5,e*w*1.03],[-to-cl,e*w*.96],[-to-cl+.003,e*.48]],E,0,.0004)}
}
// The line over the shoulder from the collar (0) to where the arm drops away (1), for anything worn on it, and the bone it is worn on there.
export const worn=(p:Parts,i:number,u:number)=>hung(p,i,drop(u*2.7));
export const yoke=(p:Parts,s:number,u:number,g=0):XYZ=>{const a=s*PI/2,r=shoulder(p,s,1.14,p.fit,0)(a,[0,0,0]),B=body(p),q=B.at(a,.468,p.fit),line=[[q[0]-s*p.far,.043,-.006] as XYZ,r[1],r[2],r[3]],e=spline(line,clamp(u,0,.999)*2.7);return [s*p.far+e[0],p.H+.425+e[1]+g,-.004]};
export function hand(p:Parts,s:number,o:{skin?:Paint;glove?:Paint;m?:number;ring?:Paint;wrap?:Paint;d?:number;half?:Paint}){
  const {c,b,l}=p,i=s<0?0:1,q=1.08*(.55+.45*b.li),J=l.Hand[i],K=l.Finger[i],Q=l.Tip[i],g=o.glove?rgb(o.glove):undefined,base=g??(o.skin?rgb(o.skin):[255,255,255] as RGB),D=g||o.skin?0:3,m=o.m??(g?cloth:flesh),t=g?1.12:1,N=b.lite?5:8;
  const palm=[[.012,.017,.022],[-.004,.0165,.0235],[-.022,.0175,.03,.002],[-.045,.018,.0385,.003],[-.066,.0165,.041,.001],[-.082,.0135,.0405],[-.09,.009,.037],[-.0905,.002,.02]];
  c.on(J,q).pen(J,m,base,D);c.sheet(b.lite?10:16,palm.length,(u,_v,_n,k)=>{const a=u*PI*2,[y,w,d,z=0]=palm[k];return [pow(sin(a),.8)*w*t-s*.004*hump(y+.045,.03),y-(k>5?.006*(cos(a)-.2)**2:0),pow(cos(a),.8)*d*t+z,o.wrap?tone(rgb(o.wrap),.86+.14*sin(y*620+a)):tone(base,k>5?.95:1)]},true);
  // Four fingers bend together at the knuckle and again at the middle.
  [[.0285,.066],[.0095,.075],[-.0095,.07],[-.0275,.056]].forEach(([z,n],f)=>{const r=(.0092-f*.0004)*t,h=n*.5,fc=o.half?rgb(o.half):base,fd=o.half?0:D;
    c.on(J,q).pen(K,o.half?flesh:m,o.wrap?tone(rgb(o.wrap),.95):base,o.wrap?0:D);c.tube([[0,-.078,z,r*.9],[0,-.09,z,r*1.04],[0,-.083-h*.7,z*1.02,r*.96],[0,-.083-h,z*1.03,r]],N,[0,0,1]);
    c.pen(Q,o.half?flesh:m,fc,fd).tube([[0,-.083-h,z*1.03,r*.97],[0,-.083-h-n*.28,z*1.04,r*.93],[0,-.083-n,z*1.04,r*.72]],N,[0,0,1]);
    if(o.ring&&(f===1||f===3))c.pen(K,chrome,o.ring).tube([[0,-.099,z,r*1.3],[0,-.105,z,r*1.3]],10,[0,0,1],false)});
  c.pen(J,o.half?flesh:m,base,D).tube([[-s*.004,-.02,.026,.0135*t],[-s*.011,-.042,.043,.0125*t],[-s*.017,-.064,.053,.0105*t],[-s*.02,-.083,.055,.0095*t],[-s*.0205,-.096,.053,.0072*t]],N,[1,0,0]);
}
export function leg(p:Parts,s:number,o:{c:RGB;d?:number;m?:number;top?:number;knee?:number;hem?:number;to?:number;stripe?:[Paint,number,number];bare?:[Paint|undefined];short?:number;fold?:number;stack?:number}){
  const {c,b,l,thigh,shin}=p,i=s<0?0:1,q=b.li*.45+.55,{top=.09,knee=.064,hem=.062,fold=.0035,stack=0}=o,A=l.Thigh[i],K=l.Knee[i],to=o.to??shin+.012;
  const cuts=o.stripe?[...Array.from({length:15},(_,k)=>k/14*(PI*2-o.stripe![1]*2)+PI/2*s+o.stripe![1]),0,0,0,0]:[],put=(rows:number[][],J:number,f:number,plain=false)=>{
    const st=!plain&&o.stripe;if(st){for(let k=0;k<4;k++)cuts[15+k]=PI/2*s-st[1]+[0,.02,st[1]*2-.02,st[1]*2][k]+PI*2}
    c.sheet(st?19:b.lite?12:16,rows.length,(u,_v,n,k)=>{const a=st?cuts[n]:u*PI*2,[y,r,z=0,x=0]=rows[k],w=r*q+f*(sin(y*70+sin(a+i)*1.6+i*2)*.65+.35*sin(a*3+y*48))*(k&&k<rows.length-1?1:0);return [sin(a)*w+x*s,y,cos(a)*w*1.03+z,st&&n>15&&n<18?tone(rgb(st[0]),.95+(w-r*q)*20):tone(c.c,.95+(w-r*q)*24),J,st&&n>15&&n<18?0:undefined]},true)};
  if(o.bare){c.on(A).pen(A,flesh,o.bare[0]??"#ffffff",o.bare[0]?0:3);put([[.02,.07],[-.1,.079],[-thigh*.6,.069,.002],[-thigh+.03,.056],[-thigh-.02,.05],[-thigh-.045,.02]],A,0,true);c.on(K);put([[.045,.01],[.03,.044],[0,.054],[-.05,.054,-.006],[-.11,.057,-.012],[-shin*.6,.047,-.008],[-shin*.85,.036],[-shin-.02,.034],[-shin-.05,.036]],K,0,true)}
  c.on(A).pen(A,o.m??cloth,o.c,o.d??0);
  if(o.short){put([[.05,.03],[.03,top*.78],[-.03,top*1.02],[-.1,top*1.03],[-o.short+.01,top*1.08],[-o.short,top*1.1],[-o.short+.004,top*.9]],A,fold);return}
  put([[.05,.03],[.03,top*.9],[-.02,top],[-.07,top*.99],[-.12,top*.965],[-.17,mix(top,knee,.5)],[-.22,mix(top,knee,.65)],[-thigh+.09,mix(top,knee,.84)],[-thigh+.05,knee*1.05],[-thigh+.02,knee*1.03],[-thigh,knee],[-thigh-.036,knee*.8],[-thigh-.062,.006]],A,fold);
  c.on(K);const f=(k:number)=>mix(knee,hem,k);put([[.064,.006],[.04,knee*.78],[0,knee],[-.025,knee*1.04,-.002],[-.055,f(.1)*1.0,-.003],[-.09,f(.3)*1.04,-.006],[-.13,f(.45),-.007],[-.17,f(.6)*1.02,-.006],[-.21,f(.75),-.005],[-to+.075,f(.85)*(1+stack*.05),-.003],[-to+.05,f(.9)*(1-stack*.05),-.001],[-to+.03,f(.95)*(1+stack*.08)],[-to+.008,hem*(1-stack*.02)],[-to,hem],[-to+.004,hem*.7]],K,fold);
}
// Feet, from the sole up. A trainer is round and layered, a dress shoe is long and low, a boot has a shaft.
export function shoe(p:Parts,s:number,o:{kind?:"trainer"|"dress"|"boot";c:Paint;sole?:Paint;lace?:Paint;m?:number;shaft?:number;long?:number;toe?:Paint}){
  const {c,l,b}=p,i=s<0?0:1,J=l.Foot[i],k=o.kind??"trainer",W=(.92+.08*b.li)*(k==="dress"?.93:1),L=o.long??(k==="dress"?1.06:1),col=rgb(o.c),sole=rgb(o.sole??"#e9e4d8"),st=k==="trainer"?.03:.017;c.on(J);
  const half=(z:number)=>W*curve([[-.088,.016],[-.08,.031],[-.05,.0405],[0,.042],[.06,.05],[.115,.054],[.16,.047],[.188,.03],[.198,.01]],z)[0],lift=(z:number)=>.012*smooth((z-.12)/.09)+(k==="dress"?.004*smooth((.03-z)/.03):0),top=(z:number)=>curve(k==="dress"?[[-.088,-.03],[-.07,-.005],[-.03,.005],[.03,-.015],[.08,-.05],[.15,-.07],[.198,-.088]]:[[-.088,-.035],[-.075,.004],[-.03,.022],[.03,.008],[.08,-.028],[.14,-.054],[.18,-.062],[.198,-.08]],z)[0];
  const zs=[-.088,-.084,-.074,-.055,-.03,-.005,.02,.045,.07,.095,.12,.145,.165,.181,.191,.198];
  c.pen(J,o.m??(k==="trainer"?cloth:gloss),col).sheet(13,zs.length,(u,_v,_n,q)=>{const a=(u-.5)*PI*1.08,z=zs[q],w=half(z),y0=-.12+st+lift(z)-.004,h=max(.004,top(z)-y0);return [pow(sin(a),.78)*w*(1-.12*max(0,cos(a))),y0+pow(max(0,cos(a)),.72)*h,z*L,o.toe&&z>.13&&k==="trainer"?rgb(o.toe):tone(col,.92+.12*cos(a))]});
  c.pen(J,rubber,sole).sheet(26,5,(u,_v,_n,q)=>{const a=u*PI*2,z=.055-cos(a)*.1435,w=half(clamp(z,-.0875,.1975))+(q===0||q===4?-.012:.0045),x=pow(sin(a),.9)*w*(abs(cos(a))>.96?.9:1),y=-.12+[st-.001,st,st*.5,.002,0][q]+lift(z)*(q>2?.8:1);return [x,y,(.055+(z-.055)*(q===0||q===4?.95:1.025))*L,q===2&&k==="trainer"?tone(sole,.86):sole]},true);
  if(k==="trainer"){c.pen(J,cloth,o.lace??"#e9e4d8");for(let n=0;n<(b.lite?2:4);n++){const z=.022+n*.021,y=top(z)+.0045;c.tube([[-.021,y-.009,z,.0035,.0022],[0,y,z-.003,.004,.0024],[.021,y-.009,z,.0035,.0022]],5,[0,1,0])}c.pen(J,cloth,tone(col,.72)).tube([[0,.012,-.03,.04,.044],[0,.028,-.03,.041,.046],[0,.03,-.03,.034,.038]],14,[0,0,1],false)}
  if(o.shaft)c.on(p.l.Knee[i]).pen(p.l.Knee[i],o.m??gloss,col).sheet(16,8,(u,v)=>{const a=u*PI*2,y=-p.shin+mix(-.03,o.shaft!,v),r=mix(.05,.062,smooth(v))*(v>.92?1.05:1)*(.9+.1*b.li);return [sin(a)*r,y,cos(a)*r*1.06-.004,tone(col,.95+.1*sin(y*160+cos(a)*2))]},true);
}
export function pelvis(p:Parts,c0:RGB,o:{d?:number;grow?:number;belt?:[Paint,Paint];to?:number;m?:number}={}){
  const {c}=p,B=body(p);c.pen(p.hips,o.m??cloth,c0,o.d??0);B.wrap({grow:o.grow??.004,from:-.15,to:o.to??.1,rows:11,cols:26,fold:.002,over:0,j:()=>p.hips});
  if(o.belt){c.pen(p.hips,rubber,o.belt[0]);B.wrap({grow:(o.grow??.004)+.006,from:.052,to:.088,rows:4,cols:30,fold:0,j:()=>p.hips,hem:1});c.pen(p.hips,chrome,o.belt[1]);const q=B.face(0,.07,.014);c.brick(...q,.044,.034,.01)}
}
export const start=(sh=1,wa=1,belly=0,hi=1,li=1,lg=1,big=1,bust=0,lite=false)=>skeleton({sh,wa,belly,hi,li,lg,big,bust,lite});
export const fin=(p:Parts,name:string)=>p.c.done(name,[p.far*2+.2,p.H+neckline+.29*p.b.big,.6]);
export { cloth,flesh,mane,rubber,chrome,gloss,metal,wood,enamel,crease,hump,pow,sides,curve };
export type { Parts,Skin,Face,Build,Dot };
