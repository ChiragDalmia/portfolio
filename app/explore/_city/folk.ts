import * as T from "./engine";
import { Mesh,stuff } from "../../../city/mesh";
import type { Actor,Vehicle } from "../../../city/game";
import { shore } from "../../../city/land";
import type { Prop } from "../../../city/plan";
import { specs } from "../../../city/ride";
import { bed,covered } from "../../../city/crowd";
import { callers,furniture,layout } from "../../../city/rooms";
import type { Bowl } from "../../../city/bowl";
import { clamp,hash as seed,smooth,wrap } from "../../../city/spatial";
import type { Town } from "../../../city/town";
import type { Caster } from "./daylight";
import { HAND,HEAD } from "./motion";
import { late,People,type Going,type Soul } from "./people";
import { geometry } from "./rig";
import type { Frame } from "./vehicles";
import type * as Wear from "./wardrobe";

// What somebody with nowhere to be gets up to, a few seconds of each. An empty one is standing about.
const habits:Record<string,string>={
  dancer:"dance dance  dance",yogi:"stretch  stretch",gym:"stretch   look",influencer:"film text film ",suit:"phone  text ",tourist:"look film  ",foodie:"drink  text drink",surfer:"stretch  look ",kid:"cheer  look dance",retiree:" look scratch ",
  preacher:"argue  argue ",mime:"shrug  wave ",detector:"look  crouch",skater:"text   ",lifeguard:"look  look ",goon:"listen   ",cop:"look  phone",
};
// Dressed for the beach. Behind a counter they wear a shirt.
// Whoever drives by without a name of their own. Anybody else at a wheel or beside it is one of the people in the street, and is there only once.
const nobody=new Set(["npc","cop","goon","hero"]);
// Whoever sits in a car by name is not also standing in the street.
export const seated=(cars:readonly Vehicle[])=>{const seats=new Set<string>();for(const c of cars)for(const id of [c.driver,c.mate,c.guest])if(id&&!nobody.has(id))seats.add(id);return seats};
const barely=new Set(["surfer","lifeguard","gym","yogi"]);
export const hash=(s:string)=>{let h=7;for(let i=0;i<s.length;i++)h=Math.imul(h,31)+s.charCodeAt(i)|0;h=Math.imul(h^h>>>15,0x2c1b3c6d);h=Math.imul(h^h>>>12,0x297a2d39);return (h^h>>>15)>>>0};
export const grain=1e4;
const ahead=new T.Vector3(),m=new T.Matrix4(),v=new T.Vector3(),q=new T.Quaternion(),hand=new T.Quaternion(),small=new T.Vector3().setScalar(1/grain),clear=new T.Matrix4().makeScale(0,0,0),up=new T.Vector3(0,1,0),tip=new T.Vector3(),low=new T.Vector3(),wide=new T.Vector3();
const {abs,hypot,max,min}=Math;
// Small things that are only ever in somebody's hand.
export class Things {
  mesh:T.InstancedMesh;n=0;
  constructor(shape:T.BufferGeometry,material:T.Material,group:T.Group){const o=this.mesh=new T.InstancedMesh(shape,material,16);o.frustumCulled=false;for(let i=0;i<16;i++)o.setMatrixAt(i,clear);group.add(o)}
  add(at:T.Matrix4){if(this.n<16)this.mesh.setMatrixAt(this.n++,at)}
  end(){this.mesh.count=this.n;this.mesh.visible=this.n>0;if(this.n)this.mesh.instanceMatrix.needsUpdate=true;this.n=0}
}
// Drawn a hundred times finer than the street, because a phone is a centimetre thick.
export const fine=()=>new Mesh({x:0,z:0},grain);
export const phone=()=>{const k=fine();k.box(0,.05,0,.072,.148,.009,"#17181c");k.box(0,.05,.0052,.064,.136,.001,"#8fb6d8",4);return geometry(k.build())};
// A rod is open at both ends. This shuts the upper one, or the lower with a minus.
export const lid=(k:Mesh,y:number,r:number,ink:string)=>k.face(Array.from({length:10},(_,i)=>[Math.sin(i*.6283)*r,y,Math.cos(i*.6283)*Math.abs(r)]),ink);
export const cup=()=>{const k=fine();lid(k,.108,.04,"#3a3a3e");lid(k,-.02,-.037,"#d8d3c6");k.rod([0,-.02,0],[0,.1,0],.037,"#f1ede4",10);k.rod([0,.098,0],[0,.108,0],.04,"#2b2b2e",10);return geometry(k.build())};
// What a boxer hits: a fat round mitt with a pale middle.
const mitt=()=>{
  const k=fine(),n=18,ring=(r:number,z:number,i:number):[number,number,number]=>{const a=-i/n*Math.PI*2;return [Math.sin(a)*r,-.09+Math.cos(a)*r*1.12,z]};
  for(const [r,z,R,Z,ink] of [[0,-.045,.1,-.036,"#6d191d"],[.1,-.036,.118,0,"#a3262a"],[.118,0,.104,.038,"#a3262a"],[.104,.038,.062,.05,"#a3262a"],[.062,.05,.058,.054,"#efe6d2"],[.058,.054,0,.057,"#efe6d2"]] as [number,number,number,number,string][])for(let i=0;i<n;i++){const a=ring(r,z,i),b=ring(r,z,i+1),c=ring(R,Z,i+1),d=ring(R,Z,i);k.face(r===0?[a,c,d]:R===0?[a,b,d]:[a,b,c,d],ink)}
  return geometry(k.build());
};
// Held up out of the hand, however the hand turns.
export const brolly=(ink:string)=>()=>{const k=fine();k.rod([0,-.12,0],[0,.92,0],.009,"#2a2c30",6);k.rod([0,-.16,0],[0,-.03,0],.017,"#3a2a1e",8);const n=8,ring=(r:number,y:number,i:number):[number,number,number]=>{const a=i/n*Math.PI*2;return [Math.sin(a)*r,y,Math.cos(a)*r]};for(const [r,y,R,Y] of [[.02,.92,.3,.86],[.3,.86,.56,.7]])for(let i=0;i<n;i++){k.quad(ring(R,Y,i),ring(R,Y,i+1),ring(r,y,i+1),ring(r,y,i),ink);k.quad(ring(r,y-.004,i),ring(r,y-.004,i+1),ring(R,Y-.004,i+1),ring(R,Y-.004,i),"#1b1d22")}return geometry(k.build())};
const sweeper=()=>{const k=fine();k.rod([0,.06,-.34],[0,-.02,0],.016,"#2a2c30",8);k.rod([0,-.02,0],[0,-.84,.86],.012,"#b9bec4",8);k.rod([0,-.86,.9],[0,-.835,.9],.13,"#26282c",16);k.box(0,.075,-.02,.07,.05,.12,"#2f3238");return geometry(k.build())};
// Cardboard is painted, or its brown would be taken for wood.
export const parcel=()=>{const k=fine();k.of=stuff.paint;k.box(0,0,0,.44,.3,.34,"#b08a5e",0,0,true);k.box(0,0,0,.442,.302,.05,"#d9c7a2");k.box(0,.1506,0,.436,.001,.004,"#7d5f3d");k.box(.13,.1512,.1,.12,.002,.09,"#f4efe2");k.box(.13,.1524,.12,.1,.001,.008,"#3a3a3e");k.box(.13,.1524,.095,.08,.001,.006,"#3a3a3e");k.box(.12,.03,.171,.13,.1,.002,"#f4efe2");k.box(.12,.05,.1722,.1,.012,.001,"#3a3a3e");k.box(-.12,.06,.171,.06,.06,.002,"#c8372e");return geometry(k.build())};
// Whether somebody stands in the picture between the lens and the one it follows: within arm's reach of the glass, or a little further off and right across the middle. What is just under it counts too, because their head sticks up into the view.
type At={x:number;y:number;z:number};
export const blocks=(a:At,h:At,p:At)=>{
  const dx=h.x-a.x,dz=h.z-a.z,long=hypot(dx,dz)||1,along=((p.x-a.x)*dx+(p.z-a.z)*dz)/long,off=abs((p.x-a.x)*dz-(p.z-a.z)*dx)/long,over=a.y-p.y-1.85;
  if(hypot(along,off,max(0,over,-1.9-over))<.8)return true;if(along<.1||along>2.6||along>long-1.1)return false;
  const mid=a.y+(h.y+1-a.y)*along/long;return off<.36+.24*min(along,2)&&mid-p.y-1.85<.62*along&&mid>p.y-.62*along;
};
// Swimwear is for the sand while the sun is out.
export const sunny=(x:number,z:number,hour:number,wet:number)=>hour>7.5&&hour<19.6&&wet<.4&&x>30&&shore(x,z)<84;
// What he carries on wheels and down the lane. Neither is in the first picture, so both come with the crew's gear.
export const extras:{strap?(on:Crowd,c:Vehicle,f:Frame):void;roll?(on:Crowd,o:Bowl,b:Soul,h:{x:number;y:number;z:number},seen:boolean):void;food?(on:Crowd):Things}={};
// Everybody in town but the one you play. Bodies are sent for as people come near, the nearest first.
export class Crowd {
  people:People;wanted=new Map<string,number>();loading=0;clothes?:typeof Wear;closet?:Wear.Wardrobe;held=new Map<string,number>();things:Record<string,Things>;group=new T.Group();paint:T.Material;seen=0;
  constructor(people:People,paint:T.Material){this.people=people;this.paint=paint;people.group.parent?.add(this.group);const cell=new Things(phone(),paint,this.group);this.things={phone:cell,text:cell,film:cell,drink:new Things(cup(),paint,this.group),pads:new Things(mitt(),paint,this.group),sweep:new Things(sweeper(),paint,this.group),parcel:new Things(parcel(),paint,this.group)};["#23262c","#7d2430","#2c5a6b"].forEach((c,i)=>{this.things["brolly"+i]=new Things(brolly(c)(),paint,this.group)})}
  get casters():Caster[]{return this.people.casters}
  // Nobody nearby waits for a body any more.
  // Behind the title nobody has to fade in.
  curtain=true;short=0;get here(){return !!this.closet&&this.short<this.people.frame-2}
  // The clothes come after the first picture, like the bodies that wear them.
  open(clothes:typeof Wear){this.clothes=clothes;this.closet=new clothes.Wardrobe()}
  // A body that is here already is as good as another one, until two of the same would stand side by side.
  // A phone makes do with fewer of them, and with what they wear.
  private cost=(cast:string)=>{const {pool}=this.closet!;return this.people.casts.has(cast)?0:pool.has(cast)?.2:pool.size<this.most?1:this.people.small?40:9};
  private hour=12;private wet=0;private bare(id:string,kind:string,x:number,z:number){return kind==="bather"||!id.startsWith("clerk")&&sunny(x,z,this.hour,this.wet)}
  private have=(cast:string)=>this.people.casts.has(cast)?0:1e3;
  get most(){return this.people.small?16:32}
  // How somebody looks. Their body is on its way long before anyone could see them.
  private look(id:string,kind:string,name:string,x:number,z:number,time:number,d:number,seen:boolean){
    const w=this.closet!.keep(id,kind,name,x,z,time,this.cost,this.bare(id,kind,x,z),seen),body=this.clothes!.bodyOf(w.cast);
    if(d<(this.people.small?110:150)&&!this.people.casts.has(body)){const n=d+(seen?0:60);this.wanted.set(body,min(n,this.wanted.get(body)??1e9))}
    return w;
  }
  // Only who comes in from far off fades in. Whoever the lens turns to was there all along.
  // Whoever is about to be looked at without a body of their own puts on one that is here, for good.
  private body(id:string,kind:string,d:number,time:number,name:string,x:number,z:number):Soul|undefined{
    // Whoever has no body yet while the lens is on them fades in as soon as there is one. Somebody unseen who talks and can be hit is worse.
    const {people}=this,cloth=this.clothes!,edge=people.small?60:112,wait=this.held.get(id),held=wait!==undefined&&wait>people.frame-3,stay=()=>{this.held.set(id,people.frame);if(d<55)this.short=people.frame};let w=this.look(id,kind,name,x,z,time,d,true),body=cloth.bodyOf(w.cast);
    if(!people.casts.has(body)){if(w.own||people.casts.size<(people.small?5:7)){stay();return}w=this.closet!.dress(id,kind,name,x,z,time,this.have,this.bare(id,kind,x,z));body=cloth.bodyOf(w.cast);if(!people.casts.has(body)){stay();return}}
    this.held.delete(id);const old=people.souls.get(id);if(old?.wears===w){if(old.seen<people.frame-2&&d>edge)old.age=0;return old}
    const b=people.soul(id,body,hash(id)%997/97);b.wears=w;b.sex=cloth.women.has(w.cast)?"f":"m";b.size=w.size;b.wide=w.wide;b.dyes=cloth.mixed(w,people.figures.get(body)?.tone);b.age=(held||d>edge)&&!this.curtain?0:9;return b;
  }
  // A few bodies at a time, the nearest first.
  private send(){
    const {people}=this;if(this.loading>(people.small?1:2)||!this.wanted.size)return;
    let best="",d=1e9;for(const [n,w] of this.wanted)if(w<d&&!people.asked.has(n)){best=n;d=w}this.wanted.clear();if(!best)return;
    people.asked.add(best);this.loading++;people.bring(best,24,".s").catch(()=>{setTimeout(()=>people.asked.delete(best),3000)}).finally(()=>{this.loading--});
  }
  update(town:Town,eye:T.PerspectiveCamera,dt:number,time:number,calm:boolean,frames:Map<string,Frame>,seen:boolean){
    this.hour=town.room?0:town.sky.hour;this.wet=town.game.world.wet;this.people.world=town.game.world;const {people}=this,{game}=town,h=game.hero,at=eye.position,look=eye.getWorldDirection(ahead),far=people.small?70:125;this.seen=0;people.begin(eye);if(!this.clothes&&late.clothes)this.open(late.clothes);const dressed=!!this.clothes;
    const shown=(x:number,y:number,z:number,d:number)=>d<9||(x-at.x)*look.x+(y-at.y)*look.y+(z-at.z)*look.z>d*(eye.aspect>1?.32:.5)-3;
    const seats=seated(game.cars);
    for(const c of game.cars){
      const f=frames.get(c.id),own=c.id===h.ride;if(!own&&!dressed||!f?.mount||!own&&f.near>(specs[c.model].kind==="car"?people.small?58:70:far))continue;
      if(own||c.driver)this.rider(town,c,f,own?"zip":c.driver,false,own,dt,time,calm);if(c.mate)this.rider(town,c,f,c.mate,true,false,dt,time,calm);if(c.guest)this.rider(town,c,f,c.guest,true,false,dt,time,calm);
      if(c.driver)f.busy=true;if(f.busy&&c.model==="bus"&&dressed&&!c.sunk&&f.near<(people.small?24:55))this.fares(c,f,dt,time,calm);
      if(own&&town.jobs.now?.kind==="courier")extras.strap?.(this,c,f);
    }
    if(dressed&&people.frame%20===0)this.expect(town,time);
    for(let i=0;i<game.actors.length;i++){
      if(!dressed)break;const a=game.actors[i];if(seats.has(a.id))continue;const d=hypot(a.x-at.x,a.y+1-at.y,a.z-at.z);if(d>far||!shown(a.x,a.y+1,a.z,d)){this.look(a.id,this.trade(a.id,a.kind,town.room?.kind),a.name,a.x,a.z,time,d,false);continue}
      const b=this.body(a.id,this.trade(a.id,a.kind,town.room?.kind),d,time,a.name,a.x,a.z);if(b)this.actor(a,b,i,town,dt,time,calm,d);
    }
    const ride=game.riding,open=!ride||specs[ride.model].kind==="bike"||["convertible","cart","jetski","launch","buggy","racer"].includes(ride.model),me=people.souls.get("zip");people.dress(town.trying??town.look,h.state==="swim"?1:me&&open&&!town.room&&game.world.wet>.3&&!this.sheltered(h,me,town,time)?game.world.wet*.85:0,dt);
    if(h.state!=="ride"){
      const b0=h.board,c=b0?.out?game.vehicle(b0.car):undefined,f=c&&frames.get(c.id),on=c&&f?.mount&&hypot(h.x-c.x,h.z-c.z)<3;people.hero(town,dt,time,calm,seen,on&&f.mount!.door&&b0!.t>.45&&f.door>.02?this.edge(c,f,b0!.side,1):undefined,on&&specs[c.model].kind==="bike"?b0!.side:0);const b=people.souls.get("zip");if(seen&&b&&h.clip==="carry")this.hold(b,"parcel",h.x,h.y,h.z);else if(seen&&b&&h.clip==="drink"&&town.meal&&(this.things[town.meal.what]??=extras.food!(this)))this.hold(b,town.meal.what,h.x,h.y,h.z);if(b&&town.bowl)extras.roll?.(this,town.bowl,b,h,seen)}
    if(game.world.wet<.2&&game.crowd.sunny&&!town.room&&dressed)this.beds(town,at,shown,dt,time);people.end();for(const t of new Set(Object.values(this.things)))t.end();this.send();
    if(people.souls.size>260)for(const [id,s] of people.souls)if(s.seen<people.frame-600)people.souls.delete(id);
  }
  // Behind the counter of a kitchen stands a cook.
  private trade(id:string,kind:string,room?:string){return !id.startsWith("clerk")?kind:room==="food"||room==="taco"?"cook":barely.has(kind)?"clerk":kind}
  // Whoever is behind the door he walks up to has a body before he opens it.
  private expect(town:Town,time:number){
    if(town.room||!furniture.plan)return;const h=town.game.hero;let best=26,near:Town["doors"][number]|undefined;for(const d of town.doors){const far=hypot(d.x-h.x,d.z-h.z);if(far<best){best=far;near=d}}if(!near)return;
    const x=near.x-Math.sin(near.yaw)*4,z=near.z-Math.cos(near.yaw)*4;
    for(const [id,kind,name] of [["clerk:"+near.id,this.trade("clerk",layout(near.kind,seed(near.id,near.name)).clerk[0],near.kind),"Clerk"],...callers(near).map(([id,kind])=>[id,kind,"Guest"])])this.look(id,kind,name,x,z,time,best/9,true);
  }
  private sunny?:Prop[];
  private beds({game}:Town,at:T.Vector3,shown:(x:number,y:number,z:number,d:number)=>boolean,dt:number,time:number){
    const {people}=this,far=people.small?56:62;
    for(const p of this.sunny??=game.plan.props.filter(p=>p.kind==="lounger")){
      if(abs(p.x-at.x)>far||abs(p.z-at.z)>far||game.gone.has(p)||game.crowd.up.has(p))continue;const id=bed(p);if(!id)continue;const d=hypot(p.x-at.x,p.y+.5-at.y,p.z-at.z);if(d>far||d<1.2||!shown(p.x,p.y+.5,p.z,d))continue;
      const b=this.body(id,"bather",d,time,"",p.x,p.z);if(!b)continue;b.seen=people.frame;b.age+=dt;b.veil=1-b.age/.5;people.lounge(b,p.x,p.y,p.z,p.yaw,dt,time,d<18);people.show(b,p.x,p.y,p.z);
    }
  }
  // Whoever stands right in front of the lens is out of the shot altogether. Nobody is ever half there for long.
  private veil(b:Soul,x:number,y:number,z:number,h:{x:number;y:number;z:number},dt:number){
    spot.x=x;spot.y=y;spot.z=z;b.fog=clamp(b.fog+(blocks(this.people.lens,h,spot)?dt/.12:-dt/.3));b.age+=dt;b.veil=max(b.fog,1-b.age/.5);
  }
  private actor(a:Actor,b:Soul,i:number,town:Town,dt:number,time:number,calm:boolean,d:number){
    const {people}=this,{game}=town,h=game.hero,go=hypot(a.vx,a.vz),says=a.said>game.time,wet=a.y<-.9&&(a.state!=="down"||a.until-game.time<.8),down=a.state==="down"&&!wet,near=d<26;b.wait+=dt;b.seen=people.frame;
    const every=near||d<45&&go>.3?1:d<60?2:4;
    if((people.frame+i)%every===0||!b.fresh){
      const g=going;Object.assign(g,{x:a.x,y:a.y,z:a.z,yaw:a.yaw,vx:a.vx,vy:a.vy,vz:a.vz,ground:abs(a.vy)<.6||a.state!=="down",air:0,state:down?"down":wet?"swim":"foot",says,swing:a.state==="fight"?a.swing:0,combo:hash(a.id)&1,calm,pads:a.clip==="pads"?town.games.pad.show:0,look:undefined,guard:a.state==="fight",clip:undefined,sea:false,hold:undefined,off:0,stun:a.until-game.time,jolt:a.struck?game.time-a.struck[0]:9,from:a.struck?a.struck[1]-a.yaw:0});
      // A car that comes too close empties their hands. They get out of its way, look after it, and only then go on with what they were at.
      if(down||wet||a.state==="flee"||a.state==="fight"||a.state==="cower"||go>(a.pal?max(2.7,a.pace*1.9+.4):max(2.3,a.pace+.6)))b.scare=time;const shaken=time-b.scare<3.2;
      if(!down&&!wet)g.clip=this.doing(a,b,go,says,time,game.world.wet>.35&&!town.room&&!this.sheltered(a,b,town,time),shaken);
      // Eyes go to whoever is talking to them, or to somebody who has just come close.
      const p=a.pal,hx=h.x-a.x,hz=h.z-a.z,close=hx*hx+hz*hz;if((h.state==="tumble"||a.state==="help")&&close<400&&a.state!=="flee"){eyes.x=h.x;eyes.y=h.y+(h.state==="tumble"?.4:1.5);eyes.z=h.z;g.look=eyes}else if(shaken&&a.state!=="flee"&&close<2500){eyes.x=h.x;eyes.y=h.y+1;eyes.z=h.z;g.look=eyes}else if(p&&a.state==="chat"){eyes.x=p.x;eyes.y=p.y+1.6;eyes.z=p.z;g.look=eyes}else if(near&&close<(a.fixed||a.state!=="stroll"?90:26)&&(says||a.fixed||a.state!=="stroll"||(time*.13+b.seed)%1<.6)){eyes.x=h.x;eyes.y=h.y+1.6;eyes.z=h.z;g.look=eyes}
      people.carry(b,g,min(.1,b.wait),time,(x,z,y)=>game.world.floor(x,z,y),near);b.wait=0;
    }
    if(d<16||b.fog||b.age<1)this.veil(b,a.x,a.y,a.z,h,dt);else b.veil=0;this.seen++;people.show(b,a.x,a.y,a.z);b.open=clamp(b.open+(b.act==="brolly"?dt/.4:-dt/.22));
    if(d<(people.small?46:90)&&b.open>0)this.shade(b,"brolly"+hash(a.id)%3,a.x,a.y,a.z);else{const what=b.act==="carry"?"parcel":b.act;if(d<(what==="parcel"?46:22)&&b.veil<.5&&what in this.things)this.hold(b,what,a.x,a.y,a.z)}
  }
  private doing(a:Actor,b:Soul,go:number,says:boolean,time:number,rain:boolean,shaken:boolean):string|undefined{
    const calm=a.state==="stroll"||a.state==="chat"||a.state==="greet"||a.state==="still";if(shaken&&!a.clip)return says&&go<3?"argue":a.state==="cower"?"crouch":undefined;if(rain&&calm&&!a.clip&&a.y>-.5&&covered(a))return "brolly";
    if(a.kind==="detector"&&a.state==="stroll"&&!says)return "sweep";
    const h=hash(a.id),talk=a.kind==="cop"||a.kind==="goon"||a.state==="fight"?"argue":h%3?"talk":"talk2";
    if(a.clip)return a.clip;
    if(says)return go>3?undefined:talk;
    switch(a.state){
      case "film":return "film";case "cheer":return h%3?"clap":"cheer";case "greet":return "wave";case "cower":return "crouch";case "flee":case "fight":case "follow":case "help":return;
      case "chat":return a.pal&&a.pal.said>a.said?"listen":"talk";
    }
    if(go>.4)return h%7===0?"phone":undefined;
    const l=(habits[a.kind]??" look ").split(" "),turn=Math.floor((time+b.seed*7)/8.5);const does=l[hash(a.id+turn)%l.length]||undefined;
    // Whoever stands behind a counter has put the phone away.
    return a.id.startsWith("clerk")&&(does==="phone"||does==="text")?"listen":does;
  }
  // Nobody holds an umbrella up under a roof or a parasol.
  private sheltered(a:{x:number;y:number;z:number},b:Soul,{game}:Town,time:number){
    if(time-b.checked>.7){b.checked=time;b.roof=!!game.world.hit(a.x,a.z,.25,a.y+2.1,14,0)||game.near(a.x,a.z,3).some(p=>(p.kind==="parasol"||p.kind==="stall"||p.kind==="cafe")&&!game.gone.has(p)&&hypot(p.x-a.x,p.z-a.z)<1.75*p.size)}return b.roof;
  }
  // An umbrella leans back over whoever is under it, and folds before it is put away.
  private shade(b:Soul,what:string,x:number,y:number,z:number){
    const {p}=b.out,r=HAND[1]*3,h=HEAD*3,k=smooth(b.open);tip.set(p[h]-.085-p[r],p[h+1]+.54-p[r+1],p[h+2]+.03-p[r+2]).normalize();if(k<1)tip.lerp(low.set(-.1,.5,.85),1-k).normalize();
    q.set(b.turn[0],b.turn[1],b.turn[2],b.turn[3]);v.set(p[r]+.035,p[r+1]-.02,p[r+2]+.05).multiplyScalar(b.size).applyQuaternion(q);v.x+=x;v.y+=y;v.z+=z;
    this.things[what].add(m.compose(v,q.multiply(hand.setFromUnitVectors(up,tip)),wide.set(.1+.9*k,1,.1+.9*k).multiplyScalar(1/grain)));
  }
  // Put something in the right hand, or by the ear it is held to. Mitts go on both.
  private hold(b:Soul,what:string,x:number,y:number,z:number,side=1){
    if(what==="pads"&&side)this.hold(b,what,x,y,z,0);const o=HAND[side],{w,p}=b.out,level=what==="sweep"||what==="parcel";hand.set(w[o*4],w[o*4+1],w[o*4+2],w[o*4+3]);q.set(b.turn[0],b.turn[1],b.turn[2],b.turn[3]);
    if(level){const l=HAND[0]*3,r=o*3;if(what==="parcel")v.set((p[l]+p[r])/2,(p[l+1]+p[r+1])/2+.02,(p[l+2]+p[r+2])/2+.12);else v.set(p[r],p[r+1],p[r+2]+.06);v.multiplyScalar(b.size).applyQuaternion(q);v.x+=x;v.y+=y;v.z+=z;this.things[what].add(m.compose(v,q,small));return}
    v.set(what==="pads"?0:-.045,what==="pads"?0:-.085,what==="pads"?0:.03).applyQuaternion(hand);v.x+=p[o*3];v.y+=p[o*3+1];v.z+=p[o*3+2];
    // What is in a cup stays in it: upright on the way, and tipped to his mouth once it is there.
    if(what==="drink"||what==="food"){const n=HEAD*3;v.add(low.set(-.022,0,.012).applyQuaternion(hand));tip.set(p[n]-v.x,p[n+1]-v.y,p[n+2]+.1-v.z).multiplyScalar(clamp((v.y-1.25)*5)*7);tip.y=1;tip.normalize();hand.setFromUnitVectors(up,tip);v.addScaledVector(tip,-.05)}
    v.multiplyScalar(b.size).applyQuaternion(q);v.x+=x;v.y+=y;v.z+=z;
    this.things[what].add(m.compose(v,q.multiply(hand),small));
  }
  // A place on an open door, a share of its length from the hinge: in the city, or as the car sees it.
  private edge(c:Vehicle,f:Frame,side:number,far:number,city=true){
    const [z,long]=f.mount!.door!,l=(long-.05)*far;v.set(side*(specs[c.model].r-.07+Math.sin(f.door)*l),.92,z-Math.cos(f.door)*l);if(city)v.applyMatrix4(f.at);return {x:v.x,y:v.y,z:v.z,i:side>0?1:0};
  }
  // Whoever rides the bus, each on a seat of their own, facing the way it goes.
  private fares(c:Vehicle,f:Frame,dt:number,time:number,calm:boolean){
    const {people}=this,n=people.small?3:6;
    for(let i=0;i<n;i++){
      const k=hash(c.id+i),row=i*1.2|0,side=k%3?1:-1,z=2.75-(row>2?row+2:row)*.82,b=this.body("fare:"+c.id+i,["tourist","foodie","suit","retiree","skater"][k%5],f.near,time,"",c.x,c.z+i);if(!b||!people.casts.has(b.cast))continue;
      b.seen=people.frame;b.age+=dt;
      people.ride(b,{at:f.at,mount:{seat:[side*(k%7>2?.93:.56),1.23,z-.04],hands:[.1,1.4,z+.3],feet:[.1,.8,z+.42],lean:-.04,rake:0,turns:0},steer:0,mate:true,speed:c.vx*Math.sin(c.yaw)+c.vz*Math.cos(c.yaw),top:26,bike:false,pedal:false,yaw:c.yaw,ground:c.ground,air:0,low:0,says:false,calm},dt,time,f.near<14);
      b.veil=1-b.age/.5;people.show(b,b.sx,b.sy,b.sz);
    }
  }
  private rider(town:Town,c:Vehicle,f:Frame,who:string,mate:boolean,own:boolean,dt:number,time:number,calm:boolean){
    const {people}=this,{game}=town,actor=own?game.zip:game.actor(who),id=own?"zip":actor?who:"in:"+c.id+(mate?"2":""),b=own?people.soul("zip","max",.37):this.body(id,actor?.kind??(who in this.clothes!.looks?who:c.model==="taxi"?"tourist":["tourist","foodie","suit","retiree","skater"][hash(c.id)%5]),f.near,time,actor?.name??"",c.x,c.z+(mate?1:0));if(!b||!people.casts.has(b.cast))return;
    b.seen=people.frame;b.age+=dt;
    // He walks to the door before he is in the seat.
    const on=own?game.hero.board?.out?undefined:game.hero.board:c.board?.who===who?c.board:undefined;
    // Past the end of the door he waits for it to swing, one hand on its edge, and steps in behind it.
    const door=f.mount?.door,until=door?.44:walkup;if(on&&on.t<until){
      const s=specs[c.model],z=f.mount!.seat[2],stay=door?.24:until,k=clamp(on.t/stay),step=door?clamp((on.t-.34)/.1):0;v.set(on.side*(s.r+(door?.38:.32)),0,door?door[0]-door[1]-.12:z+.1).applyMatrix4(f.at);let dx=v.x-on.x,dz=v.z-on.z,far=hypot(dx,dz),go=far>.25&&k<1?far/(stay*on.last):0;const g=going,home=c.yaw-on.side*.6,face=go?Math.atan2(dx,dz)+wrap(home-Math.atan2(dx,dz))*clamp(k*4-3):home,sx=on.x+dx,sz=on.z+dz;
      if(step){v.set(on.side*(s.r+.12),0,z).applyMatrix4(f.at);dx=v.x-sx;dz=v.z-sz;far=hypot(dx,dz);go=far/(.1*on.last)}
      Object.assign(g,{x:step?sx+dx*step:on.x+dx*k,y:on.y+(c.y-on.y)*k,z:step?sz+dz*step:on.z+dz*k,yaw:door?face:go?Math.atan2(dx,dz):on.yaw,hold:door?this.edge(c,f,on.side,1):undefined,off:0,vx:go*dx/(far||1),vy:0,vz:go*dz/(far||1),ground:true,air:0,state:"foot",says:false,swing:0,combo:0,calm,pads:0,look:undefined,guard:false,clip:undefined,stun:0});
      people.carry(b,g,dt,time,(x,z,y)=>game.world.floor(x,z,y),true);people.show(b,g.x,g.y,g.z);return;
    }
    people.ride(b,{at:f.at,mount:f.mount!,steer:f.steer,pivot:f.pivot,turn:f.turn,mate,speed:c.vx*Math.sin(c.yaw)+c.vz*Math.cos(c.yaw),top:specs[c.model].top,bike:specs[c.model].kind==="bike"||c.model==="jetski",pedal:c.model==="bmx",feet:specs[c.model].kind==="bike"&&!c.wheel&&!c.wet&&!c.down,yaw:c.yaw,ground:c.ground,air:c.model==="jetski"?0:c.air,low:c.low?.[+mate]??0,says:!!actor&&actor.said>game.time,calm,rear:c.guest===who&&benches.has(c.model)?.86:0,door:on&&door&&on.side>0&&on.t>.6&&f.door>.02?this.edge(c,f,1,.5,false):undefined},dt,time,f.near<26);
    b.veil=own||on?0:1-b.age/.5;people.show(b,b.sx,b.sy,b.sz);
  }
  dispose(){this.group.removeFromParent();for(const t of new Set(Object.values(this.things))){t.mesh.geometry.dispose();t.mesh.dispose()}}
}
// Cars with a second row, where a guest sits.
const benches=new Set(["sedan","hatch","taxi","wagon","van","camper"]);
// How much of getting in is walking to the door.
const walkup=.35;
const spot={x:0,y:0,z:0},going={} as Going,eyes={x:0,y:0,z:0};

