import type { Look,Shot } from "../film.ts";
import type { Actor,Game,Vehicle } from "../game.ts";
import { speed } from "../ride.ts";
import { angle,clamp,mix,type Point } from "../spatial.ts";
import type { Mission,Place,Step,Story } from "../story.ts";
import { Double } from "./double.ts";
import { abreast,ahead,gap,near } from "./kit.ts";

// Scene 1. A star gets in on the wrong side and says one word.
// The hero's car is "stunt" and the one just like it is "double". Khan rides in the first, Duke drives the second.
const red="#b3121d",east=Math.PI/2;
// The way out: Harbour Road, all the way up the strip past the pier, back down Market Street, and round to the car park.
const line=[[-128,337],[-104,338],[-84,347],[8,350],[24,338],[28,316],[28,-280],[22,-296],[8,-300],[-70,-300],[-86,-296],[-90,-280],[-90,104],[-96,117],[-110,120],[-184,120],[-197,126],[-200,140],[-200,254]];
// Where a flare burns on the way, so that he always drives towards a light.
const gates:Point[]=[{x:14,z:350},{x:28,z:150},{x:28,z:-60},{x:28,z:-292},{x:-84,z:-300},{x:-90,z:-110},{x:-90,z:108},{x:-190,z:120}];
const ramp={x:-200,z:262},edge=-116,slow=.28;
// Three ways of saying cut, in turn.
const cuts:Record<string,[string,string][]>={
  double:[["Cut!","Both cars stopped. Only one of them was meant to."],["Cut!","The double did it better. He has asked us to mention it."],["Reset, please","Same rain, same road, more road this time."]],
  jump:[["Nearly","The script says he lands. He skipped a page."],["Once more","Gravity was early. Everybody else was very good."],["Again, please","The arrow points at the gap. It was a hint."]],
};
const lose=(s:Story,k:keyof typeof cuts)=>{s.now!.lost=cuts[k][(s.takes-1)%3];return "fail" as const};
// One of four, in turn, and only when nobody is talking.
const one=(s:Story,base:string,every:number,of=4)=>{
  const t=s.game.time;if(!s.quiet||t-(s.told[base]??-99)<every)return false;s.told[base]=t;s.n[base]=(s.n[base]??0)+1;s.say("drive-"+base+"-"+((s.n[base]-1)%of+1),0);return true;
};

// The two of them in the car. If he climbs out, or loses it, it comes back to him.
function wheel(s:Story,g:Game){
  const c=s.go("stunt"),h=g.hero;c.mate="khan";if(h.ride==="stunt"){s.n.out=0;return true}
  s.n.out=(s.n.out??0)+1;if((c.sunk||gap(c,h)>90||Math.abs(c.y-h.y)>9&&gap(c,h)>25)&&h.state!=="chute"&&h.ground){g.tow(c);g.emit("rescue",c)}return false;
}
const back=(s:Story,to:(s:Story)=>Place|undefined)=>(s:Story)=>s.game.hero.ride==="stunt"?to(s):s.go("stunt");
const task=(text:string)=>(s:Story)=>s.game.hero.ride==="stunt"?text:"Get back in the car";
// What Khan makes of it all, for as long as he is driving.
function chat(s:Story,g:Game,dt:number){
  const c=g.riding,h=g.hero;if(!c)return;const v=speed(c),n=s.n;
  for(const e of g.events)if(e.kind==="crash"&&e.force>.28&&near(e,h,3.2)){n.dents=(n.dents??0)+e.force*1.6;one(s,"hit",11)}
  n.idle=v<1.5?(n.idle??0)+dt:0;if(n.idle>4.5&&one(s,"wait",9))n.idle=0;
  n.clean=v>34&&!g.events.some(e=>e.kind==="crash")?(n.clean??0)+dt:Math.max(0,(n.clean??0)-dt*3);if(n.clean>13&&one(s,"good",24))n.clean=0;
  if(v>22&&g.tick%4===0)for(const o of g.cars)if(o!==c&&o.id!=="double"&&Math.abs(o.x-c.x)<3.4&&Math.abs(o.z-c.z)<3.4&&Math.hypot(o.vx-c.vx,o.vz-c.vz)>18&&!g.events.some(e=>e.kind==="crash")){one(s,"near",15);break}
  if(s.time>5&&h.x<-96&&h.x>-170&&h.z>326&&h.z<366&&h.vx<-6)one(s,"wrong",12);
}
// The next light on the way. Off the line, it is the nearest one still to come.
function gate(s:Story):Place{
  const h=s.game.hero,at=abreast(line,h,false,s.n.along??-1);if(at.d<40)s.n.along=at.s;const now=s.n.along??0;
  for(const p of gates)if(abreast(line,p).s>now+22)return p;return ramp;
}

