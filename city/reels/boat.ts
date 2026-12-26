import type { Look } from "../film.ts";
import type { Game,Vehicle } from "../game.ts";
import { glide } from "../glide.ts";
import type { Prop } from "../plan.ts";
import { speed } from "../ride.ts";
import { berths } from "../sets.ts";
import { clamp,mix,offset,smooth,type Point } from "../spatial.ts";
import type { Mission,Step,Story } from "../story.ts";
import { gap,near } from "./kit.ts";

// Scene 6, "Slow Boat". A pleasant tour of the harbour, during which most of the harbour goes missing.
// All of it is one launch with three guests in the back, eight buoys, five lamps and a ferry that would like to leave.
const lamps=[[205,410],[230,430],[260,440],[262,330],[240,345]].map(([x,z])=>({x,z})),light=(i:number)=>"light"+i;
const half=Math.PI/2,out:[number,number,number,number]=[106,445,half,0],lighthouse={x:368,z:98},yacht={x:352,z:160};
// What Vale is shipping. The last one is not on his list.
const cargo:[model:string,color:string,berth:number][]=[["taxi","#ffc22e",10],["sedan","#f1e3c2",9],["pickup","#c8372d",11],["convertible","#ff8fb8",7],["camper","#2fa6a0",6],["van","#3f8f5a",8],["gold","#ffc22e",4]],ids=cargo.map((c,i)=>i?"cargo"+i:"taxi");
// Up the coast from the harbour mouth, in the order a tour would meet them.
const buoys=(s:Story):Prop[]=>[...s.town.games.buoys].sort((a,b)=>b.z-a.z);
const left=(s:Story,upto=8)=>buoys(s).slice(0,upto).filter(p=>!s.game.gone.has(p));
const boat=(s:Story)=>s.go("boat");
// A point on the launch, wherever the sea has put it. Left, up and forward.
const aboard=(c:Vehicle,x:number,y:number,z:number)=>{const p=offset(c,c.yaw,x,z);return {...p,y:c.y+y-z*Math.sin(c.pitch)+x*Math.sin(c.roll)}};
const rig=(at:number[],to:number[],fov=42)=>(s:Story):Look=>{const c=boat(s),a=aboard(c,at[0],at[1],at[2]),b=aboard(c,to[0],to[1],to[2]);return [a.x,Math.max(.5,a.y),a.z,b.x,b.y,b.z,fov]};
const still=(...l:number[])=>()=>l as unknown as Look;

