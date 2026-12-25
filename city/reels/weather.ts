import { glide } from "../glide.ts";
import type { Game,Loose,Vehicle } from "../game.ts";
import type { Shot } from "../film.ts";
import { axes,speed } from "../ride.ts";
import { clamp } from "../spatial.ts";
import type { Mark,Mission,Story } from "../story.ts";
import { kind,near,spot } from "./kit.ts";

// Above the Weather. A first flight, then a line drawn through the sky by somebody else, and a roof to fall on.
const mine="trainer-plane",his="vale-plane",roof={x:71,z:176,y:113.2},door={x:65,z:165.4},cans={x:59.4,z:179.6},need=5;
// Where Vale's plane goes: off the water by his yacht, through the open drawbridge, round the end of the pier, down the strip between the
// hotels, up the hill and into the cloud. It comes out with the sun dead ahead, turns for home, drops three parcels and goes back under.
const line=[[318,0,330],[312,1,262],[303,5,190],[281,7,105],[256,7,25],[249,6,-30],[249,7,-95],[264,9,-170],[302,12,-240],[309,15,-300],[264,20,-368],[184,26,-398],[104,28,-368],[48,25,-310],[28,22,-235],[27,23,-150],[4,33,-72],[-70,50,-62],[-150,64,-118],[-222,74,-182],[-306,80,-178],[-366,88,-108],[-346,98,-24],[-262,112,26],[-170,136,60],[-70,165,96],[10,187,126],[90,194,156],[166,203,184],[236,224,210],[318,236,240],[410,238,276],[468,236,336],[440,233,410],[352,231,434],[258,230,392],[176,229,308],[112,228,226],[62,227,160],[8,208,92],[-60,168,28],[-150,120,-20]];
const long=line.reduce<number[]>((l,p,i)=>[...l,i?l[i-1]+Math.hypot(...p.map((q,k)=>q-line[i-1][k])):0],[]);
// How far along the line each thing happens.
const at={chase:long[2],climb:long[21],cloud:long[24],out:long[29],home:long[34],drop:long[37]-20,gone:long[long.length-1]};
const lost:Record<string,[string,string][]>={
  rings:[["Bit of a landing","Ferro has seen worse. He was in it."],["Once more","The plane is fine. It has a hill in it."],["From the top","Up is the blue one. In the mornings it is grey."]],
  follow:[["Gone","He left you some very nice sky."],["Lost him","You were following a gull. It was flattered."],["Once more","Stay behind him. Not so far behind that it is a different day."]],
};
const sheet=(s:Story,k:string)=>{s.now!.lost=lost[k][(s.takes-1)%3]};
const wing=(g:Game)=>kind(g)==="plane"?g.riding:undefined;
// One of several lines, in turn, and only into a silence.
const chat=(s:Story,key:string,lines:string[],every=10)=>{const {n}=s,i=n[key]??0;if(s.game.time<(n[key+"At"]??0)||!s.bark(lines[i%lines.length],0))return;n[key]=i+1;n[key+"At"]=s.game.time+every};
// Said once in a take.
const once=(s:Story,id:string)=>{if(!s.n[id]&&s.bark(id,0))s.n[id]=1};
const words=(id:string,n:number)=>Array.from({length:n},(_,i)=>"weather-"+id+"-"+(i+1));
// A take that starts in the sky starts at flying speed, with the engine already pulling. After a cut the picture gets a moment to arrive.
const launch=(s:Story,g:Game)=>{
  const {n}=s,c=wing(g);if(n.fly||!c)return;const [x,z,yaw,,y]=s.now!.mark!,v=46;Object.assign(c,{x,z,yaw,y});if(s.time<(n.hold??0))return;
  n.fly=1;Object.assign(c,{ground:false,vx:Math.sin(yaw)*v,vy:0,vz:Math.cos(yaw)*v,wing:{throttle:.85,p:0,q:0,stall:0,low:0,right:0}});
};
// Out of the plane and down somewhere, or put down where no plane leaves from. Nobody is hurt. The take is simply over.
function down(s:Story,g:Game,dt:number){
  const {n}=s,c=wing(g),safe=(o:Vehicle)=>o.ground&&speed(o)<3&&(o.y<.4||Math.abs(o.x-478)<30&&o.z>-135&&o.z<80);
  if(c)n.sat=c.ground&&speed(c)<3&&!safe(c)?(n.sat??0)+dt:0;else n.sat=g.hero.ground&&!safe(s.go(mine))?(n.sat??0)+dt*2:0;
  return n.sat>5;
}
const seat=(s:Story,g:Game)=>wing(g)?undefined:{x:s.go(mine).x,z:s.go(mine).z};
// What an old pilot says about what you really did.
function watch(s:Story,g:Game){
  const c=wing(g),{n}=s;if(!c||c.ground)return;const roofUp=axes(c)[1][1],clear=c.y-Math.max(0,g.world.floor(c.x,c.z,c.y,.75));
  n.over=roofUp<-.5?(n.over??0)+1:0;if(n.over>22)chat(s,"flip",words("flip",2),14);
  if((c.wing?.stall??0)>.75)chat(s,"stall",words("stall",2),14);
  if(c.crash>.12)chat(s,"bump",words("bump",2),12);
  if(clear<14&&g.world.floor(c.x,c.z,c.y+30,0)>c.y+2)chat(s,"under",words("under",1),60);
  else if(c.y<2.4&&clear<2.4&&s.time>30)chat(s,"low",words("low",4),16);
}
// The plane ahead. It minds how far back you are, it never waits in plain sight, and it never minds you being there.
function lead(s:Story,g:Game,dt:number,far=150,wait=10){
  const {n}=s,c=s.go(his),h=g.hero,fly=Math.hypot(c.vx,c.vy,c.vz)||1,dx=c.x-h.x,dy=c.y-h.y,dz=c.z-h.z,d=Math.hypot(dx,dy,dz),ahead=(dx*c.vx+dy*c.vy+dz*c.vz)/fly;
  n.bolt=Math.max(0,(n.bolt??0)-dt);const want=n.bolt?72:clamp(47+(62-ahead)*.42,28,64);n.pace=(n.pace??47)+(want-(n.pace??47))*Math.min(1,dt*1.4);n.run+=n.pace*dt;glide(c,line,n.run/n.pace,n.pace);
  // His mirrors look straight back. Below his tail there is nothing but tail.
  const seen=ahead>0&&d<36&&dy<5&&!n.bolt;n.seen=clamp((n.seen??0)+(seen?dt/(1.2+d*.055):-dt*.45));
  if(n.seen>=1){n.seen=0;n.bolt=3.6;chat(s,"seen",words("seen",2),8)}
  if(d>far){n.left=(n.left??wait+.99)-dt;chat(s,"far",words("far",4),7)}else if(d<far*.88)delete n.left;
  s.heat=clamp(1.1-d/120,.15,.8);return {d,gone:(n.left??1)<=0};
}
const mood=(s:Story,idle:string)=>s.n.left!==undefined?"Too far. Catch him up":(s.n.seen??0)>.45?"Too close. Drop back or go low":idle;
function plane(s:Story,g:Game,run:number){
  const c=s.car(his,"plane",0,0,0,"#1f2430",0);c.driver="heavy";c.mate="vale";s.n.run=run;s.n.pace=47;s.n.seen=0;delete s.n.left;glide(c,line,run/47,47);g.hero.air=0;return c;
}
// The trainer belongs to the airfield, so it is never cleared away with the rest.
const trainer=(s:Story,x=478,z=-104,yaw=0,y?:number)=>{const g=s.game,c=s.go(mine)??g.car(mine,"plane",x,z,yaw,"#9a6be0",y);g.put(c,x,z,yaw,y);c.loan=c.keep=true;return c};
const ferro=(s:Story)=>{s.put("ferro",472.6,-99.4,2.2);s.pose("ferro","look","cup")};

