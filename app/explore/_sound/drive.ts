import {clamp} from "../../../city/spatial.ts";
import type {Motor} from "./motors.ts";

// Turns the speed of the car into what its engine and gearbox would be doing.
export class Drive {
  m:Motor;max:number;pull:number;rpm=0;load=0;gear=0;on=false;shifts=0;
  age=0;shift=0;held=0;last=0;push=0;sway=0;
  // A gearbox is stretched until its last gear can reach the top speed.
  constructor(m:Motor,v={max:22,power:5.8}){
    const last=m.gears.at(-1),k=last?Math.min(1,m.top*.98/(v.max*3.6*last)):1;
    this.m=k<1?{...m,gears:m.gears.map(g=>g*k)}:m;this.max=v.max;this.pull=v.power*1.07;
  }
  step(dt:number,speed:number,seated:boolean,flying=false,pedal?:number){
    const {m}=this,kmh=speed*3.6;
    if(seated!==this.on){this.on=seated;this.age=0;this.gear=0;this.last=speed}
    this.age+=dt;
    const pull=(speed-this.last)/Math.max(dt,.001);
    this.last=speed;
    this.push+=(clamp(pull,-60,60)-this.push)*(1-Math.exp(-dt/.09));
    this.sway+=(Math.random()*2-1-this.sway)*(1-Math.exp(-dt/.4));
    if(!seated){this.load=0;return this.toward(0,dt,.24)}
    const ratio=clamp(speed/this.max),drag=.62*ratio**2;
    const want=pedal??(this.push<-.35?0:clamp(.07+drag+this.push/this.pull));
    if(!m.fire.length){this.load+=(want-this.load)*(1-Math.exp(-dt/.12));return}
    // Key: the starter turns it over, it catches, flares, then settles.
    if(this.age<.62){this.load=0;return this.toward(m.idle*(.27+.084*Math.sin(this.age*41)),dt,.05)}
    this.load+=((this.shift>0?0:flying?.2:want)-this.load)*(1-Math.exp(-dt/.07));
    this.shift=Math.max(0,this.shift-dt);this.held+=dt;
    const rest=m.idle*(1+.014*this.sway)+(this.age<2.4?m.idle*.915*Math.exp(-(this.age-.62)/.42):0);
    if(m.direct){
      const goal=Math.min(m.top,Math.max(rest,m.idle+(m.top-m.idle)*(m.direct[0]*ratio+m.direct[1]*Math.max(0,this.load-.07))));
      return this.toward(goal,dt,this.age<1.2?.06:.16+.2*m.size**-1);
    }
    const k=(m.top-m.idle)/5270,turning=kmh*m.gears[this.gear],up=m.idle+(1520+3000*this.load**1.4)*k,down=m.idle+(350+950*this.load)*k;
    if(!this.shift&&this.held>.55*this.m.snap&&!flying){
      if(turning>up&&this.gear<m.gears.length-1)this.change(1);
      else if(turning<down&&this.gear>0)this.change(-1);
    }
    // The clutch slips from rest, so revs lead the wheels.
    const slip=this.gear?0:this.load*1500*k*clamp(1-ratio*5);
    const goal=Math.min(m.top,Math.max(rest,kmh*m.gears[this.gear]+slip+(flying?900*k:0)));
    this.toward(goal,dt,this.shift?.11:this.age<1.2?.06:.045);
  }
  change(by:number){this.gear+=by;this.shift=(by>0?.24:.17)*this.m.snap;this.held=0;this.shifts+=by}
  toward(goal:number,dt:number,ease:number){this.rpm+=(goal-this.rpm)*(1-Math.exp(-dt/ease));if(this.rpm<2)this.rpm=0}
}