// The ferry. `way` is how many seconds she has been moving: out backwards past the jump ramp while nobody is looking, round, and away
// between the lamps.
const back=15,turned=29,pace=2.7,mouth=turned+(301-237)/pace;
function sail(s:Story,way:number){
  const x=way<turned?mix(184,237,smooth(way/back)):237+(way-turned)*pace,yaw=mix(-half,half,smooth((way-back)/(turned-back)));
  return s.move("ferry",{x,z:mix(389,370,smooth(way/back)),yaw});
}
// Whatever is on her goes where she goes.
function load(s:Story){
  const p=s.game.sets.get("ferry");if(!p)return;cargo.forEach(([,,n],i)=>{const c=s.go(ids[i]),[x,z]=berths[n];if(c)Object.assign(c,{...offset(p,p.yaw,x,z),y:p.y+1.31,yaw:p.yaw,vx:0,vy:0,vz:0,ground:true,left:0})});
  const a=s.game.actor("captain");if(a)Object.assign(a,{...offset(p,p.yaw,0,-8.55),y:p.y+5.61,yaw:p.yaw+(s.n.stare??0),vy:0});
}
// The three in the back. The boat pitches, and so do they.
const seats:[id:string,x:number,z:number][]=[["guest1",-.6,-1.2],["vale",.6,-1.2],["invoice",0,-1.26]];
function seat(s:Story){
  const c=boat(s);for(const [id,x,z] of seats){const a=s.game.actor(id);if(a&&(id!=="vale"||(s.n.vale??2)<2))Object.assign(a,{...aboard(c,x,.35,z),yaw:c.yaw,vx:0,vy:0,vz:0,state:"still",goal:undefined,wet:0})}
}
// The guests come and go: a man asleep under a hat, then the same man without it, who is Vale (1), then nobody at all (2).
function guests(s:Story,vale:number){
  const c=boat(s);s.n.vale=vale;s.extra("guest1","Guest","tourist",c.x,c.z,c.yaw,0,"sit");s.put("invoice",c.x,c.z,c.yaw,0,"sit");
  if(vale===2)s.put("vale",352,171,-2.4,undefined,"arms");else s.put("vale",c.x,c.z,c.yaw,0,vale?"sit":"slump").hold="hat";seat(s);
}
// The harbour as this part of the scene finds it. Only a cold start needs any of it done.
function harbour(s:Story,gone:number,way=0){
  if(s.n.set)return;s.n.set=1;const g=s.game;s.town.games.reset();for(const p of buoys(s).slice(0,gone))g.gone.add(p);s.n.way=way;s.n.gone=gone;sail(s,way);load(s);
}
// Everything a visitor sees on the way in, before anything moves.
function dress(s:Story,g:Game){
  s.build("ferry");for(let i=0;i<5;i++)s.build(light(i)).on=false;
  cargo.forEach(([model,color],i)=>{const c=s.car(ids[i],model,184,389,-half,color,1.31);c.loan=false});s.extra("captain","Captain","retiree",184,389,-half,5.66,"lean");load(s);
  for(const c of g.cars)if(c.id!=="boat"&&!ids.includes(c.id)&&c.x>185&&c.z>300&&c.z<460&&!c.driver)g.put(c,150,452,half,0);
  const c=boat(s);if(g.hero.ride!=="boat")g.put(c,...out);c.loan=c.keep=true;s.put("ferro",118,382,1.5);
}

