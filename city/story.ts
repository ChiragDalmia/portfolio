import { along,nearestAlong } from "./land.ts";
import type { Actor,Game,Vehicle } from "./game.ts";
import { specs,speed } from "./ride.ts";
import { clamp,type Point } from "./spatial.ts";

// Zip delivers parcels. Duke Palomar has stolen the deed to Pelican Pier and
// flattens it at sunrise. Six jobs, one night, each a different verb.
type Result=boolean|"fail"|void;
export type Step={goal?:(s:Story)=>Point|undefined;begin?:(s:Story,g:Game)=>void;tick:(s:Story,g:Game,dt:number)=>Result;fail?:(s:Story,g:Game)=>void};
export type Mission={id:string;steps:Step[];hour:number;pay:number};
const near=(a:Point,b:Point,r:number)=>(a.x-b.x)**2+(a.z-b.z)**2<r*r;
const lead:Record<string,[string,string]>={moxie:["Moxie","surfer"],skeet:["Skeet","goon"],duke:["Duke","suit"],nana:["Nana Bolt","retiree"],ferro:["Cap Ferro","tourist"]};
export const chaseLine:[number,number][]=[[104,-320],[108,-297],[106,-262],[100,-215],[98,-186],[97,-150],[96,-96],[88,-58],[42,-50],[28,-20],[28,90],[28,215],[28,330],[10,350],[-80,350],[-90,235],[-90,125],[10,120],[28,60],[28,-120],[28,-290]];

