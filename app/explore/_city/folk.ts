import * as T from "./engine";
import { Mesh } from "../../../city/mesh";
import type { Actor,Vehicle } from "../../../city/game";
import type { Prop } from "../../../city/plan";
import { specs } from "../../../city/ride";
import { covered } from "../../../city/crowd";
import { hes } from "../../../city/names";
import { clamp,wrap } from "../../../city/spatial";
import type { Town } from "../../../city/town";
import type { Caster } from "./daylight";
import { HAND } from "./motion";
import { People,type Going,type Soul } from "./people";
import { geometry } from "./rig";
import type { Frame } from "./vehicles";

// The bodies each kind of person comes in. A name in the town goes before a trade.
export const looks:Record<string,string>={
  khan:"khan",moxie:"moxie",skeet:"skeet",duke:"duke",nana:"nana",ferro:"ferro",gupta:"gupta",blair:"blair",
  surfer:"swim wave sun blond",influencer:"glam disco mint plum",kid:"boy lad girl",gym:"gym fit swim",retiree:"tweed argyle vest blair cardigan",lifeguard:"gym swim fit",tourist:"polo rose sky tee brown pink",
  detector:"vest argyle polo",yogi:"fit mint sun",dancer:"disco glam zipper hood",suit:"navy black exec blair waistcoat shirt",foodie:"cardigan sky rose plum red shirt",skater:"zipper hood track cowl lad",preacher:"waistcoat tweed",mime:"black",
  goon:"black duke waistcoat",cop:"patrol",crew:"worker",mechanic:"worker",clerk:"shirt exec tee",sailor:"ferro",bather:"swim sun gym fit",
};
const women=new Set("glam pink girl fit sun blair tee mint disco exec rose zipper moxie nana gupta plum".split(" "));
// What somebody with nowhere to be gets up to, a few seconds of each. An empty one is standing about.
const habits:Record<string,string>={
  dancer:"dance dance  dance",yogi:"stretch  stretch",gym:"stretch   look",influencer:"film text film ",suit:"phone  text ",tourist:"look film  ",foodie:"drink  text drink",surfer:"stretch  look ",kid:"cheer  look dance",retiree:" look scratch ",
  preacher:"argue  argue ",mime:"shrug  wave ",detector:"look  crouch",skater:"text   ",lifeguard:"look  look ",goon:"listen   ",cop:"look  phone",
};
const hash=(s:string)=>{let h=7;for(let i=0;i<s.length;i++)h=Math.imul(h,31)+s.charCodeAt(i)|0;h=Math.imul(h^h>>>15,0x2c1b3c6d);h=Math.imul(h^h>>>12,0x297a2d39);return (h^h>>>15)>>>0};
export const grain=1e4;
const ahead=new T.Vector3(),m=new T.Matrix4(),v=new T.Vector3(),q=new T.Quaternion(),hand=new T.Quaternion(),small=new T.Vector3().setScalar(1/grain),clear=new T.Matrix4().makeScale(0,0,0);
const {abs,hypot,max,min}=Math;
// Small things that are only ever in somebody's hand.
class Things {
  mesh:T.InstancedMesh;n=0;
  constructor(shape:T.BufferGeometry,material:T.Material,group:T.Group){const o=this.mesh=new T.InstancedMesh(shape,material,16);o.frustumCulled=false;for(let i=0;i<16;i++)o.setMatrixAt(i,clear);group.add(o)}
  add(at:T.Matrix4){if(this.n<16)this.mesh.setMatrixAt(this.n++,at)}
  end(){this.mesh.count=this.n;this.mesh.visible=this.n>0;if(this.n)this.mesh.instanceMatrix.needsUpdate=true;this.n=0}
}
// Drawn a hundred times finer than the street, because a phone is a centimetre thick.
const fine=()=>new Mesh({x:0,z:0},grain);
export const phone=()=>{const k=fine();k.box(0,.05,0,.072,.148,.009,"#17181c");k.box(0,.05,.0052,.064,.136,.001,"#8fb6d8",4);return geometry(k.build())};
export const cup=()=>{const k=fine();k.rod([0,-.02,0],[0,.1,0],.037,"#f1ede4",10);k.rod([0,.098,0],[0,.108,0],.04,"#2b2b2e",10);return geometry(k.build())};
// What a boxer hits: a fat round mitt with a pale middle.
export const mitt=()=>{const k=fine();k.rod([0,-.09,-.035],[0,-.09,.045],.115,"#a3262a",18);k.rod([0,-.09,.045],[0,-.09,.052],.055,"#efe6d2",14);return geometry(k.build())};
// Held up out of the hand, however the hand turns.
export const brolly=(ink:string)=>()=>{const k=fine();k.rod([0,-.12,0],[0,.92,0],.009,"#2a2c30",6);k.rod([0,-.16,0],[0,-.03,0],.017,"#3a2a1e",8);const n=8,ring=(r:number,y:number,i:number):[number,number,number]=>{const a=i/n*Math.PI*2;return [Math.sin(a)*r,y,Math.cos(a)*r]};for(const [r,y,R,Y] of [[.02,.92,.3,.86],[.3,.86,.56,.7]])for(let i=0;i<n;i++){k.quad(ring(R,Y,i),ring(R,Y,i+1),ring(r,y,i+1),ring(r,y,i),ink);k.quad(ring(r,y-.004,i),ring(r,y-.004,i+1),ring(R,Y-.004,i+1),ring(R,Y-.004,i),"#1b1d22")}return geometry(k.build())};
export const sweeper=()=>{const k=fine();k.rod([0,.06,-.34],[0,-.02,0],.016,"#2a2c30",8);k.rod([0,-.02,0],[0,-.84,.86],.012,"#b9bec4",8);k.rod([0,-.86,.9],[0,-.835,.9],.13,"#26282c",16);k.box(0,.075,-.02,.07,.05,.12,"#2f3238");return geometry(k.build())};
export const parcel=()=>{const k=fine();k.box(0,0,0,.44,.3,.34,"#a87f52");k.box(0,.002,0,.07,.302,.342,"#d8c39a");k.box(.12,.151,.05,.13,.002,.1,"#f4efe2");return geometry(k.build())};
// Everybody in town but the one you play. Bodies are sent for as people come near, the nearest first.
export class Crowd {
  people:People;wanted=new Map<string,number>();loading=0;waited=new Map<string,number>();things:Record<string,Things>;group=new T.Group();seen=0;
  constructor(people:People,paint:T.Material){this.people=people;people.group.parent?.add(this.group);const cell=new Things(phone(),paint,this.group);this.things={phone:cell,text:cell,film:cell,drink:new Things(cup(),paint,this.group),pads:new Things(mitt(),paint,this.group),sweep:new Things(sweeper(),paint,this.group),parcel:new Things(parcel(),paint,this.group)};["#23262c","#7d2430","#2c5a6b"].forEach((c,i)=>{this.things["brolly"+i]=new Things(brolly(c)(),paint,this.group)})}
  get casters():Caster[]{return this.people.casters}
  // The body somebody has: one that goes with their name, and not the one worn by whoever stands beside them.
  worn=new Map<string,{cast:string;x:number;z:number;t:number}>();
  cast(id:string,kind:string,name:string,x:number,z:number,time:number){
    const own=this.worn.get(id);if(own&&hypot(own.x-x,own.z-z)<40){own.x=x;own.z=z;own.t=time;return own.cast}
    let l=(looks[id]??looks[kind]??looks.tourist).split(" ");if(l.length>1&&name){const he=hes.has(name),same=l.filter(c=>women.has(c)!==he);if(same.length)l=same}
    const from=hash(id)%l.length;let cast=l[from],least=9;for(let i=0;i<l.length&&least;i++){const c=l[(from+i)%l.length];let n=0;for(const [o,w] of this.worn)if(o!==id&&w.cast===c&&time-w.t<3&&hypot(w.x-x,w.z-z)<14)n++;if(n<least){least=n;cast=c}}
    this.worn.set(id,{cast,x,z,t:time});return cast;
  }
  private body(id:string,kind:string,d:number,time:number,name:string,x:number,z:number):Soul|undefined{
    const {people}=this,first=this.cast(id,kind,name,x,z,time),old=people.souls.get(id);
    if(!people.casts.has(first)){this.wanted.set(first,min(d,this.wanted.get(first)??1e9));if(!old||!people.casts.has(old.cast)){
      // Rather than stay away for long, they come in whatever else their kind wears.
      const since=this.waited.get(id)??time;this.waited.set(id,since);if(time-since<5)return;const other=(looks[id]??looks[kind]??looks.tourist).split(" ").find(n=>people.casts.has(n));if(!other)return;return this.meet(id,other)}}
    return old&&people.casts.has(old.cast)?old:this.meet(id,first);
  }
  private meet(id:string,cast:string){const h=hash(id),b=this.people.soul(id,cast,h%997/97);b.sex=women.has(cast)?"f":"m";b.size=.965+(h>>>9)%8*.01;b.age=0;return b}
  // Two bodies at a time, and a finer one for whoever is right in front of the lens.
  private send(){
    const {people}=this;if(this.loading>1||!this.wanted.size)return;
    let best="",d=1e9;for(const [n,w] of this.wanted)if(w<d&&!people.asked.has(n)){best=n;d=w}this.wanted.clear();if(!best)return;
    people.asked.add(best);this.loading++;const name=best.replace("+","");people.bring(name,24,best.endsWith("+")?"":".s").catch(()=>{setTimeout(()=>people.asked.delete(best),3000)}).finally(()=>{this.loading--});
  }
  update(town:Town,eye:T.PerspectiveCamera,dt:number,time:number,calm:boolean,frames:Map<string,Frame>,seen:boolean){
    const {people}=this,{game}=town,h=game.hero,at=eye.position,look=eye.getWorldDirection(ahead),far=people.small?70:125;this.seen=0;people.begin(eye);
    const shown=(x:number,y:number,z:number,d:number)=>d<9||(x-at.x)*look.x+(y-at.y)*look.y+(z-at.z)*look.z>d*(eye.aspect>1?.32:.5)-3;
    const seats=new Set<string>();for(const c of game.cars)for(const id of [c.driver,c.mate])if(id&&id.length>4)seats.add(id);
    for(const c of game.cars){
      const f=frames.get(c.id),own=c.id===h.ride;if(!f?.mount||!own&&f.near>(specs[c.model].kind==="car"?people.small?24:42:far))continue;
      if(own||c.driver)this.rider(town,c,f,own?"zip":c.driver,false,own,dt,time,calm);if(c.mate)this.rider(town,c,f,c.mate,true,false,dt,time,calm);
    }
    for(let i=0;i<game.actors.length;i++){
      const a=game.actors[i];if(seats.has(a.id))continue;const d=hypot(a.x-at.x,a.y+1-at.y,a.z-at.z);if(d>far||!shown(a.x,a.y+1,a.z,d))continue;
      const b=this.body(a.id,a.kind,d,time,a.name,a.x,a.z);if(b)this.actor(a,b,i,town,dt,time,calm,d);
    }
    if(h.state!=="ride"){
      const b0=h.board,c=b0?.out?game.vehicle(b0.car):undefined,f=c&&frames.get(c.id),on=c&&f?.mount&&hypot(h.x-c.x,h.z-c.z)<3;people.hero(town,dt,time,calm,seen,on&&f.mount!.door&&b0!.t>.45&&f.door>.02?this.edge(c,f,b0!.side,1):undefined,on&&specs[c.model].kind==="bike"?b0!.side:0);const b=people.souls.get("zip");if(seen&&b&&h.clip==="carry"&&town.jobs.now)this.hold(b,"parcel",h.x,h.y,h.z)}
    if(game.world.wet<.2&&town.sky.hour>8.5&&town.sky.hour<19.4&&!town.room)this.beds(town,at,shown,dt,time);people.end();for(const t of new Set(Object.values(this.things)))t.end();this.send();
    if(people.souls.size>260)for(const [id,s] of people.souls)if(s.seen<people.frame-600)people.souls.delete(id);
  }
  private sunny?:Prop[];
  // Every other sunbed has somebody on it while the sun is out.
  private beds({game}:Town,at:T.Vector3,shown:(x:number,y:number,z:number,d:number)=>boolean,dt:number,time:number){
    const {people}=this,far=people.small?26:44;
    for(const p of this.sunny??=game.plan.props.filter(p=>p.kind==="lounger")){
      if(abs(p.x-at.x)>far||abs(p.z-at.z)>far||game.gone.has(p))continue;const id="bed"+Math.round(p.x*7)+","+Math.round(p.z*7),k=hash(id);if(k%5<2)continue;const d=hypot(p.x-at.x,p.y+.5-at.y,p.z-at.z);if(d>far||d<1.2||!shown(p.x,p.y+.5,p.z,d))continue;
      const b=this.body(id,"bather",d,time,"",p.x,p.z);if(!b)continue;b.seen=people.frame;b.age+=dt;b.veil=1-b.age/.25;people.lounge(b,p.x,p.y,p.z,p.yaw,dt,time,d<18);people.show(b,p.x,p.y,p.z);
    }
  }
  // Whoever stands right in front of the lens is out of the shot altogether. Nobody is ever half there for long.
  private veil(b:Soul,x:number,y:number,z:number,h:{x:number;y:number;z:number},dt:number){
    const a=this.people.lens,dx=h.x-a.x,dz=h.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)),high=a.y+(h.y+1-a.y)*t-y,off=hypot(x-a.x-dx*t,z-a.z-dz*t),up=a.y-y,far=hypot(x-a.x,z-a.z,up>1.8?up-1.8:min(0,up)),blocks=off<.34&&far<2.4&&high>-.2&&high<1.9&&t*hypot(dx,dz)<hypot(dx,dz)-1.1&&t>0;
    b.fog=clamp(b.fog+(far<.75||blocks?dt:-dt)/.12);b.age+=dt;b.veil=max(b.fog,1-b.age/.25);
  }
  private actor(a:Actor,b:Soul,i:number,town:Town,dt:number,time:number,calm:boolean,d:number){
    const {people}=this,{game}=town,h=game.hero,go=hypot(a.vx,a.vz),says=a.said>game.time,down=a.state==="down"&&a.until-game.time>.8,near=d<26,wet=a.y<-.9&&!down;b.wait+=dt;b.seen=people.frame;
    const every=near||d<45&&go>.3?1:d<60?2:4;
    if((people.frame+i)%every===0||!b.fresh){
      const g=going;Object.assign(g,{x:a.x,y:a.y,z:a.z,yaw:a.yaw,vx:a.vx,vy:a.vy,vz:a.vz,ground:abs(a.vy)<.6||a.state!=="down",air:0,state:down?"down":wet?"swim":"foot",says,swing:a.state==="fight"?a.swing:0,combo:hash(a.id)&1,calm,pads:a.clip==="pads"?town.games.pad.show:0,look:undefined,guard:a.state==="fight",clip:down||wet?undefined:this.doing(a,b,go,says,time,game.world.wet>.35&&!town.room)});
      // Eyes go to whoever is talking to them, or to somebody who has just come close.
      const p=a.pal,hx=h.x-a.x,hz=h.z-a.z,close=hx*hx+hz*hz;if(p&&a.state==="chat"){eyes.x=p.x;eyes.y=p.y+1.6;eyes.z=p.z;g.look=eyes}else if(near&&close<(a.fixed||a.state!=="stroll"?90:26)&&(says||a.fixed||a.state!=="stroll"||(time*.13+b.seed)%1<.6)){eyes.x=h.x;eyes.y=h.y+1.6;eyes.z=h.z;g.look=eyes}
      people.carry(b,g,min(.1,b.wait),time,(x,z,y)=>game.world.floor(x,z,y),near);b.wait=0;
    }
    if(d<16||b.fog||b.age<1)this.veil(b,a.x,a.y,a.z,h,dt);else b.veil=0;this.seen++;people.show(b,a.x,a.y,a.z);if(d<46&&b.act){const what=b.act==="brolly"?"brolly"+hash(a.id)%3:b.act;if(what in this.things&&(d<22||b.act==="brolly"))this.hold(b,what,a.x,a.y,a.z)}
  }
  private doing(a:Actor,b:Soul,go:number,says:boolean,time:number,rain:boolean):string|undefined{
    const calm=a.state==="stroll"||a.state==="chat"||a.state==="greet"||a.state==="still";if(rain&&calm&&!a.clip&&a.y>-.5&&covered(a))return "brolly";
    if(a.kind==="detector"&&a.state==="stroll"&&!says)return "sweep";
    const h=hash(a.id),talk=a.kind==="cop"||a.kind==="goon"||a.state==="fight"?"argue":h%3?"talk":"talk2";
    if(a.clip)return a.clip;
    if(says)return go>3?undefined:talk;
    switch(a.state){
      case "film":return "film";case "cheer":return h%3?"clap":"cheer";case "greet":return "wave";case "cower":return "crouch";case "flee":case "fight":case "follow":return;
      case "chat":return a.pal&&a.pal.said>a.said?"listen":"talk";
    }
    if(go>.4)return h%7===0?"phone":undefined;
    const l=(habits[a.kind]??" look ").split(" "),turn=Math.floor((time+b.seed*7)/8.5);return l[hash(a.id+turn)%l.length]||undefined;
  }
  // Put something in the right hand, or by the ear it is held to. Mitts go on both.
  private hold(b:Soul,what:string,x:number,y:number,z:number,side=1){
    if(what==="pads"&&side)this.hold(b,what,x,y,z,0);const o=HAND[side],{w,p}=b.out,level=what==="sweep"||what==="parcel"||what.startsWith("brolly");hand.set(w[o*4],w[o*4+1],w[o*4+2],w[o*4+3]);q.set(b.turn[0],b.turn[1],b.turn[2],b.turn[3]);
    if(level){const l=HAND[0]*3,r=o*3;if(what==="parcel")v.set((p[l]+p[r])/2,(p[l+1]+p[r+1])/2+.02,(p[l+2]+p[r+2])/2+.12);else v.set(p[r],p[r+1],p[r+2]+.06);v.multiplyScalar(b.size).applyQuaternion(q);v.x+=x;v.y+=y;v.z+=z;this.things[what].add(m.compose(v,q,small));return}
    v.set(what==="pads"?0:-.045,what==="pads"?0:-.085,what==="pads"?0:.03).applyQuaternion(hand);v.x+=p[o*3];v.y+=p[o*3+1];v.z+=p[o*3+2];v.multiplyScalar(b.size).applyQuaternion(q);v.x+=x;v.y+=y;v.z+=z;
    this.things[what].add(m.compose(v,q.multiply(hand),small));
  }
  // A place on an open door, a share of its length from the hinge: in the city, or as the car sees it.
  private edge(c:Vehicle,f:Frame,side:number,far:number,city=true){
    const [z,long]=f.mount!.door!,l=(long-.05)*far;v.set(side*(specs[c.model].r-.07+Math.sin(f.door)*l),.92,z-Math.cos(f.door)*l);if(city)v.applyMatrix4(f.at);return {x:v.x,y:v.y,z:v.z,i:side>0?1:0};
  }
  private rider(town:Town,c:Vehicle,f:Frame,who:string,mate:boolean,own:boolean,dt:number,time:number,calm:boolean){
    const {people}=this,{game}=town,actor=own?game.zip:game.actor(who),id=own?"zip":actor?who:"in:"+c.id+(mate?"2":""),b=own?people.soul("zip","max",.37):this.body(id,actor?.kind??(looks[who]?who:c.model==="taxi"?"tourist":["tourist","foodie","suit","retiree","skater"][hash(c.id)%5]),f.near,time,actor?.name??"",c.x,c.z+(mate?1:0));if(!b||!people.casts.has(b.cast))return;
    b.seen=people.frame;b.age+=dt;
    // He walks to the door before he is in the seat.
    const on=own&&!game.hero.board?.out?game.hero.board:undefined;
    // Past the end of the door he waits for it to swing, one hand on its edge, and steps in behind it.
    const door=f.mount?.door,until=door?.44:walkup;if(on&&on.t<until){
      const s=specs[c.model],z=f.mount!.seat[2],stay=door?.24:until,k=clamp(on.t/stay),step=door?clamp((on.t-.34)/.1):0;v.set(on.side*(s.r+(door?.38:.32)),0,door?door[0]-door[1]-.12:z+.1).applyMatrix4(f.at);let dx=v.x-on.x,dz=v.z-on.z,far=hypot(dx,dz),go=far>.25&&k<1?far/(stay*on.last):0;const g=going,home=c.yaw-on.side*.6,face=go?Math.atan2(dx,dz)+wrap(home-Math.atan2(dx,dz))*clamp(k*4-3):home,sx=on.x+dx,sz=on.z+dz;
      if(step){v.set(on.side*(s.r+.12),0,z).applyMatrix4(f.at);dx=v.x-sx;dz=v.z-sz;far=hypot(dx,dz);go=far/(.1*on.last)}
      Object.assign(g,{x:step?sx+dx*step:on.x+dx*k,y:on.y+(c.y-on.y)*k,z:step?sz+dz*step:on.z+dz*k,yaw:door?face:go?Math.atan2(dx,dz):on.yaw,hold:door?this.edge(c,f,on.side,1):undefined,off:0,vx:go*dx/(far||1),vy:0,vz:go*dz/(far||1),ground:true,air:0,state:"foot",says:false,swing:0,combo:0,calm,pads:0,look:undefined,guard:false,clip:undefined});
      people.carry(b,g,dt,time,(x,z,y)=>game.world.floor(x,z,y),true);people.show(b,g.x,g.y,g.z);return;
    }
    people.ride(b,{at:f.at,mount:f.mount!,steer:f.steer,pivot:f.pivot,turn:f.turn,mate,speed:c.vx*Math.sin(c.yaw)+c.vz*Math.cos(c.yaw),top:specs[c.model].top,bike:specs[c.model].kind==="bike"||c.model==="jetski",pedal:c.model==="bmx",yaw:c.yaw,ground:c.ground,air:c.model==="jetski"?0:c.air,low:c.low?.[+mate]??0,says:!!actor&&actor.said>game.time,calm,door:on&&door&&on.side>0&&on.t>.6&&f.door>.02?this.edge(c,f,1,.5,false):undefined},dt,time,f.near<26);
    b.veil=own?0:1-b.age/.25;people.show(b,b.sx,b.sy,b.sz);
  }
  dispose(){this.group.removeFromParent();for(const t of new Set(Object.values(this.things))){t.mesh.geometry.dispose();t.mesh.dispose()}}
}
// How much of getting in is walking to the door.
const walkup=.35;
const going={} as Going,eyes={x:0,y:0,z:0};

