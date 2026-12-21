import { Mesh, shade, type Paint, type XYZ } from "../../city/mesh.ts";
import type { Atlas } from "../../city/atlas.ts";
import { areaAt } from "../../city/atlas.ts";
import { angle, contacts, distance, hash, inside, nearestOn, offset, random, type Point, type Solid } from "../../city/spatial.ts";
import { publicSquare, shore, type Terrain } from "../../city/terrain.ts";

// Street furniture. Nothing here is interactive: it gives a square something
// to walk around, and never narrows a road, a doorway or a route.
export type Item=Point&{kind:string;y:number;yaw:number;seed:number};
const sizes:Record<string,[number,number,number]>={lamp:[.24,.24,5.2],planter:[2.3,.9,.72],cafe:[1.5,1.5,1.1],stall:[3.2,2,2.6],bed:[4.4,1.9,.5],
  crates:[1.7,1.2,1.1],column:[1.1,1.1,3],bollards:[3.4,.25,.8],bin:[.55,.55,1],bush:[1.5,1.5,1.1],rock:[1.7,1.4,.9],hedge:[4.6,.9,1.05],sail:[3,8,9],post:[.6,.5,1.35]};
const ink="#25344e",milk="#fff1ce",wood="#a8603f",leaf="#4d9a52",dark="#33784d";
const cloth=["#e2523f","#f2a33a","#3f9c94","#3d6fa8","#c4518c"],bloom=["#ff7a5c","#ffc648","#ff9ec0","#fff4dd","#b98cff"];

