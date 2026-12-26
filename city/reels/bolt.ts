import { Film,type Shot } from "../film.ts";
import type { Game } from "../game.ts";
import type { Block } from "../plan.ts";
import { specs } from "../ride.ts";
import { angle,clamp,wrap,type Point } from "../spatial.ts";
import type { Mission,Step,Story } from "../story.ts";
import { gap,near,spot } from "./kit.ts";
import { clear,fan,hears,loud,rays,sees,torch,turn,type Eye } from "./watch.ts";

// One Bolt. Three men, three torches and an argument. Wherever the argument points, the light goes, and the light is all they see by.
// Two ways are shut on purpose: the gap on the way in and the front step of the office on the way out. A man stands there with his light across it, and it moves off
// once somebody has waited for it. Everywhere else a walk is quiet, a run is heard, and a runner in the light has been seen before he is through it.
const post={bruno:[-135,474.9],tito:[-132.4,479],lars:[-130,470.6],invoice:[-130.5,475]} as const;
const pickup={x:-148,z:482},van={x:-132,z:444},hole={x:-104,z:475},taxi={x:-152.6,z:452},desk={x:-106.6,z:466},corner={x:-105.4,z:458.6},gate={x:-102.6,z:489.2},walt={x:-101.95,z:490.3},cart={x:-146.4,z:450.6};
const curb=[-96.3,447,0] as const;
// The only real light in the yard, where nobody needs a torch to see you. Then where the light stands that shuts the gap, and the one on the front step.
const pool={x:-130.5,z:475,r:11},guard=[-116.6,474.9] as const,porch=[-103.7,458] as const;
type Look=Point|"up"|"invoice"|"tito"|"form";
type Bit={lines:[id:string,look:Look][];dwell?:number};
type Man={id:string;eye:Eye&{y:number};on:boolean;look:Look;path:number[][];round?:boolean;rest:number;hot:number};
type Yard={men:Man[];badge:boolean;seen:number;held?:Man;last:Point;warn:number;lit?:boolean;heard:number;out:number;caught:number;bit:string;line:number;next:number;free:number;turn:number;times:number;still:number;told:Set<string>;search:boolean;idle:number;zone?:string;said:Set<string>;mute:boolean;hum:number;hums:number;met:boolean;
  // A way that is shut knows since when he has been waiting for it, or minus one before he came. Then what gave him away, what the last sheet said, where the visitor has walked and for how long he has been in the dark.
  shut?:number;why:string;sheet:string;crumbs:Point[];dark:number};
const yards=new WeakMap<Story,Yard>();
const L=(n:number)=>"bolt-argue-"+n,lamp=(i:number)=>"torch"+i,talk=(s:Story,id:string,gap:number)=>{for(let i=1;i<5;i++)s.say(id+"-"+i,gap)};
// What they argue about, and which way that turns the light.
const bits:Record<string,Bit>={
  pickup:{lines:[[L(1),pickup],[L(2),pickup]],dwell:1.6},crane:{lines:[[L(3),"up"],[L(4),"up"],[L(5),"tito"]]},describe:{lines:[[L(6),"invoice"]],dwell:1},fall:{lines:[[L(11),"invoice"]],dwell:1},who:{lines:[[L(12),"invoice"],[L(13),"invoice"]],dwell:.6},
  hole:{lines:[[L(7),hole],[L(8),hole],[L(9),hole],[L(10),hole]],dwell:1.2},van:{lines:[[L(14),van],[L(15),van],[L(16),van]],dwell:1},taxi:{lines:[["bolt-tick-1",taxi]],dwell:2.4},send:{lines:[[L(17),"form"]]},form:{lines:[[L(18),"form"],[L(19),"form"]],dwell:2.2}};
// One way round for every place he can hide. A light across his path, then a chance, then a light again.
const rounds={corridor:["pickup","who","crane","hole","fall"],lane:["pickup","van","crane","who","describe"],yard:["van","who","crane","pickup","fall"]};
// Between two exchanges, once each. After that they only stand there and think about the bolt.
const hums=7,hum=(n:number)=>"bolt-hum-"+n;
// The fist that goes round a torch. The torch is far bigger than the pen.
const grip="pen";
// Never the same words twice in a row.
const pick=(y:Yard,id:string,n:number)=>id+(1+y.turn++%n);
const boxes=(g:Game)=>g.cars.filter(c=>c.id!==g.hero.ride&&Math.abs(c.x+140)<60&&Math.abs(c.z-474)<50).map(c=>{const s=specs[c.model];return {kind:"wall",x:c.x,z:c.z,w:s.r*1.9,d:s.spots[s.spots.length-1]*2+s.r*1.7,yaw:c.yaw,base:c.y,top:c.y+s.tall,rise:0} as Block});
// Now, over whatever anybody was saying, even if he had only just opened his mouth. Nobody picks an exchange up again in the middle.
const stop=(s:Story)=>{const e=s.game.events,y=yards.get(s);s.hush();s.line=undefined;s.free=0;for(let i=e.length;i--;)if(e[i].kind==="line")e.splice(i,1);if(y&&!y.search)y.line=99};
const cut=(s:Story,id:string)=>{stop(s);s.say(id,0)};
const inside=(p:Point)=>p.x>-187&&p.x<-101.4&&p.z>453&&p.z<512;
const office=(p:Point)=>p.x>-108.6&&p.x<-103&&p.z>461.4&&p.z<470.6;