// Three film cans under three beach parasols. Somebody at Vale Pictures had to make do.
const loads=new WeakMap<Story,Loose[]>();
const clear=(s:Story)=>{const l=loads.get(s);if(l)s.game.items=s.game.items.filter(o=>!l.includes(o));loads.delete(s)};
const thing=(kind:Loose["kind"],x:number,y:number,z:number,size:number,tint:string)=>{const o={kind,x,y,z,yaw:0,size,tint,vx:0,vy:0,vz:0,spin:0,tilt:0,gone:1e12} as Loose;o.at=o;return o};
function drop(s:Story,g:Game,c:{x:number;y:number;z:number}){
  clear(s);const l=[0,1,2].flatMap(i=>["parasol","drum"].map((k,j)=>thing(k as Loose["kind"],c.x-i*7,c.y-4+i*2-(j?1.1:0),c.z-i*8,j?.7:1.5,j?"#c9ced6":["#f0483e","#fff4e0","#ffb52e"][i])));g.items.push(...l);loads.set(s,l);
}
function sink(s:Story,dt:number){
  loads.get(s)?.forEach((o,i)=>{const k=Math.floor(i/2),to={x:cans.x+2.4+k*1.9,z:cans.z+3.4+k*.7},low=roof.y+(i%2?0:.9);if(o.y<=low)return;o.y=Math.max(low,o.y-9.5*dt);const e=1-Math.exp(-dt*.5);o.x+=(to.x-o.x)*e;o.z+=(to.z-o.z)*e;o.tilt=i%2?0:.16*Math.sin(s.game.time*1.7+k*2)});
}
const topside=(g:Game)=>g.hero.y>roof.y-.6&&Math.abs(g.hero.x-roof.x)<18.4&&Math.abs(g.hero.z-roof.z)<18.4;
const rooftop=(s:Story,open=0)=>{s.build("dish");s.build("hatch");s.move("hatch",{t:open})};
const guest=(s:Story)=>s.put("invoice",door.x,door.z-2.1,0,roof.y);

