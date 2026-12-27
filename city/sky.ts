import { clamp,random } from "./spatial.ts";

// The time of day and the weather. Both drift by themselves, and a mission can ask for its own: the clock runs a little faster towards it, too slowly to watch.
export type Air={wet:number;rain:number;fog:number;grey?:number};
export const dry:Air={wet:0,rain:0,fog:0};
// A first visit starts at golden hour. A whole day takes forty eight minutes, so nobody sees a shadow crawl.
export const golden=17.6,day=48*60;
const near=(a:number,b:number,by:number)=>a+clamp(b-a,-by,by);
export class Sky {
  hour:number;air:Air={...dry};now;time=0;next=420;wet=false;rng=random(4471);
  constructor(hour=golden,rain=0){this.hour=hour;if(rain){this.wet=true;this.next=70;this.air={wet:1,rain,fog:.15}}this.now={...this.air,grey:+!!rain}}
  step(dt:number,want:{hour?:number;air?:Partial<Air>}={}){
    // The sun never turns back.
    const late=((want.hour??this.hour)-this.hour+24)%24;this.hour=(this.hour+dt*24/day*(late>.1&&late<12?4:1))%24;this.time+=dt;
    // A shower every eight minutes or so, for two or three.
    if(this.time>this.next){this.wet=!this.wet;this.next=this.time+(this.wet?110+this.rng()*80:400+this.rng()*240);this.air=this.wet?{wet:1,rain:.45+this.rng()*.45,fog:.12+this.rng()*.14}:{...dry}}
    // Clouds close first, then it rains, then the streets fill. Afterwards the rain stops, the sky opens, and the streets take minutes to dry. A mission has less time to wait.
    const {now}=this,to={...want.air?dry:this.air,...want.air},by=dt*(want.air?3:1);
    now.grey=near(now.grey,to.rain<.02&&now.rain>.1?now.grey:Math.max(Math.min(1,to.rain*2.5),to.fog*.8),by/45);now.fog=near(now.fog,to.fog,by/60);
    now.rain=near(now.rain,now.grey>.6?to.rain:Math.min(to.rain,now.rain),by/45);now.wet=near(now.wet,to.wet,by*(to.wet<now.wet?.006:to.rain?now.rain*.06:.03));
  }
}
