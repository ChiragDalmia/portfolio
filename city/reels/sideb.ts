import type { Clip,Hold,Look,Shot } from "../film.ts";
import type { Actor,Game } from "../game.ts";
import { up,type Room } from "../rooms.ts";
import { speed } from "../ride.ts";
import { angle,clamp,wrap,type Point } from "../spatial.ts";
import type { Mission,Step,Story } from "../story.ts";
import type { Spot } from "../town.ts";
import { gap,near,talk } from "./kit.ts";

// Scene 5. Khan says it out loud, Mrs. Gupta keeps the envelope, and a shop full of people hears the name of his album.
const west=-Math.PI/2,east=Math.PI/2,ring={x:84,z:-182,y:1.7},kerb=[62,-189,west] as const,shop:Point={x:-105.6,z:-119.1};
const inRing=(p:Point&{y:number})=>Math.max(Math.abs(p.x-ring.x),Math.abs(p.z-ring.z))<4.3&&p.y>1.55;
// Three ways of saying cut, in turn.
const cuts:Record<string,[string,string][]>={
  round:[["Sit down, dear","She has brought orange quarters. They are for herself."],["Round one, again","The pads won on points."],["Back in","You left by the ropes. She has seen husbands do it faster."]],
  shift:[["The queue has left","It went to the shop next door. That is a dentist."],["Lunch is over","The owner is back, and he has met you now."],["Again, softly","Listen to the person first. Then the record."]],
  list:[["That was a page","Pip took the album, said sorry to it, and left."],["Too long a look","Read while Pip talks. Pip forgives most things out loud."],["Once more, quietly","Paper is the loudest thing in a record shop."]],
};
const lose=(s:Story,k:string)=>{s.now!.lost=cuts[k][(s.takes-1)%3];return "fail" as const};
// One of a few, in turn, and only when nobody is talking.
const one=(s:Story,base:string,every:number,of=4)=>{
  const t=s.game.time;if(!s.quiet||t-(s.told[base]??-99)<every)return false;s.told[base]=t;s.n[base]=(s.n[base]??0)+1;s.say(`sideb-${base}-${(s.n[base]-1)%of+1}`,0);return true;
};
// A conversation that leaves its own silences. Answers true once the last word is out.
const chat=(s:Story,base:string,rests:number[])=>{
  const n=s.n,k="said-"+base,i=n[k]??0,t=s.game.time;if(!s.quiet)return false;if(i===rests.length)return true;
  if(!n.wait)n.wait=t+rests[i];if(t<n.wait)return false;n.wait=0;n[k]=i+1;s.say(`sideb-${base}-${i+1}`,0);return false;
};

// ---- Ringside
const seated=(s:Story,hold:Hold|undefined="cup")=>{s.put("khan",79.02,-179.7,west,1.2,"sit");s.pose("khan","sit",hold)};
const sorry:Shot[]=[
  // One take. The two of them, the gap between them, and somebody behind who can hear every word.
  {for:13.6,say:[],from:()=>[75.7,2.25,-176.5,77.9,1.95,-181,44],to:()=>[76.4,2.15,-177,79,2.05,-180.2,38],
    begin:(s,g)=>{seated(s);s.put("gupta",84.6,-184.2,2.4,ring.y);s.place(75.6,-182.6,.9);s.act();g.hero.yaw=angle(g.hero,s.who("khan"));s.say("sideb-sorry-1",1.2);s.say("sideb-sorry-2",7.4);s.say("sideb-sorry-3",10.4)},
    tick:(s,g,t)=>{if(t>1.5)s.pose("khan",t<8.8?"sit":"slump","cup");if(t>10.2&&!s.n.walks){s.n.walks=1;s.walk("gupta",80.6,-181.2,1.7)}}},
  {say:["sideb-sorry-4"],from:()=>[77.3,2.05,-180.7,80.3,2.98,-181.2,29],to:()=>[77.5,2.1,-180.75,80.3,2.98,-181.2,26],
    begin:s=>{s.put("gupta",80.35,-181.3,west,ring.y,"arms");s.song=""}},
];

