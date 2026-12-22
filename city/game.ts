import { along,nearestAlong,shore,type Track } from "./land.ts";
import { lineOf,tempers,type Mood } from "./cast.ts";
import { props,paints,type Plan,type Prop } from "./plan.ts";
import { body,bounce,ride,specs,speed,type Body,type Drive } from "./ride.ts";
import { angle,clamp,random,wrap,type Point } from "./spatial.ts";
import { surface,World } from "./world.ts";

export type Command={x:number;y:number;sprint:boolean;jump:boolean;act:boolean;view:number};
export const idle:Command={x:0,y:0,sprint:false,jump:false,act:false,view:0};
export type Event={kind:"step"|"jump"|"land"|"splash"|"punch"|"swing"|"hit"|"crash"|"break"|"coin"|"door"|"bail"|"chute"|"boost"|"cheer"|"parcel"|"fail"|"win"|"start"|"blast"|"say"|"rescue"|"honk";x:number;y:number;z:number;force:number;what?:string};
export type State="stroll"|"flee"|"fight"|"down"|"film"|"drive"|"follow"|"still"|"cower";
export type Actor=Point&{id:string;name:string;kind:string;y:number;vx:number;vy:number;vz:number;yaw:number;home:Point;walk:number;state:State;until:number;goal?:Point;say:string;said:number;hush:number;hp:number;cash:number;swing:number;spin:number;pace:number;roll:number;fixed:boolean;floor?:number};
export type Vehicle=Body&{id:string;color:string;driver:string;track?:Track;dir:number;s:number;home:{x:number;y:number;z:number;yaw:number};left:number;goal?:Point&{v?:number};price:number;fuse:number;keep:boolean;honk:number;door:number};
export type Loose=Prop&{vx:number;vy:number;vz:number;spin:number;tilt:number;gone:number;at:Prop};
export type Hero={x:number;y:number;z:number;vx:number;vy:number;vz:number;yaw:number;state:"foot"|"ride"|"swim"|"tumble"|"chute";ground:boolean;ride:string;swing:number;roll:number;stun:number;air:number;peak:number;combo:number};
const gravity=26,reach=1.55;
export const walk=5.2,run=10.8;
export class Game {
  plan:Plan;world:World;rng=random(9127);time=0;tick=0;
  hero:Hero;actors:Actor[]=[];cars:Vehicle[]=[];loose:Loose[]=[];gone=new Set<Prop>();events:Event[]=[];
  cash=0;parcels=new Set<number>();linger=0;target="";cool="";view=0;
  boost=1;traffic:number;grid=new Map<number,Prop[]>();last?:{x:number;y:number;z:number};buffered=0;coyote=0;acted=false;held=false;steer=0;
  constructor(plan:Plan,small=false){
    this.plan=plan;this.world=new World(plan);
    const s=plan.spots.spawn;
    this.hero={x:s.x,y:s.y,z:s.z,vx:0,vy:0,vz:0,yaw:s.yaw,state:"foot",ground:true,ride:"",swing:0,roll:0,stun:0,air:0,peak:0,combo:0};
    for(const p of plan.props){const k=this.key(p.x,p.z),l=this.grid.get(k);if(l)l.push(p);else this.grid.set(k,[p])}
    plan.people.forEach((p,i)=>this.actors.push(this.person("p"+i,p.name,p.kind,p.x,p.z,p.yaw,p.walk,p.y)));
    plan.parked.forEach((p,i)=>{const c=this.car(p.id??"v"+i,p.model,p.x,p.z,p.yaw,p.color,p.y);c.price=p.price??0;c.keep=!!p.id});
    this.traffic=small?14:22;
    const roads=plan.tracks.filter(t=>t.way.traffic);
    for(let i=0;i<this.traffic;i++){
      const t=roads[i%roads.length],c=this.car("t"+i,["hatch","sedan","taxi","coupe","pickup","wagon","van","convertible","bus","moto"][i%10],0,0,0,paints[i%paints.length]);
      c.driver="npc";this.place(c,t,this.rng()*t.length,i%2?1:-1);
    }
  }
  key(x:number,z:number){return (Math.floor(x/12)+512)*2048+Math.floor(z/12)+512}
  person(id:string,name:string,kind:string,x:number,z:number,yaw=0,walk=0,y?:number):Actor{
    const floor=y??this.world.floor(x,z,this.world.land(x,z)+.4),t=tempers[kind];
    return {id,name,kind,x,z,y:floor,vx:0,vy:0,vz:0,yaw,home:{x,z},walk,state:"stroll",until:0,say:"",said:-9,hush:0,hp:2,cash:t?.cash??0,swing:0,spin:0,pace:t?.pace??2,roll:this.rng(),fixed:false,floor:y};
  }
  car(id:string,model:string,x:number,z:number,yaw:number,color:string,y?:number):Vehicle{
    const at=y??(specs[model].kind==="boat"||shore(x,z)<-4?0:this.world.floor(x,z,this.world.land(x,z)+.8)),b=body(model,x,at,z,yaw);
    const v:Vehicle={...b,id,color,driver:"",dir:1,s:0,home:{x,y:at,z,yaw},left:0,price:0,fuse:0,keep:false,honk:0,door:0};
    this.cars.push(v);return v;
  }
  actor(id:string){return this.actors.find(a=>a.id===id)}
  vehicle(id:string){return this.cars.find(c=>c.id===id)}
  get riding(){return this.hero.ride?this.vehicle(this.hero.ride):undefined}
  emit(kind:Event["kind"],p:{x:number;y:number;z:number},force=1,what?:string){if(this.events.length<96)this.events.push({kind,x:p.x,y:p.y,z:p.z,force,what})}
  speak(a:Actor,text:string,seconds=2.1){if(!text)return;a.say=text;a.said=this.time+seconds;a.hush=this.time+seconds+2.5+this.rng()*4;this.emit("say",a,1,a.name+": "+text)}
  react(a:Actor,mood:Mood){this.speak(a,lineOf(a.kind,mood,this.rng()))}
  place(c:Vehicle,t:Track,s:number,dir:number){
    const p=along(t,s),lane=t.way.width/(t.way.marks===4?8:4)*(t.way.marks===4?(c.id.length%2?1:3):1);
    c.track=t;c.dir=dir;c.s=s;c.yaw=p.yaw+(dir<0?Math.PI:0);
    // Traffic keeps to the right of the way it is going.
    c.x=p.x-Math.cos(c.yaw)*lane;c.z=p.z+Math.sin(c.yaw)*lane;c.y=this.world.floor(c.x,c.z,p.y+1);
    c.vx=Math.sin(c.yaw)*10;c.vz=Math.cos(c.yaw)*10;c.vy=0;c.spin=0;c.fuse=0;c.left=0;
  }
  step(dt:number,input:Command){
    this.time+=dt;this.tick++;this.view=input.view;
    const press=input.act&&!this.acted;this.acted=input.act;
    const jump=input.jump&&!this.held;this.held=input.jump;
    this.buffered=jump?.13:Math.max(0,this.buffered-dt);
    const h=this.hero;h.swing=Math.max(0,h.swing-dt);h.stun=Math.max(0,h.stun-dt);
    if(h.state==="ride")this.drive(dt,input,press);else this.foot(dt,input,press);
    this.crowd(dt);this.motor(dt);this.clash();this.fly(dt);this.collect();
  }
  // On foot, in the water, tumbling or under a parachute.
  foot(dt:number,input:Command,press:boolean){
    const h=this.hero,w=this.world,fx=Math.sin(input.view),fz=Math.cos(input.view);
    let mx=fx*input.y-fz*input.x,mz=fz*input.y+fx*input.x;const m=Math.hypot(mx,mz);if(m>1){mx/=m;mz/=m}
    const wet=shore(h.x,h.z)<-3&&w.floor(h.x,h.z,h.y+.3)<-.75&&h.y<.2;
    if(h.state==="foot"&&wet){h.state="swim";if(h.vy<-4)this.emit("splash",h,clamp(-h.vy/14));h.vy=0}
    if(h.state==="swim"&&!wet&&w.floor(h.x,h.z,h.y+1.2)>-.85)h.state="foot";
    if(h.state==="tumble"&&h.ground&&h.stun<=0&&Math.hypot(h.vx,h.vz)<5)h.state="foot";
    const free=h.state==="foot"||h.state==="swim",fast=input.sprint;
    const top=h.state==="swim"?(fast?7.5:4.6):h.state==="chute"?13:fast?run:walk,grip=h.state==="tumble"?1.6:h.state==="chute"?1.4:h.ground||h.state==="swim"?13:4.2;
    if(free||h.state==="chute"){const k=1-Math.exp(-grip*dt);h.vx+=(mx*top-h.vx)*k;h.vz+=(mz*top-h.vz)*k}
    else{const k=Math.exp(-(h.ground?2.6:.2)*dt);h.vx*=k;h.vz*=k;h.roll+=Math.hypot(h.vx,h.vz)*dt*.9}
    if(m>.15&&free||h.state==="chute"&&m>.15)h.yaw+=wrap(Math.atan2(mx,mz)-h.yaw)*(1-Math.exp(-14*dt));
    this.coyote=h.ground?.11:Math.max(0,this.coyote-dt);
    if(free&&this.buffered>0&&(this.coyote>0||h.state==="swim")){h.vy=h.state==="swim"?7.5:9.6;h.ground=false;this.coyote=this.buffered=0;h.y+=.02;if(h.state==="swim"){h.state="foot";h.y=.25}this.emit("jump",h)}
    // Holding the button carries the jump a little higher.
    h.vy-=gravity*(h.vy>0&&input.jump?.72:1)*dt;
    if(h.state==="chute")h.vy=Math.max(h.vy,-4.6);
    const n=Math.max(1,Math.ceil(Math.hypot(h.vx,h.vy,h.vz)*dt/.28));
    for(let i=0;i<n;i++){
      h.x+=h.vx*dt/n;h.z+=h.vz*dt/n;h.y+=h.vy*dt/n;
      for(let k=0;k<3;k++){const c=w.hit(h.x,h.z,.36,h.y,1.7,h.state==="swim"?2.5:h.ground?.62:.25);if(!c)break;
        // Close to the top of a wall, momentum carries you over it.
        const top=surface(c.block,h.x-c.nx*.5,h.z-c.nz*.5);
        if(!h.ground&&c.block.kind!=="rail"&&m>.2&&mx*c.nx+mz*c.nz<-.3&&top-h.y<(h.state==="chute"?8:1.3)&&!w.hit(h.x-c.nx*.6,h.z-c.nz*.6,.3,top,1.7)){h.x-=c.nx*.6;h.z-=c.nz*.6;h.y=top+.02;h.vy=0;break}
        h.x+=c.nx*c.depth;h.z+=c.nz*c.depth;const into=h.vx*c.nx+h.vz*c.nz;if(into<0){h.vx-=c.nx*into;h.vz-=c.nz*into}}
      this.obstruct(h);
      // Swimmers haul themselves out at any jetty or quay.
      if(h.state==="swim"){const up=w.floor(h.x,h.z,h.y,2.5);if(up>-.5){h.y=up;h.state="foot";h.ground=true;h.vy=0;break}}
      const floor=h.state==="swim"?-1.05:w.floor(h.x,h.z,h.y,h.ground?.62:.3);
      if(h.y<=floor||h.ground&&h.vy<=0&&h.y-floor<.45){
        if(!h.ground&&h.vy<-6){this.emit(h.state==="swim"?"splash":"land",h,clamp(-h.vy/22));if(h.state==="chute")h.state="foot";if(h.vy<-24&&h.state==="foot"){h.state="tumble";h.stun=.5}}
        else if(h.state==="chute")h.state="foot";
        h.y=floor;h.vy=0;h.ground=true;h.air=0;h.peak=floor;
      }else h.ground=false;
    }
    if(!h.ground){h.air+=dt;h.peak=Math.max(h.peak,h.y)}
    if(h.state==="swim"){h.y=-1.05;h.ground=true}
    if(shore(h.x,h.z)<0&&h.y<-1.2&&h.state!=="swim"){h.state="swim";h.y=-1.05;h.vy=0;this.emit("splash",h,.8)}
    // A long drop opens the parachute by itself.
    const drop=h.y-Math.max(0,w.floor(h.x,h.z,h.y));
    if(h.state==="foot"&&h.vy<-13&&drop>9||h.state==="tumble"&&h.air>.7&&drop>9){h.state="chute";this.emit("chute",h)}
    if(!Number.isFinite(h.x+h.y+h.z)||h.y<-20){const s=this.last??this.plan.spots.spawn;Object.assign(h,{x:s.x,y:s.y+.2,z:s.z,vx:0,vy:0,vz:0,state:"foot"})}
    else if(h.ground&&h.state==="foot"&&this.tick%30===0)this.last={x:h.x,y:h.y,z:h.z};
    if(press&&free&&h.swing<=.12)this.punch();
    if(free)this.board(dt,mx,mz,m);
  }
  // Cars and solid street furniture stop a walker.
  obstruct(h:{x:number;y:number;z:number;vx:number;vz:number}){
    for(const p of this.near(h.x,h.z)){
      const [r,tall]=props[p.kind];if(this.gone.has(p)||h.y>p.y+tall-.15)continue;
      const dx=h.x-p.x,dz=h.z-p.z,d=Math.hypot(dx,dz),need=r*.8+.34;if(d<need&&d>1e-4){h.x+=dx/d*(need-d);h.z+=dz/d*(need-d)}
    }
    for(const c of this.cars){
      if(Math.abs(c.x-h.x)>7||Math.abs(c.z-h.z)>7||c.id===this.hero.ride)continue;
      const s=specs[c.model];if(h.y>c.y+s.tall-.1||h.y+1.7<c.y)continue;
      for(const k of s.spots){const dx=h.x-c.x-Math.sin(c.yaw)*k,dz=h.z-c.z-Math.cos(c.yaw)*k,d=Math.hypot(dx,dz),need=s.r*.92+.3;if(d<need&&d>1e-4){h.x+=dx/d*(need-d);h.z+=dz/d*(need-d)}}
    }
  }
  *near(x:number,z:number,r=1.6):Generator<Prop>{
    const seen=new Set<number>();
    for(const a of [-r,r])for(const b of [-r,r]){const k=this.key(x+a,z+b);if(seen.has(k))continue;seen.add(k);const l=this.grid.get(k);if(l)yield* l}
  }
  gap(c:Vehicle,p:Point){let d=Infinity;const s=specs[c.model];for(const k of s.spots)d=Math.min(d,Math.hypot(p.x-c.x-Math.sin(c.yaw)*k,p.z-c.z-Math.cos(c.yaw)*k)-s.r);return d}
  // Pausing at a door for half a second is how you ask for the keys.
  board(dt:number,mx:number,mz:number,m:number){
    const h=this.hero;let best:Vehicle|undefined,near=reach;
    for(const c of this.cars){
      if(Math.abs(c.x-h.x)>9||Math.abs(c.z-h.z)>9||Math.abs(c.y-h.y)>2.6||speed(c)>5)continue;
      const d=this.gap(c,h);if(c.id===this.cool){if(d>2.2||this.time-c.left>.9&&m>.2&&(c.x-h.x)*mx+(c.z-h.z)*mz>0)this.cool="";continue}
      if(c.price>this.cash)continue;if(d<near){near=d;best=c}
    }
    const away=best&&m>.2&&(best.x-h.x)*mx+(best.z-h.z)*mz<-.35;
    const slow=Math.hypot(h.vx,h.vz)<(m>.2?6:2.5);
    if(best&&best.id===this.target&&!away&&slow)this.linger+=dt;else this.linger=Math.max(0,this.linger-dt*3);
    if(best&&best.id!==this.target){this.target=best.id;this.linger=0}else if(!best&&!this.linger)this.target="";
    for(const c of this.cars)c.door=c.id===this.target?clamp(this.linger/.45):Math.max(0,c.door-dt*4);
    if(best&&this.linger>.45)this.enter(best);
  }
  enter(c:Vehicle){
    if(c.driver==="npc"){
      const p=this.spare();if(p){const side=c.yaw+Math.PI/2;Object.assign(p,{x:c.x+Math.sin(side)*1.9,z:c.z+Math.cos(side)*1.9,y:c.y,vx:Math.sin(side)*4,vz:Math.cos(side)*4,vy:3});this.fell(p,1.2);this.react(p,"swipe")}
    }
    if(c.price){this.cash-=c.price;c.price=0;this.emit("coin",c)}
    c.driver="hero";c.track=undefined;c.goal=undefined;c.left=0;this.linger=0;this.target="";
    const h=this.hero;h.state="ride";h.ride=c.id;h.vx=h.vy=h.vz=0;this.emit("door",c,1,c.model);
    const seen=this.actors.find(a=>a.state!=="down"&&Math.hypot(a.x-c.x,a.z-c.z)<9&&this.time>a.hush);if(seen&&c.driver!=="npc")this.react(seen,"swipe");
  }
  spare(){
    // The furthest passer-by quietly becomes whoever was at the wheel.
    let best:Actor|undefined,far=90;for(const a of this.actors)if(!a.fixed&&a.floor===undefined){const d=Math.hypot(a.x-this.hero.x,a.z-this.hero.z);if(d>far){far=d;best=a}}return best;
  }
  leave(force=false){
    const h=this.hero,c=this.riding;if(!c)return;
    const v=speed(c),high=c.y-Math.max(0,this.world.floor(c.x,c.z,c.y)),s=specs[c.model];
    h.ride="";c.driver="";c.left=this.time;this.cool=c.id;this.linger=0;
    let x=c.x,z=c.z;
    for(const a of [Math.PI/2,-Math.PI/2,Math.PI,0]){const d=s.r+(Math.abs(Math.cos(a))>.5?s.spots[s.spots.length-1]:0)+.55,px=c.x+Math.sin(c.yaw+a)*d,pz=c.z+Math.cos(c.yaw+a)*d;if(!this.world.hit(px,pz,.36,c.y+.2,1.6)){x=px;z=pz;break}}
    Object.assign(h,{x,z,y:c.y+.15,yaw:c.yaw,vx:c.vx*.86,vz:c.vz*.86,vy:v>7||force?4.4:1,ground:false,roll:0,air:0,peak:c.y});
    if(high>7){h.state="chute";h.vy=5;this.emit("chute",h)}else if(v>7||force){h.state="tumble";h.stun=.45;this.emit("bail",h,clamp(v/50))}else{h.state="foot";this.emit("door",c,.6,c.model)}
  }
  drive(dt:number,input:Command,press:boolean){
    const h=this.hero,c=this.riding;if(!c){h.state="foot";h.ride="";return}
    if(press){this.leave();return}
    const s=specs[c.model],was=c.ground,air=c.air,vy=c.vy;
    this.steer=input.x;
    const drive:Drive={go:input.y,steer:-input.x,boost:input.sprint,hop:input.jump};
    if(input.sprint&&input.y>=0&&!drive.go)drive.go=1;
    ride(c,this.world,drive,dt);
    if(c.rescued)this.emit("rescue",c);
    if(c.crash>.02){this.emit("crash",c,c.crash,c.model);if(c.crash>.5)for(const a of this.actors)if(this.time>a.hush&&Math.hypot(a.x-c.x,a.z-c.z)<16){this.react(a,"crash");break}}
    // Flying into a building is survivable, if undignified.
    if(s.kind==="plane"&&c.crash>.35&&c.y-this.world.floor(c.x,c.z,c.y)>8){this.leave(true);h.vx*=-.6;h.vz*=-.6;return}
    // A hard stop throws the rider off two wheels. Everyone else keeps the car.
    if(s.kind==="bike"&&c.crash>.72){this.leave(true);h.vy=7;h.stun=.7;return}
    if(!was&&c.ground&&air>.25)this.emit(s.kind==="boat"?"splash":"land",c,clamp(-vy/20),c.model);
    h.x=c.x;h.y=c.y;h.z=c.z;h.yaw=c.yaw;h.vx=c.vx;h.vy=c.vy;h.vz=c.vz;h.ground=c.ground;h.air=c.air;
  }
  punch(){
    const h=this.hero;h.swing=.32;h.combo=(h.combo+1)%2;let best:Actor|undefined,near=2.3;
    for(const a of this.actors){const dx=a.x-h.x,dz=a.z-h.z,d=Math.hypot(dx,dz);if(d>near||Math.abs(a.y-h.y)>1.4)continue;if(d>.8&&(dx*Math.sin(h.yaw)+dz*Math.cos(h.yaw))/d<.35)continue;near=d;best=a}
    if(best){h.yaw=angle(h,best);this.strike(best,h.x,h.z,6.5);h.vx=Math.sin(h.yaw)*5;h.vz=Math.cos(h.yaw)*5;return}
    for(const p of this.near(h.x+Math.sin(h.yaw),h.z+Math.cos(h.yaw))){
      const f=props[p.kind];if(this.gone.has(p)||f[2]>5||Math.hypot(p.x-h.x-Math.sin(h.yaw)*.8,p.z-h.z-Math.cos(h.yaw)*.8)>f[0]+.7)continue;
      this.smash(p,Math.sin(h.yaw)*9,Math.cos(h.yaw)*9);return;
    }
    this.emit("swing",h);
  }
  strike(a:Actor,x:number,z:number,power:number){
    const yaw=Math.atan2(a.x-x,a.z-z),down=a.state==="down";a.hp--;
    this.emit("punch",{x:a.x,y:a.y+1.1,z:a.z},down||a.hp<=0?1:.6);
    if(down||a.hp<=0){
      const cash=a.cash;a.cash=0;a.vx=Math.sin(yaw)*power;a.vz=Math.cos(yaw)*power;a.vy=5;this.fell(a,2.4);
      if(cash){this.cash+=cash;this.emit("coin",a,clamp(cash/100));this.react(a,"rob")}
    }else{a.vx=Math.sin(yaw)*power*.6;a.vz=Math.cos(yaw)*power*.6;a.vy=2;this.react(a,"punch");this.temper(a)}
    for(const o of this.actors)if(o!==a&&o.state==="stroll"&&Math.hypot(o.x-a.x,o.z-a.z)<11)this.temper(o,true);
  }
  temper(a:Actor,witness=false){
    if(a.state==="follow"||a.state==="still"&&a.fixed)return;
    const r=tempers[a.kind]?.react??"flee";a.until=this.time+(witness?3:6);
    a.state=r==="flee"||r==="faint"?"flee":r==="fight"?(witness?"stroll":"fight"):r==="film"?"film":witness?"film":"cower";
  }
  fell(a:Actor,seconds:number){a.state="down";a.until=this.time+seconds;a.spin=5+this.rng()*5}
  crowd(dt:number){
    const h=this.hero;let talking=0;for(const a of this.actors)if(a.said>this.time)talking++;
    for(let i=0;i<this.actors.length;i++){
      const a=this.actors[i],dx=h.x-a.x,dz=h.z-a.z,d=Math.hypot(dx,dz);
      if(d>120&&!a.fixed)continue;
      if(d>60&&(this.tick+i)%4&&!a.fixed)continue;
      const step=d>60&&!a.fixed?dt*4:dt;a.swing=Math.max(0,a.swing-step);
      let tx=0,tz=0,pace=0;
      if(a.state==="down"){
        a.roll+=a.spin*step*(a.vy||Math.hypot(a.vx,a.vz)>1?1:0);
        if(this.time>a.until){a.state="stroll";a.hp=2;this.temper(a);}
      }else if(a.state==="fight"){
        tx=dx;tz=dz;pace=d>1.4?5.6:0;
        if(d<1.7&&h.state!=="ride"&&a.swing<=0){a.swing=1;if(Math.abs(a.y-h.y)<1.2&&h.state!=="tumble"){h.vx=dx/(d||1)*9;h.vz=dz/(d||1)*9;h.vy=3.5;h.ground=false;h.state="tumble";h.stun=.25;this.emit("hit",h,.6)}}
        if(this.time>a.until||d>22)a.state="stroll";
      }else if(a.state==="flee"){tx=-dx;tz=-dz;pace=6.2;if(this.time>a.until||d>30)a.state="stroll"}
      else if(a.state==="film"||a.state==="cower"){a.yaw+=wrap(Math.atan2(dx,dz)-a.yaw)*Math.min(1,step*6);if(this.time>a.until)a.state="stroll"}
      else if(a.state==="follow"&&a.goal){tx=a.goal.x-a.x;tz=a.goal.z-a.z;const l=Math.hypot(tx,tz);pace=l>1.2?a.pace:0}
      else if(a.state==="stroll"&&a.walk){
        if(!a.goal||Math.hypot(a.goal.x-a.x,a.goal.z-a.z)<.8||this.time>a.until){a.goal={x:a.home.x+(this.rng()-.5)*a.walk*2,z:a.home.z+(this.rng()-.5)*a.walk*2};a.until=this.time+4+this.rng()*7}
        tx=a.goal.x-a.x;tz=a.goal.z-a.z;pace=d<3.2&&h.state==="foot"?0:a.pace;
      }
      // Anyone in the path of a fast car dives aside.
      const c=this.riding;
      if(c&&a.state!=="down"&&d<20&&speed(c)>12&&!a.fixed){const v=speed(c),ahead=(-dx*c.vx-dz*c.vz)/v;if(ahead>0&&ahead<v*.75){const side=(-dx*c.vz+dz*c.vx)/v;if(Math.abs(side)<2.4){const k=side>=0?1:-1;tx=c.vz*k;tz=-c.vx*k;pace=7.5;if(this.time>a.hush&&talking<2){this.react(a,"car");talking++}}}}
      if(a.state!=="down"){
        const l=Math.hypot(tx,tz),k=1-Math.exp(-9*step);
        a.vx+=((l>.01?tx/l*pace:0)-a.vx)*k;a.vz+=((l>.01?tz/l*pace:0)-a.vz)*k;
        if(pace&&l>.1)a.yaw+=wrap(Math.atan2(tx,tz)-a.yaw)*Math.min(1,step*9);
        else if(d<4.5&&h.state!=="ride")a.yaw+=wrap(Math.atan2(dx,dz)-a.yaw)*Math.min(1,step*5);
        if(d<3.4&&this.time>a.hush&&!a.fixed&&h.state==="foot"&&talking<2&&a.state==="stroll"){this.react(a,"near");talking++}
        if(d<.75&&Math.abs(a.y-h.y)<1.2&&(h.state==="foot"||h.state==="tumble")){
          const v=Math.hypot(h.vx,h.vz);
          if(v>8&&!a.fixed){a.vx=h.vx*.9;a.vz=h.vz*.9;a.vy=3.4;this.fell(a,1.1);this.react(a,"bump");this.emit("hit",a,.4);h.vx*=.6;h.vz*=.6}
          else{const l=d||1;a.x-=dx/l*(.75-d);a.z-=dz/l*(.75-d);if(v>2&&this.time>a.hush-2){this.react(a,"bump")}}
        }
      }else if(a.y<=this.floor(a)+.02){const k=Math.exp(-3*step);a.vx*=k;a.vz*=k}
      a.x+=a.vx*step;a.z+=a.vz*step;a.vy-=gravity*step;a.y+=a.vy*step;
      const w=this.world.hit(a.x,a.z,.34,a.y,1.6);if(w){a.x+=w.nx*w.depth;a.z+=w.nz*w.depth;if(a.state==="stroll")a.goal=undefined}
      if(a.state!=="down"&&d<60)this.obstruct(a);
      const floor=this.floor(a);if(a.y<=floor){a.y=floor;a.vy=0}
    }
  }
  floor(a:Actor){const f=this.world.floor(a.x,a.z,a.y,.7);return shore(a.x,a.z)<0?Math.max(f,-1.05):f}
  // Traffic, chasers and racers all steer for a point ahead of them.
  motor(dt:number){
    const h=this.hero;
    for(const c of this.cars){
      if(c.id===h.ride)continue;
      if(named.has(c.driver)){const a=this.actor(c.driver);if(a)Object.assign(a,{x:c.x,y:c.y+.4,z:c.z,yaw:c.yaw,vx:0,vy:0,vz:0,state:"drive"})}
      const d=Math.hypot(c.x-h.x,c.z-h.z);c.fuse=Math.max(0,c.fuse-dt);
      if(!c.driver){
        if(speed(c)>.05||!c.ground||c.vy)ride(c,this.world,still,dt);
        // Borrowed cars find their own way home once nobody is looking.
        if(c.left&&this.time-c.left>45&&d>130){Object.assign(c,{...c.home,vx:0,vy:0,vz:0,spin:0,pitch:0,roll:0,left:0,ground:true})}
        continue;
      }
      let aim:Point,want:number;
      if(c.goal){aim=c.goal;want=c.goal.v??specs[c.model].top*.8}
      else if(c.track){
        if(d>240||this.time<.05){if(d>240&&(this.tick+c.id.length*7)%20===0)this.respawn(c);if(d>240)continue}
        const t=c.track,n=nearestAlong(t,c);c.s=n.s;
        const v=speed(c),ahead=c.s+c.dir*(7+v*.55),lane=t.way.width/(t.way.marks===4?8:4)*(t.way.marks===4?(c.id.length%2?1:3):1);
        if(ahead<3||ahead>t.length-3){this.turn(c);continue}
        const p=along(t,ahead),yaw=p.yaw+(c.dir<0?Math.PI:0);aim={x:p.x-Math.cos(yaw)*lane,z:p.z+Math.sin(yaw)*lane};want=t.way.id==="strip"||t.way.id==="loop"?18:12;
      }else continue;
      const v=speed(c),fx=Math.sin(c.yaw),fz=Math.cos(c.yaw);
      if(!c.goal){
        // Keep a gap to whatever is in front, and lean on the horn.
        const block=(x:number,z:number,r:number)=>{const dx=x-c.x,dz=z-c.z,f=dx*fx+dz*fz,l=Math.abs(dx*fz-dz*fx);if(f>0&&f<5+v*1.1&&l<r)want=Math.min(want,Math.max(0,(f-5.5)*1.1))};
        const full=want;for(const o of this.cars)if(o!==c&&Math.abs(o.x-c.x)<26&&Math.abs(o.z-c.z)<26)block(o.x,o.z,1.9);
        if(h.state!=="ride")block(h.x,h.z,1.5);
        if(want<1&&full>1){c.honk+=dt;if(c.honk>2.2&&d<40){c.honk=-4;this.emit("honk",c,1,c.model)}if(c.honk>1.8&&d>90)this.respawn(c)}else c.honk=Math.max(0,c.honk-dt);
      }
      const off=wrap(Math.atan2(aim.x-c.x,aim.z-c.z)-c.yaw),corner=clamp(1.25-Math.abs(off)*1.1,.22,1);
      const go=v<want*corner?1:v>want*corner+3?-.7:0,back=c.fuse>0;
      ride(c,this.world,{go:back?-1:go,steer:clamp(off*2.4,-1,1)*(back?-1:1),boost:!!c.goal,hop:false},dt);
      if(!back&&go>0&&v<1&&want>4){c.honk+=dt*2;if(c.honk>2){c.fuse=.8;c.honk=0}}
    }
  }
  respawn(c:Vehicle){
    const roads=this.plan.tracks.filter(t=>t.way.traffic),h=this.hero;
    for(let k=0;k<6;k++){
      const t=roads[Math.floor(this.rng()*roads.length)],s=20+this.rng()*(t.length-40),p=along(t,s),d=Math.hypot(p.x-h.x,p.z-h.z);
      if(d>95&&d<210&&!this.cars.some(o=>o!==c&&Math.hypot(o.x-p.x,o.z-p.z)<14)){this.place(c,t,s,this.rng()<.5?1:-1);c.color=paints[Math.floor(this.rng()*paints.length)];return}
    }
  }
  turn(c:Vehicle){
    const ways=this.plan.tracks.filter(t=>t.way.traffic&&t!==c.track).map(t=>({t,...nearestAlong(t,c)})).filter(o=>o.d<26);
    const o=ways[Math.floor(this.rng()*ways.length)];
    if(!o){c.dir*=-1;return}
    c.track=o.t;c.s=o.s;const p=along(o.t,o.s),f=Math.cos(wrap(p.yaw-c.yaw));c.dir=o.s<25?1:o.s>o.t.length-25?-1:Math.abs(f)>.4?Math.sign(f):this.rng()<.5?1:-1;
    ride(c,this.world,{go:0,steer:0,boost:false,hop:false},1/60);
  }
  // Metal against metal, people and street furniture.
  clash(){
    const h=this.hero;
    for(let i=0;i<this.cars.length;i++){
      const a=this.cars[i];if(Math.abs(a.x-h.x)>130||Math.abs(a.z-h.z)>130)continue;
      const sa=specs[a.model],va=speed(a);
      for(let j=i+1;j<this.cars.length;j++){
        const b=this.cars[j];if(Math.abs(a.x-b.x)>9||Math.abs(a.z-b.z)>9||Math.abs(a.y-b.y)>1.8)continue;
        if(!va&&!speed(b))continue;
        const sb=specs[b.model];let deep=0,nx=0,nz=0,ka=0,kb=0;
        for(const p of sa.spots)for(const q of sb.spots){const dx=a.x+Math.sin(a.yaw)*p-b.x-Math.sin(b.yaw)*q,dz=a.z+Math.cos(a.yaw)*p-b.z-Math.cos(b.yaw)*q,d=Math.hypot(dx,dz)||.01,o=sa.r+sb.r-d;if(o>deep){deep=o;nx=dx/d;nz=dz/d;ka=p;kb=q}}
        if(!deep)continue;
        const into=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz,ma=sa.mass,mb=sb.mass,all=ma+mb;
        a.x+=nx*deep*mb/all;a.z+=nz*deep*mb/all;b.x-=nx*deep*ma/all;b.z-=nz*deep*ma/all;
        if(into<0){
          const p=-into*1.35/all,hard=clamp((-into-3)/38);
          a.vx+=nx*p*mb;a.vz+=nz*p*mb;b.vx-=nx*p*ma;b.vz-=nz*p*ma;
          a.spin+=(Math.cos(a.yaw)*nx-Math.sin(a.yaw)*nz)*Math.sign(ka)*hard*2.4;b.spin-=(Math.cos(b.yaw)*nx-Math.sin(b.yaw)*nz)*Math.sign(kb)*hard*2.4;
          if(hard>.25&&a.id!==h.ride)a.vy+=hard*6;if(hard>.25&&b.id!==h.ride)b.vy+=hard*6;
          if(hard>.03)this.emit("crash",{x:(a.x+b.x)/2,y:a.y+.6,z:(a.z+b.z)/2},hard,a.model);
        }
      }
      if(va<3)continue;
      for(const p of this.near(a.x,a.z,4)){
        const f=props[p.kind];if(this.gone.has(p)||a.y>p.y+f[1]||a.y+sa.tall<p.y)continue;
        for(const k of sa.spots){
          const dx=a.x+Math.sin(a.yaw)*k-p.x,dz=a.z+Math.cos(a.yaw)*k-p.z,d=Math.hypot(dx,dz)||.01,need=sa.r+f[0]*.8;if(d>need)continue;
          if(va>f[2]*Math.sqrt(1/Math.max(.35,sa.mass))){this.smash(p,a.vx,a.vz);const loss=clamp(f[2]*.012/sa.mass,0,.3);a.vx*=1-loss;a.vz*=1-loss}
          else{bounce(a,dx/d,dz/d,need-d,k,sa);if(a.crash>.05)this.emit("crash",a,a.crash,a.model)}
          break;
        }
      }
      if(a.id===h.ride||a.driver)for(const p of this.actors){
        if(p.state==="down"||p.fixed||Math.abs(p.x-a.x)>6||Math.abs(p.z-a.z)>6||Math.abs(p.y-a.y)>1.6||this.gap(a,p)>.3)continue;
        p.vx=a.vx*.75;p.vz=a.vz*.75;p.vy=4+va*.14;this.fell(p,2.2);this.react(p,"bump");this.emit("hit",p,clamp(va/40));
      }
      if(a.driver&&a.id!==h.ride&&h.state!=="ride"&&h.state!=="tumble"&&va>6&&Math.abs(h.y-a.y)<1.4&&this.gap(a,h)<.36){h.vx=a.vx*.8;h.vz=a.vz*.8;h.vy=5+va*.1;h.ground=false;h.state="tumble";h.stun=.6;this.emit("hit",h,clamp(va/40))}
    }
  }
  smash(p:Prop,vx:number,vz:number){
    if(p.kind==="mast"||p.kind==="rock"||this.gone.has(p))return;
    this.gone.add(p);const v=Math.hypot(vx,vz);
    if(this.loose.length>90)this.loose.shift();
    this.loose.push({...p,at:p,vx:vx*(.8+this.rng()*.4),vz:vz*(.8+this.rng()*.4),vy:3+v*.16+this.rng()*2,spin:(this.rng()-.5)*14,tilt:0,gone:this.time+(p.kind==="pin"?14:26)});
    this.emit("break",p,clamp(v/40,.2),p.kind);
  }
  fly(dt:number){
    const h=this.hero;
    for(let i=this.loose.length;i--;){
      const p=this.loose[i];
      if(p.vy||p.vx||p.vz){
        p.x+=p.vx*dt;p.z+=p.vz*dt;p.vy-=22*dt;p.y+=p.vy*dt;p.tilt+=p.spin*dt;
        const f=Math.max(-.2,this.world.floor(p.x,p.z,p.y,.3));
        if(p.y<f){p.y=f;p.vy=p.vy<-3?-p.vy*.38:0;p.vx*=.6;p.vz*=.6;p.spin*=.6;if(!p.vy&&Math.hypot(p.vx,p.vz)<.6){p.vx=p.vz=p.spin=0;p.tilt=Math.PI/2}}
      }
      if(this.time>p.gone&&Math.hypot(p.at.x-h.x,p.at.z-h.z)>45){this.gone.delete(p.at);this.loose.splice(i,1)}
    }
  }
  collect(){
    const h=this.hero;
    this.plan.parcels.forEach((p,i)=>{if(this.parcels.has(i)||Math.abs(p.x-h.x)>3.2||Math.abs(p.z-h.z)>3.2||Math.abs(p.y-h.y)>3.4)return;this.parcels.add(i);this.cash+=100;this.emit("parcel",{x:p.x,y:p.y+1,z:p.z},1)});
  }
}
const named=new Set(["skeet","duke"]);
const still:Drive={go:0,steer:0,boost:false,hop:true};
