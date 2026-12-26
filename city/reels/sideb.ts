import type { Clip,Hold,Look,Shot } from "../film.ts";
import type { Actor,Game } from "../game.ts";
import { up,type Mood,type Room } from "../rooms.ts";
import { speed } from "../ride.ts";
import { angle,clamp,mix,wrap,type Point } from "../spatial.ts";
import type { Mission,Step,Story } from "../story.ts";
import type { Spot } from "../town.ts";
import { empty,shoo } from "./bolt.ts";
import { gap,near,talk } from "./kit.ts";
import { clear } from "./watch.ts";

// Scene 5. Khan says it out loud, Mrs. Gupta keeps the envelope, and a shop full of people hears the name of his album.
const west=-Math.PI/2,east=Math.PI/2,ring={x:84,z:-182,y:1.7},kerb=[62,-189,west] as const,shop:Point={x:-105.6,z:-119.1};
const inRing=(p:Point&{y:number})=>Math.max(Math.abs(p.x-ring.x),Math.abs(p.z-ring.z))<4.3&&p.y>1.55;
// Three ways of saying cut, in turn.
const cuts:Record<string,[string,string][]>={
  round:[["Sit down, dear","She has brought orange quarters. They are for herself."],["Round one, again","The pads won on points."]],
  ropes:[["Back in","You left by the ropes. She has seen husbands do it faster."]],
  shift:[["The queue has left","It went to the shop next door. That is a dentist."],["Lunch is over","The owner is back, and he has met you now."],["Again, softly","Listen to the person first. Then the record."]],
  list:[["That was a page","Pip took the album, said sorry to it, and left."],["Too long a look","Read while Pip talks. Pip forgives most things out loud."],["Once more, quietly","Paper is the loudest thing in a record shop."]],
};
const lose=(s:Story,k:string)=>{s.now!.lost=cuts[k][(s.takes-1)%cuts[k].length];return "fail" as const};
// One of a few, in turn, and only when nobody is talking.
const one=(s:Story,base:string,every:number,of=4)=>{
  const t=s.game.time,k="one-"+base,i=s.n[k]??0;if(!s.quiet||t-(s.told[base]??-99)<every)return false;s.told[base]=t;s.n[k]=i+1;s.say(`sideb-${base}-${i%of+1}`,0);return true;
};
// A conversation that leaves its own silences. Answers true once the last word is out.
const chat=(s:Story,base:string,rests:number[])=>{
  const n=s.n,k="said-"+base,i=n[k]??0,t=s.game.time;if(!s.quiet)return false;if(i===rests.length)return true;
  if(!n.wait)n.wait=t+rests[i];if(t<n.wait)return false;n.wait=0;n[k]=i+1;s.say(`sideb-${base}-${i+1}`,0);return false;
};

// ---- The morning after. He left Khan and the coupe at the same curb, and only one of them is still there.
// It is seven in the morning at the ring, and the day gets on with it from there.
const early=7.6,late=16.4,sun=(hour:number)=>{mission.hour=hour};
const side:[number,number,number]=[-84,452,Math.PI],bench:Point={x:72,z:-190};
const left=(s:Story)=>{if(!s.game.vehicle("b-coupe"))coupe(s,...side)};
const phone=(s:Story,id:string,after=.7)=>{s.game.emit("cue",s.game.hero,.8,"phone");s.say(id,after)};
// Nobody else is up. Whoever strolls or drives past would be standing right behind his face.
const asleep=(_s:Story,g:Game)=>{shoo(g);empty(g)};
const morning:Shot[]=[
  {for:5.4,say:[],fade:"in",from:()=>[-81.2,1.75,444.6,-83,2.35,455,36],to:()=>[-81,1.85,445.6,-82.8,2.45,455,32],tall:(_s,k)=>[-81.5,1.9,443+k*1.2,-82.7,2.55,455,50-k*4],tick:asleep,
    begin:s=>{coupe(s,...side);s.place(-81.9,470,Math.PI);s.act();s.stroll(-81.7,455);phone(s,"sideb-way-1",1.1)}},
  {say:["sideb-way-2"],from:()=>[-80.5,2.75,452.5,-81.85,2.72,454.6,36],to:()=>[-80.6,2.73,452.75,-81.8,2.74,454.6,31],tall:(_s,k)=>[-80.4-k*.1,2.8,452.2,-81.8,2.6,454.6,48-k*4],tick:asleep,begin:s=>{s.place(-81.7,454.6,2.7);s.act("phone")}},
];
const way:Step={
  mark:[-81.7,454.6,-2.6],todo:s=>s.game.hero.ride==="b-coupe"?"Meet Khan by the boxing ring":near(s.game.hero,s.go("b-coupe"),60)?"Get in the coupe":"Get to the boxing ring",
  // The car is on the way to everything, for as long as it is close.
  goal:s=>{const h=s.game.hero,c=s.go("b-coupe");return !h.ride&&near(h,c,60)&&gap(h,bench)>60?c:bench},
  begin:s=>{left(s);s.song="rain"},
  tick:(s,g)=>{
    const h=g.hero,n=s.n,d=gap(h,bench);n.all??=Math.max(200,d);
    if(!n.call&&(h.ride||s.time>9)){n.call=1;phone(s,"sideb-way-3",1.2);s.say("sideb-way-4",.5)}
    if(n.call===1&&d<n.all*.6&&s.quiet){n.call=2;phone(s,"sideb-way-5")}
    if(n.call===2&&d<n.all*.24&&s.quiet){n.call=3;phone(s,"sideb-way-6")}
    return near(h,bench,h.ride?13:4)&&h.ground&&Math.hypot(h.vx,h.vz)<(h.ride?3:9);
  },
};
// ---- Ringside
const seated=(s:Story,hold:Hold|undefined="cup")=>{s.put("khan",79.02,-179.7,west,1.2,"sit");s.pose("khan","sit",hold)};
const sorry:Shot[]=[
  // The two of them and the gap between them, held for as long as the excuse takes.
  {for:7,say:[],from:()=>[75.5,2.25,-176.1,77.4,1.95,-181,44],to:()=>[75.7,2.2,-176.6,77.5,1.98,-181,42],tall:(_s,k)=>[73.75+k*.1,2.8,-183.35+k*.05,77.6,2.2,-180.75,46-k*3],
    begin:(s,g)=>{seated(s);s.put("gupta",84.6,-184.2,2.4,ring.y);s.place(75.6,-182.6,.9);s.act();g.hero.yaw=angle(g.hero,s.who("khan"));s.say("sideb-sorry-1",1.2)}},
  {say:[],for:2.7,from:()=>[77.3,2.72,-180.5,75.6,2.66,-182.6,38],to:()=>[77.2,2.72,-180.6,75.6,2.68,-182.6,33],tall:(_s,k)=>[77.3-k*.1,2.72,-180.5-k*.1,75.6,2.6,-182.6,46-k*4],begin:s=>s.say("sideb-sorry-2",.45)},
  // He has nothing left to hide behind, and somebody at his back has heard every word.
  {say:[],for:5,from:()=>[76.6,2.02,-180.75,79.1,2.36,-179.75,40],to:()=>[76.85,2,-180.65,79.1,2.38,-179.75,34],tall:(_s,k)=>[76.3+k*.2,2.02,-180.85+k*.05,79.1,2.3,-179.7,54-k*4],
    begin:s=>{s.pose("khan","slump","cup");s.put("gupta",84.6,-179.6,west,ring.y);s.walk("gupta",81.3,-179.6,1.5);s.say("sideb-sorry-3",.7)},
    // He says it to his shoes, and the end of it to Max.
    tick:(s,_g,t)=>{if(t>2.5&&s.who("khan").clip==="slump")s.pose("khan","sit","cup")}},
  {say:["sideb-sorry-4"],from:()=>[77.3,2.05,-181.6,80.3,2.98,-181.95,29],to:()=>[77.5,2.1,-181.6,80.3,2.98,-181.95,26],tall:(_s,k)=>[77.3+k*.2,2.15,-181.6,80.3,2.86,-181.97,36-k*3],
    begin:s=>{s.put("gupta",80.35,-182,west,ring.y,"arms");s.song=""}},
];

