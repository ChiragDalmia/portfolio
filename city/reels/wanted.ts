import type { Clip,Hold,Look,Shot } from "../film.ts";
import type { Actor,Game } from "../game.ts";
import { angle,clamp,mix,wrap,type Point } from "../spatial.ts";
import type { Mission,Step,Story } from "../story.ts";
import type { Spot } from "../town.ts";
import { gap,near,spot } from "./kit.ts";

// Scene 10. Three weeks on, and the sun is on the shop. Nothing here can be lost, and nothing is on a clock.
const half=Math.PI,door={x:-30.9,z:-466},rope={x:-27.95,z:-466.1},back={x:-28.9,z:-460.6},read={x:-27,z:-463.4},high=1.32;
// Where the sign hangs after each pull: across, up, and how far it leans. A half is level. It stays the way it is after the last one.
const hung:[number,number,number][]=[[-25,1.84,.5],[-25.9,3.0,.62],[-27.2,4.15,.36],[-28.6,5.2,.565]];
// The road the taxi takes, at a walking pace, and where it thinks the kerb is.
const lane:Point[]=[{x:20,z:-441},{x:2,z:-441},{x:-14,z:-441.4},{x:-20.4,z:-443},{x:-23.6,z:-446.6},{x:-24.7,z:-451},{x:-24.7,z:-456},{x:-24.2,z:-461.3}],parked={x:-24.2,z:-461.3,yaw:half-.3};
const long=lane.slice(1).reduce((s,p,i)=>s+gap(p,lane[i]),0);
// Metres along the lane at a time: up to the kerb, not over it, back, and once more with feeling.
const drives:[number,number][]=[[0,0],[5,34],[7.2,43],[10.8,long-3],[11.6,long-2],[12.3,long-2],[13.6,long-3.6],[14.2,long-3.6],[15.4,long]];
type Post=[x:number,z:number,yaw?:number,clip?:Clip,hold?:Hold];
// Where everybody ends up. Each of them has decided what the job is.
const posts:Record<string,Post>={
  skeet:[-23,-466.75,0,"lean"],moxie:[-20.5,-457.5,.5,"look"],pip:[-26.5,-466.4,.4,"phone","phone"],duke:[-29.5,-465.5,.1,"arms"],nana:[-30.3,-468.1,half,"look","wrench"],ferro:[-32.7,-466.2,.6,"look","cup"],invoice:[-21.9,-464.7,-1.1,"arms"],
};
const order=["skeet","moxie","pip","duke","nana","ferro","invoice"],lines=["wanted-queue-1","wanted-queue-2","wanted-queue-3","wanted-queue-4","wanted-queue-5","wanted-queue-6","wanted-queue-7"],names:Record<string,string>={skeet:"Skeet",moxie:"Moxie",pip:"Pip",duke:"Duke",nana:"Nana Bolt",ferro:"Cap Ferro",invoice:"Invoice"};
// Round the clapperboard, and later waving under the sign. The side the camera and the cover need stays free.
const ring:Record<string,Post>={skeet:[-22.9,-465.8],moxie:[-31.4,-462.3],pip:[-24.2,-466.2],duke:[-30.6,-465.7],nana:[-32.2,-463.8],ferro:[-32.6,-465.4,undefined,undefined,"cup"],invoice:[-23.4,-463.7],khan:[-30.2,-463.9],landlady:[-34.2,-463.2,undefined,undefined,"cup"]};
const wave:Record<string,Post>={skeet:[-24.4,-463.2,.2,"cheer"],moxie:[-27.4,-461.6,.3,"wave"],pip:[-25.8,-462.4,.3,"wave"],duke:[-28.8,-465.4,.2,"salute"],nana:[-29.4,-462.6,.4,"arms","wrench"],ferro:[-31,-463.6,.5,"wave"],invoice:[-23.2,-464.6,-.1,"bow"],landlady:[-32.8,-464.4,.6,"wave"]};

