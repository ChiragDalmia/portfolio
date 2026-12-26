import { rgb,type Paint,type RGB,type XYZ } from "../../../city/mesh";
import { clamp,mix,smooth } from "../../../city/spatial";
import { bill,button,cap,coat,grows,headset,lapels,ring,ringed,shades,type Sculpting } from "./costumes";
import { arm,body,chrome,cloth,fin,flesh,gloss,hair,hand,head,hump,leg,lock,mane,metal,neck,pelvis,rubber,shoe,sides,start,tone,wood,worn,yoke,type Face,type Parts,type Skin } from "./figures";

// The people nobody hired. From across the street they are cut from the plain pattern in city/wardrobe. Anyone who comes
// close to the camera is one of these: two different people for every kind, in the same colours, with faces.
const {sin,cos,PI,abs,min,max}=Math,W:RGB=[255,255,255],each=(f:(s:number)=>void)=>sides.forEach(f);
type Top="bare"|"tee"|"tank"|"suit"|"aloha"|"bikini"|"robe"|"shirt";
type Who={f?:1;age?:number;s:[sh:number,wa:number,belly:number,hi:number,li:number,lg:number,big:number];top:Top;legs:"shorts"|"trousers"|"skirt"|"robe";hair:string;hat?:string;wear?:string;mood?:"grin"|"scowl"|"oh";feet?:Paint;beard?:number};
const kinds:Record<string,[Who,Who]>={
  surfer:[{s:[1.08,.88,0,.95,1,1.04,1],top:"bare",legs:"shorts",hair:"long",wear:"beads",mood:"grin",beard:.35},{f:1,s:[.92,.8,0,1.02,.9,1.04,1],top:"tee",legs:"shorts",hair:"tail",wear:"beads",mood:"grin"}],
  influencer:[{f:1,s:[.86,.76,0,1.02,.85,1.08,1],top:"bikini",legs:"skirt",hair:"long",hat:"sun",wear:"shades"},{s:[1,.84,0,.93,.92,1.07,.99],top:"aloha",legs:"trousers",hair:"pomp",wear:"shades beads",feet:"#e9e4d8"}],
  kid:[{s:[.86,.94,.2,.94,.96,.84,1.24],top:"tee",legs:"shorts",hair:"short",hat:"cap",wear:"float",mood:"grin",feet:"#b5483d"},{f:1,s:[.84,.92,.15,.95,.94,.84,1.24],top:"tee",legs:"shorts",hair:"tail",hat:"band",wear:"float",mood:"grin",feet:"#d9a13c"}],
  gym:[{s:[1.4,1.04,0,1,1.4,.95,1],top:"tank",legs:"shorts",hair:"crop",hat:"band",wear:"wrist",mood:"scowl",feet:"#e4dfd4",beard:.5},{f:1,s:[1.08,.84,0,1.02,1.14,1,1],top:"bikini",legs:"trousers",hair:"tail",hat:"band",wear:"wrist",feet:"#e4dfd4"}],
  retiree:[{f:1,age:1,s:[.9,1.06,.5,1.08,.92,.9,1.03],top:"aloha",legs:"shorts",hair:"bob",hat:"visor",wear:"shades socks",feet:"#a9714a"},{age:1,s:[.95,1.08,.8,1,.92,.92,1.04],top:"aloha",legs:"shorts",hair:"fringe",wear:"socks specs tash",feet:"#a9714a"}],
  lifeguard:[{s:[1.2,.92,0,.98,1.12,1.05,.99],top:"tank",legs:"shorts",hair:"crop",hat:"cap",wear:"whistle can shades"},{f:1,s:[.96,.82,0,1.02,.95,1.05,.99],top:"tank",legs:"shorts",hair:"tail",hat:"visor",wear:"whistle can"}],
  tourist:[{s:[1,1.22,1,1.14,1.02,.92,1.03],top:"aloha",legs:"shorts",hair:"short",hat:"bucket",wear:"camera socks",mood:"oh",feet:"#a9714a",beard:.25},{f:1,s:[.92,1,.3,1.1,.95,.94,1.02],top:"tee",legs:"skirt",hair:"bob",hat:"straw",wear:"camera specs",mood:"oh",feet:"#a9714a"}],
  detector:[{age:1,s:[.93,1.02,.35,.97,.92,.96,1.01],top:"aloha",legs:"trousers",hair:"fringe",hat:"straw",wear:"phones",beard:2,feet:"#6b4731"},{f:1,age:.9,s:[.88,.98,.2,1.02,.9,.95,1.01],top:"shirt",legs:"trousers",hair:"bun",hat:"straw",wear:"phones specs",feet:"#6b4731"}],
  yogi:[{f:1,s:[.86,.78,0,1,.88,1.06,1],top:"bikini",legs:"trousers",hair:"bun",wear:"beads"},{s:[1,.84,0,.93,.95,1.05,1],top:"tank",legs:"trousers",hair:"bun",wear:"beads",beard:1.2}],
  dancer:[{f:1,s:[.88,.79,0,1.06,.92,1.06,1],top:"bikini",legs:"skirt",hair:"afro",wear:"hoops wrist",mood:"grin",feet:"#d9983a"},{s:[1.02,.85,0,.92,.98,1.06,1],top:"tank",legs:"trousers",hair:"afro",wear:"wrist beads",mood:"grin",feet:"#d9983a"}],
  suit:[{s:[1.05,.93,.05,.93,.98,1.05,.99],top:"suit",legs:"trousers",hair:"short",wear:"tie",mood:"scowl",feet:"#1f1a18"},{f:1,s:[.9,.82,0,1,.9,1.05,.99],top:"suit",legs:"trousers",hair:"bob",wear:"specs",mood:"scowl",feet:"#1f1a18"}],
  foodie:[{s:[1.04,1.26,.9,1.14,1.08,.9,1.04],top:"tee",legs:"trousers",hair:"short",hat:"bucket",mood:"oh",feet:"#e4dfd4",beard:1},{f:1,s:[.95,1.08,.35,1.14,1,.93,1.03],top:"shirt",legs:"trousers",hair:"bob",wear:"specs",mood:"grin",feet:"#e4dfd4"}],
  skater:[{s:[.95,.86,0,.93,.93,1,1.01],top:"tee",legs:"shorts",hair:"mohawk",wear:"pads socks",feet:"#2b3040"},{f:1,s:[.88,.82,0,1,.9,1,1.01],top:"tee",legs:"shorts",hair:"long",hat:"back",wear:"pads socks",feet:"#2b3040"}],
  preacher:[{age:.8,s:[.98,1,.2,1,.95,1.05,1.01],top:"robe",legs:"robe",hair:"long",mood:"oh",feet:"#6b4731",beard:2.4},{f:1,age:1,s:[.9,.96,.15,1,.9,1.02,1.01],top:"robe",legs:"robe",hair:"long",wear:"beads",mood:"oh",feet:"#6b4731"}],
  mime:[{s:[.92,.82,0,.9,.88,1.09,1],top:"shirt",legs:"trousers",hair:"short",wear:"stripes white gloves braces",mood:"oh",feet:"#1f1d22"},{f:1,s:[.86,.78,0,.97,.86,1.08,1],top:"shirt",legs:"trousers",hair:"bob",wear:"stripes white gloves braces",mood:"oh",feet:"#1f1d22"}],
  goon:[{s:[1.36,1.1,.2,1.02,1.25,.97,1],top:"suit",legs:"trousers",hair:"bald",wear:"tie shades wire",mood:"scowl",feet:"#1f1a18"},{s:[1.28,1.14,.35,1.04,1.2,.99,1],top:"suit",legs:"trousers",hair:"crop",wear:"tie wire tash",mood:"scowl",feet:"#1f1a18",beard:.4}],
  cop:[{s:[1.16,1.06,.3,1.02,1.08,.99,1],top:"tee",legs:"trousers",hair:"crop",hat:"cap",wear:"police shades",feet:"#1f1d22"},{f:1,s:[.95,.92,.05,1.04,.96,.99,1],top:"tee",legs:"trousers",hair:"bun",hat:"cap",wear:"police",feet:"#1f1d22"}],
};
// People with a name and a line to say. Each has clothes of their own, whatever kind they pass for at a distance.
const known:Record<string,Who>={
  // She drove with the roof down for years, because it never went up.
  rosa:{f:1,age:.3,s:[.92,.88,.1,1.08,.94,1,1.01],top:"shirt",legs:"trousers",hair:"afro",hat:"scarf",wear:"hoops beads",mood:"grin",feet:"#a5483a"},
  // Dressed for the mountains since the spring.
  hank:{age:1,s:[1.02,1.14,.75,1.02,.98,.96,1.03],top:"shirt",legs:"trousers",hair:"fringe",hat:"bucket",wear:"braces check specs tash",feet:"#6b4731"},
  della:{f:1,age:1,s:[.88,1.02,.35,1.06,.9,.92,1.03],top:"suit",legs:"skirt",hair:"bob",wear:"knit specs beads",mood:"grin",feet:"#6b4731"},
  lulu:{f:1,s:[.88,.8,0,1,.88,1.04,1.01],top:"tee",legs:"trousers",hair:"long",hat:"band",wear:"wrist hoops",mood:"grin",feet:"#2b2a2e"},
  nico:{s:[.98,.86,0,.92,.94,1.04,1],top:"tee",legs:"trousers",hair:"pomp",wear:"satchel",feet:"#e4dfd4",beard:.45},
  otis:{age:.6,s:[1.22,1.2,.55,1.06,1.16,.96,1.02],top:"shirt",legs:"trousers",hair:"crop",hat:"cap",wear:"bib",feet:"#5a4030",beard:1.5},
  host:{s:[1.1,.92,0,.94,1,1.05,1.01],top:"suit",legs:"trousers",hair:"pomp",wear:"tie",mood:"grin",feet:"#1f1a18"},
  captain:{age:.9,s:[1.14,1.16,.6,1.04,1.06,.98,1.02],top:"suit",legs:"trousers",hair:"short",hat:"captain",wear:"roll brass",feet:"#1f1a18",beard:1.55},
  gateman:{age:1,s:[1,1.14,.7,1.02,.96,.97,1.02],top:"shirt",legs:"trousers",hair:"fringe",hat:"cap",wear:"boiler vest tash",feet:"#3d2f26"},
  mechanic1:{age:.4,s:[1.26,1.2,.6,1.08,1.2,.97,1.01],top:"shirt",legs:"trousers",hair:"bald",wear:"boiler",mood:"scowl",feet:"#3d2f26",beard:.85},
  mechanic2:{age:.7,s:[.92,.96,.25,.96,.94,.96,1.02],top:"shirt",legs:"trousers",hair:"short",hat:"back",wear:"boiler tash",mood:"scowl",feet:"#3d2f26"},
  mechanic3:{s:[.96,.84,0,.93,.9,1.08,.99],top:"shirt",legs:"trousers",hair:"long",wear:"boiler",mood:"oh",feet:"#3d2f26"},
  sandy:{f:1,age:.25,s:[1,1,.15,1.06,1,.98,1.01],top:"tee",legs:"trousers",hair:"tail",hat:"cap",wear:"police",mood:"grin",feet:"#1f1d22"},
  // Paid by the wreck, and the only driver in town who asks for a signature.
  mover:{age:.45,s:[1.12,1.12,.4,1.02,1.08,.98,1.01],top:"shirt",legs:"trousers",hair:"short",hat:"back",wear:"vest",mood:"grin",feet:"#3d2f26",beard:.7},
  landlady:{f:1,age:.9,s:[.98,1.14,.55,1.1,1.02,.92,1.03],top:"suit",legs:"skirt",hair:"bun",wear:"knit",mood:"scowl",feet:"#6b4731"},
};
export const crowd=new Set(Object.keys(kinds)),folk=new Set(Object.keys(known));
export const street=(name:string):Sculpting|undefined=>{const [kind,n]=name.split(":"),w=n?kinds[kind]?.[+n]:known[name];return w?figure(name,w):undefined};

