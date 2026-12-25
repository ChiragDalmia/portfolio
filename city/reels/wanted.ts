import type { Clip,Hold,Look,Shot } from "../film.ts";
import type { Event,Game } from "../game.ts";
import { angle,clamp,mix,wrap,type Point } from "../spatial.ts";
import type { Mission,Step,Story } from "../story.ts";
import type { Spot } from "../town.ts";
import { gap,near,spot } from "./kit.ts";

// Scene 10. Three weeks on, and the morning is soft. Nothing here can be lost, and nothing is on a clock.
const half=Math.PI,door={x:-30.9,z:-466},rope={x:-27.95,z:-466.1},back={x:-27.6,z:-460.4},read={x:-27,z:-463.4},high=1.32;
// Where the sign hangs after each pull: across, up, and how far it leans. A half is level. It stays the way it is after the last one.
const hung:[number,number,number][]=[[-24.25,1.84,.5],[-25.9,3.0,.62],[-27.2,4.15,.36],[-28.6,5.2,.565]];
// The road the taxi takes, at a walking pace, and where it thinks the kerb is.
const lane:Point[]=[{x:20,z:-441},{x:2,z:-441},{x:-14,z:-441.4},{x:-20.4,z:-443},{x:-23.6,z:-446.6},{x:-24.7,z:-451},{x:-24.7,z:-456},{x:-24.2,z:-461.3}],parked={x:-24.2,z:-461.3,yaw:half-.3};
const long=lane.slice(1).reduce((s,p,i)=>s+gap(p,lane[i]),0);
// Metres along the lane at a time: up to the kerb, not over it, back, and once more with feeling.
const drives:[number,number][]=[[0,0],[5,34],[7.2,43],[10.8,long-3],[11.6,long-2],[12.3,long-2],[13.6,long-3.6],[14.2,long-3.6],[15.4,long]];
type Post=[x:number,z:number,yaw?:number,clip?:Clip,hold?:Hold];
// Where everybody ends up. Each of them has decided what the job is.
const posts:Record<string,Post>={
  skeet:[-23,-466.75,0,"lean"],moxie:[-27.2,-455.4,half,"look"],pip:[-25.3,-466.3,.5,"phone","phone"],duke:[-29.5,-465.5,.1,"arms"],nana:[-30.3,-468.1,half,"look","wrench"],ferro:[-32.7,-466.2,.6,"look","cup"],invoice:[-21.9,-464.7,-1.1,"arms"],
};
const order=["skeet","moxie","pip","duke","nana","ferro","invoice"],names:Record<string,string>={skeet:"Skeet",moxie:"Moxie",pip:"Pip",duke:"Duke",nana:"Nana Bolt",ferro:"Cap Ferro",invoice:"Invoice"};
// Round the clapperboard, and later waving under the sign.
const ring:Record<string,Post>={skeet:[-23.4,-465.8],moxie:[-29.6,-462],pip:[-25.1,-466],duke:[-29.3,-465.7],nana:[-30.6,-464.4],ferro:[-31.8,-465.6,undefined,undefined,"cup"],invoice:[-23.2,-463.9],khan:[-25.1,-463.9],landlady:[-32.8,-463.4,undefined,undefined,"cup"]};
const wave:Record<string,Post>={skeet:[-24.4,-463.2,.2,"cheer"],moxie:[-27.4,-461.6,.3,"wave"],pip:[-25.8,-462.4,.3,"wave"],duke:[-28.8,-465.4,.2,"salute"],nana:[-29.4,-462.6,.4,"arms","wrench"],ferro:[-31,-463.6,.5,"wave"],invoice:[-23.2,-464.6,-.1,"bow"],landlady:[-32.8,-464.4,.6,"wave"]};

