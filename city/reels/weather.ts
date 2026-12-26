import { glide } from "../glide.ts";
import type { Game,Loose,Vehicle } from "../game.ts";
import type { Look,Shot } from "../film.ts";
import { falling } from "../glass.ts";
import { axes,speed } from "../ride.ts";
import { angle,clamp,offset,wrap } from "../spatial.ts";
import type { Mark,Mission,Story } from "../story.ts";
import type { Spot } from "../town.ts";
import { crowd,gap,kind,spot } from "./kit.ts";
import { chill,thaw } from "./unit.ts";

// Above the Weather. A first flight, then a line drawn through the sky by somebody else, and a roof to fall on.
const mine="trainer-plane",his="vale-plane",roof={x:71,z:176,y:113.2},door={x:65,z:165.4},cans={x:59.4,z:179.6},need=5;
// Where Vale's plane goes: off the water by his yacht, through the open drawbridge, round the end of the pier, down the strip between the
// hotels, up the hill and into the cloud. It comes out with the sun dead ahead, turns for home, drops three parcels and goes back under.
const line=[[318,0,330],[312,1,262],[303,5,190],[281,7,105],[256,7,25],[249,6,-30],[249,7,-95],[264,9,-170],[302,12,-240],[309,15,-300],[264,20,-368],[184,26,-398],[104,28,-368],[48,25,-310],[28,22,-235],[27,23,-150],[4,33,-72],[-70,50,-62],[-150,64,-118],[-222,74,-182],[-306,80,-178],[-366,88,-108],[-346,98,-24],[-262,112,26],[-170,136,60],[-70,165,96],[10,187,126],[90,194,156],[166,203,184],[236,224,210],[318,236,240],[410,238,276],[468,236,336],[440,233,410],[352,231,434],[258,230,392],[176,229,308],[112,228,226],[62,227,160],[8,208,92],[-60,168,28],[-150,120,-20]];
const long=line.reduce<number[]>((l,p,i)=>[...l,i?l[i-1]+Math.hypot(...p.map((q,k)=>q-line[i-1][k])):0],[]);
// How far along the line each thing happens.
const at={chase:long[2],climb:long[21],cloud:long[24],out:long[29],home:long[34],drop:long[36]-60};
const lost:Record<string,[string,string][]>={
  rings:[["Bit of a landing","Ferro has seen worse. He was in it."],["Once more","The plane is fine. It has a hill in it."],["From the top","Up is the blue one. In the mornings it is grey."]],
  follow:[["Gone","He left you some very nice sky."],["Lost him","You were following a gull. It was flattered."],["Once more","Stay behind him. Not so far behind that it is a different day."]],
};
const sheet=(s:Story,k:string)=>{s.now!.lost=lost[k][(s.takes-1)%3]};
const wing=(g:Game)=>kind(g)==="plane"?g.riding:undefined;
// One of several lines, in turn, and only into a silence.
const chat=(s:Story,key:string,lines:string[],every=10)=>{const {n}=s,i=n[key]??0;if(s.game.time<(n[key+"At"]??0)||!s.bark(lines[i%lines.length],0))return;n[key]=i+1;n[key+"At"]=s.game.time+every};
// Whatever this was about has just been dealt with, so nobody goes on saying it.
const cut=(s:Story,id:string)=>{if(s.line?.id.startsWith("weather-"+id)){s.line=undefined;s.free=0}};
// Said once in a take.
const once=(s:Story,id:string)=>{if(!s.n[id]&&s.bark(id,0))s.n[id]=1};
const words=(id:string,n:number)=>Array.from({length:n},(_,i)=>"weather-"+id+"-"+(i+1));
// A take that starts in the sky starts at flying speed, with the engine already pulling. After a cut the picture gets a moment to arrive.
const launch=(s:Story,g:Game)=>{
  const {n}=s,c=wing(g);if(n.fly||!c)return;const [x,z,yaw,,y]=s.now!.mark!,v=46;n.fly=s.time<(n.hold??0)?0:1;
  Object.assign(c,{x,z,yaw,y,ground:false,vx:Math.sin(yaw)*v,vy:0,vz:Math.cos(yaw)*v,wing:{throttle:.85,p:0,q:0,stall:0,low:0,right:0}});
};
// Out of the plane and down somewhere, put down where no plane leaves from, or at full power against a pier. Nobody is hurt. The take is simply over.
function down(s:Story,g:Game,dt:number){
  const {n}=s,c=wing(g),safe=(o:Vehicle)=>o.ground&&speed(o)<3&&(o.y<.4||Math.abs(o.x-478)<30&&o.z>-135&&o.z<80);
  if(c)n.sat=c.ground&&speed(c)<3&&(!safe(c)||(c.wing?.throttle??0)>.5)?(n.sat??0)+dt:0;else n.sat=g.hero.ground&&!safe(s.go(mine))?(n.sat??0)+dt*2:0;
  return n.sat>5;
}
const seat=(s:Story,g:Game)=>wing(g)?undefined:{x:s.go(mine).x,z:s.go(mine).z};
// What an old pilot says about what you really did.
function watch(s:Story,g:Game){
  const c=wing(g),{n}=s;if(!c||c.ground)return;const roofUp=axes(c)[1][1],clear=c.y-Math.max(0,g.world.floor(c.x,c.z,c.y,.75));
  n.over=roofUp<-.5?(n.over??0)+1:0;if(n.over>22)chat(s,"flip",words("flip",2),14);
  if((c.wing?.stall??0)>.75&&s.time>2)chat(s,"stall",words("stall",2),14);
  if(c.crash>.12)chat(s,"bump",words("bump",2),12);
  if(clear<14&&g.world.floor(c.x,c.z,c.y+30,0)>c.y+2)chat(s,"under",words("under",1),60);
  else if(c.y<2.4&&clear<2.4&&s.time>30)chat(s,"low",words("low",4),16);
}
// The plane ahead. It minds how far back you are, it never waits in plain sight, and it never minds you being there.
function lead(s:Story,g:Game,dt:number,far=150,wait=10){
  const {n}=s,c=s.go(his),h=g.hero,fly=Math.hypot(c.vx,c.vy,c.vz)||1,dx=c.x-h.x,dy=c.y-h.y,dz=c.z-h.z,d=Math.hypot(dx,dy,dz),ahead=(dx*c.vx+dy*c.vy+dz*c.vz)/fly;
  n.bolt=Math.max(0,(n.bolt??0)-dt);const want=n.bolt?72:clamp(47+(44-ahead)*.42,28,64);n.pace=(n.pace??47)+(want-(n.pace??47))*Math.min(1,dt*1.4);n.run+=n.pace*dt;trail(s,n.pace);
  // His mirrors look straight back. Below his tail there is nothing but tail.
  const seen=ahead>0&&d<30&&dy<5&&!n.bolt;n.seen=clamp((n.seen??0)+(seen?dt/(1.2+d*.055):-dt*.45));
  if(n.seen>=1){n.seen=0;n.bolt=3.6;chat(s,"seen",words("seen",2),8)}
  if(d>far){n.left=(n.left??wait+.99)-dt;chat(s,"far",words("far",4),7)}else if(d<far*.88)delete n.left;
  s.heat=clamp(1.1-d/120,.15,.8);return {d,gone:(n.left??1)<=0};
}
const mood=(s:Story,idle:string)=>s.n.left!==undefined?"Too far. Catch him up":(s.n.seen??0)>.45?"Too close. Drop back or go low":idle;
// The marker stands over him and not on him.
const ahead=(s:Story)=>{const c=s.go(his);return {x:c.x,y:c.y+6,z:c.z}};
// Red, with a red line behind it, so that one look is enough to find him in all that sky.
// It starts once he moves, or it would all come out in one place.
const trail=(s:Story,v:number,on=true)=>{const c=s.go(his);glide(c,line,s.n.run/v,v);if(!s.game.sets.has("smoke"))s.build("smoke");s.move("smoke",{x:c.x,y:c.y,z:c.z,yaw:c.yaw,on});return c};
function plane(s:Story,g:Game,run:number){
  const c=s.car(his,"plane",0,0,0,"#c41f2c",0);c.driver="heavy";c.mate="vale";s.n.run=run;s.n.pace=47;s.n.seen=0;delete s.n.left;g.hero.air=0;return trail(s,47,false);
}
// The trainer belongs to the airfield, so it is never cleared away with the rest.
const trainer=(s:Story,x=478,z=-104,yaw=0,y?:number)=>{const g=s.game,c=s.go(mine)??g.car(mine,"plane",x,z,yaw,"#9a6be0",y);g.put(c,x,z,yaw,y);c.loan=c.keep=true;if(g.riding===c)c.driver="hero";return c};
const ferro=(s:Story)=>{s.put("ferro",467.4,-92,1.9);s.pose("ferro","look","cup")};

