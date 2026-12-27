import type { Actor,Game,Vehicle } from "./game.ts";
import { Hunt } from "./hunt.ts";
import { along } from "./land.ts";
import { cash } from "./menu.ts";
import type { Line } from "./race.ts";
import { specs } from "./ride.ts";
import type { Air } from "./sky.ts";
import { clamp,type Point } from "./spatial.ts";
import type { Spot,Town } from "./town.ts";
import type { Trail } from "./trail.ts";

// Work he can take or leave. Somebody in the street asks for something, says so while he gets on with it, and pays when it is done.
// Nothing here ever holds him still, moves the camera or stops the city. Getting it wrong costs him one press of the same button.
// How far it still is, where the way there is longer than it looks.
export type Place=Point&{y?:number;far?:number};
export type Step={
  // What he has to do, in one line, and where. No goal means it is up to him.
  todo:string|((m:Missions)=>string);goal?:(m:Missions)=>Place|undefined;begin?:(m:Missions,g:Game)=>void;
  // True when it is done. Words are what went wrong.
  tick?:(m:Missions,g:Game,dt:number)=>boolean|string|void;spots?:(m:Missions,g:Game)=>Spot[];
  // How much of this step is behind him, from 0 to 1.
  part?:(m:Missions)=>number;
  // The side games that run in this step. Nothing else opens over them.
  uses?:("air"|"flat"|"buoy"|"sky"|"box"|"bowl"|"patrol")[];
  // Another go starts here when this is as far as he got, and this puts him back.
  again?:(m:Missions,g:Game)=>void;
};
// Plain values for whoever draws it.
export type Marker={id:string;icon:Icon;title:string;text:string;todo:string;pay:number;again:boolean;
  // On is the one he is doing, and done how much of what it asks for now is behind him. Led is the one the arrow points at.
  on:boolean;led:boolean;at?:Place;far?:number;done:number;place?:[now:number,of:number];
  // Seconds to the start: 0 is go, and -1 is a start that came too early.
  count?:number};
export type Icon="chase"|"flag"|"eye"|"jump"|"boat"|"plane"|"cup"|"rain";
export type Mission={id:string;title:string;who:string;icon:Icon;text:string;ask:string;pay:number;
  // Where it is given out, and where another go starts.
  at:[x:number,z:number,yaw:number,y?:number];
  // The time of day and the weather it would like. The clock only leans towards the first.
  hour?:number;air?:Partial<Air>;steps:Step[];
  // What they have to say about it afterwards, and whether the last stretch was against the clock.
  won:string;timed?:boolean;
  // Puts back whatever it borrowed, however it ends.
  leave?:(m:Missions,g:Game)=>void};
