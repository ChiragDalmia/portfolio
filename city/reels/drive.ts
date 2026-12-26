import type { Look,Shot } from "../film.ts";
import type { Game,Vehicle } from "../game.ts";
import { speed } from "../ride.ts";
import { angle,clamp,wrap as turn,type Point } from "../spatial.ts";
import type { Mission,Place,Step,Story } from "../story.ts";
import { Double } from "./double.ts";
import { abreast,ahead,gap,near } from "./kit.ts";

// Scene 1. A star gets in on the wrong side and says one word.
// The hero's car is "stunt" and the one just like it is "double". Khan rides in the first, Duke drives the second.
const red="#d9433a",east=Math.PI/2,ramp={x:-197,z:268.6},wet={wet:1,rain:.75,fog:.2};
const boot:[number,number,number,string]=[-128,337,east,"stunt"],run:[number,number,number,string,number]=[-171,287.4,east,"stunt",12],home={x:-128,z:337};
// Harbour Road, up the strip past the pier, across the top and back down Market Street, round and round until somebody gives up.
const ring=[[-84,350],[8,350],[23,343],[28,328],[28,-284],[22,-297],[10,-300],[-74,-300],[-86,-296],[-90,-284],[-90,334],[-89,345]];
// Where a flare burns on the way, so that he always drives towards a light.
const gates:Point[]=[{x:6,z:350},{x:28,z:150},{x:28,z:-60},{x:28,z:-270},{x:-78,z:-300},{x:-90,z:-110},{x:-90,z:96},{x:-90,z:310}],lap=gates.map(p=>abreast(ring,p,true).s);
// Three ways of saying cut, in turn.
const cuts:Record<"double"|"jump",[string,string][]>={
  double:[["Cut!","Both cars stopped. Only one of them was meant to."],["Cut!","The double did it better. He has asked us to mention it."],["Reset, please","Same rain, same road, more road this time."]],
  jump:[["Nearly","The script says he lands. He skipped a page."],["Once more","Gravity was early. Everybody else was very good."],["Again, please","The arrow points at the gap. It was a hint."]],
};
const lose=(s:Story,k:keyof typeof cuts)=>{s.now!.lost=cuts[k][(s.takes-1)%3];return "fail" as const};
// One of four, in turn, and only when nobody is talking.
const one=(s:Story,base:string,every:number)=>{
  const t=s.game.time;if(!s.quiet||t-(s.told[base]??-99)<every)return false;s.told[base]=t;s.n[base]=(s.n[base]??0)+1;const id=["drive",base,(s.n[base]-1)%4+1].join("-");s.say(id,0);return true;
};

// The two of them in the car. If he climbs out, or loses it, it comes back to him.
function wheel(s:Story,g:Game){
  const c=s.go("stunt"),h=g.hero;c.mate="khan";c.harm=0;if(h.ride==="stunt"){c.driver="hero";return true}
  if((c.sunk||gap(c,h)>90)&&h.state==="foot"&&h.ground&&!h.ride){g.tow(c);g.emit("rescue",c)}return false;
}
const task=(text:string)=>(s:Story)=>s.game.hero.ride==="stunt"?text:"Get back in the car";
const back=(to:(s:Story)=>Place|undefined)=>(s:Story)=>s.game.hero.ride==="stunt"?to(s):s.go("stunt");
// The next light on the way. Off the road, it is the last one he was making for.
const gate=(s:Story):Place=>{
  const h=s.game.hero,at=abreast(ring,h,true,s.n.along??-1);if(at.d<45)s.n.along=at.s;const now=s.n.along??0;
  let best=gates[0],least=1e9;gates.forEach((p,i)=>{const d=(lap[i]-now-24+at.total*2)%at.total;if(d<least){least=d;best=p}});return best;
};
// What Khan makes of it all, for as long as he is being driven.
function chat(s:Story,g:Game,dt:number){
  const c=g.riding,h=g.hero;if(!c)return;const v=speed(c),n=s.n,hit=g.events.find(e=>e.kind==="crash"&&e.force>.28&&near(e,h,3.2));
  if(hit)one(s,"hit",11);
  // The sidewalk in front of the set is the wrong way home.
  if(s.step>1&&s.step<4&&v>9&&gap(h,home)<42&&(home.x-h.x)*h.vx+(home.z-h.z)*h.vz>0&&h.z<343)one(s,"wrong",20);n.idle=v<1.5?(n.idle??0)+dt:0;if(n.idle>4.5&&one(s,"wait",9))n.idle=0;
  n.clean=hit?0:v>34?(n.clean??0)+dt:Math.max(0,(n.clean??0)-dt);if(n.clean>12&&one(s,"good",24))n.clean=0;
  if(v>22&&!hit&&g.tick%4===0&&g.cars.some(o=>o!==c&&o.id!=="double"&&Math.abs(o.x-c.x)<3.4&&Math.abs(o.z-c.z)<3.4&&Math.hypot(o.vx-c.vx,o.vz-c.vz)>18))one(s,"near",15);
}