// No two faces alike: every one starts from a man or a woman and goes its own way.
function features(name:string,o:Who):Face{
  let h=11;for(const l of name)h=h*31+l.charCodeAt(0)|0;const r=(i:number,a:number,b:number)=>{const v=sin((h%9973+i)*12.9898)*43758.5453;return mix(a,b,v-Math.floor(v))},white=o.wear?.includes("white"),{f,age=0,mood}=o;
  const curl=mood==="grin"?.55:mood==="scowl"?-.35:mood==="oh"?.1:r(20,0,.25),tilt=mood==="scowl"?-.6:mood==="oh"?.5:0,wide=mood==="oh"?1.08:mood==="scowl"?.88:1;
  const base:Face=f?{jaw:r(1,.78,.88),wide:r(2,.95,1.01),long:r(3,.92,.97),chin:r(4,.7,.95),brow:r(5,.2,.55),cheek:r(6,1,1.45),blush:1.4,nose:[r(7,.66,.9),r(8,.78,1),r(9,.35,.8),r(10,-.3,.25)],eye:[r(11,1.18,1.3),r(12,1.02,1.14)*wide,r(13,.4,.85),.1+age*.7],lips:[r(14,1.2,1.6),r(15,.9,1),curl,"#a8524f"],brows:[r(16,.5,.75),tilt*.7,r(17,1.2,1.6)]}
    :{jaw:r(1,.96,1.14),wide:r(2,.97,1.05),long:r(3,.94,1),chin:r(4,.95,1.3),brow:r(5,.9,1.6),cheek:r(6,.7,1.3),nose:[r(7,.9,1.2),r(8,.92,1.25),r(9,.7,1.45),r(10,-.2,.8)],eye:[r(11,.98,1.1),r(12,.86,1.02)*wide,r(13,-.2,.3),.35+age*.6],lips:[r(14,.72,1.1),r(15,.96,1.08),curl],brows:[r(16,1.05,1.5),tilt,r(17,.8,1.2)]};
  if(name.startsWith("kid"))Object.assign(base,{jaw:.84,long:.9,chin:.6,brow:.1,cheek:1.5,blush:1.8,nose:[.55,.85,.3,-.3],eye:[1.42,1.12,.2,0],lips:[1.05,.86,.5],brows:[.7,.3,1.5]});
  const {beard=0}=o;return {...base,age:age*.9,skin:white?"#f1ebe1":undefined,iris:["#4a2f1c","#6b4a28","#3f5a6b","#4f6040"][Math.floor(r(18,0,4))],...beard&&beard<1.1?{beard:["#54433a",(x:number,y:number,a:number)=>a<-.2?0:grows(x,y,.026)*min(.85,.35+beard*.5)] as Face["beard"]}:{},...white?{lips:[.9,.8,.1,"#5a2026"] as Face["lips"]}:{}};
}
// Loose hair that hangs from the sides and the back. Below the ears it leaves the head alone.
function curtain(p:Parts,k:Skin,L:number,o:{j?:number;top?:number;low:number;wide?:number;g?:number;out?:number;lift?:number}){
  const {j=p.head,top=.2,low,wide=2.1,g=.013,out=.0,lift=0}=o,{c}=p;c.on(p.head,p.b.big).pen(j,mane,W,4);
  c.sheet(29,8,(u,v)=>{const w=u*2-1,a=PI+w*wide,y=mix(top,low,min(1,v*1.06))+lift*abs(w)*v,[x,f,b]=k.part(clamp(y,.075,.21)),e=v>.95?.6:1,t=g*(v===0?.1:1)*e+out*v*v+.003*sin(a*19+v*3);return [sin(a)*(x+t),y*L,(cos(a)>0?cos(a)*(f+t):cos(a)*(t-b)),tone(W,.84+.13*sin(a*23+v*5)-(v>.95?.25:0)-.16*(1-smooth((1-abs(w))*9)))]});
}
function* mop(p:Parts,k:Skin,o:Who,L:number){
  const {hair:style,hat,f}=o,{c}=p,edge=(a:number)=>(f?.9:1)+.44*smooth((abs(a)-.7)/.6)+.4*smooth((abs(a)-1.75)/.6),seam=.35,under=!!hat&&hat!=="band"&&hat!=="visor"&&hat!=="scarf";
  const shell=(lift:(a:number,t:number)=>number,comb:(a:number,t:number)=>number=a=>a*24,line=edge,dim=1)=>hair(p,k,{line,lift:(a,t)=>under?min(.0095,lift(a,t)):lift(a,t),comb,paint:(a,t)=>tone(W,dim*(.9+.1*sin(a*13+t*5))),d:4},L);
  const strand=(way:[number,number,number][],w:number,th:number,i:number)=>lock(p,k,way,w,th,tone(W,.86+.14*sin(i*5.3)),L,4),swept=(a:number,t:number)=>a*22+Math.sign(a)*t*5;
  const tail=(at:XYZ,drop:(j:number)=>void)=>{const q=c.bones[p.head].at,b=p.b.big,j=c.bone("Tail",p.head,[q[0]+at[0]*b,q[1]+at[1]*b,q[2]+at[2]*b]);drop(j)};
  if(style==="bald")return;
  if(style==="fringe"){curtain(p,k,L,{top:.185,low:.1,wide:2.0,g:.011});return}
  if(style==="crop"){yield* shell(()=>.0042,a=>a*37);return}
  if(style==="mohawk"){yield* shell(()=>.0022,a=>a*31,edge,.5);c.on(p.head,p.b.big);for(let i=0;i<9;i++){const t=-.75+i*.27,q=(n:number,lean:number):[number,number,number]=>[.004*sin(i*5+n*40),(.165+cos(t)*(.12+n))*L,-.012-sin(t)*(.112+n)-lean];c.pen(p.head,mane,tone(W,.85+.15*sin(i*4)),4).tube([[...q(-.01,0),.013,.028],[...q(.03,.004),.012,.026],[...q(.062,.014),.008,.017],[...q(.09+.012*sin(i*3),.026),.002,.005]],5,[1,0,0])}return}
  if(style==="afro"){yield* shell((a,t)=>.056+.006*sin(a*11+t*7)+.005*sin(a*5-t*13)-.03*hump(a,.5)*smooth((t-.6)/.4),(a,t)=>a*41+sin(t*29)*4,a=>edge(a)+.05);return}
  if(style==="pomp"){yield* shell((a,t)=>.008+.036*hump(t-.72,.34)*max(0,cos(a*.8)),(a,t)=>a*22-t*3);for(let i=0;i<9;i++){const a=-.7+i*.175;strand([[a,.93,.002],[a*.95,.8,.03],[a*.9,.55,.047],[a*1.1+.1,.25,.032]],.016,.007,i)}return}
  if(style==="short"){yield* shell((a,t)=>.013+.005*sin(a*7+t*9));if(!under)for(let i=0;i<13;i++){const a=-1.15+i*.19,z=sin(i*7.3)*.5;strand([[a*.4+.3,.25,.018],[a*.8+.12,.55,.031+z*.008],[a+.12,.85,.027],[a+.3,1.0+z*.1,.013+abs(z)*.012]],.0165,.0075,i)}return}
  // Everybody else has enough of it to part.
  yield* shell((a,t)=>style==="bob"||style==="long"?.013-.005*hump(a-seam,.07)*smooth((1.1-t)*3):f?.0125+.004*hump(t-.55,.3):.0085,swept);
  // A few hairs that would not stay tied.
  if(f&&(style==="tail"||style==="bun")&&!under)for(const s of [-1,1])for(let i=0;i<2;i++)strand([[s*(.5+i*.1),.86,.006],[s*(.86+i*.12),1.04,.022],[s*(1.05+i*.1),1.42,.017-i*.004],[s*(1.0+i*.14),1.78-i*.2,.021]],.0085,.005,i+s);
  if(style==="bun"){c.on(p.head,p.b.big).pen(p.head,mane,W,4).ball(0,(under?.2:.272)*L,under?-.135:-.085,.042,.036,.042,1,12,8,(x,y,z)=>{const q=1+.05*sin(Math.atan2(x,z)*7+y*8);return [x*q,y*q,z*q,tone(W,.86+.13*sin(Math.atan2(x,z)*7+y*8))]});return}
  if(style==="tail"){tail([0,(under?.185:.225)*L,-.118],j=>{c.on(j);for(let i=0;i<5;i++){const a=i*2.4,r=i?.02:0,x=sin(a)*r,z=cos(a)*r*.8-.02;c.pen(j,mane,tone(W,.86+.14*sin(i*3)),4).tube([[x*.3,.01,z*.3,.014],[x*1.1,-.05,z-.028,.021],[x*1.35,-.15,z-.034,.021],[x*1.1,-.24,z-.02,.016],[x*.7,-.32-.03*sin(i*3),z*.7-.006,.004]],8)}c.pen(j,cloth,W,2).tube([[0,.012,-.006,.021],[0,-.012,-.022,.021]],8)});return}
  // A parting, and hair that falls away from it to either side.
  if(!under)for(const s of [-1,1])for(let i=0;i<4;i++){const e=i/3,m=seam+s*.03;strand([[m,.9-e*.55,.003],[m+s*(.35+e*.25),.82-e*.3,.02],[s>0?1.25+e*.2:-.98-e*.2,1.08-e*.05,.02],[s*(1.36+e*.25),1.5,.02]],.021,.0065,i+s*2)}
  if(style==="bob"){curtain(p,k,L,{top:.215,low:.05,wide:1.98,g:.019,out:.004,lift:-.016});return}
  curtain(p,k,L,{top:.215,low:.03,wide:1.9,g:.016,lift:-.03});
  tail([0,.1*L,-.1],j=>curtain(p,k,L,{j,top:.13,low:-.15,wide:1.3,g:.02,out:.016}));
}
// Longer beards are hair, and hang from the jaw.
function whiskers(p:Parts,k:Skin,L:number,long:number){
  const {c}=p;c.on(p.head,p.b.big).pen(p.jaw,mane,W,4).sheet(19,8,(u,v)=>{const w=u*2-1,x=.074*sin(w*1.35)/sin(1.35),X=abs(x),top=X<.03?.054:mix(.054,.106,smooth((X-.03)/.036)),low=.018-.03*long*(1-(w*w))**.8+.03*w*w,y=mix(top,low,v),q=k.front(x*(y<.02?mix(1,.72,clamp((.02-y)/(.05*long))):1),max(.024,y)),g=.013*smooth(v*6+.2)*(1-smooth((X-.056)/.02))+(y<.024?.006*sin((.024-y)*30):0);return [q[0],(y+.002*sin(x*260))*1*L,q[2]+g-(v>.99?.012:0),tone(W,.82+.15*sin(x*310+v*3)-.12*(v>.9?1:0))]});
  moustache(p,k,L,1.15);
}
const moustache=(p:Parts,k:Skin,L:number,w=1)=>{p.c.on(p.head,p.b.big).pen(p.head,mane,W,4).sheet(15,5,(u,v)=>{const x=(u*2-1)*.036*w,e=v*2-1,y=.0815-.011*(abs(x)/.036)**1.6+e*.0062*(1-(x/(.037*w))**2)+.0012,q=k.front(x,y);return [x,y*L,q[2]+.0075*(1-e*e)*(1-.6*abs(u*2-1))-.001,tone(W,.86+.13*sin(x*420+v*2))]})};
// Anything round that sits on the head. Rows: height, how far out, how much of the way.
const crown=(p:Parts,k:Skin,L:number,rows:[y:number,g:number,s?:number,shade?:number][],m:number,c:RGB,d=0,weave=0)=>p.c.on(p.head,p.b.big).pen(p.head,m,c,d).sheet(30,rows.length,(u,_v,_i,n)=>{const a=u*PI*2,[y,g,s=1,q=1]=rows[n],[w,f,b]=k.part(.212);return [sin(a)*(w+g)*s,(y+(g>.05?.012*cos(a*2):0))*L,(cos(a)>0?cos(a)*(f+g):cos(a)*(g-b))*s-.004*(1-s),tone(c,q*(1+weave*.09*sin(a*40+n*2.6)))]},true);
function hats(p:Parts,k:Skin,L:number,kind:string){
  if(kind==="cap"||kind==="back"){cap(p,k,W,L,kind==="cap"?1:-1,2);return}
  if(kind==="band"){crown(p,k,L,[[.2,.008],[.202,.0165],[.228,.0175],[.231,.008]],cloth,W,2);return}
  if(kind==="visor"){crown(p,k,L,[[.196,.01],[.198,.0185],[.231,.0175],[.232,.009]],cloth,W,2);bill(p,k,W,L,1,2);return}
  if(kind==="bucket"){crown(p,k,L,[[.158,.054,1,.8],[.162,.058],[.2,.02],[.204,.0165,1,.8],[.262,.013],[.293,.004,.97],[.302,0,.86],[.305,0,0]],cloth,W,2);return}
  // Tied at the back of the neck, with the ends left loose.
  if(kind==="scarf"){crown(p,k,L,[[.205,.05],[.209,.069],[.226,.073],[.244,.07],[.249,.05]],cloth,W,2);const {c}=p,[,,b]=k.part(.2);c.pen(p.head,cloth,tone(W,.92),2).ball(0,.224*L,-b-.056,.026,.02,.018,.8,10,6);each(s=>c.tube([[s*.01,.222*L,-b-.056,.012,.005],[s*.045,.18*L,-b-.066,.021,.004],[s*.05,.12*L,-b-.05,.016,.003]],6,[0,0,1]));return}
  if(kind==="captain"){const cream=rgb("#ece6da");crown(p,k,L,[[.196,.009],[.198,.0165],[.232,.0165],[.233,.012]],cloth,rgb("#1f2533"));crown(p,k,L,[[.23,.014],[.246,.03],[.266,.044],[.276,.04,1,.94],[.284,.02,.96,.97],[.287,0,.6],[.288,0,0]],cloth,cream);crown(p,k,L,[[.198,.0175],[.199,.0195],[.206,.0195],[.207,.0175]],metal,rgb("#c9a14e"));bill(p,k,"#191d28",L);const q=k.front(0,.2),{c}=p;c.pen(p.head,metal,"#d9b25a").ball(0,.222*L,q[2]+.018,.014,.016,.006,.7,10,6);return}
  const w=kind==="sun"?.155:.1,hay=rgb(kind==="sun"?"#dcc496":"#c9ab72");crown(p,k,L,[[.196,w-.002,1,.8],[.201,w],[.207,w*.55],[.206,.02,1,.9],[.245,.0165],[.292,.007,.97],[.304,0,.84],[.309,0,0]],cloth,hay,0,1);crown(p,k,L,[[.207,.0195],[.208,.0235],[.234,.0205],[.235,.016]],cloth,W,2);
}
// Skin, toes and all. A strap makes it a sandal.
function foot(p:Parts,s:number,strap:boolean){
  const {c,l}=p,J=l.Foot[s<0?0:1];c.on(J).pen(J,flesh,W,3).sheet(11,9,(u,_v,_i,n)=>{const [z,w,h]=[[-.07,.004,.012],[-.066,.022,.045],[-.045,.031,.09],[-.01,.0305,.108],[.03,.034,.082],[.07,.041,.05],[.105,.044,.034],[.128,.042,.022],[.132,.03,.006]][n],a=(u-.5)*PI*1.1;return [sin(a)*w+s*.004*smooth(z*8),-.112+max(-.004,cos(a))*h,z,tone(W,.97-.1*(1-max(0,cos(a))))]});
  for(let i=0;i<5;i++){const x=-s*(.031-i*.0155),r=i?.0082-i*.0004:.0118,z=.128-i*.0062;c.tube([[x+s*.004,-.102,z,r],[x+s*.004,-.103,z+.016-i*.001,r*.95],[x+s*.004,-.106,z+.026-i*.001,r*.7]],5,[0,1,0])}
  c.pen(J,rubber,"#4a3a30").sheet(18,3,(u,_v,_i,n)=>{const a=u*PI*2;return [sin(a)*(.036+.009*smooth((cos(a)+.4)))+s*.004,[-.109,-.12,-.12][n],.045+cos(a)*.115*(n===2?.0:1)]},true);
  if(strap)each(q=>c.pen(J,cloth,W,2).tube([[s*.004-q*.001,-.076,.108,.005,.0025],[s*.004+q*.026,-.062,.06,.0085,.0025],[s*.004+q*.037,-.09,.015,.0085,.0025]],5,[0,1,0]));
}
const specs=(p:Parts,k:Skin,paint:Paint)=>{const {c}=p;each(s=>{const [x,y,z]=k.front(s*.034,.15,.0225);c.on(p.head,p.b.big);ring(p,p.head,rubber,paint,[x,y,z],.0255,.0023,.92,14);c.pen(p.head,rubber,paint).tube([[s*.059,y+.006,z-.002,.002],[s*.089,y+.008,z-.034,.002],[s*.094,y+.004,-.02,.002]],4)});const [,y,z]=k.front(0,.153,.0165);c.pen(p.head,rubber,paint).tube([[-.0095,y,z,.002],[0,y+.003,z+.001,.002],[.0095,y,z,.002]],4)};

