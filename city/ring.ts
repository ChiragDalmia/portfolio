import { beat } from "./games.ts";
import { angle,clamp,wrap,type Point } from "./spatial.ts";

const canvas={x:84,z:-182},gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
beat.box=function(){
  const g=this.game,h=g.hero,w=canvas,inside=(p:Point&{y:number})=>Math.max(Math.abs(p.x-w.x),Math.abs(p.z-w.z))<4.4&&p.y>1.55;
  if(this.now!=="box"){
    if(!inside(h))this.rest=false;if(this.now||this.rest||h.state==="ride"||!inside(h)||this.time<4)return;this.now="box";this.score=this.time=0;this.pad={side:-1,up:9,off:.7,n:2,wind:1,puff:0,show:0,land:-9};
    let a=g.actor("gupta");if(!a){a=g.person("gupta","Mrs. Gupta","gupta",w.x,w.z);g.actors.push(a)}this.foe=a;if(!inside(a))Object.assign(a,{x:w.x+(h.x>w.x?-2:2),z:w.z+(h.z>w.z?-2:2),y:1.7});Object.assign(a,{role:"pads",state:"still",fixed:false,floor:undefined,pace:4,goal:undefined,clip:undefined});
    if(g.time>a.hush)g.speak(a,"Hit the pads, dear. Not me.");g.emit("start",a);
  }
  const f=this.foe!,p=this.pad,t=this.time,left=30-t;
  if(left<=0||gap(h,w)>6.6){if(left<=0){const top=this.record("box",this.score);this.show(this.score+(top?" !":" HITS"),4);this.pay(this.score*8,top)}this.bow();this.end();this.rest=true;return}
  this.show(this.score+"  "+Math.ceil(left),.4);
  // Only a pad that is up counts. Anything else is air, and air costs breath.
  const miss=()=>{p.wind-=.42;if(p.wind<0){p.wind=.5;p.puff=t+1.7}};
  for(const e of g.events)if(e.kind==="punch"&&e.what==="pads"){if(this.open){this.score++;p.off=t+.38;p.land=t}else{e.kind="swing";e.what=undefined;miss()}}else if(e.kind==="swing"&&e.x===h.x)miss();
  p.wind=Math.min(1,p.wind+.0028);h.clip=t<p.puff?"bow":undefined;if(t<p.puff)g.acted=true;
  if(t>=p.off){
    // Three where she stands, then somewhere else, and every second time it is a step too far to reach from here.
    const move=++p.n%3===0,far=p.n%6===0;p.side=-p.side;p.up=t+(move?.95:.36);p.off=p.up+1.15-t*.013;
    if(move){let a=angle(h,f)+(g.rng()-.5)*2.4,best=9;for(let i=0;i<6;i++,a+=1.05){const q={x:clamp(h.x+Math.sin(a)*(far?3.6:2),w.x-3.1,w.x+3.1),z:clamp(h.z+Math.cos(a)*(far?3.6:2),w.z-1.5,w.z+1)},off=Math.abs(gap(q,h)-(far?3.6:2));if(off<best-.2){best=off;f.goal=q}}const l=gap(f.goal!,f)||1,k=1+1.2/l;f.goal={x:f.x+(f.goal!.x-f.x)*k,z:f.z+(f.goal!.z-f.z)*k};f.state="follow"}
  }
  // An arm's length apart: he steps in behind the fist until it lands on the pad, and she gives way when he walks into her.
  const l=gap(f,h)||1,ux=(f.x-h.x)/l,uz=(f.z-h.z)/l;if(h.swing>0&&t-p.land<.3&&l>1.15){h.x+=ux*(l-1.15)*.35;h.z+=uz*(l-1.15)*.35}
  if(l<1.05){f.x=clamp(f.x+ux*(1.05-l),w.x-3.6,w.x+3.6);f.z=clamp(f.z+uz*(1.05-l),w.z-3.6,w.z+3.6)}
  if(f.goal&&(t>=p.up||gap(f,f.goal)<1.25)){f.goal=undefined;f.state="still"}
  f.clip="pads";if(!f.goal)f.yaw+=wrap(angle(f,h)-f.yaw)*.2;
  // The pad stays up until the fist has landed on it, and gives a little when it does.
  const since=t-p.land;p.show+=((this.open||since<.3?p.side*(since>.1&&since<.2?.72:1):0)-p.show)*.3;
  // He squares up to her while his feet are still.
  if(Math.hypot(h.vx,h.vz)<1)h.yaw+=wrap(angle(h,f)-h.yaw)*.18;
};