// People on both sidewalks with their phones up. Whoever he has passed runs on ahead, where he cannot see them do it.
function throng(s:Story,g:Game){
  const h=g.hero,fans=s.fans;
  // They turn as he goes by, and one of them has something to say.
  for(const a of fans)if(near(a,h,40)){a.yaw=angle(a,h);if(near(a,h,16)&&s.time>9&&g.riding&&s.quiet&&g.time-(s.told.fan??-99)>13){for(const o of fans)if(o.id==="fan")o.id="fan"+g.tick;a.id="fan";one(s,"fan",13)}}
  if(g.tick%20)return;const now=abreast(ring,h,true,s.n.along??-1);if(now.d>45)return;
  const many=g.small?10:21,free=g.actors.filter(a=>!a.fixed&&!a.stay&&a.floor===undefined&&a.kind!=="goon"&&a.state==="stroll"&&gap(a,h)>70);
  for(let i=0;i<5;i++){
    const old=fans.length<many?free.pop():fans.find(a=>gap(a,h)>40&&(a.x-h.x)*h.vx+(a.z-h.z)*h.vz<0&&g.flow.hidden(a.x,a.z,140,1));if(!old)return;
    // In threes at the curb, never two crowds in a row on the same side.
    const k=(s.n.knot=(s.n.knot??0)+1),knot=Math.floor(k/3),q=now.s+(fans.length<many?90:130)+(knot%6)*16+(k%3)*1.2,p=ahead(ring,q,true),yaw=angle(p,ahead(ring,q+4,true)),side=knot%2?1:-1,wide=(Math.abs(p.x-28)<9&&Math.abs(p.z)<300?12.4:8.6)+(k%3)*.4,x=p.x+Math.cos(yaw)*side*wide,z=p.z-Math.sin(yaw)*side*wide,y=g.world.floor(x,z,g.world.land(x,z)+1);
    // Nobody stands on the outside of a bend.
    if(Math.cos(angle(p,ahead(ring,q+26,true))-angle(ahead(ring,q-26,true),p))<.9)continue;
    if(gap(p,h)<70||g.world.hit(x,z,.6,y,1.7)||g.near(x,z).some(o=>!g.gone.has(o)&&gap(o,{x,z})<1.2)||gap({x,z},h)<110&&!g.flow.hidden(x,z,110,1))continue;
    // Eight of them film it. There are only so many telephones to hand out, and the rest have hands to wave.
    const clip=(["phone","cheer","phone","point","phone","clap"] as const)[k%6],film=clip==="phone"&&fans.filter(a=>a!==old&&a.clip==="phone").length<8;
    Object.assign(old,{x,y,z,home:{x,z},axis:undefined,look:yaw-side*east,role:undefined,pal:undefined,yaw:yaw-side*east,walk:0,vx:0,vy:0,vz:0,goal:undefined,state:"still",until:1e9,clip:film||clip!=="phone"?clip:"wave"});
    if(!fans.includes(old))fans.push(old);
  }
}

// He is an actor, so he drives at his public. They are quick on their feet.
function aside(g:Game,c:Vehicle,dt:number){
  const v=speed(c);if(v<5)return;const fx=c.vx/v,fz=c.vz/v;
  for(const a of g.actors){
    if(a.fixed||a.state==="down"||Math.abs(a.x-c.x)>30||Math.abs(a.z-c.z)>30||Math.abs(a.y-c.y)>2)continue;
    const dx=a.x-c.x,dz=a.z-c.z,f=dx*fx+dz*fz,l=dx*fz-dz*fx;if(f<-2||f>6+v*.55||Math.abs(l)>2.7)continue;
    const k=(l>=0?1:-1)*8.6*dt,x=a.x+fz*k,z=a.z-fx*k;if(g.world.hit(x,z,.35,a.y+.3,1.2))continue;a.x=x;a.z=z;a.yaw=Math.atan2(fz*k,-fx*k);if(!a.vy&&a.state==="still")a.vy=2.6;
    if(!g.events.some(e=>e.kind==="honk")&&g.tick%50===0)g.emit("honk",c,.7,c.model);
  }
}

// The set as it stands on the night: the street that is only a street from one side, and the people who belong to it.
const crew:[id:string,kind:string,x:number,z:number,yaw:number][]=[["pip","skater",-141.6,334.9,1],["grip1","gym",-150.5,338.6,1.5],["grip2","dancer",-157,341.6,1.9],["boom","surfer",-121.5,340.6,-2.6],["focus","tourist",-131.5,341.2,2.6],["runner","foodie",-110.6,334.6,-1.4]];
const stunt=(s:Story,x:number,z:number,yaw:number,y?:number)=>{const c=s.car("stunt","coupe",x,z,yaw,red,y);c.mate="khan";return c};
const twin=(s:Story,x:number,z:number,yaw:number)=>{const c=s.car("double","coupe",x,z,yaw,red);c.driver="duke";c.keep=false;return c};
function stage(s:Story){
  s.build("lot");for(const [id,kind,x,z,yaw] of crew)s.extra(id,"Crew",kind,x,z,yaw);
  s.pose("grip1","arms");s.pose("grip2","phone","phone");s.pose("boom","carry");s.pose("focus","look","camera");s.pose("runner","listen","clipboard");s.pose("pip","read","clipboard");stunt(s,home.x,home.z,east);
}

// Nobody strolls between the camera and the people it came for, or stands where a car is about to land.
function shoo(s:Story,x:number,z:number,w:number,d=w){
  const g=s.game,all=g.actors.filter(a=>!a.fixed&&a.floor===undefined&&!s.extras.has(a.id)),inside=all.filter(a=>Math.abs(a.x-x)<w&&Math.abs(a.z-z)<d);if(!inside.length)return;
  const far=all.filter(a=>Math.abs(a.x-x)>w+4||Math.abs(a.z-z)>d+4).sort((a,b)=>gap(a,{x,z})-gap(b,{x,z}));
  for(const a of inside){const to=far.pop();if(!to)return;Object.assign(a,{x:to.x+.9,y:to.y,z:to.z,home:{x:to.x+.9,z:to.z},axis:to.axis,goal:undefined,vx:0,vz:0})}
}

