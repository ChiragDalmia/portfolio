import type { Actor,Game,Vehicle } from "./game.ts";
import type { Prop } from "./plan.ts";
import { specs } from "./ride.ts";
import { clamp,type Point } from "./spatial.ts";
import { along,nearestAlong } from "./land.ts";
import { route } from "./trail.ts";

// Side games begin when you arrive and end when you leave. The score is on your plate or the board beside the game.
export type Records=Partial<Record<"bowl"|"box"|"air"|"flat"|"buoy"|"sky",number>>;
// Who holds each record until Zip does.
export const house:Record<keyof Records,[string,number]>={bowl:["MOXIE",7],box:["NANA",2],air:["FERRO",40],flat:["DUKE",19],buoy:["MOXIE",55],sky:["FERRO",5]};
export type Ring=Point&{y:number;yaw:number;taken:number};
const start={x:28,z:-478},finish={x:28,z:462},canvas={x:84,z:-182};
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z),near=(a:Point,b:Point,r:number)=>gap(a,b)<r;
export class Games {
  game:Game;now="";score=0;time=0;shown="";until=0;best:Records;stood=false;struck=new Set<Prop>();rings:Ring[]=[];buoys:Prop[];pins:Prop[];foe?:Actor;round=0;leap?:Point&{t:number};heat=0;cops:Vehicle[]=[];leaving:Vehicle[]=[];officer?:Actor&{car:Vehicle;due:number};calls=0;chase=0;lost=0;caught=0;seen=false;
  constructor(game:Game,best:Records={}){
    this.game=game;this.best=best;const {plan}=game;
    this.buoys=plan.props.filter(p=>p.kind==="buoy");this.pins=plan.props.filter(p=>p.kind==="pin");
    [[438,-60,24],[392,-128,46],[300,-172,66],[196,-150,82],[120,-66,96],[128,70,104],[214,150,84],[322,132,58],[410,60,36]].forEach(([x,z,y],i,l)=>{const n=l[(i+1)%l.length];this.rings.push({x,z,y,yaw:Math.atan2(n[0]-x,n[1]-z),taken:-99})});
  }
  show(text:string,seconds=2.2){this.shown=text;this.until=this.game.time+seconds}
  // What the plate or the board reads right now.
  get text(){return this.game.time<this.until?this.shown:""}
  record(id:keyof Records,value:number,low=false){const old=this.best[id],beats=(n:number)=>low?value<n:value>n;if(old!==undefined&&!beats(old))return false;this.best[id]=value;return beats(house[id][1])}
  pay(cash:number,big=false){this.game.cash+=cash;this.game.emit("coin",this.game.hero,clamp(cash/300));if(big)this.game.emit("cheer",this.game.hero)}
  end(){this.now="";this.score=0;this.time=0}
  update(dt:number,busy=false,between=false){
    this.time+=dt;this.depart();
    // A job has the whole stage once it is under way. On the road to one, whatever needs no clock and no police is open.
    if(busy&&!between||busy&&(this.now==="flat"||this.now==="buoy"||this.cops.length)){this.halt();return}
    if(busy){this.heat=0;this.air();this.bowl();this.sky();this.box();return}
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
      // Half a minute to find the next one, and the whole run counts until then.
      r.taken=g.time;let n=0;for(const o of this.rings)if(g.time-o.taken<20){o.taken=g.time+10;n++}
      this.show(n+"/"+this.rings.length,2.4);this.record("sky",n);this.pay(50*n,n===this.rings.length);g.emit("start",r,n/9);
    }
  }
  box(){
    const g=this.game,h=g.hero,inside=Math.max(Math.abs(h.x-canvas.x),Math.abs(h.z-canvas.z))<4.4&&h.y>1.55&&h.state!=="ride";
    if(this.now!=="box"){if(this.now||!inside||this.time<2)return;this.now="box";this.round=0;this.score=0}
    if(!near(h,canvas,15)){if(this.foe)g.actors=g.actors.filter(a=>a!==this.foe);this.foe=undefined;this.end();return}
    const f=this.foe;
    if(f&&f.hp>0){if(f.state==="stroll"||f.state==="film"||f.state==="flee"){f.state="fight";f.until=g.time+60}return}
    if(f&&f.state==="down"){if(this.score<this.round){this.score=this.round;this.pay(80*this.round,this.round>=4);this.record("box",this.round);this.show("K.O. "+this.round,2.6);this.time=0}f.until=g.time+2;if(this.time<1.6)return;g.actors=g.actors.filter(a=>a!==f)}
    if(!inside)return;
    this.round++;const a=g.person("foe"+this.round,["Tiny","Mrs. Gupta","Jab Jones","The Dentist","Big Lou"][(this.round-1)%5],["kid","retiree","surfer","suit","gym"][(this.round-1)%5]==="kid"?"skater":["","retiree","surfer","suit","gym"][(this.round-1)%5],canvas.x+2.6,canvas.z+2.6,0,0);
    a.floor=undefined;a.hp=1+Math.min(4,this.round);a.state="fight";a.until=g.time+60;a.cash=0;g.actors.push(a);this.foe=a;g.speak(a,["Ding ding, tiny!","I brought my own gloves.","Float like a taco!","This won't hurt. Much.","You're in my light."][(this.round-1)%5]);g.emit("start",a);
  }
  // Enough chaos in public and the beach patrol comes for a word.
  patrol(dt:number){
    const g=this.game,h=g.hero;
    if(this.now==="box")this.heat=0;else for(const e of g.events)if(e.kind==="punch"&&e.force>.9||e.kind==="hit"&&g.riding&&e.force>.3)this.heat=Math.min(8,this.heat+1);
    this.heat=Math.max(0,this.heat-dt*(this.cops.length?0:.07));
    if(this.heat>=4&&!this.cops.length){
      this.lost=this.caught=this.chase=0;this.seen=false;if(this.leaving.length){this.cops=this.leaving;this.leaving=[]}
      else{
        // They come from out of sight, by whichever stretch of road is the shortest drive.
        const at={x:h.x-h.vx*2,z:h.z-h.vz*2},all=g.plan.tracks.filter(t=>t.way.kind!=="bridge").flatMap(t=>Array.from({length:Math.floor(t.length/14)},(_,i)=>{const q=along(t,7+i*14);return {...q,cost:gap(q,at)+Math.abs(q.y-h.y)*6}}));
        let p:typeof all[number]|undefined,least=Infinity;
        for(const q of all.filter(q=>gap(q,at)>42).sort((a,b)=>a.cost-b.cost).filter((_,i)=>i%2===0).slice(0,14)){
          let l=g.flow.unseen(q.x,q.z,q.yaw)?0:80,o:Point=q;for(const n of route(g.plan,q,h)){l+=gap(n,o);o=n}if(l<least){least=l;p=q}
        }
        if(!p)return;const fx=Math.sin(p.yaw),fz=Math.cos(p.yaw);
        for(const k of [-3.5,3.5]){const c=g.car("cop"+this.calls++,"buggy",p.x+fx*k,p.z+fz*k,p.yaw,"#f4efe2",g.world.floor(p.x+fx*k,p.z+fz*k,p.y+1));c.driver="cop";this.cops.push(c)}
      }
      g.emit("start",this.cops[0],1,"siren");
    }
    this.cops=this.cops.filter(c=>this.mine(c));if(!this.cops.length)return;
    let close=1e9;const slow=h.state==="foot"||h.state==="ride"&&Math.hypot(h.vx,h.vz)<2;
    this.cops.forEach((c,i)=>{
      const d=g.pursue(c,i,h.state==="ride"?clamp(Math.hypot(h.vx,h.vz)+(gap(c,h)>30?9:-1),12,Math.max(24,44-this.chase*1.3)):gap(c,h)>40?28:gap(c,h)>11?14:0);close=Math.min(close,d);
      if(!this.officer&&slow&&d<13&&Math.hypot(c.vx,c.vz)<2.5&&Math.abs(c.y-h.y)<3){
        const side=Math.sign((h.x-c.x)*Math.cos(c.yaw)-(h.z-c.z)*Math.sin(c.yaw))||1,o=g.person("officer"+this.calls,"Officer Sandy","cop",c.x+Math.cos(c.yaw)*side*1.8,c.z-Math.sin(c.yaw)*side*1.8,c.yaw,0,c.y+.5);
        o.floor=undefined;o.hp=3;o.pace=3.4;o.cash=0;g.actors.push(o);this.officer=Object.assign(o,{car:c,due:Infinity});c.driver="";g.emit("door",c,1,c.model)}
    });
    // Nobody has shaken off a patrol that never came near him.
    this.seen||=close<75;this.lost=this.seen&&close>75?this.lost+dt:0;if(!slow||close>13)this.chase+=dt;
    this.caught=close<13&&slow?this.caught+dt:Math.max(0,this.caught-dt);
    if(this.lost>2.5||this.chase>25){if(this.seen||!slow){this.pay(150);this.show("GONE",2)}this.stand()}
    else if(this.caught>3){
      const fine=Math.min(g.cash,60);g.cash-=fine;g.emit("coin",h,.2);const o=this.officer&&gap(this.officer,h)<14&&this.officer.state!=="down"?this.officer:g.actors.filter(o=>!o.fixed&&o.state!=="down").sort((p,q)=>gap(p,h)-gap(q,h))[0];
      if(o)g.speak(o,o!==this.officer?"Ooh, busted!":fine?`Busted! That's ${fine} bucks.`:"Busted! Broke? Just go home.");this.stand();
    }
  }
  // A patrol car the hero takes is a car like any other.
  mine(c:Vehicle){if(this.game.hero.ride!==c.id)return true;c.home={x:c.x,y:c.y,z:c.z,yaw:c.yaw};return false}
  // Afterwards they get back in and drive off like anybody else, and are only taken away once out of sight.
  depart(){
    const g=this.game,h=g.hero,o=this.officer;
    if(o){
      // No patrol car runs into its own officer.
      for(const c of [...this.cops,...this.leaving]){const v=Math.hypot(c.vx,c.vz),top=Math.max(2,(gap(c,o)-4)*3);if(v>top&&h.ride!==c.id){c.vx*=top/v;c.vz*=top/v}}
      const c=o.car,home=this.leaving.includes(c)||gap(c,h)>20||h.ride===c.id;
      if(o.state!=="down"&&o.state!=="fight"){o.state="follow";o.until=g.time+9;const to=home?c:h;o.goal={x:to.x,z:to.z}}
      const gone=h.ride===c.id;if(home&&(gone?gap(o,h)>60||g.flow.hidden(o.x,o.z,60):gap(o,c)<2.3||g.flow.hidden(o.x,o.z,60))){g.actors=g.actors.filter(a=>a!==o);this.officer=undefined;if(!gone&&!c.driver){c.driver="cop";g.emit("door",c,.6,c.model)}}
    }
    this.leaving=this.leaving.filter((c,i)=>{
      if(!this.mine(c))return false;if(this.officer&&(this.officer.car===c||g.time<this.officer.due))return true;
      if(gap(c,h)>90||g.flow.hidden(c.x,c.z,90)){g.cars=g.cars.filter(k=>k!==c);return false}
      if(!c.track){
        const on=g.plan.tracks.filter(t=>t.way.traffic).map(t=>({t,...nearestAlong(t,c)})).find(n=>n.d<n.t.way.width/2);
        if(on){c.track=on.t;c.dir=Math.cos(along(on.t,on.s).yaw-c.yaw)<0?-1:1;c.goal=c.way=undefined}
        else{if(!c.way||(g.tick+i*17)%45===0){const p=g.world.road(c.x+(c.x-h.x)*.6,c.z+(c.z-h.z)*.6);c.way=p?route(g.plan,c,p):[]}c.goal={...c.way.find(p=>gap(p,c)>9)??{x:c.x+Math.sin(c.yaw)*30,z:c.z+Math.cos(c.yaw)*30},v:12}}
      }
      return true;
    });
  }
  stand(){for(const c of this.cops){c.goal=c.way=c.track=undefined;this.leaving.push(c)}this.cops=[];this.heat=0;this.lost=this.caught=this.chase=0;if(this.officer)this.officer.due=this.game.time+12}
}
export { finish,start };
