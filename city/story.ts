import { Film,type Clip,type Hold,type Look,type Shot } from "./film.ts";
import { idle,type Actor,type Command,type Game,type Vehicle } from "./game.ts";
import { Hunt } from "./hunt.ts";
import type { Block } from "./plan.ts";
import { specs } from "./ride.ts";
import { clamp,wrap,type Point } from "./spatial.ts";
import type { Spot,Town } from "./town.ts";
import { Trail } from "./trail.ts";
import { usual } from "./menu.ts";

// "One More Take". This is only the projector. The ten missions, their words and their sets arrive in `reels`, once the city is open.
export type Place=Point&{y?:number};
export type Air={wet:number;rain:number;fog:number};
export const dry:Air={wet:0,rain:0,fog:0};
// Where a step starts when the game was closed, or the take went wrong: the spot, and what he is riding.
export type Mark=[x:number,z:number,yaw:number,ride?:string,y?:number];
export type Step={
  goal?:(s:Story)=>Place|undefined;todo?:string|((s:Story)=>string);begin?:(s:Story,g:Game)=>void;tick?:(s:Story,g:Game,dt:number)=>boolean|"fail"|void;spots?:(s:Story,g:Game)=>Spot[];
  // A film plays by itself and can be skipped. `end` leaves the world as the film would have.
  film?:Shot[];end?:(s:Story,g:Game)=>void;
  // A step with a mark builds its whole world in `begin`, so the story can always start again from here.
  // A camera that stays put while he plays: beside a ring, behind a counter. The stick still means what it looks like.
  view?:(s:Story,aspect?:number)=>Look|undefined;
  // That camera frames an upright phone by itself.
  tall?:boolean;
  mark?:Mark;lost?:[title:string,text:string];indoors?:boolean;busy?:boolean;
  // He is here on foot, and no vehicle is offered to him.
  foot?:boolean;
  // One word beside the clock, for what it is counting.
  clock?:string;
  // The side games that stay open in this step. Their results are in `town.games.last`, and nothing else opens a panel over them.
  uses?:("air"|"flat"|"buoy"|"sky"|"box"|"bowl"|"patrol")[];
};
export type Mission={id:string;title:string;hour:number;pay:number;opens?:string;
  // What the screen says on the way to `at`. A mission that follows on goes straight from the last one, with nobody moved.
  call?:string;follow?:boolean;
  // It ends in silence: no fanfare, no paper in the air. The "win" it sends has no force in it.
  end?:"quiet";
  // Puts back what the scene took out of the city, for whoever walks out halfway.
  leave?:(g:Game)=>void;
  // Until this step begins nobody in the street has anything to say.
  still?:Step;
  air?:Partial<Air>;song?:string;at:Mark;dress?:(s:Story,g:Game)=>void;steps:Step[]};
// Everything a set puts in the way of feet and wheels, measured from its own middle with its front along +z. The picture of it is in stage.ts.
export type Set3={x:number;z:number;yaw:number;y?:number;blocks?:Block[];
  // Solid only once its `t` is past a half, or only until then: a ramp that comes down.
  open?:Block[];shut?:Block[]};
export type Pose={x:number;y:number;z:number;yaw:number;t:number;on:boolean;born:number;
  // Words on it that can change: the pit board, the big screens.
  text?:string};