// Everything that stands in the yard, wherever the story is picked up from.
function dress(s:Story,g:Game,search=false){
  const old=yards.get(s),said=old?.said??new Set<string>(),y:Yard={said,mute:false,hum:0,hums:old?.hums??0,met:false,why:"",sheet:old?.sheet??"",crumbs:[],dark:0,men:[],badge:old?.badge??false,seen:0,last:corner,warn:0,heard:0,out:0,caught:0,bit:"describe",line:!search&&said.has("describe")?99:0,next:g.time+.4,free:0,turn:s.takes,times:0,still:0,told:new Set(),search,idle:0};yards.set(s,y);
  s.build("yard");s.build("cart");s.move("cart",{x:cart.x,z:cart.z,yaw:1.2});s.build("meter");
  const man=(id:string,name:string,x:number,z:number,yaw:number)=>{const a=s.extra(id,name,"mechanic",x,z,yaw);a.pace=2.6;a.hold=grip;y.men.push({id,eye:{x,z,y:a.y,yaw,far:torch.far,half:torch.half},on:true,look:"invoice",path:[],rest:0,hot:0})};
  if(!search){man("mechanic1","Bruno",...post.bruno,1.4);man("mechanic2","Tito",...post.tito,.6);man("mechanic3","Lars",...post.lars,-.3);s.put("invoice",...post.invoice,-2.4);s.pose("invoice",undefined,"bolt")}
  else{man("mechanic1","Bruno",-113.4,489.2,1.6);man("mechanic2","Tito",-123,480,1.6);man("mechanic3","Lars",-146,461,-2.4);hunt(s,y)}
  s.extra("gateman","Walt","mechanic",walt.x,walt.z,-Math.PI/2,undefined,"lean");s.pose("gateman","lean","clipboard");
  y.men.forEach((_,i)=>s.build(lamp(i)));
  const c=s.car("hero","coupe",curb[0],curb[1],curb[2],"#d9433a");c.mate="khan";
  shoo(g,true);
  // A visitor is never put down in the dark. Lars is already standing there with his torch on, behind him and out of his way.
  const m=s.now?.mark;if(y.badge&&!search&&s.cold&&m){const from={x:m[0],z:m[1]},spots=[2.2,-2.2,1.6,-1.6,3.1].map(k=>({x:m[0]+Math.sin(m[2]+k)*3.4,z:m[1]+Math.cos(m[2]+k)*3.4})),{x,z}=spots.find(p=>open(g,from,p))??spots[0],l=y.men[2],a=s.put(l.id,x,z,Math.atan2(m[0]-x,m[1]-z));a.hold=grip;Object.assign(l.eye,{x,z,yaw:a.yaw});l.look={x:m[0],z:m[1]}}
  live(s,0);
}
// Somewhere else, a long way from here.
const off=(g:Game,a:Game["actors"][number])=>{const n=Math.abs(Math.round(a.home.x*3))%17,x=-20-n*1.4,z=-440+n;Object.assign(a,{x,z,y:g.world.floor(x,z,3),home:{x,z},goal:undefined,walk:Math.min(a.walk,6)})};
// Nobody else is out here, on the pavement or on a roof, as far as the lens can see.
export const empty=(g:Game)=>{for(const a of g.actors)if(!a.fixed&&a.state!=="drive"&&Math.hypot(a.x-curb[0],a.z-curb[1])<130)off(g,a)};
// The night shift is three men. Whoever wanders in turns round at the edge, and whoever the city puts down in the middle is put down elsewhere.
// Nothing drives down this street either, so the car is where he left it.
export function shoo(g:Game,cut=false){
  for(const c of g.cars)if(c.driver==="npc"&&Math.abs(c.x+90)<14&&Math.abs(c.z-475)<95)g.respawn(c);
  for(const a of g.actors){
    // A joke from a passer-by would give the whole yard away.
    a.hush=Math.max(a.hush,g.time+3);if(a.fixed||a.x<-189||a.x>-94.6||a.z<412||a.z>514)continue;const deep=Math.min(a.x+189,-94.6-a.x,a.z-412,514-a.z);
    if(cut||deep>3)off(g,a);else{a.goal=undefined;a.yaw=Math.atan2(a.x+142,a.z-475);a.home={x:a.x,z:a.z}}
  }
}
// Vale has come. Everybody looks, slowly, everywhere.
function hunt(s:Story,y:Yard){
  // He stands on the front step and talks, and his light goes to and fro over the floor inside. The table is just out of it.
  const a=s.put("vale",...porch,.25);a.pace=1.7;a.hold=grip;y.shut=0;y.men.push({id:"vale",eye:{x:a.x,z:a.z,y:a.y,yaw:.25,far:torch.far,half:torch.half},on:true,look:desk,path:[],round:true,rest:0,hot:0});
  const [b,t,l]=y.men;b.look={x:-96,z:489.2};t.path=[[-121.4,476,2.4],[-131,484,2]];t.round=true;l.path=[[-147,458.6,3],[-138,462,2]];l.round=true;for(const m of y.men)s.who(m.id).pace=m.id==="vale"?1.7:2.1;
  s.put("invoice",-131,478,.1);s.pose("invoice",undefined,"bolt");
}
// Lights follow eyes, and eyes follow whoever they belong to.
function live(s:Story,dt:number){
  const y=yards.get(s)!,g=s.game;if(!y)return;shoo(g);const extra=boxes(g),{hero:h}=g;
  y.men.forEach((m,i)=>{
    const a=s.who(m.id),e=m.eye,walking=m.path.length>0&&g.time>=m.rest&&y.held!==m&&!y.caught;let to=e.yaw,fast=1.35;a.hush=g.time+9;
    if(walking){const [x,z,wait=0]=m.path[0],d=Math.hypot(x-a.x,z-a.z);if(d<1.35){m.path.shift();if(m.round)m.path.push([x,z,wait]);m.rest=g.time+wait}else{if(!a.goal||a.goal.x!==x||a.goal.z!==z||a.state!=="follow")s.walk(m.id,x,z,a.pace);to=Math.atan2(x-a.x,z-a.z)+(m.round?Math.sin(g.time*1.3+i*2)*.38:0);// Leaving the step he turns by way of the street, so his light never goes in at the door.
      if(m.id==="vale"&&a.x>-107.4&&to<0&&e.yaw>0)to=e.yaw+1}}
    else if(a.state==="follow"){a.state="still";a.goal=undefined}
    if(y.caught||y.held===m){to=angle(a,y.caught?h:y.last);fast=y.caught?6:y.lit?.22:2.6}
    else if(!walking&&m.round)to=m.id==="vale"&&a.x>-112?(a.x>-108?s.film?.3:.42:.92)+Math.sin(g.time*1.2)*(s.film?.2:a.x>-108?.38:.55):m.id==="mechanic1"&&a.x>-108&&a.z<478?-2.92:e.yaw+Math.sin(g.time*1.6+i)*dt*.5;
    else if(!walking&&typeof m.look!=="string"){to=angle(a,m.look);if(y.shut!==undefined&&m.path.length)fast=.42}
    else if(!walking&&m.look==="form")to=m.id==="mechanic3"?a.x>-110?-3.05:2.4:angle(a,s.who("mechanic3"));
    else if(!walking&&(m.look==="invoice"||m.look==="tito")){const o=s.who(m.look==="tito"&&m.id!=="mechanic2"?"mechanic2":"invoice");to=angle(a,o)}
    e.yaw=wrap(turn(e.yaw,to,fast*dt));if(!walking||m.round)a.yaw=e.yaw;e.x=a.x;e.z=a.z;e.y=a.y;m.on=m.look!=="up"||y.held===m||walking||!!y.caught;
    m.hot+=((y.held===m||y.caught?1:0)-m.hot)*Math.min(1,dt*7);const p=g.sets.get("torch"+i);if(!p)return;
    s.move(lamp(i),{x:e.x,y:e.y,z:e.z,yaw:e.yaw,t:m.hot,on:m.on});if(dt===0||(g.tick+i)%2===0)p.text=m.on?fan(g.world,e,rays,extra).map(n=>Math.round(n*5)).join(","):"";
  });
}
// All three have heard that it could be the forklift, and the forklift stood in the gap. Lars has gone to look.
function shut(s:Story){
  const y=yards.get(s)!,l=y.men[2],a=s.put(l.id,...guard,Math.PI/2);a.hold=grip;Object.assign(l.eye,{x:a.x,z:a.z,yaw:a.yaw});l.look=hole;y.shut=-1;y.bit="hole";y.line=y.said.has("hole")?99:0;
}
// Somebody points the other way. The light slides off slowly, close by his feet, and then Lars goes after it. The way is open once it has gone.
function clearGap(s:Story){const y=yards.get(s)!,l=y.men[2];y.bit="pickup";y.line=0;y.mute=y.said.has("pickup");l.path=[[...post.lars]];l.rest=s.game.time+2.8}
// The three of them, and a word for every place he can hide.
function argue(s:Story,g:Game,y:Yard){
  if(y.held||y.caught||g.time<y.next||!s.quiet)return;const h=g.hero,[b,t,l]=y.men;
  if(y.shut!==undefined&&y.line>=bits.hole.lines.length){if(y.shut<0||g.time<y.shut+2.2)return;clearGap(s)}
  else if(y.line>=bits[y.bit].lines.length){
    y.line=0;if(y.bit==="form")y.told.add("back");y.mute=false;const zone=near(h,taxi,17)&&!y.badge?"yard":h.x>-110&&h.z>471?"corridor":h.z<464?"lane":"yard",list=rounds[zone],was=y.bit;
    if(!y.badge&&y.idle>14){y.idle=0;y.line=99;s.say(pick(y,"bolt-wait-",4),0);y.next=g.time+s.due()+1;return}
    else if(!y.badge&&near(h,taxi,19)&&!y.told.has("taxi")){y.told.add("taxi");y.bit="taxi"}
    // On the way back Lars is sent for the form. He gets as far as the door, and asks.
    else if(was==="send"){y.bit="van";y.mute=y.said.has("van")}
    else if(y.told.has("sent")&&!y.told.has("form")&&!l.path.length){y.told.add("form");y.bit="form"}
    else if(y.badge)turnTo(y,["crane","who","pickup","van","hole","fall"]);
    else{if(y.zone!==zone){y.zone=zone;y.free=0}turnTo(y,list)}
    // Lars does the walking. He always does.
    const at=y.bit==="hole"?[[-124,474],[-117,475]]:!y.badge&&!["form","van"].includes(y.bit)&&(!y.told.has("sent")||y.told.has("form"))&&gap(s.who(l.id),{x:post.lars[0],z:post.lars[1]})>1.4?[[...post.lars]]:undefined;if(at){l.path=at.map(p=>[...p]);s.who(l.id).pace=3}
  }
  if(!y.line)y.said.add(y.bit);
  // Once everything has been said, the lights still go round, and now and then somebody mutters.
  if(y.mute&&!y.line&&g.time>y.hum&&y.hums<hums){y.hum=g.time+9;s.say(hum(++y.hums),.1);y.next=g.time+s.due()+.6}
  const bit=bits[y.bit],[id,look]=bit.lines[y.line++],who=s.script[id]?.[0];for(const m of [b,t,l]){m.look=m===l&&y.told.has("sent")&&!y.told.has("back")&&look!=="up"?"form":look;s.pose(m.id,look==="up"?"look":m.id===who&&typeof look!=="string"?"point":m.id===who&&look!=="invoice"?"argue":undefined,grip)}
  if(!y.mute)s.say(id,.1);y.next=Math.max(y.next,g.time+s.lasts(id)+.45)+(y.line>=bit.lines.length?bit.dwell??.3:0);
}
// Every exchange once. When there is nothing left to say they go round again without a word.
function turnTo(y:Yard,list:string[]){const id=list.find(o=>!y.said.has(o));y.mute=!id;y.bit=id??list[y.free++%list.length]}
// He is noticed first, and there is always time to be a cat.
function watch(s:Story,g:Game,dt:number){
  const y=yards.get(s)!,h=g.hero,now=g.time,extra=boxes(g),pace=Math.hypot(h.vx,h.vz);live(s,dt);
  y.idle=pace<.4?y.idle+dt:0;
  if(y.caught){s.n.seen=1;return now>y.caught?"fail":undefined}
  if(y.badge)return visit(s,g,y,dt,pace);
  if(y.search){if(now>y.next&&s.quiet){if(y.line<5){
    const id="bolt-vale-"+ ++y.line,[b,,,v]=y.men;s.say(id,.1);y.next=now+s.lasts(id)+.4;
    // He has said his piece. He turns to the street, and not through the door, and walks off along the front with his back to it. Then somebody says that he is coming in at the other end, and does.
    if(y.line===4){v.path=[[-102.3,455.8],[-130,457.4,1.4],[-109.6,457.2,2.6]];s.walk("invoice",-141,508,2);s.pose("invoice")}
    if(y.line===5){b.path=[[-107.2,489,.6],[-105.6,483.6,.4],[-104.8,476.4,1.7],[-113.6,475.4,.6],[-116.6,482,.4],[-113.4,489.2,.4]];b.round=true;b.rest=now+1.4}}else if(!y.held){s.say(pick(y,"bolt-search-",4),0);y.next=now+11}}
    // The way is open once he is well past the door.
    const v=y.men[3];if(y.shut!==undefined&&v.eye.x<-107.4){y.shut=undefined;v.path=v.path.filter(p=>p[0]<-105)}
  }else argue(s,g,y);
  if(y.shut===-1&&h.x>-110&&h.x<-102&&h.z<486)y.shut=now;const l=y.men[2];if(!y.search&&y.shut!==undefined&&l.path.length&&Math.abs(wrap(l.eye.yaw-Math.PI/2))>.8)y.shut=undefined;const ran=pace>6.4&&h.ground;
  let best=0,by:Man|undefined;for(const m of y.men){if(!m.on)continue;const k=Math.max(sees(m.eye,h,g.world,extra),Math.hypot(h.x-m.eye.x,h.z-m.eye.z)<1.5?.7:0,plain(m.eye,h,g,extra),y.search&&y.shut!==undefined&&m.id==="vale"&&near(m.eye,h,7)&&clear(g.world,m.eye,h,extra)?.95:0);if(k>best){best=k;by=m}}
  const noise=g.riding?pace>2?24:0:h.ground?loud(pace):0;if(!y.held&&now>y.heard)for(const m of y.men)if(hears(m.eye,h,noise,g.world,extra)){y.seen=Math.max(y.seen,.42);y.heard=now+4;best=Math.max(best,.01);by??=m;break}
  const w=s.who("gateman");if(noise>6&&near(w,h,7)&&s.bark(pick(y,"bolt-walt-",2),8))y.seen=Math.min(.38,y.seen+.2);
  y.out=best>.02?now:y.out;
  if(by&&(best>.02||y.seen>=.4)){
    if(best>.02)y.seen+=dt*(.45+best*1.3)*(ran?2.4:1);
    // The light creeps to where he was, and stays there. A noise brings it round faster.
    if(!y.held&&y.seen>=.4){y.held=by;y.lit=best>.02;y.last={x:h.x,z:h.z};y.warn=now+(best<=.02?1.2:keeper(y)===by?.15:Math.max(.8,(y.search?1.1:1.7)-.2*y.times++));s.pose(by.id,undefined,grip);cut(s,by.id==="vale"?pick(y,"bolt-search-",4):y.search?pick(y,"bolt-heard-",4):heard(y,by.id));y.next=now+2}
    // A noise buys no time in front of the man at the door, and running buys none anywhere.
    if(best>.9||ran&&best>.02)y.warn=Math.min(y.warn,now+.25);
    // A fair second. Then he has seen what he has seen.
    if(now<y.warn)y.seen=Math.min(y.seen,.72);else if(y.seen>=1){y.seen=1;y.held=by;y.last=h;y.caught=now+.75;y.why=keeper(y)===by?y.search?"door":"gap":y.search&&by===y.men[0]?"back":ran?"ran":"";s.hush();g.emit("shut",h,.6);for(const m of y.men){m.path=[];s.pose(m.id,m.id===by.id?"point":undefined,grip)}}
  }else if(now-y.out>.4)y.seen=Math.max(0,y.seen-dt*(y.held?.12:.24));
  if(y.held&&!y.caught&&now>y.warn&&now-y.out>.5&&s.quiet){if(!y.search){s.say(pick(y,"bolt-pull-",4),0);s.pose("invoice",undefined,"bolt")}y.held=undefined;y.next=now+2.4;y.seen=Math.min(y.seen,.3);if(!y.search)for(const m of y.men)if(m.look!=="form")m.look=y.shut!==undefined?hole:"invoice"}
  // The word for it: whether there is light on him now, how nearly he is seen, and how much the song should mind.
  s.n.lit=best>.02?1:0;s.n.seen=clamp(y.seen);s.heat=y.held?.58+y.seen*.4:Math.max((y.shut??0)>0||y.search&&y.shut!==undefined?.45:0,.12+y.seen*.6);crouch(s,g,y,dt,pace);return;
}
// The one who is shutting a way at the moment. Nobody argues with him.
const keeper=(y:Yard)=>y.shut===undefined?undefined:y.men[y.search?3:2];
// Under the floodlight anybody who is looking that way sees him, and so does anybody he is standing right behind.
const plain=(e:Man["eye"],h:Point,g:Game,extra:Block[])=>{const d=gap(e,h),front=Math.abs(wrap(angle(e,h)-e.yaw))<1.2;return near(h,pool,pool.r)&&d<18&&(front||d<6)&&clear(g.world,e,h,extra)?front?.75-d*.03:.12:0};
const says:Record<string,string[]>={mechanic1:["bolt-heard-1","bolt-heard-4"],mechanic2:["bolt-heard-3"],mechanic3:["bolt-heard-2"]};
const heard=(y:Yard,id:string)=>{const l=says[id];return l[y.turn++%l.length]};
// Standing still, he makes himself small.
function crouch(s:Story,g:Game,y:Yard,dt:number,pace:number){y.still=pace<.3&&g.hero.state==="foot"?y.still+dt:0;s.act(y.still>.35?"kneel":undefined)}
// A visitor is the opposite of a burglar: he walks, and he stays where they can see him.
function visit(s:Story,g:Game,y:Yard,dt:number,pace:number){
  const h=g.hero,now=g.time,l=y.men[2],a=s.who(l.id),extra=boxes(g);if(!y.search)argue(s,g,y);else if(now>y.next&&s.quiet&&y.line<3){const id="bolt-vale-"+ ++y.line;s.say(id,.1);y.next=now+s.lasts(id)+.4}
  if(!y.search){
    // Round a corner he comes the way the visitor went, and he hurries.
    const d=gap(a,h),c=y.crumbs,last=c[c.length-1]??a,open=d<14&&clear(g.world,{x:a.x,z:a.z,y:a.y},h,extra);if(gap(last,h)>1.4)c.push({x:h.x,z:h.z});if(open)c.length=0;while(c.length&&near(c[0],a,1.6))c.shift();
    a.pace=clamp(d*.8,2.2,open?5.2:8);if(!open&&c.length)l.path=[[c[0].x,c[0].z]];else if(d>4)l.path=[[h.x+(a.x-h.x)/d*2.6,h.z+(a.z-h.z)/d*2.6]];else l.path=[];l.look=h;
    // Walked into, he steps out of the way like anybody else.
    const on=(a.x-h.x)*h.vx+(a.z-h.z)*h.vz,side=(a.x-h.x)*h.vz-(a.z-h.z)*h.vx<0?-1:1;if(d<1.4&&pace>.1&&on>0){const v=Math.hypot(h.vx,h.vz)||1;l.path=[[a.x+h.vz/v*side*2.4,a.z-h.vx/v*side*2.4]]}if(office(h)&&d<7)l.path=[]}
  const tour=near(h,pickup,17)?1:near(h,taxi,13)?2:near(h,desk,9)?3:0,left=bits[y.bit].lines.length-y.line,quick=tour===2&&near(h,taxi,8);
  // Lars lets whoever is talking finish the line, and the joke if it is nearly over, before he shows anybody anything. At the taxi he is quicker.
  if(tour&&!y.search&&(left!==1||quick)&&!y.said.has("tour"+tour)&&near(a,h,14)){y.next=Math.max(y.next,now+.5);if(s.quiet||quick){y.said.add("tour"+tour);cut(s,"bolt-tour-"+tour);y.next=now+3.4}}
  y.met||=near(a,h,13)&&clear(g.world,{x:a.x,z:a.z,y:a.y},h,extra);const lost=y.met&&!y.search&&inside(h)&&!office(h)&&![...y.men.map(m=>({...m.eye})),{...s.who("gateman")}].some(e=>gap(e,h)<46&&clear(g.world,e,h,extra)),runs=pace>7.4||!!g.riding&&pace>3;
  const lit=office(h)||near(h,pool,pool.r)||near(a,h,4.5)||y.men.some(m=>m.on&&sees(m.eye,h,g.world,extra)>0);y.dark=lit||!y.met||y.search?0:y.dark+dt;
  // Out of the light they only get restless. Out of sight altogether they come and fetch him.
  y.seen=clamp(y.seen+dt*(runs?.75:lost?.2:y.dark>.8?y.seen<.5?.4:0:-.35));if(y.seen>.3&&(runs||lost||y.dark>.8)&&now>y.heard){y.heard=now+5;cut(s,"bolt-badge-"+(runs?1:2));y.next=now+3}
  s.n.guest=1;s.n.seen=y.seen;s.heat=.1;s.act();if(y.seen>=1){y.caught=now+.5;s.hush()}return;
}
const sheets:Record<string,[string,string][]>={
  gap:[["Too soon","That light moves on by itself. Let it."]],door:[["There you are","Let him walk off first. Then go."]],back:[["Seen","He looks in at the back. Do not be there."]],ran:[["Too quick","They know what running sounds like. Walk near them, and never through a light."]],
  in:[["Cut!","You were not in this scene."],["Seen","They thought you were the bolt's lawyer."],["Once more","Wait for the pointing. Then don't be where it points."]],
  out:[["There you are","He pulled out a chair for you. He had a pen."],["Seen","He said good evening. That was the worst part."],["Cut!","The light goes round. You go when it does not."]],
  tour:[["Visiting hours","Visitors are walked back to the gate. Everybody was very nice about it."]]};
