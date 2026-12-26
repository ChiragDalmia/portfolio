// Makes the things that stand about in the city, and the surfaces they share: node tools/art/world.mjs <folder of downloads> [layers|shapes]
// The downloads are free pictures and scans, listed in city/art/licences.txt. Each sits in a folder with its own name.
import { mkdirSync,writeFileSync } from "node:fs";
import * as T from "three";
import { MeshoptEncoder,MeshoptSimplifier } from "meshoptimizer";
import { Kit,TAU,clamp,layers,mix,noise,random,smooth } from "./shapes.mjs";
import things,{ frond } from "./things.mjs";
import { bounds,pixels,readScan,sharp,snap } from "./scan.mjs";

const [,,src,only]=process.argv,out="city/art/world/",n=1024,at=(id,f)=>src+"/"+id+"/"+f,scan=id=>readScan(at(id,id+".gltf"));
mkdirSync(out,{recursive:true});await MeshoptSimplifier.ready;await MeshoptEncoder.ready;
const wrap=v=>((v%n)+n)%n,sheet=()=>({c:new Float32Array(n*n*3).fill(.5),m:new Float32Array(n*n).fill(1),x:new Float32Array(n*n),y:new Float32Array(n*n),s:new Float32Array(n*n).fill(.2)});
// The same picture without its slow changes of light, so a floor of it never shows where it repeats.
function level(plane,r=90,keep=.25){
  const pass=(a,dx)=>{const o=new Float32Array(n*n);for(let j=0;j<n;j++){const i=k=>dx?j*n+wrap(k):wrap(k)*n+j;let s=0;for(let k=-r;k<=r;k++)s+=a[i(k)];for(let k=0;k<n;k++){o[i(k)]=s/(2*r+1);s+=a[i(k+r+1)]-a[i(k-r)]}}return o};
  const soft=pass(pass(pass(pass(plane,true),false),true),false),mean=plane.reduce((s,v)=>s+v,0)/n/n;return plane.map((v,i)=>v/mix(soft[i],mean,keep)*.5);
}
async function tiled(id,{keep=.25,hue=.5,deep=1,gloss=1,contrast=1,green=false}={}){
  const [d,o,r]=await Promise.all([pixels(at(id,"diff.jpg"),n),pixels(at(id,"nor.jpg"),n),pixels(at(id,"rough.jpg"),n)]),t=sheet(),lum=new Float32Array(n*n),part=[0,1,2].map(()=>new Float32Array(n*n));
  for(let i=0;i<n*n;i++){lum[i]=(d.data[i*4]*.3+d.data[i*4+1]*.6+d.data[i*4+2]*.1)/255;for(let e=0;e<3;e++)part[e][i]=d.data[i*4+e]/255}
  const grey=level(lum,90,keep),full=part.map(p=>level(p,90,keep));
  for(let i=0;i<n*n;i++){for(let e=0;e<3;e++)t.c[i*3+e]=clamp(.5+(mix(grey[i],full[e][i],hue)-.5)*contrast);t.x[i]=(o.data[i*4]/127.5-1)*deep;t.y[i]=(o.data[i*4+1]/127.5-1)*deep;t.s[i]=clamp((1-r.data[i*4]/255)*gloss);if(green)t.m[i]=smooth(clamp((d.data[i*4+1]*1.05-d.data[i*4+2])/70-.25))}
  return t;
}
// A relief given as heights in units of one texel.
const carve=(t,h)=>{for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=(h[y*n+wrap(x-1)]-h[y*n+wrap(x+1)])/2,b=(h[wrap(y+1)*n+x]-h[wrap(y-1)*n+x])/2,l=Math.hypot(a,b,1);t.x[y*n+x]=a/l;t.y[y*n+x]=b/l}return t};
// Bare feet that crossed soft sand: a heel, a ball, an arch and five toes, each pressed in with a rim pushed up round it.
function prints(){
  const t=sheet(),h=new Float32Array(n*n),r=random(21),M=n/4,deep=new Float32Array(n*n);
  const step=(X,Y,a,s,k)=>{const c=Math.cos(a),d=Math.sin(a);for(let j=-70;j<=70;j++)for(let i=-45;i<=45;i++){
    const u=i/M*s,v=j/M,o=(x,y,rx,ry)=>Math.hypot((u-x)/rx,(v-y)/ry);
    let q=Math.min(o(0,-.085,.036,.045),o(.004,.055,.05,.05),Math.max(o(.02,-.015,.028,.075),.2));for(let e=0;e<5;e++)q=Math.min(q,o(-.036+e*.02,.122-e*e*.0035,.0125-e*.0012,.014-e*.001)*1.05);
    if(q>2.2)continue;const dent=-(1-smooth((q-.62)/.55))*6.4,rim=Math.exp(-(((q-1.35)/.32)**2))*1.5*(1+.5*noise(i*.15,j*.15,X)),x=wrap(Math.round(X+i*c-j*d)),y=wrap(Math.round(Y+i*d+j*c)),z=y*n+x;
    if(k*(Math.abs(dent)+rim)>Math.abs(h[z]))h[z]=(dent+rim)*k;deep[z]=Math.max(deep[z],(1-smooth((q-.55)/.6))*k)}};
  for(let w=0;w<3;w++){let x=r()*n,y=r()*n,a=r()*TAU;for(let i=0;i<9;i++){const s=i%2?1:-1;step(x+Math.cos(a)*s*.085*M,y+Math.sin(a)*s*.085*M,a+s*.12+(r()-.5)*.15,s,.65+r()*.35);x+=-Math.sin(a)*.6*M;y+=Math.cos(a)*.6*M;a+=(r()-.5)*.22}}
  const soft=new Float32Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){let s=0;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)s+=h[wrap(y+j)*n+wrap(x+i)];soft[y*n+x]=s/9}
  carve(t,soft);for(let i=0;i<n*n;i++){t.m[i]=deep[i];for(let e=0;e<3;e++)t.c[i*3+e]=.5*(1-.2*deep[i])}return t;
}
// Every picture that is not a photo repeats without a seam, because its noise does.
const tile=(f,seed=0)=>(x,y)=>{const a=x/n,b=y/n,p=(i,j)=>noise((a+i)*f,(b+j)*f,seed);const u=smooth(a),v=smooth(b);return mix(mix(p(0,0),p(-1,0),u),mix(p(0,-1),p(-1,-1),u),v)};
function canvas(){const t=sheet(),h=new Float32Array(n*n),a=tile(60,1),b=tile(9,2),c=tile(200,3);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x/8,v=y/8,over=(Math.floor(u)+Math.floor(v))%2,p=Math.sin(u%1*Math.PI),q=Math.sin(v%1*Math.PI),i=y*n+x;h[i]=(over?p*1.5+q*.5:q*1.5+p*.5)*(1+.35*a(x,y))*1.6;const g=clamp(.5*(.86+.09*h[i]/1.6+.06*a(x,y)+.05*b(x,y)+.05*c(x,y)));for(let e=0;e<3;e++)t.c[i*3+e]=g;t.s[i]=.12}return carve(t,h)}
function plain(){const t=sheet(),h=new Float32Array(n*n),a=tile(90,4),b=tile(7,5),c=tile(26,6),r=random(3),scar=new Float32Array(n*n);
  for(let k=0;k<150;k++){let x=r()*n,y=r()*n;const d=r()*TAU,l=20+r()*r()*220,w=.3+r()*.7;for(let i=0;i<l;i++){x+=Math.cos(d+i*.002);y+=Math.sin(d+i*.002);scar[wrap(Math.round(y))*n+wrap(Math.round(x))]=w}}
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x,dust=smooth(b(x,y)*.8+c(x,y)*.4+.35);h[i]=a(x,y)*.28+c(x,y)*.8-scar[i]*.35;const g=clamp(.5*(.98+.03*a(x,y)-.05*dust+scar[i]*.09));for(let e=0;e<3;e++)t.c[i*3+e]=g*(e===2?1-.02*dust:1);t.s[i]=clamp(.72-.22*dust+.06*a(x,y)-scar[i]*.2)}return carve(t,h)}
// Where a leaf ends its colour runs on, so no dark line shows round it.
function bleed(c,m){let w=n;const pyramid=[{w,c:Float32Array.from(c),a:Float32Array.from(m)}];while(w>1){const q=pyramid.at(-1),h=w/2,C=new Float32Array(h*h*3),A=new Float32Array(h*h);for(let y=0;y<h;y++)for(let x=0;x<h;x++){let s=0;const o=[0,0,0];for(const k of [y*2*w+x*2,y*2*w+x*2+1,(y*2+1)*w+x*2,(y*2+1)*w+x*2+1]){const a=q.a[k];s+=a;for(let e=0;e<3;e++)o[e]+=q.c[k*3+e]*a}const i=y*h+x;A[i]=Math.min(1,s);for(let e=0;e<3;e++)C[i*3+e]=s?o[e]/s:0}pyramid.push({w:h,c:C,a:A});w=h}
  for(let l=pyramid.length-2;l>=0;l--){const q=pyramid[l],u=pyramid[l+1];for(let y=0;y<q.w;y++)for(let x=0;x<q.w;x++){const i=y*q.w+x,k=(y>>1)*u.w+(x>>1),a=clamp(q.a[i]*3);for(let e=0;e<3;e++)q.c[i*3+e]=mix(u.c[k*3+e],q.c[i*3+e],a);q.a[i]=1}}return pyramid[0].c}
