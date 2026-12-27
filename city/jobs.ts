import type { Actor,Vehicle } from "./game.ts";
import { along,nearestAlong } from "./land.ts";
import { cash } from "./menu.ts";
import { mooring } from "./props.ts";
import { specs,speed } from "./ride.ts";
import type { Door } from "./rooms.ts";
import { clamp,type Point } from "./spatial.ts";
import { berth,doing,news } from "./back.ts";
import { labour,type Spot,type Town } from "./town.ts";

// Honest work. Each kind of job has somebody who gives it out and somewhere to go.
export type Kind="courier"|"taxi"|"boat"|"tow";
type Job={kind:Kind;stage:number;to:Point&{y?:number};name:string;pay:number;par:number;time:number;care:number;stops:(Point&{y?:number;name:string})[];hot:boolean;car:string;near:number;far:number;fare?:Actor;door?:Door;taker?:Actor;met?:boolean;waved?:boolean;hand?:number};
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const views=[{x:300,z:-250,name:"the end of the pier"},{x:352,z:120,name:"Palomar's yacht"},{x:392,z:88,name:"Lantern Light"}];
const jobless={courier:"Courier run",taxi:"Taxi fare",boat:"Boat trip",tow:"Car recovery"};
const thanks=["Finally! Thank you!","You are quick. Keep the change.","It is smaller than the picture."];
// A place next to a car: which side, how far along it, how far off the paint.
export const beside=(c:Vehicle,k:number,by:number,far:number)=>{const l=(specs[c.model].r+far)*k;return {x:c.x+Math.cos(c.yaw)*l+Math.sin(c.yaw)*by,z:c.z-Math.sin(c.yaw)*l+Math.cos(c.yaw)*by}};
const indoors=new Set(["suit","tourist","foodie","retiree","skater"]);
export class Jobs {
  town:Town;now?:Job;rung=-1;boxing=false;done=0;last="";
  // Whoever took the last parcel keeps it in their arms until nobody is looking.
  given?:Actor;home?:Door;woke=false;
  constructor(town:Town){this.town=town}
  get g(){return this.town.game}
  // Doors a fair way off, never the same one twice running, and only a place whose name is over one door.
  pick(at:Point,low:number,high:number,ok:(d:Door)=>boolean){const l=this.town.doors.filter(d=>ok(d)&&d.only&&d.name!==this.last&&gap(d,at)>low&&gap(d,at)<high),d=l[Math.floor(this.g.rng()*l.length)]??this.town.doors.find(ok)!;this.last=d.name;return d}
  // Nobody trusts a courier in somebody else's car.
  get honest(){const c=this.g.riding;return !c||!!c.mine||!!c.loan||c.keep}
  start(kind:Kind,at:Point=this.g.hero){
    const g=this.g,t=this.town,job:Job={kind,stage:0,to:at,name:"",pay:0,par:0,time:0,care:1,stops:[],hot:false,car:"",near:0,far:0};this.now=job;g.emit("start",g.hero,.6,"job");
    if(kind==="courier"){
      const first=!this.done,d=this.pick(at,first?160:230,first?380:620,o=>(o.building.style==="shop"||o.building.style==="deco"));job.hot=this.done%2===1;
      job.to=job.door=d;job.name=d.name;job.par=Math.round(gap(d,at)/11+16);job.pay=Math.round((45+gap(d,at)*.12)*(job.hot?1.6:1));
      if(job.hot)t.tell("This one is fragile. Drive it gently.");
    }else if(kind==="taxi"){
      // Only doors that look out on a road: a fare gets out in front, under the sign.
      const d=this.pick(at,300,760,o=>(o.building.style==="deco"||o.building.style==="shop")&&gap(g.world.street(o.x,o.z)!,o)<14),smart=t.games.best.cones!==undefined;job.to=job.door=d;job.name=d.name;job.hot=smart;job.par=Math.round(gap(d,at)/12+14);job.pay=Math.round((60+gap(d,at)*.13)*(smart?1.6:1));job.car=g.hero.ride;
      // The nearest passer-by wants a lift. With nobody about, a guest comes out of the door.
      const p=t.outside(()=>g.actors.filter(a=>!a.fixed&&!a.stay&&a.floor===undefined&&a.kind!=="goon"&&(a.state==="stroll"||a.state==="greet"||a.state==="chat")&&Math.abs(a.y-g.hero.y)<1.4&&gap(a,g.hero)<16).sort((a,b)=>gap(a,g.hero)-gap(b,g.hero))[0]??g.spare(a=>indoors.has(a.kind))??g.spare());if(!p){this.now=undefined;t.tell("Nobody wants a lift just now.");return}
      if(gap(p,g.hero)>16){const o=t.doors.reduce((a,b)=>gap(b,g.hero)<gap(a,g.hero)?b:a);Object.assign(p,{x:o.x,z:o.z,y:o.y+.07,vx:0,vy:0,vz:0,yaw:o.yaw})}
      job.fare=p;Object.assign(p,{stay:true,role:undefined,pal:undefined,look:undefined,axis:undefined});g.speak(p,"Taxi! Wait for me!",1.8);
    }else if(kind==="boat"){
      const c=g.vehicle("boat")!;if(g.hero.ride!==c.id&&!c.driver)g.put(c,mooring.x,mooring.z,mooring.yaw,0);c.loan=true;job.stops=views.map(v=>({...v,y:0}));job.to=job.stops[0];job.name=job.stops[0].name;job.pay=220;job.par=150;job.car=c.id;
      const p=g.actor("ferro")!;g.speak(p,"Three guests. Show them the sights!");
    }else{
      const roads=g.plan.tracks.filter(o=>o.way.traffic&&o.way.kind==="street"&&o.length>200),h=g.hero;let best:Vehicle|undefined;
      for(const c of g.cars)if(c.driver==="npc"&&specs[c.model].kind==="car"&&c.model!=="bus"&&(!best||Math.abs(gap(c,h)-190)<Math.abs(gap(best,h)-190)))best=c;
      if(!best||!roads.length){this.now=undefined;return}
      best.color="#9a6be0";best.keep=true;job.car=best.id;job.to=best;job.name="the purple car";job.pay=260;job.par=130;job.near=0;g.speak(g.actor("nana")!,"That one never belonged to him. Follow him till he stops.");
    }
  }
  stop(why=""){
    const g=this.g,j=this.now;if(!j)return;this.now=undefined;if(j.kind==="courier"){g.hero.clip=undefined;if(j.taker){j.taker.stay=false;j.taker.walk=12}}
    if(j.fare)this.out(j);
    if(j.kind==="tow"){const c=g.vehicle(j.car);if(c){c.keep=c.loan=false;if(c.driver==="npc")c.goal=undefined}}
    if(j.kind==="boat"){const c=g.vehicle("boat");if(c)c.loan=false}
    if(why){this.town.tell(why);g.emit("fail",g.hero,.4,"job")}
  }
  // Whoever paid gets out where there is room, on the side they are going to, and walks on to the door.
  out(j:Job){
    this.town.outside(()=>{
      const g=this.g,p=j.fare!,c=g.vehicle(j.car),d=j.to,q={x:d.x+Math.sin(j.door!.yaw)*1.3,z:d.z+Math.cos(j.door!.yaw)*1.3},there=gap(p,d)<45;
      if(c?.guest===p.id){
        c.guest=undefined;let best=Infinity;for(const k of [1,-1])for(const far of [.5,1.1])for(const by of [-.7,-2,1.4]){const at=beside(c,k,by,far),y=g.world.floor(at.x,at.z,c.y+.5),cost=(Math.abs(y-c.y)>.6?50:0)+(g.world.hit(at.x,at.z,.34,y+.1,1.6)?90:0)+(g.cars.some(o=>o!==c&&gap(o,at)<specs[o.model].spots.at(-1)!+1.6)?40:0)+gap(at,g.hero.ride?q:g.hero)*.1+far+Math.abs(by+.7)*.2;if(cost<best){best=cost;Object.assign(p,{x:at.x,z:at.z,y})}}
        p.yaw=Math.atan2(p.x-c.x,p.z-c.z);
      }
      const home=there?q:{x:p.x,z:p.z};Object.assign(p,{state:"stroll",stay:false,vx:0,vy:0,vz:0,home,goal:there?q:undefined,until:g.time+30,rest:undefined,walk:there?5:14,hush:g.time+4});
    });
  }
  // They come to the back door on their own two feet, and the clock starts when they sit.
  hail(j:Job,dt:number){
    const g=this.g,p=j.fare!,c=g.vehicle(j.car)!;j.near+=dt;if(gap(p,c)>70){this.stop("You drove off without your fare.");return}if(p.state==="down")return;
    const at=[1,-1].map(k=>beside(c,k,-.7,.45)).sort((a,b)=>gap(a,p)-gap(b,p))[0],slow=speed(c)<1.5,d=gap(at,p);
    if((slow||d>=.9)&&g.usher(p,c,"guest",at,2,slow&&j.near>7&&gap(p,c)<4.5)){j.stage=1;j.near=0;g.speak(p,j.name+", please!",2)}
  }
  // One speaks after the other: the hero finishes his line, and whatever he had left to say is forgotten.
  answer(a:Actor,text:string){
    const g=this.g,{crowd,zip}=g,wait=zip.said-g.time;crowd.later=crowd.later.filter(l=>l.a!==zip&&l.a!==a);a.said=a.hush=0;if(wait>0)crowd.later.push({t:zip.said+.15,a,text});else g.speak(a,text,2.2);
  }
  // Two people and a box. Whoever it is for walks up to him, and it goes from one pair of arms to the other.
  pass(j:Job,dt:number){
    const g=this.g,h=g.hero,p=j.taker;if(j.hand===undefined)return;j.hand+=dt;const near=g.riding?2.6:1.15;
    if(!p||p.state==="down"){j.hand=undefined;if(!p)this.settle();else this.town.tell("Wait until they are back on their feet.");return}
    const d=gap(p,h);if(d>7){j.hand=undefined;Object.assign(p,{state:"stroll",goal:undefined});return}
    if(j.hand<.35||d>near&&j.hand<.95){Object.assign(p,{state:"follow",pace:3.4,goal:{x:h.x+(p.x-h.x)/d*(near-.3),z:h.z+(p.z-h.z)/d*(near-.3)}});return}
    if(this.given)this.given.clip=undefined;this.given=p;this.home=j.door;this.settle();Object.assign(p,{state:"greet",until:g.time+2.4,goal:{x:h.x,z:h.z},clip:"carry",yaw:Math.atan2(h.x-p.x,h.z-p.z)});
  }
  // Fast and careful both pay.
  settle(line=""){
    const g=this.g,j=this.now!,quick=clamp((j.par*1.5-j.time)/(j.par*.5)),tip=Math.round(j.pay*.5*quick*j.care),all=Math.round(j.pay*(j.hot?j.care:1))+tip;this.stop();this.done++;
    g.cash+=all;g.emit("coin",g.hero,clamp(all/200,.4));this.town.tell(line||jobless[j.kind]+": "+cash(all)+(tip?", "+cash(tip)+" of it a tip.":"."));this.town.after=j.kind==="courier"||j.kind==="taxi"?{kind:j.kind,x:j.to.x,z:j.to.z,until:g.time+40}:undefined;return all;
  }
  // A round of pads: the score where every job has it, and at the end a word about it.
  get bout(){const g=this.town.games;return g.now==="box"&&!this.now&&!this.town.missions.now?"Hit a raised pad with {act} ("+g.score+" so far)":""}
  bell(){
    const t=this.town,{games:g}=t,l=g.last,over=l.id==="box"&&l.at!==this.rung,on=g.now==="box",out=this.boxing&&!on&&!over;this.boxing=on;if(t.missions.now||t.menu)return;if(out)t.tell("You left the ring. That round does not count.");if(!over)return;this.rung=l.at;
    t.open({title:l.score+(l.score===1?" hit":" hits"),text:l.score?(g.best.box===l.score?"Your best round yet.":"Your best is "+g.best.box+".")+" Mrs. Gupta pays "+cash(l.paid??0)+" and says the pads never felt a thing.":"Wait for a pad to come up, then hit it. Mrs. Gupta has all day.",rows:[{text:"Go again",act:()=>{t.close();g.rest=false;g.time=9}},{text:"Leave the ring",act:()=>t.close()}]});
  }
  // For the save: what is under way, and where he would wake up.
  get doing(){return doing(this.town)}
  berth(old?:Point){return berth(this.town,old)}
  words?:string[];
  // After a reload, in a line or two: where he is and what was dropped.
  wake(){const t=this.town;if(t.past){this.words=news(t,t.past);t.past=undefined}if(this.words?.length&&!t.note&&!this.g.hush)t.tell(this.words.shift()!)}
  get todo(){
    const j=this.now;if(!j)return "";
    if(j.kind==="courier")return (j.hot?"Fragile parcel for ":"Parcel for ")+j.name;
    if(j.kind==="taxi")return this.g.hero.ride!==j.car?"Get back in your car":j.stage?"Fare to "+j.name:"Wait for your fare to get in";
    if(j.kind==="boat")return this.g.hero.ride!==j.car?"Take Cap Ferro's boat":j.stage<3?"Slow down beside "+j.name:"Take them back to Cap Ferro";
    return j.stage===0?this.g.riding?"Stay close to the purple car until he stops":"Get some wheels and follow the purple car":j.stage===1?"Take the purple car":"Drive it to Nana Bolt";
  }
  get goal():(Point&{y?:number})|undefined{
    const j=this.now,g=this.g;if(!j)return;
    if(j.kind==="taxi"&&g.hero.ride!==j.car||j.kind==="boat"&&g.hero.ride!==j.car||j.kind==="tow"&&j.stage<2)return g.vehicle(j.car);
    if(j.kind==="taxi"&&!j.stage)return gap(j.fare!,g.hero)>14?j.fare:undefined;
    return j.to;
  }
  // Seconds left before the tip is gone.
  get left(){const j=this.now;if(this.bout)return Math.max(0,Math.ceil(30-this.town.games.time));return j&&!(j.kind==="tow"&&j.stage)?Math.max(0,Math.ceil(j.par*1.5-j.time)):-1}
  step(dt:number){
    this.bell();if(this.town.past||this.words?.length)this.wake();
    const j=this.now,g=this.g,h=g.hero,own=this.given;
    // Then they take it in with them, and the door shuts.
    if(own&&this.home&&own.state!=="down"&&g.time>own.until){
      const d=this.home,x=d.x-Math.sin(d.yaw)*1.6,z=d.z-Math.cos(d.yaw)*1.6;Object.assign(own,{state:"follow",clip:"carry",pace:1.7,goal:{x,z},stay:true});own.wait=0;
      if(gap(own,d)<.85||g.time>own.until+14&&g.flow.hidden(own.x,own.z,60,2)){g.emit("door",own,.5,"shop");Object.assign(own,{state:"stroll",goal:undefined,clip:undefined,stay:false,x:-440,z:400,y:0,vx:0,vz:0});this.given=this.home=undefined}
    }
    // Nobody gets up from a fall like that at once. A few hours go by, and somebody has looked after him.
    if(h.state==="tumble"&&h.ground&&h.stun>4&&!this.town.missions.now&&!j&&g.time-g.out>20)g.out=g.time;
    if(!this.woke&&g.time-g.out>2.6&&g.time-g.out<4){this.woke=true;const s=this.town.sky;s.hour=(s.hour+2)%24;g.flow.hour=s.hour;this.town.tell("You were out for two hours. Somebody put a jacket under your head.")}else if(g.time-g.out>8)this.woke=false;
    if(own&&(own.state==="down"||gap(own,h)>55||g.flow.hidden(own.x,own.z,30,2)&&gap(own,h)>12)){own.clip=undefined;this.given=undefined}
    if(g.riding?.burn&&g.riding.burn<dt*1.5)this.town.tell("Engine fire! Half the pull until it burns out.");
    if(!j)return;if(!g.city&&!(j.kind==="taxi"&&!j.stage))j.time+=dt;
    if(j.kind==="courier"){
      h.clip=h.state==="foot"&&h.ground?"carry":undefined;this.pass(j,dt);if(this.now!==j)return;
      // Whoever it is for has come to the door by the time he gets there.
      const d=j.door;if(d&&!j.met&&!g.city&&gap(d,h)<75&&g.flow.hidden(d.x,d.z,75,2)||d&&!j.met&&gap(d,h)<16){j.met=true;const p=g.spare(a=>indoors.has(a.kind));if(p){Object.assign(p,{x:d.x+Math.sin(d.yaw+Math.PI)*-.2,z:d.z+Math.cos(d.yaw+Math.PI)*-.2,y:d.y+.07,yaw:d.yaw,look:d.yaw,home:{x:d.x,z:d.z},walk:0,role:undefined,pal:undefined,stay:true,state:"stroll",goal:undefined});j.taker=p}}
      if(j.taker&&!j.waved&&gap(j.taker,h)<17){j.waved=true;g.crowd.pose(j.taker,"greet",2.4);g.speak(j.taker,"Is that for me?",1.8)}
    }
    for(const e of g.events)if(e.kind==="crash"&&g.riding&&gap(e,h)<4&&e.force>.12){const was=j.care;j.care=Math.max(0,j.care-e.force*.5);if(was>.5&&j.care<=.5&&(j.hot||j.fare))g.speak(g.zip,j.fare?"Sorry! Sorry!":"Careful with that!",1.6)}
    if(j.kind==="taxi"&&!g.city){
      const c=g.vehicle(j.car);if(!c||c.sunk){this.stop("Your fare swam home. No pay for that one.");return}
      if(h.ride!==c.id&&gap(c,h)>110){this.stop("Your fare got tired of waiting and got out.");return}
      if(!j.stage)this.hail(j,dt);return;
    }
    if(j.kind==="boat"&&j.stage<3){
      const c=g.vehicle(j.car)!;if(c.sunk){this.stop("The boat went down. No pay today.");return}
      if(h.ride===j.car&&gap(h,j.to)<34&&speed(c)<9){j.near+=dt;if(j.near>1.6){j.near=0;j.stage++;g.emit("cheer",h,.6);const s=j.stops[j.stage];if(s){j.to=s;j.name=s.name}else j.to=g.plan.spots.ferro}}else j.near=Math.max(0,j.near-dt);
    }
    if(j.kind==="tow"){
      const c=g.vehicle(j.car);if(!c||c.sunk){this.stop("The car is in the sea. Nana is not amused.");return}
      if(j.stage===0){
        const d=gap(c,h);
        // He runs along the streets, a bit faster than he should. While nobody is after him yet he takes his time.
        if(c.track&&!c.fuse){const t=c.track,s=nearestAlong(t,c).s,to=s+c.dir*22;if(to<4||to>t.length-4){c.goal=undefined;g.turn(c)}else{const p=along(t,to),l=t.way.width/4;const yaw=p.yaw+(c.dir<0?Math.PI:0);c.goal={x:p.x-Math.cos(yaw)*l,z:p.z+Math.sin(yaw)*l,v:d<60?19:d>150?4:12}}}
        j.near+=d<26?dt:0;j.far=d>240?j.far+dt:0;if(j.far>14){this.stop("He got away. Ask Nana for another.");return}
        if(j.near>(this.town.games.best.cones===undefined?10:6)){j.stage=1;const p=g.spare();c.goal=c.track=undefined;c.driver="";c.left=g.time;c.loan=true;c.vx*=.3;c.vz*=.3;if(p){Object.assign(p,{x:c.x+Math.cos(c.yaw)*2.2,z:c.z-Math.sin(c.yaw)*2.2,y:c.y,vx:0,vy:0,vz:0,state:"stroll"});g.speak(p,"Fine! Take it! It pulls left!",2.6)}}
      }else if(j.stage===1&&h.ride===j.car){j.stage=2;j.to=g.plan.spots.nana}
    }
  }
  spots():Spot[]{
    const g=this.g,j=this.now,h=g.hero,out:Spot[]=[];
    if(j){
      if(j.kind==="courier"&&j.hand===undefined)out.push({...j.to,r:3.4,ride:true,text:this.honest?"Hand over the parcel":"Not in a car that isn't yours",go:()=>{if(!this.honest)return;j.hand??=0;const p=j.taker;if(p&&p.state!=="down")this.answer(p,thanks[this.done%3])}});
      if(j.kind==="taxi"&&j.stage&&h.ride===j.car)out.push({...j.to,r:17,ride:true,text:"Let the fare out",go:()=>{const p=j.fare!;this.settle();p.said=0;g.speak(p,"Thanks! Keep the change.",2)}});
      if(j.kind==="boat"&&j.stage===3)out.push({...mooring,y:0,r:22,ride:true,text:"Let your guests off",go:()=>this.settle()});
      if(j.kind==="tow"&&j.stage===2&&h.ride===j.car)out.push({...j.to,r:12,ride:true,text:"Hand Nana the keys",go:()=>{const c=g.riding!;g.leave();this.settle();c.keep=c.loan=false;c.left=g.time-60}});
    }
    return out;
  }
}
labour.open=t=>new Jobs(t);
