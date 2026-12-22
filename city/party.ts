import type { Actor,Game } from "./game.ts";
import { alone } from "./crowd.ts";
import { props } from "./plan.ts";
import { angle,clamp,wrap,type Point } from "./spatial.ts";

const lively=["dancer","surfer","skater","influencer","kid","lifeguard","foodie","tourist","gym","retiree","mime","yogi"];
const words:[number,string,string][]=[[3,"moxie","You saved the pier, Zip!"],[5.7,"skeet","I bet on Duke. Twice."],[8.4,"ferro","Forty years. Best splash yet!"],[11.1,"nana","City's yours, dear. Break every record."],[13.9,"zip","Next stop: everywhere."]];
const stage=270,far=-250,hold=40,jetty={x:290.4,z:-237.5,y:.72},ladder={x:294.3,z:-237.5};
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
// The whole town turns up on the end of the pier. Some of it never leaves.
export class Party {
  game:Game;guests:Actor[]=[];spots=new Map<Actor,Point>();at?:Point;start=0;said=0;rain=0;shout=0;state:""|"waiting"|"rush"|"over"="";climb=0;home=false;
  constructor(game:Game){this.game=game}
  get size(){return this.game.small?14:28}
  // True while Zip is up on the roof of his car.
  get stand(){return !!this.game.stage}
  who(id:string){return this.game.actor(id)!}
  clear(x:number,z:number,r=.5){
    const g=this.game;if(x<246||x>279.4||z<-267.6||z>-232.4||g.world.floor(x,z,6)<5||g.world.hit(x,z,r,5.4,1.7,.5)||g.plan.parcels.some(p=>Math.hypot(p.x-x,p.z-z)<2.4))return false;
    for(const p of g.near(x,z))if(Math.hypot(p.x-x,p.z-z)<props[p.kind][0]+.6)return false;
    return !g.cars.some(c=>Math.abs(c.x-x)<9&&Math.abs(c.z-z)<9&&g.gap(c,{x,z})<r+.4);
  }
  // Two wings in front of the car, with the way home between them and the sea left open behind.
  ring(c:Point,n:number,taken:Point[]=[]){
    const g=this.game,all:[number,Point][]=[],out:Point[]=[];
    for(let x=-12;x<=12;x+=1.2)for(let z=-14;z<=14;z+=1.2){
      const p={x:c.x+x+(g.rng()-.5)*.7,z:c.z+z+(g.rng()-.5)*.7},d=gap(p,c),dx=p.x-c.x,side=Math.abs(p.z-c.z);
      if(d<6.5||d>14||side<(dx>-2?5+Math.max(0,dx)*.3:3.2)||!this.clear(p.x,p.z))continue;all.push([Math.abs(d-9)*.4+Math.max(0,dx+3)*.6+g.rng()*2,p]);
    }
    all.sort((a,b)=>a[0]-b[0]);for(const [,p] of all){if(out.length>=n)break;if(![...taken,...out].some(o=>gap(o,p)<1.25))out.push(p)}
    return out;
  }
  // The five who matter get the best places, a step in front of everybody else.
  front(c:Point){
    const out=new Map<Actor,Point>(),used:Point[]=[];
    for(const [id,x,z] of [["moxie",-5,-4.2],["skeet",-4.8,4.3],["nana",-2.8,-5.2],["ferro",-2.6,5.3]] as const){
      let best:Point={x:clamp(c.x+x,250,279),z:c.z+z},most=1e9;
      for(let i=-6;i<=6;i++)for(let k=-5;k<=5;k++){const p={x:c.x+x+i*.6,z:c.z+z+k*.6*Math.sign(z)},d=gap(p,c),q=Math.hypot(i,k);if(q<most&&d>5.2&&d<9.5&&(p.z-c.z)*z>0&&Math.abs(p.z-c.z)>4&&this.clear(p.x,p.z)&&!used.some(o=>gap(o,p)<1.5)){most=q;best=p}}
      used.push(best);out.set(this.who(id),best);
    }
    return out;
  }
  // Whoever is out of sight and in the mood.
  pickup(n:number,far=70){
    const h=this.game.hero,free=this.game.actors.filter(a=>!a.fixed&&!a.stay&&a.floor===undefined&&lively.includes(a.kind)&&a.state==="stroll"&&gap(a,h)>far);
    return free.map((a,i):[number,Actor]=>[lively.indexOf(a.kind)+i%7*1.3,a]).sort((a,b)=>a[0]-b[0]).slice(0,n).map(o=>o[1]);
  }
  put(a:Actor,x:number,z:number,yaw:number,y=5.3){Object.assign(a,{x,y,z,yaw,vx:0,vy:0,vz:0,goal:undefined,home:{x,z}});if(!a.fixed)Object.assign(a,{walk:0,axis:undefined,...alone,stay:true,hp:2,sore:0})}
  // The first of them line the rails before you get there.
  wait(){
    if(this.state)return;this.state="waiting";const west=-Math.PI/2,line:Point[]=[];for(let x=277;x>247;x-=2.6)for(const z of [-265.6,-234.6,-262.9])if(this.clear(x,z))line.push({x,z});
    ["moxie","nana","skeet","ferro"].forEach((id,i)=>{const p=line.splice(i%2,1)[0];if(p)this.put(this.who(id),p.x,p.z,west)});
    for(const a of this.pickup(Math.round(this.size*.45),100)){const p=line.shift();if(!p)break;this.put(a,p.x,p.z,west);a.state="cheer";a.until=1e9;this.guests.push(a)}
  }
  // Duke is in the air. Everybody runs.
  rush(){
    const g=this.game,h=g.hero;this.state="rush";this.start=g.time;this.said=this.rain=this.climb=0;this.shout=.6;this.at=undefined;
    for(const a of g.actors)if(!a.fixed&&a.state!=="drive"&&a.x>205&&a.x<281&&a.z<-231&&a.z>-269&&a.y>4&&!this.guests.includes(a)){Object.assign(a,{stay:true,walk:0,axis:undefined,...alone});this.guests.push(a)}
    this.pickup(this.size-this.guests.length,60).forEach((a,i)=>{this.put(a,Math.max(108,h.x-19-i*1.25),far+(i%2?1:-1)*(2.5+i%3*1.7),Math.PI/2);this.guests.push(a)});
    for(const a of this.guests){a.state="follow";a.goal={x:Math.min(h.x,stage),z:a.z}}
  }
  seat(c:Point){
    this.at={x:c.x,z:c.z};const front=this.front(c),spots=this.ring(c,this.size,[...front.values()]);this.spots=front;
    for(const a of front.keys())this.send(a,front.get(a)!,6.2);
    for(const p of spots){let best:Actor|undefined,d=1e9;for(const a of this.guests){if(this.spots.has(a))continue;const q=gap(a,p)+((a.z-c.z)*(p.z-c.z)<0?30:0);if(q<d){d=q;best=a}}if(!best)break;this.spots.set(best,p);this.send(best,p,7+this.game.rng()*1.6)}
  }
  send(a:Actor,p:Point,pace:number){a.home={...p};if(a.state==="down")return;a.state="follow";a.goal={...p};a.pace=pace}
  step(dt:number){
    if(this.state!=="rush"&&this.state!=="over")return;
    const g=this.game,h=g.hero,t=g.time-this.start,duke=this.who("duke");
    if(this.state==="rush"){
      if(!this.at&&(t>.7&&Math.hypot(h.vx,h.vz)<2||t>2.2))this.seat(h);
      while(this.said<words.length&&t>words[this.said][0]){const [,id,text]=words[this.said++];if(gap(h,this.at??h)<40)g.speak(this.who(id),text,2.5)}
      // Somebody up there is emptying his boot.
      if(t>1.1+this.rain*.9&&this.rain<8){const a=this.rain++*2.4,r=3.6+g.rng()*2.4;g.spill({x:clamp(h.x+Math.cos(a)*r,246,279),y:h.y+5,z:h.z+Math.sin(a)*r},50,0,0)}
      if(this.at)for(const [a,p] of this.spots)if(a.state==="follow"&&(gap(a,p)<1.4||t>12)){a.goal=undefined;if(a.fixed)a.state="still";else{const i=this.guests.indexOf(a);a.state=a.kind==="dancer"?"stroll":i%4?"cheer":"greet";a.until=this.start+hold}}
      if(t>this.shout){this.shout=t+(t<4?.7:2.5+g.rng()*2);const a=this.guests[Math.floor(g.rng()*this.guests.length)];if(a)g.crowd.react(a,"cheer",false)}
      if(t>hold||t>7&&gap(h,this.at??h)>45)this.clearout();
    }
    if(this.at)for(const id of ["moxie","skeet","nana","ferro"]){const a=this.who(id);if(a.state==="still"&&gap(a,h)<30)a.yaw+=wrap(angle(a,h)-a.yaw)*Math.min(1,dt*6)}
    this.wash(duke,t);
    // Back to the garage and the boat, once nobody is looking.
    if(this.state==="over"&&!this.home&&gap(h,{x:stage,z:far})>150){this.home=true;for(const id of ["nana","ferro"]){const s=g.plan.spots[id],a=this.who(id);if(gap(h,s)>60)this.put(a,s.x,s.z,s.yaw,g.world.floor(s.x,s.z,s.y+1));else this.home=false}}
  }
  // The dancers and Moxie keep it going. Everyone else has work.
  clearout(){
    this.state="over";let keep=this.game.small?5:9;const all=[...this.guests].sort((a,b)=>lively.indexOf(a.kind)-lively.indexOf(b.kind));
    for(const a of all){if(a.state==="follow"||a.state==="cheer"||a.state==="greet"){a.state="stroll";a.goal=undefined}if(keep-->0)continue;a.stay=false;a.walk=3}
    this.guests=all.filter(a=>a.stay);
  }
  // Duke swims to the jetty, hauls himself out and stays there.
  wash(d:Actor,t:number){
    if(d.state==="down"||this.climb>1)return;
    if(!this.climb){
      if(gap(d,ladder)>1.6&&t<26){d.state="follow";d.goal=ladder;d.pace=8.5;return}
      this.climb=1;Object.assign(d,{x:ladder.x,z:ladder.z,vy:9,vx:0,vz:0,state:"still",goal:undefined});this.game.emit("splash",d,.5);return;
    }
    if(d.vy>0&&d.y<jetty.y+.3)return;
    this.climb=2;Object.assign(d,{x:jetty.x+1.6,z:jetty.z,y:jetty.y+.2,vy:2.5,lift:0,yaw:-Math.PI/2,home:{x:jetty.x,z:jetty.z}});if(gap(d,this.game.hero)<60)this.game.speak(d,"My lawyers can't swim!",2.6);
  }
  // Come back tomorrow and they are still at it.
  settle(){
    const g=this.game,c={x:stage-4,z:far},y=5.3;this.state="over";this.climb=2;this.home=true;this.at=c;
    const front=this.front(c);for(const id of ["moxie","skeet"]){const a=this.who(id),p=front.get(a)!;this.put(a,p.x,p.z,angle(p,c),y)}
    const spots=this.ring(c,g.small?5:9,[...front.values()]);for(const a of this.pickup(spots.length,0)){const p=spots.pop()!;this.put(a,p.x,p.z,angle(p,c),y);this.guests.push(a)}
    this.put(this.who("duke"),jetty.x,jetty.z,-Math.PI/2,jetty.y);
  }
}
