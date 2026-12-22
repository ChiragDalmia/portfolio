import { along,nearestAlong } from "./land.ts";
import type { Actor,Game,Vehicle } from "./game.ts";
import type { Plan } from "./plan.ts";
import { specs,speed } from "./ride.ts";
import { angle,clamp,mix,wrap,type Point } from "./spatial.ts";

// Zip delivers parcels. Duke Palomar has stolen the deed to Pelican Pier and
// flattens it at sunrise. Six jobs, one night, each a different verb.
type Result=boolean|"fail"|void;
export type Step={goal?:(s:Story)=>Point|undefined;begin?:(s:Story,g:Game)=>void;tick:(s:Story,g:Game,dt:number)=>Result;fail?:(s:Story,g:Game)=>void};
export type Mission={id:string;steps:Step[];hour:number;pay:number};
const near=(a:Point,b:Point,r:number)=>(a.x-b.x)**2+(a.z-b.z)**2<r*r,d0=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const lead:Record<string,[string,string]>={moxie:["Moxie","surfer"],skeet:["Skeet","goon"],duke:["Duke","suit"],nana:["Nana Bolt","retiree"],ferro:["Cap Ferro","tourist"]};
export const chaseLine:[number,number][]=[[105.5,-321],[115.5,-299],[119,-268],[119,-236],[112,-208],[111,-165],[107,-140],[107,-60],[111,-32],[106,0],[94,34],[42,44],[28,66],[28,215],[28,328],[12,350],[-74,350],[-90,332],[-90,235],[-90,136],[-76,120],[10,120],[28,102],[28,-120],[28,-288],[42,-314],[94,-330]];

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
// Where you are along a line of points, and the point some way further on.
export function abreast(line:number[][],p:Point,ring=false){
  let best=Infinity,at=0,s=0;const n=line.length-(ring?0:1);
  for(let i=0;i<n;i++){const a=line[i],b=line[(i+1)%line.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,k=clamp(((p.x-a[0])*dx+(p.z-a[1])*dz)/l/l),d=Math.hypot(a[0]+dx*k-p.x,a[1]+dz*k-p.z);if(d<best){best=d;at=s+l*k}s+=l}
  return {s:at,d:best,total:s};
}
export function ahead(line:number[][],s:number,ring=false):Point{
  const n=line.length-(ring?0:1);if(ring){const total=abreast(line,{x:0,z:0},true).total;s=(s%total+total)%total}
  for(let i=0;i<n;i++){const a=line[i],b=line[(i+1)%line.length],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;if(s<=l||i===n-1){const k=Math.min(1,s/l);return {x:a[0]+(b[0]-a[0])*k,z:a[1]+(b[1]-a[1])*k}}s-=l}
  return {x:line[0][0],z:line[0][1]};
}
export class Story {
  game:Game;index=0;step=0;time=0;flag=0;count=0;mark=0;far=0;draft=0;flap=0;jabs=0;tries=0;lost=0;mercy=0;bump=0;runs=new Map<string,Point&{t:number;out:boolean;rest:boolean}>();fans:Actor[]=[];walk=0;done=false;started=false;lines:[number,string,string][]=[];crew:Actor[]=[];chasers:Vehicle[]=[];boards=new Set<number>();open=false;party=0;lit=false;
  constructor(game:Game,index=0){
    this.game=game;this.index=clamp(index,0,missions.length);const {spots}=game.plan;
    const cast=(id:string,x:number,z:number,yaw:number,y?:number)=>{const [name,kind]=lead[id],a=game.person(id,name,kind,x,z,yaw,0,y);a.fixed=true;a.state="still";a.floor=undefined;game.actors.push(a);return a};
    cast("moxie",91.5,-344.5,2.6);cast("skeet",-300,480,0);cast("duke",spots.duke.x,spots.duke.z,spots.duke.yaw,spots.duke.y);
    cast("nana",spots.nana.x,spots.nana.z,spots.nana.yaw);cast("ferro",spots.ferro.x,spots.ferro.z,spots.ferro.yaw);
    if(!this.index)game.put(this.go("first"),96.3,-342.6,.4);
    if(this.index>=missions.length)this.finish();
  }
  get mission(){return missions[this.index] as Mission|undefined}
  get goal():Point|undefined{return this.started?this.mission?.steps[this.step]?.goal?.(this):undefined}
  // Duke waits at the foot of the tower.
  await(){const g=this.game,d=this.who("duke"),t=g.plan.spots.tower;Object.assign(d,{x:t.x-3,z:t.z-6,y:g.world.floor(t.x,t.z,3),home:{x:t.x,z:t.z}})}
  say(who:string,text:string,after=0){this.lines.push([this.time+after,who,text])}
  who(id:string){return this.game.actor(id)!}
  go(id:string){return this.game.vehicle(id)!}
  begin(){this.flag=this.count=this.mark=0;this.time=0;this.lines=[];this.started=true;this.mission?.steps[this.step]?.begin?.(this,this.game)}
  update(dt:number){
    if(this.party)this.party+=dt;
    const m=this.mission;if(!m||this.done)return;
    if(!this.started)this.begin();
    const h=this.game.hero,want=this.index||this.step>1?this.goal as Partial<Vehicle>|undefined:this.go("first");this.game.offer=want?.model&&!want.driver&&want.id!==h.ride?want.id!:"";this.game.lead=undefined;if([0,1,2,5].includes(this.index)&&(this.step||this.index%5))this.mount(dt);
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
  finish(){this.done=true;this.started=false;this.party=1;this.lit=true;const gold=this.game.vehicle("gold");if(gold)gold.price=0}
  // Goons on foot and on wheels belong to one job and leave with it.
  goon(x:number,z:number,y?:number){const g=this.game,a=g.person("goon"+this.crew.length+"."+this.index,"Goon","goon",x,z,0,2,y);a.floor=undefined;a.hp=2;g.actors.push(a);this.crew.push(a);return a}
  tail(x:number,z:number,yaw:number,model="sedan"){const g=this.game,c=g.car("tail"+this.chasers.length+"."+this.index,model,x,z,yaw,"#24304a");c.driver="goon";this.chasers.push(c);return c}
  // By road until they see you, then straight at you. On foot you had better jump. Every solid knock shakes cash loose,
  // and whoever you wreck stays wrecked.
  hunt(pace:number){
    const g=this.game,h=g.hero,on=h.state==="ride",v=Math.hypot(h.vx,h.vz);if(h.state==="tumble")this.mercy=g.time+2.6;
    this.chasers=this.chasers.filter((c,i)=>{
      if(c.id===h.ride)return false;
      if(c.harm>2.2||c.sunk){c.driver="";c.goal=c.way=undefined;c.left=g.time;c.vy+=6;g.spill(c,60,0,0);g.emit("crash",c,1,c.model);if(this.chasers.length===1)this.say("duke","You're fired! All of you!",this.time+.6);return false}
      const d=g.pursue(c,i,on?clamp(v+(d0(c,h)>45?16:d0(c,h)<9?0:7),14,specs[c.model].top*pace):d0(c,h)>30?22:13);
      // One run at a time: straight through where you stand, out the other side, round and again.
      if(!on&&d<34){const l=d||1,rest=g.time<this.mercy,last=this.runs.get(c.id);let run=last;
        if(!run||g.time>run.t||near(c,run,4)||rest!==run.rest){const out=!!last&&!last.out&&!rest||d<9,a=out?c.yaw:Math.atan2(h.x-c.x,h.z-c.z),far=out?20:l+13,p=g.world.road(c.x+Math.sin(a)*far,c.z+Math.cos(a)*far),q={x:c.x+Math.sin(a)*far,z:c.z+Math.cos(a)*far},to=out&&p&&near(p,q,16)?p:q;run={x:to.x+(rest?Math.cos(a)*9:0),z:to.z-(rest?Math.sin(a)*9:0),t:g.time+(out?1.8:2.4),out,rest}}
        if(!run.out&&!rest&&d>5){run.x=h.x+h.vx*d*.03+(h.x-c.x)/l*13;run.z=h.z+h.vz*d*.03+(h.z-c.z)/l*13}
        this.runs.set(c.id,run);c.goal={x:run.x,z:run.z,v:rest?8:run.out?12:15}}
      if(on&&d<7&&g.time>this.bump&&g.events.some(e=>e.kind==="crash"&&e.force>.12&&near(e,h,6))){this.bump=g.time+1.2;const cash=Math.min(g.cash,25);if(cash){g.cash-=cash;g.spill(h,cash,0,0)}}
      // Lose them completely and they turn up again further along, never in plain sight.
      if(d>130&&g.tick%30===i){const a=(on?h.yaw:g.view)+Math.PI+(i-1)*.5,t=g.world.road(h.x+Math.sin(a)*70,h.z+Math.cos(a)*70);
        if(t&&!near(t,h,38)&&near(t,h,115)&&g.flow.unseen(t.x,t.z,t.yaw)&&!g.cars.some(o=>o!==c&&near(o,t,9))){const yaw=t.yaw+(Math.cos(t.yaw-angle(t,h))<0?Math.PI:0);Object.assign(c,{x:t.x,z:t.z,y:g.world.floor(t.x,t.z,t.y+1),yaw,vx:Math.sin(yaw)*v*.8,vz:Math.cos(yaw)*v*.8,vy:0,spin:0,way:undefined})}}
      return true;
    });
  }
  // Two cars on the line below the tower, noses south.
  grid(seated=false){
    const g=this.game,c=g.vehicle("duke")??g.car("duke","comet",32,172,0,"#f7f3ea"),gold=this.go("gold");c.keep=true;g.put(c,31.5,183,0,1.2);c.driver="duke";
    if(!seated)g.put(gold,23.5,168,0,1.2);gold.price=0;this.far=this.draft=this.flap=this.jabs=this.lost=0;
  }
  // Word gets out. People line the road before the race comes by.
  gather(){
    const g=this.game,h=g.hero,line=lap(g.plan),total=abreast(line,h).total,free=g.actors.filter(a=>!a.fixed&&a.floor===undefined&&a.kind!=="goon"&&a.state==="stroll"&&Math.hypot(a.x-h.x,a.z-h.z)>100);
    [.14,.22,.33,.39,.45,.51,.57,.66,.72,.78,.86].forEach((at,i)=>{for(let k=0;k<5;k++){
      const a=free.pop();if(!a)return;const p=ahead(line,at*total+k*1.7),yaw=angle(p,ahead(line,at*total+k*1.7+3)),side=(i%2?1:-1)*(12.6+k%2*1.2),x=p.x+Math.cos(yaw)*side,z=p.z-Math.sin(yaw)*side,y=g.world.floor(x,z,g.world.land(x,z)+1);
      if(g.world.hit(x,z,.5,y,1.7))continue;Object.assign(a,{x,y,z,home:{x,z},axis:undefined,walk:0,vx:0,vy:0,vz:0,goal:undefined,state:"cheer",until:1e9});this.fans.push(a);
    }});
  }
  release(){
    const g=this.game;g.actors=g.actors.filter(a=>!this.crew.includes(a));this.crew=[];
    for(const c of this.chasers){if(g.hero.ride===c.id){c.driver="hero";continue}c.driver="";c.goal=undefined;c.left=g.time;c.home={x:c.x,y:c.y,z:c.z,yaw:c.yaw}}this.chasers=[];
  }
  // Long enough on foot and something turns up behind you.
  mount(dt:number){
    const g=this.game,h=g.hero;this.walk=h.state==="foot"&&h.ground&&h.y<60?this.walk+dt:Math.min(0,this.walk+dt);if(this.walk<1.8)return;this.walk=-9;
    if(!g.cars.some(c=>!c.driver&&!c.sunk&&!c.price&&specs[c.model].kind!=="boat"&&specs[c.model].kind!=="plane"&&g.gap(c,h)<14))g.ready(h,h.yaw,undefined,6,g.view+Math.PI);
  }
  // Too far to walk is a reason to find wheels first.
  lift(to:Point){const h=this.game.hero;return h.state==="ride"||near(h,to,40)?to:this.wheels()??to}
  // Something with wheels, close by, that nobody will miss.
  wheels(){
    const h=this.game.hero;let best:Vehicle|undefined,d=1e9;
    for(const c of this.game.cars){const k=specs[c.model].kind;if(k==="boat"||k==="plane"||c.price||c.driver&&c.driver!=="npc"||c.y>9)continue;const q=Math.hypot(c.x-h.x,c.z-h.z)*(c.id==="first"?.6:1)+speed(c)*6;if(q<d){d=q;best=c}}
    return best;
  }
  // Whatever the job needs turns up on the nearest road, pointing the right way.
  bring(id:string,way:string,turn=0,ahead=14){
    const g=this.game,c=this.go(id),h=g.hero,t=g.plan.tracks.find(o=>o.way.id===way)!,p=along(t,nearestAlong(t,h).s);p.yaw+=turn;
    Object.assign(c,{x:p.x+Math.sin(p.yaw)*ahead,z:p.z+Math.cos(p.yaw)*ahead,yaw:p.yaw,vx:0,vy:0,vz:0,spin:0,ground:true});c.y=g.world.floor(c.x,c.z,p.y+1);g.emit("rescue",c);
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
  tick:(s,g)=>{const h=g.hero;if(s.chasers.length)s.hunt(.92);return near(h,g.plan.spots[id],r)&&(!car||h.ride===car)},
});
const board=(id:string):Step=>({goal:s=>s.go(id),tick:(_,g)=>g.hero.ride===id});
const beat=(seconds:number,text:[string,string,number][]):Step=>({begin:s=>text.forEach(([w,l,t])=>s.say(w,l,t)),tick:s=>s.time>seconds});

export const missions:Mission[]=[
  // Chase: Skeet snatches the parcel on the beach.
  {id:"snatch",hour:17.6,pay:250,steps:[
    {begin:(s,g)=>{
      const k=s.who("skeet"),c=g.car("skeet","moto",101,-368,.02,"#24304a");c.driver="skeet";c.keep=true;c.vz=26;c.goal={x:98.5,z:-346,v:24};k.x=c.x;k.z=c.z;s.say("moxie","Zip! The parcel's here!",.05);
    },tick:(s,g)=>{
      const c=s.go("skeet"),h=g.hero;
      if(!s.flag){c.goal={x:h.x+3.1,z:h.z+2,v:23};if(near(c,h,4.4)||s.time>1.6){s.flag=1;s.count=s.time;g.emit("hit",{x:h.x,y:h.y+1.2,z:h.z},.35,"snatch");s.say("skeet","Mine now, Zip!");s.say("moxie","Take my bike! GO!",.9);c.goal={x:102.5,z:-334,v:20}}}
      else{if(c.z>-340)c.goal={x:109,z:-314,v:21};return s.time>s.count+.9}
    }},
    // Three good knocks and he is off. Each one costs him cash and buys him a burst.
    {goal:s=>s.game.hero.state==="ride"?s.go("skeet"):s.wheels(),begin:s=>{s.count=0;s.mark=-3},tick:(s,g,dt)=>{
      const c=s.go("skeet"),h=g.hero,k=s.who("skeet"),d=Math.hypot(c.x-h.x,c.z-h.z),riding=h.state==="ride",me=abreast(chaseLine,h,true),him=abreast(chaseLine,c,true),since=s.time-s.mark;
      let gap=him.s-me.s;gap-=Math.round(gap/me.total)*me.total;if(me.d>30)gap=d;
      const v=Math.hypot(h.vx,h.vz),want=24+s.count*7-Math.max(0,since)*2.7;s.flag+=riding?dt:0;
      if(riding&&me.d<26)g.lead=ahead(chaseLine,me.s+12+v*.4,true);
      c.goal={...ahead(chaseLine,him.s+9+speed(c)*.42,true),v:riding?clamp(d>75?9:v+(want-gap)*.8,since<2&&s.count?30:13,since<2&&s.count?70:52-s.count*3):d>34?2:11};
      if(d>170&&me.d<140){const p=ahead(chaseLine,me.s+46,true),q=ahead(chaseLine,me.s+50,true);Object.assign(c,{x:p.x,z:p.z,y:g.world.floor(p.x,p.z,3),yaw:Math.atan2(q.x-p.x,q.z-p.z),vx:0,vz:0,vy:0});s.say("skeet","Lost? I'm over here!",.4)}
      if(s.flag>4&&since>3.4&&!s.lines.length&&g.time>k.hush&&d<40)s.say("skeet",["Too slow, Zip!","Nice bike. Shame.","Duke pays better!","You brake like Nana!","Eat my sand!"][Math.floor(g.rng()*5)]);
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
      return g.hero.ride==="gold";
    }},
    {...arrive("garage",9,"gold"),begin:(s,g)=>{
      s.say("duke","MY CAR! Get that courier!");const r=g.plan.tracks.find(t=>t.way.id==="loop")!,c=nearestAlong(r,{x:-404,z:20});
      for(const [i,off] of [-26,30,62].entries()){const p=along(r,c.s+off);s.tail(p.x+(i-1)*3,p.z,p.yaw,["sedan","coupe","sedan"][i])}
    }},
    beat(3,[["nana","Palomar's car? Oh, I'm grinning.",.2]]),
  ]},
  // Demolition: his face is on five billboards downtown.
  {id:"signs",hour:19.2,pay:750,steps:[
    {goal:s=>{let best:Point|undefined,d=1e9;for(let i=0;i<5;i++){if(s.boards.has(i))continue;const p=s.game.plan.spots["board"+i],q=(p.x-s.game.hero.x)**2+(p.z-s.game.hero.z)**2;if(q<d){d=q;best=p}}return best&&s.lift(best)},
      begin:(s,g)=>{s.boards.clear();if(g.hero.state!=="ride")g.ready(g.hero,g.hero.yaw);s.say("nana","Now wreck his ugly billboards!",.1)},tick:(s,g)=>{
        const c=g.riding??g.hero,v=Math.hypot(c.vx,c.vz);
        for(let i=0;i<5;i++){const p=g.plan.spots["board"+i];if(s.boards.has(i)||!near(c,p,g.riding?5.8:4.6)||(g.riding?v<4.5:g.hero.swing<.15))continue;
          s.boards.add(i);g.emit("blast",{x:p.x,y:p.y+3,z:p.z},.7,"board"+i);g.cash+=100;
          if(s.boards.size===2){const q=g.world.road(c.x-Math.sin(g.hero.yaw)*55,c.z-Math.cos(g.hero.yaw)*55);if(q)for(const k of [-1,1])s.tail(q.x+k*3,q.z,q.yaw,k>0?"coupe":"sedan")}}
        if(s.chasers.length)s.hunt(.86);return s.boards.size===5;
      }},
  ]},
  // Boarding: the real deed is in the safe on the yacht.
  {id:"yacht",hour:20.1,pay:1000,steps:[
    {...arrive("ferro",9),tick:(s,g)=>{s.hunt(.8);return near(g.hero,g.plan.spots.ferro,9)}},
    {goal:s=>s.game.hero.state==="ride"&&specs[s.game.riding!.model].kind==="boat"?s.game.plan.spots.yacht:s.go("boat"),begin:(s,g)=>{
      s.release();s.say("ferro","Deed's aboard his yacht. Go!");const y=g.plan.spots.deck;for(const [x,z] of [[-3,0],[3,4],[-3,9],[2,-4]])s.goon(y.x+x,y.z+z,2.7);
    },tick:(s,g)=>near(g.hero,g.plan.spots.yacht,8)||g.hero.y>1.8&&near(g.hero,g.plan.spots.deck,16)},
    {goal:s=>s.crew.find(a=>a.hp>0)??s.game.plan.spots.deck,begin:s=>{const a=s.crew[0];if(a)s.game.speak(a,"Hey! Private party!")},tick:(s,g)=>{
      const h=g.hero;for(const a of s.crew){if(a.hp>0&&a.state==="stroll"&&Math.hypot(a.x-h.x,a.z-h.z)<13&&h.y>1.8){a.state="fight";a.until=g.time+30}if(a.hp>0&&a.y<0){a.hp=0;g.fell(a,9);g.emit("splash",a,.7)}if(a.hp<=0&&a.state==="down")a.until=g.time+9}
      return s.crew.every(a=>a.hp<=0);
    }},
    {goal:s=>s.game.plan.spots.safe,tick:(s,g)=>{const p=g.plan.spots.safe;if(near(g.hero,p,2.6)&&g.hero.y>4.6){s.open=true;g.emit("blast",{x:p.x,y:p.y+1,z:p.z},.4,"safe");return true}return false}},
  ]},
  // Skydive: tell the whole city from the top of Crown Tower.
  {id:"tower",hour:21.3,pay:1500,steps:[
    board("wings"),
    {goal:s=>s.game.hero.state==="foot"&&s.game.hero.y<90?s.go("wings"):s.game.plan.spots.roof,tick:(s,g,dt)=>{const p=g.plan.spots.roof,h=g.hero;
      s.count=h.state==="foot"&&h.y<90&&!near(h,s.go("wings"),70)?s.count+dt:0;if(s.count>1.2){s.count=0;s.bring("wings","strip",Math.PI)}
      if(!s.flag&&h.state==="ride"&&h.y>p.y&&near(h,p,120)){s.flag=1;s.say("ferro","Jump! Aim for the red!")}
      return near(h,p,17)&&h.y>p.y-1&&h.state!=="ride"&&h.ground},
    },
    {goal:s=>s.game.plan.spots.roof,begin:(s,g)=>{s.lit=true;g.emit("blast",g.plan.spots.roof,1,"sign");g.emit("cheer",g.hero);s.await()},tick:s=>s.time>1.6},
  ]},
  // Race: first one to the end of the pier keeps it.
  {id:"race",hour:29.6,pay:5000,steps:[
    {goal:s=>s.who("duke"),tick:(s,g)=>near(g.hero,s.who("duke"),11)&&g.hero.y<8},
    // Once round the whole city, then out along the pier. Duke leads, Duke cheats, Duke gets caught.
    {goal:s=>s.game.hero.state==="ride"?ahead(lap(s.game.plan),s.far+150):s.game.vehicle("gold")&&near(s.go("gold"),s.game.hero,60)?s.go("gold"):s.wheels(),begin:(s,g)=>{
      s.grid(g.hero.ride==="gold");s.tries=0;s.say("duke","Once round town, mailbag!");s.gather();const m=s.who("moxie");Object.assign(m,{x:277,z:-250,y:5.3,yaw:-Math.PI/2,home:{x:277,z:-250}});
    },tick:(s,g,dt)=>{
      const line=lap(g.plan),c=s.go("duke"),h=g.hero,riding=h.state==="ride",me=abreast(line,h),him=abreast(line,c),total=me.total,v=Math.hypot(h.vx,h.vz);
      if(!s.flag){
        Object.assign(c,{x:31.5,z:183,yaw:0,vx:0,vz:0,spin:0,daze:0,goal:{x:31.5,z:189,v:0}});s.mark=riding?s.mark+dt:0;if(!riding&&s.time>8&&!s.lines.length&&g.time>s.who("duke").hush+6)s.say("duke","Take my gold one. Pity.");
        if(s.mark>.9&&v>2){s.flag=1;s.mark=0;s.say("duke","Eat my exhaust!");g.emit("start",h,1,"race")}return false;
      }
      // He has the pier. You get a moment to take that in.
      if(s.lost){s.lost+=dt;c.goal={x:c.x+9,z:c.z,v:0};for(const o of [c,g.riding])if(o){const k=Math.exp(-5*dt);o.vx*=k;o.vz*=k}return s.lost>1.7?"fail":false}
      // Any way round counts as long as it touches the far side of town.
      const gate=total*.46;if(me.d<26&&me.s>s.far&&(me.s<s.far+200||s.far>=gate||me.s<gate+60))s.far=me.s;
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
      if(s.chasers.length){s.hunt(.8);if(run>.74)s.release()}
      if(last&&lead>45&&!s.lines.length&&g.time>s.who("duke").hush+3)s.say("duke",["Take your time, mailbag!","I could nap here!"][Math.floor(g.rng()*2)]);
      if(me.d>70){s.mark+=dt;if(s.mark>3&&!s.lines.length){s.mark=-9;s.say("duke","Wrong way, mailbag!")}}else s.mark=Math.min(0,s.mark+dt);
      // Nobody wins by waiting. He eases off for a slow driver but he never stops.
      const w=speed(c),far=ahead(line,him.s+9+w*.42),a0=angle(ahead(line,him.s+4),ahead(line,him.s+14)),a1=angle(ahead(line,him.s+24+w*.3),ahead(line,him.s+34+w*.3)),bend=Math.abs(wrap(a1-a0));
      const pace=clamp((riding?v:0)+(want-lead)*.75,lead>32&&last?8:last?24:run<.02?38:14,104/(1+bend*1.1));c.goal={...far,v:pace};
      // He paid for driving lessons. All of them.
      c.daze=Math.min(c.daze,.3);if(c.ground&&!c.daze&&him.d<16&&!c.sunk){const to=angle(c,far),k=Math.min(1,dt*2.4),turn=wrap(to-c.yaw);c.yaw+=turn*Math.min(1,dt*5);if(Math.abs(turn)<1){c.vx+=(Math.sin(c.yaw)*pace-c.vx)*k;c.vz+=(Math.cos(c.yaw)*pace-c.vz)*k}}
      if(lead<-45&&(c.x-h.x)*Math.sin(g.view)+(c.z-h.z)*Math.cos(g.view)<0){const p=ahead(line,s.far-28),q=ahead(line,s.far-20),yaw=angle(p,q);Object.assign(c,{x:p.x,z:p.z,y:g.world.floor(p.x,p.z,h.y+1),yaw,vx:Math.sin(yaw)*v,vz:Math.cos(yaw)*v,vy:0,spin:0,sunk:0,daze:0})}
      if(near(h,g.plan.spots.pierEnd,19)&&h.y>4&&run>.9)return true;
      if(him.s>total-8){s.lost=dt;s.tries++;s.lines=[];s.release();g.speak(s.who("duke"),"Too slow! Parking it is!",1.6);g.emit("fail",c,1,"race")}
      return false;
    },fail:(s,g)=>{
      // Straight back into the gold car on the line. Duke waits until you move, and each time he is a little kinder.
      const o=g.riding,gold=s.go("gold");if(o&&o!==gold){o.driver="";o.left=g.time}
      s.release();s.grid();g.enter(gold);Object.assign(g.hero,{x:gold.x,y:gold.y,z:gold.z,yaw:gold.yaw,ground:true});s.say("duke","Again? I love winning!",.3);
    }},
    // You stop with room to spare. Duke does not.
    {begin:(s,g)=>{
      const c=s.go("duke"),h=g.hero,z=h.z>-250?-255.5:-244.5;s.mark=Math.hypot(h.vx,h.vz);
      Object.assign(c,{x:Math.min(c.x>205?c.x:232,h.x-9),z,y:5.4,yaw:Math.PI/2,vx:46,vz:0,vy:0,spin:0,sunk:0,daze:0,driver:"",goal:undefined,left:g.time});g.emit("cheer",h);
    },tick:(s,g)=>{
      const c=s.go("duke"),d=s.who("duke"),m=g.riding;
      if(m){const v=speed(m),cap=Math.max(0,s.mark-Math.max(30,s.mark**2/34)*s.time);if(v>cap){m.vx*=cap/v;m.vz*=cap/v}}
      if(!s.flag){if(c.x<284){c.vx=46;c.vz=0}
        if(c.x>=284||s.time>2){s.flag=1;Object.assign(d,{x:c.x,z:c.z,y:c.y+3,vx:15,vz:0,vy:13});g.fell(d,7);g.emit("blast",{x:c.x,y:6,z:c.z},1,"duke");g.speak(d,"THIS WAS ITALIAN LEATHER!",2.6);s.say("moxie","You saved the pier, Zip!",s.time+1.6)}}
      return s.time>5.4;
    }},
  ]},
];