// ---- The round
const pads=(s:Story,g:Game):Spot[]=>{
  const b=s.town.games,h=g.hero;if(b.now!=="box")return [];const f=s.who("gupta"),go=()=>{if(h.swing<=.12)g.punch()};
  return [{...ring,r:9,text:b.time<b.pad.puff?"Catch your breath":!b.open?"Wait for the pad":gap(f,h)>2.8?"Step in":b.pad.side>0?"Hit the left pad":"Hit the right pad",go}];
};
const round:Step={
  mark:[83,-182,east,undefined,1.7],todo:s=>s.n.hits?"Last one round: "+s.n.hits+(s.n.hits>1?" hits":" hit"):"Last one round",uses:["box"],spots:pads,
  // Ringside, just over the top rope, and it leans towards wherever they are.
  view:s=>{const h=s.game.hero,f=s.who("gupta"),x=(h.x+f.x)/2-ring.x,z=(h.z+f.z)/2-ring.z;return [ring.x+x*.7,3,ring.z+4.15,ring.x+x*.85,2.62,ring.z+z*.6-.2,48]},
  begin:(s,g)=>{
    const b=s.town.games;s.put("gupta",85.6,-182.3,west,ring.y);s.put("khan",79.6,-176.5,2.2,1.2);s.pose("khan",undefined,"cup");b.time=9;b.now="";s.n.at=g.time;s.n.left=30;
    s.say("sideb-round-1",.5);s.say("sideb-round-2",.3);
  },
  tick:(s,g)=>{
    const b=s.town.games,n=s.n;if(b.now==="box"){
      n.on=1;n.left=30-b.time;if(b.score>(n.hits??0)){n.hits=b.score;n.idle=g.time;
        // Every so many earns a little more of the story.
        const more={8:"sideb-car-1",14:"sideb-car-2",20:"sideb-car-3"}[n.hits];if(more){s.hush();s.say(more,.1)}else if(n.hits%3===1)one(s,"hit",3)}
      for(const e of g.events)if(e.kind==="swing"&&e.x===g.hero.x){n.idle=g.time;if(b.time>6)one(s,"miss",6)}
      if(g.time-(n.idle??g.time)>4)one(s,"rest",7);n.idle??=g.time+3;return;
    }
    if(n.on&&!n.rung){n.rung=1;g.emit("cue",{...ring},1,"bell")}
    if(!n.on)return g.time-n.at>2?lose(s,"round"):undefined;
    return b.last.id==="box"&&b.last.at>=n.at&&b.last.score>=8?true:lose(s,"round");
  },
  end:s=>{delete s.n.left},
};
// The last punch of the round again, slowly, and then what it bought.
const letter:Shot[]=[
  {for:.62,from:()=>[82.75,3.22,-183.6,83.85,2.84,-182.1,36],to:()=>[83.0,3.12,-183.3,83.92,2.8,-182.1,30],
    begin:(s,g)=>{s.n.slow=.22;s.place(83.25,-182,east,undefined,ring.y);s.put("gupta",84.5,-182,west,ring.y,"carry");g.hero.swing=.32;s.song="";s.build("pads");s.move("pads",{x:84.5,y:ring.y-.2,z:-181.95,yaw:west,t:1})},
    tick:(s,g,t)=>{if(t>.12&&!s.n.smack){s.n.smack=1;g.emit("punch",{x:84.2,y:3,z:-182},1,"pads");s.who("gupta").vx=1.6}const a=s.who("gupta");s.move("pads",{x:a.x+(t>.12?.07:0),t:t>.12?.78:1})}},
  {say:["sideb-letter-1"],from:()=>[75.2,2.45,-184.1,79.2,2.6,-179.9,38],to:()=>[75.7,2.5,-183.6,79.3,2.65,-179.9,34],
    begin:s=>{delete s.n.slow;s.strike("pads");s.put("gupta",80.3,-180.6,-2.3,ring.y,"reach");s.pose("gupta","reach","bill");s.put("khan",78.6,-179.3,2.3,1.2);s.place(74.4,-176.6,2.2);s.act("arms")}},
  {say:["sideb-letter-2","sideb-letter-3"],from:()=>[79.15,2.6,-181.8,78.5,2.6,-179.3,36],to:()=>[79.05,2.6,-181.5,78.55,2.62,-179.3,31],
    begin:s=>{s.pose("gupta");s.pose("khan","read","bill")}},
  {for:3.1,say:[],from:()=>[78.1,2.85,-182.1,80.3,3.05,-180.8,33],to:()=>[78.3,2.88,-182,80.3,3.05,-180.8,29],begin:s=>{s.put("gupta",80.3,-180.8,-2.2,ring.y,"reach");s.pose("gupta","reach","envelope");s.say("sideb-letter-4",.2)}},
  // Everybody forgets the envelope.
  {for:2.7,say:[],from:()=>[79.38,3.02,-181.46,79.78,2.95,-181.18,38],to:()=>[79.42,3.0,-181.43,79.78,2.95,-181.18,34],begin:s=>{s.build("clue");s.move("clue",{x:79.78,y:2.96,z:-181.18,yaw:-2.2});s.pose("gupta","reach")}},
  {say:["sideb-letter-5"],from:()=>[58.6,2.1,-183.4,64.6,2.0,-187.6,42],to:()=>[59.1,2.05,-183.8,64,2.0,-187.6,38],
    // Khan has gone to the driver's door. It is an old habit.
    begin:s=>{s.strike("clue");coupe(s);s.put("khan",66.4,-186.9,west);s.walk("khan",62.4,-187.2,2);s.place(70.5,-186.4,west);s.stroll(64.9,-186.6)}},
];

