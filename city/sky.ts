import { clamp,random } from "./spatial.ts";

// The time of day and the weather. Both drift by themselves, and a mission can ask for its own: the sun hurries there, it never jumps.
export type Air={wet:number;rain:number;fog:number};
export const dry:Air={wet:0,rain:0,fog:0};
// A first visit starts at golden hour. A whole day takes twenty four minutes.
export const golden=17.6,day=24*60;
const rush=.55;
export class Sky {
  hour:number;air:Air={...dry};time=0;next=420;wet=false;rng=random(4471);
  constructor(hour=golden,rain=0){this.hour=hour;if(rain){this.wet=true;this.next=70;this.air={wet:1,rain,fog:.15}}}
  step(dt:number,want:{hour?:number;air?:Partial<Air>}={}){
    if(want.hour===undefined)this.hour+=dt*24/day;
    // The short way round the clock, and slower as it gets there.
    else{const gap=((want.hour-this.hour)%24+36)%24-12;this.hour+=clamp(gap,-1,1)*Math.min(Math.abs(gap),rush*dt)}
    this.hour=(this.hour+24)%24;this.time+=dt;
    // A shower every eight minutes or so, for two or three.
    if(this.time>this.next){this.wet=!this.wet;this.next=this.time+(this.wet?110+this.rng()*80:400+this.rng()*240);this.air=this.wet?{wet:1,rain:.45+this.rng()*.45,fog:.12+this.rng()*.14}:{...dry}}
  }
  // What is in the air right now, the mission's own if it has any.
  over(own?:Partial<Air>):Air{return own?{...dry,...own}:this.air}
}