export class Story {
  game:Game;index=0;step=0;time=0;flag=0;count=0;done=false;started=false;lines:[number,string,string][]=[];crew:Actor[]=[];chasers:Vehicle[]=[];boards=new Set<number>();open=false;party=0;lit=false;
  constructor(game:Game,index=0){
    this.game=game;this.index=clamp(index,0,missions.length);const {spots}=game.plan;
    const cast=(id:string,x:number,z:number,yaw:number,y?:number)=>{const [name,kind]=lead[id],a=game.person(id,name,kind,x,z,yaw,0,y);a.fixed=true;a.state="still";a.floor=undefined;game.actors.push(a);return a};
    cast("moxie",91.5,-344.5,2.6);cast("skeet",-300,480,0);cast("duke",spots.duke.x,spots.duke.z,spots.duke.yaw,spots.duke.y);
    cast("nana",spots.nana.x,spots.nana.z,spots.nana.yaw);cast("ferro",spots.ferro.x,spots.ferro.z,spots.ferro.yaw);
    if(this.index>=missions.length)this.finish();
  }
  get mission(){return missions[this.index] as Mission|undefined}
  get goal():Point|undefined{return this.started?this.mission?.steps[this.step]?.goal?.(this):undefined}
  // Duke waits at the foot of the tower.
  await(){const g=this.game,d=this.who("duke"),t=g.plan.spots.tower;Object.assign(d,{x:t.x-3,z:t.z-6,y:g.world.floor(t.x,t.z,3),home:{x:t.x,z:t.z}})}
  say(who:string,text:string,after=0){this.lines.push([this.time+after,who,text])}
  who(id:string){return this.game.actor(id)!}
  go(id:string){return this.game.vehicle(id)!}
  begin(){this.flag=this.count=0;this.time=0;this.lines=[];this.started=true;this.mission?.steps[this.step]?.begin?.(this,this.game)}
  update(dt:number){
    if(this.party)this.party+=dt;
    const m=this.mission;if(!m||this.done)return;
    if(!this.started)this.begin();
    this.time+=dt;
    for(let i=this.lines.length;i--;){const [t,id,text]=this.lines[i];if(this.time<t)continue;const a=this.game.actor(id);if(a)this.game.speak(a,text,2.4);this.lines.splice(i,1)}
    const s=m.steps[this.step],r=s.tick(this,this.game,dt);
    if(r==="fail"){this.game.emit("fail",this.game.hero);this.lines=[];s.fail?.(this,this.game);this.flag=0;this.time=0;return}
    if(!r)return;
    this.step++;
    if(this.step<m.steps.length){this.begin();return}
    this.release();this.game.cash+=m.pay;this.game.emit("win",this.game.hero,1,m.id);this.index++;this.step=0;
    if(this.index>=missions.length)this.finish();else this.begin();
  }
  finish(){this.done=true;this.started=false;this.party=1;this.lit=true;const gold=this.game.vehicle("gold");if(gold)gold.price=0}
  // Goons on foot and on wheels belong to one job and leave with it.
  goon(x:number,z:number,y?:number){const g=this.game,a=g.person("goon"+this.crew.length+"."+this.index,"Goon","goon",x,z,0,2,y);a.floor=undefined;a.hp=2;g.actors.push(a);this.crew.push(a);return a}
  tail(x:number,z:number,yaw:number,model="sedan"){const g=this.game,c=g.car("tail"+this.chasers.length+"."+this.index,model,x,z,yaw,"#24304a");c.driver="goon";this.chasers.push(c);return c}
  hunt(pace:number){
    const h=this.game.hero;
    this.chasers.forEach((c,i)=>{const d=Math.hypot(c.x-h.x,c.z-h.z),side=(i%2?1:-1)*2.4;
      c.goal={x:h.x+Math.cos(h.yaw)*side+h.vx*.25,z:h.z-Math.sin(h.yaw)*side+h.vz*.25,v:h.state==="ride"?clamp(Math.hypot(h.vx,h.vz)+(d>45?13:d<9?-1:5),14,specs[c.model].top*pace):d>16?16:0};
      if(d>190){const t=this.game.world.road(h.x-h.vx*2.4,h.z-h.vz*2.4);if(t&&Math.hypot(t.x-h.x,t.z-h.z)>40)Object.assign(c,{x:t.x,z:t.z,y:this.game.world.floor(t.x,t.z,t.y+1),yaw:t.yaw,vx:0,vz:0})}});
  }
  release(){
    const g=this.game;g.actors=g.actors.filter(a=>!this.crew.includes(a));this.crew=[];
    for(const c of this.chasers){if(g.hero.ride===c.id){c.driver="hero";continue}c.driver="";c.goal=undefined;c.left=g.time;c.home={x:c.x,y:c.y,z:c.z,yaw:c.yaw}}this.chasers=[];
  }
  // Something with wheels, close by, that nobody will miss.
  wheels(){
    const h=this.game.hero;let best:Vehicle|undefined,d=1e9;
    for(const c of this.game.cars){const k=specs[c.model].kind;if(k==="boat"||k==="plane"||c.price||c.driver&&c.driver!=="npc"||c.y>9)continue;const q=Math.hypot(c.x-h.x,c.z-h.z)*(c.id==="first"?.6:1)+speed(c)*6;if(q<d){d=q;best=c}}
    return best;
  }
  // Whatever the job needs turns up on the nearest road, pointing the right way.
  bring(id:string,way:string,turn=0,ahead=14){
    const g=this.game,c=this.go(id),h=g.hero,t=g.plan.tracks.find(o=>o.way.id===way)!,p=along(t,nearestAlong(t,h).s);p.yaw+=turn;
    Object.assign(c,{x:p.x+Math.sin(p.yaw)*ahead,z:p.z+Math.cos(p.yaw)*ahead,yaw:p.yaw,vx:0,vy:0,vz:0,spin:0,ground:true});c.y=g.world.floor(c.x,c.z,p.y+1);g.emit("rescue",c);
  }
  // A new visit starts where the last job left off, beside whatever it needs.
  resume(){
    const at=[undefined,[-100,-128,-1.57],[-262,384,3.14],[112,384,0],[352,186,-1.57],[38,150,0],[196,-250,-1.57]][this.index] as number[]|undefined;if(!at)return;
    const h=this.game.hero;h.x=at[0];h.z=at[1];h.yaw=at[2];h.y=this.game.world.floor(at[0],at[1],7);
    if(this.index===5)this.await();
    if([1,2,5].includes(this.index)){const c=this.go(this.index===1?"first":"gold"),q=this.game.world.road(h.x,h.z)!;Object.assign(c,{x:q.x,z:q.z,y:this.game.world.floor(q.x,q.z,q.y+1),yaw:h.yaw,price:0})}
  }
}
const arrive=(id:string,r:number,car?:string,text:[string,string,number][]=[]):Step=>({
  goal:s=>{const h=s.game.hero;return car&&h.ride!==car&&!s.go(car).driver?s.go(car):s.game.plan.spots[id]},
  begin:s=>text.forEach(([who,line,t])=>s.say(who,line,t)),
  tick:(s,g)=>{const h=g.hero;if(s.chasers.length)s.hunt(.92);return near(h,g.plan.spots[id],r)&&(!car||h.ride===car)},
});
const board=(id:string):Step=>({goal:s=>s.go(id),tick:(_,g)=>g.hero.ride===id});
const beat=(seconds:number,text:[string,string,number][]):Step=>({begin:s=>text.forEach(([w,l,t])=>s.say(w,l,t)),tick:s=>s.time>seconds});