// ---- The road
const coupe=(s:Story,x:number=kerb[0],z:number=kerb[1],yaw:number=kerb[2])=>s.car("b-coupe","coupe",x,z,yaw,"#b3121d",1.2);
const ride:Step={
  mark:[...kerb,"b-coupe"],todo:s=>s.game.hero.ride!=="b-coupe"?"Get back in the car":s.n.there?"Hear him out":"Drive to Mango Records",
  // They have arrived, and nobody gets out.
  view:s=>{const c=s.go("b-coupe");if(!s.n.parked)return;const f=Math.sin(c.yaw),k=Math.cos(c.yaw),at=(a:number,b:number)=>[c.x+f*a+k*b,c.z+k*a-f*b],[x,z]=at(4.1,-1.5),[u,v]=at(0,-.12);return [x,c.y+1.5,z,u,c.y+1,v,34]},
  goal:s=>s.game.hero.ride==="b-coupe"?{x:shop.x,z:-125.4}:s.go("b-coupe"),
  begin:s=>{if(!s.game.vehicle("b-coupe"))coupe(s);s.ride("b-coupe");s.go("b-coupe").mate="khan"},
  tick:(s,g)=>{
    const c=s.go("b-coupe"),h=g.hero,n=s.n,done=chat(s,"ride",[.4,.3,.6,.3,.7,3.6,.7,.5]),quiet=(n["said-ride"]??0)!==5;
    if(h.ride!==c.id){if((c.sunk||gap(c,h)>90)&&h.ground){g.tow(c);g.emit("rescue",c)}n.there=0;return false}
    const d=gap(c,shop);n.best=Math.min(n.best??d,d);
    if(quiet)for(const e of g.events)if(e.kind==="crash"&&e.force>.28&&near(e,c,3.2))one(s,"crash",10);
    n.still=speed(c)<1.5&&d>30?(n.still??0)+1/60:0;if(quiet&&n.still>5&&one(s,"wait",12))n.still=0;
    if(quiet&&d>n.best+70&&one(s,"wrong",14))n.best=d;
    n.there=d<17&&speed(c)<4?1:0;n.parked=n.there&&speed(c)<.4?(n.parked??0)+1/60:0;return !!n.there&&done;
  },
  end:s=>{const c=s.go("b-coupe");c.mate="";c.left=s.game.time},
};