// Something to do with his hands, on his feet. It comes before anything else that is close by.
const hand=(p:Point&{y?:number},text:string,go:()=>void,r:number)=>(s:Story,g:Game):Spot[]=>g.riding?[]:spot(p,text,go,r,true)(s,g);
// What everybody is on their way to. They walk there, and settle.
type Day={to:Record<string,Post>;stuck:Record<string,number>};
const days=new WeakMap<Story,Day>(),day=(s:Story)=>{let d=days.get(s);if(!d)days.set(s,d={to:{},stuck:{}});return d};
const send=(s:Story,id:string,p:Post,pace=1.9)=>{day(s).to[id]=p;day(s).stuck[id]=0;const a=s.who(id);if(gap(a,{x:p[0],z:p[1]})>1.25){s.walk(id,p[0],p[1],pace);a.hold=p[4]}};
const stand=(s:Story,id:string,p:Post)=>{day(s).to[id]=p;s.put(id,p[0],p[1],p[2]??angle({x:p[0],z:p[1]},s.game.hero),undefined,p[3]).hold=p[4]};
// These three have a panel of their own, and it stays shut this morning.
const traders=new Set(["moxie","nana","ferro"]);
function settle(s:Story,g:Game,dt:number){
  const {to,stuck}=day(s);
  for(const id in to){
    const a=g.actor(id),p=to[id],at={x:p[0],z:p[1]};if(!a||a.state==="down"||a.state==="drive")continue;const d=gap(a,at),k=Math.min(1,dt*3.2);
    if(d>1.25&&a.state==="follow"&&(stuck[id]=(stuck[id]??0)+dt)<11)continue;
    if(d>1.25&&stuck[id]<11){s.walk(id,at.x,at.z,1.9);continue}
    const now=traders.has(id)?"chat":"still";if(a.state!==now)Object.assign(a,{state:now,until:1e12,goal:undefined,vx:0,vz:0});
    a.x+=(at.x-a.x)*k;a.z+=(at.z-a.z)*k;a.home=at;const yaw=p[2]??angle(a,g.hero);a.yaw+=wrap(yaw-a.yaw)*Math.min(1,dt*5);if(now==="chat")a.goal={x:a.x+Math.sin(yaw)*9,z:a.z+Math.cos(yaw)*9};if(d<.3){a.clip=p[3];a.hold=p[4]}
  }
}
// A sound with a name. The sound desk knows it, and without one nothing happens.
const cue=(g:Game,at:Point&{y:number},force:number,name:string)=>g.emit("cue" as Event["kind"],at,force,name);

// The forecourt as it stands at each part of the morning, for whoever starts there cold.
const At={shut:0,open:1,hung:2,met:3,parked:4,board:5};
function shop(s:Story,g:Game,at:number){
  for(const n of ["garage","kerb","shutter","sign"])if(!g.sets.has(n)||s.stale.has(n))s.build(n);
  s.move("shutter",{t:at>=At.open?1:0});const [x,y,t]=hung[at>=At.hung?3:0];s.move("sign",{x,y,t});
  if(!g.actor("landlady"))s.extra("landlady","Landlady","retiree",-39.2,-463.2,1.4);stand(s,"landlady",[-39.2,-463.2,1.4,undefined,"cup"]);
  if(at>=At.met){if(!g.actor("pip"))s.extra("pip","Pip","skater",-25,-466,0);for(const id of order)stand(s,id,posts[id])}
  if(at>=At.parked){cab(s,g,parked.x,parked.z,parked.yaw);stand(s,"khan",[-25.9,-462.2,-.6])}
  if(at>=At.board){easel(s);trolley(s,-29.7,-463.8,.5,false);for(const id in ring)stand(s,id,ring[id])}
  // The town has parked where it likes all week. Not today.
  for(const c of [...g.cars])if(c.driver!=="hero"&&c.id!=="cab"&&c.id!=="camper"&&c.x>-41&&c.x<-19&&c.z>-468&&c.z<-436){if(c.driver==="npc")g.respawn(c);else Object.assign(g.put(c,-8,-468+(s.n.cars=(s.n.cars??0)+1)*2.4,half/2),{keep:c.keep})}
}
const cab=(s:Story,g:Game,x:number,z:number,yaw:number)=>{const c=s.car("cab","taxi",x,z,yaw,"#f2c22b");void g;return c};
const easel=(s:Story)=>{s.build("clapper");return s.move("clapper",{y:high})};
const trolley=(s:Story,x:number,z:number,yaw:number,on:boolean)=>{if(!s.game.sets.has("tenth")||s.stale.has("tenth"))s.build("tenth");return s.move("tenth",{x,z,yaw,on,y:s.game.world.floor(x,z,2)})};
// If he wanders off, somebody asks. In turn, and never two at once.
function wait(s:Story,g:Game,who:number[]){if(gap(g.hero,door)<34||!s.quiet||g.time-(s.told.wait??=g.time-11)<17)return;s.told.wait=g.time;s.n.wait=(s.n.wait??0)+1;s.say("wanted-wait-"+who[(s.n.wait-1)%who.length],0)}
// Whatever he came in stays out of the picture, and he starts on his feet.
function arrive(s:Story,g:Game){const c=g.riding;s.place(-23.6,-447,half);if(c&&c.id!=="cab")g.put(c,-7,-444,half/2).left=g.time}

