import type {Game} from "../../../city/game.ts";
import {basin,shore} from "../../../city/land.ts";
import {specs} from "../../../city/ride.ts";
import type {Story} from "../../../city/story.ts";
import {clamp} from "../../../city/spatial.ts";
import type {Bank} from "./bank.ts";
import type {Ear} from "./ear.ts";
import {Bed,type Stage} from "./stage.ts";

const vary=(by:number)=>1+by*(Math.random()*2-1);
type Singer={pan:number;level:number;rate:number;gap:number;next:number;cut:number};
// What is there when nothing is happening: sea, air, people, streets, animals.
export class Beach {
  stage:Stage;bank:Bank;surf:Bed;wash:Bed;wind:Bed;leaves:Bed;city:Bed;crowd:Bed;silk:Bed;look=0;people=0;laps=0;song=0;move=0;cheer=0;hail=0;choir:Singer[]=[];
  constructor(stage:Stage,bank:Bank){
    this.stage=stage;this.bank=bank;
    [this.surf,this.wash,this.wind,this.leaves,this.city,this.crowd,this.silk]=["surf","wash","wind","rustle","city","murmur","flutter"].map(k=>new Bed(stage,bank,k));
  }
  update(game:Game,story:Story,ear:Ear,hour:number,now:number,ground:string){
    const {bank,stage}=this,{x,y,z}=ear,h=game.hero,c=game.riding,at=c??h,d=shore(x,z),e=6,gx=shore(x+e,z)-shore(x-e,z),gz=shore(x,z+e)-shore(x,z-e),steep=Math.hypot(gx,gz)||1;
    const night=hour<5.4||hour>20.4,high=clamp((y-4)/55),speed=Math.hypot(at.vx,at.vz),calm=clamp(1-Math.max(basin.x0-x,x-basin.x1,basin.z0-z,z-basin.z1,0)/45),afloat=d<0;
    // The sea is always on one side of you, and turning turns it.
    const pan=clamp((gx*Math.cos(ear.yaw)-gz*Math.sin(ear.yaw))/steep,-1,1)*.62*(afloat?clamp(1+d/25):1),near=afloat?.3+.7*Math.exp(d/50):Math.exp(-Math.max(0,d-6)/48);
    this.surf.set(near*(1-.72*high)*(1-.8*calm)*.62,(afloat?13000:15000/(1+d/42))*(1-.6*high),.5,pan);
    this.wash.set((afloat?.5:clamp(1-d/40)*.45*Math.max(calm,.35))*(1-high),afloat?12000:9000/(1+d/20),.5,pan*.6);
    const chute=h.state==="chute",plane=!!c&&specs[c.model].kind==="plane";
    this.wind.set(.1+.1*near+.55*high+(speed/76)**1.6*(plane?.34:.42)+(chute?.45:0)+(at.ground?0:clamp(Math.abs(at.vy)/24)*.3),900+speed*62+high*4200,.18);
    this.silk.set(chute?.5+.4*clamp(speed/14):0,9000,.12);
    this.leaves.set((ground==="grass"?.34:.08)*(1-high),11000,.7);
    this.city.set(clamp((d-10)/90)*(night?.24:.36)*(1-.55*high)+.03,4600,.8);
    if(now>this.look){
      this.look=now+.2;let sum=0,joy=0,side=0;
      for(const a of game.actors){
        const r=Math.hypot(a.x-x,a.z-z);if(r>42||a.state==="down")continue;
        // People in a conversation, or on their toes for you, carry further than a stroll.
        const n=(1-r/42)/(1+r/9);sum+=n*(a.state==="chat"?1.8:a.state==="flee"?1.5:1);
        if(a.state==="cheer"){joy+=n;side+=n*ear.place(a,8,46).pan}
      }
      if(joy>.12&&now>this.hail){this.hail=now+2.2+Math.random();const pan=side/joy;bank.soon("cheer",b=>stage.play(b,{level:.9*clamp(.25+joy*.6),pan,rate:1.12*vary(.07),hold:.5+1.2*clamp(joy),cut:12000,echo:.15}),.5,3)}
      this.people+=(clamp(sum*.34)-this.people)*.25;
    }
    this.crowd.set(this.people*.95*(1-high),7000,.5);
    if(story.party&&story.party<70&&now>this.cheer){this.cheer=now+2.6+Math.random()*3.4;bank.soon("cheer",b=>stage.play(b,{level:.7*vary(.3),pan:Math.random()-.5,rate:vary(.08),cut:11000,echo:.3}),3,3)}
    if(Math.abs(d)<16&&y<5||afloat&&!speed)this.lap(ear,d,now);
    this.animals(now,night,clamp(1-(d-20)/130),ground==="grass");
  }
  // Small water, one lick at a time, along the nearest stretch of the edge.
  lap(ear:Ear,d:number,now:number){
    const {bank,stage}=this;bank.ask("lap",4,2.4);
    if(now<this.laps)return;this.laps=now+.7-Math.log(1-Math.random())*1.5;
    stage.play(bank.pick("lap"),{level:.5*vary(.35)/(1+Math.max(0,d)/7),pan:Math.random()*1.5-.75,rate:vary(.13),cut:15000/(1+Math.abs(d)*.08),echo:.08});
  }
  // Gulls and sparrows by day, crickets on a warm night, each in its own spot.
  animals(now:number,night:boolean,coast:number,green:boolean){
    const {bank,stage}=this;
    if(night){
      bank.ask("cricket",6,3);
      if(now>this.move){
        this.move=now+45+Math.random()*50;
        this.choir=Array.from({length:stage.small?2:3},()=>({pan:Math.random()*1.7-.85,level:.035+.09*Math.random()**2,rate:vary(.035),gap:.36+Math.random()*.16,next:now+Math.random()*3,cut:6000+Math.random()*6000}));
      }
      for(const c of this.choir)if(now>=c.next){
        stage.play(bank.pick("cricket"),{level:c.level*(green?1.5:.8)*vary(.14),pan:c.pan,rate:c.rate*vary(.004),delay:Math.random()*.02,cut:c.cut,echo:.05});
        // They stop for a while, as they do when somebody walks past.
        c.next=now+c.gap*vary(.05)+(Math.random()<.03?4+Math.random()*9:0);
      }
      return;
    }
    if(now<this.song)return;
    const sea=Math.random()<.25+.75*coast,far=.25+.75*Math.random()**1.5,pan=Math.random()*1.7-.85;
    this.song=now+(sea?5:3)+Math.random()*(sea?11:8);
    if(sea)bank.soon("gull",b=>stage.play(b,{level:.2*far*(.35+.65*coast),pan,rate:vary(.09),cut:2600+far*8000,echo:.6-.3*far}),3,4);
    else for(let i=0,at=0,n=2+Math.floor(Math.random()*4);i<n;i++,at+=.26+Math.random()*.4){const delay=at;bank.soon("chirp",b=>stage.play(b,{level:.1*far*vary(.3),pan,rate:vary(.02),delay,cut:4500+far*12000,echo:.4}),3,4)}
  }
  stop(){for(const b of [this.surf,this.wash,this.wind,this.leaves,this.city,this.crowd,this.silk])b.stop()}
}
