import type { Game,Vehicle } from "../game.ts";
import { specs,speed } from "../ride.ts";
import { clamp,wrap,type Point } from "../spatial.ts";
import { gap } from "./kit.ts";

// The other driver in the other car just like yours. He comes up behind, draws level, has a look at you, leans, and gets it wrong.
// He is only ever as quick as you are and a little bit more, and everything he does can be seen coming.
export type Duel="far"|"mirror"|"level"|"look"|"wind"|"lean"|"off"|"pass"|"brake"|"gate"|"last"|"out";
const ease=(k:number,dt:number)=>1-Math.exp(-k*dt);
// What gives way when a car leaves the road, best first.
const soft=["stall","hydrant","cafe","crate","bench","meter","bin","chair","barrel"];
export class Double {
  game:Game;mood:Duel="far";t=0;side=1;tries=0;hits=0;misses=0;boxed=0;touch=0;most:number;aim?:Point;seen=0;trace:Point[]=[];closest=9;big=false;open=false;square=0;pace=0;way:Point={x:0,z:0};
  // `most` is how many goes he has at it before he runs out of road.
  constructor(game:Game,most=5){this.game=game;this.most=most}
  turn(mood:Duel){this.mood=mood;this.t=0}
  // The side of you nearer the middle of the road, so that he pushes towards the edge.
  flank(rx:number,rz:number){const g=this.game,h=g.hero,p=g.world.street(h.x,h.z),l=p?(p.x-h.x)*rx+(p.z-h.z)*rz:0;return Math.abs(l)>1.4&&Math.abs(l)<14?Math.sign(l):g.rng()<.5?-1:1}
  // Something that will make a noise, on the edge of the road a little way ahead of him.
  trap(c:Vehicle,fx:number,fz:number){
    let best:Point|undefined,cost=1e9;for(const p of this.game.plan.props){const k=soft.indexOf(p.kind);if(k<0||this.game.gone.has(p)||Math.abs(p.x-c.x)>75||Math.abs(p.z-c.z)>75)continue;const f=(p.x-c.x)*fx+(p.z-c.z)*fz,l=Math.abs((p.x-c.x)*fz-(p.z-c.z)*fx);if(f<30||f>70||l>14||l<3)continue;const n=k*9+Math.abs(f-46);if(n<cost){cost=n;best=p}}
    return best;
  }
  // Everything on one go, at something that will make a noise.
  dare(c:Vehicle,fx:number,fz:number){this.aim=this.trap(c,fx,fz)??{x:c.x+fx*46-fz*this.side*15,z:c.z+fz*46+fx*this.side*15};this.turn("last")}
  // Far behind and out of sight is where rubber bands live. He is put back on the road you have just used, thirty metres down it.
  band(c:Vehicle){
    const g=this.game,h=g.hero,v=Math.hypot(h.vx,h.vz),i=this.trace.findLastIndex(p=>gap(p,h)>31),p=this.trace[i],n=this.trace[i+1];
    if(!p||!n||gap(p,h)>64||!g.flow.hidden(c.x,c.z,80,20)||!g.flow.hidden(p.x,p.z,80,20)||g.cars.some(o=>o!==c&&gap(o,p)<6))return;
    const yaw=Math.atan2(n.x-p.x,n.z-p.z),{driver,mate}=c,w=Math.max(16,v+3);g.put(c,p.x,p.z,yaw,g.world.floor(p.x,p.z,h.y+1.5)).driver=driver;c.mate=mate;c.vx=Math.sin(yaw)*w;c.vz=Math.cos(yaw)*w;this.t=0;
  }
  note(){const g=this.game,h=g.hero,l=this.trace.at(-1);if(g.tick%10===0&&h.ground&&(!l||gap(l,h)>2.5)){this.trace.push({x:h.x,z:h.z});if(this.trace.length>40)this.trace.shift()}}
  // Before it starts he is only two headlights in the mirror.
  follow(c:Vehicle,dt:number){
    const g=this.game,d=gap(c,g.hero);this.note();this.t+=dt;c.harm=0;c.daze=Math.min(c.daze,.35);if(d<46&&speed(c)>6)this.t=Math.min(this.t,1);
    g.pursue(c,0,d>30?Math.min(58,g.pace+12):d>17?Math.max(9,g.pace+3):Math.max(0,g.pace-3));if(this.t>1.8)this.band(c);
  }
  // One tick. Answers with what just happened, for whoever has something to say about it.
  step(c:Vehicle,dt:number):Duel|"hit"|"miss"|""{
    const g=this.game,h=g.hero,own=g.riding,v=Math.hypot(h.vx,h.vz),fast=v>7&&h.state==="ride",fx=fast?h.vx/v:Math.sin(h.yaw),fz=fast?h.vz/v:Math.cos(h.yaw),rx=fz,rz=-fx,dx=c.x-h.x,dz=c.z-h.z,f=dx*fx+dz*fz,l=dx*rx+dz*rz,d=Math.hypot(dx,dz),top=specs[c.model].top*1.28,was=this.mood;
    this.t+=dt;c.daze=Math.min(c.daze,.35);c.harm=0;this.note();
    if(this.mood==="out"){c.goal={x:c.x+Math.sin(c.yaw)*4,z:c.z+Math.cos(c.yaw)*4,v:0};if(c.ground){const k=Math.exp(-2.6*dt);c.vx*=k;c.vz*=k}return ""}
    // Stop, or climb out, and he stops across your nose. Long enough and it is a wrap, though a wall met before he has had a go counts for half.
    const still=v<4||h.state!=="ride";this.boxed=clamp(this.boxed+(still&&d<13?this.tries?dt:dt*.5:-dt),0,9);
    if(still&&d<45&&this.mood!=="gate"){const at={x:h.x+fx*6.5,z:h.z+fz*6.5};c.goal={...at,v:gap(c,at)>4?13:0};if(gap(c,at)<5){const k=ease(4,dt);c.vx-=c.vx*k;c.vz-=c.vz*k}if(this.mood!=="last")this.turn("off");return ""}
    if(this.mood==="last"&&this.aim){
      // The big one. He cuts across in front with a coat of paint to spare, and keeps going.
      const a=this.aim,to=Math.hypot(a.x-c.x,a.z-c.z)||1,w=Math.max(24,Math.min(top,v+9));c.goal={...a,v:w};this.push(c,(a.x-c.x)/to*w,(a.z-c.z)/to*w,5,dt);
      if(to<3||this.t>2.6||c.crash>.12&&this.t>.4){c.vx*=.35;c.vz*=.35;c.spin=5*this.side;this.turn("out");return "out"}return "";
    }
    if(d>48||Math.abs(c.y-h.y)>4){
      if(this.mood!=="far")this.turn("far");g.pursue(c,0,Math.min(top,v+13));if(this.t>1.6||d>90&&this.t>.5)this.band(c);return "";
    }
    // Where he wants to be: so far in front, so far to the side.
    let F=0,L=0,quick=5,out:Duel|"hit"|"miss"|""="";
    switch(this.mood){
      case "far":this.side=this.flank(rx,rz);this.turn("mirror");break;
      case "mirror":F=-11;L=this.side*3.4;if(Math.abs(f-F)<5&&this.t>.5||this.t>3)this.turn("level");break;
      case "level":F=4.2;L=this.side*4;if(Math.abs(f-F)<1.6&&Math.abs(l-L)<1){this.turn("look");out="look"}else if(this.t>7)this.turn("mirror");break;
      case "look":F=3.4;L=this.side*3.6;if(this.t>1.25){if(++this.tries>this.most){this.dare(c,fx,fz);out="last"}else{this.big=this.tries===2;this.turn("wind");out="wind";if(this.big)g.emit("honk",c,1,c.model)}}break;
      // He swings out first. That is the moment to brake, or to go. The second time he leans on the horn, takes twice the run at it, and means it.
      case "wind":F=this.big?1.6:3;L=this.side*(this.big?7:5.4);quick=9;if(this.t>(this.big?.8:.42)){this.turn("lean");this.touch=0;this.closest=9}break;
      case "lean":{F=clamp(f,.4,2.2);L=-this.side*(this.touch?.6:3.4);quick=this.touch?this.big?8:3.5:this.big?13:10;this.closest=Math.min(this.closest,Math.hypot(Math.max(0,Math.abs(f)-3.6),Math.max(0,Math.abs(l)-1.96)));
        // The big one is half a second of being carried across a lane, tail first. The wheel still works, and is worth using.
        if(own&&this.big&&this.touch){const now=-this.side*(own.vx*rx+own.vz*rz),k=Math.max(0,7-now)*ease(14,dt);this.touch+=dt;if(own.ground){own.vx-=rx*this.side*k;own.vz-=rz*this.side*k;own.spin-=this.side*dt*5;own.drift=1}if(this.touch>.45)this.turn("off")}
        else if(own&&Math.abs(l)<2.22&&Math.abs(f)<3.5&&Math.sign(l)===this.side){
          const kick=this.big?8:3.4;if(!this.touch){this.hits++;own.vx-=rx*this.side*kick;own.vz-=rz*this.side*kick;own.vx*=.97;own.vz*=.97;g.emit("crash",{x:(c.x+h.x)/2,y:h.y+.6,z:(c.z+h.z)/2},this.big?.6:.3,c.model);out="hit"}
          this.touch+=dt;if(own.ground)own.spin-=this.side*dt*5.2;if(this.touch>.62){this.turn("off")}
        }else if(this.touch)this.turn("off");else if(this.t>1||Math.sign(l)!==this.side&&Math.abs(l)>2){this.misses++;out="miss";this.side*=-1;this.turn("off")}break}
      case "off":F=!this.big&&this.misses+this.hits&1?-9:10;L=this.side*4.6;if(this.t>1.1)this.turn(f>5||this.big?"pass":"mirror");break;
      case "pass":F=this.big?24:15;L=0;if(this.big?f>18&&Math.abs(l)<2.4||this.t>7:f>12&&Math.abs(l)<2||this.t>2.4){out=this.big&&f>12?"gate":"brake";this.big=false;this.square=Math.atan2(fx,fz)+Math.PI/2*(wrap(c.yaw-Math.atan2(fx,fz))<0?-1:1);this.way={x:fx,z:fz};this.pace=v;this.touch=0;this.open=false;this.turn(out)}break;
      // Then he turns broadside and slows the whole road down, keeping to the middle of your windscreen. There is room either side for anybody who
      // steers round early, and he stops sliding along with whoever backs off. Whoever sits against his door for four seconds has lost.
      case "gate":{
        const k=ease(this.t<.4?9:22,dt),w=this.pace*Math.exp(-this.t*1.25)*+(this.t<3),q=clamp(-l*4,-7,7)*clamp(w/8,.45,1)*+!this.open;if(this.t>.8&&h.vx*this.way.x+h.vz*this.way.z<-.6)this.open=true;
        // A door is a door: into the side of him there is not much speed left over.
        if(own&&!this.touch&&f>0&&f<4.8&&Math.abs(l)<3.2){this.touch=1;const n=Math.min(1,12/Math.max(1,v));own.vx*=n;own.vz*=n}
        c.goal={x:c.x+Math.sin(c.yaw)*6,z:c.z+Math.cos(c.yaw)*6,v:0};c.vx+=(this.way.x*w+rx*q-c.vx)*k;c.vz+=(this.way.z*w+rz*q-c.vz)*k;c.yaw+=wrap(this.square-c.yaw)*ease(5,dt);c.spin=0;
        // Leaned on with the foot down, he gives up his place and rolls on out of the way.
        if(this.touch&&own&&g.pace<4&&this.t>1.6&&(this.touch+=dt)>2){const p=ease(3,dt);c.vx+=(Math.sin(c.yaw)*8-c.vx)*p;c.vz+=(Math.cos(c.yaw)*8-c.vz)*p}
        if(f<-3||this.t>9||d>40&&this.t>3)this.turn("mirror");return ""}
      case "brake":F=-4;L=0;quick=2;{const k=ease(3.2,dt);c.goal={x:c.x+fx*20,z:c.z+fz*20,v:v*.5};c.vx+=(h.vx*.5-c.vx)*k;c.vz+=(h.vz*.5-c.vz)*k}if(this.t>.85||f<5){this.side=l>0?1:-1;this.turn("mirror")}return out;
    }
    let ax=h.x+fx*F+rx*L,az=h.z+fz*F+rz*L;
    // Never through a wall, and round whatever is parked in the way.
    if(this.mood!=="lean"&&g.world.hit(ax+h.vx*.25,az+h.vz*.25,1.3,h.y+.2,1.4,.8)){L=0;F=Math.min(-9,f);ax=h.x+fx*F;az=h.z+fz*F}
    let dodge=0;for(const o of g.cars){if(o===c||o.id===h.ride||Math.abs(o.x-c.x)>32||Math.abs(o.z-c.z)>32||Math.abs(o.y-c.y)>2)continue;const p=(o.x-c.x)*fx+(o.z-c.z)*fz,q=(o.x-c.x)*rx+(o.z-c.z)*rz;if(p>1&&p<30&&Math.abs(q)<2.6&&o.vx*fx+o.vz*fz<v-4){dodge=(q>0?-1:1)*(2.9-Math.abs(q));break}}
    const go=clamp((F-f)*1.5,-13,this.big&&this.mood==="pass"?16:this.mood==="mirror"||this.mood==="level"?11:8),slip=clamp((L-l)*3,-quick,quick)+dodge*3.4,tx=h.vx+fx*go+rx*slip,tz=h.vz+fz*go+rz*slip;
    c.goal={x:c.x+tx,z:c.z+tz,v:Math.min(top,Math.hypot(tx,tz))};this.push(c,tx,tz,this.mood==="lean"?7:4.5,dt);
    const w=speed(c);if(w>top){c.vx*=top/w;c.vz*=top/w}
    return out||(this.mood!==was?this.mood:"");
  }
  push(c:Vehicle,x:number,z:number,k:number,dt:number){if(!c.ground||c.daze||c.sunk)return;const e=ease(k,dt);c.vx+=(x-c.vx)*e;c.vz+=(z-c.vz)*e;if(Math.hypot(x,z)>3)c.yaw+=wrap(Math.atan2(x,z)-c.yaw)*ease(k+2,dt)}
}