const lesson:Shot[]=[
  // Wet runway, low sun behind the wing, and one small man with a mug.
  {from:()=>[468.5,4.7,-112.5,481,6.2,-98,34],to:()=>[470.5,4.9,-113.5,480,6.4,-98,34],say:["weather-lesson-1"],for:3.6},
  {from:()=>[473.2,6.4,-98.2,478.3,5.8,-103.6,30],say:["weather-lesson-2"]},
  {from:()=>[479.6,6.6,-104.4,474.6,5.1,-101.5,26],to:()=>[479.4,6.5,-104.2,474.6,5.2,-101.5,23],say:["weather-lesson-3"]},
  {from:()=>[476.4,9.6,-114,478.4,7,-80,48],to:()=>[477.4,8.4,-112.6,478.2,8.4,-80,44],say:["weather-lesson-4"]},
];
const airborne:Shot[]=[
  // From the waves: two white lines, then his floats right over the lens.
  {from:()=>[300.5,1.5,214,316,1.6,300,46],to:()=>[300.5,1.5,214,304,8,196,58],for:3.1,say:["weather-follow-1"],begin:s=>{s.n.run=8},tick:(s,g,t,dt)=>{s.n.run+=dt*(22+t*9);glide(s.go(his),line,s.n.run/46,46);wait(s,g,t)}},
  {from:s=>{const c=s.go(his);return [312,26,268,c.x,c.y,c.z,44]},say:["weather-follow-2"],tick:(s,g,t,dt)=>{s.n.run+=dt*46;glide(s.go(his),line,s.n.run/46,46);wait(s,g,t+3)}},
];
// Meanwhile the hero comes round behind him.
const wait=(s:Story,g:Game,t:number)=>{const c=wing(g);if(c)glide(c,[[430,46,250],[420,40,330],[372,34,372],[330,28,340],[start[0],start[4]!,start[1]]],t,44)};
const start:Mark=[316,286,Math.PI+.12,mine,26];
// Both of them at the monitor.
const watching=(s:Story)=>{s.place(63.4,179.9,-1.2,undefined,roof.y);s.put("invoice",63.2,178.5,-.6,roof.y);s.pose("invoice",undefined,"case")};
const reveal:Shot[]=[
  // The door, from behind him. Somebody is already standing in it.
  {from:()=>[66.7,115.2,170.4,64.9,114.6,165,36],to:()=>[66.3,115,169.6,64.9,114.6,165,32],for:2.3,tick:(s,g,t)=>{if(t>.7)s.move("hatch",{t:clamp((t-.7)/.8)})}},
  {from:()=>[65.7,114.95,167.1,64.95,114.72,164.5,27],to:()=>[65.6,114.93,166.9,64.95,114.74,164.5,25],begin:s=>{s.move("hatch",{t:1});s.say(s.n.lift?"weather-reels-8":"weather-reels-1",.5)}},
  {from:()=>[64.5,114.95,165.5,65.3,114.7,167.6,32],say:["weather-reels-2"]},
  {from:()=>[66.2,115,167.9,64.9,114.55,164.5,30],say:["weather-reels-3"]},
  // What was in the cans.
  {from:()=>[63.7,114.75,179.35,62,114.62,180.6,34],to:()=>[63.3,114.7,179.65,62,114.62,180.6,30],for:3,begin:s=>watching(s),tick:(s,g,t)=>{s.move("dish",{t:(.4+t)/40})}},
  {from:()=>[61.2,114.85,181.5,63.35,114.72,179.2,34],to:()=>[61.3,114.85,181.4,63.35,114.72,179.2,31],say:["weather-reels-4"],begin:s=>{s.act("point");s.move("dish",{t:3.4/40})}},
  {from:()=>[63.1,114.72,179.8,62,114.64,180.6,26],say:["weather-reels-5"],tick:(s,g,t)=>{s.move("dish",{t:(3.4+t)/40})},begin:s=>s.act()},
  {from:()=>[61.2,114.95,181.6,63.4,114.78,179.7,24],say:["weather-reels-6"]},
  {from:()=>[61.5,114.95,181.2,63.1,114.72,178.4,24],say:["weather-reels-7"]},
];
// The town, stopped on the pavement under the screens.
const street:[number,number][]=[[43,166],[44.5,168.2],[41.6,170.4],[45.4,171.6],[43.2,173.4],[46.2,176],[42,177.2],[44.4,179],[46.4,181.4],[42.6,182.2],[44.6,185],[41.4,187]];
const outfits=["tourist","surfer","retiree","suit","skater","foodie"];
const guests=(s:Story)=>street.forEach(([x,z],i)=>s.extra("town"+i,"Port 510",outfits[i%6],x,z,Math.atan2(52.6-x,176-z)));
const screens:Shot[]=[
  // He reads the label, and the light behind him changes.
  {from:()=>[59.3,114.9,177.2,60.9,114.55,179.2,30],say:["weather-take-1"],begin:s=>s.act("read","bill")},
  {from:()=>[64.8,115,177.4,61.9,114.6,179.4,32],say:["weather-bill-1"],begin:s=>{s.put("invoice",62.6,178.9,-1.4,roof.y);s.pose("invoice","write","clipboard")}},
  {from:()=>[33.5,2.6,189,51,8.2,173.5,56],to:()=>[36,2.7,186.4,51.5,8.8,174.5,54],for:6.2,begin:s=>s.say("weather-screens-1",2.6),tick:(s,g,t)=>{s.move("vision",{t:clamp(t/3.6)})}},
  {from:()=>[37.6,3.4,176.4,53,9.2,176,38],to:()=>[38.6,3.8,176.3,53,9.3,176,34],say:["weather-screens-2"],begin:s=>s.move("vision",{t:1})},
  // Where it comes from: one lamp, one camera, a clean pier and a man who is very sorry.
  {from:()=>[355.4,4.6,191.9,352.1,4.25,187.6,30],to:()=>[354.8,4.6,191.2,352.1,4.3,187.6,27],say:["weather-screens-3"],begin:s=>{s.put("vale",352,187.5,.55,2.7);s.pose("vale","bow","mic")}},
  {from:()=>[50.6,115.3,178.6,54.7,114.5,175.2,36],to:()=>[50.2,115.4,178.9,54.7,114.4,175.2,38],say:["weather-screens-4"],begin:s=>{s.place(54.7,174.6,-1.5,undefined,roof.y);s.act("look");s.put("invoice",54.7,176.2,-1.6,roof.y);s.pose("invoice","look")}},
  {from:()=>[47.2,7.6,184.6,43.4,2.4,174,50],to:()=>[43.4,20,177,43.4,1.2,175.8,56],say:["weather-screens-5"],fade:"out",begin:s=>street.forEach((_,i)=>s.pose("town"+i,i%3?"look":"point"))},
];
const steps=():Mission["steps"]=>[
  {film:lesson,begin:s=>{trainer(s);s.ride(mine);s.put("ferro",474.6,-101.5,.9,undefined,"point");s.pose("ferro","point","cup")},end:(s)=>{ferro(s)}},
  {mark:[478,-104,0,mine],uses:["sky"],
    begin:(s,g)=>{trainer(s);if(!s.cold)s.ride(mine);ferro(s);s.pose("ferro","sit","cup");sheet(s,"rings");s.song="";Object.assign(s.n,{next:0,hits:0,was:0,since:0});for(const r of s.town.games.rings)r.taken=-99;g.hero.air=0},
    goal:s=>seat(s,s.game)??s.town.games.rings[s.n.next],
    todo:s=>{const g=s.game,c=wing(g),{n}=s;if(!c)return "Get back in the plane";if(!n.up)return "Take off down the runway";return (["Fly through the ring","Pull back and climb","Lean right, then pull back","Go down low","Lean hard and pull hard"][n.next]??"Fly through the rings")+" ("+n.hits+" of "+need+")"},
    tick:(s,g,dt)=>{
      const {n}=s,c=wing(g),{rings}=s.town.games;if(down(s,g,dt))return "fail";n.since+=dt;if(!c)return;watch(s,g);
      if(!n.up){
        if(c.y>5.5||!c.ground&&c.z>40){n.up=1;once(s,"weather-go-4")}
        else if(speed(c)>38)once(s,"weather-go-3");else if((c.wing?.throttle??0)>.4)once(s,"weather-go-2");else if(s.time>1.2)once(s,"weather-go-1");
      }
      rings.forEach((r,i)=>{if(r.taken<0||n["r"+i])return;n["r"+i]=1;n.hits++;n.since=0;s.song="clouds";if(n.hits<need){n.next=follow(s,i);if(n.hits>0)s.hush();if(n.next<5&&n.next)s.say("weather-ring-"+n.next,.1);else chat(s,"praise",words("fine",2),1)}});
      if(n.hits>=need)return n.since>.7;
      // Past it on the outside. The next one is as good.
      const r=rings[n.next],f=(c.x-r.x)*Math.sin(r.yaw)+(c.z-r.z)*Math.cos(r.yaw),wide=Math.hypot(c.x-r.x,c.z-r.z);
      if(f>4&&n.was<=4&&wide<70){n.next=follow(s,n.next);n.since=0;n.was=-9;chat(s,"miss",words("miss",4),5);return}n.was=f;
      if(n.up&&n.since>16){chat(s,"idle",words("idle",4),13)}
    }},
  {film:airborne,begin:(s,g)=>{plane(s,g,8);if(!wing(g)){trainer(s);s.ride(mine)}},end:(s)=>{s.place(...start);s.n.run=0}},
  {mark:start,busy:true,
    begin:(s,g)=>{s.n.hold=s.cold?.25:0;trainer(s,start[0],start[1],start[2]);if(!s.cold)s.place(...start);plane(s,g,at.chase);s.song="clouds";sheet(s,"follow")},
    goal:s=>s.go(his),todo:s=>mood(s,"Follow Vale's plane"),
    tick:(s,g,dt)=>{
      launch(s,g);const {n}=s,{gone}=lead(s,g,dt);watch(s,g);if(down(s,g,dt)||gone)return "fail";
      for(const [far,id] of [[520,3],[1060,4],[1620,5]] as const)if(n.run>far)once(s,"weather-follow-"+id);
      return n.run>=at.climb;
    }},
  {mark:[-306,-150,-1.1,mine,72],busy:true,
    begin:(s,g)=>{if(s.cold){s.n.hold=.25;trainer(s,-306,-150,-1.1);plane(s,g,at.climb)}s.song="clouds";sheet(s,"follow")},
    goal:s=>s.go(his),todo:s=>s.game.hero.y>219?"":mood(s,s.game.hero.y>160?"Keep climbing":"Follow him up into the cloud"),
    tick:(s,g,dt)=>{
      launch(s,g);const {n}=s,h=g.hero,inside=h.y>158&&h.y<219,{gone}=lead(s,g,dt,n.run>at.cloud&&!n.top?300:170,14);if(inside||n.top)n.seen=0;if(down(s,g,dt)||gone)return "fail";
      if(h.y>156&&!n.white){n.white=1;s.hush();for(let i=1;i<5;i++)s.say("weather-cloud-"+i,i>1?.2:.4)}
      // Out of the top. For once nobody says anything.
      if(h.y>220&&!n.top){n.top=s.time;s.hush();s.heat=1}
      // He goes round again up there until somebody comes out of the cloud to see it.
      if(!n.top){watch(s,g);if(n.run>at.home-60)n.run=at.out;return}
      s.heat=1;const age=s.time-n.top;if(age<.75)n.slow=.42;else delete n.slow;if(age>6.2)once(s,"weather-above-1");return n.run>=at.home;
    }},
  {mark:[330,436,-2.1,mine,232],busy:true,
    begin:(s,g)=>{rooftop(s);guest(s);clear(s);delete s.n.slow;if(s.cold){s.n.hold=.25;trainer(s,330,436,-2.1);plane(s,g,at.home)}s.song="clouds";s.n.cans=0;s.heat=.5},
    goal:(s)=>{const h=s.game.hero;return s.n.cans?h.ride||!h.ground?roof:{x:52,z:176}:s.go(his)},
    todo:s=>{const g=s.game,h=g.hero;return !s.n.cans?"Stay with him":h.ride?near(h,roof,170)?"Jump! {hop}":"Fly over Crown Tower":h.ground?"Take the lift to the roof":h.state==="chute"?"Land on the roof":"Open the parachute {hop}"},
    tick:(s,g,dt)=>{
      launch(s,g);const {n}=s,h=g.hero,c=wing(g),t=s.go(mine);
      if(n.run<at.gone-2){lead(s,g,dt,1e9);n.seen=0;delete n.left}else if(!n.home){n.home=1;Object.assign(g.put(s.go(his),336,232,0,0),{mate:""});s.put("vale",352,188,0,2.7)}
      if(n.run>at.drop&&!n.cans){n.cans=1;drop(s,g,s.go(his));s.hush();for(let i=1;i<5;i++)s.say("weather-drop-"+i,i>1?.2:.5)}
      sink(s,dt);
      // She knows the way: round once over the bay, and home.
      if(!c&&n.jump===undefined&&!h.ground){n.jump=0;s.hush();n.px=t.x;n.py=t.y;n.pz=t.z;n.pw=t.yaw}
      if(n.jump!==undefined&&n.jump<30&&!c){n.jump+=dt;const a=n.pw,x=n.px,z=n.pz;glide(t,[[x,n.py,z],[x+Math.sin(a)*90,n.py+4,z+Math.cos(a)*90],[210,235,20],[330,190,-150],[430,110,-330],[478,40,-260],[478,12,-150]],n.jump,42);if(n.jump>=30){t.driver="";trainer(s)}}
      if(h.state==="chute"){
        once(s,"weather-chute-1");
        // The air rises over warm roofs, and that is where it takes you.
        const d=Math.hypot(roof.x-h.x,roof.z-h.z);if(d>3&&d<220){const k=5*dt/d;h.vx+=(roof.x-h.x)*k;h.vz+=(roof.z-h.z)*k}
      }else if(!h.ride&&!h.ground&&h.vy<-20)chat(s,"pull",words("pull",2),5);
      if(!h.ride&&h.ground&&!topside(g))once(s,"weather-short-1");
      if(!h.ride&&h.ground&&topside(g)){n.lift=s.town.room?1:n["weather-short-1"]??0;return true}
    }},
  {mark:[roof.x,roof.z+2,Math.PI,undefined,roof.y],
    begin:s=>{rooftop(s);guest(s);s.heat=0;s.song=""},goal:()=>({...door,y:roof.y}),todo:"Open the roof door",
    spots:spot({...door,y:roof.y},"Open the roof door",s=>{s.n.open=1},2.6),
    tick:(s,g,dt)=>{sink(s,dt);if(s.time>.8)once(s,"weather-roof-1");if(!topside(g)&&g.hero.ground){once(s,"weather-short-1")}return !!s.n.open}},
  {film:reveal,begin:s=>{clear(s);s.place(65.2,167.5,Math.PI,undefined,roof.y);guest(s);s.pose("invoice","arms","case")},end:s=>{rooftop(s,1);watching(s)}},
  {mark:[63.8,179.5,-2.2,undefined,roof.y],begin:s=>{rooftop(s,1);watching(s);s.move("dish",{t:0});s.song=""},goal:()=>({...cans,y:roof.y}),todo:"Take the film cans",
    spots:spot({...cans,y:roof.y},"Take the film cans",s=>{s.n.took=1},2.8),tick:(s,g)=>{if(!topside(g)&&g.hero.ground)once(s,"weather-short-1");return !!s.n.took}},
  {film:screens,begin:s=>{s.place(60.8,179,-2.2,undefined,roof.y);s.build("vision");s.move("vision",{text:s.town.name});guests(s)},end:s=>{s.act();s.place(50.4,183,-1.6)}},
];
export const mission:Mission={id:"weather",title:"Above the Weather",hour:7.4,pay:0,call:"Meet Ferro at the airfield",at:[470,-98,0],air:{wet:.3,fog:.08},dress:s=>{ferro(s)},steps:steps()};
// The next ring round that has not been taken yet.
function follow(s:Story,i:number){const all=s.town.games.rings.length;for(let k=1;k<=all;k++)if(!s.n["r"+(i+k)%all])return (i+k)%all;return 0}
