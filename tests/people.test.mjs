import "../city/later.ts";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {createRequire} from "node:module";
import test from "node:test";
import {build} from "esbuild";
import {works} from "../city/guide.ts";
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
const dress=(w,actors,time)=>actors.map(a=>({a,l:w.keep(a.id,a.kind,a.name,a.x,a.z,time)}));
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
    town.enter(d);time+=200;const all=dress(w,g.actors,time);rooms++;assert.equal(new Set(all.map(({l})=>bodyOf(l.cast))).size,all.length,d.name+" has the same person in it twice");
    for(const {a,l} of all){worn[l.cast]=(worn[l.cast]??0)+1;assert.ok(looks[a.kind],d.name+" has a "+a.kind+" nobody has clothes for")}town.exit();
    // The same shop has the same customers the next time.
    town.enter(d);const ids=g.actors.map(a=>a.id+a.kind);town.exit();town.enter(d);assert.deepEqual(g.actors.map(a=>a.id+a.kind),ids);town.exit();
  }
  for(const [c,n] of Object.entries(worn))assert.ok(n<rooms*.25,c+" is in "+n+" of "+rooms+" rooms");assert.ok(Object.keys(worn).length>26,"only "+Object.keys(worn).length+" bodies are ever seen indoors");
});
test("he is a he and she is a she, and hardly anybody is alone in their kind of clothes",()=>{
  for(const [kind,list] of Object.entries(looks))if(!(kind in residents)&&!["mime","cop","crew","mechanic","cook","sailor","valet"].includes(kind))assert.ok(list.split(" ").length>2,kind+" has too few bodies");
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