// Something to do with his hands, on his feet. It comes before anything else that is close by.
const hand=(p:Point&{y?:number},text:string,go:()=>void,r:number)=>(s:Story,g:Game):Spot[]=>g.riding?[]:spot(p,text,go,r,true)(s,g);
// What everybody is on their way to. They walk there, and settle.
type Day={to:Record<string,Post>;stuck:Record<string,number>};
const days=new WeakMap<Story,Day>(),day=(s:Story)=>{let d=days.get(s);if(!d)days.set(s,d={to:{},stuck:{}});return d};
const send=(s:Story,id:string,p:Post,pace=1.9)=>{day(s).to[id]=p;day(s).stuck[id]=0;const a=s.who(id);if(gap(a,{x:p[0],z:p[1]})>1.25){s.walk(id,p[0],p[1],pace);a.hold=p[4]}};
// Which way somebody stands, and nobody but the story turns them. Friends have their own lines this morning, so the small talk of the street stays off.
const face=(a:Actor,yaw:number,k=1)=>{a.yaw+=wrap(yaw-a.yaw)*Math.min(1,k);Object.assign(a,{goal:{x:a.x+Math.sin(a.yaw)*9,z:a.z+Math.cos(a.yaw)*9},until:1e12,hush:1e12})};
const toward=(s:Story,id:string,p:Point,k:number)=>{const a=s.who(id);face(a,angle(a,p),k)};
const stand=(s:Story,id:string,p:Post)=>{day(s).to[id]=p;const a=s.put(id,p[0],p[1],p[2]??angle({x:p[0],z:p[1]},s.game.hero),undefined,p[3]);a.clip=p[3]??"listen";a.hold=p[4];a.state="chat";face(a,a.yaw)};
function settle(s:Story,g:Game,dt:number){
  const {to,stuck}=day(s);
  for(const id in to){
    const a=g.actor(id),p=to[id],at={x:p[0],z:p[1]};if(!a||a.state==="down"||a.state==="drive")continue;const d=gap(a,at),k=Math.min(1,dt*3.2);a.hush=1e12;
    if(d>1.25&&a.state==="follow"&&(stuck[id]=(stuck[id]??0)+dt)<11)continue;
    if(d>1.25&&stuck[id]<11){s.walk(id,at.x,at.z,1.9);continue}
    // Somebody who is chatting cannot be knocked over or robbed, and has no shop to open.
    if(a.state!=="chat")Object.assign(a,{state:"chat",vx:0,vz:0});
    a.x+=(at.x-a.x)*k;a.z+=(at.z-a.z)*k;a.home=at;face(a,p[2]??angle(a,g.hero),dt*5);if(d<.3){a.clip=p[3]??"listen";a.hold=p[4]}
  }
}
// A sound with a name.
const cue=(g:Game,at:Point&{y:number},force:number,name:string)=>g.emit("cue",at,force,name);