// One of these every time, never the same one twice running.
const run=(kind:"in"|"out",done:(s:Story,g:Game,y:Yard)=>boolean|undefined):Step["tick"]=>(s,g,dt)=>{const y=yards.get(s)!,r=watch(s,g,dt);if(r==="fail"){const l=y.badge?sheets.tour:[...sheets[y.why]??[],...sheets[kind].slice((s.takes-1)%3),...sheets[kind]],o=l.find(p=>p[1]!==y.sheet)??l[0];y.sheet=o[1];s.now!.lost=o;return r}return y.caught?undefined:done(s,g,y)};
const sign=(s:Story,g:Game)=>{const y=yards.get(s)!;return y.badge||y.search||y.caught?[]:spot({...gate},"Sign the visitors' book",()=>{
  y.badge=true;y.seen=0;y.held=y.shut=undefined;const a=s.who("gateman");s.pose("gateman",undefined,"clipboard");a.yaw=angle(a,g.hero);g.hero.yaw=angle(g.hero,a);stop(s);talk(s,"bolt-sign",.1);y.next=g.time+s.due()+.6;s.act("write","pen");for(const m of y.men){m.look="invoice";s.pose(m.id,undefined,grip)}
},2.8)(s,g)};
export const watchers=(s:Story)=>yards.get(s)?.men??[];
const badge=(s:Story)=>!!yards.get(s)?.badge;