const morning:Shot[]=[
  {for:.7,fade:"black",from:()=>[-18,4.4,-445,-28.5,3.4,-467,46],begin(s,g){arrive(s,g);shop(s,g,At.shut)}},
  {for:4,fade:"in",over:"Three weeks later",from:()=>[-13.5,4.6,-441.5,-28.5,3.2,-466,40],to:()=>[-17,3.6,-446,-29,3.2,-466,38],begin(s){s.stroll(-29.8,-461.4)}},
  {for:3.2,from:()=>[-34.6,2.1,-461.2,-30.2,2.5,-466.6,50],to:()=>[-34,2.2,-460.6,-29.4,2.7,-466.6,48],begin(s,g){if(gap(g.hero,door)>7)s.place(-30.2,-459.6,half);s.stroll(-30.6,-464.4);s.act(undefined,"keys")}},
];
const opening:Step={film:morning,end(s,g){if(gap(g.hero,door)>4)s.place(-30.6,-464.4,half);shop(s,g,At.shut);s.act()}};

// It sticks, as everything here does. Then it goes all at once.
const lift:Step={
  mark:[-30.6,-463.2,half],todo:"Open the shutter",goal:()=>door,
  begin(s,g){if(s.cold)shop(s,g,At.shut);s.n.lift=0;s.n.up=0},
  spots(s,g){const n=s.n.lift;if(n>1||n===1&&s.n.up)return [];return hand({...door,y:high},n?"Lift it again":"Lift the shutter",()=>{s.n.lift++;s.n.up=.001;g.hero.yaw=half;s.act("reach");cue(g,{...door,y:2},.5,"door");g.emit("shut",{...door,y:1.4},.5)},2.6)(s,g)},
  tick(s,g,dt){
    settle(s,g,dt);wait(s,g,[3]);const p=g.sets.get("shutter")!,{n}=s;if(!n.up)return;n.up+=dt;const t=n.up;
    if(n.lift===1){
      // Up a hand's breadth, a good shake, and down again.
      p.t=t<.35?t/.35*.13:t<1.1?.13+Math.sin(t*46)*.012:Math.max(0,.13-(t-1.1)*1.1);
      if(p.t===0&&t>1.1){n.up=0;s.act();g.emit("shut",{...door,y:1.4},1);cue(g,{...door,y:1.4},.8,"door");s.say("wanted-open-1",.35);s.say("wanted-open-2",.3)}return;
    }
    const k=clamp((t-.12)/.42);p.t=k<1?k*k:1+Math.max(0,.05-(t-.54)*.2)*Math.abs(Math.sin(t*19));
    if(k===1&&!n.bang){n.bang=1;s.move("shutter",{t:1});g.emit("crash",{x:door.x,y:3.8,z:-467},.25,"door");cue(g,{...door,y:2},1,"door");for(let i=-2;i<3;i++)g.emit("land",{x:door.x+i,y:high,z:-466.8},.8);s.act("look")}
    if(t>1.7&&s.quiet){p.t=1;s.act();return true}
  },
};

