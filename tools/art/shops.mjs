// Takes the picture behind every shop window from the room behind its door: node tools/art/shops.mjs <port of a running dev server> [only these trades]
import { mkdirSync,writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "@playwright/test";
import { build } from "esbuild";
import { sharp } from "./scan.mjs";
import { views } from "../../city/trades.ts";
import { parts } from "./window.mjs";

const out="city/art/world/",wide=1024,room=384,card=256,strip=128,tall=3,tilt=.2;mkdirSync(out,{recursive:true});
const made=await build({entryPoints:["app/explore/_city/decor.ts"],bundle:true,write:false,format:"cjs",platform:"node",logLevel:"error",external:["three"]}),box={exports:{}};new Function("module","exports","require",made.outputFiles[0].text)(box,box.exports,createRequire(import.meta.url));
const {Solid,PAINT,STEEL,PRINT,bottle,camera,clock,cup,folded,goods,guitar,jar,parcel,plantIn,plate,radio,shoes,sleeve,trophy}=box.exports;
const many=["#d8574a","#2f9c96","#e8a83a","#3f6cc0","#e8809a","#8a63c8","#7db254","#f0e6d2"],seeded=s=>()=>(s=(s*16807)%2147483647)/2147483647;
const riser=(k,x,w,h,c="#7a5236")=>k.of(PAINT,c,.5).box(x,0,0,w,h,.34,.012),cake=(k,x,y,c,t)=>{plate(k,x,y,0,"#fbf6ea",.17);k.of(STEEL,"#d5dadd",.25).turn(x,y-.12,0,[[.09,0],[.02,.03],[.02,.12]],14).of(PAINT,c,.6).turn(x,y+.02,0,[[0,0],[.13,0],[.13,.1],[0,.105]],20).of(PAINT,t,.35).turn(x,y+.1,0,[[.135,-.015],[.132,.025],[0,.035]],20);for(let i=0;i<6;i++)k.of(PAINT,"#c8433a",.3).ball(x+Math.sin(i*1.05)*.09,y+.15,Math.cos(i*1.05)*.09,.016)};
const bun=(k,x,y,c="#d99a4a")=>{plate(k,x,y,0,"#fbf6ea",.15);k.of(PAINT,"#b9743a",.6).turn(x,y+.02,0,[[0,0],[.09,0],[.1,.03],[0,.03]],14).of(PAINT,"#7dae4a",.6).turn(x,y+.05,0,[[.112,0],[.118,.012],[0,.014]],12).of(PAINT,"#6b3a22",.8).turn(x,y+.062,0,[[.1,0],[.1,.03],[0,.03]],14).of(PAINT,"#e8b43a",.4).turn(x,y+.09,0,[[.115,0],[.11,.01],[0,.01]],4).of(PAINT,c,.45).ball(x,y+.1,0,.1,.065,14)};
const taco=(k,x,y)=>{plate(k,x,y,0,"#fbf6ea",.17);for(let i=0;i<9;i++)k.of(PAINT,["#7dae4a","#c8433a","#f0e6d2"][i%3],.6).ball(x-.11+i*.0275,y+.06+.1*Math.sin((i+.5)/9*Math.PI),0,.026);for(const s of [-1,1])for(let i=0;i<12;i++){const a=i/12*Math.PI,b=(i+1)/12*Math.PI,e=q=>[x-Math.cos(q)*.14,y+.03+Math.sin(q)*.12,s*.045],o=[x,y+.03,s*.02];k.of(PAINT,"#e0a03c",.6).card(s<0?[o,e(a),e(b),e(b)]:[o,e(b),e(a),e(a)])}};
// Six metres and a bit of window shelf for each trade. The left end meets the right end.
const shelf={
  records(k,r){for(let i=0;i<11;i++){const x=-2.95+i*.58,h=i%2?.16:.02;riser(k,x,.44,h,i%2?"#d8574a":"#2f9c96");if(i%4===3){k.of(PAINT,"#17181d",.18).rod([x,h+.2,.02],[x,h+.2,0],.19,30).rod([x,h+.2,0],[x,h+.2,-.001],.19,30,.001).of(PAINT,many[i%7],.3).rod([x,h+.2,-.002],[x,h+.2,-.006],.065,20).rod([x,h+.2,-.006],[x,h+.2,-.007],.065,20,.001)}else sleeve(k,x,h,-.08,.18,Math.floor(r()*8),.42)}},
  food(k,r){for(let i=0;i<9;i++){const x=-2.9+i*.72,h=[.02,.14,.08][i%3];riser(k,x,.5,h);void(i%3===2?(bottle(k,x-.1,h,0,"#b8382c",.27,.04),bottle(k,x+.02,h,.02,"#e8b43a",.27,.04),bottle(k,x+.14,h,0,"#4f7f3c",.24,.04)):i%3?taco(k,x,h):bun(k,x,h))}void r},
  cafe(k,r){for(let i=0;i<8;i++){const x=-2.8+i*.8;if(i%2){cake(k,x,.13,["#7a4a30","#f4d9a0","#c8433a","#e8a0b0"][i>>1],["#f4c8cf","#fbf6ea","#7a4a30","#fff7e8"][i>>1]);}else{riser(k,x,.6,.1);for(let j=0;j<4;j++)k.of(PAINT,["#c98a4a","#e8a0b0","#7a4a30","#e8c07a"][j],.5).ring(x-.21+j*.14,.13,0,.05,.026,1,14);cup(k,x,.17,.09,many[i])}}void r},
  pawn(k,r){for(let i=0;i<9;i++){const x=-2.85+i*.71,h=[.12,.02,.2][i%3];riser(k,x,.5,h,"#7a2433");[()=>trophy(k,x,h,0,.42),()=>radio(k,x,h,0,many[i%7]),()=>clock(k,x,h,0,.12),()=>camera(k,x,h,0),()=>{k.at(x,h-.02,0);guitar(k,0,0,0,"#c8703a");k.at(0,0,0)},()=>{for(let j=0;j<5;j++)k.of(STEEL,"#e2b64c",.15).ring(x-.16+j*.08,h+.05,0,.026,.007,2,14)}][i%6]()}void r},
  salon(k,r){for(let i=0;i<16;i++){const x=-3+i*.4,h=[.02,.16,.1][i%3];riser(k,x,.34,h,"#b8607e");for(let j=0;j<3;j++)void((i+j)%3?bottle(k,x-.1+j*.1,h,0,["#e8a0b8","#8fd0c8","#b79ae0","#f0c878"][(i+j)%4],.2+r()*.1,.036):jar(k,x-.1+j*.1,h,0,["#f4d8e0","#bfe6dc"][j%2],.1,.044))}},
  gear(k,r){for(let i=0;i<9;i++){const x=-2.85+i*.71,h=[.02,.16,.08][i%3];riser(k,x,.52,h,"#8f6a3c");void(i%3===0?(shoes(k,x-.12,h,0,many[i%7]),shoes(k,x+.14,h,0,many[(i+2)%7])):goods(k,"gear",x,h,0,.4,i%3===1?2:3,r))}},
  laundry(k,r){for(let i=0;i<8;i++){const x=-2.8+i*.8;if(i%2)goods(k,"laundry",x,.02,0,.62,i,r);else for(let j=0;j<4;j++)folded(k,x,.02+j*.105,0,.4,.3,many[(i+j)%8])}},
  dentist(k){for(let i=0;i<9;i++){const x=-2.85+i*.71,h=[.02,.14,.08][i%3];riser(k,x,.5,h,"#3f8f8a");if(i%3===0){k.of(PAINT,"#fbf8f0",.2).ball(x,h+.2,0,.13,.11,18);for(const e of [-.06,.06])k.turn(x+e,h,0,[[.02,0],[.055,.14],[0,.16]],12)}else if(i%3===1){k.of(PAINT,"#bfe0ea",.2).turn(x,h,0,[[0,0],[.07,0],[.08,.16],[.07,.16]],14);for(let j=0;j<4;j++)k.of(PAINT,many[(i+j)%8],.4).rod([x-.03+j*.02,h+.05,0],[x-.08+j*.055,h+.34,.02],.009,6).box(x-.085+j*.057,h+.32,.02,.02,.07,.02,.004)}else for(let j=0;j<3;j++)k.of(PAINT,["#e8584a","#fbf6ea","#2f9c96"][j],.4).box(x,h+j*.075,0,.36,.07,.09,.01)}},
  tattoo(k,r){for(let i=0;i<9;i++){const x=-2.85+i*.71,h=[.02,.16,.08][i%3];riser(k,x,.52,h,"#2b2a33");if(i%3===0)for(let j=0;j<6;j++)bottle(k,x-.2+j*.08,h,(j%2)*.04,many[(i+j)%8],.16+r()*.05,.026);else if(i%3===1)k.of(PAINT,"#f4ead4",.8).box(x,h,0,.42,.36,.02,.004).of(PAINT,many[i%8],.6).turn(x,h+.18,-.02,[[0,-.12],[.1,0],[0,.12]],4).of(PAINT,"#24262c",.6).ring(x,h+.18,-.02,.13,.012,0,22);else{k.of(STEEL,"#c9ced2",.2).rod([x-.12,h+.06,0],[x+.1,h+.13,0],.03,12).rod([x-.16,h+.045,0],[x-.12,h+.06,0],.008,6);jar(k,x+.18,h,0,"#8a63c8",.13,.05)}}},
  hotel(k,r){for(let i=0;i<5;i++){const x=-2.6+i*1.28;k.of(PAINT,["#c9764e","#3f7f8a"][i%2],.25).turn(x,0,0,[[0,0],[.1,0],[.15,.1],[.12,.24],[.09,.28],[.1,.3]],20);k.at(x,.26,0);plantIn(k,.36,r,.5);k.at(0,0,0)}},
  project(k,r){for(let i=0;i<5;i++){const x=-2.6+i*1.28;k.of(PAINT,"#22252b",.3).box(x,.08,0,.62,.4,.04,.012).box(x,0,.04,.24,.014,.18,.005).box(x,.0,.06,.05,.2,.03,.005).of(PRINT,"#ffffff",.2,1.1).sheet(x,.1,-.024,.58,.36,box.exports.wideOf(i));if(i%2){k.of(PAINT,"#e8e2d6",.4).turn(x+.6,0,0,[[0,0],[.06,0],[.08,.12],[.07,.13]],14);k.at(x+.6,.1,0);plantIn(k,.22,r,.3);k.at(0,0,0)}}},
  school(k){for(let i=0;i<8;i++){const x=-2.8+i*.8;if(i%2){riser(k,x,.52,.06,"#1f6f73");k.of(PRINT,"#ffffff",.5,.4).sheet(x,.1,-.03,.44,.3,box.exports.wideOf(i)).of(PAINT,"#c98f5a",.5).box(x,.08,0,.48,.34,.02,.008)}else for(const [e,s] of [[-.17,1],[.14,.72]]){k.of(PAINT,"#24262c",.7).box(x+e,0,0,.24*s,.02,.24*s,.006).of(PAINT,"#f0622e",.45).turn(x+e,.02,0,[[0,0],[.09*s,0],[.018*s,.36*s],[0,.36*s]],18).of(PAINT,"#fbf6ea",.4).turn(x+e,.02+.13*s,0,[[.068*s,0],[.05*s,.09*s]],18)}}},
  courier(k,r){for(let i=0;i<9;i++){const x=-2.85+i*.71,h=.2+r()*.12;parcel(k,x,.0,0,.5,h,.32,i);if(i%2)parcel(k,x+.04,h,0,.34,.2,.26,i+1)}},
};
Object.assign(shelf,{mango:shelf.records,cup:shelf.cafe,taco:shelf.food,raft:shelf.gear,sunset:shelf.hotel,crown:shelf.hotel});box.exports.wideOf=i=>[[0,3],[1,3],[0,4],[1,4]].map(([a,b])=>[(a*512+1)/1024,1-(b===3?380+255:636+255)/1024,(a*512+511)/1024,1-(b===3?381:637)/1024])[1+i%3];
const b=await chromium.launch({channel:"chrome",args:["--use-angle=d3d11","--enable-gpu","--ignore-gpu-blocklist"]}),p=await b.newPage({viewport:{width:800,height:500}});p.on("pageerror",e=>console.log(e.message));
await p.goto("http://localhost:"+process.argv[2]+"/explore?qa");await p.waitForFunction(()=>window.port510?.ready&&window.port510.scene.indoors,null,{timeout:60000});await p.waitForTimeout(9000);
// A picture of the goods, of the room with only some of its things in it, or of those things and the people by them on a card of their own.
const shoot=(kind,parts,size,o={})=>p.evaluate(async({kind,parts,size:[w,h,half,mid],o,tall,tilt})=>{
  const G=window.port510,S=G.scene,W=G.town,wait=n=>new Promise(d=>{const f=()=>n--?requestAnimationFrame(f):d();f()});
  if(o.enter){if(W.room)W.exit();await wait(3);W.enter(W.doors.find(d=>d.building.style==="shop"),kind);await wait(150)}
  // Nobody stands half on one card and half on the other.
  if(o.card){const {room}=W,cut=o.card[0]<1?o.card[1]:o.card[0];for(const a of W.game.actors)if((a.state!=="still"||kind==="crown")&&(kind==="crown"||!a.id.startsWith("clerk"))){const q=room.local(a);const deep=kind==="crown"&&q.z>12.4,z=q.z<cut?Math.min(q.z,cut-.8,o.near+1.6):Math.max(q.z,cut+.8);Object.assign(a,room.at(q.x,z));
    // Whoever leans on a wall or sits on what is not in the picture is not in it either.
    if(kind==="crown"&&(deep||a.clip))a.y-=40}await wait(2)}
  const I=S.indoors,R=I.inner,r=S.renderer,cam=S.eye.clone(),keep=S.scene.children.filter(o=>o.visible),u=R.paint.uniforms,L=S.light;
  // Lamps, shadows and light belong to the whole room, whatever is left out of the picture.
  if(!parts){const room=W.room,{layout:l,door:{building:b}}=room,ink=b.color,all=l.things;b.color=o.wall;R.set(room,"OPEN TODAY");const plan=u.plan.value.clone();plan.needsUpdate=true;const lit=[u.bulbs,u.tints].map(v=>v.value.map(q=>q.clone()));l.things=all.filter((_,i)=>o.only.includes(i));R.set(room,"OPEN TODAY");l.things=all;b.color=ink;u.plan.value=plan;[u.bulbs.value,u.tints.value]=lit}
  const g=R.stuff.geometry;
  if(parts){const B=g.constructor,A=g.attributes.position.constructor,n=new B(),at=(k,a,i,norm)=>n.setAttribute(k,new A(a,i,norm));at("position",new Float32Array(parts.p),3);at("turned",new Int8Array(parts.n.map(v=>Math.round(v*127))),3,true);at("ink",new Uint8Array(parts.c),4,true);at("stuff",new Uint8Array(parts.s),4);at("uv",new Float32Array(parts.u),2);n.setIndex(parts.i);R.stuff.geometry=n}
  R.shell.visible=!parts&&!o.card;
  const crowd=S.people.group,own=S.people.casts.get("max")?.group;for(const k of keep)k.visible=false;I.group.visible=true;if(o.card){crowd.visible=true;if(own)own.visible=false}for(const s of I.signs)s.visible=false;const others=I.group.children.filter(o=>o!==R.group&&o.visible);for(const o of others)o.visible=false;const back=S.scene.background,was=L.direct.value,day=u.daylit.value.clone();S.scene.background=null;L.direct.value=0;L.subject.value.w=0;if(parts)u.daylit.value.multiplyScalar(.12);
  const {x:rw,y:rh,z:deep}=u.size.value,back0=parts?14:o.card?24:deep*2.5;I.group.updateMatrixWorld();cam.rotation.set(0,I.group.rotation.y+Math.PI,0);
  if(o.card){
    // Straight on, and a little from above: what stands farther in stands higher, and its feet with it.
    const [from,to,front]=o.card,rise=1.2+tilt*back0;cam.position.set(0,rise,-back0);cam.projectionMatrix.set(2/rw,0,0,0, 0,2/tall,-2/tall*tilt,2/tall*(rise-tilt*(back0+front)-tall/2), 0,0,-2/(to-from),-(to+from+2*back0)/(to-from), 0,0,0,1);
  }else{cam.position.set(0,parts?mid:rh*.45,-back0);const near=parts?1:back0+.8,z=parts?near/back0:1,x=parts?half:rw/2,b=parts?-half*h/w:-rh*.45,t=parts?half*h/w:rh*.55;cam.projectionMatrix.makePerspective(-x*z,x*z,t*z,b*z,near,90,cam.coordinateSystem)}
  I.group.localToWorld(cam.position);cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();cam.updateMatrixWorld();L.eye.value.copy(cam.position);
  const t=R.view.clone();t.setSize(w,h);r.setClearAlpha(0);r.setRenderTarget(t);r.clear();r.render(S.scene,cam);const raw=new Uint16Array(w*h*4);r.readRenderTargetPixels(t,0,0,w,h,raw);r.setRenderTarget(null);t.dispose();
  for(const o of others)o.visible=true;if(own)own.visible=true;crowd.visible=false;for(const o of keep)o.visible=true;for(const s of I.signs)s.visible=true;S.scene.background=back;L.direct.value=was;u.daylit.value.copy(day);R.stuff.geometry=g;R.shell.visible=true;
  const f=v=>{const e=v>>10&31,k=v&1023;return (v>>15?-1:1)*(e?2**(e-15)*(1+k/1024):2**-14*k/1024)},out=new Uint8Array(w*h*4);let gain=.6;if(parts){const lit=[];for(let i=0;i<raw.length;i+=4)if(f(raw[i+3])>.5)lit.push(Math.max(f(raw[i]),f(raw[i+1]),f(raw[i+2])));lit.sort((a,b)=>a-b);gain=.3/lit[Math.floor(lit.length*.93)]}for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=((h-1-y)*w+x)*4,j=(y*w+x)*4;for(let k=0;k<3;k++)out[j+k]=Math.min(1,Math.max(0,f(raw[i+k])*gain))**(1/2.2)*255;out[j+3]=Math.min(1,f(raw[i+3]))*255}
  let s="";for(let i=0;i<out.length;i+=32768)s+=String.fromCharCode(...out.subarray(i,i+32768));return btoa(s);
},{kind,parts,size,o,tall,tilt});
const pictures=[],only=process.argv.slice(3);
for(const [i,kind] of views.entries()){
  if(only.length&&!only.includes(kind))continue;
  const k=new Solid();shelf[kind](k,seeded(i*97+5));k.p.forEach((_,j)=>{if(j%3===2)k.p[j]+=1.4});const raw=async(parts,w,h,half,mid,o)=>sharp(Buffer.from(await shoot(kind,parts,[w*2,h*2,half,mid],o),"base64"),{raw:{width:w*2,height:h*2,channels:4}}).resize(w,h).raw().toBuffer();
  await raw(undefined,8,8,0,0,{enter:true,wall:"#ffffff",only:[]});const live=await p.evaluate(()=>window.port510.town.room.layout.things.map(t=>[t.as,t.x,t.z,t.y])),{wall,near,far,cut,l,at}=parts(kind),find=list=>live.flatMap(([as,x,z,y],i)=>list.some(t=>t.as===as&&t.x===x&&t.z===z&&t.y===y)?[i]:[]);
  if(live.length!==l.things.length)throw Error(kind+" is furnished in another way here than on paper");
  const inside=await raw(undefined,wide,room,0,0,{wall:"#ffffff",only:find(wall)}),dark=await raw(undefined,wide,room,0,0,{wall:"#000000",only:find(wall)}),{p:pos,n,c,s,u,i:ix}=k;
  // How much of every point is bare wall: that part takes the colour of the house it is in.
  const lin=v=>(v/255)**2.2;for(let j=0;j<wide*room*4;j+=4){const a=lin(inside[j])+lin(inside[j+1])+lin(inside[j+2]),b=lin(dark[j])+lin(dark[j+1])+lin(dark[j+2]);inside[j+3]=255*Math.min(1,Math.max(0,(a-b)/Math.max(a,.001)/.92))}
  const nearer=await raw(undefined,wide,card,0,0,{wall:"#cfc8b8",only:find(near),near:at[0],card:[.4,cut,at[0]]}),farther=await raw(undefined,wide,card,0,0,{wall:"#cfc8b8",only:find(far),near:at[0],card:[cut,l.d-.5,at[1]]}),goodsOf=await raw({p:pos,n,c,s,u,i:ix},wide,strip,3.2,.4);pictures[i]=[inside,nearer,farther,goodsOf];console.log(kind);
}
await b.close();let big=0,little=0;
for(const [l,sheet] of pictures.entries()){
  if(!sheet)continue;
  // From the top: the room, the nearer card, the farther one, the goods on the sill. What is clear takes the colour of its neighbours, so no edge is grey.
  const rgb=Buffer.alloc(wide*wide*3),grey=Buffer.alloc(wide*wide*4,128);let top=0;
  for(const [j,from] of sheet.entries()){const rows=from.length/wide/4;for(let y=0;y<rows;y++)for(let x=0;x<wide;x++){const i=y*wide+x,o=(top+y)*wide+x,a=from[i*4+3];let q=i;if(j&&a<10)for(const [ex,ey] of [[-1,0],[1,0],[0,-1],[0,1],[-2,0],[2,0],[0,2],[0,-2],[-3,0],[3,0],[0,3],[0,-3]]){const n=(y+ey)*wide+x+ex;if(x+ex>=0&&x+ex<wide&&y+ey>=0&&y+ey<rows&&from[n*4+3]>120){q=n;break}}const b=from[q*4+3];for(let e=0;e<3;e++)rgb[o*3+e]=!j?from[i*4+e]:b<10?96:Math.min(255,from[q*4+e]*Math.min(1.6,(255/b)**(1/2.2)));grey[o]=a}top+=rows}
  const color=(s,q)=>sharp(rgb,{raw:{width:wide,height:wide,channels:3}}).resize(s,s).avif({quality:q,effort:7}).toBuffer(),plain=(s,q)=>sharp(grey,{raw:{width:wide,height:wide*4,channels:1}}).resize(s,s*4).toColourspace("b-w").avif({quality:q,effort:7}).toBuffer();
  const files={color:await color(1024,56),relief:await plain(512,50),"s.color":await color(512,50),"s.relief":await plain(256,50)};for(const [k,v] of Object.entries(files))writeFileSync(out+"shop"+l+"."+k+".avif",v);big+=files.color.length+files.relief.length;little+=files["s.color"].length+files["s.relief"].length;
}
console.log("windows",(big/1024).toFixed(0),"KB, phone",(little/1024).toFixed(0),"KB");