// FILM. Five pictures, each one worse weather than the last.
type Hero={x:number;y:number;z:number;yaw:number};
const me=(f:(h:Hero)=>Look)=>(s:Story)=>f(s.game.hero);
// Something that happens once, so many seconds into a shot.
const at=(t:number,dt:number,when:number)=>t>=when&&t-dt<when;
// Exactly where the driving camera will be when it takes over, so there is no cut between the last picture and his hands.
// A phone stands further back and sees wider.
const behind=(far:number,fov:number)=>me(h=>{const p=.115,fx=Math.sin(h.yaw),fz=Math.cos(h.yaw),f=Math.cos(p)*far,y=h.y+2.17+Math.sin(p)*far;return [h.x-fx*f,y,h.z-fz*f,h.x+fx*20,y-Math.tan(p)*(20+f),h.z+fz*20,fov]});
const seat=behind(7.1,58),phone=behind(8.8,76.6);
const blend=(a:(s:Story)=>Look,b:(s:Story)=>Look)=>(s:Story,k:number)=>{const to=b(s);return a(s).map((n,i)=>n!+(to[i]!-n!)*k) as Look};
// In the car the camera is over the dashboard and under the edge of the roof, looking down a little, so that faces fill the picture and paint does not.
const dash=(z:number,at:number,y:number,fov:number)=>me(h=>[h.x+1.2,h.y+1.06,h.z+z,h.x-.22,h.y+y,h.z+at,fov]);
// An upright phone has room for one face at a time: whoever is talking or about to, and Max while the telephone does.
const face={khan:dash(.2,.37,.79,46),max:dash(-.2,-.37,.78,46)};
const says=(s:Story,last:string)=>s.line?.who??s.script[s.queue[0]?.id]?.[0]??last;
const talks=(last:keyof typeof face)=>(s:Story)=>face[says(s,last)==="khan"?"khan":"max"](s);
// The light on a face is a car nobody sees, well behind the camera with its headlights on. `lamp` in a shot says so.
const gaffer=(s:Story,x:number,z:number,tx:number,tz:number,y?:number)=>s.car("gaffer","hatch",x,z,Math.atan2(tx-x,tz-z),"#3d4450",y);
const wrap=(s:Story)=>{const g=s.game;g.cars=g.cars.filter(c=>c.id!=="gaffer");s.fleet.delete("gaffer")};
const star=(f:(k:Hero)=>Look)=>(s:Story)=>f(s.who("khan"));
// Half of him is still in the rain, and then all of him is in the wrong seat, on the way to the right one.
const climb=(s:Story,g:Game,t:number)=>{const q=clamp(t),e=q*q*(3-2*q),c=g.riding!,up=Math.sin(Math.PI*e);Object.assign(s.who("khan"),{state:"still",x:c.x+.13+up*.2,z:c.z-1.05+e*1.41,y:c.y-.1+up*.1,vx:0,vy:0,vz:0,yaw:.35+e*(east-.35)})};
const seated=(s:Story)=>{const k=s.who("khan");s.pose("khan");k.size=undefined;s.go("stunt").mate="khan"};
const push=(s:Story)=>{const h=s.game.hero;s.move("carts",{x:h.x-.1,z:h.z})};
const opening:Shot[]=[
  // It says there is a room. The sun goes down behind it, and slides towards the post.
  {hour:18.45,for:1.5,from:()=>[-54.8,1.4,-442.9,-45.1,5,-439.1,47],to:()=>[-54.4,1.4,-442.1,-45.1,5,-438.9,47],tall:(s,k)=>[-55.6+k*.3,1.4,-443.4+k*.4,-46,4.2,-439.1+k*.2,60],begin(s){
    shoo(s,-34,-436,22,16);
    s.air={wet:.2,rain:.1,fog:0};s.place(-66.9,-456.6,-.9,undefined,1.2);s.extra("landlady","Landlady","retiree",-67.8,-452.8,3.5,undefined,"arms");s.extra("guest1","Guest","dancer",-66,-459.4,.35);s.extra("guest2","Guest","surfer",-65.2,-460.2,.35);s.pose("guest1","wave","keys");
  }},
  // He is about to knock. The door has other plans. From where the door is: the last of the sun, that sign, and the couple who got the key.
  {from:()=>[-69.4,2.7,-455.3,-66.5,2.7,-452.9,48],to:()=>[-69.35,2.72,-455.2,-66.5,2.72,-452.8,43],tall:s=>says(s,"max")==="landlady"?[-69.45,2.7,-454.1,-67.5,2.6,-453,56]:[-69.45,2.7,-455.4,-68.15,2.6,-454.6,56],say:["drive-open-1","drive-open-2"],begin(s){
    s.place(-68.3,-454.6,-1.3,undefined,1.2);s.act("reach");s.walk("guest1",-60.6,-446,2.1);s.walk("guest2",-59.6,-446.4,2.1);
  },tick(s,g,t,dt){
    // He turns to look at her, and then back at the door, in case it has changed its mind.
    if(at(t,dt,.55))s.act();if(t>.7)g.hero.yaw+=turn((t<2.7?.25:-1.75)-g.hero.yaw)*(1-Math.exp(-5*dt));if(at(t,dt,3.1))s.act("shrug")}},
  // Nine carts out of ten, and a man behind him who can count.
  {hour:18.7,from:me(h=>[h.x-8,2.75,154.3,h.x-.5,2.5,151.2,36]),to:me(h=>[h.x-7.4,2.75,154.2,h.x-.5,2.55,151.2,32]),tall:me(h=>[h.x-8.2,2.8,153,h.x,2.35,151,50]),say:["drive-open-3"],begin(s){
    s.air={wet:.6,rain:.4,fog:.05};s.place(-139,152,-east);s.act("push");s.build("carts");push(s);s.stroll(-196,152);shoo(s,-152,154,24,5);s.extra("grocer","Grocer","foodie",-139.4,149.7,-east);s.walk("grocer",-190,149.9,5.4);
  },tick:push},
  // He looks back at the tenth. It thinks about that, and goes.
  {for:2.6,from:()=>[-150.6,2.3,154.1,-159,2.5,151.6,36],to:()=>[-151,2.3,154,-158.6,2.5,151.5,33],tall:()=>[-150.8,2.4,153.5,-159,2.35,152.3,48],say:["drive-open-4"],begin(s){
    s.to=undefined;s.place(-159.6,152,east*.8,undefined,1.2);s.move("carts",{x:-160.4,z:152});s.put("grocer",-157.6,148.6,.6,undefined,"arms");s.build("cart");s.move("cart",{x:-155.2,z:153.5,yaw:-east});shoo(s,-155,151,12,6);
  },tick(s,g,t,dt){if(at(t,dt,.35))s.act("shrug");const k=Math.max(0,t-.9);s.move("cart",{x:-155.2+k*.5,z:153.5+k*k*.5,yaw:-east-Math.min(1.5,k*1.2)})}},
  // The rain at the end of the street comes on with the lights. That is where the job is.
  {hour:19.6,for:2,from:me(h=>[h.x-5.4,1.5,h.z-1.5,h.x+12,3.2,h.z-.7,46]),tall:me(h=>[h.x-3.5,1.7,h.z-.9,h.x+12,3.9,h.z-.1,60]),over:"DRIVER WANTED. CASH. EXPERIENCE OPTIONAL.",begin(s){s.air={wet:.85,rain:.3,fog:.1};s.act();stage(s);s.go("stunt").mate="";s.move("lot",{on:false});s.place(-168,338.4,east);s.stroll(-140,338);shoo(s,-160,338,16,5)},tick(s,g,t,dt){if(at(t,dt,.8)){s.move("lot",{on:true});g.emit("cue",{x:-140,y:3,z:336},1,"switch")}}},
  // The page.
  {hour:20.2,lamp:"gaffer",from:()=>[-146.6,2.75,338.3,-141.6,2.6,335.6,42],to:()=>[-146.2,2.75,338.1,-141.5,2.62,335.7,37],tall:()=>[-146.5,2.8,337.7,-141.6,2.4,335.9,56],say:["drive-open-5"],begin(s){
    s.air={...wet};s.to=undefined;s.place(-144.6,336.6,east-.3);s.put("pip",-137.4,336.8,-east);s.pose("pip",undefined,"clipboard");s.walk("pip",-142.5,336.5,3.6);shoo(s,-140,338,9,6);gaffer(s,-140.6,350.5,-143.6,336);
  },tick(s,g,t,dt){if(at(t,dt,1.6)){s.pose("pip","point","clipboard");s.who("pip").yaw=-2.3}if(at(t,dt,2.2))g.hero.yaw=2.3}},
  {lamp:"gaffer",from:()=>[-142.3,2.45,336.6,-143.3,2.42,334.5,42],to:()=>[-142.6,2.45,336,-143.3,2.4,334.5,40],say:["drive-open-6"],begin(s){s.put("pip",-139.4,337.4,-2);s.place(-146.4,337.6,2.3)}},
  // A pair of good shoes walks into the headlights, and the rest of him is worth waiting for.
  {for:1.05,lamp:"stunt",from:star(k=>[k.x-2,1.42,336.75,k.x,1.52,k.z,35]),to:star(k=>[k.x-1.8,1.42,336.7,k.x,1.54,k.z,34]),tall:star(k=>[k.x-2.2,1.45,336.75,k.x,1.62,k.z,42]),begin(s){
    wrap(s);s.act();s.place(...boot);s.go("stunt").mate="";s.extra("usher","Usher","suit",-128.2,338.6,Math.PI);s.pose("usher","reach","pen");s.put("khan",-115.8,336.1,-east);s.pose("khan",undefined,"umbrella");s.walk("khan",-122.6,336.1,2.05);shoo(s,-122,337,10,6);
  }},
  {for:1.75,lamp:"stunt",from:star(k=>[k.x-2.7,2.3,k.z,k.x,2.5,k.z,40]),to:star(k=>[k.x-2.2,2.75,k.z+.02,k.x,2.8,k.z+.05,31]),tall:(s,k)=>{const o=s.who("khan");return [o.x-2.7+k*.4,2.4+k*.35,o.z,o.x,2.55+k*.2,o.z,44-k*8]}},
  // Somebody is holding a door open for him on the far side, and a pen. He takes the other door.
  {for:1.5,lamp:"gaffer",from:()=>[-132.2,2.5,334.75,-127.4,2.15,335.7,40],to:()=>[-131.7,2.5,334.8,-127.8,2.15,335.8,36],tall:()=>[-132.2,2.5,334.7,-127.8,2.05,335.7,58],begin(s){
    s.put("khan",-125.4,335.2,-east);s.pose("khan",undefined,"folded");s.walk("khan",-127.9,335.25,2.9);gaffer(s,-145,335.6,-128,335.6);
  },tick(s,g,t,dt){const k=s.who("khan");if(at(t,dt,.9)){s.put("khan",k.x,k.z,.1);s.pose("khan","reach","folded");g.emit("door",g.hero,.9,"coupe")}}},
  // Through the windscreen: in over the driver, who has to breathe in, and across to the seat he was meant to have.
  {for:1.5,lamp:"gaffer",from:dash(-.06,-.05,.79,53),to:dash(0,.04,.81,49),tall:s=>{const h=s.game.hero,z=s.go("stunt").mate?.37:clamp(s.who("khan").z-h.z,-.37,.37);return dash(z*.5,z,.8,56)(s)},begin(s,g){
    s.move("lot",{on:true,t:1});gaffer(s,-112,336.4,-128,337);s.pose("khan","sit");s.who("khan").size=.77;climb(s,g,0);
  },tick(s,g,t,dt){if(t<1.15)climb(s,g,t/1.15);else if(at(t,dt,1.15)){seated(s);g.emit("door",g.hero,1,"coupe")}}},
  // He is comfortable at once. The pen has gone to find somebody else.
  {lamp:"gaffer",from:dash(.08,.35,.86,36),to:dash(.14,.37,.89,30),tall:face.khan,say:["drive-open-7"],begin(s){s.put("usher",-132.6,340.6,2.2,undefined,"write")}},
  {lamp:"gaffer",from:dash(.3,-.43,.84,33),to:dash(.26,-.43,.86,30),tall:face.max,say:["drive-open-8"]},
  // He explains himself, and the camera leaves by the back window while he is still at it.
  {for:3.4,lamp:"gaffer",from:dash(-.32,.43,.84,33),to:dash(-.28,.43,.86,30),tall:face.khan,begin(s){s.say("drive-open-9",.1)}},
  {for:2.7,from:me(h=>[h.x-3,h.y+1.2,h.z+.15,h.x+20,h.y+.7,h.z,46]),to:seat,tall:blend(me(h=>[h.x-3,h.y+1.2,h.z+.15,h.x+20,h.y+.7,h.z,60]),phone),begin(s){wrap(s);s.move("lot",{on:false})},tick(s,g,t){if(!s.quiet)s.film!.len=Math.max(s.film!.len,t+.2)}},
];
const arrive:Step={film:opening,end(s,g){
  s.act();for(const id of ["landlady","guest1","guest2","grocer"]){g.actors=g.actors.filter(a=>a.id!==id);s.extras.delete(id)}s.strike("carts");s.strike("cart");wrap(s);
  stage(s);seated(s);s.extra("usher","Usher","suit",-133,340,2.2,undefined,"write");s.place(...boot);
}};

