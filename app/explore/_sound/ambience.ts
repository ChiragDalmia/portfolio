import type {Simulation} from "../../../city/sim.ts";
import {clamp,distance} from "../../../city/spatial.ts";
import {onLine,scheduled} from "../../../city/transit.ts";
import type {Bank} from "./bank.ts";
import type {Place} from "./passers.ts";
import {Bed,type Stage} from "./stage.ts";

const vary=(by:number)=>1+by*(Math.random()*2-1);
const trees=["commons","cedar","summit","isles","ridge","quay"],quiet=["ridge","isles","cedar","summit","commons"],signal={x:-12,z:286};
type Singer={pan:number;level:number;rate:number;gap:number;next:number;cut:number};

// What is there when nothing is happening: air, leaves, streets and animals.
export class Ambience {
  stage:Stage;bank:Bank;wind:Bed;leaves:Bed;city:Bed;tick=0;fog=0;song=0;choir:Singer[]=[];move=0;
  constructor(stage:Stage,bank:Bank){
    this.stage=stage;this.bank=bank;
    [this.wind,this.leaves,this.city]=["wind","rustle","city"].map(k=>new Bed(stage,bank,k));
  }
  update(sim:Simulation,now:number,coast:number,enclosed:boolean,place:Place){
    const {at}=sim,{stage,bank}=this,speed=Math.abs(at.speed),height=clamp(at.y/70),under=at.layer<0,snow=sim.intensity("snow"),storm=sim.intensity("rain")*.25+snow*.45+sim.intensity("fog")*.05;
    const open=enclosed?.35:1,gale=under?.08:.22+coast*.16+height*.75+storm+clamp(speed/30)*.7*(enclosed?.4:1);
    this.wind.set(gale*.85*open,enclosed?700:1500+speed*140+height*5000,.5);
    const green=trees.includes(sim.region)?1:.28;
    this.leaves.set(under?0:green*(1-snow*.8)*(.4+storm*.8)*(1-height)*open,enclosed?1800:13000,.6);
    const late=sim.hour<6||sim.hour>22?.55:1;
    this.city.set((quiet.includes(sim.region)?.08:.22)*late*(1-.8*height)*(1-snow*.35)*(under?.3:1)*open,enclosed?600:under?500:5200,.8);
    const far=distance(at,signal);
    if(sim.crossing&&far<40&&now>this.tick){
      this.tick=now+.41;const q=place(signal,sim,5,40);bank.ask("tick",4,1);
      stage.play(bank.pick("tick"),{level:q.level*.8*vary(.06),pan:q.pan,rate:vary(.004),cut:q.cut,echo:.12});
    }
    if(coast>0&&sim.weather==="fog"&&now>this.fog){
      this.fog=now+19+Math.random()*16;
      const ship=sim.services.find(s=>s.line.model==="ferry");
      if(ship&&sim.ride?.service!==ship){
        const t=scheduled(ship,sim.elapsed),q=place(onLine(ship,t.s,t.direction),sim,120,1300);
        if(q.level>.02)bank.soon("honk:ferry",b=>stage.play(b,{level:.6*q.level,pan:q.pan*.7,rate:vary(.006),cut:900+q.cut*.3,echo:.8}),6,1);
      }
    }
    if(!enclosed&&!under)this.animals(sim,now,snow+sim.intensity("rain"));
  }
  // Birds by day and crickets on a warm night, each in its own spot.
  animals(sim:Simulation,now:number,wet:number){
    const {bank,stage}=this,dark=sim.hour<5.4||sim.hour>20.4,green=trees.includes(sim.region)||sim.region==="square";
    if(wet>.25||!green)return;
    if(dark){
      bank.ask("cricket",7,3);
      if(now>this.move){
        this.move=now+45+Math.random()*50;
        this.choir=Array.from({length:stage.small?2:3},()=>({pan:Math.random()*1.7-.85,level:.05+.13*Math.random()**2,rate:vary(.035),gap:.36+Math.random()*.16,next:now+Math.random()*3,cut:6500+Math.random()*7000}));
      }
      for(const c of this.choir)if(now>=c.next){
        stage.play(bank.pick("cricket"),{level:c.level*vary(.14),pan:c.pan,rate:c.rate*vary(.004),delay:Math.random()*.02,cut:c.cut,echo:.05});
        // They stop for a while, as they do when somebody walks past.
        c.next=now+c.gap*vary(.05)+(Math.random()<.025?4+Math.random()*9:0);
      }
      return;
    }
    if(now<this.song)return;
    this.song=now+5+Math.random()*13;
    const luck=Math.random(),kind=luck<.42?"chickadee":luck<.56?"sparrow":"chirp",far=.25+.75*Math.random()**1.5,pan=Math.random()*1.7-.85,pitch=vary(.025);
    const sing=(delay:number,level:number)=>bank.soon(kind,b=>stage.play(b,{level,pan,rate:pitch*vary(.006),delay,cut:4500+far*12000,echo:.55-.3*far}),3,4);
    if(kind!=="chirp"){
      sing(0,.2*far);
      if(Math.random()<.5)sing((kind==="sparrow"?6:2.6)*vary(.2),.18*far);
    }else for(let i=0,at=0,n=2+Math.floor(Math.random()*5);i<n;i++,at+=.26+Math.random()*.4)sing(at,.16*far*vary(.3));
  }
}
