import type {Actor,Game} from "../../../city/game.ts";
import {basin,shore} from "../../../city/land.ts";
import {specs} from "../../../city/ride.ts";
import type {Door,Room} from "../../../city/rooms.ts";
import {clamp} from "../../../city/spatial.ts";
import {vary} from "./dsp.ts";
import type {Ear,Placed,Spot} from "./ear.ts";
import {nearest} from "./bars.ts";
import {foot} from "./events.ts";
import type {Store} from "./samples.ts";
import {Bed,type Cast,type Stage} from "./stage.ts";

// The big wheel and the carousel on the pier, and the slow waltz its organ keeps coming back to.
const rides=[{x:164,y:14,z:-267},{x:262,y:8,z:-250}],waltz=[69,73,76,74,78,81,76,73,69,71,74,78,73,76,69];
// What a room has going besides its voices: beds that never stop, and now and then a sound from the back.
const inside:Record<string,{beds?:Record<string,[level:number,cut:number]>;now?:string[]}>={
  laundry:{beds:{hum:[.42,900],roll:[.5,900],lap:[.16,1500]}},dentist:{beds:{hum:[.2,1400]},now:["paper:open","stamp"]},tattoo:{beds:{hum:[.34,3200]}},garage:{beds:{hum:[.16,700]},now:["wheel-gun","tap:metal"]},
  courier:{now:["stamp","paper:close"]},school:{now:["paper:open"]},salon:{beds:{hum:[.3,2400],rustle:[.1,5000]}},gear:{now:["tap:metal"]},
};
const busy=["food","cafe","hotel","sunset","cup","taco","mango"];
export type Scene={game:Game;ear:Ear;hour:number;now:number;ground:string;rain:number;lid?:boolean;room?:Room;doors:Door[]};
// What is there when nothing is happening: sea, air, people, streets, animals and weather, each where it is.
export class Place {
  stage:Stage;store:Store;beds:Record<string,Bed>;look=0;people=0;kids=0;pan=0;lap=0;wave=0;animal=0;laugh=0;flash=0;stroke=0;side=1;feet=new Map<string,number>();cafe?:Placed;scan=0;shock=0;joy=0;ride=0;organ=0;bar=0;back=0;
  constructor(stage:Stage,store:Store){
    this.stage=stage;this.store=store;const beds:[string,number,number][]=[["surf",.7,.05],["swell",.8,0],["lap",.5,.05],["wind",.6,0],["rustle",.6,0],["flutter",0,0],["town",.8,.12],["hum",.8,0],["beach-crowd",.7,.05],["crowd",.6,.1],["kids",.4,.2],["cafe",.5,.15],["dishes",.5,.1],["crickets",.8,.05],["rain",.9,.05],["roof",.7,0],["roll",.4,.1]];
    this.beds=Object.fromEntries(beds.map(([k,wide,echo])=>[k,new Bed(stage,store,k,{wide,echo,...(k==="wind"||k==="flutter"||k==="roof"?{bus:"engine" as const}:{})})]));
  }
  // One sound from one place: turned to face it, dulled by whatever stands between, late by how far off it is.
  put(key:string,p:Spot,level:number,size:number,range:number,ear:Ear,cast:Cast={},patience=.4){
    let q=ear.place(p,size,range);if(q.level*level<.004)return;q=ear.behind(q,ear.walls(p));
    this.store.soon(key,b=>this.stage.play(b,{level:level*q.level,pan:q.pan,way:q.d<45?q.way:undefined,delay:Math.min(1,q.d/343),...cast,cut:Math.min(cast.cut??19000,q.cut)}),patience);
  }
  update({game,ear,hour,now,ground,rain,lid,room,doors}:Scene){
    const {beds:b}=this,{x,y,z}=ear,h=game.hero,c=game.riding,at=c??h,indoors=!!room&&room.kind!=="yard",speed=Math.hypot(at.vx,at.vz);
    const shut=!!c&&["car","bus"].includes(specs[c.model].kind)&&!["buggy","convertible","racer","cart"].includes(c.model),plane=!!c&&specs[c.model].kind==="plane",chute=h.state==="chute",night=hour<5.6||hour>20.2;
    // A room has a roof, somebody at the counter and the street behind the door. Nothing else comes in.
    if(indoors){
      const full=busy.includes(room.kind),own=inside[room.kind];for(const k in b)b[k].set(k==="cafe"?full?.5:.1:k==="dishes"?full?.4:0:own?.beds?.[k]?.[0]??(k==="hum"?room.hum:k==="roof"?rain*.9:0),own?.beds?.[k]?.[1]??(k==="roof"?1800:k==="hum"?500:9000),.4);
      if(own?.now&&now>this.back){if(this.back)this.store.soon(own.now[Math.random()*own.now.length|0],s=>this.stage.play(s,{level:.13,pan:1.4*Math.random()-.7,cut:2600,echo:.3}));this.back=now+7+Math.random()*9}
      this.crowd(game,ear,now,true);return;
    }
    const d=shore(x,z),e=6,gx=shore(x+e,z)-shore(x-e,z),gz=shore(x,z+e)-shore(x,z-e),steep=Math.hypot(gx,gz)||1,afloat=d<0,high=clamp((y-4)/55),calm=clamp(1-Math.max(basin.x0-x,x-basin.x1,basin.z0-z,z-basin.z1,0)/45);
    // The sea is always on one side of you, and turning turns it. How near it is is measured to the waterline, not to the beach.
    const pan=clamp((gx*Math.cos(ear.yaw)-gz*Math.sin(ear.yaw))/steep,-1,1)*.6*(afloat?clamp(1+d/25):clamp(.3+d/20)),near=afloat?.35+.65*Math.exp(d/45):Math.exp(-Math.max(0,d-3)/48),quiet=1-.8*calm;
    b.surf.set(near*(1-.7*high)*quiet*1.15,(afloat?13000:16000/(1+(d/30)**1.4))*(1-.5*high),.5,pan);
    b.swell.set((afloat?.36:.56*Math.exp(-Math.max(0,d-20)/120))*(1-.4*high)*quiet,2600,.8,pan*.7);
    b.lap.set((afloat?.35+.3*calm:clamp(1-d/18)*.7*Math.max(calm,.12))*(1-high),9000,.5,pan*.6);
    this.water(ear,d,gx/steep,gz/steep,calm,high,now);
    this.air(speed,at,near,high,y,rain,plane,chute,ground);
    // Streets run together into one wash the further you are from any one of them.
    const inland=clamp((d-14)/90);b.town.set(inland*(night?.08+.12*Math.abs(clamp((hour+18)%24/9)-1):.29)*(1-.5*high)*(1-.4*rain)*(speed>12&&c?.5:1),5200,.8);b.hum.set(.09*inland*(night?.6:1),1600,1);
    // The beach is full by day, thins out in the evening and empties in the rain.
    const open=clamp((hour-7)/2.5)*clamp((20.5-hour)/2.5)*(1-rain),beach=clamp(1-Math.abs(d-26)/60)*(1-calm)*(1-high);
    this.crowd(game,ear,now,false);b["beach-crowd"].set(beach*open*(.2+.22*this.people),7000,.9,-pan*.4);
    const fair=this.fair(ear,hour,now,rain);b.crowd.set(clamp(clamp(this.people*1.1)*(1-high)*.46+fair*.62),8500,.5,this.pan*.5);b.kids.set((beach*.1+this.kids*.3)*open+fair*.3,5200,.9,-pan*.5);b.roll.set(fair*.32,1500,.6,0);b.dishes.set(0);
    if(now>this.scan){this.scan=now+.5;this.cafe=undefined;let best=.05;for(const o of doors){if(!busy.includes(o.kind)||Math.abs(o.x-x)>40||Math.abs(o.z-z)>40)continue;const q=ear.place({x:o.x,y:o.y+1.4,z:o.z},3.5,38);if(q.level>best){best=q.level;this.cafe=q}}}
    b.cafe.set((this.cafe?.level??0)*(night?.75:.6),2600,.4,this.cafe?.pan??0);
    b.crickets.set(night&&rain<.3?(ground==="grass"?.26:.1)*(1-high)*clamp((d-8)/40):0,12000,1.2,.2);
    // Rain is loudest on whatever is nearest: the street, or the tin over your head.
    b.rain.set(rain*(shut?1.3:lid?1.3:3.5)*(1-high*.4),shut?3800:lid?5200:16000,.5);b.roof.set(rain*(shut?1.5:lid?1.6:0),shut?5200:9000,.25);this.thunder(rain,now);
    if(rain<.25)this.animals(ear,now,night,clamp(1-(d-20)/120),d,ground==="grass");
  }
  air(speed:number,at:{vy:number;ground:boolean},near:number,high:number,y:number,rain:number,plane:boolean,chute:boolean,ground:string){
    const {beds:b}=this;b.wind.set(.1+.08*near+.3*high+1.1*clamp((y-24)/110)*(plane?.3:1)+.1*rain+(speed/76)**1.7*(plane?.34:.46)+(chute?.42:0)+(at.ground?0:clamp(Math.abs(at.vy)/24)*.3),900+speed*62+high*4200,.18);
    b.flutter.set(chute?.5+.4*clamp(speed/14):0,9000,.12);b.rustle.set((ground==="grass"?.2:.05)*(1-high)*(1+rain),11000,.7);
  }
  // The pier at fair time: people, the machinery under the rides, a scream from the wheel now and then, and an organ that plays a few bars and rests.
  fair(ear:Ear,hour:number,now:number,rain:number){
    const open=clamp((hour-10)*2)*clamp((23.5-hour)*2)*(1-.8*rain),near=clamp(1.25-Math.hypot(Math.max(0,150-ear.x,ear.x-275),ear.z+255,ear.y-7)/75);if(open*near<.02)return 0;
    if(now>this.ride){const p=rides[Math.random()<.6?0:1];if(this.ride)this.put(Math.random()<.5?"cheer":"laugh",{x:p.x+8*Math.random()-4,y:p.y,z:p.z},.5*open,16,120,ear,{rate:1.08*vary(.08),echo:.2},2);this.ride=now+6+Math.random()*7}
    if(now>this.organ-.06){const late=now-this.organ>.3,i=late?0:this.bar,{key,rate}=nearest(waltz[i]);this.put(key,rides[1],.42*open,18,130,ear,{rate,delay:late?.06:Math.max(0,this.organ-now)+.06,echo:.3,cut:3600},.2);this.bar=(i+1)%waltz.length;this.organ=(late?now:this.organ)+(this.bar?.34:12+Math.random()*9)}
    return open*near;
  }
  // One wave after another breaks somewhere along the edge, and small water licks at it in between.
  water(ear:Ear,d:number,gx:number,gz:number,calm:number,high:number,now:number){
    if(high>.5||Math.abs(d)>70)return;const edge=(along:number)=>({x:ear.x-gx*d-gz*along,y:0,z:ear.z-gz*d+gx*along});
    if(calm<.5&&now>this.wave){this.wave=now+3.4+Math.random()*4.6;this.put("wave",edge((Math.random()*2-1)*26),.75*vary(.2),13,85,ear,{rate:vary(.09),echo:.04},2)}
    if(calm>.3&&Math.abs(d)<16&&now>this.lap){this.lap=now+1.2+Math.random()*2.6;this.put("splash",edge((Math.random()*2-1)*9),.09*vary(.4),4,24,ear,{rate:1.2+.4*Math.random(),cut:4200},2)}
  }
  // The people you can see: how many, how glad, and the two or three close enough for their shoes.
  crowd(game:Game,ear:Ear,now:number,indoors:boolean){
    const walkers:{a:Actor;q:Placed;v:number}[]=[];
    if(now>this.look){
      this.look=now+.2;let sum=0,side=0,young=0,chat:Actor|undefined,joy=0,glad:Actor|undefined;
      for(const a of game.actors){
        const r=Math.hypot(a.x-ear.x,a.z-ear.z);if(r>46||a.state==="down"||Math.abs(a.y-ear.y)>12)continue;
        const n=(1-r/46)/(1+r/9)*(a.state==="chat"?1.8:a.state==="flee"?1.5:1);sum+=n;side+=n*ear.place(a,8,46).pan;if((a.size??1)<.8)young+=n;
        if(a.state==="chat"&&r<18)chat=a;if(a.state==="cheer"){joy+=n;glad=a}
        const v=Math.hypot(a.vx,a.vz);if(r<11&&v>.5)walkers.push({a,q:ear.place(a,2.4,12),v});
      }
      this.people+=(clamp(sum*.3)-this.people)*.2;this.kids+=(clamp(young)-this.kids)*.2;this.pan+=(clamp(side/(sum||1),-1,1)-this.pan)*.2;
      if(chat&&now>this.laugh){if(this.laugh)this.put("laugh",{x:chat.x,y:chat.y+1.6,z:chat.z},.3,6,40,ear,{rate:vary(.05)},2);this.laugh=now+22+Math.random()*40}
      if(glad&&joy>.1&&now>this.joy){this.joy=now+5+Math.random()*3;this.put("cheer",{x:glad.x,y:glad.y+1.6,z:glad.z},.55*clamp(.4+joy),12,90,ear,{rate:vary(.05)},1)}
      for(const {a,q,v} of walkers.sort((p,o)=>p.q.d-o.q.d).slice(0,this.stage.small?1:3))if(now>(this.feet.get(a.id)??0)){
        this.feet.set(a.id,now+.78/Math.max(.8,v)**.7);if(this.feet.size>30)this.feet.clear();const l=foot(indoors?"tile":a.x<49||shore(a.x,a.z)>30?"pavement":"sand",clamp(v/6),Math.random()<.5)[0];
        this.store.soon(l.key,b=>this.stage.play(b,{...l,bus:"ambience",level:l.level*q.level*.75,pan:q.pan,way:q.way}),.1);
      }
    }
  }
  // Something bad in front of people, or something wonderful.
  react(kind:"gasp"|"cheer",at:Spot,ear:Ear,now:number,delay:number){
    if(this.people<.12||now<this.shock)return;this.shock=now+7;this.put(kind,{x:at.x+4*(Math.random()-.5),y:at.y+1.6,z:at.z+4*(Math.random()-.5)},.34+.5*this.people,12,90,ear,{delay,rate:vary(.04),echo:.15},1);
  }
  thunder(rain:number,now:number){
    if(rain<.45){this.flash=0;return}if(now<this.flash)return;
    if(this.flash)this.store.soon("thunder",b=>this.stage.play(b,{level:(.2+.4*Math.random())*rain,pan:Math.random()*1.4-.7,rate:vary(.12),cut:700+2400*Math.random(),echo:.3}),4);else this.store.ask("thunder",1,2.6);
    this.flash=now+(this.flash?18+Math.random()*30:6);
  }
  // Gulls over the sand and songbirds over the lawns, each from its own bit of sky.
  animals(ear:Ear,now:number,night:boolean,coast:number,d:number,green:boolean){
    if(night||now<this.animal)return;const sea=Math.random()<.2+.8*coast,a=Math.random()*Math.PI*2,r=12+30*Math.random();this.animal=now+(sea?5:3.5)+Math.random()*(sea?12:9);
    const p={x:ear.x+Math.sin(a)*r,y:ear.y+6+10*Math.random(),z:ear.z+Math.cos(a)*r};
    if(sea){if(d<160)this.put("gull",p,.34,14,90,ear,{rate:vary(.07),echo:.25},3)}else this.put("birds",p,green?.26:.14,12,80,ear,{rate:vary(.04),echo:.25},3);
  }
  // Arms through water, and a body bouncing down the road.
  body(game:Game,now:number){
    const h=game.hero,v=Math.hypot(h.vx,h.vz),one=(key:string,cast:Cast)=>this.store.soon(key,b=>this.stage.play(b,{bus:"engine",...cast}),.2);if(now<this.stroke)return;
    if(h.state==="swim"&&v>.6){this.stroke=now+(v>5?.5:.86)*vary(.1);this.side*=-1;one("stroke",{level:.26*vary(.2),pan:this.side*.25,rate:(v>5?1.2:1)*vary(.06),cut:9000})}
    else if(h.state==="tumble"&&h.ground&&v>4){this.stroke=now+.24*vary(.3);one("body",{level:.15+.4*clamp(v/22),rate:1.15*vary(.08)})}
  }
}