// ---- The round
// Over his shoulder and well to the side of it, so that the pad he is after is never behind his own head. `turn` is where he is facing, only slower.
const over=(s:Story,aspect:number):Look=>{const h=s.game.hero,f=s.who("gupta"),slim=aspect<1,a=s.n.turn??angle(h,f),x=Math.sin(a),z=Math.cos(a),d=slim?3:2.3,m=slim?.52:.62,o=slim?1.25:1.5;return [h.x-x*d-z*o,3.45,h.z-z*d+x*o,mix(h.x,f.x,m)-z*(slim?.1:.35),2.78,mix(h.z,f.z,m)+x*(slim?.1:.35),slim?56:44]};
const turns=(s:Story,dt:number)=>{const to=angle(s.game.hero,s.who("gupta"));s.n.turn??=to;s.n.turn+=wrap(to-s.n.turn)*(1-Math.exp(-dt*4.5));
  // The beach has nothing to say while she is talking.
  const g=s.game;g.crowd.gossip=g.time+4;for(const a of g.actors)if(near(a,ring,40))a.hush=Math.max(a.hush,g.time+2)};
const reach=2.8,enough=8;
// She shows him a pad and the same key does the rest: from here he hits it, and from further off he steps in first. Nothing is up, so nothing is offered.
const pads=(s:Story,g:Game):Spot[]=>{
  const b=s.town.games,h=g.hero,n=s.n;if(b.now!=="box")return n.on?[]:[{...ring,r:9,text:"Hit the pad when it comes up",go(){}}];
  if(!b.open||b.time<b.pad.puff)return [];const far=gap(s.who("gupta"),h)>reach;
  return [{...ring,r:9,text:(far?"Step in: ":"Hit the ")+(b.pad.side>0?"left pad":"right pad"),go:()=>{if(far)n.lunge=g.time+.5;else if(h.swing<=.12)g.punch()}}];
};
const round:Step={
  mark:[83,-182,east,undefined,1.7],uses:["box"],spots:pads,tall:true,
  todo:s=>{const b=s.town.games,k=s.n.hits??0;return b.now==="box"&&b.time<b.pad.puff?"Catch your breath":k<enough?"Hit the pads: "+k+" of "+enough:"Keep going: "+k+" hits"},
  // Both of them side by side for the bell, then round behind his shoulder, over the top rope, and it stays there.
  view:(s,aspect=1.6)=>{
    const t=aspect<1?1:clamp((s.game.time-s.n.at)/2.2),side:Look=[ring.x-.4,3.3,ring.z+4.3,ring.x+.3,2.7,ring.z,42];return over(s,aspect).map((v,i)=>mix(side[i] as number,v as number,t*t*(3-2*t))) as Look;
  },
  begin:(s,g)=>{
    const b=s.town.games;s.place(83,-182,east,undefined,ring.y);s.put("gupta",85.6,-182.3,west,ring.y,"carry");s.put("khan",79.6,-176.5,2.2,1.2);s.pose("khan",undefined,"cup");s.n.at=g.time;s.n.turn=east;
    // The bell goes, and the clock with it, once both of them are in the picture.
    b.time=2.2;b.now="";s.say("sideb-bell-1",.2);
  },
  tick:(s,g,dt)=>{
    const b=s.town.games,n=s.n,h=g.hero,f=s.who("gupta");turns(s,dt);if(b.now==="box"){
      n.on=1;n.left=30-b.time;if(b.score>(n.hits??0)){n.hits=b.score;n.idle=g.time;
        // Every so many earns a little more of the story.
        const more={8:"sideb-car-1",14:"sideb-car-2",20:"sideb-car-3"}[n.hits];if(more){s.hush();s.say(more,.1)}else if(n.joke&&n.hits%3===1)one(s,"hit",3)}
      // His own face comes up on the left one, and he is the first to notice.
      if(!n.joke&&b.open&&b.pad.side<0){n.joke=1;s.hush();s.say("sideb-round-1",0);s.say("sideb-round-2",.2)}
      if(n.lunge){const to=angle(h,f);if(g.time>n.lunge||!b.open)n.lunge=0;else if(gap(h,f)<2.2){n.lunge=0;if(h.swing<=.12)g.punch()}else Object.assign(h,{yaw:to,vx:Math.sin(to)*10,vz:Math.cos(to)*10})}
      for(const e of g.events)if(e.kind==="swing"&&e.x===h.x){n.idle=g.time;if(b.time>6&&n.joke)one(s,"miss",6)}
      if(n.joke&&g.time-(n.idle??g.time)>4)one(s,"rest",7);n.idle??=g.time+3;return;
    }
    if(n.on&&!n.rung){n.rung=1;g.emit("cue",{...ring},1,"bell")}
    if(!inRing(h))return lose(s,"ropes");if(!n.on)return g.time-n.at>5?lose(s,"round"):undefined;
    return b.last.id==="box"&&b.last.at>=n.at&&b.last.score>=enough?true:lose(s,"round");
  },
  end:s=>{delete s.n.left},
};
// The last punch of the round again, slowly, and then what it bought. The envelope is always the one she kept: torn along the top, and in both her hands.
const kept=(s:Story)=>{const a=s.who("gupta"),x=Math.sin(a.yaw),z=Math.cos(a.yaw);s.build("clue");s.move("clue",{x:a.x+x*.36,y:ring.y+1.02,z:a.z+z*.36,yaw:a.yaw})};
const letter:Shot[]=[
  {for:.42,from:()=>[83.16,2.54,-182.82,84.28,2.76,-181.95,37],to:()=>[83.24,2.55,-182.7,84.3,2.74,-181.95,34],tall:(_s,k)=>[83.02+k*.06,2.5,-182.95+k*.06,84.2,2.76,-181.78,54-k*3],
    begin:(s,g)=>{s.n.slow=.22;s.place(83.14,-182,east,undefined,ring.y);s.put("gupta",84.5,-182,west,ring.y,"carry");g.hero.swing=.32;s.song="";s.build("pads");s.move("pads",{x:84.5,y:ring.y-.32,z:-181.95,yaw:west,t:1})},
    tick:(s,g,t)=>{if(t>.12&&!s.n.smack){s.n.smack=1;g.emit("punch",{x:84.4,y:2.8,z:-181.2},1,"pads");s.who("gupta").vx=1.6}const a=s.who("gupta");s.move("pads",{x:a.x+(t>.12?.07:0),t:t>.12?.78:1})}},
  // Face to face in the way in, where there is no rope between them.
  {say:["sideb-letter-1"],from:()=>[76.75,2.9,-184.05,79.5,2.86,-181.8,38],to:()=>[76.95,2.92,-183.9,79.55,2.88,-181.8,35],tall:(_s,k)=>[77.35+k*.1,2.95,-180.75,80,2.72,-181.88,46-k*4],
    begin:s=>{delete s.n.slow;s.strike("pads");s.put("gupta",80.1,-181.9,west,ring.y,"reach");s.pose("gupta","reach","bill");s.put("khan",78.45,-181.75,east,1.45);s.place(74.4,-176.6,2.2);s.act("arms")}},
  {say:["sideb-letter-2","sideb-letter-3"],from:()=>[80.35,2.95,-180.95,78.4,2.9,-181.8,37],to:()=>[80.2,2.95,-181.02,78.4,2.92,-181.8,32],tall:(_s,k)=>[80.4-k*.15,2.95,-180.93-k*.07,78.44,2.8,-181.93,50-k*4],
    begin:s=>{s.pose("gupta");s.pose("khan","read","bill")}},
  // She has it out before she says so, and nobody in the picture is looking at anything else.
  {for:3.3,say:[],from:()=>[78.28,2.95,-183.3,80.17,2.88,-181.93,34],to:()=>[78.55,2.95,-183.1,80.17,2.9,-181.93,30],tall:(_s,k)=>[78.28+k*.22,2.95,-183.3+k*.16,80.17,2.84,-181.93,44-k*4],begin:s=>{s.put("gupta",80.2,-181.9,-2.2,ring.y);s.pose("gupta","carry");kept(s);s.say("sideb-letter-4",.3)}},
  // Everybody forgets the envelope.
  {for:2.4,say:[],from:()=>[79.18,3.12,-182.64,79.91,2.74,-182.11,34],to:()=>[79.26,3.08,-182.58,79.91,2.74,-182.11,27],tall:(_s,k)=>[79.1+k*.06,3.15,-182.7+k*.05,79.91,2.76,-182.11,46-k*6]},
  {say:["sideb-letter-5"],hour:early,from:()=>[59.4,2.6,-185.3,64.4,2.47,-186.85,35],to:()=>[59.7,2.6,-185.35,64.4,2.52,-186.8,32],tall:(_s,k)=>[59.3+k*.3,2.6,-185.6,64.6,2.3,-186.75,42-k*4],
    // Khan has gone to the driver's door. It is an old habit.
    begin:s=>{s.strike("clue");coupe(s,...kerb);s.put("khan",66.4,-186.9,west);s.walk("khan",62.4,-187.2,2);s.place(70.5,-186.4,west);s.stroll(64.9,-186.6)}},
];