// Small talk. One remark at a time, never over the plot, and never the same one twice running.
function say(s:Story,what:string,n:number,every=9){
  const t=s.game.time;if(!s.quiet||t<(s.n.mute??0)||t<(s.n["w_"+what]??0))return false;
  const i=(s.n["i_"+what]??0)%n;s.n["i_"+what]=i+1;s.n["w_"+what]=t+every;s.n.mute=t+5.5;s.say(`boat-${what}-${i+1}`,0);return true;
}
// What the guests make of it: the speed, the jumps, the near misses and whatever he hits.
function chat(s:Story,g:Game){
  const c=boat(s),v=speed(c),{n}=s,t=g.time,you=s.who("guest1");if(g.hero.ride!=="boat")return;const vale=n.vale===1;
  if(you.clip!=="sit"&&t>(n.sit??0))you.clip="sit";
  for(const e of g.events)if(e.kind==="crash"&&e.force>.12&&near(e,c,5)&&t>(n.bumped??0)){n.bumped=t+2;if(vale)s.bark("boat-vale-2",12);else say(s,"bump",4,4)}
  if(c.ground&&(n.up??0)>.42){you.clip="cheer";n.sit=t+1.4;if(!vale)say(s,"air",3,14)}n.up=c.ground?0:c.air;
  if(vale)return;
  if(Math.abs(c.z+250)<5&&c.x<272&&c.x>130&&v>9&&!n.pier){n.pier=1;s.hush();s.say("boat-pier-1",0);s.say("boat-pier-2",.1)}
  if(v>26&&g.world.hit(c.x,c.z,3.4,c.y,3,.4)&&t>(n.bumped??0)&&t>(n.close??0)){n.close=t+3;say(s,"near",2,16)}
  n.fast=v>43?(n.fast??0)+1:0;if(n.fast>150)say(s,"fast",3,22);
  // Ferro is watching from the quay, with a cup of tea.
  n.slack=v<7?(n.slack??0)+1:0;if(n.slack>420&&s.time>8){n.slack=0;say(s,"slow",4,10)}
  if(c.x>470||c.z<-440||c.z>520)say(s,"wrong",4,8);
}
// The boat is never lost. Swim, walk or steal something else, and before long it is on the nearest water, guests and all, and stays there.
function crew(s:Story,g:Game,dt:number){
  const {n}=s,h=g.hero,c=boat(s);
  if(h.ride==="boat"){n.out=0;c.driver="hero"}else{n.out=(n.out??0)+dt;if(n.out>.8)say(s,"swim",2,12);if(n.out>5&&gap(c,h)>32){const p=g.sea(h);if(gap(p,h)<gap(c,h)-12)g.put(c,p.x,p.z,Math.atan2(h.x-p.x,h.z-p.z),0);n.out=2}}
  seat(s);load(s);chat(s,g);
}
// Pops one buoy. A hull that only just misses still takes it: the bow wave does the rest, and does more of it for somebody going round in
// circles, so that nobody ever does that for long.
function pop(s:Story,g:Game){
  const c=boat(s),v=speed(c),wake=3.6+Math.min(4.4,Math.max(0,s.time-(s.n.last??0)-6)*.5);let hit=false;for(const p of buoys(s)){
    if(!g.gone.has(p)&&g.hero.ride==="boat"&&v>6&&c.y<1.5&&gap(p,c)<wake)g.smash(p,c.vx*.7,c.vz*.7);
    if(g.gone.has(p)&&g.loose.some(o=>o.at===p&&o.gone<1e9)){for(const o of g.loose)if(o.at===p)o.gone=1e9;hit=true}
  }
  if(hit){s.n.last=s.time;s.n.gone=(s.n.gone??0)+1;g.emit("coin",c,.3);g.emit("splash",c,.4);s.n.sit=g.time+1;s.who("guest1").clip="cheer"}return hit;
}
// The honest way: come alongside and unhook it. Ferro is the harbour pilot, and he asked.
const unhook=(s:Story,g:Game)=>g.hero.ride==="boat"?left(s).filter(p=>gap(p,g.hero)<11).map(p=>({x:p.x,z:p.z,y:0,r:11,ride:true,text:"Unhook the buoy",go:()=>{g.smash(p,0,0);s.n.kind=1}})):[];
const afloat=(s:Story,todo:string)=>s.game.hero.ride==="boat"?todo:"Back to the boat";
const goal=(s:Story,to?:Point)=>s.game.hero.ride==="boat"?to&&{x:to.x,z:to.z,y:0}:boat(s);
// Three retry sheets, taken in turn.
const again=(step:Step,sheets:[string,string][])=>{const {begin}=step;step.begin=(s,g)=>{step.lost=sheets[(s.takes-1)%sheets.length];begin?.(s,g)};return step};
// It carries over water. However far off she lies, he hears her as if from across the harbour.
const horn=(g:Game,p:Point,force=1)=>{const h=g.hero,k=Math.min(1,130/(gap(p,h)||1));g.emit("cue",{x:h.x+(p.x-h.x)*k,y:9,z:h.z+(p.z-h.z)*k},force,"ferry")};
// The cart Max lost, on its own tour.
const tide=(s:Story,t:number)=>{const x=Math.min(236,223+t*.5),z=Math.min(336,304+t*.9);if(s.game.sets.has("cart"))s.move("cart",{x,z,y:-.2+Math.sin(t*1.7)*.05,yaw:1.1+Math.sin(t*.5)*.4});return {x,z}};