export function dress(atlas:Atlas,land:Terrain,buildings:Solid[],trees:number[][]) {
  const items:Item[]=[],solids:Solid[]=[];
  const grid=new Map<string,Solid[]>(),key=(x:number,z:number)=>Math.floor(x/32)+","+Math.floor(z/32);
  const store=(b:Solid)=>{for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const k=key(b.x+i*32,b.z+j*32);grid.set(k,[...grid.get(k)??[],b])}};
  buildings.forEach(store);
  const doors=atlas.places.filter(p=>p.handler||p.kind==="vehicle"||p.kind==="npc");
  // The walk from each address to the nearest pavement stays open.
  const lanes=doors.map(p=>{
    let best=Infinity,to:Point=p.approach;
    for(const s of land.near(p.approach.x,p.approach.z)){
      const q=nearestOn(p.approach,s.a,s.b);
      if(q.d2<best){best=q.d2;to={x:q.x,z:q.z}}
    }
    return {a:p.approach,b:to};
  });
  const views=atlas.places.filter(p=>p.prefab==="lookout");
  // Boats at anchor leave the ferry route, every water errand and the
  // floatplane's run clear.
  const sea=atlas.lines.filter(l=>l.model==="ferry").flatMap(l=>l.points.slice(1).map((p,i)=>({a:{x:l.points[i][0],z:l.points[i][1]},b:{x:p[0],z:p[1]},r:24})));
  for(const p of atlas.places){
    const berth=shore(p.x,p.z)<0;
    if(berth&&(p.kind==="vehicle"||p.prefab==="pier"))sea.push({a:p,b:offset(p,(p.yaw??0)*Math.PI/180,0,p.prefab==="plane"?420:70),r:p.prefab==="plane"?36:22});
    const stops=(p.steps??[]).map(s=>atlas.places.find(q=>q.id===s.target)).filter(q=>q&&shore(q.x,q.z)<0) as Point[];
    stops.forEach((b,i)=>sea.push({a:stops[i-1]??b,b,r:20}));
  }
  const course=(p:Point)=>sea.some(s=>nearestOn(p,s.a,s.b).d2<s.r**2);
  const free=(p:Point,r:number,road:number)=>inside(p.x,p.z,18)&&
    !land.near(p.x,p.z).some(e=>nearestOn(p,e.a,e.b).d2<(r+e.road.width/2+(e.road.circuit!==undefined?22:["street","avenue","snow"].includes(e.road.prefab)?2.35+road:road))**2)&&
    !doors.some(q=>distance(q,p)<r+(q.kind==="building"?4.6:3.1)||distance(q.approach,p)<r+2.7)&&
    !lanes.some(l=>nearestOn(p,l.a,l.b).d2<(r+1.7)**2)&&
    !views.some(v=>{const a=(v.yaw??0)*Math.PI/180,q=offset(v,a,0,7);return distance(q,p)<r+5||distance(v,p)<r+6})&&
    !trees.some(t=>Math.hypot(t[0]-p.x,t[2]-p.z)<r+(t[4]===3?.8:1.3));
  function put(kind:string,p:Point,yaw:number,road=.7){
    const [w,d,h]=sizes[kind],r=Math.hypot(w,d)/2;
    if(!free(p,r,road))return false;
    const water=kind==="sail",y=water?0:land.ground(p.x,p.z);
    if(!water&&y<1.02)return false;
    const x=Math.round(p.x*100)/100,z=Math.round(p.z*100)/100;
    const b:Solid={x,z,w,d,h:water?2.2:h,base:water?-.4:y,yaw,id:"dress."+items.length};
    if((grid.get(key(x,z))??[]).some(o=>Math.abs(o.x-x)<30&&Math.abs(o.z-z)<30&&contacts({...b,base:y,h:4},o,.75)))return false;
    items.push({kind,x,z,y,yaw,seed:hash(9,b.id)});store(b);
    // Bushes give way. Everything else is as solid as it looks.
    if(kind!=="bush")solids.push(b);
    return true;
  }
  // Lamps line both kerbs, staggered, and stop short of every junction.
  for(const s of land.all){
    const r=s.road;
    if(!["street","avenue"].includes(r.prefab)||r.circuit!==undefined||r.layer)continue;
    const yaw=angle(s.a,s.b),side=r.width/2+2.05;
    for(let n=9,k=0;n<s.length-6;n+=17,k++){
      const sign=k%2?1:-1,p=offset(offset(s.a,yaw,0,n),yaw,sign*side,0);
      if(!inside(p.x,p.z,18)||land.near(p.x,p.z).some(e=>e.road.id!==r.id&&nearestOn(p,e.a,e.b).d2<(e.road.width/2+.9)**2))continue;
      if(doors.some(q=>distance(q,p)<3.4||distance(q.approach,p)<2.4)||lanes.some(l=>nearestOn(p,l.a,l.b).d2<1.1))continue;
      if(views.some(v=>distance(offset(v,(v.yaw??0)*Math.PI/180,0,5),p)<5.5))continue;
      const y=land.ground(p.x,p.z)+.17;
      if(y<1.05||solids.some(b=>Math.abs(b.x-p.x)<9&&Math.abs(b.z-p.z)<9&&b.h>4&&distance(b,p)<9))continue;
      const b:Solid={x:Math.round(p.x*100)/100,z:Math.round(p.z*100)/100,w:.24,d:.24,h:5.2,base:y-.2,yaw,id:"dress."+items.length};
      if((grid.get(key(b.x,b.z))??[]).some(o=>contacts(b,o,.5)))continue;
      items.push({kind:"lamp",x:b.x,z:b.z,y,yaw:yaw+(sign>0?-Math.PI/2:Math.PI/2),seed:hash(3,b.id)});solids.push(b);store(b);
    }
  }
  const rand=random(5102026);
  for(let x=-1000;x<1000;x+=8)for(let z=-740;z<740;z+=8){
    const p={x:x+rand()*6.5,z:z+rand()*6.5},n=rand(),turn=Math.round(rand()*4)*Math.PI/2,d=shore(p.x,p.z);
    if(d<-26){
      // A few boats lie at anchor off the quays.
      if(d>-150&&n<.012&&Math.abs(p.x)<900&&!course(p))put("sail",p,rand()*6.28,9);
      continue;
    }
    if(d<5)continue;
    const area=areaAt(atlas.regions,p).id;
    if(publicSquare(p.x,p.z)){
      const market=area==="market"||area==="studio"||area==="commons";
      if(n<.17)put("planter",p,turn);
      else if(n<.3)put("cafe",p,turn);
      else if(n<.385)put(market?"stall":"bed",p,turn);
      else if(n<.46)put("bed",p,turn);
      else if(n<.5)put("column",p,turn);
      else if(n<.56)put("bin",p,turn);
      else if(n<.62)put("crates",p,turn);
    }else if(z< -370&&x<0){if(n<.09)put("rock",p,rand()*6.28,1.4)}
    else if(n<.11)put("bush",p,rand()*6.28,1);
    else if(n<.155)put("rock",p,rand()*6.28,1.2);
    else if(n<.18&&area!=="ridge")put("hedge",p,turn,1);
    else if(n<.2&&d<40)put("crates",p,turn,1);
  }
  return {items,solids};
}