// ---- The road
const coupe=(s:Story,x:number,z:number,yaw:number)=>s.car("b-coupe","coupe",x,z,yaw,"#b3121d",1.2);
const beside=(c:Point&{yaw:number},ahead:number,side:number)=>[c.x+Math.sin(c.yaw)*ahead+Math.cos(c.yaw)*side,c.z+Math.cos(c.yaw)*ahead-Math.sin(c.yaw)*side];
// Where the camera may stand while they talk in the parked car: in front of it, over a corner of the bonnet, or beside a window. The first one that can see them is used.
const views=[[4.3,-1.5],[2.7,-2.9],[2.7,2.9],[.8,-3.5],[.8,3.5]];
const ride:Step={
  mark:[...kerb,"b-coupe"],tall:true,todo:s=>s.game.hero.ride!=="b-coupe"?"Get back in the car":s.n.there?"Hear him out":"Drive to Mango Records",
  // They have arrived, and nobody gets out.
  view:(s,aspect=1.6)=>{const c=s.go("b-coupe"),{n}=s;if(!n.parked||!n.shot)return;const slim=aspect<1,[a,b]=views[n.shot-1],[x,z]=beside(c,a*(slim?1.07:.95),b),[u,v]=beside(c,0,-.08);return [x,c.y+(slim?1.75:1.5),z,u,c.y+(slim?.8:1),v,slim?44:34]},
  goal:s=>s.game.hero.ride==="b-coupe"?{x:shop.x,z:-125.4}:s.go("b-coupe"),
  begin:s=>{sun(early);if(!s.game.vehicle("b-coupe"))coupe(s,...kerb);s.ride("b-coupe");s.go("b-coupe").mate="khan"},
  tick:(s,g)=>{
    const c=s.go("b-coupe"),h=g.hero,n=s.n,done=chat(s,"ride",[.4,.3,.6,.3,.7,3.6,.7,.5]),quiet=(n["said-ride"]??0)!==5;
    if(h.ride!==c.id){if((c.sunk||gap(c,h)>90)&&h.ground){g.tow(c);g.emit("rescue",c)}n.there=0;return false}
    const d=gap(c,shop);n.best=Math.min(n.best??d,d);
    if(quiet)for(const e of g.events)if(e.kind==="crash"&&e.force>.28&&near(e,c,3.2))one(s,"crash",10);
    n.still=speed(c)<1.5&&d>30?(n.still??0)+1/60:0;if(quiet&&n.still>5&&one(s,"wait",12))n.still=0;
    if(quiet&&d>n.best+70&&one(s,"wrong",14))n.best=d;
    n.there=d<17&&speed(c)<4?1:0;const was=n.parked??0;n.parked=n.there&&speed(c)<.4?was+1/60:0;
    // With a wall or a bus in the way of all of them, the usual one stays.
    if(n.parked&&!was)n.shot=1+views.findIndex(([a,b])=>{const [x,z]=beside(c,a*1.2,b*1.2);return clear(g.world,c,{x,z})&&!g.cars.some(o=>o!==c&&near(o,{x,z},o.model==="bus"?8:4.5))});return !!n.there&&done;
  },
  end:s=>{const c=s.go("b-coupe");c.mate="";c.left=s.game.time},
};

