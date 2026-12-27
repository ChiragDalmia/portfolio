import type { Loose,Vehicle } from "./game.ts";
import { house } from "./games.ts";
import { cash,type Menu } from "./menu.ts";
import { gates,lane,up,type Door } from "./rooms.ts";
import type { Point } from "./spatial.ts";
import { lessons,type Spot,type Town } from "./town.ts";

// Safe Enough, the driving school. One orange car, ten gates and twenty cones, as often as he likes.
export const half=3,rule="Follow the white line through every gate. Two cones is the most you may touch.";
const seconds=(n:number)=>n.toFixed(1)+" seconds";
type Cone=Loose&{gate:number;down:boolean};
export class School {
  town:Town;now=false;time=0;gate=0;hits=0;cones:Cone[]=[];car?:Vehicle;tries=0;going=false;over=0;door?:Door;
  constructor(town:Town){this.town=town}
  // Two cones. After three lost takes there is room for one more, and after six for plenty.
  get most(){return this.tries<3?2:this.tries<6?3:5}
  get limit(){return 16+this.most*5}
  get left(){return this.now?Math.max(0,Math.ceil(this.limit-this.time)):-1}
  get todo(){return this.now?"Gate "+Math.min(gates.length,this.gate+1)+" of "+gates.length+", cones hit "+this.hits+" of "+this.most:""}
  get goal():Point|undefined{return this.now?this.town.room?.at(...gates[Math.min(this.gate,gates.length-1)]):undefined}
  // The car he is about to sit in, from the moment he comes near the door, so that it is all there when he does.
  get soon(){const t=this.town,h=t.game.hero,d=this.door??=t.doors.find(o=>o.kind==="school");return !!d&&(t.room?t.room.door===d:Math.hypot(d.x-h.x,d.z-h.z)<60)}
  item(p:Point,gate:number){const o={kind:"cone",x:p.x,z:p.z,y:up,yaw:0,size:1.3,tint:"#ff8a3c",vx:0,vy:0,vz:0,spin:0,tilt:0,gone:1e12,gate,down:false} as unknown as Cone;o.at=o;return o}
  menu():Menu{
    const t=this.town,mine=t.games.best.cones,[who,n]=house.cones;
    return {title:"Safe Enough",text:"Driving school. Ten gates, twenty cones and one orange car.",facts:[["Fastest here",who[0]+who.slice(1).toLowerCase()+", "+seconds(n)],...mine===undefined?[]:[["Your best",seconds(mine)] as [string,string]]],rows:[{text:"Drive the cone course",note:mine===undefined?"Get round once and taxi fares pay more.":"Beat your time for the full prize.",act:()=>this.drive()},{text:"Leave",act:()=>t.close()}]};
  }
  // The yard: ten gates, one car and nobody else's bumper to worry about.
  drive(again=false){
    const t=this.town,g=t.game;t.close();if(!t.room)t.enter(t.doors.find(d=>d.kind==="school")!);if(!t.room)return;this.clear();if(t.room.kind!=="yard")t.swap("yard");
    this.now=true;this.time=this.gate=this.hits=this.over=0;this.going=false;if(!again)this.tries=0;g.emit("start",g.hero,.8,again?"retry":"test");
    const r=t.room!,s=r.mark("start"),c=this.car=g.car("trainer","hatch",s.x,s.z,r.yaw-Math.PI/2,"#ffb52e",up);c.loan=c.keep=true;g.enter(c);Object.assign(g.hero,{x:c.x,y:c.y,z:c.z,yaw:c.yaw});
    gates.forEach((_,i)=>{for(const k of [-1,1])this.cones.push(this.item(this.post(i,k*half),i))});g.items.push(...this.cones);if(!again)t.tell(rule);
  }
  // A point beside the middle of a gate, square to the line.
  post(i:number,side:number):Point{const a=lane(i+.9),b=lane(i+1.1),l=Math.hypot(b[0]-a[0],b[1]-a[1]);return this.town.room!.at(gates[i][0]+(b[1]-a[1])/l*side,gates[i][1]-(b[0]-a[0])/l*side)}
  // Round it, and paid for it. The first time round and every new best pay in full.
  pass(){
    const t=this.town,time=Math.round(this.time*10)/10,{hits}=this,old=t.games.best.cones,top=old===undefined||time<old;this.clear();t.swap("school");
    t.games.record("cones",time,true);t.games.pay(150,top);t.game.emit(top?"win":"coin",t.game.hero,.8,"cones");
    t.open({title:seconds(time),text:old===undefined?"You are round. Taxi fares pay more from now on.":top?"A new best.":"Your best is "+seconds(old)+".",facts:[["Cones hit",String(hits)],["Paid",cash(t.games.last.paid??0)]],rows:[{text:"Go again",act:()=>this.drive()},{text:"Leave",act:()=>t.close()}]});
  }
  // No panel and no question. A word about it, a moment to see what happened, and the same course again.
  fail(why:string){this.tries++;this.town.game.emit("fail",this.town.game.hero,.4,"test");this.town.tell("Again. "+why);this.over=1.5}
  clear(){
    const g=this.town.game,mine=new Set<Loose>(this.cones);for(const o of [g,g.city])if(o)o.items=o.items.filter(o=>!mine.has(o));
    if(this.car){if(g.hero.ride===this.car.id){g.hero.ride="";g.hero.state="foot"}g.cars=g.cars.filter(c=>c!==this.car);this.car=undefined}this.cones=[];this.now=false;
  }
  step(dt:number){
    const t=this.town,g=t.game,h=g.hero;if(!this.now||t.menu)return;
    if(this.over){this.over-=dt;this.fly(dt);if(this.over<=0){this.over=0;this.drive(true)}return}
    // The clock starts with him.
    if(this.going)this.time+=dt;else if(Math.hypot(h.vx,h.vz)>1)this.going=true;
    this.fly(dt);
    const r=t.room!,q=r.local(h),n=this.gate,[a,b]=[lane(n+.9),lane(n+1.1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]),x=q.x-gates[n][0],z=q.z-gates[n][1],on=(x*(b[0]-a[0])+z*(b[1]-a[1]))/l,off=Math.abs(x*(b[1]-a[1])-z*(b[0]-a[0]))/l;
    for(const o of this.cones){
      if(!o.down&&g.riding&&g.gap(g.riding,o)<.2){const v=Math.hypot(h.vx,h.vz),k=g.rng()-.5;Object.assign(o,{down:true,vx:h.vx*1.15-h.vz*k*.6,vz:h.vz*1.15+h.vx*k*.6,vy:4.5+v*.22,spin:9+v*.5,yaw:Math.atan2(h.vx,h.vz)});this.hits++;g.emit("break",o,.3,"cone")}
    }
    if(on>0&&on<4&&off<8){
      if(off<half+.3)g.emit("coin",h,.4);else{this.time+=3;g.emit("shut",h);t.tell("Missed the gate. Three seconds gone.")}
      this.gate++;if(this.gate>=gates.length&&this.hits<=this.most){this.pass();return}
    }
    if(h.state!=="ride"){this.clear();t.swap("school");return}if(this.hits>this.most)this.fail("Too many cones down. Slow in, quick out.");else if(this.time>this.limit)this.fail("Out of time.");
  }
  // Cones in the air, and what becomes of them.
  fly(dt:number){
    const g=this.town.game;
    for(const c of this.cones)if(c.vx||c.vy||c.vz){
      c.x+=c.vx*dt;c.z+=c.vz*dt;c.vy-=22*dt;c.y+=c.vy*dt;c.tilt+=c.spin*dt;const w=g.world.hit(c.x,c.z,.3,c.y,.6,.2);if(w){c.x+=w.nx*w.depth;c.z+=w.nz*w.depth;c.vx*=-.5;c.vz*=-.5}
      if(c.y<up){const hard=-c.vy;c.y=up;if(hard>2){c.vy=hard*.5;c.vx*=.72;c.vz*=.72;c.spin*=.7}else{c.vx=c.vy=c.vz=c.spin=0;c.tilt=Math.PI/2}}
    }
  }
  spots():Spot[]{const r=this.town.room;return r?.kind==="school"?[{...r.mark("yard"),r:1.6,text:"Drive the cone course",go:()=>this.drive()}]:[]}
}
lessons.open=t=>new School(t);