// ---- Mango Records. x and z are metres from the mat inside the door, z running in.
const bins=[{x:-3.4,name:"slow",level:.05,song:"rain"},{x:-4.6,name:"steady",level:.45,song:"clouds"},{x:-5.8,name:"loud",level:.95,song:"strip"}];
// Who comes in, in what clothes, and which of the three they need.
const people:[kind:string,need:number][]=[["suit",0],["retiree",2],["detector",1],["preacher",2],["yogi",0],["gym",1]];
// Whoever is being served stands at the open end of the counter, where the bins cannot hide them.
const line=[[-2.15,7.8],[-1.15,7.2],[-.2,6.75],[.7,6.4]],floor=[[1.6,6.3],[2.9,6.1],[-3.6,6.3],[-5.1,6.5],[4.1,5.9],[.6,5.6]],inward=[[0,1.1],[-.1,5.6]],outward=[[-2.7,5.5],[-2.7,1.5],[0,.4]];
const known:Record<string,[string,string]>={khan:["Khan","khan"],invoice:["Invoice","invoice"],pip:["Pip","skater"]};
type Guest={id:string;need:number;path:number[][];state:"in"|"line"|"asked"|"stay"|"out";at:number;left:number;yaw:number;to?:number};
const clamped=(n:number)=>clamp(n,0,3);
// Everybody in the shop, for one take. The room itself forgets them whenever he steps outside.
class Shop {
  s:Story;room?:Room;list:Guest[]=[];sold=0;gone=0;next=0;due=0;hear=0;disc=-1;put=0;post=false;phase:"shift"|"bill"|"sign"="shift";
  constructor(s:Story){this.s=s}
  get g(){return this.s.game}
  at([x,z]:number[]):Point&{y:number}{return {...this.room!.at(x,z),y:up}}
  body(id:string){return this.g.actors.find(a=>a.id===id)}
  // Somebody new on the floor. `turn` is 0 for looking in from the door.
  cast(id:string,name:string,kind:string,x:number,z:number,turn=0,clip?:Clip,hold?:Hold):Actor{
    const g=this.g,p=this.at([x,z]);let a=this.body(id);if(!a){a=g.person(id,name,kind,p.x,p.z,0,0,up);g.actors.push(a)}
    return Object.assign(a,p,{yaw:this.room!.yaw+turn,vx:0,vz:0,fixed:true,floor:undefined,walk:0,cash:0,hush:1e9,state:"still",goal:undefined,clip,hold});
  }
  // In through the door, or straight behind the counter for another take.
  open(){
    const t=this.s.town,r=t.room;if(!r||t.inside!=="mango")return false;if(r===this.room)return true;this.room=r;const g=this.g;
    // The owner is at lunch.
    g.actors=g.actors.filter(a=>!a.id.startsWith("clerk"));this.cast("khan","Khan","khan",1.75,1.5,-.6,undefined,"envelope");
    [[4.4,1.6],[-1.4,1.3]].forEach((p,i)=>{const a=this.body("guest"+i);if(a)Object.assign(a,this.at(p),{state:"still",fixed:true,yaw:this.room!.yaw})});
    for(const v of this.list){const p=v.state==="stay"?v.path.at(-1)??floor[+v.id.slice(-1)-1]:line[0];if(v.state!=="out"){this.cast(v.id,...this.who(v),p[0],p[1],v.yaw);v.path=[p]}}
    if(this.disc>=0)t.disc=bins[this.disc].level;return true;
  }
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
      if(p&&d>(v.path.length>1?.6:.22)){const k=1+1.25/d;a.goal={x:a.x+(p.x-a.x)*k,z:a.z+(p.z-a.z)*k};a.state="follow";a.pace=v.state==="out"?2.8:3.2;a.clip=undefined;v.yaw=a.yaw;continue}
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
  play(n:number){const {s,g}=this;this.disc=n;this.put=g.time;s.town.disc=bins[n].level;s.song=bins[n].song;s.act("reach");g.emit("door",g.hero,.35,"disc");const v=this.waiting[0];if(v?.state==="asked")this.hear=Math.max(g.time+1.6,g.time+s.due()+.3)}
  leave(v:Guest,to:"stay"|"out"){v.state=to;v.path=to==="out"?[...outward]:[[-2.7,6.2],floor[(+v.id.slice(-1)||6)-1]];v.to=undefined}
  tick(dt:number){
    const {s,g}=this,t=g.time;if(this.put&&t>this.put+.55){this.put=0;s.act()}
    this.legs();this.moods();const all=this.waiting,v=all[0];if(this.phase!=="shift")return;
    if(this.sold+this.gone+all.length<6&&all.length<3&&t>this.due){this.come("customer"+(this.next+1),people[this.next][1]);this.next++;this.due=t+9}
    if(v?.state==="line"&&s.quiet){v.state="asked";s.say(`sideb-want-${v.id.slice(-1)}`,.1);this.hear=v.need===this.disc?t+s.due()+.5:0}
    if(v?.state==="asked"&&this.hear&&t>=this.hear&&s.quiet){
      this.hear=0;const k=v.id.slice(-1);if(v.need===this.disc){s.say(`sideb-yes-${k}`,0);this.sold++;g.cash+=5;g.emit("coin",g.hero,.5,"sale");const a=this.body(v.id);if(a)a.hold="envelope";this.leave(v,"stay")}
      else{s.say(`sideb-no-${k}`,0);v.left-=9;g.emit("shut",g.hero,.5)}
    }
    // Whoever is being served waits with better grace once he has been heard.
    for(const o of all)if(o.state!=="in"){o.left-=dt*(o===v?.8:1);if(o.left<=0){this.leave(o,"out");this.gone++;g.emit("shut",g.hero)}}
    const late=all.slice(1).find(o=>o.left<30);if(late&&v?.state==="asked"&&!this.hear)one(s,"queue",13);
  }
}
const shops=new WeakMap<Story,Shop>(),here=(s:Story)=>{let k=shops.get(s);if(!k)shops.set(s,k=new Shop(s));return k};
// Beside the coupe, and in through the door by itself on a second take.
const arrive=(s:Story)=>{if(!s.game.vehicle("b-coupe"))coupe(s,-114.5,-126.2,west)},enter=(s:Story)=>{const t=s.town,d=t.site("mango");if(d&&!t.room&&s.n.cold){s.n.cold=0;t.enter(d)}};
const counter=(s:Story,aspect=1.6):Look|undefined=>{const k=here(s),r=k.room;if(!r||r!==s.town.room||!k.post)return;const h=k.local(s.game.hero);
  // On a phone it stands further back, and keeps the shop above the words.
  if(aspect<1){const a=r.at(-3.6,14),b=r.at(-3.6,7.4);return [a.x,up+2.5,a.z,b.x,up+.1,b.z,46]}
  const a=r.at(-2.5+(h.x+4.6)*.1,13.6),b=r.at(-3.5+(h.x+4.6)*.15,5.4);return [a.x,up+2.75,a.z,b.x,up+1.2,b.z,44]};