// ---- Mango Records. x and z are metres from the mat inside the door, z running in.
// `bars` is about two bars of each in seconds, which is how long it is listened to before anybody has an opinion. The slow one counts slowly.
const bins=[{x:-3.4,name:"slow",level:.05,song:"rain",bars:3.7},{x:-4.6,name:"steady",level:.45,song:"clouds",bars:4.4},{x:-5.8,name:"loud",level:.95,song:"strip",bars:3.6}];
// Who comes in, in what clothes, and which of the three they need. None of them is somebody who carries a thing about, because a record is what they leave with.
const people:[kind:string,need:number][]=[["dancer",0],["retiree",2],["surfer",1],["tourist",2],["yogi",0],["gym",1]];
// Whoever is being served stands at the open end of the counter, where the bins cannot hide them.
const line=[[-2.15,7.8],[-1.15,7.2],[-.2,6.75],[.7,6.4]],floor=[[1.6,6.3],[2.9,6.1],[-3.6,6.3],[-5.1,6.5],[4.1,5.9],[2.2,5.2]],inward=[[0,1.1],[-.1,5.6]],outward=[[-2.7,5.5],[-2.7,1.5],[0,.4]];
const known:Record<string,[string,string]>={khan:["Khan","khan"],invoice:["Invoice","invoice"],pip:["Pip","skater"],skeet:["Skeet","skeet"]};
type Guest={id:string;need:number;path:number[][];state:"in"|"line"|"asked"|"stay"|"out";at:number;left:number;yaw:number;to?:number;slow?:number;last?:Point};
const clamped=(n:number)=>clamp(n,0,3);
// Everybody in the shop, for one take. The room itself forgets them whenever he steps outside.
class Shop {
  s:Story;room?:Room;list:Guest[]=[];sold=0;gone=0;next=0;due=0;hear=0;on=0;late=0;disc=-1;put=0;post=false;mum=false;joke=false;phase:"shift"|"bill"|"sign"="shift";
  constructor(s:Story){this.s=s}
  get g(){return this.s.game}
  at([x,z]:number[]):Point&{y:number}{return {...this.room!.at(x,z),y:up}}
  body(id:string){return this.g.actors.find(a=>a.id===id)}
  // Somebody new on the floor. `turn` is 0 for looking in from the door.
  cast(id:string,name:string,kind:string,x:number,z:number,turn=0,clip?:Clip,hold?:Hold):Actor{
    const g=this.g,p=this.at([x,z]);let a=this.body(id);if(!a){a=g.person(id,name,kind,p.x,p.z,0,0,up);g.actors.push(a)}
    return Object.assign(a,p,{yaw:this.room!.yaw+turn,vx:0,vz:0,fixed:true,floor:undefined,walk:0,cash:0,hush:1e9,state:"still",goal:undefined,clip,hold});
  }
  // The day goes by at the door as the records go out, and the room takes the colour of whatever is on.
  light(day=.72*clamp((this.sold+this.gone)/5),tone:Mood["tone"]=(["house","slow","steady","loud"] as const)[this.disc+1]){if(this.room)this.room.mood={day,tone,cut:this.s.cuts}}
  // In through the door, or straight behind the counter for another take.
  open(){
    const t=this.s.town,r=t.room;if(!r||t.inside!=="mango")return false;if(r===this.room)return true;this.room=r;const g=this.g;
    // The owner is at lunch.
    g.actors=g.actors.filter(a=>!a.id.startsWith("clerk"));this.cast("khan","Khan","khan",-1.7,2.3,Math.PI*.8,undefined,"sleeve");this.s.build("stock");this.s.move("stock",{...r.at(0,0),y:up,yaw:r.yaw});
    // Two who are only looking round, and have nothing to say about it.
    [[5.2,4.9],[-5.7,4.7]].forEach((p,i)=>{const a=this.body("guest"+i);if(a)Object.assign(a,this.at(p),{state:"still",fixed:true,hush:1e9,yaw:this.room!.yaw+(i?1:-1)*1.2})});
    for(const v of this.list){const p=v.state==="stay"?v.path.at(-1)??floor[+v.id.slice(-1)-1]:line[0];if(v.state!=="out"){this.cast(v.id,...this.who(v),p[0],p[1],v.yaw,undefined,this.bought(v));v.path=[p]}}
    if(this.disc>=0)t.disc=bins[this.disc].level;this.light();return true;
  }
  // What somebody who has been served takes away.
  bought(v:Guest):Hold|undefined{return v.state!=="stay"?undefined:v.id==="invoice"||v.id==="khan"?"sleeve":v.id.startsWith("c")?"record":undefined}
  // The name on the caption, and the clothes.
  who({id}:Guest){return known[id]??["Customer",people[+id.slice(-1)-1][0]]}
  come(id:string,need=-1,state:Guest["state"]="in"){const v:Guest={id,need,path:[...inward],state,at:this.g.time,left:46,yaw:0};this.list.push(v);this.cast(id,...this.who(v),0,.5);this.g.emit("door",this.g.hero,.3,"in");return v}
  get waiting(){return this.list.filter(v=>v.state==="in"||v.state==="line"||v.state==="asked")}
  get behind(){const r=this.room,h=this.g.hero,p=r&&this.local(h);return !!p&&p.x<-2.1&&p.z>8.75}
  local(p:Point){const r=this.room!,dx=p.x-r.door.x,dz=p.z-r.door.z,s=Math.sin(r.yaw),c=Math.cos(r.yaw);return {x:-(dx*c-dz*s),z:dx*s+dz*c}}
  // Feet first, then faces.
  legs(){
    const {g}=this,h=g.hero;let place=0;
    // The camera only goes round behind him once he has stopped, so left stays left under his thumb.
    if(!this.behind)this.post=false;else if(g.pace<.4)this.post=true;
    for(const v of [...this.list]){
      const a=this.body(v.id);if(!a)continue;if(v.state==="in"||v.state==="line"||v.state==="asked"){const to=line[clamped(place++)];if(v.path.length<2)v.path=[to]}
      const p=v.path[0]&&this.at(v.path[0]),d=p?gap(p,a):0;
      if(p&&d>(v.path.length>1?.6:.22)){const k=1+1.25/d;a.goal={x:a.x+(p.x-a.x)*k,z:a.z+(p.z-a.z)*k};a.state="follow";a.pace=v.state==="out"?2.8:3.2;a.clip=undefined;v.yaw=a.yaw;
        // Up against somebody who is not going to move: a step back, and round him by the middle of the floor.
        v.slow=v.last&&gap(v.last,a)<.008?(v.slow??0)+1:0;v.last={x:a.x,z:a.z};if(v.slow>45){const q=this.local(a),z=Math.max(1,q.z-1);v.slow=0;v.path.unshift([q.x,z],[0,z],[0,q.z+1.2])}continue}
      if(v.path.length>1){v.path.shift();continue}
      a.goal=undefined;a.state="still";if(v.state==="out"){g.actors=g.actors.filter(o=>o!==a);this.list=this.list.filter(o=>o!==v);continue}
      if(v.state==="in"){v.state="line";v.at=g.time}
      const want=v.to??(v.state==="stay"?this.room!.yaw+Math.sin(g.time*(.5+this.disc*.4)+v.need*2)*.9+Math.PI*.9:angle(a,h));v.yaw+=wrap(want-v.yaw)*.12;a.yaw=v.yaw;
    }
  }
  // What the record does to a room.
  moods(){
    if(this.phase==="sign")return;const {g,disc}=this,suits=(v:Guest)=>v.need===disc;
    for(const v of this.list){const a=this.body(v.id);if(!a||a.goal||v.id==="invoice"||v.id==="pip")continue;
      const dance=v.state==="stay"||v.state==="line"&&suits(v)&&disc>=0;a.clip=dance?([undefined,"listen","clap","cheer"] as const)[disc+1]:v.left<18?"arms":undefined;if(dance&&disc===2&&!a.vy&&(g.tick+v.need*9+(+v.id.slice(-1))*13)%34===0)a.vy=3}
    for(const id of ["guest0","guest1"]){const a=this.body(id);if(a&&disc===2&&!a.vy&&(g.tick+(id==="guest1"?17:0))%30===0)a.vy=2.8}
  }
  // The needle comes off, and what was on stops there and then. A moment later it goes down on the next one, past the introduction.
  play(n:number){const {s,g}=this;this.disc=n;this.put=g.time;this.on=0;this.late=g.time+10;s.town.disc=bins[n].level;s.song="";g.emit("cue",g.hero,1,"hush");s.act("reach");g.emit("door",g.hero,.35,"disc");const v=this.waiting[0];if(v?.state==="asked")this.hear=Math.max(g.time+1.6,g.time+s.due()+.3)}
  leave(v:Guest,to:"stay"|"out"){v.state=to;v.path=to==="out"?[...outward]:[[-2.7,6.2],floor[(+v.id.slice(-1)||6)-1]];v.to=undefined}
  tick(dt:number){
    const {s,g}=this,t=g.time;if(this.put&&t>this.put+.7){this.put=0;s.act();s.song=bins[this.disc].song;for(const w of ["switch","music:verse"])g.emit("cue",g.hero,.5,w)}if(s.song&&s.playing===s.song)this.on||=t;
    this.legs();this.moods();const all=this.waiting,v=all[0];if(this.phase!=="shift")return;this.light();
    if(this.sold+this.gone+all.length<6&&all.length<3&&t>this.due){this.come("customer"+(this.next+1),people[this.next][1]);this.next++;this.due=t+9}
    if(v?.state==="line"&&s.quiet&&!this.mum){v.state="asked";s.say(`sideb-want-${v.id.slice(-1)}`,.1);this.hear=v.need===this.disc?t+s.due()+.5:0}
    // Nobody has an opinion about a record that is still on its way to the loudspeakers. With the music off there is nothing to wait for.
    if(v?.state==="asked"&&this.hear&&t>=this.hear&&s.quiet&&(s.playing===undefined||t>this.late||!!this.on&&t>this.on+bins[this.disc].bars)){
      this.hear=0;const k=v.id.slice(-1);if(v.need===this.disc){s.say(`sideb-yes-${k}`,0);this.sold++;g.cash+=5;g.emit("coin",g.hero,.5,"sale");const a=this.body(v.id);if(a)a.hold="record";this.leave(v,"stay")}
      else{s.say(`sideb-no-${k}`,0);v.left-=9;g.emit("shut",g.hero,.5)}
    }
    // Whoever is being served waits with better grace once he has been heard, and nobody walks out on a record he is listening to.
    for(const o of all)if(o.state!=="in"&&!this.hear){o.left-=dt*(o===v?.8:1);if(o.left<=0){this.leave(o,"out");this.gone++;g.emit("shut",g.hero)}}
    const late=all.slice(1).find(o=>o.left<30);if(late&&v?.state==="asked"&&!this.hear)one(s,"queue",13);
  }
}
const shops=new WeakMap<Story,Shop>(),here=(s:Story)=>{let k=shops.get(s);if(!k)shops.set(s,k=new Shop(s));return k};
// Beside the coupe, and in through the door by itself on a second take. That one starts out on the street, or the coupe would be parked in the shop.
const arrive=(s:Story)=>{if(s.cold&&s.town.room)s.town.exit();if(!s.game.vehicle("b-coupe"))coupe(s,-114.5,-126.2,west)},enter=(s:Story)=>{const t=s.town,d=t.site("mango"),n=s.n;if(d&&!t.room&&n.cold){n.cold=0;t.enter(d)}
  // Out again, and a step clear of the awning, or the edge of it lies right across the picture.
  if(n.in&&!t.room)s.game.hero.z-=1.3;n.in=+!!t.room};