export const missions:Mission[]=[
  // Chase: Skeet snatches the parcel on the beach.
  {id:"snatch",hour:17.6,pay:250,steps:[
    {begin:(s,g)=>{
      const k=s.who("skeet"),c=g.car("skeet","moto",101,-368,.02,"#24304a");c.driver="skeet";c.keep=true;c.vz=26;c.goal={x:98.5,z:-346,v:24};k.x=c.x;k.z=c.z;s.say("moxie","Zip! The parcel's here!",.05);
    },tick:(s,g)=>{
      const c=s.go("skeet"),h=g.hero;
      if(!s.flag){c.goal={x:h.x+3.1,z:h.z+2,v:23};if(near(c,h,4.4)||s.time>1.6){s.flag=1;s.count=s.time;g.emit("hit",{x:h.x,y:h.y+1.2,z:h.z},.35,"snatch");s.say("skeet","Mine now, Zip!");s.say("moxie","Take my bike! GO!",.9);c.goal={x:chaseLine[0][0],z:chaseLine[0][1],v:17}}}
      else return s.time>s.count+.9;
    }},
    {goal:s=>s.game.hero.state==="ride"?s.go("skeet"):s.wheels(),begin:s=>{s.count=0},tick:(s,g,dt)=>{
      const c=s.go("skeet"),h=g.hero,d=Math.hypot(c.x-h.x,c.z-h.z);
      if(near(c,{x:chaseLine[s.count][0],z:chaseLine[s.count][1]},9))s.count=(s.count+1)%chaseLine.length;
      const [x,z]=chaseLine[s.count],riding=h.state==="ride";
      // Skeet shows off until you mount up, then slowly runs out of road.
      s.flag+=riding?dt:0;const tired=clamp((s.flag-9)/26);
      c.goal={x,z,v:riding?clamp((riding?Math.hypot(h.vx,h.vz):0)+(d<16?5-tired*13:d>60?-16:-2-tired*7),15,50):d>38?3:12};
      if(riding&&s.time>4&&s.lines.length===0&&g.time>s.who("skeet").hush&&d<40)s.say("skeet",["Too slow, Zip!","Nice bike. Shame.","Duke pays better!","You brake like Nana!"][Math.floor(g.rng()*4)]);
      if(d<(riding?3.1:2)&&s.flag>1.5||riding&&s.flag>4&&g.gap(c,h)<1.3||c.crash>.8&&d<14&&s.flag>6){
        c.driver="";c.goal=undefined;c.left=g.time;const k=s.who("skeet");Object.assign(k,{x:c.x,z:c.z,y:c.y+1,vx:c.vx*.6,vz:c.vz*.6,vy:6});g.fell(k,1.6);g.emit("crash",c,.7,"moto");g.emit("coin",c);return true;
      }
      return d>230?"fail":false;
    },fail:(s,g)=>{
      const p=g.world.road(g.hero.x+Math.sin(g.view)*45,g.hero.z+Math.cos(g.view)*45),c=s.go("skeet");if(!p)return;
      Object.assign(c,{x:p.x,z:p.z,y:g.world.floor(p.x,p.z,p.y+1),yaw:p.yaw,vx:0,vz:0,vy:0});s.say("skeet","Lost? I'm over here!",.4);
      let best=1e9;chaseLine.forEach(([x,z],i)=>{const d=(x-p.x)**2+(z-p.z)**2;if(d<best){best=d;s.count=i}});
    }},
    beat(3.6,[["skeet","Okay! It's the pier's deed!",.5],["skeet","Duke flattens it at sunrise!",2.5]]),
  ]},
  // Theft: take the gold car off the top of Sugar Hill.
  {id:"gold",hour:18.3,pay:500,steps:[
    {goal:s=>s.go("gold"),begin:s=>{s.say("skeet","He's up on Sugar Hill!",.6)},tick:(s,g)=>{
      if(!s.flag&&near(g.hero,s.who("duke"),46)){s.flag=1;s.say("duke","That pier? Parking. By sunrise.")}
      return g.hero.ride==="gold";
    }},
    {...arrive("garage",9,"gold"),begin:(s,g)=>{
      s.say("duke","MY CAR! Get that courier!");const r=g.plan.tracks.find(t=>t.way.id==="loop")!,c=nearestAlong(r,{x:-404,z:20});
      for(const [i,off] of [-26,30,62].entries()){const p=along(r,c.s+off);s.tail(p.x+(i-1)*3,p.z,p.yaw,["sedan","coupe","sedan"][i])}
    }},
    beat(3,[["nana","Palomar's car? Oh, I'm grinning.",.2]]),
  ]},
  // Demolition: his face is on five billboards downtown.
  {id:"signs",hour:19.2,pay:750,steps:[
    {goal:s=>{let best:Point|undefined,d=1e9;for(let i=0;i<5;i++){if(s.boards.has(i))continue;const p=s.game.plan.spots["board"+i],q=(p.x-s.game.hero.x)**2+(p.z-s.game.hero.z)**2;if(q<d){d=q;best=p}}return best},
      begin:s=>{s.boards.clear();s.say("nana","Now wreck his ugly billboards!",.1)},tick:(s,g)=>{
        const c=g.riding??g.hero,v=Math.hypot(c.vx,c.vz);
        for(let i=0;i<5;i++){const p=g.plan.spots["board"+i];if(s.boards.has(i)||!near(c,p,4.6)||v<4.5&&!(g.hero.swing>.2))continue;
          s.boards.add(i);g.emit("blast",{x:p.x,y:p.y+3,z:p.z},.7,"board"+i);g.cash+=100;
          if(s.boards.size===2){const q=g.world.road(c.x-Math.sin(g.hero.yaw)*55,c.z-Math.cos(g.hero.yaw)*55);if(q)for(const k of [-1,1])s.tail(q.x+k*3,q.z,q.yaw,k>0?"coupe":"sedan")}}
        if(s.chasers.length)s.hunt(.86);return s.boards.size===5;
      }},
  ]},
  // Boarding: the real deed is in the safe on the yacht.
  {id:"yacht",hour:20.1,pay:1000,steps:[
    {...arrive("ferro",9),tick:(s,g)=>{s.hunt(.8);return near(g.hero,g.plan.spots.ferro,9)}},
    {goal:s=>s.game.hero.state==="ride"&&specs[s.game.riding!.model].kind==="boat"?s.game.plan.spots.yacht:s.go("boat"),begin:(s,g)=>{
      s.release();s.say("ferro","Deed's aboard his yacht. Go!");const y=g.plan.spots.deck;for(const [x,z] of [[-3,0],[3,4],[-3,9],[2,-4]])s.goon(y.x+x,y.z+z,2.7);
    },tick:(s,g)=>near(g.hero,g.plan.spots.yacht,8)||g.hero.y>1.8&&near(g.hero,g.plan.spots.deck,16)},
    {goal:s=>s.crew.find(a=>a.hp>0)??s.game.plan.spots.deck,begin:s=>{const a=s.crew[0];if(a)s.game.speak(a,"Hey! Private party!")},tick:(s,g)=>{
      const h=g.hero;for(const a of s.crew){if(a.hp>0&&a.state==="stroll"&&Math.hypot(a.x-h.x,a.z-h.z)<13&&h.y>1.8){a.state="fight";a.until=g.time+30}if(a.hp>0&&a.y<0){a.hp=0;g.fell(a,9);g.emit("splash",a,.7)}if(a.hp<=0&&a.state==="down")a.until=g.time+9}
      return s.crew.every(a=>a.hp<=0);
    }},
    {goal:s=>s.game.plan.spots.safe,tick:(s,g)=>{const p=g.plan.spots.safe;if(near(g.hero,p,2.6)&&g.hero.y>4.6){s.open=true;g.emit("blast",{x:p.x,y:p.y+1,z:p.z},.4,"safe");return true}return false}},
  ]},
  // Skydive: tell the whole city from the top of Crown Tower.
  {id:"tower",hour:21.3,pay:1500,steps:[
    board("wings"),
    {goal:s=>s.game.hero.state==="foot"&&s.game.hero.y<90?s.go("wings"):s.game.plan.spots.roof,tick:(s,g,dt)=>{const p=g.plan.spots.roof,h=g.hero;
      s.count=h.state==="foot"&&h.y<90&&!near(h,s.go("wings"),70)?s.count+dt:0;if(s.count>1.2){s.count=0;s.bring("wings","strip",Math.PI)}
      if(!s.flag&&h.state==="ride"&&h.y>p.y&&near(h,p,120)){s.flag=1;s.say("ferro","Jump! Aim for the red!")}
      return near(h,p,17)&&h.y>p.y-1&&h.state!=="ride"&&h.ground},
    },
    {goal:s=>s.game.plan.spots.roof,begin:(s,g)=>{s.lit=true;g.emit("blast",g.plan.spots.roof,1,"sign");g.emit("cheer",g.hero);s.await()},tick:s=>s.time>1.6},
  ]},
  // Race: first one to the end of the pier keeps it.
  {id:"race",hour:29.6,pay:5000,steps:[
    {goal:s=>s.who("duke"),tick:(s,g)=>near(g.hero,s.who("duke"),11)&&g.hero.y<8},
    {goal:s=>s.game.hero.state==="ride"?s.game.plan.spots.pierEnd:s.wheels(),begin:(s,g)=>{
      const c=g.vehicle("duke")??g.car("duke","comet",28,150,Math.PI,"#ffc22e"),t=g.plan.spots.tower;c.keep=true;Object.assign(c,{x:33,z:t.z-14,y:g.world.floor(33,t.z-14,3),yaw:Math.PI,vx:0,vz:0,driver:"duke"});
      const near=g.cars.find(o=>o.id==="gold")!;if(g.hero.ride!=="gold"&&Math.hypot(near.x-t.x,near.z-t.z)>60)Object.assign(near,{x:23,z:t.z-8,y:g.world.floor(23,t.z-8,3),yaw:Math.PI,vx:0,vz:0,vy:0,driver:"",left:0});
      s.say("duke","Race me to the pier, mailbag!");
    },tick:(s,g)=>{
      const c=s.go("duke"),h=g.hero,path=[[28,60],[28,-120],[28,-205],[34,-240],[56,-250],[150,-250],[262,-250]] as [number,number][];
      if(!s.flag&&(h.state==="ride"||s.time>6))s.flag=s.time;
      if(near(c,{x:path[s.count][0],z:path[s.count][1]},s.count>2?7:14)&&s.count<path.length-1)s.count++;
      // Duke drives to be beaten, but never kindly.
      const own=nearTo(c),you=nearTo(h),v=h.state==="ride"?Math.hypot(h.vx,h.vz):20,to=path[s.count];
      c.goal=s.flag?{x:to[0],z:to[1],v:s.count>2&&s.count<5?20:clamp(own<you-20?v*.8:v*.97+3,24,58)}:{x:c.x,z:c.z-3,v:0};
      if(near(h,g.plan.spots.pierEnd,17)&&h.y>4)return true;
      return own<14&&s.count===path.length-1?"fail":false;
    },fail:(s,g)=>{
      s.count=0;const c=s.go("duke"),t=g.plan.spots.tower,r=g.riding;Object.assign(c,{x:33,z:t.z-14,y:g.world.floor(33,t.z-14,3),yaw:Math.PI,vx:0,vz:0,vy:0});
      const m=r??g.hero;Object.assign(m,{x:23,z:t.z-8,y:g.world.floor(23,t.z-8,3),yaw:Math.PI,vx:0,vz:0,vy:0});s.say("duke","Again? I love winning!",.3);
    }},
    {begin:(s,g)=>{
      const c=s.go("duke"),d=s.who("duke");Object.assign(c,{x:232,z:-250,y:5.4,yaw:Math.PI/2,vx:46,vz:3,vy:0,driver:"",goal:undefined,left:g.time});Object.assign(d,{x:285,z:-247,y:12,vx:15,vz:0,vy:13});g.fell(d,7);
      g.emit("blast",{x:282,y:6,z:-248},1,"duke");g.emit("cheer",g.hero);const m=s.who("moxie");Object.assign(m,{x:256,z:-245,y:5.3,home:{x:256,z:-245}});g.speak(d,"THIS WAS ITALIAN LEATHER!",2.6);s.say("moxie","You saved the pier, Zip!",2);
    },tick:s=>s.time>4.4},
  ]},
];
const nearTo=(p:Point)=>Math.hypot(p.x-262,p.z+250);
