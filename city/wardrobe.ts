import { Mesh,type Paint,type XYZ } from "./mesh.ts";
import type { Joint,ModelData } from "./model.ts";

// Everybody in the city, cut from one pattern. Dyes: 1 top, 2 accent, 3 skin, 4 hair, 5 legs.
type Hair="none"|"short"|"long"|"bun"|"afro"|"mohawk"|"pomp"|"bob"|"tail";
type Hat=""|"cap"|"back"|"sun"|"bucket"|"captain"|"visor"|"band"|"straw";
// Shape: shoulders, waist, belly, hips, limbs, leg length, head.
type Shape=[number,number,number,number,number,number,number];
type Outfit={top:"bare"|"tee"|"tank"|"suit"|"aloha"|"bikini"|"coat"|"overall"|"robe";legs:"shorts"|"trousers"|"skirt"|"robe";hair:Hair;hat?:Hat;wear?:string[];shape?:Shape;mood?:"grin"|"scowl"|"flat"|"oh";feet?:Paint};
export const outfits:Record<string,Outfit>={
  khan:{top:"coat",legs:"trousers",hair:"pomp",shape:[1.12,.95,0,1,1,1.06,1.02],mood:"flat",feet:"#1b2130"},
  invoice:{top:"suit",legs:"trousers",hair:"none",wear:["mask","tie","gloves"],shape:[1.05,.85,0,.95,1,1.05,1],mood:"flat",feet:"#1b2130"},
  vale:{top:"suit",legs:"trousers",hair:"short",wear:["tie"],shape:[1,.88,0,.95,.96,1.04,1],mood:"flat",feet:"#3a2a22"},
  gupta:{top:"robe",legs:"robe",hair:"bun",shape:[.92,1,.2,1.05,.95,.9,1.02],mood:"flat",feet:"#7a4d33"},
  zip:{top:"tee",legs:"shorts",hair:"short",hat:"back",wear:["pack","shades","socks","watch"],shape:[1.02,.95,0,1,1.04,1,1],mood:"grin",feet:"#ff5a3c"},
  moxie:{top:"tank",legs:"shorts",hair:"tail",hat:"band",wear:["gloves","shades2","boots","belt"],shape:[.9,.82,0,1.04,.94,1.06,1],mood:"grin",feet:"#24304a"},
  skeet:{top:"coat",legs:"trousers",hair:"mohawk",wear:["mask","chain","spikes","boots","parcel"],shape:[.88,.72,0,.84,.82,1.13,.96],mood:"scowl",feet:"#1b2130"},
  duke:{top:"suit",legs:"trousers",hair:"pomp",wear:["shades","tie","cigar","chain","rose","rings"],shape:[1.55,1.72,1.15,1.22,1.2,.76,1.12],mood:"grin",feet:"#c98f2e"},
  nana:{top:"overall",legs:"trousers",hair:"bun",wear:["goggles","gloves","boots","spanner"],shape:[.94,1.24,.5,1.2,1.04,.78,1.1],mood:"grin",feet:"#7a4d33"},
  ferro:{top:"coat",legs:"trousers",hair:"short",hat:"captain",wear:["beard","epaulettes","buttons","boots"],shape:[1.24,1.2,.7,1.06,1.12,.98,1.02],mood:"flat",feet:"#1b2130"},
  surfer:{top:"bare",legs:"shorts",hair:"long",wear:["necklace","abs"],shape:[1.08,.86,0,.94,1,1.04,.98],mood:"grin"},
  influencer:{top:"bikini",legs:"skirt",hair:"long",hat:"sun",wear:["shades"],shape:[.8,.74,0,1.02,.84,1.08,.98],mood:"oh"},
  kid:{top:"tee",legs:"shorts",hair:"short",hat:"cap",wear:["ring"],shape:[.86,.92,.2,.92,.96,.84,1.26],mood:"grin",feet:"#f0483e"},
  gym:{top:"tank",legs:"shorts",hair:"short",hat:"band",wear:["wrist"],shape:[1.62,1.02,0,.98,1.5,.94,.92],mood:"scowl",feet:"#f4efe2"},
  retiree:{top:"aloha",legs:"shorts",hair:"bob",hat:"visor",wear:["shades","socks"],shape:[.88,1.06,.5,1.06,.86,.9,1.04],mood:"flat",feet:"#c07a4a"},
  lifeguard:{top:"tank",legs:"shorts",hair:"short",hat:"cap",wear:["whistle","float","shades"],shape:[1.24,.92,0,.96,1.14,1.05,.96],mood:"flat"},
  tourist:{top:"aloha",legs:"shorts",hair:"short",hat:"bucket",wear:["camera","socks","nose"],shape:[1,1.26,1,1.16,1.02,.9,1.04],mood:"oh",feet:"#c07a4a"},
  detector:{top:"aloha",legs:"trousers",hair:"none",hat:"straw",wear:["phones","beard","wand"],shape:[.9,1.02,.35,.96,.9,.95,1],mood:"flat",feet:"#7a4d33"},
  yogi:{top:"bikini",legs:"trousers",hair:"bun",wear:["necklace"],shape:[.82,.74,0,.98,.84,1.06,.98],mood:"flat"},
  dancer:{top:"bikini",legs:"skirt",hair:"afro",wear:["hoops","wrist"],shape:[.86,.76,0,1.06,.9,1.06,.98],mood:"grin",feet:"#ffb52e"},
  suit:{top:"suit",legs:"trousers",hair:"short",wear:["tie"],shape:[1.02,.9,0,.9,.94,1.06,.96],mood:"scowl",feet:"#1b2130"},
  foodie:{top:"tee",legs:"trousers",hair:"bob",hat:"bucket",wear:["bowl"],shape:[1.02,1.3,.85,1.16,1.1,.88,1.04],mood:"oh",feet:"#f4efe2"},
  skater:{top:"tee",legs:"shorts",hair:"mohawk",wear:["pads","socks"],shape:[.92,.86,0,.92,.9,1,1],mood:"flat",feet:"#24304a"},
  preacher:{top:"robe",legs:"robe",hair:"long",wear:["beard","board"],shape:[.96,1,.2,1,.9,1.05,1],mood:"oh",feet:"#7a4d33"},
  mime:{top:"tee",legs:"trousers",hair:"bob",wear:["stripes","white","gloves","braces"],shape:[.88,.8,0,.88,.84,1.1,1],mood:"oh",feet:"#1b2130"},
  goon:{top:"suit",legs:"trousers",hair:"none",wear:["shades","tie","earpiece"],shape:[1.5,1.12,.2,1,1.3,.96,.94],mood:"scowl",feet:"#1b2130"},
  cop:{top:"tee",legs:"trousers",hair:"short",hat:"cap",wear:["shades","badge","buttons","watch"],shape:[1.2,1.08,.3,1.02,1.12,.98,1],mood:"flat",feet:"#1b2130"},
};
export const skins=["#f1bf94","#d9966a","#b8733f","#8a5230","#64391f","#f6cfae"],manes=["#392632","#1f1a24","#8a5230","#e8b04a","#d5563f","#f4efe2","#ff7fa5","#2fa6a0"];
const ink="#1b2130",cream="#fff7e8";