// He is sent in here, so the door comes before the car, even one that is parked right up against it.
const door=(s:Story):Spot[]=>{const t=s.town,d=t.site("mango");return d?[{...shop,r:2.6,text:"Go into Mango Records",go:()=>t.enter(d)}]:[]};
const counter=(s:Story,aspect=1.6):Look|undefined=>{const k=here(s),r=k.room;if(!r||r!==s.town.room)return;const h=k.local(s.game.hero),x=h.x+4.6;
  // Nobody is at the counter yet, and Khan is standing next to the joke.
  if(k.joke&&k.post)return aspect<1?inside(s,[-4,1.95,5.3],[-1.62,1.15,1.45],52):inside(s,[-3.9,1.9,5.1],[-1.55,1.28,1.4],38);
  // On the way there a phone stays close behind him, or the room would be a strip across the middle of it.
  if(!k.post)return aspect<1?inside(s,[h.x*.85,3.3,h.z-4.4],[h.x*.92,.75,h.z+2.4],58):undefined;
  // A phone stands further back, where the names of all three bins fit across it with whoever is asking beside them.
  if(aspect<1)return inside(s,[-4.2+x*.15,2.5,16.4],[-4.2+x*.15,.8,7.9],62);
  // It slides along behind whichever bin he is at.
  const a=r.at(-3.15+x*.8,13.6),b=r.at(-3.5+x*.62,5.4);return [a.x,up+2.75,a.z,b.x,up+1.2,b.z,44]};