const dock:Step={busy:true,
  begin:(s,g)=>{harbour(s,0);guests(s,0);s.place(116.9,381.4,1.45);s.put("ferro",117.1,383.6,1.5,undefined,"arms");s.move("ferry",{t:1});g.put(s.go("taxi"),146,389,half,1.2)},
  film:[
    // Over two shoulders at a very large, very tired ferry. A yellow taxi goes up her ramp with nobody singing in it.
    {from:still(101.4,2.7,380.9,150,4.4,385.6,21),to:still(102.4,2.65,381,150,4.6,385.7,19),for:4,say:["boat-dock-1"],hand:.25,tall:(s,k)=>[110.7,2.7+k*.2,381.8,150,3.6,386.2,58],begin:(s,g)=>{horn(g,{x:184,z:389},.7);g.emit("cue",s.go("taxi"),.9,"meter")},tick:(s,_,t)=>taxi(s,t)},
    {from:still(122.2,2.5,382.2,117,2.3,382.5,31),to:still(121.7,2.45,382.3,117,2.34,382.5,28),tall:(s,k)=>[120.7-k*.2,2.5,386.2-k*.1,117.1,2.2,382.8,54],say:["boat-dock-2","boat-dock-3"],tick:(s,_,t)=>{taxi(s,4.4+t);s.pose("ferro",t>2&&t<4.2?"shrug":"arms")}},
    {from:still(212,1.2,404,190,4,391,48),to:still(207,1.1,408,190,4.4,390,46),say:["boat-dock-4"],tall:(s,k)=>[217-k*4,1.4,408,194.5-k,5.6,390,56],begin:s=>s.pose("ferro","point"),tick:s=>taxi(s,99)},
    // And at three people who paid for this.
    {from:rig([-2.3,1.9,1.1],[0,1.15,-1.2],38),to:rig([-1.9,1.85,.9],[.1,1.15,-1.2],35),say:["boat-dock-5"],begin:s=>guests(s,0),tick:s=>seat(s)},
  ],
  end:(s,g)=>{taxi(s,99);g.emit("cue",s.go("taxi"),1,"meter:off");s.move("ferry",{t:0});s.pose("ferro","arms");g.put(boat(s),...out);s.ride("boat")}};
function taxi(s:Story,t:number){const c=s.go("taxi"),x=mix(146,187.6,smooth(t/7.5));Object.assign(c,{x,z:389,yaw:half,y:x>166?1.31:1.2+.11*clamp((x-160)/6),vx:t<7.5?5:0,ground:true})}

const tour:Step={busy:true,mark:[out[0],out[1],out[2],"boat"],spots:unhook,
  todo:s=>afloat(s,(s.n.gone??0)<1?"Bump into the first buoy":"Find them another buoy"),goal:s=>goal(s,left(s,2)[0]),
  begin:(s,g)=>{harbour(s,0);if(s.n.vale!==0)guests(s,0);if(!s.cold)g.put(boat(s),...out).driver="hero";if(s.sets.cart)s.build("cart");tide(s,0);for(const i of [1,2,3])s.say(`boat-tour-${i}`,i===1?.7:.1)},
  tick:(s,g,dt)=>{
    crew(s,g,dt);const k=tide(s,s.time),{n}=s;if(!n.cart&&near(k,g.hero,80)&&s.quiet){n.cart=1;for(const l of ["boat-cart-1","boat-tour-4","boat-tour-5"])s.say(l,.1)}
    if(pop(s,g)&&n.gone===1){s.hush();n.mute=g.time+6;if(n.kind)s.say("boat-tour-8",.2);else{s.say("boat-tour-6",.3);s.say("boat-tour-7",.1)}}
    return !left(s,2).length&&g.hero.ride==="boat"&&(n.done=(n.done??0)+dt)>.7;
  },end:s=>{s.n.done=0}};

// He was there all along. The boat keeps going while they talk, because boats do.
const reveal:Step={busy:true,begin:s=>{s.song="hush";guests(s,0)},
  film:[
    // A hat, asleep. Then it sits up, and a hand comes up and takes it off, and it was him all along.
    {from:rig([1.68,1.9,-.38],[.14,1.38,-1.24],43),to:rig([1.55,1.8,-.38],[.2,1.36,-1.24],40),for:2,begin:s=>{const c=boat(s);// She comes upright on the cut. Still leaning out of the turn, she would tip the camera at the sky or the floor.
      Object.assign(c,{spin:0,roll:0});seat(s);s.drive(c.x+Math.sin(c.yaw)*80,c.z+Math.cos(c.yaw)*80,2)},hand:.4,tick:seat},
    {from:rig([1.6,1.5,-.05],[.42,1.33,-1.15],38),to:rig([1.45,1.5,-.1],[.45,1.36,-1.15],34),for:5.6,begin:s=>{s.n.vale=1;s.pose("vale","sit","hat");s.say("boat-guest-1",1.6)},hand:.4,tick:seat},
    {from:rig([1.35,1.65,.05],[.2,1.3,-1.25],43),to:rig([1.25,1.63,-.02],[.2,1.32,-1.25],40),say:["boat-guest-2","boat-guest-3"],hand:.4,tick:seat},
    {from:rig([.75,2,2.6],[.2,1.38,-.8],32),to:rig([.7,1.96,2.3],[.2,1.4,-.8],30),say:["boat-guest-9"],hand:.4,tick:seat},
  ],end:s=>guests(s,1)};
