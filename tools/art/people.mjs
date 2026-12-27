// Turns Microsoft Rocketbox bodies (MIT) and their motion capture into what the game reads. Run by hand after new art comes in:
// node tools/art/people.mjs bodies|shapes <source> <Avatar=name> ... (shapes leaves the pictures alone) | moves <source> <file> <clip[:name][:fps][:loop]> ...
// The player, max, is modelled by hand and not made here: his files are the originals.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { gzipSync } from "node:zlib";
import * as T from "three";
// Clothes nearly the colour of skin, and hair nearly the colour of skin, need a closer look than the rest.
const rosy=new Set(["rose","pink","moxie","polo"]),fair=new Set(["rose","moxie","mint","girl","sun","glam","blond","blair"]);
// Every head is laid out the same way, so hair starts at the same line on all of them: across the forehead, over the ears and down to the nape.
const hairline=[[0,.38],[.1,.38],[.2,.34],[.25,.25],[.29,.23],[.33,.16],[.4,.125],[.5,.115]];
const scalp=(u,v)=>{u=.5-Math.abs(u-.5);let i=0;while(i<hairline.length-2&&u>hairline[i+1][0])i++;const [a,b]=[hairline[i],hairline[i+1]],k=(u-a[0])/(b[0]-a[0]);return Math.max(0,Math.min(1,(a[1]+(b[1]-a[1])*k-v)/.03+.5))};

globalThis.window??=globalThis;globalThis.document??={createElementNS:()=>({addEventListener(){},removeEventListener(){},style:{}})};
const { FBXLoader }=await import("three/examples/jsm/loaders/FBXLoader.js");
const need=createRequire(createRequire(import.meta.resolve("next/package.json")).resolve("sharp"));
const sharp=need("sharp"),out="city/art/people/";
const read=file=>{const b=readFileSync(file);return new FBXLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),"")};
// Bone, parent. Eyelids hang from the eye, so turning one slides it over the ball.
const hand=s=>["0","01","02","1","11","12","2","21","22","3","31","32","4","41","42"].map((f,i)=>[s+"_Finger"+f,i%3?-1:s+"_Hand"]);
export const bones=[["Pelvis"],["Spine","Pelvis"],["Spine1","Spine"],["Spine2","Spine1"],["Neck","Spine2"],["Head","Neck"],
  ...["L","R"].flatMap(s=>[[s+"_Clavicle","Spine2"],[s+"_UpperArm",s+"_Clavicle"],[s+"_Forearm",s+"_UpperArm"],[s+"_Hand",s+"_Forearm"]]),
  ...["L","R"].flatMap(s=>[[s+"_Thigh","Pelvis"],[s+"_Calf",s+"_Thigh"],[s+"_Foot",s+"_Calf"],[s+"_Toe0",s+"_Foot"]]),
  ...hand("L"),...hand("R"),
  ...["LEye","REye","LEyeBlinkTop","REyeBlinkTop","LEyeBlinkBottom","REyeBlinkBottom","MJaw","LMouthCorner","RMouthCorner","LInnerEyebrow","RInnerEyebrow","MUpperLip"].map(n=>[n,"Head"])];
