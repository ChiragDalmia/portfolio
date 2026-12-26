// Takes the picture behind every shop window from the room behind its door: node tools/art/shops.mjs <port of a running dev server> [only these trades]
import { mkdirSync,writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "@playwright/test";
import { build } from "esbuild";
import { sharp } from "./scan.mjs";
import { views } from "../../city/trades.ts";

const out="city/art/world/",wide=1024,room=384,strip=128;mkdirSync(out,{recursive:true});
const made=await build({entryPoints:["app/explore/_city/decor.ts"],bundle:true,write:false,format:"cjs",platform:"node",logLevel:"error",external:["three"]}),box={exports:{}};new Function("module","exports","require",made.outputFiles[0].text)(box,box.exports,createRequire(import.meta.url));
const {Solid,PAINT,STEEL,PRINT,bottle,camera,clock,cup,folded,goods,guitar,jar,parcel,plantIn,plate,radio,shoes,sleeve,trophy}=box.exports;
const many=["#d8574a","#2f9c96","#e8a83a","#3f6cc0","#e8809a","#8a63c8","#7db254","#f0e6d2"],seeded=s=>()=>(s=(s*16807)%2147483647)/2147483647;
const riser=(k,x,w,h,c="#e9dcc2")=>k.of(PAINT,c,.5).box(x,0,0,w,h,.34,.012),dome=(k,x,y)=>k.of(STEEL,"#d8b45a",.25).ball(x,y+.31,0,.018),cake=(k,x,y,c,t)=>{plate(k,x,y,0,"#fbf6ea",.17);k.of(STEEL,"#d5dadd",.25).turn(x,y-.12,0,[[.09,0],[.02,.03],[.02,.12]],14).of(PAINT,c,.6).turn(x,y+.02,0,[[0,0],[.13,0],[.13,.1],[0,.105]],20).of(PAINT,t,.35).turn(x,y+.1,0,[[.135,-.015],[.132,.025],[0,.035]],20);for(let i=0;i<6;i++)k.of(PAINT,"#c8433a",.3).ball(x+Math.sin(i*1.05)*.09,y+.15,Math.cos(i*1.05)*.09,.016)};
const bun=(k,x,y,c="#d99a4a")=>{plate(k,x,y,0,"#fbf6ea",.15);k.of(PAINT,"#b9743a",.6).turn(x,y+.02,0,[[0,0],[.09,0],[.1,.03],[0,.03]],14).of(PAINT,"#7dae4a",.6).turn(x,y+.05,0,[[.112,0],[.118,.012],[0,.014]],12).of(PAINT,"#6b3a22",.8).turn(x,y+.062,0,[[.1,0],[.1,.03],[0,.03]],14).of(PAINT,"#e8b43a",.4).turn(x,y+.09,0,[[.115,0],[.11,.01],[0,.01]],4).of(PAINT,c,.45).ball(x,y+.1,0,.1,.065,14)};
const taco=(k,x,y)=>{for(const s of [-1,1])k.of(PAINT,"#edb552",.6).at(0,0,0).turn(x,y+.09,s*.03,[[0,0],[.1,.004]],18,Math.PI/2+s*.16);for(let i=0;i<7;i++)k.of(PAINT,["#7dae4a","#c8433a","#f0e6d2"][i%3],.6).ball(x-.075+i*.025,y+.15+.02*Math.sin(i),0,.022)};
// Six metres and a bit of window shelf for each trade. The left end meets the right end.
const shelf={
  records(k,r){for(let i=0;i<11;i++){const x=-2.95+i*.58,h=i%2?.16:.02;riser(k,x,.44,h,i%2?"#d8574a":"#2f9c96");if(i%4===3){k.of(PAINT,"#17181d",.18).rod([x,h+.2,.02],[x,h+.2,0],.19,30).rod([x,h+.2,0],[x,h+.2,-.001],.19,30,.001).of(PAINT,many[i%7],.3).rod([x,h+.2,-.002],[x,h+.2,-.006],.065,20).rod([x,h+.2,-.006],[x,h+.2,-.007],.065,20,.001)}else sleeve(k,x,h,-.08,.18,Math.floor(r()*8),.42)}},
  food(k,r){for(let i=0;i<9;i++){const x=-2.9+i*.72,h=[.02,.14,.08][i%3];riser(k,x,.5,h);void(i%3===2?(bottle(k,x-.1,h,0,"#b8382c",.27,.04),bottle(k,x+.02,h,.02,"#e8b43a",.27,.04),bottle(k,x+.14,h,0,"#4f7f3c",.24,.04)):i%3?taco(k,x,h):bun(k,x,h))}void r},
  cafe(k,r){for(let i=0;i<8;i++){const x=-2.8+i*.8;if(i%2){cake(k,x,.3,["#7a4a30","#f4d9a0","#c8433a","#e8a0b0"][i>>1],["#f4c8cf","#fbf6ea","#7a4a30","#fff7e8"][i>>1]);dome(k,x,.3)}else{riser(k,x,.6,.1);for(let j=0;j<4;j++)k.of(PAINT,["#c98a4a","#e8a0b0","#7a4a30","#e8c07a"][j],.5).ring(x-.21+j*.14,.13,0,.05,.026,1,14);cup(k,x,.17,.09,many[i])}}void r},
  pawn(k,r){for(let i=0;i<9;i++){const x=-2.85+i*.71,h=[.12,.02,.2][i%3];riser(k,x,.5,h,"#7a2433");[()=>trophy(k,x,h,0,.42),()=>radio(k,x,h,0,many[i%7]),()=>clock(k,x,h,0,.12),()=>camera(k,x,h,0),()=>{k.at(x,h-.02,0);guitar(k,0,0,0,"#c8703a");k.at(0,0,0)},()=>{for(let j=0;j<5;j++)k.of(STEEL,"#e2b64c",.15).ring(x-.16+j*.08,h+.05,0,.026,.007,2,14)}][i%6]()}void r},
  salon(k,r){for(let i=0;i<16;i++){const x=-3+i*.4,h=[.02,.16,.1][i%3];riser(k,x,.34,h,"#f6d9e2");for(let j=0;j<3;j++)void((i+j)%3?bottle(k,x-.1+j*.1,h,0,["#e8a0b8","#8fd0c8","#b79ae0","#f0c878"][(i+j)%4],.2+r()*.1,.036):jar(k,x-.1+j*.1,h,0,["#f4d8e0","#bfe6dc"][j%2],.1,.044))}},
  gear(k,r){for(let i=0;i<9;i++){const x=-2.85+i*.71,h=[.02,.16,.08][i%3];riser(k,x,.52,h,"#e3c48c");void(i%3===0?(shoes(k,x-.12,h,0,many[i%7]),shoes(k,x+.14,h,0,many[(i+2)%7])):goods(k,"gear",x,h,0,.4,i%3===1?2:3,r))}},
  laundry(k,r){for(let i=0;i<8;i++){const x=-2.8+i*.8;if(i%2)goods(k,"laundry",x,.02,0,.62,i,r);else for(let j=0;j<4;j++)folded(k,x,.02+j*.105,0,.4,.3,many[(i+j)%8])}},
  hotel(k,r){for(let i=0;i<5;i++){const x=-2.6+i*1.28;k.of(PAINT,"#fbf6ea",.25).turn(x,0,0,[[0,0],[.1,0],[.15,.1],[.12,.24],[.09,.28],[.1,.3]],20);k.at(x,.26,0);plantIn(k,.36,r,.5);k.at(0,0,0)}},
  project(k,r){for(let i=0;i<5;i++){const x=-2.6+i*1.28;k.of(PAINT,"#22252b",.3).box(x,.08,0,.62,.4,.04,.012).box(x,0,.04,.24,.014,.18,.005).box(x,.0,.06,.05,.2,.03,.005).of(PRINT,"#ffffff",.2,1.1).sheet(x,.1,-.024,.58,.36,box.exports.wideOf(i));if(i%2){k.of(PAINT,"#e8e2d6",.4).turn(x+.6,0,0,[[0,0],[.06,0],[.08,.12],[.07,.13]],14);k.at(x+.6,.1,0);plantIn(k,.22,r,.3);k.at(0,0,0)}}},
  school(k){for(let i=0;i<8;i++){const x=-2.8+i*.8;if(i%2){riser(k,x,.52,.06,"#1f6f73");k.of(PRINT,"#ffffff",.5,.4).sheet(x,.1,-.03,.44,.3,box.exports.wideOf(i)).of(PAINT,"#c98f5a",.5).box(x,.08,0,.48,.34,.02,.008)}else for(const [e,s] of [[-.17,1],[.14,.72]]){k.of(PAINT,"#24262c",.7).box(x+e,0,0,.24*s,.02,.24*s,.006).of(PAINT,"#f0622e",.45).turn(x+e,.02,0,[[0,0],[.09*s,0],[.018*s,.36*s],[0,.36*s]],18).of(PAINT,"#fbf6ea",.4).turn(x+e,.02+.13*s,0,[[.068*s,0],[.05*s,.09*s]],18)}}},
  courier(k,r){for(let i=0;i<9;i++){const x=-2.85+i*.71,h=.2+r()*.12;parcel(k,x,.0,0,.5,h,.32,i);if(i%2)parcel(k,x+.04,h,0,.34,.2,.26,i+1)}},
};
Object.assign(shelf,{mango:shelf.records,cup:shelf.cafe,taco:shelf.food,raft:shelf.gear,sunset:shelf.hotel,crown:shelf.hotel});box.exports.wideOf=i=>[[0,3],[1,3],[0,4],[1,4]].map(([a,b])=>[(a*512+1)/1024,1-(b===3?380+255:636+255)/1024,(a*512+511)/1024,1-(b===3?381:637)/1024])[1+i%3];
const b=await chromium.launch({channel:"chrome",args:["--use-angle=d3d11","--enable-gpu","--ignore-gpu-blocklist"]}),p=await b.newPage({viewport:{width:800,height:500}});p.on("pageerror",e=>console.log(e.message));
await p.goto("http://localhost:"+process.argv[2]+"/explore?qa");await p.waitForFunction(()=>window.port510?.ready&&window.port510.scene.indoors,null,{timeout:60000});await p.waitForTimeout(9000);
const shoot=(kind,parts,size)=>p.evaluate(async({kind,parts,size:[w,h,half,mid]})=>{
  const G=window.port510,S=G.scene,W=G.town,wait=n=>new Promise(d=>{const f=()=>n--?requestAnimationFrame(f):d();f()});
  if(!parts){if(W.room)W.exit();await wait(3);W.enter(W.doors.find(d=>d.building.style==="shop"),kind);await wait(20)}
  const I=S.indoors,R=I.inner,r=S.renderer,cam=S.eye.clone(),keep=S.scene.children.filter(o=>o.visible),g=R.stuff.geometry,u=R.paint.uniforms,L=S.light;
  if(!parts)R.set(W.room,"OPEN TODAY");
  if(parts){const B=g.constructor,A=g.attributes.position.constructor,n=new B(),at=(k,a,i,norm)=>n.setAttribute(k,new A(a,i,norm));at("position",new Float32Array(parts.p),3);at("turned",new Int8Array(parts.n.map(v=>Math.round(v*127))),3,true);at("ink",new Uint8Array(parts.c),4,true);at("stuff",new Uint8Array(parts.s),4);at("uv",new Float32Array(parts.u),2);n.setIndex(parts.i);R.stuff.geometry=n;R.shell.visible=false}
  for(const o of keep)o.visible=false;I.group.visible=true;for(const s of I.signs)s.visible=false;const others=I.group.children.filter(o=>o!==R.group&&o.visible);for(const o of others)o.visible=false;const back=S.scene.background,was=L.direct.value,day=u.daylit.value.clone();S.scene.background=null;L.direct.value=0;L.subject.value.w=0;if(parts)u.daylit.value.multiplyScalar(.12);
  const rw=R.paint.uniforms.size.value.x/2,rh=R.paint.uniforms.size.value.y,deep=R.paint.uniforms.size.value.z,back0=parts?14:deep*1.75;cam.near=1;cam.far=80;cam.position.set(0,parts?mid:rh*.45,-back0);I.group.updateMatrixWorld();I.group.localToWorld(cam.position);cam.rotation.set(0,I.group.rotation.y+Math.PI,0);{const k=1/back0,x=parts?half:rw,b=parts?-half*h/w:-rh*.45,t=parts?half*h/w:rh*.55;cam.projectionMatrix.makePerspective(-x*k,x*k,t*k,b*k,1,80,cam.coordinateSystem);cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()}cam.updateMatrixWorld();L.eye.value.copy(cam.position);
  const t=R.view.clone();t.setSize(w,h);r.setClearAlpha(0);r.setRenderTarget(t);r.clear();r.render(S.scene,cam);const raw=new Uint16Array(w*h*4);r.readRenderTargetPixels(t,0,0,w,h,raw);r.setRenderTarget(null);t.dispose();
  for(const o of [...keep,...others])o.visible=true;for(const s of I.signs)s.visible=true;S.scene.background=back;L.direct.value=was;u.daylit.value.copy(day);if(parts){R.stuff.geometry=g;R.shell.visible=true}
  const f=v=>{const e=v>>10&31,k=v&1023;return (v>>15?-1:1)*(e?2**(e-15)*(1+k/1024):2**-14*k/1024)},o=new Uint8Array(w*h*4);let gain=.6;if(parts){const lit=[];for(let i=0;i<raw.length;i+=4)if(f(raw[i+3])>.5)lit.push(Math.max(f(raw[i]),f(raw[i+1]),f(raw[i+2])));lit.sort((a,b)=>a-b);gain=.55/lit[Math.floor(lit.length*.93)]}for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=((h-1-y)*w+x)*4,j=(y*w+x)*4;for(let k=0;k<3;k++)o[j+k]=Math.min(1,Math.max(0,f(raw[i+k])*gain))**(1/2.2)*255;o[j+3]=Math.min(1,f(raw[i+3]))*255}
  let s="";for(let i=0;i<o.length;i+=32768)s+=String.fromCharCode(...o.subarray(i,i+32768));return btoa(s);
},{kind,parts,size});
const pictures=[],only=process.argv.slice(3);
for(const [i,kind] of views.entries()){
  if(only.length&&!only.includes(kind)&&!only.includes(views[i^1]))continue;
  const k=new Solid();shelf[kind](k,seeded(i*97+5));k.p.forEach((_,j)=>{if(j%3===2)k.p[j]+=1.4});const raw=async(parts,w,h,half,mid)=>sharp(Buffer.from(await shoot(kind,parts,[w*2,h*2,half,mid]),"base64"),{raw:{width:w*2,height:h*2,channels:4}}).resize(w,h).raw().toBuffer();
  const inside=await raw(undefined,wide,room,4.5,1.5),{p:pos,n,c,s,u,i:ix}=k,goodsOf=await raw({p:pos,n,c,s,u,i:ix},wide,strip,3.2,.4);pictures[i]={inside,goodsOf};console.log(kind);
}
await b.close();let big=0,little=0;
for(let l=0;l<views.length/2;l++){
  if(!pictures[l*2])continue;
  const rgb=Buffer.alloc(wide*wide*3),grey=Buffer.alloc(wide*wide*4,128);for(let half=0;half<2;half++){if(!pictures[l*2+half])continue;const {inside,goodsOf}=pictures[l*2+half],put=(from,rows,top,mask)=>{for(let i=0;i<rows*wide;i++){const o=(half*512+top)*wide+i,a=from[i*4+3]/255;for(let e=0;e<3;e++)rgb[o*3+e]=mask&&a<.02?96:from[i*4+e];grey[o]=mask?from[i*4+3]:255}};put(inside,room,0,false);put(goodsOf,strip,room,true)}
  const color=(s,q)=>sharp(rgb,{raw:{width:wide,height:wide,channels:3}}).resize(s,s).avif({quality:q,effort:7}).toBuffer(),plain=(s,q)=>sharp(grey,{raw:{width:wide,height:wide*4,channels:1}}).resize(s,s*4).toColourspace("b-w").avif({quality:q,effort:7}).toBuffer();
  const files={color:await color(1024,56),relief:await plain(512,50),"s.color":await color(512,50),"s.relief":await plain(256,50)};for(const [k,v] of Object.entries(files))writeFileSync(out+"shop"+l+"."+k+".avif",v);big+=files.color.length+files.relief.length;little+=files["s.color"].length+files["s.relief"].length;
}
console.log("windows",(big/1024).toFixed(0),"KB, phone",(little/1024).toFixed(0),"KB");