const tail=(s:Story)=>near(boat(s),yacht,10);
const guest:Step={busy:true,mark:[262,128,1.2,"boat"],spots:unhook,todo:s=>afloat(s,s.n.sight?"Take him to his yacht":"Show him the lighthouse"),goal:s=>goal(s,s.n.sight?yacht:lighthouse),
  begin:s=>{harbour(s,2);if(s.n.vale!==1)guests(s,1);s.song="hush";for(const i of [4,5,6,7])s.say(`boat-guest-${i}`,i===4?.9:.35)},
  tick:(s,g,dt)=>{
    const {n}=s,c=boat(s);crew(s,g,dt);if(pop(s,g))s.bark("boat-vale-1",6);if(!n.sight&&near(c,lighthouse,26)){n.sight=1;g.emit("coin",c,.2)}
    return !!n.sight&&g.hero.ride==="boat"&&tail(s)&&speed(c)<13&&s.quiet;
  }};
// He steps off the way other people get out of a car.
const stern:Step={busy:true,begin:(s,g)=>{const c=boat(s);g.put(c,322,160.5,half,0);c.driver="hero";guests(s,1)},
  film:[
    // All of the yacht, and something that has come up behind it. He is across before the cut, and has left the holiday in the boat.
    {from:still(306,12,134,351,1.5,176,40),to:still(309,9.5,136,351,2.2,176,38),for:3.4,begin:s=>s.say("boat-guest-8",.5),tall:(s,k)=>[322+k*2,13-k*2,126+k*2,347+k*3,1,178,58],tick:(s,g,t)=>{
      const c=boat(s),k=smooth(t/2.8);Object.assign(c,{x:mix(322,346,k),z:mix(160.5,162.6,k),yaw:half-.1*(1-k),vx:0,vz:0,ground:true});if(t<2.2&&g.tick%8===0)g.emit("splash",{x:c.x-3,y:0,z:c.z},.12);if(t>2.9&&s.n.vale===1){guests(s,2);s.put("vale",347.4,168.2,Math.PI,.7)}seat(s)}},
    {from:still(346.6,1.75,161.8,348.15,2.05,167.4,29),to:still(346.7,1.75,162.2,348.15,2.08,167,26),for:2.8,tall:(s,k)=>[346.5+k*.1,1.7,161+k*.3,347.8,2.02,167.2,37],begin:s=>s.walk("vale",348,166.8,1),tick:s=>{seat(s);Object.assign(s.who("vale"),{y:.7})}},
    {from:rig([.9,2.1,2.9],[-.1,1.45,-.7],36),for:2.2,begin:(s,g)=>horn(g,{x:200,z:389},1),hand:.4,tick:seat},
  ],end:s=>{guests(s,2);s.song=""}};

const clock=100;
const smash=again({busy:true,mark:[330,140,-2.4,"boat"],spots:unhook,todo:s=>afloat(s,"Smash the buoys: "+left(s).length+" to go"),goal:s=>goal(s,left(s).sort((a,b)=>gap(a,boat(s))-gap(b,boat(s)))[0]),
  begin:(s,g)=>{harbour(s,2);if(s.n.vale!==2)guests(s,2);const c=boat(s);if(!s.cold)g.put(c,330,140,-2.4,0).driver="hero";s.song="";s.n.left=clock;s.say("boat-buoys-1",.3);s.say("boat-buoys-2",.1)},
  tick:(s,g,dt)=>{
    const {n}=s;crew(s,g,dt);n.left-=dt;s.heat=clamp(1-n.left/clock)*.7+.2;
    if(pop(s,g)){const l=left(s).length;if(l===4){s.hush();s.say("boat-buoys-3",.3)}else if(n.kind){n.kind=0;s.bark("boat-tour-8",60)}else say(s,"pop",4,4);if(!l){n.left=0;return true}}
    if(n.left<30&&!n.warned){n.warned=1;horn(g,{x:200,z:389});s.say("boat-slow-4",0)}
    return n.left<=0?"fail":undefined;
  }},[["Time","The channel is still there. So is your dignity. One must go."],["Once more","Ferro says you missed one. It waved."],["Again","Too tidy. You are meant to be bad at this."]]);