const index=new Map(bones.map(([n],i)=>[n,i])),parents=bones.map(([,p],i)=>p===undefined?-1:p===-1?i-1:index.get(p));
const melt={LOuterEyebrow:"LInnerEyebrow",ROuterEyebrow:"RInnerEyebrow",LUpperlip:"MUpperLip",RUpperlip:"MUpperLip",MBottomLip:"MJaw",MTongue:"MJaw",LMouthBottom:"MJaw",RMouthBottom:"MJaw",Bip01:"Pelvis",Bip02:"Pelvis"};
const slot=n=>{n=n.replace(/^Bip0\d_/,"");return index.get(melt[n]??n)??index.get("Head")};
const bind=root=>{let mesh;root.updateMatrixWorld(true);root.traverse(n=>{if(n.isSkinnedMesh)mesh=n});const all=new Map(mesh.skeleton.bones.map((b,i)=>[b.name.replace(/^Bip0\d_/,""),mesh.skeleton.boneInverses[i].clone().invert()]));return {mesh,all}};
// Every body shares the pose of this one when nothing moves it.
const canon=source=>bind(read(source+"/Male_Adult_12/Male_Adult_12.fbx")).all;
const turn=m=>new T.Quaternion().setFromRotationMatrix(m),spot=m=>new T.Vector3().setFromMatrixPosition(m);
const zig=values=>{const a=[];let last=0;for(const v of values){const d=(v-last)<<16>>16;a.push((d<<1^d>>31)&65535);last=v}return [a.map(n=>n&255),a.map(n=>n>>8)]};
const pack=(head,parts)=>{
  const json=new TextEncoder().encode(JSON.stringify(head)),size=parts.reduce((n,p)=>n+p.length,0),data=new Uint8Array(4+json.length+size);
  new DataView(data.buffer).setUint32(0,json.length,true);data.set(json,4);let at=4+json.length;for(const p of parts){data.set(p,at);at+=p.length}return data;
};
const save=(name,data)=>{mkdirSync(out,{recursive:true});writeFileSync(out+name,data);console.log(name,(data.length/1024).toFixed(0)+" KB, "+(gzipSync(data).length/1024).toFixed(0)+" KB packed")};