export function tailor(name:string):ModelData{
  const o=outfits[name],m=new Mesh({x:0,z:0},6000,false),dye:number[]=[],joints:Joint[]=[],has=(k:string)=>!!o.wear?.includes(k);
  const [sh,wa,belly,hi,li,lg,big]=o.shape??[1,1,0,1,1,1,1],hd=big*.66,thigh=.37*lg,shin=.34*lg,ankle=.12,hip=thigh+shin+ankle,far=.185*sh+.03*li;
  const count=()=>m.positions.length/3,fill=(v:number)=>{while(dye.length<count())dye.push(v)};
  const as=(v:number,make:()=>void)=>{fill(0);make();fill(v)};
  const ring=(y:number,w:number,d:number,z=0,cut=.26,x=0):XYZ[]=>{const k=2/(3.9-cut*4.2),bow=(v:number)=>Math.sign(v)*Math.abs(v)**k;return Array.from({length:12},(_,i)=>{const a=(i+.5)/6*Math.PI;return [bow(Math.sin(a))*w/2+x,y,bow(Math.cos(a))*d/2+z] as XYZ})};
  const loft=(rings:XYZ[][],c:Paint="#ffffff",cap=true)=>{
    for(let i=0;i<rings.length-1;i++)for(let k=0;k<12;k++){const l=(k+1)%12;m.quad(rings[i][k],rings[i][l],rings[i+1][l],rings[i+1][k],c)}
    if(cap){m.face(rings[rings.length-1],c);m.face([...rings[0]].reverse(),c)}
  };
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:Paint="#ffffff",glow=0)=>m.box(x,y,z,w,h,d,c,0,glow,true);
  const disc=(x:number,y:number,z:number,w:number,h:number,c:Paint,k=1,n=8)=>m.face(Array.from({length:n},(_,i)=>{const a=(i+.5)/n*Math.PI*2;return [x+Math.sin(a)*w/2,y-Math.cos(a)*h/2,z] as XYZ}),c,k);
  // A limb is a stack of [height, radius, set back] with a round end inside its neighbour.
  const limb=(cuts:[number,number,number?][],c:Paint="#ffffff",cut=.42)=>loft([...cuts].reverse().map(([y,r,z=0])=>ring(y,r*2,r*2,z,cut)),c);
  const depth=.235*(sh>1.3?1.18:1),cw=.36*sh,ww=.3*wa,paunch=belly*.1;
  const front=depth/2+.012;
  const chest=()=>{
    const skinTop=o.top==="bare"||o.top==="bikini",torso=(grow=0,low=-.07)=>loft([ring(low,ww+grow,depth*.94+paunch+grow,paunch*.45),ring(.04,ww*1.02+grow,depth*.98+paunch*1.5+grow,paunch*.75),ring(.17,(ww*.35+cw*.65)+grow,depth*1.06+paunch*.7+grow,paunch*.35),ring(.29,cw+grow,depth*1.04+grow),ring(.375,cw*.86+grow,depth*.86+grow,-.005),ring(.43,.2*(sh>1.3?1.5:1),.19,-.005)]);
    as(skinTop?3:1,()=>torso());
    if(o.top==="bikini")as(1,()=>loft([ring(.17,cw*.9+.014,depth*1.09),ring(.29,cw+.012,depth*1.075)],"#ffffff",false));
    if(has("abs"))for(const [x,y] of [[-.05,.09],[.05,.09],[-.05,.02],[.05,.02]])as(3,()=>box(x,y,depth/2+.004,.075,.055,.012,"#e2e2e2"));
    if(o.top==="tank")as(3,()=>{loft([ring(.335,cw*.99,depth*.985),ring(.378,cw*.87,depth*.875,-.005)],"#ffffff",false);for(const s of [-1,1])box(s*cw*.44,.3,0,.05,.12,depth*.82)});
    if(o.top==="suit"||o.top==="coat"){
      m.quad([-.062,.415,front-.006],[.062,.415,front-.006],[.012,.1,front+paunch*.8],[-.012,.1,front+paunch*.8],"#f7f2e6");
      for(const s of [-1,1])as(1,()=>{m.quad([s*.05,.43,front-.012],[s*.16,.385,front-.008],[s*.085,.22,front+.028],[s*.008,.09,front+.02+paunch],"#c9c9c9",.92)});
      for(const y of [.05,-.02])box(.02,y,front+.012+paunch*1.05,.026,.026,.02,"#ffc64a");
    }
    if(o.top==="coat")as(2,()=>{for(const s of [-1,1])m.quad([s*.03,.45,.1],[s*.12,.47,.05],[s*.14,.42,.1],[s*.06,.38,.135],"#ffffff");m.quad([-.12,.47,.05],[.12,.47,.05],[.13,.42,-.12],[-.13,.42,-.12],"#ffffff",.9)});
    if(has("spikes"))for(const s of [-1,1])for(const x of [.86,1])m.cylinder(s*(far-.02)*x,.4,0,.03,.09,"#d7dde8",4,0);
    if(o.top==="aloha")as(2,()=>{for(const [x,y,z] of [[-.11,.3,1],[.09,.22,1],[-.06,.1,1],[.12,.05,1],[.11,.31,-1],[-.1,.23,-1],[.02,.09,-1],[-.13,.03,-1]] as XYZ[]){const e=z*(depth/2*1.06+.004+(y<.18?paunch*(z>0?1.15:.2):0));for(let i=0;i<3;i++){const a=i*2.1+x*9;m.face([[x,y,e],[x+Math.sin(a)*.05,y+Math.cos(a)*.05,e+z*.004],[x+Math.sin(a+.9)*.05,y+Math.cos(a+.9)*.05,e+z*.004]],"#ffffff",1.05)}}});
    if(o.top==="overall"){as(5,()=>{box(0,.17,front+.004+paunch*.8,.25*wa,.24,.026);for(const s of [-1,1]){box(s*.095,.35,front-.006,.05,.14,.026);box(s*.095,.418,0,.05,.04,depth*.9);box(s*.095,.22,-front+.004,.05,.4,.02)}});box(0,.2,front+.024+paunch*.8,.11,.075,.014,"#ffc64a");for(const s of [-1,1])box(s*.095,.28,front+.012,.03,.03,.014,"#ffd873")}
    if(o.top==="robe")loft([ring(-.02,ww*1.12,depth*1.16),ring(.03,ww*1.12,depth*1.16)],"#c98f2e",false);
    if(o.top==="tee")as(2,()=>loft([ring(.4,.25,.225,-.004),ring(.435,.215,.2,-.004)],"#ffffff",false));
    if(has("stripes"))for(const y of [-.03,.07,.17,.27]){const w=(q:number)=>q<.17?mixed(ww*1.02,ww*.35+cw*.65,(q-.04)/.13):mixed(ww*.35+cw*.65,cw,(q-.17)/.12);loft([ring(y,w(y)+.014,depth*1.05+.014),ring(y+.045,w(y+.045)+.014,depth*1.05+.014)],"#24304a",false)}
    if(has("braces"))for(const s of [-1,1])as(2,()=>{box(s*.08,.18,front+.014,.035,.42,.012);box(s*.08,.18,-front-.014,.035,.42,.012)});
    if(has("tie"))as(2,()=>{box(0,.385,front+.008,.05,.045,.03);m.face([[-.022,.365,front+.016],[.022,.365,front+.016],[.04,.1,front+.03+paunch],[0,.05,front+.03+paunch],[-.04,.1,front+.03+paunch]],"#ffffff")});
    if(has("rose")){box(-.12*sh,.29,front+.012,.075,.075,.03,"#f0483e");box(-.12*sh,.29,front+.03,.035,.035,.014,"#c4243a")}
    if(has("chain")||has("necklace"))for(const s of [-1,1])m.rod([s*.1,.415,depth*.36],[0,.25,front+.02],.013,has("chain")?"#ffd873":"#f4efe2",4);
    if(has("chain"))disc(0,.225,front+.032,.07,.07,"#ffd873",1.05,6);
    if(has("whistle")){for(const s of [-1,1])m.rod([s*.08,.42,depth*.36],[0,.22,front+.02],.008,"#f4efe2",3);box(0,.2,front+.02,.05,.045,.04,"#ffc64a")}
    if(has("camera")){for(const s of [-1,1])m.rod([s*.11,.42,depth*.3],[s*.05,.19,front+.05+paunch],.01,"#24304a",3);box(0,.13,front+.06+paunch,.17,.11,.07,"#24304a");box(.045,.2,front+.06+paunch,.06,.03,.05,"#8fa3b0");disc(0,.125,front+.1+paunch,.085,.085,"#5fb8e0")}
    if(has("epaulettes"))for(const s of [-1,1]){box(s*(far-.02),.4,0,.15,.028,.15,"#ffc64a");for(const z of [-.05,0,.05])box(s*(far+.055),.37,z,.02,.05,.03,"#ffc64a")}
    if(has("buttons"))for(const s of [-1,1])for(const y of [.27,.17,.07,-.03])disc(s*.095,y,front+.012+paunch*(y<.12?1.1:.6),.036,.036,"#ffc64a",1,6);
    if(has("badge")){disc(.1*sh,.27,front+.02,.075,.085,"#ffc64a",1.05,5);box(-.12*sh,.3,front+.01,.05,.1,.04,ink)}
    if(has("ring"))for(let i=0;i<12;i++){const a=i*Math.PI/6,b=a+Math.PI/6,p=(t:number,r:number,y:number):XYZ=>[Math.sin(t)*r,y-.03,Math.cos(t)*r],c=i%3?"#fff7e8":"#f0483e";for(const [r0,y0,r1,y1,k] of [[.2,.02,.27,.1,.9],[.27,.1,.35,.09,1.08],[.35,.09,.38,.02,1],[.38,.02,.3,-.06,.8]])m.quad(p(a,r0,y0),p(b,r0,y0),p(b,r1,y1),p(a,r1,y1),c,k)}
    if(has("float")){m.rod([-.2,.38,.02],[.15,.02,front+.02],.02,"#f4efe2",4);box(-.02,.16,-depth/2-.075,.15,.52,.12,"#f0483e");box(-.02,.16,-depth/2-.075,.156,.08,.126,cream);box(-.02,.4,-depth/2-.075,.09,.05,.08,cream)}
    if(has("pack"))for(const s of [-1,1]){m.rod([s*.13,.41,-.1],[s*.135,.43,.02],.026,ink,4);m.rod([s*.135,.43,.02],[s*.13,.33,front+.008],.026,ink,4);m.rod([s*.13,.33,front+.008],[s*.16,.02,front],.024,ink,4);box(s*.133,.28,front+.024,.05,.022,.02,"#4fe3ff",220)}
  };
  // The courier box. Its back carries the cash counter.
  const pack=()=>{
    as(2,()=>loft([ring(-.27,.38,.2,-.105,.2),ring(-.23,.43,.24,-.115,.18),ring(.17,.45,.25,-.115,.18),ring(.22,.4,.21,-.11,.22)]));
    const b=-.242;box(0,-.02,b-.004,.415,.175,.016,ink);for(const y of [.075,-.115])box(0,y,b-.01,.415,.014,.02,"#4fe3ff",255);
    as(2,()=>{box(0,-.175,b-.012,.3,.09,.03,"#d8d8d8");box(0,.165,b-.006,.4,.05,.03,"#c8c8c8")});box(0,-.175,b-.03,.1,.025,.01,"#ffe08a",200);
    for(const s of [-1,1]){box(s*.232,-.08,-.115,.03,.2,.16,ink);box(s*.246,-.08,-.115,.012,.06,.1,"#ffb52e");box(s*.12,.235,-.115,.035,.02,.2,ink)}
    m.rod([-.08,.22,-.1],[-.05,.27,-.1],.014,ink,4);m.rod([-.05,.27,-.1],[.05,.27,-.1],.014,ink,4);m.rod([.05,.27,-.1],[.08,.22,-.1],.014,ink,4);
  };
  const parcel=()=>{box(0,0,-.13,.38,.3,.22,"#e0a868");box(0,.152,-.13,.07,.006,.224,"#ff5a3c");box(0,0,-.243,.07,.3,.006,"#ff5a3c");box(.1,.06,-.244,.1,.08,.008,cream)};
  const skull=(grow=0,y0=-.005)=>[ring(y0,.17+grow,.19+grow,.035),ring(.05,.275+grow,.285+grow,.028),ring(.14,.345+grow,.35+grow,.014),ring(.25,.36+grow,.365+grow),ring(.35,.325+grow,.335+grow,-.006),ring(.41,.21+grow,.22+grow,-.01)];
  const head=()=>{
    const white=has("white"),mood=o.mood??"flat";
    as(3,()=>loft([ring(-.14,.2*(sh>1.3?1.4:1),.19*(sh>1.3?1.25:1),-.01,.4),ring(.06,.18*(sh>1.3?1.35:1),.18,-.005,.4)]));
    if(white)loft(skull(),"#fff7ee");else as(3,()=>loft(skull()));
    as(white?0:3,()=>{m.face([[-.026,.135,.188],[.026,.135,.188],[.016,.2,.19]],"#ffffff",.8);m.quad([-.026,.135,.188],[0,.138,.235],[0,.2,.194],[-.016,.2,.19],"#ffffff",1.05);m.quad([0,.138,.235],[.026,.135,.188],[.016,.2,.19],[0,.2,.194],"#ffffff",.93);m.face([[-.026,.135,.188],[.026,.135,.188],[0,.138,.235]],"#ffffff",.72);for(const s of [-1,1])box(s*.183,.17,0,.03,.08,.07)});
    if(has("nose"))box(0,.158,.212,.046,.05,.05,cream);
    const eyes=!has("shades")&&!has("goggles");
    if(eyes)for(const s of [-1,1]){disc(s*.076,.213,.1885,.07,.044,"#eee8e2");disc(s*.073,.213,.1905,.036,.042,"#3a2a22")}
    if(has("white"))for(const s of [-1,1])m.face([[s*.078-.012,.165,.19],[s*.078+.012,.165,.19],[s*.078,.105,.183]],ink);
    if(!has("goggles")){const tilt={grin:-.004,scowl:-.028,flat:0,oh:.014}[mood];as(4,()=>{for(const s of [-1,1])m.quad([s*.036,.262+tilt,.194],[s*.122,.264-tilt*.6,.19],[s*.124,.277-tilt*.6,.186],[s*.034,.28+tilt,.192],"#ffffff")})}
    if(has("shades")){for(const s of [-1,1]){m.face([[s*.012,.25,.206],[s*.142,.25,.204],[s*.138,.185,.202],[s*.098,.163,.202],[s*.04,.17,.205],[s*.015,.2,.206]],"#141b2c");m.quad([s*.03+.02,.242,.209],[s*.03+.055,.242,.209],[s*.03+.02,.18,.209],[s*.03-.005,.19,.209],"#5fd0ff",1.05);m.quad([s*.142,.25,.204],[s*.142,.215,.204],[s*.186,.21,-.02],[s*.186,.235,-.02],"#141b2c")}box(0,.243,.206,.05,.016,.016,"#141b2c")}
    if(has("shades2"))for(const s of [-1,1]){box(s*.075,.385,.165,.115,.075,.035,ink);m.quad([s*.075-.035,.41,.184],[s*.075+.005,.41,.184],[s*.075-.01,.365,.184],[s*.075-.042,.365,.184],"#ff9a5a")}
    if(has("goggles")){for(const s of [-1,1]){m.face(Array.from({length:8},(_,i)=>{const a=(i+.5)/8*Math.PI*2;return [s*.082+Math.sin(a)*.072,.215-Math.cos(a)*.068,.218] as XYZ}),"#c98f2e");disc(s*.082,.215,.221,.1,.095,"#bff0ff",1.05);disc(s*.076,.212,.223,.046,.056,"#241a2c");disc(s*.076+.012,.226,.225,.018,.018,"#ffffff",1.1,4)}loft([ring(.19,.378,.4,.012),ring(.24,.384,.405,.01)],"#7a4d33",false)}
    if(has("mask"))as(2,()=>{loft([ring(-.012,.2,.225,.036),ring(.05,.29,.31,.03),ring(.14,.365,.375,.016),ring(.165,.368,.38,.012)],"#ffffff",false);m.face([[-.12,.13,-.18],[.12,.13,-.18],[.05,-.03,-.26],[-.03,-.06,-.25]],"#ffffff",.9);m.face([[-.05,.15,-.18],[.03,.13,-.19],[-.02,.02,-.33]],"#ffffff",1.05)});
    else if(!has("beard")){
      const red="#7b2f33",z=.186;
      if(mood==="grin"){m.face([[-.062,.098,z],[.062,.098,z],[.04,.062,.178],[-.04,.062,.178]],red);m.quad([-.056,.098,z+.002],[.056,.098,z+.002],[.05,.084,z],[-.05,.084,z],"#ffffff",1.05)}
      else if(mood==="scowl")m.face([[-.045,.072,z-.004],[.045,.072,z-.004],[.03,.09,z],[-.03,.09,z]],red);
      else if(mood==="oh")disc(0,.08,z,.05,.05,red);
      else box(0,.084,z-.002,.085,.015,.01,red);
    }
    if(has("beard")){as(4,()=>{loft([ring(-.09,.12,.09,.12),ring(-.01,.26,.2,.1),ring(.07,.34,.29,.06),ring(.12,.365,.33,.03)]);for(const s of [-1,1])m.quad([0,.125,.215],[s*.085,.1,.2],[s*.07,.075,.206],[0,.1,.225],"#ffffff",1.12)});box(0,.082,.212,.05,.014,.01,"#7b2f33")}
    if(has("cigar")){m.rod([.045,.075,.18],[.105,.085,.32],.019,"#7a4d33",6);m.rod([.105,.085,.32],[.112,.086,.336],.02,"#ff7a2e",6,255)}
    if(has("hoops"))for(const s of [-1,1])for(let i=0;i<7;i++){const a=i/7*Math.PI*2,b=(i+1)/7*Math.PI*2;m.rod([s*.198,.085+Math.sin(a)*.045,Math.cos(a)*.045],[s*.198,.085+Math.sin(b)*.045,Math.cos(b)*.045],.008,"#ffd873",3)}
    if(has("phones")){for(const s of [-1,1])m.box(s*.2,.18,0,.06,.14,.13,"#24304a",0);loft([ring(.4,.41,.08),ring(.43,.37,.08)],"#24304a")}
    if(has("earpiece")){box(-.2,.15,.01,.02,.05,.03,cream);m.rod([-.2,.13,0],[-.15,-.04,-.08],.008,cream,3)}
    const cap=(y=.29)=>loft([ring(y,.39,.39,-.012),ring(.37,.365,.37,-.012),ring(.45,.24,.25,-.016)]);
    as(4,()=>{
      const h=o.hair;if(h==="none")return;
      if(h==="afro"){loft([ring(.08,.4,.22,-.12,.4),ring(.24,.62,.5,-.05,.44),ring(.42,.66,.6,-.03,.44),ring(.58,.52,.5,-.03,.44),ring(.66,.26,.26,-.03,.44)]);return}
      if(h==="mohawk"){loft([ring(.2,.372,.2,-.1),ring(.34,.345,.34,-.012),ring(.41,.22,.24,-.012)],"#8a8a8a");for(let i=0;i<6;i++){const a=(i-1.2)*.42,y=.24+Math.cos(a)*.2,z=-.02-Math.sin(a)*.2;m.face([[-.03,y-.06,z+.06],[.03,y-.06,z+.06],[.018,y+.12*Math.cos(a)+.03,z-.16*Math.sin(a)-.05]],"#ffffff",1.08);m.face([[-.03,y-.06,z+.06],[.018,y+.12*Math.cos(a)+.03,z-.16*Math.sin(a)-.05],[-.03,y-.08,z-.06]],"#ffffff",1);m.face([[.03,y-.06,z+.06],[.03,y-.08,z-.06],[.018,y+.12*Math.cos(a)+.03,z-.16*Math.sin(a)-.05]],"#ffffff",.88)}return}
      cap(o.hat==="cap"||o.hat==="back"?.25:.285);loft([ring(.1,.33,.12,-.13),ring(.3,.385,.2,-.1)]);
      for(const s of [-1,1])box(s*.182,.26,.03,.024,.12,.14);
      if(h==="short"&&!o.hat){box(0,.4,.13,.3,.07,.12);box(.07,.44,.1,.14,.06,.14)}
      if(h==="long"||h==="tail"){for(const s of [-1,1])box(s*.187,.16,-.02,.04,.26,.13);if(h==="long")box(0,.32,.16,.3,.05,.06)}
      if(h==="bob"){loft([ring(.03,.4,.27,-.075),ring(.3,.415,.32,-.05)]);box(0,.325,.165,.33,.09,.06)}
      if(h==="bun"){m.cylinder(0,.52,-.07,.09,.12,"#ffffff",8,.115);m.cylinder(0,.605,-.07,.115,.05,"#ffffff",8,.05)}
      if(h==="pomp"){loft([ring(.3,.36,.16,.12),ring(.43,.4,.27,.12),ring(.53,.37,.27,.1),ring(.58,.24,.18,.06)]);loft([ring(.08,.36,.14,-.13),ring(.3,.39,.2,-.09)])}
    });
    as(2,()=>{
      const h=o.hat;if(!h)return;
      if(h==="cap"||h==="back"){const s=h==="cap"?1:-1;loft([ring(.285,.412,.412,-.008),ring(.37,.395,.395,-.01),ring(.455,.27,.27,-.012)]);m.box(0,.462,-.012,.05,.02,.05,"#ffffff");
        const p=(x:number,y:number,z:number):XYZ=>[x,y,s*z];for(const y of [0,-.026])m.face([p(-.15,.31+y,.17),p(-.145,.292+y,.33),p(-.07,.284+y,.385),p(.07,.284+y,.385),p(.145,.292+y,.33),p(.15,.31+y,.17)],"#ffffff",y?.7:1.02);m.quad(p(-.07,.284,.385),p(.07,.284,.385),p(.07,.258,.385),p(-.07,.258,.385),"#ffffff",.8)}
      if(h==="visor"){m.box(0,.3,.27,.34,.024,.2,"#ffffff",0,0,true);loft([ring(.275,.405,.405,-.006),ring(.335,.4,.4,-.006)],"#ffffff",false)}
      if(h==="band"){loft([ring(.272,.4,.4,-.008),ring(.322,.396,.396,-.008)],"#ffffff",false);if(o.hair==="tail")for(const s of [-1,1])m.face([[0,.3,-.2],[s*.1,.33,-.25],[s*.09,.26,-.25]],"#ffffff")}
      if(h==="bucket")loft([ring(.25,.6,.58,0,.42),ring(.335,.42,.42,0,.4),ring(.48,.34,.34,0,.4)]);
      if(h==="captain"){loft([ring(.29,.41,.41,0),ring(.35,.41,.41,0)]);m.face([[-.16,.3,.19],[.16,.3,.19],[.11,.275,.3],[-.11,.275,.3]],ink)}
    });
    if(o.hat==="captain"){loft([ring(.35,.43,.42),ring(.45,.56,.54,.02),ring(.5,.44,.42,.02)],cream);loft([ring(.345,.418,.418),ring(.362,.418,.418)],"#ffc64a",false);disc(0,.415,.276,.1,.1,"#ffc64a",1.05,6)}
    if(o.hat==="sun"||o.hat==="straw"){const w=o.hat==="sun"?.98:.8;loft([ring(.27,w,w*.96,0,.44),ring(.32,.44,.43,0,.4)],"#f0cf8e");loft([ring(.31,.42,.415,0,.4),ring(.49,.32,.32,0,.4)],"#f3d79c");as(2,()=>loft([ring(.325,.432,.428,0,.4),ring(.38,.4,.398,0,.4)],"#ffffff",false))}
  };
  const tail=()=>as(4,()=>o.hair==="tail"?loft([ring(-.42,.03,.03,-.02,.4),ring(-.26,.13,.12,-.03,.4),ring(-.1,.16,.15,-.04,.4),ring(.02,.09,.08,-.01,.4)]):loft([ring(-.3,.24,.05,-.02),ring(-.16,.35,.1,-.015),ring(.04,.38,.15,.01)]));
  const r=.06*li,sleeve=o.top==="suit"||o.top==="coat"||o.top==="robe"||has("stripes")?2:o.top==="tee"||o.top==="aloha"||o.top==="overall"?1:0;
  const arm=()=>{
    as(sleeve===2?1:3,()=>limb([[.05,r*.7],[.025,r*1.08],[-.05,r*1.16],[-.15,r*1.02],[-.26,r*.84]]));
    if(sleeve===1)as(1,()=>limb([[.07,r*.9],[.045,r*1.32],[-.05,r*1.42],[-.165,r*1.5]]));
  };
  const fore=(s:number)=>{
    const w=o.top==="robe"?1.7:1.08;
    as(sleeve===2?1:3,()=>limb(sleeve===2?[[.04,r*.72],[.0,r*.94],[-.1,r*.98],[-.205,r*w]]:[[.04,r*.66],[0,r*.86],[-.07,r*.98],[-.225,r*.68]]));
    if(sleeve===2&&o.top!=="robe")limb([[-.2,r*.92],[-.225,r*.9]],cream);
    if(has("wrist"))as(2,()=>limb([[-.15,r*.98],[-.2,r*.94]]));if(has("pads"))box(0,.0,-.055,.1,.12,.06,"#24304a");if(has("watch")&&s>0)limb([[-.17,r*.92],[-.205,r*.9]],"#4fe3ff");
  };
  const hand=(s:number)=>{
    const k=.88+li*.16,g=has("gloves"),mitt=()=>{loft([ring(-.155*k,.058*k,.05*k,.006,.3),ring(-.125*k,.098*k,.075*k,.004,.3),ring(-.05*k,.102*k,.082*k,0,.3),ring(.008,.068*k,.062*k,0,.4)],g?(name==="mime"?"#fff7ee":"#3a4664"):"#ffffff");m.box(-s*.05*k,-.066*k,.036*k,.034*k,.07*k,.045*k,g?(name==="mime"?"#fff7ee":"#3a4664"):"#ffffff",0,0,true)};
    if(g)mitt();else as(3,mitt);
    if(has("rings"))for(const z of [-.02,.02])box(0,-.13*k,z+.004,.112*k,.024,.022,"#ffd873");
    if(s<0)return;
    const y=-.075*k;
    if(has("bowl")){m.cylinder(0,y+.05,.1,.07,.075,"#f0483e",8,.12);m.cylinder(0,y+.1,.1,.115,.03,"#ffd98a",8,.08);box(.03,y+.13,.1,.03,.03,.06,"#8ccf5a")}
    if(has("wand")){m.rod([0,y+.12,-.12],[0,y-.52,.42],.017,"#24304a",5);m.cylinder(0,y-.56,.45,.16,.035,"#f0483e",10);box(0,y+.04,-.03,.07,.05,.12,"#8fa3b0")}
    if(has("board")){m.rod([0,y-.32,.0],[0,y+.62,.0],.02,"#8a5a3c",4);m.box(0,y+.86,.0,.66,.5,.03,cream,0,0,true);for(const z of [-1,1]){m.box(0,y+.98,z*.017,.5,.07,.004,"#24304a",0,0,true);m.box(0,y+.86,z*.017,.4,.07,.004,"#f0483e",0,0,true);m.box(0,y+.74,z*.017,.46,.07,.004,"#24304a",0,0,true)}}
    if(has("spanner")){m.rod([0,y,-.06],[0,y,.24],.02,"#b9c4d2",5);box(0,y,.27,.09,.03,.06,"#d3dce6");for(const x of [-.034,.034])box(x,y,.31,.024,.03,.05,"#d3dce6")}
  };
  const phone=()=>{box(0,-.09,.045,.085,.165,.018,"#141b2c");m.quad([.036,-.165,.035],[-.036,-.165,.035],[-.036,-.018,.035],[.036,-.018,.035],"#bff4ff",1,180);disc(-.02,-.03,.056,.02,.02,"#5fb8e0",1,5)};
  const w=.305*hi,l=o.legs,bw=Math.max(w,ww*1.01);
  const pelvis=()=>{
    as(l==="skirt"||l==="robe"?2:5,()=>loft([ring(-.12,w*.86,.2),ring(-.05,w*1.02,.245),ring(.04,(w+bw)/2,.245+paunch*.5,paunch*.2),ring(.1,ww*.98,.225+paunch,paunch*.4)]));
    if(l==="shorts"||l==="trousers")loft([ring(.055,(w+bw*2)/3+.012,.25+paunch*.7,paunch*.3),ring(.095,bw+.006,.25+paunch*.9,paunch*.4)],o.top==="suit"||has("boots")?ink:"#c98f2e",false);
    if(l!=="skirt"&&l!=="robe")box(0,.075,.135+paunch*.75,.06,.05,.02,"#ffd873");
    if(has("belt"))for(const s of [-1,1])box(s*(w/2+.02),.02,-.03,.06,.11,.12,"#7a4d33");
    if(o.top==="suit"||o.top==="coat")as(1,()=>{const long=o.top==="coat"?-.2:-.12;loft([ring(long,w*1.2,.33,-.01),ring(.02,bw*1.05,.275+paunch*.8,paunch*.3),ring(.12,ww*1.03,.245+paunch,paunch*.42)],"#ffffff",false);m.quad([-.02,.1,.14+paunch],[.02,.1,.14+paunch],[.035,long,.156],[-.035,long,.156],ink)});
  };
  const skirt=()=>{if(l==="skirt")as(2,()=>loft([ring(-.3,w*1.5,.47),ring(-.12,w*1.24,.36),ring(.05,w*1.03,.262)],"#ffffff",false));else as(1,()=>loft([ring(-hip+.07,w*1.66,.56),ring(-.3,w*1.28,.4),ring(.1,ww*1.05,.262)],"#ffffff",false))};
  const upper=()=>{
    const q=.082*(li*.55+.45)*(sh>1.3?1.08:1);
    as(l==="trousers"?5:3,()=>limb([[.07,q*.8],[.02,q*1.08],[-.08,q*1.06],[-thigh*.62,q*.92],[-thigh,q*.76]]));
    if(l==="shorts")as(5,()=>limb([[.075,q*.9],[.03,q*1.2],[-.1,q*1.26],[-thigh*.68,q*1.42]]));
  };
  const calf=()=>{
    const q=.066*(li*.5+.5),tr=l==="trousers";
    as(tr?5:3,()=>limb(tr?[[.05,q*.8],[0,q*1.02],[-.12,q*1.02],[-shin-.03,q*1.12]]:[[.05,q*.76],[0,q*.96],[-.1,q*1.04,-.012],[-shin*.72,q*.76],[-shin-.02,q*.62]]));
    if(has("socks"))limb([[-shin*.42,q*1.02,-.008],[-shin*.5,q*.98,-.008],[-shin-.02,q*.8]],cream);if(has("socks"))limb([[-shin*.46,q*1.04,-.008],[-shin*.54,q*1.01,-.008]],"#ff5a3c");
    if(has("pads"))box(0,.0,q+.01,.11,.13,.045,"#24304a");if(has("boots"))limb([[-shin*.45,q*1.3],[-shin-.02,q*1.16]],o.feet);
  };
  const foot=()=>{
    const bare=!o.feet,c=o.feet??"#ffffff";
    // A shoe in profile, heel to toe, pulled out to either side.
    const side:[number,number][]=bare?[[-.07,-.12],[-.072,-.05],[-.03,.0],[.03,-.02],[.12,-.085],[.165,-.12]]:[[-.088,-.105],[-.098,-.02],[-.05,.03],[.035,.02],[.09,-.03],[.175,-.05],[.205,-.105]],wide=(z:number)=>(bare?.038:.047)+Math.max(0,z+.05)*.09;
    const make=()=>{for(const s of [-1,1])m.face((s>0?side:[...side].reverse()).map(([z,y])=>[s*wide(z),y,z] as XYZ),c,s>0?.95:.88);for(let i=0;i<side.length-1;i++){const [z,y]=side[i],[e,f]=side[i+1];m.quad([-wide(z),y,z],[wide(z),y,z],[wide(e),f,e],[-wide(e),f,e],c,i?1.06:.86)}};
    if(bare)as(3,make);else{make();m.box(0,-.111,.054,.128,.028,.318,cream,0,0,true);box(0,-.02,.085,.075,.012,.06,cream)}
  };
  const add=(joint:string,parent:number,offset:XYZ,make?:()=>void)=>{const first=count();make?.();fill(0);joints.push({name:joint,parent,offset,first,count:count()-first});return joints.length-1};
  const root=add("Root",-1,[0,0,0]),hips=add("Hips",root,[0,hip,0],pelvis),torso=add("Chest",hips,[0,.09,0],chest),face=add("Head",torso,[0,.45,.005],head);
  for(const [n,s] of [["L",-1],["R",1]] as const){
    const t=add("Thigh"+n,hips,[s*(.052+.043*hi),0,0],upper),k=add("Knee"+n,t,[0,-thigh,0],calf);add("Foot"+n,k,[0,-shin,0],foot);
    const u=add("Arm"+n,torso,[s*far,.335,0],arm),e=add("Elbow"+n,u,[0,-.26,0],()=>fore(s)),h=add("Hand"+n,e,[0,-.23,0],()=>hand(s));if(s>0&&o.hair)add("Phone",h,[0,0,0],phone);
  }
  if(has("pack"))add("Pack",torso,[0,.2,-depth/2],pack);if(has("parcel"))add("Parcel",torso,[0,.14,-depth/2],parcel);
  if(o.hair==="long"||o.hair==="tail")add("Tail",face,o.hair==="tail"?[0,.3,-.21]:[0,.1,-.14],tail);
  if(l==="skirt"||l==="robe")add("Skirt",hips,[0,0,0],skirt);
  // A bigger head is worn by the bone, so every hat still fits.
  const g=m.build(),pos=new Int16Array(g.geometry,0,g.vertices*3);for(const j of joints)if(j.name==="Head"||j.name==="Tail")for(let i=j.first*3;i<(j.first+j.count)*3;i++)pos[i]*=hd;
  const long=joints.find(j=>j.name==="Tail");if(long)long.offset=long.offset.map(v=>v*hd) as XYZ;
  const size:XYZ=[far*2+.2,hip+.54+.46*hd,.6];return {...g,name,scale:6000,joints,size,dye:Uint8Array.from(dye)};
}
const mixed=(a:number,b:number,k:number)=>a+(b-a)*Math.min(1,Math.max(0,k));