// They are written in gigs.ts, which follows the first picture.
export const gigs:Mission[]=[];
// The people who live here and give out work: name, clothes, where they stand and which way they look.
const drivers:Record<string,string>={courier:"Van driver"};
export const residents:Record<string,[name:string,kind:string,x:number,z:number,yaw:number]>={
  khan:["Khan","khan",-118,340,1.6],moxie:["Moxie","surfer",77.4,-287.6,-1.57],skeet:["Skeet","goon",40.8,-469,-1.2],duke:["Duke","suit",-389,-200,-1.4],
  nana:["Nana Bolt","retiree",-268.5,390,3.1],ferro:["Cap Ferro","tourist",118,382,0],gupta:["Mrs. Gupta","gupta",74,-186,1.2],
};
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
// As long as it takes to read.
export const length=(text:string)=>clamp(.9+text.length*.052,1.5,6);
// The arrows on the road come a moment after the city opens.
export const maps:{Trail?:typeof Trail}={};
export class Missions {
  town:Town;game:Game;pack:Hunt;now?:Mission;step=0;n:Record<string,number>={};time=0;lost?:{mission:Mission;step:number;until:number};done:Set<string>;
  chasers:Vehicle[]=[];extras=new Set<string>();fleet=new Set<string>();heat=0;serial=0;
  // The one the marker points at, and whether the arrows on the road lead there.
  near?:Mission;led=false;asked=0;trail={path:[],kind:""} as unknown as Trail;ways=false;road:Line=[];
  queue:{who:string;text:string;at:number}[]=[];line?:{who:string;name:string;text:string;until:number};free=0;told:Record<string,number>={};
  constructor(town:Town,done:string[]=[]){
    const g=this.game=(this.town=town).game;this.pack=new Hunt(g);this.done=new Set(done);g.flow.trail=()=>this.way();g.named=new Set(Object.keys(residents));
    for(const [id,[name,kind,x,z,yaw]] of Object.entries(residents)){const a=g.person(id,name,kind,x,z,yaw);Object.assign(a,{fixed:true,state:"still",floor:undefined,look:yaw});g.actors.push(a)}
    // Duke's two drivers wait at the wheel, race or no race.
    for(const id of ["rival-a","rival-b"]){const c=g.vehicle(id);if(c)c.driver="goon"}
    this.map();this.find();
  }
  map(){if(!this.ways&&maps.Trail){this.ways=true;this.trail=new maps.Trail(this.game.plan)}}
  get at(){return this.now?.steps[this.step]}
  get goal():Place|undefined{return this.now?this.at?.goal?.(this):this.led&&this.near?this.spot(this.near):undefined}
  get todo(){const t=this.at?.todo;return typeof t==="function"?t(this):t??""}
  get uses(){return this.at?.uses}
  // The road is his alone: no patrol, and no side games of their own accord.
  get busy(){return !!this.now}
  // What the marker at the side of the screen shows: the thing in hand, or the nearest one going.
  get marker():Marker|undefined{
    const m=this.now??this.near;if(!m)return;const on=!!this.now,at=on?this.goal:this.spot(m),h=this.game.hero,{place,of}=this.n;
    return {id:m.id,icon:m.icon,title:m.title,text:m.text,todo:this.todo,pay:this.pay(m),again:this.done.has(m.id),on,led:this.led,at,far:at&&gap(at,h),done:on?clamp(this.at!.part?.(this)??0):0,place:on&&of?[place,of]:undefined,count:this.count};
  }
  get count(){const {count,go,early}=this.n,t=this.game.time;return count>0?Math.min(3,Math.ceil(count)):t-go<.9?0:count===undefined&&t-early<1.8?-1:undefined}
  pay(m:Mission){return this.done.has(m.id)?Math.round(m.pay*.4):m.pay}
  // A press on the marker. It says what the job is and shows the way there, or puts the way there out again. In the middle of one, a second press drops it.
  read(){
    const m=this.now??this.near,t=this.game.time,{jobs}=this.town;
    if(jobs.now){if(t<this.asked)jobs.stop("Job dropped.");else{this.asked=t+4;this.town.tell("Same again to drop this job.",4)}return}
    if(!m)return;
    if(this.now){if(t<this.asked)this.drop();else{this.asked=t+4;this.town.tell(m.title+". "+m.text+" Same again to drop it.",4)}return}
    this.led=!this.led;if(this.led)this.town.tell(m.title+". "+m.text+" "+cash(this.pay(m))+".",7);else this.town.note=undefined;
  }
  spot(m:Mission):Place{const [x,z,,y]=m.at;return {x,z,y}}
  who(id:string){return this.game.actor(id)!}
  go(id:string){return this.game.vehicle(id)!}
  // The nearest one he has not done, or the nearest of all once he has done the lot. It does not change its mind over a few steps.
  find(){
    if(!gigs.length)return;
    const h=this.game.hero,left=gigs.filter(m=>!this.done.has(m.id)),list=left.length?left:gigs,far=(m:Mission)=>gap(this.spot(m),h),best=list.reduce((a,b)=>far(b)<far(a)?b:a);
    if(!this.near||!list.includes(this.near)){this.near=best;this.led=false}else if(!this.led&&far(best)<far(this.near)-40)this.near=best;
  }

  // Words, one line at a time, in the order they were asked for.
  speaker(id:string){return id==="zip"?this.game.zip.name:residents[id]?.[0]??this.game.actor(id)?.name??drivers[id]??""}
  say(who:string,text:string,after=.2){this.queue.push({who,text,at:this.game.time+after})}
  // Only if nobody is talking, and not the same thing twice in a while.
  bark(who:string,text:string,every=14){const t=this.game.time;if(!this.quiet||t-(this.told[text]??-99)<every)return false;this.told[text]=t;this.say(who,text,0);return true}
  get quiet(){return !this.queue.length&&this.game.time>=this.free}
  private speak(){
    const g=this.game,q=this.queue[0],last=this.line;if(last&&g.time>=last.until){const a=g.actor(last.who);if(a?.clip==="talk")a.clip=undefined;this.line=undefined}if(!q||g.time<this.free||g.time<q.at)return;
    this.queue.shift();const until=g.time+length(q.text),a=g.actor(q.who);this.line={who:q.who,name:this.speaker(q.who),text:q.text,until};this.free=until+.18;
    if(a){a.said=until;a.hush=Math.max(a.hush,until+4);if(a!==g.zip&&a.state==="still")a.clip="talk"}
    // Anybody too far off to be heard is on the phone.
    g.emit("line",a&&gap(a,g.hero)<60?a:g.hero,1,q.text,q.who);
  }