// ---- Films. The yard is always lit the same way, so every shot starts from where somebody stands.
const still=(s:Story,_g:Game,_t:number,dt:number)=>live(s,dt);
const at=(s:Story,id:string)=>id==="max"?s.game.hero:s.who(id);
// Close on a face, from in front and a little to one side.
const face=(s:Story,id:string,far=1.5,side=.5,fov=30):Frame=>{const a=at(s,id),h=id==="max"?1.56:1.64;return [a.x+Math.sin(a.yaw+side)*far,a.y+h+.05,a.z+Math.cos(a.yaw+side)*far,a.x,a.y+h-.15,a.z,fov]};
const walk:Shot[]=[
  // Mango Street. One of them on either side of the sign, and the light of a parked car along the pavement.
  {lamp:"hero",begin(s,g){dress(s,g);s.put("invoice",-98.7,483.55,2.45);s.place(-98.6,481.55,.75);s.car("hero","coupe",-96.4,467,0,"#d9433a").mate="khan";for(const m of yards.get(s)!.men){m.look="tito"}},
    from:()=>[-93.9,2.85,482.5,-98.7,2.5,482.52,31],to:()=>[-94.5,2.85,482.5,-98.7,2.52,482.52,31],tall:(_,k)=>[-93.3-k*.3,3.9,482.5,-98.7,2.62,482.5,56],say:["bolt-walk-1","bolt-walk-2"],tick:still,fade:"in"},
  // Through the wire and the one gap in the boxes, the way Max sees it.
  {begin(s){s.place(-100.6,475,-Math.PI/2);s.put("invoice",-111,475,-Math.PI/2);s.pose("invoice",undefined,"bolt");s.walk("invoice",-129,475,3.4)},from:()=>[-94.4,2.7,476.5,-108.5,2.5,475,28],to:()=>[-95.4,2.65,476.3,-108.5,2.5,475,25],tall:(_,k)=>[-94.6-k*.6,2.9,475.6,-108.5,3.6,474.7,50],for:3.8,tick:still},
  // One very small man, one very small bolt, and all the light there is. He turns on the spot, so that everybody can see it.
  {begin(s){s.put("invoice",...post.invoice,2.3);s.pose("invoice",undefined,"bolt")},from:()=>[-126.3,1.6,475.55,-130.6,2.85,475.05,38],to:()=>[-126.7,1.6,475.55,-130.6,2.95,475.05,32],tall:(_,k)=>[-126.3-k*.4,1.6,475.55,-130.5,2.7,475.05,42],say:["bolt-walk-3"],tick(s,g,t,dt){still(s,g,t,dt);s.who("invoice").yaw=2.3-t*.17}},
  {begin(s){for(const m of yards.get(s)!.men)m.look="invoice";s.put("mechanic1",-133.4,475.2,1.4).hold=grip},from:()=>[-128.9,2.95,474,-133.6,2.55,475.75,30],to:()=>[-129.1,2.92,474.05,-133.6,2.6,475.72,28],tall:(_,k)=>[-130.2-k*.2,2.8,476.3,-133.4,2.5,475.3,46],say:["bolt-walk-4"],tick:still}];