const shift:Step={
  mark:[shop.x,-121.4,0],indoors:true,tall:true,view:counter,
  todo:s=>s.town.inside!=="mango"?"Go into Mango Records":!here(s).behind?"Get behind the counter":here(s).phase==="bill"||here(s).mum?"Hear him out":here(s).disc<0?"Pick a record: slow, steady or loud":"Look after the shop: "+here(s).sold+" of 4",
  goal:s=>{const k=here(s);return s.town.inside!=="mango"?shop:!k.room||k.phase!=="shift"||bins.some(b=>near(s.game.hero,k.at([b.x,9.6]),1.2))?undefined:{...k.room.at(bins[1].x,9.6),y:up}},
  begin:s=>{
    sun(early);s.song="";shops.set(s,new Shop(s));arrive(s);s.n.cold=s.cold?1:0;if(!s.cold){const c=s.go("b-coupe"),x=c.x+Math.cos(c.yaw)*1.9,z=c.z-Math.sin(c.yaw)*1.9;s.put("khan",x,z,0);s.walk("khan",-107.6,-121.6,2.4)}
  },
  spots:s=>{const k=here(s);if(!s.town.room)return door(s);if(!k.behind||k.mum||k.phase!=="shift")return [];return bins.map((b,i)=>({...k.at([b.x,9.6]),r:1.3,text:(i===k.disc?"Again: ":"Play something ")+b.name,go:()=>k.play(i)}))},
  tick:(s,g,dt)=>{
    enter(s);const k=here(s),n=s.n;if(!k.open())return false;
    // Skeet is on his way out as they come in. On another take he has already been, and so has the joke.
    if(n.brief===undefined){n.brief=1;if(s.told.shift){n["said-shift"]=7;n.joked=.1}else{s.told.shift=1;k.cast("skeet","Skeet","skeet",.75,3.1,Math.PI);k.list.push({id:"skeet",need:-1,path:[[.75,3.1]],state:"stay",at:0,left:99,yaw:0,to:k.room!.yaw+Math.PI})}}
    const skeet=k.list.find(v=>v.id==="skeet");if(skeet?.state==="stay"&&n["said-shift"]&&s.quiet){k.leave(skeet,"out");skeet.path=[[.95,1.4],[.3,.3]]}
    // Somebody may come in while the two of them are at the rack, but nobody asks for anything until they have finished with it.
    if(!n.joked&&chat(s,"shift",[.6,.9,1,.4,.7,.3,.45]))n.joked=g.time;k.mum=!n.joked||g.time<n.joked+.9;const said=n["said-shift"]??0,kh=k.body("khan");k.joke=k.mum&&said>1;
    if(k.mum){k.due=g.time+.1;if(kh&&said>1){kh.yaw+=wrap(angle(kh,g.hero)-kh.yaw)*.08;kh.clip=said===4?"shrug":undefined}}else if(kh&&kh.clip)kh.clip=undefined;k.tick(dt);if(k.gone>2)return lose(s,"shift");
    if(k.sold<4)return false;
    if(k.phase==="shift"){k.phase="bill";for(const v of k.waiting)k.leave(v,"stay");n.bill=g.time+1.6}
    if(n.bill&&g.time>n.bill){n.bill=0;const v=k.come("invoice");k.body(v.id)!.hold="sleeve";n.paid=1}
    const v=k.list.find(o=>o.id==="invoice");if(v?.state==="line"&&s.quiet){if(n.paid===1){n.paid=2;s.say("sideb-bill-1",.2);s.say("sideb-bill-2",.2)}else return true}
    return false;
  },
};
// The one name nobody has ever asked for.
const inside=(s:Story,a:number[],b:number[],fov=44):Look=>{const r=here(s).room;if(!r)return [0,up+2,0,0,up+1,5,fov];const p=r.at(a[0],a[2]),q=r.at(b[0],b[2]);return [p.x,up+a[1],p.z,q.x,up+b[1],q.z,fov]};
const move=(s:Story)=>{const k=here(s),v=k.list.find(o=>o.id==="khan"),a=k.body("khan"),b=k.body("pip");k.phase="sign";if(v&&a&&b)v.to=angle(a,b);k.legs()};
// Where Pip stands to ask, clear of the end of the counter, and where Max does, clear of the crates on it.
const ask=[-1.9,8],facing=[-2.75,9.6];
const pip=(s:Story)=>here(s).list.find(v=>v.id==="pip");
// Everybody in the shop looks at one of them, one head after another.
const stare=(s:Story,id:string,t=9,each=.13)=>{
  const k=here(s),to=k.body(id);if(!to)return;k.list.filter(v=>v.id!==id).forEach((v,i)=>{const b=k.body(v.id);if(b&&t>i*each)v.to=angle(b,to)});
  for(const w of ["guest0","guest1"]){const b=k.body(w);if(b)Object.assign(b,{state:"still",clip:undefined,hold:"record",yaw:b.yaw+wrap(angle(b,to)-b.yaw)*.15})}
};
const till=(s:Story,p=facing,turn=Math.PI)=>{const k=here(s);if(k.room)Object.assign(s.game.hero,k.at(p),{yaw:k.room.yaw+turn,vx:0,vz:0})};
// Khan is one of the customers until somebody says the name of his album.
const star=(s:Story,p:number[],...path:number[][])=>{const k=here(s),v=k.list.find(o=>o.id==="khan");k.cast("khan","Khan","khan",p[0],p[1],-.3,undefined,"sleeve").pace=2.2;const now={id:"khan",need:0,path:[p,...path],state:"stay" as const,at:0,left:99,yaw:k.body("khan")!.yaw};if(v)Object.assign(v,now);else k.list.push(now)};
const alone=(s:Story)=>{const k=here(s),p=k.body("pip");for(const v of k.list){const a=k.body(v.id);if(a&&p&&v.id!=="pip"){a.hold=undefined;a.clip=undefined;if(v.id!=="khan")v.to=angle(a,p)+2.6}}};
// How late it is at the door when Pip comes in: low enough for the sun to reach the wall behind the counter, with all of a face inside one pane.
const dusk=.98,shoulder:[number[],number[]]=[[-4.15,1.84,10.55],[-2.2,1.34,8.35]];
const courier:Shot[]=[
  // A full shop, the loud bin, and the bell over the door.
  {for:2.5,say:[],from:s=>inside(s,[5.3,2.6,9.9],[-.2,1.05,2.2],50),to:s=>inside(s,[4.6,2.35,8.9],[-.2,1.15,1.6],42),tall:(s,k)=>inside(s,[4.9-k*.4,2.6,9.8-k*.7],[.1,1,2.2],62-k*6),
    begin:s=>{enter(s);const k=here(s),v=k.list.find(o=>o.id==="invoice");k.open();k.light(dusk,"loud");if(v)k.leave(v,"stay");k.phase="bill";k.disc=2;s.town.disc=bins[2].level;s.song=bins[2].song;s.hush();till(s,[-5.1,9.5]);s.act();star(s,[1.5,4.9])},
    tick:(s,g,t)=>{const k=here(s),n=s.n;if(!n.bell&&t>1){n.bell=1;g.emit("cue",g.hero,.6,"bell");g.emit("door",g.hero,.5,"in");k.come("pip").path=[[0,1.15]];k.body("pip")!.hold="clipboard";pip(s)!.state="stay"}
      // The song stops on the beat, and so does everybody else.
      if(!n.stop&&t>1.45){n.stop=1;g.emit("cue",g.hero,1,"hush");s.town.disc=0;k.phase="sign";k.light(dusk,"still");for(const v of k.list){const b=k.body(v.id);if(b)b.clip=undefined}}
      k.legs();if(n.stop)stare(s,"pip",t-1.5);else k.moods()}},
  // Pip, alone in a white doorway, for as long as it takes to wish you had telephoned.
  {say:[],from:s=>inside(s,[0,1.5,5],[0,1.3,.9],36),to:s=>inside(s,[0,1.48,4.4],[0,1.34,.9],31),tall:(s,k)=>inside(s,[0,1.5,5-k*.6],[0,1.18,.9],46-k*4),
    begin:s=>{const k=here(s),b=k.body("pip");s.song="";s.town.disc=0;k.phase="sign";k.light(dusk,"still");if(!b){k.come("pip").state="stay";k.body("pip")!.hold="clipboard"}const v=pip(s)!;v.path=[[0,1.15]];Object.assign(k.body("pip")!,k.at([0,1.15]),{yaw:k.room!.yaw});v.to=k.room!.yaw;s.say("sideb-courier-1",1.3)},tick:move},
  // What Pip can see: all of them. Then it dawns on the shop who is standing in it.
  {for:3.4,say:[],from:s=>inside(s,[.6,1.95,-.2],[0,1.05,5.5],50),to:s=>inside(s,[.5,1.9,.5],[-.05,1.1,5.5],38),tall:(s,k)=>inside(s,[.45,2,-.5+k*.7],[-.05,.95,5.5],60-k*14),
    begin:s=>{star(s,[-.1,5.5]);const k=here(s);k.light(1,"still");k.body("khan")!.yaw=k.room!.yaw+Math.PI},tick:(s,g,t)=>{if(t<1.5){stare(s,"pip");const v=here(s).list.find(o=>o.id==="khan")!;v.to=here(s).room!.yaw+Math.PI}else stare(s,"khan",t-1.5,.1);if(t>2.3)here(s).body("khan")!.clip="bow";here(s).legs()}},
  {say:["sideb-courier-2"],from:s=>inside(s,[-2.3,1.72,6.75],[-2.62,1.42,9.6],36),to:s=>inside(s,[-2.35,1.7,6.95],[-2.68,1.44,9.6],30),tall:(s,k)=>inside(s,[-2.3,1.74,6.75+k*.2],[-2.62,1.34,9.6],44-k*4),
    begin:s=>{const k=here(s),b=k.body("pip")!,v=pip(s)!;k.light(dusk,"still");v.path=[ask];Object.assign(b,k.at(ask));till(s);v.to=angle(b,s.game.hero);k.body("khan")!.clip=undefined},tick:move},
  {say:["sideb-courier-3"],from:s=>inside(s,[-3.25,1.56,9.65],[-1.75,1.43,7.8],38),to:s=>inside(s,[-3.15,1.53,9.5],[-1.75,1.45,7.8],33),tall:(s,k)=>inside(s,[-3.3+k*.1,1.56,9.7],[-1.8,1.34,7.85],50-k*4),
    // Nobody poses behind this one: Khan has put his face away, and the others have found something to read on the wall.
    begin:s=>{star(s,[-.1,5.5],[-.2,6.5]);alone(s);const a=here(s).body("pip");if(a)a.hold=undefined},tick:move},
  // Over his shoulder, so that the counter is out of the way of the answer.
  {say:["sideb-courier-4","sideb-courier-5"],from:s=>inside(s,...shoulder,42),to:s=>inside(s,...shoulder,37),tall:(s,k)=>inside(s,...shoulder,54-k*4),begin:s=>{till(s);here(s).body("khan")!.hold="sleeve"},tick:move},
];
// The list, close to his chest, and Pip's face over the top of it. He holds the key to read and lets go to listen: a page makes a noise, and Pip always looks round when it goes quiet.
const eyes=[-3.25,9.75],post=[-3.45,10.25],spoken=.7;
const scene=(s:Story,pip=true)=>{
  const k=here(s);k.phase="sign";k.sold=4;const guest=(id:string,p:number[],turn=0)=>{let v=k.list.find(v=>v.id===id);if(!v)k.list.push(v={id,need:id.startsWith("c")?people[+id.slice(-1)-1][1]:0,path:[p],state:"stay",at:0,left:99,yaw:turn});if(k.room&&!k.body(id))k.cast(id,...k.who(v),p[0],p[1],0,undefined,k.bought(v))};
  for(let i=0;i<4;i++)guest("customer"+(i+1),floor[i]);guest("invoice",floor[5]);if(pip)guest("pip",line[0]);guest("khan",[-.75,6.7]);
};
const list:Step={
  mark:[shop.x,-121.4,0],indoors:true,tall:true,
  // A long low screen, like a phone on its side, looks a little lower, so the last line of the sheet is above what Pip says.
  view:(s,aspect=1.6)=>{if(!here(s).room||here(s).room!==s.town.room)return;const wide=aspect>1.7;return aspect<1?inside(s,[eyes[0]-.16,1.8,eyes[1]+.3],[-2.2,.96,7.8],62):inside(s,[eyes[0],1.76,eyes[1]],[-2.2,wide?.76:.96,7.8],(wide?53:47)-4*(s.n.read??0))},
  todo:s=>{const {n}=s,r=n.read??0;return s.town.inside!=="mango"?"Go into Mango Records":!n.met||r>=1?"":n.look===2?"Say something to Pip":r<1/3?"Read the list while Pip talks":r<2/3?"Six cars. Keep reading":"Six cars, one ferry. Keep reading"},
  goal:shift.goal,
  begin:s=>{s.song="hush";again(s);scene(s);s.build("list");
    // Somebody parks it while he is busy.
    s.build("album")},
  spots:s=>{const k=here(s),n=s.n;if(!s.town.room)return door(s);if(!n.met||n.wait||(n.read??0)>=1||n.look>2)return [];return n.look===1&&!s.game.acted?[]:[{...k.at(post),r:2,text:n.look===2?"Keep Pip talking":n.look===1?"Let go!":"Hold to read",go:()=>{if(n.look===2)n.ask=1}}]},
  tick:(s,g,dt)=>{
    enter(s);const k=here(s),n=s.n,t=g.time;if(!k.open())return false;k.light(dusk,"still");
    if(!n.met){n.met=1;n.look=n.read=n.up=0;n.wait=1;const kh=k.list.find(v=>v.id==="khan")!;kh.path=[[-.75,6.7]];pip(s)!.path=[line[0]];s.town.disc=.05;s.act();s.say("sideb-sign-1",.3)}
    // It falls out of the sleeve as he takes it to be signed, and Pip is looking at Khan.
    if(n.wait&&s.quiet){n.wait=0;s.say("sideb-sign-2",.2);n.till=t+2;g.emit("cue",g.hero,.7,"paper")}
    const p=pip(s)!,a=k.body("pip"),kh=k.body("khan");till(s,post,Math.PI+.5);k.legs();if(!a||!kh)return false;const v=k.list.find(o=>o.id==="khan")!;v.to=angle(kh,a);if(!kh.goal)Object.assign(kh,{clip:"write",hold:"sleeve"});
    const reads=!n.wait&&n.look===0&&g.acted&&n.read<1,quiet=s.quiet,me=k.at(eyes),him=angle(a,me);
    // Up while the key is down, and back against his chest the moment it is not.
    n.up+=((reads||n.read>=1&&!(t>n.end)?1:!n.wait&&n.read<1&&n.look===0?.7:0)-n.up)*Math.min(1,dt*(reads?9:14));
    const f=.26+n.up*.08,at=k.at([mix(eyes[0],-2.2,f),mix(eyes[1],7.8,f)]);s.move("list",{x:at.x,z:at.z,y:up+.4+n.up*.985,yaw:angle(at,me),t:n.read});
    s.heat=n.read>=1?0:n.look===1||n.look===2?.85:reads?.45:.2;
    if(n.read>=1){p.to=him;n.end=n.end??t+.7;return quiet&&t>n.end}
    if(n.look===0){
      p.to=angle(a,kh);a.clip=undefined;if(reads){const was=Math.floor(n.read*3);n.read=Math.min(1,n.read+dt/12);if(Math.floor(n.read*3+1e-6)>was)g.emit("cue",g.hero,.7,"paper")}
      if(!quiet)n.till=t+spoken;else if(!n.wait&&t>n.till){n.look=1;n.till=t+1;a.clip="look"}
    }else if(n.look===1){p.to=wrap(angle(a,kh)+wrap(him-angle(a,kh))*.5);if(t>n.till){n.look=2;n.till=t+4;n.held=g.acted?1:0;n.ask=0;a.clip=undefined}}
    // Asked something, Pip looks at whoever asked until it is time to answer. Suspicious, Pip does not look away at all.
    else if(n.look===3){p.to=him;if(s.line?.who==="pip"){n.look=0;n.till=t+spoken}}else if(n.look===4){p.to=him;if(quiet){n.look=2;n.till=t+4;n.held=g.acted?1:0;n.ask=0}}
    else{
      p.to=him;if(!g.acted)n.held=0;
      // A page he was caught on has to be read again. The ones before it are his to keep.
      if(n.held&&t>n.till-3.6||t>n.till){n.caught=(n.caught??0)+1;if(n.caught>2)return lose(s,"list");s.say(`sideb-peek-${n.caught}`,0);n.read=Math.floor(n.read*3+1e-6)/3;n.look=4;g.emit("cue",g.hero,.9,"paper")}
      else if(n.ask){n.ask=0;const i=n.chat=(n.chat??0)%3+1;s.say(`sideb-chat-${i*2-1}`,0);s.say(`sideb-chat-${i*2}`,.1);n.look=3}
    }
    return false;
  },
  end:s=>{s.heat=0;s.strike("list")},
};
// Another visit starts with an empty shop, and fills it.
const again=(s:Story)=>{sun(late);if(s.cold||!shops.get(s))shops.set(s,new Shop(s));arrive(s);s.n.cold=s.cold?1:0};
// Out on the sidewalk, whether anybody watched him hand it over or not.
const outside=(s:Story)=>{sun(late);s.air.wet=.3;s.song="";s.build("album");coupe(s,-114.5,-126.2,west);s.place(-105.3,-122.3,1.7);s.put("khan",-102.95,-123.3,-1.4)};
const out:Shot[]=[
  // It is what Pip came for, so he hands it over. Khan watches it go, from where he can be seen doing it.
  {say:["sideb-list-1","sideb-list-2"],from:s=>inside(s,...shoulder,41),to:s=>inside(s,...shoulder,35),tall:(s,k)=>inside(s,...shoulder,54-k*4),
    begin:s=>{enter(s);const k=here(s);k.open();k.light(dusk,"still");const p=pip(s),a=k.body("pip");if(!p||!a)return;p.path=[ask];Object.assign(a,k.at(ask));a.hold="sleeve";star(s,[-.1,6.9],[-.1,6.9]);alone(s);till(s);p.to=angle(a,s.game.hero);s.act("arms")},tick:move},
  {say:["sideb-list-3"],from:s=>inside(s,[-3.05,1.5,9.3],[-1.85,1.37,7.95],38),to:s=>inside(s,[-2.95,1.47,9.15],[-1.85,1.4,7.95],33),tall:(s,k)=>inside(s,[-3.05+k*.1,1.52,9.3],[-1.81,1.34,8.01],50-k*4),tick:move},
  // Max with the low sun in his face, and then Khan with it behind him, next to the sign.
  {say:["sideb-end-1"],hour:late,from:()=>[-102.3,2.7,-123.9,-105.3,2.52,-122.45,40],to:()=>[-102.6,2.68,-123.8,-105.3,2.54,-122.4,34],tall:(_s,k)=>[-102.4-k*.2,2.7,-123.9,-105.3,2.4,-122.32,50-k*4],
    begin:s=>{outside(s);s.act();s.put("khan",-102.4,-121.7,-1.8)}},
  {say:["sideb-end-2"],from:()=>[-107,2.55,-124,-102.4,2.6,-122.8,38],to:()=>[-106.7,2.53,-123.9,-102.4,2.62,-122.8,34],tall:(_s,k)=>[-106.6+k*.2,2.55,-123.9,-102.4,2.42,-122.7,50-k*3],begin:outside,fade:"out"},
];