  // Whoever rides with him gets out by the door on the pavement side, and only once the car stands still.
  out:{id:string;car:string}[]=[];
  alight(c:Vehicle,id:string){this.out.push({id,car:c.id})}
  private doors(){
    const g=this.game;this.out=this.out.filter(({id,car})=>{
      const c=g.vehicle(car);if(!c||c.mate!==id&&c.driver!==id)return false;if(Math.hypot(c.vx,c.vz)>2.2&&gap(c,g.hero)<90)return true;
      const far=specs[c.model].r+.75,k=[-1,1].find(k=>!g.world.hit(c.x+Math.cos(c.yaw)*far*k,c.z-Math.sin(c.yaw)*far*k,.36,c.y+.1,1.6,.6))??1;if(c.mate===id)c.mate="";else c.driver="";
      const a=this.put(id,c.x+Math.cos(c.yaw)*far*k,c.z-Math.sin(c.yaw)*far*k,c.yaw+k*1.2,undefined,c.y+.05);c.board={...g.door(c,a,true),who:""};g.emit("door",c,.6,c.model);return false;
    });
  }
  // People and cars. Whatever is made here goes away by itself, once nobody can see it go.
  put(id:string,x:number,z:number,yaw:number,clip?:Actor["clip"],y?:number){
    const g=this.game,a=this.who(id);return Object.assign(a,{x,z,yaw,look:yaw,y:y??g.world.floor(x,z,g.world.land(x,z)+1.4),vx:0,vy:0,vz:0,home:{x,z},goal:undefined,state:"still",clip});
  }
  extra(id:string,name:string,kind:string,x:number,z:number,yaw:number,clip?:Actor["clip"]){const g=this.game;if(!g.actor(id))g.actors.push(g.person(id,name,kind,x,z,yaw));Object.assign(g.actor(id)!,{fixed:true,floor:undefined,walk:0});this.extras.add(id);return this.put(id,x,z,yaw,clip)}
  walk(id:string,to:Point,pace=1.5){Object.assign(this.who(id),{state:"follow",goal:{x:to.x,z:to.z},pace,clip:undefined})}
  // A car for this job only.
  car(id:string,model:string,x:number,z:number,yaw:number,color:string){const g=this.game,c=g.vehicle(id)??g.car(id,model,x,z,yaw,color);g.put(c,x,z,yaw);c.color=color;c.keep=c.loan=true;c.mate="";this.fleet.add(id);return c}
  // Something that is always parked here. If he left it across town it is back in its place.
  lend(id:string,far=26){
    const g=this.game,c=this.go(id),p=g.plan.parked.find(p=>p.id===id)!;c.loan=true;if(g.hero.ride===id)return c;c.driver=c.mate="";
    if(c.sunk||c.wing?.dead||gap(c,p)>far||Math.abs(c.y-(p.y??c.y))>2)g.put(c,p.x,p.z,p.yaw,p.y);return c;
  }
  // Behind the wheel, wherever that is.
  ride(id:string){const g=this.game,c=this.go(id),h=g.hero;if(h.ride!==id){if(g.riding)g.leave();g.enter(c)}c.driver="hero";Object.assign(h,{x:c.x,y:c.y,z:c.z,yaw:c.yaw});return c}
  // Somebody after him, from round a corner.
  tail(count:number,model="sedan"){
    const g=this.game,h=g.hero,roads=g.plan.tracks.filter(t=>t.way.traffic).flatMap(t=>Array.from({length:Math.floor(t.length/16)},(_,i)=>along(t,8+i*16))).filter(p=>gap(p,h)>60).sort((a,b)=>gap(a,h)-gap(b,h));
    const from=this.chasers.length;
    for(const p of roads){
      if(this.chasers.length>=count)break;if(!g.flow.unseen(p.x,p.z,p.yaw)&&gap(p,h)<200||g.cars.some(c=>gap(c,p)<8))continue;
      const id="tail"+this.serial++,c=this.car(id,model,p.x,p.z,Math.cos(p.yaw-Math.atan2(h.x-p.x,h.z-p.z))<0?p.yaw+Math.PI:p.yaw,"#24304a");c.driver="goon";c.loan=false;this.chasers.push(c);
    }
    return this.chasers.slice(from);
  }
  // They pull over and think about their lives.
  release(){for(const c of this.chasers)c.goal={x:c.x+Math.sin(c.yaw)*14,z:c.z+Math.cos(c.yaw)*14,v:0};this.chasers=[];this.pack.boxed=0;this.heat=0}
  // Whatever is left over from a job is taken away, and everybody walks home, all of it out of sight.
  private tidy(){
    const g=this.game,h=g.hero,seen=(p:Point)=>gap(p,h)<16||gap(p,h)<150&&!g.flow.hidden(p.x,p.z,150);if(g.city)return;
    for(const id of this.fleet){const c=g.vehicle(id);if(!c){this.fleet.delete(id);continue}if(h.ride===id||seen(c))continue;g.cars=g.cars.filter(o=>o!==c);this.fleet.delete(id)}
    for(const id of this.extras){const a=g.actor(id);if(!a||!seen(a)){g.actors=g.actors.filter(o=>o!==a);this.extras.delete(id)}}
    // What has a place of its own goes back to it.
    for(const p of g.plan.parked){const c=p.id?g.vehicle(p.id):undefined;if(c&&c.driver&&c.driver!=="hero"&&!seen(c)&&!seen(p))g.put(c,p.x,p.z,p.yaw,p.y).mate=""}
    for(const [id,[,,x,z,yaw]] of Object.entries(residents)){const a=this.who(id);if(a.role)continue;const sits=g.cars.some(c=>c.driver===id||c.mate===id);if(!sits&&(gap(a,{x,z})>1||a.state==="drive")&&!seen(a)&&!seen({x,z}))this.put(id,x,z,yaw)}
  }