const tick:Shot[]=[
  // He has the back hem of the sheet in both hands. The light comes from where the floodlight stands, off a car behind the camera.
  {lamp:"hero",begin(s){const y=yards.get(s)!;s.car("hero","coupe",-142.5,455.5,-2.15,"#d9433a");s.place(-152.6,448.72,0);s.act("read");s.move("meter",{t:.3});s.n.seen=0;for(const m of y.men){m.look="up";m.path=[]}},from:()=>[-151.4,2.75,451.1,-152.55,2.42,448.75,38],to:()=>[-151.6,2.7,450.8,-152.55,2.42,448.75,34],tall:(_,k)=>[-151.7,2.9,451.3-k*.3,-152.55,2.2,448.75,40],for:2.3,tick:still},
  {begin(s){s.move("meter",{t:1})},from:()=>[-152.6,2.12,453.05,-152.6,2.02,452,42],to:()=>[-152.6,2.06,452.62,-152.6,2.02,452,34],tall:(_,k)=>[-152.6,2.1,453.05-k*.2,-152.6,2.02,452,58],say:["bolt-tick-3","bolt-tick-4"],tick:still}];
// The cars nobody crushed, one form each, and one more.
const cars=["CREAM SEDAN","RED PICKUP","PINK CONVERTIBLE","TEAL CAMPER","GREEN VAN","BLUE HATCH","YELLOW TAXI"];
const page=(s:Story,text:string)=>{const p=s.game.sets.get("form");if(p)p.text=text};
const mine=(s:Story)=>"DRIVER|"+s.town.name.toUpperCase();
// Under the tin roof, and not on it.
const inn=(s:Story)=>s.place(-106.75,466,-Math.PI/2,undefined,1.2);
const seat=(s:Story)=>{inn(s);s.build("form");page(s,cars[0])};
const forms:Shot[]=[
  {begin(s){seat(s);s.act("read");s.n.seen=0},from:()=>[-108.1,2.35,467.7,-106.85,2.55,466,40],to:()=>[-108.2,2.4,467.2,-106.85,2.58,466,40],say:["bolt-forms-1"],tick:still},
  // Faster and faster.
  {from:()=>[-107.26,3,466,-107.63,2.04,466,41],to:()=>[-107.3,2.92,466,-107.63,2.04,466,39],tall:()=>[-107.26,2.96,466,-107.63,2.04,466,60],say:["bolt-forms-2"],for:2.4,tick(s,_g,t,dt){still(s,_g,t,dt);page(s,cars[Math.min(6,Math.floor((t*.62)**1.6*1.6))])}},
  {begin(s){page(s,cars[6])},from:()=>[-107.22,2.5,465.96,-107.44,2.05,465.96,38],to:()=>[-107.23,2.47,465.98,-107.43,2.05,465.98,36],tall:(_,k)=>[-107.29,2.56-k*.04,466.02,-107.5,2.05,466.02,79],say:["bolt-forms-3"],tick:still},
  // We read it with him, and then there is only his face.
  {begin(s){page(s,mine(s))},from:()=>[-107.42,2.58,466,-107.69,2.05,466,38],to:()=>[-107.46,2.5,466,-107.69,2.05,466,36],tall:(_,k)=>[-107.42,2.62-k*.04,466,-107.69,2.05,466,74],say:["bolt-forms-4"],for:2.6,tick:still},
  {begin(s){s.act()},from:s=>face(s,"max",1.15,.4,28),to:s=>face(s,"max",.95,.4,28),for:1.7,tick:still},
  // The argument has stopped, and he has not noticed.
  {begin(s,g){dress(s,g,true);inn(s);s.put("vale",-107,457.6,1.6);const y=yards.get(s)!;for(const m of y.men)m.path=m.id==="vale"?[[-103.5,458.2,9]]:[];s.act("read")},from:()=>[-106,2.75,469.7,-106.05,2.6,466,34],to:()=>[-105.95,2.75,469.5,-105.3,2.45,458.7,30],tall:(_,k)=>k<.45?[-106,2.75,469.7,-106.6,2.6,466,48]:[-105.9,2.75,469.5,-105.4,2.45,458.7,40],say:["bolt-forms-5"],for:4,tick:still}];
