import { words } from "./cast.ts";
import type { Game,Vehicle } from "./game.ts";
import { specs } from "./ride.ts";
import { clamp,wrap,type Point } from "./spatial.ts";

const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
// Duke Palomar's drivers. One pulls in front and slows down, the next sits beside you, and none of them ever touches you.
// Stop between two of them for a few seconds and they have boxed you in.
export class Hunt {
  game:Game;boxed=0;word=0;swap=0;lead=0;
  constructor(game:Game){this.game=game}
  // Bends a car's speed towards what it wants. Tyres on the road, please.
  push(c:Vehicle,x:number,z:number,k:number,dt:number){
    if(!c.ground||c.daze||c.sunk)return;const px=x-c.vx,pz=z-c.vz,e=Math.min(1-Math.exp(-k*dt),18*dt/(Math.hypot(px,pz)||1));c.vx+=px*e;c.vz+=pz*e;if(Math.hypot(x,z)>3)c.yaw+=wrap(Math.atan2(x,z)-c.yaw)*(1-Math.exp(-(k+2)*dt));
  }
  step(cars:Vehicle[],pace:number,dt:number){
    const g=this.game,h=g.hero,v=Math.hypot(h.vx,h.vz),fx=v>3?h.vx/v:Math.sin(h.yaw),fz=v>3?h.vz/v:Math.cos(h.yaw);let round=0;
    if(g.time>this.swap){this.swap=g.time+5;this.lead++}
    cars.forEach((c,i)=>{
      const s=specs[c.model],d=gap(c,h),boat=s.kind==="boat",top=s.top*pace;if(d<9&&Math.abs(c.y-h.y)<3)round++;
      if(d>34||Math.abs(c.y-h.y)>4||h.state!=="ride"){g.pursue(c,i,d>45?Math.max(top,v+12):Math.min(top,v+9));return}
      // Ahead of the nose for the one whose turn it is, a car's width off the shoulder for the rest.
      const front=(i+this.lead)%cars.length===0,far=front?11+v*.18:2,side=front?0:(i%2?1:-1)*(boat?7:4.8),x=h.x+fx*far+fz*side,z=h.z+fz*far-fx*side,px=x-c.x,pz=z-c.z,l=Math.hypot(px,pz)||1,go=Math.min(l*2.2,16)/l,slow=front&&l<7?Math.sin(g.time*1.7)>.2?.5:.86:1;
      if(g.world.hit(x,z,1.2,h.y+.2,1.5,.75)){g.pursue(c,i,v);return}
      const f=(c.x-h.x)*fx+(c.z-h.z)*fz,off=Math.abs((c.x-h.x)*fz-(c.z-h.z)*fx);
      c.goal={x:x+h.vx*.4,z:z+h.vz*.4,v:Math.min(top,v)};
      // Coming past means going round.
      if(front&&f<5&&off<3.4)this.push(c,h.vx+fz*(i%2?1:-1)*7,h.vz-fx*(i%2?1:-1)*7,4,dt);
      else this.push(c,h.vx*slow+px*go,h.vz*slow+pz*go,4,dt);
      const w=Math.hypot(c.vx,c.vz);if(w>top){c.vx*=top/w;c.vz*=top/w}
      if(d<14&&g.time>this.word){this.word=g.time+7;Object.assign(g.heavy,{x:c.x,y:c.y,z:c.z});g.emit("honk",c,1,c.model);g.crowd.speak(g.heavy,g.crowd.word(words.chasing),2)}
    });
    this.boxed=clamp(this.boxed+(round>=Math.min(2,cars.length)&&v<3.5&&h.state==="ride"?dt:-dt*2),0,5);
    return this.boxed>=4.5;
  }
}