const shift:Step={
  mark:[shop.x,-121.4,0],indoors:true,view:counter,
  todo:s=>s.town.inside!=="mango"?"Go into Mango Records":!here(s).behind?"Get behind the counter":here(s).phase==="bill"?"Hear him out":"Look after the shop: "+here(s).sold+" of 4",
  goal:s=>{const k=here(s);return s.town.inside!=="mango"?shop:k.behind||!k.room?undefined:{...k.room.at(-3.6,9.6),y:up}},
  begin:s=>{
    s.song="";shops.set(s,new Shop(s));arrive(s);s.n.cold=s.cold?1:0;if(!s.cold){const c=s.go("b-coupe"),x=c.x+Math.cos(c.yaw)*1.9,z=c.z-Math.sin(c.yaw)*1.9;s.put("khan",x,z,0);s.walk("khan",-107.6,-121.6,2.4)}
  },
  spots:s=>{const k=here(s);if(!k.behind||k.phase!=="shift")return [];return bins.map((b,i)=>({...k.at([b.x,9.6]),r:.95,text:(i===k.disc?"Again: ":"Play something ")+b.name,go:()=>k.play(i)}))},
  tick:(s,g,dt)=>{
    enter(s);const k=here(s),n=s.n;if(!k.open())return false;
    // Nobody comes in until the two of them have finished with the rack.
    if((n["said-shift"]??0)<7){chat(s,"shift",[.6,.5,1.2,.4,.7,.3,.6]);if((n["said-shift"]??0)<5)k.due=g.time+.1}k.tick(dt);if(k.gone>2)return lose(s,"shift");
    if(k.sold<4)return false;
    if(k.phase==="shift"){k.phase="bill";for(const v of k.waiting)k.leave(v,"stay");n.bill=g.time+1.6}
    if(n.bill&&g.time>n.bill){n.bill=0;const v=k.come("invoice");k.body(v.id)!.hold="envelope";n.paid=1}
    const v=k.list.find(o=>o.id==="invoice");if(v?.state==="line"&&s.quiet){if(n.paid===1){n.paid=2;s.say("sideb-bill-1",.2);s.say("sideb-bill-2",.2)}else return true}
    return false;
  },
};
// The one name nobody has ever asked for.
const inside=(s:Story,a:number[],b:number[],fov=44):Look=>{const r=here(s).room;if(!r)return [0,up+2,0,0,up+1,5,fov];const p=r.at(a[0],a[2]),q=r.at(b[0],b[2]);return [p.x,up+a[1],p.z,q.x,up+b[1],q.z,fov]};
const move=(s:Story)=>{const k=here(s);k.phase="sign";k.legs()};
const pip=(s:Story)=>here(s).list.find(v=>v.id==="pip");
const courier:Shot[]=[
  {say:["sideb-courier-1"],from:s=>inside(s,[-3.9,2.1,10.7],[-1.2,1.35,2],46),to:s=>inside(s,[-3.7,2.0,10.5],[-1.9,1.4,6.4],40),
    begin:s=>{const k=here(s),v=k.list.find(o=>o.id==="invoice");if(v)k.leave(v,"stay");k.come("pip");s.game.emit("cue",s.game.hero,.4,"bell");k.body("pip")!.hold="clipboard";Object.assign(s.game.hero,k.at([-3.9,9.55]),{yaw:k.room!.yaw+Math.PI});s.act("arms");s.hush();s.say("sideb-courier-1",2.6)},tick:move},
  // Customer by customer, the whole shop turns round.
  {for:3.1,from:s=>inside(s,[-1.7,2.55,11.2],[-1.5,1.05,5.8],50),to:s=>inside(s,[-1.8,2.35,10.8],[-1.6,1.1,5.8],46),
    begin:s=>{s.town.disc=.01;s.song=""},
    tick:(s,g,t)=>{const k=here(s),a=k.body("pip")!;[...k.list].filter(v=>v.id!=="pip").sort((v,w)=>(w.path[0]?.[0]??0)-(v.path[0]?.[0]??0)).forEach((v,i)=>{const b=k.body(v.id);if(!b)return;b.clip=undefined;if(t>.3+i*.45)v.to=angle(b,a)});for(const [i,id] of ["guest0","guest1"].entries()){const b=k.body(id);if(b&&t>1.2+i*.3)Object.assign(b,{state:"still",yaw:angle(b,a)})}move(s)}},
  {say:["sideb-courier-2"],from:s=>inside(s,[-2.0,1.95,7.3],[-3.95,1.5,9.6],36),to:s=>inside(s,[-2.15,1.93,7.45],[-3.95,1.5,9.6],33),begin:s=>{s.act()},tick:move},
  {say:["sideb-courier-3"],from:s=>inside(s,[-3.35,1.8,9.7],[-2.05,1.42,7.8],38),to:s=>inside(s,[-3.25,1.76,9.5],[-2.05,1.44,7.8],33),
    begin:s=>{const k=here(s),b=k.cast("khan","Khan","khan",.2,1.6,-.4,"carry","envelope");b.pace=2.2;k.list.push({id:"khan",need:0,path:[[-.1,5.6],[-1,6.9]],state:"stay",at:0,left:99,yaw:b.yaw})},tick:move},
  {say:["sideb-courier-4","sideb-courier-5"],from:s=>inside(s,[-.7,1.95,10.1],[-3.1,1.35,8.5],46),to:s=>inside(s,[-.9,1.9,9.9],[-3.1,1.35,8.5],42),tick:move},
];
// He reads while Pip talks. A page makes a noise, and Pip always looks round when it goes quiet.
const facts=["Six cars. The first is a cream sedan.","All of them on one ferry, from the north dock.","And a time. Six o'clock."];
const scene=(s:Story)=>{
  const k=here(s);k.phase="sign";k.sold=4;const guest=(id:string,p:number[],turn=0)=>{if(!k.list.some(v=>v.id===id))k.list.push({id,need:id.startsWith("c")?people[+id.slice(-1)-1][1]:0,path:[p],state:"stay",at:0,left:99,yaw:turn})};
  for(let i=0;i<4;i++)guest("customer"+(i+1),floor[i]);guest("invoice",floor[5]);guest("pip",[-2.15,7.8]);guest("khan",[-.85,7.1]);
};
const list:Step={
  mark:[shop.x,-121.4,0],indoors:true,view:counter,
  todo:s=>s.town.inside!=="mango"?"Go into Mango Records":!here(s).behind?"Get behind the counter":(s.n.read??0)>=1?"Hand it over":s.n.look===2?"Keep Pip talking":s.n.look===1?"Put it down":"Read the list while Pip talks",
  goal:shift.goal,
  begin:s=>{s.song="hush";shops.set(s,s.cold||!shops.get(s)?new Shop(s):here(s));arrive(s);s.n.cold=s.cold?1:0;scene(s);
    // Somebody parks it while he is busy.
    s.build("album")},
  spots:s=>{const k=here(s),n=s.n;if(!k.behind||(n.read??0)>=1)return [];return [{...k.at([-4.6,9.6]),r:2.6,text:n.look===2?"Keep Pip talking":n.look===1?"Put it down":"Hold to read the list",go:()=>{if(n.look===2)n.ask=1}}]},
  tick:(s,g,dt)=>{
    enter(s);const k=here(s),n=s.n,t=g.time;if(!k.open())return false;
    if(!n.met){k.legs();if(!k.behind)return false;n.met=1;const kh=k.list.find(v=>v.id==="khan")!,p=pip(s)!;kh.path=[[-.85,7.1]];p.path=[[-2.15,7.8]];s.say("sideb-sign-1",.3);s.say("sideb-sign-2",.2);n.look=0;n.till=t+2;n.read??=0;s.town.disc=.05}
    const p=pip(s)!,a=k.body("pip"),kh=k.body("khan");k.legs();if(!a||!kh)return false;const v=k.list.find(o=>o.id==="khan")!;v.to=angle(kh,a);if(!kh.goal)Object.assign(kh,{clip:"write",hold:"pen"});
    const reads=n.look===0&&g.acted&&k.behind&&n.read<1,quiet=s.quiet;s.act(reads||n.read>=1&&n.done!==2?"read":undefined,reads?"bill":undefined);
    if(n.done){
      // It is what she came for, so he hands it over.
      p.to=n.done===2?undefined:angle(a,g.hero);if(n.done===1&&quiet){n.done=2;k.leave(p,"out");a.hold="envelope";n.till=t+2.4}return n.done===2&&t>n.till;
    }
    if(n.read>=1&&quiet){n.done=1;s.say("sideb-list-1",.3);s.say("sideb-list-2",.3);s.say("sideb-list-3",.3);return false}
    if(n.look===0){
      p.to=angle(a,kh);if(reads){const was=Math.floor(n.read*3);n.read=Math.min(1,n.read+dt/24);const now=Math.floor(n.read*3+1e-6);if(now>was){s.town.tell(facts[now-1]);g.emit("cue",g.hero,.7,"paper")}}
      if(!quiet)n.till=t+1.5;else if(t>n.till&&n.read<1){n.look=1;n.till=t+1;a.clip="look"}
    }else if(n.look===1){p.to=wrap(angle(a,kh)+(wrap(angle(a,g.hero)-angle(a,kh)))*.45);if(t>n.till){n.look=2;n.till=t+4;n.held=g.acted?1:0;n.ask=0;a.clip=undefined}}
    else{
      p.to=angle(a,g.hero);if(!g.acted)n.held=0;
      if(n.held&&t>n.till-3.75||t>n.till){n.caught=(n.caught??0)+1;if(n.caught>2)return lose(s,"list");s.say(`sideb-peek-${n.caught}`,0);n.read=Math.max(0,Math.floor(n.read*3)-1)/3;n.look=0;n.till=t+2;g.emit("cue",g.hero,.9,"paper")}
      else if(n.ask){n.ask=0;const i=n.chat=(n.chat??0)%3+1;s.say(`sideb-chat-${i*2-1}`,0);s.say(`sideb-chat-${i*2}`,.1);n.look=0;n.till=t+2}
    }
    return false;
  },
};
const out:Shot[]=[
  {say:["sideb-end-1"],from:()=>[-107.2,1.7,-127.2,-104,2.35,-121.6,42],to:()=>[-106.8,1.95,-126.4,-104,2.5,-121.6,38],
    begin:s=>{s.build("album");s.place(-105.2,-121.6,Math.PI*.9);s.act("phone","phone");s.put("khan",-103.6,-121.6,-2.2)}},
  {say:["sideb-end-2"],from:()=>[-105.2,2.7,-125.2,-102.9,2.55,-121.9,38],to:()=>[-105,2.7,-124.9,-102.9,2.6,-121.9,34],begin:s=>{s.act();s.pose("khan","point")},fade:"out"},
];