// He is in no hurry. A goal always one step ahead keeps him at a walk.
const amble=(s:Story,x:number,z:number)=>{const h=s.game.hero,d=Math.hypot(x-h.x,z-h.z)||1;s.stroll(h.x+(x-h.x)/d*.355,h.z+(z-h.z)/d*.355)};
// Vale has walked through his own yard to be at the gate first, and now he has the book.
const book:Shot[]=[
  {begin(s,g){empty(g);const y=yards.get(s)!;stop(s);s.act();y.men.splice(3);s.strike(lamp(3));// One light is enough to talk by.
      [[-102.8,480.2],[-103.7,477.2],[-107.6,479.8]].forEach(([x,z],i)=>{const m=y.men[i],a=s.put(m.id,x,z,0);a.hold=grip;m.path=[];m.look=i?"up":marks.max;m.eye.yaw=a.yaw=angle(a,marks.max)});
      s.place(marks.max.x,marks.max.z,0);s.put("vale",marks.vale.x,marks.vale.z,Math.PI);s.pose("vale",undefined,"clipboard");s.put("gateman",walt.x,walt.z,-2.6)},
    from:()=>[-105.35,2.95,483.5,-104.2,2.72,487.3,30],to:()=>[-105.15,2.9,484,-104.25,2.72,487.3,26],tall:(_,k)=>[-105.3,2.9,483.6+k*.4,-104.3,2.7,487.3,34],say:["bolt-out-1"],tick:still,fade:"in"},
  {begin(s){s.pose("vale","reach","clipboard")},from:()=>[-106,2.7,485.7,-104.5,2.5,487,36],to:()=>[-105.9,2.7,485.75,-104.5,2.52,487,33],say:["bolt-out-2"],tick:still},
  {begin(s){s.pose("vale",undefined,"clipboard")},from:s=>face(s,"max",1.45,-.4,31),to:s=>face(s,"max",1.3,-.36,29),say:["bolt-out-3"],tick:still},
  {from:s=>face(s,"vale",1.35,.34,30),to:s=>face(s,"vale",1.2,.28,28),say:["bolt-out-4"],tick:still},
  // Max goes, and Vale watches him go. Nobody stops anybody.
  {begin(s){s.put("vale",-103.2,486.6,1.35);s.pose("vale","arms");s.place(-100.6,486.6,2.7)},from:()=>[-96.9,2.3,479.2,-102.3,2.45,486.4,34],to:()=>[-96.7,2.3,478.8,-102.6,2.45,486.4,30],tall:(_,k)=>[-96.4,2.5,475,-101.7+k*1.1,2.3,486.5,54],for:2.8,tick(s,g,t,dt){still(s,g,t,dt);amble(s,-97.9,481.2)}}];