// Three pulls on a rope, and it is up. Level is another matter.
const hang:Step={
  mark:[-28.6,-464.4,half],todo:"Hang the sign",goal:()=>rope,
  begin(s,g){if(s.cold)shop(s,g,At.open);s.n.pull=0;s.n.up=0},
  spots(s,g){return s.n.pull>2||s.n.up?[]:hand({...rope,y:high},["Pull the rope","Pull again","One more pull"][s.n.pull],()=>{s.n.pull++;s.n.up=.001;g.hero.yaw=half;s.act("reach");g.emit("swing",g.hero,.4);cue(g,g.hero,.5,"whoosh")},2.4)(s,g)},
  tick(s,g,dt){
    settle(s,g,dt);wait(s,g,[3]);const {n}=s;if(!n.up)return;n.up+=dt;const i=n.pull,k=clamp(n.up/.85),e=1-(1-k)**3,[a,b]=[hung[i-1],hung[i]],bob=Math.sin(n.up*13)*Math.exp(-n.up*3.4);
    Object.assign(g.sets.get("sign")!,{x:mix(a[0],b[0],e),y:mix(a[1],b[1],e)+bob*.05,t:mix(a[2],b[2],e)+bob*.09});
    if(k===1&&!n["knock"+i]){n["knock"+i]=1;g.emit("shut",{x:b[0],y:b[1],z:-466.6},.5)}
    if(n.up>(i>2?1.5:.95)){n.up=0;s.act();const [x,y,t]=b;Object.assign(g.sets.get("sign")!,{x,y,t});if(i>2)return true}
  },
};
const straight:Step={
  todo:"Step back and look",goal:()=>back,
  tick(s,g,dt){settle(s,g,dt);wait(s,g,[3]);return g.hero.state==="foot"&&near(g.hero,back,1.9)&&g.hero.z>-463},
};
// The line behind him, one and a bit metres apiece.
const slot=(i:number):Post=>[-27.4+Math.sin(i*2.2)*.22,-458.5+i*1.18,half];
function queue(s:Story,from=0,cold=true){
  if(!s.game.actor("pip"))s.extra("pip","Pip","skater",...slot(2).slice(0,2) as [number,number],half);
  for(const [i,id] of order.slice(from).entries()){const [x,z]=slot(i);if(cold)stand(s,id,[x,z,half,undefined,id==="skeet"?"clipboard":undefined]);else send(s,id,[x,z,i?half:undefined])}
}
const crooked:Step={
  film:[
    // The trailer has this one: the sign, and the man under it.
    {for:4.8,say:["wanted-sign-1"],from:()=>[-26.5,1.75,-456.9,-28.5,4.3,-466.5,42],to:()=>[-26.9,1.95,-457.5,-28.5,4.5,-466.5,38],begin(s,g){s.place(back.x,back.z,half);s.act("look");s.hush();shop(s,g,At.hung);void g}},
    {for:3.4,from:()=>[-29.6,6.2,-466.2,-27.5,2.2,-455.6,46],to:()=>[-29.2,5.6,-465.8,-27.4,2.2,-455.2,46],begin(s,g){s.place(back.x,back.z,half);s.act("arms");queue(s);for(const id of order)if(id!=="invoice")s.pose(id,"look",g.actor(id)!.hold)},tick(s,g,t){if(t>1.9)g.hero.yaw+=wrap(0-g.hero.yaw)*.09;if(t>1.9)s.act()}},
    {for:2.2,from:()=>[-25.3,2.9,-463.4,-27.5,2.5,-456.4,44],begin(s,g){g.hero.yaw=0;s.act();for(const id of order)s.pose(id,undefined,g.actor(id)!.hold);s.pose("moxie","wave")}},
  ],
  end(s,g){s.place(back.x,back.z,0);shop(s,g,At.hung);queue(s);s.act()},
};
// One at a time. Each says their piece and goes to work.
const meet:Step={
  mark:[-27.6,-460.4,0],todo:s=>s.n.done?"":"Talk to the queue",goal:s=>s.n.done?undefined:{x:slot(0)[0],z:slot(0)[1]},
  begin(s,g){if(s.cold){shop(s,g,At.hung);queue(s)}s.n.head=0;s.n.busy=0;s.n.done=0},
  spots(s,g){const id=order[s.n.head],a=id&&g.actor(id);return !a||s.n.busy||gap(a,{x:slot(0)[0],z:slot(0)[1]})>1.1?[]:hand({x:a.x,z:a.z,y:high},(s.n.head?"Next: ":"Talk to ")+names[id],()=>{s.n.busy=.001;g.hero.yaw=angle(g.hero,a);s.say("wanted-queue-"+(s.n.head+1),0);if(id==="invoice")s.say("wanted-queue-8",.45)},2.8)(s,g)},
  tick(s,g,dt){
    settle(s,g,dt);const {n}=s;if(!n.done)wait(s,g,[1,2,4]);
    if(n.busy){n.busy+=dt;const id=order[n.head];if(id==="nana"&&n.busy>.3)s.pose(id,"point","wrench");if(id==="ferro"&&n.busy>.2)s.pose(id,"look");
      if(n.busy>.5&&s.quiet){n.busy=0;send(s,id,posts[id]);n.head++;if(n.head<order.length)queue(s,n.head,false);else{n.done=.001;camper(s,g)}}}
    if(n.done){n.done+=dt;return away(s,g,n.done)}
  },
};
// Hank and Della, on their way at last.
function camper(s:Story,g:Game){const c=s.car("camper","camper",19,-440.6,-half/2,"#2fa6a0");c.driver="hank";c.vx=-13;if(!g.sets.has("load"))s.build("load")}
function away(s:Story,g:Game,t:number){
  const c=g.vehicle("camper");if(!c)return true;c.driver="";const v=13;Object.assign(c,{vx:-v,vz:0,yaw:-half/2,z:-440.6,spin:0});s.move("load",{x:c.x-.2,y:c.y+2.62,z:c.z,yaw:c.yaw});
  for(const [i,at] of [.2,.55,1.9].entries())if(t>at&&!s.n["honk"+i]){s.n["honk"+i]=1;g.emit("honk",c,1,"camper")}
  if(c.x<4&&!s.n.della){s.n.della=1;s.say("wanted-queue-9",0);for(const id of order)if(g.actor(id)?.state==="still")s.pose(id,"wave",g.actor(id)!.hold)}
  if(c.x<-62){gone(s,g);return true}
}
const gone=(s:Story,g:Game)=>{s.strike("load");g.cars=g.cars.filter(c=>c.id!=="camper");s.fleet.delete("camper");for(const id of order){const a=g.actor(id);if(a)a.clip=day(s).to[id]?.[3]}};