export type Line=[who:string,text:string];
// People are the names of everybody who is not one of the ten. Corners are the places nobody is told about.
export type Reels={missions:Mission[];sets:Record<string,Set3>;script:Record<string,Line>;people?:Record<string,string>;corners?:(s:Story)=>Spot[]};
export const count=10;
// The ten who matter: the name on the caption, the clothes, and where to find them between jobs.
export const lead:Record<string,[name:string,kind:string,x:number,z:number,yaw:number]>={
  khan:["Khan","khan",-118,340,1.6],invoice:["Invoice","invoice",-112,340,0],vale:["Vale","vale",44,190,-1.6],moxie:["Moxie","surfer",77.4,-287.6,-1.57],skeet:["Skeet","goon",88,-436,-.6],
  duke:["Duke","suit",-262,-92,1.6],nana:["Nana Bolt","retiree",-268.5,390,3.1],ferro:["Cap Ferro","tourist",118,382,0],gupta:["Mrs. Gupta","gupta",74,-186,1.2],
};
// In front of his own garage, looking at it.
const shop:Mark=[-27,-458,Math.PI];
const near=(a:Point,b:Point,r:number)=>(a.x-b.x)**2+(a.z-b.z)**2<r*r;
// As long as it takes to read, unless somebody has recorded it.
export const length=(text:string)=>clamp(.9+text.length*.052,1.5,6);
// `playing` is the song that can really be heard, told by the loudspeakers. Without music it is nothing at all.
export class Story {
  town:Town;game:Game;pack:Hunt;missions:Mission[]=[];sets:Record<string,Set3>={};script:Record<string,Line>={};voices:Record<string,number>={};
  index:number;again=false;playing?:string;step=0;from=0;time=0;flag=0;takes=1;n:Record<string,number>={};film?:Film;air:Air={...dry};song="";heat=0;track?:number[][];
  done:boolean;started=false;cold=true;failed=false;waited=0;solid=new Map<string,Block[]>();won=0;chasers:Vehicle[]=[];extras=new Set<string>();fleet=new Set<string>();posters=new Set<number>();fans:Actor[]=[];to?:Point&{run?:boolean;v?:number};trail:Trail;serial=0;cuts=0;stale=new Set<string>();
  queue:{id:string;at:number}[]=[];line?:{id:string;who:string;name:string;text:string;until:number};free=0;prompt=false;came?:Vehicle;named=true;dawn=0;told:Record<string,number>={};
  constructor(town:Town,index=0,take=0,done=false){
    const game=this.game=(this.town=town).game;this.pack=new Hunt(game);game.flow.trail=()=>this.way();game.named=new Set(Object.keys(lead));this.index=clamp(index,0,count-1);this.done=done;this.from=take;this.prompt=!done&&(take>0||!index);if(done||index>7)for(let i=0;i<5;i++)this.posters.add(i);
    for(const [id,[name,kind,x,z,yaw]] of Object.entries(lead)){const a=game.person(id,name,kind,x,z,yaw);Object.assign(a,{fixed:true,state:"still",floor:undefined});game.actors.push(a)}
    this.trail=new Trail(game.plan);
  }
  people:Record<string,string>={};corners:(s:Story)=>Spot[]=()=>[];
  // Whoever was halfway through a scene is put back in it, however late this comes. Only a first visitor who has found himself a car keeps it.
  load({missions,sets,script,people={},corners=()=>[]}:Reels,voices:Record<string,number>={}){if(!this.ready&&this.town.hold>=8&&this.game.hero.ride)this.prompt=false;this.people=people;this.corners=corners;this.missions=missions;this.sets=sets;this.script=script;this.voices=voices}
  get ready(){return this.missions.length>0}
  get mission():Mission|undefined{return this.done?undefined:this.missions[this.index]}
  get now():Step|undefined{return this.started?this.mission?.steps[this.step]:undefined}
  // Between scenes the city is his. The next one starts where the crew is waiting, which is never the mark of a later step: that can be up in the clouds.
  get next(){const m=this.mission;if(!m||this.started)return;const [x,z,,,y]=m.at;return {x,z,y}}
  get goal():Place|undefined{return this.film?undefined:this.started?this.now?.goal?.(this):this.next}
  get todo(){const t=this.film?"":this.started?this.now?.todo:this.mission?.call??"";return typeof t==="function"?t(this):t??""}
  get uses(){return this.film?undefined:this.now?.uses}
  // The road is his alone: no side games and no patrol of its own accord.
  get busy(){return !!this.film||!!this.now?.busy||this.chasers.length>0||this.timed}
  get timed(){return this.started&&this.n.left!==undefined}
  // The last safe place to come back to, for the save and for another take.
  get take(){const m=this.mission;return !m||!this.started?this.from:this.safe(this.step)}
  // What a closed page keeps. A film starts again from its first picture: nothing he has won is asked for twice, and nothing he has not seen is missed.
  get kept():{index:number;take:number;done:boolean}{const {index,take,done,step}=this;return this.again?{index:count-1,take:0,done:true}:{index,take:this.film&&!done?step:take,done}}
  // Where he wakes up when he closed the page in a scene that has no mark for him yet, or that he was only shooting again.
  get bed():Mark|undefined{const {index,take,done}=this.kept;return this.again?shop:this.started&&!done&&!take?this.missions[index].at:undefined}
  // While somebody has a line, and on a morning that starts without strangers, the street keeps its jokes to itself.
  get hushed(){const m=this.mission;return !this.quiet||this.started&&!!m?.still&&this.step<m.steps.indexOf(m.still)}
  safe(i:number){const l=this.mission!.steps;i=clamp(i,0,l.length-1);while(i>0&&!l[i].mark)i--;return i}
  who(id:string){return this.game.actor(id)!}
  go(id:string){return this.game.vehicle(id)!}

