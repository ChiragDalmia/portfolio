import { along,hill,type Track } from "./land.ts";
import { props,type Bit,type Block,type Building,type Glow,type Pad,type Parked,type Prop,type PropKind,type Sign,type Spot } from "./plan.ts";
import { offset,type Rng } from "./spatial.ts";

export type Late=[string,number,number,number,number,number?];
export type Tools={
  tracks:Track[];ground:(x:number,z:number)=>number;block:(kind:Block["kind"],x:number,z:number,w:number,d:number,yaw:number,base:number,top:number,rise?:number)=>Block;
  sign:(text:string,x:number,y:number,z:number,yaw:number,size:number,color:string,glow?:number,back?:string,extra?:Partial<Sign>)=>void;hold:(x:number,z:number,r:number)=>void;
  kicker:(x:number,z:number,yaw:number,w:number,d:number,rise:number,base?:number)=>void;raise:(style:string,x:number,z:number,w:number,d:number,h:number,yaw:number,color:string,name?:string,solid?:boolean)=>Building;
  car:(model:string,x:number,z:number,yaw:number,color?:string,more?:Partial<Parked>)=>void;tint:(kind:PropKind)=>string;claim:(x0:number,z0:number,x1:number,z1:number)=>void;soil:(k:number,x0:number,z0:number,x1:number,z1:number)=>void;
  rng:Rng;pick:<V>(l:V[],r?:number)=>V;list:Prop[];pads:Pad[];bits:Bit[];glows:Glow[];parcels:Spot[];late:Late[];
};
function kit(k:Tools){
  // A corner of the map with its own axes: right, up and forward.
  const site=(ox:number,oz:number,yaw=0,level=k.ground(ox,oz))=>{
    const {block,hold,kicker,list,pads,bits,glows,parcels,late,tint}=k,o={x:ox,z:oz},at=(dx:number,dz:number)=>offset(o,yaw,dx,dz);
    const bit=(kind:Bit["kind"],dx:number,y:number,dz:number,w:number,h:number,d:number,color:string,e:{turn?:number;glow?:number;sides?:number}={})=>{bits.push({kind,...at(dx,dz),y:level+y,yaw:yaw+(e.turn??0),w,h,d,color,glow:e.glow??0,sides:e.sides??0})};
    const s={
      at,bit,yaw,level,
      pad:(dx:number,dz:number,w:number,d:number,color:string,skin=2,lift=1,turn=0,round=0)=>{pads.push({...at(dx,dz),w,d,yaw:yaw+turn,y:level+lift*.02,color,skin,round})},
      box:(dx:number,y:number,dz:number,w:number,h:number,d:number,color:string,e:{turn?:number;glow?:number;soft?:boolean}={})=>{bit("box",dx,y,dz,w,h,d,color,e);if(!e.soft){const p=at(dx,dz);block("wall",p.x,p.z,w,d,yaw+(e.turn??0),level+y-(y<.1?2:0),level+y+h)}},
      drum:(dx:number,y:number,dz:number,r:number,h:number,color:string,e:{top?:number;glow?:number;sides?:number;soft?:boolean}={})=>{bit("drum",dx,y,dz,r,h,e.top??r,color,{glow:e.glow,sides:e.sides??12});if(!e.soft){const p=at(dx,dz);for(const t of r>1.4?[0,Math.PI/4]:[0])block("wall",p.x,p.z,r*1.72,r*1.72,yaw+t,level+y-(y<.1?2:0),level+y+h)}},
      rod:(a:number[],b:number[],r:number,color:string,glow=0)=>{const p=at(a[0],a[2]),e=at(b[0],b[2]);bits.push({kind:"rod",...p,y:level+a[1],yaw:0,w:e.x-p.x,h:b[1]-a[1],d:e.z-p.z,color,glow,sides:r})},
      wire:(a:number[],b:number[],color="#fff1ce")=>{const p=at(a[0],a[2]),e=at(b[0],b[2]);bits.push({kind:"wire",...p,y:level+a[1],yaw:0,w:e.x-p.x,h:b[1]-a[1],d:e.z-p.z,color,glow:0,sides:0})},
      ramp:(dx:number,dz:number,turn:number,w:number,d:number,rise:number,y=0)=>{const p=at(dx,dz);kicker(p.x,p.z,yaw+turn,w,d,rise,level+y)},
      deck:(dx:number,dz:number,w:number,d:number,top:number,base=top-.5,turn=0)=>{const p=at(dx,dz);block("deck",p.x,p.z,w,d,yaw+turn,level+base,level+top)},
      rail:(dx:number,dz:number,d:number,turn=0,y=0)=>{const p=at(dx,dz);block("rail",p.x,p.z,.2,d,yaw+turn,level+y,level+y+1)},
      pool:(dx:number,dz:number,w:number,d:number,round=0,lift=2)=>{const p=at(dx,dz);s.pad(dx,dz,w+1.6,d+1.6,"#fff4e0",6,lift-1,0,round);s.pad(dx,dz,w,d,"#5cc9d6",8,lift,0,round);block("pool",p.x,p.z,w*(round?.8:1),d*(round?.8:1),yaw,level-.55,level)},
      put:(kind:PropKind,dx:number,dz:number,turn=0,e:{size?:number;tint?:string;y?:number}={})=>{const p=at(dx,dz);list.push({kind,...p,y:level+(e.y??0),yaw:yaw+turn,size:e.size??1,tint:e.tint??tint(kind)});hold(p.x,p.z,props[kind][0]+.3)},
      sign:(text:string,dx:number,y:number,dz:number,turn:number,size:number,color:string,glow=1,back?:string,extra:Partial<Sign>={})=>{const p=at(dx,dz);k.sign(text,p.x,level+y,p.z,yaw+turn,size,color,glow,back,extra)},
      glow:(dx:number,y:number,dz:number,color:string,r:number)=>{glows.push({...at(dx,dz),y:level+y,color,r})},
      raise:(style:string,dx:number,dz:number,w:number,d:number,h:number,turn:number,color:string,name?:string)=>{const p=at(dx,dz);return k.raise(style,p.x,p.z,w,d,h,yaw+turn,color,name)},
      car:(model:string,dx:number,dz:number,turn:number,color?:string,more:Partial<Parked>={})=>{const p=at(dx,dz);k.car(model,p.x,p.z,yaw+turn,color,more)},
      cast:(kind:string,dx:number,dz:number,walk=0,turn=0,y?:number)=>{const p=at(dx,dz);late.push([kind,p.x,p.z,walk,yaw+turn,y===undefined?undefined:level+y])},
      hide:(dx:number,dz:number,y=0)=>{const p=at(dx,dz);parcels.push({...p,y:level+y,yaw:0})},
    };
    return s;
  };
  return site;
}
type Kit=ReturnType<typeof kit>;
export type Site=ReturnType<Kit>;