// Everybody hears it before they see it.
const along=(d:number)=>{for(let i=1;i<lane.length;i++){const a=lane[i-1],b=lane[i],l=gap(a,b);if(d<=l||i===lane.length-1)return {x:mix(a.x,b.x,d/l),z:mix(a.z,b.z,d/l),yaw:angle(a,b)};d-=l}return {...lane[0],yaw:0}};
const way=(t:number)=>{for(let i=1;i<drives.length;i++){const [a,b]=[drives[i-1],drives[i]];if(t<b[0]){const k=(t-a[0])/(b[0]-a[0]),e=i===1?k:i===2||i===3?k:k*k*(3-2*k);return mix(a[1],b[1],e)}}return long};
const khan:Step={
  mark:[-28.4,-461,0],todo:s=>s.n.met?"":"Go and meet the taxi",goal:s=>s.n.met?undefined:s.go("cab")??back,
  begin(s,g){if(s.cold){shop(s,g,At.met);gone(s,g)}const c=cab(s,g,lane[0].x,lane[0].z,-half/2);c.driver="khan";s.n.go=0;s.n.met=0;s.n.out=0},
  spots(s,g){const a=g.actor("khan")!;return !s.n.out||s.n.met||s.n.out<1.4?[]:hand({x:a.x,z:a.z,y:high},"Talk to Khan",()=>{s.n.met=.001;for(const i of [1,2,3])s.say("wanted-taxi-"+i,i>1?.35:0)},3)(s,g)},
  tick(s,g,dt){
    settle(s,g,dt);const {n}=s,c=s.go("cab"),h=g.hero;if(!n.met)wait(s,g,[3,1,2]);
    if(!n.out){
      // He stops for anybody in the road, and tells them so.
      const f={x:Math.sin(c.yaw),z:Math.cos(c.yaw)},ahead=(h.x-c.x)*f.x+(h.z-c.z)*f.z,side=Math.abs((h.x-c.x)*f.z-(h.z-c.z)*f.x),stop=ahead>0&&ahead<6&&side<1.8&&n.go<15.4;
      if(stop){if(g.time-(s.told.beep??-9)>2.4){s.told.beep=g.time;g.emit("honk",c,.8,"taxi")}Object.assign(c,{vx:c.vx*.85,vz:c.vz*.85})}
      else{
        n.go+=dt;const d=way(n.go),p=along(d),q=along(Math.min(long,d+1.6)),last=clamp((d-(long-5))/5),yaw=wrap(mix(0,wrap(parked.yaw-angle(p,q)),last*last)+(d>long-1.7?along(long-.1).yaw:angle(p,q))),k=Math.min(1,dt*7);
        c.vx=(p.x-c.x)*6+(p.x-(n.px??p.x))/dt*.9;c.vz=(p.z-c.z)*6+(p.z-(n.pz??p.z))/dt*.9;c.yaw+=wrap(yaw-c.yaw)*k;c.spin=0;n.px=p.x;n.pz=p.z;
      }
      for(const [i,at] of [.15,1,4.6,11.8,15].entries())if(n.go>at&&!n["beep"+i]){n["beep"+i]=1;g.emit("honk",c,[1,.8,1,.5,.35][i],"taxi")}
      if(n.go>11.5&&!n.bump){n.bump=1;g.emit("shut",c,1);cue(g,c,.5,"tyre")}
      if(n.go>16.2){n.out=.001;Object.assign(c,{vx:0,vz:0,driver:"",keep:true,yaw:parked.yaw});g.put(c,parked.x,parked.z,parked.yaw);c.keep=true;g.emit("door",c,.8,"taxi");s.put("khan",-25.5,-460.4,-1.2);send(s,"khan",[-26,-461.4,undefined])}
      return;
    }
    n.out+=dt;if(n.met){n.met+=dt;if(n.met>.6&&s.quiet)return true}
  },
};