  // Words. One line at a time, in the order they were asked for.
  text(id:string){return (this.script[id]?.[1]??id).replace(/\{name\}/g,this.town.name)}
  // Whose line it is, as the caption writes it.
  speaker(id:string){const who=this.script[id]?.[0]??"";return who==="max"?this.town.name:lead[who]?.[0]??this.people[who]??this.game.actor(who)?.name??""}
  // A line with a name in it was recorded for one name only.
  voiced(id:string){return id in this.voices&&(this.town.name===usual||!this.script[id]?.[1].includes("{name}"))}
  lasts(id:string){return this.voiced(id)?this.voices[id]:length(this.text(id))}
  // Nobody ever reads out the name of a line that was never written.
  say(id:string,after=.2){if(this.script[id])this.queue.push({id,at:this.game.time+after})}
  // Only if nobody is talking, and not the same thing twice in a while.
  bark(id:string,every=12){const t=this.game.time;if(!this.quiet||t-(this.told[id]??-99)<every)return false;this.told[id]=t;this.say(id,0);return true}
  hush(){this.queue=[]}
  // The talk stops dead, and a line that began in this very tick was never said.
  cut(){const g=this.game;this.queue=[];this.line=undefined;this.free=0;g.events=g.events.filter(e=>e.kind!=="line")}
  get quiet(){return !this.queue.length&&this.game.time>=this.free}
  // Seconds until the last line in the queue has been said.
  due(){const t=this.game.time;let at=Math.max(t,this.free);for(const q of this.queue)at=Math.max(at,q.at)+this.lasts(q.id)+.18;return at-t}
  speak(){
    const g=this.game,q=this.queue[0];if(this.line&&g.time>=this.line.until)this.line=undefined;if(!q||g.time<this.free||g.time<q.at)return;
    this.queue.shift();const who=this.script[q.id]?.[0]??"",text=this.text(q.id),until=g.time+this.lasts(q.id),a=who==="max"?g.zip:g.actor(who);
    this.line={id:q.id,who,name:this.speaker(q.id),text,until};this.free=until+.18;if(a){a.said=until;a.hush=Math.max(a.hush,until+4)}// Anybody too far off to be heard is on the radio, which is in the car with him.
    g.emit("line",a&&near(a,g.eye,60)?a:g.hero,1,text,q.id);
  }

