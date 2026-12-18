import { clamp, mix, wrap, type Pose } from "./spatial.ts";

export const dt=1/60;
export class Clock {
  previous?:number;
  debt=0;
  dropped=0;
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
    if(this.debt>=dt) {
      this.dropped+=Math.floor(this.debt/dt);
      this.debt%=dt;
    }
    return this.debt/dt;
  }
}
export function blend(a:Pose,b:Pose,alpha:number) {
  return {x:mix(a.x,b.x,alpha),z:mix(a.z,b.z,alpha),y:mix(a.y,b.y,alpha),yaw:a.yaw+wrap(b.yaw-a.yaw)*alpha};
}
export const timeString=(time:number)=>Math.floor(time/60%12||12)+":"+Math.floor(time%60).toString().padStart(2,"0")+(time%1440<720?" am":" pm");
export const clock24=(time:number)=>Math.floor(time%1440/60).toString().padStart(2,"0")+":"+Math.floor(time%60).toString().padStart(2,"0");
export const arrival=17*60+10;
export const percent=(sorted:number[],fraction:number)=>sorted[Math.max(0,Math.ceil(fraction*sorted.length)-1)]??0;
export class Quality {
  fps:30|60;
  level=0;
  elapsed=0;
  cheap=0;
  slow=0;
  count=0;
  samples=0;
  debt=0;
  constructor(target:30|60){this.fps=target}
  observe(interval:number,cost:number,gpu=0) {
    const budget=1000/this.fps;
    this.count++;
    this.elapsed+=clamp(interval,0,120);
    this.debt=clamp(this.debt+interval-budget,-budget*.47,budget*2);
    const miss=this.debt>budget*.58||interval>budget*1.6;
    this.samples+=+(cost>budget*.86||miss||gpu>budget*.85);
    this.cheap+=+(cost<budget*.53&&!miss&&gpu<budget*.55);
    if(miss)this.debt=0;
    if(this.elapsed<2000)return false;
    const down=this.samples/this.count>.1;
    this.slow=down||this.cheap/this.count<.97?0:this.slow+this.elapsed;
    this.elapsed=this.cheap=this.count=this.samples=0;
    const old=this.level;
    if(down)this.level=Math.min(5,this.level+1);
    else if(this.slow>=15000){this.level=Math.max(0,this.level-1);this.slow=0}
    return old!==this.level;
  }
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
const fields=["interval","cpu","simulation","gpu","tiles","calls","triangles","pixels","gpuBytes","cpuBytes"] as const;
export class Samples {
  count=0;
  stride=fields.length;
  values=new Float32Array(720*this.stride);
  push(interval:number,cpu:number,simulation:number,gpu:number,tiles:number,calls:number,triangles:number,pixels:number,gpuBytes:number,cpuBytes:number){
    const i=(this.count++%720)*this.stride,v=this.values;
    v[i]=interval;v[i+1]=cpu;v[i+2]=simulation;v[i+3]=gpu;v[i+4]=tiles;
    v[i+5]=calls;v[i+6]=triangles;v[i+7]=pixels;v[i+8]=gpuBytes;v[i+9]=cpuBytes;
  }
  summary(){
    return Object.fromEntries(fields.map((name,j)=>{
      const a=Array.from({length:Math.min(this.count,720)},(_,i)=>this.values[i*this.stride+j]).sort((x,y)=>x-y);
      return [name,{p50:percent(a,.5),p95:percent(a,.95),peak:a.at(-1)??0}];
    }));
  }
}