// PLAY. Every step with a mark builds its world by itself, so a cold start and a run through end up the same.
const go:Step={
  mark:boot,busy:true,todo:task("Drive"),goal:back(()=>gates[0]),
  begin(s,g){
    // The rig is off, and it is raining anyway.
    if(s.cold)stage(s);s.move("lot",{on:false});paint(g,true);s.air={...wet};s.go("stunt").mate="khan";s.heat=.35;twin(s,-157,337,east);s.n.along=0;duels.set(s,new Double(g,5));
    s.say("drive-go-1",.8);s.say("drive-go-2");s.say("drive-go-3");
    // The tea table and everybody near it leave in a hurry.
    for(const [id,x,z] of [["boom",-126,342.6],["runner",-104,331],["focus",-133,342.6],["pip",-141,333.9]] as const)s.walk(id,x,z,5);
  },
  tick(s,g,dt){
    chat(s,g,dt);throng(s,g);paint(g);const away=wheel(s,g)&&gap(g.hero,home)>46;
    // One pair of headlights stays in the mirror.
    if(away||s.time>6)duels.get(s)!.follow(s.go("double"),dt);return away&&(s.quiet&&s.time>5||s.time>16);
  },
};
// A cold start is already rolling.
const roll=(s:Story,v:number,...ids:string[])=>{if(!s.n.roll)return;s.n.roll=0;for(const id of ids){const c=s.go(id);c.vx=Math.sin(c.yaw)*v;c.vz=Math.cos(c.yaw)*v}};
// There are two red cars in town tonight. Anybody else's is another colour by the time he sees it.
const paint=(g:Game,all=false)=>{if(all||g.tick%30===0)for(const c of g.cars)if((c.color===red||c.color==="#f0483e")&&c.id!=="stunt"&&c.id!=="double"&&(all||g.flow.hidden(c.x,c.z,120)))c.color=["#e9e2d0","#2c6e8f","#3d4450"][c.id.length%3]};
const duels=new WeakMap<Story,Double>();
const chase:Step={
  mark:[-78,350,east,"stunt"],busy:true,todo:task("Stay ahead of your double"),goal:back(gate),
  begin(s,g){
    if(s.cold){stunt(s,-78,350,east);twin(s,-108,350,east);s.n.roll=1;paint(g,true)}s.air={...wet};s.heat=.75;duels.set(s,new Double(g,5));s.n.along=abreast(ring,s.cold?{x:-78,z:350}:g.hero,true).s;
  },
  tick(s,g,dt){
    roll(s,17,"stunt","double");chat(s,g,dt);throng(s,g);paint(g);const sat=wheel(s,g),d=duels.get(s)!,c=s.go("double"),n=s.n,did=d.step(c,dt);aside(g,c,dt);
    // Whoever is thrown at the sidewalk by somebody else has the sidewalk jump clear.
    if(did==="hit"&&d.big)n.flung=1.4;if((n.flung=(n.flung??0)-dt)>0&&g.riding)aside(g,g.riding,dt);
    // Nobody remarks on him until there is something to look at.
    if(!n.met&&(d.mood==="level"&&gap(c,g.hero)<9||s.time>9)){n.met=1;s.hush();s.say("drive-double-1");s.say("drive-double-2");s.say("drive-double-3");s.say("drive-double-4")}
    if(did==="look")one(s,"duke",6);if(did==="miss"||did==="gate")one(s,"near",9);
    // Pinned: the screen says so, then Khan does, and then somebody says cut.
    s.pack.boxed=d.boxed;if(d.boxed>1.4)one(s,"wait",9);if(d.boxed>4.2)return lose(s,"double");
    // Nobody has to put up with him for ever, and whoever leaves him standing has earned it.
    if(s.time>46)d.most=0;if(s.time>60&&d.mood!=="last"&&d.mood!=="out")d.dare(c,Math.sin(c.yaw),Math.cos(c.yaw));n.clear=d.mood==="far"?(n.clear??0)+dt:0;n.over=d.mood==="out"?(n.over??0)+dt:0;
    return sat&&(n.over>2.4||n.over>.7&&gap(c,g.hero)>32||n.clear>13&&s.time>34);
  },
};
const patrol:Step={
  mark:[28,120,Math.PI,"stunt"],busy:true,uses:["patrol"],todo:task("Lose the beach patrol"),goal:back(gate),
  begin(s,g){
    if(s.cold){stunt(s,28,120,Math.PI);twin(s,37,150,2.2);s.n.roll=1;s.n.along=abreast(ring,{x:28,z:120},true).s}s.air={...wet};s.heat=.6;
    s.town.games.call();s.n.since=g.time;s.say("drive-patrol-1",1.4);s.say("drive-patrol-2");s.say("drive-patrol-3");
  },
  tick(s,g,dt){
    roll(s,17,"stunt");const a=s.town.games,n=s.n,sat=wheel(s,g),c=s.go("double");throng(s,g);chat(s,g,dt);
    // Somebody has asked the other one for a photograph.
    c.goal={x:c.x,z:c.z,v:0};if(c.ground){const k=Math.exp(-2.4*dt);c.vx*=k;c.vz*=k}
    // They get a fair start. After that it is up to him.
    if(s.time<11){a.lost=0;for(const o of a.cops)if(o.ground&&speed(o)>6&&gap(o,g.hero)>26&&speed(o)<g.pace+8){o.vx*=1+dt*1.4;o.vz*=1+dt*1.4}}
    if(n.told){if(s.quiet)n.end=1}
    // Pulled over: she has a warning, and a favourite film.
    else if(a.caught>2.2&&a.officer){
      s.hush();a.caught=Math.min(a.caught,2.6);if(s.quiet){a.officer.id="sandy";a.officer.clip="write";s.say("drive-sandy-1",0);s.say("drive-sandy-2");a.caught=3.1;a.stand();n.told=1}
    }
    else if(a.last.id==="patrol"&&a.last.at>=n.since||g.time-n.since>45)n.end=1;
    return !!n.end&&sat;
  },
};
// Three of Vale's cars, side by side, in no hurry at all.
function wall(s:Story,g:Game){
  const h=g.hero;if(!s.chasers.length){if(gap(h,ramp)>150)return;const z=h.z>ramp.z+8?212:322;for(const x of [-203.6,-200,-196.4])s.tail(x,z,z>ramp.z?Math.PI:0)}
  const far=s.chasers[0].home.z>ramp.z?290:244,up=h.y>3&&h.x>-190;
  s.chasers.forEach((c,i)=>{c.goal=up?{x:c.x<-190?-186:-132,z:268.6,v:i?Math.max(0,9-i*1.5):9}:{x:-203.6+i*3.6,z:far,v:Math.abs(c.z-far)<3?0:5}});
}
const roof:Step={
  mark:[-200,234,0,"stunt"],busy:true,todo:task("Up the ramp"),
  // From down the street the arrows go a little way up it, so the big sign stands at the turn long before he is there.
  goal:back(s=>{const h=s.game.hero;return h.y>4&&h.x>-184?{x:-121,z:270,y:12}:s.n.foot?{x:-160,z:268.6,y:5}:gap(h,ramp)>44?{...ramp,x:-184,y:3}:ramp}),
  begin(s,g){
    if(s.cold){stunt(s,-200,234,0);s.n.roll=1}s.air={...wet};s.heat=.55;
    // The lamp in the mouth of the ramp has the night off.
    for(const p of g.near(-193,267))if(p.kind==="lamp")g.gone.add(p);
  },
  tick(s,g,dt){
    roll(s,9,"stunt");wall(s,g);chat(s,g,dt);const sat=wheel(s,g),h=g.hero;
    // In the mouth of it, on it, or close to it on the road: then the arrows climb it, and he sees where he is going. Beside it there is only a wall.
    const line=Math.abs(h.z-ramp.z);if(h.y>2.6||line<4&&h.x>-200&&h.x<-176||line<13&&h.x<-192)s.n.foot=1;else if(line>4.6&&h.x>-188||gap(h,ramp)>30)s.n.foot=0;
    if(!s.n.up&&gap(h,ramp)<75){s.n.up=1;s.hush();s.say("drive-roof-1");s.say("drive-roof-2");s.say("drive-roof-3")}
    return sat&&h.y>11.4&&h.ground&&h.x>-176&&h.x<-116&&h.z>266&&h.z<308;
  },
};
// How the roof stands: three cars across the top of the ramp, an arrow, and a man with his lunch.
function top(s:Story,z=277.5){
  s.build("roof");if(s.cold||!s.game.vehicle("stunt"))stunt(s,run[0],run[1],east,12);s.air={...wet};
  // Whoever has parked in the way of the run has to move, and whoever is walking down below.
  for(const c of s.game.cars)if(c.id!=="stunt"&&!s.chasers.includes(c)&&c.y>10&&c.x<-112&&c.x>-178&&Math.abs(c.z-287)<8)s.game.put(c,-168,302,east,12);
  while(s.chasers.length<3)s.tail(-150,268.6,east);s.chasers.forEach((c,i)=>{s.game.put(c,-127.4+i*3.7,z,0,12);c.driver="goon";c.goal={x:c.x,z:277.5,v:0}});
  s.put("invoice",-118.6,284.2,-east,12);s.pose("invoice","point","cup");
}
const crest:Step={mark:run,begin(s){if(s.cold)top(s)},film:[
  {for:2.5,from:()=>[-128.5,12.95,286.4,-123.8,12.95,276,44],to:()=>[-128,12.95,287.4,-123.8,12.85,276,44],begin(s){top(s,270.5);s.place(...run)},
    tick(s){s.chasers.forEach((c,i)=>{c.vz=clamp((277.5-c.z)*2-i*.3,0,4);c.vx=0})}},
  // The man, the arrow, and the gap he means, one behind the other.
  {lamp:"gaffer",from:()=>[-122.2,13.2,286.3,-117.2,13.6,285.6,42],to:()=>[-121.7,13.2,286.2,-117.2,13.65,285.5,39],tall:()=>[-124.4,13.2,284.9,-116,14.3,285.3,50],say:["drive-jump-1"],begin(s){top(s);s.put("invoice",-118.6,284.5,1.1,12);s.pose("invoice","point","cup");gaffer(s,-133,288.6,-118.6,284.4,12)},
    // First the gap, and then whoever might be thinking of the towers.
    tick(s,g,t,dt){if(at(t,dt,1.3))s.pose("invoice","argue","cup");if(t>1.2){const a=s.who("invoice");a.yaw+=turn(-1-a.yaw)*(1-Math.exp(-9*dt))}}},
  // What that looks like from the front seats.
  {lamp:"gaffer",from:dash(.1,-.05,.79,51),to:dash(.08,-.08,.81,47),tall:face.max,say:["drive-jump-2"],begin(s){s.put("invoice",-119.8,282.4,.8,12);gaffer(s,run[0]+15,286.6,run[0],run[1],12)}},
  {from:me(h=>[h.x-3.4,h.y+.9,h.z-2.7,h.x+20,h.y+2.2,h.z+1,50]),to:seat,tall:blend(me(h=>[h.x-3.8,h.y+1,h.z-2.9,h.x+20,h.y+2.4,h.z+6,64]),phone),say:["drive-jump-3"],begin:wrap},
],end(s,g){top(s);wrap(s);for(const p of g.near(-193,267))g.gone.delete(p);s.put("invoice",-119.8,282.4,.8,12);s.place(...run)}};
// Whether he left the edge at the gap, quick enough and within twenty five degrees of it. The rest of the flight is film.
const good=(h:{x:number;z:number;vx:number;vz:number})=>h.vx>14&&Math.abs(h.vz)<h.vx*.466&&Math.abs(h.z+h.vz*.1-287.4)<4.6;
const misses=new WeakMap<Story,number>();
const jump:Step={
  mark:run,busy:true,todo:task("Jump off the roof"),goal:back(s=>({x:s.game.hero.x<-159?-128:-104,z:287.4,y:12})),
  // After a miss the camera is already running: a shorter run and a push, and shorter again, so there is less of it to get wrong.
  begin(s){const n=misses.get(s)??0;if(s.cold){top(s);if(n){s.place(n>1?-124:-140,287.4,east,"stunt",12);s.n.roll=1}}s.heat=.3;s.say("drive-jump-4",.1)},
  tick(s,g,dt){
    roll(s,(misses.get(s)??0)>1?30:24,"stunt");chat(s,g,dt);const h=g.hero,sat=wheel(s,g);if(sat&&!h.ground&&h.x>-104.6&&good(h))return true;
    // Nobody down there talks over what comes next.
    if(g.tick%30===0){shoo(s,-48,287,68,5);for(const a of g.actors)a.hush=Math.max(a.hush,g.time+5)}
    // Whoever sits up here thinking about it has company.
    if(s.time>6&&(s.n.idle??0)>3&&s.quiet&&!s.n.coward){s.n.coward=1;s.say("drive-jump-5",0)}
    // Off the roof any other way is a page the script does not have.
    if(h.y<7.5){misses.set(s,(misses.get(s)??0)+1);return lose(s,"jump")}
  },
};
// The trailer. The tires leave the concrete and the picture slows down. From here the car is the film's: however he left the roof, slow or quick,
// straight or crooked, the stunt driver flies the same clean line between the towers. This one plays to the end.
const land=1.3,line=(t:number)=>({x:-103+35.4*t,y:12.1+3*t-8.76*t*t,vy:3-17.52*t,pitch:-.12+.2*t});
// The wheels are his again a moment before they touch, so that the landing is a real one.
function fly(s:Story,g:Game,dt=0){
  const c=s.go("stunt"),h=g.hero,t=s.n.fly=(s.n.fly??0)+dt;if(t>=land)return;const {x,y,vy,pitch}=line(t),to={x,y,z:287.4,yaw:east,vx:35.4,vy,vz:0};
  if(!h.ride)s.ride("stunt");Object.assign(c,to,{pitch,roll:0,spin:0,ground:false,daze:0});Object.assign(h,to,{ground:false});
}
// Two lines in one second of game, which is almost four on the screen.
function float(s:Story,g:Game,dt:number){
  const l=s.line,k=s.n.slow||1;s.film!.age=0;fly(s,g,dt);
  if(g.tick%5===0){shoo(s,-44,287,42,4);quiet(g)}if(l?.id.startsWith("drive-air")&&!s.n[l.id]){s.n[l.id]=1;l.until=g.time+Math.max(.3,s.lasts(l.id)*k);s.free=l.until}
}
// Nobody drives across the end of the street he comes down in.
const quiet=(g:Game)=>{for(const c of g.cars)if(c.driver==="npc"&&!c.keep&&Math.abs(c.z-287)<36&&c.x>-108&&c.x<42)g.respawn(c)};
// The camera beside him draws in as the towers do.
const squeeze=(h:Hero)=>Math.min(1,Math.max(0,(h.x+96)/11));
// A light that flies along with them, out of frame on the camera's side.
const kite=(s:Story,g:Game,x:number,y:number,z:number)=>{const h=g.hero;gaffer(s,h.x+x,h.z+z,h.x,h.z,h.y+y)};
const over:Step={mark:run,begin(s){if(s.cold)top(s)},film:[
  // From the side the moon is on, a little below them.
  {for:.3,lamp:"gaffer",from:me(h=>[h.x+4.5,h.y-1.3,h.z+8.6,h.x+.9,h.y+.7,h.z,42]),to:me(h=>[h.x+6,h.y-1,h.z+7,h.x+.7,h.y+.7,h.z,40]),begin(s,g){s.n.fly=0;fly(s,g);s.n.slow=.24;s.heat=1;g.emit("cue",g.hero,1,"hit");s.line=undefined;s.free=0;for(const a of g.actors)a.said=Math.min(a.said,g.time);s.say("drive-air-1",.03);kite(s,g,9,0,19)},tick(s,g,t,dt){float(s,g,dt);kite(s,g,9,0,19)}},
  // A bar of nothing but music while the towers close in.
  {for:.3,lamp:"gaffer",from:me(h=>[h.x+1.6+squeeze(h)*3,h.y+1.1,h.z-5.4+squeeze(h)*3.6,h.x+.6,h.y+.55,h.z,44]),to:me(h=>[h.x+6,h.y+.1,h.z-1.5,h.x+.3,h.y+.7,h.z,46]),tall:me(h=>[h.x+5.8+squeeze(h),h.y+.9,h.z-7+squeeze(h)*5.6,h.x+.2,h.y+.6,h.z,64]),begin(s,g){kite(s,g,17,1,-4)},tick(s,g,t,dt){float(s,g,dt);kite(s,g,17,1,-4)}},
  // From the street, up at him: two headlights between two towers. Time comes back as the road does, and he goes by with a hand's width to spare.
  {for:3,from:(s)=>[-46,1.55,284.9,s.game.hero.x,s.game.hero.y+.5,s.game.hero.z,13+Math.max(0,(s.n.fly??0)-.8)*54],tall:s=>[-46,1.55,284.9,s.game.hero.x,s.game.hero.y+.3,s.game.hero.z,37+Math.max(0,(s.n.fly??0)-.8)*30],begin(s,g){wrap(s);fly(s,g);quiet(g);s.n.slow=.17;s.say("drive-air-2",.03)},tick(s,g,t,dt){float(s,g,dt);s.n.slow=Math.min(1,.17+Math.max(0,t-.34)*3);if(g.hero.ground&&s.n.touch===undefined){s.n.touch=t;g.emit("cue",g.hero,1,"hush")}if(t>(s.n.touch??1)+.3)s.film!.len=t}},
  // Down. The song stops where the wheels touch, and they look straight ahead for a while in the rain.
  {for:3.6,from:me(h=>[12,1.4,288.8,h.x,h.y+.9,h.z,clamp(500/(12-h.x),9,40)]),to:me(h=>[h.x+6.5,1.75,288.6,h.x,h.y+.9,h.z,40]),begin(s){s.n.slow=0;s.heat=0;s.drive(-1,287,40)},
    tall:blend(me(h=>[12,1.4,288.8,h.x,h.y+1,h.z,clamp(760/(12-h.x),14,54)]),me(h=>[h.x+7,1.75,288.6,h.x,h.y+1,h.z,56])),
    // The town fills the street as he lands in it. The middle is kept for the car and the camera.
    tick(s,g,t){if(t<.5)shoo(s,-44,287,62,3.4)}},
  // Somebody has stopped to let them land. His headlights are on their faces, and he is not going anywhere.
  {lamp:"gaffer",from:dash(0,0,.79,52),to:dash(0,.02,.81,47),tall:talks("khan"),begin(s,g){shoo(s,4,287,22,8);const h=g.hero;gaffer(s,h.x+19,h.z+1.9,h.x,h.z)},say:["drive-land-1","drive-land-2"]},
  {lamp:"gaffer",from:dash(.14,-.02,.8,50),to:dash(.1,-.06,.82,45),tall:talks("max"),begin(s,g){shoo(s,4,287,22,8);g.emit("cue",g.hero,1,"phone");s.say("drive-land-3",1.1)},say:["drive-land-4"]},
  // He gets out on his own side this time, and has one thing to add.
  {lamp:"gaffer",from:me(h=>[h.x+3.5,h.y+1.75,h.z-1.7,h.x+.45,h.y+1.53,h.z+1.85,25]),to:me(h=>[h.x+3.2,h.y+1.72,h.z-1.4,h.x+.5,h.y+1.55,h.z+1.85,21]),tall:me(h=>[h.x+3.7,h.y+1.8,h.z-1.6,h.x+.62,h.y+1.52,h.z+1.95,24]),say:["drive-land-5"],
    begin(s,g){shoo(s,4,287,22,8);const c=s.go("stunt");c.mate="";g.emit("door",c,.9,"coupe");s.put("khan",c.x+.7,c.z+1.95,-3);s.pose("khan",undefined,"umbrella");gaffer(s,c.x+12,c.z-6.5,c.x+.7,c.z+1.9)}},
  // And walks off into the light, as he has at the end of every film he ever made. The street at the end of it is his alone.
  {for:3.2,lamp:"gaffer",from:star(k=>[-1.6,1.5,288.3,k.x,2.05,k.z,34]),to:star(k=>[-2.2,1.55,288.3,k.x,2.2,k.z,32]),tall:star(k=>[-2.4,1.6,288.4,k.x,2.6,k.z,50]),fade:"out",begin(s){const c=s.go("stunt");gaffer(s,c.x+19,c.z+1.9,c.x,c.z);s.put("khan",c.x+1.6,c.z+1.9,east);s.pose("khan",undefined,"umbrella");s.walk("khan",c.x+15,c.z+1.7,1.9)},tick:(_,g)=>quiet(g)},
  // The song comes back in on the title, for two bars.
  {for:3.75,card:"One More Take",from:seat,begin(s,g){g.emit("cue",g.hero,1,"back")}},
],end(s,g){
  delete s.n.slow;wrap(s);const h=g.hero,c=s.go("stunt");if(h.ride!=="stunt"||gap(h,{x:2,z:287})>12||Math.abs(h.z-287)>3)s.place(2,287,east,"stunt");
  c.mate="";s.put("khan",c.x+9,286,east);s.pose("khan",undefined,"umbrella");s.air={wet:1,rain:.5,fog:.1};
}};

export const mission:Mission={id:"drive",title:"Drive",hour:20.2,pay:60,call:"Go to the motel",air:wet,song:"take",at:[-66,-452,0],steps:[arrive,go,chase,patrol,roof,crest,jump,over]};
