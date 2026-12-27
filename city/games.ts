import type { Actor,Game,Vehicle } from "./game.ts";
import type { Prop } from "./plan.ts";
import { specs,speed } from "./ride.ts";
import { angle,clamp,wrap,type Point } from "./spatial.ts";

// Side games begin when you arrive and end when you leave. The score is on the screen or the board beside the game.
export type Board="bowl"|"box"|"air"|"flat"|"buoy"|"sky"|"cones";
export type Records=Partial<Record<Board,number>>;
// Who holds each record until you do.
export const house:Record<Board,[string,number]>={bowl:["MOXIE",70],box:["GUPTA",25],air:["FERRO",40],flat:["DUKE",15.5],buoy:["MOXIE",55],sky:["FERRO",5],cones:["NANA",15]};
export type Ring=Point&{y:number;yaw:number;taken:number;size:number};
// The far arch stands well short of the end of the road, so there is room to stop.
const start={x:28,z:-478},finish={x:28,z:290};
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
// The patrol and the ring come with the rest of the city, a moment after it opens.
export const beat:{box?:(this:Games)=>void;patrol?:(this:Games,dt:number)=>void;depart?:(this:Games)=>void}={};
export class Games {
  game:Game;now="";score=0;time=0;shown="";until=0;best:Records;struck=new Set<Prop>();rings:Ring[]=[];buoys:Prop[];foe?:Actor;leap?:Point&{t:number};rest=false;calm=false;due?:number;heat=0;cops:Vehicle[]=[];leaving:Vehicle[]=[];officer?:Actor&{car:Vehicle;due:number};calls=0;slow=0;chase=0;lost=0;caught=0;seen=false;warned=0;why=0;told=0;lines=0;last:{id:string;score:number;at:number;paid?:number}={id:"",score:0,at:-1};
  // Which hand she shows (1 is his left), from when until when, and how much breath he has left.
  pad={side:1,up:0,off:0,n:0,wind:1,puff:0,show:0,land:-9};
  constructor(game:Game,best:Records={}){
    this.game=game;this.best=best;const {plan}=game;
    this.buoys=plan.props.filter(p=>p.kind==="buoy");
    // A first lesson in the order of the controls: straight on, up, a turn, down low, a hard bank past the yacht. Then the bridge, for show.
    [[478,130,16,1.8],[474,296,42,1.7],[388,428,42,1.6],[240,378,13,1.6],[322,212,20,1.5],[298,66,26,1.3],[249,-30,14,1],[318,-160,34,1.3],[452,-216,30,1.5]].forEach(([x,z,y,size],i,l)=>{
      // Each one faces half way between where you come from and where you go next.
      const a=l[(i+8)%9],b=l[(i+1)%9],from=i?angle({x:a[0],z:a[1]},{x,z}):0;this.rings.push({x,z,y,size,yaw:from+wrap(angle({x,z},{x:b[0],z:b[1]})-from)/2,taken:-99})});
  }
  show(text:string,seconds=2.2){this.shown=text;this.until=this.game.time+seconds}
  // What the plate or the board reads right now.
  get text(){return this.game.time<this.until?this.shown:""}
  record(id:Board,value:number,low=false){this.last={id,score:value,at:this.game.time};const old=this.best[id],beats=(n:number)=>low?value<n:value>n;if(old!==undefined&&!beats(old))return false;this.best[id]=value;return beats(house[id][1])}
  // A new best pays properly. After that it is mostly for the fun of it. In a mission it waits, and comes with the pay for that.
  pay(cash:number,big=false){cash=Math.round(big?cash:cash*.2);this.last.paid=cash;if(this.due===undefined)this.game.cash+=cash;else this.due+=cash;this.game.emit("coin",this.game.hero,clamp(cash/300));if(big)this.game.emit("cheer",this.game.hero)}
  end(){this.now="";this.score=0;this.time=0}
  // A mission may ask for some of these. Then those run and the rest stay shut.
  update(dt:number,busy=false,uses?:string[]){
    this.time+=dt;this.depart();
    if(uses){if(this.now&&!uses.includes(this.now))this.halt();for(const k of uses)if(k==="patrol")this.patrol(dt);else if(k!=="bowl")this[k as "air"]();return}
    // A mission has the whole stage. On a job, whatever needs no clock and no police stays open.
    if(busy){if(this.now==="flat"||this.now==="buoy"||this.cops.length)this.halt();this.heat=0;this.air();this.sky();this.box();return}
    this.air();this.flat();this.buoy();this.sky();this.box();this.patrol(dt);
  }
  halt(){
    if(this.now==="buoy")this.reset();this.bow();
    if(this.now)this.end();this.until=0;this.leap=undefined;if(this.cops.length)this.stand();this.heat=0;
  }
  air(){
    // Thrown off on the way, he still lands somewhere.
    const g=this.game,c=g.riding??(this.leap&&g.hero.state==="tumble"?g.hero:undefined);
    if(!c||"model" in c&&specs[c.model].kind==="plane"){this.leap=undefined;return}
    // Ramps, roofs and hills pay. A hop is its own reward.
    if(!c.ground){this.leap??={x:c.x,z:c.z,t:(c as Vehicle).hopped?Infinity:g.time};return}
    const l=this.leap;this.leap=undefined;if(!l||!(g.time-l.t>=.85))return;
    const m=Math.round(Math.hypot(c.x-l.x,c.z-l.z));if(m<18)return;
    const top=this.record("air",m);this.show(m+" M"+(top?" !":""),2.6);this.pay(m*3,top);
  }
  flat(){
    const g=this.game,h=g.hero,c=g.riding;
    if(this.now==="flat"){
      // Whoever slows down is only driving to the shops, and a clock would tell him nothing.
      this.slow=c&&h.vz>9?0:this.slow+1/60;if(!c||Math.abs(h.x-28)>75||this.slow>2){this.end();return}
      this.show(this.time.toFixed(1),.4);
      if(h.z>finish.z&&Math.abs(h.x-28)<16){const t=Math.round(this.time*10)/10,top=this.record("flat",t,true);this.show(t.toFixed(1)+(top?" !":""),4);this.pay(250,top);this.end()}
    }else if(!this.now&&c&&h.vz>16&&Math.abs(h.x-28)<13&&h.z>start.z&&h.z<start.z+6){this.now="flat";this.time=this.slow=0;g.emit("start",h)}
  }
  buoy(){
    const g=this.game,c=g.riding;
    // They pop up again around the boat, so nothing starts until it has left them all behind.
    if(this.calm){if(c&&this.buoys.some(p=>gap(p,c)<45))return;this.calm=false;this.reset()}
    // The bow wave of a boat at speed is enough.
    if(c&&specs[c.model].kind==="boat"&&speed(c)>5)for(const p of this.buoys)if(gap(p,c)<4.5&&!g.gone.has(p))g.smash(p,c.vx,c.vz);
    for(const p of this.buoys)if(g.gone.has(p))this.struck.add(p);else if(this.now==="buoy"&&this.struck.has(p))g.gone.add(p);else this.struck.delete(p);
    const hit=this.struck.size;
    if(this.now==="buoy"){
      if(!c||specs[c.model].kind!=="boat"){this.reset();this.end();return}
      if(hit>this.score){this.score=hit;g.emit("coin",c,.3)}
      this.show(hit+"/"+this.buoys.length+" "+Math.max(0,120-this.time).toFixed(0)+" s",.4);
      if(hit===this.buoys.length||this.time>120){const all=hit===this.buoys.length,top=all&&this.record("buoy",Math.round(this.time*10)/10,true);this.show(all?this.time.toFixed(1)+(top?" !":""):"TIME",3);if(all)this.pay(300,!!top);else this.last={id:"late",score:hit,at:g.time};this.reset();this.end();this.calm=true}
    }else if(!this.now&&hit&&c&&specs[c.model].kind==="boat"){this.now="buoy";this.time=0;this.score=0;g.emit("start",c)}
  }
  reset(){const g=this.game;this.struck.clear();for(const p of this.buoys)g.gone.delete(p);g.loose=g.loose.filter(p=>p.kind!=="buoy")}
  sky(){
    const g=this.game,h=g.hero;
    for(const r of this.rings){
      if(g.time-r.taken<20||Math.abs(r.x-h.x)>9*r.size||Math.abs(r.z-h.z)>9*r.size||Math.abs(r.y-h.y)>9*r.size)continue;
      // Half a minute to find the next one, and the whole run counts until then.
      r.taken=g.time;let n=0;for(const o of this.rings)if(g.time-o.taken<20){o.taken=g.time+10;n++}
      this.show(n+"/"+this.rings.length,2.4);const top=this.record("sky",n);this.pay(30*n,top);g.emit("start",r,n/9);
    }
  }
  // Pad work: thirty seconds with Mrs. Gupta. She plants her feet, shows him a pad and takes it away again. Nobody is ever hit.
  get open(){const p=this.pad;return this.now==="box"&&this.time>=p.up&&this.time<p.off&&p.land<p.up}
  box(){beat.box?.call(this)}
  // The round is over. She stays in the ring, where she lives.
  bow(){const f=this.foe,h=this.game.hero;if(!f)return;Object.assign(f,{role:undefined,state:"still",fixed:true,clip:undefined,goal:undefined,home:{x:f.x,z:f.z}});h.clip=undefined;this.foe=undefined}
  patrol(dt:number){beat.patrol?.call(this,dt)}
  // A patrol car the hero takes is a car like any other.
  mine(c:Vehicle){if(this.game.hero.ride!==c.id)return true;c.home={x:c.x,y:c.y,z:c.z,yaw:c.yaw};return false}
  depart(){beat.depart?.call(this)}
  stand(){if(this.cops.length)this.last={id:"patrol",score:this.lines>2?0:1,at:this.game.time};for(const c of this.cops){c.goal=c.way=c.track=undefined;this.leaving.push(c)}this.cops=[];this.heat=0;this.lost=this.caught=this.chase=0;if(this.officer)this.officer.due=this.game.time+12}
}
export { finish,start };
