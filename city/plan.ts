import { hes } from "./names.ts";
import { clamp,hash,mix,offset,random,type Point } from "./spatial.ts";
import { step } from "./rooms.ts";
import { extras,places,shows,squares,tops,type Late,type Tools } from "./places.ts";
import { mooring,paints,props,type PropKind } from "./props.ts";
import { nearestAlong,along,cellSize,coast,heights,hill,isle,north,nx,nz,sample,shore,street,junctions,track,ways,west,type Track } from "./land.ts";
import type { Stock } from "./stock.ts";
import { stock } from "./trades.ts";
import { specs } from "./ride.ts";

// What stands on top of a tower: the hut its stairs come up in, a tank or two, machines that hum. Drawn and solid from the same list, and no two roofs near each other alike.
export function rooftop({w,d,seed}:Pick<Building,"w"|"d"|"seed">):[kind:"hut"|"tank"|"fan"|"plant",x:number,z:number,w:number,d:number,h:number][]{
  const e=seed%2?1:-1,o=seed>>1&1?1:-1,big=seed%3,out:ReturnType<typeof rooftop>=[["hut",e*w*.22,o*d*.2,w*(.2+.04*big),d*.24,3+big*.5]];
  if(big<2)out.push(["tank",-e*w*.27,o*d*.24,3.4,3.4,4.6]);if(seed%5<2)out.push(["tank",-e*w*.27+e*4.4,o*d*.24,3,3,4]);if(big)out.push(["plant",-e*w*.14,-o*d*.24,w*.34,d*.16,1.9]);
  for(let i=0;i<2+seed%4;i++)out.push(["fan",e*(w*.34-i*2.7),-o*d*(big?.36:.28),1.7,1.7,1.3]);return out;
}
// Everything that stands in the city, from one seed, so nothing about the map has to be downloaded.
export type Block=Point&{w:number;d:number;yaw:number;base:number;top:number;rise:number;kind:"wall"|"deck"|"ramp"|"rail"|"pool";plain?:boolean;thin?:boolean;hang?:number;fill?:string;wave?:boolean};
export type Building=Point&{style:string;w:number;d:number;h:number;yaw:number;base:number;color:string;seed:number;name?:string;open?:number[]};
export type Prop=Point&{kind:PropKind;y:number;yaw:number;size:number;tint:string};
export type Sign=Point&{text:string;y:number;yaw:number;h:number;color:string;back?:string;glow:number;wide?:number;face?:string};
export type Glow=Point&{color:string;r:number;y:number};
export type Parked=Point&{model:string;yaw:number;color:string;id?:string;y?:number};
export type Spot=Point&{y:number;yaw:number};
export type Person=Point&{yaw:number;y?:number;kind:string;name:string;walk:number;seed:number};
// Loose pieces a set is built from. Width, height and depth mean what the kind needs them to.
export type Bit=Point&{kind:"box"|"drum"|"ball"|"gable"|"wedge"|"pane"|"mural"|"shop"|"rod"|"wire";y:number;yaw:number;w:number;h:number;d:number;color:string;glow:number;sides:number};
export type Signal=Prop&{axis:0|1};
export type Pad=Point&{w:number;d:number;yaw:number;y:number;color:string;skin:number;round?:number};
export type Plan={stock?:Stock;tracks:Track[];heights:Float32Array;zone:Uint8Array;pads:Pad[];bits:Bit[];signals:Signal[];blocks:Block[];buildings:Building[];props:Prop[];signs:Sign[];glows:Glow[];parked:Parked[];people:Person[];spots:Record<string,Spot>;ramps:Spot[];parcels:Spot[];works:{id:string;title:string;x:number;z:number;yaw:number}[]};
// Beach huts are painted, not whitewashed.
const painted=["#d9695a","#3f9a94","#e3ad4a","#5583bd","#df8798","#6da573","#8a77b4"];
const deco=["#ecd2c3","#cddcd3","#e6c3c0","#efe6cc","#d0d8e2","#dfb196","#dbe0c8","#ddd2dc"];
const stucco=["#d3aa7e","#b9735c","#dfcaa0","#93a69d","#c79a8d","#a3aebd","#cfb57c","#a88484","#a5b094","#e8dcc6"];
const glassy=["#4b6b7a","#cdbfa9","#6f8f92","#4c5f78","#c9a093"];
const homes=["#ead9bd","#cbd6cb","#dfbfae","#d5d8df","#efe9dc","#dfc999"];
const leaves=["#67833f","#748f4a","#5b7640","#7f9650","#8b9558","#6e8848"],shrubs=["#5f7c42","#6f8a4c","#84915a","#5a743f"];
// Twelve names that stand once each, and then a first and a last name that never meet twice. The third one is for sale.
const hotels=["The Conch","Starfish","The Sunset 8","The Avalon Bay","Coral Court","The Tide","Hotel Papaya","La Brisa","Casa Neón","The Lido","Saltwater","The Gull"],first=["Hotel","Casa","Villa","The"],last=["Mambo","Luna","Marlin","Heron","Verano","Coco","Osprey","Flotilla","Rumba","Mirage","Regatta","Sol","Palma","Snapper","Lima","Pelican","Manatee","Amor","Dolphin","Rosa","Tangerine"];
// What the shops in the grid sell, in the order they are built.
const trade="01513264110523515173";
export type Work={id:string;title:string};