// The forecourt as it stands at each part of the morning, for whoever starts there cold.
// Whoever has been standing about here, or in the way of the taxi, goes and stands about somewhere else.
const busy=(x:number,z:number)=>x>-37&&x<-9&&z>-467&&z<-435||x>-37&&x<27&&z>-446&&z<-435;
function clear(g:Game){for(const a of g.actors)if(/^p\d/.test(a.id)&&busy(a.x,a.z))for(const [x,z] of [[a.x,-450],[a.x+5,-452],[a.x+22,-449],[a.x+28,-451],[a.x+34,-454],[a.x+40,-458]]){if(busy(x,z)||g.world.hit(x,z,.5,a.y+.1,1.6,.3))continue;Object.assign(a,{x,z,home:{x,z},goal:undefined,vx:0,vz:0});break}}
const At={shut:0,open:1,hung:2,met:3,parked:4,board:5};
function shop(s:Story,g:Game,at:number){
  for(const n of ["garage","curb","shutter","sign"])if(!g.sets.has(n)||s.stale.has(n))s.build(n);
  s.move("shutter",{t:at>=At.open?1:0});const [x,y,t]=hung[at>=At.hung?3:0];s.move("sign",{x,y,t});
  if(!g.actor("landlady"))s.extra("landlady","Landlady","retiree",-39.2,-463.2,1.4);stand(s,"landlady",[-39.2,-463.2,1.4,undefined,"cup"]);
  if(at>=At.met){if(!g.actor("pip"))s.extra("pip","Pip","skater",-25,-466,0);for(const id of order)stand(s,id,posts[id])}
  if(at>=At.parked){cab(s,g,parked.x,parked.z,parked.yaw);stand(s,"khan",[-25.9,-462.2,-.6])}
  if(at>=At.board){easel(s);trolley(s,-29.7,-463.8,.5,false);for(const id in ring)stand(s,id,ring[id])}
  // The town has parked where it likes all week. Not today.
  clear(g);
  for(const c of [...g.cars])if(c.driver!=="hero"&&c.id!=="taxi"&&c.id!=="camper"&&c.x>-41&&c.x<-19&&c.z>-468&&c.z<-436){if(c.driver==="npc")g.respawn(c);else Object.assign(g.put(c,-8,-468+(s.n.cars=(s.n.cars??0)+1)*2.4,half/2),{keep:c.keep})}
}
const cab=(s:Story,g:Game,x:number,z:number,yaw:number)=>{const c=s.car("taxi","taxi",x,z,yaw,"#f2c22b");void g;return c};
const easel=(s:Story)=>{s.build("clapper");return s.move("clapper",{y:high})};
const trolley=(s:Story,x:number,z:number,yaw:number,on:boolean)=>{if(!s.game.sets.has("tenth")||s.stale.has("tenth"))s.build("tenth");return s.move("tenth",{x,z,yaw,on,y:s.game.world.floor(x,z,1.3)})};
// If he wanders off, somebody asks. In turn, and never two at once.
function wait(s:Story,g:Game,who:number[]){if(gap(g.hero,door)<34||!s.quiet||g.time-(s.told.wait??=g.time-11)<17)return;s.told.wait=g.time;s.n.wait=(s.n.wait??0)+1;s.say(["wanted-wait-1","wanted-wait-2","wanted-wait-3","wanted-wait-4"][who[(s.n.wait-1)%who.length]-1],0)}
// Whatever he came in stays out of the picture, and he starts on his feet.
function arrive(s:Story,g:Game){const c=g.riding;s.place(-23.6,-447,half);if(c&&c.id!=="taxi")g.put(c,-7,-444,half/2).left=g.time}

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
// The line runs along the front of the shop, a bit over a metre apiece, with the sun on their faces.
const slot=(i:number):Post=>[-27.1+i*1.14,-463.55+Math.sin(i*2.2)*.16,-half/2],head={x:slot(0)[0],z:slot(0)[1]},boss=[-29,-463.3,half/2] as const,plate={x:-28.6,z:-466.6};
function queue(s:Story,from=0,cold=true){
  if(!s.game.actor("pip"))s.extra("pip","Pip","skater",...slot(2).slice(0,2) as [number,number],half);
  for(const [i,id] of order.slice(from).entries()){const [x,z,yaw]=slot(i);if(cold)stand(s,id,[x,z,yaw,undefined,id==="skeet"?"clipboard":undefined]);else send(s,id,[x,z,i?yaw:undefined])}
}
const crooked:Step={
  film:[
    // The trailer has this one: the sign, and the man under it.
    {for:4.4,say:["wanted-sign-1"],from:()=>[-25.6,1.7,-455.9,-27.7,3.9,-466.5,44],to:()=>[-26,1.8,-456.5,-27.9,4.1,-466.5,41],begin(s,g){s.place(back.x,back.z,half);s.act("look");s.hush();shop(s,g,At.hung)}},
    // And this one. They have been reading it too.
    {for:4.2,from:()=>[-24.3,2.2,-452.6,-25,3.1,-466,46],to:()=>[-24.4,2.25,-453.6,-25,3,-466,45],tall:(s,k)=>[mix(-28,-21.2,k),2.5,-456.4,mix(-28.2,-21,k),2.3,-463.6,42],
      begin(s){queue(s);for(const id of order)if(id!=="skeet"){toward(s,id,plate,1);s.pose(id,id==="invoice"||id==="nana"?"arms":"look")}},
      tick(s,g,t){const h=g.hero;if(t>1.5)s.act();if(t>1.7)h.yaw+=wrap(angle(h,{x:-24,z:-463.5})-h.yaw)*.12;if(t>2.3)for(const id of order){toward(s,id,h,.14);s.pose(id,id==="moxie"&&t>3?"wave":"listen",g.actor(id)!.hold)}}},
    {for:2.2,from:()=>[-29.9,3,-460.9,-24.6,2.55,-463.5,34],to:()=>[-29.6,2.95,-461,-24.6,2.55,-463.5,33],tall:()=>[-29.7,3.05,-461.3,-25.2,2.4,-463.5,40],begin(s,g){s.place(boss[0]-.2,boss[1],boss[2]);for(const id of order)toward(s,id,g.hero,1);s.pose("moxie","wave")}},
  ],
  end(s,g){s.place(...boss);shop(s,g,At.hung);queue(s);s.act()},
};
// One at a time, once the last one is out of the picture. Each says their piece and goes to work. The camera stands at the kerb, where it can see who is talking.
const meet:Step={
  mark:[...boss],todo:s=>s.n.done?"":"Talk to the queue",goal:s=>s.n.done?undefined:head,
  begin(s,g){if(s.cold){shop(s,g,At.hung);queue(s)}s.n.head=0;s.n.busy=0;s.n.done=0},
  view(s,aspect=2){
    const {n}=s,h=s.game.hero;if(!n.busy&&!n.head||n.done>.6||gap(h,head)>3.4)return;const a=s.game.actor(order[n.busy?n.head:Math.min(n.head,6)]),p=n.busy&&a?a:head,u=angle(p,h),y=a?.y??high,tall=aspect<1;
    const side=[-.8,.8].sort((q,w)=>Math.cos(u+w)-Math.cos(u+q))[0],far=n.busy?tall?1.75:2.25:tall?2.5:3.1;
    return [p.x+Math.sin(u+side)*far,y+1.68,p.z+Math.cos(u+side)*far,p.x+Math.sin(u)*(n.busy?.1:.5),y+(n.busy?a?.id==="nana"?1.2:1.5:1.35),p.z+Math.cos(u)*(n.busy?.1:.5),tall?30:n.busy?38:44];
  },
  spots(s,g){
    const {n}=s,id=order[n.head],a=id&&g.actor(id);if(!a||n.done)return [];
    // Whoever has read it already may say so. The rest of the line is not going anywhere.
    if(n.busy)return hand({x:a.x,z:a.z,y:high},"Go on",()=>{if(n.busy>.7){s.hush();s.line=undefined;s.free=0;n.busy=1}},9)(s,g);
    const was=g.actor(order[n.head-1]);return gap(a,head)>1.1||was&&gap(was,head)<1.7?[]:hand({x:a.x,z:a.z,y:high},(n.head?"Next: ":"Talk to ")+names[id],()=>{n.busy=.001;g.hero.yaw=angle(g.hero,a);s.say(lines[n.head],0);if(id==="invoice")s.say("wanted-queue-8",.45)},2.8)(s,g)},
  tick(s,g,dt){
    settle(s,g,dt);const {n}=s;if(!n.done)wait(s,g,[1,2,4]);
    if(n.busy){n.busy+=dt;const id=order[n.head];if(id==="nana"&&n.busy>.3)s.pose(id,"point","wrench");
      if(n.busy>.5&&s.quiet){n.busy=0;send(s,id,posts[id]);n.head++;if(n.head<order.length)queue(s,n.head,false);else n.done=.001}}
    if(n.done){n.done+=dt;return n.done>1.1}
  },
};
// Hank and Della, on their way at last.
function camper(s:Story,g:Game){const c=s.car("camper","camper",1,-440.6,-half/2,"#2fa6a0");c.driver="hank";c.vx=-10;if(!g.sets.has("load"))s.build("load")}
function away(s:Story,g:Game,t:number){
  const c=g.vehicle("camper");if(!c)return;c.driver="";const v=10;Object.assign(c,{vx:-v,vz:0,yaw:-half/2,z:-440.6,spin:0});s.move("load",{x:c.x-.2,y:c.y+2.62,z:c.z,yaw:c.yaw});
  for(const [i,at] of [.2,.55,1.9].entries())if(t>at&&!s.n["honk"+i]){s.n["honk"+i]=1;g.emit("honk",c,1,"camper")}
  if(c.x<-8&&!s.n.della){s.n.della=1;s.say("wanted-queue-9",0);for(const id of order)if(g.actor(id)?.state==="still")s.pose(id,"wave",g.actor(id)!.hold)}
}
// Over the shoulders of the two who ran out to wave.
const passing=(s:Story,k:number,fov:number):Look=>{const x=clamp(s.game.vehicle("camper")?.x??-40,-35,-12);return [-28.4,3.1,-456.6,mix(-24,x,k),2.5,-441,fov]};
const hank:Step={
  film:[{for:3.6,from:s=>passing(s,.6,40),tall:s=>passing(s,.9,54),begin(s,g){s.place(-27.7,-451.6,.2);for(const id of order)stand(s,id,[posts[id][0],posts[id][1],.35,"wave",posts[id][4]]);stand(s,"moxie",[-29.9,-450.9,0,"wave"]);camper(s,g)},tick:(s,g,t)=>{away(s,g,t);if(t>.6)s.act("wave")}}],
  end(s,g){gone(s,g);s.act();for(const id of order)stand(s,id,posts[id])},
};
const gone=(s:Story,g:Game)=>{s.strike("load");g.cars=g.cars.filter(c=>c.id!=="camper");s.fleet.delete("camper");for(const id of order){const a=g.actor(id);if(a)a.clip=day(s).to[id]?.[3]}};