  // One begins, from the top or from the last place he can be put back to.
  start(m:Mission,from=0,again=false){
    const t=this.town,g=this.game;this.queue=[];t.note=undefined;this.release();this.lost=undefined;this.now=m;this.near=m;this.led=false;this.n={};this.step=from;t.games.halt();t.games.calm=false;t.games.due=0;
    if(again){const back=m.steps[from].again;if(back)back(this,g);else{const [x,z,yaw,y]=m.at;if(g.riding)g.leave();Object.assign(g.hero,{x,z,yaw,y:y??g.world.floor(x,z,g.world.land(x,z)+1.4),vx:0,vy:0,vz:0,state:"foot",ground:true,stun:0,air:0})}}
    g.emit("start",g.hero,.7,again?"retry":"mission");this.begin();
  }
  private begin(){this.time=0;this.at!.begin?.(this,this.game)}
  private end(){const m=this.now!,g=this.game;this.now=this.town.games.due=undefined;this.release();this.queue=[];m.leave?.(this,g);this.n={}}
  // Nobody tells him off. A word about it, and the same button for another go.
  lose(why:string){
    const m=this.now!,g=this.game;let step=this.step;while(step&&!m.steps[step].again)step--;this.end();this.lost={mission:m,step,until:g.time+14};g.emit("fail",g.hero,1,m.id);this.town.tell(why,4);
  }
  win(){
    const m=this.now!,g=this.game,more=this.town.games.due??0,pay=this.pay(m)+more,s=Math.floor(this.time),took=m.timed?" in "+Math.floor(s/60)+":"+String(s%60).padStart(2,"0"):"";this.end();this.done.add(m.id);g.cash+=pay;g.emit("win",g.hero,1,m.id);g.crowd.witness("cheer",g.hero.x,g.hero.z,40,2);this.town.tell(m.title+" done"+took+". "+cash(pay)+(more?", "+cash(more)+" of it a bonus.":"."),5);this.say(m.who,m.won,1.2);this.near=undefined;this.find();
  }
  drop(){if(this.now){this.end();this.town.tell("Dropped. It is there whenever you want it.",3)}}
  update(dt:number){
    const g=this.game;this.map();this.trail.step?.(g.plan,g.hero,g.city?undefined:this.town.goal,g.riding?specs[g.riding.model].kind:"foot",g.time,g.cars);this.speak();if(this.out.length)this.doors();
    if(this.lost&&g.time>this.lost.until)this.lost=undefined;if(g.tick%30===0){if(!this.now){this.tidy();this.find()}}
    const s=this.at;if(!s||g.city)return;this.time+=dt;const r=s.tick?.(this,g,dt);if(typeof r==="string")this.lose(r);else if(r){this.step++;if(this.step<this.now!.steps.length)this.begin();else this.win()}
  }
  // Everything E could do about it from here.
  spots():Spot[]{
    const g=this.game,h=g.hero,{lost}=this;if(this.now)return this.at!.spots?.(this,g)??[];if(this.town.jobs.now)return [];
    const again:Spot[]=lost?[{x:h.x,z:h.z,r:1,now:true,text:"Try again",go:()=>this.start(lost.mission,lost.step,true)}]:[];
    return again.concat(gigs.filter(m=>gap(this.spot(m),h)<12).sort((a,b)=>+this.done.has(a.id)-+this.done.has(b.id)).map(m=>({...this.spot(m),r:g.riding?9:3,ride:true,text:m.ask,go:()=>this.start(m)})));
  }
  // The way he is going, so that nobody is put down on it.
  way():number[][]{
    const {trail,game:g}=this;if(!trail.goal)trail.step?.(g.plan,g.hero,g.city?undefined:this.town.goal,g.riding?specs[g.riding.model].kind:"foot",g.time,g.cars);
    return trail.kind==="plane"||!trail.path.length?[]:[g.hero,...trail.path].map(p=>[p.x,p.z]);
  }
}