// The bill, read aloud and to the end, by a man who has never done that before.
const page=(s:Story,t:number)=>{if(!s.game.sets.has("account"))s.build("account");s.move("account",{x:-25.72,z:-463.2,y:high,yaw:.35,t})};
const cast=(s:Story)=>{
  s.place(-27.3,-462,1.9);stand(s,"khan",[-25.75,-463.55,.35,"read","bill"]);stand(s,"invoice",[-23.9,-464.4,-1.1,"arms"]);stand(s,"moxie",[-28.3,-460.6,2.3]);stand(s,"skeet",[-23,-466.75,-.4,"lean"]);for(const id of ["pip","duke","ferro"])stand(s,id,[posts[id][0],posts[id][1],undefined,undefined,posts[id][4]]);stand(s,"nana",[-30.4,-465.2,1.4,"arms"]);
};
const mouth=(s:Story,g:Game)=>{const a=s.who("khan");if(Math.sin(g.time*2.6)>-.4)a.said=Math.max(a.said,g.time+.1)};
const roll=(s:Story,g:Game,t:number)=>{const k=clamp(t/4.4),e=1-(1-k)**2;trolley(s,mix(-28.9,-29.7,k*k),mix(-447,-463.8,e),half+.5*k*k+Math.sin(t*5)*.05*(1-k),true);if(k<1&&g.tick%24===0)cue(g,{x:-29,y:1.4,z:mix(-447,-463.8,e)},.35,"trolley")};
const bill:Step={
  film:[
    // Nobody has breathed out since page one.
    {for:3.1,from:()=>[-22.4,2.5,-458.4,-25.9,2.2,-464,46],to:()=>[-23,2.4,-459,-25.9,2.2,-464,44],begin(s,g){cast(s);page(s,0);cue(g,s.who("khan"),1,"paper")},tick:mouth},
    {for:1.5,from:()=>[-24.9,2.75,-462.1,-25.75,2.72,-463.6,34],tick:mouth},
    {for:1.4,from:()=>[-25.9,2.7,-462.6,-23.9,2.65,-464.4,34]},
    {say:["wanted-bill-1","wanted-bill-2"],from:()=>[-24.2,2.6,-461.2,-25,2.45,-464.1,48],begin(s){s.pose("khan",undefined,"bill")}},
    // Outside the school, he would have been signing by now.
    {for:1.7,from:()=>[-26.6,2.72,-461.6,-25.7,2.7,-463.6,32],tick(s,g){const a=s.who("khan");a.yaw+=wrap(angle(a,g.hero)-a.yaw)*.12}},
    {say:["wanted-bill-3","wanted-bill-4"],from:()=>[-22.6,3.1,-460.4,-26.4,2.0,-463.9,48],to:()=>[-22.9,3.2,-460.2,-27.4,2.0,-463.9,48],begin(s,g){day(s);s.who("khan").yaw=.35;roll(s,g,0)},tick(s,g,t){const due=s.lasts("wanted-bill-3");roll(s,g,t-1.6);if(t>due+.4&&s.n.signed!==1){s.n.signed=1;s.pose("khan","write","pen");cue(g,s.who("khan"),1,"pen")}if(t>due+1.7)page(s,.5);if(t>due+3.6&&s.n.signed!==2){s.n.signed=2;page(s,1);cue(g,s.who("invoice"),1,"stamp");s.pose("invoice","bow")}}},
  ],
  end(s,g){cast(s);page(s,1);roll(s,g,9);s.act();stand(s,"khan",[-25.75,-463.55,-1.2]);stand(s,"invoice",[-23.9,-464.4,-1.2])},
};

