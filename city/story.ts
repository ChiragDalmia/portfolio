import { alone } from "./crowd.ts";
import { along,nearestAlong,shore } from "./land.ts";
import type { Actor,Game,Vehicle } from "./game.ts";
import { Hunt } from "./hunt.ts";
import { Party } from "./party.ts";
import type { Plan } from "./plan.ts";
import { specs,speed } from "./ride.ts";
import { angle,clamp,mix,wrap,type Point } from "./spatial.ts";
import { route } from "./trail.ts";

// Duke Palomar has the deed to Pelican Pier and flattens it at sunrise. Six jobs, one night, each a different verb.
type Result=boolean|"fail"|void;
export type Step={goal?:(s:Story)=>Point|undefined;begin?:(s:Story,g:Game)=>void;tick:(s:Story,g:Game,dt:number)=>Result;fail?:(s:Story,g:Game)=>void};
export type Mission={id:string;steps:Step[];hour:number;pay:number};
const near=(a:Point,b:Point,r:number)=>(a.x-b.x)**2+(a.z-b.z)**2<r*r,d0=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const lead:Record<string,[string,string]>={moxie:["Moxie","surfer"],skeet:["Skeet","goon"],duke:["Duke","suit"],nana:["Nana Bolt","retiree"],ferro:["Cap Ferro","tourist"]};
export const chaseLine:[number,number][]=[[106,-324],[117,-305],[120,-288],[120,-262],[119,-236],[116.5,-208],[115.5,-180],[112,-140],[111,-100],[110.5,-60],[110,-36],[107,-14],[100.5,4],[92,17],[81,28],[68,38],[53,50.5],[40.6,67.5],[32.5,87],[28.6,107],[28,135],[28,215],[28,316],[26,333],[19,345],[6,350],[-68,350],[-82,346],[-89,337],[-90,320],[-90,235],[-90,140],[-88,128],[-80,121],[-68,120],[4,120],[19,117],[27,108],[28,92],[28,-120],[28,-284],[38,-308],[60,-323],[90,-330]];

