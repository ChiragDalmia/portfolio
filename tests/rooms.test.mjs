import "../city/later.ts";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import test from "node:test";
import {build} from "esbuild";
import {idle} from "../city/game.ts";
import {plan} from "../city/plan.ts";
import {Room,board,layout} from "../city/rooms.ts";
import {Town,rides} from "../city/town.ts";
const load=async file=>{const o=await build({stdin:{contents:(file==="lens.ts"?'import "./within";':"")+`export * from "./${file}"`,resolveDir:new URL("../app/explore/_city/",import.meta.url).pathname.replace(/^\/(\w:)/,"$1")},bundle:true,write:false,format:"cjs",platform:"node",logLevel:"error",external:["three","./wing"]});const m={exports:{}};new Function("module","exports","require",o.outputFiles[0].text)(m,m.exports,createRequire(import.meta.url));return m.exports};
const {Solid,pieces}=await load("decor.ts");
const kinds=["records","food","cafe","pawn","salon","gear","laundry","hotel","project","crown","garage","villa","courier","light","hangar","park","school","mango","cup","taco","raft","sunset","dentist","tattoo"];
const shown=(kind,seed,name="")=>{const l=layout(kind,seed,name);return l.things.map(t=>{const k=new Solid(),name=t.as??(t.round?"tub":"box");if(name!=="guitar"){assert.ok(pieces[name],kind+" has no piece called "+name);k.at(-t.x,t.y,t.z);pieces[name](k,t,{kind,r:()=>.4,h:l.h,seed})}return {t,name,k,l}})};
const span=(p,i)=>{let lo=1e9,hi=-1e9;for(let j=i;j<p.length;j+=3){lo=Math.min(lo,p[j]);hi=Math.max(hi,p[j])}return [lo,hi]};
test("whatever you bump into in a room is seen there",()=>{
  for(const kind of kinds)for(let seed=0;seed<7;seed++){const all=shown(kind,seed);for(const {t,name,k,l} of all){
    assert.ok(k.p.every(Number.isFinite)&&Math.max(-1,...k.i)<k.count,kind+" "+name);
    // The wall of a round room is drawn by the room, and the plane in the hangar is a plane.
    if(t.turn&&l.round||name==="craft")continue;
    if(name==="none"){if(t.solid)assert.ok(all.some(o=>o.k.count&&Math.abs(o.t.x-t.x)<1.6&&Math.abs(o.t.z-t.z)<1.6),kind+" has something nobody can see at "+t.x+", "+t.z);continue}
    if(!t.solid)continue;const [x0,x1]=span(k.p,0),[y0,y1]=span(k.p,1),[z0,z1]=span(k.p,2);
    assert.ok(x0<-t.x-t.w*.25+.12&&x1>-t.x+t.w*.25-.12&&z0<t.z-t.d*.25+.12&&z1>t.z+t.d*.25-.12,kind+" "+name+" is narrower than what stops him");
    assert.ok(y0<t.y+.2&&y1>Math.min(t.y+t.h*.6,1.2),kind+" "+name+" is shorter than what stops him");
    assert.ok(x0>-l.w/2-.35&&x1<l.w/2+.35&&z1<l.d+.6,kind+" "+name+" goes far through the wall");
  }}
});
test("no lamp floats and no room is without one",()=>{
  for(const kind of kinds){const all=shown(kind,1),lamps=all.filter(o=>["lamp","chandelier"].includes(o.name));assert.ok(lamps.length,kind+" is dark");for(const {k,l,t} of lamps)assert.ok(Math.abs(span(k.p,1)[1]-l.h)<.1,kind+" has a lamp that hangs on nothing at "+t.x+", "+t.z)}
});
test("from the door the name over the counter reads under every lamp and past everything that stands or hangs in the room",()=>{
  for(const kind of kinds)for(let seed=0;seed<7;seed++){
    const all=shown(kind,seed),{l}=all[0],b=board(l),eye=[0,2.92,-2.45];
    for(const {k,name} of all)if(k.count&&name!=="column"&&!l.sign){
      // Where it is seen against the wall the name hangs on.
      let x0=9,x1=-9,y0=9,y1=-9;for(let i=0;i<k.p.length;i+=3){const t=(l.d-eye[2])/(k.p[i+2]-eye[2]),x=k.p[i]*t,y=eye[1]+(k.p[i+1]-eye[1])*t;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
      assert.ok(x0>b.wide/2||x1<-b.wide/2||y0>b.y+b.h*.5||y1<b.y-b.h*.5,kind+" has a "+name+" in front of its name");
    }
  }
});
// Every room behind a door, once for each way it is furnished.
const {Lens}=await load("lens.ts"),town=new Town(plan(Array.from({length:6},(_,i)=>({id:"w"+i,title:"Work "+i})))),rooms=[...new Map(town.doors.map(d=>{const r=new Room(town.plan,d);return [r.layout,d]})).values()];
const solidOf=layout=>layout.things.filter(t=>t.as!=="rug").map(t=>{const k=new Solid(),name=t.as??(t.round?"tub":"box");k.at(-t.x,t.y,t.z);if(pieces[name])pieces[name](k,t,{kind:"gear",r:()=>.4,h:layout.h,trim:layout.trim});k.is=name;return k});
const cuts=(k,a,b)=>{
  const v=[0,1,2].map(i=>b[i]-a[i]),P=i=>[k.p[i*3],k.p[i*3+1],k.p[i*3+2]];
  for(let i=0;i<k.i.length;i+=3){
    const p=P(k.i[i]),q=P(k.i[i+1]),s=P(k.i[i+2]),e=q.map((n,j)=>n-p[j]),f=s.map((n,j)=>n-p[j]),h=[v[1]*f[2]-v[2]*f[1],v[2]*f[0]-v[0]*f[2],v[0]*f[1]-v[1]*f[0]],det=e[0]*h[0]+e[1]*h[1]+e[2]*h[2];if(Math.abs(det)<1e-9)continue;
    const o=a.map((n,j)=>n-p[j]),u=(o[0]*h[0]+o[1]*h[1]+o[2]*h[2])/det;if(u<0||u>1)continue;const g=[o[1]*e[2]-o[2]*e[1],o[2]*e[0]-o[0]*e[2],o[0]*e[1]-o[1]*e[0]],w=(v[0]*g[0]+v[1]*g[1]+v[2]*g[2])/det;if(w<0||u+w>1)continue;
    const t=(f[0]*g[0]+f[1]*g[1]+f[2]*g[2])/det;if(t>.02&&(1-t)*Math.hypot(...v)>.3)return true;
  }
  return false;
};
test("in every room the camera sees all of him from a fair way off, wherever he stands along the walls",()=>{
  const bad=[];let n=0,worst=0,near=9,where;
  for(const d of rooms){
    if(d.kind==="yard")continue;town.enter(d);const {game,room}=town,{hero:h}=game,{w,d:deep}=room.layout,drawn=solidOf(room.layout),l=new Lens(game),spots=[];
    const at=(x,z)=>{const p=room.at(x,z);if(!room.world.hit(p.x,p.z,.36,200,1.7,.3))spots.push([x,z])};
    for(let x=-w/2+.4;x<=w/2-.39;x+=1.3){at(x,.4);at(x,deep-.4)}for(let z=.4;z<deep;z+=1.3){at(-w/2+.4,z);at(w/2-.4,z)}
    for(const [x,z] of spots)for(let a=0;a<4;a++){
      const p=room.at(x,z);Object.assign(h,{x:p.x,z:p.z,y:200,vx:0,vy:0,vz:0,ground:true,state:"foot",yaw:room.yaw+a*Math.PI/2});l.still=true;l.pitch=.24;l.yaw=h.yaw;for(let i=0;i<50;i++)l.update(game,1/60,1.6,false,room);
      n++;const far=Math.hypot(l.x-h.x,l.y-h.y-1.2,l.z-h.z),q=room.local(l),eye=[-q.x,l.y-200,q.z],me=y=>[-x,y,z],side=Math.atan2((h.x-l.x)*Math.cos(l.yaw)-(h.z-l.z)*Math.sin(l.yaw),(h.x-l.x)*Math.sin(l.yaw)+(h.z-l.z)*Math.cos(l.yaw)),tip=Math.atan2(l.y-h.y-1.2,Math.hypot(l.x-h.x,l.z-h.z))-l.pitch;
      const why=far<1.6?"only "+far.toFixed(2)+" m":Math.abs(side)>.6||Math.abs(tip)>.42?"out of the picture":drawn.some(k=>cuts(k,eye,me(1.5))&&cuts(k,eye,me(1.1)))?"behind the "+drawn.filter(k=>cuts(k,eye,me(1.5))&&cuts(k,eye,me(1.1))).map(k=>k.is).join(" and "):"";
      if(why)bad.push(d.name+" at "+x.toFixed(1)+","+z.toFixed(1)+" facing "+a+": "+why);
    }
    // And on the move: he runs along the walls, turning at whatever stops him.
    let turn=0,stuck=0,close=0;Object.assign(h,room.at(0,1.5),{y:200,yaw:room.yaw});l.still=true;l.yaw=h.yaw;
    for(let i=0;i<60*24;i++){
      const a=room.yaw+turn*Math.PI/2-l.yaw,was=[h.x,h.z];game.step(1/60,{...idle,x:-Math.sin(a),y:Math.cos(a),view:l.yaw});game.events.length=0;l.update(game,1/60,1.6,false,room);
      stuck=Math.hypot(h.x-was[0],h.z-was[1])<.02?stuck+1:0;if(stuck>12){turn+=i%7<5?1:2;stuck=0}
      const far=Math.hypot(l.x-h.x,l.y-h.y-1.2,l.z-h.z);close=far<1.6?close+1:0;worst=Math.max(worst,close);if(far<near){near=far;where=d.name+" "+Object.values(room.local(h)).map(n=>n.toFixed(1))+" lens "+Object.values(room.local(l)).map(n=>n.toFixed(1))}
    }
    town.empty();
  }
  assert.ok(worst<40&&near>1.25,"on the move it came as near as "+near.toFixed(2)+" m in "+where+" and stayed too close for "+worst+" frames");
  assert.ok(n>8000,"only "+n);assert.equal(bad.length,0,bad.length+" of "+n+"\n"+bad.filter((_,i)=>i%Math.ceil(bad.length/40)===0).join("\n"));
});
test("in the lift the camera keeps a fair way off and never closer than the walls let it, wherever he stands and looks",()=>{
  rides.take(town,true);const {game,room}=town,{hero:h}=game,l=new Lens(game);let near=9;
  for(const x of [-1.6,0,1.6])for(const z of [.5,2,3.5])for(let a=0;a<12;a++){Object.assign(h,room.at(x,z),{yaw:room.yaw+a*Math.PI/6,vx:0,vz:0});l.still=true;l.pitch=.24;l.yaw=h.yaw;l.hold=9;for(let i=0;i<40;i++)l.update(game,1/60,1.6,false,room);near=Math.min(near,Math.hypot(l.x-h.x,l.y-h.y-1.2,l.z-h.z));const q=room.local(l);assert.ok(Math.abs(q.x)<4.5&&q.z>-2&&q.z<6.4&&l.y<203.1,"it left the shaft")}
  assert.ok(near>1.5,"only "+near.toFixed(2)+" m");town.empty();
});
test("nothing he can see at the height of his legs and chest lets him walk through it",()=>{
  for(const d of rooms.map(l=>l)){
    const room=new Room(town.plan,d),l=room.layout;for(const t of l.things){
      const name=t.as??(t.round?"tub":"box");if(["rug","none","craft","guitar","reach"].includes(name))continue;const k=new Solid();k.at(-t.x,t.y,t.z);pieces[name](k,t,{kind:room.kind,r:()=>.4,h:l.h,trim:l.trim,seed:1});
      for(let i=0;i<k.p.length;i+=3){
        const [x,y,z]=[k.p[i],k.p[i+1],k.p[i+2]];if(y<.35||y>1.6||z>l.d-.45||z<.45||Math.abs(x)>l.w/2-.45)continue;const p=room.at(-x,z);
        assert.ok(room.world.hit(p.x,p.z,.34,room.y+.02,1.7,.2),d.name+" lets him through its "+name+" at "+(-x).toFixed(1)+", "+z.toFixed(1)+", "+y.toFixed(1)+" up");
      }
    }
  }
});
test("whoever sits, sits on something and stays there, and nobody else stands in the furniture",()=>{
  let sat=0;
  for(const d of rooms){
    town.enter(d);const r=town.room,g=town.game;for(let i=0;i<40;i++)town.step(1/30,idle);
    for(const a of g.actors){const p=r.local(a);if(a.clip==="sit"){sat++;assert.equal(a.state,"still");assert.ok(r.layout.things.some(t=>["sofa","stool","barstool","bench"].includes(t.as)&&Math.abs(t.x-p.x)<t.w/2&&Math.abs(t.z-p.z)<t.d/2),d.name+" has somebody sitting on air");assert.ok(a.y-r.y<.5,d.name+" has somebody standing on a seat")}
      else assert.ok(!r.world.hit(a.x,a.z,.2,a.y+.02,1.7,.2),d.name+" has "+a.name+" standing in the furniture")}
    town.exit();
  }
  assert.ok(sat>20,"hardly anybody sits");
});
test("the lift lets him out when he walks through its open doors, and not before",()=>{
  town.enter(town.doors.find(d=>d.kind==="crown"));rides.take(town,true);const walk={...idle,y:1,view:town.room.yaw+Math.PI};
  for(let i=0;i<30*4;i++)town.step(1/30,walk);assert.ok(town.lift,"he walked out between two floors");for(let i=0;i<30*5&&town.room;i++)town.step(1/30,walk);assert.ok(!town.room&&town.game.hero.y>90);
});
test("nobody walks up onto a table",()=>{
  for(const kind of ["cafe","records","taco","cup"]){
    const town=new Town(plan([])),door=town.doors.find(d=>d.kind===kind);if(!door)continue;const h=town.game.hero;town.enter(door);const room=town.room,ground=h.y;
    for(let k=0;k<12;k++){for(let i=0;i<120;i++){town.step(1/60,{...idle,x:Math.sin(k*.52),y:Math.cos(k*.52),run:true});if(town.room!==room)break;assert.ok(h.y-ground<.4,`${kind}: he stands ${(h.y-ground).toFixed(2)} m up`)}if(town.room!==room)break}
  }
});
