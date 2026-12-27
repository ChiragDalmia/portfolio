import { beyond,road,type Vehicle } from "./game.ts";
import { beat } from "./games.ts";
import { mounts } from "./garage.ts";
import { along,nearestAlong } from "./land.ts";
import { specs } from "./ride.ts";
import { clamp,wrap,type Point } from "./spatial.ts";
import { roads,Search } from "./trail.ts";

const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
// To the driver's window, and from the other side round the nearer end of the car. People stop a step short of where they are sent.
const window=(c:Vehicle,o:Point):Point=>{
  const s=specs[c.model],sin=Math.sin(c.yaw),cos=Math.cos(c.yaw),dx=o.x-c.x,dz=o.z-c.z,l=dx*cos-dz*sin,f=dx*sin+dz*cos,half=s.spots.at(-1)!+s.r,at=(l:number,f:number)=>({x:c.x+cos*l+sin*f,z:c.z-sin*l+cos*f});
  if(l>s.r)return at(s.r+.1,mounts[c.model]?.seat[2]??0);const end=f>0?1:-1;return Math.abs(f)<half+.3?at(-s.r-.8,end*(half+1.9)):at(s.r+2,end*(half+.9));
};
// Enough chaos in public and the beach patrol comes for a word. A word is all it ever is.
beat.patrol=function(dt){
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
      // She gets out where there is room: on his side if she can, never into another car or a wall.
      const side=Math.sign((h.x-c.x)*Math.cos(c.yaw)-(h.z-c.z)*Math.sin(c.yaw))||1,at=[[side*1.8,0],[-side*1.8,0],[side*1.8,-2],[-side*1.8,-2],[0,-3.2]].map(([l,f])=>({x:c.x+Math.cos(c.yaw)*l+Math.sin(c.yaw)*f,z:c.z-Math.sin(c.yaw)*l+Math.cos(c.yaw)*f})).find(p=>!g.world.hit(p.x,p.z,.36,c.y+.1,1.6,.6)&&!g.cars.some(o=>o!==c&&gap(o,p)<9&&g.gap(o,p)<.5))??c,o=g.person("officer"+this.calls,"Officer Sandy","cop",at.x,at.z,c.yaw,0,c.y+.5);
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
    else if(gap(o,h)<3.6&&(!g.riding||(o.x-h.x)*Math.cos(h.yaw)-(o.z-h.z)*Math.sin(h.yaw)>.5)||this.caught>8||this.told){
      this.told+=dt;o.hush=g.time+4;const n=Math.min(2,this.warned),at=[0,2.7,5.9,8.6][this.lines];
      if(this.told>=at&&this.lines===3){this.warned++;this.stand()}
      else if(this.told>=at)g.speak(o,[["Hi there. A word, please.","You again. Hello.","Oh good. My favourite."][n],["People say you have been swinging at them.","The pavement is for feet, not for wheels.","That car had somebody in it."][this.why],["That's a warning. Behave!","Last warning. Probably.","I'm writing this down!"][n]][this.lines++],3);
    }
  }
};
// Afterwards they get back in and drive off like anybody else, and are only taken away once out of sight.
beat.depart=function(){
  const g=this.game,h=g.hero,o=this.officer;
  // A patrol pulls up short of whoever is on foot. It is after a word, not after him.
  if(h.state!=="ride")for(const c of [...this.cops,...this.leaving]){const x=h.x-c.x,z=h.z-c.z,v=Math.hypot(c.vx,c.vz),top=Math.max(2,Math.sqrt(18*Math.max(0,Math.hypot(x,z)-4)));if(v>top&&x*c.vx+z*c.vz>0){c.vx*=top/v;c.vz*=top/v}}
  if(o){
    // No patrol car runs into its own officer.
    for(const c of [...this.cops,...this.leaving]){const v=Math.hypot(c.vx,c.vz),top=Math.max(2,(gap(c,o)-4)*3);if(v>top&&h.ride!==c.id){c.vx*=top/v;c.vz*=top/v}}
    const c=o.car,home=this.leaving.includes(c)||gap(c,h)>20||h.ride===c.id;
    if(o.state!=="down"&&o.state!=="fight"){o.state="follow";o.until=g.time+9;o.goal=home||!g.riding?{x:(home?c:h).x,z:(home?c:h).z}:window(g.riding,o)}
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
};
// Pursuers take the roads until they see you, then come alongside. They keep a car's length and never touch.
road.pursue=function(c,i,v){
  const h=this.hero,d=Math.hypot(c.x-h.x,c.z-h.z),side=(i%2?1:-1)*4.6;let to:Point={x:h.x+Math.cos(h.yaw)*side+h.vx*.25,z:h.z-Math.sin(h.yaw)*side+h.vz*.25};
  if(d>45){if(!c.hunt&&(!c.way||(this.tick+i*17)%45===0))c.hunt=new Search(this.plan,c,h);const way=c.hunt?.step(200);if(way){c.way=way;c.hunt=undefined}to=c.way?.find(p=>Math.hypot(p.x-c.x,p.z-c.z)>11)??to}else c.way=c.hunt=undefined;
  // Slow enough for the next bends, and not up the back of the one in front.
  let far=0,at:Point=c,way:number|undefined;for(const p of d>45?c.way?.slice(c.way.indexOf(to),c.way.indexOf(to)+6)??[]:[]){const l=Math.hypot(p.x-at.x,p.z-at.z),a=Math.atan2(p.x-at.x,p.z-at.z),turn=Math.abs(wrap(a-(way??a)));if(l>2&&turn>.2)v=Math.min(v,Math.sqrt(clamp(9/turn,7,40)**2+9*far));far+=l;at=p;way=a;if(far>90)break}
  const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),s=specs[c.model];for(const o of this.cars){if(o===c||o.id===h.ride||Math.abs(o.x-c.x)>40||Math.abs(o.z-c.z)>40)continue;const dx=o.x-c.x,dz=o.z-c.z,f=dx*fx+dz*fz;if(f>0&&Math.abs(dx*fz-dz*fx)<(o.track?1.3:1.8))v=Math.min(v,Math.max(5,Math.sqrt(Math.max(0,o.vx*fx+o.vz*fz)**2+10*Math.max(0,f-s.spots.at(-1)!-specs[o.model].spots.at(-1)!-s.r*2-2))))}
  c.goal={...to,v:d<9?Math.min(v,Math.max(0,this.pace-1)):v};return d;
};
// Whether the lane beside a driver is empty for long enough to go round what is in his own.
road.free=function(c,past){
  const t=c.track!,wide=t.way.marks===4,own=t.way.width/(wide?8:4)*(wide&&!(c.id.length%2)?3:1),lane=beyond(t,own),p=along(t,c.s),yaw=p.yaw+(c.dir<0?Math.PI:0),fx=Math.sin(yaw),fz=Math.cos(yaw),end=c.s+c.dir*26;if((past as Vehicle).pass||end<6||end>t.length-6)return false;
  const at=(o:Point)=>[(o.x-p.x)*fx+(o.z-p.z)*fz,-((o.x-p.x)*fz-(o.z-p.z)*fx)],far=Math.max(0,at(past)[0]);
  for(const o of this.cars){if(o===c||o===past||Math.abs(o.x-c.x)>70||Math.abs(o.z-c.z)>70)continue;const [f,l]=at(o),v=o.vx*fx+o.vz*fz;if(o.pass&&Math.hypot(f,l)<20||Math.abs(l-lane)<2.3&&f>-9-Math.max(0,v)*2&&f<far+11+Math.max(0,-v)*3.4)return false}
  for(const o of [this.hero,...this.flow.folk]){if(o===past||Math.abs(o.x-c.x)>40||Math.abs(o.z-c.z)>40)continue;const [f,l]=at(o);if(Math.abs(l-lane)<2.2&&f>0&&f<far+9)return false}
  for(let d=2;d<far+10;d+=3){const q=along(t,c.s+c.dir*d),y=q.yaw+(c.dir<0?Math.PI:0);if(this.world.hit(q.x-Math.cos(y)*lane,q.z+Math.sin(y)*lane,1.2,c.y,1.5,.75))return false}
  return true;
};
// Off the saddle or over the bow, on the way he was going. The bike goes down on its side without him.
road.fling=function(vx,vz,hard){
  const h=this.hero,c=this.riding!,s=specs[c.model],k=s.kind==="bike"?Math.min(.8,15/(Math.hypot(vx,vz)||1)):1.1;this.leave();if(s.kind==="bike")c.down??=this.rng()<.5?-1:1;
  Object.assign(h,{x:c.x,y:c.y+s.tall*.85,z:c.z,state:"tumble",vx:vx*k,vz:vz*k,vy:s.kind==="bike"?3.6+hard*4:6.5,stun:1.6+hard*1.4,safe:4,ground:false,board:undefined});
};