// The long way round: south past the towers, right round The Kink and back down the strip to the pier.
const laps=new WeakMap<Plan,number[][]>();
export function lap(plan:Plan){
  let l=laps.get(plan);if(l)return l;l=[];
  const loop=plan.tracks.find(t=>t.way.id==="loop")!;for(let z=160;z<440;z+=40)l.push([28,z]);
  for(let s=loop.length-12;s>12;s-=13){const p=along(loop,s);l.push([p.x,p.z])}
  l.push([28,-440],[28,-360],[28,-292],[37,-263],[51,-251],[68,-250],[266,-250]);laps.set(plan,l);return l;
}
// How far ahead Duke means to be. Mostly just up the road where you can see him, twice caught, and the pier decides it.
const tide=[[0,13],[.05,22],[.16,22],[.2,-15],[.245,-15],[.28,17],[.42,24],[.46,40],[.56,34],[.615,-15],[.66,-15],[.695,16],[.79,22],[.84,14],[.92,11],[.965,-11],[1,-11]];
const jabs:[number,string][]=[[.12,"My chauffeur drives faster!"],[.36,"Smell that? That's money!"],[.72,"I paid for this road!"]];
const wave=(run:number)=>{const i=Math.max(1,tide.findIndex(p=>p[0]>=run)),[a,b]=[tide[i-1],tide[i]];return mix(a[1],b[1],clamp((run-a[0])/(b[0]-a[0])))};
// What Moxie shouts as she hops off.
const rides=["Lost something? Take mine!","Fresh wheels, Zip! GO!","You drop it, I fetch it!","Walking? You? Hop on!"];
// The point some way further along a line. Where it crosses itself, your last place says which branch you are on.
export function abreast(line:number[][],p:Point,ring=false,was=-1){
  let best=Infinity,cost=Infinity,at=0,s=0;const n=line.length-(ring?0:1),total=was<0?0:line.reduce((q,a,i)=>i<n?q+Math.hypot(line[(i+1)%line.length][0]-a[0],line[(i+1)%line.length][1]-a[1]):q,0);
  for(let i=0;i<n;i++){const a=line[i],b=line[(i+1)%line.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,k=clamp(((p.x-a[0])*dx+(p.z-a[1])*dz)/l/l),d=Math.hypot(a[0]+dx*k-p.x,a[1]+dz*k-p.z);const off=Math.abs(s+l*k-was),q=d+(was<0||Math.min(off,Math.abs(off-total))<90?0:25);if(q<cost){cost=q;best=d;at=s+l*k}s+=l}
  return {s:at,d:best,total:s};
}
export function ahead(line:number[][],s:number,ring=false):Point{
  const n=line.length-(ring?0:1);if(ring){const total=abreast(line,{x:0,z:0},true).total;s=(s%total+total)%total}
  for(let i=0;i<n;i++){const a=line[i],b=line[(i+1)%line.length],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;if(s<=l||i===n-1){const k=Math.min(1,s/l);return {x:a[0]+(b[0]-a[0])*k,z:a[1]+(b[1]-a[1])*k}}s-=l}
  return {x:line[0][0],z:line[0][1]};
}
// How fast you can be going now and still make every bend in the next few seconds.
export function limit(line:number[][],s:number,v:number,ring=false){
  let top=99,a=ahead(line,s,ring),b=ahead(line,s+8,ring);
  for(let t=8;t<20+v*v/56;t+=8){const c=ahead(line,s+t+8,ring),bend=Math.abs(wrap(angle(b,c)-angle(a,b)));a=b;b=c;if(bend>.06)top=Math.min(top,Math.sqrt(480/bend+56*Math.max(0,t-8)))}
  return top;
}
export class Story {
  game:Game;pack:Hunt;fete:Party;index=0;step=0;time=0;flag=0;count=0;mark=0;far=0;draft=0;flap=0;jabs=0;tries=0;lost=0;fans:Actor[]=[];walk=0;done=false;started=false;pick="";path:number[][]=[];hold=0;away=0;sent=0;serial=0;best=1e9;slow=0;trod:number[][]=[];drawn=0;brought=0;perch=0;over=false;pin?:Point;high=false;loops=0;circling=0;held=false;lines:[number,string,string][]=[];crew:Actor[]=[];chasers:Vehicle[]=[];boards=new Set<number>();open=false;party=0;lit=false;
  constructor(game:Game,index=0){
    this.game=game;this.pack=new Hunt(game);this.fete=new Party(game);game.flow.trail=()=>this.way();this.index=clamp(index,0,missions.length);const {spots}=game.plan;
    const cast=(id:string,x:number,z:number,yaw:number,y?:number)=>{const [name,kind]=lead[id],a=game.person(id,name,kind,x,z,yaw,0,y);a.fixed=true;a.state="still";a.floor=undefined;game.actors.push(a);return a};
    cast("moxie",91.5,-344.5,2.6);cast("skeet",-300,480,0);cast("duke",spots.duke.x,spots.duke.z,spots.duke.yaw,spots.duke.y);
    cast("nana",spots.nana.x,spots.nana.z,spots.nana.yaw);cast("ferro",spots.ferro.x,spots.ferro.z,spots.ferro.yaw);
    if(!this.index)game.put(this.go("first"),96.3,-342.6,.4);
    // Draw the road map now, while nothing is moving yet.
    route(game.plan,spots.nana,spots.tower);
    if(this.index>=missions.length)this.finish();
  }
  get mission(){return missions[this.index] as Mission|undefined}
  get goal():Point|undefined{return this.started?this.mission?.steps[this.step]?.goal?.(this):undefined}
  // Duke waits at the foot of the tower.
  await(){const g=this.game,d=this.who("duke"),t=g.plan.spots.tower;Object.assign(d,{x:t.x-3,z:t.z-6,y:g.world.floor(t.x,t.z,3),home:{x:t.x,z:t.z}})}
  say(who:string,text:string,after=0){this.lines.push([this.time+after,who,text])}
  who(id:string){return this.game.actor(id)!}
  go(id:string){return this.game.vehicle(id)!}
  // Who has the parcel in his hands.
  get parcel():"hero"|"skeet"|""{return this.index||!this.started?"":this.step===1||!this.step&&this.flag?"skeet":"hero"}
  begin(){this.over=this.high=false;this.loops=this.circling=this.perch=0;this.game.rise=0;this.game.eject=false;this.flag=this.count=this.mark=0;this.time=0;this.lines=[];this.started=true;this.mission?.steps[this.step]?.begin?.(this,this.game)}
  update(dt:number){
    if(this.party)this.party+=dt;
    if(this.done){
      // Up on the roof for the crowd. Still leaning on the throttle in anything else? It waits until you let go.
      const c=this.game.riding;if(this.held&&c&&this.fete.state==="rush"&&c.ground&&c.y>4&&speed(c)<3){this.held=false;this.game.perform(c,angle(c,{x:225,z:-250}))}
      else if(this.held&&c&&this.game.eager){c.x-=c.vx*dt;c.z-=c.vz*dt;c.vx=c.vz=c.stuck=0}else this.held=false;
      this.game.lead=this.pin&&this.lane();this.fete.step(dt);return;
    }
    const m=this.mission;if(!m)return;
    if(!this.started)this.begin();
    const h=this.game.hero,want=this.index===5&&!this.step?this.go("gold"):this.index||this.step>1?this.goal as Partial<Vehicle>|undefined:this.go("first");this.game.dry=this.index===3||this.index===4?0:this.index||this.game.time>16?1:2;this.game.offer=want?.model&&!want.driver&&want.id!==h.ride?want.id!:"";this.game.lead=this.lane();if([0,1,2,5].includes(this.index)&&(this.step||this.index%5))this.mount(dt);
    this.time+=dt;
    for(let i=this.lines.length;i--;){const [t,id,text]=this.lines[i];if(this.time<t)continue;const a=this.game.actor(id);if(a)this.game.speak(a,text,2.4);this.lines.splice(i,1)}
    const s=m.steps[this.step],r=s.tick(this,this.game,dt);
    if(r==="fail"){this.lines=[];this.time=this.flag=this.count=this.mark=0;s.fail?.(this,this.game);this.game.emit("start",this.game.hero,1,"retry");return}
    if(!r)return;
    this.step++;
    if(this.step<m.steps.length){this.begin();return}
    this.release();for(const a of this.fans)a.until=0;this.fans=[];this.game.cash+=m.pay;this.game.emit("win",this.game.hero,1,m.id);this.index++;this.step=0;
    if(this.index>=missions.length)this.finish();else this.begin();
  }
  finish(){this.game.rise=this.game.dry=0;this.game.eject=false;this.done=true;this.started=false;this.party=1;this.lit=true;const gold=this.game.vehicle("gold");if(gold)gold.price=0;this.game.won=true;if(this.fete.state!=="rush")this.fete.settle()}
  // Goons on foot and on wheels belong to one job and leave with it.
  goon(x:number,z:number,y?:number){
    const g=this.game,down=this.crew.filter(o=>o.hp<=0).sort((p,q)=>d0(q,g.hero)-d0(p,g.hero));while(this.crew.length>4&&down.length){const o=down.shift()!;this.crew=this.crew.filter(c=>c!==o);g.actors=g.actors.filter(c=>c!==o)}
    const a=g.person("goon"+this.serial++,"Goon","goon",x,z,0,2,y);a.floor=undefined;a.hp=2;g.actors.push(a);this.crew.push(a);return a;
  }
  tail(x:number,z:number,yaw:number,model="sedan"){const g=this.game,old=g.cars.find(o=>o.id.startsWith("tail")&&!o.driver&&o.model===model&&!near(o,g.hero,120)),c=old?g.put(old,x,z,yaw):g.car("tail"+this.serial++,model,x,z,yaw,"#24304a");c.driver="goon";this.chasers.push(c);return c}
  hunt(pace:number,lurk=true){if(this.chasers.length||this.pack.wrecks.length)this.chasers=this.pack.step(this.chasers,pace,this.goal,lurk)}
  // Head down, count to nothing, run. If you are not there any more he meets the floor.
  brute(a:Actor,p:Point){
    const g=this.game,h=g.hero,d=d0(a,h);
    if(a.hp<=0){if(this.far>=0){this.far=-1;a.vy=11;g.speak(a,"Tell Mum I was brave!",2.4)}return}
    if(a.state==="down"||this.far<0){this.far=0;return}
    if(this.far){
      if(g.time<this.far-1.3)return;a.pace=13;
      if(d<1.5&&Math.abs(a.y-h.y)<1.1&&h.state==="foot"&&h.safe<=0){g.hurt(a.vx*.8,a.vz*.8,.8);this.far=0;this.mark=g.time+3.4;Object.assign(a,{state:"fight",until:g.time+90,wait:g.time+1.4})}
      else if(g.time>this.far||d0(a,a.goal??a)<1.5){this.far=0;this.mark=g.time+4;g.fell(a,1.7);a.spin=0;g.emit("land",a,1);g.speak(a,g.crowd.word(["Floor. We meet again.","Who moved the wall?","That was load bearing!"]),1.6)}
    }else if(a.state==="fight"&&g.time>this.mark&&d>2.6&&d<30&&h.state==="foot"){
      const k=(d+6)/d;this.far=g.time+1.85;a.state="follow";a.pace=.2;a.goal={x:clamp(a.x+(h.x-a.x)*k,p.x-15,p.x+15),z:clamp(a.z+(h.z-a.z)*k,p.z-15,p.z+15)};g.speak(a,g.crowd.word(["Hold still! I'm short-sighted!","Here comes Tiny!","Marco! Say Polo!"]),1.5);
    }
  }
  // Lose late and you pick it up late, just before it went wrong.
  grid(seated=false,far=0){
    const g=this.game,c=g.vehicle("duke")??g.car("duke","comet",32,172,0,"#f7f3ea"),gold=this.go("gold"),spot=(o:Vehicle,ahead:number,side:number)=>{const p=this.line(far+ahead,side);g.put(o,p.x,p.z,p.yaw,1.2)};c.keep=true;
    if(far){let k=0;for(const o of g.cars)if(o!==c&&o!==gold&&near(o,this.line(far+12),40)){const {driver}=o;spot(o,-45-14*k++,3);o.driver=driver}spot(c,24,3);spot(gold,0,-3)}else{g.put(c,31.5,183,0,1.2);if(!seated)g.put(gold,23.5,168,0,1.2)}
    c.driver="duke";gold.price=0;this.far=far;this.draft=this.flap=this.lost=0;if(!far)this.jabs=0;
  }
  line(at:number,side=0){const l=lap(this.game.plan),p=ahead(l,at),yaw=angle(p,ahead(l,at+5));return {x:p.x+Math.cos(yaw)*side,z:p.z-Math.sin(yaw)*side,yaw}}
  // Word gets out. People line the road before the race comes by.
  gather(){
    const g=this.game,h=g.hero,line=lap(g.plan),total=abreast(line,h).total,free=g.actors.filter(a=>!a.fixed&&a.floor===undefined&&a.kind!=="goon"&&a.state==="stroll"&&Math.hypot(a.x-h.x,a.z-h.z)>100);
    [.14,.22,.33,.39,.45,.51,.57,.66,.72,.78,.86].forEach((at,i)=>{for(let k=0;k<5;k++){
      const a=free.pop();if(!a)return;const p=ahead(line,at*total+k*1.7),yaw=angle(p,ahead(line,at*total+k*1.7+3)),side=(i%2?1:-1)*(12.6+k%2*1.2),x=p.x+Math.cos(yaw)*side,z=p.z-Math.sin(yaw)*side,y=g.world.floor(x,z,g.world.land(x,z)+1);
      if(g.world.hit(x,z,.5,y,1.7))continue;Object.assign(a,{x,y,z,home:{x,z},axis:undefined,...alone,walk:0,vx:0,vy:0,vz:0,goal:undefined,state:"cheer",until:1e9});this.fans.push(a);
    }});
  }
  release(){
    const g=this.game;g.actors=g.actors.filter(a=>!this.crew.includes(a));this.crew=[];
    for(const c of this.chasers){if(g.hero.ride===c.id){c.driver="hero";continue}c.driver="";c.goal=undefined;c.left=g.time;c.home={x:c.x,y:c.y,z:c.z,yaw:c.yaw}}this.chasers=[];this.pack.wrecks=[];this.pack.lives=2;
  }
  // Long enough on foot, and no nearer to any wheels? Moxie always has some, once you have taken a first step, but never at the door of a hut.
  mount(dt:number){
    if(!this.index&&!this.game.stirred)return;const g=this.game,h=g.hero,to=this.goal,swim=h.state==="swim";if(h.state==="ride"){this.walk=this.slow=this.brought=0;this.best=1e9;return}
    const d=to?Math.hypot(to.x-h.x,to.z-h.z):1e9;if(d<this.best-1.5){this.best=d;this.slow=0}else this.slow+=dt;
    this.walk=swim?Math.min(1.2,this.walk+dt):h.ground&&h.y<60&&h.state==="foot"?this.walk+dt:this.walk;if(g.haul||swim||this.walk<1.8||h.state!=="foot"||!h.ground||g.plan.works.some(w=>near(w,h,10)))return;
    const free=(c:Vehicle)=>!c.driver&&!c.sunk&&!c.price&&specs[c.model].kind!=="boat"&&specs[c.model].kind!=="plane"&&Math.abs(c.y-h.y)<6;
    // A stroller gets his ride later and beside him, and nobody comes for a while after he gets off by choice.
    const roam=!!g.parted||this.index%5>0&&g.pace>2.5,close=g.cars.some(c=>free(c)&&g.gap(c,h)<14);if(g.time<Math.max(this.brought-(roam||close?0:12),g.quit+20)||roam&&this.slow>1.2&&this.walk<10)return;
    if(close?this.walk<4.2||this.slow<1.2:this.walk<4.2&&d<40&&this.slow<.6)return;
    const yaw=this.index?to?angle(h,to):h.yaw:angle(ahead(chaseLine,abreast(chaseLine,h,true).s,true),ahead(chaseLine,abreast(chaseLine,h,true).s+12,true)),away=(c:Vehicle)=>free(c)&&c.y<60&&g.flow.hidden(c.x,c.z,150,14);
    const c=[this.go("first"),...g.cars.filter(o=>!o.keep&&specs[o.model].top>45&&specs[o.model].top<80&&!near(o,h,60)).sort((a,b)=>specs[b.model].top-specs[a.model].top)].find(away),m=this.who("moxie");if(!c)return;
    this.walk=-1;this.brought=g.time+20;const her=m.state!=="drive"&&g.flow.hidden(m.x,m.z,90,14);
    if(!g.bring(c,yaw,her?m:undefined,her?g.crowd.word(rides):undefined,roam)){g.ready(h,yaw,c.id,1,g.view+Math.PI);g.emit("honk",c,1,c.model)}
  }
  // Slip off the hill road and you are back on it, a little before where you left.
  climb(){
    const g=this.game,h=g.hero,hill=g.plan.tracks.find(t=>t.way.id==="spiral")!,n=nearestAlong(hill,h),on=n.d<7&&Math.abs(h.y-along(hill,n.s).y)<1.5;
    if(on&&h.ground&&h.state==="ride"){this.perch=n.s;return}
    const c=g.riding??g.vehicle(g.lost);if(!this.perch||!c||on||h.y>along(hill,this.perch).y-5)return;
    const p=along(hill,Math.max(3,this.perch-6));g.haul=undefined;g.put(c,p.x,p.z,p.yaw,p.y);if(!g.hero.ride)g.enter(c);
    c.vx=Math.sin(p.yaw)*12;c.vz=Math.cos(p.yaw)*12;Object.assign(h,{x:c.x,y:c.y,z:c.z,yaw:c.yaw,ground:true});c.driver="hero";this.perch=Math.max(3,this.perch-6);g.emit("rescue",c);
  }
  // Where the trail of this job runs, so that nobody is put down on it.
  way():number[][]{
    const g=this.game,h=g.hero,to=this.goal;if(this.done||!this.mission)return [];if(!this.index&&this.step<2)return [...chaseLine,chaseLine[0]];if(this.index===5&&this.step)return lap(g.plan);
    if(!to||h.ride)return this.path;if(g.time>=this.drawn){this.drawn=g.time+2;this.trod=[h,...route(g.plan,h,to,g.cars)].map(p=>[p.x,p.z])}return this.trod;
  }
  // Take a hand off the wheel and it keeps to the road you were shown.
  lane(){
    const g=this.game,h=g.hero,c=g.riding,to=this.pin??this.goal,kind=c&&specs[c.model].kind;if(!to||!c||kind==="boat"||kind==="plane"){this.path=[];return undefined}
    if(!this.path.length||g.tick%20===0){
      // On wheels the way up is the road, all the way to the top, and never the short cut across the grass.
      const hill=g.plan.tracks.find(t=>t.way.id==="spiral")!,n=nearestAlong(hill,h),up=(to as Partial<Vehicle>).y!>50&&n.d<12&&n.s<hill.length-3&&Math.abs(h.y-along(hill,n.s).y)<3,road=[];
      if(up)for(let s=n.s;s<hill.length;s+=8)road.push(along(hill,s));this.path=[h,...up?[...road,along(hill,hill.length),to]:route(g.plan,h,to,g.cars)].map(p=>[p.x,p.z]);
    }
    const me=abreast(this.path,h),rest=this.path.length>2?this.path.slice(1):this.path,on=abreast(rest,h),d=Math.max(me.d,on.d);return d<25?{...ahead(this.path,me.s+8+speed(c)*.3),d,v:limit(rest,on.s,speed(c))*1.1}:undefined;
  }
  // Too far to walk is a reason to find wheels first.
  lift(to:Point){const h=this.game.hero;return h.state==="ride"||near(h,to,40)?to:this.wheels()??to}
  // Something with wheels, close by, that nobody will miss. It stays the same one until it drives off.
  wheels(){
    const h=this.game.hero;let best=this.game.haul?.c,d=1e9;if(best){this.pick=best.id;return best}
    for(const c of this.game.cars){const k=specs[c.model].kind;if(k==="boat"||k==="plane"||c.price||c.sunk||c.wet||c.driver&&c.driver!=="npc")continue;const q=Math.hypot(c.x-h.x,c.z-h.z)*(c.id==="first"?.6:1)+(Math.abs(c.y-h.y)>6?200:0)+(c.driver?16+speed(c)*6:0)-(c.id===this.pick?22:0);if(q<d){d=q;best=c}}
    this.pick=best?.id??"";return best;
  }
  // Whatever the job cannot do without comes to you, on the nearest open water or the nearest road, and only when you are far from it.
  fetch(id:string,to:Point,dt:number,far=70){
    const g=this.game,c=this.go(id),h=g.hero;if(h.state==="ride"||h.state==="chute"||near(h,c,far)&&!c.sunk&&(c.y<h.y+4||speed(c)>2)){this.away=0;return}
    this.away+=dt;if(this.away<1.2||g.time<this.sent)return;this.away=0;this.sent=g.time+12;
    const road=g.world.road(h.x,h.z),yaw=(p:Point)=>angle(p,to);let at:{x:number;z:number;yaw:number;y:number}|undefined;
    for(let r=9;r<64&&!at;r+=5)for(let i=0;i<14&&!at;i++){const a=g.view+(i%2?-1:1)*Math.ceil(i/2)*.45,x=h.x+Math.sin(a)*r,z=h.z+Math.cos(a)*r;if([[0,0],[7,0],[-7,0],[0,7],[0,-7]].every(([p,q])=>shore(x+p,z+q)<-3&&!g.world.hit(x+p,z+q,3,0,3)))at={x,z,y:0,yaw:yaw({x,z})}}
    if(specs[c.model].kind!=="boat"&&road&&(!at||near(road,h,d0(at,h))))at={x:road.x,z:road.z,y:g.world.floor(road.x,road.z,road.y+1),yaw:road.yaw+(Math.cos(road.yaw-yaw(road))<0?Math.PI:0)};
    if(at){g.put(c,at.x,at.z,at.yaw,at.y);g.emit("rescue",c)}
  }
  // Any boat will do, and there is always one.
  float(){
    const g=this.game,h=g.hero;let best=this.go("boat"),d=1e9;for(const c of g.cars){if(specs[c.model].kind!=="boat"||c.driver||c.sunk||c.price)continue;const q=d0(c,h);if(q<d){d=q;best=c}}
    return best;
  }
  // Close enough to touch his yacht and you are over the rail.
  aboard(){
    const g=this.game,h=g.hero,c=g.riding,y=g.plan.spots.deck,off=h.x-y.x;
    // Thrown overboard? Touch the hull anywhere, one heave and you are back in it.
    const side=Math.max(0,Math.abs(off)-5.4),bow=Math.max(0,h.z-221),swim=h.state==="swim";this.hold=!c&&swim&&side<2.8&&bow<4&&h.z>178&&Math.hypot(h.vx,h.vz)<2.5?this.hold+1:0;
    if(!c&&(swim||h.state==="foot")&&side+bow>0&&side<2.8&&bow<4&&h.z>178){if(swim?this.hold>20:h.ground&&h.y<1.6&&side>0){h.state="foot";h.vy=swim?17:13;h.vx=h.vz=0;h.ground=false;this.hold=0;g.emit("jump",h)}else if(!h.ground&&h.y>2.9){if(side)h.vx=-Math.sign(off)*6;if(bow)h.vz=-6}}
    if(!c||specs[c.model].kind!=="boat")return;
    const dx=Math.max(0,Math.abs(c.x-y.x)-6),dz=Math.max(0,166-c.z,c.z-224),reach=specs[c.model].r+2.6;if(Math.hypot(dx,dz)>reach||speed(c)>16&&!c.touch)return;
    // The deck ramp runs along the port side, so he lands clear of it.
    c.vx*=.2;c.vz*=.2;g.leave(true);const stern=c.z<175;Object.assign(h,{state:"foot",stun:0,x:clamp(h.x,y.x-(stern?4:2.6),y.x+4),z:stern?clamp(c.z,167.5,172):clamp(c.z,181,196),y:stern?.8:2.8,yaw:0,vx:0,vz:3,vy:5});g.emit("jump",h);
  }
  // A new visit starts where the last job left off, beside whatever it needs.
  resume(){
    const at=[undefined,[-100,-128,-1.57],[-262,384,3.14],[112,384,0],[352,186,-1.57],[37,158,0],[196,-250,-1.57]][this.index] as number[]|undefined;if(!at)return;
    const h=this.game.hero;h.x=at[0];h.z=at[1];h.yaw=at[2];h.y=this.game.world.floor(at[0],at[1],7);
    if(this.index===5)this.await();
    if([1,2,5].includes(this.index)){const c=this.go(this.index===1?"first":"gold"),q=this.game.world.road(h.x,h.z)!;Object.assign(c,{x:q.x,z:q.z,y:this.game.world.floor(q.x,q.z,q.y+1),yaw:h.yaw,price:0})}
  }
}
const arrive=(id:string,r:number,car?:string,text:[string,string,number][]=[]):Step=>({
  goal:s=>{const h=s.game.hero;return car&&h.ride!==car&&!s.go(car).driver?s.go(car):s.game.plan.spots[id]},
  begin:s=>text.forEach(([who,line,t])=>s.say(who,line,t)),
  tick:(s,g)=>{const h=g.hero;s.hunt(.92);return near(h,g.plan.spots[id],r)&&(!car||h.ride===car)},
});
const board=(id:string):Step=>({goal:s=>s.go(id),tick:(_,g)=>g.hero.ride===id});
// Somebody talks, and the way to the next job is already lit.
const beat=(seconds:number,text:[string,string,number][]):Step=>({goal:s=>missions[s.index+1].steps[0].goal?.(s),begin:s=>text.forEach(([w,l,t])=>s.say(w,l,t)),tick:s=>s.time>seconds});

export const missions:Mission[]=[
  // Chase: Skeet snatches the parcel on the beach.
  {id:"snatch",hour:17.6,pay:250,steps:[
    {goal:s=>s.flag?s.wheels():undefined,begin:(s,g)=>{
      const k=s.who("skeet"),c=g.car("skeet","moto",98.5,-370,-.1,"#24304a");c.driver="skeet";c.keep=true;c.vz=26;c.goal={x:95,z:-346,v:24};g.hero.safe=3;g.lost=g.easy="first";k.x=c.x;k.z=c.z;s.say("moxie","Zip! The parcel's here!",.05);
    },tick:(s,g)=>{
      const c=s.go("skeet"),h=g.hero;
      // Nobody else drives across his first seconds.
      if(s.time<.05)for(const o of g.cars)if(o.driver==="npc"&&o.track?.way.id==="sand"&&Math.abs(o.z+305)<48)g.place(o,g.plan.tracks[0],40+g.rng()*200,1);
      // Straight past his shoulder, close enough to pick a pocket.
      if(!s.flag){const x=h.x+h.vx*.3,z=h.z+h.vz*.3,a=Math.atan2(x-c.x,z-c.z);if(s.time<.7||(x-c.x)*c.vx+(z-c.z)*c.vz>0)c.goal={x:x+Math.cos(a)*1.4+Math.sin(a)*7,z:z-Math.sin(a)*1.4+Math.cos(a)*7,v:24};if(near(c,h,2.3)||s.time>2.6){s.flag=1;s.count=s.time;g.emit("hit",{x:h.x,y:h.y+1.2,z:h.z},.35,"snatch");s.say("skeet","Mine now, Zip!");s.say("moxie","Take my bike! GO!",.9);c.goal={x:102.5,z:-334,v:20}}}
      else{if(c.z>-340)c.goal={x:109,z:-314,v:21};return s.time>s.count+.9}
    }},
    // Three good knocks and he is off. Each one costs him cash and buys him a burst.
    {goal:s=>s.game.hero.state==="ride"?s.go("skeet"):s.wheels(),begin:s=>{s.count=0;s.mark=-3;s.far=s.go("skeet").s=-1},tick:(s,g,dt)=>{
      const c=s.go("skeet"),h=g.hero,k=s.who("skeet"),d=Math.hypot(c.x-h.x,c.z-h.z),riding=h.state==="ride",me=abreast(chaseLine,h,true,s.far),him=abreast(chaseLine,c,true,c.s),since=s.time-s.mark;s.far=me.s;c.s=him.s;
      let gap=him.s-me.s;gap-=Math.round(gap/me.total)*me.total;if(me.d>30)gap=d;
      const v=Math.hypot(h.vx,h.vz),want=Math.max(3,24+s.count*7-Math.max(0,since)*2.7);s.flag+=riding?dt:0;
      if(riding&&me.d<25&&!s.pin)g.lead={...ahead(chaseLine,me.s+12+v*.4,true),d:me.d,v:limit(chaseLine,me.s,v,true)};
      c.goal={...ahead(chaseLine,him.s+9+speed(c)*.42,true),v:Math.min(limit(chaseLine,him.s,speed(c),true),riding?gap<-8?clamp(v+16,30,80):clamp(d>75?9:v+(want-gap)*.8,since<2&&s.count?30:13,since<2&&s.count?74:62-s.count*2):d>34?2:11)};
      // Lose sight of him and he comes to find you.
      s.lost=riding&&d>(s.lost>4?18:45)?s.lost+dt:0;if(s.lost>4&&s.flag>6)g.pursue(c,1,clamp(v+12,20,48));
      else if(riding&&since>8.5&&d<18&&s.flag>3)c.goal={x:h.x+h.vx*.3+Math.sin(h.yaw)*6,z:h.z+h.vz*.3+Math.cos(h.yaw)*6,v:(c.x-h.x)*Math.sin(h.yaw)+(c.z-h.z)*Math.cos(h.yaw)>3?Math.max(7,v*.7):v+8};
      if(me.d<140&&(d>170||(c.wet||c.sunk||gap<-60||him.d>16&&speed(c)<3)&&g.flow.hidden(c.x,c.z,60,14))){let at=me.s+46+v;while(at<me.s+190&&!g.flow.hidden(ahead(chaseLine,at,true).x,ahead(chaseLine,at,true).z,90,14))at+=12;const p=ahead(chaseLine,at,true),yaw=angle(p,ahead(chaseLine,at+4,true)),go=Math.min(34,v);g.put(c,p.x,p.z,yaw,g.world.floor(p.x,p.z,3)).driver="skeet";c.s=at%me.total;c.vx=Math.sin(yaw)*go;c.vz=Math.cos(yaw)*go;s.say("skeet",g.crowd.word(["Lost? I'm over here!","Wrong way, Zip! Again!","Yoo-hoo! Parcel's over here!"]),.4)}
      if(s.flag>4&&since>3.4&&!s.lines.length&&g.time>k.hush&&d<40)s.say("skeet",g.crowd.word(["Too slow, Zip!","Nice bike. Shame.","Duke pays better!","You brake like Nana!","Eat my sand!","Is that second gear?","I deliver faster than you!","Wave to the lifeguard, Zip!"]));
      const knock=riding?d<3.1||g.gap(c,h)<1.2:d<2.6&&h.swing>.15;
      if(since<2.4&&s.count||!(knock&&s.flag>1||knock&&!riding||c.crash>.8&&d<16&&s.flag>3))return false;
      s.count++;s.mark=s.time;g.spill(c,60+s.count*20,c.vx*.05,c.vz*.05);g.emit("hit",{x:c.x,y:c.y+1,z:c.z},.8,"tag");
      if(s.count<3){c.turbo=1.6;c.crash=0;s.lines=[];s.say("skeet",["Hey! My paint!","Quit it, mailbag!"][s.count-1]);return false}
      c.driver="";c.goal=undefined;c.left=g.time;Object.assign(k,{x:c.x,z:c.z,y:c.y+1,vx:c.vx*.6,vz:c.vz*.6,vy:6});g.fell(k,1.6);g.emit("crash",c,.7,"moto");g.emit("coin",c);return true;
    }},
    beat(3.6,[["skeet","Okay! It's the pier's deed!",.5],["skeet","Duke flattens it at sunrise!",2.5]]),
  ]},
  // Theft: take the gold car off the top of Sugar Hill.
  {id:"gold",hour:18.3,pay:500,steps:[
    {goal:s=>s.lift(s.go("gold")),begin:s=>{s.say("skeet","He's up on Sugar Hill!",.6)},tick:(s,g)=>{
      if(!s.flag&&near(g.hero,s.who("duke"),46)){s.flag=1;s.say("duke","That pier? Parking. By sunrise.")}
      // The hill keeps throwing you off? Then the car comes down to you.
      if(!s.count&&s.time>75&&g.hero.y<9&&!near(g.hero,{x:-130,z:-130},55)&&g.flow.unseen(-130,-130,0)){const r=g.world.road(-130,-130)!;s.count=1;g.put(s.go("gold"),r.x,r.z,r.yaw,g.world.floor(r.x,r.z,6));s.say("nana","Valet's bringing it down! Go!")}
      s.climb();return g.hero.ride==="gold";
    }},
    {...arrive("garage",9,"gold"),begin:(s,g)=>{
      s.say("duke","MY CAR! Get that courier!");const r=g.plan.tracks.find(t=>t.way.id==="loop")!,c=nearestAlong(r,{x:-404,z:20});
      for(const [i,off] of [-26,30,62].entries()){const p=along(r,c.s+off);s.tail(p.x+(i-1)*3,p.z,p.yaw,["sedan","coupe","sedan"][i])}
    }},
    beat(3,[["nana","Palomar's car? Oh, I'm grinning.",.2]]),
  ]},
  // Demolition: his face is on five billboards downtown.
  {id:"signs",hour:19.2,pay:1250,steps:[
    {goal:s=>{let best:Point|undefined,d=1e9;for(let i=0;i<5;i++){if(s.boards.has(i))continue;const p=s.game.plan.spots["board"+i],q=(p.x-s.game.hero.x)**2+(p.z-s.game.hero.z)**2;if(q<d){d=q;best=p}}return best&&s.lift(best)},
      begin:(s,g)=>{s.boards.clear();if(g.hero.state!=="ride")g.ready(g.hero,g.hero.yaw);s.say("nana","Now wreck his ugly billboards!",.1)},tick:(s,g)=>{
        const c=g.riding??g.hero,v=Math.hypot(c.vx,c.vz);
        for(let i=0;i<5;i++){const p=g.plan.spots["board"+i];if(s.boards.has(i)||!near(c,p,g.riding?6.6:g.hero.swing<.15?2.6:4.6)||v<4.5&&(g.riding||g.hero.swing<.15))continue;
          s.boards.add(i);const n=s.boards.size;g.emit("blast",{x:p.x,y:p.y+3,z:p.z},n===5?1:.7,"board"+i);s.say("zip",["One face down. Four left!","That was his good side!","Nose job. No charge!","One Duke left. Big one!","Return to sender!"][n-1],.25);if(n===5)g.emit("cheer",g.hero);
          if(s.boards.size===1){const q=g.world.road(c.x-Math.sin(g.hero.yaw)*55,c.z-Math.cos(g.hero.yaw)*55);if(q)for(const k of [-1,1])s.tail(q.x+k*3,q.z,q.yaw,k>0?"coupe":"sedan")}}
        s.hunt(.86);return s.boards.size===5;
      }},
  ]},
  // Boarding: the real deed is in the safe on the yacht.
  {id:"yacht",hour:20.1,pay:1000,steps:[
    {...arrive("ferro",9),tick:(s,g)=>{s.hunt(.8);return near(g.hero,g.plan.spots.ferro,9)}},
    {goal:s=>s.game.hero.state==="ride"&&specs[s.game.riding!.model].kind==="boat"?s.game.plan.spots.yacht:s.float(),begin:(s,g)=>{
      s.release();s.say("ferro","Deed's aboard his yacht. Go!");if(!near(s.float(),g.hero,45))g.put(s.go("boat"),119,404,0,0);
      const y=g.plan.spots.deck;for(const [x,z,up] of [[-3,0,0],[3,4,0],[-3,9,0],[1,25,1],[-2,31,1]])s.goon(y.x+x,y.z+z,up?5.8:2.7);
    },tick:(s,g,dt)=>{
      const h=g.hero,y=g.plan.spots.deck,wet=specs[g.riding?.model??"hatch"].kind==="boat";if(h.state==="swim"&&!near(h,s.float(),45))s.fetch("boat",y,dt,45);
      if(!s.flag&&wet&&near(h,y,120)){s.flag=1;s.say("zip","Knock knock. Special delivery.")}
      s.aboard();return h.state!=="ride"&&h.y>.5&&near(h,y,h.y>1.8?44:20);
    }},
    // His men hold the main deck, then the one above it. The sea is a perfectly good way to win an argument.
    {goal:s=>s.crew.find(a=>a.hp>0&&a.y<4)??s.crew.find(a=>a.hp>0)??s.game.plan.spots.deck,begin:s=>{const a=s.crew[0];if(a)s.game.speak(a,"Hey! Private party!")},tick:(s,g)=>{
      const h=g.hero;for(const a of s.crew){if(a.hp>0&&a.state==="stroll"&&Math.hypot(a.x-h.x,a.z-h.z)<13&&h.y>1.8&&Math.abs(a.y-h.y)<1.6){a.state="fight";a.until=g.time+30}if(a.hp>0&&a.y<0){a.hp=0;g.fell(a,9);g.emit("splash",a,.7)}if(a.hp<=0&&a.state==="down")a.until=g.time+9}
      if(!s.flag&&s.crew.every(a=>a.hp<=0||a.y>4)){s.flag=1;const a=s.crew.find(o=>o.hp>0);if(a)g.speak(a,"Not the safe! Anything but!")}
      s.aboard();return s.crew.every(a=>a.hp<=0);
    }},
    // Six digits take a moment, and the rest of his men know exactly where you are. Punching it helps.
    {goal:s=>s.game.plan.spots.safe,tick:(s,g,dt)=>{
      const p=g.plan.spots.safe,h=g.hero,d=d0(h,p);s.aboard();
      for(const a of s.crew){if(a.hp>0&&a.y<4.5&&g.time>a.wait+1){a.hp=0;g.fell(a,9);if(a.y<0)g.emit("splash",a,.7)}if(a.hp<=0&&a.state==="down")a.until=g.time+9}
      if(d<2.6&&h.y>4.6&&!s.flag){s.flag=1;s.far=0;s.say("zip","His own birthday. Of course.")}
      if(!s.flag||d>9||h.y<4)return false;
      s.mark+=dt;if(d<2.6&&h.swing>.25&&g.time>s.far){s.far=g.time+.4;s.mark+=.6;g.emit("punch",{x:p.x,y:p.y+1.1,z:p.z},.8)}
      if(s.count<2&&s.mark>(s.count?2.4:.5)){const k=s.count++?-1:1;for(const z of k>0?[-4]:[-7,-1]){const a=s.goon(p.x+k*6.4,p.z+z,p.y-.6);Object.assign(a,{vx:-k*7,vy:9,state:"fight",until:g.time+30,wait:g.time+1.2})}g.speak(s.crew[s.crew.length-1],k>0?"Step away from the birthday!":"He's got my locker code too!")}
      if(s.mark<6.8)return false;s.open=true;g.emit("blast",{x:p.x,y:p.y+1,z:p.z},.4,"safe");return true;
    }},
    // The alarm goes, more of them come by sea, and the quickest way out has wings.
    {goal:s=>s.game.hero.ride==="wings"?s.game.plan.spots.roof:s.go("wings"),begin:(s,g)=>{
      const y=g.plan.spots.deck;s.say("zip","Got the deed! Time to fly!",.2);for(const k of [-1,1]){const c=s.tail(y.x+k*26,y.z-105,0,"jetski");c.y=0;c.vz=30}
      const c=s.go("wings");if(c.driver||c.sunk||!near(c,y,60))g.put(c,330,173,-Math.PI/2,0);
    },tick:(s,g,dt)=>{
      const c=s.go("wings"),h=g.hero,p=g.plan.spots.safe;s.hunt(.86);s.fetch("wings",g.plan.spots.roof,dt);g.rise=60;
      if(h.ride!==c.id||c.y<16)return false;g.emit("blast",{x:p.x,y:p.y+2,z:p.z},1,"yacht");s.say("zip","Oops. Was that the engine?",.7);return true;
    }},
  ]},
  // Skydive: tell the whole city from the top of Crown Tower.
  {id:"tower",hour:21.3,pay:1500,steps:[
    board("wings"),
    // The plane climbs by itself, tells you when to jump, and somebody is already up there.
    {goal:s=>{const h=s.game.hero,p=s.game.plan.spots.roof;return h.ride==="wings"||h.y>p.y-9?h.ride?p:s.crew.find(a=>a.hp>0)??p:s.go("wings")},begin:(s,g)=>{
      const p=g.plan.spots.roof;for(const [x,z] of [[-5,-4],[-4,5],[6,1]])s.goon(p.x+x,p.z+z,p.y);
    },tick:(s,g,dt)=>{
      const p=g.plan.spots.roof,h=g.hero,flying=h.ride==="wings",d=d0(h,p),v=Math.hypot(h.vx,h.vz),to=flying&&(h.vx*(p.x-h.x)+h.vz*(p.z-h.z))/(v*d||1)>.6;
      // Down off the roof, or out of the plane? Straight back in it, high over the sea and facing the tower.
      if(h.state==="ride")s.high=false;else if(h.y>p.y-4&&d<150)s.high=true;
      if(h.state!=="ride"&&h.y<p.y-7&&(s.high||g.lost==="wings")){const c=s.go("wings");g.haul=undefined;g.put(c,p.x+140,p.z,-Math.PI/2,p.y+18);g.enter(c);Object.assign(c,{vx:-46,vz:0,vy:0,ground:false});Object.assign(h,{x:c.x,y:c.y,z:c.z,yaw:c.yaw,ground:false});s.over=false;s.loops=1;g.emit("rescue",c);g.speak(g.zip,g.crowd.word(["Nobody saw that.","Take two!","I meant to do that."]),2);return false}
      g.rise=p.y+26;s.fetch("wings",p,dt);const now=flying&&h.y>p.y+9&&d<120&&to;g.eject=now||g.eject&&flying&&h.y>p.y&&d<150;
      if(now&&g.time>s.mark){s.mark=g.time+9;g.speak(g.zip,g.crowd.word(["That's my roof! Jump!","Roof! Now! Jump!","It's only forty floors. Jump!"]),2.4)}
      // Went past it once already? Then he goes by himself.
      if(d>170)s.over=false;else if(now&&!s.over){s.over=true;s.loops++}if(g.eject)s.circling+=dt;
      if(g.eject&&flying&&to&&d<65&&(s.loops>1||s.circling>6)){g.speak(g.zip,"Out of my way, clouds!",2);g.leave()}
      // The canopy drifts towards the roof for anyone who left it a little late.
      if(h.state==="chute"&&h.y>p.y-6&&d>7&&d<130){const k=Math.min(1,dt*6),q=clamp(d*.9,8,36);h.vx+=((p.x-h.x)/d*q-h.vx)*k;h.vz+=((p.z-h.z)/d*q-h.vz)*k;if(d>12)h.vy=Math.max(h.vy,-Math.max(0,h.y-p.y-3)*q/d)}
      const up=h.state!=="ride"&&h.y>p.y-1&&d<27;
      if(up&&h.ground&&!s.flag){s.flag=1;const a=s.crew.find(o=>o.hp>0);if(a)g.speak(a,"Roof's closed, mailbag!")}
      for(const a of s.crew){if(a.hp>0&&a.state==="stroll"&&up&&h.ground){a.state="fight";a.until=g.time+30}if(a.hp>0&&a.y<p.y-3){a.hp=0;g.fell(a,9)}if(a.hp<=0&&a.state==="down")a.until=g.time+9}
      // The lift is out. Two more took the stairs and come over the parapet furious.
      if(s.flag&&!s.count&&s.crew.every(a=>a.hp<=0)){
        s.count=1;for(const k of [-1,0,1]){const x=p.x+(h.x>p.x?-19:19),z=p.z+k*5,a=s.goon(x,z,p.y-1.6);a.vy=10;a.vx=(p.x-x)/19*8;a.state="fight";a.until=g.time+40;a.wait=g.time+1.6;if(k>0)g.speak(a,"Forty floors! On FOOT!")}
        return false;
      }
      // The one the others are scared of. Step aside and the floor does the work.
      const tiny=s.crew.find(a=>a.name==="Tiny");if(tiny)s.brute(tiny,p);
      else if(s.count&&up&&h.ground&&s.crew.every(a=>a.hp<=0)){const k=h.x>p.x?-1:1,a=s.goon(p.x+k*19,p.z,p.y-1.6);Object.assign(a,{id:"tiny",name:"Tiny",size:1.35,hp:6,vx:-k*8,vy:11,state:"fight",until:g.time+90,wait:g.time+1.6});s.far=0;s.mark=g.time+1.6;g.speak(a,"I'm Tiny. Nobody laugh.",2.4)}
      return !!tiny&&tiny.hp<=0&&up;
    }},
    {goal:s=>s.game.plan.spots.roof,begin:(s,g)=>{s.lit=true;g.emit("blast",g.plan.spots.roof,1,"sign");g.emit("cheer",g.hero);s.await();s.say("zip","Rise and shine, Port 510!",.3)},tick:s=>s.time>2},
  ]},
  // Race: first one to the end of the pier keeps it.
  {id:"race",hour:29.6,pay:5000,steps:[
    {goal:s=>s.who("duke"),tick:(s,g)=>near(g.hero,s.who("duke"),11)&&g.hero.y<8},
    // Once round the whole city, then out along the pier. Duke leads, Duke cheats, Duke gets caught.
    {goal:s=>s.game.hero.state==="ride"?ahead(lap(s.game.plan),s.far+150):s.game.vehicle("gold")&&near(s.go("gold"),s.game.hero,60)?s.go("gold"):s.wheels(),begin:(s,g)=>{
      s.grid(g.hero.ride==="gold");s.tries=0;s.say("duke","Once round town, mailbag!");s.gather();s.fete.wait();
    },tick:(s,g,dt)=>{
      const line=lap(g.plan),c=s.go("duke"),h=g.hero,riding=h.state==="ride",me=abreast(line,h),him=abreast(line,c),total=me.total,v=Math.hypot(h.vx,h.vz);
      if(!s.flag){
        const p=s.far?s.line(s.far+24,3):{x:31.5,z:183,yaw:0};Object.assign(c,{...p,vx:0,vz:0,spin:0,daze:0,goal:{x:p.x+Math.sin(p.yaw)*6,z:p.z+Math.cos(p.yaw)*6,v:0}});s.mark=riding?s.mark+dt:0;if(!riding&&s.time>8&&!s.lines.length&&g.time>s.who("duke").hush+6)s.say("duke",g.crowd.word(["Take my gold one. Pity.","The gold one, mailbag. Drive.","I haven't got all sunrise!"]));
        if(s.mark>.9&&v>2&&g.eager){s.flag=1;s.mark=0;s.say("duke","Eat my exhaust!");g.emit("start",h,1,"race")}return false;
      }
      // He has the pier. You get a moment to take that in.
      if(s.lost){s.lost+=dt;c.goal={x:c.x+9,z:c.z,v:0};for(const o of [c,g.riding])if(o){const k=Math.exp(-5*dt);o.vx*=k;o.vz*=k}return s.lost>1.7?"fail":false}
      // Any way round counts as long as it touches the far side of town.
      const gate=total*.46;if(me.d<26&&me.s>s.far&&(me.s<s.far+200||s.far>=gate||me.s<gate+60))s.far=me.s;
      if(riding&&me.d<25&&!s.pin)g.lead={...ahead(line,me.s+10+v*.4),d:me.d,v:limit(line,me.s,v)*1.1};
      const run=s.far/total,lead=him.s-s.far,last=run>.84,want=wave(run)-(last?s.tries*5:0);
      if(s.count<1&&run>.44){s.count=1;c.turbo=2;s.say("duke","Rules are for couriers!");for(const k of [0,1]){const p=ahead(line,s.far-46-k*9);s.tail(p.x+(k?3:-3),p.z,h.yaw,k?"coupe":"sedan")}}
      if(want>lead+9&&v>40)c.turbo=Math.max(c.turbo,.3);
      // Sit in his slipstream and it slings you past.
      const dx=c.x-h.x,dz=c.z-h.z,fx=Math.sin(h.yaw),fz=Math.cos(h.yaw),f=dx*fx+dz*fz;s.draft=riding&&v>22&&f>4&&f<34&&Math.abs(dx*fz-dz*fx)<2.8?s.draft+dt:Math.max(0,s.draft-dt*2);
      if(s.draft>1.1){s.draft=0;const m=g.riding!;m.turbo=Math.max(m.turbo,.8);g.emit("boost",m,.6,m.model)}
      // The boot he crammed with cash was never going to stay shut.
      if(run>.48&&run<.6&&lead>8){if(!s.flap){s.flap=g.time;s.say("duke","My boot! My money!")}if(g.time>s.flap){s.flap=g.time+.28;g.spill(c,15,-Math.sin(c.yaw),-Math.cos(c.yaw))}}
      const jab=jabs[s.jabs];if(jab&&run>jab[0]){s.jabs++;s.say("duke",jab[1])}
      for(const a of s.fans)if(Math.abs(a.x-h.x)<17&&Math.abs(a.z-h.z)<17)g.crowd.react(a,"cheer",false);
      if(s.count===1&&run>.8){s.count=2;s.say("duke","That pier is mine!")}
      if(s.chasers.length){s.hunt(.8,false);if(run>.74)s.release()}
      if(last&&lead>45&&!s.lines.length&&g.time>s.who("duke").hush+3)s.say("duke",g.crowd.word(["Take your time, mailbag!","I could nap here!","Did you stop for petrol?","I can see tomorrow from here!"]));
      if(me.d>70){s.mark+=dt;if(s.mark>3&&!s.lines.length){s.mark=-9;s.say("duke",g.crowd.word(["Wrong way, mailbag!","The pier's behind you, genius!","Lost? Adorable."]))}}else s.mark=Math.min(0,s.mark+dt);
      // Nobody wins by waiting. He eases off for a slow driver but he never stops.
      const w=speed(c),far=ahead(line,him.s+9+w*.42),a0=angle(ahead(line,him.s+4),ahead(line,him.s+14)),a1=angle(ahead(line,him.s+24+w*.3),ahead(line,him.s+34+w*.3)),bend=Math.abs(wrap(a1-a0));
      const pace=clamp((riding?v:0)+(want-lead)*.75,lead>32&&last?Math.max(1.5,8-s.tries*4):last?24:run<.02?38:14,104/(1+bend*1.1));c.goal={...far,v:pace};
      // He paid for driving lessons. All of them.
      c.daze=Math.min(c.daze,.3);if(c.ground&&!c.daze&&him.d<16&&!c.sunk){const to=angle(c,far),k=Math.min(1,dt*2.4),turn=wrap(to-c.yaw);c.yaw+=turn*Math.min(1,dt*5);if(Math.abs(turn)<1){c.vx+=(Math.sin(c.yaw)*pace-c.vx)*k;c.vz+=(Math.cos(c.yaw)*pace-c.vz)*k}}
      // On the pier he goes back on top of it, even while you are in the water below.
      if(lead<-45&&(c.x-h.x)*Math.sin(g.view)+(c.z-h.z)*Math.cos(g.view)<0){const p=ahead(line,s.far-28),q=ahead(line,s.far-20),yaw=angle(p,q);Object.assign(c,{x:p.x,z:p.z,y:g.world.floor(p.x,p.z,p.x>90&&Math.abs(p.z+250)<6?6:h.y+1),yaw,vx:Math.sin(yaw)*v,vz:Math.cos(yaw)*v,vy:0,spin:0,sunk:0,daze:0})}
      if(near(h,g.plan.spots.pierEnd,19)&&h.y>4&&run>.9)return true;
      if(him.s>total-8){s.lost=dt;s.tries++;s.lines=[];s.release();g.speak(s.who("duke"),g.crowd.word(["Too slow! Parking it is!","Second place. Out of two!","Slow AND scruffy. Impressive."]),1.6);g.emit("fail",h,1,"race")}
      return false;
    },fail:(s,g)=>{
      // Straight back into the gold car. Duke waits until you move, and each time he is a little kinder.
      const o=g.riding,gold=s.go("gold");if(o&&o!==gold){o.driver="";o.left=g.time}
      const total=abreast(lap(g.plan),gold).total;s.release();s.count=s.far>total*.5?1:0;s.grid(false,s.far>total*.76?total*.76:s.far>total*.5?total*.5:0);g.enter(gold);Object.assign(g.hero,{x:gold.x,y:gold.y,z:gold.z,yaw:gold.yaw,ground:true});s.say("duke","Again? I love winning!",.3);
    }},
    // You stop with room to spare. Duke does not.
    {begin:(s,g)=>{
      const c=s.go("duke"),h=g.hero,z=h.z>-250?-255.5:-244.5;s.mark=Math.hypot(h.vx,h.vz);
      Object.assign(c,{x:Math.min(c.x>205?c.x:232,h.x-9),z,y:5.4,yaw:Math.PI/2,vx:46,vz:0,vy:0,spin:0,sunk:0,daze:0,driver:"duke",goal:{x:340,z,v:46},left:g.time});s.held=true;g.emit("cheer",h);
    },tick:(s,g,dt)=>{
      const c=s.go("duke"),d=s.who("duke"),m=g.riding;s.fete.step(dt);
      if(m){const v=speed(m),cap=Math.max(0,s.mark-Math.max(30,s.mark**2/34)*s.time);if(v>cap){m.vx*=cap/v;m.vz*=cap/v}m.stuck=0}
      if(!s.flag){if(c.x<284){c.vx=46;c.vz=0}
        if(c.x>=284||s.time>2){s.flag=1;c.driver="";c.goal=undefined;Object.assign(d,{x:c.x,z:c.z,y:c.y+3,vx:15,vz:0,vy:13});g.fell(d,7);g.emit("blast",{x:c.x,y:6,z:c.z},1,"duke");d.lift=.9;g.speak(d,"THIS WAS ITALIAN LEATHER!",2.6);s.fete.rush()}}
      return s.time>5.4;
    }},
  ]},
];