function paste(t,pic,x0,y0){for(let y=0;y<pic.h;y++)for(let x=0;x<pic.w;x++){const i=y*pic.w+x,k=(y+y0)*n+x+x0;for(let e=0;e<3;e++)t.c[k*3+e]=pic.data[i*4+e]/255;t.m[k]=pic.data[i*4+3]/255;t.x[k]=clamp(pic.way[i*3]*.8,-1,1);t.y[k]=clamp(pic.way[i*3+1]*.8,-1,1);t.s[k]=.3}}
async function cards(list){const t=sheet();t.m.fill(0);t.c.fill(0);for(const [i,o] of list.entries()){const pic=await snap(o.parts,500,{dark:60,turn:o.turn});for(let k=0;k<500*500;k++)for(let e=0;e<3;e++)pic.data[k*4+e]=Math.min(255,pic.data[k*4+e]*(o.tone?.[e]??1));paste(t,pic,(i%2)*512+6,Math.floor(i/2)*512+6+(o.drop??0))}t.c=bleed(t.c,t.m);return t}
const named=(id,re)=>scan(id).filter(p=>re.test(p.name));
async function fronds(){const t=sheet();t.m.fill(0);t.c.fill(0);for(const dry of [0,1]){const k=new Kit();frond(k,{long:3.1,rise:0,droop:0,rows:42,seed:4,dry:!!dry,cut:3});const p={name:"frond",at:new T.Matrix4(),P:k.P,N:k.N,I:k.I,C:k.C};
  const pic=await snap([p],1010,{fine:2,turn:new T.Matrix4().makeRotationX(Math.PI/2),box:new T.Box3(new T.Vector3(-1.55,-3.1,-9),new T.Vector3(1.55,0,9))});
  // Seen from above the stem runs down the page: turn it round so it grows up.
  for(let y=0;y<1010;y++)for(let x=0;x<500;x++){const i=y*1010+255+x,k2=(n-1-(y+7))*n+dry*512+6+x;const j=i;t.m[k2]=pic.data[j*4+3]/255;for(let e=0;e<3;e++)t.c[k2*3+e]=pic.data[j*4+e]/255;t.x[k2]=clamp(pic.way[j*3]*.7,-1,1);t.y[k2]=clamp(-pic.way[j*3+1]*.7,-1,1);t.s[k2]=.42}}t.c=bleed(t.c,t.m);return t}