export function places(k:Tools){
  const site=kit(k);
  opening(site);pier(site);climb(k,site);
}
const party=["#ff6f61","#2fa6a0","#ffb52e","#ff9ec0","#fff1ce"];
// The first thing anyone sees: a morning's worth of clutter in the sand and a boat with the key in it.
function opening(site:Kit){
  const s=site(93,-352),dent="#d9b274",way=(a:number[],b:number[],c:number[],t:number)=>[(1-t)**2*a[0]+2*t*(1-t)*b[0]+t*t*c[0],(1-t)**2*a[1]+2*t*(1-t)*b[1]+t*t*c[1]];
  for(let i=0;i<44;i++){const p=way([3.4,-7],[1.7,-.5],[3,5.6],i/44),q=way([3.4,-7],[1.7,-.5],[3,5.6],(i+1)/44),turn=Math.atan2(q[0]-p[0],q[1]-p[1]);for(const e of [-1,1])s.pad(p[0]+e*.09,p[1],.1,.2,dent,6,1,turn+e*.5)}
  const steps=(a:number[],b:number[],c:number[],n:number)=>{for(let i=0;i<n;i++){const p=way(a,b,c,i/n),q=way(a,b,c,(i+1)/n),turn=Math.atan2(q[0]-p[0],q[1]-p[1]),e=i%2?.15:-.15;s.pad(p[0]+Math.cos(turn)*e,p[1]-Math.sin(turn)*e,.17,.36,dent,6,1,turn,7)}};
  steps([9.4,-7],[5.6,-2],[7.6,3.4],16);steps([2.4,7.4],[-.6,8.6],[-3.6,8.2],11);steps([-7.6,-4],[-5.4,1],[-8.4,7],16);
  for(const [x,z,turn,a,b] of [[7.2,3.6,.5,"#ff6f61","#fff7e8"],[9,5.4,.2,"#2fa6a0","#ffd873"]] as const){s.pad(x,z,1.15,2.3,a,6,1,turn);for(let i=0;i<3;i++){const f=(i-1)*.72;s.pad(x+Math.sin(turn)*f,z+Math.cos(turn)*f,1.15,.3,b,6,2,turn)}}
  s.box(9.2,0,8.4,.9,.5,.56,"#3a6fd0",{turn:.4,soft:true});s.box(9.2,.5,8.4,.94,.12,.6,"#fff7e8",{turn:.4,soft:true});
  for(let i=0;i<11;i++)s.box(10.3,i*.23,9,.64*Math.sqrt(Math.max(.05,1-((i-3.6)/6.9)**2)),.232,.09,i===3||i===5?"#2fa6a0":i===4?"#ffd873":"#fff7e8",{turn:Math.PI-.25,soft:true});s.pad(10.3,8.9,.9,.5,dent,6,1,0,8);
  for(const [x,z,c] of [[2.1,-1.6,"#ff9ec0"],[5.2,.6,"#fff7e8"],[-1.9,5.2,"#ffb59b"],[-5.6,2.2,"#fff7e8"],[6.2,-3.4,"#ffb59b"],[-7.4,-.6,"#ff9ec0"]] as const)s.drum(x,.01,z,.13,.12,c,{top:.03,sides:6,soft:true});
  for(const [x,z] of [[4.5,2.4],[-6.4,4.6]])for(let i=0;i<5;i++)s.pad(x+Math.sin(i*1.2566)*.12,z+Math.cos(i*1.2566)*.12,.1,.3,"#ff7a5c",6,1.5,i*1.2566,6);
  for(const [x,z] of [[10.6,1],[11.2,8],[-8.8,3.4],[-6.9,8.8],[4.4,-5.4],[-9.6,-2.4]])for(let i=0;i<6;i++){const a=i*1.05+x;s.rod([x+Math.sin(a)*.08,0,z+Math.cos(a)*.08],[x+Math.sin(a)*.34,.34+(i%3)*.12,z+Math.cos(a)*.34],.03,i%2?"#7fa35a":"#a9b765")}
  const d=site(126.5,-272,0,.78);for(let i=0;i<5;i++){const x=-11.4+i*5.7;for(const e of [-1,1]){d.drum(x,-2.4,e*2.45,.2,3.4,i%2?"#fff7e8":"#ff6f61",{soft:true,sides:7});d.bit("ball",x,1,e*2.45,.26,.44,0,"#ffe08a",{glow:200,sides:7})}}
  for(const x of [.2,4.2])d.rod([x,.7,-2.4],[x+.2,.2,-3],.045,"#fff7e8");for(const e of [-1,1])d.rod([-9,-.9,e*2.2],[-9,3.6,e*2.2],.09,"#2fa6a0");d.box(-9,3.4,0,.24,1.1,5.4,"#24304a",{soft:true});for(const e of [-1,1])d.sign("BOATS",-9+e*.14,4,0,e*half,.85,"#ffe08a",2.2);
  for(const x of [-2.4,6.4])d.rod([x,-.8,2.1],[x,4.6,2.1],.13,"#ff6f61");d.box(2,2.5,2.1,9.6,2.3,.2,"#24304a",{soft:true});for(const e of [0,Math.PI])d.sign("FAST BOATS",2,3.65,e?1.96:2.24,e,1.75,"#ffe08a",2.8);d.put("crate",15.6,3.6);d.put("barrel",16.4,2.2);d.glow(0,2,0,"#ffc987",13);
}
const half=Math.PI/2;
const palms=(s:Site,list:number[][])=>{for(const [x,z] of list)s.put("palm",x,z,x*3+z,{size:.85+Math.abs(Math.sin(x+z))*.35})};
// Pelican Pier: the gate, the lights and the fairground on the way to the end.
function pier(site:Kit){
  const g=site(44.8,-250,-Math.PI/2,1.2);
  for(const s of [-1,1]){
    g.drum(s*13.3,0,0,1.75,1.3,"#24304a");for(let i=0;i<6;i++)g.drum(s*13.3,1.3+i*1.9,0,1.3-i*.05,1.9,i%2?"#fff1ce":"#ff6f61",{top:1.25-i*.05,soft:i>1});
    g.drum(s*13.3,12.7,0,1.5,.5,"#2fa6a0",{soft:true});g.bit("ball",s*13.3,13.2,0,1.15,2.3,0,"#ffd873",{glow:215});
  }
  g.box(0,8.2,0,25.4,3.7,1.3,"#24304a",{soft:true});for(const y of [7.95,11.75])g.box(0,y,0,25.8,.4,1.6,"#2fa6a0",{soft:true});
  for(const s of [-1,1]){g.sign("PELICAN PIER",0,10.05,s*.72,s>0?0:Math.PI,2.7,"#ffe08a",2.6,undefined,{wide:22.5});for(let i=0;i<26;i++)for(const y of [8.45,11.6])g.box((i-12.5)*.97,y,s*.74,.2,.2,.14,"#fff1ce",{soft:true,glow:230})}
  for(let i=0;i<9;i++){const a=(i-4)*.36;g.rod([Math.sin(a)*2.6,12+Math.cos(a)*2.2,0],[Math.sin(a)*6.4,12+Math.cos(a)*5.2,0],.17,i%2?"#ff6f61":"#ffb52e",i%2?120:170)}
  // The bird itself.
  g.bit("ball",0,12.3,-.1,1.5,2.7,0,"#fff7e8",{sides:12});g.rod([0,14.3,.5],[0,16.1,.9],.42,"#fff7e8");g.bit("ball",0,15.7,1,.72,1.35,0,"#fff7e8");g.rod([0,16.25,1.4],[0,15.3,4.1],.24,"#ff8a3c");g.rod([0,15.9,1.4],[0,15,3.3],.4,"#ffb52e");
  for(const s of [-1,1]){g.rod([s*1.2,14,0],[s*2.9,13,-1.1],.4,"#d9e3e6");g.box(s*.5,16.4,1.5,.16,.2,.16,"#24304a",{soft:true})}
  for(let i=0;i<7;i++)for(const s of [-1,1]){const x=-2-i*7,y=(-x<25?1.3+(-x)*.11:4.1+(-x-25)*.06)+2.1,c=party[(i+(s>0?2:0))%5];g.rod([s*12.3,y,x],[s*12.3,y+4.6,x],.07,"#fff1ce");g.box(s*12.3,y+3.3,x-1,.06,1.2,1.9,c,{soft:true})}
  const d=site(170,-250,0,5.3);
  // A bright mast every few metres, and bulbs strung from side to side.
  for(let i=0;i<12;i++){
    const x=-67+i*12.6,bay=x>-19&&x<7;
    for(const s of [-1,1]){if(bay&&s<0)continue;d.rod([x,1.9,s*8.7],[x,6.4,s*8.7],.09,"#2fa6a0");d.box(x+.75,5.2,s*8.7,1.4,.95,.05,party[(i*2+(s>0?1:0))%5],{soft:true})}
    if(i<11)d.wire([x,6.2,i%2?8.7:-8.7],[x+12.6,6.2,i%2?-8.7:8.7],party[i%5==1?4:(i*2)%5]);if(!bay)d.wire([x,6.2,-8.7],[x,6.2,8.7]);
    if(i%2===0)d.glow(x,4.6,0,"#ffc987",15);
  }
  for(let i=0;i<9;i++){const x=-60+i*15.4,s=i%2?1:-1;if(s<0&&x>-22&&x<12)continue;d.put("stall",x,s*7.1,s>0?Math.PI:0,{tint:party[i%5]});d.put(i%3?"bin":"bench",x+3.4,s*7.8,s>0?Math.PI:0)}
  for(let x=-64;x<70;x+=9)d.pad(x,0,4,.22,"#fff1ce",6,1);
  for(const s of [-1,1])d.pad(4,s*5,146,.16,"#ffc64a",6,1);
  d.pad(72.5,0,2.6,16.8,"#fff1ce",4,1);
  // The end of the pier: a carousel on one side, a snack dome on the other.
  const c=site(260,-265.2,0,5.3);
  c.drum(0,0,0,4.6,.5,"#ff6f61",{sides:16});c.drum(0,.5,0,.8,3.6,"#fff1ce",{glow:60});for(let i=0;i<16;i++){const a=i*Math.PI/8,x=Math.sin(a),z=Math.cos(a);if(i%2){c.rod([x*3.5,.5,z*3.5],[x*3.5,4.1,z*3.5],.05,"#ffd873");c.box(x*3.5,1.1+(i%4)*.18,z*3.5,.5,.6,1.3,party[i%5],{turn:a+Math.PI/2,soft:true});c.box(x*3.5+z*.7,1.6+(i%4)*.18,z*3.5-x*.7,.34,.7,.4,party[i%5],{turn:a+Math.PI/2,soft:true})}c.box(x*4.5,4.2,z*4.5,.3,.3,.3,"#ffe08a",{soft:true,glow:235})}
  c.drum(0,4.1,0,5,.7,"#2fa6a0",{sides:16,soft:true});c.drum(0,4.8,0,4.9,2.4,"#ffb52e",{sides:16,top:.3,soft:true,glow:24});c.bit("ball",0,7.1,0,.5,1,0,"#ffd873",{glow:220});
  const n=site(260,-234.8,Math.PI,5.3);
  n.drum(0,0,0,4.2,3,"#bfeadf",{sides:14});n.bit("ball",0,1.4,0,4.3,6,0,"#ff9ec0",{sides:14});n.box(0,2.2,4,6,.3,1.8,"#fff1ce",{soft:true});n.bit("shop",0,.8,4.22,3.8,1.4,0,"#ffffff",{sides:3});n.sign("SHRIMP DOME",0,3.6,4.3,0,.95,"#ffe08a",2,"#24304a");n.glow(0,3,6,"#ffb35a",12);
  for(const s of [-1,1]){n.put("cafe",s*6.5,2.5);n.cast(s>0?"foodie":"retiree",s*5,5.4,1,0,0)}
}
// Sugar Hill, one thing after another all the way up to the gate.
function climb(k:Tools,site:Kit){
  const t=k.tracks.find(o=>o.way.kind==="hill")!,out=t.way.width/2,by=(s:number,side:number,f=0,turn=0)=>{const p=along(t,s),q=offset(p,p.yaw,side,f);return site(q.x,q.z,p.yaw+turn,p.y)};
  // The drop is on the left going up. White rails there, with a gap wherever there is something better than safety.
  const gaps=[[92,118],[205,222],[318,344],[430,450],[539,557],[575,593]],tight=(s:number)=>gaps.some(([a,b])=>s>a-1.5&&s<b+1.5);
  for(let s=52;s<t.length-6;s+=2.2)if(!tight(s))by(s,out+.75,0,half).put("fence",0,0);
  const plants:PropKind[]=["cactus","flower","bush","palm","cactus","tree","bush"];
  for(let s=30,i=0;s<t.length-10;s+=9,i++){by(s,-(out+2.4)).put(plants[i%7],0,(i%3-1)*1.4,i,{size:.8+(i%4)*.12});if(!tight(s)&&i%2)by(s,out+2.6).put(plants[(i+3)%7],0,0,i,{size:.8})}
  for(let s=70;s<t.length-20;s+=58)for(let i=0;i<3;i++){const c=by(s+i*4,-(out+1.1),0,Math.PI);c.rod([0,0,0],[0,1.2,0],.07,"#fff1ce");c.sign(">>",0,1.6,0,0,1,"#24304a",.6,"#ffb52e",{wide:1.7})}
  // Two decks over the edge, with a view and nobody checking the time.
  for(const [s,name] of [[105,"SEE THE SEA"],[331,"KISSING POINT"]] as const){
    const o=by(s,out+6.2);o.deck(0,0,11,24,.06,-.5);for(const e of [-1,1])o.rail(0,e*12,11,half,.06);o.rail(5.4,0,24,0,.06);for(const z of [-7,0,7])o.put("bench",3.6,z,-half,{y:.06});o.rod([4.4,0,3.4],[4.4,1.3,3.4],.07,"#24304a");o.rod([4,1.2,3.4],[5.2,1.6,3.4],.13,"#2fa6a0");
    o.car(s<200?"convertible":"camper",-2.6,-7,.1,s<200?"#ff9ec0":"#33a7a0",{y:o.level+.06});o.sign(name,4.9,2.1,0,-half,.85,"#24304a",.6,"#ffe08a");o.cast("influencer",2.4,2,0,half,.06);o.cast("tourist",1.4,-2.4,2,0,.06);o.glow(1,3,0,"#ffc987",11);o.put("cafe",0,8,0,{y:.06});
  }
  // Off the edge on purpose: down to the road below.
  for(const s of [213.5,440,584]){const o=by(s,out+3,0,half);o.ramp(0,.6,0,8,9,2.2,-.18);for(const e of [-1,1]){o.rod([e*4.7,0,3],[e*4.7,4.6,3],.12,"#24304a");o.put("cone",e*4.6,-5)}o.box(0,4.4,3,10,1.4,.3,"#24304a",{soft:true});o.sign("SHORT CUT",0,5.1,2.8,Math.PI,1.05,"#ffe08a",2.4)}
  for(const [s,kind] of [[62,"gym"],[84,"dancer"],[150,"gym"],[184,"yogi"],[260,"skater"],[285,"gym"],[372,"retiree"],[400,"detector"],[470,"gym"]] as const)by(s,out-1).cast(kind,0,0,s%4?9:0);
  // Roadside trade.
  const v=by(160,-(out+3.2),0,half);v.put("stall",0,0);v.put("melon",2,.6);v.put("melon",2.6,-.3);v.put("melon",-2,.5);v.sign("ICE COLD MANGO",0,3.4,.4,0,.8,"#24304a",.6,"#ffd34a");v.cast("foodie",0,1.8,0,Math.PI);const m=by(268,-(out+3),0,half);m.box(0,0,0,1.6,5,1.6,"#ff6f61");m.drum(0,5,0,1.5,.4,"#fff1ce",{sides:8});m.bit("ball",0,5.4,0,1,2,0,"#ffd873",{glow:180});m.sign("KM 1",0,2.6,.85,0,.7,"#fff1ce",.8);const p=by(388,-(out+3.4));p.car("pickup",0,0,.06,"#ffb52e");p.put("crate",0,4);p.put("crate",.4,5.2);p.cast("retiree",1.8,2.4,0,half);
  // The name of the hill, in letters the airport can read.
  const g=site(-184,-83,half);g.sign("SUGAR HILL",0,5.6,0,0,9.5,"#fff7e8",1.3);for(let i=0;i<9;i++){const x=-26+i*6.5,q=g.at(x,-.4);g.rod([x,k.ground(q.x,q.z)-g.level-.5,-.4],[x,8,-.4],.2,"#24304a")}
  // A hundred steps straight up, for anyone who left the car at home.
  const u=site(-168.2,-122,-half),run=33,top=31;u.ramp(0,run/2,0,4.4,run,top);u.deck(0,run+2.4,4.4,5,top,top-.5);for(let i=0;i<78;i++)u.box(0,i*top/78,(i+.5)*run/78,4.2,top/78,run/78+.02,i%2?"#fff1ce":["#ff6f61","#ffb52e","#2fa6a0"][Math.floor(i/26)],{soft:true});
  for(const x of [-2.1,2.1])for(let i=0;i<12;i++){const a=i/12,b=(i+1)/12;u.rod([x,a*top,a*run],[x,a*top+1.1,a*run],.06,"#24304a");u.rod([x,a*top+1.1,a*run],[x,b*top+1.1,b*run],.05,"#ffe08a",150)}
  const foot=site(-150,-118.6,half,u.level);for(const x of [-3.2,3.2])foot.rod([x,0,0],[x,4,0],.1,"#24304a");foot.box(0,2.6,0,7.4,1.5,.2,"#24304a",{soft:true});for(const e of [0,Math.PI])foot.sign("STAIRS OF REGRET",0,3.35,e?-.14:.14,e,.8,"#ffe08a",2.4);u.cast("gym",1,-3,0,1.6);u.cast("retiree",-1,run+2,0,Math.PI,top);u.put("bench",-4,-2,.4);u.put("bin",3.4,-1);u.hide(0,run+3.6,top);
  // The gate, the hedge and the garden of a man with too much parking.
  const e=along(t,t.length-4),a=site(e.x,e.z,e.yaw,hill.top);for(const x of [-1,1]){a.box(x*8.4,0,0,1.8,4.4,1.8,"#fff1ce");a.bit("ball",x*8.4,4.4,0,.9,1.8,0,"#ffd873",{glow:200})}a.box(0,5.6,0,18.6,1.7,.5,"#e2b04a",{soft:true});for(const x of [-1,1])a.rod([x*8.4,4.4,0],[x*8.4,5.8,0],.3,"#e2b04a");for(const q of [0,Math.PI])a.sign("NO MAIL",0,6.5,q?-.3:.3,q,1.2,"#24304a",.8);
  const h=site(hill.x,hill.z,0,hill.top);for(let i=0;i<14;i++){const q=2.3+i*.24;h.put("hedge",Math.sin(q)*31,Math.cos(q)*31,q)}for(const [x,z] of [[20,20],[26,8],[4,25],[-6,-26]])h.put("flower",x,z,0,{size:1.3});palms(h,[[24,16],[12,26],[-2,28],[-10,-28],[8,-28]]);for(const [x,z] of [[13,-17],[13,19]]){h.drum(x,0,z,1.1,1.6,"#fff1ce");h.box(x,1.6,z,.9,1.7,.7,"#ffc22e",{soft:true});h.bit("ball",x,3.2,z,.5,1,0,"#ffd873")}h.car("convertible",20,12,2.6,"#fff1ce");h.car("racer",6,22,1.2,"#f0483e");h.cast("mime",8,16,2);h.glow(6,4,6,"#ffd28e",20);
}