export const mission:Mission={id:"sideb",title:"Side B",end:"quiet",follow:true,hour:7,pay:60,opens:"Mango Records, which is suddenly for sale",call:"Meet Khan by the boxing ring",at:[-81.7,462,Math.PI],air:{wet:.75},song:"rain",
  dress:s=>{sun(7);seated(s);s.put("gupta",84.6,-184.2,2.4,ring.y)},
  steps:[
    {film:morning,end:s=>{coupe(s,...side);s.place(-81.7,454.6,-2.6);s.act()}},way,
    {mark:[75.6,-182.6,.9],film:sorry,end:s=>{s.song="";seated(s);s.put("gupta",80.35,-182,west,ring.y);s.place(76.4,-182.6,.9)}},
    {mark:[74.6,-183.4,.9],uses:[],tall:true,view:(s,aspect=1.6)=>s.n.asked&&s.n.turn!==undefined?over(s,aspect):undefined,todo:s=>!s.n.asked?"Talk to Mrs. Gupta":inRing(s.game.hero)?"Hear her out":"Climb into the ring",goal:s=>!s.n.asked?s.who("gupta"):inRing(s.game.hero)?undefined:{...ring},
      begin:s=>{s.song="";seated(s);s.put("gupta",80.35,-182,west,ring.y)},
      spots:(s,g)=>s.n.asked?[]:talk("gupta","Talk to Mrs. Gupta",s=>{s.n.asked=1;for(let i=1;i<5;i++)s.say(`sideb-ask-${i}`,i===3?.5:.1)})(s,g),
      tick:(s,g,dt)=>{const n=s.n;if(n.asked&&!n.up){n.up=1;s.walk("gupta",85.4,-182.3,3.4)}
        // Two people cannot stand on the same boards.
        const o=s.who("gupta"),near=gap(g.hero,o);if(inRing(g.hero)&&near<.95){const a=angle(o,g.hero);g.hero.x=o.x+Math.sin(a)*.95;g.hero.z=o.z+Math.cos(a)*.95}
        // In the ring the camera is on her, because she is the one talking.
        if(n.asked&&inRing(g.hero))turns(s,dt);else delete n.turn;const f=s.who("gupta");if(n.up&&f.state==="still")f.yaw+=wrap(angle(f,g.hero)-f.yaw)*.1;return !!n.asked&&inRing(g.hero)&&s.quiet}},
    round,
    {mark:[83.25,-182,east,undefined,ring.y],film:letter,end:s=>{delete s.n.slow;for(const n of ["pads","clue"])s.strike(n);coupe(s,...kerb);s.act()}},
    ride,shift,{mark:list.mark,film:courier,begin:s=>{if(s.cold){again(s);scene(s,false)}},end:s=>{s.song="";s.act()}},list,
    {mark:list.mark,film:out,begin:s=>{if(s.cold){again(s);scene(s)}},end:s=>{outside(s);s.act()}},
  ]};