// Rock is greyed and brought to one brightness, so a boulder looks like the hill it lies on.
async function worn(list,rocks=[]){const t=sheet();for(const [i,p] of list.entries()){const s=512,[c,a,o]=await Promise.all([pixels(p.color,s),pixels(p.arm,s),pixels(p.normal,s)]);if(rocks.includes(i)){const L=k=>c.data[k]*.3+c.data[k+1]*.6+c.data[k+2]*.1;let sum=0;for(let k=0;k<s*s*4;k+=4)sum+=L(k);const up=128/(sum/s/s);for(let k=0;k<s*s*4;k+=4){const l=L(k);for(let e=0;e<3;e++)c.data[k+e]=Math.min(255,mix(l,c.data[k+e],.25)*up)}}for(let y=0;y<s;y++)for(let x=0;x<s;x++){const q=(y*s+x)*4,k=(y+(i>>1)*s)*n+x+(i%2)*s;for(let e=0;e<3;e++)t.c[k*3+e]=c.data[q+e]/255;t.m[k]=a.data[q]/255;t.x[k]=o.data[q]/127.5-1;t.y[k]=o.data[q+1]/127.5-1;t.s[k]=1-a.data[q+1]/255}}return t}
const one=(id,re=/./)=>scan(id).find(p=>re.test(p.name));
const make={
  sand:()=>tiled("dense_sand",{keep:0,hue:.3,deep:.8,contrast:.8}),trod:()=>tiled("sand_03",{keep:0,hue:.2}),prints,
  rock:()=>tiled("rock_face_03",{hue:.55}),scrub:()=>tiled("aerial_grass_rock",{keep:.6,hue:0,green:true}),turf:()=>tiled("leafy_grass",{hue:.35,keep:.1}),bark:()=>tiled("palm_tree_bark",{hue:.35,keep:.5,deep:1}),
  wood:()=>tiled("wood_planks_grey",{hue:.25,contrast:.5,keep:.4,gloss:1.2}),canvas,smooth:plain,concrete:()=>tiled("concrete_floor_worn_001",{hue:.3}),
  scans:()=>worn([one("fire_hydrant"),one("wine_barrel_01"),one("old_tyre"),one("planter_pot_clay")]),more:()=>worn([one("namaqualand_boulder_04"),one("namaqualand_boulder_06"),one("dry_branches_medium_01"),one("boulder_01")],[0,1,3]),
  leaves:()=>cards([{parts:named("searsia_lucida",/_e_/),tone:[.92,1,.9]},{parts:named("searsia_lucida",/_d_/),tone:[.92,1,.9]},{parts:named("shrub_02",/_b/),tone:[1.05,1.1,1]},{parts:named("searsia_lucida",/_a_/),tone:[.8,.95,.85]}]),
  plants:()=>cards([{parts:named("grass_medium_02",/_e/),tone:[1.15,1.15,1]},{parts:named("grass_medium_02",/_d/),tone:[1.1,1.12,1]},{parts:named("flower_gazania",/_h_/)},{parts:named("periwinkle_plant",/_01_/)}]),fronds,
};
// Colour, then four grey planes one below the other: cover, two slopes, shine. The phone gets a quarter of it.
async function layer(name){
  const t=await make[name](),rgb=Buffer.alloc(n*n*3),grey=Buffer.alloc(n*n*4);for(let i=0;i<n*n*3;i++)rgb[i]=clamp(t.c[i])*255;for(let i=0;i<n*n;i++){grey[i]=clamp(t.m[i])*255;grey[n*n+i]=clamp(t.x[i]*.5+.5)*255;grey[n*n*2+i]=clamp(t.y[i]*.5+.5)*255;grey[n*n*3+i]=clamp(t.s[i])*255}
  const cut=["leaves","plants","fronds"].includes(name),flat=["sand","canvas","smooth","prints","concrete"].includes(name),color=(s,q)=>sharp(rgb,{raw:{width:n,height:n,channels:3}}).resize(s,s).avif({quality:q,effort:7}).toBuffer(),plain=(s,q)=>sharp(grey,{raw:{width:n,height:n*4,channels:1}}).resize(s,s*4).toColourspace("b-w").avif({quality:q,effort:7}).toBuffer();
  const files={color:await color(flat?512:1024,flat?62:cut?66:58),relief:await plain(cut?1024:512,cut?58:64),"s.color":await color(flat?256:512,54),"s.relief":await plain(cut?512:256,56)};let sum="";
  for(const [k,b] of Object.entries(files)){writeFileSync(out+name+"."+k+".avif",b);sum+=" "+k+" "+(b.length/1024).toFixed(0)}console.log(name.padEnd(9)+sum);return [files.color.length+files.relief.length,files["s.color"].length+files["s.relief"].length];
}
if(only!=="shapes"){let a=0,b=0;for(const name of layers){if(only&&only!=="layers"&&only!==name)continue;const [x,y]=await layer(name);a+=x;b+=y}console.log("surfaces",(a/1024).toFixed(0),"KB, phone",(b/1024).toFixed(0),"KB")}
// Seams keep a shape from getting simpler. Where they stand in the way, they give.
function simpler(I,P,att,size,weights,count,error){
  let o;for(const flags of [[],["Permissive"],["Permissive","Prune"]]){[o]=MeshoptSimplifier.simplifyWithAttributes(I,P,3,att,size,weights,null,count,error,flags);if(o.length<=count*1.25)return o;error*=1.6}
  return MeshoptSimplifier.simplifySloppy(I,P,3,null,count,.3)[0];
}
// Scans keep their own picture, and only as many corners as their outline needs.
function scanned(k,parts,tris,cell,of,{move=[0,0,0],size=1,turn=0,color="#808080"}={}){
  k.of(of,color);k.put(move,[0,turn,0],size,()=>{for(const p of parts){
    const share=Math.max(60,Math.round(tris*p.I.length/parts.reduce((s,q)=>s+q.I.length,0))),m=p.at,P=new Float32Array(p.P.length),v=new T.Vector3(),q=new T.Matrix3().getNormalMatrix(m);for(let i=0;i<P.length;i+=3)v.fromArray(p.P,i).applyMatrix4(m).toArray(P,i);
    const index=simpler(p.I,P,p.N,3,[.4,.4,.4],share*3,.05),map=new Map(),base=i=>{if(!map.has(i)){v.fromArray(p.N,i*3).applyMatrix3(q);const s=.006,u=Math.min(1-s,Math.max(s,p.U[i*2])),w=Math.min(1-s,Math.max(s,p.U[i*2+1]));map.set(i,k.corner([P[i*3],P[i*3+1],P[i*3+2]],[v.x,v.y,v.z],[(cell[0]+u)/2,(cell[1]+w)/2]))}return map.get(i)};
    for(let i=0;i<index.length;i+=3)k.tri(base(index[i]),base(index[i+1]),base(index[i+2]))}});
}
const centred=parts=>{const b=bounds(parts),c=b.getCenter(new T.Vector3());return parts.map(p=>({...p,at:new T.Matrix4().makeTranslation(-c.x,-b.min.y,-c.z).multiply(p.at)}))};
const stones=[one("namaqualand_boulder_04"),one("namaqualand_boulder_06")].map(p=>centred([p]));
const extra={
  hydrant(k){const p=centred(named("fire_hydrant",/^(?!.*aged)(?!.*chain)/));scanned(k,p,3400,[0,0],"scans",{size:1.12,turn:0})},
  barrel(k){scanned(k,centred(scan("wine_barrel_01")),1800,[1,0],"scans",{size:1.16})},
  tyres(k){const p=one("old_tyre"),flat={...p,at:new T.Matrix4().makeRotationX(Math.PI/2).multiply(p.at)};for(let i=0;i<5;i++)scanned(k,[flat],900,[0,1],"scans",{move:[.03*Math.sin(i*4),.16+i*.232,.03*Math.cos(i*5)],size:[1.95,1.45,1.95],turn:i*70,color:i%2?"#f0ece2":"#808080"})},
  rock(k){scanned(k,stones[0],2200,[0,0],"more",{move:[-.12,-.2,0],size:.86,turn:20,color:"#7f776d"});scanned(k,stones[1],900,[1,0],"more",{move:[1.02,-.08,.42],size:1.05,turn:70,color:"#7f776d"})},
  stone(k){scanned(k,stones[1],420,[1,0],"more",{move:[0,-.06,0],size:.5,color:"#827a70"})},
  drift(k){scanned(k,centred(named("dry_branches_medium_01",/_a$/)),1100,[0,1],"more",{move:[0,-.05,0],size:1.25,color:"#a49a8c"})},
  crag(k){scanned(k,centred([one("boulder_01")]),1500,[1,1],"more",{move:[0,-.14,0],size:1.5,color:"#7c746a"})},
  pot(k){scanned(k,centred([one("planter_pot_clay")]),700,[1,1],"scans",{size:2.3,color:"#867a74"});k.of("scrub","#5d4938").lathe([[.27,.43],[0,.45]],14);for(let i=0;i<4;i++)k.put([0,.42,0],[0,i*50,0],1,()=>{const t=[[-.5,0],[.5,0],[.5,1],[-.5,1]].map(([e,f])=>k.corner([e*.75,f*.75,0],[e*.6,.8,0],[.5+(e+.5)*.5,.5+(1-f)*.5],[132,132,132],f*.3));k.F.fill(2,k.F.length-4);k.L.fill(layers.indexOf("plants"),k.L.length-4);k.tri(t[0],t[1],t[2]);k.tri(t[0],t[2],t[3])})},
};
// How much of the sky every corner sees, looked up from many sides at once.
function shade(k){
  const count=k.P.length/3,seen=new Float32Array(count),sum=new Float32Array(count),s=192,g=Math.PI*(3-Math.sqrt(5)),box=new T.Box3().setFromArray(k.P),mid=box.getCenter(new T.Vector3()),R=box.getSize(new T.Vector3()).length()/2+.01;
  for(let d=0;d<72;d++){
    const y=1-2*(d+.5)/72,r=Math.sqrt(1-y*y),dir=new T.Vector3(Math.sin(d*g)*r,y,Math.cos(d*g)*r),a=new T.Vector3(Math.abs(y)>.9?1:0,Math.abs(y)>.9?0:1,0).cross(dir).normalize(),b=dir.clone().cross(a),deep=new Float32Array(s*s).fill(-1e9),q=new Float32Array(count*3);
    for(let i=0;i<count;i++){const x=k.P[i*3]-mid.x,z=k.P[i*3+1]-mid.y,w=k.P[i*3+2]-mid.z;q[i*3]=((x*a.x+z*a.y+w*a.z)/R*.5+.5)*s;q[i*3+1]=((x*b.x+z*b.y+w*b.z)/R*.5+.5)*s;q[i*3+2]=x*dir.x+z*dir.y+w*dir.z}
    for(let t=0;t<k.I.length;t+=3){const [i,j,l]=[k.I[t],k.I[t+1],k.I[t+2]];if(k.F[i]&2)continue;const ax=q[i*3],ay=q[i*3+1],bx=q[j*3],by=q[j*3+1],cx=q[l*3],cy=q[l*3+1],area=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);if(Math.abs(area)<1e-9)continue;
      for(let v=Math.max(0,Math.floor(Math.min(ay,by,cy)));v<=Math.min(s-1,Math.max(ay,by,cy));v++)for(let u=Math.max(0,Math.floor(Math.min(ax,bx,cx)));u<=Math.min(s-1,Math.max(ax,bx,cx));u++){const e=((bx-ax)*(v+.5-ay)-(u+.5-ax)*(by-ay))/area,f=((u+.5-ax)*(cy-ay)-(cx-ax)*(v+.5-ay))/area;if(e<0||f<0||e+f>1)continue;const z=q[i*3+2]*(1-e-f)+q[j*3+2]*f+q[l*3+2]*e,o=v*s+u;if(z>deep[o])deep[o]=z}}
    const bias=R/s*3.2;
    for(let i=0;i<count;i++){const w=k.N[i*3]*dir.x+k.N[i*3+1]*dir.y+k.N[i*3+2]*dir.z,facing=k.F[i]&4?Math.abs(w):w;if(facing<=.05)continue;sum[i]+=facing;const o=Math.min(s-1,Math.max(0,Math.floor(q[i*3+1])))*s+Math.min(s-1,Math.max(0,Math.floor(q[i*3])));let open=q[i*3+2]+bias+R/s*Math.sqrt(1-Math.min(1,facing)**2)*3>deep[o]?1:0;if(dir.y<0)open*=smooth(Math.max(0,k.P[i*3+1])/-dir.y/1.1);seen[i]+=facing*open}
  }
  return Array.from(seen,(v,i)=>k.F[i]&2?1:clamp(.12+.88*(sum[i]?v/sum[i]:1)));
}
// Every shape is kept once and drawn three ways: whole, with a third of its faces, and with a tenth.
const own=new Set(["palm","bush","shrub","tree","hedge","tuft","bloom"]),near={palm:[24,70],tree:[22,70],lamp:[20,70],signal:[22,70],mast:[20,80],ball:[22,70],duck:[20,70]};
async function shapes(small){
  const head={},body=[];let faces=0,corners=0;
  for(const [name,f] of Object.entries({...things,...extra})){
    const kits=(own.has(name)?[0,1,2]:[0]).map(l=>{const k=new Kit();f(k,l);k.A=shade(k);return k}),all=new Kit();all.A=[];const lods=[];let from=0;
    for(const k of kits){for(const p of "PNUCWLFA")for(const v of k[p])all[p].push(v);lods.push(k.I.map(i=>i+from));from+=k.P.length/3}
    if(kits.length===1){const P=new Float32Array(all.P),I=new Uint32Array(all.I.length?all.I:lods[0]),att=new Float32Array(all.P.length/3*6);for(let i=0;i<att.length/6;i++){att.set(all.N.slice(i*3,i*3+3),i*6);att.set(all.C.slice(i*3,i*3+3).map(v=>v/255),i*6+3)}
      const many=name==="parasol"&&small?3:1,less=(share,error)=>Array.from(simpler(I,P,att,6,[.25,.25,.25,.5,.5,.5],Math.max(24,Math.round(I.length*share*many/3))*3,error));if(small)lods[0]=less(.32,.02);lods.push(less(small?.12:.3,.03),less(small?.04:.08,.09))}
    if(small&&lods.length===3&&own.has(name))lods[0]=lods[1];
    // Only the corners somebody uses, in the order they are first asked for.
    const map=new Map(),order=[],same=new Map(),key=i=>[...all.P.slice(i*3,i*3+3).map(v=>v.toFixed(5)),...all.N.slice(i*3,i*3+3).map(v=>v.toFixed(2)),...all.U.slice(i*2,i*2+2).map(v=>v.toFixed(4)),...all.C.slice(i*3,i*3+3).map(Math.round),all.L[i],all.F[i]].join();
    const cuts=lods.map(l=>{const o=[];for(let t=0;t<l.length;t+=3){const q=[0,1,2].map(e=>{const i=l[t+e];if(!map.has(i)){const s=key(i);if(!same.has(s)){same.set(s,order.length);order.push(i)}map.set(i,same.get(s))}return map.get(i)});if(q[0]!==q[1]&&q[1]!==q[2]&&q[0]!==q[2])o.push(...q)}return o});
    const c=order.length,box=new T.Box3().setFromArray(order.flatMap(i=>all.P.slice(i*3,i*3+3))),low=box.min.toArray(),span=Math.max(...box.getSize(new T.Vector3()).toArray()),planes=[],delta=(get,bytes)=>{let was=0;const p=Array.from({length:bytes},()=>new Uint8Array(c));for(let i=0;i<c;i++){const v=get(order[i]),d=((v-was)<<(32-bytes*8))>>(32-bytes*8),z=((d<<1)^(d>>31))&(bytes===2?65535:255);was=v;for(let b=0;b<bytes;b++)p[b][i]=z>>b*8&255}planes.push(...p)};
    const oct=i=>{let [x,y,z]=all.N.slice(i*3,i*3+3);const l=Math.abs(x)+Math.abs(y)+Math.abs(z)||1;x/=l;y/=l;z/=l;if(z<0){const a=(1-Math.abs(y))*(x<0?-1:1);y=(1-Math.abs(x))*(y<0?-1:1);x=a}return [Math.round(x*127),Math.round(y*127)]};
    if(all.U.some(v=>Math.abs(v)>31))throw new Error(name+" repeats too often");if(c>65535)throw new Error(name+" is too fine");
    for(let e=0;e<3;e++)delta(i=>Math.round((all.P[i*3+e]-low[e])/span*65535),2);for(let e=0;e<2;e++)delta(i=>oct(i)[e]&255,1);for(let e=0;e<2;e++)delta(i=>Math.round(all.U[i*2+e]*1024)&65535,2);for(let e=0;e<3;e++)delta(i=>Math.round(clamp(all.C[i*3+e],0,255)),1);
    delta(i=>Math.round(all.A[i]*255),1);delta(i=>Math.round(clamp(all.W[i],0,1)*255),1);delta(i=>all.L[i],1);delta(i=>all.F[i],1);
    const flat=cuts.flat(),a=new Uint8Array(flat.length),b=new Uint8Array(flat.length);let was=0;flat.forEach((v,i)=>{const d=v-was,z=((d<<1)^(d>>31))&65535;was=v;a[i]=z&255;b[i]=z>>8});
    head[name]={n:c,low:low.map(v=>+v.toFixed(5)),span:+span.toFixed(5),cuts:cuts.map(l=>l.length),...(near[name]?{near:near[name]}:{})};body.push(...planes,a,b);faces+=cuts[0].length/3;corners+=c;
    if(!small)console.log(name.padEnd(9),c,cuts.map(l=>l.length/3).join(" "));
  }
  const text=Buffer.from(JSON.stringify(head)),size=Buffer.alloc(4);size.writeUInt32LE(text.length);const file=Buffer.concat([size,text,...body]);writeFileSync(out+(small?"things.s.bin":"things.bin"),file);
  const {gzipSync}=await import("node:zlib");console.log(small?"phone":"desktop",corners,"corners",faces,"faces",(file.length/1024).toFixed(0),"KB, packed",(gzipSync(file,{level:9}).length/1024).toFixed(0));
}
if(!only||only==="shapes"){await shapes(false);await shapes(true)}