export function furnish(mesh:Mesh,t:Item) {
  const {y,yaw}=t,rand=random(t.seed),pick=<V,>(list:V[])=>list[Math.floor(rand()*list.length)];
  const at=(dx:number,dy:number,dz:number):XYZ=>{const p=offset(t,yaw,dx,dz);return [p.x,y+dy,p.z]};
  const box=(dx:number,dy:number,dz:number,w:number,h:number,d:number,c:Paint,glow=0,base=false)=>mesh.box(...at(dx,dy,dz),w,h,d,c,yaw,glow,base);
  const drum=(dx:number,dy:number,dz:number,r:number,h:number,c:Paint,sides=7,top=r,glow=0)=>mesh.cylinder(...at(dx,dy,dz),r,h,c,sides,top,glow);
  const shrub=(dx:number,dy:number,dz:number,r:number,c:Paint)=>{drum(dx,dy+r*.3,dz,r*.72,r*.62,shade(c,.84),7,r);drum(dx,dy+r*.82,dz,r,r*.44,c,7,r*.62)};
  if(t.kind==="lamp"){
    drum(0,.3,0,.17,.6,ink,6,.11);drum(0,2.6,0,.075,4.6,ink,6,.055);
    mesh.rod(at(0,4.85,0),at(0,5.16,.95),.045,ink,4);box(0,5.1,1.06,.4,.1,.72,ink);box(0,5.01,1.06,.3,.09,.58,"#fff0c4",236,true);
    if(t.seed%3===0){box(.38,3.55,0,.62,1.15,.035,pick(cloth));mesh.rod(at(0,4.16,0),at(.72,4.16,0),.025,ink,4)}
    if(t.seed%4===1){drum(.42,3.62,0,.27,.3,wood,6,.34);shrub(.42,3.72,0,.4,leaf);drum(.34,4.02,.12,.09,.08,pick(bloom),5)}
  }else if(t.kind==="planter"){
    const c=pick(["#c9744f","#466a86","#e8d2a8"]);
    box(0,.28,0,2.3,.56,.9,c);box(0,.55,0,2.38,.08,.98,shade(c,1.18));box(0,.57,0,2.1,.07,.7,"#5b4033");
    for(let i=0;i<4;i++){const u=(i-1.5)*.52;shrub(u,.55,(rand()-.5)*.2,.27+rand()*.13,i%2?leaf:dark);drum(u+.1,.98,.14,.07,.07,pick(bloom),5)}
  }else if(t.kind==="cafe"){
    const c=pick(cloth);
    drum(0,.39,0,.05,.76,ink,5);drum(0,.03,0,.3,.06,ink,8);drum(0,.78,0,.52,.06,milk,10);
    drum(0,1.6,0,.035,2,ink,5);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,b=a+Math.PI/4,r=1.32;
      mesh.face([at(Math.sin(a)*r,2.24,Math.cos(a)*r),at(Math.sin(b)*r,2.24,Math.cos(b)*r),at(0,2.78,0)],i%2?milk:c);
      mesh.quad(at(Math.sin(a)*r,2.1,Math.cos(a)*r),at(Math.sin(b)*r,2.1,Math.cos(b)*r),at(Math.sin(b)*r,2.24,Math.cos(b)*r),at(Math.sin(a)*r,2.24,Math.cos(a)*r),i%2?milk:c,.9);
    }
    for(const s of [-1,1]){box(s*.86,.46,0,.42,.06,.42,wood);box(s*1.05,.72,0,.05,.5,.42,wood);for(const k of [-1,1])box(s*.86,.22,k*.17,.35,.44,.05,ink)}
    drum(.14,.86,.1,.045,.1,milk,6);drum(-.15,.85,-.12,.04,.08,c,6);
  }else if(t.kind==="stall"){
    const c=pick(cloth),n=8;
    box(0,.45,.1,3,.9,1.3,wood);box(0,.93,.1,3.16,.08,1.46,shade(wood,1.25));
    for(const a of [-1,1])for(const b of [-1,1])box(a*1.5,1.3,b*.9,.08,2.6,.08,ink);
    for(let i=0;i<n;i++){
      const l=(i/n-.5)*3.5,r=((i+1)/n-.5)*3.5,p=i%2?milk:c;
      mesh.quad(at(l,2.35,1.35),at(r,2.35,1.35),at(r,2.78,-1.05),at(l,2.78,-1.05),p);mesh.quad(at(l,2.12,1.37),at(r,2.12,1.37),at(r,2.35,1.35),at(l,2.35,1.35),p,.88);
    }
    for(let i=0;i<4;i++){
      box((i-1.5)*.73,1.05,.12,.64,.2,1.1,shade(wood,1.1));
      const fruit=pick(["#f2622e","#ffbf33","#d43a35","#82b944"]);
      for(let k=0;k<5;k++)drum((i-1.5)*.73+(k%2-.5)*.26,1.21,-.25+k*.18,.11,.14,fruit,5,.05);
    }
    box(0,2.28,.95,.9,.05,.08,"#ffe3a2",225);
  }else if(t.kind==="bed"){
    box(0,.2,0,4.4,.42,1.9,"#d9b98f");box(0,.4,0,4.46,.08,1.96,"#f6dcb0");box(0,.42,0,4.06,.06,1.56,"#5b4033");
    const a=pick(bloom),b=pick(bloom);
    for(let i=0;i<17;i++){const u=(i%6-2.5)*.7+(rand()-.5)*.3,v=(Math.floor(i/6)-1)*.5+(rand()-.5)*.2;
      drum(u,.55,v,.13,.26,i%3?leaf:dark,5,.08);drum(u,.73,v,.13,.1,i%2?a:b,6,.07)}
    shrub(0,.42,0,.42,dark);
  }else if(t.kind==="crates"){
    const c=pick(["#c98a4e","#b8703f"]);
    box(-.42,.38,0,.82,.76,.86,c);box(.45,.3,.1,.72,.6,.72,shade(c,1.14));box(-.34,1.02,.04,.66,.5,.62,shade(c,1.08));
    for(const v of [.16,.6])box(-.42,v,0,.86,.08,.9,shade(c,.72));drum(.55,.78,.1,.2,.36,"#3d6fa8",8);
  }else if(t.kind==="column"){
    drum(0,.15,0,.56,.3,ink,12);drum(0,1.45,0,.47,2.4,milk,12);drum(0,2.76,0,.62,.18,ink,12);drum(0,3.05,0,.5,.4,"#e2523f",12,.08);
    for(let i=0;i<4;i++){
      const a=yaw+i*Math.PI/2,q=offset(t,a,0,.5),c=pick(cloth),d=pick(bloom);
      mesh.box(q.x,y+1.5,q.z,.6,1.5,.04,c,a);mesh.box(q.x,y+1.72,q.z,.38,.38,.06,d,a);mesh.box(q.x,y+1.14,q.z,.44,.1,.06,milk,a);
    }
  }else if(t.kind==="bin"){
    drum(0,.45,0,.24,.86,"#3b7468",8,.27);drum(0,.92,0,.29,.09,ink,8);
  }else if(t.kind==="bush"){
    const c=pick([leaf,dark,"#6aa84f","#c9772f"]);
    shrub(0,0,0,.72,c);shrub(.55,0,.25,.48,shade(c,1.08));shrub(-.45,0,.35,.42,shade(c,.92));
  }else if(t.kind==="rock"){
    const c=pick(["#a6a29c","#8f949c","#b3a38f"]);
    drum(0,.26,0,.82,.6,c,6,.6);drum(.02,.66,0,.6,.26,shade(c,1.12),6,.28);drum(.78,.14,.4,.36,.34,shade(c,.92),5,.2);
  }else if(t.kind==="hedge"){
    box(0,.5,0,4.6,1,.86,"#3f8a4c");box(0,1.02,0,4.4,.12,.7,"#63ad5a");
    for(let i=0;i<4;i++)box((i-1.5)*1.12+.2,.55,0,.7,1.06,.94,"#4d9a52");
  }else if(t.kind==="sail"){
    const c=pick(cloth);
    for(const s of [-1,1]){
      mesh.quad(at(s*.2,-.3,-3.4),at(s*.2,-.3,2.4),at(s*1.15,.75,2),at(s*1.2,.75,-3.6),milk,.95);
      mesh.face([at(s*.2,-.3,2.4),at(0,.85,4.1),at(s*1.15,.75,2)],milk,.88);
    }
    mesh.face([at(-1.2,.72,-3.6),at(1.2,.72,-3.6),at(1.15,.72,2),at(0,.82,4.1),at(-1.15,.72,2)],"#c98a5e");
    mesh.face([at(-.2,-.3,-3.4),at(.2,-.3,-3.4),at(1.2,.75,-3.6),at(-1.2,.75,-3.6)],c);
    box(0,.98,-1.1,1.4,.6,2.2,milk);box(0,1.05,-1.1,1.44,.24,1.6,"#24506e",14);
    drum(0,4.7,.5,.07,8,wood,5,.04);mesh.rod(at(0,1.55,.45),at(0,1.6,-3.1),.05,wood,4);
    mesh.face([at(0,1.7,.38),at(0,8.4,.42),at(0,1.75,-3)],milk);mesh.face([at(0,1.3,3.7),at(0,7.9,.6),at(0,1.6,.75)],c);
  }
}
