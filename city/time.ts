import { clamp } from "./spatial.ts";

export const dt=1/60;
export class Clock {
  previous?:number;
  debt=0;
  clear(){this.previous=undefined;this.debt=0}
  run(now:number,step:()=>void) {
    this.debt+=clamp((now-(this.previous??now))/1000,0,.25);
    this.previous=now;
    let ticks=0;
    while(this.debt+1e-9>=dt && ticks<4){
      this.debt=Math.max(this.debt-dt,0);
      step();
      ticks++;
    }
    this.debt%=dt;
    return this.debt/dt;
  }
}
export class Quality {
  fps:30|60;
  roof:30|60;
  level=0;
  elapsed=0;
  cheap=0;
  slow=0;
  count=0;
  samples=0;
  debt=0;
  late=0;
  drag=0;
  spare=0;
  // Each step up that does not hold doubles the wait before the next.
  wait=1;
  risen=1e9;
  constructor(target:30|60,roof=target){this.fps=target;this.roof=roof}
  limit(target:30|60){this.fps=this.roof=target}
  observe(interval:number,cost:number) {
    const budget=1000/this.fps;
    this.count++;
    this.elapsed+=clamp(interval,0,120);
    this.debt=clamp(this.debt+interval-budget,-budget*.47,budget*2);
    const miss=this.debt>budget*.58||interval>budget*1.6;
    // A laptop lowers its graphics clock until light work fills the frame, so
    // a long reading means little unless frames are late as well.
    this.samples+=+(cost>budget*.86||miss);
    this.cheap+=+(cost<budget*.53&&!miss);
    if(miss)this.debt=0;
    this.late+=+(interval>budget*2.4);this.drag+=Math.min(interval,600);this.spare+=+(cost<8);
    // Far behind: skip the gentle steps so a weak machine recovers in seconds.
    if(this.level<5&&this.count>2&&this.drag>1100&&this.late/this.count>.7){
      this.level=Math.min(5,this.level+2);this.slow=0;this.rest();
      return true;
    }
    if(this.elapsed<2000)return false;
    const down=this.samples/this.count>.1;
    const calm=this.cheap/this.count>.85&&this.samples/this.count<.05;
    this.slow=down?0:calm?this.slow+this.elapsed:this.slow;this.risen+=this.elapsed;
    if(down&&this.risen<12000){this.wait=Math.min(32,this.wait*2);this.risen=1e9}
    const roomy=this.spare/this.count>.97;
    this.rest();
    const old=this.level;
    if(down&&this.fps===60&&this.roof===60&&this.tried){this.fps=this.roof=30;this.slow=0}
    else if(down)this.level=Math.min(5,this.level+1);
    // The very first step up comes soon: a good phone starts modestly and should not look it for long.
    else if(this.slow>=(this.level?this.risen>1e8&&this.wait===1?4000:15000*this.wait:8000)){
      if(this.level){this.level--;this.slow=this.risen=0}
      else if(this.fps<this.roof&&roomy){this.fps=this.roof;this.tried=true;this.slow=0}
    }
    return old!==this.level;
  }
  tried=false;
  rest(){this.elapsed=this.cheap=this.count=this.samples=this.late=this.drag=this.spare=0}
}

// Track the deadline of the next presentation. A display with a refresh
// rate that does not divide by 30 or 60 alternates short and long frames.
export class Presentation {
  deadline=0;
  due(now:number,target:number,reset=false){
    const span=1000/target;
    if(reset||!this.deadline||now-this.deadline>span*1.2)this.deadline=now;
    if(now+.93<this.deadline)return false;
    this.deadline+=span;
    return true;
  }
}
