import { along,hill,nearestAlong,type Track } from "./land.ts";
import { type Bit,type Block,type Building,type Glow,type Pad,type Parked,type Prop,type Sign,type Spot } from "./plan.ts";
import { props,type PropKind } from "./props.ts";
import { offset,type Rng } from "./spatial.ts";

export type Late=[string,number,number,number,number,number?];
export type Tools={
  tracks:Track[];ground:(x:number,z:number)=>number;block:(kind:Block["kind"],x:number,z:number,w:number,d:number,yaw:number,base:number,top:number,rise?:number)=>Block;
  sign:(text:string,x:number,y:number,z:number,yaw:number,size:number,color:string,glow?:number,back?:string,extra?:Partial<Sign>)=>void;hold:(x:number,z:number,r:number)=>void;
  kicker:(x:number,z:number,yaw:number,w:number,d:number,rise:number,base?:number)=>void;raise:(style:string,x:number,z:number,w:number,d:number,h:number,yaw:number,color:string,name?:string,solid?:boolean)=>Building;
  car:(model:string,x:number,z:number,yaw:number,color?:string,more?:Partial<Parked>)=>void;tint:(kind:PropKind)=>string;spot:(id:string,x:number,z:number,yaw:number,y?:number)=>void;claim:(x0:number,z0:number,x1:number,z1:number)=>void;soil:(k:number,x0:number,z0:number,x1:number,z1:number)=>void;
  rng:Rng;pick:<V>(l:V[],r?:number)=>V;list:Prop[];placed:Set<Prop>;pads:Pad[];bits:Bit[];glows:Glow[];parcels:Spot[];late:Late[];dressed:Set<Building>;spots:Record<string,Spot>;open:(x:number,z:number,r:number)=>boolean;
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
      pool:(dx:number,dz:number,w:number,d:number,round=0,lift=2,rim=false)=>{const p=at(dx,dz);s.pad(dx,dz,w+1.6,d+1.6,"#fff4e0",6,lift-1,0,round);s.pad(dx,dz,w,d,"#5cc9d6",8,lift,0,round);block("pool",p.x,p.z,w*(round?.8:1),d*(round?.8:1),yaw,level-.55,level);if(rim)for(let i=0;i<round;i++){const a=(i+.5)*Math.PI*2/round;s.box(dx+Math.sin(a)*(w/2+.3),0,dz+Math.cos(a)*(d/2+.3),w*.19,.3,.5,"#e6d6bd",{turn:a})}},
      put:(kind:PropKind,dx:number,dz:number,turn=0,e:{size?:number;tint?:string;y?:number}={})=>{const p={kind,...at(dx,dz),y:level+(e.y??0),yaw:yaw+turn,size:e.size??1,tint:e.tint??tint(kind)};list.push(p);if(e.y!==undefined)k.placed.add(p);hold(p.x,p.z,props[kind][0]+.3)},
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
  opening(site);pier(site);climb(k,site);sundial(k,site);plaza(site);island(site);kink(k,site);marina(k,site);yard(site);works(k,site);lots(k,site);skate(site);drivein(k,site);meadow(k,site);corner(k,site);
  run(k,site,-144,-142,0,3,[["The Loud Room","#e8694f"],["Hot Dang Dogs","#57b0a8"],["Tiki Tattoo","#f7d488"],["Pawn of the Tide","#ef8f8f"],["Neon Nails","#7a9fd6"],["Guava Grill","#f2a65a"]]);
  run(k,site,-143,-15,Math.PI,2,[["Bongo Boards","#7a9fd6"],["Disco Dentist","#ef8f8f"],["Lime Lounge","#57b0a8"],["Taco Tuesday","#f2a65a"]]);
}
const party=["#ff6f61","#2fa6a0","#ffb52e","#ff9ec0","#fff1ce"];
// The first thing anyone sees out on the water: a boat with the key in it.
function opening(site:Kit){
  const d=site(126.5,-272,0,.78);for(let i=0;i<5;i++){const x=-11.4+i*5.7;for(const e of [-1,1]){d.drum(x,-2.4,e*2.45,.2,3.4,i%2?"#fff7e8":"#ff6f61",{soft:true,sides:10});d.bit("ball",x,1,e*2.45,.26,.44,0,"#ffe08a",{glow:200,sides:14})}}
  for(const x of [.2,4.2])d.rod([x,.7,-2.4],[x+.2,.2,-3],.045,"#fff7e8");for(const e of [-1,1])d.rod([-9,-.9,e*2.2],[-9,3.6,e*2.2],.09,"#2fa6a0");d.box(-9,3.4,0,.24,1.1,5.4,"#24304a",{soft:true});for(const e of [-1,1])d.sign("BOATS",-9+e*.14,4,0,e*half,.85,"#ffe08a",2.2);
  for(const x of [-2.4,6.4])d.rod([x,-.8,2.1],[x,4.6,2.1],.13,"#ff6f61");d.box(2,2.5,2.1,9.6,2.3,.2,"#24304a",{soft:true});for(const e of [0,Math.PI])d.sign("FAST BOATS",2,3.65,e?1.96:2.24,e,1.75,"#ffe08a",2.8);d.put("crate",15.6,3.6);d.put("barrel",16.4,2.2);d.glow(0,2,0,"#ffc987",13);
}
const half=Math.PI/2;
const palms=(s:Site,list:number[][])=>{for(const [x,z] of list)s.put("palm",x,z,x*3+z,{size:.85+Math.abs(Math.sin(x+z))*.35})};
// A hoop on a pole, with the key painted under it.
function hoop(s:Site,dx:number,dz:number,turn:number){
  const c=Math.cos(turn),n=Math.sin(turn),at=(r:number,f:number)=>[dx+c*r+n*f,dz-n*r+c*f];
  const [bx,bz]=at(0,1),[rx,rz]=at(0,1.55);s.rod([dx,0,dz],[dx,3.4,dz],.12,"#24304a");s.rod([dx,3.2,dz],[bx,3.4,bz],.08,"#24304a");s.box(bx,2.9,bz,1.9,1.2,.1,"#fff7e8",{turn,soft:true});s.drum(rx,3,rz,.36,.08,"#ff7a2e",{soft:true});s.drum(rx,2.6,rz,.24,.4,"#fff7e8",{top:.36,soft:true});
}
function court(s:Site,w:number,d:number,ground:string,inner:string){
  s.pad(0,0,w+3,d+3,ground,6,1);s.pad(0,0,w,d,inner,6,2);
  for(const e of [-1,1]){s.pad(0,e*d/2,w,.14,"#fff7e8",6,3);s.pad(e*w/2,0,.14,d,"#fff7e8",6,3);s.pad(0,e*(d/2-2.9),4.6,5.8,ground,6,3);s.pad(0,e*(d/2-5.8),3.6,3.6,"#fff7e8",6,2.6,0,14)}
  s.pad(0,0,w,.14,"#fff7e8",6,3);s.pad(0,0,4.2,4.2,ground,6,3,0,16);
}
// Steps to sit on, low enough to walk up.
function stand(s:Site,dx:number,dz:number,turn:number,w:number,rows=4){
  for(let i=0;i<rows;i++){const f=-i*.95;s.box(dx+Math.sin(turn)*f,0,dz+Math.cos(turn)*f,w,.5*(i+1),.95,i%2?"#fff1ce":["#ff6f61","#2fa6a0"][rows%2],{turn})}
}
function truck(site:Kit,x:number,z:number,yaw:number,name:string,color:string,trim:string){
  const s=site(x,z,yaw);
  s.box(0,.45,0,5.8,2.5,2.3,color);s.box(-3.5,.45,0,1.3,1.7,2.2,color);s.box(-3.62,1.25,0,1.2,.7,2.26,"#24506e",{soft:true});s.box(0,2.95,0,6,.16,2.5,trim,{soft:true});
  s.box(-.6,.28,0,6.6,.24,2,"#2b2f38",{soft:true});for(const a of [-3,1.9])for(const b of [-1,1]){s.rod([a,.42,b*1.2],[a,.42,b*.86],.42,"#1d2026");s.rod([a,.42,b*1.22],[a,.42,b*1.1],.22,"#c9ced2");s.box(a,.45,b*1.06,1.04,.48,.19,"#2b2f38",{soft:true})}
  s.bit("shop",.5,1.1,1.17,3.4,1.2,0,"#ffffff",{sides:1});s.box(.5,.98,1.4,3.6,.08,.5,"#fff1ce",{soft:true});for(let i=0;i<6;i++)s.box(-1.05+i*.62,2.42,1.55,.62,.07,.95,i%2?"#fff7e8":trim,{soft:true});
  for(const e of [-1,1])s.rod([e*2.2,3.1,.1],[e*2.2,3.9,.1],.05,trim);s.sign(name,0,4,.1,0,.92,"#fff1ce",2,trim,{wide:5.4});s.box(0,1.15,-1.16,5.84,.26,.04,trim,{soft:true});s.box(0,1.47,-1.16,5.84,.09,.04,"#fff1ce",{soft:true});s.box(1.7,1.85,-1.17,1.1,.6,.06,"#c9ced2",{soft:true});s.box(0,3.05,0,5.6,.1,.1,"#fff1ce",{soft:true});s.glow(.5,2.4,3,"#ffc070",9);
  s.put("cafe",-1.8,4.4);s.put("bin",3.6,2.1);s.cast("foodie",1.2,2.7,0,Math.PI);
}
const hedges=(s:Site,x0:number,z0:number,x1:number,z1:number,gap=2)=>{const n=Math.max(1,Math.round(Math.hypot(x1-x0,z1-z0)/gap)),turn=Math.atan2(z0-z1,x1-x0);for(let i=0;i<=n;i++)s.put("hedge",x0+(x1-x0)*i/n,z0+(z1-z0)*i/n,turn)};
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
  }
  // Lanterns on one side and then the other: dark between them, and never a flash under a car at full speed.
  for(let i=0;i<12;i++){const x=-67+i*12.6,z=i%2?-6.6:6.6;d.glow(x,6.7,z,"#ffc987",7);if(i%2<1||i<4||i>5)d.drum(x,6.2,z*1.32,.2,.5,"#ffe08a",{glow:240,sides:6,soft:true})}
  for(let i=0;i<9;i++){const x=-60+i*15.4,s=i%2?1:-1;if(s<0&&x>-22&&x<12)continue;d.put("stall",x,s*7.1,s>0?Math.PI:0,{tint:party[i%5]});d.put(i%3?"bin":"bench",x+3.4,s*7.8,s>0?Math.PI:0)}
  d.pad(72.5,0,2.6,16.8,"#fff1ce",4,1);
  // The end of the pier: a carousel on one side, a snack dome on the other.
  const c=site(260,-265.2,0,5.3);
  c.drum(0,0,0,4.6,.5,"#ff6f61",{sides:16});c.drum(0,.5,0,.8,3.6,"#fff1ce",{glow:60});for(let i=0;i<16;i++){const a=i*Math.PI/8,x=Math.sin(a),z=Math.cos(a);if(i%2){c.rod([x*3.5,.5,z*3.5],[x*3.5,4.1,z*3.5],.05,"#ffd873");c.box(x*3.5,1.1+(i%4)*.18,z*3.5,.5,.6,1.3,party[i%5],{turn:a+Math.PI/2});c.box(x*3.5+z*.7,1.6+(i%4)*.18,z*3.5-x*.7,.34,.7,.4,party[i%5],{turn:a+Math.PI/2,soft:true})}c.box(x*4.5,4.2,z*4.5,.3,.3,.3,"#ffe08a",{soft:true,glow:235})}
  c.drum(0,4.1,0,5,.7,"#2fa6a0",{sides:16,soft:true});c.drum(0,4.8,0,4.9,2.4,"#ffb52e",{sides:16,top:.3,soft:true,glow:24});c.bit("ball",0,7.1,0,.5,1,0,"#ffd873",{glow:220});
  const n=site(260,-234.8,Math.PI,5.3);
  n.drum(0,0,0,4.2,3,"#bfeadf",{sides:14});n.bit("ball",0,1.4,0,4.3,6,0,"#ff9ec0",{sides:14});n.box(0,2.2,4,6,.3,1.8,"#fff1ce",{soft:true});n.bit("shop",0,.8,4.22,3.8,1.4,0,"#ffffff",{sides:1});n.sign("SHRIMP DOME",0,3.6,4.3,0,.95,"#ffe08a",2,"#24304a");n.glow(0,3,6,"#ffb35a",12);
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
  for(const [s,kind] of [[62,"gym"],[84,"dancer"],[150,"gym"],[184,"yogi"],[260,"skater"],[285,"gym"],[352,"retiree"],[424,"detector"],[470,"gym"]] as const)by(s,out-1).cast(kind,0,0,s%4?9:0);
  // Roadside trade.
  const v=by(160,-(out+3.2),0,half);v.put("stall",0,0);v.put("melon",2,.6);v.put("melon",2.6,-.3);v.put("melon",-2,.5);v.sign("ICE COLD MANGO",0,3.4,.4,0,.8,"#24304a",.6,"#ffd34a");for(const x of [-1.5,1.5])v.rod([x,0,.3],[x,3.8,.3],.06,"#24304a");v.cast("foodie",0,1.8,0,Math.PI);const m=by(268,-(out+3),0,half);m.box(0,0,0,1.6,5,1.6,"#ff6f61");m.drum(0,5,0,1.5,.4,"#fff1ce",{sides:8});m.bit("ball",0,5.4,0,1,2,0,"#ffd873",{glow:180});m.sign("KM 1",0,2.6,.85,0,.7,"#fff1ce",.8);const p=by(388,-(out+3.4));p.car("pickup",0,0,.06,"#ffb52e");p.put("crate",0,4);p.put("crate",.4,5.2);p.cast("retiree",1.8,2.4,0,half);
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
// The beach south of the causeway: muscles, hoops and the biggest clock in town.
function sundial(k:Tools,site:Kit){
  k.claim(43,-13,136,106);for(const [x,z,r] of [[74,12,14],[66,56,15],[72,90,16],[104,10,9],[106,42,9],[90,27,6],[132,95,14],[108,84,10]])k.hold(x,z,r);const g=site(74,12);
  g.pad(0,0,26,24,"#e2b9a0",5);for(const x of [-8.4,8.4]){g.box(x,0,-13,.5,6.6,.5,"#2fa6a0");g.bit("ball",x,6.5,-13,.45,.8,0,"#ffd873",{glow:200})}g.sign("FLEX BEACH",0,5.4,-13,0,1.9,"#ff5f57",2.4,"#fff1ce");g.sign("FLEX BEACH",0,5.4,-13.1,Math.PI,1.9,"#ff5f57",2.4,"#fff1ce");
  for(let i=0;i<4;i++){const x=-8+i*5.4;g.box(x,.4,-3,.7,.16,2,"#24304a",{soft:true});g.rod([x-1.2,1.3,-3.8],[x+1.2,1.3,-3.8],.05,"#c8d2d8");for(const e of [-1,1]){g.drum(x+e*1.2,.85,-3.8,.12,.9,"#f0483e",{soft:true});g.rod([x+e*.7,0,-3.8],[x+e*.7,1.3,-3.8],.05,"#24304a")}}
  for(const [x,h] of [[-9,2.4],[-6,3],[-3,2.4]]){for(const e of [-1,1])g.rod([x+e*1.2,0,6],[x+e*1.2,h,6],.07,"#ffb52e");g.rod([x-1.2,h,6],[x+1.2,h,6],.06,"#fff1ce")}g.cast("gym",-8,-1.4,0,0);g.cast("gym",2.8,-1.4,0,0);g.cast("gym",-6,7.4,1);g.cast("influencer",6,4,2);for(const [x,z] of [[8,6],[9,7],[8.4,8]])g.put("drum",x,z);
  const b=site(66,56);court(b,15,26,"#ffb52e","#e8694f");hoop(b,0,-14.4,0);hoop(b,0,14.4,Math.PI);b.put("ball",-3,2,0,{size:.32,tint:"#ff8a3c"});b.cast("skater",2,6,4);b.cast("gym",-3,-4,4);b.cast("kid",1,-8,4);stand(b,11.4,0,half,18,3);
  for(const [x,z] of [[104,10],[106,42]]){const v=site(x,z);for(const e of [-1,1]){v.rod([e*5,0,0],[e*5,2.6,0],.09,"#ff6f61");v.pad(e*5,0,.1,17,"#2fa6a0",6,1);v.pad(0,e*8.5,10,.1,"#2fa6a0",6,1)}for(const y of [1.5,1.9,2.4])v.rod([-5,y,0],[5,y,0],.025,"#fff7e8");v.put("ball",2,3,0,{size:.3});v.cast("surfer",-1,4,3);v.cast("dancer",2,-4,3)}
  // The dial itself. At spawn hour the shadow points at the pier.
  const d=site(72,90);d.pad(0,0,30,30,"#f7dcc0",4,1,0,28);d.pad(0,0,20,20,"#2fa6a0",6,2,0,28);d.pad(0,0,18.6,18.6,"#fff1ce",4,2.6,0,28);
  d.bit("wedge",0,.6,-1,1,9,11,"#ffb52e",{turn:Math.PI});k.block("ramp",72,89,1.4,11,Math.PI,0,d.level+5.1,9).plain=true;d.drum(0,0,0,3,.6,"#ff6f61",{sides:16});for(let i=0;i<12;i++){const a=i*Math.PI/6;d.box(Math.sin(a)*12,0,Math.cos(a)*12,.9,i%3?.5:1.1,i%3?1.4:2.4,i%3?"#ff9ec0":"#ff6f61",{turn:a})}
  d.sign("SUNDIAL",-16,1.7,0,-half,1.7,"#ff7a4d",1.6,"#fff1ce");for(const z of [-2.4,2.4])d.rod([-16,0,z],[-16,.8,z],.12,"#24304a");palms(d,[[-14,-14],[14,-13],[-14,14],[14,14]]);d.cast("yogi",7,6,0);d.cast("tourist",-7,8,3);d.glow(0,3,8,"#ffc987",16);
  const t=site(102,84,-half);t.box(0,0,0,9,3,6,"#c07a4a");t.bit("gable",0,3,0,12,2.6,9.4,"#e3b266");t.bit("gable",0,4.6,0,8,2.2,6,"#d99a52");t.bit("shop",0,1,3.04,6.4,1.6,0,"#ffffff",{sides:1});t.box(0,.9,3.5,7,.12,1,"#fff1ce",{soft:true});t.sign("TIKI TOM'S",0,4.1,5,0,1.4,"#ffe08a",2.4,"#b3372f");t.glow(0,3,7,"#ffa850",13);
  for(let i=0;i<5;i++)t.put("chair",-3+i*1.5,4.6,Math.PI);for(const [x,z] of [[-7,8],[-1,10],[6,8]])t.put("cafe",x,z);for(const x of [-10,10]){t.rod([x,0,9],[x,2.6,9],.1,"#8a5a3c");t.drum(x,2.6,9,.24,.5,"#ff8a3c",{top:.04,soft:true,glow:240})}t.cast("foodie",-2,6,0,Math.PI);t.cast("surfer",3,5.8,0,Math.PI);t.cast("preacher",-8,12,3);
  k.block("deck",137,62,3.4,24,half,-.6,.75);k.car("jetski",145,58.4,half,"#ffb52e",{y:0});k.car("jetski",146,65.4,half,"#ff7fa5",{y:0});k.car("buggy",92,64,.6,"#2fa6a0");site(92,-1).ramp(0,0,0,8,12,3);
  // Two banks face to face, and nowhere to be until dark.
  const h=site(138,95,half);h.pad(0,0,13,24,"#2fa6a0",6,1);h.pad(0,0,11.6,8,"#fff1ce",5,2);for(const e of [-1,1]){h.ramp(0,e*4.4,e>0?0:Math.PI,12,3.6,.8);h.ramp(0,e*7.9,e>0?0:Math.PI,12,3.6,1.55,.75);h.box(0,0,e*11.1,12,2.3,2.9,e>0?"#ff6f61":"#ffb52e");h.bit("mural",0,.1,e*12.54,11.6,2.8,0,"#ffffff",{sides:e>0?2:3,turn:e>0?0:Math.PI});h.rod([-5.8,3,e*12.3],[-5.8,4,e*12.3],.06,"#fff7e8");h.rod([5.8,3,e*12.3],[5.8,4,e*12.3],.06,"#fff7e8");h.rod([-5.8,4,e*12.3],[5.8,4,e*12.3],.06,"#fff7e8")}
  h.sign("HALF PIPE",0,4.5,12.3,0,1.3,"#ffe08a",2,"#24304a");h.cast("skater",0,0,6);h.cast("skater",-3,11.2,0,Math.PI,3);h.cast("dancer",3,11.2,0,Math.PI,3);h.hide(0,-11.2,3);
  const o=site(90,27);o.drum(0,0,0,1.2,.35,"#6d625c",{soft:true});for(let i=0;i<5;i++){const a=i*1.257;o.rod([Math.sin(a)*.9,.1,Math.cos(a)*.9],[-Math.sin(a)*.15,1.5,-Math.cos(a)*.15],.13,"#7a4d33")}o.drum(0,.3,0,.7,1.9,"#ff8a3c",{top:.06,soft:true,glow:248});o.drum(.1,.3,.1,.4,1.3,"#ffe08a",{top:.04,soft:true,glow:250});o.glow(0,1.6,0,"#ff8a3c",16);
  for(let i=0;i<6;i++){const a=i*1.047+.3;o.box(Math.sin(a)*4,0,Math.cos(a)*4,2.7,.5,.6,"#8a5a3c",{turn:a})}for(const [kind,a] of [["surfer",.3],["dancer",1.6],["preacher",3.2],["kid",4.6]] as const)o.cast(kind,Math.sin(a)*2.9,Math.cos(a)*2.9,0,a+Math.PI);
  truck(site,50,33,half,"FISH OR BUST","#4fb3c9","#f0483e");
  // Dinghies pulled up where the foam stops, and one with a motor.
  for(const [x,z,a,c] of [[119,2,.9,"#ff6f61"],[121,24,1.3,"#ffb52e"],[123.5,38,.7,"#2fa6a0"]] as const){const b=site(x,z,a);b.box(0,.05,0,1.7,.55,3.4,c,{soft:true});b.bit("wedge",0,.05,2.4,1.7,.55,1.5,c);b.box(0,.6,0,1.3,.04,3,"#fff1ce",{soft:true});b.box(0,.5,-.6,1.7,.12,.4,"#b9794c",{soft:true});b.rod([-.9,.7,-1],[1.3,.62,.6],.05,"#fff7e8")}k.car("launch",134,30,half+.3,"#3a6fd0",{y:0});
  for(let i=0;i<16;i++){const x=88+(i*37)%34,z=20+(i*53)%80;if(Math.hypot(x-72,z-90)>19&&Math.hypot(x-108,z-84)>14&&Math.abs(z-10)>10&&Math.abs(z-42)>10)site(x,z).put(["parasol","lounger","board","castle"][i%4] as PropKind,0,0,i)}
  for(let z=-8;z<106;z+=11)site(49,z).put(z%2?"palm":"bench",0,0,-half);
}
// The bowling alley and the boxing ring, laid once the beach is down.
export function shows(k:Tools){
  const site=kit(k),b=site(96,-466,0,1.2);
  for(const e of [-1,1]){b.drum(e*8.6,0,0,.42,6.2,"#fff1ce",{sides:8});b.bit("ball",e*8.6,6.2,0,.6,1.1,0,"#ffe08a",{glow:215});b.box(e*5,0,30,.3,.34,46,e>0?"#ff6f61":"#2fa6a0")}
  // A real lane: boards, and a gutter on either side.
  b.box(0,0,21.2,1.02,.06,20.6,"#d9a566",{soft:true});for(const e of [-1,1])b.box(e*.63,0,21.2,.24,.057,20.6,"#3a3d46",{soft:true});
  // Behind the last row the boards end over a pit, with a hood on top, a padded curtain at the back and a wall on either side.
  b.box(0,0,10.1,1.6,.035,1.7,"#14161c",{soft:true});b.box(0,0,9.2,2,1.6,.16,"#24304a");b.box(0,.05,9.31,1.6,.8,.1,"#5a1f24",{soft:true});for(const e of [-1,1])b.box(e*.92,0,10.7,.14,1,3.1,"#24304a");
  b.box(0,.92,10.55,2.1,.7,2.6,"#24304a");for(const y of [.88,1.6])b.box(0,y,10.55,2.16,.07,2.66,"#ffb52e",{soft:true});b.sign("LANE ONE",0,1.26,11.9,0,.42,"#ffe08a",1.6);
  b.box(0,3.1,0,16.4,3,.3,"#24304a",{soft:true});for(const y of [2.95,6.05])b.box(0,y,0,16.8,.2,.5,"#ffb52e",{soft:true});for(const e of [0,Math.PI])b.sign("BOWL",0,4.6,e?-.2:.2,e,2.5,"#ff5f57",2.2);b.glow(0,3,6,"#ffb08a",14);
  const s=site(84,-182,0,1.2),red="#ff6f61",sea="#2fa6a0",milk="#fff1ce";
  s.pad(0,0,24,24,"#f2a77e",6,1,0,24);s.pad(0,0,21,21,milk,6,1.6,0,24);s.pad(0,0,20,20,"#f2a77e",6,2.2,0,24);
  s.box(0,0,0,9.6,.5,9.6,"#24304a");s.box(0,.5,0,9.2,.05,9.2,milk,{soft:true});for(const [q,c] of [[2,red],[1.5,milk],[.9,sea]] as const)s.drum(0,.53+(2-q)*.03,0,q,.03,c,{soft:true,sides:20});s.box(-5.5,0,0,1.4,.25,2.8,"#ffb52e");
  // Three ropes a side. The way in faces the boardwalk, and a hop clears them anywhere else.
  for(const x of [-1,1])for(const z of [-1,1]){const c=x*z>0?red:sea;s.drum(x*4.5,.5,z*4.5,.2,1.7,c,{sides:8});s.rod([x*4.5,2.2,z*4.5],[x*4.5,6.2,z*4.5],.07,milk);s.bit("ball",x*4.5,6.2,z*4.5,.3,.55,0,"#ffe08a",{glow:220});s.wire([x*4.5,6.2,z*4.5],[x>0?z*4.5:-z*4.5,6.2,x>0?-4.5*z:4.5*z],"#ffe08a")}
  const rope=(ax:number,az:number,bx:number,bz:number)=>{for(const [y,c] of [[.95,red],[1.35,milk],[1.75,sea]] as const)s.rod([ax,y,az],[bx,y,bz],.045,c);const p=s.at((ax+bx)/2,(az+bz)/2);k.block("wall",p.x,p.z,.2,Math.hypot(bx-ax,bz-az),Math.atan2(bx-ax,bz-az),s.level-.5,s.level+1.9).plain=true};
  rope(-4.5,-4.5,4.5,-4.5);rope(-4.5,4.5,4.5,4.5);rope(4.5,-4.5,4.5,4.5);rope(-4.5,-4.5,-4.5,-1.4);rope(-4.5,1.4,-4.5,4.5);
  // Each side of the way in the ropes are tied off to a short post, and one is unhooked and lies where people step.
  for(const z of [-1.4,1.4]){s.drum(-4.5,.55,z,.07,1.34,"#24304a",{sides:8});s.bit("ball",-4.5,1.92,z,.085,.085,0,"#ffe08a");for(const [y,c] of [[.95,red],[1.35,milk],[1.75,sea]] as const)s.drum(-4.5,y-.05,z,.095,.1,c,{sides:8})}
  s.rod([-4.5,1.35,-1.4],[-4.42,.62,-1.15],.035,milk);s.rod([-4.42,.62,-1.15],[-4.1,.58,.2],.035,milk);s.rod([-4.1,.58,.2],[-4.3,.58,.9],.035,milk);
  s.box(5.5,0,2.6,.7,.9,1.6,"#3a6fd0");s.drum(5.5,.9,2.6,.3,.3,"#ffd873",{top:.08,soft:true});
  for(const z of [-5.6,5.6])s.rod([5.6,0,z],[5.6,7.4,z],.12,"#24304a");s.box(5.6,5.6,0,.24,1.9,11.6,"#24304a",{soft:true});for(const e of [-1,1])s.sign("BEACH BRAWL",5.6+e*.15,6.6,0,e*half,1.5,"#ffe08a",2.6);s.sign("NO BITING",0,.62,-4.84,Math.PI,.42,"#ffe08a",.6);
  stand(s,0,8.4,Math.PI,11,3);for(const [kind,x,z] of [["gym",7.4,-2.6],["surfer",7.6,.2],["kid",7.2,4.4],["influencer",-3.2,-7],["foodie",.6,-7.4],["tourist",3.8,-7]] as const)s.cast(kind,x,z,0,Math.atan2(-x,-z));
  for(const [kind,x,row] of [["retiree",-3.6,0],["dancer",-1,1],["skater",1.8,0],["suit",4,2]] as const)s.cast(kind,x,8.4+row*.95,0,Math.PI,.5*(row+1));
  s.put("speaker",-6.4,-5.6,.8,{tint:"#24304a"});s.put("speaker",-6.4,5.8,2.2,{tint:"#24304a"});s.put("barrel",7.4,-6,0,{tint:sea});s.glow(0,4.6,0,"#ffd28e",13);
  // Off this one a car clears the ropes and lands facing the way under the pier.
  k.kicker(80,-146,Math.PI-.13,8,12,3);k.kicker(89,-96,.05,8,12,3.1);const u=site(97,-250,0,.5);for(const e of [-1,1])u.sign(e>0?"LOW PIER. DUCK!":"DUCK!",0,5.6,e*12.6,e>0?0:Math.PI,1.1,"#24304a",.8,"#ffd873");for(const z of [-7,7])u.glow(-3,2.6,z,"#ffb35a",12);
  for(const e of [-1,1])for(const x of [90,100])k.block("wall",x,-250+e*11.6,.5,.5,0,-3,4.8).plain=true;
}
// A board beside each small game with the mark to beat on it.
function tally(k:Tools,s:Site,id:string,dx:number,dz:number,turn:number,color:string){
  const p=s.at(dx,dz),u=Math.cos(turn)*1.5,v=-Math.sin(turn)*1.5;for(const e of [-1,1])s.rod([dx+e*u,0,dz+e*v],[dx+e*u,2.1,dz+e*v],.09,"#24304a");
  s.box(dx,1.7,dz,3.9,1.9,.16,color,{turn,soft:true});s.box(dx,3.6,dz,4.1,.14,.4,"#fff1ce",{turn,soft:true});k.spot("score-"+id,p.x,p.z,s.yaw+turn,s.level);
}
// Sugar Hill's outer edge: a padded wall to slide along at any speed, open only where leaving is the idea.
function guard(k:Tools,site:Kit){
  const t=k.tracks.find(o=>o.way.kind==="hill")!,out=t.way.width/2+.9,at=(s:number,side:number)=>{const p=along(t,s);return {...offset(p,p.yaw,side,0),y:p.y,yaw:p.yaw}};
  const laid:{x:number;z:number}[]=[],wall=(a:number,b:number,side:(v:number)=>number)=>{const n=Math.ceil((b-a)/4.4);for(let i=0;i<n;i++){
    const u=a+(b-a)*i/n,v=a+(b-a)*(i+1)/n,p=at(u,side(u)),q=at(v,side(v)),mix=(f:number)=>[p.x+(q.x-p.x)*f,p.z+(q.z-p.z)*f] as const;for(const f of [.25,.75]){const [x,z]=mix(f);laid.push({x,z})}
    k.block("wall",...mix(.5),.9,Math.hypot(q.x-p.x,q.z-p.z),Math.atan2(q.x-p.x,q.z-p.z),Math.min(p.y,q.y)-3,(p.y+q.y)/2+2.2,q.y-p.y).fill="padded";
  }};
  // Each mouth: a short nose on the near side, and a far side that leads a wide rider back in.
  let from=18;for(const [s,a,b,deep,far] of [[105,4,4,2.6,15],[213.5,4.4,4.4,3,21],[331,4,4,2.6,14],[440,4.4,4.4,3,21],[584,4.2,4.2,3,22]]){wall(from,s-a,()=>out);wall(s-a,s-a+1.6,v=>out+(v-s+a)*.85);wall(s+b,s+b+far,v=>out+deep*(1-(v-s-b)/far));from=s+b+far}
  wall(from,t.length-9.4,()=>out);wall(t.length-9.4,t.length-5,v=>out+(v-t.length+9.4)*.14);
  // The first bend throws everyone wide. Walkers slip through where the two walls overlap.
  wall(10,30,()=>-out);wall(28.6,40,v=>-out-(40-v)*.16);wall(40,64,()=>-out);
  // The old fences go, and so does whatever stands where a wall is now.
  for(let i=k.list.length;i--;){const p=k.list[i];if(p.kind==="lamp"||(p.x-hill.x)**2+(p.z-hill.z)**2>25600)continue;const r=(.6+props[p.kind][0])**2;if(p.kind==="fence"&&Math.abs(nearestAlong(t,p).d-out)<.5||laid.some(o=>(o.x-p.x)**2+(o.z-p.z)**2<r))k.list.splice(i,1)}
  // Little ramps let anyone on foot run up and over from outside.
  for(const s of [486,519,552.5]){const e=at(s,out+1.42);site(e.x,e.z,e.yaw,e.y).ramp(0,0,0,1.9,6,2.5,-.26)}
  // A kicker in the outside lane, and a net for whoever keeps going straight.
  const side=4.2,lip=at(377,side),foot=at(370,side),back=at(386,side),top=lip.y+.62,q=offset(lip,lip.yaw,0,-3.5),r=offset(lip,lip.yaw,0,4.5);
  k.kicker(q.x,q.z,lip.yaw,5,7,top-foot.y+.1,foot.y-.1);k.kicker(r.x,r.z,lip.yaw+Math.PI,4.9,9,top-back.y+.1,back.y-.1);
  const w=site(0,0,0,0),ink="#24304a",milk="#fff1ce",party=["#ff6f61",milk,"#2fa6a0","#ffb52e","#ff9ec0"];
  for(let i=0;i<=16;i++){
    const a=at(350+i*4.4,out),b=at(354.4+i*4.4,out);w.rod([a.x,a.y,a.z],[a.x,a.y+5,a.z],.09,ink);w.bit("ball",a.x,a.y+5,a.z,.17,.34,0,"#ffd873",{glow:200});if(i===16)break;
    k.block("wall",(a.x+b.x)/2,(a.z+b.z)/2,.9,Math.hypot(b.x-a.x,b.z-a.z),Math.atan2(b.x-a.x,b.z-a.z),Math.min(a.y,b.y)+1,(a.y+b.y)/2+5,b.y-a.y);
    for(const h of [2.8,3.5,4.2,4.9])w.rod([a.x,a.y+h,a.z],[b.x,b.y+h,b.z],.03,milk);for(const f of [.25,.5,.75])w.rod([a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f+2.15,a.z+(b.z-a.z)*f],[a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f+4.9,a.z+(b.z-a.z)*f],.03,milk);
  }
  const n=at(411.6,out),c=site(n.x,n.z,n.yaw+Math.PI-.35,n.y);c.sign("CAUGHT YOU",0,5.9,.1,0,1.1,ink,1.4,"#ffd34a");c.rod([0,4.9,0],[0,5.6,0],.09,ink);
  for(const [i,s] of [381,387,393,399].entries()){
    const p=at(s,0),c=site(p.x,p.z,p.yaw,p.y),lane=[4,4.3,4.4,4.3][i],high=[2.2,2.4,2.4,2.1][i],sag=(x:number)=>6.4-.96*Math.sin((x+8.3)/16.6*Math.PI);
    for(const x of [-8.3,8.3]){c.rod([x,-.4,0],[x,6.6,0],.11,ink);c.bit("ball",x,6.6,0,.26,.5,0,"#ffd873",{glow:200})}c.wire([-8.3,6.4,0],[8.3,6.4,0]);
    for(let j=0;j<4;j++){const x=-7.4+j*2.075;c.box(x,sag(x)-.6,0,.7,.55,.04,party[(i+j)%5],{soft:true})}
    for(const j of [-1,0,1]){const x=lane+j*1.35,gold=!j&&(i===1||i===2);c.rod([x,high+(gold?.7:.5),0],[x,sag(x),0],.025,milk);c.put(gold?"crate":"melon",x,0,j,{y:high,tint:"#ffd873",size:gold?.8:1.15})}
  }
  const m=at(354,-out-2.2),d=site(m.x,m.z,m.yaw+Math.PI,m.y);for(const x of [-1.7,1.7])d.rod([x,-.4,0],[x,3,0],.1,ink);d.sign("MIND THE MELONS",0,3,.12,0,.75,ink,1.2,"#ffd34a");
}
function rooftop(k:Tools,site:Kit){
  const s=site(71,176,0,k.spots.roof!.y),gold="#ffc93d",ink="#24304a",milk="#fff4e0",teal="#2fa6a0",red="#f0483e",half=Math.PI/2;
  for(const [x,z,q] of [[-16,-16,1.2],[16,-16,1.2],[-16,16,1.2],[16,16,1.2],[-8.4,17,.9],[8.4,17,.9],[-17,-9.6,.8],[-17,9.6,.8],[17,-9.6,.8],[17,7.6,.8]] as const){s.drum(x,0,z,1.9*q,6.4*q,gold,{sides:4,top:0,glow:110,soft:true});const p=s.at(x,z);k.block("wall",p.x,p.z,2.1*q,2.1*q,0,s.level-1,s.level+4*q)}
  for(const [a,b,x,z,u,v] of [[-16,16,-8.4,17,1,.9],[-8.4,17,8.4,17,.9,.9],[8.4,17,16,16,.9,1],[-16,-16,-16,16,1,1],[16,-16,16,16,1,1]])s.wire([a,7.4*u,b],[x,7.4*v,z]);
  for(let i=0;i<24;i++){const a=i*Math.PI/12;s.bit("ball",Math.sin(a)*11.3,.02,Math.cos(a)*11.3,.2,.3,0,i%2?"#ff5a48":milk,{glow:235})}
  for(const e of [-1,1])s.pad(e*2.2,0,1.3,8,red,6,8);s.pad(0,0,3.2,1.3,red,6,8);
  // The frame that holds the letters up.
  for(let x=-14;x<=14;x+=7){s.rod([x,0,-17.4],[x,10.8,-17.4],.12,ink);s.rod([x,0,-15],[x,4,-17.4],.09,ink)}for(const y of [4.1,10.8])s.rod([-14.6,y,-17.4],[14.6,y,-17.4],.1,ink);
  for(const [x,z,w,d] of [[-13,-12.6,7.4,7],[13,-13.4,7,6],[-12.4,13.4,7.6,6.4],[3.3,15,6.4,4.6]])s.deck(x,z,w,d,.17,0);
  // Duke, by Duke.
  s.box(0,0,-13.4,2.6,.9,2,ink);s.box(0,.9,-13.4,2.2,.12,1.6,gold,{soft:true,glow:60});s.sign("ME",0,.46,-12.37,0,.6,"#ffe08a",2);
  for(const e of [-1,1]){s.box(e*.3,1,-13.4,.42,1.05,.5,gold,{soft:true,glow:70});s.box(e*.34,1,-13.3,.46,.2,.76,gold,{soft:true,glow:70})}
  s.box(0,2,-13.4,1.3,1.15,.76,gold,{glow:70});s.box(0,2.2,-13,.34,.8,.06,milk,{soft:true,glow:90});s.box(0,3.2,-13.4,.72,.74,.7,gold,{soft:true,glow:80});s.box(0,3.84,-13.44,.84,.26,.84,"#ffe08a",{soft:true,glow:110});s.box(.12,3.98,-13.2,.6,.2,.5,"#ffe08a",{soft:true,glow:110});
  s.rod([.72,3,-13.4],[1.5,4.2,-13],.2,gold,70);s.rod([-.72,3,-13.4],[-1.2,2.45,-13.3],.2,gold,70);s.rod([-1.2,2.45,-13.3],[-.64,2.2,-13],.18,gold,70);
  // Where the lift comes up.
  s.box(15.6,0,0,2.6,2.9,3.8,"#7a6250");s.box(15.6,2.9,0,3,.2,4.2,gold,{soft:true,glow:60});for(const e of [-1,1]){s.box(14.28,.02,e*.56,.06,2.4,1.08,"#d8cfc0",{soft:true});s.box(14.26,0,e*1.24,.12,2.6,.2,gold,{soft:true,glow:60})}s.box(14.24,2.5,0,.14,.16,2.7,gold,{soft:true,glow:60});s.box(15,3.1,0,.2,.9,2.4,ink,{soft:true});s.sign("LIFT",14.88,3.56,0,-half,.8,"#ffe08a",2.4);s.glow(12.6,2.4,0,"#ffd08a",9);
  // A tub that glows, a bar that never closes, and somewhere to lie down.
  s.drum(-13,0,-12.4,2.5,.95,"#b9794c",{sides:14});s.drum(-13,.95,-12.4,2.6,.12,milk,{sides:14,soft:true});s.pad(-13,-12.4,4.5,4.5,"#a9ecf2",8,55,0,14);s.put("duck",-12.4,-12,.6,{y:1.05,size:.6});s.glow(-13,2,-12.4,"#5fe3ff",11);
  s.box(-12.4,0,12.6,4.6,1.1,.9,"#7b3f8c");s.box(-12.4,1.1,12.6,4.9,.14,1.2,gold,{soft:true,glow:60});s.box(-12.4,.12,12.1,4.4,.1,.06,"#ff7fc4",{soft:true,glow:230});s.box(-12.4,0,15.1,4.6,2.5,.5,ink);for(const [y,n] of [[1.2,7],[1.9,6]])for(let i=0;i<n;i++)s.box(-12.4+(i-(n-1)/2)*.6,y,14.78,.2,.46,.16,["#5fe3ff","#ff7fc4","#ffe08a","#8ccf5a"][(i+n)%4],{soft:true,glow:190});
  for(let i=-1;i<2;i++){s.drum(-12.4+i*1.4,0,11.2,.12,.7,ink,{sides:6,soft:true});s.drum(-12.4+i*1.4,.7,11.2,.36,.16,red,{sides:10,soft:true})}s.sign("DUKE'S. NOT YOURS.",-12.4,3.1,14.8,Math.PI,.62,"#ffd0e4",2.6,ink);s.glow(-12.4,2.2,12.4,"#ff7fc4",11);
  for(const [x,z,t] of [[12,-14,.1],[14.6,-13.4,-.1],[4.4,15,Math.PI],[2.2,15,Math.PI]] as const)s.put("lounger",x,z,t,{y:0,tint:x>5?teal:red});s.put("parasol",13.3,-15.2,0,{y:0,tint:"#ffb52e"});s.put("parasol",3.3,16.2,0,{y:0,tint:"#ff7fa5"});s.glow(13,2.4,-12,"#ffd08a",9);
  // The quick way down, with something to ride.
  s.ramp(14.4,12.4,half,3.4,7,2.6);s.sign("NO DIVING",14.6,1.1,10.66,Math.PI,.8,milk,1.4,red);const p=s.at(6.6,12.6);k.car("bmx",p.x,p.z,half,"#4fe3ff",{y:s.level});
}
export function extras(k:Tools){
  const site=kit(k),red="#ff6f61",sea="#2fa6a0",sun="#ffb52e",milk="#fff1ce",ink="#24304a",pale="#f3dca6",gold="#ffd873";
  const wipe=(x:number,z:number,r:number)=>{for(let i=k.list.length;i--;){const p=k.list[i],d=p.x-x;if(d<r+2&&d>-r-2&&p.kind!=="lamp"&&p.kind!=="signal"&&p.kind!=="buoy"&&p.kind!=="pin"&&d**2+(p.z-z)**2<(r+props[p.kind][0])**2)k.list.splice(i,1)}};
  const aside=(x:number,z:number,r:number)=>{for(const t of k.tracks){if(t.way.kind==="bridge")continue;const n=nearestAlong(t,{x,z}),p=along(t,n.s),f=(t.way.width/2+r)/(n.d||1);if(f>1){x=p.x+(x-p.x)*f;z=p.z+(z-p.z)*f}}return [x,z] as const};
  rooftop(k,site);guard(k,site);
  // Long jump: a run, a ramp and numbers on the grass.
  const j=site(197,200,0,1.2);for(let z=-44;z<62;z+=4){const p=j.at(0,z);wipe(p.x,p.z,5.6)}
  j.pad(0,-24,7,36,"#e8c98f",6,1);j.ramp(0,0,0,8,11,2.6);for(const [i,d] of [20,30,40,50].entries()){j.pad(0,5.5+d,9,.6,i%2?milk:red,6,2);for(const e of [-1,1]){j.rod([e*5.2,0,5.5+d],[e*5.2,1.3,5.5+d],.06,ink);j.sign(String(d),e*5.2,1.5,5.5+d,Math.PI,.8,ink,.6,gold,{wide:1.2})}}
  for(const e of [-1,1]){j.rod([e*5.4,0,-9],[e*5.4,5.6,-9],.14,sea);j.bit("ball",e*5.4,5.6,-9,.3,.6,0,gold,{glow:200})}j.box(0,4.3,-9,11,1.3,.2,sea,{soft:true});for(const e of [0,Math.PI])j.sign("LONG JUMP",0,4.95,e?-9.14:-8.86,e,1.05,milk,1.6);
  j.car("moto",-.6,-39,0,sun);j.car("buggy",2.8,-40,0,red);tally(k,j,"air",8.6,-11,Math.PI,sea);k.spot("jump",197,163,0,1.2);j.hide(0,37,.6);j.cast("retiree",7.4,24,0,-half);j.cast("kid",-7.2,31,4);j.cast("influencer",7.8,-3,0,-half);j.glow(0,3,-9,"#ffd28e",11);
  // Castle cup: the big one has a way up, the small ones have a short future.
  const c=site(195,287,-half,1.2);wipe(195,287,14);c.drum(0,0,0,3.4,2.2,"#e9c885",{sides:10,top:3.1});c.drum(0,2.2,0,1.9,1.1,"#f3dca6",{sides:10});c.drum(0,3.3,0,2.1,.24,"#e9c885",{sides:10,soft:true});
  for(const a of [-1,1])for(const b of [-1,1]){c.drum(a*3.1,0,b*3.1,.95,2.9,pale,{sides:8});c.drum(a*3.1,2.9,b*3.1,1.15,1.3,red,{sides:8,top:.05,soft:true});c.rod([a*3.1,4.1,b*3.1],[a*3.1,5.2,b*3.1],.04,milk);c.box(a*3.1+.4,4.8,b*3.1,.8,.4,.04,a*b>0?sun:sea,{soft:true})}
  c.ramp(0,-6.4,0,4,6.4,2.2);c.hide(0,0,3.3);for(let i=0;i<9;i++){const a=i*.7;if(Math.abs(Math.sin(a/2))>.98)continue;c.put("castle",Math.sin(a)*9.4,Math.cos(a)*9.4,a,{size:.9+(i%3)*.3})}
  for(const e of [-1,1])c.rod([e*2.8,0,-11.4],[e*2.8,3.6,-11.4],.1,ink);c.sign("CASTLE CUP",0,3.1,-11.4,Math.PI,1,ink,.6,sun,{wide:5.4});c.cast("retiree",3.6,-10.2,0,.4);c.cast("kid",-6,6.6,3);c.cast("foodie",6.6,-6,0,-1);c.cast("tourist",-8,-6,2);
  // A boat that got all the way up the beach. Nobody has filed the paperwork.
  const w=site(190,142,.5,1);wipe(190,142,12);
  const side=(z:number)=>3*Math.sqrt(Math.max(.04,1-(Math.max(-3,z)/11)**2)),rib=(e:number,z:number,y:number)=>[e*side(z)*(.72+y*.12),y,z];
  w.rod([0,.1,-10],[0,.1,10.6],.22,"#8a5a3c");w.rod([0,.1,10.6],[0,3.4,12.2],.2,"#8a5a3c");for(let z=-10;z<=10;z+=2)for(const e of [-1,1]){w.rod([0,.1,z],rib(e,z,1),.12,"#8a5a3c");w.rod(rib(e,z,1),rib(e,z,2.5),.12,"#8a5a3c")}
  for(const e of [-1,1])for(const [i,y] of [.7,1.2,1.7,2.2,2.6].entries())for(let z=-10;z<10;z+=2)if((z*7+i*5+(e>0?3:0))%11>(z<-1?-9:e>0?5:-2))w.rod(rib(e,z,y),rib(e,z+2,y),.15,i%2?"#c07a4a":red);
  w.deck(0,-6.4,5.4,7.4,1.9,1.5);w.ramp(0,1.4,Math.PI,2.6,8.2,1.9);w.box(0,1.9,-9,4.6,1.5,.3,milk);w.sign("S.S. REFUND",0,1.4,-10.4,Math.PI,.9,milk,.8,ink,{wide:5});w.rod([0,1.5,-3.4],[1.9,10.4,-1.6],.2,"#8a5a3c");w.rod([-1.4,7.4,-2.6],[4.4,8.2,-2],.1,"#8a5a3c");w.box(2.9,8.6,-2,2,1.3,.05,ink,{soft:true});
  w.box(-1.4,1.9,-7.6,1.3,.7,.9,"#8a5a3c");w.box(-1.4,2.6,-7.6,1.1,.16,.7,gold,{soft:true,glow:120});w.hide(.8,-7,1.9);w.glow(0,3,-5,"#ffcf7a",9);w.cast("detector",6.6,3,5);w.cast("retiree",-6,-5,0,.8);w.cast("tourist",5.4,-9,3);
  const f=site(192,322,0,.9);f.car("jetski",7,4,half,sun,{y:0});f.hide(0,0);f.put("flamingo",1.4,.6,.4);f.put("flamingo",-1.2,.9,-.5);
  // Up on the kerb, over the ramp, box at the end of the flight.
  for(const [x,z,yaw] of [[16.1,-222,0],[16.1,284,0],[-98,416,0],[-207.6,-378,0],[-393.8,364,.27],[8.6,-526.5,-2.42],[-399.6,104,.1],[-70,543.8,1.54],[401.4,-32.8,2.44]]){const s=site(...aside(x,z,2.6),yaw);for(const d of [-6,0,6,12,17]){const p=s.at(0,d);wipe(p.x,p.z,2.4)}s.ramp(0,0,0,3.4,5.2,1.35);s.hide(0,13,2.2);for(const e of [-1,1])s.put("cone",e*2.1,-2.8)}
  for(const [i,[x,z]] of [[16.4,-95.2],[16.4,-138],[16.4,462],[39.6,-430],[-98,-397],[-207.6,-474],[-397.4,-14],[-406.4,236],[-337,-530],[-17,-308],[-32,-39.6],[113.4,-412],[124,-231],[-300.5,-105],[-196.6,-38.8],[-289,-33.8],[-338,-173],[-215.4,-174.6],[-374.8,-98],[-290.6,-187.4],[-218.5,-41],[-170,-96.2],[-307,-143],[-246.4,-144.6],[-98,-147],[-82,214],[-357,-428],[-401.4,163],[16.4,80],[16.4,-340],[-201.5,3],[-271.4,24],[-237,-428],[-38,221.2]].entries()){
    const s=site(...aside(x,z,2),i);wipe(s.at(0,0).x,s.at(0,0).z,1.6);if(i%3===0){s.box(0,0,0,1.5,1,1.5,"#d99a62");s.box(0,.4,0,1.56,.16,1.56,"#c07a4a",{soft:true});s.hide(0,0,1);s.put("crate",1.6,.4,.3)}else{s.hide(0,0);if(i%3===1){s.put("flower",1.5,0);s.put("flower",-1.5,0)}else{s.put("cone",1.2,.5);s.put("cone",-1.1,.7);s.put("cone",0,-1.3)}}
  }
  for(const [m,x,z,yaw,tint] of [["moto",16.4,-385,.2,red],["bmx",16.4,36,.3,sun],["bmx",16.4,400,-.2,sea],["moto",-98,123,.1,"#2a9d8f"],["bmx",-98,468,.4,red],["moto",-416.6,-394,-.1,sun],["bmx",-320,1.4,1.2,"#4fe3ff"],["moto",-185.4,-563.1,-1.5,sea],["bmx",12,221.1,-1.5,red],["bmx",16.4,166,.2,sun]] as const){const p=aside(x,z,1.4);wipe(...p,1.8);k.car(m,...p,yaw,tint)}
  // Someone's whole holiday, one lay-by at a time.
  const h=site(-424.5,-267,half);wipe(-424.5,-267,7);h.car("camper",-3.4,0,0,"#33a7a0");h.put("cafe",1.6,.6);h.put("chair",.2,1.4,2);h.put("chair",3,1.2,-2);h.cast("retiree",.4,2.4,0,2);h.rod([2.6,.1,-2.4],[3.6,.3,-2],.12,"#8a5a3c");h.rod([3.4,.1,-2.6],[2.8,.3,-1.8],.12,"#8a5a3c");h.bit("ball",3.1,.2,-2.2,.3,.7,0,"#ff9a4a",{glow:250});h.glow(3.1,.8,-2.2,"#ff9a4a",9);h.hide(4.6,1);
  const v=site(-122,-564,0);wipe(-122,-564,6);v.car("pickup",-3,0,half,red);v.put("stall",2.6,0);for(let i=0;i<5;i++)v.put("melon",.6+i*.8,1.7+(i%2)*.4);v.sign("MELONS. MOSTLY.",2.6,3,.5,0,.7,ink,.6,"#9ad16a",{wide:4.4});for(const x of [1.1,4.1])v.rod([x,0,.4],[x,3.4,.4],.06,ink);v.cast("foodie",3,2.6,0,Math.PI);v.hide(6,.6);
  const a=site(466,-37,half);wipe(466,-37,4);a.car("cart",0,-1.6,0,milk);a.put("cone",2.2,.6);a.put("cone",-2.2,.6);a.hide(0,1.6);
  // Halfway along the pier, where the band plays for whoever is walking past.
  const b=site(190,-243.9,Math.PI,k.tracks.find(t=>t.way.id==="pier")!.y[40]);wipe(b.at(0,0).x,b.at(0,0).z,4);b.pad(0,0,6,3.4,red,6,2);b.put("speaker",-2.7,-.8,.3,{y:0});b.put("speaker",2.7,-.8,-.3,{y:0});b.put("drum",-.9,-.6,0,{tint:sun,y:0});b.put("drum",.1,-.8,0,{tint:milk,y:0});b.cast("dancer",1.4,-.2,0,0,0);b.cast("mime",-1.8,.3,0,0,0);b.hide(3.9,.6);b.glow(0,2.6,0,"#ff9ec0",10);
  // The best seat for the jump over the pier.
  site(103,-252.4,Math.PI,b.level).cast("influencer",0,0,0,0,0);
  tally(k,site(88,-430,0,1.2),"bowl",0,0,0,red);tally(k,site(75.2,-178.6,0,1.2),"box",0,0,-half,sea);tally(k,site(43.6,-484),"flat",0,0,Math.PI,sun);tally(k,site(118.5,381.6),"buoy",0,0,Math.PI,"#3a6fd0");tally(k,site(468,-114),"sky",0,0,half,"#9a6be0");
  k.spot("flat",28,-496,0,1.2);k.spot("buoys",108,392,0);
}
// Crown Tower's front garden, tiled like a chessboard and gold wherever it can be.
function plaza(site:Kit){
  const s=site(71.5,175.5);s.pad(0,0,56,84,"#f4d9bd",4);s.pad(0,-30,30,18,"#fff1ce",6,1.6);s.pad(0,-30,28.6,16.6,"#f4d9bd",4,2.2);
  for(const e of [-1,1]){s.pool(0,e*31.5,13,13,18,3,true);s.drum(0,0,e*31.5,2,1.1,"#fff1ce",{sides:14});s.drum(0,1.1,e*31.5,.5,1.8,"#fff1ce");s.drum(0,2.9,e*31.5,1.7,.3,"#ffd873",{sides:14});if(e>0){s.drum(0,3.2,e*31.5,.3,1.4,"#fff1ce");s.drum(0,4.6,e*31.5,.9,.24,"#ffd873");}for(const x of [-20,20]){s.rod([x,0,e*38],[x,11,e*38],.12,"#fff1ce");s.box(x+1.4,8.8,e*38,2.7,1.8,.06,e>0?"#ff6f61":"#2fa6a0",{soft:true});s.box(x,10.9,e*38,.4,.4,.4,"#ffd873",{soft:true,glow:180})}s.glow(0,2,e*27,"#ffd28e",14)}
  // Duke, larger than life, which is how he asked for it.
  const d=site(71.5,144,Math.PI);d.drum(0,3.2,0,1.3,1,"#fff1ce",{soft:true});for(const e of [-1,1]){d.box(e*.42,4.2,0,.6,1.9,.7,"#e2a52e",{soft:true});d.rod([e*.9,7.5,0],[e*2.1,9.4,.1],.3,"#ffc22e")}d.box(0,6.1,0,1.7,2,.95,"#ffc22e",{soft:true});d.bit("ball",0,8.1,.05,.7,1.4,0,"#ffd873");d.box(0,9.1,-.05,1.1,.45,1.2,"#ffe9a8",{soft:true});d.box(0,8.8,.7,.95,.22,.12,"#24304a",{soft:true});d.sign("MODEST",0,2.35,.75,0,.62,"#24304a",.6,"#ffd873");
  for(const x of [-24,24])for(const e of [-1,1])hedges(s,x,e*24,x,e*36);for(const [x,z] of [[-12,-38],[12,-38],[-12,38],[12,38]])s.put("flower",x,z,0,{size:1.2});palms(s,[[-25,-39],[25,-39],[-25,39],[25,39],[25,0],[25,14],[25,-14]]);
  s.car("convertible",14,-24,half,"#ffc22e");s.car("coupe",-12,25,-half,"#24304a");s.cast("suit",8,-26,3);s.cast("mime",-8,-26,1);s.cast("tourist",4,-37,2);s.cast("preacher",-9,27,3);s.cast("influencer",10,37,0,Math.PI);s.ramp(-14,33,-half,6,8,2.4);for(const [x,z] of [[18,30],[21,-32]])s.put("cafe",x,z);
}
// A roof run: up the ramp, plank on one side, leap on the other, then a flight over the street or a slope back down.
function run(k:Tools,site:Kit,x:number,z:number,yaw:number,rows:number,shops:string[][]){
  const s=site(x,z,yaw,1.2),top=7.8,deck=top+.32,up=site(x,z,yaw,s.level+deck),long=rows*41+24,a=s.at(-43,1),b=s.at(43,-long),end=-(rows*41+23);
  k.claim(Math.min(a.x,b.x),Math.min(a.z,b.z),Math.max(a.x,b.x),Math.max(a.z,b.z));
  for(let i=0;i<rows*2;i++){
    const e=i%2?1:-1,dz=-46-Math.floor(i/2)*41,dx=e*24,[name,coat]=shops[i],roof=site(s.at(dx,dz).x,s.at(dx,dz).z,yaw,up.level);
    k.dressed.add(s.raise("shop",dx,dz,34,36,top,e*half,coat,name));s.sign(name.toUpperCase(),dx+e*18.8,4.35,dz,e*half,1.15,"#fff0c2",1.6,["#b3372f","#1f6f73","#24304a"][i%3],{wide:26});s.glow(dx+e*21,3,dz,"#ffb35a",10);
    for(const f of [-1,1])s.bit("mural",dx,.2,dz+f*17.12,30,6.8,0,"#ffffff",{sides:i+(f<0?2:0),turn:f>0?0:Math.PI});
    roof.pad(0,0,34.6,32.6,["#d98b6a","#5fa79f","#e6c27a"][i%3],[4,5,6][i%3],1);
    // Arrows down the racing line.
    for(const f of [-9,0,9])for(const t of [-1,1])roof.pad(t*.9,f,.7,3,"#fff7e8",6,2,t*.6);
    top4(roof,i,e);
  }
  s.ramp(0,-17,Math.PI,11.8,34,deck);s.deck(0,-48.5,12.4,29,deck,deck-.8);s.sign("ROOF RUN",0,2.2,2.2,0,1.2,"#ffe08a",2,"#24304a");for(const e of [-1,1]){s.rod([e*2.6,0,2],[e*2.6,2.8,2],.08,"#24304a");s.put("cone",e*6.6,1.4)}
  up.deck(-20,-66.5,12,8.4,.02,-.3);up.ramp(20,-57,Math.PI,13,10,1.9);
  if(rows>2){up.ramp(-22,-98,Math.PI,13,10,1.9);up.deck(20,-107.5,12,8.4,.02,-.3);up.deck(0,-87,13,5,.02,-.3);for(const e of [-1,1])up.ramp(e*22,end+7.4,Math.PI,13,12,3)}
  else{up.deck(0,-66.5,12.4,7.2,0,-.8);s.ramp(0,-87,0,11.8,34,deck);up.deck(10,-96,9,5,.02,-.3);up.deck(-10,-96,9,5,.02,-.3)}
  // Back alleys, wide enough for a car and full of rubbish worth hitting.
  for(let q=1;q<rows;q++)for(const [dx,kind] of [[-33,"crate"],[-31.8,"crate"],[-14,"bin"],[-7,"cone"],[12,"barrel"],[13,"barrel"],[31,"crate"],[34,"bin"]] as [number,PropKind][])s.put(kind,dx,-25.5-q*41+(dx%2?1.6:-1.4),dx);
  for(const dx of [-37,37])for(const dz of [-6,-18])s.put("tree",dx,dz);for(const dx of [-30,-18,18,30])s.put(dx%4?"cafe":"flower",dx,-22);for(const dx of [-10,10])s.put("bench",dx,-24);
  const l=s.at(-25,-11),r=s.at(25,-11);truck(site,l.x,l.z,yaw,rows>2?"BAO DOWN":"SOUP DREAMS",rows>2?"#ff9ec0":"#ff6f61","#24304a");truck(site,r.x,r.z,yaw,rows>2?"TACO VOLCANO":"DR. DONUT",rows>2?"#ffb52e":"#4fbdb4","#b3372f");
  up.hide(rows>2?24:-34,rows>2?-87:-96);
}
// Something different on every roof along a run, kept clear of the racing line down the middle.
function top4(s:Site,i:number,e:number){
  if(i===2){s.pool(-e*-10,0,8,13,0,3);s.put("duck",e*10,3);for(let j=0;j<3;j++)s.put("lounger",e*15.4,-4+j*2.8,-half*e);s.put("parasol",e*15.6,5);s.cast("dancer",e*5.6,-8,0,1,0);s.cast("influencer",e*6,9,0,2,0)}
  else if(i===1||i===5)garden(s,e*11,0,9,22);
  else if(i===3){for(const z of [-8,-2,4])line(s,e*6.5,z,e*16,z);s.put("chair",e*12,9,1)}
  else tank(s,e*12,-6);
  cooler(s,e*11,i===0||i===4?7:-13);s.put("crate",-e*12,12);s.put("crate",-e*13.2,12.6);s.put("drum",-e*12,-12);
}
function tank(s:Site,x:number,z:number){for(const a of [-1,1])for(const b of [-1,1])s.rod([x+a*1.2,0,z+b*1.2],[x+a,1.7,z+b],.11,"#24304a");s.drum(x,1.6,z,1.7,2.7,"#b9794c",{sides:10});for(const y of [2,3.6])s.drum(x,y,z,1.76,.16,"#24304a",{sides:10,soft:true});s.drum(x,4.3,z,1.95,1.1,"#ff6f61",{top:.1,sides:10,soft:true})}
function cooler(s:Site,x:number,z:number){s.box(x,0,z,2.4,1.3,1.8,"#c3ced3");s.drum(x,1.3,z,.7,.14,"#24304a",{sides:10,soft:true});s.box(x-1.9,.1,z,1.4,.5,.5,"#9fb0b8",{soft:true})}
function line(s:Site,x0:number,z0:number,x1:number,z1:number){for(const [x,z] of [[x0,z0],[x1,z1]]){s.rod([x,0,z],[x,2.4,z],.07,"#fff1ce")}s.rod([x0,2.3,z0],[x1,2.3,z1],.02,"#fff1ce");const n=Math.max(2,Math.floor(Math.hypot(x1-x0,z1-z0)/1.5)),turn=Math.atan2(z0-z1,x1-x0);for(let i=0;i<n;i++){const t=(i+.5)/n,h=i%3?1.2:.8;s.box(x0+(x1-x0)*t,2.3-h,z0+(z1-z0)*t,i%3?.95:.6,h,.05,party[(i*2+n)%5],{turn,soft:true})}}
function garden(s:Site,x:number,z:number,w:number,d:number){s.pad(x,z,w,d,"#6fb287",6,2);s.pad(x,z,1.4,d,"#f0d3ad",5,3);for(const a of [-1,1]){for(let i=0;i<Math.floor(d/4.4);i++)s.put("hedge",x+a*(w/2-.6),z-d/2+2.2+i*4.4,half);s.put("flower",x+a*w*.24,z+a*d*.22)}s.put("tree",x-w*.24,z+d*.2,1,{size:.6});s.put("bench",x+w*.2,z-d*.3,-half)}
// Every other flat roof gets a stair hut and one good reason to land on it.
export function tops(k:Tools,list:Building[]){
  const site=kit(k);
  for(const b of list){
    const lift=b.style==="shop"?.32:b.style==="deco"?.4:0;if(!lift||k.dressed.has(b)||b.w<8||b.d<8)continue;
    const s=site(b.x,b.z,b.yaw,b.base+b.h+lift),w=b.w-1.6,d=b.d-1.8,n=b.seed,q=n%2?1:-1,kind=Math.floor(n/2)%6,hx=q*(w/2-1.5),hz=1.5-d/2,x=-q*w*.2;
    s.pad(0,0,w,d,["#d98b6a","#e6c9a0","#6fa9a2","#cbbfb4","#c98f9c"][n%5],[4,5,5,2,6][n%5],1);
    s.box(hx,0,hz,2.5,2.4,2.5,b.color);s.box(hx,2.4,hz,2.9,.2,2.9,"#fff1ce",{soft:true});s.bit("pane",hx,.05,hz+1.28,1.1,1.95,0,"#24304a");
    if(kind===0)tank(s,x,-d*.18);
    else if(kind===1&&w>13&&d>13){s.pool(x*.7,d*.06,Math.min(7,w*.4),Math.min(9,d*.45),0,3);for(let i=0;i<3;i++)s.put("lounger",q*w*.24,d*.06-2.6+i*2.6,-half*q);s.put("parasol",q*w*.36,d*.06)}
    else if(kind===2||kind===1)garden(s,x*.6,d*.08,Math.min(8,w*.5),d*.6);
    else if(kind===3){for(const z of [-.1,.12,.32])line(s,-w*.36,z*d,w*.2,z*d);s.put("chair",w*.3,d*.2,1)}
    else if(kind===4){for(let i=0;i<Math.min(4,Math.floor(d/3.4));i++)for(const a of [-.22,.12])s.bit("wedge",a*w,.05,d*.38-i*3,w*.28,1,1.7,"#2f5fb0");cooler(s,x,hz+.6)}
    else{cooler(s,x,-d*.2);cooler(s,x+q*3.4,-d*.2);s.box(x,.1,d*.12,.7,.7,d*.4,"#9fb0b8",{soft:true});s.rod([x,0,d*.38],[x,6.5,d*.38],.07,"#d5563f");s.box(x,6.4,d*.38,.3,.3,.3,"#ff3b2f",{soft:true,glow:240})}
    for(const a of [.3,.42]){s.drum(-q*w*a,0,d*.42,.34,.12,"#6d767c",{sides:8,soft:true});s.drum(-q*w*a,.1,d*.42,.2,.62,"#b9c0c2",{sides:8,soft:true});s.drum(-q*w*a,.72,d*.42,.42,.2,"#a9b1b4",{top:.12,sides:10,soft:true})}
  }
}
// Gull Gas and the Flamingo Motel, on the first corner off the beach.
function corner(k:Tools,site:Kit){
  k.claim(-79,-489,13,-431);const s=site(-12,-460);
  s.pad(0,0,50,57,"#d8cabb",5);s.box(3,5,6,25,.9,13.4,"#f0483e");s.box(3,5.3,6,25.3,.34,13.7,"#fff1ce",{soft:true,glow:70});
  for(const x of [-6.5,12.5]){s.box(x,0,6,.6,5,.6,"#fff1ce");s.pad(x+(x<0?3.5:-3.5),6,1.7,9,"#fff4e0",6,2);for(const z of [3,9])s.put("pump",x+(x<0?3.5:-3.5),z,half);for(const z of [2.5,9.5])s.box(x+(x<0?6:-6),4.88,z,2.6,.12,1.1,"#fff1ce",{soft:true,glow:240})}
  s.sign("GULL GAS",3,5.45,12.9,0,1.25,"#fff7e8",2.2);s.sign("GULL GAS",3,5.45,-.9,Math.PI,1.25,"#fff7e8",2.2);s.sign("GULL GAS",15.8,5.45,6,half,1.25,"#fff7e8",2.2);
  s.box(21,0,23,.7,9,.7,"#2fa6a0");s.box(21,6.4,23,4.8,3.6,.7,"#24304a",{soft:true});for(const e of [0,Math.PI]){s.sign("GULL",21,9.1,23+(e?-.4:.4),e,1.5,"#ffe08a",2.6);s.sign("5.10",21,7.4,23+(e?-.4:.4),e,1.3,"#ff5f57",2.8)}
  s.raise("shop",-15,-15,17,11,4.4,0,"#57b0a8");s.sign("SHUT TILL SUMMER",-15,4.2,-8.7,0,1.05,"#fff0c2",1.5,"#b3372f");
  // Straight through the car wash.
  for(const x of [-3,3])s.box(9+x,0,-15,.6,3.8,15,"#3a6fd0");s.box(9,3.8,-15,6.6,.6,15,"#fff1ce");for(let i=0;i<5;i++)for(const x of [-1,1])s.drum(9+x*2.66,.1,-20+i*2.6,.34,3.2,["#ff7fa5","#ffb52e","#4fe3ff"][i%3],{soft:true,glow:i%2?90:0});
  for(const e of [0,Math.PI])s.sign("CAR WASH",9,5.1,-15+(e?-7.7:7.7),e,1.1,"#4fe3ff",2.4,"#24304a");s.bit("ball",9,4.6,-15,1.1,1.9,0,"#bff4ff",{glow:120});s.glow(9,3,-15,"#8fd8ff",12);s.glow(3,4,6,"#fff0c4",16);
  s.car("pickup",1,6,0,"#2fa6a0");s.car("wagon",9,-3.4,0,"#ffb52e");s.ramp(-21,8,Math.PI,6,10,2.6);s.hide(3,6,5.9);
  for(const [x,z] of [[-22,-6],[-22,-4.6],[20,-24],[21.4,-24],[-4,-22]])s.put("tyres",x,z);for(const [x,z] of [[-4,-20],[-3,-20],[-23,-24],[-22,-23]])s.put("drum",x,z);hedges(s,-23,27,8,27);palms(s,[[23,-10],[23,4],[-24,20]]);s.cast("retiree",-10,-7,3);
  const m=site(-60,-460);m.pad(0,0,39,57,"#eccbb4",5);
  const w=site(-74,-461,half);w.box(0,0,0,50,6.6,9,"#ff9ec0");w.box(0,6.6,0,50.6,.4,9.6,"#fff1ce");w.box(0,3.2,5.6,50,.24,2.4,"#fff1ce");
  for(let i=0;i<9;i++)for(const y of [0,3.4]){const x=(i-4)*5.4;w.bit("pane",x-1,y+.05,4.54,1.1,2.4,0,["#2fa6a0","#ffb52e","#ff6f61"][i%3]);w.bit("pane",x+.9,y+.9,4.54,1.9,1.4,0,(i*7+y)%3<1?"#ffd28e":"#24506e",{glow:(i*7+y)%3<1?120:16});if(!y&&i)w.box(x-2.7,0,6.6,.16,3.2,.16,"#fff1ce",{soft:true})}
  w.rail(0,6.7,50,half,3.44);w.ramp(21,7.8,half,2,9,3.4);w.rod([-8,7,1],[-8,9,1],.1,"#24304a");w.rod([8,7,1],[8,9,1],.1,"#24304a");w.sign("FLAMINGO MOTEL",0,9,1.2,0,2,"#ff5fa8",3,"#24304a");w.hide(14,0,7);w.glow(0,5,9,"#ff9ad0",16);
  m.pool(3,-6,11,17);m.put("duck",2,-10,.8);m.put("duck",5,-1,2.4,{size:.8});for(let i=0;i<5;i++){m.put("lounger",11.4,-13+i*3.2,-half);if(i%2)m.put("parasol",12.6,-11.6+i*3.2)}hedges(m,15,-18,15,6);palms(m,[[-5,-17],[-5,5],[12,8],[16,-24],[-5,22]]);
  m.box(17,0,24,.4,8,.4,"#ffb52e");m.box(17,4.6,24,4.6,3.4,.6,"#24304a",{soft:true});for(const e of [0,Math.PI]){m.sign("MOTEL",17,7.1,24+(e?-.36:.36),e,1.35,"#ff5fa8",3);m.sign("VACANCY",17,5.4,24+(e?-.36:.36),e,.8,"#4fe3ff",2.6)}
  m.car("convertible",-3,14,half,"#ff7fa5");m.car("camper",0,20,half,"#ffb52e");m.car("moto",-5,26,1.2,"#f0483e");m.cast("influencer",9,-14,0,-half);m.cast("tourist",8,4,5);m.cast("dancer",-1.6,3.2,0,1);
}
// North of the hill: crazy golf on one side, courts on the other.
function meadow(k:Tools,site:Kit){
  k.claim(-384,-289,-208,-222);const s=site(-340,-257),grass="#69b88c",rim="#fff4e0";
  s.pad(0,0,70,58,"#e9c9a2",2);
  const green=(x:number,z:number,w:number,d:number,turn=0,round=0)=>{s.pad(x,z,w+.9,d+.9,rim,6,1.6,turn,round);s.pad(x,z,w,d,grass,6,2.6,turn,round)};
  const cup=(x:number,z:number,c:string)=>{s.pad(x,z,.7,.7,"#24304a",6,3,0,10);s.rod([x,0,z],[x,2.6,z],.05,"#fff1ce");s.box(x+.6,1.9,z,1.1,.7,.05,c,{soft:true})};
  green(-22,14,6,24);cup(-22,4,"#f0483e");green(-4,16,16,6);green(1,8,6,18);cup(1,2,"#ffb52e");green(20,14,14,14,0,12);cup(20,14,"#3a6fd0");green(-18,-16,22,7);cup(-27,-16,"#ff7fa5");green(12,-15,8,22);cup(12,-23,"#9a6be0");green(27,-14,6,26);cup(27,-25,"#f0483e");
  // Windmill, pineapple, volcano and a very hungry shark.
  s.drum(-12,0,-3,3.4,9.5,"#fff4e0",{top:2.3});s.drum(-12,9.5,-3,2.7,2.4,"#f0483e",{top:.3,soft:true});for(let i=0;i<4;i++){const a=i*half+.4,x=Math.cos(a),y=Math.sin(a);s.rod([-12,8.4,0],[-12+x*6.4,8.4+y*6.4,.1],.13,"#24304a");for(let j=1;j<6;j++)s.rod([-12+x*j*1.1-y*.1,8.4+y*j*1.1+x*.1,.05],[-12+x*j*1.1-y*1.5,8.4+y*j*1.1+x*1.5,.05],.16,j%2?"#ff7fa5":"#fff7e8")}s.bit("ball",-12,7.8,-.2,.7,1.2,0,"#ffb52e");s.bit("pane",-12,0,.36,1.5,2.4,0,"#2fa6a0");
  s.bit("ball",20,.5,20,2.2,5.2,0,"#ffb52e",{sides:9});for(let i=0;i<7;i++){const a=i*.9;s.rod([20,5.3,20],[20+Math.sin(a)*1.7,8,20+Math.cos(a)*1.7],.28,"#3f8f74")}s.box(20,0,20,3,5,3,"#ffb52e",{soft:false});
  s.drum(32,0,8,5,5.4,"#b9674a",{top:1.7,sides:9});s.drum(32,5.4,8,1.4,.3,"#ff7a2e",{glow:235,soft:true});for(let i=0;i<3;i++)s.rod([32+Math.sin(i*2.1)*1.6,5.5,8+Math.cos(i*2.1)*1.6],[32+Math.sin(i*2.1)*4.6,.6,8+Math.cos(i*2.1)*4.6],.3,"#ff8a3c",190);s.glow(32,6,8,"#ff8a3c",12);
  s.box(-22,0,9,5,2.6,2.4,"#5b93b5");s.bit("gable",-22,2.6,9,5,2,2.4,"#5b93b5");for(const e of [-1,1])s.box(-22+e*1.4,1.9,10.3,.5,.5,.2,"#fff7e8",{soft:true});for(let i=0;i<5;i++)s.bit("wedge",-24+i,.9,10.2,.7,.7,.4,"#fff7e8");
  s.pool(-30,-4,9,9,10);s.put("duck",-30,-4);s.sign("PUTT PARADISE",0,5.2,-27,Math.PI,1.9,"#ffe08a",2.4,"#1f6f73");for(const x of [-7,7])s.box(x,0,-26.7,.4,6,.4,"#fff1ce");
  hedges(s,-33,28,33,28);hedges(s,-34,-24,-34,26);for(const [x,z] of [[-10,-26],[14,-27],[-28,-26],[33,-26],[8,26],[-13,24]])s.put("flower",x,z);palms(s,[[-6,2],[7,-4],[-32,20],[34,24],[-34,-27]]);
  s.cast("retiree",-19,7,2);s.cast("kid",3,4,3);s.cast("tourist",15,14,2);s.put("ball",4,-20,0,{size:.5,tint:"#fff7e8"});s.hide(-12,-3,11.9);s.ramp(20,-1,Math.PI,6,9,2.4);
  const c=site(-252,-266);c.pad(6,8,76,46,"#d9d2c4",5);const b=site(-272,-262);court(b,15,26,"#ff7a5c","#2fa6a0");hoop(b,0,-14.4,0);hoop(b,0,14.4,Math.PI);b.put("ball",2,3,0,{size:.32,tint:"#ff8a3c"});b.cast("gym",-2,6,4);b.cast("skater",3,-5,4);b.cast("kid",0,1,4);
  const t=site(-240,-262);t.pad(0,0,15,28,"#5a86c9",6,1);t.pad(0,0,9,24,"#e77f97",6,2);for(const e of [-1,1]){t.pad(e*4.5,0,.12,24,"#fff7e8",6,3);t.pad(0,e*12,9,.12,"#fff7e8",6,3);t.pad(0,e*6,9,.12,"#fff7e8",6,3)}t.pad(0,0,.12,12,"#fff7e8",6,3);t.box(0,0,0,11,1,.1,"#fff7e8");t.cast("influencer",1,9,2);t.cast("retiree",-1,-9,2);
  stand(site(-256,-262),0,0,half,20,4);const g=site(-256.4,-262);g.bit("mural",-2.6,.1,0,20,3.6,0,"#ffffff",{sides:2,turn:-half});
  truck(site,-222,-272,-half,"BIG FISH","#4fb3c9","#f0483e");for(const [x,z] of [[-226,-250],[-230,-240],[-262,-240],[-250,-240],[-216,-238]])site(x,z).put("tree",0,0);hedges(site(-248,-241),-30,0,22,0);site(-248,-236).ramp(0,2,Math.PI,8,10,2.6);
}
// The Starlite drive-in and the duck pond, under the south face of the hill.
function drivein(k:Tools,site:Kit){
  k.claim(-384,34,-206,108);const s=site(-338,72);
  s.pad(0,2,74,68,"#8f868c",5);s.box(0,3,-31,31,14.4,1,"#24304a");for(const x of [-12,0,12]){s.box(x,0,-31.6,.9,3,.9,"#24304a");s.rod([x,0,-37],[x,11,-31.6],.22,"#24304a")}
  s.bit("mural",0,3.7,-30.42,29.6,13,0,"#ffffff",{sides:4,glow:150});s.sign("STARLITE",0,18.6,-31,0,2.6,"#ff5fa8",3);s.bit("mural",0,3.2,-31.56,30,14,0,"#ffffff",{sides:0,turn:Math.PI});s.glow(0,7,-22,"#9fc4ff",26);
  const models=["sedan","convertible","wagon","pickup","coupe","hatch","camper","van"];let n=0;
  for(let r=0;r<3;r++)for(let i=0;i<7;i++){const x=(i-3)*9.6+(r%2?4.8:0),z=-14+r*12;if(x>33)continue;s.pad(x,z+3.4,.16,6.4,"#fff4e0",6,2);s.put("speaker",x,z);if((i*3+r*5)%4<2&&Math.abs(x)>3)s.car(models[n++%8],x+4.3,z+3.4,Math.PI)}
  s.ramp(0,30,Math.PI,8,13,3.6);s.box(-20,0,30,13,3.6,7,"#ffb52e");s.box(-20,3.6,30,14,.5,8,"#fff1ce");s.bit("shop",-20,1,26.44,9,2,0,"#ffffff",{sides:1,turn:Math.PI});s.sign("POPCORN",-20,5.1,26.6,Math.PI,1.5,"#fff0c2",2.4,"#b3372f");s.glow(-20,3,24,"#ffb35a",11);s.box(20,0,31,4,3.4,4,"#5d5f70");s.box(20,2.3,28.9,.5,.5,.3,"#fff1ce",{glow:250,soft:true});
  for(const x of [-9,9])s.box(x,0,38,.5,7,.5,"#2fa6a0");s.box(0,6.6,38,19,2.2,.6,"#24304a",{soft:true});for(const e of [0,Math.PI])s.sign("DRIVE-IN",0,7.7,38+(e?-.36:.36),e,1.6,"#4fe3ff",2.8);
  for(let i=0;i<5;i++)s.put(i%2?"cafe":"bin",-28+i*3.4,23.6);hedges(s,-37,-30,-37,30,2.6);palms(s,[[28,34],[-34,34],[35,-26],[35,10]]);s.cast("foodie",-17,24,1,0);s.cast("dancer",8,16,0,0);s.cast("mime",-4,-20,2);s.hide(9,-30.9,17.5);
  const p=site(-248,72);p.pool(0,-4,34,26,14);p.box(0,.02,-4,3,.5,30,"#d99a62");for(const e of [-1,1])p.rail(e*1.4,-4,26,0,.5);for(const [x,z] of [[-9,-7],[-6,0],[8,-9],[10,1],[-11,2]])p.put("duck",x,z,x,{size:.55+Math.abs(z)*.05});
  p.box(-26,0,22,1.4,3,1.4,"#ff6f61");p.box(-26,3,22,3,.3,3,"#ffb52e",{soft:true});p.bit("wedge",-26,.1,26,1.2,2.9,5,"#2fa6a0",{turn:Math.PI});{const e=p.at(-26,26);k.block("ramp",e.x,e.z,1.2,5,p.yaw+Math.PI,0,p.level+1.55,2.9).plain=true}for(let i=0;i<3;i++)p.rod([-16+i*1.8,2.7,24],[-16+i*1.8,.7,24.3],.03,"#24304a");for(const x of [-17.4,-11])p.rod([x,0,24],[x,2.8,24],.09,"#ff6f61");p.rod([-17.4,2.8,24],[-11,2.8,24],.09,"#ff6f61");
  for(let i=0;i<4;i++)for(let j=0;j<4;j++)if((i*5+j*3)%4)p.put("hedge",12+i*4.2,20+j*3.6,(i+j)%2*half);p.put("flower",20,25);for(const [x,z] of [[-20,10],[20,8],[22,-16],[-20,-20],[4,14],[-30,4]])p.put("tree",x,z);for(const [x,z] of [[-8,13],[6,12.4]])p.put("bench",x,z,Math.PI);p.cast("kid",-24,28,4);p.cast("retiree",-8,11.6,0,Math.PI);p.cast("yogi",16,14,0);p.cast("kid",-12,27,3);p.hide(20,27.5);truck(site,-224,97,Math.PI,"CUP O' SUN","#fff1ce","#ff8a3c");
}
// Concrete, paint and as many ways into the air as will fit.
function skate(site:Kit){
  const s=site(-296,-476);s.pad(14,1,88,62,"#d6cdc4",5);s.pad(-37,16,15,32,"#d6cdc4",5);s.pad(0,0,34,62,"#ff9ec0",6,1.6);s.pad(0,0,30,58,"#d6cdc4",5,2.2);
  for(const e of [-1,1]){s.bit("mural",e*13.06,.1,0,15.6,4.4,0,"#ffffff",{sides:e>0?1:3,turn:e*half});s.pad(e*30,28,12,12,["#ffb52e","#2fa6a0"][e>0?1:0],6,1.6,0,14);s.pad(e*30,28,9,9,"#d6cdc4",5,2.4,0,14)}
  // Two banks face to face, with a rail to grind between them.
  for(const e of [-1,1])s.ramp(25+e*9,-31,e*half,16,7,3);s.box(25,0,-31,.5,.55,12,"#ffb52e");s.box(24,0,8,9,.5,2.2,"#ff6f61");s.box(24,0,14,2.2,.5,8,"#2fa6a0");s.box(34,0,24,7,.9,3,"#fff1ce");
  stand(s,44,-16,-half,26,4);s.bit("mural",50.2,.1,-16,26,3.4,0,"#ffffff",{sides:3,turn:half});truck(site,-258,-444,Math.PI,"THE PICKLE BAR","#58a06a","#24304a");
  for(let i=0;i<7;i++)s.put(["cone","tyres","crate"][i%3] as PropKind,-44+i*4.4,14+(i%2)*3);palms(s,[[-28,-24],[-46,0],[48,18],[-10,-38],[46,-38]]);s.glow(0,6,14,"#ff9ad0",18);s.glow(25,4,-31,"#4fe3ff",14);s.cast("skater",25,-26,5);s.cast("skater",30,16,5);s.cast("dancer",38,-10,0,-1);s.wire([-13,7.5,9],[30,6,26],"#ffe08a");s.rod([30,0,26],[30,6.1,26],.09,"#24304a");s.rod([-13,4.6,9],[-13,7.6,9],.08,"#24304a");
}
// Around the car park: a wash of paint, a lunch crowd and a way through.
function lots(k:Tools,site:Kit){
  k.claim(-189,240,-101,340);const s=site(-146,290);s.pad(0,0,86,96,"#cfc4bb",5);
  for(const [i,x] of [-22.5,-7.5,7.5,22.5].entries())s.bit("mural",x,.4,17.12,14.4,9.6,0,"#ffffff",{sides:[0,2,3,1][i]});
  truck(site,-172,331,Math.PI,"SOUP DREAMS","#ff6f61","#24304a");truck(site,-152,331,Math.PI,"WOK STAR","#2fa6a0","#ffb52e");truck(site,-120,331,Math.PI,"DR. DONUT","#ff9ec0","#6a3b7c");
  for(let i=0;i<8;i++)s.put(i%3===2?"flower":"cafe",-38+i*10.6,26+(i%2)*4);for(const x of [-42,-14,14,42])s.rod([x,0,24],[x,5,24],.1,"#24304a");for(let i=0;i<3;i++){s.wire([-42+i*28,5,24],[-14+i*28,5,24]);s.wire([-42+i*28,5,24],[-14+i*28,5,24.2],"#ff9ec0")}s.cast("foodie",-10,30,3);s.cast("suit",4,28,3);s.cast("tourist",24,31,3);s.cast("kid",-30,28,4);
  const b=site(-170,257);b.pad(0,0,17,22,"#2fa6a0",6,1.6);b.pad(0,0,15,20,"#5a86c9",6,2.4);hoop(b,0,-10.4,0);b.put("ball",2,2,0,{size:.32,tint:"#ff8a3c"});b.cast("gym",1,-3,3);b.cast("skater",-3,4,3);
  const t=site(-120,257);for(let i=0;i<4;i++)t.pad(-10+i*6.6,0,.16,12,"#fff4e0",6,2);t.car("taxi",-6.6,0,Math.PI,"#ffb52e");t.car("taxi",0,1,Math.PI,"#f4efe2");t.car("van",6.6,-1,Math.PI,"#fff1ce");t.box(13.4,0,0,3,3,9,"#ffb52e");t.sign("TAXI!",11.8,3.9,0,-half,1.3,"#24304a",.6,"#ffd34a");t.ramp(-12,-2,Math.PI,5,9,2.6);t.put("tree",16,-10);for(const [x,z] of [[-14,-11],[-12.8,-11],[-13.4,-10]])t.put("crate",x,z);palms(s,[[-40,38],[40,40],[-40,-42],[42,-40]]);
}
// The working end of town: a crane, a maze of boxes and the water tower everyone steers by.
function works(k:Tools,site:Kit){
  k.claim(-187,436,-101,512);k.claim(-60,420,-26,462);const s=site(-144,474),coats=["#e8694f","#2fa6a0","#3a6fd0","#ffb52e","#f4efe2","#ff9ec0"];
  s.pad(0,0,86,76,"#c9beb4",5);let n=0;
  const tin=(x:number,z:number,turn:number,h:number)=>{for(let i=0;i<h;i++)s.box(x,i*2.7,z,2.6,2.66,11,coats[(n+i*2)%6],{turn});for(const e of [-1,1])for(let i=0;i<h;i++){s.bit("pane",x+Math.sin(turn)*5.53*e,i*2.7+.1,z+Math.cos(turn)*5.53*e,2.3,2.4,0,"#24304a",{turn:turn+(e<0?Math.PI:0)})}n++};
  // Stairs of boxes, up to a jump off the top.
  for(const [x,z,t,h] of [[-34,-24,0,2],[-31,-24,0,3],[-34,-10,0,1],[-36,20,half,1],[-36,23.2,half,2],[-22,26,0,2],[-19,26,0,3],[30,-26,half,2],[30,-23,half,1],[34,-6,0,3],[31,-6,0,2],[34,8,0,1],[24,26,half,2],[24,29,half,3],[4,30,half,1]])tin(x,z,t,h);
  s.ramp(-32.5,.6,Math.PI,6,10,2.66);s.ramp(4,20,Math.PI,8,11,3);
  for(const x of [-16,18])for(const z of [-14,14]){s.box(x,0,z,1.2,17,1.2,"#ffb52e");s.rod([x,2,z],[x,16,-z],.16,"#ffb52e")}for(const x of [-16,18])s.box(x,17,0,1.6,1.4,32,"#ffb52e");s.box(1,18.4,0,52,1.5,2,"#ff8a3c");s.box(8,16.2,0,3.4,2.2,3.4,"#24304a",{soft:true});for(const e of [-1,1])s.rod([8+e*1.2,16.4,0],[8+e*1.2,9.9,0],.05,"#24304a");s.box(8,7.2,0,2.6,2.7,11,"#ff6f61",{turn:half});s.sign("PORT 510 CARGO",1,19.2,1.1,0,1.2,"#fff1ce",1.4);s.glow(1,12,0,"#ffc070",24);
  for(let i=0;i<14;i++)s.put(["barrel","crate","drum","cone","tyres"][i%5] as PropKind,-10+(i*23)%36,-32+(i*17)%30+(i%3)*8,i);s.car("van",12,-30,half,"#f4efe2");s.car("pickup",-4,8,.3,"#ff8a3c");s.cast("gym",0,-20,4);s.cast("detector",14,4,4);s.hide(24,29,8.1);s.hide(-31,-24,8.1);
  const t=site(-44,441);t.pad(0,0,30,36,"#c9beb4",5);for(const x of [-1,1])for(const z of [-1,1]){t.rod([x*7,0,z*7],[x*4,25,z*4],.42,"#fff1ce");t.box(x*7,0,z*7,1.6,1.2,1.6,"#d3c6b2");k.block("wall",-44+x*6.6,441+z*6.6,1.7,1.7,0,1.2,8);t.rod([x*6.2,7,z*6.2],[-x*5.2,15,z*5.2],.12,"#ff6f61");t.rod([x*6.2,7,z*6.2],[x*5.2,15,-z*5.2],.12,"#ff6f61")}
  t.drum(0,24.6,0,7.4,.5,"#24304a",{sides:18});t.drum(0,25.1,0,6.6,7.6,"#4fbdb4",{sides:18});for(const y of [26,30.6])t.drum(0,y,0,6.72,.7,"#fff1ce",{sides:18,soft:true});t.drum(0,32.7,0,7,3.8,"#ff6f61",{sides:18,top:.6,soft:true});t.bit("ball",0,36.3,0,.8,1.6,0,"#ffd873",{glow:230});t.drum(0,0,0,.8,24.6,"#d3c6b2");
  for(let i=0;i<4;i++)t.sign("PORT 510",Math.sin(i*half)*6.95,29.4,Math.cos(i*half)*6.95,i*half,2.5,"#fff1ce",1.8);t.glow(0,4,10,"#ffc987",14);t.hide(0,7.2,25.1);for(const [x,z] of [[-10,14],[-9,13],[11,-13],[10,14]])t.put("barrel",x,z);t.cast("tourist",3,12,3);
}
// Nana's front yard: tyres, half a dozen dead cars and a magnet for the rest.
function yard(site:Kit){
  const s=site(-262,420);s.pad(0,0,80,96,"#cdbfb1",5);s.pad(0,-38,30,20,"#ffcf8a",4,1.6);const coats=["#f0483e","#3a6fd0","#ffb52e","#2fa6a0","#ff9ec0","#f4efe2"];
  for(const [x,z,h] of [[24,-34,3],[27.4,-34,2],[24,-30.6,1],[30,-8,4],[30,-11.6,2],[-34,-32,3],[-34,-28.6,2],[-30.4,-32,1]])for(let i=0;i<h;i++){const c=coats[(Math.abs(x)+i*5+h)%6|0];s.box(x,i*1.15,z,3.1,1.1,3,c,{turn:(i%3-1)*.12});s.box(x,i*1.15+.42,z,3.16,.3,3.06,"#24304a",{turn:(i%3-1)*.12,soft:true})}
  s.box(33,0,8,2.4,9,2.4,"#ffb52e");s.rod([33,9,8],[20,13.6,2],.4,"#ffb52e");s.rod([33,12.6,8],[20,13.6,2],.12,"#24304a");s.rod([33,8.8,8],[33,12.8,8],.3,"#ffb52e");s.rod([20,13.6,2],[20,7.4,2],.05,"#24304a");s.drum(20,6.8,2,1.5,.6,"#f0483e",{soft:true});s.box(20,5.5,2,3.6,1.2,1.9,"#3a6fd0",{soft:true});
  for(const [x,z] of [[-20,-40],[-18.6,-40],[-20,-38.6],[16,-26],[17.4,-26],[-16,-24],[36,-24],[36,-22.6],[-36,-16],[-36,-14.6]])s.put("tyres",x,z);for(const [x,z] of [[18,-41],[19,-41.6],[-22,-24],[-23,-24.6],[22,-14]])s.put("drum",x,z);for(let i=0;i<6;i++)s.put("fence",-38+i*2.2,-45);for(let i=0;i<8;i++)s.put("fence",18+i*2.2,-45);
  s.sign("HONK IF BROKE",30,3.4,-44.4,Math.PI,1.1,"#fff0c2",1.4,"#b3372f");s.rod([26.6,0,-44.2],[26.6,3.8,-44.2],.1,"#24304a");s.rod([33.4,0,-44.2],[33.4,3.8,-44.2],.1,"#24304a");s.car("wagon",-13,-37,.4,"#7a9fd6");s.car("hatch",12,-36,-.5,"#ffb52e");s.ramp(-28,-4,0,7,11,2.8);palms(s,[[-38,-38],[38,-40]]);s.glow(0,5,-30,"#ffb35a",18);s.cast("skater",-24,-34,4);s.cast("detector",26,-22,3);s.put("flamingo",8,-43,1,{tint:"#ff7fa5"});s.put("flamingo",9.2,-43.4,2,{tint:"#ff7fa5"});
}
// The quay: mosaic underfoot, today's catch on ice and yesterday's boats in the racks.
function marina(k:Tools,site:Kit){
  k.soil(5,40,476,180,600);k.claim(43,358,168,392);k.claim(42,356,66,472);const s=site(105,373);s.pad(0,.5,124,20,"#f8e9cc",3);s.deck(52,1,20,21,0,-3);s.pad(-52,42,18,104,"#f8e9cc",3);
  for(let i=0;i<5;i++){const x=-30+i*9;s.put("stall",x,-4,Math.PI,{tint:["#2fa6a0","#ff6f61","#ffb52e"][i%3]});s.put("crate",x+2.6,-4.4);s.put("melon",x+2.6,-4.4,0,{y:.9})}for(const x of [-34,-17.2,-6.8,10])s.rod([x,0,-5.95],[x,5.6,-5.95],.12,"#24304a");s.sign("FISH MARKET",-12,5,-6,Math.PI,1.7,"#4fe3ff",2.4,"#24304a");s.sign("FISH MARKET",-12,5,-5.9,0,1.7,"#4fe3ff",2.4,"#24304a");s.wire([-34,5.4,-5],[10,5.4,-5]);
  const r=site(150,368,Math.PI);r.box(0,0,0,18,4.4,9,"#ff6f61");r.bit("gable",0,4.4,0,20,3,11,"#fff1ce");r.bit("shop",0,.6,4.54,13,2.6,0,"#ffffff",{sides:1});r.sign("THE SALTY PELICAN",0,5.2,5.7,0,1.3,"#ffe08a",2.4,"#24304a");r.glow(0,3,8,"#ffb35a",12);for(const x of [-6,0,6])r.put("cafe",x,-7.4);
  // Hulls stacked three high.
  const h=site(52,436);for(const z of [-9,9]){for(const x of [-3.4,3.4])h.box(x,0,z,.4,8.4,.4,"#3a6fd0");h.box(0,8.4,z,7.6,.4,.6,"#3a6fd0")}for(let i=0;i<3;i++){h.box(0,.6+i*2.7,0,2.8,1,14,["#fff7e8","#ff6f61","#2fa6a0"][i]);h.bit("wedge",0,.6+i*2.7,8.6,2.8,1,3.2,["#fff7e8","#ff6f61","#2fa6a0"][i]);h.box(0,1.6+i*2.7,-2,1.7,.8,4,"#24506e",{soft:true})}{const p=h.at(0,8.4);k.block("wall",p.x,p.z,2.8,2.8,0,0,h.level+7)}
  for(let z=0;z<9;z++)site(49,372+z*11).put(["palm","bench","lamp"][z%3] as PropKind,z===5||z===6?-4:0,0,half);palms(s,[[-46,5],[-20,6],[6,6],[32,6],[58,5]]);for(const x of [-34,-8,18])s.put("bench",x,7,0);s.put("flower",30,-5);s.put("flower",22,-5);
  s.cast("foodie",-20,-1,3);s.cast("retiree",-8,5.6,0,0);s.cast("foodie",6,-1,3);s.cast("tourist",36,2,4);s.car("cart",-44,-4,half,"#fff1ce");s.ramp(26,3,half,6,9,2.4);s.hide(-53,63,9.6);
  // What the last storm left behind.
  const w=site(84,508,.7);w.box(0,-.6,0,7,2.6,17,"#8a5a3c",{turn:.06});w.bit("wedge",0,-.4,11,7,3.4,5.4,"#9a6642");w.box(0,2,-6,6.4,1.8,4.6,"#a9784f");for(const x of [-1,1])for(let i=0;i<4;i++)w.rod([x*3.5,1,-3+i*3.4],[x*3.9,4.2,-3+i*3.4],.16,"#7a4d33");w.rod([0,1.4,2],[2.4,12,3.4],.26,"#7a4d33");w.rod([-2.4,8,2.4],[5.4,9.4,3.4],.15,"#7a4d33");w.box(2,8.2,3.2,4.4,3,.08,"#f4efe2",{soft:true});w.hide(0,-6,3.9);w.put("barrel",7,3);w.put("crate",-6,6);w.put("crate",6,-8);w.cast("detector",9,8,5);for(const [x,z] of [[12,-14],[-12,10],[-14,-12]])w.put("palm",x,z,x);
}
// Lantern Key: a control tower, a lounge under thatch and a balloon you can see from the pier.
function island(site:Kit){
  const s=site(428,-92);s.drum(0,0,0,2.6,9,"#fff4e0",{top:2.1});for(const y of [2.4,5.4])s.drum(0,y,0,2.6-y*.05,.8,"#ff6f61",{soft:true});s.drum(0,9,0,3.7,.5,"#24304a");s.drum(0,9.5,0,3.2,2.3,"#24506e",{top:3.6,glow:20});s.drum(0,11.8,0,4,.5,"#ff6f61");s.rod([0,12.3,0],[0,15.5,0],.08,"#24304a");s.box(0,15.5,0,.4,.4,.4,"#ff3b2f",{soft:true,glow:250});s.glow(0,10,5,"#8fd8ff",14);
  const l=site(440,6,half);l.pad(0,4,26,22,"#d99a62",2);l.box(0,0,-3,12,3,6,"#2fa6a0");l.bit("gable",0,3,-2,15,3.2,11,"#e3b266");l.bit("gable",0,5,-2,10,2.4,7,"#d99a52");l.bit("shop",0,.9,.04,9,1.7,0,"#ffffff",{sides:1});l.sign("LANTERN LOUNGE",0,4.6,4,0,1.4,"#ffe08a",2.4,"#24304a");l.glow(0,3,6,"#ffa850",14);for(const [x,z] of [[-8,6],[-2,8],[5,6],[9,10]])l.put("cafe",x,z);for(const x of [-12,12]){l.rod([x,0,13],[x,4,13],.1,"#8a5a3c");l.wire([x,4,13],[x/2,3.4,3])}l.wire([-12,4,13],[12,4,13]);l.cast("dancer",0,10,0);l.cast("tourist",-6,9,3);l.cast("influencer",7,8,2);l.cast("mime",3,12,2);
  // Tethered, for now.
  const b=site(400,34);b.box(0,2.2,0,2,1.3,2,"#c07a4a");for(const x of [-1,1])for(const z of [-1,1])b.rod([x*.9,3.4,z*.9],[x*1.2,7.3,z*1.2],.04,"#24304a");b.drum(0,7.2,0,1.8,5,"#ff6f61",{top:6.2,soft:true,sides:14,glow:30});b.drum(0,12.2,0,6.2,3.4,"#fff1ce",{top:6.6,soft:true,sides:14,glow:30});b.drum(0,15.6,0,6.6,3,"#ffb52e",{top:5,soft:true,sides:14,glow:30});b.drum(0,18.6,0,5,2,"#2fa6a0",{top:1,soft:true,sides:14,glow:30});for(const [x,z] of [[-4,-4],[4,-4],[0,5]]){b.rod([0,2.4,0],[x,0,z],.04,"#24304a");b.box(x,0,z,.5,.5,.5,"#3c4058")}b.cast("tourist",3,4,2);b.hide(0,0,3.6);b.ramp(9,0,-half,5,9,2.8);
  const w=site(496,-88);w.rod([0,0,0],[0,6,0],.1,"#fff1ce");for(let i=0;i<4;i++)w.drum(.5+i*.9,5.4-i*.12,0,.5-i*.07,.7,i%2?"#fff7e8":"#ff6f61",{soft:true});const c=site(462,82);c.drum(0,0,0,.9,.3,"#6d625c");c.drum(0,.3,0,.5,1.3,"#ff8a3c",{top:.05,soft:true,glow:245});c.glow(0,1.4,0,"#ff8a3c",14);for(let i=0;i<4;i++){const a=i*1.57+.5;c.box(Math.sin(a)*3.2,0,Math.cos(a)*3.2,2.6,.5,.6,"#8a5a3c",{turn:a})}for(const x of [-7,7])c.bit("gable",x,0,-4,3.6,2.6,4.4,x<0?"#ffb52e":"#ff9ec0");c.cast("surfer",2,4,1);c.cast("retiree",-3,3.6,0,2.4);
}
// The long way round: a desert highway with something daft on the shoulder every few seconds.
function kink(k:Tools,site:Kit){
  const t=k.tracks.find(t=>t.way.id==="loop")!,paint=["#ff6f61","#2fa6a0","#ffb52e","#ff9ec0","#7a9fd6","#fff1ce"],side=(s:number,dx:number)=>{const q=along(t,s),p=offset(q,q.yaw,dx,0);return site(p.x,p.z,q.yaw)};
  for(let at=0;at<t.length-60;at+=3.5)for(let dx=-8;dx>-110;dx-=3.5){const {x,z}=side(at,dx).at(0,0),r=2.1-dx*.04;k.soil(5,x-r,z-r,x+r,z+r)}
  const taken:number[][]=[],mark=(s:number,r:number)=>{taken.push([s-r,s+r])};
  const bill=(at:number,text:string,back:string,ink="#fff7e8",dx=-21)=>{
    const s=side(at,dx),long=Math.max(9,text.length*.86);mark(at,8);for(const e of [-1,1])s.box(e*long*.36,0,0,.4,3.4,.4,"#fff1ce");s.box(0,3.2,0,long,2.8,.44,back,{soft:true});s.box(0,6,0,long+.4,.3,.7,"#ffe08a",{soft:true,glow:150});
    for(const turn of [0,Math.PI])s.sign(text,0,4.6,turn?-.28:.28,turn,1.6,ink,1.6,undefined,{wide:long-1});
  };
  const jump=(at:number,back=false,dx=-18)=>{const s=side(at,dx),d=back?-1:1;mark(at+d*14,22);s.ramp(0,0,back?Math.PI:0,7,11,2.7);for(let i=0;i<6;i++)s.put(i%2?"crate":"barrel",(i%3-1)*1.7,d*(24+Math.floor(i/3)*2));return s};
  bill(372,"PORT 510. MOSTLY LEGAL.","#1f6f73","#ffe08a");
  // A flamingo big enough to be a landmark.
  const f=side(432,-30);mark(432,8);for(const x of [-1,1]){f.rod([x,0,0],[x*1.2,8,.4],.24,"#ffb52e");f.box(x,0,.5,1.4,.3,2.4,"#ffb52e")}f.bit("ball",0,7,-.6,3.3,5.4,0,"#ff7fa5");f.rod([0,9.6,1.8],[0,13,4.6],.75,"#ff7fa5");f.rod([0,13,4.6],[0,17,3],.7,"#ff7fa5");f.bit("ball",0,16.2,3.6,1.3,2.5,0,"#ff9ec0");f.rod([0,17.4,4.6],[0,16.4,7],.44,"#fff7e8");f.rod([0,16.4,7],[0,15.4,7.2],.4,"#24304a");for(const e of [-1,1])f.bit("ball",e*1,17.4,4.1,.26,.5,0,"#24304a");
  jump(480);bill(556,"BEST PIE AHEAD","#b3372f");bill(596,"PIE IN 100 M","#b3372f");bill(636,"PIE IN 50 M","#b3372f");bill(706,"YOU MISSED PIE","#24304a","#ffe08a");
  const pie=side(672,-19);mark(672,9);truck(site,pie.at(0,0).x,pie.at(0,0).z,pie.yaw+half,"PIE","#ffb52e","#b3372f");
  // Rex guards the gravel.
  const x=side(764,-27),skin="#4fae8f";mark(764,9);x.box(0,0,0,9,.5,11,"#fff1ce",{soft:true});for(const e of [-1,1]){x.box(e*1.5,.5,0,1.3,3.6,1.6,skin);x.box(e*1.5,.5,.7,1.5,.6,2.6,skin,{soft:true})}x.bit("ball",0,3.4,-.2,2.2,4.4,0,skin);x.rod([0,5.2,-1.4],[0,3,-6.4],.9,skin);x.rod([0,3,-6.4],[0,3.4,-8.6],.4,skin);x.rod([0,6.6,.8],[0,9.6,2.4],1.15,skin);x.box(0,9.2,3.4,2.2,1.5,3.6,skin,{soft:true});x.box(0,8.4,3.2,1.9,.7,3,"#3f8f74",{soft:true});for(let i=0;i<5;i++)for(const e of [-1,1])x.box(e*.9,8.95,2.4+i*.55,.16,.34,.2,"#fff7e8",{soft:true});for(const e of [-1,1]){x.bit("ball",e*1,10.2,3,.36,.7,0,"#ffe08a",{glow:140});x.rod([e*1.6,6,1.4],[e*1.8,5,2.8],.24,skin)}x.hide(0,3.6,.5);
  // Through the hole or straight into the icing.
  const o=jump(812);const ring=site(o.at(0,17).x,o.at(0,17).z,o.yaw);for(let i=0;i<14;i++){const a=i*.4488,b=a+.4488,p=(v:number)=>[Math.cos(v)*5,6.6+Math.sin(v)*5,0];ring.rod(p(a),p(b),1.5,"#e3a86e");const q=(v:number)=>[Math.cos(v)*5,6.6+Math.sin(v)*5,-.5];ring.rod(q(a),q(b),1.3,"#ff9ec0");ring.box(Math.cos(a)*5,6.4+Math.sin(a)*5,-1.75,.7,.24,.24,paint[i%5],{turn:i,soft:true,glow:60})}for(const e of [-1,1])ring.box(e*6.6,0,0,.6,5,.6,"#fff1ce");ring.glow(0,6.6,-3,"#ff9ec0",12);
  const camp=side(888,-26);mark(888,13);camp.car("camper",-3,-8,.3,"#fff1ce");camp.car("wagon",7,9,.1,"#ff6f61");for(const [cx,cz,c] of [[-5,3,"#ffb52e"],[-3,8,"#2fa6a0"]] as const)camp.bit("gable",cx,0,cz,3.6,2.5,4.2,c,{turn:.4});camp.drum(2,0,1,.9,.3,"#6d625c",{soft:true});camp.drum(2,.3,1,.5,1.3,"#ff8a3c",{top:.05,soft:true,glow:246});camp.glow(2,1.4,1,"#ff8a3c",14);for(let i=0;i<4;i++)camp.put("chair",2+Math.sin(i*1.5)*2.6,1+Math.cos(i*1.5)*2.6,i*1.5+Math.PI);camp.cast("retiree",4,3.4,0,-2.4);camp.cast("tourist",0,-1.6,0,.6);camp.cast("detector",-9,0,5);
  // Turbines along the foot of the cliffs.
  for(const [i,at] of [944,1000,1056].entries()){const w=side(at,-36),spin=i*.7+.3;w.drum(0,0,0,1.3,26,"#fff7e8",{top:.7});w.box(0,25.6,.6,1.6,1.6,4,"#fff1ce",{soft:true});for(let j=0;j<3;j++){const a=spin+j*2.0944;w.rod([Math.cos(a)*.8,26.4+Math.sin(a)*.8,2.8],[Math.cos(a)*12,26.4+Math.sin(a)*12,2.9],.34,j?"#fff7e8":"#ff6f61")}w.bit("ball",0,25.7,2.9,.8,1.5,0,"#ff6f61")}
  jump(1024,true);bill(1090,"SLOW DOWN. OR DON'T.","#1f6f73","#ffe08a");
  // Painted boulders, balanced by somebody very patient.
  for(const [i,[at,dx,n]] of ([[1148,-25,6],[1160,-31,4],[1172,-24,5]] as [number,number,number][]).entries()){const b=side(at,dx);mark(at,8);let y=0;for(let j=0;j<n;j++){const w=2.3-j*.16+(i+j)%2*.4,h=2.5-j*.12;b.bit("ball",Math.sin(j*2+i)*.4,y-.25,Math.cos(j*3+i)*.4,w,h+.4,0,["#ff5f7e","#2fc4b2","#ffb52e","#ff8a3c","#7a7fe0","#ffe08a"][(i*2+j)%6],{sides:7,turn:j});y+=h}const q=b.at(Math.sin(i)*.4,Math.cos(i)*.4),w=3.7+i%2*.64;for(const e of [0,half/2])k.block("wall",q.x,q.z,w,w,b.yaw+e,0,y).plain=true}
  bill(1214,"NICE ROCKS. PLEASE HONK.","#6a3b7c","#ffe08a");jump(1252);
  const g=side(1322,-24);mark(1322,8);g.drum(0,0,0,1.7,13,"#3f8f74",{top:1.4,sides:10});g.bit("ball",0,12,0,1.4,2.6,0,"#3f8f74");for(const e of [-1,1]){g.rod([0,4.6+e,0],[e*4,4.6+e,0],.9,"#3f8f74");g.rod([e*4,4.2+e,0],[e*4,9.4+e,0],.9,"#3f8f74")}g.bit("ball",0,14.2,0,1,1.2,0,"#ff7fa5");bill(1342,"WORLD'S OKAYEST CACTUS","#b3372f");
  const stop=side(1410,-24);mark(1410,16);stop.car("bus",-4,-9,.1,"#ffb52e");stop.car("van",-4,4,-.1,"#fff1ce");stop.car("pickup",3,12,.2,"#ff6f61");truck(site,stop.at(4,0).x,stop.at(4,0).z,stop.yaw+half,"LAST TACO","#ff6f61","#24304a");
  jump(1476);
  // Somebody's surf trip, and somebody much bigger who never left.
  const surf=side(1560,-24);mark(1560,14);surf.car("camper",0,-8,.2,"#4fbdb4");surf.car("camper",1,3,-.2,"#ff9ec0");surf.car("buggy",7,10,.4,"#ffb52e");for(let i=0;i<4;i++)surf.box(-5.4,i%2*.1,-7+i*2.4,.1,2.6,.6,paint[i],{soft:true});for(let i=0;i<3;i++){surf.put("parasol",-9,-6+i*5);surf.put("lounger",-7.6,-6+i*5,half)}surf.cast("surfer",-6,8,4);surf.cast("dancer",-7,-2,0,2);
  jump(1622,true);
  const w=side(1690,-23);mark(1690,18);w.rod([0,9.6,-13],[0,9.9,8],.5,"#fff4e0");w.rod([0,9.9,8],[0,1.2,17],.44,"#fff4e0");for(let i=0;i<7;i++){const z=-12+i*3.4,q=5.4-Math.abs(i-2)*.5;for(const e of [-1,1]){w.rod([0,9.6,z],[e*q,7,z],.34,"#fff4e0");w.rod([e*q,7,z],[e*q,0,z+.3],.3,"#f0e0c4");const p=w.at(e*q,z);k.block("wall",p.x,p.z,.5,.5,w.yaw,0,8).plain=true}}w.bit("ball",0,.2,-17.4,3.4,5.4,0,"#fff4e0",{sides:8});for(const e of [-1,1])w.bit("ball",e*2.3,2.6,-19.6,.8,1.4,0,"#24304a");w.hide(0,-4);
  bill(1748,"END OF ROAD. KIDDING.","#1f6f73","#ffe08a");
  // Where the shore road stops being straight, a rail and arrows say so before the sand does.
  for(let i=0;i<9;i++){const s=side(t.length-92+i*8,-13.4);s.box(0,.42,0,.09,.34,6.6,"#d9dde0",{soft:true});k.block("wall",s.at(0,0).x,s.at(0,0).z,.24,7.4,s.yaw,s.level-1,s.level+.9);for(const z of [-2.6,0,2.6])s.box(-.1,0,z,.14,.72,.14,"#8f979c",{soft:true});if(i%2)continue;const b=side(t.length-92+i*8,-14.6);for(const z of [-.8,.8])b.box(0,0,z,.1,1.5,.1,"#8f979c",{soft:true});b.box(0,1.1,0,.08,1.15,2.3,"#24304a",{soft:true});for(const z of [-.55,.35])for(const e of [-1,1])b.rod([.06,1.68,z-.32],[.06,1.68+e*.46,z+.2],.075,"#ffd34a",90)}
  // Cactus and rubbish everywhere else, nothing a car running wide cannot knock over.
  for(let at=70,i=0;at<t.length-50;at+=13,i++)for(const e of [-1,1]){
    const near=taken.some(([a,b])=>at>a-3&&at<b+3);if(e<0&&near||e>0&&i%2)continue;
    const dx=e*(16+(i*7)%5),s=side(at,dx),kind=(["cactus","bush","cactus","tyres","cactus","bush","fence","barrel"] as PropKind[])[(i*3+(e>0?1:0))%8];
    const c=s.at(0,0);if(!k.open(c.x,c.z,3)||k.tracks.some(o=>{if(o===t)return false;const r=(o.way.width/2+o.way.walk+4)**2;for(let n=0;n<o.n;n++)if((o.x[n]-c.x)**2+(o.z[n]-c.z)**2<r)return true;return false}))continue;
    if(kind==="fence")for(let j=0;j<4;j++)s.put("fence",0,j*2.2-3.3,half);else{s.put(kind,0,0,i,{size:1+(i*5)%4*.2});if(kind==="cactus"){s.put("cactus",e*2.4,2.2,i,{size:.7});s.put("bush",e*1.6,-1.6,i,{size:.6})}if(kind==="barrel"||kind==="tyres")s.put(kind,1.1,.9,i)}
  }
}
// Every open square and back lane gets one idea of its own, a clear way through at speed and something to hit on the way.
type Row=[PropKind,number,number,number?,number?][];
export function squares(k:Tools,buildings:Building[]){
  const site=kit(k);
  const red="#ff6f61",sea="#2fa6a0",sun="#ffb52e",milk="#fff1ce",ink="#24304a",pink="#ff9ec0",blue="#3a6fd0";
  const lay=(s:Site,list:Row)=>{for(const [kind,x,z,turn=0,size=1] of list)s.put(kind,x,z,turn,{size})};
  const row=(s:Site,kind:PropKind,n:number,x:number,z:number,dx:number,dz:number,e:{size?:number;y?:number;tint?:string}={},turn=0)=>{for(let i=0;i<n;i++)s.put(kind,x+dx*i,z+dz*i,turn,e)};
  // Whatever was scattered here before makes room, in one pass.
  const lanes=[[-368,163,half,62,10,0],[-333,175,0,34,11,2],[-330,262,0,72,17,4],[-299,240,0,98,12,1],[-296,-365,half,84,8,3],[-348,-356,half,44,7,5],[-352,-400,0,40,9,0],[-157,-356,half,30,7,2]];
  const room=[[-194,143,-124,161],[-185,163,-136,177],[-129,132,-99,219],[-132,93,-102,107],[-188,93,-154,107],[-217,50,-194,104],[-300,60,-272,102],[-46,241,15,284],[-246,242,-211,271],[-214,-287,-196,-227],[-304,-285,-284,-241],[-36,407,-11,440],[-370,362,-344,392],...lanes.map(([x,z,yaw,long,w])=>yaw?[x,z-w/2,x+long,z+w/2]:[x-w/2,z,x+w/2,z+long])];
  for(let i=k.list.length;i--;){const {x,z,kind}=k.list[i];if((kind!=="lamp"||x===-193&&z===153)&&room.some(r=>x>r[0]&&x<r[2]&&z>r[1]&&z<r[3]))k.list.splice(i,1)}
  const strings=(s:Site,x:number,z0:number,z1:number,w:number,y=5)=>{const n=Math.round((z1-z0)/11),d=(z1-z0)/n;for(let i=0;i<=n;i++){for(const e of [-1,1])s.rod([x+e*w,0,z0+i*d],[x+e*w,y,z0+i*d],.09,ink);if(i<n)for(const e of [-1,1])s.wire([x+e*w,y,z0+i*d],[x-e*w,y,z0+i*d+d],e>0?milk:pink)}};
  const gate=(s:Site,text:string,x:number,z:number,w:number,y:number,back:string)=>{for(const e of [-1,1]){s.rod([x+e*w,0,z],[x+e*w,y+.9,z],.16,milk);s.bit("ball",x+e*w,y+1,z,.3,.6,0,"#ffd873",{glow:200})}s.box(x,y-.8,z,w*2,1.6,.2,back,{soft:true});for(const e of [0,Math.PI])s.sign(text,x,y,z+(e?-.16:.16),e,1.15,"#fff0c2",2)};
  // Sunday market, down the middle of the tower square.
  const m=site(-159,152,half);m.pad(0,1,9,64,"#f0c8a4",4,1);
  for(let i=0;i<8;i++)for(const e of [-1,1]){const z=-26+i*7.6;m.put("stall",e*6.2,z,e*-half);m.put((["crate","barrel","box"] as const)[(i+(e>0?1:0))%3],e*5.9,z+3.4);if(i%2)m.put("melon",e*5.2,z-1.9)}
  strings(m,0,-30,32,7.6);gate(m,"SUNDAY MARKET",0,-31.5,7.6,5.4,red);gate(m,"SUNDAY MARKET",0,33.5,7.6,5.4,sea);
  for(const [kind,x,z] of [["foodie",3.4,-19],["retiree",-3.6,-11],["foodie",-3.4,4],["kid",3.2,20]] as const)m.cast(kind,x,z,2);m.glow(0,4,-14,"#ffcf7a",14);m.glow(0,4,16,"#ff9ec0",14);
  // Chess with bowling pins, for whoever has the afternoon.
  const c=site(-177,171);c.pad(0,0,13,13,milk,4);for(const e of [-1,1])for(let i=0;i<4;i++)c.put("pin",i*3-4.5,e*(5-i%2*2.4),0,{size:i===2?.66:.48,tint:e>0?"#fff7e8":"#3c4058"});c.cast("retiree",-7.6,1,0,half);c.cast("retiree",7.6,-1,0,-half);lay(c,[["bench",0,7.6,Math.PI],["cafe",18,0],["cafe",24,2],["cafe",30,0],["flower",13,1],["flower",36,1],["palm",40,-2],["bench",24,-4]]);
  // The fountain: one ramp up, one down, and a gold hoop over the wet part.
  const f=site(-114,184);f.pad(0,0,30,64,"#f4d9bd",4);f.pool(0,0,15,15,18,3);
  for(const e of [-1,1])f.ramp(0,e*17,e>0?Math.PI:0,6.4,9,2.3);const ring=(s:Site,r:number,y:number,w:number,n:number,to:number,color:(i:number)=>string)=>{for(let i=0;i<n;i++){const a=i/n*to-to/2,b=(i+1)/n*to-to/2;s.rod([Math.sin(a)*r,y+Math.cos(a)*r,0],[Math.sin(b)*r,y+Math.cos(b)*r,0],w,color(i))}};
  ring(f,4,5.3,.2,14,Math.PI*2,()=>"#ffd873");for(const e of [-1,1])f.rod([e*7,0,0],[e*4,5.3,0],.12,milk);f.hide(0,0,4);f.glow(0,4,0,"#ffe0a0",14);
  for(const e of [-1,1]){lay(f,[["palm",e*12,-20],["palm",e*12,20],["bench",e*10,-6,-e*half],["bench",e*10,6,-e*half],["flower",e*11,0],["cafe",e*11,30]]);hedges(f,e*13.6,9,e*13.6,17)}lay(f,[["cafe",-10,-32],["flower",10,-34],["palm",-13,-45]]);f.cast("influencer",9.4,2.4,0,-half);f.cast("kid",-9,-1,3);
  // Open mike: a stage you can also ride straight across.
  const b=site(-117,99);b.pad(0,2,30,15,"#ffcf8a",4);b.deck(0,-3,13,6,1.1);b.ramp(-9.5,-3,half,5,6,1.1);b.ramp(9.5,-3,-half,5,6,1.1);b.box(0,1.1,-6.2,12,4.4,.4,ink);b.bit("mural",0,1.3,-5.96,11.4,4,0,"#ffffff",{sides:2});b.sign("OPEN MIKE",0,6.1,-6,0,1.3,"#ffe08a",2.6,"#b3372f");
  for(const e of [-1,1])b.put("speaker",e*5.6,-5.4,0,{y:1.1});b.put("drum",-1.4,-4.6,0,{y:1.1,tint:sun});b.put("drum",-.4,-4.9,0,{y:1.1,tint:milk});b.cast("dancer",2,-3,0,0,1.1);b.cast("mime",-3,-2.6,0,0,1.1);row(b,"chair",5,-6,3.4,3,0,{},Math.PI);row(b,"chair",5,-6,5.4,3,0,{},Math.PI);b.cast("foodie",-8,3,0,Math.PI);b.glow(0,4,-1,"#ff9ad0",14);
  const t=site(-171,99);t.pad(0,1,32,14,pink,4);truck(site,-171,95,0,"NACHO PROBLEM",sun,"#b3372f");for(const x of [-12,-7,8,13])t.put("cafe",x,4-(x&2));lay(t,[["palm",-15,-2],["flower",10,-3],["crate",5.4,-4],["crate",6.4,-4.4],["bin",-6,-4]]);strings(site(-171,103,half),0,-15,15,4,4.6);t.cast("tourist",9,1,2);
  // Modern art. The half doughnut has a way in from both ends.
  const g=site(-205,76);ring(g,7,.2,1.1,9,Math.PI,i=>i%2?pink:"#ffb3cf");for(let i=0;i<9;i++){const a=i*.34-1.36;g.box(Math.sin(a)*7,Math.cos(a)*7,i%2?.95:-1,.7,.22,.3,party[i%5],{turn:i,soft:true})}for(const e of [-1,1]){const p=g.at(e*6.9,0);k.block("wall",p.x,p.z,2,2,0,0,g.level+3.4);g.ramp(0,e*14,e>0?Math.PI:0,6,8,2.1)}g.hide(0,0,3.4);
  const big=(kind:PropKind,x:number,z:number,turn:number,size:number,w:number,h:number,tint:string)=>{g.pad(x,z,w+3,w+3,milk,6,2,0,12);g.put(kind,x,z,turn,{size,y:0,tint});const p=g.at(x,z);k.block("wall",p.x,p.z,w,w,turn,0,g.level+h)};
  big("duck",8.4,-19,-1,3.4,4.6,4.6,sun);big("flamingo",-8.4,17,1,4.2,1.6,6,pink);big("melon",8.4,16,0,6.4,3.6,2.6,"#4f9a6c");big("cactus",-8.6,-17,0,2.6,1.4,5.4,sea);g.sign("MODERN ART",-6.2,2.4,27.6,0,.9,ink,.8,sun);for(const x of [-9,-3.4])g.rod([x,0,27.5],[x,2.4,27.5],.1,ink);lay(g,[["bench",10,4,-half],["bench",-10,-4,half],["tree",-11,6],["flower",10,25],["flower",-10,8]]);g.cast("influencer",3,24,0,Math.PI);g.cast("mime",5,-22,1);
  // Pick your own, at whatever speed suits.
  const p=site(-286,80);for(let i=0;i<5;i++){p.pad(i*4-8,-3,2.2,30,"#c08a62",0,1);row(p,"melon",7,i*4-8,-16,0,4.4,{size:1.6,tint:"#6bbf59"})}p.ramp(0,21,Math.PI,6,8,1.9);p.rod([10.6,0,-4],[10.6,3.2,-4],.12,"#8a5a3c");p.rod([9,2.2,-4],[12.2,2.2,-4],.1,"#8a5a3c");p.bit("ball",10.6,3.5,-4,.45,.9,0,sun);p.bit("drum",10.6,4,-4,.8,.16,.8,ink);p.box(10.6,1.4,-4,1.1,1.1,.3,red,{soft:true});
  p.car("pickup",-13,6,.2,sea);p.put("stall",-12.4,14,-half);p.sign("PICK YOUR OWN",-12.4,3,14,half,.8,ink,.6,"#9ad16a",{wide:5});lay(p,[["crate",-12.6,17],["barrel",-13,11.6],["tree",13,8],["flower",9,20]]);p.cast("retiree",-10.4,14,0,half);p.cast("kid",-6,-8,4);
  // Low and slow: a line of paintwork, and a gap exactly four cars wide.
  const v=site(-15,262);v.pad(0,0,62,44,"#8b857b",1);for(const z of [-20,20])v.pad(0,z,54,.5,sun,6,2);gate(v,"LOW AND SLOW",-20,-22.4,7,5.6,blue);
  for(const [i,[model,x,z,coat]] of ([["comet",-24,-8,"#e8b43a"],["coupe",-11,-10,red],["convertible",2,-9,sea],["wagon",15,-10,sun]] as [string,number,number,string][]).entries()){v.pad(x,z,8,8,[milk,sun,pink][i%3],6,2,0,18);v.pad(x,z,6.8,6.8,ink,6,3,0,18);v.car(model,x,z,.5+i*.2,coat);v.put("cone",x+4.6,z+2.4)}
  v.ramp(-11.8,12,half,6.4,9,2.2);v.ramp(11.6,12,-half,6.4,9,2.2);for(const [i,model] of ["hatch","sedan","taxi","hatch"].entries())v.car(model,-5+i*3.4,12,0,party[i]);strings(site(-15,262,half),-17,-26,26,.4,6);lay(v,[["speaker",-29,14],["speaker",-29,16],["cafe",-26,18],["cafe",26,18],["tyres",20,4],["tyres",21,5.2],["barrel",-29,2],["bin",28,8]]);v.cast("dancer",-26,13,0,half);v.cast("influencer",6,-5,0,Math.PI);v.cast("kid",18,-4,2);v.glow(0,5,-10,"#4fe3ff",16);
  // A yard full of boxes, and a ramp pointed at them.
  const boxes=(s:Site,nx:number,nz:number,gap=2.3)=>{for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=(i-(nx-1)/2)*gap,z=(j-(nz-1)/2)*gap;s.put("crate",x,z,(i*3+j)%4*.1);if((i+j)%2)s.put("crate",x,z,.4,{y:.92})}};
  const q=site(-228,257);q.pad(-6,0,20,18,"#ffcf8a",4);boxes(site(-234,257),6,5);q.ramp(9,0,-half,6,8,2);lay(q,[["palm",-17,-12],["barrel",-17,8],["barrel",-17,9.4],["cafe",6,12],["bench",14,12,Math.PI],["cone",4,-4],["cone",4,4],["flower",16,-10]]);q.sign("FREE BOXES",-6,3.4,-13.6,0,1.1,ink,.8,sun);for(const x of [-9.6,-2.4])q.rod([x,0,-13.7],[x,3.4,-13.7],.1,ink);q.cast("kid",2,8,3);
  // Bumps, for bicycles and bad suspension.
  const h=site(-205,-257);h.pad(0,0,11,62,"#d98b6a",5);for(let i=0;i<5;i++){h.ramp(0,-24+i*12,0,7,4.5,1);h.ramp(0,-19+i*12,Math.PI,7,5.5,1);h.put("flower",i%2?-8:8,-22+i*12)}h.car("bmx",-6,29,.4,sun);h.cast("skater",7.6,10,3);h.cast("kid",8,-14,2);lay(h,[["bench",8.4,-4,-half],["bench",-8.4,14,half],["tree",9,24],["bench",-8.4,-22,half]]);
  // Get lost.
  const z=site(-294,-263);for(const [i,[w,d]] of [[9.6,21],[6.2,14],[3,7]].entries()){const e=i%2?-1:1;for(const s of [-1,1])hedges(z,s*w,-d,s*w,d,2.6);hedges(z,-w,-d*e,w,-d*e,2.6);hedges(z,-w,d*e,-2.4,d*e,2.6)}z.hide(0,0);z.put("flower",0,-2.4,0,{size:1.3});z.cast("tourist",8,10,5);z.sign("EXIT?",3,1.9,21.6,0,.7,ink,.6,sun);z.rod([3,0,21.5],[3,2,21.5],.08,ink);
  // Karts: an oval of tyres and three things to drive round it.
  const r=site(-23,424);r.pad(0,0,25,32,"#8b857b",1,1,0,22);r.pad(0,0,9,16,"#8fd18a",6,2,0,18);for(let i=0;i<24;i++){const a=(i+.5)*Math.PI/12;if(i!==17&&i!==18&&i!==6&&i!==5)r.put("tyres",Math.sin(a)*12.8,Math.cos(a)*16.2);if(i%3===0)r.put("tyres",Math.sin(a)*4,Math.cos(a)*7.4,0,{tint:milk})}for(let i=0;i<2;i++)r.car("cart",8.4,-3+i*5,Math.PI,party[i]);r.sign("KARTS",0,3.6,0,0,1.6,"#ffe08a",2.4,red);r.sign("KARTS",0,3.6,-.1,Math.PI,1.6,"#ffe08a",2.4,red);r.rod([0,0,0],[0,3.2,0],.14,milk);r.cast("kid",-10,-14,2);
  // Loading bays, quay clutter and the odd dead car.
  boxes(site(-72,424),4,5,2.5);lay(site(-72,424),[["drum",-10,-8],["drum",-10,-6.8],["drum",-10,4],["barrel",9,10],["tyres",-9,12],["cone",8,-9]]);
  boxes(site(-168,429),7,2,3);lay(site(-168,429),[["drum",-16,0],["drum",-16,1.2],["barrel",13,3],["tyres",14,-3],["cone",-12,-6]]);
  const w=site(-354,378);for(let i=0;i<4;i++)for(let j=0;j<=i%2;j++){w.box(-3,j*1.15,i*3.4-5,4.6,1.1,2.6,party[(i+j)%5],{turn:(i%3-1)*.1});w.box(-3,j*1.15+.42,i*3.4-5,4.7,.3,2.66,ink,{turn:(i%3-1)*.1,soft:true})}w.ramp(-3,-13,0,6,8,2.8);w.ramp(-3,14,Math.PI,6,8,2.4);lay(w,[["tyres",4,-8],["tyres",4,-6.6],["drum",5,2],["drum",5.6,3.2],["barrel",-10,-6],["tree",-15,-12],["cactus",6,12]]);w.cast("detector",4,6,3);
  lay(site(63,412),[["barrel",0,-22],["crate",1,-20.6],["crate",-1,-12],["bench",2.4,-4,-half],["barrel",0,6],["crate",.4,7.4],["bench",2.4,16,-half],["drum",-1,22]]);site(63,412).cast("retiree",2.6,0,0,half);site(63,412).cast("surfer",0,12,3);k.car("launch",81,419,0,red,{y:0});
  // Behind the hotels: shade, and a ramp towards the long jump.
  const u=site(146,231);u.pad(0,0,30,13,pink,4);u.ramp(6,0,half,5,8,2);for(let i=0;i<4;i++){u.put("parasol",-13+i*4,-4);u.put("lounger",-12+i*4,-4.6)}lay(u,[["flamingo",-14,3],["flamingo",-12.6,4],["palm",-9,5],["cafe",-3,5],["flower",13,5]]);u.cast("retiree",-7,1,2);
  // The quiet corners.
  lay(site(-342,-438),[["tree",-20,0],["bench",-13,2,Math.PI],["flower",-7,0],["tree",0,1],["cafe",7,0],["bush",12,1],["tree",18,0],["flamingo",24,1]]);lay(site(-368,34),[["tree",-5,-9],["cactus",3,-6],["rock",-3,0],["bench",4,4,-half],["tree",-4,9],["flower",3,11]]);lay(site(-404,410),[["cactus",-8,-26],["bush",4,-18],["cactus",-4,-6,0,1.4],["rock",8,4,0,1.3],["cactus",0,14],["barrel",9,18],["rock",-9,22]]);
  lay(site(54,-120),[["bench",3,-16,-half],["flower",-4,-10],["bin",3,-4],["stall",-2,3,half],["bench",3,10,-half],["flower",-4,17]]);site(54,-120).cast("foodie",0,3,0,-half);
  // Back lanes: washing, paddling pools, a hedge to clear, and never more than two seconds of nothing.
  for(const [x,z0,yaw,long,w,n] of lanes){
    const s=site(x,z0,yaw);
    for(let i=0,d=4;d<long-3;i++,d+=7){const e=i%2?1:-1,o=e*(w/2-1),j=(i+n)%6;
      if(j===0)line(s,-w/2,d,w/2,d);
      else if(j===1){s.pad(o*.9,d,3.8,3.8,sun,6,1,0,14);s.pad(o*.9,d,3.1,3.1,"#5cc9d6",8,2,0,14);s.put("flamingo",o*.9,d,i);s.put("chair",-o,d+1,-e*half)}
      else if(j===2){s.box(o,0,d,1.7,1.2,1.7,party[i%5]);s.bit("gable",o,1.2,d,2,.9,2,red);s.put("bin",-o,d)}
      else if(j===3){s.ramp(0,d,0,4,5,1.3);for(const q of [5.6,7.4,9.2])s.put(q>7&&q<8?"crate":"melon",0,d+q,0,{y:q>7&&q<8?2.3:2,tint:"#ffd873"});s.put("hedge",o,d+2,half);s.put("hedge",-o,d-1,half)}
      else if(j===4){s.put("parasol",o,d);s.put("crate",-o,d);s.put("crate",-o,d+1.1)}
      else{hedges(s,o,d+2,o-e*(w-4.6),d+2,1.9);s.put("bench",o,d-2,-e*half)}
    }
    const p=s.at(w/4,long*.45);k.late.push([["kid","retiree","yogi","dancer"][n%4],p.x,p.z,3,yaw]);
  }
  alleys(k,site,buildings);crossing(site);
}
// The night ride to the yacht: a clear lane 11 m wide, with jumps and cargo beside it.
function crossing(site:Kit){
  const way=2.578,s=site(182,440,way,0),red="#ff6f61",sun="#ffb52e",milk="#fff1ce",ink="#24304a",pink="#ff9ec0";
  for(const [x,z] of [[-9.2,62],[9.2,120],[-9.2,180],[-37,128]])s.ramp(x,z,0,7,13,3.4,-.8);
  for(const [x,z,turn,c] of [[20,58,.6,red],[-72,104,-2.3,sun],[20,168,2.4,"#2fa6a0"],[-66,204,.5,pink]] as const){
    const p=s.at(x,z),b=site(p.x,p.z,way+turn,0);
    b.box(0,-.6,-.4,3,1.7,6.4,c);b.bit("wedge",0,-.6,3.7,3,1.7,1.8,c);b.box(0,1.1,-.4,3.2,.12,6.6,milk,{soft:true});b.box(0,1.2,-1.6,2,1.6,2.2,milk);b.box(0,1.9,-1.6,2.06,.5,1.5,"#ffd873",{soft:true,glow:190});b.box(0,2.8,-1.6,2.5,.14,2.7,c,{soft:true});
    b.rod([0,2.9,-1.6],[0,6.4,-1.6],.1,ink);b.wire([0,6.3,-1.6],[0,1.4,4.2],sun);b.glow(0,4,1,"#ffc987",12);
  }
  for(const [x,z] of [[8,88],[-8.4,146],[9,206],[-33,84],[-27,196]])for(let i=0;i<3;i++)s.put(i>1?"barrel":"crate",x+(i%2)*1.5,z+i*1.4,i,{y:-.35});
  for(let z=34;z<240;z+=24)for(const e of [-1,1]){s.bit("drum",e*14.4,-.2,z,.42,.4,.42,red,{sides:5});s.bit("drum",e*14.4,.2,z,.3,.5,.18,"#ffd873",{glow:220,sides:5})}
}
// Gaps between buildings: coins and lights in the tight ones, something to dodge or jump in the rest.
function alleys(k:Tools,site:Kit,list:Building[]){
  const flat=list.filter(b=>b.x<130&&["shop","deco","tower","shed"].includes(b.style)).map(b=>{const t=Math.abs(Math.sin(b.yaw))>.7,w=(t?b.d:b.w)/2,d=(t?b.w:b.d)/2;return [b.x-w,b.x+w,b.z-d,b.z+d,+(b.style==="deco")]});let n=0;
  const piles:PropKind[][]=[["bin","crate","crate"],["barrel","tyres","drum"],["cone","crate","bin"],["crate","box","bin"]];
  for(const a of flat)for(const b of flat)if(b[0]-a[1]<8.2&&b[2]-a[3]<8.2&&b[1]>a[0]&&b[3]>a[2])for(const turn of [0,half]){
    const i=turn?2:0,j=2-i,g=b[i]-a[i+1],lo=Math.max(a[j],b[j]),long=Math.min(a[j+1],b[j+1])-lo,mid=(b[i]+a[i+1])/2;if(g<2.9||g>8.2||long<9)continue;
    const s=turn?site(lo,mid,turn):site(mid,lo),put=(kind:PropKind,x:number,z:number,e={})=>{const p=s.at(x,z);if(k.open(p.x,p.z,.5))s.put(kind,x,z,z,e)};n++;
    if(g<4.2){for(let z=3;z<long-2;z+=5)put("crate",z%2?.5:-.5,z,{tint:"#ffd873"});if(long>30)for(const e of [-1,1])s.bit("mural",e*(g/2-.05),.2,long/2,22,6.4,0,"#ffffff",{sides:(n+e+4)%4,turn:-e*half});s.glow(0,3,long/2,"#ff9ec0",12)}
    else{const kinds=piles[n%4];for(let z=2.5,q=0;z<long-1.5;z+=4.6,q++)put(kinds[q%3],(q%2?1:-1)*(g/2-.8),z);if(long>17&&n%3===1&&!a[4]&&!b[4])s.ramp(0,long/2,n%2?Math.PI:0,3.2,4.5,1.2)}
    for(let z=1;n%2&&z<long-9;z+=14)s.wire([-g/2,5.6,z],[g/2,5.2,z+8],n%4>1?"#fff1ce":"#ff9ec0");
  }
}