// Three film cans under three beach parasols. Somebody at Vale Pictures had to make do.
let route:number[][]=[];
const loads=new WeakMap<Story,Loose[]>();
const clear=(s:Story)=>{const l=loads.get(s);if(l)s.game.items=s.game.items.filter(o=>!l.includes(o));loads.delete(s)};
const thing=(kind:Loose["kind"],x:number,y:number,z:number,size:number,tint:string)=>{const o={kind,x,y,z,yaw:0,size,tint,vx:0,vy:0,vz:0,spin:0,tilt:0,gone:1e12} as Loose;o.at=o;return o};
function drop(s:Story,g:Game,c:{x:number;y:number;z:number}){
  clear(s);const l=[0,1,2].flatMap(i=>["parasol","drum"].map((k,j)=>thing(k as Loose["kind"],c.x-i*7,c.y-4+i*2-(j?1.1:0),c.z-i*8,j?.7:1.5,j?"#c9ced6":["#f0483e","#fff4e0","#ffb52e"][i])));g.items.push(...l);loads.set(s,l);
}
function sink(s:Story,dt:number,all=false){
  loads.get(s)?.forEach((o,i)=>{const k=Math.floor(i/2),to={x:cans.x+2.4+k*1.9,z:cans.z+3.4+k*.7},low=roof.y+(i%2?0:.9);if(o.y<=low)return;o.y=all?low:Math.max(low,o.y-9.5*dt);const e=all?1:1-Math.exp(-dt*.5);o.x+=(to.x-o.x)*e;o.z+=(to.z-o.z)*e;o.tilt=i%2||all?0:.16*Math.sin(s.game.time*1.7+k*2)});
}
// Already down, for whoever comes in later.
const landed=(s:Story)=>{drop(s,s.game,{...cans,y:roof.y+3});sink(s,0,true)};
const topside=(g:Game)=>!g.city&&g.hero.y>roof.y-.6&&Math.abs(g.hero.x-roof.x)<18.4&&Math.abs(g.hero.z-roof.z)<18.4;
// The way up for whoever missed the roof or fell off it: the lobby of the tower, and the lift at the back of it.
const lobby=(s:Story)=>{const r=s.town.room;return r?.kind==="crown"?r.mark("lift"):{x:52,z:176}};
const lift=(s:Story):Spot[]=>s.town.room?.kind==="crown"?[{...lobby(s),r:2.2,text:"Take the lift",go:()=>s.town.exit(s.town.plan.spots.roof)}]:[];
const aloft=(s:Story,p:{x:number;z:number})=>topside(s.game)?{...p,y:roof.y}:lobby(s);
const rooftop=(s:Story,open=0)=>{s.build("dish");s.build("hatch");s.move("hatch",{t:open})};
const guest=(s:Story)=>s.put("invoice",door.x,door.z-2.1,0,roof.y);

