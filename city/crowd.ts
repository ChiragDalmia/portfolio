import { lineOf,pick,tempers,words,type Mood,type Said } from "./cast.ts";
import type { Actor,Game } from "./game.ts";
import type { Prop } from "./plan.ts";
import { shore } from "./land.ts";
import { specs,speed } from "./ride.ts";
import { clamp,hash,wrap,type Point } from "./spatial.ts";

const gravity=26;
// Nobody to walk with and nowhere special to look.
export const alone={look:undefined,role:undefined,pal:undefined};
// Everyone on foot: what they notice, what they say and where they run.
// Two in three have an umbrella with them. It is always the same people.
export const covered=(a:{id:string})=>{let h=0;for(const c of a.id)h=h*31+c.charCodeAt(0)|0;return Math.abs(h)%3<2};
// Three in five sunbeds have somebody on them while the sun is out.
export const bed=(p:Prop)=>{if(p.kind!=="lounger")return "";const id="bed"+Math.round(p.x*7)+","+Math.round(p.z*7);return hash(0,id)%5<2?"":id};
// How hard somebody is to shift: a passer-by, somebody told to stay, somebody with a place of their own.
const firm=(a:Actor)=>a.fixed?2:a.stay||a.state==="chat"||!a.walk&&!a.pal?1:0;
export class Crowd {
  game:Game;said:Said={};later:{t:number;a:Actor;text:string}[]=[];talking=0;gossip=2;horn=0;flat=false;danger?:Point&{r:number;until:number};up=new Set<Prop>();beds?:Prop[];sunny=false;close:Actor[]=[];
  constructor(game:Game){this.game=game}
  speak(a:Actor,text:string,seconds=2.1){
    const g=this.game;if(g.busy)return;text=text.replace(/\{name\}/g,g.zip.name);if(!text||g.time-this.said[text]<60){a.hush=Math.max(a.hush,g.time+3);return}a.say=text;a.said=g.time+seconds;a.hush=g.time+seconds+2.5+g.rng()*4;this.talking++;
    // While somebody with a job for him is talking, a stranger only moves his lips.
    this.said[text]=g.time;if(!g.hush||a===g.zip||a.kind==="cop")g.emit("say",a,1,(a.name?a.name+": ":"")+text,a.id);
  }
  // Something nobody has said for a minute, or nothing at all.
  word(list:string[]){return pick(list,this.game.rng(),this.said,this.game.time)}
  line(kind:string,mood:Mood){return lineOf(kind,mood,this.game.rng(),this.said,this.game.time)}
  // Small talk waits its turn. A yelp never does.
  react(a:Actor,mood:Mood,yelp=true){const g=this.game,own=words.leads[a.id]?.[mood];if(a.id.startsWith("officer")||!yelp&&(this.talking>2||g.time<a.hush))return;this.speak(a,own?this.word(own):this.line(a.kind,mood))}
  pose(a:Actor,state:Actor["state"],seconds:number){a.state=state;a.until=this.game.time+seconds;a.goal=undefined}
  // He has his breath back.
  winded(after:number){this.later.push({t:this.game.time+after,a:this.game.zip,text:this.word(words.fine)})}
  fell(a:Actor,seconds:number){a.state="down";a.until=this.game.time+seconds;a.spin=5+this.game.rng()*5}
  temper(a:Actor){
    if(a.state==="follow"||a.fixed)return;const r=tempers[a.kind]?.react??"flee";
    this.pose(a,r==="fight"?"fight":r==="film"&&!a.struck?"film":"flee",r==="fight"?9:6);
  }
  // The street reacts together: nearest first, a beat apart.
  witness(mood:"fight"|"crash"|"cheer",x:number,z:number,r:number,loud=2,victim?:Actor){
    const g=this.game,seen:[number,Actor][]=[];if(mood==="crash"){this.scare(x,z,r*.6,3.5);return}
    for(const a of g.actors){if(a===victim||a.fixed||a.state!=="stroll"&&a.state!=="greet"&&a.state!=="chat"&&a.state!=="film")continue;const d=Math.hypot(a.x-x,a.z-z);if(d<r&&Math.abs(a.y-g.hero.y)<12)seen.push([d,a])}
    seen.sort((p,q)=>p[0]-q[0]);
    seen.slice(0,14).forEach(([d,a],i)=>{
      const kind=tempers[a.kind]?.react??"flee",ours=victim?.kind==="goon";let text=i<loud?this.line(a.kind,mood):"";
      if(mood!=="fight")this.pose(a,"cheer",1.8);
      else if(ours)this.pose(a,kind==="film"?"film":"cheer",2.4);
      else if(kind==="flee"){this.pose(a,"flee",3.5);if(i%2&&i<loud)text=this.word(words.help)||text}
      else if(kind==="fight"&&(a.kind==="lifeguard"||a.kind==="gym")&&d<9&&g.rng()<.5)this.pose(a,"fight",6);
      else this.pose(a,kind==="freeze"?"cower":"film",3.5);
      if(i<loud)this.later.push({t:g.time+.12+i*.5,a,text});
    });
  }
  // Something burns, falls out of the sky or comes through a window. Whoever is close runs from it, whatever they were doing, and whoever is not looks on from there.
  scare(x:number,z:number,r:number,seconds=5){
    const g=this.game,seen:[number,Actor][]=[];this.danger={x,z,r:Math.min(r,9),until:g.time+24};
    for(const p of this.sunny&&g.world.wet<.2?this.beds??=g.plan.props.filter(bed):[]){const id=bed(p);if(this.up.has(p)||g.gone.has(p)||Math.hypot(p.x-x,p.z-z)>r)continue;this.up.add(p);const a=g.person(id,"","bather",p.x,p.z,p.yaw,14,p.y);g.actors.push(a)}
    for(const a of g.actors){if(a.fixed||a.stay||a.state==="down"||a.state==="drive"||a.state==="follow"||a.state==="fight")continue;const d=Math.hypot(a.x-x,a.z-z);if(d<r*2.6&&Math.abs(a.y-g.hero.y)<14)seen.push([d,a])}
    seen.sort((p,q)=>p[0]-q[0]);let loud=0;
    for(const [d,a] of seen.slice(0,40)){
      if(d<r){const again=a.state==="flee"&&a.fear;a.role=a.look=a.pal=undefined;this.pose(a,"flee",seconds+a.roll*2);a.fear={x,z};a.walk=a.walk||14;if(!again&&loud++<3)this.later.push({t:g.time+.1+loud*.3,a,text:this.word(words.help)})}
      else if(a.state!=="flee"&&a.state!=="film")this.pose(a,"film",5+a.roll*3);
    }
  }
  // Whoever was lying on a sunbed that is run over goes with it.
  topple(p:Prop,vx:number,vz:number){
    const g=this.game,id=bed(p);if(!id||!this.sunny||g.world.wet>=.2||this.up.has(p))return;this.up.add(p);const a=g.person(id,"","bather",p.x,p.z,p.yaw,14,p.y+.35);g.actors.push(a);this.bowl(a,vx,vz,!!g.riding);this.scare(p.x,p.z,9);
  }
  // Somebody goes flying. Every head turns, whoever is close steps back, and one or two come over to ask.
  gather(force:number){
    const g=this.game,h=g.hero,seen:[number,Actor][]=[];
    for(const a of g.actors){if(a.fixed||a.stay||a.kind==="goon"||a.state!=="stroll"&&a.state!=="greet"&&a.state!=="chat"&&a.state!=="film")continue;const d=Math.hypot(a.x-h.x,a.z-h.z);if(d<20&&Math.abs(a.y-h.y)<3)seen.push([d,a])}
    seen.sort((p,q)=>p[0]-q[0]);let asked=0;
    for(const [d,a] of seen.slice(0,16)){
      if(asked<(force>.25?2:1)&&d<14&&!(a.sore>g.time)&&tempers[a.kind]?.react!=="film"){this.pose(a,"help",6.5+force*2);const t=g.time+1.3+d/3.4+asked*1.7;this.later.push({t,a,text:this.line(a.kind,"hurt")});if(!asked++)this.later.push({t:t+2.3,a:g.zip,text:this.word(words.fine)})}
      else if(tempers[a.kind]?.react==="film")this.pose(a,"film",4.5);else{a.state="stroll";a.goal=undefined;a.daze=g.time+2.6+d*.12}
    }
  }
  // Two strangers with nothing better to do.
  mingle(){
    const g=this.game,h=g.hero;if(g.time<this.gossip)return;this.gossip=g.time+2.5+g.rng()*3;
    const idle=g.actors.filter(a=>a.state==="stroll"&&!a.fixed&&g.time>a.hush&&Math.abs(a.x-h.x)<24&&Math.abs(a.z-h.z)<24&&Math.hypot(a.x-h.x,a.z-h.z)>4.5);
    for(let k=0;k<4&&idle.length;k++){
      const a=idle[Math.floor(g.rng()*idle.length)],b=idle.find(o=>o!==a&&Math.hypot(o.x-a.x,o.z-a.z)<8);if(!b)continue;
      this.pose(a,"chat",3.4);this.pose(b,"chat",4.2);a.goal={x:b.x,z:b.z};b.goal={x:a.x,z:a.z};
      this.speak(a,this.line(a.kind,"chat"),2.2);this.later.push({t:g.time+2,a:b,text:b.kind==="mime"?this.line("mime","near"):this.word(words.replies)});return;
    }
  }
  step(dt:number){
    const g=this.game,h=g.hero,w=g.world,c=g.riding,cv=c?speed(c):0,foot=h.state==="foot",brisk=foot&&g.pace>6;
    this.talking=0;for(const a of g.actors)if(a.said>g.time&&Math.abs(a.x-h.x)<30&&Math.abs(a.z-h.z)<30)this.talking++;
    for(let i=this.later.length;i--;){const l=this.later[i];if(g.time<l.t)continue;this.later.splice(i,1);if(l.a.state!=="down"&&this.talking<4)this.speak(l.a,l.text)}
    const flat=h.state==="tumble";if(flat&&!this.flat)this.gather(clamp(Math.hypot(h.vx,h.vz)/24));this.flat=flat;
    // A plane down among them, or just over their heads, sends them running before it lands on somebody.
    if(c?.model==="plane"&&g.tick%12===0&&cv>9&&h.y-Math.max(0,w.floor(h.x,h.z,h.y))<7)this.scare(h.x+c.vx*.5,h.z+c.vz*.5,17,3);
    if(g.tick%240===7&&this.up.size)for(const p of this.up)if(Math.hypot(p.x-h.x,p.z-h.z)>130){this.up.delete(p);const id=bed(p);g.actors=g.actors.filter(a=>a.id!==id)}
    const risk=this.danger&&g.time<this.danger.until?this.danger:undefined;this.mingle();this.horn=Math.max(0,this.horn-dt);const close=this.close;close.length=0;
    for(let i=0;i<g.actors.length;i++){
      const a=g.actors[i],dx=h.x-a.x,dz=h.z-a.z,d=Math.hypot(dx,dz),dy=h.y-a.y,level=Math.abs(dy)<1.3;
      if(d>120&&!a.fixed||a.state==="drive")continue;
      // Nobody stands about in the rain without an umbrella. They are on their way somewhere dry.
      if(w.wet>.4&&a.state==="stroll"&&!a.fixed&&!a.stay&&a.floor===undefined&&!g.city&&!covered(a)){if(a.role||!a.walk){a.role=a.look=undefined;a.pal=undefined;a.walk=16}a.pace=Math.max(a.pace,2.9)}
      if(d>60&&(g.tick+i)%4&&!a.fixed)continue;
      const step=d>60&&!a.fixed?dt*4:dt,busy=a.state==="down"||a.fixed;a.swing=Math.max(0,a.swing-step);
      let tx=0,tz=0,pace=0,face=d<4.5&&!c,back=false;
      if(a.state==="down"){
        a.roll+=a.spin*step*(a.vy||Math.hypot(a.vx,a.vz)>1?1:0);
        if(g.time>a.until){a.state=a.fixed?"still":"stroll";a.hp=Math.max(a.hp,2);if(a.sore>g.time)this.temper(a)}
      }else if(a.state==="fight"){
        // He squares up and he shouts, but his hands stay where they are. Come closer and he steps back.
        face=d<8;if(d>4.2){tx=dx;tz=dz;pace=3}else if(d<2.4){tx=-dx;tz=-dz;pace=2.6}
        if(g.time>a.until||d>28)a.state="stroll";else if(d<12)this.react(a,"fight",false);
      }else if(a.state==="flee"){
        const f=a.fear??h,ex=a.x-f.x||Math.sin(a.roll*6),ez=a.z-f.z||Math.cos(a.roll*6),away=Math.hypot(ex,ez);tx=ex;tz=ez;pace=5+a.roll;face=false;
        // Panic runs along the waterline, not into the sea.
        if(shore(a.x+tx/(away||1)*3,a.z+tz/(away||1)*3)<2){const k=(a.home.x-a.x)*ez-(a.home.z-a.z)*ex>0?1:-1;tx=ez*k-4;tz=-ex*k}
        if(brisk&&d<7&&(h.vx*-dx+h.vz*-dz)>0){a.until=Math.max(a.until,g.time+1);this.react(a,"chase",false)}
        if(g.time>a.until||away>34){a.state="stroll";if(a.fear)a.daze=g.time+3+a.roll*4;a.fear=undefined}
      }else if(a.state==="film"){face=true;if(d>7&&d<30){tx=dx;tz=dz;pace=1.6}if(g.time>a.until)a.state="stroll"}
      else if(a.state==="cheer"){face=true;if(!a.vy&&(g.tick+i*7)%26===0)a.vy=3.2;if(g.time>a.until)a.state="stroll"}
      else if(a.state==="greet"||a.state==="chat"){
        face=true;if(g.time>a.until){
          if(!a.goal&&foot&&d<2.8&&g.pace<1.5&&level&&Math.hypot(a.home.x-a.x,a.home.z-a.z)<24){this.pose(a,"chat",3.6);this.speak(a,this.line(a.kind,"chat"),2.6)}else{a.state="stroll";a.goal=undefined}
        }
      }else if(a.state==="cower"){face=true;if(g.time>a.until)a.state="stroll"}
      else if(a.state==="help"){
        // Over to him, but not on top of him.
        face=true;if(d>1.75){tx=dx;tz=dz;pace=d>5?3.4:2}else if(d<1.2){tx=-dx;tz=-dz;pace=1.1;back=true}
        if(g.time>a.until||d>24||c)a.state="stroll";
      }
      else if(a.state==="follow"&&a.goal){tx=a.goal.x-a.x;tz=a.goal.z-a.z;pace=Math.hypot(tx,tz)>1.2?a.pace:0;face=!pace}
      // At the kerb until the cars stand still, then straight over.
      else if(a.state==="stroll"&&a.cross){tx=a.cross.x-a.x;tz=a.cross.z-a.z;pace=Math.hypot(tx,tz)>.4?Math.max(a.pace,a.cross.on?1.9:0):0;if(!pace)a.look=a.cross.look;face=false}
      else if(a.state==="stroll"&&!a.fixed){
        if(a.pal&&(a.stay||a.pal.stay||a.pal.state==="down"||a.pal.state==="flee"||Math.hypot(a.pal.x-a.x,a.pal.z-a.z)>14))a.pal=undefined;
        if(a.pal){
          // In step with a friend, on whichever side is nearer.
          const p=a.pal,ex=Math.cos(p.yaw),ez=-Math.sin(p.yaw),k=(a.x-p.x)*ex+(a.z-p.z)*ez<0?-.95:.95;tx=p.vx+(p.x+ex*k-a.x)*2.2;tz=p.vz+(p.z+ez*k-a.z)*2.2;pace=Math.min(a.pace*1.9,Math.hypot(tx,tz));if(pace<.3)pace=0;
        }else if(a.walk){
          // Now and then he stops where he has got to and looks about. Somebody with little room mostly stands.
          if(a.goal&&Math.hypot(a.goal.x-a.x,a.goal.z-a.z)<.8&&!(a.rest!>g.time)&&g.rng()<(a.walk<4?.9:a.axis===undefined?.3:.7)&&!w.wet){a.rest=g.time+(a.walk<4?5:2)+g.rng()*5;a.goal=undefined}
          if(!(a.rest!>g.time)&&(!a.goal||Math.hypot(a.goal.x-a.x,a.goal.z-a.z)<.8||g.time>a.until)){let s=(g.rng()-.5)*a.walk*2;const q=a.axis===undefined?undefined:(g.rng()-.5)*1.4;
            // Along a street or a pier he goes on to the other end of his stretch before he turns.
            if(q!==undefined)s=(Math.abs(s)*.45+a.walk*.55)*Math.max(1,a.pace/2.4)*((a.x-a.home.x)*Math.sin(a.axis!)+(a.z-a.home.z)*Math.cos(a.axis!)>0?-1:1);a.goal=q===undefined?{x:a.home.x+s,z:a.home.z+(g.rng()-.5)*a.walk*2}:{x:a.home.x+Math.sin(a.axis!)*s+Math.cos(a.axis!)*q,z:a.home.z+Math.cos(a.axis!)*s-Math.sin(a.axis!)*q};a.until=g.time+(q===undefined?4:16)+g.rng()*7}
          if(a.goal){tx=a.goal.x-a.x;tz=a.goal.z-a.z;pace=d<3&&foot&&Math.hypot(tx,tz)<20?0:a.pace}
        }else if(Math.hypot(a.home.x-a.x,a.home.z-a.z)>1.5){tx=a.home.x-a.x;tz=a.home.z-a.z;pace=a.pace}
        // Whoever stands with others joins in now and then.
        else if(a.role&&d<45&&a.look!==undefined&&(g.tick+i*53)%(a.role==="talk"?290:430)===0){if(a.role==="talk"){this.pose(a,"chat",2.6);a.goal={x:a.x+Math.sin(a.look),z:a.z+Math.cos(a.look)}}else if(a.role==="watch")this.pose(a,"cheer",1.1)}
        if(foot&&level&&d<6&&a.sore>g.time&&g.time>a.hush){this.react(a,"again");this.temper(a)}
        else if(foot&&level&&d<(brisk?8:5.5)&&g.time>a.hush&&this.talking<3){if(!brisk)this.pose(a,"greet",2.2);this.react(a,"near")}
      }
      else if(a.state==="still"&&foot&&level&&d<3.4&&!brisk&&g.time>a.hush&&this.talking<2){this.react(a,"near");a.hush+=5}
      // Nobody strolls up to a wreck.
      if(risk&&!busy&&a.state!=="flee"&&a.state!=="help"){const ex=a.x-risk.x,ez=a.z-risk.z;if(Math.hypot(ex,ez)<risk.r&&Math.abs(dy)<9){tx=ex;tz=ez;pace=2.6;a.goal=undefined}}
      // Whoever has just jumped clear of a car stands and looks after it.
      if(a.daze!>g.time&&a.state==="stroll"&&!busy){tx=tz=pace=0;face=true;if(flat&&d<2.9){tx=-dx;tz=-dz;pace=1.4;back=true}}
      // Anyone in the path of a fast car dives aside. A slow one gets the horn first.
      if(c&&!busy&&d<24&&Math.abs(dy)<2.4&&cv>1.5){
        const ahead=(-dx*c.vx-dz*c.vz)/cv,side=(-dx*c.vz+dz*c.vx)/cv,k=side>=0?1:-1;
        if(cv>12&&ahead>0&&ahead<cv*.75&&Math.abs(side)<2.6){tx=c.vz*k;tz=-c.vx*k;pace=6;face=false;a.daze=g.time+2.4;this.react(a,"car",false)}
        else if(cv<=12&&ahead>1&&ahead<4+cv*.6&&Math.abs(side)<1.7){tx=c.vz*k;tz=-c.vx*k;pace=3;face=false;if(!this.horn&&specs[c.model].kind!=="bike"){this.horn=2.6;g.emit("honk",c,.7,c.model)}this.react(a,"honk",false)}
      }else if(brisk&&!busy&&a.state!=="fight"&&d<2.6&&level){
        const v=g.pace||1,ahead=(-dx*h.vx-dz*h.vz)/v,side=(-dx*h.vz+dz*h.vx)/v;if(ahead>0&&Math.abs(side)<.9){const k=side>=0?1:-1;tx=h.vz*k;tz=-h.vx*k;pace=3.6;face=false}
      }
      // Sailing over somebody's head is worth a word.
      if(!h.ground&&!busy&&dy>1.1&&d<(c?4:1.1)&&dy<(c?14:5)){
        if(a.state==="stroll"||a.state==="greet"||a.state==="chat"){this.pose(a,"cheer",1.6);this.react(a,"jump")}
      }
      // Nobody walks into him: they stop short of him or go round, and one who stands too close makes room.
      if(foot&&level&&!busy&&d<1.3&&a.state!=="follow"){
        const l=Math.hypot(tx,tz),to=(tx*dx+tz*dz)/(d*d||1);if(pace&&to>0){tx-=dx*to;tz-=dz*to;if(Math.hypot(tx,tz)<l*.35)pace=0}
        if(d<1.02&&g.pace<1){tx=-dx||.01;tz=-dz;pace=1.2;back=true}
      }
      if(a.state!=="down"){
        const l=Math.hypot(tx,tz),k=1-Math.exp(-9*step),wade=a.y<-.8?.45:1;
        a.vx+=((l>.01?tx/l*pace*wade:0)-a.vx)*k;a.vz+=((l>.01?tz/l*pace*wade:0)-a.vz)*k;
        const look=a.state==="chat"&&a.goal?Math.atan2(a.goal.x-a.x,a.goal.z-a.z):Math.atan2(dx,dz);
        if(pace&&l>.1&&!(face&&(back||a.state==="fight")))a.yaw+=wrap(Math.atan2(tx,tz)-a.yaw)*Math.min(1,step*9);else if(face)a.yaw+=wrap(look-a.yaw)*Math.min(1,step*(a.state==="fight"?12:6));else if(a.look!==undefined&&a.state==="stroll")a.yaw+=wrap(a.look-a.yaw)*Math.min(1,step*4);
        if(d<.75&&level&&(foot||h.state==="tumble")){
          const push=d>.01?d:1;
          // Whoever has been told where to stand is not walked off the set. He goes round.
          const give=(.75-d)/push,k=(a.stay||a.fixed&&a.state==="still")&&foot?.03:1;a.x-=dx*give*k;a.z-=dz*give*k;h.x+=dx*give*(1-k);h.z+=dz*give*(1-k);if(g.pace>1.5&&g.time>a.hush-3&&a.state!=="fight")this.react(a,"bump");
          // Run into at a jog he staggers and turns to see who that was. A sprint knocks him over.
          if(k===1&&g.pace>3.4&&g.time>(a.struck?.[0]??-9)+1.2){a.struck=[g.time,Math.atan2(-dx,-dz)];a.vx+=h.vx*.7;a.vz+=h.vz*.7;a.daze=g.time+2.6;if(g.pace>7&&!a.fixed){this.fell(a,2.2);h.vx*=.55;h.vz*=.55}}
        }
        // Two people cannot stand in the same place. Where he can see it, they make room for each other.
        if(d<50){
          for(const b of close){
            let ex=a.x-b.x,ez=a.z-b.z,e=Math.hypot(ex,ez);if(e>=.72||Math.abs(a.y-b.y)>1)continue;if(e<.01){ex=.01;ez=0;e=.01}
            // Whoever is on the move goes round whoever stands. Face to face both step to their right.
            const m=firm(a),n=firm(b),p=m>n?0:m<n?1:.5,q=1-p,r=Math.min(.72-e,(1.6+4*clamp(.5-e))*step)/e,x=ex*r-ez*r*.6,z=ez*r+ex*r*.6;a.x+=x*p;a.z+=z*p;b.x-=x*q;b.z-=z*q;
          }
          close.push(a);
        }
      }else if(a.y<=this.floor(a)+.02){const k=Math.exp(-3*step);a.vx*=k;a.vz*=k}
      // Whoever stands still needs no looking after.
      if(!pace&&Math.abs(a.vx)+Math.abs(a.vz)<.02)a.vx=a.vz=0;if(!a.vx&&!a.vz&&!a.vy&&(d>60||d>6&&(g.tick+i)%12))continue;
      const ox=a.x,oz=a.z,was=this.floor(a);a.x+=a.vx*step;a.z+=a.vz*step;
      // In his clothes nobody walks off a quay or into the sea.
      if(a.kind!=="bather"&&a.state!=="down"&&shore(a.x,a.z)<0){const now=this.floor(a);if(now<-.35&&now<was-.01){a.x=ox;a.z=oz;a.vx=a.vz=0;a.goal=undefined}}
      a.vy-=gravity*step;a.y+=a.vy*step;
      if(a.state!=="down"&&d<45&&!(a.stay&&a.state==="follow"))g.obstruct(a);
      const hit=w.hit(a.x,a.z,.34,a.y,1.6,.32);if(hit){a.x+=hit.nx*hit.depth;a.z+=hit.nz*hit.depth;const into=Math.min(0,a.vx*hit.nx+a.vz*hit.nz);a.vx-=hit.nx*into;a.vz-=hit.nz*into;if(a.state==="stroll")a.goal=undefined}
      // Nobody marches on the spot. Whoever gets nowhere stops, looks about and goes somewhere else.
      if(a.state==="stroll"&&pace>.4){// Counted from where he last got anywhere, for others may push him back every time.
        if(!a.last||Math.hypot(a.x-a.last[0],a.z-a.last[1])>.15){a.last=[a.x,a.z];a.jam=0}else a.jam=(a.jam??0)+step;if(a.jam>(a.cross?1.1:.6)){a.jam=0;a.goal=a.pal=a.cross=undefined;a.vx=a.vz=0;if(a.walk)a.rest=g.time+2+a.roll*3;else if(Math.hypot(a.home.x-a.x,a.home.z-a.z)<5)a.home={x:a.x,z:a.z}}}else a.last=undefined;
      const floor=this.floor(a);if(a.y<=floor){a.y=floor;a.vy=0}if(a.y<-.8)a.wet=g.time+25;
    }
  }
  floor(a:Actor){const f=this.game.world.floor(a.x,a.z,a.y,.32);return shore(a.x,a.z)<0?Math.max(f,-1.05):f}
  strike(a:Actor,x:number,z:number,power:number){
    const g=this.game,yaw=Math.atan2(a.x-x,a.z-z),sin=Math.sin(yaw),cos=Math.cos(yaw),down=a.state==="down";
    // The man in the ring holds pads for a living.
    if(a.role==="pads"){g.emit("punch",{x:a.x,y:a.y+1.2,z:a.z},.5,"pads");a.vx=sin*3;a.vz=cos*3;return}
    if(a.fixed&&a.state!=="still"&&!down)return;if(a.fixed)power=2.5;
    a.hp--;a.sore=g.time+75;a.struck=[g.time,yaw];a.swing=Math.min(a.swing,.6);const out=down||a.hp<=0;
    g.emit("punch",{x:a.x,y:a.y+1.1,z:a.z},out?1:.6);
    if(out){
      a.vx=sin*power*.62;a.vz=cos*power*.62;a.vy=.7;this.fell(a,3);
      if(a.cash){g.spill(a,Math.ceil(a.cash/5),sin,cos);a.cash=0;this.react(a,"rob")}else if(!down)this.react(a,"punch");
    }else{a.vx=sin*power*.42;a.vz=cos*power*.42;this.react(a,"punch");this.temper(a)}
    this.witness("fight",a.x,a.z,15,2,a);
  }
  // Knocked flying by something with wheels.
  bowl(a:Actor,vx:number,vz:number,blame:boolean){
    const g=this.game,v=Math.hypot(vx,vz);a.vx=vx*.72;a.vz=vz*.72;a.vy=1.4+v*.09;if(blame)a.sore=g.time+75;this.fell(a,2.6+clamp(v/24)*1.2);this.react(a,"bump");g.emit("hit",a,clamp(v/40));
  }
}