// Everybody hears it before they see it.
const along=(d:number)=>{for(let i=1;i<lane.length;i++){const a=lane[i-1],b=lane[i],l=gap(a,b);if(d<=l||i===lane.length-1)return {x:mix(a.x,b.x,d/l),z:mix(a.z,b.z,d/l),yaw:angle(a,b)};d-=l}return {...lane[0],yaw:0}};
const way=(t:number)=>{for(let i=1;i<drives.length;i++){const [a,b]=[drives[i-1],drives[i]];if(t<b[0]){const k=(t-a[0])/(b[0]-a[0]),e=i===1?k:i===2||i===3?k:k*k*(3-2*k);return mix(a[1],b[1],e)}}return long};
// At the wheel: where he is on the lane at a time. The nose swings to the kerb over the last five metres.
function steer(s:Story,g:Game,dt:number){
  const {n}=s,c=s.go("taxi");n.go+=dt;const d=way(n.go),p=along(d),q=along(Math.min(long,d+1.6)),last=clamp((d-(long-5))/5),yaw=wrap(mix(0,wrap(parked.yaw-angle(p,q)),last*last)+(d>long-1.7?along(long-.1).yaw:angle(p,q)));
  // Somebody at the wheel who is not in traffic is not moved by the game, so he is put where he should be, with his wheels on the kerb or off it.
  c.yaw+=wrap(yaw-c.yaw)*Math.min(1,dt*7);const f={x:Math.sin(c.yaw),z:Math.cos(c.yaw)},at=(k:number)=>g.world.floor(p.x+f.x*k,p.z+f.z*k,2.4),nose=at(1.5),tail=at(-1.5),k=Math.min(1,dt*12);
  Object.assign(c,{vx:(p.x-c.x)/dt,vz:(p.z-c.z)/dt,vy:0,x:p.x,z:p.z,ground:true,spin:0});c.y+=((nose+tail)/2-c.y)*k;c.pitch+=(Math.atan2(tail-nose,3)-c.pitch)*k;
  for(const [i,at] of [.15,1,4.6,11.8,15].entries())if(n.go>at&&!n["beep"+i]){n["beep"+i]=1;g.emit("honk",c,[1,.8,1,.5,.35][i],"taxi")}
  if(n.go>11.5&&!n.bump){n.bump=1;cue(g,c,.5,"tyre")}
  if(n.go>15.1&&!n.kerb){n.kerb=1;g.emit("shut",c,1);g.emit("land",{x:c.x,y:high,z:c.z-1.6},1)}
}
const comes:Step={
  mark:[-27.3,-460.6,.6],todo:"Go and meet the taxi",goal:s=>s.go("taxi"),
  begin(s,g){if(s.cold){shop(s,g,At.met);gone(s,g)}const c=cab(s,g,lane[0].x,lane[0].z,-half/2);c.driver="khan";s.n.go=0;clear(g)},
  tick(s,g,dt){
    settle(s,g,dt);wait(s,g,[3,1,2]);
    // He stops for anybody in the road, and tells them so.
    const c=s.go("taxi"),h=g.hero,f={x:Math.sin(c.yaw),z:Math.cos(c.yaw)},ahead=(h.x-c.x)*f.x+(h.z-c.z)*f.z,side=Math.abs((h.x-c.x)*f.z-(h.z-c.z)*f.x);
    if(ahead>0&&ahead<6.5&&side<1.8){if(g.time-(s.told.beep??-9)>2.4){s.told.beep=g.time;g.emit("honk",c,.8,"taxi")}c.vx=c.vz=0}
    else steer(s,g,dt);
    return s.n.go>5&&gap(h,back)<30;
  },
};
// Two goes at a kerb with nothing else on it, and nobody says a word.
const seen=(s:Story,g:Game,dt:number)=>{settle(s,g,dt);steer(s,g,dt)};
const parks:Step={
  film:[
    {for:3.2,from:()=>[-29.6,2.75,-465.4,-22.6,1.5,-446,44],to:()=>[-29.3,2.7,-465,-24,1.6,-449,42],tall:(s,k)=>[-29.4,2.8,-463.9,mix(-24,-25,k),1.6,-447,60],begin(s,g){s.place(-27.6,-463.1,.7);s.act("look");for(const id of order){const p=posts[id];stand(s,id,[p[0],p[1],angle({x:p[0],z:p[1]},{x:-24.4,z:-452}),p[3],p[4]])}void g},tick:(s,g,t,dt)=>seen(s,g,dt)},
    {for:4.1,from:()=>[-28.6,1.75,-463,-24.5,1.75,-457.4,46],to:()=>[-28.5,1.7,-463.2,-24.3,1.7,-459.4,46],tall:(s,k)=>[-28.9,1.8,-463.4,mix(-24.7,-24.4,k),1.75,mix(-457.4,-459.4,k),66],begin(s){s.place(-29.6,-464.9,.8);s.act("arms")},tick:(s,g,t,dt)=>seen(s,g,dt)},
    {for:3.4,from:()=>[-20.7,1.7,-463.6,-24.4,1.75,-458.4,52],to:()=>[-20.5,1.68,-463.8,-24.3,1.75,-460,50],begin(s){s.pose("invoice","look")},tick:(s,g,t,dt)=>seen(s,g,dt)},
    {for:2.6,from:()=>[-29.9,2.7,-458.2,-25.2,2.2,-463,46],begin(s,g){s.pose("invoice","arms");s.pose("pip","clap");void g},tick(s,g,t,dt){settle(s,g,dt);if(t<.45)steer(s,g,dt);else if(!s.n.out){s.n.out=1;halt(s,g);g.emit("door",s.go("taxi"),.8,"taxi")}}},
  ],
  end(s,g){halt(s,g);for(const id of order)stand(s,id,posts[id]);s.place(-27.6,-463.1,.9);s.act()},
};
const halt=(s:Story,g:Game)=>{const c=cab(s,g,parked.x,parked.z,parked.yaw);Object.assign(c,{driver:"",vx:0,vz:0,spin:0});stand(s,"khan",[-26.2,-461.5,undefined])};
const khan:Step={
  mark:[-27.6,-463.1,.9],todo:"Talk to Khan",goal:s=>s.who("khan"),
  begin(s,g){if(s.cold){shop(s,g,At.met);gone(s,g);halt(s,g)}s.n.met=0},
  spots(s,g){const a=s.who("khan");return hand({x:a.x,z:a.z,y:high},"Talk to Khan",()=>{s.n.met=1},3)(s,g)},
  tick(s,g,dt){settle(s,g,dt);wait(s,g,[3,1,2]);return !!s.n.met},
};
const pavement:Shot[]=[
  {say:["wanted-taxi-1"],from:()=>[-27,1.7,-465.3,-25.7,2.05,-461.3,46],to:()=>[-27.05,1.75,-465.1,-25.7,2.1,-461.3,44],begin(s,g){halt(s,g);s.place(-28.6,-464.6,.9);s.act();toward(s,"khan",g.hero,1)}},
  {say:["wanted-taxi-2"],from:()=>[-25.85,2.95,-460.2,-27.4,2.72,-463.1,32],begin(s,g){s.place(-27.6,-463.1,.9);toward(s,"khan",g.hero,1)}},
  {for:2.9,say:["wanted-taxi-3"],from:()=>[-27.5,2.9,-463.9,-26.2,2.8,-461.5,36],to:()=>[-27.4,2.9,-463.7,-26.2,2.8,-461.5,34],tick(s,g,t){if(t>1.5)s.pose("khan","arms")}},
];

