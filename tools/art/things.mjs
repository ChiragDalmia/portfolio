import { Kit,TAU,clamp,mix,noise,random,smooth } from "./shapes.mjs";

// Everything loose in the city, in metres, with its feet on the ground and its front to +Z.
const {sin,cos,PI,abs,max,min,sqrt,pow}=Math;
const steel="#b9bdc0",white="#f4f1e8",cream="#efe3c8",navy="#26324a",iron="#2b3138",teal="#4c9c98",coral="#e8735c",lemon="#f2c75a",teak="#b98a5a",pine="#cfa877",rubber="#2a2a2c",red="#d8463a",leaf="#6d8f45";
const dye={dye:1},cloth={flag:4},metal={flag:16};
const ring=(r,y,n=24,turn=0)=>Array.from({length:n},(_,i)=>{const a=i/n*TAU+turn;return [sin(a)*r,y,cos(a)*r]});
const arc=(from,to,n,f)=>Array.from({length:n+1},(_,i)=>f(mix(from,to,i/n)));
// A round of cloth over eight thin ribs. It hangs a little between them and ends in a loose hem.
function canopy(k,{r=1.5,low=1.95,high=2.5,n=8,hem=.17,gay=false}={}){
  const drop=(v,sag)=>mix(high,low,v)+.13*sin(v*PI)*(1-sag*.9)-sag*.05*v,panel=(i,f)=>{if(i%2)k.of("canvas",gay?"#f2c75a":"#f6f0e2",cloth);else k.of("canvas","#ffffff",{...cloth,...dye});f()};
  for(let i=0;i<n;i++)panel(i,()=>{
    const at=(u,v)=>{const a=(i+u)/n*TAU,sag=pow(sin(clamp(u)*PI),.8),R=r*v*(1-.055*sag*v);return [sin(a)*R,drop(v,sag),cos(a)*R]};
    k.grid(6,6,(u,v)=>at(u,1-v*.965),{wide:TAU*r/n,tall:r,uv:(u,v)=>[(u-.5)*(1-v)*3.4,v*4.2]});
    k.grid(8,3,(u,v)=>{const a=(i+u)/n*TAU,sag=pow(sin(clamp(u)*PI),.8),R=r*(1-.055*sag),d=1-v,w=sin(u*TAU*2.5+i*1.7)*.016*d+sin(u*TAU+i)*.012*d,long=hem*(1-.28*abs(cos(u*PI*3)));return [sin(a)*(R+w+.012*d),drop(1,sag)-d*long,cos(a)*(R+w+.012*d)]},{wide:TAU*r/n,tall:hem});
  });
  k.of("smooth","#e9e6df");
  for(let i=0;i<n;i++){const a=i/n*TAU,p=v=>[sin(a)*r*v,drop(v,0)-.016,cos(a)*r*v];k.tube(arc(.03,1.01,6,p),.0075,5);const m=p(.52);k.tube([[sin(a)*.03,low-.12,cos(a)*.03],m],.006,5);k.ball([sin(a)*r*1.012,drop(1,0)-.012,cos(a)*r*1.012],.014,.014,.014,6,4)}
  k.of("smooth",white).lathe([[.034,low-.2],[.04,low-.18],[.04,low-.08],[.034,low-.06]],12);
  k.lathe([[.03,high-.02],[.045,high],[.03,high+.03],[.016,high+.05],[.024,high+.08],[.012,high+.11],[0,high+.12]],10);
}
const pole=(k,top,r=.021,c=white)=>k.of("smooth",c).lathe([[r,-.15],[r,top*.52],[r*1.3,top*.52+.005],[r*1.3,top*.52+.05],[r*.86,top*.52+.055],[r*.86,top]],10);
// Slats across a frame, each its own board.
const slats=(k,n,at,size,gap=.012)=>{for(let i=0;i<n;i++)k.box(at(i),size,.006,{grain:0})};
function chair(k,{metalFrame="#e9e6df",of="canvas"}={}){
  for(const s of [-1,1]){k.of("smooth",metalFrame);k.tube([[s*.24,0,.23],[s*.24,.44,-.16],[s*.235,.92,-.29]],.011,7);k.tube([[s*.215,0,-.25],[s*.215,.44,.22]],.011,7);k.of("wood",teak);k.box([s*.255,.63,-.02],[.045,.022,.44],.008,{grain:2})}
  k.of("smooth",metalFrame);k.tube([[-.24,.02,.225],[.24,.02,.225]],.009,6);k.tube([[-.215,.02,-.24],[.215,.02,-.24]],.009,6);
  if(of==="canvas"){k.of("canvas","#ffffff",{...dye,...cloth});k.grid(6,6,(u,v)=>[(u-.5)*.46,.45-.05*sin(clamp(v)*PI)*(.6+.4*sin(clamp(u)*PI))-v*.02,.22-v*.42],{wide:.46,tall:.42});k.grid(6,5,(u,v)=>[(u-.5)*.46,.56+v*.35,-.2-v*.09-.045*sin(clamp(v)*PI)*sin(clamp(u)*PI)],{wide:.46,tall:.36})}
  else{k.of("wood","#ffffff",dye);slats(k,7,i=>[0,.448,.2-i*.066],[.46,.016,.05]);slats(k,4,i=>[0,.6+i*.085,-.215-i*.022],[.46,.06,.014])}
}
// Leafy cards round a heart, all lit as one crown.
export function crown(k,blobs,each,size,tiles,{of="leaves",tone=[.74,1.06],flat=.72,seed=3,bend=.35,open=0}={}){
  const r=random(seed);
  for(const [x,y,z,R,Y=R*flat] of blobs)for(let i=0;i<each;i++){
    const up=1-1.8*(i+.5)/each,a=i*2.4+x*5+seed,s=sqrt(max(0,1-up*up)),n=[sin(a)*s,up,cos(a)*s],q=size*(.75+r()*.5),deep=.62+.3*r(),lean=(r()-.5)*1.2,turn=(r()-.5)*1.1,tile=tiles[Math.floor(r()*tiles.length)];
    // Up along the crown, and sideways round it. A branch grows out and up.
    const side=[cos(a+turn*.4),0,-sin(a+turn*.4)],out=[n[0]*.55+side[0]*lean*.4,.75+n[1]*.35,n[2]*.55+side[2]*lean*.4],l=Math.hypot(...out),o=out.map(v=>v/l),roll=turn,w=[side[0]*cos(roll)+o[0]*sin(roll),side[1]*cos(roll)+o[1]*sin(roll),side[2]*cos(roll)+o[2]*sin(roll)],h=[o[0]*cos(roll)-side[0]*sin(roll),o[1]*cos(roll)-side[1]*sin(roll),o[2]*cos(roll)-side[2]*sin(roll)];
    const c=[x+n[0]*R*deep,y+n[1]*Y*deep,z+n[2]*R*deep],dark=mix(tone[0],tone[1],clamp(.5+n[1]*.35+(deep-.7)+(r()-.5)*.35));
    k.look.color=[255,255,255].map((v,e)=>v*.5*dark*(e===0?mix(.94,1.1,r()):e===2?.92:1));
    const pts=[[-.5,-.35],[.5,-.35],[.5,.65],[-.5,.65]].map(([e,f])=>[0,1,2].map(j=>c[j]+(w[j]*e+h[j]*f)*q+n[j]*q*-.18*(e*e*4))),[tu,tv,tw]=tile;
    const base=pts.map((p,j)=>{const [e,f]=[[-.5,-.35],[.5,-.35],[.5,.65],[-.5,.65]][j],m=[0,1,2].map(d=>n[d]+(w[d]*e+h[d]*f)*bend*2+(d===1?.3:0));return k.corner(p,m,[tu+(e+.5)*tw,tv+(.65-f)*tw],undefined,clamp((p[1])*.12+.05))});
    k.tri(base[0],base[1],base[2]);k.tri(base[0],base[2],base[3]);
  }
  void open;return k;
}
// Upright cards that cross, for low plants. The light on them is the light on the ground.
export function tuft(k,n,size,tile,{of="plants",seed=1,spread=.05,tall=1,tint=[128,128,128]}={}){
  const r=random(seed),[tu,tv,tw]=tile;k.of(of,"#ffffff",{flag:2});
  for(let i=0;i<n;i++){const a=i/n*PI+(r()-.5)*.5,s=size*(.8+r()*.4),x=(r()-.5)*spread,z=(r()-.5)*spread,lean=(r()-.5)*.35,c=tint.map(v=>v*(.88+r()*.24));
    const b=[[-.5,0],[.5,0],[.5,1],[-.5,1]].map(([e,f])=>k.corner([x+cos(a)*e*s+sin(a)*lean*f*s,-.012+f*s*tall,z-sin(a)*e*s+cos(a)*lean*f*s],[cos(a)*e*.5,.9,-sin(a)*e*.5],[tu+(e+.5)*tw,tv+(1-f)*tw],c,f*.35));k.tri(b[0],b[1],b[2]);k.tri(b[0],b[2],b[3])}
  return k;
}
// One palm frond along a curve: a stem with a row of narrow leaves on each side, the way it grows.
export function frond(k,{long=3,rise=1,droop=1,rows=30,seed=1,dry=false,cut=2,turn=0}={}){
  const r=random(seed),path=t=>{const a=rise-droop*t*(.55+.75*t);return a},pts=[[0,0,0]];const n=14;for(let i=1;i<=n;i++){const a=path((i-.5)/n),p=pts[i-1];pts.push([0,p[1]+sin(a)*long/n,p[2]+cos(a)*long/n])}
  const at=t=>{const f=clamp(t)*n,i=min(n-1,Math.floor(f)),q=f-i;return [0,1,2].map(j=>mix(pts[i][j],pts[i+1][j],q))},tan=t=>{const a=path(t);return [0,sin(a),cos(a)]};
  const green=dry?[122,112,84]:[92,124,52];
  k.of("canvas",dry?"#a78a5a":"#a3a55c",{flag:2});k.tube(arc(0,1,7,t=>at(t)),t=>mix(.028,.004,t),5,{caps:false});
  for(let i=0;i<rows;i++)for(const s of [-1,1]){
    const t=.13+.87*pow((i+.35*(s>0)+r()*.3)/rows,.92),o=at(t),d=tan(t),up=[0,d[2],-d[1]],wide=mix(.05,.03,t)*(dry?.6:1),size=long*.28*pow(sin(PI*clamp(.14+t*.8)),.75)*(.9+r()*.2),fore=mix(.35,1.1,t)+r()*.12,lift=mix(.45,.12,t)+(r()-.5)*.25-(dry?.9:0),sag=(.55+r()*.35)*(dry?1.5:1);
    const dir=q=>{const g=lift-sag*q*1.25;return [s*cos(fore)*cos(g),0,0].map((v,j)=>j===0?v:d[j]*sin(fore)*cos(g)+up[j]*sin(g)+(j===1?-q*sag*.35:0))};
    const p=[o];for(let j=1;j<=cut+1;j++){const v=dir((j-.5)/(cut+1)),q=p[j-1];p.push(q.map((c,e)=>c+v[e]*size/(cut+1)))}
    const tone=.8+r()*.4,c=green.map((v,e)=>min(255,v*tone*(e===0?1+.25*t+(r()>.93?.3:0):1)));const nm=[up[0]+s*.25,up[1],up[2]];
    const row=p.map((q,j)=>{const w=wide*[.35,1,.8,0.02][min(3,Math.round(j/(cut+1)*3))]*.5,e=[0,d[1]*w,d[2]*w],side=j/(cut+1);return [-1,1].map(z=>k.corner([q[0],q[1]+z*e[1]-.0,q[2]+z*e[2]],[nm[0]+z*.0,nm[1]+z*d[1]*.45,nm[2]+z*d[2]*.45],[.5+z*.04,side],c.map(v=>v*(.92+.16*side)),.25+.75*t+side*.25))});
    for(let j=0;j<=cut;j++){k.tri(row[j][0],row[j][1],row[j+1][1]);k.tri(row[j][0],row[j+1][1],row[j+1][0])}
  }
  void turn;return {at,tan};
}
const palmHead=[1.35,8.12];
function trunk(k,seg,rows){
  k.of("bark","#b5a68e");
  k.grid(seg,rows,(u,v)=>{const a=u*TAU,y=v*8.16-.06,b=pow(v,1.35)*1.35,step=(v*46)%1,r=mix(.235,.125,pow(v,.6))+.16*Math.exp(-v*15)+.012*(1-step)*(rows>30)+.012*noise(sin(a)*2,v*20,cos(a)*2);return [b+sin(a)*r,y,cos(a)*r]},{uv:(u,v)=>[u*2,v*9.5],sway:(u,v)=>v*v*.35});
}
const things={
  palm(k,lod=0){
    trunk(k,[14,8,5][lod],[46,10,4][lod]);const [hx,hy]=palmHead,r=random(5),n=[28,25,15][lod];
    if(lod<2){k.of("canvas","#8f7a55");for(let i=0;i<(lod?6:16);i++){const a=i*2.4,h=i/16;k.tube([[hx+sin(a)*.09,hy-.42+h*.5,cos(a)*.09],[hx+sin(a)*.2,hy-.12+h*.42,cos(a)*.2]],t=>mix(.075,.03,t),5,{caps:false,flat:.45})}
      if(!lod)for(let i=0;i<7;i++){const a=i*.9+.3;k.of("smooth",i%3?"#8c8a3e":"#a5743c",{sway:.35});k.ball([hx+sin(a)*.21,hy-.16-(i%2)*.1,cos(a)*.21],.095,.125,.095,9,7)}}
    for(let i=0;i<n;i++){
      const old=i/(n-1),a=i*2.39996+r()*.3,dry=old>.93,o={long:mix(3.1,3.35,sin(old*PI))*(.92+r()*.14),rise:mix(1.32,-.42,pow(old,.85))+(r()-.5)*.14,droop:mix(1.05,1.05,old)+r()*.25,rows:34,seed:i+3,dry,cut:lod?1:2};
      k.put([hx,hy+mix(.12,-.08,old),0],[0,a*180/PI,(r()-.5)*24],1,()=>{if(!lod)return frond(k,o);
        // Further off, two strips of a picture of the same frond, folded along the stem.
        const s=new Kit(),{at,tan}=frond(s,{...o,rows:2,cut:0}),m=lod===1?5:3,wide=.78*o.long/3.1,tile=dry?.5:0;k.of("fronds",dry?"#ffffff":"#ffffff",{flag:2});const tone=128*(.86+r()*.28);
        for(const side of [-1,1]){const rowsOf=Array.from({length:m+1},(_,j)=>{const t=j/m,p=at(t),d=tan(t),up=[0,d[2],-d[1]],drop=.36+.3*old;return [0,1].map(e=>k.corner([side*e*wide,p[1]-e*wide*drop+up[1]*.03,p[2]+up[2]*.03],[side*.35,up[1],up[2]],[tile+.25+side*e*.245,.995-t*.985],[tone,tone,tone],.25+.75*t+e*.2))});for(let j=0;j<m;j++){const [a,b]=[rowsOf[j],rowsOf[j+1]];if(side>0){k.tri(a[0],a[1],b[1]);k.tri(a[0],b[1],b[0])}else{k.tri(a[0],b[1],a[1]);k.tri(a[0],b[0],b[1])}}}
      });
    }
  },
  parasol(k){pole(k,2.5);canopy(k);k.of("sand","#e6cf9f").lathe([[.3,-.02],[.2,.03],[.1,.075],[.03,.085]],14,{warp:(r,y,a)=>[sin(a)*r*(1+.2*sin(a*3)),y,cos(a)*r*(1+.15*cos(a*2))]})},
  lounger(k){
    // Painted wood, a back that tips up on a stay, and a cushion that has been sat on.
    const w=.31;k.of("wood","#efe9dc");for(const s of [-1,1]){k.box([s*w,.27,.22],[.045,.07,1.5],.008,{grain:2});for(const z of [-.38,.82])k.box([s*(w-.005),.13,z],[.05,.27,.055],.007,{grain:1})}
    k.box([0,.13,.82],[.58,.035,.03],.006,{grain:0});k.box([0,.13,-.38],[.58,.035,.03],.006,{grain:0});slats(k,14,i=>[0,.312,.92-i*.092],[.64,.016,.066]);
    const back=(t,off=0)=>[0,.33+t*.62*sin(.86)+off*cos(.86),-.32-t*.62*cos(.86)+off*sin(.86)];for(const s of [-1,1])k.tube([[s*.28,...back(0).slice(1)],[s*.28,...back(1.08).slice(1)]],.018,4);slats(k,7,i=>back(.08+i*.155),[.64,.016,.07]);
    for(const s of [-1,1])k.tube([[s*.25,...back(.62).slice(1)],[s*.25,.29,-.5]],.011,6);
    k.of("canvas","#ffffff",{...dye,flag:4});const pad=(path,wide,fat,n)=>k.grid(16,n,(u,v)=>{const a=u*TAU,c=cos(a),s=sin(a),p=path(clamp(v)),q=pow(sin(clamp(v)*PI),.2),seam=1-.35*pow(abs(cos(clamp(v)*PI*4)),12),X=Math.sign(c)*pow(abs(c),.55)*wide*(.97+.03*q),Y=Math.sign(s)*pow(abs(s),.6)*fat*q*seam;return [X,p[1]+Y*p[3],p[2]+Y*p[4]]},{wide:wide*2.4,tall:1.2,flip:true});
    pad(t=>[0,.362-.012*sin(t*PI*3),.93-t*1.24,1,0],.295,.04,24);pad(t=>{const p=back(.02+t*1.02,.05);return [0,p[1],p[2],cos(.86),sin(.86)]},.295,.04,16);
    k.of("canvas","#fbf6ea",{flag:4});k.put(back(.93,.125),[-50,0,0],1,()=>k.grid(16,10,(u,v)=>{const a=u*TAU,q=pow(sin(clamp(v)*PI),.32);return [(v-.5)*.44,Math.sign(sin(a))*pow(abs(sin(a)),.8)*.058*q,cos(a)*.105*(.8+.2*q)]},{wide:.35,tall:.44}));
  },
  towel(k){k.of("canvas","#ffffff",{...dye,flag:0});const n=(u,v)=>.012+.02*max(0,noise(u*3,v*5,1))+.016*max(0,noise(u*7+4,v*9,2))+.05*pow(max(0,u+v-1.82)*4,1.2);k.grid(14,24,(u,v)=>[(u-.5)*.9+.02*sin(v*9),n(u,v),(.5-v)*1.7+.02*sin(u*7)],{wide:.9,tall:1.7,color:(u,v)=>{const e=(v*9)%1;return v<.06||v>.94||e<.34?"#fbf4e4":"#ffffff"}});
    // Its white stripes stay white, whatever it is dyed.
    for(let i=0;i<k.C.length/3;i++)if(k.C[i*3+2]<240)k.F[i]=0},
  ball(k){for(let i=0;i<6;i++){k.of("smooth",["#fbf6ec","#ffffff","#fbf6ec","#f2c75a","#fbf6ec","#4fa7b5"][i],i===1?dye:{});k.grid(6,14,(u,v)=>{const a=(i+u)/6*TAU,b=PI-v*PI,p=1+.012*pow(abs(sin(u*PI)),.5);return [sin(a)*sin(b)*1.1*p,1.1+cos(b)*1.1*p,cos(a)*sin(b)*1.1*p]},{wide:1.1,tall:3.4})}
    k.of("smooth","#fbf6ec").lathe([[.13,2.185],[.12,2.205],[.05,2.21],[.045,2.225],[0,2.23]],16)},
  castle(k){
    k.of("sand","#d8bd8a");const r=random(8),bucket=(x,z,R,h,y=0)=>k.put([x,y,z],[(r()-.5)*5,r()*90,(r()-.5)*5],1,()=>{k.lathe([[R*1.12,-.05],[R*1.02,0],[R*.96,h*.5],[R*.86,h*.93],[R*.82,h],[R*.5,h*1.01],[0,h*.99]],22,{crease:60,warp:(q,y,a)=>{const m=1+.02*noise(sin(a)*3+x,y*9,cos(a)*3)+(y>h*.9?.02*noise(a*4,z,3):0);return [sin(a)*q*m,y+.01*noise(sin(a)*6,q*9,cos(a)*6),cos(a)*q*m]}});for(let i=0;i<6;i++){const a=i/6*TAU;k.put([sin(a)*R*.7,h,cos(a)*R*.7],[0,a*57.3,0],1,()=>k.box([0,R*.13,0],[R*.4,R*.32,R*.26],R*.06))}});
    k.grid(26,8,(u,v)=>{const a=u*TAU,R=mix(.98,.16,v),b=1+.13*noise(sin(a)*2,2,cos(a)*2);return [sin(a)*R*b,.17*smooth(v*1.35)+.02*noise(sin(a)*R*6,3,cos(a)*R*6)-.015,cos(a)*R*b]},{wide:4,tall:.8});
    bucket(-.42,-.4,.2,.36,.06);bucket(.44,-.38,.19,.34,.06);bucket(-.4,.42,.19,.31,.06);bucket(.42,.43,.2,.33,.06);bucket(0,-.03,.27,.5,.1);bucket(.01,-.03,.15,.2,.58);
    for(const [x,z,w,a] of [[0,-.42,.55,0],[0,.45,.5,0],[-.43,0,.5,90],[.44,.02,.5,90]])k.put([x,.17,z],[0,a,0],1,()=>k.box([0,0,0],[w,.24,.15],.04,{steps:2}));
    k.of("wood","#e8dcc2").tube([[.02,.76,-.03],[.03,1.16,-.02]],.006,5);k.of("canvas",coral,cloth).grid(6,3,(u,v)=>[.03+u*.24,1.02+v*(1-u*.8)*.14+u*.055+.012*sin(u*7),-.02+.02*sin(u*6)*u],{wide:.24,tall:.14});
    // Shells pressed into the walls.
    k.of("smooth","#f7ead9");for(let i=0;i<9;i++){const a=i*2.1;k.ball([sin(a)*.27,.3+.06*sin(i*3),cos(a)*.27-.03],.022,.018,.022,6,4)}
  },
  bucket(k){k.of("smooth","#ffffff",dye).lathe([[0,.004],[.085,0],[.09,.01],[.112,.19],[.122,.195],[.122,.21],[.11,.212],[.086,.02],[0,.018]],20);k.of("smooth","#fbf4e4").tube(arc(-1.4,1.4,10,a=>[sin(a)*.118,.2+cos(a)*.11-.02,.03]),.004,5);
    k.of("smooth",lemon);k.put([.24,.018,.1],[8,40,4],1,()=>{k.tube([[0,.012,0],[0,.014,.16]],.009,6);k.grid(6,5,(u,v)=>[(u-.5)*.09*(1-.35*pow(v,3)),.012-.016*sin(clamp(u)*PI)*(1-v*.5)+.01*v,.15+v*.12],{})})},
  cone(k){k.of("smooth",rubber);k.box([0,.018,0],[.4,.036,.4],.012,{steps:2});k.of("smooth","#e2612c").lathe([[.15,.034],[.142,.05],[.128,.12],[.098,.31],[.075,.44],[.04,.64],[.036,.665],[.026,.672],[.022,.64],[0,.6]],20,{color:y=>y>.28&&y<.45?"#f3efe6":undefined})},
  bin(k){k.of("smooth","#4f8f86").lathe([[.25,0],[.262,.012],[.27,.05],[.27,.09],[.262,.1],[.262,.12]],20);for(let i=0;i<24;i++){const a=i/24*TAU;k.of("smooth","#5b9d93");k.tube([[sin(a)*.268,.09,cos(a)*.268],[sin(a)*.278,.45,cos(a)*.278],[sin(a)*.292,.86,cos(a)*.292]],.0125,5,{caps:false})}
    k.of("smooth","#3d4a4c").lathe([[.235,.08],[.255,.45],[.268,.9]],20);k.of("smooth","#4f8f86").lathe([[.286,.84],[.306,.85],[.31,.9],[.3,.93],[.29,.935]],24);k.of("smooth",steel,metal).lathe([[.3,.93],[.292,.98],[.24,1.03],[.15,1.055],[.145,1.045],[.14,1.0],[0,.9]],24,{crease:50})},
  bench(k){k.of("smooth",iron);for(const s of [-1,1])k.put([s*.72,0,0],[0,0,0],1,()=>{k.tube([[0,.01,.24],[0,.2,.18],[0,.41,.2],[0,.435,.02],[0,.4,-.16],[0,.18,-.13],[0,.01,-.27]],.022,7,{flat:1.3});k.tube([[0,.41,-.14],[0,.62,-.2],[0,.9,-.29]],.02,7);k.tube([[0,.42,.19],[0,.62,.22],[0,.645,.05],[0,.64,-.2]],.017,7);for(const z of [.24,-.27])k.lathe([[.045,0],[.045,.012],[.02,.02]],10,{warp:(r,y,a)=>[sin(a)*r,y,z+cos(a)*r]})});
    k.of("wood",teak);slats(k,6,i=>[0,.452-(i===5?.008:0),.2-i*.076],[1.78,.028,.062]);for(let i=0;i<4;i++)k.box([0,.56+i*.098,-.172-i*.034],[1.78,.074,.024],.007,{grain:0,turn:[-19,0,0]})},
  lamp(k){const c="#39504f";k.of("smooth",c).lathe([[.2,0],[.2,.05],[.17,.07],[.165,.32],[.13,.36],[.12,.42],[.135,.44],[.135,.47],[.1,.5],[.082,.75],[.075,.78],[.085,.8],[.085,.83],[.07,.86],[.052,3.2],[.046,5.35],[.06,5.37],[.06,5.44],[.045,5.48],[.03,5.66],[.05,5.7],[.03,5.78],[0,5.8]],16);
    k.tube(arc(0,1,12,t=>[0,5.38+.72*sin(t*PI*.62),1.98*pow(t,1.15)]),t=>mix(.042,.03,t),8);k.tube(arc(0,1,10,t=>[0,5.0+.95*pow(t,.8),.05+.85*pow(t,1.6)]),.016,6);k.put([0,5.9,2.08],[0,0,0],1,()=>{k.lathe([[.31,-.02],[.33,0],[.31,.05],[.2,.13],[.09,.17],[.05,.2],[.05,.26],[0,.27]],20);k.of("smooth","#fff0c4",{flag:8});k.lathe([[0,-.16],[.12,-.145],[.21,-.1],[.27,-.02]],18)});
    k.of("smooth",c);k.box([0,1.35,.066],[.09,.24,.02],.006)},
  meter(k){k.of("smooth","#5c666c").lathe([[.075,0],[.075,.02],[.03,.035],[.026,1.02],[.045,1.04],[.045,1.08]],12);k.of("smooth","#7d98a5");k.grid(18,12,(u,v)=>{const a=u*TAU,b=-PI/2+v*PI,e=.75,s=x=>Math.sign(x)*pow(abs(x),e);return [s(sin(a))*s(cos(b))*.105,1.23+s(sin(b))*.17,s(cos(a))*s(cos(b))*.075]},{wide:.6,tall:.5});k.of("smooth","#20303a");k.box([0,1.3,.071],[.12,.085,.012],.005);k.of("smooth",steel,metal);k.box([0,1.17,.074],[.055,.05,.012],.004);k.ball([.0,1.09,.074],.016,.016,.01,8,5)},
  stall(k){
    k.of("wood","#ffffff",dye);for(const z of [-.52,.52])for(let i=0;i<9;i++)k.box([-.98+i*.245,.47,z],[.232,.9,.024],.006,{grain:1});for(const s of [-1,1])for(let i=0;i<4;i++)k.box([s*1.08,.47,-.39+i*.26],[.024,.9,.248],.006,{grain:1});
    k.of("wood","#d9bd8d");for(let i=0;i<5;i++)k.box([0,1.0,-.48+i*.24],[2.34,.045,.23],.008,{grain:0});for(const s of [-1,1])for(const z of [-.5,.5])k.box([s*1.06,1.2,z],[.05,2.4,.05],.006,{grain:1});
    for(let i=0;i<8;i++){k.of("canvas",i%2?"#f8f1e1":"#ffffff",i%2?cloth:{...cloth,...dye});const l=-1.3+i*.325;for(const s of [-1,1]){k.grid(3,6,(u,v)=>{const x=l+u*.325,t=1-v,sag=.05*sin(clamp(t)*PI)*(1-.4*abs(cos(x*PI/1.06)));return [x,2.68-t*.42-sag,s*t*1.02]},{wide:.325,tall:1.1,flip:s<0});k.grid(4,2,(u,v)=>{const x=l+u*.325;return [x,2.26-(1-v)*.2*(.65+.35*sin(clamp(u)*PI)),s*(1.02+.012*sin(x*21)*(1-v))]},{wide:.325,tall:.2,flip:s<0})}}
    // Fruit in crates, heaped and none of them alike.
    const r=random(4);[["#e8862c",.062],["#d2452f",.055],["#c9c04a",.05],["#7d9a3b",.066]].forEach(([c,q],n)=>{const x=-.8+n*.53;k.of("wood",pine);for(const s of [-1,1]){k.box([x,1.1,.1+s*.27],[.48,.12,.014],.004,{grain:0});k.box([x+s*.235,1.1,.1],[.014,.12,.54],.004,{grain:2})}for(let i=0;i<23;i++){const row=i<14?0:1,m=row?3:4,j=row?i-14:i,a=x+((j%m)-(m-1)/2)*q*1.8+(r()-.5)*.02,b=.1+(Math.floor(j/m)-1.3+row*.3)*q*2+(r()-.5)*.02;const t=.86+r()*.28;k.of("smooth",[parseInt(c.slice(1,3),16)*t,parseInt(c.slice(3,5),16)*t,parseInt(c.slice(5,7),16)*t].map(v=>min(255,v)));k.ball([a,1.11+row*q*1.35,b],q,q*.93,q,7,5)}});
  },
  cafe(k){
    pole(k,2.55,.02);k.put([0,0,0],[0,0,0],1,()=>canopy(k,{r:1.27,low:2.08,high:2.52,hem:.14}));
    k.of("smooth",iron).lathe([[.26,0],[.265,.015],[.2,.035],[.05,.055],[.032,.09],[.03,.74],[.07,.755]],18);k.of("concrete","#f3ede1").lathe([[.03,.748],[.53,.75],[.55,.76],[.55,.778],[.54,.788],[0,.79]],30);k.of("smooth",steel,metal).lathe([[.545,.752],[.556,.756],[.556,.78],[.548,.784]],30);
    for(const s of [-1,1])k.put([s*.86,0,s*.08],[0,s*-90+s*7,0],1,()=>chair(k,{metalFrame:iron,of:"wood"}));
    // Somebody has just left.
    k.of("smooth","#fbf8f0");for(const [x,z] of [[.24,.1],[-.2,-.16]]){k.lathe([[.05,.79],[.078,.8],[.074,.803],[0,.797]],14,{warp:(r,y,a)=>[x+sin(a)*r,y,z+cos(a)*r]});k.lathe([[.022,.8],[.034,.82],[.04,.86],[.037,.86],[.03,.83],[0,.826]],12,{warp:(r,y,a)=>[x+sin(a)*r,y,z+cos(a)*r]})}
  },
  board(k){
    // A longboard stood in the sand, with a pale deck, a stringer and three fins.
    const half=t=>.285*pow(max(0,sin(PI*pow(clamp(t),.82))),.62)*(1-.18*t),rock=t=>.1*pow(max(0,t-.72)/.28,2)+.02*pow(1-t,3);
    for(const s of [-1,1]){k.of("smooth",s>0?"#fbf5e6":"#ffffff",s>0?{}:dye);k.grid(10,22,(u,v)=>{const w=half(.012+v*.976),x=(u-.5)*2,q=sqrt(max(0,1-pow(abs(x),2.6)));return [x*w,-.2+v*2.45,s*.032*q*(.35+.65*sin(PI*clamp(.06+v*.88)))+rock(v)]},{wide:.56,tall:2.4,flip:s<0,color:s>0?(u,v)=>abs(v-.62)<.035?coral:abs(v-.52)<.02?teal:undefined:undefined})}
    k.of("wood","#a9774a");k.box([0,1.0,.031],[.008,1.9,.006],.002);
  },
  crate(k){k.of("wood",pine);k.box([0,.45,0],[.8,.8,.8],.004);const side=(p,a,b)=>k.put([0,.45,0],[a,b,0],1,()=>{for(let i=0;i<6;i++)k.box([-.36+i*.144,0,.415+p],[.137,.84,.02],.004,{grain:1});k.of("wood","#bd9566");for(const y of [-.385,.385])k.box([0,y,.437+p],[.88,.11,.024],.005,{grain:0});for(const x of [-.39,.39])k.box([x,0,.436+p],[.1,.66,.022],.005,{grain:1});k.box([0,0,.434+p],[.96,.09,.018],.004,{grain:0,turn:[0,0,41]});k.of("wood",pine)});for(let i=0;i<4;i++)side(0,0,i*90);side(0,-90,0)},
  bush(k,lod=0){k.of("leaves","#ffffff",{flag:2});crown(k,[[0,.42,0,.7],[.45,.32,.18,.48],[-.4,.3,.28,.45],[.05,.35,-.42,.45]],[13,7,3][lod],[.78,.95,1.35][lod],[[0,0,.5],[.5,0,.5]],{seed:7})},
  shrub(k,lod=0){k.of("leaves","#ffffff",{flag:2});crown(k,[[0,.34,0,.6],[.4,.22,.2,.4],[-.35,.2,-.25,.42]],[12,6,3][lod],[.7,.9,1.2][lod],[[0,.5,.5]],{seed:11,tone:[.7,1.1]})},
  tree(k,lod=0){
    k.of("bark","#8f7a63");const r=random(2),n=[10,6,4][lod],limb=(a,b,q,w)=>k.tube(arc(0,1,lod?2:5,t=>[mix(a[0],b[0],t)+.08*sin(t*5+a[0]),mix(a[1],b[1],t),mix(a[2],b[2],t)+.08*cos(t*4+b[2])]),t=>mix(q,w,t),n,{caps:false});
    k.grid(n,lod?3:10,(u,v)=>{const a=u*TAU,y=v*2.5-.05,q=mix(.19,.12,v)+.15*Math.exp(-v*9)*(1+.35*sin(a*5));return [sin(a)*q+.1*sin(v*2.5),y,cos(a)*q+.06*sin(v*4)]},{wide:1.2,tall:2.5});
    const ends=[[1.15,3.7,.5],[-1.05,3.75,-.6],[.2,3.65,-1.15],[-.35,3.9,1.05],[.1,4.6,.05]];for(const e of ends)limb([.06,2.25+r()*.25,-.03],e,.085,.03);
    k.of("leaves","#ffffff",{flag:2});crown(k,[[0,4.55,0,1.45,1.0],[1.15,3.95,.5,1.05,.8],[-1.1,3.95,-.6,1.1,.8],[.2,3.8,-1.2,1.0,.75],[-.35,4.05,1.1,1.0,.75]],[34,15,6][lod],[1.15,1.6,2.4][lod],[[0,0,.5],[.5,0,.5]],{seed:4,tone:[.62,1.1]});
  },
  hedge(k,lod=0){const r=random(6);k.of("leaves","#4d5a34",{flag:0});k.box([0,.5,0],[1.76,.94,.62],.08,{});for(let i=k.U.length/2-1;i>=0;i--){k.U[i*2]=.56+(k.U[i*2]%1+1)%1*.1;k.U[i*2+1]=.7+(k.U[i*2+1]%1+1)%1*.08}k.of("leaves","#ffffff",{flag:2});
    const size=[.42,.6,.95][lod],step=[.21,.36,.62][lod],card=(p,n,s)=>{const t=r()*TAU,side=abs(n[1])>.5?[cos(t),0,sin(t)]:[n[2]*cos(t*.12)+0,sin(t*.12),-n[0]*cos(t*.12)],up=[n[1]*side[2]-n[2]*side[1],n[2]*side[0]-n[0]*side[2],n[0]*side[1]-n[1]*side[0]].map(v=>v*(abs(n[1])>.5?1:-1)),lean=(r()-.35)*.5,q=s*(.8+r()*.4),c=128*(.72+.35*clamp(p[1]/1.1)+r()*.12);
      const b=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([e,f])=>k.corner([0,1,2].map(j=>p[j]+side[j]*e*q+up[j]*f*q+n[j]*(f*lean*q+.02)),[n[0]+side[0]*e*.7+up[0]*f*.7,n[1]+.25+up[1]*f*.7,n[2]+side[2]*e*.7+up[2]*f*.7],[.5+(e+.5)*.5,.5+(.5-f)*.5],[c,c*1.02,c*.94],.03));k.tri(b[0],b[1],b[2]);k.tri(b[0],b[2],b[3])};
    for(const s of [-1,1])for(let x=-.88;x<=.9;x+=step)for(let y=.14;y<1.05;y+=step)card([x+(r()-.5)*.1,y+(r()-.5)*.08,s*.33],[0,0,s],size);
    for(let x=-.88;x<=.9;x+=step)for(let z=-.28;z<=.3;z+=step)card([x+(r()-.5)*.1,1.0,z],[0,1,0],size);for(const s of [-1,1])for(let z=-.24;z<=.26;z+=step)for(let y=.14;y<1.05;y+=step)card([s*.9,y,z],[s,0,0],size)},
  flower(k){k.of("concrete","#d98f6d");const w=.58;for(const [x,z,a] of [[0,w,0],[0,-w,180],[w,0,90],[-w,0,270]])k.put([x,0,z],[0,a,0],1,()=>{k.box([0,.24,0],[1.18,.48,.07],.02,{steps:2});k.box([0,.485,.01],[1.26,.06,.12],.016,{steps:2})});k.of("scrub","#5d4938").grid(6,6,(u,v)=>[(u-.5)*1.1,.43+.03*noise(u*5,v*5),(.5-v)*1.1],{});
    const r=random(9);for(let i=0;i<14;i++){const x=(r()-.5)*.86,z=(r()-.5)*.86;k.put([x,.42,z],[0,r()*360,0],1,()=>tuft(k,2,.44+r()*.12,i%2?[.5,.5,.5]:[0,.5,.5],{seed:i,spread:.06,tint:[132,132,132]}))}},
  box(k){k.of("smooth","#ffffff",dye);k.box([0,.62,0],[.54,1.06,.44],.03,{steps:3});k.of("smooth","#39424c");k.box([0,.045,0],[.5,.09,.4],.01);k.of("smooth","#ffffff",dye);k.box([0,1.17,0],[.57,.07,.47],.03,{steps:3});k.of("smooth","#22343f");k.box([0,.88,.221],[.4,.3,.012],.006);k.of("smooth",steel,metal);k.box([0,.7,.23],[.3,.025,.03],.008);k.box([.17,.55,.225],[.05,.09,.02],.005);k.of("canvas","#f2ecdd");k.box([0,.88,.2265],[.35,.25,.004],.001)},
  buoy(k){k.of("smooth","#d9502f").lathe([[.08,-.5],[.3,-.35],[.5,-.05],[.55,.12],[.55,.26],[.5,.34],[.3,.42],[.12,.45]],22);k.of("smooth","#f0ece2").lathe([[.553,.13],[.562,.14],[.562,.2],[.553,.21]],22);k.of("smooth","#d9502f");for(let i=0;i<4;i++){const a=i/4*TAU+.4;k.tube([[sin(a)*.3,.4,cos(a)*.3],[sin(a)*.12,1.08,cos(a)*.12]],.02,6)}k.tube(ring(.21,.74,16),.012,5,{closed:true});k.lathe([[.15,1.06],[.17,1.08],[.15,1.1],[.06,1.11]],14);k.of("smooth","#fff3d0",{flag:8}).lathe([[.055,1.1],[.075,1.13],[.075,1.24],[.05,1.29],[0,1.3]],12);k.of("scrub","#4d5a3c").lathe([[.31,-.34],[.515,-.04],[.553,.08]],22)},
  pin(k){k.of("smooth","#f8f3e6").lathe([[.4,0],[.43,.05],[.52,.5],[.61,1.0],[.6,1.35],[.5,1.75],[.36,2.12],[.27,2.42],[.255,2.6],[.29,2.85],[.33,3.08],[.31,3.28],[.2,3.42],[0,3.47]],28,{color:y=>y>2.3&&y<2.45||y>2.58&&y<2.7?"#d8463a":undefined});for(const y of [2.36,2.62])k.of("smooth",red).lathe([[.284-(y-2.36)*.1,y-.05],[.29-(y-2.36)*.11,y],[.268-(y-2.36)*.0,y+.05]],28)},
  flamingo(k){k.of("smooth",iron);for(const s of [-1,1])k.tube([[s*.06,-.1,.02],[s*.06,.82,0]],.006,5);k.of("smooth","#ffffff",dye);k.ball([0,.94,-.02],.13,.15,.27,14,10);k.put([0,1.0,-.24],[38,0,0],1,()=>k.ball([0,0,0],.07,.05,.18,10,7));const neck=[[0,.98,.17],[0,1.08,.3],[0,1.22,.31],[0,1.32,.23],[0,1.41,.2],[0,1.49,.26],[0,1.48,.34]];k.tube(arc(0,1,16,t=>{const f=t*(neck.length-1),i=min(neck.length-2,Math.floor(f)),q=smooth(f-i);return neck[i].map((v,j)=>mix(v,neck[i+1][j],q))}),t=>mix(.055,.034,t),9);k.ball([0,1.48,.33],.05,.052,.075,10,8);k.of("smooth","#f6e6c8").tube([[0,1.47,.38],[0,1.45,.44],[0,1.41,.47]],t=>mix(.03,.018,t),8);k.of("smooth","#222").tube([[0,1.415,.468],[0,1.36,.47]],t=>mix(.019,.005,t),8);for(const s of [-1,1])k.ball([s*.044,1.5,.35],.009,.009,.009,6,4);for(const s of [-1,1]){k.of("smooth","#ffffff",dye);k.put([s*.11,.97,-.05],[14,s*8,s*12],1,()=>k.ball([0,0,0],.04,.1,.21,10,8))}},
  fence(k){k.of("wood","#f1ede2");for(const s of [-1,0,1]){k.box([s*.8,.5,0],[.095,1.06,.095],.008,{grain:1});k.put([s*.8,1.03,0],[0,45,0],1,()=>k.lathe([[.072,0],[.072,.012],[0,.06]],4,{crease:10}))}for(const y of [.36,.8])k.box([0,y,.052],[1.92,.1,.026],.006,{grain:0});for(let i=0;i<14;i++)if((i-0.5)%6.1>.1){const x=-.88+i*.135;k.box([x,.52,.076],[.072,.86,.018],.005,{grain:1})}},
  signal(k){const c="#3a4a4c";k.of("smooth",c).lathe([[.21,0],[.21,.03],[.17,.05],[.165,.36],[.12,.42],[.1,.5],[.085,3.0],[.075,5.35],[.09,5.37],[.09,5.42],[0,5.47]],16);k.tube(arc(0,1,10,t=>[-5.2*t,5.05+.36*sin(t*PI*.55),0]),t=>mix(.075,.045,t),10);
    for(const x of [-4.6,-.02]){const y=x<-1?5.35:3.4;k.of("smooth","#2a3238");k.box([x,y,.14],[.38,1.2,.22],.05,{steps:3});k.of("smooth","#e8bd4e");k.box([x,y,.05],[.58,1.4,.02],.008);k.of("smooth","#2a3238");for(let j=0;j<3;j++){const h=y+(1-j)*.38;k.grid(12,1,(u,v)=>{const a=(u-.5)*PI*1.25;return [x+sin(a)*.165,h+cos(a)*.165,.25+(1-v)*.17*(.55+.45*cos(a))]},{wide:.6,tall:.17})}if(x>-1)for(const h of [3.05,3.75])k.box([x,h,.03],[.08,.05,.18],.01)}
    k.of("smooth","#e8bd4e");k.box([.1,1.15,0],[.09,.26,.16],.02,{steps:2});k.of("smooth",steel,metal).put([.148,1.15,0],[0,0,-90],1,()=>k.lathe([[.036,0],[.036,.014],[0,.018]],12))},
  pump(k){k.of("concrete","#d6d0c3");k.box([0,.09,0],[1.02,.18,.7],.03,{steps:2});k.of("smooth","#ece7da");k.box([0,.98,0],[.7,1.6,.44],.05,{steps:3});k.of("smooth","#d95a45");k.box([0,.5,0],[.72,.62,.46],.05,{steps:3});k.of("smooth","#d95a45");k.box([0,1.88,0],[.76,.26,.52],.08,{steps:4});for(const s of [-1,1]){k.of("smooth","#1e2c33");k.box([0,1.42,s*.222],[.52,.34,.02],.01);k.of("smooth","#c9f1ee",{flag:8});for(const y of [1.5,1.41,1.33])k.box([.03,y,s*.234],[.34,.045,.004],.001);k.of("smooth","#ff9f8a",{flag:8});k.box([0,1.88,s*.262],[.5,.1,.004],.001)}
    for(const s of [-1,1]){k.of("smooth",rubber);k.tube([[s*.37,1.2,0],[s*.52,.9,.05],[s*.5,.42,.12],[s*.42,.4,.16],[s*.41,.9,.12],[s*.4,1.15,.08]],.017,7);k.of("smooth","#33605c");k.box([s*.39,1.2,.05],[.06,.2,.1],.02,{steps:2});k.of("smooth",steel,metal);k.tube([[s*.4,1.24,.08],[s*.42,1.12,.19]],.014,6)}},
  speaker(k){k.of("concrete","#d3c6b2");k.box([0,.05,0],[.34,.1,.34],.02,{steps:2});k.of("smooth","#e5e2d9").lathe([[.05,.1],[.05,.115],[.02,.13],[.018,1.04]],10);k.of("smooth","#8aa0aa");k.box([0,1.18,0],[.32,.28,.2],.035,{steps:3});k.of("smooth",steel,metal);k.box([0,1.18,.102],[.24,.2,.01],.004);k.of("smooth","#1d262c");for(let i=0;i<5;i++)k.box([0,1.11+i*.034,.108],[.19,.012,.004],.001);k.of("smooth",red);k.lathe([[.018,0],[.016,.014],[0,.016]],10,{warp:(r,y,a)=>[.0+sin(a)*r,1.075+cos(a)*r,.108+y]})},
  chair(k){chair(k)},
  duck(k){k.of("smooth","#f3c63c");k.grid(26,18,(u,v)=>{const a=u*TAU,b=-PI/2+v*PI,c=cos(b),y=sin(b),tail=max(0,-cos(a)),R=1.02*pow(c,.8);return [sin(a)*R*.92,.5+y*.52*(1+.0*tail)+.42*pow(tail,4)*pow(c,.8)*smooth(v*1.4),cos(a)*R*(1+.12*tail*v)]},{wide:4,tall:1.6});k.ball([0,1.32,.42],.45,.43,.45,22,16);k.lathe([[.46,.86],[.4,.96],[.38,1.05]],22,{warp:(r,y,a)=>[sin(a)*r,y,.42+cos(a)*r]});k.of("smooth","#e8782e");for(const [y,s,h] of [[1.22,1,.05],[1.15,.8,.035]])k.grid(12,8,(u,v)=>{const a=u*TAU,b=-PI/2+v*PI;return [sin(a)*cos(b)*.2*s,y+sin(b)*h,.86+cos(a)*cos(b)*.17*s]});for(const s of [-1,1]){k.of("smooth","#fbf8f0").ball([s*.2,1.46,.78],.075,.085,.05,10,8);k.of("smooth","#1c1c22").ball([s*.205,1.46,.815],.042,.05,.03,10,8);k.of("smooth","#f3c63c");k.put([s*.86,.62,-.05],[-8,s*6,s*14],1,()=>k.ball([0,0,0],.12,.24,.5,14,9))}},
  mast(k){k.of("smooth","#dcd6c8").lathe([[.2,0],[.2,.05],[.15,.08],[.13,.5],[.1,4],[.075,8.9],[.09,8.92],[.09,8.98],[.04,9.02]],14);k.of("smooth","#f2c75a").ball([0,9.14,0],.14,.14,.14,14,10);k.of("smooth",steel,metal);k.box([.1,1.2,0],[.03,.16,.03],.008);k.of("canvas","#ece4d2").tube([[.1,1.25,0],[.095,8.8,0]],.008,4)},
  cactus(k){k.of("smooth","#6f9450");const rib=(path,r)=>k.tube(path,r,24,{caps:false});for(const [p,q] of [[arc(0,1,16,t=>[.02*sin(t*5),t*2.02,0]),.2],...[-1,1].map(s=>[arc(0,1,14,t=>{const a=min(1,t*2.2),b=max(0,t-.45)/.55;return [s*(.12+.42*sin(a*PI/2)),.9+s*.2+.12*(1-cos(a*PI/2))+b*.78,0]}),.115])]){const from=k.P.length/3;rib(p,t=>q*(t>.88?sqrt(max(.0004,1-pow((t-.88)/.12,2))):1));const seg=25;for(let i=from;i<k.P.length/3;i++){const j=(i-from)%seg,g=1+.1*cos(j/24*TAU*12),row=Math.floor((i-from)/seg),o=p[min(p.length-1,row)];for(let e=0;e<3;e++)k.P[i*3+e]=o[e]+(k.P[i*3+e]-o[e])*g;const t=.9+.12*cos(j/24*TAU*12);for(let e=0;e<3;e++)k.C[i*3+e]=min(255,k.C[i*3+e]*t)}}
    k.of("canvas","#e58aa0",cloth);for(let i=0;i<8;i++){const a=i/8*TAU;k.put([0,2.0,0],[0,a*57.3,0],1,()=>k.grid(2,3,(u,v)=>[(u-.5)*.06*sin(PI*(.15+v*.75)),.0+v*.1,.02+v*.06+.0],{}))}},
  drum(k){k.of("smooth","#ffffff",dye).lathe([[.33,.0],[.352,.004],[.356,.02],[.345,.035],[.345,.3],[.358,.315],[.358,.335],[.345,.35],[.345,.62],[.358,.635],[.358,.655],[.345,.67],[.345,.93],[.356,.945],[.352,.965],[.335,.965],[.33,.94],[0,.938]],24);k.of("smooth",steel,metal);k.lathe([[.045,.938],[.045,.956],[.03,.96],[0,.96]],12,{warp:(r,y,a)=>[.18+sin(a)*r,y,cos(a)*r]})},
  melon(k){k.of("smooth","#ffffff");const r=random(3),dark=[52,92,46],light=[132,164,88];k.grid(36,18,(u,v)=>{const b=PI-v*PI,a=u*TAU;return [sin(a)*sin(b)*.235,.215+cos(b)*.215,cos(a)*sin(b)*.29]},{wide:1.4,tall:.8,color:(u,v)=>{const s=smooth((sin(u*TAU*9+noise(u*30,v*12)*1.5)+.25)*1.4);return dark.map((d,i)=>mix(d,light[i],s))}});void r;k.of("wood","#8a7a4e").tube([[0,.42,.0],[.02,.455,.01],[.05,.465,.02]],.009,5)},
  // Small things that only dress a place. Nobody bumps into them.
  tuft(k,lod=0){for(let i=0;i<(lod?1:4);i++)k.put([i?.2*Math.cos(i*2.1):0,0,i?.2*Math.sin(i*2.1):0],[0,i*70,0],1,()=>tuft(k,lod?3:4,lod?1.15:i?.75:1.05,i%2?[.5,0,.5]:[0,0,.5],{seed:i+2,spread:.12,tint:[128,132,100]}))},
  bloom(k,lod=0){for(let i=0;i<(lod?1:3);i++)k.put([i?.2*(i*2-3):0,0,i?.16:0],[0,i*80,0],1,()=>tuft(k,lod?2:3,.4,i%2?[.5,.5,.5]:[0,.5,.5],{seed:i+5}))},
  shell(k){k.of("smooth","#f3ddcb");k.grid(18,8,(u,v)=>{const a=(u-.5)*2.5,R=v*.05,f=1+.05*cos(u*PI*18)*v;return [sin(a)*R*f,.003+.022*sin(clamp(v)*PI*.75)*(.6+.4*cos(a)),cos(a)*R*f-.02]},{color:(u,v)=>{const t=.5+.5*cos(u*PI*18);return [mix(238,250,t),mix(196,232,t)-v*10,mix(176,214,t)-v*12]}})},
  star(k){k.of("sand","#d98a56");k.grid(40,6,(u,v)=>{const a=u*TAU,R=.032+.055*pow(.5+.5*cos(a*5),1.6);return [sin(a)*R*(1-v),.004+.02*smooth(v)*(.5+.5*pow(.5+.5*cos(a*5),.5)),cos(a)*R*(1-v)]},{wide:.5,tall:.1})},
  weed(k){const r=random(12);k.of("canvas","#ffffff",{flag:2});for(let i=0;i<14;i++){const a=r()*TAU,x=(r()-.5)*.5,z=(r()-.5)*.3,l=.12+r()*.24,c=[92+r()*34,68+r()*26,40];k.strip(arc(0,1,4,t=>[x+sin(a+t*1.6*(r()-.2))*l*t,.012+.02*sin(t*5+i)+.006*i/3,z+cos(a+t)*l*t]),t=>.034*(1-t*.6),{side:[cos(a),0,-sin(a)],color:()=>c})}},
  cooler(k){k.of("smooth","#ffffff",dye);k.box([0,.17,0],[.52,.31,.32],.04,{steps:4});k.of("smooth","#f4f0e6");k.box([0,.355,0],[.55,.08,.35],.03,{steps:3});k.tube([[-.28,.3,0],[-.285,.43,0],[-.24,.46,0],[.24,.46,0],[.285,.43,0],[.28,.3,0]],.012,7);k.of("smooth","#3c4a50");k.box([0,.31,.168],[.07,.05,.02],.008)},
  ringbuoy(k){k.of("smooth","#ffffff");k.tube(ring(.3,.075,28),.072,12,{closed:true,color:t=>Math.floor(t*8+.5)%2?"#d8463a":"#f6f1e6"});k.of("canvas","#efe6d2").tube(Array.from({length:32},(_,i)=>{const a=i/32*TAU,p=.375+.02*abs(sin(a*2));return [sin(a)*p,.07,cos(a)*p]}),.007,4,{closed:true})},
  flops(k){for(const s of [-1,1])k.put([s*.075,0,s*.03],[0,s*9,0],1,()=>{k.of("smooth","#ffffff",dye);const o=[[-.03,-.125],[.03,-.125],[.042,-.03],[.05,.07],[.03,.125],[-.015,.135],[-.045,.08],[-.035,-.03]];k.put([0,.012,0],[90,0,0],1,()=>k.plate(o.map(([x,y])=>[x,y]),.02,.004));k.of("smooth","#fbf2e0");for(const e of [-1,1])k.tube([[0,.022,.07],[e*.028,.05,.03],[e*.04,.024,-.02]],.0045,5)})},
};
export default things;