// How long a lamp on hold keeps her waiting.
const rest=5;
const hold=again({busy:true,mark:[238,262,.1,"boat"],todo:s=>afloat(s,"Get close to the lamps: "+dark(s).length+" to go"),goal:s=>goal(s,dark(s).at(-1)),
  spots:(s,g)=>g.hero.ride==="boat"?dark(s).filter(l=>gap(l,g.hero)<16).map(l=>({...l,y:0,r:16,ride:true,text:"Switch it to hold",go:()=>flip(s,l.i)})):[],
  begin:(s,g)=>{harbour(s,8,turned-8);if(s.n.vale!==2)guests(s,2);s.n.way=turned-8;delete s.n.left;s.n.halt=0;s.song="";s.say("boat-lights-1",.2);s.say("boat-lights-2",.1);s.say("boat-lights-3",.1);s.say("boat-lights-5",.1);horn(g,{x:200,z:389})},
  tick:(s,g,dt)=>{
    const {n}=s,h=g.hero,c=boat(s);crew(s,g,dt);n.halt=Math.max(0,n.halt-dt);
    for(const l of dark(s))if(h.ride==="boat"&&gap(l,c)<8.5)flip(s,l.i);
    // She waits behind the breakwater until he is close enough to be worth hurrying for. Nobody runs over a small boat, either.
    const p=g.sets.get("ferry")!,dx=c.x-p.x,dz=c.z-p.z,bow=dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw),side=dx*Math.cos(p.yaw)-dz*Math.sin(p.yaw),shy=h.ride==="boat"&&bow>0&&bow<30&&Math.abs(side)<7&&speed(c)<9,away=gap(c,p)>150,far=away&&n.way>turned-1;
    n.go=mix(n.go??1,n.halt||shy||far||!dark(s).length?0:1,1-Math.exp(-dt*2.2));n.way+=n.go*dt;n.stare=clamp(Math.atan2(c.x-p.x,c.z-p.z)-p.yaw,-1.6,1.6);sail(s,n.way);load(s);
    if(n.go>.5&&g.tick%14===0){const e=offset(p,p.yaw,(g.tick%28?1:-1)*3.4,17);g.emit("splash",{...e,y:0},.15)}
    // While she waits there is no clock to watch. It starts when she does, and she says so.
    const time=Math.max(0,mouth-n.way)+n.halt;s.heat=clamp(.45+.5*(1-time/32));
    if(away)delete n.left;else{if(n.left===undefined&&s.time>2)horn(g,p,.8);n.left=time}
    // And with her the song from the night they met. It is on its way up from the first bar.
    if(!away&&(s.time>2||s.takes>1)&&!n.band){n.band=1;s.song="take";g.emit("cue",h,1,"music:build")}
    // Right across her bow, in the low sun: the one moment of the scene that everybody on both boats will talk about.
    if(!n.cross&&bow>14&&bow<60&&Math.abs(side)<10&&speed(c)>16){n.cross=1;n.slow=.32;n.ease=g.time+.62;s.hush();horn(g,p);g.emit("cue",h,1,"hit");s.say(bow<34?"boat-captain-4":"boat-bow-1",.1);s.who("guest1").clip="cheer";n.sit=g.time+1.5}
    if(n.ease&&g.time>n.ease){delete n.slow;n.ease=0}
    if(!dark(s).length){n.end=(n.end??0)+dt;return n.end>1.7}
    return n.way>=mouth?"fail":undefined;
  },end:s=>{delete s.n.slow;delete s.n.left}},[["She sailed","Ferro waved. It seemed rude not to."],["Green means go","It meant it."],["Again","She is large and slow. You are neither. Use that."]]);