// Nobody pushed it.
const ten:Step={
  mark:[-27.3,-462,-1.9],todo:"See what has just rolled up",goal:()=>({x:-29.7,z:-463.8}),
  begin(s,g){if(s.cold){shop(s,g,At.met);cab(s,g,parked.x,parked.z,parked.yaw);cast(s);page(s,1);stand(s,"khan",[-25.75,-463.55,-1.2])}s.n.got=0;trolley(s,-29.7,-463.8,half+.5,true);for(const id of ["khan","invoice","pip","moxie","nana","ferro","duke"]){const [x,z]=day(s).to[id]??posts[id];day(s).to[id]=[x,z,angle({x,z},{x:-29.7,z:-463.8}),undefined,posts[id]?.[4]]}},
  spots:(s,g)=>s.n.got?[]:hand({x:-29.7,z:-463.8,y:high},"Count the carts",()=>{s.n.got=.001;g.hero.yaw=angle(g.hero,{x:-29.7,z:-463.8});s.say("wanted-clap-1",.35)},2.6)(s,g),
  tick(s,g,dt){settle(s,g,dt);if(!s.n.got)wait(s,g,[1,4,2]);else{s.n.got+=dt;if(s.n.got>1&&s.quiet)return true}},
};
const names9:Shot={say:["wanted-clap-2"],from:()=>[-29.1,3.4,-463.1,-29.75,2.2,-463.75,36],to:()=>[-29.9,3.3,-463,-29.65,2.2,-463.85,30]};
const signed:Step={film:[names9],end(s,g){shop(s,g,At.board);g.sets.delete("account");s.place(read.x,read.z+.3,half)}};

