import { alone } from "./crowd.ts";
import { along,nearestAlong } from "./land.ts";
import type { Actor,Game,Vehicle } from "./game.ts";
import { Hunt } from "./hunt.ts";
import { cash } from "./menu.ts";
import { Party } from "./party.ts";
import { mooring,type Plan } from "./plan.ts";
import { specs,speed } from "./ride.ts";
import { angle,clamp,mix,wrap,type Point } from "./spatial.ts";
import type { Spot,Town } from "./town.ts";
import { firms } from "./trade.ts";
import { route } from "./trail.ts";

// Ten missions, from an empty pocket to the deed of Pelican Pier. README.md has the list.
type Result=boolean|"fail"|void;
type Place=Point&{y?:number};
export type Step={goal?:(s:Story)=>Place|undefined;todo:string|((s:Story)=>string);begin?:(s:Story,g:Game)=>void;tick:(s:Story,g:Game,dt:number)=>Result;spots?:(s:Story,g:Game)=>Spot[];fail?:(s:Story,g:Game)=>void;lost?:[title:string,text:string];indoors?:boolean};
export type Mission={id:string;title:string;hour:number;pay:number;opens:string;steps:Step[]};
const near=(a:Point,b:Point,r:number)=>(a.x-b.x)**2+(a.z-b.z)**2<r*r,d0=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const lead:Record<string,[string,string]>={moxie:["Moxie","surfer"],skeet:["Skeet","goon"],duke:["Duke","suit"],nana:["Nana Bolt","retiree"],ferro:["Cap Ferro","tourist"]};
// The first ride of the game, out to the marina and back up the strip to the pier.
const runs=new WeakMap<Plan,number[][][]>();
export function dash(plan:Plan){let l=runs.get(plan);if(l)return l;const {ferro,pierEnd}=plan.spots,way=(a:Point,b:Point)=>[a,...route(plan,{...a,ride:"moto"},b)].map(p=>[p.x,p.z]);l=[way({x:100.6,z:-338},ferro),way({x:62,z:384},pierEnd)];runs.set(plan,l);return l}
// The long way round: south past the towers, right round The Kink and back down the strip to the pier.
const laps=new WeakMap<Plan,number[][]>();
export function lap(plan:Plan){
  let l=laps.get(plan);if(l)return l;l=[];
  const loop=plan.tracks.find(t=>t.way.id==="loop")!;for(let z=160;z<440;z+=40)l.push([28,z]);
  for(let s=loop.length-12;s>12;s-=13){const p=along(loop,s);l.push([p.x,p.z])}
  l.push([28,-440],[28,-360],[28,-292],[37,-263],[51,-251],[68,-250],[266,-250]);laps.set(plan,l);return l;
}
// How far ahead the other driver means to be, by how much of the way is gone.
const tides={skeet:[[0,9],[.15,22],[.35,24],[.45,-5],[.55,-5],[.68,16],[.85,18],[.95,4],[1,1]],duke:[[0,13],[.05,22],[.16,22],[.2,-12],[.245,-12],[.28,17],[.42,24],[.46,36],[.56,30],[.615,-12],[.66,-12],[.695,16],[.84,20],[.92,12],[1,3]]};
const jabs:[number,string][]=[[.12,"My chauffeur drives faster!"],[.36,"Smell that? That's money!"],[.55,"I paid for this road!"],[.8,"That pier is mine!"]];
const wave=(tide:number[][],run:number)=>{const i=Math.max(1,tide.findIndex(p=>p[0]>=run)),[a,b]=[tide[i-1],tide[i]];return mix(a[1],b[1],clamp((run-a[0])/(b[0]-a[0])))};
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
  town:Town;game:Game;pack:Hunt;fete:Party;index=0;step=0;time=0;flag=0;count=0;mark=0;far=0;draft=0;jabs=0;tries=0;first=false;fans:Actor[]=[];done=false;started=false;path:number[][]=[];drawn=0;lines:[number,string,string][]=[];chasers:Vehicle[]=[];boards=new Set<number>();open=false;party=0;lit=false;serial=0;beaten=false;clerk?:Actor;
  constructor(town:Town,index=0){
    const game=this.game=(this.town=town).game;this.pack=new Hunt(game);this.fete=new Party(game);game.flow.trail=()=>this.way();this.index=clamp(index,0,missions.length);const {spots}=game.plan;
    const cast=(id:string,x:number,z:number,yaw:number,y?:number)=>{const [name,kind]=lead[id],a=game.person(id,name,kind,x,z,yaw,0,y);a.fixed=true;a.state="still";a.floor=undefined;game.actors.push(a);return a};
    if(this.index)cast("moxie",77.4,-287.6,-1.57);else cast("moxie",94.6,-341.8,2.6);cast("skeet",270,-258.4,-.6,spots.pierEnd.y);cast("duke",spots.duke.x,spots.duke.z,spots.duke.yaw,spots.duke.y);
    {const k=game.person("keeper","Pearl","lifeguard",spots.pierEnd.x+4,spots.pierEnd.z+3,-1.57,0,spots.pierEnd.y);Object.assign(k,{fixed:true,state:"still",floor:undefined});game.actors.push(k)}
    cast("nana",spots.nana.x,spots.nana.z,spots.nana.yaw);cast("ferro",spots.ferro.x,spots.ferro.z,spots.ferro.yaw);
    // Draw the road map now, while nothing is moving yet.
    route(game.plan,spots.nana,spots.tower);
    for(let i=0;i<5&&this.index>4;i++)this.boards.add(i);if(this.index>=missions.length)this.finish();
  }
  get mission(){return missions[this.index] as Mission|undefined}
  get now(){return this.started?this.mission?.steps[this.step]:undefined}
  get goal():Place|undefined{return this.now?.goal?.(this)}
  get todo(){const t=this.now?.todo;return typeof t==="function"?t(this):t??""}
  // He is in a hurry because somebody else is.
  get racing(){return this.flag===1&&(this.mission?.id==="drop"&&this.step>0||this.mission?.id==="race"&&this.step===1)}
  say(who:string,text:string,after=0){this.lines.push([this.time+after,who,text])}
  who(id:string){return this.game.actor(id)!}
  go(id:string){return this.game.vehicle(id)!}
  // Duke waits at the foot of the tower.
  await(){const g=this.game,d=this.who("duke"),t=g.plan.spots.tower;Object.assign(d,{x:t.x-3,z:t.z-6,y:g.world.floor(t.x,t.z,3),home:{x:t.x,z:t.z}})}
  begin(){this.flag=this.count=this.mark=this.time=0;this.path=[];this.lines=[];this.started=true;const m=this.mission;if(m&&!this.step)this.town.title(m);m?.steps[this.step]?.begin?.(this,this.game)}
  update(dt:number){
    const g=this.game;if(this.party)this.party+=dt;this.time+=dt;
    for(let i=this.lines.length;i--;){const [t,id,text]=this.lines[i];if(this.time<t)continue;const a=g.actor(id);if(a)g.speak(a,text,2.6);this.lines.splice(i,1)}
    if(this.done){this.fete.step(dt);return}
    const m=this.mission;if(!m)return;if(!this.started)this.begin();
    const s=m.steps[this.step];if(g.city&&!s.indoors)return;
    const r=s.tick(this,g,dt);
    if(r==="fail"){this.release();g.emit("fail",g.hero,1,m.id);const [title,text]=s.lost??["Not this time",""];this.flag=-1;this.town.open({title,text,rows:[{text:"Try again",act:()=>{this.town.close();s.fail?.(this,g);this.begin();g.emit("start",g.hero,1,"retry")}}]});return}
    if(r)this.next();
  }
  next(){
    const m=this.mission!,g=this.game;this.step++;if(this.step<m.steps.length){this.begin();return}
    this.release();for(const a of this.fans)a.until=0;this.fans=[];g.cash+=m.pay;g.emit("win",g.hero,1,m.id);this.town.won(m);this.index++;this.step=0;
    if(this.index>=missions.length)this.finish();else this.begin();
  }
  finish(){this.done=true;this.started=false;this.party=1;this.lit=true;this.game.won=true;if(this.fete.state!=="rush")this.fete.settle()}
  tail(x:number,z:number,yaw:number,model="sedan"){const g=this.game,old=g.cars.find(o=>o.id.startsWith("tail")&&!o.driver&&o.model===model&&!near(o,g.hero,120)),c=old?g.put(old,x,z,yaw):g.car("tail"+this.serial++,model,x,z,yaw,"#24304a");c.driver="goon";this.chasers.push(c);return c}
  line(at:number,side=0){const l=lap(this.game.plan),p=ahead(l,at),yaw=angle(p,ahead(l,at+5));return {x:p.x+Math.cos(yaw)*side,z:p.z-Math.sin(yaw)*side,yaw}}
  // Word gets out. People line the road before the race comes by.
  gather(){
    const g=this.game,h=g.hero,line=lap(g.plan),total=abreast(line,h).total,free=g.actors.filter(a=>!a.fixed&&a.floor===undefined&&a.kind!=="goon"&&a.state==="stroll"&&Math.hypot(a.x-h.x,a.z-h.z)>100);
    [.14,.22,.33,.39,.45,.51,.57,.66,.72,.78,.86].forEach((at,i)=>{for(let k=0;k<5;k++){
      const a=free.pop();if(!a)return;const p=ahead(line,at*total+k*1.7),yaw=angle(p,ahead(line,at*total+k*1.7+3)),side=(i%2?1:-1)*(12.6+k%2*1.2),x=p.x+Math.cos(yaw)*side,z=p.z-Math.sin(yaw)*side,y=g.world.floor(x,z,g.world.land(x,z)+1);
      if(g.world.hit(x,z,.5,y,1.7))continue;Object.assign(a,{x,y,z,home:{x,z},axis:undefined,...alone,walk:0,vx:0,vy:0,vz:0,goal:undefined,state:"cheer",until:1e9});this.fans.push(a);
    }});
  }
  // Duke's drivers belong to one job and leave with it.
  release(){const g=this.game;for(const c of this.chasers){c.driver="";c.goal=undefined;c.left=g.time;c.home={x:c.x,y:c.y,z:c.z,yaw:c.yaw}}this.chasers=[];this.pack.boxed=0}
  // Where the trail of this job runs, for the route markers and so that nobody is put down on it.
  way():number[][]{
    const g=this.game,h=g.hero,to=this.town.goal;if(!to||g.city)return this.path=[];if(this.racing&&this.index)return lap(g.plan);
    if(g.time>=this.drawn||!this.path.length){this.drawn=g.time+2;this.path=[h,...route(g.plan,h,to,g.cars)].map(p=>[p.x,p.z])}return this.path;
  }
  // Skeet on his way there or back. He is good company and no more trouble than that.
  couriers(leg:0|1,dt:number){
    const g=this.game,line=dash(g.plan)[leg],h=g.hero,c=this.go("skeet"),k=this.who("skeet"),me=abreast(line,h,false,this.far),end=line[line.length-1],start=line[0];
    this.far=me.d<34?me.s:me.total*clamp(1-Math.hypot(h.x-end[0],h.z-end[1])/Math.hypot(start[0]-end[0],start[1]-end[1]));if(this.flag!==1)return;
    const run=clamp(this.far/me.total),{gap,him}=this.rival("skeet",line,wave(tides.skeet,run),this.far,run>.9?18:12,40,dt);
    if(this.time>5&&!this.lines.length&&g.time>k.hush+4&&d0(c,h)<46)this.say("skeet",g.crowd.word(gap>0?["Is that second gear?","I deliver faster than you!","Nice bike. Shame about the rider.","You brake like Nana!"]:["Hey! Wait for me!","Lucky corner!","My shoelace came undone!","I'm saving petrol!"]));
    if(him.s>him.total-(leg?14:22)){this.flag=2;if(leg){this.first=false;this.park();this.say("skeet","Did you stop for lunch?",.4)}else{c.goal=undefined;c.driver="";g.put(c,62,392,-1.57)}}
  }
  // Skeet's delivered. He leans on the rail and looks pleased with himself.
  park(){const g=this.game,c=this.go("skeet"),k=this.who("skeet"),y=g.plan.spots.pierEnd.y;c.goal=undefined;g.put(c,272,-261,1.2,y);Object.assign(k,{x:270,z:-258.4,y,vx:0,vy:0,vz:0,state:"still",yaw:-.6,home:{x:270,z:-258.4}})}
  // Somebody else on the same road, as fast as the road allows and no faster.
  rival(id:string,line:number[][],want:number,mine:number,slow:number,top:number,dt:number){
    const g=this.game,c=this.go(id),h=g.hero,v=Math.hypot(h.vx,h.vz),him=abreast(line,c,false,c.s),w=speed(c),gap=him.s-mine;c.s=him.s;
    const far=ahead(line,him.s+9+w*.42),pace=clamp(v+(want-gap)*.75,slow,Math.min(top,limit(line,him.s,w)));c.goal={...far,v:pace};c.daze=Math.min(c.daze,.3);
    // He knows this road by heart.
    if(c.ground&&!c.daze&&him.d<16&&!c.sunk){const to=angle(c,far),k=Math.min(1,dt*2.4),turn=wrap(to-c.yaw);c.yaw+=turn*Math.min(1,dt*5);if(Math.abs(turn)<1){c.vx+=(Math.sin(c.yaw)*pace-c.vx)*k;c.vz+=(Math.cos(c.yaw)*pace-c.vz)*k}}
    // Far behind and out of sight, or stuck somewhere, he is back on the road.
    if((gap<-70||c.sunk||him.d>18)&&g.flow.hidden(c.x,c.z,70,14)){const s=Math.max(4,him.d>18?him.s:mine-55),p=ahead(line,s),yaw=angle(p,ahead(line,s+5));g.put(c,p.x,p.z,yaw,g.world.floor(p.x,p.z,p.x>90&&Math.abs(p.z+250)<6?6:3)).driver=id;c.vx=Math.sin(yaw)*22;c.vz=Math.cos(yaw)*22;c.s=s}
    return {gap,him,pace};
  }
  // The two of them side by side, and nobody moves before he does.
  grid(){const g=this.game,c=g.vehicle("duke")??g.car("duke","comet",32,172,0,"#f7f3ea");c.keep=true;g.put(c,31.5,183,0,1.2);c.driver="duke";c.s=0;this.far=this.draft=this.jabs=0}
  // A new visit starts beside whatever the next job needs.
  resume(){
    const at=[undefined,[250,-250,1.57],[-262,384,3.14],[70,-284,-1.57],[-30,-197,-1.57],[60,-300,-1.57],[112,384,0],[150,386,1.57],[37,158,0],[250,-250,1.57]][this.index] as number[]|undefined;if(!at)return;
    const h=this.game.hero;h.x=at[0];h.z=at[1];h.yaw=at[2];h.y=this.game.world.floor(at[0],at[1],7);
  }
}
const talk=(id:string,text:string,go:(s:Story,g:Game)=>void)=>(s:Story,g:Game):Spot[]=>{const a=s.who(id);return [{x:a.x,z:a.z,y:a.y,r:g.riding?9:3.2,ride:true,text,go:()=>go(s,g)}]};
const short=(s:Story,n:number)=>s.game.cash<n?" ("+cash(s.game.cash)+" of "+cash(n)+")":"";
// Two of them, up the road and out of sight.
function block(s:Story,track:string,at:Point,offs:number[],models:string[]){const r=s.game.plan.tracks.find(t=>t.way.id===track)!,c=nearestAlong(r,at);offs.forEach((o,i)=>{const p=along(r,clamp(c.s+o,4,r.length-4));s.tail(p.x,p.z,p.yaw,models[i])})}