const lesson:Shot[]=[
  // Wet runway, the first sun on a big engine, one old man with a mug beside it and one young one in the seat above him.
  {from:()=>[484.5,4.65,-98.5,479.3,5.3,-103.1,42],to:()=>[484.1,4.75,-98.8,479.4,5.35,-103,40],tall:(s,k)=>[484.2-k*.2,5.1,-98.6-k*.1,480.9,4.85,-101.4,52],say:["weather-lesson-1"],for:3.6},
  {from:()=>[481.2,6.45,-101.6,478,5.9,-104.1,34],to:()=>[480.9,6.45,-101.8,478,5.92,-104.1,31],tall:()=>[480.1,6.85,-101.5,478,5.75,-104.15,38],say:["weather-lesson-2"]},
  {from:()=>[483.5,5.2,-99.7,481.3,4.78,-100.75,33],to:()=>[483.3,5.2,-99.8,481.3,4.8,-100.75,31],tall:()=>[483.4,5.3,-99.7,481.4,4.8,-100.5,44],say:["weather-lesson-3"]},
  {from:()=>[476.4,9.4,-116.4,478.3,5.2,-80,46],to:()=>[477.4,8.4,-114.6,478.2,5.1,-80,44],tall:(s,k)=>[477.7,7.6-k*.5,-112.5+k*1.5,478.1,5.2,-80,46],say:["weather-lesson-4"]},
];
const airborne:Shot[]=[
  // From the waves: red smoke, two white lines, then his floats right over the lens.
  {from:()=>[303.5,1.3,186,312.6,1.8,250,24],to:()=>[303.5,1.3,186,303,7.4,192,60],tall:(s,k)=>[303.5,1.3,186,312.6-9.6*k,1.8+5.6*k,250-58*k,30+34*k],for:2.9,say:["weather-follow-1"],begin:s=>{s.n.run=80},
    // The smoke comes on as he goes over. From dead ahead a line of it is only a red ball.
    tick:(s,g,t,dt)=>{s.n.run+=dt*(12+t*7);trail(s,46,t>1.95);wait(s,g,34)}},
  // In front of him, looking back: the red one, and the purple one that has just turned in behind it.
  {from:s=>beside(s,-6.5,2.6,15,30),to:s=>beside(s,-5,2,11.5,32),tall:s=>beside(s,-3.4,4.6,17,44),say:["weather-follow-2"],tick:(s,g,t,dt)=>{s.n.run+=dt*44;trail(s,46);wait(s,g,34)}},
];
// A camera carried along with his plane, so far to its left, above it and ahead of it.
const beside=(s:Story,x:number,y:number,z:number,fov:number):Look=>{const c=s.go(his),p=offset(c,c.yaw,x,z),q=offset(c,c.yaw,0,-3);return [p.x,c.y+y,p.z,q.x,c.y+2,q.z,fov]};
// Meanwhile the hero comes round behind him, higher and a little to one side.
const wait=(s:Story,g:Game,far:number)=>{const c=wing(g);if(c)glide(c,line.map(([x,y,z])=>[x+3,y+4,z]),(s.n.run-far)/46,46)};
const start:Mark=[313,268,Math.PI+.12,mine,22];
// Both of them at the monitor.
const watching=(s:Story)=>{s.place(63.5,180.2,-1.31,undefined,roof.y);s.put("invoice",64.7,181.5,-1.9,roof.y);s.pose("invoice",undefined,"case")};
const found:Shot[]=[
  // The door, from behind him. Somebody is already standing in it, and only then is there something to ask.
  {from:()=>[66.7,115.2,170.4,64.9,114.5,165,36],to:()=>[66.3,115,169.6,64.9,114.5,165,32],for:2.3,tick:(s,g,t)=>{if(t>.7)s.move("hatch",{t:clamp((t-.7)/.8)})}},
  {from:()=>[65.1,114.5,167.2,65,114.52,163.3,34],to:()=>[65.1,114.5,166.8,65,114.54,163.3,31],tall:()=>[65.1,114.7,166.9,65,114.35,163.3,50],begin:s=>{s.move("hatch",{t:1});s.say("weather-roof-1",.4);s.say(s.n.lift?"weather-reels-8":"weather-reels-1",.5)}},
  {from:()=>[64.5,114.9,165.5,65.3,114.52,167.6,32],say:["weather-reels-2"]},
  {from:()=>[65.2,115,169.8,65,114.45,163.3,36],to:()=>[65.2,114.8,168.6,65,114.45,163.3,30],tall:(s,k)=>[64.9,115,169.5-k*1.1,64.95,114.35,163.3,46],say:["weather-reels-3"],begin:s=>s.place(66.4,167.7,-2.5,undefined,roof.y)},
];
// What was in the cans: Monday, in Vale's yard, the evening before Max was hired. A copy of the taxi burns with a stuntman beside it, and the
// taxi itself goes home behind the pair of them.
const fake={x:-147,z:459},monday="VALE PICTURES  REEL 7  MONDAY 19:22",taped=19.3;
const going=(s:Story,t:number)=>Object.assign(s.go("real"),{x:-135-t*4.7,z:466+t*.9,yaw:-1.315,vx:-4.1,vz:1.1,ground:true});
const onset=(s:Story)=>{s.build("blaze");s.car("fake","taxi",fake.x,fake.z,1.15,"#3d3018");s.car("real","taxi",-135,466,-1.315,"#f2c22b").driver="goon";s.put("invoice",fake.x-2.5,fake.z-2.9,Math.PI-.25,1.2,"wave")};
const burnt=(s:Story)=>{s.strike("blaze");for(const id of ["fake","real"]){s.fleet.delete(id);s.game.cars=s.game.cars.filter(c=>c.id!==id)}watching(s)};
const reveal:Shot[]=[
  {from:()=>[63.7,114.75,179.35,62,114.62,180.6,34],to:()=>[62.75,114.65,180.05,62,114.62,180.6,30],tall:(s,k)=>[64.25-k*.6,114.9,178.75+k*.5,62,114.62,180.6,52],for:1.7,begin:s=>watching(s)},
  // His camera, his fire. Everybody looks at the flames, and that is what they are for.
  {hour:taped,tape:monday,from:()=>[-150.6,2.5,448.4,-147,2.4,462,44],to:()=>[-150.2,2.6,450.2,-149.4,2.3,466,35],tall:(s,k)=>[-150.6+k*.3,2.4,449.3+k*1.7,-148.2-k*1.4,3,460,60-k*4],for:3.9,begin:s=>{onset(s);s.say("weather-reels-4",1)},tick:(s,g,t)=>going(s,t)},
  {tape:monday,from:()=>[-149.2,2.7,451.3,-149.9,2.55,456.5,38],to:()=>[-149.1,2.7,451.8,-149.9,2.6,456.5,34],tall:(s,k)=>[-149.2,2.7,450.9+k*.4,-149.7,2.5,456.5,46],say:["weather-reels-5"],tick:(s,g,t)=>going(s,3.9+t*.4)},
  // And whoever was holding it, as he turns it round to see that it is running.
  {tape:monday,from:()=>[-150.2,2.85,446.5,-149.4,2.72,448.4,34],tall:()=>[-150.3,2.85,446.3,-149.5,2.6,448.4,46],for:1.7,begin:s=>{s.put("vale",-149.6,448.5,-2.8,1.2,"clap")}},
  // Back at the face it is all about.
  {hour:7.4,from:()=>[61.7,114.95,179.5,63.6,114.58,180.25,32],to:()=>[62,114.93,179.6,63.6,114.56,180.25,29],tall:(s,k)=>[61.5+k*.2,114.95,179.4+k*.1,63.6,114.6,180.42,48],for:3.4,say:["weather-reels-6"],begin:s=>{burnt(s);s.put("vale",352,187.5,.55,2.7);s.move("dish",{t:3.4/40})}},
  {from:()=>[63,115,180.9,64.7,114.52,181.5,32],say:["weather-reels-7"]},
];
// The town, stopped on the pavement under the screens.
const street:[number,number][]=[[40.1,174.2],[40.4,176.3],[39.9,178.3],[45.4,171.6],[43.2,173.4],[46.2,176],[42,177.2],[44.4,179],[46.4,181.4],[42.6,182.2],[44.6,185],[41.4,187]];
const outfits=["tourist","surfer","retiree","suit","skater","foodie"];
const guests=(s:Story)=>street.forEach(([x,z],i)=>s.extra("town"+i,"Port 510",outfits[i%6],x,z,Math.atan2(52.6-x,176-z),undefined,"up"));
const label:Shot[]=[
  // The one without any dust on it, then what was folded under it, then his face.
  {from:()=>[59.62,114.85,179.95,59.48,114.1,180.6,30],to:()=>[59.6,114.72,180.05,59.48,114.1,180.6,28],for:3,begin:s=>{s.build("can");s.move("can",{text:s.town.name});s.act("read","bill");s.say("weather-take-1",.6)}},
  {from:()=>[59.62,114.95,179.9,59.48,114.1,180.58,34],to:()=>[59.58,114.8,180,59.48,114.1,180.58,32],say:["weather-take-2"],begin:s=>{s.strike("can");s.build("form");s.move("form",{x:59.48,z:180.6,y:roof.y+.9,yaw:Math.PI+.12,text:"GOLD SPORTS CAR||SUNDAY"})}},
  {from:()=>[60.9,115.2,178.9,60,114.55,181.9,40],tall:()=>[60.8,115.1,177.6,59.85,114.35,181.95,60],say:["weather-bill-1"],begin:s=>{s.strike("form");s.act(undefined,"bill");s.put("invoice",60.9,182.1,-1.75,roof.y);s.pose("invoice","write","clipboard")}},
];
// Nobody drives past the square. Held up behind the lens they would end in the hedges, and on somebody.
const empty=(s:Story)=>{for(const c of s.game.cars)if(c.driver==="npc"&&!c.keep&&gap(c,{x:33,z:186})<34)s.game.respawn(c)};
// What the light behind him was.
const screens:Shot[]=[
  // What the cello said when Khan drove off, for the whole city this time. Over the heads of whoever stopped first, square on to the biggest of them.
  {from:()=>[35.4,1.8,176.4,53,8.9,176,46],to:()=>[36.2,1.85,176.4,53,9.3,176,44],tall:(s,k)=>[32+k*.6,3.2,171,53,8.6,175.8,84],for:3.5,say:["weather-screens-1"],begin:(s,g)=>{plaza(s);s.song="rain";g.emit("cue",g.hero,1,"music:chorus")},tick:(s,g,t)=>{empty(s);s.move("vision",{t:clamp(t/2)})}},
  {from:()=>[36.6,4.2,176.4,53,10.4,176,40],to:()=>[37.4,4.4,176.3,53,10.5,176,38],tall:(s,k)=>[35+k*.4,4.6,172,53,10,175.8,82-k*2],for:4.9,say:["weather-screens-2"],begin:s=>s.move("vision",{t:1,text:s.town.name}),tick:s=>empty(s)},
  // Where it comes from: one lamp, one camera, a clean pier and a man who is very sorry.
  {from:()=>[353.4,4.6,191.1,352.35,4.2,187.5,30],to:()=>[353.3,4.6,190.8,352.3,4.22,187.5,28],tall:(s,k)=>[353.5,4.65,191.4-k*.3,352.3,4.05,187.5,44],for:3.9,say:["weather-screens-3"],begin:s=>{s.put("vale",352,187.5,.55,2.7);s.pose("vale",undefined,"mic");s.extra("lens","Camera","goon",353.25,188.8,Math.atan2(352-353.25,187.5-188.8),2.7);s.pose("lens",undefined,"camera")},tick:s=>empty(s)},
  // The two of them at the edge, with nowhere in the city left to look.
  {from:()=>[51.4,114.95,175.9,54.7,114.55,175.3,33],to:()=>[51.6,114.95,175.85,54.7,114.6,175.3,30],tall:(s,k)=>[50.6+k*.3,115.1,175.6,54.7,114.4,175.4,58],for:3.3,begin:s=>{s.say("weather-screens-4",0);s.say("weather-screens-5",.1);s.place(54.7,174.7,-1.45,undefined,roof.y);s.put("invoice",54.6,175.9,-1.75,roof.y)}},
  // And under what Invoice thinks of it, the whole street, looking up at the last of the screens. It hangs where the morning comes round the
  // corner of the tower, so the same low sun is on their faces.
  {from:()=>[50.4,3.4,190.6,44,2.3,196,42],to:()=>[49.6,5.5,189.6,43.7,1.7,196,44],tall:(s,k)=>[50.4-k*.8,3.6+k*2,190.4-k*.8,44.8-k*.6,2.3-k*.6,196,56],for:3.5,fade:"out",begin:s=>{sunlit(s);street.forEach((_,i)=>s.pose("town"+i,i%4?"up":"point"))}},
];
// Everybody else who was on their way to work. They are there from the first picture, so that all of them have a face by the last one.
const plaza=(s:Story)=>crowd(s,Array.from({length:30},(_,i)=>{const x=47.7-i%6*1.35-(i%2)*.3,z=169+(i*5.3)%14;return {x,z,yaw:Math.atan2(52.6-x,176-z)}}),"still",0).forEach((a,i)=>{a.clip=i%5?"up":"look";a.hold=undefined});
const sunlit=(s:Story)=>[...street.map((_,i)=>s.who("town"+i)),...s.fans].map(a=>{a.z=a.home.z+20;a.yaw=angle(a,{x:53,z:189});return a});
// Out of the tower and round its corner, with all of them in front of him.
const out:Mark=[51.2,190.2,-1.05];
// They have heard who he is. Now he has to walk out through them, and not one of them has anything to say to him.
const shunned=(s:Story)=>{for(const a of sunlit(s))Object.assign(a,{fixed:false,state:"stroll",walk:6,home:{x:a.x,z:a.z},hush:s.game.time+9})};
// The other plane tips a wing over the tower and leaves by the way it came. He needs both hands for the wheel, so his own flies level meanwhile.
const level=(s:Story,g:Game,t:number)=>{const c=wing(g);if(c)glide(c,[[320,236,600],[over[0],over[4]!,over[1]],[over[0]-50,over[4]!,over[1]-78]],t,30)};
const dropping:Shot[]=[
  {from:s=>{const c=s.go(his);return [74,233.5,206,c.x,c.y-1.8,c.z,15]},to:s=>{const c=s.go(his);return [74,233.5,206,c.x,c.y-1.8,c.z,24]},tall:(s,k)=>{const c=s.go(his);return [74,233.5,206,c.x,c.y-1.8-k*.6,c.z,15+k*12]},for:3.7,say:["weather-drop-1"],begin:s=>{s.n.run=long[36]+3;s.n.cans=0},
    tick:(s,g,t,dt)=>{s.n.run+=dt*34;const c=trail(s,34);if(t>1.1&&!s.n.cans){s.n.cans=1;drop(s,g,c)}sink(s,dt);level(s,g,t)}},
  // From under them, with the roof they are for.
  {from:()=>[84,164,205,70,113,174,40],to:()=>[82,159,203,70,113,175,36],tall:(s,k)=>[82,158-k*4,202,70,113,175,58],for:3.4,say:["weather-drop-2"],begin:(s,g)=>drop(s,g,{x:77,y:153,z:190}),tick:(s,g,t,dt)=>{sink(s,dt);level(s,g,t+3.7)}},
];
// High enough for how far off it is, and near enough: "Jump!" is a promise. Below the edge the roof is out of reach, and the lift is not.
const reach=(h:{x:number;y:number;z:number})=>{const d=Math.hypot(h.x-roof.x,h.z-roof.z);return d<140&&h.y-roof.y>26+d*.5};
const missed=(s:Story)=>{const h=s.game.hero;return !h.ride&&(h.ground?!topside(s.game):h.y<roof.y-1)};
const over:Mark=[236,434,-2.57,mine,226];
// One thing to do on the roof, and the way back up for whoever has left it.
const job=(mark:Mark,at:{x:number;z:number},todo:string,begin:(s:Story)=>void,more?:(s:Story)=>void):Mission["steps"][number]=>({mark,indoors:true,begin:s=>{s.n.done=0;begin(s)},goal:s=>aloft(s,at),todo:s=>topside(s.game)?todo:"Take the lift to the roof",
  spots:(s,g)=>g.city?lift(s):spot({...at,y:roof.y},todo,s=>{s.n.done=1},2.8)(s,g),tick:(s,g)=>{if(g.city)return;more?.(s);if(!topside(g)&&g.hero.ground)once(s,"weather-short-1");return !!s.n.done}});