// People on both pavements with their phones up. Whoever he has passed runs on ahead, where he cannot see them do it.
function throng(s:Story,g:Game,many=g.small?10:20){
  if(g.tick%20)return;const h=g.hero,now=abreast(line,h,false,s.n.along??-1);if(now.d>40)return;
  const fans=s.fans,seen=(p:Point)=>!g.flow.hidden(p.x,p.z,150,1),free=g.actors.filter(a=>!a.fixed&&!a.stay&&a.floor===undefined&&a.kind!=="goon"&&a.state==="stroll"&&gap(a,h)>70);
  const first=s.time<.5?18:62;
  for(let tries=0;tries<4;tries++){
    const old=fans.length<many?free.pop():fans.find(a=>gap(a,h)>45&&!seen(a)&&abreast(line,a).s<now.s);if(!old)return;
    // Knots of three at the kerb, a little apart.
    const k=(s.n.fan=(s.n.fan??0)+1),spot=Math.floor(k/3),q=now.s+first+(spot%6)*15+(k%3)*1.1,p=ahead(line,q),n=ahead(line,q+4),yaw=angle(p,n),side=spot%2?1:-1,wide=p.x>20&&p.x<36?12.6+k%3*.5:8.4+k%3*.4,x=p.x+Math.cos(yaw)*side*wide,z=p.z-Math.sin(yaw)*side*wide,y=g.world.floor(x,z,g.world.land(x,z)+1);
    if(g.world.hit(x,z,.6,y,1.7)||[...g.near(x,z)].some(o=>gap(o,{x,z})<1.2)||s.time>=.5&&gap({x,z},h)<100&&seen({x,z}))continue;
    Object.assign(old,{x,y,z,home:{x,z},axis:undefined,look:yaw-side*east,role:undefined,pal:undefined,yaw:yaw-side*east,walk:0,vx:0,vy:0,vz:0,goal:undefined,state:"still",until:1e9,clip:(["phone","cheer","phone","point","phone","clap"] as const)[k%6]});
    if(!fans.includes(old))fans.push(old);
  }
}
// They turn as he goes by, and one of them has something to say.
function gawp(s:Story,g:Game){const h=g.hero;for(const a of s.fans)if(near(a,h,40)){a.yaw=angle(a,h);if(near(a,h,15)&&g.riding&&speed(g.riding)>14&&s.quiet&&g.time-(s.told.fan??-99)>13){a.id="fan";one(s,"fan",0);s.told.fan=g.time}}}

// The set as it stands on the night: lamps, crew, and two red cars.
const crew:[string,string,number,number,number][]=[["pip","skater",-141.6,334.9,1],["grip1","gym",-150.5,338.6,1.5],["grip2","dancer",-158.8,338.6,1.4],["boom","surfer",-119.4,334.7,-1],["focus","tourist",-131.5,341.2,2.6],["runner","foodie",-110.6,334.6,-1.4]];
function floor(s:Story,g:Game){
  s.build("lot");for(const [id,kind,x,z,yaw] of crew)if(!g.actor(id))s.extra(id,"Crew",kind,x,z,yaw);
  s.pose("grip1","arms");s.pose("grip2","phone","phone");s.pose("boom","carry");s.pose("focus","look","camera");s.pose("runner","listen","clipboard");s.pose("pip","read","clipboard");
}
function stunt(s:Story,g:Game,x:number,z:number,yaw:number,y?:number){const c=s.car("stunt","coupe",x,z,yaw,red,y);c.mate="khan";c.loan=true;return c}
function twin(s:Story,x:number,z:number,yaw:number){const c=s.car("double","coupe",x,z,yaw,red);c.driver="duke";c.keep=false;return c}
const duels=new WeakMap<Story,Double>();

// The gun: cold starts put the car back where the step begins.
const go:Step={
  mark:[-128,337,east,"stunt"],todo:task("Drive"),goal:back(undefined as never,gate),
  begin(s,g){
    floor(s,g);if(s.cold||!g.vehicle("stunt"))stunt(s,g,-128,337,east);s.n.dents=0;twin(s,-156,337,east);s.track=undefined;s.heat=.35;s.go("stunt").mate="khan";
    s.say("drive-go-1",1.2);s.say("drive-go-2");s.say("drive-go-3");
    // The tea table and everybody near it leave in a hurry.
    for(const [id,x,z] of [["boom",-112,331],["runner",-104,331],["focus",-128,342.6]] as const)s.walk(id,x,z,5);s.pose("pip","cheer");
  },
  tick(s,g,dt){chat(s,g,dt);throng(s,g);gawp(s,g);return wheel(s,g)&&(g.hero.x>-92||gap(g.hero,{x:-128,z:337})>44)},
};
export const mission:Mission={id:"drive",title:"Drive",hour:20.2,pay:60,at:[-66,-452,0],steps:[go]};
void mix;void clamp;export type { Look,Shot,Actor,Vehicle };