export const missions:Mission[]=[
  // A race between couriers. Nobody is robbed and nobody can lose the parcel.
  {id:"drop",title:"First drop",hour:17.2,pay:60,opens:"Courier runs",steps:[
    {goal:s=>s.go("first"),todo:"Get on Moxie's bike",begin:(s,g)=>{
      const c=g.vehicle("skeet")??g.car("skeet","moto",99.4,-339,.36,"#24304a"),b=s.go("first");c.keep=true;g.put(b,97,-342.4,.36).loan=true;g.put(c,100.6,-338.6,.36).driver="skeet";
      s.say("moxie","New courier? Take my bike!",.5);s.say("moxie","Parcel's at the marina. Ferro has it!",3.6);s.say("skeet","I've got one there too, rookie.",6.8);
    },tick:(s,g)=>{const c=s.go("skeet");c.goal={x:c.x+3,z:c.z+9,v:0};return g.hero.ride==="first"}},
    {goal:s=>s.game.plan.spots.ferro,todo:"Collect the parcel from Cap Ferro at the marina",begin:(s,g)=>{
      s.flag=1;s.far=0;const c=s.go("skeet");c.s=0;s.say("skeet","Same customer. Try to keep up!",.1);s.say("moxie","Go! Go! Go!",1.2);g.emit("start",g.hero,1,"race");
    },tick:(s,_,dt)=>{s.couriers(0,dt);return false},spots:(s,g)=>[{...g.plan.spots.ferro,r:9,ride:true,text:"Collect the parcel",go:()=>s.next()}]},
    {goal:s=>s.game.plan.spots.pierEnd,todo:"Beat Skeet to the end of Pelican Pier",begin:(s,g)=>{
      s.flag=1;s.far=0;s.first=true;const c=s.go("skeet"),p=g.world.floor(62,392,3);g.put(c,62,392,-1.57,p).driver="skeet";c.s=0;c.turbo=.5;s.say("ferro","One each. First one back gets the bonus!",.1);s.say("skeet","That'll be me!",2.2);g.emit("start",g.hero,1,"race");
    },tick:(s,_,dt)=>{s.couriers(1,dt);return false},spots:(s,g)=>[{...g.plan.spots.pierEnd,r:g.riding?11:6,ride:true,text:"Hand over the parcel",go:()=>{
      if(s.first){g.cash+=40;s.town.tell("First there. $40 bonus.")}s.park();s.flag=0;s.next();
    }}]},
  ]},
  {id:"wheels",title:"Own two wheels",hour:18.2,pay:100,opens:"Taxi fares",steps:[
    {goal:s=>s.game.cash<280&&!s.town.jobs.now?s.who("moxie"):s.game.plan.spots.nana,todo:s=>s.game.cash<280?"Take courier runs until you have $280"+short(s,280):"Buy something of your own from Nana Bolt",begin:s=>{
      const m=s.who("moxie");s.say("keeper","It says the city is selling the pier!",.5);s.say("keeper","Duke will buy it and park cars on it.",3.6);s.say("skeet",s.first?"Beginner's luck. Moxie pays per parcel.":"Too slow! Moxie pays per parcel, though.",6.8);Object.assign(m,{x:77.4,z:-287.6,y:s.game.world.floor(77.4,-287.6,3),yaw:-1.57,home:{x:77.4,z:-287.6}});
    },tick:s=>s.town.owned.length>0,indoors:true},
  ]},
  {id:"gold",title:"The gold car",hour:19.6,pay:500,opens:"Car recoveries",steps:[
    {goal:s=>s.who("nana"),todo:"Talk to Nana Bolt",begin:s=>s.say("nana","Dear? A word about Duke's gold car.",.8),tick:()=>false,spots:talk("nana","Talk to Nana Bolt",s=>s.town.open({title:"Nana Bolt",text:"Duke Palomar bought that gold car from me and stopped paying. I have the papers. Hand them to him, then bring my car down the hill.",rows:[{text:"Take the papers",act:()=>{s.town.close();s.next()}}]}))},
    {goal:s=>s.who("duke"),todo:"Serve the papers on Duke at Casa Palomar",begin:s=>s.say("nana","He's up on Sugar Hill. Be polite!",.3),tick:()=>false,spots:talk("duke","Serve the papers",(s,g)=>{g.speak(s.who("duke"),"Papers? For MY car?",2.6);s.next()})},
    {goal:s=>s.go("gold"),todo:"Get in the gold car",begin:s=>{s.go("gold").loan=true;s.say("duke","Boys! Get in that courier's way!",2)},tick:(_,g)=>g.hero.ride==="gold"},
    {goal:s=>s.game.hero.ride==="gold"?s.game.plan.spots.garage:s.go("gold"),todo:s=>s.game.hero.ride==="gold"?"Drive it to Nana's garage":"Get back in the gold car",begin:s=>block(s,"loop",{x:-404,z:20},[-20,34],["sedan","coupe"]),
      tick:(s,g,dt)=>{if(g.hero.ride==="gold"&&s.pack.step(s.chasers,.86,dt))return "fail";return g.hero.ride==="gold"&&near(g.hero,g.plan.spots.garage,10)},
      lost:["Boxed in","Duke's drivers have you wedged in. They won't touch you, but you aren't going anywhere either."],fail:(s,g)=>{const c=s.go("gold");if(g.riding&&g.riding!==c)g.riding.driver="";g.put(c,c.id==="gold"?-229:c.x,-78,.9);g.enter(c);Object.assign(g.hero,{x:c.x,y:c.y,z:c.z,yaw:c.yaw})}},
  ]},
  {id:"shop",title:"Side B",hour:33.5,pay:250,opens:"Four more businesses",steps:[
    {goal:s=>s.town.site("mango"),todo:s=>s.town.trade.owns("mango")?s.town.inside==="mango"?stage(s):"Go back into Mango Records: "+stage(s).toLowerCase():s.game.cash<600?"Save $600 for Mango Records"+short(s,600):"Buy Mango Records before Duke's parking men do",begin:s=>{const c=s.go("gold");if(!s.game.hero.ride)c.loan=false;s.say("moxie","Mango Records shuts today. Buy it!",1);s.say("moxie","Six hundred. Best tunes on the strip.",4.4)},tick:s=>(s.town.trade.books.mango?.got??0)>=150,indoors:true},
  ]},
  {id:"signs",title:"Paper round",hour:36.8,pay:600,opens:"Boat trips, and more customers in every shop",steps:[
    {goal:s=>[0,1,2,3,4].filter(i=>!s.boards.has(i)).map(i=>s.game.plan.spots["board"+i]).sort((a,b)=>d0(a,s.game.hero)-d0(b,s.game.hero))[0],todo:s=>s.boards.size?"Paste over Duke's boards: "+s.boards.size+" of 5":"Paste over Duke's five boards",begin:s=>{s.boards.clear();s.say("skeet","Duke's cheques bounce. Are you hiring?",.8);s.say("moxie","Duke's boards tell folk to park. Paste them!",4)},
      tick:(s,_,dt)=>{if(s.boards.size)s.mark+=dt;return s.mark>paste?"fail":s.boards.size===5},lost:["Out of paste","The first poster peeled off before the last went up."],fail:s=>s.boards.clear(),
      spots:(s,g)=>[0,1,2,3,4].filter(i=>!s.boards.has(i)).map(i=>({...g.plan.spots["board"+i],r:g.riding?9:5,ride:true,text:"Paste up a poster",go:()=>{s.boards.add(i);const n=s.boards.size,p=g.plan.spots["board"+i];g.emit("blast",{x:p.x,y:p.y+3,z:p.z},.35,"board"+i);g.emit("cheer",g.hero);if(n<5)s.say("zip",["One Duke down. Four to go!","That was his good side!","Nose job. No charge!","One left. The big one!"][n-1],.2)}}))},
  ]},
  {id:"main",title:"Main Street",hour:40.5,pay:500,opens:"Duke's invitation",steps:[
    {goal:s=>{const h=s.game.hero;return firms.filter(f=>f.id!=="pier"&&!s.town.trade.owns(f.id)).sort((a,b)=>a.price-b.price).map(f=>s.town.site(f.id)).sort((a,b)=>+(s.game.cash>=500)*(d0(a!,h)-d0(b!,h)))[0]},todo:s=>"Own three businesses ("+s.town.trade.count+" of 3)",begin:s=>s.say("nana","One shop is a hobby, dear. Own three.",.8),tick:s=>s.town.trade.count>=3,indoors:true},
  ]},
  {id:"yacht",title:"Small print",hour:44.6,pay:900,opens:"Planes",steps:[
    {goal:s=>s.game.hero.ride&&specs[s.game.riding!.model].kind==="boat"?s.game.plan.spots.yacht:near(s.game.hero,s.go("boat"),500)||!s.count?s.go("boat"):s.game.plan.spots.ferro,todo:s=>s.game.hero.ride&&specs[s.game.riding!.model].kind==="boat"?"Sail to the stern of Duke's yacht":"Take Cap Ferro's boat",begin:(s,g)=>{
      const c=s.go("boat"),p=g.plan.spots.safe;if(g.hero.ride!=="boat")g.put(c,mooring.x,mooring.z,0,0);c.loan=true;s.clerk??=g.person("clerk","The clerk","suit",p.x+1.6,p.z-2.4,3.14,0,p.y);Object.assign(s.clerk,{fixed:true,state:"still"});if(!g.actors.includes(s.clerk))g.actors.push(s.clerk);
      s.say("duke","A shopkeeper! Do come aboard. Read the notice.",.8);s.say("ferro","Party on the yacht. Take my boat!",4.4);
    },tick:(_,g)=>g.hero.state!=="ride"&&g.hero.y>.5&&near(g.hero,g.plan.spots.deck,30),spots:(_,g)=>{const y=g.plan.spots.yacht,up=()=>{if(g.hero.ride)g.leave();Object.assign(g.hero,{x:y.x,z:y.z+1,y:y.y+.1,vx:0,vy:0,vz:0,yaw:0,state:"foot",ground:true,stun:0});g.emit("step",g.hero,1)};return [{x:y.x,z:y.z-6,y:0,r:g.riding?15:7,ride:true,text:"Climb aboard",go:up}]}},
    {goal:s=>s.game.plan.spots.safe,todo:"Read the notice on the upper deck",tick:()=>false,spots:(s,g)=>{const c=s.clerk!;return [{x:c.x,z:c.z,y:c.y,r:3.4,text:"Ask for the notice of sale",go:()=>s.town.open({title:"Notice of sale: Pelican Pier",text:"The city sells the pier tomorrow for $5,000. Bids must be signed on the roof of Crown Tower tonight. If two bids match, one lap of the city settles it. The buyer pays at the end of the pier at sunrise.",rows:[{text:"Copy it down",act:()=>{s.town.close();s.open=true;g.emit("coin",g.hero,.5);s.next()}}]})}]}},
    {goal:s=>s.game.hero.ride&&specs[s.game.riding!.model].kind==="boat"?s.game.plan.spots.ferro:s.go("boat"),todo:s=>s.game.hero.ride?"Sail back to Cap Ferro. Don't get boxed in":"Get back to your boat",begin:(s,g)=>{const y=g.plan.spots.deck;s.say("duke","A courier who can READ? Slow that boat down!",.4);for(const k of [-1,1]){const c=s.tail(y.x+k*30-60,y.z+20+k*30,3.6,"jetski");c.y=0}},
      tick:(s,g,dt)=>{if(g.hero.ride&&s.pack.step(s.chasers,.8,dt))return "fail";return near(g.hero,mooring,34)},lost:["Boxed in","Two jet skis sat across your bow until you gave up."],fail:(s,g)=>{const c=s.go("boat"),y=g.plan.spots.yacht;if(g.riding&&g.riding!==c)g.riding.driver="";g.put(c,y.x-14,y.z-10,-.6,0);g.enter(c);Object.assign(g.hero,{x:c.x,y:c.y,z:c.z,yaw:c.yaw})}},
  ]},
  {id:"tower",title:"Night drop",hour:46.6,pay:1200,opens:"A signed bid",steps:[
    {goal:s=>{const h=s.game.hero,p=s.game.plan.spots.roof;return h.ride==="wings"||h.y>40?p:s.go("wings")},todo:s=>{const h=s.game.hero,p=s.game.plan.spots.roof;return h.ride==="wings"?h.y<p.y+22?"Hold {act} to climb above Crown Tower":"Fly over the roof and press {hop} to jump":h.state==="chute"?"Steer for the roof":h.y>p.y-3&&h.ground?"Sign the bid":h.y>p.y&&!h.ground?"{hop} opens the parachute":"Get in Cap Ferro's plane"},begin:(s,g)=>{
      if(g.hero.ride!=="wings")g.put(s.go("wings"),...dock,0,0).loan=true;s.say("ferro","The lift's shut at night. My plane isn't.",.8);s.say("ferro","Climb high, then jump for the roof!",4.2);
    },tick:()=>false,spots:(s,g)=>{
      const h=g.hero,p=g.plan.spots.roof,out:Spot[]=[{...p,r:9,text:"Sign the bid",go:()=>{s.lit=true;g.emit("blast",p,.6,"sign");g.emit("cheer",h);s.say("zip","Signed. Five thousand dollars.",.2);s.next()}}];
      if(h.state!=="ride"&&h.ground&&h.y<p.y-8&&s.time>12&&!near(h,s.go("wings"),30)&&!near(h,g.plan.spots.ferro,60))out.push({x:h.x,z:h.z,r:2,text:"Call Ferro for another go",go:()=>{const c=s.go("wings");g.put(c,p.x+230,p.z,-Math.PI/2,p.y+20);g.enter(c);Object.assign(c,{vx:-40,ground:false});Object.assign(h,{x:c.x,y:c.y,z:c.z,yaw:c.yaw,ground:false})}});
      return out;
    }},
  ]},
  {id:"race",title:"One lap",hour:53.4,pay:2000,opens:"The right to buy the pier",steps:[
    {goal:s=>s.who("duke"),todo:"Meet Duke below Crown Tower",begin:s=>{s.await();s.say("duke","I matched your bid, mailbag. One lap!",1)},tick:()=>false,spots:(s,g)=>{const a=s.who("duke"),c=g.riding,fit=c&&["car","bike"].includes(specs[c.model].kind);return [{x:a.x,z:a.z,y:a.y,r:c?16:6,ride:true,text:fit||!c?"Line up against Duke":"Not in that",go:()=>{
      if(c&&!fit)return;const m=c??s.go("gold");g.put(m,24,170,0,1.2);if(!c){m.loan=true;g.enter(m)}m.driver="hero";Object.assign(g.hero,{x:m.x,y:m.y,z:m.z,yaw:0});s.next();
    }}]}},
    {goal:s=>s.game.hero.state==="ride"?ahead(lap(s.game.plan),s.far+150):s.game.cars.find(c=>c.left&&near(c,s.game.hero,60))??s.go("gold"),todo:s=>s.flag?"Beat Duke round the city to Pelican Pier":"Go when you are ready",begin:(s,g)=>{s.grid();s.say("duke","Once round town. I drive on go.",.2);s.gather();s.fete.wait();void g},tick:(s,g,dt)=>{
      const line=lap(g.plan),c=s.go("duke"),h=g.hero,riding=h.state==="ride",me=abreast(line,h),total=me.total,v=Math.hypot(h.vx,h.vz);
      if(!s.flag){Object.assign(c,{x:31.5,z:183,yaw:0,vx:0,vz:0,spin:0,daze:0,goal:{x:31.5,z:189,v:0}});if(riding&&v>3){s.flag=1;s.say("duke","Eat my exhaust!");g.emit("start",h,1,"race")}return false}
      // Any way round counts as long as it touches the far side of town.
      const gate=total*.46;if(me.d<26&&me.s>s.far&&(me.s<s.far+200||s.far>=gate||me.s<gate+60))s.far=me.s;
      const run=s.far/total,last=run>.84,ease=s.tries*2.5,{gap,him}=s.rival("duke",line,wave(tides.duke,run),s.far,Math.max(17,27-ease),last?45-ease:62,dt);
      // Sit in his slipstream and it slings you past.
      const dx=c.x-h.x,dz=c.z-h.z,fx=Math.sin(h.yaw),fz=Math.cos(h.yaw),f=dx*fx+dz*fz;s.draft=riding&&v>22&&f>4&&f<34&&Math.abs(dx*fz-dz*fx)<2.8?s.draft+dt:Math.max(0,s.draft-dt*2);
      if(s.draft>1.1){s.draft=0;const m=g.riding!;m.turbo=Math.max(m.turbo,.8);g.emit("boost",m,.6,m.model)}
      const jab=jabs[s.jabs];if(jab&&run>jab[0]){s.jabs++;s.say("duke",jab[1])}
      for(const a of s.fans)if(Math.abs(a.x-h.x)<17&&Math.abs(a.z-h.z)<17)g.crowd.react(a,"cheer",false);
      if(me.d>70){s.mark+=dt;if(s.mark>3&&!s.lines.length){s.mark=-9;s.say("duke",g.crowd.word(["Wrong way, mailbag!","The pier's behind you, genius!","Lost? Adorable."]))}}else s.mark=Math.min(0,s.mark+dt);
      // The line is painted across the start of the pier, so there is room to stop.
      if(h.x>finish&&h.x<300&&Math.abs(h.z+250)<16&&h.y>4&&run>.86)return true;
      if(c.x>finish&&Math.abs(c.z+250)<16&&him.s/total>.86&&gap>0){s.tries++;return "fail"}return false;
    },lost:["Duke wins","He's already measuring it for parking spaces. One more lap?"],fail:(s,g)=>{const c=g.riding&&["car","bike"].includes(specs[g.riding.model].kind)?g.riding:s.go("gold");g.put(c,24,170,0,1.2);if(g.hero.ride!==c.id){if(g.riding)g.riding.driver="";c.loan=true;g.enter(c)}c.driver="hero";Object.assign(g.hero,{x:c.x,y:c.y,z:c.z,yaw:0,vx:0,vz:0})}},
  ]},
  // You stop with room to spare. Duke does not.
  {id:"pier",title:"Pelican Pier",hour:54,pay:0,opens:"The pier, and it earns",steps:[
    {goal:s=>s.game.plan.spots.pierEnd,todo:s=>s.game.cash<5000?"Raise $5,000 for the pier"+short(s,5000):"Sign for Pelican Pier at the end of the pier",begin:(s,g)=>{
      const c=g.vehicle("duke"),h=g.hero;if(!c||!near(h,g.plan.spots.pierEnd,110)){s.flag=1;return}
      const z=h.z>-250?-255.5:-244.5;Object.assign(c,{x:Math.min(c.x>150?c.x:178,h.x-9),z,y:5.4,yaw:Math.PI/2,vx:46,vz:0,vy:0,spin:0,sunk:0,daze:0,driver:"duke",goal:{x:340,z,v:46},left:g.time});
    },tick:(s,g)=>{
      const c=g.vehicle("duke"),d=s.who("duke");
      if(!s.flag&&c){if(c.x<284){c.vx=46;c.vz=0}if(c.x>=284||s.time>3.6){s.flag=1;c.driver="";c.goal=undefined;Object.assign(d,{x:c.x,z:c.z,y:c.y+3,vx:15,vz:0,vy:13});g.fell(d,7);g.emit("blast",{x:c.x,y:6,z:c.z},1,"duke");d.lift=.9;g.speak(d,"THIS WAS ITALIAN LEATHER!",2.6);s.beaten=true;s.say("moxie","The city clerk wants $5,000. Sign here!",3)}}
      if(s.beaten)s.fete.wash(d,s.time);return false;
    },spots:(s,g)=>s.time<4?[]:[{...g.plan.spots.pierEnd,r:g.riding?14:7,ride:true,text:g.cash<5000?"The pier costs $5,000":"Pay $5,000 and sign",go:()=>{
      if(!s.town.trade.buy(s.town.trade.firm("pier"))){g.emit("shut",g.hero);return}if(g.riding)g.leave();s.fete.rush();s.next();
    }}]},
  ]},
];
// Seconds between the first poster and the last.
export const paste=110;
// Where Ferro ties his plane up, off the end of the quay.
// Where the race ends, across the start of the pier.
const finish=190;
const dock:[number,number]=[152,398];
const stage=(s:Story)=>{const b=s.town.trade.books.mango;const n=b.got+Math.floor(b.till);return n>=150?"Collect the till":b.stock?"Sell records for "+cash(150)+" ("+cash(n)+" so far)":"Order more records"};

