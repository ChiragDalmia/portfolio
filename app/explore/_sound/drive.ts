import {clamp} from "../../../city/spatial.ts";
import type {Motor} from "./car.ts";

// Turns the speed of the car into what its engine and gearbox would be doing.
export class Drive {
  m:Motor;rpm=0;load=0;gear=0;on=false;
  age=0;shift=0;held=0;last=0;push=0;sway=0;
  constructor(m:Motor){this.m=m}
  step(dt:number,speed:number,seated:boolean,flying=false){
    const {m}=this,kmh=speed*3.6;
    if(seated!==this.on){this.on=seated;this.age=0;this.gear=0;this.last=speed}
    this.age+=dt;
    const pull=(speed-this.last)/Math.max(dt,.001);
    this.last=speed;
    this.push+=(clamp(pull,-9,9)-this.push)*(1-Math.exp(-dt/.09));
    this.sway+=(Math.random()*2-1-this.sway)*(1-Math.exp(-dt/.4));
    if(!seated){this.load=0;return this.toward(0,dt,.24)}
    // Key: the starter turns it over, it catches, flares, then settles.
    if(this.age<.62){this.load=0;return this.toward(225+70*Math.sin(this.age*41),dt,.05)}
    const want=this.push<-.35?0:clamp(.07+.3*(kmh/100)**2+this.push/6.2);
    this.load+=((this.shift>0?0:flying?.2:want)-this.load)*(1-Math.exp(-dt/.07));
    this.shift=Math.max(0,this.shift-dt);this.held+=dt;
    const rest=m.idle*(1+.014*this.sway)+(this.age<2.4?760*Math.exp(-(this.age-.62)/.42):0);
    const turning=kmh*m.gears[this.gear],up=2350+3000*this.load**1.4,down=1180+950*this.load;
    if(!this.shift&&this.held>.55&&!flying){
      if(turning>up&&this.gear<m.gears.length-1)this.change(1);
      else if(turning<down&&this.gear>0)this.change(-1);
    }
    // The clutch slips from rest, so revs lead the wheels.
    const slip=this.gear?0:this.load*1500*clamp(1-kmh/16);
    const goal=Math.min(m.top,Math.max(rest,kmh*m.gears[this.gear]+slip+(flying?900:0)));
    this.toward(goal,dt,this.shift?.11:this.age<1.2?.06:.045);
  }
  change(by:number){this.gear+=by;this.shift=by>0?.24:.17;this.held=0}
  toward(goal:number,dt:number,ease:number){this.rpm+=(goal-this.rpm)*(1-Math.exp(-dt/ease));if(this.rpm<2)this.rpm=0}
}
