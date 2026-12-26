import * as T from "three";
import { Mesh } from "../../../city/mesh";
import type { Actor,Vehicle } from "../../../city/game";
import type { Mount } from "../../../city/garage";
import { specs } from "../../../city/ride";
import { clamp } from "../../../city/spatial";
import type { Town } from "../../../city/town";
import type { Caster } from "./daylight";
import { HAND } from "./motion";
import { People,type Going,type Soul } from "./people";
import { geometry } from "./rig";

// Where a vehicle is on the screen this frame, how far its wheels are turned, and where people sit in it. A wheel or a pair of bars turns about `pivot`.
export type Frame={at:T.Matrix4;steer:number;mount?:Mount;pivot?:T.Vector3;turn?:T.Quaternion;near:number;veil:number};
// The bodies each kind of person comes in. A name in the town goes before a trade.
export const looks:Record<string,string>={
  khan:"khan",moxie:"moxie",skeet:"skeet",duke:"duke",nana:"nana",ferro:"ferro",gupta:"gupta",blair:"blair",
  surfer:"swim wave sun blond",influencer:"glam disco mint plum",kid:"boy lad girl",gym:"gym fit swim",retiree:"tweed argyle vest blair cardigan",lifeguard:"gym swim fit",tourist:"polo rose sky tee brown pink",
  detector:"vest argyle polo",yogi:"fit mint sun",dancer:"disco glam zipper hood",suit:"navy black exec blair waistcoat shirt",foodie:"cardigan sky rose plum red shirt",skater:"zipper hood track cowl lad",preacher:"waistcoat tweed",mime:"black",
  goon:"black duke waistcoat",cop:"patrol",crew:"worker",mechanic:"worker",clerk:"shirt exec tee",sailor:"ferro",
};
const women=new Set("glam pink girl fit sun blair tee mint disco exec rose zipper moxie nana gupta plum".split(" "));
// What somebody with nowhere to be gets up to, a few seconds of each. An empty one is standing about.
const habits:Record<string,string>={
  dancer:"dance dance  dance",yogi:"stretch  stretch",gym:"stretch   look",influencer:"film text film ",suit:"phone  text ",tourist:"look film  ",foodie:"drink  text drink",surfer:"stretch  look ",kid:"cheer  look dance",retiree:" look scratch ",
  preacher:"argue  argue ",mime:"shrug  wave ",detector:"look  crouch",skater:"text   ",lifeguard:"look  look ",goon:"listen   ",cop:"look  phone",
};
// How the work clips in the city's own words come out on a body.
const said:Record<string,string>={arms:"listen",lean:"",point:"talk2",slump:"sit",bow:"",kneel:"crouch",write:"text",read:"text",push:"",carry:"",pat:"",argue:"argue",salute:"wave",reach:"look",up:"look",listen:"listen"};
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
// Everybody in town but the one you play. Bodies are sent for as people come near, the nearest first.
export class Crowd {
  people:People;wanted=new Map<string,number>();loading=0;waited=new Map<string,number>();things:Record<string,Things>;group=new T.Group();seen=0;
  constructor(people:People,paint:T.Material){this.people=people;people.group.parent?.add(this.group);const cell=new Things(phone(),paint,this.group);this.things={phone:cell,text:cell,film:cell,drink:new Things(cup(),paint,this.group)}}
  get casters():Caster[]{return this.people.casters}
  // The body somebody has, the same one every time.
  cast(id:string,kind:string){const l=(looks[id]??looks[kind]??looks.tourist).split(" ");return l[hash(id)%l.length]}
  private body(id:string,kind:string,d:number,time:number):Soul|undefined{
    const {people}=this,first=this.cast(id,kind),old=people.souls.get(id);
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
      const b=this.body(a.id,a.kind,d,time);if(b)this.actor(a,b,i,town,dt,time,calm,d);
    }
    if(h.state!=="ride")people.hero(town,dt,time,calm,seen);people.end();for(const t of new Set(Object.values(this.things)))t.end();this.send();
    if(people.souls.size>260)for(const [id,s] of people.souls)if(s.seen<people.frame-600)people.souls.delete(id);
  }
  // Anyone between the lens and the player fades out of the shot.
  private veil(b:Soul,x:number,y:number,z:number,h:{x:number;y:number;z:number},dt:number){
    const a=this.people.lens,dx=h.x-a.x,dz=h.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)),high=a.y+(h.y+1-a.y)*t-y,off=hypot(x-a.x-dx*t,z-a.z-dz*t),up=a.y-y,near=hypot(x-a.x,z-a.z,up>1.8?up-1.8:min(0,up))<1.1,blocks=off<.55&&high>-.4&&high<2.1&&t*hypot(dx,dz)<hypot(dx,dz)-.9&&t>0;
    b.fog=clamp(b.fog+(near||blocks?dt:-dt)/.2);b.age+=dt;b.veil=max(b.fog*.85,1-b.age/.45);
  }
  private actor(a:Actor,b:Soul,i:number,town:Town,dt:number,time:number,calm:boolean,d:number){
    const {people}=this,{game}=town,h=game.hero,go=hypot(a.vx,a.vz),says=a.said>game.time,down=a.state==="down"&&a.until-game.time>.8,near=d<26,wet=a.y<-.9&&!down;b.wait+=dt;b.seen=people.frame;
    const every=near||d<45&&go>.3?1:d<60?2:4;
    if((people.frame+i)%every===0||!b.fresh){
      const g=going;Object.assign(g,{x:a.x,y:a.y,z:a.z,yaw:a.yaw,vx:a.vx,vy:a.vy,vz:a.vz,ground:abs(a.vy)<.6||a.state!=="down",air:0,state:down?"down":wet?"swim":"foot",says,swing:a.state==="fight"?a.swing:0,combo:hash(a.id)&1,calm,look:undefined,guard:a.state==="fight",clip:down||wet?undefined:this.doing(a,b,go,says,time)});
      // Eyes go to whoever is talking to them, or to somebody who has just come close.
      const p=a.pal,hx=h.x-a.x,hz=h.z-a.z,close=hx*hx+hz*hz;if(p&&a.state==="chat"){eyes.x=p.x;eyes.y=p.y+1.6;eyes.z=p.z;g.look=eyes}else if(near&&close<(a.fixed||a.state!=="stroll"?90:26)&&(says||a.fixed||a.state!=="stroll"||(time*.13+b.seed)%1<.6)){eyes.x=h.x;eyes.y=h.y+1.6;eyes.z=h.z;g.look=eyes}
      people.carry(b,g,min(.1,b.wait),time,(x,z,y)=>game.world.floor(x,z,y),near);b.wait=0;
    }
    if(d<16||b.fog||b.age<1)this.veil(b,a.x,a.y,a.z,h,dt);else b.veil=0;this.seen++;people.show(b,a.x,a.y,a.z);if(d<22&&b.act&&b.act in this.things)this.hold(b,b.act,a.x,a.y,a.z);
  }
  private doing(a:Actor,b:Soul,go:number,says:boolean,time:number):string|undefined{
    const h=hash(a.id),talk=a.kind==="cop"||a.kind==="goon"||a.state==="fight"?"argue":h%3?"talk":"talk2";
    if(a.clip)return (said[a.clip]??a.clip)||undefined;
    if(says)return go>3?undefined:talk;
    switch(a.state){
      case "film":return "film";case "cheer":return h%3?"clap":"cheer";case "greet":return "wave";case "cower":return "crouch";case "flee":case "fight":case "follow":return;
      case "chat":return a.pal&&a.pal.said>a.said?"listen":"talk";
    }
    if(go>.4)return h%7===0?"phone":undefined;
    const l=(habits[a.kind]??" look ").split(" "),turn=Math.floor((time+b.seed*7)/8.5);return l[hash(a.id+turn)%l.length]||undefined;
  }
  // Put something in the right hand, or by the ear it is held to.
  private hold(b:Soul,what:string,x:number,y:number,z:number){
    const o=HAND[1],{w,p}=b.out;hand.set(w[o*4],w[o*4+1],w[o*4+2],w[o*4+3]);q.set(b.turn[0],b.turn[1],b.turn[2],b.turn[3]);
    v.set(-.045,-.085,.03).applyQuaternion(hand);v.x+=p[o*3];v.y+=p[o*3+1];v.z+=p[o*3+2];v.multiplyScalar(b.size).applyQuaternion(q);v.x+=x;v.y+=y;v.z+=z;
    this.things[what].add(m.compose(v,q.multiply(hand),small));
  }
  private rider(town:Town,c:Vehicle,f:Frame,who:string,mate:boolean,own:boolean,dt:number,time:number,calm:boolean){
    const {people}=this,{game}=town,actor=own?game.zip:game.actor(who),id=own?"zip":actor?who:"in:"+c.id+(mate?"2":""),b=own?people.soul("zip","max",.37):this.body(id,actor?.kind??(looks[who]?who:c.model==="taxi"?"tourist":["tourist","foodie","suit","retiree","skater"][hash(c.id)%5]),f.near,time);if(!b||!people.casts.has(b.cast))return;
    b.seen=people.frame;b.age+=dt;people.ride(b,{at:f.at,mount:f.mount!,steer:f.steer,pivot:f.pivot,turn:f.turn,mate,speed:c.vx*Math.sin(c.yaw)+c.vz*Math.cos(c.yaw),top:specs[c.model].top,bike:specs[c.model].kind==="bike"||c.model==="jetski",pedal:c.model==="bmx",yaw:c.yaw,ground:c.ground,air:c.air,low:c.low?.[+mate]??0,says:!!actor&&actor.said>game.time,calm},dt,time,f.near<26);
    b.veil=max(f.veil,own?0:1-b.age/.45);people.show(b,b.sx,b.sy,b.sz);
  }
  dispose(){this.group.removeFromParent();for(const t of new Set(Object.values(this.things))){t.mesh.geometry.dispose();t.mesh.dispose()}}
}
const going={} as Going,eyes={x:0,y:0,z:0};

