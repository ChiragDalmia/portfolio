import { Mesh,shade,type Paint,type XYZ } from "./mesh.ts";
import type { Joint,ModelData } from "./model.ts";

// Everything worth driving is built here, from curves down a body instead of a download.
type Line=(z:number)=>[number,number][];
type Ring=[z:number,y:number,w:number,h:number,cut?:number];
const ink="#141926",coal="#20283a",steel="#c3ccd8",cream="#fff3dc",red="#ff4a48",glass=["#0c1424","#1c3654","#5f9fc4"];
const curve=(p:[number,number][])=>(z:number)=>{
  let i=0;while(i<p.length-2&&z<p[i+1][0])i++;
  const [a,u]=p[i],[b,w]=p[i+1],t=Math.min(1,Math.max(0,(z-a)/(b-a))),slope=(j:number)=>{const q=p[Math.max(0,j-1)],r=p[Math.min(p.length-1,j+1)];return (r[1]-q[1])/(r[0]-q[0])},h=b-a;
  return (2*t**3-3*t*t+1)*u+(t**3-2*t*t+t)*h*slope(i)+(3*t*t-2*t**3)*w+(t**3-t*t)*h*slope(i+1);
};
class Kit{
  m=new Mesh({x:0,z:0},1000);dye:number[]=[];joints:Joint[]=[];
  joint(name:string,at:XYZ,make:()=>void,parent=0){const first=this.count;make();this.joints.push({name,parent:this.joints.length?parent:-1,offset:at,first,count:this.count-first});this.fill(0);return this.joints.length-1}
  get count(){return this.m.positions.length/3}
  fill(v:number){while(this.dye.length<this.count)this.dye.push(v)}
  as(v:number,make:()=>void){this.fill(0);make();this.fill(v)}
  // A face whose corners are painted one by one, for baked shade and reflections.
  blend(points:XYZ[],colors:Paint[],k:number[]|number=1,glow=0){
    const {m}=this,i=this.count;points.forEach(([x,y,z],j)=>{m.positions.push(x*1000,y*1000,z*1000);m.colors.push(...shade(colors[j%colors.length],typeof k==="number"?k:k[j]),glow)});
    for(let n=1;n<points.length-1;n++)m.indices.push(i,i+n,i+n+1);
  }
  both(make:(s:number)=>void){make(-1);make(1)}
  // Bodywork: the same half section slides from nose to tail, and opens over each wheel.
  shell(line:Line,zs:number[],arches:[number,number,number][],o:{open?:[number,number];paint?:(j:number,z:number)=>Paint|undefined;lip?:Paint;tone?:number[];tail?:Paint}={}){
    const cuts:{z:number;low?:number}[]=zs.filter(z=>!arches.some(([c,,r])=>Math.abs(z-c)<=r+.03)).map(z=>({z}));
    for(const [c,y,r] of arches){cuts.push({z:c+r+.0001},{z:c-r-.0001});for(let i=0;i<=8;i++)cuts.push({z:c+Math.cos(i/8*Math.PI)*r,low:y+Math.sin(i/8*Math.PI)*r})}
    cuts.sort((a,b)=>b.z-a.z);
    const trimmed=({z,low}:{z:number;low?:number})=>{const p=line(z);if(low===undefined)return p;const i=p.findIndex(q=>q[1]>low),a=p[Math.max(0,i-1)],b=p[Math.max(0,i)],t=(low-a[1])/(b[1]-a[1]||1),x=a[0]+(b[0]-a[0])*Math.min(1,Math.max(0,t));return p.map((q,j)=>j<i?[x,low] as [number,number]:q)};
    const rings=cuts.map(trimmed),tone=o.tone??[.45,.8,1,1.04,1,1];
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<rings[0].length-1;j++){
      const [z,w]=[cuts[i].z,cuts[i+1].z];if(z-w<.001||o.open&&j>2&&(z+w)/2<o.open[1]&&(z+w)/2>o.open[0])continue;
      const [a,b,c,d]=[rings[i][j],rings[i][j+1],rings[i+1][j+1],rings[i+1][j]],paint=o.paint?.(j,(z+w)/2);
      this.both(s=>{const make=()=>this.blend([[s*a[0],a[1],z],[s*b[0],b[1],z],[s*c[0],c[1],w],[s*d[0],d[1],w]],[paint??"#ffffff"],[tone[j],tone[j+1],tone[j+1],tone[j]]);if(paint)make();else this.as(1,make)});
    }
    const cap=(i:number,c?:Paint)=>{const p=rings[i],z=cuts[i].z;for(let j=0;j<p.length-1;j++)this.both(s=>{const make=()=>this.m.quad([s*p[j][0],p[j][1],z],[s*p[j+1][0],p[j+1][1],z],[s*p[j+1][0],p[0][1],z],[s*p[j][0],p[0][1],z],c??"#ffffff",.96);if(c)make();else this.as(1,make)})};
    cap(0);cap(rings.length-1,o.tail);
    for(const [c,y,r] of arches)for(let i=0;i<8;i++){
      const at=(j:number,k:number,out:number):XYZ=>{const a=j/8*Math.PI,z=c+Math.cos(a)*r,low=y+Math.sin(a)*r,q=trimmed({z,low}).find(e=>e[1]>=low-.001)!;return [q[0]+out,y+Math.sin(a)*r*k,c+Math.cos(a)*r*k]};
      this.both(s=>{const f=(p:XYZ):XYZ=>[s*p[0],p[1],p[2]];this.m.quad(f(at(i,1,0)),f(at(i+1,1,0)),f(at(i+1,1,-.4)),f(at(i,1,-.4)),"#0c0f18");
        const lip=()=>{this.m.quad(f(at(i,1,.022)),f(at(i+1,1,.022)),f(at(i+1,1.12,.012)),f(at(i,1.12,.012)),o.lip??"#ffffff",1.05);this.m.quad(f(at(i,1,.022)),f(at(i+1,1,.022)),f(at(i+1,1,-.03)),f(at(i,1,-.03)),o.lip??"#ffffff",.6)};if(o.lip)lip();else this.as(1,lip)});
    }
  }
  // A patch laid on the bodywork, in short steps so it follows the curve. Each corner is [z, which panel, how far across it].
  patch(line:Line,corners:[number,number,number][],c:Paint,glow=0,off=.014,sides=[-1,1]){
    const [a,b,q,d]=corners,n=Math.ceil(Math.max(Math.abs(a[0]-b[0]),Math.abs(q[0]-d[0]))/.4),on=(u:typeof a,v:typeof a,t:number)=>u.map((e,i)=>e+(v[i]-e)*t) as typeof a;
    for(let i=0;i<n;i++)for(const s of sides)this.m.face([on(a,b,i/n),on(a,b,(i+1)/n),on(d,q,(i+1)/n),on(d,q,i/n)].map(([z,j,f])=>{const p=line(z),[a,b]=[p[j],p[j+1]],dx=b[0]-a[0],dy=b[1]-a[1],n=Math.hypot(dx,dy)||1;return [s*(a[0]+dx*f+dy/n*off),a[1]+dy*f-dx/n*off,z] as XYZ}),c,1,glow);
  }
  tube(rings:Ring[],c:Paint="#ffffff",o:{cap?:boolean;k?:number}={}){
    const p=rings.map(([z,y,w,h,cut=.3])=>{const a=w/2,b=h/2,c=Math.min(a,b)*cut*1.8;return ([[a-c,b],[a,b-c],[a,-b+c],[a-c,-b],[-a+c,-b],[-a,-b+c],[-a,b-c],[-a+c,b]] as [number,number][]).map(([q,r])=>[q,y+r,z] as XYZ)}),k=o.k??1;
    for(let i=0;i<p.length-1;i++)for(let j=0;j<8;j++){const l=(j+1)%8;this.m.quad(p[i][j],p[i][l],p[i+1][l],p[i+1][j],c,k*[1.02,.98,.78,.6,.78,.98,1.02,1.08][j])}
    if(o.cap!==false){this.m.face(p[0],c,k);this.m.face([...p[p.length-1]].reverse(),c,k*.86)}
  }
  // Tyre, bright lip, dark well and tapered spokes. The outer face looks along s.
  wheel(r:number,w:number,s:number,rim:Paint,o:{spokes?:number;hub?:Paint;knobs?:boolean;fat?:number;sides?:number;double?:boolean}={}){
    const {m}=this,n=o.sides??18,fat=o.fat??.7,p=(i:number,k:number,x:number):XYZ=>{const a=i/n*Math.PI*2;return [x,Math.sin(a)*r*k,Math.cos(a)*r*k]},h=w/2,faces=o.double?[-1,1]:[s];
    for(let i=0;i<n;i++){
      m.quad(p(i,1,-h*.72),p(i+1,1,-h*.72),p(i+1,1,h*.72),p(i,1,h*.72),"#232733",i%2?.92:o.knobs?1.35:1.02);
      for(const f of [-1,1]){m.quad(p(i,1,f*h*.72),p(i+1,1,f*h*.72),p(i+1,.93,f*h),p(i,.93,f*h),"#1a1d27");m.quad(p(i,.93,f*h),p(i+1,.93,f*h),p(i+1,fat,f*h*.96),p(i,fat,f*h*.96),"#12141c")}
      for(const f of faces){m.quad(p(i,fat,f*h*.98),p(i+1,fat,f*h*.98),p(i+1,fat*.9,f*h*.9),p(i,fat*.9,f*h*.9),rim,1.08);m.face([p(i,fat*.92,f*h*.35),p(i+1,fat*.92,f*h*.35),[f*h*.35,0,0]],"#0d1018",1.1)}
    }
    const q=o.spokes??5;for(const f of faces)for(let i=0;i<q;i++){
      const a=i/q*Math.PI*2,at=(d:number,k:number,x:number):XYZ=>[f*x,Math.sin(a+d)*r*k,Math.cos(a+d)*r*k],b=1.35/q;
      m.quad(at(-b*.55,.16,h*.98),at(b*.55,.16,h*.98),at(b*.3,fat*.91,h*.9),at(-b*.3,fat*.91,h*.9),rim,i%2?1:.94);m.quad(at(b*.55,.16,h*.98),at(b*.3,fat*.91,h*.9),at(b*.3,fat*.91,h*.4),at(b*.55,.16,h*.4),rim,.55);
    }
    for(const f of faces)m.face(Array.from({length:6},(_,i)=>[f*h*1.03,Math.sin(i/3*Math.PI)*r*.17,Math.cos(i/3*Math.PI)*r*.17] as XYZ),o.hub??coal,1.05);
  }
  four(x:number,[fz,bz]:[number,number],[fr,br]:[number,number],[fw,bw]:[number,number],rim:Paint,o:Parameters<Kit["wheel"]>[4]={}){
    for(const [side,s] of [["L",-1],["R",1]] as const){this.joint("WheelFront"+side,[s*(x-.02),fr,fz],()=>this.wheel(fr,fw,s,rim,o));this.joint("WheelBack"+side,[s*x,br,bz],()=>this.wheel(br,bw,s,rim,o))}
  }
  pipe(x:number,y:number,z:number,r:number,long:number,c:Paint=steel){
    this.m.rod([x,y,z],[x,y,z+long],r,c,8);const ring=(k:number,d:number):XYZ[]=>Array.from({length:8},(_,i)=>[x+Math.sin(i/4*Math.PI)*r*k,y+Math.cos(i/4*Math.PI)*r*k,z-d]);
    this.m.face(ring(1.12,.002),c,1.12);this.m.face(ring(.84,.006),"#0b0d14");this.m.face(ring(.46,.009),"#ff8a3a",1,230);
  }
  helm(at:XYZ,r:number,tilt:number,c:Paint=ink){
    this.joint("Helm",at,()=>{const p=(a:number):XYZ=>[Math.sin(a)*r,Math.cos(a)*r*Math.cos(tilt),Math.cos(a)*r*Math.sin(tilt)];for(let i=0;i<10;i++)this.m.rod(p(i/5*Math.PI),p((i+1)/5*Math.PI),.018,c,4);this.m.rod(p(Math.PI/2),p(-Math.PI/2),.016,steel,4);this.m.rod([0,0,0],p(Math.PI),.016,steel,4);this.m.rod([0,0,0],[0,-.2*Math.sin(tilt),.3*Math.cos(tilt)],.02,ink,4)});
  }
  seat(x:number,y:number,z:number,w:number,h:number,c:Paint,lean=.16){
    const {m}=this;this.tube([[z+.42,y,w,.13],[z,y-.02,w,.15]],c);const b=(s:number,d:number,t:number):XYZ=>[x+s*w/2*(1-t*.14),y-.05+t*h,z-t*lean+d];
    m.quad(b(-1,.06,0),b(1,.06,0),b(1,.06,1),b(-1,.06,1),c,1.05);m.quad(b(-1,-.08,0),b(1,-.08,0),b(1,-.08,1),b(-1,-.08,1),c,.78);m.quad(b(-1,.06,1),b(1,.06,1),b(1,-.08,1),b(-1,-.08,1),c,1.12);for(const s of [-1,1])m.quad(b(s,.06,0),b(s,.06,1),b(s,-.08,1),b(s,-.08,0),c,.86);
  }
  done(name:string,size:XYZ):ModelData{
    this.fill(0);const g=this.m.build();
    return {...g,name,lod:0,scale:1000,joints:this.joints,clips:{},size,bound:size,dye:Uint8Array.from(this.dye)};
  }
}
const span=(a:number,b:number,n:number)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);

