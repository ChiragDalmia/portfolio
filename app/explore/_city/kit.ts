import { Mesh,stuff,type Paint,type XYZ } from "../../../city/mesh";
import { sign,stencil,type Draw } from "./print";

// The prop maker's workshop: a mesh that can lean, printed pictures that go with it, and the bits every set is made of.
// A picture on something: its corners from the lower left, how much it shines by itself and how much a lamp helps it after dark.
export type Print={at:[XYZ,XYZ,XYZ,XYZ];w:number;h:number;glow:number;warm:number;px:number;draw:Draw};
export type Kind=keyof typeof stuff|"plain";
export const dark="#23262e",steel="#8b919c",ply="#c79f66",pine="#b5834e",cream="#f1e8d2",red="#c8372d",amber="#ffb52e",teal="#1f7f7c",navy="#1d2a4d",tan="#8a6f4e";
const pack=(x:number,y:number,z:number,w:number)=>x&255|(y&255)<<8|(z&255)<<16|w<<24;
export class Kit extends Mesh {
  prints:Print[]=[];
  // Lamps that light the ground and everyone on it: x, y, z, strength.
  lamps:[number,number,number,number][]=[];
  constructor(){super({x:0,z:0})}
  k(kind:Kind){this.of=kind==="plain"?22:stuff[kind];return this}
  // Draws something in its own space, then puts the whole of it down: turned, tipped forward, tipped sideways.
  put(x:number,y:number,z:number,yaw:number,draw:()=>void,pitch=0,roll=0,size=1){
    const {positions:p,facing:f}=this,i=p.length,j=f.length,n=this.prints.length,l=this.lamps.length;draw();
    const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),s=Math.sin(pitch),e=Math.cos(roll),d=Math.sin(roll);
    const turn=(u:number,v:number,w:number):XYZ=>{const u1=u*e-v*d,v1=u*d+v*e,v2=v1*c-w*s,w2=v1*s+w*c;return [u1*a+w2*b,v2,w2*a-u1*b]};
    const move=([u,v,w]:XYZ):XYZ=>{const q=turn(u*size,v*size,w*size);return [q[0]+x,q[1]+y,q[2]+z]};
    for(let o=i;o<p.length;o+=3){const q=turn(p[o]*size,p[o+1]*size,p[o+2]*size);p[o]=q[0]+x*100;p[o+1]=q[1]+y*100;p[o+2]=q[2]+z*100}
    for(let o=j;o<f.length;o++){const v=f[o],q=turn(v<<24>>24,v<<16>>24,v<<8>>24);f[o]=pack(q[0],q[1],q[2],v>>24)}
    for(let o=n;o<this.prints.length;o++)this.prints[o].at=this.prints[o].at.map(move) as Print["at"];
    for(let o=l;o<this.lamps.length;o++){const q=move(this.lamps[o].slice(0,3) as XYZ);this.lamps[o]=[...q,this.lamps[o][3]]}
  }
  print(x:number,y:number,z:number,w:number,h:number,draw:Draw,{yaw=0,pitch=0,glow=0,warm=.5,px=150}:{yaw?:number;pitch?:number;glow?:number;warm?:number;px?:number}={}){
    this.put(x,y,z,yaw,()=>this.prints.push({at:[[-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0]],w,h,glow,warm,px,draw}),pitch);
  }
  lamp(x:number,y:number,z:number,power:number){this.lamps.push([x,y,z,power])}
  // A flat shape on the ground, or a stripe of tape on it.
  tape(x:number,z:number,w:number,d:number,color:Paint,yaw=0,y=.015){this.k("plain").put(x,y,z,yaw,()=>this.quad([-w/2,0,d/2],[w/2,0,d/2],[w/2,0,-d/2],[-w/2,0,-d/2],color))}
  // A line through several points: a cable on the ground, a rope, a rail.
  run(points:XYZ[],r:number,color:Paint,sides=4){for(let i=1;i<points.length;i++)this.rod(points[i-1],points[i],r,color,sides)}
  // A cable that hangs between two hooks.
  hang(a:XYZ,b:XYZ,sag:number,r:number,color:Paint,n=8){this.run(Array.from({length:n+1},(_,i)=>{const t=i/n;return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-sag*4*t*(1-t),a[2]+(b[2]-a[2])*t] as XYZ}),r,color,3)}
  // A cable that wanders over the ground.
  lead(points:[number,number][],color:Paint=dark,r=.022){
    const all:XYZ[]=[];for(let i=1;i<points.length;i++){const [a,b]=points[i-1],[c,d]=points[i],n=Math.max(2,Math.ceil(Math.hypot(c-a,d-b)/.7)),l=Math.hypot(c-a,d-b)||1;for(let j=i>1?1:0;j<=n;j++){const t=j/n,s=Math.sin(t*Math.PI*2+a*3)*.13*Math.sin(t*Math.PI);all.push([a+(c-a)*t-(d-b)/l*s,r,b+(d-b)*t+(c-a)/l*s])}}
    this.k("rubber").run(all,r,color);
  }
  // Box truss between two points: four tubes and a zigzag on every side.
  truss(a:XYZ,b:XYZ,size:number,color:Paint=steel,r=.032){
    const len=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),yaw=Math.atan2(b[0]-a[0],b[2]-a[2]),pitch=-Math.asin((b[1]-a[1])/len),n=Math.max(2,Math.round(len/size)),h=size/2;this.k("plain");
    this.put(a[0],a[1],a[2],yaw,()=>{
      for(const [u,v] of [[-h,-h],[h,-h],[h,h],[-h,h]])this.rod([u,v,0],[u,v,len],r,color,5);
      for(let i=0;i<n;i++){const p=i/n*len,q=(i+1)/n*len,f=i%2?-1:1;for(const s of [-h,h]){this.rod([s,-h*f,p],[s,h*f,q],r*.5,color,3);this.rod([-h*f,s,p],[h*f,s,q],r*.5,color,3)}}
      for(const z of [0,len]){for(const s of [-h,h]){this.rod([-h,s,z],[h,s,z],r*.8,color,4);this.rod([s,-h,z],[s,h,z],r*.8,color,4)}}
    },pitch);
  }
  sandbag(x:number,z:number,yaw=0,color:Paint="#3a3f4c"){this.k("cloth").put(x,0,z,yaw,()=>{for(const s of [-1,1])this.put(s*.13,.07,0,0,()=>this.pillow(.24,.14,.34,color),0,s*-.18);this.box(0,.15,0,.08,.03,.2,color)})}
  // Something stuffed: a cushion, a sack, a tarpaulin over a heap.
  pillow(w:number,h:number,d:number,color:Paint,seg=6){
    const ring=(t:number,k:number):XYZ[]=>Array.from({length:seg*2},(_,i)=>{const a=(i+.5)/seg*Math.PI,c=Math.cos(a),s=Math.sin(a),f=(v:number)=>Math.sign(v)*Math.abs(v)**.55;return [f(s)*w/2*k,t*h/2,f(c)*d/2*k]});
    const rows=[[-1,.7],[-.55,.97],[0,1],[.55,.97],[1,.7]].map(([t,k])=>ring(t,k)),n=seg*2;
    for(let r=1;r<rows.length;r++)for(let i=0;i<n;i++){const j=(i+1)%n,a=rows[r-1][i],b=rows[r-1][j],c=rows[r][j],e=rows[r][i],up=(r-2.5)*.35,way=(p:XYZ):XYZ=>{const l=Math.hypot(p[0]/w,p[2]/d,up)||1;return [p[0]/w/l,up/l,p[2]/d/l]};this.face([a,b,c,e],color,1,0,0,[way(a),way(b),way(c),way(e)])}
    this.face(rows[4],color);
  }
  // Three legs, a pole in sections and a brass knob at each joint.
  stand(x:number,z:number,h:number,color:Paint=dark,spread=.55,bag=true){
    this.k("plain").put(x,0,z,.4,()=>{
      for(let i=0;i<3;i++){const a=i*Math.PI*2/3,s=Math.sin(a)*spread,c=Math.cos(a)*spread;this.rod([0,Math.min(.75,h*.4),0],[s,.03,c],.018,color,4);this.rod([0,.24,0],[s*.55,.32,c*.55],.012,color,3)}
      this.rod([0,.2,0],[0,h*.5,0],.028,color,6);this.rod([0,h*.45,0],[0,h,0],.02,steel,6);this.box(.04,h*.5,0,.07,.05,.04,amber);
    });
    if(bag)this.sandbag(x+.25,z+.15,.7);
  }
  // A cloth box with a lamp in it.
  softbox(x:number,y:number,z:number,yaw:number,pitch:number,w:number,h:number,color:Paint="#fff2d8",power=.6){
    this.put(x,y,z,yaw,()=>{const u=w/2,v=h/2,d=.45,t=.1,c:XYZ[]=[[-u,-v,0],[u,-v,0],[u,v,0],[-u,v,0]],b:XYZ[]=[[-t,-t,-d],[t,-t,-d],[t,t,-d],[-t,t,-d]];
      this.k("cloth");for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(b[i],b[j],c[j],c[i],"#262a33")}
      this.k("plain").box(0,0,-d-.12,.2,.2,.3,dark);this.quad([-u+.04,-v+.04,-.03],[u-.04,-v+.04,-.03],[u-.04,v-.04,-.03],[-u+.04,v-.04,-.03],color,1,210);
      for(const [a,e] of [[-1,0],[1,0],[0,-1],[0,1]])this.box(a*(u-.015),e*(v-.015),0,a?.04:w,e?.04:h,.05,"#262a33");
      if(power)this.lamp(0,0,1.2,power)},pitch);
  }
  // A round lamp head with a ribbed back and four barn doors.
  head(x:number,y:number,z:number,yaw:number,pitch:number,r:number,color:Paint="#dcecff",body:Paint=dark,power=.6){
    this.put(x,y,z,yaw,()=>{this.k("plain").put(0,0,-r*.9,0,()=>{this.cylinder(0,0,0,r,r*1.9,body,12);this.cylinder(0,-r*1.1,0,r*.7,r*.35,body,12,r);this.cylinder(0,r*.75,0,r*1.08,r*.14,steel,12);this.cylinder(0,r*.1,0,r*1.05,r*.08,steel,12)},Math.PI/2);
      this.k("plain").put(0,0,.04,0,()=>this.disc(0,0,0,r*1.7,r*1.7,color,12,230),Math.PI/2);
      for(let i=0;i<4;i++)this.put(0,0,0,0,()=>this.put(0,r,0,0,()=>this.quad([-r*.75,0,0],[r*.75,0,0],[r*1.05,0,r*1.2],[-r*1.05,0,r*1.2],body),-.5),0,i*Math.PI/2);
      this.run([[-r*1.25,0,-r*.6],[-r*1.25,-r*1.5,-r*.6],[r*1.25,-r*1.5,-r*.6],[r*1.25,0,-r*.6]],.02,body,4);if(power)this.lamp(0,0,1.5,power)},pitch);
  }
  // Black plywood, metal edges, ball corners and a stencil.
  trunk(x:number,y:number,z:number,w:number,h:number,d:number,yaw=0,color:Paint="#2b2f3a",name=""){
    this.put(x,y,z,yaw,()=>{this.k("plain").box(0,h/2,0,w,h,d,color);const u=w/2,v=d/2;this.k("chrome");for(const a of [-u,u]){for(const b of [-v,v])this.box(a,h/2,b,.035,h+.02,.035,"#aeb4bd");for(const t of [0,h])this.box(a,t,0,.035,.035,d,"#aeb4bd")}for(const b of [-v,v])for(const t of [0,h*.68,h])this.box(0,t,b,w,.03,.035,"#aeb4bd");
      this.k("plain");for(const a of [-u*.55,u*.55])this.box(a,h*.62,v+.02,.1,.12,.03,"#d5d9de");if(name)this.print(0,h*.33,v+.021,Math.min(w*.8,h*2),h*.32,stencil(name,"#e8e4d8"),{px:220})});
  }
  // The folding kind, with a name on the back.
  chair(x:number,z:number,yaw:number,name:string,cloth:Paint="#1b1d24",frame:Paint=pine,tall=0){
    this.put(x,0,z,yaw,()=>{const s=.5+tall,w=.29;this.k("plain");
      for(const z of [-.2,.2]){this.rod([-w,.03,z],[w,s,z],.02,frame,4);this.rod([w,.03,z],[-w,s,z],.02,frame,4);this.rod([-w,.03,z],[w,.03,z],.018,frame,4)}
      for(const a of [-w,w]){this.rod([a,.03,-.24],[a,.03,.24],.022,frame,4);this.box(a,s,0,.05,.04,.5,frame);this.box(a,s+.24,.02,.06,.035,.46,frame);this.rod([a,s,.2],[a,s+.24,.2],.02,frame,4);this.rod([a,s,-.22],[a,s+.68,-.27],.022,frame,4);if(tall)this.rod([a,s*.45,-.22],[a,s*.45,.22],.018,frame,4)}
      this.k("cloth").box(0,s+.01,0,w*2,.035,.42,cloth);this.box(0,s+.53,-.25,w*2+.05,.24,.03,cloth);
      // Everything built is rounded to the centimetre, so nothing lies nearer than that on top of something else.
      for(const f of [0,1])this.print(0,s+.53,f?-.222:-.278,.54,.2,sign([name],{bg:"",ink:cream}),{yaw:f?0:Math.PI,px:420})});
  }
  // A small field monitor, with a hood.
  monitor(x:number,y:number,z:number,yaw:number,pitch:number,w:number,draw:Draw){
    const h=w*.6;this.put(x,y,z,yaw,()=>{this.k("plain").box(0,0,-.04,w+.06,h+.06,.08,"#17191f");for(const s of [-1,1])this.quad([s*(w/2+.03),-h/2,0],[s*(w/2+.03),-h/2,.12],[s*(w/2+.05),h/2,.16],[s*(w/2+.03),h/2,0],"#17191f");this.quad([-w/2-.03,h/2+.03,0],[-w/2-.05,h/2+.03,.16],[w/2+.05,h/2+.03,.16],[w/2+.03,h/2+.03,0],"#17191f");this.print(0,0,.003,w,h,draw,{glow:.85,px:260})},pitch);
  }
  tyres(x:number,z:number,n:number,r=.34,y=0,color:Paint="#1d1e22",band=""){this.k("rubber");for(let i=0;i<n;i++){const a=x+Math.sin(i*2.4+x)*.03,b=z+Math.cos(i*1.7+z)*.03,h=.22;this.cylinder(a,y+i*h+.03,b,r*.9,.06,color,14,r);this.cylinder(a,y+i*h+.11,b,r,.1,color,14);this.cylinder(a,y+i*h+.19,b,r,.06,color,14,r*.9);if(band)this.k("plain").disc(a,y+i*h+.235,b,r*1.5,r*1.5,band,14);this.k("rubber").disc(a,y+i*h+.25,b,r*1.15,r*1.15,"#08090b",12)}}
  cone(x:number,z:number,size=1,y=0){this.k("plain").box(x,y+.02*size,z,.42*size,.04*size,.42*size,"#1f2127",x);this.cylinder(x,y+.2*size,z,.16*size,.32*size,"#e8551f",10,.095*size);this.cylinder(x,y+.42*size,z,.095*size,.12*size,"#f2efe6",10,.07*size);this.cylinder(x,y+.57*size,z,.07*size,.18*size,"#e8551f",10,.028*size)}
  drum(x:number,z:number,color:Paint,h=.88,r=.29,y=0){this.k("plain").cylinder(x,y+h/2,z,r,h,color,14);for(const t of [.03,.34,.66,.97])this.cylinder(x,y+h*t,z,r+.018,.035,color,14);this.disc(x,y+h+.019,z,r*1.8,r*1.8,shaded(color),14);this.cylinder(x+r*.5,y+h+.03,z,.035,.03,steel,6)}
  // A steel crowd barrier along x, with feet.
  fence(x:number,z:number,len:number,yaw=0,draw?:Draw){
    this.put(x,0,z,yaw,()=>{const n=Math.max(1,Math.round(len/2.3)),w=len/n;for(let i=0;i<n;i++){const c=-len/2+(i+.5)*w,u=w/2-.05;this.k("plain").run([[c-u,.12,0],[c-u,1.08,0],[c+u,1.08,0],[c+u,.12,0],[c-u,.12,0]],.024,"#a9b0ba",5);for(let j=1;j<11;j++)this.rod([c-u+j*u*2/11,.12,0],[c-u+j*u*2/11,1.08,0],.009,"#a9b0ba",3);for(const s of [-u*.7,u*.7])this.rod([c+s,.02,-.3],[c+s,.02,.3],.022,"#a9b0ba",4);if(draw)for(const f of [0,1])this.print(c,.66,f?.03:-.03,w-.3,.62,draw,{yaw:f?0:Math.PI,px:120})}});
  }
  // Somebody's car, under a sheet that has seen a lot of weather.
  shrouded(x:number,z:number,yaw:number,color:Paint,seed=0,peek=""){
    this.put(x,0,z,yaw,()=>{
      const prof=[[-2.3,.12],[-2.26,.72],[-2.02,.93],[-1.3,1],[-.75,1.42],[.35,1.45],[1,1.02],[1.95,.9],[2.24,.7],[2.32,.12]],n=9,wob=(i:number,j:number)=>Math.sin(i*2.3+j*1.7+seed*3)*.028;
      const at=(i:number,j:number):XYZ=>{const [z,h]=prof[i],t=j/(n-1)*2-1,a=Math.abs(t),edge=a>.99?.0:a>.74?.62:1,wide=.98+(a>.99?.08+Math.sin(i*2.1+seed)*.05:0)-(h>1.2&&a>.4&&a<.99?.16:0),y=a>.99?.05+Math.abs(Math.sin(i*1.9+seed))*.14:h*(edge===1?1-.05*a*a:.66);return [Math.sign(t)*Math.min(1,a*1.28)*wide+wob(i,j)*.4,Math.max(.05,y+wob(i,j)),z+wob(j,i)]};
      this.k("cloth");for(let i=1;i<prof.length;i++)for(let j=1;j<n;j++)this.quad(at(i,j-1),at(i,j),at(i-1,j),at(i-1,j-1),color,1-.05*((i+j)%2));
      for(const i of [2,7])this.k("plain").run([[-1.08,.1,prof[i][0]],[-1,.62,prof[i][0]],[-.6,prof[i][1]+.03,prof[i][0]],[.6,prof[i][1]+.03,prof[i][0]],[1,.62,prof[i][0]],[1.08,.1,prof[i][0]]],.016,"#d9b36a",4);
      this.k("rubber");for(const s of [-1,1])for(const w of [-1.45,1.45])this.put(s*.86,.32,w,0,()=>this.cylinder(0,0,0,.32,.2,"#17181c",12),0,Math.PI/2);
      if(peek){this.k("plain").box(0,.34,2.25,1.7,.2,.12,"#b9bfc7");this.box(0,.52,2.2,1.72,.22,.14,peek);for(const s of [-.62,.62])this.put(s,.53,2.29,0,()=>this.disc(0,0,0,.2,.2,"#fff4d0",10,60),Math.PI/2)}
    });
  }
}
const shaded=(c:Paint)=>c==="#1d1e22"?"#0c0d10":c;