// The bill, read aloud and to the end, by a man who has never done that before. The top of it is in the hands of whoever stands in `at`.
const desk:Point={x:-26.9,z:-465},lean=-.56,down=(d:number,side=0):Point=>({x:desk.x+Math.sin(lean)*d+Math.cos(lean)*side,z:desk.z+Math.cos(lean)*d-Math.sin(lean)*side}),foot=down(2.35,.6);
const page=(s:Story,t:number)=>{if(!s.game.sets.has("account"))s.build("account");s.move("account",{x:desk.x+Math.sin(lean)*.33,z:desk.z+Math.cos(lean)*.33,y:high,yaw:lean,t})};
const cast=(s:Story)=>{
  s.place(-28.9,-465.2,1.5);stand(s,"khan",[desk.x,desk.z,lean,"read"]);stand(s,"invoice",[-25.2,-465.5,-1,"arms"]);stand(s,"moxie",[-25.9,-466.6,-.3]);stand(s,"pip",[-27.8,-466.5,.3,"look"]);
  stand(s,"skeet",[-23,-466.75,-.4,"lean"]);stand(s,"duke",[-33.2,-464.6,1.2,"arms"]);stand(s,"nana",[-31.9,-463,1.4,"arms"]);stand(s,"ferro",[-34.4,-463.2,1.3,undefined,"cup"]);
};
// Straight down on the last of it: what it comes to, and whose name is under it.
const insert=(y:number):Look=>{const a=down(2.8,.05),b=down(2.13,.05);return [a.x,y,a.z,b.x,high,b.z,34]};
// He signs where it says to, and that is on the ground.
const signs=(s:Story)=>{stand(s,"invoice",[desk.x,desk.z,lean,"read"]);stand(s,"khan",[foot.x,foot.z,lean-half/2,"kneel","pen"])};
const mouth=(s:Story,g:Game)=>{const a=s.who("khan");if(Math.sin(g.time*2.6)>-.4)a.said=Math.max(a.said,g.time+.1)};
const rolled={x:-29.6,z:-462.4},roll=(s:Story,g:Game,t:number)=>{const k=clamp(t/4.4),e=1-(1-k)**2;trolley(s,mix(-28.4,rolled.x,k*k),mix(-446,rolled.z,e),half+.5*k*k+Math.sin(t*5)*.05*(1-k),true);if(k<1&&g.tick%24===0)cue(g,{x:-29,y:1.4,z:mix(-446,rolled.z,e)},.35,"carts")};
const bill:Step={
  film:[
    ...pavement,
    // Nobody has breathed out since page one.
    {for:3.1,from:()=>[-30.1,2.7,-459.9,-27,2.1,-465.2,46],to:()=>[-29.6,2.65,-460.8,-27,2.15,-465.2,43],begin(s,g){cast(s);page(s,0);cue(g,s.who("khan"),1,"paper")},tick:mouth},
    {for:1.5,from:()=>[-27.95,2.8,-463.1,-26.95,2.72,-464.95,38],tick:mouth},
    {for:1.4,from:()=>[-26.7,2.72,-463.7,-25.2,2.62,-465.5,34]},
    {say:["wanted-bill-1"],from:()=>[-27.85,2.85,-463.3,-26.95,2.74,-464.95,32],to:()=>[-27.78,2.85,-463.42,-26.95,2.76,-464.95,31]},
    {say:["wanted-bill-2"],from:()=>[-26.45,2.75,-463.9,-25.2,2.66,-465.5,32]},
    // Outside the school, he would have been signing by now.
    {for:1.5,from:()=>[-27.2,2.85,-464.6,-28.9,2.74,-465.2,34],tall:()=>[-27.7,2.88,-464.75,-28.9,2.68,-465.2,52],begin(s,g){g.hero.yaw=angle(g.hero,desk)}},
    {say:["wanted-bill-3"],from:()=>[-27.9,2.8,-463.2,-26.95,2.72,-464.95,36]},
    // The whole length of it, and the biggest film star in the city on his knees at the other end.
    {say:["wanted-bill-4"],from:()=>[-31.2,2.25,-464.1,-27.6,1.95,-463.9,46],to:()=>[-30.9,2.05,-463.9,-27.7,1.85,-463.7,44],begin(s,g){signs(s);page(s,0);s.place(-28.7,-466.2,.9);s.act("arms");cue(g,s.who("khan"),1,"pen")},tick(s){if(s.film!.t>1.6)page(s,.5)}},
    {for:2.2,from:()=>insert(2.75),to:()=>insert(2.65),begin(s){const p=down(2.2,1.7);stand(s,"khan",[p.x,p.z,lean-half/2]);page(s,.5)},tick(s,g,t){if(t>.8&&!s.n.stamped){s.n.stamped=1;page(s,1);cue(g,s.who("invoice"),1,"stamp")}}},
    // Behind them, something with one bad wheel.
    {for:4,from:s=>{const p=s.game.sets.get("tenth")!;return [-30.7,2.1,Math.min(p.z+3.4,-457.2),-28.6,2.1,-465,50]},begin(s,g){cast(s);page(s,1);s.pose("invoice","bow");roll(s,g,.7)},tick(s,g,t){roll(s,g,t+.9);if(t>1){const h=g.hero;h.yaw+=wrap(angle(h,rolled)-h.yaw)*.1;for(const id of ["invoice","pip","moxie"]){s.pose(id,"listen");toward(s,id,rolled,.08)}}}},
  ],
  end(s,g){cast(s);page(s,1);roll(s,g,9);s.act();s.place(-27.6,-461.2,angle({x:-27.6,z:-461.2},rolled));stand(s,"invoice",[-25.2,-465.5,-1])},
};