function* figure(name:string,o:Who):Sculpting{
  const {f,s:shape,top,legs}=o,has=(w:string)=>!!o.wear?.split(" ").includes(w),[sh,wa,belly,hi,li,lg,big]=shape,p=start(sh,wa,belly,hi,li,lg,big,f?.65:0,!(name in known)),B=body(p),{c,l,H}=p,face=features(name,o),L=face.long!,skirt=legs==="skirt"||legs==="robe"?c.bone("Skirt",p.hips,[0,H,0]):p.hips,k=yield* head(p,face);
  yield;neck(p,face.skin,f?.8:mix(1,1.35,smooth((sh-1.05)*3)));
  yield;yield* mop(p,k,o,L);if(o.beard&&o.beard>1.1){yield;whiskers(p,k,L,o.beard-1)}if(has("tash"))moustache(p,k,L);
  yield;if(o.hat)hats(p,k,L,o.hat);if(has("shades"))shades(p,k,"#33343a","#16181d");if(has("specs"))specs(p,k,"#3a2c26");if(has("phones"))headset(p,k,"#26282e","#3a3d45",L,false);
  if(has("hoops"))each(s=>{c.on(p.head,p.b.big);c.pen(p.head,chrome,"#d9ae52").tube(Array.from({length:11},(_,i)=>{const a=i/10*PI*2;return [s*(k.part(.12)[0]+.008),.085+cos(a)*.024,-.012+sin(a)*.024,.0024] as [number,number,number,number]}),4,[1,0,0],false)});
  if(has("wire")){c.on(p.head,p.b.big);const x=-k.part(.14)[0]-.012;c.pen(p.head,rubber,"#e5dfd2").tube(Array.from({length:12},(_,i)=>[x+.004*sin(i*2),.128-i*.0125,-.02-i*.003+.004*cos(i*2),.0022] as [number,number,number,number]),4)}
  // Cloth. White means whatever colour this one happens to wear.
  yield;c.o=[0,0,0];c.k=1;const skinned=(from:number,to=.455,paint?:(a:number,y:number)=>RGB)=>{c.pen(p.chest,flesh,W,3);B.wrap({grow:0,from,to,rows:Math.round(6+(to-from)*22),cols:30,fold:0,paint})};
  const straps=(d:number,x:number,w:number)=>each(s=>{c.pen(p.chest,cloth,W,d);B.strap(s*(x+w/2),w/2+.003,.005,.3,.3,s*.01)});
  if(top==="bare")skinned(-.03,.45,(a,y)=>{const x=min(1,abs(sin(a))),fr=cos(a)>0;return tone(W,1-(fr?.1*hump(y-.262,.014)*smooth((x-.12)*8)*smooth((.85-x)*6)+.09*hump(sin(a),.05)*smooth((.33-y)*9)*smooth((y-.0)*9)+.07*(hump(y-.18,.008)+hump(y-.12,.008))*smooth((.45-x)*8):.12*hump(sin(a),.06)*smooth((.38-y)*8)))});
  if(top==="bikini"){skinned(-.02);c.pen(p.chest,cloth,W,1);B.wrap({grow:.007,from:.205,to:.315,rows:7,cols:34,fold:.0015,hem:1,flare:y=>.006*hump(y-.26,.04)});straps(1,.07,.02)}
  // Low in front and under the arms, so what is left is a pair of straps.
  if(top==="tank"){skinned(.2);c.pen(p.chest,cloth,W,1);B.wrap({grow:.009,from:-.045,to:.452,rows:19,cols:44,fold:.003,hem:1,dip:a=>max((cos(a)>0?.125:.06)*hump(sin(a),.46),.15*smooth((abs(sin(a))-.76)/.2))});if(has("can")){c.pen(p.chest,cloth,"#efe9dc");B.sew(5,5,.0135,(u,v)=>[(u-.5)*.03,.2+v*.09,.001]);B.sew(5,5,.0145,(u,v)=>[(u-.5)*.09,.23+v*.03,.001])}}
  if(top==="tee"||top==="shirt"){const lined=has("stripes"),q=lined?(y:number)=>y>-.04&&(y+.05)%.062<.026?rgb("#39415c"):W:has("check")?(y:number,a:number)=>tone(W,(((y+.1)%.066)<.027?.72:1)*(sin(a*11)>.45?.76:1)):undefined;c.pen(p.chest,cloth,W,1);B.wrap({grow:lined?.009:.016,from:-.05,to:.478,rows:q?46:18,cols:q&&!lined?67:32,fold:.0045,hem:1,dip:top==="shirt"&&!lined||has("police")?a=>cos(a)>0?.05*hump(sin(a),.42):0:undefined,flare:y=>.013*smooth((.03-y)/.07),paint:q&&((a,y)=>q(y,a))});
    if(has("police")){lapels(p,B,{c:tone(W,.94),d:1,x:y=>.004+.07*smooth((y-.41)/.05),low:.4,g:.019,wide:.05,notch:0,up:.75});each(s=>{B.sew(5,5,.02,(u,v)=>[s*(.055+u*.075),.225+v*.085,.003,v>.75?tone(W,.86):undefined]);c.pen(p.chest,cloth,W,2);B.flat();c.sheet(6,5,(u,v)=>{const q=mix(.1,.66,u),[x,y]=yoke(p,s,q,.013),e=v*2-1;return [x,y-.007*e*e-(abs(e)>.9||u<.01||u>.99?.011:0),e*.022-.004,undefined,worn(p,s<0?0:1,q)]});c.pen(p.chest,cloth,W,1)});c.pen(p.chest,cloth,W,2);B.sew(4,8,.021,(u,v)=>[(u*2-1)*(.017+.009*hump(v-.12,.25)),mix(.08,.434,v),.003]);c.pen(p.chest,chrome,"#d9b25a").brick(...B.face(.095,.335,.025),.042,.05,.01,.5)}
    else if(top==="shirt"&&!lined){const v0=(y:number)=>.004+.07*smooth((y-.41)/.05);lapels(p,B,{c:tone(W,.97),d:1,x:v0,low:.4,g:.018,wide:.052,notch:0,up:.9});if(has("boiler")){c.pen(p.chest,metal,"#a9a08c");B.sew(3,10,.018,(u,v)=>[(u-.5)*.011,mix(.0,.33,v),.003]);c.pen(p.chest,cloth,"#e4dccb");B.sew(6,4,.019,(u,v)=>[.095*sh+(u-.5)*.075,mix(.285,.32,v),.003,min(u,1-u)<.12||v<.1||v>.9?rgb("#a03a30"):undefined])}else for(const y of [.3,.22,.14,.06])button(p,B,0,y,.0185,"#e9e2d2",.0055)}
    else{c.pen(p.chest,cloth,W,2);ringed(p,W,2);if(!lined){const n=name.endsWith("0");B.sew(n?9:7,n?4:7,.021,(u,v)=>n?[(u*2-1)*.085,.235+v*.05*(1-.5*abs(u*2-1)),.0015]:[sin(u*PI*2)*.045*v,.26+cos(u*PI*2)*.045*v,.0015])}}}
  if(top==="aloha"){skinned(.24);const open=(y:number)=>-.01+.089*smooth((y-.27)/.17);coat(p,B,{c:W,d:1,grow:.02,hem:-.085,x:open,rows:17,cols:36,fold:.0055,flare:y=>.012*smooth((.05-y)/.13)});lapels(p,B,{c:tone(W,1),d:1,x:open,low:.27,g:.023,wide:.055,notch:.5,up:.8});
    // Flowers, one by one.
    yield;c.pen(p.chest,cloth,W,2);for(let i=0;i<26;i++){const e=i%2?1:-1,x=((i*.618)%1*2-1)*.135*sh,y=-.05+((i*.382+.1)%1)*.42,r=.019+.012*((i*.77)%1);if(e>0&&abs(x)<open(y)+.02)continue;c.o=[0,0,0];c.sheet(11,2,(u,v)=>{const a=u*PI*2+i,q=v*r*(.62+.38*abs(cos(a*2.5)));return [...B.face(x+sin(a)*q,y+cos(a)*q,.029+(y<.04?.012*smooth((.05-y)/.13):0)+(v?0:.001),e),undefined,y>.065?p.chest:p.hips]})}
    for(const y of [.22,.13,.04])button(p,B,0,y,.024,"#efe7d4",.006)}
  // The front of his dungarees, and a pocket for the pencil.
  if(has("bib")){c.pen(p.chest,cloth,W,5);B.sew(9,9,.024,(u,v)=>[(u*2-1)*mix(.125,.095,v)*sh,mix(-.03,.27,v),.004,tone(W,u<.06||u>.94||v>.95?.82:1)]);B.sew(5,5,.03,(u,v)=>[(u*2-1)*.05,mix(.14,.22,v),.003,tone(W,.86)]);each(s=>{B.strap(s*.085,.0165,.022,.25,.02);c.pen(p.chest,metal,"#c9a14e").brick(...B.face(s*.085,.25,.034),.026,.026,.006,.4);c.pen(p.chest,cloth,W,5)})}
  // Bright enough to be seen asleep.
  if(has("vest")){const o=(y:number)=>.05+.02*smooth((y-.2)/.2);coat(p,B,{c:rgb("#d9822b"),grow:.03,hem:-.02,x:o,top:.44,rows:16,cols:34,fold:.003,paint:(_a,y)=>abs(y-.08)<.017||abs(y-.2)<.017?rgb("#d8dcc8"):undefined})}
  if(top==="suit"){const open=(y:number)=>-.012+.082*smooth((y-.12)/.3)+.07*smooth((-.01-y)/.14),cream=rgb("#ece6da");c.pen(p.chest,cloth,cream);B.wrap({grow:.005,from:.05,to:.486,rows:13,cols:28,fold:.001});if(has("roll")){c.pen(p.chest,cloth,cream);for(const [y,r] of [[.462,.088],[.485,.083],[.505,.077]])c.sheet(25,5,(u,v)=>{const a=u*PI*2,b=v*PI*2;return [sin(a)*(r+.009*sin(b)),H+y+.012*cos(b),cos(a)*(r*.9+.009*sin(b))-.012,tone(cream,.96+.05*sin(a*30))]},true)}else if(!has("knit"))each(s=>B.sew(4,4,.019,(u,v)=>[s*(.004+u*.05),mix(.478,.43-u*.02,v),.006]));
    if(has("tie")){c.pen(p.chest,cloth,W,2);B.sew(4,9,.011,(u,v)=>[(u*2-1)*(v>.9?.017:mix(.034,.014,v)),mix(.1,.448,v),.006+.014*smooth((v-.78)*5)])}
    coat(p,B,{c:W,d:1,grow:.021,x:open,cols:38,...legs==="skirt"?{hem:-.09,rows:17,fold:.002,flare:y=>.1*smooth((.085-y)*2.98)+.014*smooth((.09-y)*20),j:(_a,y)=>y<.03?skirt:B.side(y)}:{hem:-.15,rows:19,fold:.0026,flare:y=>.012*smooth((.04-y)/.18)}});lapels(p,B,{c:tone(W,1),d:1,x:open,low:.12,g:.026,wide:.056,notch:has("knit")?0:.7});if(has("brass"))each(s=>{for(const y of [.1,.03,-.04])button(p,B,s*.045,y,.032,"#d9b25a",.0095,metal)});else for(const y of [.1,.03])button(p,B,.014,y,.03,"#2a2624",.0075);
    c.pen(p.chest,cloth,has("tie")?W:cream,has("tie")?2:0);B.sew(4,3,.027,(u,v)=>[.085*sh+u*.04,.318+v*.012,.003])}
  if(top==="robe"){c.pen(p.chest,cloth,W,1);B.wrap({grow:.02,from:-.02,to:.47,rows:18,cols:34,fold:.0075});ringed(p,W,1);c.pen(p.chest,rubber,"#8a6a40");B.wrap({grow:.026,from:.045,to:.07,rows:3,cols:30,fold:0,hem:1});each(s=>c.tube([[...B.face(.05,.05,.036),.007],[.06+s*.012,H-.07,.17,.0065],[.062+s*.02,H-.17-s*.02,.175,.008]],5));c.pen(p.chest,cloth,W,2);each(s=>B.sew(3,11,.0245,(u,v)=>[s*(.045+u*.04),mix(.0,.445,v),.002]))}
  yield;if(has("beads")){c.pen(p.chest,wood,"#7a5436");c.tube(Array.from({length:17},(_,i)=>{const t=i/16*2-1,y=.452-.137*(1-t*t);return [...B.face(t*.08,y,(abs(t)>.8?.008:.014)+(top==="tee"||top==="robe"?.012:0)),i%2?.0062:.0045] as [number,number,number,number]}),5)}
  if(has("whistle")){each(s=>c.pen(p.chest,cloth,"#e9e2d2").tube([[...B.face(s*.07,.42,.018),.0028],[...B.face(s*.04,.32,.02),.0028],[...B.face(0,.235,.024),.0028]],4));c.pen(p.chest,gloss,"#d9a13c").ball(...B.face(0,.222,.03),.013,.016,.011,.7,10,6)}
  if(has("camera")){each(s=>c.pen(p.chest,rubber,"#2a2624").tube([[...B.face(s*.075,.43,.03),.005,.0025],[...B.face(s*.075,.3,.035),.005,.0025],[...B.face(s*.055,.155,.05),.005,.0025]],4));const [x,y,z]=B.face(0,.115,.066);c.pen(p.chest,rubber,"#1f2126").brick(x,y,z,.125,.08,.05,.25);c.pen(p.chest,chrome,"#a9adb2").brick(x,y+.044,z,.05,.018,.035,.3);c.pen(p.chest,rubber,"#17181c").tube([[x,y-.003,z+.02,.032],[x,y-.003,z+.055,.03]],14,[0,1,0]);c.pen(p.chest,gloss,"#4a6f8c").ball(x,y-.003,z+.0545,.023,.023,.006,1,12,6)}
  // The rescue can on a strap, and the ring nobody in this town is too old for.
  if(has("can")){c.pen(p.chest,cloth,"#e9e2d2").tube(Array.from({length:9},(_,i)=>{const t=i/8;return [...B.face(mix(-.105,.13,t),mix(.44,.02,t),.02),.014,.003] as [number,number,number,number,number]}),4);const z=B.face(0,.2,.075,-1)[2];c.pen(p.chest,gloss,"#b8372c").ball(0,H+.2,z,.07,.25,.055,.6,14,12,(_x,y)=>[_x*(1-.25*y*y),y,undefined,abs(y)<.16?rgb("#ece6da"):undefined])}
  // Paste, brushes and one unopened letter.
  if(has("satchel")){c.pen(p.chest,cloth,"#6b5138").tube(Array.from({length:9},(_,i)=>{const t=i/8;return [...B.face(mix(-.1,.14,t),mix(.445,.0,t),.022),.015,.003] as [number,number,number,number,number]}),4);const q=B.at(PI/2,0,.05);c.pen(p.hips,cloth,"#7a5d40").brick(q[0]+.01,H-.03,.0,.075,.17,.2,.25);c.pen(p.hips,cloth,"#6b5138").brick(q[0]+.05,H+.01,.0,.012,.1,.205,.3);c.pen(p.hips,wood,"#c9a873").tube([[q[0]+.01,H+.05,.05,.007],[q[0]+.015,H+.14,.06,.006]],6)}
  if(has("float")){c.pen(p.hips,gloss,W);c.sheet(33,9,(u,v)=>{const a=u*PI*2,b=v*PI*2,r=.215+cos(b)*.058,m=Math.floor(u*12+.5)%2;return [sin(a)*r,H+.01+sin(b)*.056,cos(a)*r+.008,m?rgb("#b8372c"):rgb("#ece6da")]},true)}
  if(has("braces")){c.pen(p.chest,cloth,W,2);each(s=>B.strap(s*.084,.0125,has("stripes")?.012:.0205,.03,.03,s*.01))}
  // Below the belt.
  yield;const pants=top==="suit"&&!has("roll")||has("boiler")?1:5,open=legs==="shorts"||legs==="skirt"||legs==="robe",glove=has("gloves")?"#efe9dd":undefined;
  // Under a shirt that hangs out there is nothing to see, and nothing should show through when they bend.
  const loose=(top==="tee"||top==="aloha"||top==="shirt")&&!has("police")&&!has("boiler");
  pelvis(p,W,{d:legs==="skirt"?2:legs==="robe"?1:pants,grow:legs==="shorts"?.012:.006,to:loose||has("police")?.02:undefined,belt:loose||has("police")||legs==="skirt"||legs==="robe"?undefined:["#4a3428","#b8a26a"]});
  // Under a jacket only the front of the waistband shows. The rest stops below the turn of the waist, or it comes through when she twists.
  if(legs==="skirt"||legs==="robe"){const long=legs==="robe",low=long?-H+.09:-.3;c.o=[0,0,0];c.pen(skirt,cloth,W,long?1:2).sheet(37,long?14:8,(u,v)=>{const a=u*PI*2,y=mix(top==="suit"?.015+.07*smooth(cos(a)*2-.6):.085,low,v),q=B.at(a,clamp(y,-.12,.09),long?.02:.012),g=(long?.11:.1)*smooth(v*1.15)+(long?.012:.014)*sin(a*(long?9:11)+v*2)*v,z=v>.99?-.006:0;return [q[0]+sin(a)*(g+z),H+y,q[2]+cos(a)*(g+z)*.9,tone(W,.94+.1*sin(a*(long?9:11)+v*2)*v),y>.01?p.hips:skirt]},true)}
  for(const s of sides){yield;const i=s<0?0:1;
    if(top==="bare"||top==="tank"||top==="bikini")arm(p,s,{bare:[undefined]});
    else if(top==="tee"||top==="aloha"||top==="shirt"&&!has("stripes"))arm(p,s,{bare:[undefined],c:W,d:1,to:top==="aloha"?.175:.15,loose:1.3,fold:.0045});
    else if(top==="shirt")arm(p,s,{c:W,d:1,loose:1.04,to:.2,fold:.003,cuff:[1,rgb("#39415c"),0,.02]});
    else if(top==="robe"){arm(p,s,{bare:[undefined],c:W,d:1,loose:1.3,to:.16,fold:.006});c.on(l.Elbow[i]).pen(l.Elbow[i],cloth,W,1).tube([[0,-.05,0,.062*li],[0,-.13,0,.066],[0,-.19,-.01,.074],[0,-.188,-.01,.068]],12,[0,0,1],false)}
    else arm(p,s,{c:W,d:1,loose:1.13,to:.212,fold:.0024,cuff:[1,rgb("#ece6da"),0,.014]});
    hand(p,s,{glove,skin:undefined,ring:has("hoops")?"#d9ae52":undefined});const E=l.Elbow[i],K=l.Knee[i],r=.053*li;
    if(has("wrist"))c.on(E).pen(E,cloth,W,2).tube([[0,-.165,0,r*.74],[0,-.17,0,r*.8],[0,-.2,0,r*.77],[0,-.204,0,r*.68]],12,[0,0,1],false);if(has("police")&&s<0)c.on(E).pen(E,rubber,"#1d1c1f").tube([[0,-.195,0,r*.72],[0,-.215,0,r*.7]],12,[0,0,1],false);
    if(has("pads")){c.on(K).pen(K,rubber,"#26282e").ball(0,.004,.046,.043,.055,.026,.7,10,6);c.on(E).pen(E,rubber,"#26282e").ball(0,.004,-.036,.034,.042,.022,.7,10,6)}
    yield;if(legs==="skirt"||legs==="robe")leg(p,s,{c:W,d:legs==="robe"?1:2,bare:[undefined],short:.05,top:.08});else if(legs==="shorts")leg(p,s,{c:W,d:pants,bare:[undefined],short:f?.17:.235,top:f?.092:.1,fold:.005});
    else leg(p,s,{c:W,d:pants,...top==="bikini"||name==="yogi:1"?{top:.083,knee:.057,hem:.044,fold:.0012}:kindly(name)?{top:.087,knee:.062,hem:.095,fold:.003}:top==="suit"?{top:.088,knee:.066,hem:.063,fold:.002}:{top:loose?.085:.092,knee:.069,hem:.064,fold:.0045,stack:.8},to:p.shin+(top==="suit"?.016:.004)});
    if(has("socks")&&open)c.on(K).pen(K,cloth,"#e9e2d2").sheet(12,5,(u,_v,_i,n)=>{const a=u*PI*2,y=-p.shin+[-.05,.03,.085,.12,.122][n],w=[.04,.0385,.045,.05,.046][n]*(.55+.45*li);return [sin(a)*w,y,cos(a)*w*1.04-.006,n===3?rgb("#b5583f"):undefined]},true);
    if(!o.feet)foot(p,s,name!=="surfer:0"&&!name.startsWith("yogi"));else shoe(p,s,{kind:top==="suit"||has("white")?"dress":"trainer",c:o.feet,sole:top==="suit"||has("police")?"#17130f":"#ddd7c9"});
  }
  if(has("police")){c.o=[0,0,0];c.k=1;c.pen(p.hips,rubber,"#1d1c1f");for(const [x,z] of [[.165,0],[-.165,.02],[-.14,-.075]])c.brick(x*hi,H+.05,z,.036,.085,.06,.35)}
  return yield* fin(p,name);
}
// Only one of them dances in flares.
const kindly=(name:string)=>name.startsWith("dancer");
