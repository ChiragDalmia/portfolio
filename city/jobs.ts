import type { Actor,Vehicle } from "./game.ts";
import { along,nearestAlong } from "./land.ts";
import { cash } from "./menu.ts";
import { mooring } from "./props.ts";
import { specs,speed } from "./ride.ts";
import type { Door } from "./rooms.ts";
import { clamp,type Point } from "./spatial.ts";
import { labour,type Spot,type Town } from "./town.ts";

// Honest work. Each kind of job has somebody who gives it out and somewhere to go.
export type Kind="courier"|"taxi"|"boat"|"tow";
type Job={kind:Kind;stage:number;to:Point&{y?:number};name:string;pay:number;par:number;time:number;care:number;stops:(Point&{y?:number;name:string})[];hot:boolean;car:string;near:number;far:number;fare?:Actor;door?:Door;taker?:Actor;met?:boolean;waved?:boolean;hand?:number};
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const views=[{x:300,z:-250,name:"the end of the pier"},{x:352,z:120,name:"Palomar's yacht"},{x:392,z:88,name:"Lantern Light"}];
const jobless={courier:"Courier run",taxi:"Taxi fare",boat:"Boat trip",tow:"Car recovery"};
const indoors=new Set(["suit","tourist","foodie","retiree","skater"]);
export class Jobs {
  town:Town;now?:Job;done=0;last="";
  // Whoever took the last parcel keeps it in their arms until nobody is looking.
  given?:Actor;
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
      const d=this.pick(at,300,760,o=>o.building.style==="deco"||o.building.style==="shop"),smart=t.games.best.cones!==undefined;job.to=d;job.name=d.name;job.hot=smart;job.par=Math.round(gap(d,at)/12+14);job.pay=Math.round((60+gap(d,at)*.13)*(smart?1.6:1));job.car=g.hero.ride;
      const p=g.actors.filter(a=>!a.fixed&&!a.stay&&a.floor===undefined&&gap(a,g.hero)<60).sort((a,b)=>gap(a,g.hero)-gap(b,g.hero))[0];if(p){job.fare=p;g.actors=g.actors.filter(a=>a!==p);g.speak(g.zip,"Hop in!",1.6)}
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
    if(j.fare){Object.assign(j.fare,{x:g.hero.x+Math.cos(g.hero.yaw)*2.2,z:g.hero.z-Math.sin(g.hero.yaw)*2.2,y:g.hero.y,state:"stroll",goal:undefined});(g.city?.actors??g.actors).push(j.fare)}
    if(j.kind==="tow"){const c=g.vehicle(j.car);if(c){c.keep=c.loan=false;if(c.driver==="npc")c.goal=undefined}}
    if(j.kind==="boat"){const c=g.vehicle("boat");if(c)c.loan=false}
    if(why){this.town.tell(why);g.emit("fail",g.hero,.4,"job")}
  }
  // Two people and a box. Whoever it is for walks up to him, and it goes from one pair of arms to the other.
  pass(j:Job,dt:number){
    const g=this.g,h=g.hero,p=j.taker;if(j.hand===undefined)return;j.hand+=dt;const near=g.riding?2.6:1.15;
    if(!p||p.state==="down"){j.hand=undefined;if(!p)this.settle();return}
    const d=gap(p,h);if(d>7){j.hand=undefined;Object.assign(p,{state:"stroll",goal:undefined});return}
    if(d>near&&j.hand<3){Object.assign(p,{state:"follow",pace:1.7,goal:{x:h.x+(p.x-h.x)/d*(near-.3),z:h.z+(p.z-h.z)/d*(near-.3)}});return}
    const words=["Finally! Thank you!","You are quick. Keep the change.","It is smaller than the picture."][this.done%3];
    if(this.given)this.given.clip=undefined;this.given=p;this.settle();Object.assign(p,{state:"greet",until:g.time+2.4,goal:{x:h.x,z:h.z},clip:"carry",yaw:Math.atan2(h.x-p.x,h.z-p.z)});g.speak(p,words,2.2);
  }
  // Fast and careful both pay.
  settle(line=""){
    const g=this.g,j=this.now!,quick=clamp((j.par*1.5-j.time)/(j.par*.5)),tip=Math.round(j.pay*.5*quick*j.care),all=Math.round(j.pay*(j.hot?j.care:1))+tip;this.stop();this.done++;
    g.cash+=all;g.emit("coin",g.hero,clamp(all/200,.4));this.town.tell(line||jobless[j.kind]+": "+cash(all)+(tip?", "+cash(tip)+" of it a tip.":"."));this.town.after=j.kind==="courier"||j.kind==="taxi"?{kind:j.kind,x:j.to.x,z:j.to.z,until:g.time+40}:undefined;return all;
  }
  get todo(){
    const j=this.now;if(!j)return "";
    if(j.kind==="courier")return (j.hot?"Fragile parcel for ":"Parcel for ")+j.name;
    if(j.kind==="taxi")return this.g.hero.ride===j.car?"Fare to "+j.name:"Get back in your car";
    if(j.kind==="boat")return this.g.hero.ride!==j.car?"Take Cap Ferro's boat":j.stage<3?"Slow down beside "+j.name:"Take them back to Cap Ferro";
    return j.stage===0?this.g.riding?"Stay close to the purple car until he stops":"Get some wheels and follow the purple car":j.stage===1?"Take the purple car":"Drive it to Nana Bolt";
  }
  get goal():(Point&{y?:number})|undefined{
    const j=this.now,g=this.g;if(!j)return;
    if(j.kind==="taxi"&&g.hero.ride!==j.car||j.kind==="boat"&&g.hero.ride!==j.car||j.kind==="tow"&&j.stage<2)return g.vehicle(j.car);
    return j.to;
  }
  // Seconds left before the tip is gone.
  get left(){const j=this.now;return j&&!(j.kind==="tow"&&j.stage)?Math.max(0,Math.ceil(j.par*1.5-j.time)):-1}
  step(dt:number){
    const j=this.now,g=this.g,h=g.hero,own=this.given;if(own&&(own.state==="down"||gap(own,h)>55||g.flow.hidden(own.x,own.z,30,2)&&gap(own,h)>12)){own.clip=undefined;this.given=undefined}
    if(!j)return;if(!g.city)j.time+=dt;
    if(j.kind==="courier"){
      h.clip=h.state==="foot"&&h.ground?"carry":undefined;this.pass(j,dt);if(this.now!==j)return;
      // Whoever it is for has come to the door by the time he gets there.
      const d=j.door;if(d&&!j.met&&!g.city&&gap(d,h)<75&&g.flow.hidden(d.x,d.z,75,2)||d&&!j.met&&gap(d,h)<16){j.met=true;const p=g.spare(a=>indoors.has(a.kind));if(p){Object.assign(p,{x:d.x+Math.sin(d.yaw+Math.PI)*-.2,z:d.z+Math.cos(d.yaw+Math.PI)*-.2,y:d.y+.07,yaw:d.yaw,look:d.yaw,home:{x:d.x,z:d.z},walk:0,role:undefined,pal:undefined,stay:true,state:"stroll",goal:undefined});j.taker=p}}
      if(j.taker&&!j.waved&&gap(j.taker,h)<17){j.waved=true;g.crowd.pose(j.taker,"greet",2.4);g.speak(j.taker,"Is that for me?",1.8)}
    }
    for(const e of g.events)if(e.kind==="crash"&&g.riding&&gap(e,h)<4&&e.force>.12){const was=j.care;j.care=Math.max(0,j.care-e.force*.5);if(was>.5&&j.care<=.5&&(j.hot||j.fare))g.speak(g.zip,j.fare?"Sorry! Sorry!":"Careful with that!",1.6)}
    if(j.kind==="boat"&&j.stage<3){
      const c=g.vehicle(j.car)!;if(c.sunk){this.stop("The boat went down. No pay today.");return}
      if(h.ride===j.car&&gap(h,j.to)<34&&speed(c)<9){j.near+=dt;if(j.near>1.6){j.near=0;j.stage++;g.emit("cheer",h,.6);const s=j.stops[j.stage];if(s){j.to=s;j.name=s.name}else j.to=g.plan.spots.ferro}}else j.near=Math.max(0,j.near-dt);
    }
    if(j.kind==="tow"){
      const c=g.vehicle(j.car);if(!c||c.sunk){this.stop("The car is in the sea. Nana is not amused.");return}
      if(j.stage===0){
        const d=gap(c,h);
        // He runs along the streets, a bit faster than he should.
        if(c.track&&!c.fuse){const t=c.track,s=nearestAlong(t,c).s,to=s+c.dir*22;if(to<4||to>t.length-4){c.goal=undefined;g.turn(c)}else{const p=along(t,to),l=t.way.width/4;const yaw=p.yaw+(c.dir<0?Math.PI:0);c.goal={x:p.x-Math.cos(yaw)*l,z:p.z+Math.sin(yaw)*l,v:d<60?19:12}}}
        j.near+=d<26?dt:0;j.far=d>240?j.far+dt:0;if(j.far>14){this.stop("He got away. Ask Nana for another.");return}
        if(j.near>(this.town.games.best.cones===undefined?10:6)){j.stage=1;const p=g.spare();c.goal=c.track=undefined;c.driver="";c.left=g.time;c.loan=true;c.vx*=.3;c.vz*=.3;if(p){Object.assign(p,{x:c.x+Math.cos(c.yaw)*2.2,z:c.z-Math.sin(c.yaw)*2.2,y:c.y,vx:0,vy:0,vz:0,state:"stroll"});g.speak(p,"Fine! Take it! It pulls left!",2.6)}}
      }else if(j.stage===1&&h.ride===j.car){j.stage=2;j.to=g.plan.spots.nana}
    }
  }
  spots():Spot[]{
    const g=this.g,j=this.now,h=g.hero,out:Spot[]=[];
    if(j){
      if(j.kind==="courier"&&j.hand===undefined)out.push({...j.to,r:3.4,ride:true,text:this.honest?"Hand over the parcel":"Not in a car that isn't yours",go:()=>{if(this.honest)j.hand??=0}});
      if(j.kind==="taxi"&&h.ride===j.car)out.push({...j.to,r:17,ride:true,text:"Let the fare out",go:()=>this.settle()});
      if(j.kind==="boat"&&j.stage===3)out.push({...mooring,y:0,r:22,ride:true,text:"Let your guests off",go:()=>this.settle()});
      if(j.kind==="tow"&&j.stage===2&&h.ride===j.car)out.push({...j.to,r:12,ride:true,text:"Hand Nana the keys",go:()=>{const c=g.riding!;g.leave();this.settle();c.keep=c.loan=false;c.left=g.time-60}});
    }
    return out;
  }
}
labour.open=t=>new Jobs(t);