// Nobody pushed it.
const ten:Step={
  mark:[-27.6,-461.2,-2.1],todo:"See what has just rolled up",goal:()=>rolled,
  begin(s,g){if(s.cold){shop(s,g,At.met);cab(s,g,parked.x,parked.z,parked.yaw);cast(s);s.place(-27.6,-461.2,-2.1);page(s,1)}s.n.got=0;trolley(s,rolled.x,rolled.z,half+.5,true);for(const id of ["invoice","pip","moxie","nana","ferro","duke"]){const [x,z]=day(s).to[id]??posts[id];day(s).to[id]=[x,z,angle({x,z},rolled),undefined,posts[id]?.[4]]}},
  spots:(s,g)=>s.n.got?[]:hand({...rolled,y:high},"Count the carts",()=>{s.n.got=.001;g.hero.yaw=angle(g.hero,rolled);s.say("wanted-clap-1",.35)},2.6)(s,g),
  tick(s,g,dt){settle(s,g,dt);if(!s.n.got)wait(s,g,[1,4,2]);else{s.n.got+=dt;if(s.n.got>1&&s.quiet)return true}},
};
const names9:Shot={say:["wanted-clap-2"],from:()=>[rolled.x+.4,4.3,rolled.z+1.3,rolled.x+.08,2.25,rolled.z+.04,43],to:()=>[rolled.x+.26,4.3,rolled.z+1.32,rolled.x+.05,2.25,rolled.z+.05,42]};
const signed:Step={film:[names9],end(s,g){shop(s,g,At.board);g.sets.delete("account");s.place(read.x,read.z+.3,half)}};