const dark=(s:Story)=>lamps.map((l,i)=>({...l,i})).filter(l=>!s.game.sets.get(light(l.i))?.on);
function flip(s:Story,i:number){
  const g=s.game,p=g.sets.get(light(i))!,{n}=s,k=dark(s).length;p.on=true;n.halt+=rest;g.emit("cue",{x:p.x,y:3.8,z:p.z},.9,"switch");s.who("guest1").clip="reach";n.sit=g.time+.9;
  // The last one: she blows, and there is nothing else left to hear.
  if(k===1){s.hush();g.emit("cue",g.hero,1,"hush");horn(g,g.sets.get("ferry")!);s.say("boat-lights-4",.5);return}
  if(s.queue.length>2)s.hush();if(k===4)s.say("boat-captain-2",.3);else if(k===2)s.say("boat-captain-3",.4);else{n.slap=(n.slap??0)+1;s.say(`boat-slap-${n.slap}`,0);if(k===5)s.say("boat-captain-1",.3)}
}

// Vale's own seaplane, off the yacht and across the sun.
const flight=[[326,7,380],[303,9.5,411],[285,11.5,436],[262,15,458],[225,24,480],[180,36,500]];
// It is the end of the day. The quay stands still and looks at the water, until the picture is over.
const quay=(g:Game)=>g.actors.filter(a=>/^p\d/.test(a.id)&&near(a,g.hero,45));
const evening=(g:Game)=>{for(const a of quay(g))if(!a.vy&&!["still","down","drive"].includes(a.state)){a.state="still";a.clip=a.hold=undefined;a.goal=undefined;a.vx=a.vz=0}};
const night=(g:Game)=>{for(const a of quay(g))if(a.state==="still")a.state="stroll"};
const plane=(s:Story,t:number,path=flight,v=29)=>{const c=s.go("vplane");c.driver="goon";glide(c,path,t,v);s.move("smoke",{x:c.x,y:c.y,z:c.z,yaw:c.yaw,on:true})};
// Then away over the harbour, from right behind Max and into the sun.
const away=[[86,13,372],[125,17,385],[168,24,398],[222,38,414],[300,62,436],[400,96,460]];
// Where the bow stops: a metre short of the small boat, with the last lamp beside it.
const berth={x:242,z:436.2};
// It has a mark, so that a visit that ends here comes back to the film and not to five lamps he has already done.
const finish:Step={busy:true,mark:[264,435.2,-half,"boat"],begin:(s,g)=>{
    harbour(s,8,turned-8);if(s.n.vale!==2)guests(s,2);const c=boat(s);for(let i=0;i<5;i++)s.build(light(i)).on=true;s.move("ferry",{x:219,z:berth.z,yaw:half});s.n.stare=-.4;load(s);if(s.town.game.hero.ride!=="boat")s.ride("boat");g.put(c,264,435.2,-half,0);c.driver="hero";s.game.hero.vx=s.game.hero.vz=0;seat(s);s.car("vplane","plane",330,250,Math.PI,"#c41f2c",1);s.build("smoke");s.song="";s.heat=.2},
  film:[
    // On the water, beside three people in a very small boat. She does not stop, and does not stop, and stops.
    {from:still(268.6,1.1,430.6,258.5,2.6,436,56),to:still(267.4,.85,430.6,259.2,3.7,436,62),for:5.2,hour:17.2,hand:.7,tall:(s,k)=>[271-k*.6,1.2-k*.2,429.7,260,2.6+k*1.2,436.4,62],begin:(s,g)=>{g.emit("cue",g.hero,1,"hush");horn(g,{x:236,z:437})},
      tick:(s,g,t)=>{
        const k=1-(1-clamp(t/4.2))**2.2,x=mix(219,berth.x,k),c=boat(s),w=smooth((t-1.6)/1.6),swell=w*Math.exp(-Math.max(0,t-3.4)*.5);s.move("ferry",{x,z:berth.z,yaw:half});load(s);
        // Her wash gets there first, and lifts them.
        Object.assign(c,{x:264+.4*w,z:435.2-.2*w,yaw:-half+.1*w,y:swell*(.34+.3*Math.sin(t*2.6)),pitch:-swell*.2*Math.cos(t*2.6),roll:swell*.16*Math.sin(t*2.1),vx:0,vz:0});seat(s);
        if(t<4&&g.tick%5===0)g.emit("splash",{x:x+17.3,y:0,z:berth.z+(g.tick%2?3.4:-3.4)},.32);if(t>1.6&&g.tick%16===0)g.emit("splash",{x:c.x-2,y:0,z:c.z+1.4},.16);
        if(!s.n.drop&&t>3.5){s.n.drop=1;horn(g,{x:x+10,z:berth.z});g.emit("splash",{x:x+16.5,y:0,z:431},1);g.emit("cue",{x:x+16,y:4,z:436},1,"splash")}}},
    {from:still(234.05,7.3,439.3,233.72,6.86,436.2,38),to:still(234,7.3,438.9,233.7,6.86,436.2,34),tall:(s,k)=>[234.05,7.3,439.5-k*.3,233.66,6.9,436.2,42],say:["boat-hold-1"],begin:s=>{s.pose("captain","argue","megaphone");s.n.stare=-.75;load(s)},hand:.4,tick:seat},
    // His plane, and what comes out of the back of it.
    {from:still(252,1.2,421.8,266,5,427,56),to:still(252.6,1.1,422.4,266,5.6,428.4,58),for:4,say:["boat-hold-2"],begin:(s,g)=>g.emit("cue",g.hero,1,"back"),tall:()=>[246.6,1.3,419,264.6,6,434,60],tick:(s,_,t)=>{seat(s);plane(s,.35+t*.7)}},
    {from:still(112.7,2.75,381.1,118,2.3,381.1,33),to:still(113.3,2.7,381.1,118,2.36,381.1,27),tall:(s,k)=>[115+k*.2,2.5,381.05,118,2.26,381.1,46],say:["boat-bill-1"],hour:17.6,begin:(s,g)=>{ashore(s,g);s.move("smoke",{on:false});s.pose("invoice",undefined,"bill")},tick:(_,g)=>evening(g)},
    {from:still(121.1,2.5,381.5,117,2.3,380.5,36),to:still(120.8,2.48,381.45,117,2.32,380.5,34),tall:(s,k)=>[120.4-k*.2,2.5,384.2-k*.1,117.1,2.2,381.2,54],say:["boat-hold-3","boat-hold-4"],begin:s=>s.put("invoice",116.4,378.8,1.3),tick:(_,g)=>evening(g)},
    {from:still(112.4,2,379.6,150,11,392,46),to:still(112.2,1.9,379.5,152,16,395,42),say:["boat-hold-5","boat-hold-6"],tall:(s,k)=>[109.6,2.3,380.8,150,12+k*5,383,70],tick:(s,g,t)=>{evening(g);plane(s,t+1.1,away,22)},fade:"out"},
  ],
  end:(s,g)=>{ashore(s,g);night(g);for(const c of g.cars)if(c.id==="vplane")c.driver="";s.move("ferry",{...berth,yaw:half});load(s);s.town.games.reset();s.pose("ferro");s.pose("invoice");s.strike("cart");s.strike("smoke")}};
// Everybody back on the quay, and the launch where he can find it.
function ashore(s:Story,g:Game){
  s.n.vale=3;if(g.hero.ride)s.place(116.9,380.2,1.45);const c=boat(s);g.put(c,121,428,0,0);c.keep=true;c.loan=false;s.put("ferro",117.1,382,1.5,undefined,"arms");s.put("invoice",117.95,381.1,-half);
  s.game.actors=s.game.actors.filter(a=>a.id!=="guest1");s.extras.delete("guest1");
}
export const mission:Mission={id:"boat",title:"Slow Boat",hour:16.5,pay:0,opens:"boat trips with Cap Ferro",call:"Find Cap Ferro at the marina",at:[116,378,0],dress,steps:[dock,tour,reveal,guest,stern,smash,hold,finish]};