// The Comet, and Duke's idea of an improvement on it.
function comet(gold:boolean):ModelData{
  const k=new Kit(),{m}=k,trim=gold?"#fff0c2":coal,stripe=gold?"#fffaf0":cream;
  const x2=curve([[2.34,.72],[1.95,.9],[1.42,.985],[.6,.945],[-.25,.95],[-1.36,1.075],[-1.95,1.055],[-2.3,.99]]),y2=curve([[2.34,.4],[1.9,.58],[1.42,.7],[.5,.635],[-.4,.7],[-1.36,.85],[-2.3,.82]]);
  const x3=curve([[2.34,.56],[1.95,.72],[1.42,.84],[.6,.78],[-.3,.8],[-1.36,.93],[-2.3,.88]]),y3=curve([[2.34,.44],[1.95,.655],[1.42,.81],[.7,.755],[-.3,.82],[-1.36,.965],[-1.95,.955],[-2.3,.95]]);
  const y4=curve([[2.34,.455],[1.95,.56],[1.42,.655],[.8,.735],[-.4,.82],[-1.36,.86],[-2,.91],[-2.3,.965]]),line:Line=z=>{const a=x2(z);return [[a-.1,.17],[a-.012,.33],[a,y2(z)],[x3(z),y3(z)],[x3(z)*.62,y4(z)],[0,y4(z)+.015]]};
  k.joint("Root",[0,0,0],()=>{
    k.shell(line,[2.34,2.18,2,.95,.65,.3,-.05,-.4,-.7,-1.9,-2.05,-2.2,-2.3],[[1.42,.35,.39],[-1.36,.39,.435]],{tail:"#0e121c",lip:gold?"#fff0c2":undefined});
    m.box(0,.27,-.02,1.3,.2,4.3,"#0c0f18");
    // Canopy: a visor of glass, a painted spine and an engine under slats.
    const A=(s:number):XYZ=>[s*.68,.775,.98],B=(s:number):XYZ=>[s*.5,1.135,.12],C=(s:number):XYZ=>[s*.46,1.16,-.52],D=(s:number):XYZ=>[s*.44,.93,-1.72],M=(s:number):XYZ=>[s*.775,.8,-.05],N=(s:number):XYZ=>[s*.74,.87,-.86];
    const a0:XYZ=[0,.79,1.12],b0:XYZ=[0,1.17,.18],c0:XYZ=[0,1.2,-.5],d0:XYZ=[0,.96,-1.76];
    k.both(s=>{
      k.blend([a0,A(s),B(s),b0],[glass[0],glass[0],glass[1],glass[2]]);k.blend([A(s),M(s),B(s)],[glass[0],glass[1],glass[2]]);k.blend([M(s),N(s),C(s),B(s)],[glass[0],glass[0],glass[1],glass[2]]);
      m.face([[s*.12,.86,1.0],[s*.2,.86,.98],[s*.37,1.1,.24],[s*.27,1.11,.24]],"#a9d8ea",1);
      k.as(1,()=>{k.blend([b0,B(s),C(s),c0],["#ffffff"],[1.06,.95,.95,1.06]);k.blend([N(s),D(s),C(s)],["#ffffff"],[.8,.9,1]);m.rod(A(s),B(s),.032,"#ffffff",4);m.rod(B(s),C(s),.026,"#ffffff",4);m.rod(C(s),D(s),.036,"#ffffff",4)});
      m.quad([0,1.19,-.52],[s*.42,1.15,-.56],[s*.4,.92,-1.7],[0,.95,-1.74],"#0b0e16");
      const f=(t:number,x:number):XYZ=>[s*x,1.2-.24*t+.03-(x>.1?.03:0),-.56-1.18*t];for(let i=0;i<6;i++){const t=.08+i*.15;k.as(gold?0:1,()=>m.quad(f(t,0),f(t,.41-.02*t),[s*(.41-.02*t),f(t,.4)[1]-.012,f(t+.085,0)[2]],[0,f(t,0)[1]-.012,f(t+.085,0)[2]],gold?trim:"#ffffff",.98))}
      // Lamps, gills, sills and mirrors.
      k.patch(line,[[2.24,2,.5],[1.66,2,.12],[1.6,2,.6],[2.16,2,1]],ink);k.patch(line,[[2.2,2,.62],[1.72,2,.3],[1.69,2,.5],[2.17,2,.86]],"#fdfcff",250,.024);
      k.patch(line,[[-.42,1,.12],[-.94,1,.22],[-.9,1,.9],[-.6,1,.78]],ink);k.patch(line,[[-.62,1,.3],[-.88,1,.36],[-.87,1,.44],[-.62,1,.38]],trim,0,.03);k.patch(line,[[1.0,1,.12],[.5,1,.1],[.5,1,.24],[.98,1,.34]],ink);
      k.patch(line,[[1.05,3,.25],[1.5,3,.35],[1.44,3,.75],[1.08,3,.7]],ink);
      m.box(s*.95,.165,.02,.12,.07,1.95,trim);k.as(1,()=>{m.box(s*.99,.86,.6,.2,.1,.13,"#ffffff",s*.2,0,true);m.rod([s*.78,.79,.62],[s*.96,.84,.61],.022,"#ffffff",4)});m.quad([s*.91,.82,.53],[s*1.07,.82,.55],[s*1.07,.9,.55],[s*.91,.9,.53],"#bfe6f5");
      // Tail: light blade, a red hook round each corner, painted haunches and tall pipes.
      const z=-2.3;k.as(1,()=>{m.face([[s*.98,.33,z-.03],[s*.55,.33,z-.05],[s*.5,.47,z-.055],[s*.5,.63,z-.055],[s*.97,.63,z-.03]],"#ffffff",.95);m.quad([s*.98,.33,z-.03],[s*.97,.63,z-.03],[s*1.03,.63,z+.24],[s*1.02,.33,z+.24],"#ffffff",.85)});
      m.quad([0,.765,z-.05],[s*.93,.765,z-.03],[s*.93,.815,z-.03],[0,.815,z-.05],red,1.05,255);m.quad([s*.93,.765,z-.03],[s*1.045,.755,z+.26],[s*1.045,.8,z+.26],[s*.93,.815,z-.03],red,.95,255);m.quad([s*.93,.69,z-.032],[s*.87,.69,z-.034],[s*.87,.765,z-.034],[s*.93,.765,z-.032],red,.95,255);m.quad([s*.93,.69,z-.032],[s*.6,.69,z-.04],[s*.6,.715,z-.04],[s*.93,.715,z-.032],"#c22a34",1,150);
      m.quad([0,.783,z-.054],[s*.9,.783,z-.034],[s*.9,.797,z-.034],[0,.797,z-.054],"#ffe3d6",1.1,255);k.as(1,()=>m.quad([0,.855,z-.016],[s*.985,.82,z-.012],[s*.885,.955,z-.012],[0,.985,z-.016],"#ffffff",1.02));
      for(const x of gold?[.16,.33,.5]:[.13,.31])k.pipe(s*x,.335,z-.1,gold?.07:.078,.25,gold?"#ffe08a":steel);
      m.quad([s*.98,.2,z],[s*.55,.16,z+.22],[s*.5,.33,z-.02],[s*.98,.33,z-.02],"#12151f");for(const x of [.62,.76,.9])m.quad([s*x,.33,z-.07],[s*x,.14,z-.09],[s*x,.13,z+.3],[s*x,.33,z+.3],trim,.9);
    });
    m.box(0,.565,-2.34,.98,.27,.05,"#0b0d14");for(const y of [.425,.7])m.box(0,y,-2.36,.9,.018,.03,trim);
    // Nose: a blade under a wide mouth.
    m.box(0,.155,2.2,1.66,.045,.5,trim);m.box(0,.285,2.33,1.1,.17,.05,"#0a0d15");for(const x of [-.34,0,.34])m.box(x,.29,2.36,.02,.14,.03,trim);k.both(s=>m.box(s*.64,.3,2.28,.18,.13,.1,"#0a0d15",s*.4));
    for(const s of [-1,1])for(const [from,to] of [[2.3,1.1],[-1.78,-2.28]] as const)for(let i=0;i<5;i++){const z=from+(to-from)*i/5,w=from+(to-from)*(i+1)/5,y=(q:number)=>y4(q)+.024;m.quad([s*.07,y(z),z],[s*.2,y(z)-.004,z],[s*.2,y(w)-.004,w],[s*.07,y(w),w],stripe)}
    for(const s of [-1,1])m.quad([s*.07,1.19,.16],[s*.2,1.176,.15],[s*.2,1.198,-.48],[s*.07,1.212,-.49],stripe);
    if(gold){
      // Duke never met a fin he did not order twice.
      k.both(s=>{k.as(1,()=>{const p=(x:number,y:number,z:number):XYZ=>[s*x,y,z];m.quad(p(.93,.93,-.9),p(.98,1.0,-1.6),p(1.0,1.46,-2.5),p(.95,.95,-2.28),"#ffffff",1.04);m.quad(p(.85,.93,-.9),p(.9,1.0,-1.6),p(.96,1.46,-2.5),p(.87,.95,-2.28),"#ffffff",.84);m.quad(p(.93,.93,-.9),p(.85,.93,-.9),p(.96,1.46,-2.5),p(1.0,1.46,-2.5),"#ffffff",1.12)});m.quad([s*.87,.96,-2.29],[s*.95,.96,-2.29],[s*1.0,1.44,-2.5],[s*.96,1.44,-2.5],red,1,255);
        k.pipe(s*1.05,.27,-.86,.045,1.5,"#ffe08a");m.box(s*.8,.1,0,.05,.02,2.2,"#ff5fd0",0,255)});
      m.cylinder(0,.7,2.02,.05,.1,"#fff0c2",6,.03);for(let i=0;i<5;i++){const a=i/5*Math.PI*2;m.cylinder(Math.sin(a)*.05,.79,2.02+Math.cos(a)*.05,.018,.08,"#fff0c2",4,0)}
      k.as(1,()=>k.tube([[.1,1.24,.34,.1],[-.5,1.25,.38,.16]],"#ffffff"));m.quad([-.13,1.21,.106],[.13,1.21,.106],[.13,1.275,.106],[-.13,1.275,.106],"#0a0d15");
    }else{
      k.both(s=>{m.quad([s*.5,.94,-2.0],[s*.5,1.23,-2.12],[s*.5,1.23,-2.28],[s*.5,.94,-2.18],ink);m.quad([s*.53,.94,-2.0],[s*.53,1.23,-2.12],[s*.53,1.23,-2.28],[s*.53,.94,-2.18],ink,.8);k.as(1,()=>m.quad([s*1.04,1.14,-1.98],[s*1.06,1.12,-2.46],[s*1.06,1.34,-2.46],[s*1.04,1.3,-2.04],"#ffffff",.96))});
      k.as(1,()=>{const w=(x:number,y:number,z:number):XYZ=>[x,y,z];m.quad(w(-1.05,1.22,-2.02),w(1.05,1.22,-2.02),w(1.05,1.285,-2.42),w(-1.05,1.285,-2.42),"#ffffff",1.08);m.quad(w(-1.05,1.2,-2.02),w(1.05,1.2,-2.02),w(1.05,1.235,-2.42),w(-1.05,1.235,-2.42),"#ffffff",.66);m.quad(w(-1.05,1.2,-2.02),w(1.05,1.2,-2.02),w(1.05,1.22,-2.02),w(-1.05,1.22,-2.02),"#ffffff",1)});
      m.quad([-1.05,1.235,-2.421],[1.05,1.235,-2.421],[1.05,1.285,-2.421],[-1.05,1.285,-2.421],ink);m.quad([-.5,1.247,-2.425],[.5,1.247,-2.425],[.5,1.273,-2.425],[-.5,1.273,-2.425],red,1,255);
    }
  });
  k.four(.885,[1.42,-1.36],[.35,.39],[.28,.37],gold?"#ffe9a8":"#e4e9f2",{spokes:gold?9:5,hub:gold?"#ff5fd0":"#ff5a3c",fat:.74});
  return k.done(gold?"gold":"comet",[2.18,1.3,4.7]);
}
// A long low cruiser with the roof down for good.
function convertible():ModelData{
  const k=new Kit(),{m}=k,hide="#fff0dc",x2=curve([[2.16,.84],[1.7,.95],[.6,.98],[-.8,.98],[-1.7,.97],[-2.2,.86]]),y3=curve([[2.16,.68],[1.5,.76],[.6,.8],[-.6,.8],[-1.4,.86],[-2.2,.98]]);
  const line:Line=z=>{const a=x2(z),y=y3(z);return [[a-.07,.24],[a,.42],[a,y-.12],[a-.07,y],[a*.6,y-.005+(z<-1.2?-.07*(-z-1.2):0)],[0,y+.02+(z<-1.2?-.08*(-z-1.2):0)]]};
  k.joint("Root",[0,0,0],()=>{
    k.shell(line,[2.16,1.95,.8,.62,.2,-.2,-.6,-.88,-1.8,-2,-2.2],[[1.3,.35,.4],[-1.3,.35,.4]],{open:[-.89,.63]});
    m.box(0,.3,0,1.36,.16,4,"#0c0f18");m.box(0,.4,-.13,1.7,.04,1.5,"#7a3b35");
    k.both(s=>{m.quad([s*.92,.8,.62],[s*.92,.8,-.88],[s*.86,.4,-.88],[s*.86,.4,.62],hide,.8);m.quad([s*.915,.805,.62],[s*.915,.805,-.88],[s*.8,.815,-.88],[s*.8,.815,.62],hide,1.08);m.quad([s*.8,.815,.62],[s*.8,.815,-.88],[s*.8,.42,-.88],[s*.8,.42,.62],hide,.74);
      k.patch(line,[[1.98,1,.95],[-2.1,1,.95],[-2.1,1,1],[1.98,1,1]],"#e8eef5",0,.012);k.patch(line,[[.82,1,.42],[-.82,1,.42],[-.82,1,.52],[.82,1,.52]],cream,0,.01);m.box(s*.99,.7,-.2,.03,.03,.16,steel);
      m.cylinder(s*.95,.9,.62,.02,.12,steel,4);m.box(s*.98,.96,.62,.13,.09,.06,steel);
      for(const x of [.72,.5]){const r=.088;m.face(Array.from({length:8},(_,i)=>[s*x+Math.sin(i/4*Math.PI)*r*1.2,.58+Math.cos(i/4*Math.PI)*r*1.2,2.166] as XYZ),steel);m.face(Array.from({length:8},(_,i)=>[s*x+Math.sin(i/4*Math.PI)*r,.58+Math.cos(i/4*Math.PI)*r,2.172] as XYZ),"#fff6da",1,250)}
      const fin=(x:number,y:number,z:number):XYZ=>[s*x,y,z];k.as(1,()=>{m.face([fin(.9,.84,-1.05),fin(.93,1.14,-2.3),fin(.86,.95,-2.2)],"#ffffff",1.05);m.face([fin(.8,.84,-1.05),fin(.9,1.14,-2.3),fin(.78,.9,-2.2)],"#ffffff",.85);m.quad(fin(.9,.84,-1.05),fin(.8,.84,-1.05),fin(.9,1.14,-2.3),fin(.93,1.14,-2.3),"#ffffff",1.12)});
      for(const y of [.88,.7])k.both(()=>m.cylinder(s*.82,y,-2.22,.06,.02,steel,6));m.box(s*.8,.86,-2.215,.13,.13,.04,red,0,255);m.box(s*.8,.7,-2.215,.13,.13,.04,red,0,255);k.pipe(s*.6,.27,-2.26,.045,.3);
      m.rod([s*.82,.83,.68],[s*.7,1.24,.38],.026,"#e8eef5",5);m.rod([s*.3,.93,.62],[s*.42,1.18,.44],.008,"#d8f4ff",3);m.rod([s*.38,.93,.62],[s*.5,1.18,.44],.008,"#d8f4ff",3)});
    m.rod([-.7,1.24,.38],[.7,1.24,.38],.026,"#e8eef5",5);m.rod([-.82,.83,.68],[.82,.83,.68],.02,"#e8eef5",4);
    m.quad([-.8,.82,.63],[.8,.82,.63],[.8,.78,.42],[-.8,.78,.42],"#7a3b35",1.1);m.quad([-.8,.78,.42],[.8,.78,.42],[.8,.5,.5],[-.8,.5,.5],"#7a3b35",.8);m.box(0,1.16,.42,.2,.06,.02,ink);
    m.quad([-.8,.82,-.88],[.8,.82,-.88],[.8,.42,-.84],[-.8,.42,-.84],hide,.72);k.both(s=>k.seat(s*.36,.5,-.52,.54,.44,hide));k.tube([[-.89,.81,1.5,.1],[-1.14,.84,1.4,.1]],hide);
    m.box(0,.43,2.19,1.86,.12,.12,"#dfe6ee",0,0,true);m.box(0,.43,-2.24,1.8,.12,.12,"#dfe6ee",0,0,true);m.box(0,.6,2.165,.66,.15,.02,ink);for(const y of [.56,.6,.64])m.box(0,y,2.178,.64,.014,.02,steel);
    m.box(0,.67,-2.2,.94,.27,.04,ink);
  });
  k.four(.84,[1.3,-1.3],[.35,.35],[.24,.24],"#f4f6fa",{spokes:8,hub:"#ff5a3c",fat:.62});k.helm([.36,.92,.3],.17,.5,cream);
  return k.done("convertible",[2,1.3,4.5]);
}
function buggy():ModelData{
  const k=new Kit(),{m}=k,pipe="#fff3dc",x=curve([[1.75,.3],[1.2,.52],[.5,.68],[-.9,.7],[-1.5,.56]]),y=curve([[1.75,.7],[1.2,.88],[.6,.88],[-.8,.8],[-1.5,.82]]),line:Line=z=>[[x(z)-.12,.42],[x(z),.54],[x(z),y(z)-.14],[x(z)-.1,y(z)],[x(z)*.5,y(z)+.02],[0,y(z)+.035]];
  k.joint("Root",[0,0,0],()=>{
    k.shell(line,[1.75,1.5,1.2,.9,.6,.4,0,-.4,-.75,-1.1,-1.5],[],{open:[-.76,.41]});
    m.box(0,.5,-.18,1.24,.06,1.2,coal);k.both(s=>{m.quad([s*.6,.82,.4],[s*.6,.8,-.75],[s*.56,.5,-.75],[s*.56,.5,.4],coal,.9);k.seat(s*.3,.6,-.52,.46,.5,"#ff7a45",.14)});
    m.quad([-.58,.88,.41],[.58,.88,.41],[.56,.5,.45],[-.56,.5,.45],coal,1.1);
    for(const z of [1.0,1.22,1.44])m.quad([-.075,y(z)+.042,z+.08],[.075,y(z)+.042,z+.08],[.075,y(z)+.046,z-.06],[-.075,y(z)+.046,z-.06],cream);
    k.both(s=>{
      const a:XYZ=[s*.64,.86,.55],b:XYZ=[s*.54,1.74,.14],c:XYZ=[s*.54,1.74,-.72],d:XYZ=[s*.6,.82,-1.4];
      m.rod(a,b,.036,pipe);m.rod(b,c,.036,pipe);m.rod(c,d,.036,pipe);m.rod([s*.66,.8,-.72],c,.032,pipe);m.rod([s*.7,.5,1.0],[s*.78,.46,.55],.035,coal);m.rod([s*.78,.46,.55],[s*.78,.46,-.6],.045,coal);m.rod([s*.78,.46,-.6],[s*.66,.52,-.95],.035,coal);
      for(const z of [1.12,-1.12]){m.rod([s*.3,.56,z+.1],[s*.76,.44,z],.03,coal,4);m.rod([s*.3,.56,z-.1],[s*.76,.44,z],.03,coal,4);m.rod([s*.46,.98,z*.9],[s*.7,.5,z],.045,"#ffb52e",6)}
      const f=(r:number,q:number):XYZ[]=>Array.from({length:8},(_,i)=>[s*.27+Math.sin(i/4*Math.PI)*r,.86+Math.cos(i/4*Math.PI)*r,q]);m.rod([s*.27,.86,1.42],[s*.27,.86,1.64],.13,coal,8);m.face(f(.13,1.645),steel);m.face(f(.105,1.652),"#fff6da",1,250);
      m.box(s*.5,.76,-1.53,.16,.11,.05,red,0,255);m.box(s*.5,.76,-1.51,.2,.15,.04,ink);m.box(s*.26,1.88,-.1,.36,.13,.2,s<0?"#ff3b3b":"#3b7bff",0,254);
      for(let i=0;i<3;i++)m.cylinder(s*.13,.98,-.98-i*.15,.045,.11,steel,6,.06);k.pipe(s*.24,.92,-1.78,.055,.5);m.rod([s*.18,.86,-1.1],[s*.24,.92,-1.3],.045,steel,6);
    });
    m.rod([-.54,1.74,.14],[.54,1.74,.14],.036,pipe);m.rod([-.54,1.74,-.72],[.54,1.74,-.72],.036,pipe);m.box(0,1.795,-.1,1.02,.05,.26,coal);m.rod([-.6,.52,1.74],[.6,.52,1.74],.05,pipe,6);k.both(s=>m.rod([s*.3,.52,1.74],[s*.24,.7,1.66],.035,pipe,4));
    m.box(0,.87,-1.14,.42,.2,.56,"#8fa3b0");m.box(0,.97,-1.14,.12,.05,.5,"#ff5a3c");m.box(0,.57,-1.56,.78,.25,.05,ink);
  });
  k.four(.92,[1.12,-1.12],[.42,.44],[.3,.36],"#ffb52e",{knobs:true,fat:.58,spokes:6,hub:cream});k.helm([.3,.98,.26],.16,.45);
  return k.done("buggy",[2.2,1.95,3.6]);
}
function cart():ModelData{
  const k=new Kit(),{m}=k,line:Line=z=>{const a=curve([[1.2,.44],[.9,.6],[.2,.64],[-1.2,.62]])(z),y=curve([[1.2,.5],[.95,.78],[.55,.86],[.45,.86]])(z);return [[a-.04,.24],[a,.34],[a,Math.max(.44,y-.16)],[a-.07,y],[a*.5,y+.02],[0,y+.03]]};
  k.joint("Root",[0,0,0],()=>{
    k.shell(line,[1.2,.5,.46],[[.84,.26,.3]]);k.as(1,()=>{k.tube([[.5,.33,1.26,.16],[-1.2,.33,1.26,.16]],"#ffffff");k.tube([[-.28,.5,1.2,.3],[-1.2,.5,1.2,.3]],"#ffffff")});m.box(0,.42,.12,1.18,.02,.72,coal);
    k.seat(0,.7,-.44,1.14,.46,cream,.12);
    k.both(s=>{m.rod([s*.54,.86,.52],[s*.5,2.04,.36],.022,steel,5);m.rod([s*.54,.64,-.86],[s*.5,2.04,-.9],.022,steel,5);m.box(s*.4,.66,1.13,.17,.1,.05,"#fff6da",s*.35,250);m.box(s*.5,.5,-1.215,.12,.09,.03,red,0,255);m.rod([s*.6,.86,-.4],[s*.6,.86,-.02],.02,steel,4)});
    const p=(i:number,z:number,y:number):XYZ=>[-.66+i*.22,y-.05*Math.abs(i-3)/3,z];for(let i=0;i<6;i++){m.quad(p(i,.62,2.08),p(i+1,.62,2.08),p(i+1,-1.05,2.08),p(i,-1.05,2.08),i%2?cream:"#ff5a3c",1.04);for(const z of [.62,-1.05])m.face([p(i,z,2.08),p(i+1,z,2.08),p(i+1,z,1.98),[p(i,z,0)[0]+.11,1.94,z],p(i,z,1.98)],i%2?cream:"#ff5a3c",.94)}
    for(const [x,c] of [[-.4,"#3a6fd0"],[-.06,"#2fa6a0"]] as const){m.cylinder(x,.88,-1.06,.13,.5,c,8,.14);for(const [a,h] of [[-.05,.32],[.04,.4],[.01,.26]]){m.rod([x+a,1.1,-1.06],[x+a*2.4,1.08+h,-1.1],.012,steel,3);m.box(x+a*2.4,1.09+h,-1.07,.05,.05,.1,ink)}}
    m.box(0,.5,-1.21,.72,.24,.04,ink);
  });
  k.four(.58,[.84,-.8],[.26,.26],[.2,.22],cream,{spokes:5,fat:.62,sides:14,hub:"#ff5a3c"});k.helm([.29,1.02,.16],.15,.6);
  return k.done("cart",[1.4,2,2.5]);
}
function racer():ModelData{
  const k=new Kit(),{m}=k,x=curve([[2.5,.14],[1.7,.24],[.8,.36],[.35,.44],[-.4,.44],[-1.4,.28],[-2,.16]]),y=curve([[2.5,.36],[1.7,.52],[.8,.7],[.35,.74],[-.4,.74],[-1.4,.62],[-2,.5]]),line:Line=z=>[[x(z)-.03,.16],[x(z),.26],[x(z),y(z)-.14],[x(z)-.06,y(z)],[x(z)*.4,y(z)+.02],[0,y(z)+.03]];
  k.joint("Root",[0,0,0],()=>{
    k.shell(line,[2.5,2.2,1.8,1.3,.8,.5,.35,0,-.35,-.8,-1.4,-2],[],{open:[-.36,.51]});m.box(0,.14,-.3,1.3,.05,3.2,ink);m.box(0,.32,.05,.7,.05,.86,ink);k.both(s=>m.quad([s*.37,.73,.5],[s*.37,.73,-.35],[s*.34,.3,-.35],[s*.34,.3,.5],ink));m.quad([-.36,.74,-.35],[.36,.74,-.35],[.34,.3,-.3],[-.34,.3,-.3],ink);
    k.as(1,()=>{k.tube([[-.36,.98,.3,.3],[-.7,.96,.32,.34],[-1.7,.66,.1,.12]],"#ffffff");k.both(s=>{const p=(a:number,b:number,c:number):XYZ=>[s*a,b,c];m.quad(p(.42,.58,.2),p(.84,.5,.05),p(.8,.5,-1.0),p(.36,.56,-1.4),"#ffffff",1.05);m.quad(p(.84,.5,.05),p(.8,.5,-1.0),p(.8,.18,-1.0),p(.86,.18,.05),"#ffffff",.9);m.quad(p(.8,.5,-1.0),p(.36,.56,-1.4),p(.36,.18,-1.4),p(.8,.18,-1.0),"#ffffff",.8);
      m.quad(p(1.02,.12,2.2),p(1.02,.12,2.62),p(1.02,.36,2.56),p(1.02,.36,2.2),"#ffffff");m.quad(p(.92,.82,-1.95),p(.92,.82,-2.42),p(.92,1.2,-2.42),p(.92,1.2,-2.0),"#ffffff",.95)});
      m.box(0,.19,2.42,2.02,.035,.32,"#ffffff");m.box(0,1.13,-2.2,1.84,.04,.4,"#ffffff",0,0,true)});
    m.box(0,.25,2.26,1.96,.025,.16,cream);m.quad([-.1,.88,-.355],[.1,.88,-.355],[.1,1.08,-.355],[-.1,1.08,-.355],"#0a0d15");m.box(0,1.0,-2.42,1.84,.2,.03,ink);m.quad([-.92,1.12,-2.425],[.92,1.12,-2.425],[.92,1.15,-2.425],[-.92,1.15,-2.425],red,1,255);
    k.both(s=>{m.quad([s*.43,.24,.21],[s*.82,.22,.06],[s*.82,.46,.06],[s*.43,.54,.21],"#0a0d15");m.rod([s*.3,.8,-1.98],[s*.3,1.1,-2.14],.03,ink,4);for(const [z,r] of [[1.55,.4],[-1.5,.43]]){m.rod([s*.2,.5,z+.16],[s*.86,r,z],.022,ink,4);m.rod([s*.2,.36,z-.18],[s*.86,r-.05,z],.022,ink,4)}m.rod([s*.34,.78,.5],[s*.46,.84,.42],.014,ink,3);k.as(1,()=>m.box(s*.52,.87,.42,.14,.07,.05,"#ffffff"));k.pipe(s*.1,.5,-2.14,.05,.3)});
    k.patch(line,[[1.9,2,.1],[1.2,2,.1],[1.2,2,.9],[1.9,2,.9]],cream,0,.01);m.box(0,.36,-2.12,.12,.09,.04,red,0,255);m.box(0,.72,-1.98,.5,.05,.05,ink);
  });
  k.four(.98,[1.55,-1.5],[.4,.43],[.32,.42],"#ffc64a",{fat:.6,spokes:7,hub:red});k.helm([0,.78,.42],.13,.35);
  return k.done("racer",[2.3,1.25,5.1]);
}
// Forks, bars and lamp share one joint, so hands always follow the steering.
function moto():ModelData{
  const k=new Kit(),{m}=k,axle=.35;
  k.joint("Root",[0,0,0],()=>{
    k.as(1,()=>{k.tube([[.4,.86,.16,.16],[.28,.89,.34,.26],[.04,.885,.36,.25],[-.14,.83,.2,.15]],"#ffffff");k.tube([[-.42,.86,.24,.1],[-.72,.95,.25,.13],[-.98,1.03,.12,.07]],"#ffffff");k.tube([[.34,.36,.12,.18],[.1,.27,.24,.16],[-.28,.27,.22,.14]],"#ffffff");k.both(s=>m.face([[s*.17,.78,.36],[s*.21,.72,.02],[s*.2,.5,.2],[s*.17,.52,.42]],"#ffffff",.92))});
    k.tube([[.0,.84,.2,.08],[-.2,.835,.3,.11],[-.5,.86,.27,.1],[-.72,.97,.2,.08]],"#2a2030",{k:1.1});for(const x of [-.06,.06])m.quad([x-.022,1.02,.26],[x+.022,1.02,.26],[x+.022,1.014,.04],[x-.022,1.014,.04],cream);
    m.box(0,.5,-.04,.26,.3,.4,"#2b3040");m.box(0,.66,.1,.22,.16,.2,steel);for(const y of [.6,.65,.7])m.box(0,y,.1,.27,.018,.24,"#e8eef5");k.both(s=>{m.rod([s*.1,.47,-.06],[s*.165,.47,-.06],.1,steel,10);m.rod([s*.16,.47,-.06],[s*.17,.47,-.06],.06,"#ff5a3c",8);
      m.rod([s*.1,.42,-.2],[s*.115,axle,-.74],.034,coal,5);m.rod([s*.09,.84,-.5],[s*.1,.52,-.24],.022,coal,4);m.rod([s*.13,.36,-.14],[s*.29,.36,-.14],.022,steel,5);m.rod([s*.07,.9,.34],[s*.09,.3,.24],.024,coal,4)});
    m.rod([0,.76,-.36],[0,.44,-.42],.055,"#ffc22e",7);m.rod([.1,.62,.2],[.16,.32,.24],.036,steel,6);m.rod([.16,.32,.24],[.18,.3,-.2],.036,steel,6);m.rod([.18,.3,-.2],[.21,.46,-.62],.05,steel,7);k.pipe(.225,.535,-.92,.062,.32,"#5a6478");
    const f=(a:number,r:number,x:number):XYZ=>[x,axle+Math.sin(a)*r,-.74+Math.cos(a)*r];for(let i=0;i<4;i++){const a=.5+i*.42,b=a+.42;m.quad(f(a,.41,-.11),f(a,.41,.11),f(b,.41,.11),f(b,.41,-.11),coal,1.1)}
    m.rod([0,.98,-.9],[0,.76,-1.04],.025,ink,4);m.quad([-.24,.86,-1.012],[.24,.86,-1.012],[.24,.7,-1.05],[-.24,.7,-1.05],ink);m.box(0,.985,-.985,.2,.05,.03,red,0,255);k.both(s=>{m.rod([s*.1,.95,-.92],[s*.2,.93,-.96],.012,ink,3);m.box(s*.21,.93,-.97,.05,.05,.05,"#ff9a3a",0,160)});
  });
  const fork=k.joint("Fork",[0,.98,.36],()=>{
    k.both(s=>{m.rod([s*.1,.02,-.02],[s*.1,-.34,.18],.034,"#ffc64a",6);m.rod([s*.1,-.34,.18],[s*.1,axle-.98,.38],.024,steel,6);m.rod([s*.04,.03,-.03],[s*.1,.14,-.06],.018,steel,4);m.rod([s*.1,.14,-.06],[s*.33,.12,-.15],.018,steel,5);m.rod([s*.21,.13,-.1],[s*.34,.12,-.153],.027,ink,6);m.rod([s*.24,.14,-.1],[s*.3,.3,-.08],.01,ink,3);m.box(s*.31,.33,-.08,.12,.07,.03,ink)});
    m.box(0,.02,-.02,.27,.04,.09,coal);m.box(0,-.12,.05,.27,.05,.09,coal);
    k.as(1,()=>{k.tube([[.24,-.02,.17,.2],[.12,.02,.3,.32],[.02,.04,.24,.26]],"#ffffff");const f=(a:number,x:number):XYZ=>[x,axle-.98+Math.sin(a)*.4,.38+Math.cos(a)*.4];for(let i=0;i<5;i++){const a=.55+i*.4,b=a+.4;m.quad(f(a,-.1),f(a,.1),f(b,.1),f(b,-.1),"#ffffff",1.04)}});
    m.quad([-.1,.17,.1],[.1,.17,.1],[.07,.3,.0],[-.07,.3,.0],"#26405c",1.2);const l=(r:number,z:number):XYZ[]=>Array.from({length:8},(_,i)=>[Math.sin(i/4*Math.PI)*r,-.02+Math.cos(i/4*Math.PI)*r,z]);m.face(l(.095,.244),steel);m.face(l(.075,.25),"#fff6da",1,250);
  });
  k.joint("WheelFront",[0,axle-.98,.38],()=>k.wheel(axle,.17,1,"#ffc64a",{double:true,spokes:7,fat:.7,sides:16}),fork);k.joint("WheelBack",[0,axle,-.74],()=>k.wheel(axle,.22,1,"#ffc64a",{double:true,spokes:7,fat:.7,sides:16}));
  return k.done("moto",[.8,1.3,2.2]);
}
function bmx():ModelData{
  const k=new Kit(),{m}=k,r=.3,rim="#ffc22e",spin=(z=0)=>{
    const n=14,p=(i:number,q:number,x:number):XYZ=>[x,Math.sin(i/n*Math.PI*2)*q,Math.cos(i/n*Math.PI*2)*q+z];
    for(let i=0;i<n;i++){m.quad(p(i,r,-.028),p(i+1,r,-.028),p(i+1,r,.028),p(i,r,.028),"#232733",i%2?.9:1.2);for(const s of [-1,1]){m.quad(p(i,r,s*.028),p(i+1,r,s*.028),p(i+1,r*.86,s*.03),p(i,r*.86,s*.03),"#171a24");m.quad(p(i,r*.86,s*.026),p(i+1,r*.86,s*.026),p(i+1,r*.78,s*.02),p(i,r*.78,s*.02),rim)}m.quad(p(i,r*.78,-.02),p(i+1,r*.78,-.02),p(i+1,r*.78,.02),p(i,r*.78,.02),rim,.8);if(i%2)m.rod([0,0,z],p(i,r*.8,0),.007,steel,3)}
    m.rod([-.06,0,z],[.06,0,z],.03,steel,6);
  };
  k.joint("Root",[0,0,0],()=>{
    k.as(1,()=>{const t=(a:XYZ,b:XYZ,w=.024)=>m.rod(a,b,w,"#ffffff",6);t([0,.76,.3],[0,.33,-.03],.028);t([0,.8,.29],[0,.62,-.2]);t([0,.33,-.03],[0,.66,-.21]);k.both(s=>{t([s*.05,.33,-.05],[s*.06,r,-.47],.015);t([s*.03,.6,-.2],[s*.06,r,-.47],.013)});m.rod([0,.86,.265],[0,.72,.315],.036,"#ffffff",6)});
    m.rod([0,.64,-.2],[0,.72,-.225],.016,steel,5);k.tube([[-.06,.76,.07,.05],[-.2,.755,.13,.06],[-.34,.775,.16,.06]],ink);k.both(s=>m.rod([s*.07,r,-.47],[s*.17,r,-.47],.025,steel,6));
    m.rod([0,.74,-.3],[0,.7,-.55],.016,steel,4);m.quad([-.2,.76,-.55],[.2,.76,-.55],[.2,.62,-.585],[-.2,.62,-.585],ink);m.box(0,.785,-.55,.1,.04,.02,red,0,255);
  });
  const fork=k.joint("Fork",[0,.8,.29],()=>{
    k.both(s=>{m.rod([s*.045,-.08,.03],[s*.045,r-.8,.19],.018,"#f4f6fa",5);m.rod([s*.03,.07,-.02],[s*.13,.26,-.05],.014,steel,5);m.rod([s*.13,.26,-.05],[s*.29,.27,-.1],.014,steel,5);m.rod([s*.18,.268,-.07],[s*.3,.27,-.103],.022,"#ff5a3c",6)});m.rod([-.11,.21,-.045],[.11,.21,-.045],.012,steel,4);m.rod([0,-.1,.035],[0,.08,-.025],.022,steel,5);
    k.as(1,()=>m.box(0,.17,-.02,.2,.13,.02,"#ffffff"));
  });
  k.joint("WheelFront",[0,r-.8,.19],()=>spin(),fork);k.joint("WheelBack",[0,r,-.47],()=>spin());
  k.joint("Crank",[0,.33,-.03],()=>{m.rod([.045,0,0],[.055,0,0],.085,rim,10);for(const s of [-1,1]){m.rod([s*.05,0,0],[s*.07,-s*.15,0],.014,steel,4);m.box(s*.13,-s*.15,0,.11,.025,.09,ink)}});
  return k.done("bmx",[.62,1.1,1.6]);
}
function jetski():ModelData{
  const k=new Kit(),{m}=k,w=curve([[1.6,.06],[1.2,.34],[.5,.58],[-.6,.62],[-1.4,.55]]),top=curve([[1.6,.62],[1,.52],[.2,.4],[-.6,.34],[-1.4,.34]]),low=curve([[1.6,.46],[1,.02],[.3,-.2],[-1.4,-.22]]);
  const line:Line=z=>[[0,low(z)],[w(z)*.72,low(z)+(top(z)-low(z))*.3],[w(z),top(z)-.05],[w(z)+.015,top(z)+.03],[w(z)*.7,top(z)+.05],[0,top(z)+.07]];
  k.joint("Root",[0,0,0],()=>{
    k.shell(line,[1.6,1.4,1.15,.85,.5,.1,-.4,-.9,-1.4],[],{paint:j=>j===2?ink:j===1?undefined:j===0?cream:"#f4efe2",tone:[.7,.9,1,1,.95,1],tail:coal});
    k.both(s=>{k.patch(line,[[1.1,1,.55],[-1.3,1,.5],[-1.3,1,.72],[.95,1,.78]],cream);m.quad([s*.2,.42,.35],[s*.48,.42,.3],[s*.5,.4,-1.2],[s*.2,.4,-1.2],coal,1.15);m.box(s*.3,.3,-1.41,.13,.08,.03,red,0,255)});
    k.as(1,()=>{k.tube([[1.25,.6,.24,.12],[.85,.68,.5,.3],[.42,.74,.52,.42],[.18,.7,.4,.42]],"#ffffff");k.tube([[-.72,.62,.36,.34],[-1.02,.62,.42,.36]],"#ffffff")});
    k.tube([[.2,.66,.24,.36],[-.1,.63,.34,.42],[-.6,.66,.36,.44],[-.86,.72,.34,.36]],"#2a2030",{k:1.1});k.tube([[-.56,.86,.26,.06],[-.84,.9,.28,.08]],"#ff8a3c");
    m.quad([-.2,.8,.92],[.2,.8,.92],[.16,.98,.62],[-.16,.98,.62],"#26405c",1.3);m.quad([-.3,.77,-1.026],[.3,.77,-1.026],[.3,.5,-1.026],[-.3,.5,-1.026],ink);m.rod([0,.0,-1.38],[0,.0,-1.55],.1,ink,8);
  });
  k.joint("Fork",[0,.92,.34],()=>{m.rod([0,-.1,.06],[0,.08,-.04],.05,ink,6);k.as(1,()=>m.box(0,.09,-.03,.2,.07,.12,"#ffffff"));k.both(s=>{m.rod([s*.08,.09,-.04],[s*.34,.12,-.12],.018,steel,5);m.rod([s*.2,.105,-.076],[s*.35,.121,-.123],.028,"#ff8a3c",6)})});
  return k.done("jetski",[1.3,1.15,3.1]);
}
function launch():ModelData{
  const k=new Kit(),{m}=k,w=curve([[2.75,.05],[2.1,.62],[1.2,1.02],[0,1.12],[-2.2,1.08]]),top=curve([[2.75,1.0],[1.6,.9],[.2,.8],[-2.2,.74]]),low=curve([[2.75,.7],[2,.08],[1,-.24],[-2.2,-.28]]);
  const line:Line=z=>[[0,low(z)],[w(z)*.74,low(z)+(top(z)-low(z))*.32],[w(z),top(z)-.08],[w(z)+.03,top(z)+.02],[w(z)*.82,top(z)+.045],[0,top(z)+.06]];
  k.joint("Root",[0,0,0],()=>{
    k.shell(line,[2.75,2.5,2.1,1.7,1.25,.85,.4,0,-.6,-1.2,-1.55,-1.9,-2.2],[],{open:[-1.56,.86],paint:j=>j===0?cream:j===2?coal:j===3||j===4?"#fdf4e3":undefined,tone:[.7,.92,1,1,1,1],tail:"#fdf4e3"});
    m.quad([-.84,.34,.85],[.84,.34,.85],[.84,.34,-1.55],[-.84,.34,-1.55],"#c98a52",1.05);for(let i=-3;i<4;i++)m.quad([i*.22-.008,.345,.85],[i*.22+.008,.345,.85],[i*.22+.008,.345,-1.55],[i*.22-.008,.345,-1.55],"#8a5a3c");
    m.quad([-.86,.9,.85],[.86,.9,.85],[.82,.34,.85],[-.82,.34,.85],"#fdf4e3",.8);m.quad([-.92,.8,-1.55],[.92,.8,-1.55],[.84,.34,-1.55],[-.84,.34,-1.55],"#fdf4e3",.9);
    k.both(s=>{m.quad([s*w(.85)*.82,.89,.85],[s*w(-1.55)*.82,.8,-1.55],[s*w(-1.55)*.75,.34,-1.55],[s*w(.85)*.75,.34,.85],"#fdf4e3",.82);k.patch(line,[[2.1,1,.5],[-2.1,1,.5],[-2.1,1,.68],[2.0,1,.72]],cream);k.patch(line,[[2.0,1,.34],[-2.1,1,.36],[-2.1,1,.42],[1.94,1,.4]],"#ffc22e");
      m.rod([s*.1,1.12,2.5],[s*.8,1.08,1.3],.02,steel,5);m.rod([s*.8,1.08,1.3],[s*.8,.92,1.24],.018,steel,4);m.rod([s*.42,1.1,1.95],[s*.42,.96,1.95],.016,steel,4);
      m.rod([s*.8,.88,.9],[s*.68,1.26,.56],.02,steel,5);k.blend([[s*.02,.9,1.0],[s*.78,.88,.88],[s*.68,1.24,.58],[s*.02,1.28,.7]],[glass[1],glass[1],"#8cc6de","#a9dcee"]);
      // Twin outboards, set wide so the plate has the transom to itself.
      m.rod([s*.62,.74,-2.24],[s*.62,-.2,-2.42],.09,coal,6);const o=(z:number,y:number,a:number,b:number):XYZ[]=>[[s*.62-a,y-b,z],[s*.62+a,y-b,z],[s*.62+a,y+b,z],[s*.62-a,y+b,z]];const f=o(-2.22,1.0,.17,.25),g=o(-2.7,.96,.14,.19);k.as(1,()=>{for(let i=0;i<4;i++)m.quad(f[i],f[(i+1)%4],g[(i+1)%4],g[i],"#ffffff",[.6,.9,1.1,.9][i]);m.face(f,"#ffffff",.9);m.face(g,"#ffffff",.95)});m.box(s*.62,.7,-2.45,.3,.14,.48,ink,0,0,true);m.box(s*.62,1.04,-2.46,.35,.05,.4,cream,0,0,true);m.quad([s*.62-.1,.9,-2.706],[s*.62+.1,.9,-2.706],[s*.62+.1,.95,-2.706],[s*.62-.1,.95,-2.706],red,1,255)});
    m.box(0,.62,.42,.7,.56,.34,"#fdf4e3",0,0,true);k.blend([[-.33,.91,.58],[.33,.91,.58],[.33,.95,.26],[-.33,.95,.26]],[ink]);for(const x of [-.18,0,.18])m.disc(x,.958,.36,.11,.11,"#4fe3ff",8,220);
    k.tube([[-1.02,.62,1.7,.2],[-1.42,.6,1.7,.24]],"#ff8a3c");m.quad([-.85,.7,-1.42],[.85,.7,-1.42],[.82,.98,-1.56],[-.82,.98,-1.56],"#ff8a3c",1.05);m.quad([-.52,1.08,-1.64],[.52,1.08,-1.64],[.52,.77,-1.735],[-.52,.77,-1.735],ink);m.quad([-.52,1.08,-1.64],[.52,1.08,-1.64],[.52,.98,-1.56],[-.52,.98,-1.56],"#fdf4e3");k.both(s=>m.face([[s*.52,1.08,-1.64],[s*.52,.77,-1.735],[s*.52,.77,-1.5],[s*.52,.98,-1.56]],"#fdf4e3",.85));
    m.rod([-.98,.8,-2.1],[-.98,1.75,-2.24],.014,steel,4);for(const [i,c] of [[0,"#ff5a3c"],[1,cream]] as const)m.quad([-.98,1.7-i*.14,-2.23],[-.98,1.56-i*.14,-2.22],[-.86,1.52-i*.13,-2.62],[-.9,1.65-i*.13,-2.64],c);
  });
  k.helm([0,1.06,.16],.17,.75,cream);
  return k.done("launch",[2.3,1.8,5.4]);
}
// A low-wing floatplane with an open cockpit. Twin fins leave a frame for the plate.
function plane():ModelData{
  const k=new Kit(),{m}=k,w=curve([[2.7,.62],[1.8,.68],[.4,.62],[-1.6,.4],[-4,.13]]),top=curve([[2.7,2.02],[1.4,2.12],[.4,2.05],[-1.6,1.98],[-4,1.86]]),low=curve([[2.7,1.02],[1.6,.95],[.2,.95],[-1.8,1.2],[-4,1.6]]);
  const line:Line=z=>{const a=low(z),b=top(z),h=b-a;return [[w(z)*.4,a],[w(z)*.92,a+h*.24],[w(z),a+h*.6],[w(z)*.8,b-h*.1],[w(z)*.42,b],[0,b+.02]]};
  k.joint("Root",[0,0,0],()=>{
    k.shell(line,[2.7,2.2,1.7,1.2,.85,.5,.2,-.12,-.6,-1.2,-1.9,-2.7,-3.4,-4],[],{open:[-.13,.86],tone:[.6,.8,1,1.04,1.06,1.08]});
    const ring=(r:number,z:number):XYZ[]=>Array.from({length:12},(_,i)=>[Math.sin(i/6*Math.PI)*r,1.53+Math.cos(i/6*Math.PI)*r,z]);const a=ring(.68,2.65),b=ring(.72,2.9),c=ring(.6,3.3);
    for(let i=0;i<12;i++){const j=(i+1)%12;m.quad(a[i],a[j],b[j],b[i],"#ffc22e",i>2&&i<9?.8:1.05);m.quad(b[i],b[j],c[j],c[i],"#ffc22e",i>2&&i<9?.76:1.1)}m.face(ring(.58,3.28),"#12151f");for(let i=0;i<7;i++){const q=i/7*Math.PI*2;m.rod([Math.sin(q)*.18,1.53+Math.cos(q)*.18,3.3],[Math.sin(q)*.5,1.53+Math.cos(q)*.5,3.3],.07,steel,5)}
    m.quad([-.5,1.3,.86],[.5,1.3,.86],[.5,1.3,-.12],[-.5,1.3,-.12],ink);k.both(s=>{m.quad([s*.5,2.0,.86],[s*.5,1.97,-.12],[s*.46,1.3,-.12],[s*.46,1.3,.86],"#7a3b35",.9);k.blend([[0,2.1,1.12],[s*.42,2.06,.96],[s*.36,2.36,.78],[0,2.42,.86]],[glass[1],glass[1],"#8cc6de","#a9dcee"]);m.rod([s*.42,2.06,.96],[s*.36,2.36,.78],.018,steel,4)});
    m.quad([-.5,2.03,-.12],[.5,2.03,-.12],[.46,1.3,-.12],[-.46,1.3,-.12],"#7a3b35",.8);m.quad([-.44,2.04,.86],[.44,2.04,.86],[.44,1.5,.86],[-.44,1.5,.86],ink);k.as(1,()=>k.tube([[-.12,2.1,.6,.22,.4],[-.9,2.06,.44,.18,.4],[-1.9,1.98,.1,.08]],"#ffffff"));
    // Wings, painted tips, floats and struts.
    k.both(s=>{
      const wing=(x:number,z:number,y:number):XYZ=>[s*x,y+x*.055,z],dye=(f:()=>void)=>k.as(1,f);
      dye(()=>{m.quad(wing(.5,1.55,1.24),wing(4.1,1.35,1.22),wing(4.1,.0,1.2),wing(.5,-.25,1.2),"#ffffff",1.06);m.quad(wing(.5,1.55,1.06),wing(4.1,1.35,1.1),wing(4.1,.0,1.16),wing(.5,-.25,1.14),"#ffffff",.62);m.quad(wing(.5,1.55,1.24),wing(4.1,1.35,1.22),wing(4.1,1.35,1.1),wing(.5,1.55,1.06),"#ffffff",.95);m.quad(wing(.5,-.25,1.2),wing(4.1,0,1.2),wing(4.1,0,1.16),wing(.5,-.25,1.14),"#ffffff",.8)});
      for(const [x,q,c] of [[4.1,4.75,cream],[4.75,5.15,"#ffc22e"]] as const)for(const [y,l] of [[.12,1.06],[0,.66]]){const n=(x:number):[number,number]=>[1.35-Math.max(0,x-4.6)*.7,Math.max(0,x-4.6)*.5];m.quad(wing(x,n(x)[0],1.1+y),wing(q,n(q)[0],1.12+y*.6),wing(q,n(q)[1],1.14+y*.4),wing(x,n(x)[1],1.14+y*.4),c,l)}
      m.quad(wing(1.5,1.5,1.25),wing(1.95,1.48,1.25),wing(1.95,-.16,1.215),wing(1.5,-.18,1.215),cream);m.quad(wing(2.1,1.47,1.25),wing(2.25,1.46,1.25),wing(2.25,-.14,1.215),wing(2.1,-.15,1.215),cream);
      const f=(z:number)=>curve([[2.6,.1],[2,.3],[0,.36],[-2,.2]])(z);for(const [z,e] of [[2.6,2],[2,1],[1,0],[0,-1],[-1,-2]]){const y=(z:number)=>z>2?.42-(z-2)*.1:.42,b=(z:number)=>z>1.4?-.18+(z-1.4)*.42:-.18+Math.max(0,-z)*.16;for(const g of [-1,1]){m.quad([s*1.25+g*f(z),y(z)-.1,z],[s*1.25+g*f(e),y(e)-.1,e],[s*1.25,b(e),e],[s*1.25,b(z),z],"#fdf4e3",g===s?.95:.8);m.quad([s*1.25+g*f(z),y(z)-.1,z],[s*1.25+g*f(e),y(e)-.1,e],[s*1.25,y(e),e],[s*1.25,y(z),z],"#ff8a3c",1.05)}}
      for(const z of [1.3,-.4]){m.rod([s*1.25,.36,z],[s*.5,1.1,z*.7],.045,steel,5);m.rod([s*1.25,.36,z],[s*1.5,1.25,z*.6+.2],.04,steel,5)}
      // Tailplane, fins and the red lights on their corners.
      dye(()=>{m.quad([s*.1,1.8,-3.3],[s*1.7,1.84,-3.5],[s*1.7,1.84,-4.25],[s*.1,1.8,-4.25],"#ffffff",1.06);m.quad([s*.1,1.72,-3.3],[s*1.7,1.8,-3.5],[s*1.7,1.8,-4.25],[s*.1,1.72,-4.25],"#ffffff",.66);for(const d of [0,.07]){m.face([[s*(1.2+d),1.5,-3.6],[s*(1.2+d),1.5,-4.2],[s*(1.24+d),2.5,-4.52],[s*(1.24+d),2.62,-4.2],[s*(1.2+d),2.0,-3.45]],"#ffffff",d?1:.85)}});
      m.quad([s*1.2,1.5,-4.2],[s*1.27,1.5,-4.2],[s*1.31,2.5,-4.52],[s*1.24,2.5,-4.52],cream);m.face([[s*1.275,2.2,-4.35],[s*1.315,2.5,-4.5],[s*1.315,2.62,-4.2],[s*1.29,2.2,-3.75]],"#ffc22e");m.box(s*1.275,2.56,-4.42,.1,.09,.12,red,0,255);
    });
    m.box(0,2.07,-4.3,1.9,.52,.05,ink);for(const y of [1.8,2.34])m.box(0,y,-4.325,1.94,.03,.04,cream);
  });
  k.joint("Propeller",[0,1.53,3.42],()=>{m.cylinder(0,0,0,.0001,.0001,ink,3);const n=8,p=(i:number,r:number,z:number):XYZ=>[Math.sin(i/n*Math.PI*2)*r,Math.cos(i/n*Math.PI*2)*r,z];for(let i=0;i<n;i++){m.quad(p(i,.2,-.12),p(i+1,.2,-.12),p(i+1,.14,.12),p(i,.14,.12),red,1);m.face([p(i,.14,.12),p(i+1,.14,.12),[0,0,.28]],red,1.1)}
    for(let i=0;i<3;i++){const a=i/3*Math.PI*2,c=Math.cos(a),s=Math.sin(a),q=(x:number,y:number,z:number):XYZ=>[x*c+y*s,y*c-x*s,z];m.quad(q(-.05,.14,.03),q(.05,.14,-.03),q(.1,1.0,-.04),q(-.08,1.0,.04),"#7a4d33",1);m.quad(q(-.08,1.0,.04),q(.1,1.0,-.04),q(.06,1.2,-.02),q(-.05,1.2,.02),"#ffc22e",1)}});
  k.helm([0,1.86,.72],.13,.3);
  return k.done("plane",[10.3,2.7,8]);
}
export const garage:Record<string,()=>ModelData>={comet:()=>comet(false),gold:()=>comet(true),buggy,convertible,cart,racer,moto,bmx,jetski,launch,plane};

