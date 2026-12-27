import "../city/later.ts";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {createRequire} from "node:module";
import test from "node:test";
import {build} from "esbuild";
import {words} from "../city/cast.ts";
import {idle} from "../city/game.ts";
import {works} from "../city/guide.ts";
import {mounts} from "../city/garage.ts";
import {shore} from "../city/land.ts";
import {residents} from "../city/missions.ts";
import {plan} from "../city/plan.ts";
import {Town} from "../city/town.ts";

const load=async file=>{const o=await build({entryPoints:[new URL("../app/explore/_city/"+file,import.meta.url).pathname.replace(/^\/(\w:)/,"$1")],bundle:true,write:false,format:"cjs",platform:"node",logLevel:"error",external:["three"]});const m={exports:{}};new Function("module","exports","require",o.outputFiles[0].text)(m,m.exports,createRequire(import.meta.url));return m.exports};
const {phone,cup,grain}=await load("folk.ts"),{looks,bodyOf,women,Wardrobe}=await load("wardrobe.ts"),bodies=new Set(readdirSync(new URL("../city/art/people",import.meta.url)).map(f=>f.split(".")[0]));
test("nobody else is given the hero's body, and every body there is a use for exists",()=>{
  for(const [who,list] of Object.entries(looks))for(const n of list.split(" ")){assert.notEqual(n,"max",who+" would take the hero's place");assert.ok(bodies.has(bodyOf(n)),who+" is cast as "+n)}
  for(const id of Object.keys(residents))assert.ok(looks[id],id+" has no body of their own");
});
const city=plan(works);
// Everybody in one place, dressed as the game dresses them.
const dress=(w,actors,time,beach=true)=>actors.map(a=>({a,l:w.keep(a.id,a.kind,a.name,a.x,a.z,time,undefined,beach)}));
test("no two people in town look the same, wherever he goes",()=>{
  const town=new Town(city),g=town.game,w=new Wardrobe();let time=0,beside=0,pairs=0,met=0;
  for(const [x,z] of [[82,-279],[88,-336],[14,-483],[65,-389],[40,-303],[74,-186],[-20,-420],[-118,340],[180,220],[100,420],[-268,390],[34,-150],[-389,-200],[420,0]]){
    Object.assign(g.hero,{x,z,y:g.world.floor(x,z,60),vx:0,vz:0,state:"foot"});
    for(let i=0;i<40;i++){g.tick+=9;g.tick-=g.tick%10-1;g.flow.step();time+=1/6;const all=dress(w,g.actors,time);if(i%8)continue;
      const here=all.filter(({a})=>Math.hypot(a.x-x,a.z-z)<130);met+=here.length;
      for(let m=0;m<here.length;m++)for(let n=m+1;n<here.length;n++){const p=here[m],q=here[n],d=Math.hypot(p.a.x-q.a.x,p.a.z-q.a.z);if(d>40)continue;assert.notEqual(p.l.tag,q.l.tag,p.a.name+" and "+q.a.name+" are "+d.toFixed(1)+" m apart in the same clothes near "+[x,z]);if(d<8){pairs++;if(bodyOf(p.l.cast)===bodyOf(q.l.cast))beside++}}
    }
  }
  assert.ok(met>1500,"only "+met+" were met");assert.ok(beside<pairs*.02,beside+" of "+pairs+" pairs who stand together have the same body");
});
test("every room has its own people",()=>{
  const town=new Town(city),g=town.game,w=new Wardrobe(),worn={};let time=0,rooms=0;
  for(const d of town.doors){
    town.enter(d);time+=200;const all=dress(w,g.actors,time,false);rooms++;assert.equal(new Set(all.map(({l})=>bodyOf(l.cast))).size,all.length,d.name+" has the same person in it twice");
    for(const {a,l} of all){worn[l.cast]=(worn[l.cast]??0)+1;assert.ok(looks[a.kind],d.name+" has a "+a.kind+" nobody has clothes for")}town.exit();
    // The same shop has the same customers the next time.
    town.enter(d);const ids=g.actors.map(a=>a.id+a.kind);town.exit();town.enter(d);assert.deepEqual(g.actors.map(a=>a.id+a.kind),ids);town.exit();
  }
  for(const [c,n] of Object.entries(worn))assert.ok(n<rooms*.25,c+" is in "+n+" of "+rooms+" rooms");assert.ok(Object.keys(worn).length>26,"only "+Object.keys(worn).length+" bodies are ever seen indoors");
});
test("he is a he and she is a she, and hardly anybody is alone in their kind of clothes",()=>{
  for(const [kind,list] of Object.entries(looks))if(!(kind in residents)&&!["mime","cop","crew","mechanic","cook","sailor","valet","bather"].includes(kind))assert.ok(list.split(" ").length>2,kind+" has too few bodies");
  const w=new Wardrobe();for(const name of ["Ace","Hugo","Inez","Fern"])for(let i=0;i<40;i++)assert.equal(women.has(w.dress(name+i,"tourist",name,i*200,0,0,()=>0).cast),name==="Inez"||name==="Fern");
});
test("what is in a hand fits in a hand",()=>{
  for(const [name,g] of [["phone",phone()],["cup",cup()]]){g.computeBoundingBox();const {min,max}=g.boundingBox,tall=(max.y-min.y)/grain,wide=(max.x-min.x)/grain;assert.ok(tall>.1&&tall<.2,name+" is "+tall+" m tall");assert.ok(wide>.05&&wide<.1,name+" is "+wide+" m wide")}
});
test("somebody who falls stays in one piece, however they go down",async()=>{
  const {Doll}=await load("doll.ts"),{Pose,readMoves}=await load("motion.ts"),{readFigure}=await load("skin.ts"),art=n=>{const b=readFileSync(new URL("../city/art/people/"+n,import.meta.url));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};
  const {bones,hip}=readFigure(art("max.body")),idle=readMoves(art("core.moves")).find(m=>m.name==="idle");
  for(const [name,speed,spin] of [["a punch",3,2],["a car",16,6],["out of a car at full speed",61,6]]){
    const p=new Pose();p.start();p.add(idle,.2,1);p.even();p.solve(bones,hip);const g={x:0,y:0,z:0,v:speed},d=new Doll(p,0,0,0,0,1,0,2,speed,spin,.3);let far=0;
    for(let i=0;i<600;i++){g.v*=1-1.5/60;g.z+=g.v/60;d.step(1/60,()=>0,g);d.dress(p,bones,g.x,g.y,g.z,0,1);for(let b=1;b<64;b++){const r=Math.hypot(p.p[b*3]-p.p[0],p.p[b*3+1]-p.p[1],p.p[b*3+2]-p.p[2]);assert.ok(r<1.5,`${name}: bone ${b} is ${r} m from the hips after ${i} frames`)}far=Math.max(far,Math.hypot(d.at[0]-g.x,d.at[2]-g.z))}
    assert.ok(far<3,`${name}: the body lies ${far} m from where the game has it`);assert.ok(d.at[1]<.5,name+": still upright");
  }
});
test("a driver with a name is in the car and nowhere else",async()=>{
  const {seated}=await load("folk.ts");assert.deepEqual([...seated([{driver:"khan"},{driver:"npc",mate:"mina"},{driver:"cop"},{driver:"hero",guest:"fare"},{}])],["khan","mina","fare"]);
});
test("a body goes down the way it was pushed, whichever way it was facing",async()=>{
  const {Doll}=await load("doll.ts"),{Pose,readMoves}=await load("motion.ts"),{readFigure}=await load("skin.ts"),{bones,hip}=readFigure(read("max.body")),idle=readMoves(read("core.moves")).find(m=>m.name==="idle");
  for(const yaw of [0,Math.PI/2,Math.PI]){const p=new Pose();p.start();p.add(idle,.2,1);p.even();p.solve(bones,hip);const g={x:0,y:0,z:0,v:4},d=new Doll(p,0,0,0,yaw,1,0,.7,4,1.3,.3);
    for(let i=0;i<300;i++){g.v*=1-2.4/60;g.z+=g.v/60;d.step(1/60,()=>0,g)}d.dress(p,bones,g.x,g.y,g.z,yaw,1);const s=Math.sin(yaw),c=Math.cos(yaw),z=j=>p.p[j*3+2]*c-p.p[j*3]*s;assert.ok(z(HEAD)-(z(FOOT[0])+z(FOOT[1]))/2>.5,`facing ${yaw.toFixed(1)}: the head lies ${(z(HEAD)-z(FOOT[0])).toFixed(2)} m past the feet`)}
});
test("a body thrown at a wall lies in front of it",async()=>{
  const {Doll}=await load("doll.ts"),{Pose,readMoves}=await load("motion.ts"),{readFigure}=await load("skin.ts"),{bones,hip}=readFigure(read("max.body")),idle=readMoves(read("core.moves")).find(m=>m.name==="idle"),wall=(x,z,r)=>z>1-r?{nx:0,nz:-1,depth:z-1+r}:undefined;
  const p=new Pose();p.start();p.add(idle,.2,1);p.even();p.solve(bones,hip);const g={x:0,y:2,z:0,v:22},d=new Doll(p,0,2,0,0,1,0,3,22,2,.3);let far=0;
  for(let i=0;i<200;i++){g.z=Math.min(.66,g.z+g.v/60);g.y=Math.max(0,2+3*i/60-14*(i/60)**2);d.step(1/60,()=>0,g,false,wall);if(i>5)for(let k=2;k<45;k+=3)far=Math.max(far,d.at[k])}
  assert.ok(far<1.05,`a limb is ${(far-1).toFixed(2)} m inside the wall`);
});
test("a blow that floors nobody goes through whoever takes it, and is gone again soon after",async()=>{
  const {p,b,at}=await stand("max"),g={x:0,y:0,z:0,yaw:0,vx:0,vy:0,vz:0,ground:true,air:0,state:"foot",says:false,swing:0,combo:0,calm:false,stun:0,jolt:9,from:Math.PI};let before=0,back=9;
  for(let i=0;i<200;i++){const t=i-100;if(t>=0)g.jolt=t/60;p.carry(b,g,1/60,i/60,()=>0,true);const z=at(HEAD)[2]-at(0)[2];if(t===-1)before=z;if(t>=0&&t<20)back=Math.min(back,z);if(i===199)assert.ok(Math.abs(z-before)<.06,"he never comes back from it")}
  assert.ok(before-back>.12,`his head goes back ${(before-back).toFixed(2)} m`);
});
test("somebody who falls from a tower stays where the game has them all the way down",async()=>{
  const {Doll}=await load("doll.ts"),{Pose,readMoves}=await load("motion.ts"),{readFigure}=await load("skin.ts"),{bones,hip}=readFigure(read("max.body")),idle=readMoves(read("core.moves")).find(m=>m.name==="idle"),p=new Pose();p.start();p.add(idle,.2,1);p.even();p.solve(bones,hip);
  const g={x:0,y:80,z:0},d=new Doll(p,0,80,0,0,1,0,5,4,1,.3);let vy=5,far=0;for(let i=0;i<400;i++){vy=Math.max(-42,vy-28.6/60);g.y=Math.max(0,g.y+vy/60);d.step(1/60,()=>0,g);far=Math.max(far,Math.abs(d.at[1]-g.y-.9))}
  assert.ok(far<2.4,`the body is ${far} m from where the game has it`);assert.ok(d.at[1]<.5,"still upright");
});
const read=n=>{const b=readFileSync(new URL("../city/art/people/"+n,import.meta.url));return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};
// Somebody who can move, without a picture of them.
const stand=async cast=>{
  const {People,Soul,late,wake}=await load("people.ts"),{Doll}=await load("doll.ts"),{readFigure}=await load("skin.ts"),{readMoves}=await load("motion.ts");late.Doll=Doll;
  const p=Object.create(People.prototype);p.figures=new Map([[cast,readFigure(read(cast+(cast==="max"?".body":".s.body")))]]);p.moves=new Map(["core","acts","fem"].flatMap(n=>readMoves(read(n+".moves"))).map(m=>[m.name,m]));
  const b=new Soul(cast,.37),at=i=>[b.out.p[i*3],b.out.p[i*3+1],b.out.p[i*3+2]];return {p,b,at,wake};
};
const PELVIS=0,JAW=58,HEAD=5,HAND=[9,13],ARM=[7,11],THIGH=[14,18],CALF=[15,19],FOOT=[16,20];
test("whoever is run over falls, lies there, gets up by way of hands and knees, and holds what hurts for a while",async()=>{
  for(const [v,stun] of [[5,2.1],[16,3]]){
    const {p,b,at,wake}=await stand("max"),g={x:0,y:0,z:0,yaw:0,vx:0,vy:0,vz:0,ground:true,air:0,state:"foot",says:false,swing:0,combo:0,calm:false,stun:0};let time=0,flat=0,crawl=0,knee=0,last=0,held=0,jump=0,when="";
    const step=()=>{time+=1/60;p.carry(b,g,1/60,time,()=>0,true);const h=at(HEAD)[1];if(!b.doll&&time>1){if(Math.abs(h-last)>jump){jump=Math.abs(h-last);when=[g.state,g.stun.toFixed(2),b.rise.toFixed(2),!!b.doll].join(" ")}}last=h;return h};
    for(let i=0;i<70;i++)step();assert.ok(last>1.45,"he does not stand to begin with");
    Object.assign(g,{state:"tumble",vz:v,vy:2.4,ground:false,stun});
    for(let i=0;i<60*11;i++){
      if(g.state==="tumble"){g.stun-=1/60;if(!g.ground){g.vy-=26/60;g.y+=g.vy/60;if(g.y<=0){g.y=g.vy=0;g.ground=true}}else g.vz*=Math.exp(-2.4/60);g.z+=g.vz/60;if(g.stun<=0)Object.assign(g,{state:"foot",vz:0})}
      const h=step(),hands=HAND.map(at),low=hands.every(q=>q[1]<.2);if(g.ground&&h<.45&&b.doll)flat++;if(!b.doll&&low&&h>.35&&h<.95&&at(0)[1]>.3)crawl++;if(!b.doll&&b.rise>0&&HAND.some((n,k)=>Math.hypot(...at(n).map((q,j)=>q-at(CALF[k])[j]))<.16)&&h>.8)knee++;
      if(g.state==="tumble"&&g.stun>wake+.02)assert.ok(b.doll,"he is up again "+g.stun.toFixed(1)+" s early");
      if(g.state==="foot"&&b.rise===0&&HAND.some(n=>{const q=at(n);return [...THIGH.map(at),at(1),at(3)].some(o=>Math.hypot(q[0]-o[0],q[1]-o[1],q[2]-o[2])<.25)}))held++;
    }
    assert.ok(flat>15,v+" m/s: on the ground for "+flat+" frames");assert.ok(crawl>12,v+" m/s: on hands and knees for "+crawl+" frames");assert.ok(knee>5,v+" m/s: a hand on the knee for "+knee+" frames");assert.ok(held>60,v+" m/s: held what hurts for "+held+" frames");assert.ok(jump<.12,v+" m/s: his head jumps "+jump+" m in a frame at "+when);
    assert.equal(b.ache,0);assert.ok(last>1.45,"he never stands up straight again");const [l,r]=HAND.map(at);assert.ok(l[1]<1&&r[1]<1&&b.nurse<.02,"the hand never comes down");
  }
});
test("treading water keeps the shoulders out, the hands at the surface and the legs below it",async()=>{
  const {p,b,at}=await stand("max"),g={x:0,y:-1.05,z:0,yaw:0,vx:0,vy:0,vz:0,ground:true,air:0,state:"swim",says:false,swing:0,combo:0,calm:false,stun:0};const seen=[];
  for(let i=0;i<400;i++){p.carry(b,g,1/60,i/60,()=>-6,true);if(i<120)continue;const up=q=>at(q)[1]*b.size-1.05;for(const a of ARM)assert.ok(up(a)>-.1&&up(a)<.12,"a shoulder is "+up(a).toFixed(2)+" m above the water");for(const h of HAND)assert.ok(Math.abs(up(h))<.22,"a hand is at "+up(h).toFixed(2));for(const f of FOOT)assert.ok(up(f)<-.7);seen.push(at(HAND[0])[0])}
  assert.ok(Math.max(...seen)-Math.min(...seen)>.2,"his arms hold still");
});
test("a jump from a stand pushes off straight, comes up at the top and reaches down again",async()=>{
  const {p,b,at}=await stand("max"),g={x:0,y:0,z:0,yaw:0,vx:0,vy:0,vz:0,ground:true,air:0,state:"foot",says:false,swing:0,combo:0,calm:false,stun:0},floor=()=>0;let t=0;const step=o=>{Object.assign(g,o);t+=1/60;p.carry(b,g,1/60,t,floor,true)},leg=i=>at(PELVIS)[1]-at(FOOT[i])[1];
  for(let i=0;i<60;i++)step({});const legs=[],hands=[];for(let vy=9.8;vy>-9.8;vy-=.36){step({ground:false,vy,y:g.y+vy/60});legs.push([leg(0),leg(1)]);hands.push(at(HEAD)[1]-Math.max(...HAND.map(h=>at(h)[1])))}
  const mean=l=>l.reduce((a,b)=>a+b[0]+b[1],0)/l.length/2,n=legs.length,up=mean(legs.slice(10,14)),top=mean(legs.slice(n/2-3,n/2+3)),down=mean(legs.slice(-6));
  assert.ok(up>top+.07&&down>top+.05,`legs ${up.toFixed(2)}, ${top.toFixed(2)}, ${down.toFixed(2)}`);assert.ok(Math.min(...hands)>.02,"a hand is before the face");
  for(const l of legs)assert.ok(Math.abs(l[0]-l[1])<.2,"one leg is left behind");
});
test("lips meet on whoever has nothing to say",async()=>{
  const {p,b}=await stand("argyle"),g={x:0,y:0,z:0,yaw:0,vx:0,vy:0,vz:0,ground:true,air:0,state:"foot",says:false,swing:0,combo:0,calm:false,stun:0};for(let i=0;i<120;i++)p.carry(b,g,1/60,i/60,()=>0,true);assert.ok(Math.abs(b.out.q[JAW*4])<.01,"the mouth hangs open");
});
test("whoever drives has both hands on the wheel, and a roof is above the hair",async()=>{
  const {default:T}=await import("three").then(m=>({default:m}));
  for(const [name,m] of Object.entries(mounts)){
    const {p,b,at}=await stand("max"),bike=["moto","bmx","jetski"].includes(name),pull=m.pull??0,wheel=[m.seat[0],m.hands[1]+Math.sin(m.rake)*pull,m.hands[2]-Math.cos(m.rake)*pull];
    for(let i=0;i<60;i++)p.ride(b,{at:new T.Matrix4(),mount:m,steer:0,mate:false,speed:0,top:30,bike,pedal:name==="bmx",yaw:0,ground:true,air:0,low:0,says:false,calm:false},1/60,i/60,true);
    HAND.forEach((h,i)=>{const [x,y,z]=at(h).map((v,k)=>v*b.size+m.seat[k]),off=Math.hypot(x-((bike?0:wheel[0])+(i?-1:1)*m.hands[0]),y-wheel[1],z-wheel[2]);assert.ok(off<.17,`${name}: a wrist is ${off.toFixed(2)} m from the wheel`)});
    if(m.roof){const top=at(HEAD)[1]*b.size+m.seat[1]+.25;assert.ok(top<m.roof+.01,`${name}: hair at ${top.toFixed(2)} under a roof at ${m.roof}`)}
  }
});
test("on a sunbed the back lies on the rest, the head on the pillow, and nobody has shoes on",async()=>{
  const {swimwear}=await load("wardrobe.ts");for(const c of looks.bather.split(" ")){
    assert.ok(swimwear.has(c),c+" is dressed for the street");const {p,b,at}=await stand(c);
    for(const seed of [.1,.33,.62,.9]){b.seed=seed;p.lounge(b,0,0,0,0,1/60,3,true);
      // How far a bone is from the slats of the back, as tools/art/things.mjs builds them, and how far up them.
      const off=i=>{const [,y,z]=at(i);return (y-.33)*Math.cos(.86)+(z+.32)*Math.sin(.86)},along=i=>{const [,y,z]=at(i);return (y-.33)*Math.sin(.86)-(z+.32)*Math.cos(.86)};
      for(const [i,least,most] of [[3,.16,.24],[HEAD,.17,.27]])assert.ok(off(i)>least&&off(i)<most,c+": bone "+i+" is "+off(i).toFixed(2)+" m from the slats");assert.ok(along(HEAD)>.5&&along(HEAD)<.72,c+": the head is "+along(HEAD).toFixed(2)+" m up the back");for(const f of FOOT)assert.ok(at(f)[1]>.38&&at(f)[1]<.62)}
  }
});
test("when the sun goes or rain falls the people on the sand get up and walk home, in front of him too",()=>{
  const swim=new Set(["surfer","lifeguard","gym","yogi","bather"]);
  for(const night of [true,false]){
    const t=new Town(city),{game:g,sky}=t,h=g.hero;Object.assign(h,{x:84,z:-300,y:g.world.floor(84,-300,60)});sky.next=1e9;sky.hour=night?18.4:14;let jump=0;
    const go=s=>{for(let i=0;i<s*60;i++){const was=new Map(g.actors.filter(a=>Math.hypot(a.x-h.x,a.z-h.z)<20&&a.state!=="drive").map(a=>[a,[a.x,a.z,a.kind]]));t.step(1/60,{...idle,view:0});g.events.length=0;for(const [a,[x,z,kind]] of was)if(Math.hypot(a.x-x,a.z-z)>1||a.kind!==kind)jump++}},on=()=>g.actors.filter(a=>Math.hypot(a.x-h.x,a.z-h.z)<60&&shore(a.x,a.z)<80&&a.y<3&&!a.fixed&&swim.has(a.kind)).length;
    go(2);jump=0;const day=on();assert.ok(day>7,"only "+day);if(!night)sky.air={wet:1,rain:.8,fog:.1};go(150);assert.ok(on()<=day*.2,on()+" of "+day+" are still in swimwear on the sand "+(night?"at "+sky.hour.toFixed(1):"in the rain"));assert.equal(jump,0,"somebody changed or vanished beside him");
  }
});
test("nobody walks about in swimwear at night, in the rain or away from the sand",async()=>{
  const {swimwear}=await load("wardrobe.ts"),{sunny}=await load("folk.ts"),w=new Wardrobe(),kinds=Object.keys(looks).filter(k=>k!=="bather");
  assert.ok(sunny(90,-330,14,0));for(const [x,z,hour,wet] of [[90,-330,22,0],[90,-330,14,1],[-120,340,14,0],[14,-300,14,0]])assert.ok(!sunny(x,z,hour,wet),"swimwear at "+[x,z,hour,wet]);
  for(const k of kinds)for(let i=0;i<30;i++)assert.ok(!swimwear.has(w.dress(k+i,k,"",i*200,0,0,()=>0,false).cast),k+" is out in swimwear");
  // Whoever was on the beach by day has changed by the time he sees them again, and never while he looks.
  let day,id;for(let i=0;!day;i++){const l=w.keep("s"+i,"surfer","",90,-330,0);if(swimwear.has(l.cast)){day=l;id="s"+i}}
  assert.equal(w.keep(id,"surfer","",90,-330,1,()=>0,false,true),day);assert.ok(!swimwear.has(w.keep(id,"surfer","",90,-330,2,()=>0,false,false).cast));
});
test("whoever stands between him and the lens is out of the picture, and nobody else is",async()=>{
  const {blocks}=await load("folk.ts"),lens={x:0,y:1.8,z:0},hero={x:0,y:0,z:4};
  for(const [what,p,on] of [["right before the glass",{x:.2,y:0,z:.5},true],["a step off, in the middle",{x:-.3,y:0,z:1.2},true],["two metres off, a little to one side",{x:.6,y:0,z:2},true],["just behind",{x:.3,y:0,z:-1.2},false],["beside him",{x:.8,y:0,z:3.9},false],["behind him",{x:0,y:0,z:6},false],["well to one side",{x:1.6,y:0,z:2},false],["a floor below",{x:0,y:-4,z:1.5},false]])assert.equal(blocks(lens,hero,p),on,what);
  // From behind a car the lens hangs higher: a head at the bottom of the picture is still in the way.
  assert.ok(blocks({x:0,y:2.9,z:0},{x:0,y:0,z:7},{x:.1,y:0,z:1.9}));assert.ok(!blocks({x:0,y:5.5,z:0},{x:0,y:0,z:7},{x:0,y:0,z:1.5}));
  // On the cone course the instructor is nowhere the lens might stand and look at the car.
  const town=new Town(city);Object.assign(town.game.hero,{x:53.3,z:-196});town.school.drive();const c=town.school.car,who=town.game.actors.find(a=>a.id.startsWith("clerk"));
  for(const a of [0,.4,-.4,.8,-.8])for(let k=1;k<7;k+=.5)assert.ok(Math.hypot(who.x-c.x+Math.sin(c.yaw+a)*k,who.z-c.z+Math.cos(c.yaw+a)*k)>.9,"the instructor stands in front of the lens");
});
test("when he is knocked down the street turns round, and somebody comes over to ask",()=>{
  const town=new Town(city),g=town.game,h=g.hero;Object.assign(h,{x:90,z:-300,y:g.world.floor(90,-300,9),state:"foot",vx:0,vz:0});
  const near=g.actors.filter(a=>!a.fixed&&!a.stay&&a.state==="stroll"&&!["goon","mime","influencer"].includes(a.kind)).slice(0,6);assert.equal(near.length,6);near.forEach((a,i)=>Object.assign(a,{x:90+Math.sin(i)*(2+i*1.7),z:-300+Math.cos(i)*(2+i*1.7),goal:undefined,hush:0,sore:0,pal:undefined,vx:0,vz:0,walk:3}));for(const a of near)Object.assign(a,{y:g.world.floor(a.x,a.z,9),home:{x:a.x,z:a.z}});
  // Two of them start in one and the same place.
  Object.assign(near[5],{x:near[4].x,z:near[4].z});
  const quiet={x:0,y:0,jump:false,sprint:false,view:0},d=a=>Math.hypot(a.x-h.x,a.z-h.z);g.cars=g.cars.filter(c=>!c.driver);h.safe=0;g.knock(0,4,.3);h.stun=2.6;const said=new Set();let asked,face=0,close=9;
  for(let i=0;i<60*7;i++){h.vx=h.vz=0;g.step(1/60,quiet);for(const a of near)if(a.said>g.time)said.add(a.say);if(i===60){asked=near.filter(a=>a.state==="help");face=near.filter(a=>Math.abs(Math.atan2(Math.sin(Math.atan2(h.x-a.x,h.z-a.z)-a.yaw),Math.cos(Math.atan2(h.x-a.x,h.z-a.z)-a.yaw)))<.5).length}if(asked)close=Math.min(close,...asked.map(d))}
  assert.ok(asked.length>0&&asked.length<3,asked.length+" come over");assert.ok(face>=5,"only "+face+" of six look his way");assert.ok(close>.7&&close<2.2,"the nearest gets to "+close.toFixed(1)+" m");assert.ok([...said].some(s=>words.street.hurt.includes(s)),"nobody says a word: "+[...said].join(" / "));
  for(const a of near)for(const b of near)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.5,a.kind+" and "+b.kind+" stand inside each other");
  for(let i=0;i<60*6;i++)g.step(1/60,quiet);assert.ok(!near.some(a=>a.state==="help"),"somebody is still standing over him");
});
test("no picture a phone wears is taller than the smallest graphics chip takes",()=>{
  for(const f of readdirSync("city/art/people").filter(f=>/\.[sm]\..*avif$/.test(f))){const b=readFileSync("city/art/people/"+f),o=b.indexOf("ispe");assert.ok(o>0&&b.readUInt32BE(o+12)<=4096,f+" is "+b.readUInt32BE(o+12)+" high")}
});