const last:Step={
  mark:[-27,-462.6,half],todo:"Open the clapperboard",goal:()=>({x:-27,z:-466}),
  begin(s,g){if(s.cold)shop(s,g,At.board);for(const id in ring)day(s).to[id]=ring[id];s.say("wanted-clap-3",.15);s.n.go=0},
  spots:(s,g)=>s.time<1?[]:hand({...read,y:high},"Open the clapperboard",()=>{s.n.go=1},3.2)(s,g),
  tick(s,g,dt){settle(s,g,dt);wait(s,g,[1,2,4]);return !!s.n.go},
};
// Clack. The board is 1.4 m up. He stands to the right of it, like a man on a film set, and the cover opens to the left.
const face1=():Look=>[-27.85,2.84,-462.2,-27.85,2.74,-466,40],upright=(z:number,fov:number):Look=>[-27,2.82,z,-27,2.74,-466,fov];
const clack:Step={
  film:[
    {for:2.6,from:()=>[-29.1,2.85,-461.5,-26.9,2.6,-465.8,44],to:()=>[-28.6,2.85,-461.7,-27.1,2.68,-465.8,41],tall:(s,k)=>[mix(-28.4,-27.6,k),2.9,-461.6,-26.9,2.6,-465.8,mix(60,66,k)],begin(s,g){s.place(-25.5,-464.8,0);g.hero.yaw=angle(g.hero,{x:-26.6,z:-466});s.act("reach");s.hush();cue(g,g.hero,1,"hush");for(const id in ring){const [x,z,,c,h]=ring[id];stand(s,id,[x,z,angle({x,z},{x:-27,z:-466}),c,h])}s.move("clapper",{t:0})},
      tick(s,g,t){const k=t<.7?0:t<.82?(t-.7)/.12*.13:Math.min(1,.13+Math.max(0,t-1.35)/.95);s.move("clapper",{t:k});if(t>.8&&!s.n.clack){s.n.clack=1;g.emit("shut",{x:-27,y:3.2,z:-465.8},1);cue(g,{x:-27,y:3,z:-465.8},1,"slate")}if(t>1.35&&!s.n.open){s.n.open=1;cue(g,g.hero,1,"back")}}},
    {for:1.7,from:()=>[-27.7,2.86,-461.7,-27.7,2.74,-466,40],to:face1,tall:(s,k)=>upright(mix(-462,-462.5,k),65),begin(s){s.move("clapper",{t:1});s.act("arms")}},
  ],
  end(s){s.move("clapper",{t:1});s.act()},
};
// The page turns town.letter off again when he has written, or has not.
const letter:Step={
  busy:true,film:[{for:.55,fade:"out",from:face1,tall:()=>upright(-462.5,65)}],
  begin(s,g){if(s.cold)shop(s,g,At.board);s.film!.cut(s);s.town.letter=true},
};