  // People, cars and sets. Everything made here is cleared away by itself.
  put(id:string,x:number,z:number,yaw:number,y?:number,clip?:Clip){
    const g=this.game,a=this.who(id);Object.assign(a,{x,z,yaw,y:y??g.world.floor(x,z,g.world.land(x,z)+1.4),vx:0,vy:0,vz:0,home:{x,z},goal:undefined,look:undefined,state:"still",clip,hold:undefined});return a;
  }
  extra(id:string,name:string,kind:string,x:number,z:number,yaw:number,y?:number,clip?:Clip){
    const g=this.game;if(!g.actor(id)){const a=g.person(id,name,kind,x,z,yaw,0,y);g.actors.push(a)}Object.assign(g.actor(id)!,{fixed:true,floor:undefined,walk:0});this.extras.add(id);return this.put(id,x,z,yaw,y,clip);
  }
  walk(id:string,x:number,z:number,pace=2.2){const a=this.who(id);Object.assign(a,{state:"follow",goal:{x,z},home:{x,z},pace,clip:undefined});return a}
  car(id:string,model:string,x:number,z:number,yaw:number,color="#24304a",y?:number){const g=this.game,c=g.vehicle(id)??g.car(id,model,x,z,yaw,color,y);g.put(c,x,z,yaw,y);c.color=color;c.keep=c.loan=true;c.mate="";this.fleet.add(id);return c}
  // Behind the wheel of something, wherever that is. If it has just been moved he has moved with it.
  ride(id:string){const g=this.game,c=this.go(id),h=g.hero;if(h.ride===id)c.driver="hero";else{if(g.riding)g.riding.driver="";g.enter(c)}Object.assign(h,{x:c.x,y:c.y,z:c.z,yaw:c.yaw});return c}
  // In a film the hero goes where he is told, on foot or at the wheel.
  stroll(x:number,z:number,run=false){this.to={x,z,run}}
  drive(x:number,z:number,v=16){this.to={x,z,v}}
  // What anybody on foot is doing, and what is in their hand. The names are in poses.ts.
  pose(id:string,clip?:Clip,hold?:Hold){Object.assign(this.who(id),{clip,hold})}
  act(clip?:Clip,hold?:Hold){Object.assign(this.game.hero,{clip,hold})}
  place(x:number,z:number,yaw:number,ride?:string,y?:number){
    const t=this.town,g=this.game,h=g.hero;if(t.room)t.exit();if(ride){g.put(this.go(ride),x,z,yaw,y??g.world.floor(x,z,9));this.ride(ride);return}
    if(g.riding){g.riding.driver="";h.ride=""}Object.assign(h,{x,z,yaw,y:y??g.world.floor(x,z,7),vx:0,vy:0,vz:0,state:"foot",ground:true,stun:0,air:0});
  }
  build(name:string){
    const g=this.game,d=this.sets[name],p=Object.assign(g.sets.get(name)??{},{x:d.x,y:d.y??0,z:d.z,yaw:d.yaw,t:0,on:true,born:g.time,text:undefined}) as Pose;this.stale.delete(name);g.sets.set(name,p);this.wall(name);return p;
  }
  // Somewhere else, walls and all.
  move(name:string,to:Partial<Pose>){const p=this.game.sets.get(name);if(p){Object.assign(p,to);this.wall(name)}return p}
  strike(name:string){this.stale.delete(name);this.game.sets.delete(name);this.wall(name)}
  // What is solid is always where the set is. Whoever stands inside a new wall is moved out of it.
  wall(name:string){
    const g=this.game,w=g.city?.world??g.world,old=this.solid.get(name),p=g.sets.get(name),d=this.sets[name],list=d?.blocks&&[...d.blocks,...((p?.t??0)>.5?d.open:d.shut)??[]];if(old)w.remove(old);this.solid.delete(name);if(!p||!list)return;
    const s=Math.sin(p.yaw),c=Math.cos(p.yaw),now=list.map(b=>({...b,x:p.x+b.x*c+b.z*s,z:p.z+b.z*c-b.x*s,yaw:b.yaw+p.yaw,base:b.base+p.y,top:b.top+p.y}));w.add(now);this.solid.set(name,now);
    for(const o of [...g.city?.actors??g.actors,...g.city?.cars??g.cars,g.hero])if(!near(o,p,60)||o===g.hero&&(g.city||g.hero.ride))continue;else for(let i=0;i<4;i++){const h=w.hit(o.x,o.z,"model" in o?1.4:.45,o.y,1.4);if(!h||!now.includes(h.block))break;o.x+=h.nx*(h.depth+.05);o.z+=h.nz*(h.depth+.05)}
  }
  tail(x:number,z:number,yaw:number,model="sedan"){const g=this.game,old=g.cars.find(o=>o.id.startsWith("tail")&&!o.driver&&o.model===model&&!near(o,g.hero,120)),c=old?g.put(old,x,z,yaw):g.car("tail"+this.serial++,model,x,z,yaw,"#24304a");c.driver="goon";this.chasers.push(c);return c}
  // Hired drivers belong to one job and leave with it.
  release(){const g=this.game;for(const c of this.chasers){c.driver="";c.goal=undefined;c.left=g.time;c.home={x:c.x,y:c.y,z:c.z,yaw:c.yaw}}this.chasers=[];this.pack.boxed=0;this.track=this.to=undefined;this.heat=0;for(const a of this.fans)a.until=0;this.fans=[]}
  // After a scene people walk off by themselves. For another take the whole floor is cleared at once.
  clean(cut=false){
    const g=this.game,h=g.hero,far=(p:Point)=>cut||!near(p,h,70);if(cut)for(const c of g.cars)if(c.id.startsWith("tail"))this.fleet.add(c.id);this.release();for(const name of g.sets.keys())this.stale.add(name);
    // Whoever is close enough to be seen leaves on foot.
    const list=g.city?.actors??g.actors,keep=list.filter(a=>{if(!this.extras.has(a.id))return true;if(far(a))return false;Object.assign(a,{fixed:false,state:"stroll",walk:6,clip:undefined,hold:undefined});return true});if(g.city)g.city.actors=keep;else g.actors=keep;this.extras.clear();
    for(const id of this.fleet){const c=g.vehicle(id);if(c&&h.ride===id&&cut){h.ride="";h.state="foot"}else if(!c||h.ride===id)continue;c.driver=c.mate="";c.goal=undefined;c.keep=false;if(far(c)){g.cars=g.cars.filter(o=>o!==c);if(g.city)g.city.cars=g.city.cars.filter(o=>o!==c)}else c.left=g.time;this.fleet.delete(id)}
    for(const [id,[,,x,z,yaw]] of Object.entries(lead)){const a=this.who(id);a.size=undefined;if(far(a)&&far({x,z}))this.put(id,x,z,yaw)}
  }