// Where a driver's hips go, where hands and feet reach, how far the back leans,
// and the steering column: how far it leans back and how far it turns.
export type Mount={seat:XYZ;hands:XYZ;feet:XYZ;lean:number;rake:number;turns:number;stand?:boolean};
export const mounts:Record<string,Mount>={
  moto:{seat:[0,.96,-.26],hands:[.27,1.105,.225],feet:[.22,.38,-.14],lean:.52,rake:.5,turns:1},
  bmx:{seat:[0,.9,-.24],hands:[.24,1.07,.205],feet:[.13,.33,-.03],lean:.42,rake:.35,turns:1},
  jetski:{seat:[0,.95,-.36],hands:[.27,1.03,.24],feet:[.33,.42,-.1],lean:.36,rake:.5,turns:1.2},
  launch:{seat:[0,1.18,-.3],hands:[.17,1.06,.16],feet:[0,0,0],lean:.1,rake:.8,turns:2.6,stand:true},
  convertible:{seat:[.36,.71,-.36],hands:[.17,.92,.3],feet:[.12,.46,.4],lean:-.12,rake:1.07,turns:3},
  buggy:{seat:[.3,.78,-.36],hands:[.16,.98,.26],feet:[.12,.56,.3],lean:-.08,rake:1.12,turns:3},
  cart:{seat:[.29,.86,-.3],hands:[.15,1.02,.16],feet:[.12,.46,.3],lean:.02,rake:.97,turns:3},
  racer:{seat:[0,.5,-.18],hands:[.13,.78,.42],feet:[.1,.42,.75],lean:-.3,rake:1.2,turns:2.4},
  plane:{seat:[0,1.66,.22],hands:[.13,1.86,.72],feet:[.13,1.36,.9],lean:-.04,rake:1.27,turns:2},
};
// The speed plate on every ride: height, distance back, width, and tilt from upright.
export const badges:Record<string,[number,number,number,number]>={
  comet:[.565,-2.378,.86,0],gold:[.565,-2.378,.86,0],convertible:[.67,-2.225,.88,0],buggy:[.57,-1.59,.76,0],cart:[.5,-1.235,.7,0],racer:[1.0,-2.44,.68,0],
  moto:[.783,-1.046,.46,.233],bmx:[.693,-.58,.38,.245],jetski:[.635,-1.032,.58,0],launch:[.925,-1.7,.96,.3],plane:[2.07,-4.33,1.76,0],
  coupe:[.383,-2.262,.78,0],sedan:[.493,-2.392,.78,0],hatch:[.493,-2.037,.78,0],taxi:[.493,-2.507,.78,0],wagon:[.493,-2.592,.78,0],pickup:[.607,-2.637,.84,0],camper:[.834,-3.242,.9,0],van:[.736,-3.012,.9,0],bus:[.914,-5.317,1.1,0],tug:[.8,-3.7,1.1,0],
};
