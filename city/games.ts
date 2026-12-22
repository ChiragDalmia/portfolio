import type { Actor,Game,Vehicle } from "./game.ts";
import type { Prop } from "./plan.ts";
import { specs } from "./ride.ts";
import { clamp,type Point } from "./spatial.ts";

// Side games begin when you arrive and end when you leave. The score is always
// on something real: the plate on your vehicle, or the board beside the game.
export type Records=Partial<Record<"bowl"|"box"|"air"|"flat"|"buoy"|"sky",number>>;
export type Ring=Point&{y:number;yaw:number;taken:number};
const start={x:28,z:-478},finish={x:28,z:462};
const near=(a:Point,b:Point,r:number)=>(a.x-b.x)**2+(a.z-b.z)**2<r*r;
export class Games {
  game:Game;now="";score=0;time=0;shown="";until=0;best:Records;stood=false;struck=new Set<Prop>();rings:Ring[]=[];buoys:Prop[];pins:Prop[];foe?:Actor;round=0;leap?:Point&{t:number};heat=0;cops:Vehicle[]=[];lost=0;caught=0;
  constructor(game:Game,best:Records={}){
    this.game=game;this.best=best;const {plan}=game;
    this.buoys=plan.props.filter(p=>p.kind==="buoy");this.pins=plan.props.filter(p=>p.kind==="pin");
    [[438,-60,24],[392,-128,46],[300,-172,66],[196,-150,82],[120,-66,96],[128,70,104],[214,150,84],[322,132,58],[410,60,36]].forEach(([x,z,y],i,l)=>{const n=l[(i+1)%l.length];this.rings.push({x,z,y,yaw:Math.atan2(n[0]-x,n[1]-z),taken:-99})});
  }
  show(text:string,seconds=2.2){this.shown=text;this.until=this.game.time+seconds}
  // What the plate or the board reads right now.
  get text(){return this.game.time<this.until?this.shown:""}
  record(id:keyof Records,value:number,low=false){const old=this.best[id];if(old!==undefined&&(low?value>=old:value<=old))return false;this.best[id]=value;return old!==undefined||!low}
  pay(cash:number,big=false){this.game.cash+=cash;this.game.emit("coin",this.game.hero,clamp(cash/300));if(big)this.game.emit("cheer",this.game.hero)}
  end(){this.now="";this.score=0;this.time=0}
  update(dt:number,busy=false,between=false){
    this.time+=dt;
    // A job has the whole stage once it is under way. On the road to one, only the ring is open.
    if(busy){if(between&&(!this.now||this.now==="box")){this.box();if(this.now)return}this.halt();return}
    this.air();this.bowl();this.flat();this.buoy();this.sky();this.box();this.patrol(dt);
  }
  halt(){
    if(this.now==="buoy")this.reset();if(this.foe){const f=this.foe;this.game.actors=this.game.actors.filter(a=>a!==f);this.foe=undefined}
    if(this.now)this.end();this.until=0;this.leap=undefined;this.stood=false;if(this.cops.length)this.stand();this.heat=0;
  }
  air(){
    const g=this.game,c=g.riding;
    if(!c||specs[c.model].kind==="plane"){this.leap=undefined;return}
    // Ramps, roofs and hills pay. The jump button is its own reward.
    if(!c.ground){this.leap??={x:c.x,z:c.z,t:c.hopped?Infinity:g.time};return}
    const l=this.leap;this.leap=undefined;if(!l||!(g.time-l.t>=.85))return;
    const m=Math.round(Math.hypot(c.x-l.x,c.z-l.z));if(m<18)return;
    const top=this.record("air",m);this.show(m+" M"+(top?" !":""),2.6);this.pay(m*2,top);
  }
  bowl(){
    const g=this.game,down=this.pins.filter(p=>g.gone.has(p)).length,fresh=this.stood;this.stood=!down;
    if(this.now==="bowl"){
      if(down>this.score){this.score=down;this.until=g.time+3;this.shown=down===10?"STRIKE":String(down)}
      if(this.time>4.5){const all=this.score===10;this.record("bowl",this.score);this.pay(this.score*20+(all?300:0),all);this.end()}
    }else if(down&&fresh&&!this.now&&near(g.hero,{x:96,z:-455},45)){this.now="bowl";this.time=0;this.score=0}
    // One throw, one score. The pins are set up again as soon as you turn for another go.
    else if(down&&this.time>2&&!near(g.hero,{x:96,z:-455},17)){for(const p of this.pins)g.gone.delete(p);g.loose=g.loose.filter(p=>p.kind!=="pin");this.stood=true}
  }
  flat(){
    const g=this.game,h=g.hero,c=g.riding;
    if(this.now==="flat"){
      if(!c||Math.abs(h.x-28)>75){this.end();return}
      this.show(this.time.toFixed(1),.4);
      if(h.z>finish.z&&Math.abs(h.x-28)<16){const t=Math.round(this.time*10)/10,top=this.record("flat",t,true);this.show(t.toFixed(1)+(top?" !":""),4);this.pay(Math.max(50,Math.round(900-t*28)),top||t<16);this.end()}
    }else if(!this.now&&c&&h.vz>9&&Math.abs(h.x-28)<13&&h.z>start.z&&h.z<start.z+6){this.now="flat";this.time=0;g.emit("start",h)}
  }
  buoy(){
    const g=this.game,c=g.riding;for(const p of this.buoys)if(g.gone.has(p))this.struck.add(p);else if(this.now==="buoy"&&this.struck.has(p))g.gone.add(p);else this.struck.delete(p);
    const hit=this.struck.size;
    if(this.now==="buoy"){
      if(!c||specs[c.model].kind!=="boat"){this.reset();this.end();return}
      if(hit>this.score){this.score=hit;this.pay(60)}
      this.show(hit+"/"+this.buoys.length+" "+Math.max(0,70-this.time).toFixed(0),.4);
      if(hit===this.buoys.length||this.time>70){const all=hit===this.buoys.length,top=all&&this.record("buoy",Math.round(this.time*10)/10,true);this.show(all?this.time.toFixed(1)+(top?" !":""):"TIME",3);if(all)this.pay(700,true);this.reset();this.end()}
    }else if(!this.now&&hit&&c&&specs[c.model].kind==="boat"){this.now="buoy";this.time=0;this.score=0;g.emit("start",c)}
  }
  reset(){const g=this.game;this.struck.clear();for(const p of this.buoys)g.gone.delete(p);g.loose=g.loose.filter(p=>p.kind!=="buoy")}
  sky(){
    const g=this.game,h=g.hero;
    for(const r of this.rings){
      if(g.time-r.taken<20||Math.abs(r.x-h.x)>9||Math.abs(r.z-h.z)>9||Math.abs(r.y-h.y)>9)continue;
      r.taken=g.time;const n=this.rings.filter(o=>g.time-o.taken<20).length;this.show(n+"/"+this.rings.length,2.4);this.record("sky",n);this.pay(50*n,n===this.rings.length);g.emit("start",r,n/9);
    }
  }
  box(){
    const g=this.game,h=g.hero,ring=g.plan.spots.ring,inside=near(h,ring,6)&&h.state!=="ride";
    if(this.now!=="box"){if(this.now||!inside||this.time<2)return;this.now="box";this.round=0;this.score=0}
    if(!near(h,ring,15)){if(this.foe)g.actors=g.actors.filter(a=>a!==this.foe);this.foe=undefined;this.end();return}
    const f=this.foe;
    if(f&&f.hp>0){if(f.state==="stroll"||f.state==="film"||f.state==="flee"){f.state="fight";f.until=g.time+60}return}
    if(f&&f.state==="down"){if(this.score<this.round){this.score=this.round;this.pay(80*this.round,this.round>=4);this.record("box",this.round);this.show("K.O. "+this.round,2.6);this.time=0}f.until=g.time+2;if(this.time<1.6)return;g.actors=g.actors.filter(a=>a!==f)}
    if(!inside)return;
    this.round++;const a=g.person("foe"+this.round,["Tiny","Mrs. Gupta","Jab Jones","The Dentist","Big Lou"][(this.round-1)%5],["kid","retiree","surfer","suit","gym"][(this.round-1)%5]==="kid"?"skater":["","retiree","surfer","suit","gym"][(this.round-1)%5],ring.x+2.6,ring.z+2.6,0,0);
    a.floor=undefined;a.hp=1+Math.min(4,this.round);a.state="fight";a.until=g.time+60;a.cash=0;g.actors.push(a);this.foe=a;g.speak(a,["Ding ding, tiny!","I brought my own gloves.","Float like a taco!","This won't hurt. Much.","You're in my light."][(this.round-1)%5]);g.emit("start",a);
  }
  // Enough chaos in public and the beach patrol comes for a word.
  patrol(dt:number){
    const g=this.game,h=g.hero;
    if(this.now==="box")this.heat=0;else for(const e of g.events)if(e.kind==="punch"&&e.force>.9||e.kind==="hit"&&g.riding&&e.force>.3)this.heat=Math.min(8,this.heat+1);
    this.heat=Math.max(0,this.heat-dt*(this.cops.length?0:.07));
    if(this.heat>=4&&!this.cops.length){
      this.lost=this.caught=0;const p=g.world.road(h.x-h.vx*2-Math.sin(g.view)*60,h.z-h.vz*2-Math.cos(g.view)*60);if(!p)return;
      for(const k of [0,1]){const id="cop"+k,c=g.vehicle(id)??g.car(id,"buggy",0,0,0,"#f4efe2");Object.assign(c,{x:p.x+k*4,z:p.z+k*4,y:g.world.floor(p.x,p.z,p.y+1),yaw:p.yaw,vx:0,vz:0,driver:"cop",left:0});this.cops.push(c)}
      g.emit("start",p,1,"siren");
    }
    if(!this.cops.length)return;
    let close=1e9;this.cops.forEach((c,i)=>{const d=Math.hypot(c.x-h.x,c.z-h.z);close=Math.min(close,d);if(g.hero.ride===c.id){this.cops=this.cops.filter(o=>o!==c);return}
      c.goal={x:h.x+Math.cos(h.yaw)*(i?3:-3)+h.vx*.3,z:h.z-Math.sin(h.yaw)*(i?3:-3)+h.vz*.3,v:h.state==="ride"?clamp(Math.hypot(h.vx,h.vz)+(d>30?7:-1),12,42):d>12?15:0}});
    this.lost=close>95?this.lost+dt:0;
    this.caught=close<13&&(h.state==="foot"||h.state==="ride"&&Math.hypot(h.vx,h.vz)<2)?this.caught+dt:Math.max(0,this.caught-dt);
    if(this.lost>5){this.stand();this.pay(150);this.show("GONE",2)}
    else if(this.caught>3){const fine=Math.min(g.cash,60);g.cash-=fine;g.emit("coin",h,.2);const a=g.actors.filter(o=>!o.fixed&&o.state!=="down").sort((p,q)=>Math.hypot(p.x-h.x,p.z-h.z)-Math.hypot(q.x-h.x,q.z-h.z))[0];if(a)g.speak(a,"Ooh, busted! Sixty bucks!");this.stand()}
  }
  stand(){for(const c of this.cops){c.driver="";c.goal=undefined;c.left=this.game.time-30;c.home={x:c.x,y:c.y,z:c.z,yaw:c.yaw}}this.cops=[];this.heat=0;this.lost=this.caught=0}
}
export { finish,start };