// The way out of the lot and down the strip, and everybody who saw him off, on one call sheet.
const out:Point[]=[{x:-24.4,z:-447},{x:-17,z:-441.4},{x:12,z:-440.8},{x:23.6,z:-431},{x:24.6,z:-396},{x:24.6,z:-250}];
const sheet=(s:Story)=>["Monday. Reverse: Skeet. Forward: Moxie.","Phones: Pip. Jacks: Nana Bolt.","Weather: Cap Ferro. The sign: Duke, pending.","Stunts: Invoice. Paid.","Dinner: Mrs. Gupta. Not optional.","Passenger: Khan. Learning.","Driver: "+s.town.name+". Experienced."];
const each=1.7,cross:Point={x:22,z:-432};
const leave=(s:Story)=>{const {n}=s,i=n.leg??0;if(!s.to&&i<out.length){s.drive(out[i].x,out[i].z,i<2?7:i<5?11:15);n.leg=i+1}};
const reads=(s:Story,g:Game,shot:Shot,i:number)=>{
  shot.over=sheet(s)[Math.min(6,i)];leave(s);const c=s.go("taxi"),x=Math.sin(c.yaw),z=Math.cos(c.yaw);c.mate="khan";
  // Everybody lets him out. It is that sort of evening.
  for(const o of g.cars)if(o.driver==="npc"&&(gap(o,cross)<44&&c.z<-425||gap(o,c)<15&&(o.x-c.x)*x+(o.z-c.z)*z>0)){o.daze=.3;o.vx*=.9;o.vz*=.9}
};
// Behind the taxi as the game would stand, so that the last picture of the film is the first one of his.
const behind=(s:Story,tall=false):Look=>{const c=s.go("taxi"),x=Math.sin(c.yaw),z=Math.cos(c.yaw),far=tall?8.6:7.6;return [c.x-x*far,c.y+3.3,c.z-z*far,c.x,c.y+1.7,c.z,tall?78:59]};
const crane=(s:Story,k:number,tall=false):Look=>{const c=s.go("taxi"),a=[c.x+7,c.y+19,c.z-30,c.x+1,c.y+5,c.z+14,tall?62:44],b=behind(s,tall);return a.map((n,i)=>mix(n,b[i]!,k)) as Look};
// The first lines are read over everybody waving, the next through the windscreen, and the last one has the strip to itself.
// Whoever stopped for him is gone on the cut: the lens rides ahead of the taxi, and would go straight through them.
const road=(s:Story,g:Game)=>{const c=s.go("taxi"),way=[c,...out.slice(s.n.leg?s.n.leg-1:0)],on=(o:Point,[a,b]:Point[])=>{const x=b.x-a.x,z=b.z-a.z,k=clamp(((o.x-a.x)*x+(o.z-a.z)*z)/(x*x+z*z||1),0,1);return Math.hypot(o.x-a.x-x*k,o.z-a.z-z*k)<4.2};
  for(const o of [...g.cars])if(o.driver==="npc"&&way.some((a,i)=>i>0&&on(o,[way[i-1],a])))g.cars.splice(g.cars.indexOf(o),1)};
const waving:Shot={for:each*3,over:" ",from:()=>[-26.9,1.9,-447.6,-26.6,3.1,-463,44],to:()=>[-26.9,2.4,-450.2,-26.8,3,-463,42],tall:(s,k)=>[-27.3,mix(1.9,2.5,k),mix(-446.4,-448.4,k),-27.4,3.1,-463,64],tick(s,g,t){reads(s,g,this,Math.floor(t/each))}};
const glass:Shot={for:each*3,over:" ",from:s=>{const c=s.go("taxi"),x=Math.sin(c.yaw),z=Math.cos(c.yaw);return [c.x+x*4.9-z*.9,c.y+1.75,c.z+z*4.9+x*.9,c.x+x*.3,c.y+1.2,c.z+z*.3,34]},begin:road,tick(s,g,t){reads(s,g,this,3+Math.floor(t/each))}};
const strip:Shot={for:5.6,over:" ",from:s=>crane(s,0),to:s=>crane(s,1),tall:(s,k)=>crane(s,k,true),begin:road,tick(s,g,t){reads(s,g,this,6);if(t>4.9)this.over=undefined}};
const seat=(s:Story,g:Game,x:number,z:number,yaw:number)=>{cab(s,g,x,z,yaw);const c=s.ride("taxi");c.mate="khan";c.yaw=g.hero.yaw=yaw;return c};
const drive:Step={
  film:[
    // The end of the first day. The light is what it was when he got here.
    {hour:17.9,fade:"in",say:["wanted-drive-1","wanted-drive-2","wanted-drive-3"],from:()=>[-23.7,2.6,-448.7,-24.4,2.28,-452.4,40],to:()=>[-24.2,2.56,-448.9,-24.4,2.3,-452.4,37],begin(s,g){cue(g,g.hero,1,"music:chorus");for(const id in wave)stand(s,id,wave[id]);clear(g);for(const c of [...g.cars])if(c.driver==="npc"&&c.x>-12&&c.x<34&&c.z>-456&&c.z<-392)g.cars.splice(g.cars.indexOf(c),1);trolley(s,-31.4,-461.8,.8,false);seat(s,g,-24.4,-452.4,0);s.n.leg=0}},
    waving,glass,strip,
  ],
  // He is at the wheel, there is somebody in the other seat, and the road is empty. Everything after this is his.
  end(s,g){const h=g.hero;if(h.ride!=="taxi"||Math.abs(h.x-24.6)>3||h.z<-400)seat(s,g,24.6,-398,0);const c=g.riding!;if(c.vz<9)c.vz=9;c.vx=0;c.mate="khan";s.say("wanted-end-1",1.2)},
};
export const mission:Mission={id:"wanted",title:"Driver Wanted",hour:9.7,pay:0,call:"See the place Khan found",song:"home",end:"quiet",still:meet,at:[-27,-466,0],steps:[opening,lift,hang,straight,crooked,meet,hank,comes,parks,khan,bill,ten,signed,last,clack,letter,drive]};