const last:Step={
  mark:[-27,-462.6,half],todo:"Open the clapperboard",goal:()=>({x:-27,z:-466}),
  begin(s,g){if(s.cold)shop(s,g,At.board);for(const id in ring)day(s).to[id]=ring[id];s.say("wanted-clap-3",.15);s.n.go=0},
  spots:(s,g)=>s.time<1?[]:hand({...read,y:high},"Open the clapperboard",()=>{s.n.go=1},3.2)(s,g),
  tick(s,g,dt){settle(s,g,dt);wait(s,g,[1,2,4]);return !!s.n.go},
};
// Clack. The board is 1.4 m up and he stands to one side of it, like a man on a film set.
const face=():Look=>[-27,2.86,-462.7,-27,2.76,-466,34];
const clack:Step={
  film:[
    {for:2.3,from:()=>[-24.6,2.9,-462.4,-27.3,2.6,-465.9,44],to:()=>[-25.6,2.9,-462.3,-27.1,2.7,-465.9,40],begin(s,g){s.place(-28.5,-465.1,half-.9);g.hero.yaw=angle(g.hero,{x:-27,z:-466});s.act("reach");s.hush();for(const id in ring){const [x,z,,c,h]=ring[id];stand(s,id,[x,z,angle({x,z},{x:-27,z:-466}),c,h])}s.move("clapper",{t:0})},
      tick(s,g,t){const k=t<.7?0:t<.82?(t-.7)/.12*.13:Math.min(1,.13+Math.max(0,t-1.25)/.95);s.move("clapper",{t:k});if(t>.8&&!s.n.clack){s.n.clack=1;g.emit("shut",{x:-27,y:3.2,z:-465.8},1);cue(g,{x:-27,y:3,z:-465.8},1,"slate")}}},
    {for:1.5,from:()=>[-27,2.86,-462.1,-27,2.76,-466,38],to:face,begin(s){s.move("clapper",{t:1});s.act("arms")}},
  ],
  end(s){s.move("clapper",{t:1});s.act()},
};
// The page turns town.letter off again when he has written, or has not.
const letter:Step={
  busy:true,film:[{for:.55,fade:"out",from:face}],
  begin(s,g){if(s.cold)shop(s,g,At.board);s.film!.cut(s);s.town.letter=true},
};

// The way out of the lot, and everybody who saw him off, on one call sheet.
const out:Point[]=[{x:-24.4,z:-447},{x:-17,z:-441.4},{x:12,z:-440.8},{x:23.6,z:-431},{x:24.6,z:-396}];
const sheet=(s:Story)=>["Monday. Reverse: Skeet. Forward: Moxie.","Phones: Pip. Jacks: Nana Bolt.","Weather: Cap Ferro. The sign: Duke, pending.","Stunts: Invoice. Paid.","Dinner: Mrs. Gupta. Not optional.","Passenger: Khan. Learning.","Driver: "+s.town.name+". Experienced."];
const each=1.62;
const credits:Shot={
  for:each*7,fade:"out",over:" ",from:()=>[-20.2,2.3,-449.6,-26.4,2.9,-463,44],to:()=>[-33.5,13.5,-440.5,-8,2,-455,50],
  tick(s,g,t){const i=Math.min(6,Math.floor(t/each));this.over=sheet(s)[i];leave(s);if(g.riding)g.riding.mate="khan"},
};
const leave=(s:Story)=>{const {n}=s;if(!s.to&&(n.turn??0)<out.length){const p=out[n.turn??0];s.drive(p.x,p.z,(n.turn??0)<2?8:13);n.turn=(n.turn??0)+1}};
const seat=(s:Story,g:Game,x:number,z:number,yaw:number)=>{cab(s,g,x,z,yaw);const c=s.ride("cab");c.mate="khan";c.yaw=g.hero.yaw=yaw;return c};
const drive:Step={
  film:[
    {fade:"in",say:["wanted-drive-1","wanted-drive-2","wanted-drive-3"],from:()=>[-22.6,2.75,-448.9,-24.4,2.25,-452.6,40],to:()=>[-23.3,2.7,-448.5,-24.4,2.3,-452.6,36],begin(s,g){for(const id in wave)stand(s,id,wave[id]);trolley(s,-31.4,-461.8,.8,false);seat(s,g,-24.4,-452.4,0);s.n.turn=0}},
    credits,
  ],
  // He is at the wheel, there is somebody in the other seat, and the road is empty. Everything after this is his.
  end(s,g){if(gap(g.hero,out[4])>14||g.hero.ride!=="cab")seat(s,g,24.6,-398,0);const c=g.riding!;c.yaw=g.hero.yaw=0;c.vz=9;c.vx=0;c.mate="khan";s.n.end=1},
};
export const mission:Mission={id:"wanted",title:"Driver Wanted",hour:8.2,pay:0,call:"See the place Khan found",song:"home",at:[-27,-466,0],steps:[opening,lift,hang,straight,crooked,meet,khan,bill,ten,signed,last,clack,letter,drive]};
