import { asides,pick } from "./cast.ts";
import type { Game,Vehicle } from "./game.ts";
import type { Plan } from "./plan.ts";
import { specs,speed } from "./ride.ts";
import { angle,clamp,wrap,type Point } from "./spatial.ts";
import { route } from "./trail.ts";

type Tail={side:number;late:number;ram:number;met:boolean;rest:number;at?:Point;until:number;swap:number;near:number;look:number};
const fresh=(side:number,late:number):Tail=>({side,late,ram:0,met:false,rest:0,until:0,swap:0,near:0,look:0});
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
// Cars that want you. They catch up, draw level, lean on the horn and swerve in one at a time. Shake one off and it is
// waiting round a corner further along.
export class Hunt {
  game:Game;tails=new Map<string,Tail>();crumbs:Point[]=[];way:Point[]=[];time=0;ram=0;word=0;mouth?:Vehicle;rams=0;lives=2;wrecks:{c:Vehicle;t:number;m?:Tail}[]=[];was={x:0,z:0};bump=0;
  constructor(game:Game){this.game=game}
  // How far along the road ahead, following the job if you are and your nose if you are not.
  along(far:number){
    const h=this.game.hero,v=Math.hypot(h.vx,h.vz)||1,w=this.way;let at:Point={x:h.x,z:h.z},left=far;
    if(w.length>1){const n=w.find(p=>gap(p,h)>12)??w[0];if((n.x-h.x)*h.vx+(n.z-h.z)*h.vz>v*gap(n,h)*.2)for(const p of w.slice(w.indexOf(n))){const l=gap(at,p);if(l>=left)return {x:at.x+(p.x-at.x)*left/l,z:at.z+(p.z-at.z)*left/l};left-=l;at=p}}
    return this.game.world.road(h.x+h.vx/v*far,h.z+h.vz/v*far);
  }
  free(a:Point,b:Point,y:number){const n=Math.ceil(gap(a,b)/2.4);for(let i=0;i<=n;i++){const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n;if(this.game.world.hit(x,z,1.3,this.game.world.floor(x,z,y+1.5),1.5,.75))return false}return true}
  // One distance a step, so the search never costs a frame.
  ambush(c:Vehicle,m:Tail){
    const g=this.game,h=g.hero,far=[82,100,118,136,150][m.look++%5],p=this.along(far);
    if(p){
      const q=this.along(far+6)??p,a=angle(p,q);
      for(const [side,l] of [[1,34],[-1,34],[1,24],[-1,24],[1,46],[-1,46],[0,0]]){
        const t=g.world.road(p.x+Math.cos(a)*side*l,p.z-Math.sin(a)*side*l);if(!t||gap(t,h)<58||side&&gap(t,p)<14||!g.flow.unseen(t.x,t.z,t.yaw)||g.cars.some(o=>o!==c&&gap(o,t)<8))continue;
        const y=g.world.floor(t.x,t.z,t.y+1);if(Math.abs(y-g.world.floor(p.x,p.z,h.y+2))>4||!this.free(t,p,y))continue;
        const yaw=side?angle(t,p):a+Math.PI;if(!g.flow.unseen(t.x,t.z,yaw))continue;
        g.put(c,t.x,t.z,yaw,y);c.driver="goon";m.at=p;m.near=gap(p,h);m.until=g.time+7;m.late=m.look=0;return;
      }
    }
    if(m.look%5===0)m.late=1.2;
  }
  // Bends a car's speed towards what it wants. Tyres on the road, please.
  push(c:Vehicle,x:number,z:number,k:number,dt:number,yaw=Math.atan2(x,z)){
    c.daze=Math.min(c.daze,.25);if(!c.ground||c.daze||c.sunk)return;const e=1-Math.exp(-k*dt);c.vx+=(x-c.vx)*e;c.vz+=(z-c.vz)*e;c.yaw+=wrap(yaw-c.yaw)*(1-Math.exp(-(k+2)*dt));
  }
  say(c:Vehicle){
    const g=this.game;if(g.time<this.word)return;this.word=g.time+5;this.mouth=c;Object.assign(g.heavy,{x:c.x,y:c.y,z:c.z});g.emit("honk",c,1,c.model);g.crowd.speak(g.heavy,pick(asides.chase,g.rng(),g.crowd.said),2);
  }
  step(cars:Vehicle[],pace:number,goal?:Point&{y?:number},lurk=true):Vehicle[]{
    const g=this.game,h=g.hero,own=g.riding,dt=clamp(g.time-this.time,0,.05),on=!!own,wheels=!!own&&/car|bike/.test(specs[own.model].kind),v=Math.hypot(h.vx,h.vz),fx=v>3?h.vx/v:Math.sin(h.yaw),fz=v>3?h.vz/v:Math.cos(h.yaw);this.time=g.time;if(this.mouth)Object.assign(g.heavy,{x:this.mouth.x,y:this.mouth.y,z:this.mouth.z});
    if(wheels){const l=this.crumbs[this.crumbs.length-1];if(!l||gap(l,h)>4)this.crumbs.push({x:h.x,z:h.z});if(this.crumbs.length>70)this.crumbs.shift();if(goal&&g.tick%40===0)this.way=route(g.plan as Plan,h,goal)}else this.crumbs.length=0;
    const crash=g.events.find(e=>e.kind==="crash"&&gap(e,h)<5&&e.force>.05),who=crash&&cars.find(c=>gap(c,h)<7&&Math.abs(c.y-h.y)<2);
    if(own&&crash&&who){
      const m=this.tails.get(who.id);if(m&&m.ram>g.time){m.ram=0;m.rest=g.time+1.2}
      // A hit costs you some speed and some change. It never stops you dead.
      const k=Math.hypot(this.was.x,this.was.z);if(k>9&&speed(own)<k*.84&&!own.touch){own.vx=this.was.x*.84;own.vz=this.was.z*.84;own.spin*=.3;own.vy=Math.min(own.vy,2)}
      if(g.time>this.bump&&crash.force>.08){this.bump=g.time+1.2;this.rams++;const cash=Math.min(g.cash,25);if(cash){g.cash-=cash;g.spill(h,cash,0,0)}}
    }
    if(own)this.was={x:own.vx,z:own.vz};
    // Wreck one and another is on its way, twice a job at most.
    const w=this.wrecks[0];if(w&&w.c.driver)this.wrecks.shift();else if(w&&lurk&&wheels&&this.lives&&g.time>w.t&&gap(w.c,h)>60&&g.flow.unseen(w.c.x,w.c.z,w.c.yaw)){const m=w.m??=fresh(1,0);this.ambush(w.c,m);if(m.at){this.lives--;this.wrecks.shift();this.tails.set(w.c.id,m);cars=[...cars,w.c]}else w.t=g.time+(m.look%5?0:.5)}
    return cars.filter((c,i)=>{
      if(c.id===h.ride)return false;
      const s=specs[c.model],d=gap(c,h),boat=s.kind==="boat";let m=this.tails.get(c.id);if(!m)this.tails.set(c.id,m=fresh(i%2?-1:1,i%2?0:1.4));
      if(c.harm>7||c.sunk&&!boat){c.driver="";c.goal=c.way=undefined;c.left=g.time;c.vy+=6;g.spill(c,60,0,0);g.emit("crash",c,1,c.model);this.tails.delete(c.id);this.wrecks.push({c,t:g.time+4});return false}
      const w=on?clamp(v+(d>25?14:9),d>45?34:14,Math.max(s.top*pace,v+14,34)):d>30?22:13;
      if(boat){const k=d<22?0:clamp(d/w,0,1.6);c.goal={x:h.x+h.vx*k+m.side*5,z:h.z+h.vz*k,v:Math.min(w,s.top*pace)};return true}
      if(!wheels||v<7){g.pursue(c,i,w,!on||wheels);return true}
      const f=(c.x-h.x)*fx+(c.z-h.z)*fz,same=c.vx*h.vx+c.vz*h.vz>0,level=Math.abs(c.y-h.y)<4;
      // Waiting in a side street until you are nearly there, then straight out across your nose.
      if(m.at){
        const l=gap(c,m.at),e=gap(h,m.at),eta=e/Math.max(v,8);m.near=Math.min(m.near,e);
        // You turned off. Try again somewhere you are going.
        if(g.time>m.until||l<5||d<9||e>m.near+22){m.late=d>45?3:0;m.at=undefined}
        else{const go=eta<l/25+.45;c.goal={...m.at,v:go?26:0};if(go)this.push(c,(m.at.x-c.x)/l*26,(m.at.z-c.z)/l*26,3.5,dt);return true}
      }
      m.late=d>45&&f<0||d>150?m.late+dt:0;if(m.late>2&&lurk)this.ambush(c,m);
      if(d<24&&level&&v>7&&(same||f<-1)){
        // Level with you, a car's width off, nose just in front of yours. Then the swerve.
        const ramming=g.time<m.ram;let ahead=i<2?3.6:-5.5,lat=ramming?0:g.time<m.rest?5.2:3.9;const spot=()=>({x:h.x+fx*ahead+fz*m.side*lat,z:h.z+fz*ahead-fx*m.side*lat});let p=spot();
        if(!ramming&&(g.world.hit(p.x,p.z,1.1,h.y+.2,1.5,.75)||g.world.hit(p.x+h.vx*.25,p.z+h.vz*.25,1.1,h.y+.2,1.5,.75)||cars.some((o,j)=>j<i&&gap(o,p)<3.2))){if(g.time>m.swap){m.swap=g.time+1;m.side*=-1;p=spot()}else{ahead=-9;lat=0;p=spot()}}
        const px=p.x-c.x,pz=p.z-c.z,l=Math.hypot(px,pz)||1,k=Math.min(l*(ramming?3.6:2.4),20)/l;c.goal={x:p.x+h.vx*.4,z:p.z+h.vz*.4,v};this.push(c,h.vx+px*k,h.vz+pz*k,same?7:3,dt);
        if(l<4&&!m.met){m.met=true;this.say(c)}
        if(l<3.4&&!ramming&&g.time>this.ram&&i<2){this.ram=g.time+2.2;m.ram=g.time+.9;this.say(c)}
        return true;
      }
      if(f<0&&level&&this.crumbs.length>4){
        // Your own tyre marks are the safest way through town.
        let best=0,near=1e9;for(let j=0;j<this.crumbs.length;j++){const q=gap(this.crumbs[j],c);if(q<near){near=q;best=j}}
        if(near<12){const to=this.crumbs[Math.min(this.crumbs.length-1,best+2+Math.floor(speed(c)*.09))],l=gap(to,c)||1;c.goal={...to,v:w};if(l>2)this.push(c,(to.x-c.x)/l*w,(to.z-c.z)/l*w,3,dt);return true}
      }
      g.pursue(c,i,w);if(!same&&f>0&&d<50&&c.goal)c.goal={x:h.x+fz*m.side*2.8+h.vx*.3,z:h.z-fx*m.side*2.8+h.vz*.3,v:24};
      return true;
    });
  }
}