const marks={max:{x:-104.4,z:485},vale:{x:-104.4,z:487.1}};
// The street and the car, picked up after the yard has gone to bed.
const empties=(s:Story)=>{yards.delete(s);s.build("yard");park(s)};
// Invoice sends the bill and is off, whether anybody watched him go or not.
const gone=(s:Story)=>s.put("invoice",-112,340,0);
// Parking a car empties it, so whoever was in it gets back in.
const park=(s:Story)=>{const c=s.car("hero","coupe",curb[0],curb[1],curb[2],"#d9433a");if(s.game.hero.ride==="hero")c.driver="hero";c.mate="khan";return c};
// On an upright phone each of them gets the picture to himself, and with both of them talking it belongs to whoever speaks.
const snug=(x:number)=>(_:Story,k:number):Frame=>[x*1.05-96.3,2.27,448.3-k*.06,x-96.3,2.08,447,40],pair=(s:Story,k:number)=>snug(s.line?.who==="max"?.42:-.4)(s,k);
const drizzle=(s:Story,g:Game,t:number,dt:number)=>{live(s,dt);empty(g)};
const away=(s:Story,g:Game,t:number,dt:number)=>{drizzle(s,g,t,dt);amble(s,g.hero.x,g.hero.z+9)};
// Under the edge of the roof, where both of them fit. Later there is only one, and nothing else has changed.
type Frame=[number,number,number,number,number,number,number];
const both:Frame=[-96.3,2.25,448.36,-96.3,2.01,447,44],him:Frame=[-96.82,2.27,448.3,-96.68,2.08,447,34],max:Frame=[-95.76,2.27,448.3,-95.9,2.08,447,34];
const car:Shot[]=[
  // He began to read the bill while Max was still coming. Here he finishes it, by the window.
  {begin(s,g){if(!s.n.bill)s.say("bolt-bill-1",0);const y=yards.get(s);if(y){y.men.forEach((_,i)=>s.strike(lamp(i)));y.men=[]}empty(g);park(s);s.ride("hero");s.n={};s.pose("khan","lean");s.put("invoice",-94.75,447.5,-1.75);s.pose("invoice",undefined,"bill")},from:()=>[-97.4,2.8,451.6,-95.4,2.42,447.4,36],to:()=>[-97.2,2.78,451.3,-95.4,2.44,447.4,35],tall:()=>[-97,2.8,451.8,-95.2,2.35,447.4,46],tick:drizzle},
  // He has gone, and so has the joke.
  {begin(s){gone(s);s.song="rain"},from:()=>both,to:()=>[-96.3,2.24,448.3,-96.3,2.01,447,44],tall:pair,say:["bolt-car-1","bolt-car-2"],tick:drizzle},
  // His whole face, and then none of it.
  {begin(s){s.pose("khan","slump")},from:()=>him,to:()=>[-96.8,2.26,448.2,-96.68,2.08,447,34],tall:snug(-.4),say:["bolt-car-3"],for:4,tick:drizzle},
  {from:()=>max,tall:snug(.42),say:["bolt-car-4"],tick:drizzle},
  {from:()=>[-96.8,2.26,448.2,-96.68,2.08,447,34],tall:snug(-.4),say:["bolt-car-5"],for:3,tick:drizzle},
  {from:()=>max,to:()=>[-95.78,2.26,448.22,-95.9,2.08,447,34],tall:snug(.42),say:["bolt-car-6"],for:2.8,tick:drizzle}];
// From behind the car: the road, the lamp, a small man going away, and nobody at the wheel. The one good tune of the song is kept for this, four bars of it.
const alone:Shot[]=[
  {lamp:"hero",begin(s,g){park(s);s.pose("khan","slump");s.place(-94.4,455,0);g.emit("cue",g.hero,1,"music:chorus")},from:s=>[-95,3.15,440.6,-95.6,2.2,s.game.hero.z,30],to:s=>[-95,3.2,440.2,-95.6,2.2,s.game.hero.z,30],tall:s=>[-95.2,3.3,439.6,-95.1,2,s.game.hero.z,32],for:4.2,tick:away},
  {from:()=>both,to:()=>[-96.3,2.24,448.3,-96.3,2.01,447,44],tall:snug(-.4),say:["bolt-car-7"],for:4.8,tick:drizzle},
  {lamp:"hero",begin(s){s.place(-92.2,458,0)},from:s=>[-94.6,4.2,437.5,-95,2.2,s.game.hero.z,30],to:s=>[-94.4,7.4,432.5,-95.2,1.4,s.game.hero.z,30],tall:(s,k)=>[-94.6,4.2+k*3.2,437.5-k*5,-94,2.2-k*.8,s.game.hero.z,39],for:5.6,tick:away,fade:"out"},
  // Nothing but the rain.
  {begin(s,g){g.emit("cue",g.hero,1,"hush")},from:()=>both,for:1.8,fade:"black",tick:drizzle}];

