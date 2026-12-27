import type { Actor,Game,Vehicle } from "./game.ts";
import type { Prop } from "./plan.ts";
import { specs,speed } from "./ride.ts";
import { angle,clamp,wrap,type Point } from "./spatial.ts";
import { along,nearestAlong } from "./land.ts";
import { roads,Search } from "./trail.ts";

// Side games begin when you arrive and end when you leave. The score is on the screen or the board beside the game.
export type Board="bowl"|"box"|"air"|"flat"|"buoy"|"sky"|"cones";
export type Records=Partial<Record<Board,number>>;
// Who holds each record until you do.
export const house:Record<Board,[string,number]>={bowl:["MOXIE",70],box:["GUPTA",25],air:["FERRO",40],flat:["DUKE",19],buoy:["MOXIE",55],sky:["FERRO",5],cones:["NANA",15]};
export type Ring=Point&{y:number;yaw:number;taken:number;size:number};
const start={x:28,z:-478},finish={x:28,z:462},canvas={x:84,z:-182};
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z),near=(a:Point,b:Point,r:number)=>gap(a,b)<r;
export class Games {
  game:Game;now="";score=0;time=0;shown="";until=0;best:Records;struck=new Set<Prop>();rings:Ring[]=[];buoys:Prop[];foe?:Actor;leap?:Point&{t:number};heat=0;cops:Vehicle[]=[];leaving:Vehicle[]=[];officer?:Actor&{car:Vehicle;due:number};calls=0;chase=0;lost=0;caught=0;seen=false;warned=0;why=0;told=0;lines=0;last={id:"",score:0,at:-1};
  // Which hand she shows (1 is his left), from when until when, and how much breath he has left.
  pad={side:1,up:0,off:0,n:0,wind:1,puff:0,show:0};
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
  // A new best pays properly. After that it is mostly for the fun of it.
  pay(cash:number,big=false){cash=Math.round(big?cash:cash*.2);this.game.cash+=cash;this.game.emit("coin",this.game.hero,clamp(cash/300));if(big)this.game.emit("cheer",this.game.hero)}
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
      if(!c||Math.abs(h.x-28)>75){this.end();return}
      this.show(this.time.toFixed(1),.4);
      if(h.z>finish.z&&Math.abs(h.x-28)<16){const t=Math.round(this.time*10)/10,top=this.record("flat",t,true);this.show(t.toFixed(1)+(top?" !":""),4);this.pay(250,top);this.end()}
    }else if(!this.now&&c&&h.vz>9&&Math.abs(h.x-28)<13&&h.z>start.z&&h.z<start.z+6){this.now="flat";this.time=0;g.emit("start",h)}
  }
  buoy(){
    const g=this.game,c=g.riding;
    // The bow wave of a boat at speed is enough.
    if(c&&specs[c.model].kind==="boat"&&speed(c)>5)for(const p of this.buoys)if(gap(p,c)<4.5&&!g.gone.has(p))g.smash(p,c.vx,c.vz);
    for(const p of this.buoys)if(g.gone.has(p))this.struck.add(p);else if(this.now==="buoy"&&this.struck.has(p))g.gone.add(p);else this.struck.delete(p);
    const hit=this.struck.size;
    if(this.now==="buoy"){
      if(!c||specs[c.model].kind!=="boat"){this.reset();this.end();return}
      if(hit>this.score){this.score=hit;g.emit("coin",c,.3)}
      this.show(hit+"/"+this.buoys.length+" "+Math.max(0,120-this.time).toFixed(0),.4);
      if(hit===this.buoys.length||this.time>120){const all=hit===this.buoys.length,top=all&&this.record("buoy",Math.round(this.time*10)/10,true);this.show(all?this.time.toFixed(1)+(top?" !":""):"TIME",3);if(all)this.pay(300,!!top);this.reset();this.end()}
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
  get open(){const p=this.pad;return this.now==="box"&&this.time>=p.up&&this.time<p.off}
  box(){
    const g=this.game,h=g.hero,w=canvas,inside=(p:Point&{y:number})=>Math.max(Math.abs(p.x-w.x),Math.abs(p.z-w.z))<4.4&&p.y>1.55;
    if(this.now!=="box"){
      if(this.now||h.state==="ride"||!inside(h)||this.time<4)return;this.now="box";this.score=this.time=0;this.pad={side:-1,up:9,off:.7,n:2,wind:1,puff:0,show:0};
      let a=g.actor("gupta");if(!a){a=g.person("gupta","Mrs. Gupta","gupta",w.x,w.z);g.actors.push(a)}this.foe=a;if(!inside(a))Object.assign(a,{x:w.x+(h.x>w.x?-2:2),z:w.z+(h.z>w.z?-2:2),y:1.7});Object.assign(a,{role:"pads",state:"still",fixed:false,floor:undefined,pace:4,goal:undefined,clip:undefined});
      if(g.time>a.hush)g.speak(a,"Hit the pads, dear. Not me.");g.emit("start",a);
    }
    const f=this.foe!,p=this.pad,t=this.time,left=30-t;
    if(left<=0||gap(h,w)>6.6){if(left<=0){const top=this.record("box",this.score);this.show(this.score+(top?" !":" HITS"),4);this.pay(this.score*8,top)}this.bow();this.end();return}
    this.show(this.score+"  "+Math.ceil(left),.4);
    // Only a pad that is up counts. Anything else is air, and air costs breath.
    const miss=()=>{p.wind-=.42;if(p.wind<0){p.wind=.5;p.puff=t+1.7}};
    for(const e of g.events)if(e.kind==="punch"&&e.what==="pads"){if(this.open){this.score++;p.off=t}else{e.kind="swing";e.what=undefined;miss()}}else if(e.kind==="swing"&&e.x===h.x)miss();
    p.wind=Math.min(1,p.wind+.0028);h.clip=t<p.puff?"bow":undefined;if(t<p.puff)g.acted=true;
    if(t>=p.off){
      // Three where she stands, then somewhere else, and every second time it is a step too far to reach from here.
      const move=++p.n%3===0,far=p.n%6===0;p.side=-p.side;p.up=t+(move?.95:.36);p.off=p.up+1.15-t*.013;
      if(move){let a=angle(h,f)+(g.rng()-.5)*2.4,best=9;for(let i=0;i<6;i++,a+=1.05){const q={x:clamp(h.x+Math.sin(a)*(far?3.6:2),w.x-3.1,w.x+3.1),z:clamp(h.z+Math.cos(a)*(far?3.6:2),w.z-1.5,w.z+1)},off=Math.abs(gap(q,h)-(far?3.6:2));if(off<best-.2){best=off;f.goal=q}}const l=gap(f.goal!,f)||1,k=1+1.2/l;f.goal={x:f.x+(f.goal!.x-f.x)*k,z:f.z+(f.goal!.z-f.z)*k};f.state="follow"}
    }
    if(f.goal&&(t>=p.up||near(f,f.goal,1.25))){f.goal=undefined;f.state="still"}
    f.clip="pads";if(!f.goal)f.yaw+=wrap(angle(f,h)-f.yaw)*.2;p.show+=((this.open?p.side:0)-p.show)*.3;
    // He squares up to her while his feet are still.
    if(Math.hypot(h.vx,h.vz)<1)h.yaw+=wrap(angle(h,f)-h.yaw)*.18;
  }
  // The round is over. She stays in the ring, where she lives.
  bow(){const f=this.foe,h=this.game.hero;if(!f)return;Object.assign(f,{role:undefined,state:"still",fixed:true,clip:undefined,goal:undefined,home:{x:f.x,z:f.z}});h.clip=undefined;this.foe=undefined}
  // Enough chaos in public and the beach patrol comes for a word. A word is all it ever is.
  patrol(dt:number){
    const g=this.game,h=g.hero;
    if(this.now==="box")this.heat=0;else for(const e of g.events){
      const why=e.kind==="punch"&&e.force>.9?0:e.kind==="hit"&&g.riding&&e.force>.3?1:e.kind==="door"&&e.who==="theft"?2:-1;if(why>=0){this.why=why;this.heat=Math.min(8,this.heat+(why===2?2:1))}
    }
    this.heat=Math.max(0,this.heat-dt*(this.cops.length?0:.07));
    if(this.heat>=4&&!this.cops.length){
      this.lost=this.caught=this.chase=this.told=this.lines=0;this.seen=false;if(this.leaving.length){this.cops=this.leaving;this.leaving=[]}
      else{
        // They come from out of sight, by whichever stretch of road is the shortest drive.
        const at={x:h.x-h.vx*2,z:h.z-h.vz*2},all=g.plan.tracks.filter(t=>t.way.kind!=="bridge").flatMap(t=>Array.from({length:Math.floor(t.length/14)},(_,i)=>{const q=along(t,7+i*14);return {...q,cost:gap(q,at)+Math.abs(q.y-h.y)*6}}));
        let p:typeof all[number]|undefined,least=Infinity;
        for(const q of all.filter(q=>gap(q,at)>42).sort((a,b)=>a.cost-b.cost).filter((_,i)=>i%2===0).slice(0,14)){
          let l=(g.flow.unseen(q.x,q.z,q.yaw)?0:80)+(g.cars.some(c=>gap(c,q)<16)?60:0),o:Point=q;for(const n of roads(g.plan,q,h,true)){l+=gap(n,o);o=n}if(l<least){least=l;p=q}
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
      // A scrape on the way to him is not his doing, and they arrive in one piece.
      if(h.state!=="ride"||d>14){c.harm=0;c.dents=undefined}
      if(!this.officer&&slow&&d<13&&Math.hypot(c.vx,c.vz)<2.5&&Math.abs(c.y-h.y)<3){
        const side=Math.sign((h.x-c.x)*Math.cos(c.yaw)-(h.z-c.z)*Math.sin(c.yaw))||1,o=g.person("officer"+this.calls,"Officer Sandy","cop",c.x+Math.cos(c.yaw)*side*1.8,c.z-Math.sin(c.yaw)*side*1.8,c.yaw,0,c.y+.5);
        o.floor=undefined;o.hp=3;o.pace=3.4;o.cash=0;g.actors.push(o);this.officer=Object.assign(o,{car:c,due:Infinity});c.driver="";g.emit("door",c,1,c.model)}
    });
    // Nobody has shaken off a patrol that never came near him.
    this.seen||=close<75;this.lost=this.seen&&close>75?this.lost+dt:0;if(!slow||close>13)this.chase+=dt;
    this.caught=close<13&&slow?this.caught+dt:Math.max(0,this.caught-dt);
    if(this.lost>2.5||this.chase>25){if(this.seen||!slow)this.show("GONE",2);this.stand()}
    else if(this.caught>1){
      // She walks up to him, says what it is about, and only then lets him go.
      const o=this.officer&&gap(this.officer,h)<14&&this.officer.state!=="down"?this.officer:undefined;
      if(!o){if(this.caught>5){const p=g.actors.filter(o=>!o.fixed&&o.state!=="down").sort((p,q)=>gap(p,h)-gap(q,h))[0];if(p)g.speak(p,"Ooh, busted!");this.stand()}}
      else if(gap(o,h)<3.6||this.caught>5||this.told){
        this.told+=dt;o.hush=g.time+4;const n=Math.min(2,this.warned),at=[0,2.7,5.9,8.6][this.lines];
        if(this.told>=at&&this.lines===3){this.warned++;this.stand()}
        else if(this.told>=at)g.speak(o,[["Hi there. A word, please.","You again. Hello.","Oh good. My favourite."][n],["People say you have been swinging at them.","The pavement is for feet, not for wheels.","That car had somebody in it."][this.why],["That's a warning. Behave!","Last warning. Probably.","I'm writing this down!"][n]][this.lines++],3);
      }
    }
  }
  // A patrol car the hero takes is a car like any other.
  mine(c:Vehicle){if(this.game.hero.ride!==c.id)return true;c.home={x:c.x,y:c.y,z:c.z,yaw:c.yaw};return false}
  // Afterwards they get back in and drive off like anybody else, and are only taken away once out of sight.
  depart(){
    const g=this.game,h=g.hero,o=this.officer;
    // A patrol pulls up short of whoever is on foot. It is after a word, not after him.
    if(h.state!=="ride")for(const c of [...this.cops,...this.leaving]){const x=h.x-c.x,z=h.z-c.z,v=Math.hypot(c.vx,c.vz),top=Math.max(2,Math.sqrt(18*Math.max(0,Math.hypot(x,z)-4)));if(v>top&&x*c.vx+z*c.vz>0){c.vx*=top/v;c.vz*=top/v}}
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
        else{
          // To the closest street with traffic on it, and the same one until he is there.
          if(!c.hunt&&(!c.way?.length||(g.tick+i*17)%45===0)){const p=c.way?.at(-1)??g.plan.tracks.filter(t=>t.way.traffic).map(t=>{const n=nearestAlong(t,c);return {...along(t,n.s),d:n.d}}).sort((a,b)=>a.d-b.d)[0];c.hunt=new Search(g.plan,c,p)}
          const way=c.hunt?.step(200);if(way){c.way=way;c.hunt=undefined}c.goal={...c.way?.find(p=>gap(p,c)>9)??{x:c.x+Math.sin(c.yaw)*30,z:c.z+Math.cos(c.yaw)*30},v:12}}
      }
      return true;
    });
  }
  stand(){if(this.cops.length)this.last={id:"patrol",score:this.lines>2?0:1,at:this.game.time};for(const c of this.cops){c.goal=c.way=c.track=undefined;this.leaving.push(c)}this.cops=[];this.heat=0;this.lost=this.caught=this.chase=0;if(this.officer)this.officer.due=this.game.time+12}
}
export { finish,start };