const [job,source,...list]=process.argv.slice(2);
// Things a body wears that have a picture of their own go in an empty corner of the head's or the body's: layer, left, top, width, height. Glasses stay at home, so everybody has eyes.
// Two whose loose hair only stands off a head that is painted with all of it already.
const combed=new Set(["tweed","wave"]);
const kit={helmet:[1,.68,.7,.32,.3],tools:[1,.36,.84,.31,.16],equipment:[0,.36,.83,.28,.17],glasses:null};
if(job==="bodies"||job==="shapes"){
  const { MeshoptSimplifier,MeshoptEncoder }=await import("meshoptimizer");await MeshoptSimplifier.ready;await MeshoptEncoder.ready;
  const rest=canon(source);
  for(const entry of list){
    const [avatar,name]=entry.split("="),dir=source+"/"+avatar+"/",{mesh,all}=bind(read(dir+avatar+".fbx")),g=mesh.geometry.applyMatrix4(mesh.matrixWorld),{position:P,normal:N,uv:U,skinIndex:I,skinWeight:S}=g.attributes;
    parents.forEach((p,i)=>{const [n]=bones[i];if(!all.has(n)){console.log("no",n);const up=bones[p][0];all.set(n,all.get(up).clone().multiply(rest.get(up).clone().invert()).multiply(rest.get(n)))}});
    // Turn each bone from this body's own pose into the shared one, and put the joints back where they then belong.
    const bend=bones.map(([n])=>turn(rest.get(n)).multiply(turn(all.get(n)).invert())),from=bones.map(([n])=>spot(all.get(n))),to=[];
    parents.forEach((p,i)=>to.push(p<0?from[i].clone():from[i].clone().sub(from[p]).applyQuaternion(bend[p]).add(to[p])));
    const files=readdirSync(dir),find=k=>files.find(f=>new RegExp("^[a-z]+\\d+(_[A-Z])?_"+k+"(_a)?\\.tga$","i").test(f)),layers=["body","head","opacity"],mats=Array.isArray(mesh.material)?mesh.material:[mesh.material];
    const more=mats.map(m=>Object.keys(kit).find(k=>m.name.toLowerCase().includes(k))),kind=mats.map((m,i)=>more[i]?kit[more[i]]?.[0]??9:Math.max(0,layers.findIndex(l=>m.name.toLowerCase().includes(l)))),of=new Uint8Array(P.count),worn=Array(P.count);for(const {start,count,materialIndex} of g.groups){of.fill(kind[materialIndex],start,start+count);worn.fill(more[materialIndex],start,start+count)}
    const seen=new Map(),verts=[],order=[],v=new T.Vector3(),w=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
    for(let i=0;i<P.count;i++){
      const part=new Map();for(let k=0;k<4;k++){const s=S.getComponent(i,k);if(s>0){const j=slot(mesh.skeleton.bones[I.getComponent(i,k)].name);part.set(j,(part.get(j)??0)+s)}}
      const ws=[...part].sort((x,y)=>y[1]-x[1]).slice(0,4),sum=ws.reduce((n,x)=>n+x[1],0);v.fromBufferAttribute(P,i);w.fromBufferAttribute(N,i);a.set(0,0,0);b.set(0,0,0);
      for(const [j,s] of ws){a.addScaledVector(v.clone().sub(from[j]).applyQuaternion(bend[j]).add(to[j]),s/sum);b.addScaledVector(w.clone().applyQuaternion(bend[j]),s/sum)}b.normalize();
      const eight=ws.map(x=>Math.round(x[1]/sum*255));eight[0]+=255-eight.reduce((n,x)=>n+x,0);while(ws.length<4){ws.push([ws[0][0],0]);eight.push(0)}
      const c=[...a.toArray().map(x=>Math.round(x/100*4096)),...b.toArray().map(x=>Math.round(x*127)),...place(U.getX(i),U.getY(i),kit[worn[i]]).map(x=>Math.round(x*65535)),...ws.map(x=>x[0]),...eight,of[i],+!!worn[i]],key=c.join();
      let n=seen.get(key);if(n===undefined){seen.set(key,n=verts.length);verts.push(c)}order.push(n);
    }
    // A seam in the cut of the cloth is not an edge of the body, so the simplifier may look across it.
    let index=Uint32Array.from(order.filter((_,i)=>{const t=i-i%3;return of[t]<9&&(of[t]!==2||!combed.has(name))&&order[t]!==order[t+1]&&order[t+1]!==order[t+2]&&order[t]!==order[t+2]}));
    const extra=Float32Array.from(verts.flatMap(c=>[c[3]/127,c[4]/127,c[5]/127,c[6]/65535,c[7]/65535])),pos=loupe(verts,to);
    // A body right in front of the lens on a phone, one across the pavement, and one across the street.
    // Loose hair is thinned by itself, or it would eat what the face and the legs need.
    const [skin,hair]=[0,1].map(k=>index.filter((_,i)=>+(verts[index[i-i%3]][16]===2)===k)),thin=(l,tris,uv,flags)=>l.length?MeshoptSimplifier.simplifyWithAttributes(l,pos,3,extra,5,[.4,.4,.4,uv,uv],null,Math.min(l.length,Math.round(tris)*3),1,flags)[0]:l;
    const lod=(tris,share,uv,...flags)=>{const h=thin(hair,Math.min(tris*share,hair.length/3),.6,["Prune","Permissive"]);return Uint32Array.from([...thin(skin,tris-h.length/3,uv,flags),...h])},close=lod(4600,.3,.6),lods=[index,lod(1700,.18,.6),lod(780,.16,2,"Prune","Permissive")];
    // Corners in the order they are first drawn.
    const at=new Map(),sorted=[];for(const l of [lods[2],lods[1],close,lods[0]])for(const i of l)if(!at.has(i)){at.set(i,sorted.length);sorted.push(verts[i])}
    const shade=occlude(sorted,Uint32Array.from(index,i=>at.get(i)));
    const head={name,n:sorted.length,tris:lods.map(l=>l.length),joints:to.map(j=>j.toArray().map(x=>Math.round(x*100)/1e4)),layers:kind.includes(2)?3:2,low:new Set([close,...lods.slice(1)].flatMap(l=>[...l])).size,kinds:1};
    // What each corner is: 1 and 2 are clothes above and below the waist, 3 an eye, 4 the inside of the mouth, 5 something worn that is neither cloth, skin nor hair.
    const part=islands(sorted,Uint32Array.from(index,i=>at.get(i))),garment=sorted.map((c,i)=>c[17]?5:part[i]);
    if(job==="bodies")await paint(name,dir,find,layers.slice(0,head.layers),name);await mend(name,sorted,garment);head.tone=await tones(name,sorted,garment);console.log(name,head.tris.map(t=>t/3).join(),close.length/3,head.low,head.tone.join());
    const file=(tag,n,lods)=>{const col=k=>sorted.slice(0,n).map(c=>c[k]);return save(name+tag+".body",pack({...head,n,tris:lods.map(l=>l.length)},[...[0,1,2].flatMap(k=>zig(col(k))),...[3,4,5].map(k=>col(k).map(x=>x&255)),...[6,7].flatMap(k=>zig(col(k))),...[8,9,10,11,12,13,14,15,16].map(col),shade.slice(0,n),garment.slice(0,n),...zig(lods.flatMap(l=>[...l].map(i=>at.get(i))))]))};file("",sorted.length,lods);file(".s",head.low,[close,...lods.slice(1)]);
  }
}
function place(u,v,box){u=(u%1+1)%1;v=((1-v)%1+1)%1;return box?[box[1]+u*box[3],box[2]+v*box[4]]:[u,v]}
// The simplifier is shown a body whose head is three times too big, and whose eyes and mouth are bigger still, so that is where it keeps its corners.
function loupe(verts,to){
  const names=bones.map(b=>b[0]),of=n=>to[names.indexOf(n)].clone().divideScalar(100),n=of("Neck"),h=of("Head"),spots=[of("LEye"),of("REye"),of("LMouthCorner").add(of("RMouthCorner")).divideScalar(2)],k=3,L=h.y-n.y;
  return Float32Array.from(verts.flatMap(c=>{
    const p=new T.Vector3(c[0]/4096,c[1]/4096,c[2]/4096),o=p.clone();for(const s of spots){const d=o.clone().sub(s);p.addScaledVector(d,1.4*Math.exp(-d.lengthSq()/.035**2))}
    const s=Math.max(0,Math.min(1,(p.y-n.y)/L)),t=s*s*(3-2*s),up=L*(s**3-s**4/2)+Math.max(0,p.y-h.y),arm=c[8]>=6&&c[8]<=13||c[8]>=22&&c[8]<52;if(arm)return p.toArray();
    return [h.x+(p.x-h.x)*(1+(k-1)*t),p.y+(k-1)*up,h.z+(p.z-h.z)*(1+(k-1)*t)];
  }));
}
// Which patch of its picture a corner lies on tells an eye and the inside of the mouth from the rest of the head, and a jacket down to its hem from the trousers under it.
function islands(verts,index){
  const up=verts.map((_,i)=>i),root=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i},same=new Map();verts.forEach((c,i)=>{const k=c[16]+","+c[6]+","+c[7];if(same.has(k))up[root(i)]=root(same.get(k));else same.set(k,i)});
  for(let t=0;t<index.length;t+=3){up[root(index[t])]=root(index[t+1]);up[root(index[t+1])]=root(index[t+2])}
  const box=new Map();verts.forEach((c,i)=>{const r=root(i),b=box.get(r)??box.set(r,[1,1,0,0,0,0,0,0]).get(r),u=c[6]/65535,v=c[7]/65535,j=c[8];b[0]=Math.min(b[0],u);b[1]=Math.min(b[1],v);b[2]=Math.max(b[2],u);b[3]=Math.max(b[3],v);b[4]++;b[5]+=j===52||j===53?1:0;b[6]+=j>=2&&j<=3||j>=6&&j<=8||j>=10&&j<=12?1:0;b[7]+=j===0||j===1||j===14||j===15||j===18||j===19?1:0});
  return verts.map((c,i)=>{const b=box.get(root(i));if(c[16]===0)return b[6]>b[4]*.1?1:b[7]>b[4]*.35?2:0;if(c[16]!==1)return 0;return b[5]>b[4]*.8&&b[2]-b[0]<.25?3:b[2]<.24&&b[1]>.55&&c[8]!==52&&c[8]!==53?4:0});
}
// The sides of one tunic lie on patches of their own and hang from the hips. Their colour tells them from the trousers.
async function mend(name,verts,garment){
  if(name!=="plum")return;const {data,info}=await sharp(out+name+".color.avif").raw().toBuffer({resolveWithObject:true}),W=info.width;
  verts.forEach((c,i)=>{const o=(Math.floor(c[7]/65536*W)*W+Math.floor(c[6]/65536*W))*info.channels,g=data[o+1]*1.4;if(garment[i]===2&&!c[16]&&data[o]>g&&data[o+2]>g)garment[i]=1});
  // It hangs loose, so the trousers under it are drawn in, or they would come through it in a stride.
  verts.forEach((c,i)=>{const u=Math.min(1,Math.max(0,(c[1]/4096-.83)/.03)),s=garment[i]===2&&!c[16]?u*u*(3-2*u)*.025*4096:0;for(const k of [0,2])c[k]=Math.round(c[k]-c[k+3]/127*s)});
}
// How light the clothes above and below the waist and the hair are, so that a dye can be laid on at its own strength.
async function tones(name,verts,garment){
  const {data,info}=await sharp(out+name+".s.color.avif").raw().toBuffer({resolveWithObject:true}),aux=await sharp(out+name+".s.relief.avif").raw().toBuffer({resolveWithObject:true}),W=info.width,M=aux.info.width,sum=[[0,0],[0,0],[0,0]];
  verts.forEach((c,i)=>{const g=c[16]?garment[i]?0:3:garment[i];if(g<1||g>3)return;const L=c[16],u=c[6]/65536,v=c[7]/65536,o=(Math.floor(v*W)+L*W)*W+Math.floor(u*W),skin=L===2?0:aux.data[((Math.floor(v*M)+L*4*M)*M+Math.floor(u*M))*aux.info.channels]/255,l=(data[o*info.channels]*.3+data[o*info.channels+1]*.59+data[o*info.channels+2]*.11)/255;const w=Math.max(0,1-skin*1.2);sum[g-1][0]+=l*w;sum[g-1][1]+=w});
  return sum.map(([a,b])=>b>8?Math.round(a/b*100)/100:0);
}
// How much open air each corner sees: rays through a coarse grid of the body's own triangles.
function occlude(verts,index){
  const at=i=>[verts[i][0]/4096,verts[i][1]/4096,verts[i][2]/4096],cell=.06,grid=new Map(),key=(x,y,z)=>(x+64)*16384+(y+64)*128+z+64;
  for(let t=0;t<index.length;t+=3){const p=[at(index[t]),at(index[t+1]),at(index[t+2])],lo=[0,1,2].map(k=>Math.floor(Math.min(p[0][k],p[1][k],p[2][k])/cell)),hi=[0,1,2].map(k=>Math.floor(Math.max(p[0][k],p[1][k],p[2][k])/cell));for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++){const k=key(x,y,z);(grid.get(k)??grid.set(k,[]).get(k)).push(p)}}
  const rays=Array.from({length:40},(_,i)=>{const y=1-(i+.5)/20,r=Math.sqrt(1-y*y),a=i*2.39996;return [Math.cos(a)*r,y,Math.sin(a)*r]}),far=.45;
  const hits=(o,d,p)=>{const [a,b,c]=p,e=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],f=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],q=[d[1]*f[2]-d[2]*f[1],d[2]*f[0]-d[0]*f[2],d[0]*f[1]-d[1]*f[0]],det=e[0]*q[0]+e[1]*q[1]+e[2]*q[2];if(Math.abs(det)<1e-12)return false;const s=[o[0]-a[0],o[1]-a[1],o[2]-a[2]],u=(s[0]*q[0]+s[1]*q[1]+s[2]*q[2])/det;if(u<0||u>1)return false;const r=[s[1]*e[2]-s[2]*e[1],s[2]*e[0]-s[0]*e[2],s[0]*e[1]-s[1]*e[0]],v=(d[0]*r[0]+d[1]*r[1]+d[2]*r[2])/det;if(v<0||u+v>1)return false;const t=(f[0]*r[0]+f[1]*r[1]+f[2]*r[2])/det;return t>.004&&t<far};
  const cache=new Map();
  return verts.map(c=>{
    const id=c.slice(0,6).join()+(c[16]===2),old=cache.get(id);if(old!==undefined)return old;
    const n=[c[3]/127,c[4]/127,c[5]/127],o=[c[0]/4096+n[0]*.006,c[1]/4096+n[1]*.006,c[2]/4096+n[2]*.006];let open=0,all=0;
    for(const d of rays){const k=d[0]*n[0]+d[1]*n[1]+d[2]*n[2];if(k<=.05)continue;all+=k;let hit=false;for(let s=.01;s<far&&!hit;s+=cell*.5){const l=grid.get(key(Math.floor((o[0]+d[0]*s)/cell),Math.floor((o[1]+d[1]*s)/cell),Math.floor((o[2]+d[2]*s)/cell)));if(l)for(const p of l)if(hits(o,d,p)){hit=true;break}}if(!hit)open+=k}
    // Strands lie so close on the head that no ray gets out from under them. They still see most of the sky.
    const v=Math.max(c[16]===2?165:0,Math.round(255*open/(all||1)));cache.set(id,v);return v;
  });
}
// Colour in one picture. In the other, for each layer: where there is skin (or hair, on the layer of loose hair), the two slopes of the relief, and the shine.
async function paint(name,dir,find,layers){
  const tga=file=>{const b=readFileSync(dir+file),w=b.readUInt16LE(12),h=b.readUInt16LE(14),c=b[16]/8,up=!(b[17]&32),px=b.subarray(18+b[0],18+b[0]+w*h*c),o=Buffer.alloc(w*h*c);if(b[2]!==2)throw Error(file+" is packed");for(let y=0;y<h;y++){const s=(up?h-1-y:y)*w*c;for(let x=0;x<w;x++){const i=s+x*c,j=(y*w+x)*c;o[j]=px[i+2];o[j+1]=px[i+1];o[j+2]=px[i];if(c>3)o[j+3]=px[i+3]}}return {raw:o,info:{raw:{width:w,height:h,channels:c}}}};
  const at=async(t,size)=>sharp(t.raw,t.info).resize(size,size,{kernel:"lanczos3"}).raw().toBuffer({resolveWithObject:true}).then(r=>r);
  const src=layers.map(l=>({color:tga(find(l+"_color")),normal:find(l+"_normal")&&tga(find(l+"_normal")),shine:find(l+"_specular")&&tga(find(l+"_specular"))}));
  // Whatever else they wear, shrunk into its corner.
  for(const [k,box] of Object.entries(kit))if(box&&find(k+"_color"))for(const [n,file] of [["color","_color"],["normal","_normal"],["shine","_specular"]]){
    const t=src[box[0]][n],f=find(k+file);if(!t||!f)continue;const {width:w,height:h,channels:c}=t.info.raw,[x,y,W,H]=[box[1]*w,box[2]*h,box[3]*w,box[4]*h].map(Math.round),s=tga(f),p=await sharp(s.raw,s.info).resize(W,H,{fit:"fill"}).raw().toBuffer({resolveWithObject:true});
    for(let j=0;j<Math.min(H,h-y);j++)for(let i=0;i<Math.min(W,w-x);i++)for(let q=0;q<3;q++)t.raw[((y+j)*w+x+i)*c+q]=p.data[(j*W+i)*p.info.channels+q];
  }
  // The colour of this person's skin, from the middle of the face.
  const face=(await at(src[1].color,256)).data,tone=[0,0,0];let n=0;for(let y=88;y<104;y++)for(let x=96;x<160;x++){const i=(y*256+x)*3;for(let k=0;k<3;k++)tone[k]+=face[i+k];n++}for(let k=0;k<3;k++)tone[k]/=n;const sum=tone[0]+tone[1]+tone[2],hue=tone.map(c=>c/sum),lum=sum/3;
  for(const [tag,size,small,q] of [["",1024,1024,52],[".s",512,256,46]]){
    const color=[],aux=[];
    for(const [k,s] of src.entries()){
      const c=await at(s.color,size),ch=c.info.channels;const rgb=Buffer.alloc(size*size*3);for(let i=0;i<size*size;i++)for(let j=0;j<3;j++)rgb[i*3+j]=c.data[i*ch+j];color.push(rgb);
      const m=await at(s.color,small),mc=m.info.channels,mask=Buffer.alloc(small*small);
      for(let i=0;i<small*small;i++){if(k===2){mask[i]=mc>3?m.data[i*mc+3]:255;continue}const r=m.data[i*mc],g=m.data[i*mc+1],b=m.data[i*mc+2],t=r+g+b+1,d=Math.hypot(r/t-hue[0],g/t-hue[1],b/t-hue[2]),l=t/3/lum;const far=k||!rosy.has(name)?.075:.05;mask[i]=255*Math.max(0,Math.min(1,(far-d)/.03))*(k===1&&fair.has(name)?1-scalp((i%small+.5)/small,(Math.floor(i/small)+.5)/small):1)*Math.max(0,Math.min(1,(l-.3)/.2))*Math.max(0,Math.min(1,(1.9-l)/.3))}
      aux.push(k===2?mask:await sharp(mask,{raw:{width:small,height:small,channels:1}}).blur(small/300).extractChannel(0).raw().toBuffer());
      const N=s.normal&&await at(s.normal,small),H=s.shine&&await at(s.shine,small);
      for(const j of [0,1])aux.push(Buffer.from(Uint8Array.from({length:small*small},(_,i)=>N?N.data[i*N.info.channels+j]:128)));
      aux.push(Buffer.from(Uint8Array.from({length:small*small},(_,i)=>H?(H.data[i*3]+H.data[i*3+1]+H.data[i*3+2])/3:60)));
    }
    const L=layers.length;
    save(name+tag+".color.avif",await sharp(Buffer.concat(color),{raw:{width:size,height:size*L,channels:3}}).avif({quality:q,effort:6,chromaSubsampling:"4:2:0"}).toBuffer());
    save(name+tag+".relief.avif",await sharp(Buffer.concat(aux),{raw:{width:small,height:small*4*L,channels:1}}).avif({quality:q,effort:6}).toBuffer());
  }
}
if(job==="moves"){
  const rest=canon(source),flip=bones.slice(0,52).map(([n])=>turn(rest.get(n)).invert()),[file,...clips]=list,heads=[],data=[[],[]],marks=[],high=spot(rest.get("Pelvis")).y;
  for(const entry of clips){
    const [clip,name=clip,rate="30",loop="1",most="99"]=entry.split(":"),o=read(source+"/../clips/"+clip+".fbx"),anim=o.animations[0],mix=new T.AnimationMixer(o),fps=+rate,keys=Math.max(...anim.tracks.map(t=>t.times.length)),whole=(keys-1)/30,time=Math.min(whole,+most),gait=loop==="gait",n=gait?keys-1:Math.max(2,Math.round(time*fps)+(loop==="0"?1:0));mix.clipAction(anim).setLoop(T.LoopOnce).play();mix._actions[0].clampWhenFinished=true;
    const nodes=bones.slice(0,52).map(([b])=>{let r;o.traverse(x=>{if(x.name==="Bip01_"+b)r=x});return r}),q=new T.Quaternion(),frames=[],roots=[],feet=[];
    const at=t=>{mix.setTime(Math.min(t,whole-1e-4));o.updateMatrixWorld(true)};at(0);const first=nodes[0].getWorldPosition(new T.Vector3());at(time);const last=nodes[0].getWorldPosition(new T.Vector3()),dist=gait?(last.z-first.z)/high:0,side=gait?(last.x-first.x)/high:0;
    for(let f=0;f<n;f++){
      const look=t=>{at(t);return {world:nodes.map((b,i)=>b.getWorldQuaternion(new T.Quaternion()).multiply(flip[i])),p:nodes[0].getWorldPosition(new T.Vector3())}};
      // A clip that was cut short ends on the way it began, so it goes round without a jolt.
      const lap=time<whole-.7&&loop==="1"?.6:0,t=f/(loop==="0"?n-1:n)*time,{world,p}=look(t+lap),k=lap?Math.max(0,1-(time-t)/lap):0;if(k>0){const a=look(t+lap-time);world.forEach((w,i)=>w.slerp(a.world[i],k));p.lerp(a.p,k)}
      frames.push(world.map((w,i)=>{q.copy(parents[i]<0?w:world[parents[i]].clone().invert().multiply(w));if(q.w<0)q.set(-q.x,-q.y,-q.z,-q.w);return [q.x,q.y,q.z].map(x=>Math.round(x*4096))}));
      roots.push([p.x/high-side*f/n-(gait?first.x/high:0),p.y/high,p.z/high-first.z/high-dist*f/n]);
      feet.push(["L","R"].map(s=>{const foot=o.getObjectByName("Bip01_"+s+"_Foot").getWorldPosition(new T.Vector3()),toe=o.getObjectByName("Bip01_"+s+"_Toe0").getWorldPosition(new T.Vector3());return [Math.min(foot.y-10.2,toe.y)/100,(foot.z+toe.z)/200]}));
    }
    // A foot is down while it is low and stays where it is on the ground.
    let down=feet.map((f,i)=>[0,1].map(s=>{const b=feet[(i+1)%n][s],a=feet[(i-1+n)%n][s];let v=Math.abs(b[1]-a[1]);if(gait&&(i===0||i===n-1))v=Math.abs(v-dist*high/100);return gait?f[s][0]<.075&&v/2*30<Math.max(.55,dist*high/100/n*30*.45):true}));
    if(gait){const start=down.findIndex((d,i)=>d[0]&&!down[(i-1+n)%n][0]),spin=l=>[...l.slice(start),...l.slice(0,start)];if(start>0)for(const l of [frames,roots,down])l.splice(0,n,...spin(l))}
    const still=[];for(let b=0;b<52;b++){const a=frames[0][b];if(frames.every(f=>Math.hypot(f[b][0]-a[0],f[b][1]-a[1],f[b][2]-a[2])<22))still.push(b)}
    heads.push({name,n,fps:gait?30:n/time,loop:loop!=="0",dist:Math.round(dist*1e4)/1e4,still});
    const put=l=>{const [a,b]=zig(l);for(const x of a)data[0].push(x);for(const x of b)data[1].push(x)};
    for(let k=0;k<3;k++)put(roots.map(r=>Math.round(r[k]*8192)));for(let b=0;b<52;b++)for(let k=0;k<3;k++)put(still.includes(b)?[frames[0][b][k]]:frames.map(f=>f[b][k]));
    for(const [l,r] of down)marks.push(+l|+r<<1);
    console.log(name.padEnd(12),"frames",n,"dist",(dist*high/100).toFixed(2),"speed",(dist*high/100/time).toFixed(2),"still",still.length,"down",down.map(d=>+d[0]+2*d[1]).join(""));
  }
  save(file+".moves",pack(heads,[...data,marks]));
}