// While the gap is shut the way leads up to the edge of the light, and no further.
const held=(s:Story)=>near(s.game.hero,P(ways[11]),2.6),dash=(s:Story)=>{const h=s.game.hero;return badge(s)?taxi:yards.get(s)?.shut!==undefined?held(s)?undefined:P(ways[11]):h.z>473&&h.x>-114?{x:-104.6,z:471.6}:corner};
// Any side of the taxi will do, and so will the top of it.
const lift=spot(taxi,"Lift the tarp",s=>{s.n.lift=1},5.8);
// The ways through the yard, end to end: from behind the taxi along the dark side, through the office, out by the gate and back under the lights to the bonnet.
const ways=[[-152.6,448],[-148,447.6],[-136,441.4],[-129,441.4],[-124,455.5],[-119,457],[-105.4,458.6],[-104.6,461.4],[-105.4,466],[-106,470.6],[-105,473],[-104.8,479.8],[-104.4,488.4],[-125.5,490.2],[-134,487.2],[-146,487.2],[-152,484],[-154,474],[-153,462],[-152.6,456.6]],stops={taxi:[0,19],corner:[6],desk:[8],wait:[11],gate:[12]};
const far=ways.map((p,i)=>i&&Math.hypot(p[0]-ways[i-1][0],p[1]-ways[i-1][1])).map((_,i,l)=>l.slice(0,i+1).reduce((a,b)=>a+b,0));
const open=(g:Game,a:Point,b:Point)=>{const n=Math.ceil(gap(a,b)/.5);for(let i=1;i<=n;i++)if(g.world.hit(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,.4,1.2,1.7,.62))return false;return true};
// The painted arrows, by the shortest of these that he can walk to from where he stands.
export function lead(s:Story,g:Game,to:keyof typeof stops,on:number[][]=[]){
  if(g.tick%12&&s.track)return;const h={x:g.hero.x,z:g.hero.z},street=h.x>-101.4&&h.z>453.6,from=street?{x:-98.8,z:488.4}:h,ends=stops[to],goal=ways[ends[0]],next=on.findLastIndex(p=>gap(h,P(p))<14&&open(g,h,P(p)));
  // A corner he is already round is never pointed back to.
  if(next>=0){s.track=[[h.x,h.z],...on.slice(next)];return}
  if(!street&&open(g,h,P(goal))&&(badge(s)||gap(h,P(goal))<12)){s.track=[[h.x,h.z],goal,...on];return}
  const all=ways.flatMap((p,i)=>ends.map(e=>({i,e,d:gap(from,P(p))+Math.abs(far[i]-far[e])}))).sort((a,b)=>a.d-b.d),best=all.find(o=>open(g,from,P(ways[o.i])))??all[0],{i,e}=best;
  s.track=[[h.x,h.z],...street?[[from.x,from.z]]:[],...i<=e?ways.slice(i,e+1):ways.slice(e,i+1).reverse(),...on];
}
const P=([x,z]:number[])=>({x,z});
const reach=(s:Story,g:Game)=>{const y=yards.get(s)!,h=g.hero;if(!y.told.has("cart")&&s.quiet&&!y.held&&y.seen<.2&&near(h,cart,5)&&s.step>1){y.told.add("cart");s.say("bolt-tick-2",0);y.next=g.time+2.4}};
export const mission:Mission={id:"bolt",title:"One Bolt",end:"quiet",hour:22.5,pay:0,call:"Meet Invoice at the freight yard",air:{fog:.42,wet:.35},song:"hush",at:[-98,487,Math.PI],steps:[
  {film:walk,begin(s){yards.delete(s)},end(s,g){dress(s,g);s.place(-98.6,481.2,0)}},
  {mark:[-98.6,481.2,0],busy:true,foot:true,todo:s=>badge(s)?"Stay in the light, and walk":(yards.get(s)?.shut??0)>0?"Wait for the light to move":"Slip past while they argue",goal:dash,begin(s,g){if(s.cold||!yards.has(s))dress(s,g);if(!badge(s))shut(s)},spots:sign,
    tick:run("in",(s,g,y)=>{if(y.shut!==undefined&&held(s))s.track=undefined;else lead(s,g,badge(s)?"taxi":y.shut===undefined?"corner":"wait");return near(g.hero,taxi,13)||!badge(s)&&near(g.hero,corner,2.6)})},
  {mark:[corner.x,corner.z,-Math.PI/2],busy:true,foot:true,todo:s=>badge(s)?"Stay in the light, and walk":"Find what is ticking",goal:()=>taxi,begin(s,g){if(s.cold)dress(s,g);const y=yards.get(s)!;if(y.shut!==undefined){clearGap(s);y.shut=undefined}},spots:(s,g)=>[...lift(s,g),...sign(s,g)],
    tick:run("in",(s,g)=>{lead(s,g,"taxi");reach(s,g);return !!s.n.lift})},
  {film:tick,end(s,g){dress(s,g);s.place(-150.7,448.2,Math.PI/2)}},
  {mark:[-150.7,448.2,Math.PI/2],busy:true,foot:true,todo:"Read the forms in the office",goal:()=>desk,begin(s,g){if(s.cold)dress(s,g);const y=yards.get(s)!,l=y.men[2];if(!y.badge){y.bit="send";y.line=0;y.told.add("sent").add("taxi");l.path=[[-117,475],[-109,475.2],[-105.4,476.2]];s.who(l.id).pace=4.2}},spots:(s,g)=>[...spot(desk,"Read the wreck forms",st=>{st.n.read=1},1.9)(s,g),...sign(s,g)],
    tick:run("in",(s,g)=>{lead(s,g,"desk");return !!s.n.read})},
  {film:forms,end(s,g){dress(s,g,true);s.strike("form");inn(s);g.hero.yaw=2.8}},
  {mark:[-106.75,466,2.8,undefined,1.2],busy:true,foot:true,todo:s=>badge(s)?"Sign out at the gate":yards.get(s)?.shut!==undefined?"Wait. He is at the door":"Get out through the fence",goal:s=>badge(s)?gate:{x:-99.4,z:449},
    // Whoever signed in finds Vale outside the front door, on his way to the book.
    begin(s,g){if(s.cold)dress(s,g,true);const y=yards.get(s)!;s.n.done=0;if(!y.badge)return;y.shut=undefined;const v=y.men[3],a=s.put("vale",-110.2,472.6,.9);a.hold=grip;a.pace=2.2;Object.assign(v,{path:[[-106,477],[-105.6,486],[-104.6,491.2]],round:false});Object.assign(v.eye,{x:a.x,z:a.z,yaw:a.yaw});for(const m of y.men.slice(0,3)){m.path=[];m.round=false;m.look="invoice";s.pose(m.id,undefined,grip)}s.pose("gateman",undefined,"clipboard")},
    // First he tells them to look for it. Then he has time for a visitor.
    spots:(s,g)=>{const y=yards.get(s)!;return y.badge&&y.line>=3&&s.quiet?spot(gate,"Sign out",()=>{s.n.done=1;s.film=new Film(book)},4.6)(s,g):[]},
    tick:run("out",(s,g,y)=>{const h=g.hero;if(y.badge){const v=y.men[3];lead(s,g,"gate");if(!v.path.length)v.look=h;return false}if(y.shut!==undefined)s.track=undefined;else lead(s,g,"corner",[[-103,457.4],[-103,452.4],[-99.4,449]]);return !inside(h)}),
    end(s){if(!s.n.done)return;const y=yards.get(s)!;y.men.splice(3);s.strike(lamp(3));for(const m of y.men){m.path=[];m.look=marks.max}s.put("vale",-103.2,486.6,1.35);s.pose("vale","arms");s.put("gateman",walt.x,walt.z,-2.6);s.track=undefined;s.place(-98.4,480,Math.PI)}},
  {mark:[-99,456,Math.PI],busy:true,todo:"Get in. Khan is waiting",goal:s=>s.go("hero"),begin(s,g){if(s.cold)dress(s,g,true);const c=s.go("hero"),y=yards.get(s)!;y.held=undefined;s.track=undefined;if(gap(c,g.hero)>120&&g.hero.ride!=="hero")park(s);s.n={};s.act();s.heat=0;s.hush();s.put("invoice",-94.6,449.4,-2.4);s.pose("invoice",undefined,"bill");},
    tick(s,g,dt){live(s,dt);empty(g);if(!s.n.bill&&s.quiet){s.n.bill=1;s.say("bolt-bill-1",0)}return g.hero.ride==="hero"}},
  // Vale has gone home. Nobody is watching the street.
  {film:car,mark:[-99,456,Math.PI],begin(s){if(s.cold)empties(s);s.put("vale",44,190,-1.6)},end(s){s.air={wet:1,rain:.8,fog:.35};s.song="rain";gone(s);park(s);s.ride("hero")}},
  // He gets out himself. The engine never starts.
  {todo:s=>s.game.riding?"Walk away. Press {hop}":"Walk away",mark:[curb[0],curb[1],curb[2],"hero"],begin(s){if(!s.cold)return;empties(s);s.song="rain";s.air={wet:1,rain:.8,fog:.35}},busy:true,goal:s=>s.game.riding?undefined:{x:-99,z:472},tick(s,g,dt){const c=s.go("hero"),h=g.hero;empty(g);live(s,dt);if(h.ride==="hero"){Object.assign(c,{x:curb[0],z:curb[1],yaw:curb[2],vx:0,vz:0});Object.assign(h,{vx:0,vz:0})}s.pose("khan","slump");return !g.riding&&gap(h,c)>11}},
  {film:alone,end(s){for(const n of ["torch0","torch1","torch2","torch3","meter","form"])s.strike(n);s.place(-98.8,506,0);s.clean(true);s.sweep(true);s.air={wet:1,rain:.5,fog:.45};s.pose("khan");s.song="";s.n={}}},
]};