const slab:Record<string,number>={shop:.32,deco:.4,tower:.4,mansion:.45};
// The smallest box round a road.
export const box=(t:Track)=>{let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity;for(let i=0;i<t.n;i++){a=Math.min(a,t.x[i]);b=Math.max(b,t.x[i]);c=Math.min(c,t.z[i]);d=Math.max(d,t.z[i])}return [a,b,c,d]};
const only:Record<string,boolean>={influencer:false,yogi:false,detector:true,preacher:true,mime:true,goon:true,cop:true,mechanic:true,crew:true,sailor:true};
export function plan(works:Work[]=[]):Plan{
  const sold:number[]=[];
  const rng=random(5105),pick=<V,>(l:V[],r=rng())=>l[Math.floor(r*l.length)];
  const tracks=ways.map(w=>track(w)),h=heights(tracks);
  const ground=(x:number,z:number)=>sample(h,x,z);
  const blocks:Block[]=[],buildings:Building[]=[],list:Prop[]=[],signs:Sign[]=[],glows:Glow[]=[],parked:Parked[]=[],people:Person[]=[],ramps:Spot[]=[],parcels:Spot[]=[];
  const spots:Record<string,Spot>={};
  // Everything solid, filed by the 24 m square it reaches into.
  const cells=new Map<number,{blocks:Block[];taken:{x:number;z:number;r:number}[]}>(),square=(x:number,z:number)=>Math.floor(x/24)*4096+Math.floor(z/24);
  const file=(x:number,z:number,w:number,d:number,add:(l:{blocks:Block[];taken:{x:number;z:number;r:number}[]})=>void)=>{for(let i=Math.floor((x-w-9)/24);i<=Math.floor((x+w+9)/24);i++)for(let j=Math.floor((z-d-9)/24);j<=Math.floor((z+d+9)/24);j++){const k=i*4096+j;let l=cells.get(k);if(!l)cells.set(k,l={blocks:[],taken:[]});add(l)}};
  const block=(kind:Block["kind"],x:number,z:number,w:number,d:number,yaw:number,base:number,top:number,rise=0)=>{const b:Block={kind,x,z,w,d,yaw,base,top,rise},s=Math.abs(Math.sin(yaw)),c=Math.abs(Math.cos(yaw));blocks.push(b);file(x,z,(c*w+s*d)/2,(s*w+c*d)/2,l=>l.blocks.push(b));return b};
  const spot=(id:string,x:number,z:number,yaw:number,y=ground(x,z))=>{spots[id]={x,z,yaw,y}};
  const sign=(text:string,x:number,y:number,z:number,yaw:number,size:number,color:string,glow=1,back?:string,extra:Partial<Sign>={})=>signs.push({text,x,y,z,yaw,h:size,color,glow,back,...extra});
  // Roads by nearest sample, so scenery keeps off the asphalt.
  const spans=new Map(tracks.map(t=>[t,box(t)])),far=(t:Track,x:number,z:number,w:number,d:number)=>{const b=spans.get(t)!;return x+w<b[0]||x-w>b[1]||z+d<b[2]||z-d>b[3]};
  const clear=(x:number,z:number,r:number)=>tracks.every(t=>{
    if(t.way.kind==="bridge")return Math.abs(z-t.z[0])>8+r||x<40;
    const near=t.way.width/2+r;if(far(t,x,z,near,near))return true;
    for(let k=0;k<t.n;k+=2){const dx=t.x[k]-x,dz=t.z[k]-z;if(dx*dx+dz*dz<near*near)return false}
    return true;
  });
  const within=(b:Block,x:number,z:number,m:number)=>{const s=Math.sin(b.yaw),c=Math.cos(b.yaw),dx=x-b.x,dz=z-b.z;return Math.abs(dx*c-dz*s)<b.w/2+m&&Math.abs(dx*s+dz*c)<b.d/2+m};
  const open=(x:number,z:number,r:number,low=0)=>{const l=cells.get(square(x,z));return !l||!l.blocks.some(b=>b.top>low+.5&&within(b,x,z,r))&&!l.taken.some(t=>(t.x-x)**2+(t.z-z)**2<(t.r+r)**2)};
  const hold=(x:number,z:number,r:number)=>{const t={x,z,r};file(x,z,r,r,l=>l.taken.push(t))};
  const put=(kind:PropKind,x:number,z:number,yaw=0,o:{size?:number;tint?:string;y?:number;force?:boolean;gap?:number}={})=>{
    const r=props[kind][0]+(o.gap??.25);
    if(!o.force&&(!open(x,z,r)||!clear(x,z,r+.3)||shore(x,z)<1))return false;
    list.push({kind,x,z,y:o.y??ground(x,z),yaw,size:o.size??1,tint:o.tint??tint(kind)});if(!o.force)hold(x,z,r);return true;
  };
  const tint=(kind:PropKind)=>pick(kind==="tree"?leaves:kind==="bush"||kind==="hedge"?shrubs:paints);
  const car=(model:string,x:number,z:number,yaw:number,color=pick(paints),more:Partial<Parked>={})=>{parked.push({model,x,z,yaw,color,...more});hold(x,z,2.6)};
  const raise=(style:string,x:number,z:number,w:number,d:number,height:number,yaw:number,color:string,name?:string,solid=true)=>{
    const base=Math.min(ground(x-w/2,z-d/2),ground(x+w/2,z-d/2),ground(x-w/2,z+d/2),ground(x+w/2,z+d/2),ground(x,z));
    const b:Building={style,x,z,w,d,h:height,yaw,base,color,seed:hash(buildings.length*77+5,style),name};
    const lip=style==="tower"||style==="crown"?.5:0,roof=base+height,up=(dx:number,dz:number,bw:number,bd:number,from:number,to:number)=>{const p=offset({x,z},yaw,dx,dz);block("wall",p.x,p.z,bw,bd,yaw,from,to)};
    buildings.push(b);if(solid)block("wall",x,z,w+lip,d+lip,yaw,base-3,roof+(slab[style]??0));
    // The parts that stand proud of the box: roof housings, fins, a porch.
    if(style==="tower")for(const [,px,pz,bw,bd,bh] of rooftop(b))up(px,pz,bw,bd,roof,roof+bh);if(style==="deco")up(0,d/2-.6,1.5,1.5,roof,roof+4.4+b.seed%3*2);
    if(style==="mansion")for(let i=-2;i<3;i++)up(i*5,d/2+2.6,1,1,base-1,roof);
    // Pitched roofs are solid too, so a good jump can end on one.
    if(style==="house")for(const s of [-1,1]){const p=offset({x,z},yaw,0,s*d/4),rise=2.4*d/(d+1.4);block("ramp",p.x,p.z,w,d/2,yaw+(s>0?Math.PI:0),base-3,base+height+2.3-rise/2,rise).plain=true}
    if(style==="shack"||style==="hut")for(const s of [-1,1]){const p=offset({x,z},yaw,0,s*d/4),rise=1.9*d/(d+1.6);block("ramp",p.x,p.z,w,d/2,yaw+(s>0?Math.PI:0),base-3,roof+1.8-rise/2,rise).plain=true}
    if(style==="shed")block("ramp",x,z,w,d,yaw+Math.PI,base-3,base+height+.75,1.5).plain=true;
    return b;
  };
  const kicker=(x:number,z:number,yaw:number,w:number,d:number,rise:number,base=ground(x,z))=>{const b=block("ramp",x,z,w,d,yaw,base-.6,base+rise/2,rise);if(base<0)b.wave=true;ramps.push({x,z,yaw,y:base});hold(x,z,Math.max(w,d)*.62)};

  const zone=new Uint8Array(nx*nz),pads:Pad[]=[];
  const soil=(k:number,x0:number,z0:number,x1:number,z1:number)=>{for(let j=Math.ceil((z0-north)/cellSize-.5);j<(z1-north)/cellSize-.5;j++)for(let i=Math.ceil((x0-west)/cellSize-.5);i<(x1-west)/cellSize-.5;i++)zone[j*nx+i]=k};
  soil(3,-400,-544,-101,-300);soil(1,-190,-300,34,520);soil(1,-80,-540,34,-300);soil(3,-396,108,-300,356);soil(1,-300,108,-190,356);soil(2,-190,352,-60,520);soil(2,-388,352,-190,500);soil(1,34,108,140,356);soil(7,42,-512,54,104);
  const bits:Bit[]=[],signals:Signal[]=[],reserve:number[][]=[];
  const claim=(x0:number,z0:number,x1:number,z1:number)=>{reserve.push([x0,x1,z0,z1])};
  const late:Late[]=[],dressed=new Set<Building>();
  // Boardwalk, pier and jetties.
  for(const [z0,z1] of [[-486,-262],[-238,-48]])block("deck",60,(z0+z1)/2,15,z1-z0,0,.2,street+.24);
  const pier={z:-250,w:18,y:5.3};
  // Up from the road in two easy climbs, wide at the mouth, with bumpers a car cannot get over or under.
  const bumper=(x0:number,z0:number,x1:number,z1:number,y0=pier.y,y1=y0,base=Math.min(y0,y1)-.6)=>block("rail",(x0+x1)/2,(z0+z1)/2,.6,Math.hypot(x1-x0,z1-z0),Math.atan2(x1-x0,z1-z0),base,(y0+y1)/2+2.2,y1-y0);
  block("ramp",57,pier.z,24,26,Math.PI/2,-1,(street+.04+4.1)/2,4.06-street);block("ramp",80,pier.z,24,20,Math.PI/2,-1,(4.1+pier.y)/2,pier.y-4.1);
  block("deck",95,pier.z,24,11,Math.PI/2,pier.y-.6,pier.y);block("deck",174.9,pier.z,pier.w,149.2,Math.PI/2,pier.y-.6,pier.y);
  block("deck",262,pier.z,42,36,Math.PI/2,pier.y-.6,pier.y);
  for(const s of [-1,1]){
    const e=pier.z+s*11.76,i=pier.z+s*8.7;
    bumper(39.2,pier.z+s*25,43.6,pier.z+s*12.8,street+.04,street+.04,-1);bumper(44,e,70,e,street+.04,4.1,-1);bumper(70,e,88,e,4.1,5.18,-1);bumper(87.8,e,100.6,i);
    // Open where the first ramp throws you clean over the deck.
    for(const [x0,x1] of s<0?[[100.4,105],[125,152.2],[153.2,163.5],[164.5,174.8],[175.8,244.3]]:[[100.4,105],[125,244.3]])bumper(x0,i,x1,i);
    bumper(244.3,i,244.3,pier.z+s*20.7);bumper(244.3,pier.z+s*20.7,280,pier.z+s*20.7);
  }
  // The end stays open in the middle, for whoever would rather fly.
  for(const s of [-1,1]){block("rail",164+s*11.8,pier.z-17,.24,16,0,pier.y,pier.y+1);block("rail",282.8,pier.z+s*15.6,.24,10,0,pier.y,pier.y+1)}block("rail",164,pier.z-24.8,.24,24,Math.PI/2,pier.y,pier.y+1);
  spot("pier",196,pier.z,-Math.PI/2,pier.y);spot("pierEnd",268,pier.z,-Math.PI/2,pier.y);spot("wheel",164,pier.z-17,0,pier.y);
  block("deck",164,pier.z-17,24,16,0,pier.y-.6,pier.y);
  block("deck",126.5,-272,4.6,25,Math.PI/2,-.6,.78);block("deck",141.4,-270.7,4.8,7.2,0,-.6,.78);
  block("deck",290,-232,6,20,0,-.6,.72);block("ramp",285,-243,4,14,0,-1,3,-4.55).hang=1.2;
  hold(113,-272,5);hold(121,-277,5);

  // Buildings with a place of their own, put down before anything else can take the ground.
  const tower=raise("crown",71,176,36,36,112,-Math.PI/2,"#e0b04a","Crown Tower");
  spot("roof",71,176,-Math.PI/2,tower.base+tower.h);spot("lift",83.4,176,-Math.PI/2,tower.base+tower.h);spot("tower",38,176,Math.PI/2);
  sign("CROWN",71-18.3,tower.base+92,176,-Math.PI/2,6,"#ffd873",2);sign("CROWN",71,tower.base+tower.h+7.4,176-16.9,Math.PI,6,"#ffd873",2);
  const garage={x:-262,z:402};
  raise("garage",garage.x,garage.z,26,20,8.6,Math.PI,"#e8694f","Nana Bolt's",false);
  for(const s of [-1,1])block("wall",garage.x+s*12.6,garage.z,.8,20,0,0,street+8.6);
  block("wall",garage.x,garage.z+9.7,26,.8,0,0,street+8.6);block("deck",garage.x,garage.z,26,20.6,0,street+7.4,street+9).plain=true;
  block("wall",garage.x-9,garage.z+7,5,2.4,0,0,street+2.2);block("wall",garage.x+10,garage.z+6.4,1.2,1.2,0,0,street+2.6);for(const s of [-1,1])block("wall",garage.x+s*2.1,garage.z+3.4,.34,.42,0,0,street+3.8);block("wall",garage.x+3.6,garage.z+8.8,6,.9,0,0,street+.96);spot("garage",garage.x,garage.z-1,0);spot("nana",garage.x-6.5,garage.z-12,Math.PI);hold(garage.x,garage.z-14,14);
  sign("NANA BOLT",garage.x,street+7.2,garage.z-10.4,Math.PI,2.1,"#fff0c2",1.6,"#24304a");
  const top=hill.top;
  raise("mansion",hill.x-17,hill.z+2,22,34,10,Math.PI/2,"#fff3e0","Casa Palomar");
  spot("mansion",hill.x+9,hill.z+12,Math.PI/2,top);spot("duke",hill.x-2,hill.z+4,Math.PI/2,top);
  kicker(hill.x+32,hill.z-9,Math.PI/2,13,26,8.5,top-.5);
  sign("CASA PALOMAR",hill.x-5.8,top+8.1,hill.z+2,Math.PI/2,1.9,"#24304a",0);hold(hill.x+8,hill.z,34);
  raise("shack",82,-279,12,9,4.6,-Math.PI/2,"#33a7a0","Moxie's",true);{const p=offset({x:82,z:-279},-Math.PI/2,-6.75,-.3);block("wall",p.x,p.z,.44,7.6,-Math.PI/2,street-1,street+2.5).plain=true}sign("MOXIE'S SURF",75.4,street+4.9,-279,-Math.PI/2,1.5,"#ffe08a",1.2,"#d5443c");
  // It narrows as it goes up, so that he can stand outside the lamp and lean over a rail.
  const lamp=raise("lighthouse",430,66,9,9,30,0,"#f4efe2","Lantern Light",false),tall=(w:number,from:number,to:number,kind:Block["kind"]="wall")=>block(kind,430,66,w,w,0,lamp.base+from,lamp.base+to);
  tall(9,-3,5);for(let i=1;i<5;i++)tall(7.4-i*.7,i*5,i*5+5);tall(7.4,25.1,25.6,"deck");tall(3,25.6,30);for(let i=0;i<4;i++)block("rail",430+Math.sin(i*Math.PI/2)*3.6,66+Math.cos(i*Math.PI/2)*3.6,.2,7.4,(i+1)*Math.PI/2,lamp.base+25.6,lamp.base+26.7);spot("lamp",428.1,68.7,-Math.PI/2,lamp.base+25.6);
  raise("hangar",447,-98,22,18,8,Math.PI/2,"#7a9fd6","Ferro Air");spot("hangar",464,-98,Math.PI/2);sign("FERRO AIR",458.3,ground(447,-98)+6.2,-98,Math.PI/2,2,"#fff0c2",1);
  spot("ferro",118,382,0);
  // The yacht: a low stern to board from, a stair as wide as the deck up to the safe, and another from the bow.
  const yacht={x:352,z:196};
  block("deck",yacht.x,yacht.z-26,10,8,0,-1,.7);block("deck",yacht.x,yacht.z+1,12,38,0,-1,2.7).plain=true;block("ramp",yacht.x,yacht.z+31.6,1.8,1.6,0,-1,3.2,.06).plain=true;block("ramp",yacht.x,yacht.z-20.5,10,7,0,-1,1.7,2);
  for(const [z,w,d] of [[13.5,12,15],[23.2,9.4,4.4]]){block("wall",yacht.x,yacht.z+z,w,d,0,-1,5.7);block("deck",yacht.x,yacht.z+z,w,d,0,5.5,5.8).plain=true}block("ramp",yacht.x,yacht.z+1.7,12,8.6,0,-1,4.25,3.1).plain=true;block("ramp",yacht.x,yacht.z+28.1,7,5.4,Math.PI,-1,4.5,2.6).plain=true;
  block("wall",yacht.x,yacht.z+19.9,5,2.2,0,5.8,8.2);block("wall",yacht.x,yacht.z+18.25,1.5,1.1,0,5.8,7.2);glows.push({x:yacht.x,y:7.6,z:yacht.z+16.6,color:"#ffd08a",r:8});
  for(const s of [-1,1])block("deck",yacht.x+s*6.7,yacht.z-8,1.5,20,0,-.2,.9);
  buildings.push({style:"yacht",x:yacht.x,z:yacht.z,w:12,d:58,h:9,yaw:0,base:0,color:"#fdf8ee",seed:9});
  spot("yacht",yacht.x,yacht.z-25,0,.7);spot("deck",yacht.x,yacht.z-12,0,2.7);spot("safe",yacht.x,yacht.z+16.5,0,5.8);
  // The drawbridge stands open. Take it fast.
  const rise=9.4,gap=[242,256];
  block("ramp",65,-30,17,50,Math.PI/2,-9,(street+5.4)/2+.02,4.2);
  block("ramp",150,-30,17,120,Math.PI/2,3.4,(5.4+rise)/2,rise-5.4).hang=1.2;block("ramp",(210+gap[0])/2,-30,17,gap[0]-210,Math.PI/2,rise-1.2,rise+2.8,5.6).hang=1.2;
  block("ramp",(gap[1]+288)/2,-30,17,288-gap[1],-Math.PI/2,rise-1.2,rise+2.8,5.6).hang=1.2;
  block("ramp",329,-30,17,82,-Math.PI/2,-6,(rise+3.2)/2,rise-3.2);
  for(const s of [-1,1]){
    block("rail",150,-30+s*8.3,.4,120,Math.PI/2,4,(5.4+rise)/2+.9,rise-5.4);block("rail",329,-30+s*8.3,.4,82,-Math.PI/2,0,(rise+3.2)/2+.9,rise-3.2);
    block("rail",67,-30+s*8.3,.4,46,Math.PI/2,-6,street+4.068,3.864);
  }
  ramps.push({x:226,z:-30,yaw:Math.PI/2,y:rise},{x:272,z:-30,yaw:-Math.PI/2,y:rise});spot("bridge",40,-30,Math.PI/2);
  // Marina quays and jetties.
  block("deck",62,427,8,78,0,-3,street+.1);block("deck",112,388,108,8,0,-3,street+.1);block("deck",112,466,108,8,0,-3,street+.1);
  for(const [i,x] of [86,108,130].entries()){block("deck",x,412,3.6,42,0,-.6,.75);block("ramp",x,390.6,3.4,4,0,-1,.98,-.5);if(i<2)raise("sail",x+5.4,410+i*15,3.4,11,9,0,pick(paints),undefined,true).base=0}
  for(const b of blocks.slice(-3))if(b.kind==="wall"){b.base=-1;b.top=1.4}
  // Ramps out at sea, a stunt park up north and the first jump on the beach.
  for(const [x,z,yaw] of [[196,-150,2.9],[232,36,.3],[210,-372,2.4],[300,-120,1.2],[290,96,3.6]]){block("ramp",x,z,7,13,yaw,-1.4,1.2,4).wave=true;ramps.push({x,z,yaw,y:0})}
  kicker(113,-285.5,-.1,7,11,4);hold(96,-96,7.5);
  const park={x:-296,z:-476};
  block("deck",park.x,park.z,26,16,0,0,4.6);block("ramp",park.x,park.z-19,12,22,0,0,2.4,3.5+.9);block("ramp",park.x,park.z+19,12,22,Math.PI,0,2.4,4.4);
  kicker(park.x+34,park.z-8,Math.PI/2,9,13,3.4);kicker(park.x-36,park.z+12,-Math.PI/2+.5,8,12,3.2);kicker(park.x+20,park.z+30,1.1,8,12,2.8);hold(park.x,park.z,42);spot("park",park.x,park.z+36,Math.PI);
  sign("SEND IT",park.x,street+2.3,park.z+8.1,0,2.2,"#ffe08a",1.3);
  // The car park downtown: one long ramp to the roof, and a way off it.
  const deckY=12;
  raise("parking",-146,290,60,34,deckY-street,0,"#c9b8a2","Park It");block("ramp",-156,268.6,9,61,Math.PI/2,0,(street+deckY)/2,deckY-street);block("deck",-119.8,268.6,12,9,0,deckY-1,deckY);
  kicker(-166,284,-2.1,8,10,3,deckY);hold(-146,284,36);spot("parking",-160,292,Math.PI/2,deckY);
  // Lights where the streets meet, each facing the lane it stops.
  for(const j of junctions(tracks))if(j.arms.length>2)for(const a of j.arms){
    if(a.t.way.kind==="bridge")continue;
    const q=offset(j,a.yaw,a.half+.9,a.gap+4.6),p:Signal={kind:"signal",x:q.x,z:q.z,y:ground(q.x,q.z),yaw:a.yaw,size:1,tint:"#ffffff",axis:Math.abs(Math.sin(a.yaw))>.5?1:0};
    list.push(p);signals.push(p);hold(q.x,q.z,.9);
  }
  reserve.push([43,100,133,218],[-300,-222,372,470],[-189,-101,255,309],[-346,-240,-534,-436]);
  const placed=new Set<Prop>(),tools:Tools={spot,spots,placed,tracks,ground,block,sign,hold,kicker,raise,car,tint,claim,soil,rng,pick,list,pads,bits,glows,parcels,late,dressed,open};
  places(tools);
  const boards:[number,number,number][]=[[44,112,-Math.PI/2],[-14,238.6,0],[-99.6,206,Math.PI/2],[-206,262,-Math.PI/2],[60,360,Math.PI]];
  for(const [x,z] of boards){reserve.push([x-7,x+7,z-7,z+7]);hold(x,z,5)}
  const kept=(x:number,z:number,w:number,d:number)=>reserve.some(([a,b,c,e])=>x+w/2>a&&x-w/2<b&&z+d/2>c&&z-d/2<e);

  const offRoad=(x:number,z:number,w:number,d:number)=>tracks.every(t=>{
    const edge=t.way.width/2+Math.max(t.way.walk-.5,2),near=edge**2;if(far(t,x,z,w/2+edge,d/2+edge))return true;
    for(let k=0;k<t.n;k++)if(Math.max(Math.abs(t.x[k]-x)-w/2,0)**2+Math.max(Math.abs(t.z[k]-z)-d/2,0)**2<near)return false;
    return true;
  });
  // Everything between the streets.
  function lot(style:string,x:number,z:number,w:number,d:number,yaw:number){
    if(kept(x,z,w,d)||shore(x,z)<16||!offRoad(x,z,w,d))return;
    const lo=Math.min(ground(x-w/2,z-d/2),ground(x+w/2,z+d/2),ground(x-w/2,z+d/2),ground(x+w/2,z-d/2)),hi=Math.max(ground(x-w/2,z-d/2),ground(x+w/2,z+d/2),ground(x-w/2,z+d/2),ground(x+w/2,z-d/2));
    if(hi-lo>.8)return;
    const turned=Math.abs(Math.sin(yaw))>.5,fw=turned?d:w,fd=turned?w:d,f=(k:number)=>offset({x,z},yaw,0,fd/2+k);
    if(style==="deco"){
      const n=buildings.filter(b=>b.style==="deco").length,name=hotels[n]??first[n%4]+" "+last[n%21],tall=13+Math.floor(rng()*4)*3.4,b=raise("deco",x,z,fw,fd,tall,yaw,pick(deco),name),faces=[1,2,3].filter(j=>{const p=offset({x,z},yaw+j*Math.PI/2,0,(j%2?fw:fd)/2+3);return tracks.some(t=>t.way.traffic&&nearestAlong(t,p,t.way.width/2+9).d<t.way.width/2+8)}),neon=pick(["#ff5fa8","#4fe3ff","#ffd34a","#ff9a5c"]),q=f(1.1);
      b.open=faces;sign(name.toUpperCase(),q.x,b.base+5.6,q.z,yaw,1.55,neon,2.4);glows.push({...f(5),y:3,color:neon,r:13});
    }else if(style==="shop"){
      const i=+trade[buildings.length%20],name=stock[i][1][sold[i]=(sold[i]??-1)+1],b=raise("shop",x,z,fw,fd,7.4+Math.floor(rng()*4)*3.3,yaw,pick(stucco),name),q=f(.78);
      if(rng()<.72)sign(name.toUpperCase(),q.x,b.base+4.35,q.z,yaw,1.05,pick(["#fff0c2","#ffe08a","#bff4ff"]),1.4,pick(["#24304a","#b3372f","#1f6f73","#6a3b7c"]),{wide:fw*.86});
      glows.push({...f(3),y:3,color:"#ffb35a",r:9});
    }else if(style==="tower"){
      const near=clamp(1-Math.hypot(x-20,z-190)/300),b=raise("tower",x,z,fw,fd,24+near*52+rng()*30,yaw,pick(glassy));
      glows.push({...f(4),y:3,color:pick(["#ffc987","#8fd8ff"]),r:12});void b;
    }else if(style==="house"){
      raise("house",x,z,Math.min(fw,14),Math.min(fd,11),4.2+(rng()<.35?3.2:0),yaw,pick(homes));
      const p=f(2.4);if(rng()<.7)put("bush",p.x+3.5,p.z+2);if(rng()<.5)put("flamingo",p.x-2,p.z+1.5,rng()*6,{tint:"#ff7fa5"});
    }else raise("shed",x,z,fw,fd,6+rng()*4,yaw,pick(["#7a9fd6","#c96a86","#9aa7ad","#e0a04a"]));
  }
  function fill(x0:number,z0:number,x1:number,z1:number,style:(x:number,z:number)=>string,size:number,alley=6,cx=(x0+x1)/2,cz=(z0+z1)/2,edges=[x0,z0,x1,z1]){
    const w=x1-x0,d=z1-z0,depth=style((x0+x1)/2,(z0+z1)/2)==="tower"?34:22;
    if(w<9||d<9)return;
    if(Math.min(w,d)>depth*1.55){
      const m=.5+(rng()-.5)*.12;
      if(w>d){const c=mix(x0,x1,m);fill(x0,z0,c-alley/2,z1,style,size,alley,cx,cz,edges);fill(c+alley/2,z0,x1,z1,style,size,alley,cx,cz,edges)}
      else{const c=mix(z0,z1,m);fill(x0,z0,x1,c-alley/2,style,size,alley,cx,cz,edges);fill(x0,c+alley/2,x1,z1,style,size,alley,cx,cz,edges)}
      return;
    }
    const down=d>=w,total=down?d:w;let s=0;
    while(s<total-7){
      let n=size*(.8+rng()*.5);if(total-s-n<8)n=total-s;
      const mid=s+n/2,x=down?(x0+x1)/2:x0+mid,z=down?z0+mid:(z0+z1)/2,g=rng()<.34?alley*.75:.25;
      const bw=(down?w:n-g),bd=(down?n-g:d),near=[x-edges[0],z-edges[1],edges[2]-x,edges[3]-z];
      let yaw=down?(near[0]<near[2]?-Math.PI/2:Math.PI/2):(near[1]<near[3]?Math.PI:0);
      if(Math.min(near[0],near[2])<bw/2+1&&!down&&rng()<.5)yaw=near[0]<near[2]?-Math.PI/2:Math.PI/2;
      lot(style(x,z),x,z,bw,bd,yaw);s+=n;
    }
  }
  const rows=[[-489,-431],[-408,-312],[-288,-142],[-118,-42]];
  for(const [a,b] of rows){
    fill(-79,a,13,b,x=>x>-28?"deco":"shop",a<-430?17:20);
    fill(-187,a===-489?-538:a,-101,b,()=>a<-300?"house":"shop",a<-300?17:15,a<-300?9:5);
  }
  fill(-79,-18,13,108,x=>x>-26?"deco":"shop",19);fill(-187,-18,-101,108,()=>"shop",15,5);
  for(const [a,b] of [[132,218],[242,338]]){fill(-79,a,13,b,()=>"tower",30,9);fill(-187,a,-101,b,()=>"tower",28,8);fill(43,a,100,b,()=>"tower",30,8);fill(124,a,coast((a+b)/2)-34,b,()=>"deco",26,9)}
  fill(-79,362,13,470,x=>x>-26?"deco":"shed",20,8);fill(-187,362,-101,510,()=>"shed",24,8);fill(-79,-540,8,-500,()=>"house",18,9);
  for(const [a,b] of [[-408,-312],[-538,-431]]){fill(-300,a,-212,b,()=>"house",17,10);fill(-388,a,-306,b,()=>"house",17,10)}
  for(const [a,b] of [[132,218],[242,338]]){fill(-290,a,-212,b,()=>"shop",18,7);fill(-374,a,-296,b,()=>"house",17,9)}
  fill(-370,362,-306,440,()=>"shed",22,9);

  tops(tools,buildings);

  // Containers and scrap jumps round Nana's yard.
  const tins=["#e8694f","#2fa6a0","#3a6fd0","#ffb52e","#f4efe2"];
  for(let i=0;i<16;i++){
    const x=-232-(i%8)*9.4,z=i<8?452:436,n=1+Math.floor(rng()*3);
    if(!clear(x,z,8))continue;
    for(let k=0;k<n;k++)buildings.push({style:"container",x,z,w:2.6,d:11,h:2.7,yaw:0,base:street+k*2.7,color:pick(tins),seed:i*9+k});
    block("wall",x,z,2.6,11,0,0,street+n*2.7);
  }
  kicker(-222,418,Math.PI,8,11,2.7);

  // Trees, lamps and the clutter that makes a street worth driving through.
  for(let z=-496,i=0;z<476;z+=15,i++)for(const s of [-1,1]){
    const x=28+s*12.6;
    if([-420,-300,-130,-30,120,230,350].some(c=>Math.abs(z-c)<13)||Math.abs(z+250)<28)continue;
    put(i%2?"palm":"lamp",x,z,s>0?-Math.PI/2:Math.PI/2,{size:i%2?.92+rng()*.25:1,force:true});hold(x,z,.7);
  }
  for(const t of tracks){
    if(t.way.kind==="bridge"||t.way.id==="strip"||t.way.id==="runway")continue;
    const side=t.way.width/2+(t.way.walk?1:1.8),wild=t.way.kind!=="street";
    for(let s=14,i=0;s<t.length-12;s+=wild?30:19,i++){
      const p=along(t,s),k=i%2?1:-1,q=offset(p,p.yaw,k*side,0);
      put(i%5===3&&!wild?pick(["tree","palm"] as PropKind[]):"lamp",q.x,q.z,p.yaw+(k>0?-Math.PI/2:Math.PI/2),{y:ground(q.x,q.z)});
      if(!wild&&i%2){const e=offset(p,p.yaw,k*(side+.5),6+rng()*3);put(pick(["bin","hydrant","meter","box","bench","flower","meter","cafe"] as PropKind[]),e.x,e.z,p.yaw+(k>0?-Math.PI/2:Math.PI/2))}
      // Cars wait at the kerb, ready to borrow.
      if(!wild&&i%4===2&&rng()<.75){
        const e=offset(p,p.yaw,-k*(t.way.width/2+1.35),0);
        if(open(e.x,e.z,2.8)&&tracks.every(o=>o===t||clearOf(o,e.x,e.z,6)))car(pick(["hatch","sedan","coupe","pickup","wagon","van","convertible","taxi"]),e.x,e.z,p.yaw+(k>0?Math.PI:0));
      }
    }
  }
  function clearOf(t:Track,x:number,z:number,r:number){for(let k=0;k<t.n;k++)if((t.x[k]-x)**2+(t.z[k]-z)**2<(t.way.width/2+r)**2)return false;return true}
  // The beach.
  spot("spawn",93,-352,.6);
  const lane=(x:number,z:number)=>Math.abs(x-104)<4.5&&z>-350&&z<70||Math.hypot(x-93,z+346)<11||(x>70&&x<112&&z>-350&&z<-318&&Math.abs(x-90)<6);
  for(let i=0;i<330;i++){
    const z=-478+rng()*528,edge=coast(z),x=73+rng()*(edge-73-14);
    if(Math.abs(z+250)<14||Math.abs(z+30)<14||lane(x,z)||Math.hypot(x-100,z+182)<17||z<-406&&Math.abs(x-96)<9)continue;
    const r=rng(),yaw=-Math.PI/2+(rng()-.5)*.5;
    if(r<.42){if(put("parasol",x,z,rng()*6,{gap:1.2})){for(const s of [-1,1])if(rng()<.8&&!lane(x+.3,z+s*1.25))list.push({kind:"lounger",x:x+.3,z:z+s*1.25,y:ground(x+.3,z+s*1.25),yaw:yaw+Math.PI,size:1,tint:pick(paints)})}}
    else if(r<.6)put("lounger",x,z,yaw+Math.PI);else if(r<.74)put("board",x,z,rng()*6);else if(r<.84)put("castle",x,z,rng()*6,{tint:"#f0cf8e"});
    else if(r<.9)put("cone",x,z);else put("melon",x,z,rng()*6);
  }
  for(const z of [-388,-318,-206,-120])raise("guard",74,z,3.4,3.4,4.2,Math.PI/2,pick(["#ffb52e","#ff7fa5","#33a7a0"]));
  for(let z=-480;z<-52;z+=13){
    if(Math.abs(z+250)<17)continue;
    const r=rng();
    if(r<.4)put("stall",55.2,z,Math.PI/2);else if(r<.6)put("cafe",55.6,z);else if(r<.75)put("bench",54,z,Math.PI/2);else if(r<.86)put("bin",66,z);
    put("palm",69.5,z+6,rng()*6,{size:.8+rng()*.35});
  }
  put("ball",103.2,-331.5,0,{force:true,tint:"#ffffff"});
  // One lane of planks on the sand, with a gutter and a kerb either side.
  pads.push({x:96,z:-446,w:4.2,d:24,yaw:0,y:ground(96,-446)+.05,color:"#d9a566",skin:0});for(const s of [-1,1]){pads.push({x:96+s*2.45,z:-446,w:.7,d:24,yaw:0,y:ground(96,-446)+.03,color:"#24304a",skin:0});block("wall",96+s*3,-446,.4,24,0,-1,ground(96,-446)+.34)}
  spot("bowling",96,-432,Math.PI);spot("ring",77,-182,Math.PI/2);
  // Nothing heavy stands in the red car's lane, in the ring, or between the first step and the first ramp.
  for(let i=list.length;i--;){const p=list[i];if(p.kind==="board"&&p.z>-345&&p.z<-303&&Math.abs(p.x-92.4-(p.z+358)*.22)<4||(p.x-84)**2+(p.z+182)**2<169||p.z>-342&&p.z<110&&Math.abs(p.x-88-(p.z+336)*.058)<3.4&&props[p.kind][2]>1.1&&props[p.kind][1]<3)list.splice(i,1)}
  shows(tools);
  // Market clutter, parks and the island.
  for(let i=0;i<340;i++){
    const x=-380+rng()*560,z=-540+rng()*1040;
    if(x>40||kept(x,z,2,2)||!clear(x,z,5.5))continue;
    const slope=Math.abs(ground(x+3,z)-ground(x-3,z))+Math.abs(ground(x,z+3)-ground(x,z-3)),up=ground(x,z)>4;
    if(up){const kind=slope>5?"rock":pick(["tree","bush","tree","cactus","rock"] as PropKind[]);if(put(kind,x,z,rng()*6,{size:.8+rng()*.6})&&kind==="rock"&&!clear(x,z,14))Object.assign(list[list.length-1],{kind:"bush",tint:shrubs[0]})}
    else put(pick(["tree","bush","flower","crate","palm","barrel","bin","cactus"] as PropKind[]),x,z,rng()*6,{gap:.6});
  }
  for(let i=0;i<70;i++){const a=rng()*6.283,r=.35+rng()*.52,x=isle.x+Math.sin(a)*isle.rx*r,z=isle.z+Math.cos(a)*isle.rz*r;if(Math.abs(x-478)>16&&Math.hypot(x-430,z-66)>14)put(rng()<.6?"palm":pick(["bush","rock","cactus"] as PropKind[]),x,z,rng()*6,{size:.8+rng()*.4})}
  for(let i=0;i<60;i++){const z=95+rng()*250,x=coast(z)-6-rng()*22;if(clear(x,z,4))put(pick(["palm","bench","cafe","flower","palm"] as PropKind[]),x,z,Math.PI/2)}
  // All in the bay off the marina: no pier post, ramp or moored hull stands between any two of them.
  for(const [x,z] of [[326,416],[318,284],[325,205],[300,138],[264,82],[329,52],[181,48],[242,212]])put("buoy",x,z,0,{force:true,y:0});

  // Things to ride. The first few are the opening picture.
  car("moto",96.2,-345.5,.35,"#ffb52e",{id:"first"});car("comet",88,-336,.058,"#f0332e",{id:"comet"});car("buggy",100.6,-347.4,.5,"#2fa6a0");
  car("launch",131.6,-275.6,Math.PI/2,"#ff3f7a",{y:0});car("jetski",137.6,-275.4,1.4,"#ffb52e",{y:0});car("jetski",134,-268.2,.5,"#4fe3ff",{y:0});
  car("plane",303,-226,2.5,"#f0483e",{y:0});car("launch",297,-240,.2,"#f4efe2",{y:0});
  car("gold",hill.x+13,hill.z+4,.9,"#b98a2c",{id:"gold"});car("launch",mooring.x,mooring.z,mooring.yaw,"#24304a",{id:"boat",y:0});car("tug",125.4,434,Math.PI,"#2fa6a0",{y:0});car("jetski",98,440,1.5,"#ffb52e",{y:0});
  car("plane",330,173,-Math.PI/2,"#ffb52e",{id:"wings",y:0});car("launch",341,164,0,"#f4efe2",{y:0});
  car("plane",478,-104,0,"#9a6be0",{id:"trainer-plane"});car("racer",466,-86,0,"#3a6fd0");car("bmx",62,-300,.4);car("bmx",61,-298,.6);car("bmx",-98,-60,.3);car("moto",-250,416,.5,"#24304a");car("cart",120,300,.2);
  car("bus",-300,356.5+10,Math.PI/2,"#ff8a3c");car("moto",park.x+8,park.z+34,2,"#ff7fa5");car("bmx",park.x-6,park.z+35,3);car("buggy",96,-120,.2,"#ff8a3c");car("moto",-97.4,34,.2,"#9a6be0");car("buggy",416,24,2.2,"#f4efe2");
  car("comet",-140,279,Math.PI/2,"#3a6fd0",{y:deckY});car("camper",72,-398,.62,"#33a7a0");

  // What the people who give out work have ready for him.
  for(const [id,model,x,z,yaw,color] of [["khan-car","convertible",-111,342.3,Math.PI/2,"#33a7a0"],["skeet-car","coupe",39.7,-474.6,0,"#ff7fa5"],["sprint-loan","comet",39.7,-463.5,0,"#ffc22e"],["leap-bike","moto",-190,272,Math.PI/2,"#ff7fa5"],
    ["duke-car","comet",-391,-225,0,"#24304a"],["rival-a","coupe",-391,-234.5,0,"#b3382c"],["rival-b","convertible",-391,-246,0,"#f4efe2"],["race-loan","racer",-391,-213,0,"#3a6fd0"],["nana-truck","pickup",-259,384,-2.75,"#33a7a0"]] as const){car(model,x,z,yaw,color,{id});for(let i=list.length;i--;)if(Math.hypot(list[i].x-x,list[i].z-z)<3.4)list.splice(i,1)}
  // Billboards. Five of them stand in the way downtown.
  boards.forEach(([x,z,yaw],i)=>{spot("board"+i,x,z,yaw)});
  // Projects live in the row of beach huts behind the boardwalk.
  const huts=works.map((w,i)=>{
    // The school has outgrown a hut.
    if(w.id==="wkt"){const b=raise("school",47.8,-196,16,6.6,8.6,Math.PI/2,"#f4f8f7",w.title);sign("SAFE ENOUGH",51.3,b.base+6.9,-196,Math.PI/2,1.5,"#fff7e8",1.4,"#1f6f73",{wide:14.6});spot("school",52.4,-196,Math.PI/2);return {id:w.id,title:w.title,x:52.4,z:-196,yaw:Math.PI/2}}
    const z=-478+i*12+(i>=10?46:0)+(i>=4?6:0)+(i>=14?26:0),b=raise("hut",47.6,z,6.4,5.4,3.7,Math.PI/2,painted[(i*3+1)%painted.length],w.title);
    sign(w.title.toUpperCase(),51.1,b.base+3.5,z,Math.PI/2,.62,"#24304a",0,"#fff7e8",{wide:5.2});
    return {id:w.id,title:w.title,x:51.6,z,yaw:Math.PI/2};
  });
  const gate={x:47,z:-352};sign("SUNDIAL BEACH",51,street+6.6,gate.z,Math.PI/2,2.2,"#ff7a4d",1.6);
  for(const s of [-1,1])put("mast",51,gate.z+s*8,0,{force:true});
  sign("LANTERN KEY  ▲  JUMP",42.4,street+6.5,-30,-Math.PI/2,1.4,"#fff0c2",1,"#1f6f73");for(const s of [-1,1])put("mast",42.4,-30+s*8.8,0,{force:true});

  // Lost parcels, one for every corner worth finding.
  const hide=(x:number,z:number,y=ground(x,z))=>parcels.push({x,z,y,yaw:0});
  for(const [x,z] of [[60,-484],[-33,-214],[-120,-209],[-380,-520],[-270,-544],[-236,-92],[-330,-100],[430,50],[478,-126],[500,40],[-150,52],[-300,480],[-340,300],[8,505],[-60,-520],[72,-52],[117,300],[-372,-330]])hide(x,z);
  hide(110.8,-264,street+7.6);hide(249,-30,rise+9.2);hide(276,-250,pier.y);hide(71,190,tower.base+tower.h);hide(-146,300,deckY);hide(-262,404,street+9);hide(yacht.x,yacht.z+31.4,3.2);
  hide(130,430,.75);hide(196,-140,5);hide(-170,-92,hill.top-14);hide(hill.x+120,hill.z-9,hill.top+4);hide(park.x,park.z,4.6);

  // The cast. A home, a habit and a temper each.
  const names="Ace Bea Cleo Dex Echo Fitz Gigi Hugo Iggy Juno Kiki Lars Mabel Nico Opal Pip Quinn Rosa Sunny Tito Uma Vito Wanda Xander Yara Ziggy Alma Bruno Coco Dot Enzo Fern Gus Hattie Ivo Jazz Koa Lulu Milo Nell Otis Penny Ray Sable Tash Ugo Vera Wes Yves Zora Archie Birdie Chip Della Earl Fifi Goldie Hank Inez Jojo Knox Lola Moe Nina Olive Poppy Rex Sal Tina Ulla Van Willa Zed Bess Cass Duffy Etta Flo Greer Hal Ida Jude Kip Lou Mona Ned Oona Pax Rhea Stig Thea".split(" ");
  const cast=(kind:string,x:number,z:number,walk=0,yaw=rng()*6.283,y?:number)=>{let n=people.length;if(kind in only)while(hes.has(names[n%names.length])!==only[kind])n++;people.push({kind,x,z,yaw,walk,y,name:names[n%names.length],seed:hash(people.length*31+7,kind)})};
  const beach=["surfer","influencer","kid","gym","retiree","lifeguard","tourist","detector","yogi","dancer"],town=["suit","tourist","foodie","retiree","influencer","skater","preacher","dancer","mime","gym"];
  for(const [k,x,z,w,yaw] of [["dancer",84.4,-334.4,0,1.6],["influencer",91.6,-332.6,0,-2.1],["surfer",101,-333,5,0],["kid",90,-324,4,0],["gym",76,-343,0,1.4],["retiree",104.5,-340,0,2.8],["lifeguard",78,-319,5,0],["dancer",84.2,-337.2,0,1.2],["tourist",68,-338,6,0],["yogi",108,-326,0,3]] as [string,number,number,number,number][])cast(k,x,z,w,yaw);
  for(let i=0;i<26;i++){const z=-440+rng()*400,x=76+rng()*(coast(z)-90);if(Math.abs(z+250)>14&&!lane(x,z))cast(beach[i%beach.length],x,z,i%3?7:0)}
  for(let i=0;i<16;i++){const z=-470+i*27;if(Math.abs(z+250)>18)cast(town[i%town.length],61+rng()*4,z,9)}
  for(let i=0;i<15;i++){const k=i%2?1:-1;cast(town[(i*3+1)%town.length],106+i*9.4,pier.z+k*(5.9+rng()*1.4),i%3?10:0,i%3?Math.PI/2:k>0?0:Math.PI,pier.y)}
  for(const t of tracks)if(t.way.walk)for(let s=22;s<t.length-15;s+=t.way.id==="strip"?46:62){
    const p=along(t,s),k=rng()<.5?-1:1,q=offset(p,p.yaw,k*(t.way.width/2+t.way.walk-1.1),0);
    if(open(q.x,q.z,.5)&&clear(q.x,q.z,.6))cast(pick(q.z>90?["suit","suit","tourist","foodie","preacher","mime"]:town),q.x,q.z,10,p.yaw);
  }
  extras(tools);
  const settle=()=>{for(const [k,x,z,w,yaw,y] of late.splice(0))cast(k,x,z,w,yaw,y)};settle();
  for(const [k,x,z] of [["gym",460,-40],["tourist",434,44],["surfer",400,-60],["suit",hill.x+4,hill.z-20],["foodie",80,392],["tourist",104,390],["skater",park.x+14,park.z+33],["skater",park.x-10,park.z+33],["skater",park.x+26,park.z+22]] as [string,number,number][])cast(k,x,z,4);
  squares(tools,buildings);settle();
  // Every hotel has an entrance tower, and planters that ease a slide along the wall past it.
  for(const b of buildings)if(b.style==="deco"){
    const p=offset(b,b.yaw,0,b.d/2+.35);block("wall",p.x,p.z,2.4,.9,b.yaw,b.base-3,b.base+b.h+2.8);
    for(const s of [-1,1]){const e=planter(b,s),q=offset(b,b.yaw,e.x,e.z);block("wall",q.x,q.z,e.w,.5,b.yaw+e.turn,b.base-3,b.base+1.5)}
  }
  // Whatever nothing holds up settles on the ground, and whatever ended up inside something solid goes.
  for(let i=list.length;i--;){
    const p=list[i];if(placed.has(p)||p.kind==="buoy")continue;let held=false,lost=false;
    for(const b of cells.get(square(p.x,p.z))?.blocks??[]){
      if(!within(b,p.x,p.z,0)||b.kind==="rail")continue;const top=b.top+b.rise*((p.x-b.x)*Math.sin(b.yaw)+(p.z-b.z)*Math.cos(b.yaw))/b.d-p.y;
      if(b.kind==="pool"||Math.abs(top)<.4)held=true;else if(top>0&&b.base<p.y+.3&&within(b,p.x,p.z,-.2))lost=true;
    }
    const y=ground(p.x,p.z);if(lost)list.splice(i,1);else if(!held&&Math.abs(y-p.y)>(p.kind==="fence"?.5:.12))p.y=y;
  }
  for(const b of [...blocks])if(b.hang&&b.d>70)for(const t of [-.3,.1,.42])block("wall",b.x+Math.sin(b.yaw)*t*b.d,b.z+Math.cos(b.yaw)*t*b.d,15,2,b.yaw,-8,b.top+t*b.rise-1.2);
  // What a deck over the water stands on. Nothing on the water goes through it.
  for(const b of [...blocks])if(b.kind==="deck"&&b.base>1&&!b.plain)for(let i=0,n=Math.floor(b.d/9);i<=n;i++)for(const e of [-1,1]){const u=e*(b.w/2-.4),v=-b.d/2+.5+i*(b.d-1)/Math.max(1,n),x=b.x+Math.cos(b.yaw)*u+Math.sin(b.yaw)*v,z=b.z-Math.sin(b.yaw)*u+Math.cos(b.yaw)*v;if(ground(x,z)<b.base-1)block("wall",x,z,.56,.56,b.yaw,-6,b.base-.1)}
  // Anything chunky drawn on top of a block is as solid as the block.
  for(const b of bits){
    const round=b.kind==="drum"||b.kind==="ball",w=round?b.w*1.7:b.w,d=round?b.w*1.7:b.d,high=b.y+b.h;
    if(b.kind==="rod"||b.kind==="pane"||b.kind==="mural"||b.h<.7||Math.min(w,d)<.55||w*d>60)continue;
    const on=(cells.get(square(b.x,b.z))?.blocks??[]).filter(o=>o.kind==="wall"&&within(o,b.x,b.z,0));
    if(on.some(o=>!o.rise&&Math.abs(o.top-b.y)<.5)&&!on.some(o=>o.top>high-.4&&o.base<b.y+.5))block("wall",b.x,b.z,w,d,b.yaw,b.y-.2,high);
  }
  for(let i=blocks.length;i--;){const b=blocks[i];if(b.kind==="wall"&&b.w<.1)blocks.splice(i,1)}
  // Nothing stands on a doorstep.
  for(const b of buildings)if(b.name){const p=step(b);for(let i=list.length;i--;)if(Math.hypot(list[i].x-p.x,list[i].z-p.z)<1.7&&!placed.has(list[i]))list.splice(i,1)}
  // The feet of the two arches over the strip. The picture draws them, and nobody walks through them.
  for(const [x,z] of [[28,-478],[28,290],[-405,-200]])for(const s of [-1,1])blocks.push({kind:"wall",x:x+s*11.4,z,w:.8,d:.8,yaw:0,base:ground(x+s*11.4,z)-.2,top:11.2,rise:0});
  blocks.push(...footings(blocks,ground));
  // Roads too narrow or too high for a lamp post have a lantern on a short post at the edge.
  for(const t of tracks)if(t.way.kind==="bridge"||t.way.kind==="hill"||t.way.kind==="track")for(let s=18,i=0;s<t.length-14;s+=17,i++){
    const p=along(t,s),q=offset(p,p.yaw,(i%2?1:-1)*(t.way.width/2-(t.way.kind==="bridge"?.05:-.7)),0),y=t.way.kind==="bridge"?p.y:ground(q.x,q.z);if(t.way.id==="pier"&&p.x>90)continue;
    list.push({kind:"lantern",...q,y,yaw:0,size:1,tint:""});glows.push({...q,y:y+1.3,color:"#ffd9a0",r:7});
  }
  // A post stops whoever runs into it, however thin it is drawn. A jet of water does not.
  for(const b of bits){
    const rod=b.kind==="rod",r=rod?b.sides:b.kind==="drum"?b.w:Math.max(b.w,b.d)/2;if(!rod&&b.kind!=="box"&&b.kind!=="drum"||b.h<.7||b.color==="#d8f4ff"||r>.32||r<.045||rod&&Math.hypot(b.w,b.d)>.25)continue;
    const near=cells.get(square(b.x,b.z))?.blocks??[],foot=near.reduce((y,o)=>o.top<=b.y+.3&&o.top>y&&within(o,b.x,b.z,.1)?o.top:y,ground(b.x,b.z));
    if(foot>.3&&b.y-foot<.4&&!tracks.some(t=>nearestAlong(t,b,t.way.width/2+1).d<t.way.width/2+1)&&!near.some(o=>o.kind!=="ramp"&&o.top>b.y+.6&&o.base<b.y+.5&&within(o,b.x,b.z,.1)))block("wall",b.x,b.z,Math.max(.2,r*2),Math.max(.2,r*2),b.yaw,b.y-.4,b.y+b.h).thin=true;
  }
  // Nothing grows through a parked car.
  for(const c of parked)for(let i=list.length;i--;){
    const p=list[i],dx=p.x-c.x,dz=p.z-c.z;if(p.kind==="lamp"||p.kind==="signal"||dx*dx+dz*dz>64||Math.abs(p.y-ground(c.x,c.z))>2)continue;
    const s=specs[c.model],sin=Math.sin(c.yaw),cos=Math.cos(c.yaw),u=clamp(dx*sin+dz*cos,-s.spots[s.spots.length-1],s.spots[s.spots.length-1]);if(Math.hypot(dx-sin*u,dz-cos*u)<s.r+props[p.kind][0]+.1)list.splice(i,1);
  }
  // Two under the pier, where the ramps leave no room for a post.
  for(const s of [-1,1])glows.push({x:28,y:4.2,z:-250+s*13,color:"#ffd9a0",r:12});
  return {tracks,heights:h,zone,pads,bits,signals,blocks,buildings,props:list,signs,glows,parked,people,spots,ramps,parcels,works:huts};
}
// Where the planter on one side of a hotel's entrance tower stands, from the middle of the hotel.
export function planter(b:Building,side:number){
  const from=1.2,to=Math.min(3,b.w/2-.1),w=Math.hypot(to-from,.8),turn=Math.atan2(.8,to-from);
  return {x:side*((from+to)/2-Math.sin(turn)*.25),z:b.d/2+.4-Math.cos(turn)*.25,w,turn:side*turn};
}
// Nobody fits under the low end of a deck, so a wall closes it off until there is headroom for a camera too.
export function footings(blocks:Block[],ground:(x:number,z:number)=>number){
  const out:Block[]=[];
  for(const b of blocks){
    if(b.kind!=="deck"&&b.kind!=="ramp"||b.base<-.9)continue;
    const n=Math.ceil(b.d),s=Math.sin(b.yaw),c=Math.cos(b.yaw),under=(t:number)=>b.hang?b.top+b.rise*t-b.hang:b.base;let from=-1,last=-1;
    const close=()=>{if(from<0)return;const a=from/n-.5,e=(last+1)/n-.5,m=(a+e)/2*b.d,x=b.x+s*m,z=b.z+c*m,rise=under(e)-under(a),low=Math.min(...[-1,1].flatMap(p=>[a,e].map(q=>ground(b.x+s*q*b.d+c*p*b.w/2,b.z+c*q*b.d-s*p*b.w/2))));out.push({kind:"wall",x,z,w:b.w-.3,d:(e-a)*b.d-.1,yaw:b.yaw,base:Math.min(low,ground(x,z))-3,top:under((a+e)/2),rise,fill:b.w===17?"#e9a25c":"#b98a63"});from=-1};
    for(let i=0;i<n;i++){
      const t=(i+.5)/n-.5;let low=Infinity,high=-Infinity;for(const k of [-.5,-.25,0,.25,.5]){const y=ground(b.x+s*t*b.d+c*k*b.w,b.z+c*t*b.d-s*k*b.w);low=Math.min(low,y);high=Math.max(high,y)}
      const room=under(t)-Math.max(high,-1);if(under(t)-low>.3&&room<3.6&&!(high<-.8&&room<1.8)){if(from<0)from=i;last=i}else if(i-last>3)close();
    }
    close();
  }
  return out;
}