  // A set is only taken down once nobody can see it.
  sweep(cut=false){for(const name of [...this.stale]){const p=this.game.sets.get(name);if(!p||cut||!near(p,this.game.hero,150))this.strike(name)}}

  // A mission, or the last safe place in one.
  start(step=0,cold=true){
    const m=this.mission!,at=this.safe(step),film=cold&&!!m.steps[step]?.film;this.came=this.game.riding;if(cold)this.cut();this.clean(cold);this.step=at;this.started=true;this.failed=false;this.cold=cold;this.cuts++;this.n={};this.song=m.song??"";this.air={...dry,...m.air};m.dress?.(this,this.game);this.sweep(cold);this.named=!!this.step||this.takes>1;this.begin();
    // A film without a mark plays on from the last one there is, as if everything since had just been won.
    if(film&&at<step){while(this.step<step){this.now!.end?.(this,this.game);this.step++}this.town.bowl=this.film=undefined;this.cut();this.begin()}
  }
  // Any scene can be shot again once they are all in the can. He comes back to the city as he left it, and nobody is paid twice.
  replay(index:number){this.again=true;this.done=false;this.index=index;this.from=0;this.takes=1;this.start()}
  // Back to the shop from a scene that was only being shot again.
  home(){
    const t=this.town,g=this.game,m=this.mission;this.again=this.started=this.failed=false;this.film=g.focus=undefined;this.cut();t.school.clear();t.games.halt();t.bowl=undefined;t.close();this.act();if(t.room)t.exit();
    this.index=count-1;this.step=this.from=0;this.takes=1;this.done=true;this.n={};this.song="";this.air={...dry};this.dawn=8.2;this.cuts++;this.clean(true);this.place(...shop);m?.leave?.(g);
  }
  begin(){
    const s=this.now!,{game}=this;this.flag=this.time=0;this.queue=[];this.to=undefined;this.act();this.film=s.film?new Film(s.film):undefined;s.begin?.(this,game);
    // Another take, or a new visit: whatever is his has gone round the corner.
    if(this.cold&&s.mark){this.place(...s.mark);game.emit("start",game.hero,1,"retry");this.town.aside(game.hero,40,this.came)}this.cold=false;
    this.tidy();
  }
  // What he came in, and whatever else is his, is not in the picture. The first shot gets him out of it, so it moves after that.
  tidy(){const {came}=this,s=this.now!,at=s.indoors?undefined:s.mark??(this.step?undefined:this.mission!.at);if(!came||this.game.hero.ride!==came.id)this.came=undefined;else if(!this.film)return;if(at)this.town.aside({x:at[0],z:at[1],yaw:at[2]},this.step?14:24,came)}
  update(dt:number){
    const g=this.game;this.lead();this.speak();if(this.stale.size&&g.tick%60===0)this.sweep();if(this.won)this.won+=dt;const m=this.mission;if(!m||this.failed)return;
    if(!this.started){
      // The very first scene, and one picked up from a save, start by themselves. The rest wait for him to turn up with nothing else to do.
      const t=this.town,h=g.hero,to=this.next!;if(t.menu||t.room||t.bowl||t.jobs.now||t.games.now)return;
      const here=near(h,to,h.ride?9:4)&&(to.y===undefined||Math.abs(to.y-h.y)<4)&&Math.hypot(h.vx,h.vz)<9;if(this.prompt||here){const cold=this.prompt||this.from>0;this.prompt=false;this.start(this.from,cold)}return;
    }
    this.time+=dt;const s=this.now!,f=this.film;
    // The title goes over the first picture that is clear of black and of other words.
    if(!this.named&&(!f||f.t>.35&&f.dark<.2&&!f.shot?.over&&!f.shot?.card)){this.named=true;this.town.title(m)}
    if(this.film){this.film.step(this,dt);if(this.came)this.tidy();if(this.film.done)this.advance();return}
    if(g.city&&!s.indoors)return;const r=s.tick?.(this,g,dt);if(r==="fail")this.lose();else if(r)this.advance();
  }
  // Nobody is told off for getting it wrong. The director simply wants it again.
  lose(){
    const s=this.now!,g=this.game,[title,text]=s.lost??["Cut!",""];if(this.failed)return;this.failed=true;this.heat=0;this.hush();for(const c of this.chasers)c.goal={x:c.x,z:c.z,v:0};g.emit("fail",g.hero,1,this.mission!.id);
    this.town.open({title,text,rows:[{text:"One more take",act:()=>{this.town.close();this.takes++;this.start(this.take)}}]});
  }
  // What the hero's legs are doing while the film runs.
  legs():Command{const h=this.game.hero,t=this.to;if(!t)return idle;const d=Math.hypot(t.x-h.x,t.z-h.z);
    if(h.ride){const v=Math.hypot(h.vx,h.vz),want=Math.min(t.v??16,Math.sqrt(16*Math.max(0,d-2)));if(d<3){this.to=undefined;return idle}return {...idle,x:clamp(-wrap(Math.atan2(t.x-h.x,t.z-h.z)-h.yaw)*2.4,-1,1),y:v<want?1:v>want+1.5?-1:0,view:h.yaw}}
    if(d<.35){this.to=undefined;return idle}return {...idle,y:Math.min(1,.3+d),sprint:!!t.run&&d>1.5,view:Math.atan2(t.x-h.x,t.z-h.z)}}
  skip(){if(this.film&&this.film.age>.6)this.advance()}
  advance(){
    const m=this.mission!,was=this.now!,t=this.town,g=this.game;if(this.failed)return;const black=this.film?.shots.at(-1)?.card;if(this.film){this.film=g.focus=undefined;this.cuts++;this.cut()}was.end?.(this,g);delete this.n.left;this.step++;if(this.step<m.steps.length){this.begin();return}
    // Behind a black card everybody has had time to go home.
    if(black)for(const [id,[,,x,z,yaw]] of Object.entries(lead))if(this.who(id).state!=="drive")this.put(id,x,z,yaw);
    this.release();this.n={};this.act();g.cash+=this.again?0:m.pay;g.emit("win",g.hero,m.end==="quiet"?0:1,m.id);if(this.again){t.won(m,true);this.home();return}this.index++;this.step=this.from=0;this.takes=1;this.started=false;
    if(this.index>=count){this.index=count-1;this.done=true;this.won=1;g.won=true;t.jobs.done=0;this.song=""}else this.song="";t.won(m,false);if(this.mission?.follow)this.start(0,false);
  }
  // A new visit starts beside whatever the next job needs.
  resume(){const m=this.mission;if(m)this.place(...m.at.slice(0,3) as [number,number,number])}
  // Keeps the way to the goal up to date, for the arrows on the road and for everybody below.
  lead(){const g=this.game;this.trail.step(g.plan,g.hero,g.city?undefined:this.town.goal,g.riding?specs[g.riding.model].kind:"foot",g.time,g.cars)}
  // Where this job runs, so that nobody is put down on it.
  way():number[][]{
    if(this.track)return this.track;const {trail,game}=this;if(!trail.goal)this.lead();return trail.kind==="plane"||!trail.path.length?[]:[game.hero,...trail.path].map(p=>[p.x,p.z]);
  }
  // Everybody on the call sheet, for anyone who wants to count them.
  get crew():Actor[]{return Object.keys(lead).map(id=>this.who(id))}
}