export const mission:Mission={id:"sideb",title:"Side B",hour:11,pay:60,opens:"Mango Records, which is suddenly for sale",call:"Meet Khan by the boxing ring",at:[72,-190,0],air:{wet:.35},song:"rain",
  dress:s=>{seated(s);s.put("gupta",84.6,-184.2,2.4,ring.y)},
  steps:[
    {film:sorry,end:s=>{s.song="";seated(s);s.put("gupta",80.35,-181.3,west,ring.y);if(!s.game.hero.ride)s.place(76.4,-182.6,.9)}},
    {mark:[74.6,-183.4,.9],uses:[],todo:s=>s.n.asked?"Climb into the ring":"Talk to Mrs. Gupta",goal:s=>s.n.asked?{...ring}:s.who("gupta"),
      begin:s=>{s.song="";seated(s);s.put("gupta",80.35,-181.3,west,ring.y)},
      spots:(s,g)=>s.n.asked?[]:talk("gupta","Talk to Mrs. Gupta",s=>{s.n.asked=1;for(let i=1;i<5;i++)s.say(`sideb-ask-${i}`,i===3?.5:.1)})(s,g),
      tick:(s,g)=>{const n=s.n;if(n.asked&&!n.up&&s.time>1&&s.due()<4){n.up=1;s.walk("gupta",83,-183.4,2)}return !!n.asked&&inRing(g.hero)&&s.quiet}},
    round,
    {film:letter,end:s=>{delete s.n.slow;coupe(s);s.act()}},
    ride,shift,{film:courier,end:s=>{s.act()}},list,
    {film:out,end:s=>{s.act();s.pose("khan")}},
  ]};