const steps=():Mission["steps"]=>[
  {film:lesson,begin:s=>{trainer(s);s.ride(mine);s.put("ferro",481.5,-100.4,1.1);s.pose("ferro",undefined,"cup")},end:(s)=>{ferro(s)}},
  {mark:[478,-104,0,mine],uses:["sky"],
    begin:(s,g)=>{trainer(s);if(!s.cold)s.ride(mine);ferro(s);s.pose("ferro","sit","cup");sheet(s,"rings");s.song="";Object.assign(s.n,{hits:0,was:0,since:0});g.hero.air=0;
      // A ring he has been through stays his in the next take.
      s.town.games.rings.forEach((r,i)=>{if(s.takes===1||r.taken<0)r.taken=-99;else{s.n["r"+i]=1;s.n.hits++}});s.n.next=follow(s,8)},
    goal:s=>seat(s,s.game)??s.town.games.rings[s.n.next],
    todo:s=>{const g=s.game,c=wing(g),{n}=s;if(!c)return "Get back in the plane";if(!n.up)return !c.ground?"Pull back and climb":speed(c)>23?"Pull back to lift off":(c.wing?.throttle??0)>.4?"Straight down the runway":"Open the throttle";if(s.game.time<(n.tip??0))return "Slow down to turn tighter";const r=s.town.games.rings[n.next];return (["Fly through the ring","Pull back and climb","Lean right, then pull back",c.y>r.y+18?"Go down low":"Stay low, through the ring","Lean hard and pull hard"][n.next]??"Fly through the rings")+" ("+n.hits+" of "+need+")"},
    tick:(s,g,dt)=>{
      const {n}=s,c=wing(g),{rings}=s.town.games;if(down(s,g,dt))return "fail";n.since+=dt;if(!c)return;watch(s,g);
      if(!n.up){
        if(c.y>5.5||!c.ground&&c.z>40){n.up=1;once(s,"weather-go-4")}
        else if(speed(c)>38)once(s,"weather-go-3");else if((c.wing?.throttle??0)>.4)once(s,"weather-go-2");else if(s.time>1.2){once(s,"weather-go-1");if(s.time>14)chat(s,"wait",words("wait",2),16)}
      }
      rings.forEach((r,i)=>{if(r.taken<0||n["r"+i])return;n["r"+i]=1;n.hits++;n.since=0;s.song="clouds";
        // The tail counts what the lesson counts, and nobody is still calling it a miss.
        s.town.games.show(n.hits+"/"+need,2.4);cut(s,"miss");
        if(n.hits<need){n.next=follow(s,i);s.hush();if(n.next<5&&n.next)s.say(words("ring",4)[n.next-1],.1);else chat(s,"praise",words("fine",2),1)}});
      if(n.hits>=need)return n.since>.7;
      // Past it on the outside. The next one is as good.
      const r=rings[n.next],f=(c.x-r.x)*Math.sin(r.yaw)+(c.z-r.z)*Math.cos(r.yaw),wide=Math.hypot(c.x-r.x,c.z-r.z);
      if(f>4&&n.was<=4&&wide<70){n.next=follow(s,n.next);n.since=0;n.was=-9;if((n.miss??0)<4)chat(s,"miss",words("miss",4),5);else n.tip=s.game.time+6;return}n.was=f;
      // Lost it altogether: whichever ring lies best from here is the next one.
      n.lost=n.since<1?0:(n.lost??0)+dt;if(n.up&&n.lost>11){n.lost=4;const i=handy(s,c);if(i!==n.next){n.next=i;n.was=-9}}
      if(n.up&&n.since>16){chat(s,"idle",words("idle",4),13)}
    }},
  {film:airborne,begin:(s,g)=>{plane(s,g,8);if(!wing(g)){trainer(s);s.ride(mine)}},end:(s)=>{s.place(...start);s.n.run=0}},
  {mark:start,busy:true,
    begin:(s,g)=>{s.n.hold=s.cold?.25:0;trainer(s,start[0],start[1],start[2]);if(!s.cold)s.place(...start);plane(s,g,at.chase);s.song="clouds";sheet(s,"follow")},
    goal:ahead,todo:s=>mood(s,"Follow Vale's plane"),
    tick:(s,g,dt)=>{
      launch(s,g);const {n}=s,{gone}=lead(s,g,dt);watch(s,g);if(down(s,g,dt)||gone)return "fail";
      for(const [far,id] of [[520,3],[1060,4],[1620,5]] as const)if(n.run>far)once(s,"weather-follow-"+id);
      return n.run>=at.climb;
    }},
  {mark:[-306,-150,-1.1,mine,72],busy:true,
    begin:(s,g)=>{if(s.cold){s.n.hold=.25;trainer(s,-306,-150,-1.1);plane(s,g,at.climb)}s.song="clouds";sheet(s,"follow")},
    goal:ahead,todo:s=>s.n.top?s.time-s.n.top>7?"Stay with him":"":mood(s,s.n.deep?"Keep climbing":"Follow him up into the cloud"),
    tick:(s,g,dt)=>{
      launch(s,g);const {n}=s,h=g.hero,{gone}=lead(s,g,dt,n.top?1e9:n.run>at.cloud?300:170,14);if(h.y>160)n.deep=1;if(h.y>158||n.top)delete n.seen;if(down(s,g,dt)||gone)return "fail";
      // He pulls it on the way up, so that the white is there for the answer.
      if(h.y>86&&!n.white&&s.quiet){n.white=1;for(let i=1;i<5;i++)s.say(words("cloud",4)[i-1],.1)}
      // Out of the top, where the picture is. The wipers have their say first, and then for once nobody says anything.
      if(h.y>202&&!n.top){n.top=s.time;s.queue=s.queue.filter(q=>q.id!=="weather-cloud-4");s.heat=1}
      // He goes round again up there until somebody comes out of the cloud to see it.
      if(!n.top){watch(s,g);if(n.run>at.home-60)n.run=at.out;return}
      s.heat=1;const age=s.time-n.top;if(age<.75)n.slow=.42;else delete n.slow;n.still=s.quiet?(n.still??0)+dt:0;if(n.still>5.2)once(s,"weather-above-1");return n.run>=at.drop&&s.quiet;
    }},
  {film:dropping,begin:s=>{delete s.n.slow;delete s.n.seen;rooftop(s);guest(s);if(!wing(s.game)){trainer(s);s.ride(mine)}},end:s=>{delete s.n.fly;s.place(...over)}},
  {mark:over,busy:true,indoors:true,spots:lift,
    begin:s=>{
      rooftop(s);guest(s);if(s.cold){s.n.hold=.25;trainer(s,over[0],over[1],over[2])}s.strike("smoke");s.song="clouds";s.heat=.5;landed(s);s.say("weather-drop-3",.4);s.say("weather-drop-4",.2);
      // His work is done, and so is the pilot's.
      Object.assign(s.car(his,"plane",336,232,0,"#c41f2c",0),{driver:""});s.put("vale",352,187.5,.55,2.7);
    },
    // He is sent well above the tower, so that whoever follows the marker is high enough to jump.
    goal:s=>{const h=s.game.hero;return s.town.room||missed(s)?lobby(s):h.ride?{...roof,y:roof.y+84}:roof},
    todo:s=>{const g=s.game,h=g.hero;return h.ride?reach(h)?"Jump! {hop}":"Fly over Crown Tower":s.town.room||missed(s)?"Take the lift to the roof":h.state==="chute"?"Land on the roof":falling(g)?"Open the parachute":"Land on the roof"},
    tick:(s,g,dt)=>{
      if(s.town.room)return;launch(s,g);const {n}=s,h=g.hero,c=wing(g),t=s.go(mine);
      // The moment he lets go is worth more than a moment.
      n.fell=c||h.ground?0:(n.fell??0)+dt;if(n.fell>0&&n.fell<.8){n.slow=.4;s.heat=1}else delete n.slow;
      // She knows the way: round once over the bay, and home.
      if(!c&&!n.home&&!h.ground&&!t.ground){n.home=1;n.t=0;s.hush();route=[[t.x,t.y,t.z],[t.x+Math.sin(t.yaw)*90,t.y+4,t.z+Math.cos(t.yaw)*90],[30,232,-140],[200,190,-330],[400,90,-350],[470,40,-270],[478,14,-150]];t.vx=t.vy=t.vz=0}
      if(n.home===1){n.t+=dt;if(c||glide(t,route,n.t,42)>=1){n.home=2;if(!c)trainer(s)}}
      if(h.state==="chute"){
        s.heat=.5;cut(s,"pull");once(s,"weather-chute-1");
        // The air rises over warm roofs, and that is where it takes you.
        const d=Math.hypot(roof.x-h.x,roof.z-h.z);if(d>3&&d<220&&h.y>roof.y){const k=11*dt/d;h.vx+=(roof.x-h.x)*k;h.vz+=(roof.z-h.z)*k;if(h.y<roof.y+6+d*.4)h.vy=Math.max(h.vy,-4)}
      // He is left alone with the view until it starts to matter.
      }else if(!h.ride&&!h.ground&&h.vy<-20&&h.y<roof.y+46)chat(s,"pull",words("pull",2),5);
      if(!h.ride&&h.ground&&!topside(g)){n.lift=1;once(s,"weather-short-1")}
      return !h.ride&&h.ground&&topside(g);
    },end:s=>{delete s.n.slow}},
  job([roof.x,roof.z+2,Math.PI,undefined,roof.y],door,"Open the roof door",s=>{rooftop(s);guest(s);if(s.cold)trainer(s);landed(s);s.heat=0;s.song=""}),
  {film:found,begin:s=>{clear(s);s.place(65.2,167.5,Math.PI,undefined,roof.y);guest(s);s.pose("invoice",undefined,"case")},end:s=>rooftop(s,1)},
  // Three cans, and a machine that plays them.
  job([66.4,168.4,-.25,undefined,roof.y],{x:63.5,z:180.2},"Play the film",s=>{rooftop(s,1);guest(s);s.pose("invoice",undefined,"case");s.song=""}),
  {film:reveal,end:s=>burnt(s)},
  job([63.8,179.5,-2.2,undefined,roof.y],cans,"Take the film cans",s=>{rooftop(s,1);watching(s);s.move("dish",{t:3.4/40});s.song=""}),
  {film:label,begin:s=>{clear(s);rooftop(s,1);s.place(59.1,181.8,2.9,undefined,roof.y)}},
  // Something down there has begun to glow.
  job([58.6,180.6,-2.5,undefined,roof.y],{x:54.7,z:174.6},"Look over the edge",s=>{rooftop(s,1);s.put("invoice",60.9,182.1,-2.5,roof.y);s.pose("invoice","point","clipboard");s.build("vision");guests(s)}),
  {mark:[58.6,180.6,-2.5,undefined,roof.y],film:screens,begin:s=>{rooftop(s,1);s.build("vision");guests(s)},end:s=>{s.act();s.place(...out)}},
  {mark:out,begin:s=>{if(s.cold){guests(s);plaza(s);s.build("vision");s.move("vision",{t:1,text:s.town.name})}shunned(s);s.song="rain"},
    goal:s=>{const [x,z]=s.missions[s.index+1].at;return {x,z}},todo:s=>s.missions[s.index+1].call!,tick:(s,g,dt)=>{chill(s,dt);return s.again||gap(g.hero,{x:53,z:189})>70},end:s=>thaw(s)},
];
export const mission:Mission={id:"weather",title:"Above the Weather",hour:7.4,pay:0,call:"Take a boat to the airfield",at:[470,-98,0],end:"quiet",air:{wet:.3,fog:.08},dress:s=>{ferro(s)},steps:steps()};
function handy(s:Story,c:Vehicle){
  let best=s.n.next,least=Infinity;s.town.games.rings.forEach((r,i)=>{const d=Math.hypot(r.x-c.x,r.z-c.z),cost=d+150*Math.abs(wrap(Math.atan2(r.x-c.x,r.z-c.z)-c.yaw))+Math.abs(r.y-c.y);if(!s.n["r"+i]&&d>70&&cost<least){least=cost;best=i}});return best;
}
// The next ring round that has not been taken yet.
function follow(s:Story,i:number){const all=s.town.games.rings.length;for(let k=1;k<=all;k++)if(!s.n["r"+(i+k)%all])return (i+k)%all;return 0}
