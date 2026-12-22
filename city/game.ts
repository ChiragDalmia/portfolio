import { along,easternmost,nearestAlong,north,shore,southern,west,type Track } from "./land.ts";
import { tempers,type Mood } from "./cast.ts";
import { Crowd } from "./crowd.ts";
import { Flow } from "./flow.ts";
import { props,paints,type Plan,type Prop } from "./plan.ts";
import { bank,body,bounce,ride,shove,specs,speed,wedged,type Body,type Drive } from "./ride.ts";
import { angle,clamp,hash,random,wrap,type Point } from "./spatial.ts";
import { route } from "./trail.ts";
import { surface,World } from "./world.ts";

export type Command={x:number;y:number;sprint:boolean;jump:boolean;act:boolean;view:number;slide?:boolean};
export const idle:Command={x:0,y:0,sprint:false,jump:false,act:false,view:0};
export type Event={kind:"step"|"jump"|"land"|"splash"|"punch"|"swing"|"hit"|"crash"|"break"|"coin"|"door"|"bail"|"chute"|"boost"|"cheer"|"parcel"|"fail"|"win"|"start"|"blast"|"say"|"rescue"|"honk"|"short";x:number;y:number;z:number;force:number;what?:string;who?:string};
export type State="stroll"|"greet"|"chat"|"flee"|"fight"|"down"|"film"|"cheer"|"drive"|"follow"|"still"|"cower";
export type Actor=Point&{id:string;name:string;kind:string;y:number;vx:number;vy:number;vz:number;yaw:number;home:Point;walk:number;state:State;until:number;goal?:Point;say:string;said:number;hush:number;hp:number;cash:number;swing:number;wait:number;sore:number;spin:number;pace:number;roll:number;fixed:boolean;floor?:number;axis?:number;look?:number;role?:string;pal?:Actor;stay?:boolean;wet?:number;size?:number;lift?:number};
export type Vehicle=Body&{id:string;color:string;driver:string;track?:Track;dir:number;s:number;home:{x:number;y:number;z:number;yaw:number};left:number;goal?:Point&{v?:number};way?:Point[];price:number;fuse:number;daze:number;harm:number;keep:boolean;honk:number;hold?:number;door:number;run?:Point&{t:number;out:boolean;rest:boolean}};
export type Loose=Prop&{vx:number;vy:number;vz:number;spin:number;tilt:number;gone:number;at:Prop};
export type Drop=Point&{y:number;vx:number;vy:number;vz:number;value:number;spin:number;born:number;until:number};
export type Hero={x:number;y:number;z:number;vx:number;vy:number;vz:number;yaw:number;state:"foot"|"ride"|"swim"|"tumble"|"chute";ground:boolean;ride:string;swing:number;roll:number;stun:number;safe:number;air:number;peak:number;combo:number};
// A ride on its way to you: thrown clear along with you, or brought by somebody.
export type Haul={c:Vehicle;t:number;x:number;y:number;z:number;yaw:number;side:number;who?:Actor;line?:string;at?:{x:number;y:number;z:number};down:number;turn?:number};
const gravity=26,reach=1.15,settle=.45;
// What the street furniture is hiding.
const loot:Partial<Record<Prop["kind"],number>>={meter:20,box:15,stall:40,crate:10,castle:5,barrel:10,bin:5};
const none:readonly Prop[]=[];
const heft=(p:Prop)=>p.kind==="ball"?.2:props[p.kind][2];
export const walk=5.4,run=11;
export class Game {
  zip:Actor;heavy:Actor;plan:Plan;world:World;rng=random(9127);time=0;tick=0;crowd:Crowd;flow:Flow;
  hero:Hero;actors:Actor[]=[];cars:Vehicle[]=[];loose:Loose[]=[];drops:Drop[]=[];gone=new Set<Prop>();events:Event[]=[];
  cash=0;parcels=new Set<number>();pinch:number[][]=[];linger=0;sat=0;target="";cool="";offer="";lost="";lead?:Point&{d:number;v?:number};lean=0;view=0;pace=0;
  traffic:number;grid=new Map<number,Prop[]>();last?:{x:number;y:number;z:number};buffered=0;coyote=0;leapt=false;keen=0;acted=false;held=false;parted="";quit=-99;easy="";thrown=-99;stirred=false;stage?:{c:Vehicle;until:number;was?:boolean[]};steer=0;shunt=0;eager=false;rise=0;eject=false;mercy=0;asked=0;won=false;small:boolean;jam=0;jx=0;jz=0;haul?:Haul;aim=0;dry=0;egg=0;
  constructor(plan:Plan,small=false){
    this.plan=plan;this.small=small;this.world=new World(plan);this.crowd=new Crowd(this);
    const s=plan.spots.spawn;
    this.hero={x:s.x,y:s.y,z:s.z,vx:0,vy:0,vz:0,yaw:s.yaw,state:"foot",ground:true,ride:"",swing:0,roll:0,stun:0,safe:0,air:0,peak:0,combo:0};
    this.zip=this.person("zip","Zip","courier",s.x,s.z,s.yaw);this.heavy=this.person("heavy","Goon","goon",s.x,s.z);
    for(const p of plan.props){const k=this.key(p.x,p.z),l=this.grid.get(k);if(l)l.push(p);else this.grid.set(k,[p])}
    plan.people.forEach((p,i)=>this.actors.push(this.person("p"+i,p.name,p.kind,p.x,p.z,p.yaw,p.walk,p.y)));
    plan.parked.forEach((p,i)=>{const c=this.car(p.id??"v"+i,p.model,p.x,p.z,p.yaw,p.color,p.y);c.price=p.price??0;c.keep=!!p.id});
    this.traffic=small?18:32;
    const roads=plan.tracks.filter(t=>t.way.traffic);
    for(let i=0;i<this.traffic;i++){
      const t=roads[i%roads.length],c=this.car("t"+i,["hatch","sedan","taxi","coupe","pickup","wagon","van","convertible","bus","moto","buggy","cart","pickup","buggy"][i%14],0,0,0,paints[i%paints.length]);
      c.driver="npc";this.place(c,t,this.rng()*t.length,i%2?1:-1);
    }
    this.flow=new Flow(this,small);
  }
  key(x:number,z:number){return (Math.floor(x/12)+512)*2048+Math.floor(z/12)+512}
  person(id:string,name:string,kind:string,x:number,z:number,yaw=0,walk=0,y?:number):Actor{
    const floor=y??this.world.floor(x,z,this.world.land(x,z)+.4),t=tempers[kind];
    return {id,name,kind,x,z,y:floor,vx:0,vy:0,vz:0,yaw,home:{x,z},walk,state:"stroll",until:0,say:"",said:-9,hush:0,hp:2,cash:t?.cash??0,swing:0,wait:0,sore:0,spin:0,pace:t?.pace??2,roll:hash(1,id)%997/997,fixed:false,floor:y,axis:walk===10?yaw:undefined};
  }
  car(id:string,model:string,x:number,z:number,yaw:number,color:string,y?:number):Vehicle{
    const at=y??(specs[model].kind==="boat"||shore(x,z)<-4?0:this.world.floor(x,z,this.world.land(x,z)+.8)),b=body(model,x,at,z,yaw);
    const v:Vehicle={...b,id,color,driver:"",dir:1,s:0,home:{x,y:at,z,yaw},left:0,price:0,fuse:0,daze:0,harm:0,keep:false,honk:0,door:0};
    this.cars.push(v);return v;
  }
  actor(id:string){return id==="zip"?this.zip:id==="heavy"?this.heavy:this.actors.find(a=>a.id===id)}
  vehicle(id:string){return this.cars.find(c=>c.id===id)}
  get riding(){return this.hero.ride?this.vehicle(this.hero.ride):undefined}
  emit(kind:Event["kind"],p:{x:number;y:number;z:number},force=1,what?:string,who?:string){if(this.events.length<96)this.events.push({kind,x:p.x,y:p.y,z:p.z,force,what,who})}
  speak(a:Actor,text:string,seconds=2.1){this.crowd.speak(a,text,seconds)}
  react(a:Actor,mood:Mood){this.crowd.react(a,mood)}
  fell(a:Actor,seconds:number){this.crowd.fell(a,seconds)}
  place(c:Vehicle,t:Track,s:number,dir:number){
    const p=along(t,s),lane=t.way.width/(t.way.marks===4?8:4)*(t.way.marks===4?(c.id.length%2?1:3):1);
    c.track=t;c.dir=dir;c.s=s;c.yaw=p.yaw+(dir<0?Math.PI:0);
    // Traffic keeps to the right of the way it is going.
    c.x=p.x-Math.cos(c.yaw)*lane;c.z=p.z+Math.sin(c.yaw)*lane;c.y=this.world.floor(c.x,c.z,p.y+1);
    c.vx=Math.sin(c.yaw)*10;c.vz=Math.cos(c.yaw)*10;c.vy=0;c.spin=0;c.left=c.fuse=c.daze=c.harm=c.sunk=c.pitch=0;
  }
  step(dt:number,input:Command){
    this.time+=dt;this.tick++;this.view=input.view;
    const press=input.act&&!this.acted;this.acted=input.act;
    const jump=input.jump&&!this.held;this.held=input.jump;
    this.buffered=jump?.14:Math.max(0,this.buffered-dt);this.keen=press?.16:Math.max(0,this.keen-dt);
    const h=this.hero;h.swing=Math.max(0,h.swing-dt);h.stun=Math.max(0,h.stun-dt);h.safe=Math.max(0,h.safe-dt);
    if(this.stage)this.bow(input);else if(h.state==="ride")this.drive(dt,input,press||jump&&this.eject);else this.foot(dt,input);
    this.carry(dt);
    this.zip.x=h.x;this.zip.y=h.y;this.zip.z=h.z;
    this.flow.step();this.crowd.step(dt);this.motor(dt);this.clash();this.fly(dt);this.collect();if(this.stage)this.pin(this.stage.c);
  }
  // Up on the roof for the crowd, with the car already turned for the way home.
  perform(c:Vehicle,yaw:number){
    Object.assign(c,{yaw,vx:0,vy:0,vz:0,spin:0,turbo:0,charge:0,drift:0,wheel:0,driver:"",left:this.time});Object.assign(this.hero,{state:"foot",ride:"",ground:true,air:0,stun:0,swing:0});this.stage={c,until:this.time+12};this.pin(c);this.emit("jump",this.hero);
  }
  pin(c:Vehicle){const s=specs[c.model],h=this.hero,y=c.y+(s.kind==="bike"?.95:s.tall-.2);Object.assign(h,{x:c.x-Math.sin(c.yaw)*.35,z:c.z-Math.cos(c.yaw)*.35,y,vx:0,vy:0,vz:0,yaw:c.yaw,peak:y,safe:1})}
  // Any new press puts him back at the wheel. A key still down from the finish has to come up first, or wait a while.
  bow(input:Command){
    const s=this.stage!,{x,y}=input,now=[x>.5,x<-.5,y>.3,y<-.3,input.jump,input.act,input.sprint],was=s.was??now;s.was=now;
    if(!now.some((n,i)=>n&&(!was[i]||this.time>s.until)))return;
    this.stage=undefined;this.buffered=this.keen=0;if(!s.c.sunk)this.enter(s.c);
  }
  // On foot, in the water, tumbling or under a parachute.
  foot(dt:number,input:Command){
    const h=this.hero,w=this.world,fx=Math.sin(input.view),fz=Math.cos(input.view),x0=h.x,z0=h.z;
    let mx=fx*input.y-fz*input.x,mz=fz*input.y+fx*input.x;const m=Math.hypot(mx,mz);if(m>1){mx/=m;mz/=m}this.aim=m>.3?Math.atan2(mx,mz):input.view;if(m>.3)this.stirred=true;
    // Head roughly for the first bike, or the ride that just threw you, and your feet find it. Any other ride the job offers has to be right in front of you.
    const ride=this.offer&&this.offer!==this.cool&&this.offer!==this.parted&&h.state==="foot"&&m>.3?this.vehicle(this.offer):undefined;
    if(ride){const dx=ride.x-h.x,dz=ride.z-h.z,d=Math.hypot(dx,dz)||1,k=Math.min(1,m),first=this.sure(ride.id);if(d<13&&Math.abs(ride.y-h.y)<2&&(dx*mx+dz*mz)/(d*k)>(first?d<7?-.5:.7:.94)){mx=dx/d*k;mz=dz/d*k}}
    const wet=shore(h.x,h.z)<-3&&w.floor(h.x,h.z,h.y+.3)<-.75&&h.y<.2&&h.vy<=0;
    if(h.state==="foot"&&wet){h.state="swim";if(h.vy<-4)this.emit("splash",h,clamp(-h.vy/14));h.vy=0}
    if(h.state==="swim"&&!wet&&w.floor(h.x,h.z,h.y+1.2)>-.85)h.state="foot";
    if(h.state==="tumble"&&h.ground&&h.stun<=0&&Math.hypot(h.vx,h.vz)<6)h.state="foot";
    const swim=h.state==="swim",free=h.state==="foot"||swim,chute=h.state==="chute",fast=input.sprint,push=m>.15,top=swim?(fast?9:5.4):fast?run:walk;
    if(free){
      // Quick to start, quicker to stop, and still steerable in the air.
      const k=1-Math.exp(-(swim?7:!h.ground?push?5.5:.6:push?13:18)*dt);h.vx+=(mx*top-h.vx)*k;h.vz+=(mz*top-h.vz)*k;
      if(push)h.yaw+=wrap(Math.atan2(mx,mz)-h.yaw)*(1-Math.exp(-15*dt));
    }else if(chute){
      // The canopy swings round to the stick and glides where it points. Sprint tucks into a dive.
      if(push)h.yaw+=clamp(wrap(Math.atan2(mx,mz)-h.yaw)*3,-2.4,2.4)*dt;
      const v=push?fast?27:16:3,k=1-Math.exp(-2*dt);h.vx+=(Math.sin(h.yaw)*v-h.vx)*k;h.vz+=(Math.cos(h.yaw)*v-h.vz)*k;
    }else{const k=Math.exp(-(h.ground?3.2:.2)*dt);h.vx*=k;h.vz*=k;h.roll+=Math.hypot(h.vx,h.vz)*dt*.9}
    this.coyote=h.ground?.12:Math.max(0,this.coyote-dt);
    if(free&&this.buffered>0&&(this.coyote>0||swim)){h.vy=swim?12:9.8;h.ground=false;this.leapt=!swim;this.coyote=this.buffered=0;h.y+=.02;if(swim)h.state="foot";this.emit("jump",h)}
    // Hold the button to carry the jump higher. Let go and it drops off early.
    h.vy=Math.max(-42,h.vy-gravity*(h.vy<=0?1.1:!this.leapt?1:input.jump?.7:1.9)*dt);if(h.vy<=0)this.leapt=false;
    if(chute){const sink=fast?-18:-8;if(h.vy<sink)h.vy+=(sink-h.vy)*(1-Math.exp(-5*dt))}
    const n=Math.max(1,Math.ceil(Math.hypot(h.vx,h.vy,h.vz)*dt/.28));
    for(let i=0;i<n;i++){
      const px=h.x,py=h.y,pz=h.z;h.x+=h.vx*dt/n;h.z+=h.vz*dt/n;h.y+=h.vy*dt/n;this.pinch=this.pinch.filter(j=>(j[2]-=dt/n)>0);this.obstruct(h,px,pz,this.pinch);
      // Your head slides round an overhang and stops at a ceiling.
      const head=h.vy>0?w.hit(h.x,h.z,.3,h.y,1.7,.3):undefined;if(head&&!w.hit(h.x,h.z,.3,h.y-h.vy*dt/n,1.7,.3)){const x=h.x+head.nx*(head.depth+.07),z=h.z+head.nz*(head.depth+.07);if(head.depth<.35&&!w.hit(x,z,.3,h.y,1.7,.3)){h.x=x;h.z=z}else{h.y-=h.vy*dt/n;h.vy=0}}
      const ex=clamp(h.x,west+8,easternmost-8),ez=clamp(h.z,north+8,southern-8),rim=ex!==h.x||ez!==h.z;if(ex!==h.x){h.x=ex;h.vx=0}if(ez!==h.z){h.z=ez;h.vz=0}if(rim)this.jam=0;
      for(let k=0,from:{nx:number;nz:number}|undefined;;k++){const c=w.hit(h.x,h.z,.36,h.y,1.7,h.state==="swim"?2.5:h.ground?.62:.25);if(!c)break;
        // Two walls that close in on him are a corner. He stops where he was, or steps back out.
        if(from&&from.nx*c.nx+from.nz*c.nz<-.25&&(w.hit(px,pz,.36,py,1.7,.62)?.depth??0)<=c.depth){
          const ox=from.nx+c.nx,oz=from.nz+c.nz,l=Math.hypot(ox,oz);if(l>.12){const go=Math.max(0,(h.vx*ox+h.vz*oz)/l);h.x=px;h.z=pz;h.vx=ox/l*go;h.vz=oz/l*go;break}}
        from??=c;
        // Pinned between two things. The last clear spot wins.
        if(k>3){if(c.depth>.12&&(w.hit(px,pz,.36,py,1.7,.62)?.depth??0)<c.depth){h.x=px;h.y=py;h.z=pz;h.vx=h.vz=0;h.vy=Math.min(h.vy,0)}break}
        // Close to the top of a wall, momentum carries you over it.
        const lip=surface(c.block,h.x-c.nx*.5,h.z-c.nz*.5);
        if(!h.ground&&c.block.kind!=="rail"&&push&&mx*c.nx+mz*c.nz<-.3&&lip-h.y<(chute?8:1.4)&&!w.hit(h.x-c.nx*.6,h.z-c.nz*.6,.3,lip,1.7))h.vy=Math.max(h.vy,chute?11:6.6);
        h.x+=c.nx*c.depth;h.z+=c.nz*c.depth;const into=h.vx*c.nx+h.vz*c.nz;if(into<0){h.vx-=c.nx*into;h.vz-=c.nz*into}}
      // Feet scramble up a slope that wheels cannot. Only a real cliff sends you back down.
      const steep=free&&push&&!swim?bank(w,h.x,h.z,h.y,.8):undefined;if(steep){const up=Math.min(0,h.vx*steep.nx+h.vz*steep.nz)*.45;h.x-=steep.nx*up*dt/n;h.z-=steep.nz*up*dt/n}
      const cliff=h.state==="swim"?undefined:bank(w,h.x,h.z,h.y,steep?4:1.5);if(cliff){const into=Math.min(0,h.vx*cliff.nx+h.vz*cliff.nz);h.x-=cliff.nx*into*dt/n;h.z-=cliff.nz*into*dt/n;h.vx+=cliff.nx*(12*dt/n-into);h.vz+=cliff.nz*(12*dt/n-into)}
      // Swimmers haul themselves out at any jetty or quay.
      if(h.state==="swim"){const up=w.floor(h.x,h.z,h.y,2.5);if(up>-.5){h.vy=0;h.y=Math.min(up,py+9*dt);if(h.y<up){h.x=px;h.z=pz}else{h.state="foot";h.ground=true}break}}
      const floor=h.state==="swim"?-1.05:w.floor(h.x,h.z,h.y,h.ground?.62:.3);
      if(h.y<=floor||h.ground&&h.vy<=0&&h.y-floor<.45){
        if(!h.ground&&h.vy<-5){this.emit(h.state==="swim"?"splash":"land",h,clamp(-h.vy/22));if(h.vy<-24&&h.state==="foot"){h.state="tumble";h.stun=.3}}
        if(h.state==="chute")h.state="foot";
        h.y=floor;h.vy=0;h.ground=true;h.air=0;h.peak=floor;
        // Ground that rises into an overhang is a wall.
        if(h.state!=="swim"&&h.y>py&&(w.hit(h.x,h.z,.34,h.y,1.7,.62)?.depth??0)>.4&&!w.hit(px,pz,.34,py,1.7,.62)){h.x=px;h.y=py;h.z=pz;h.vx=h.vz=0}
      }else h.ground=false;
    }
    if(!h.ground){h.air+=dt;h.peak=Math.max(h.peak,h.y)}
    if(h.state==="swim"){h.y=Math.max(h.y,-1.05);h.ground=true}
    if(shore(h.x,h.z)<0&&h.y<-1.2&&h.state!=="swim"){h.state="swim";h.y=-1.05;h.vy=0;this.emit("splash",h,.8)}
    this.pace=Math.hypot(h.x-x0,h.z-z0)/dt;this.unjam(dt,mx,mz,push&&free);
    // Fall free first. The parachute opens by itself with just enough room left.
    const drop=h.y-Math.max(0,w.floor(h.x,h.z,h.y));
    if(drop>9&&drop<46&&(h.state==="foot"&&h.vy<-13||h.state==="tumble"&&h.air>.7)){h.state="chute";this.emit("chute",h)}
    if(!Number.isFinite(h.x+h.y+h.z+h.vx+h.vy+h.vz+h.yaw)||h.y<-20){const s=this.last??this.plan.spots.spawn;Object.assign(h,{x:s.x,y:s.y+.2,z:s.z,vx:0,vy:0,vz:0,yaw:0,state:"foot"})}
    else if(h.ground&&h.state==="foot"&&this.tick%30===0)this.last={x:h.x,y:h.y,z:h.z};
    // Walk at somebody who wants a fight and he gets one.
    this.egg=Math.max(0,this.egg-dt);if(free&&!swim&&m>.3&&!this.egg&&h.swing<=.12&&this.actors.some(a=>{const ax=a.x-h.x,az=a.z-h.z,d=Math.hypot(ax,az);return a.state==="fight"&&a.hp>0&&d<2&&Math.abs(a.y-h.y)<1.2&&(ax*mx+az*mz)/((d||1)*Math.min(1,m))>.6})){this.egg=.45;this.keen=.1}
    if(this.keen>0&&free&&h.swing<=.12){this.keen=0;this.punch()}
    if(h.state==="foot"||h.state==="swim")this.board(dt,mx,mz,m);else this.linger=0;
  }
  // How many ways there are to walk from here.
  exits(x:number,z:number,y:number){let n=0;for(let i=0;i<8;i++){const a=i*Math.PI/4,px=x+Math.sin(a)*.9,pz=z+Math.cos(a)*.9;if(!this.world.hit(px,pz,.36,y,1.7,.62)&&Math.abs(this.world.floor(px,pz,y,.62)-y)<1.6)n++}return n}
  // Pushing a wall is your business. Being walled in is ours.
  unjam(dt:number,mx:number,mz:number,push:boolean){
    const h=this.hero,far=Math.hypot(h.x-this.jx,h.z-this.jz)>.5;if(far){this.jx=h.x;this.jz=h.z}if(!push||far&&this.pace>2){this.jam=0;return}
    this.jam+=dt;const c=this.jam>.8?this.world.hit(h.x,h.z,.6,h.y,1.7,.62):undefined;
    // Lean on a wall you could reach the top of and up you go.
    if(c&&c.block.kind!=="rail"&&h.ground&&mx*c.nx+mz*c.nz<-.5){const x=h.x-c.nx*1.1,z=h.z-c.nz*1.1,top=this.world.floor(x,z,h.y+6.4,0),up=top-h.y;if(up>.6&&!this.world.hit(x,z,.36,top+.05,1.7,.3)&&!this.world.hit(h.x,h.z,.3,h.y+1,up+.7,.7)){this.jam=0;h.vy=Math.sqrt(2*gravity*(up+.7));h.ground=false;h.y+=.02;this.leapt=false;this.emit("jump",h);return}}
    if(this.jam<1.5)return;this.jam=0;
    if(c&&mx*c.nx+mz*c.nz<-.3&&this.exits(h.x,h.z,h.y)>2)return;
    for(let r=.8;r<9;r+=.8)for(let i=0;i<12;i++){
      const a=Math.atan2(mx,mz)+(i%2?-1:1)*Math.ceil(i/2)*Math.PI/6,x=h.x+Math.sin(a)*r,z=h.z+Math.cos(a)*r,y=this.world.floor(x,z,h.y+.3,.8);
      if(Math.abs(y-h.y)>1.6||this.world.hit(x,z,.4,y,1.7,.62)||this.exits(x,z,y)<6||this.cars.some(c=>this.gap(c,{x,z})<.5)||[...this.near(x,z)].some(p=>!this.gone.has(p)&&Math.hypot(p.x-x,p.z-z)<props[p.kind][0]+.5))continue;
      Object.assign(h,{x,y,z,vx:0,vz:0,vy:0});this.emit("rescue",h);return;
    }
  }
  // Room for something with wheels, clear of walls, water, clutter and other cars.
  fits(c:Vehicle,x:number,z:number,yaw:number,y:number){
    const b={...c,x,z,yaw,y:this.world.floor(x,z,y,.5)};
    if(Math.abs(b.y-y)>.7||shore(x,z)<2&&b.y<1||wedged(b,this.world))return;
    if(this.cars.some(o=>o!==c&&Math.hypot(o.x-x,o.z-z)<4.6)||[...this.near(x,z,3.4)].some(p=>!this.gone.has(p)&&Math.hypot(p.x-x,p.z-z)<props[p.kind][0]+1.9))return;
    return b.y;
  }
  put(c:Vehicle,x:number,z:number,yaw:number,y=this.world.floor(x,z,9)){
    Object.assign(c,{x,z,y,yaw,vx:0,vy:0,vz:0,spin:0,pitch:0,roll:0,ground:true,wet:false,sunk:0,stuck:0,touch:0,px:x,pz:z,fuse:0,daze:0,harm:0,left:this.time,driver:"",track:undefined,goal:undefined,way:undefined,home:{x,y,z,yaw}});return c;
  }
  // Half up on the kerb of the nearest street, out of the way of traffic.
  tow(c:Vehicle,at:Point=this.hero){
    let best=Infinity,t=this.plan.tracks[0],s=0;for(const o of this.plan.tracks){if(o.way.kind==="bridge")continue;const n=nearestAlong(o,at);if(n.d<best){best=n.d;t=o;s=n.s}}
    for(let i=0;i<24;i++){
      const p=along(t,clamp(s+(i%4<2?1:-1)*Math.floor(i/4)*7,2,t.length-2)),k=i%2?1:-1,l=(t.way.width/2+1.1)*k,x=p.x+Math.cos(p.yaw)*l,z=p.z-Math.sin(p.yaw)*l,y=this.fits(c,x,z,p.yaw,p.y);
      if(y!==undefined)return this.put(c,x,z,p.yaw,y);
    }
    const p=along(t,s);return this.put(c,p.x,p.z,p.yaw,this.world.floor(p.x,p.z,p.y+1));
  }
  // Nobody is ever left without wheels. Something is parked a few steps away, facing the job.
  ready(p:{x:number;y:number;z:number},yaw:number,want?:string,far=6,from=yaw){
    const wheeled=(c:Vehicle)=>{const k=specs[c.model].kind;return k==="car"||k==="bike"};
    if(!want){const c=this.cars.find(o=>wheeled(o)&&!o.driver&&!o.sunk&&o.price<=this.cash&&this.gap(o,p)<far&&Math.abs(o.y-p.y)<1.2);if(c)return c}
    const c=want?this.vehicle(want):this.cars.filter(o=>wheeled(o)&&!o.driver&&!o.keep&&!o.price&&specs[o.model].top>45&&specs[o.model].top<80&&Math.hypot(o.x-this.hero.x,o.z-this.hero.z)>70).sort((a,b)=>specs[b.model].top-specs[a.model].top)[0];
    if(!c||c.driver==="hero")return c;if(want&&this.gap(c,p)<far)return c;
    for(let r=3.6;r<=9;r+=.9)for(let i=0;i<14;i++){const a=from+(i%2?-1:1)*Math.ceil(i/2)*.45,x=p.x+Math.sin(a)*r,z=p.z+Math.cos(a)*r,y=this.fits(c,x,z,yaw,p.y);if(y!==undefined)return this.put(c,x,z,yaw,y)}
    return this.tow(c,p);
  }
  // Cars and solid street furniture stop a walker. Caught between two cars he slips out, never passed to and fro.
  obstruct(h:{x:number;y:number;z:number;vx:number;vz:number},px=h.x,pz=h.z,pinch?:number[][]){
    const x=h.x-px,z=h.z-pz;let out:number[]|undefined;
    const push=(nx:number,nz:number,by:number)=>{
      const o=pinch?.find(j=>j[0]*nx+j[1]*nz<-.25);pinch?.push([nx,nz,.05]);if(!o){press(h,nx,nz,by);return}
      const l=Math.hypot(o[0]+nx,o[1]+nz);out=l>.12?[(o[0]+nx)/l,(o[1]+nz)/l]:[0,0];
    };
    for(const p of this.near(h.x,h.z)){
      const [r,tall]=props[p.kind];if(this.gone.has(p)||h.y>p.y+tall-.15)continue;
      const dx=h.x-p.x,dz=h.z-p.z,d=Math.hypot(dx,dz),need=r*.8+.34;if(d<need&&d>1e-4)press(h,dx/d,dz/d,need-d);
    }
    for(const c of this.cars){
      if(Math.abs(c.x-h.x)>7||Math.abs(c.z-h.z)>7||c.id===this.hero.ride)continue;
      const s=specs[c.model];if(h.y>c.y+s.tall-.1||h.y+1.7<c.y)continue;
      const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),half=s.spots[s.spots.length-1],u=clamp((h.x-c.x)*fx+(h.z-c.z)*fz,-half,half),dx=h.x-c.x-fx*u,dz=h.z-c.z-fz*u,d=Math.hypot(dx,dz),need=s.r*.92+.3;
      if(d<need)if(d>1e-4)push(dx/d,dz/d,need-d);else push(fz,-fx,need);
    }
    if(out){const k=Math.max(0,x*out[0]+z*out[1]),go=Math.max(0,h.vx*out[0]+h.vz*out[1]);h.x=px+out[0]*k;h.z=pz+out[1]*k;h.vx=out[0]*go;h.vz=out[1]*go}
  }
  near(x:number,z:number,r=1.6):readonly Prop[]{
    const a=this.key(x-r,z-r),b=this.key(x+r,z+r);if(a===b)return this.grid.get(a)??none;
    const c=this.key(x-r,z+r),d=this.key(x+r,z-r),out:Prop[]=[];for(const k of c===a||c===b?[a,b]:[a,b,c,d]){const l=this.grid.get(k);if(l)out.push(...l)}return out;
  }
  // One when it is right in the way of the bumper, nothing when it is alongside.
  ahead(c:Vehicle,p:Point){const s=specs[c.model],half=s.spots[s.spots.length-1],u=clamp((p.x-c.x)*Math.sin(c.yaw)+(p.z-c.z)*Math.cos(c.yaw),-half,half),dx=p.x-c.x-Math.sin(c.yaw)*u,dz=p.z-c.z-Math.cos(c.yaw)*u;return (dx*c.vx+dz*c.vz)/((Math.hypot(dx,dz)||1)*(speed(c)||1))}
  gap(c:Vehicle,p:Point){let d=Infinity;const s=specs[c.model];for(const k of s.spots)d=Math.min(d,Math.hypot(p.x-c.x-Math.sin(c.yaw)*k,p.z-c.z-Math.cos(c.yaw)*k)-s.r);return d}
  // Push at the side of something for a moment and you are in. Walking past it, or stopping beside it, never counts.
  // A car with somebody in it has to be nearly stopped, and nobody climbs in over the boot.
  board(dt:number,mx:number,mz:number,m:number){
    const h=this.hero,fx=Math.sin(h.yaw),fz=Math.cos(h.yaw),want=this.offer?this.vehicle(this.offer):undefined,sure=!!want&&Math.hypot(want.x-h.x,want.z-h.z)<40;let best:Vehicle|undefined,near=9,wait=settle;
    for(const c of this.cars){
      if(Math.abs(c.x-h.x)>9||Math.abs(c.z-h.z)>9||Math.abs(c.y-h.y)>2.6||c.sunk||c===this.haul?.c||c.driver&&(c.keep||sure)||speed(c)>(c.id===this.offer?14:6))continue;
      const s=specs[c.model],half=s.spots[s.spots.length-1],u=clamp((h.x-c.x)*Math.sin(c.yaw)+(h.z-c.z)*Math.cos(c.yaw),-half,half),dx=c.x+Math.sin(c.yaw)*u-h.x,dz=c.z+Math.cos(c.yaw)*u-h.z,l=Math.hypot(dx,dz)||1,d=l-s.r,lean=(dx*mx+dz*mz)/l;
      if(c.id===this.cool){if(d>2.2||this.time-c.left>.9&&m>.2&&lean>0)this.cool="";continue}
      const own=c.id===this.offer&&c.id!==this.parted,first=own&&this.sure(c.id),easy=first||h.state==="swim",stuck=this.jam>.6&&(own||c.id===this.lost&&c.id!==this.parted);if(c.price>this.cash){if(d<2&&lean>.3&&m>.2&&this.time>this.asked){this.asked=this.time+1;this.emit("short",c,1,c.id);if(this.time>this.zip.hush)this.crowd.mutter("broke")}continue}
      if(d>(own?1.7:h.state==="swim"?2:c.driver?1.5:reach))continue;
      if(m>.2?lean/Math.min(1,m)<(stuck?-1:easy?.1:c.driver?this.time<(c.hold??0)?.7:.9:.55):c.driver||d>.9||(dx*fx+dz*fz)/l<.86)continue;
      if(c.driver&&(dx*Math.sin(c.yaw)+dz*Math.cos(c.yaw))/l>.8)continue;
      if(d<near){near=d;best=c;wait=m>.2?first?.1:own?.3:c.driver?.35:settle:1.2}
    }
    if(best&&best.id===this.target)this.linger+=dt;else this.linger=Math.max(0,this.linger-dt*3);
    if(best&&best.id!==this.target){this.target=best.id;this.linger=0}else if(!best&&!this.linger)this.target="";
    for(const c of this.cars)c.door=c.id===this.target?clamp(this.linger/wait):Math.max(0,c.door-dt*4);
    if(best&&this.linger>wait)this.enter(best);
  }
  enter(c:Vehicle){
    const h=this.hero,taken=c.driver==="npc";
    if(taken){
      const p=this.spare();if(p){const side=c.yaw+Math.PI/2;Object.assign(p,{x:c.x+Math.sin(side)*1.9,z:c.z+Math.cos(side)*1.9,y:c.y,vx:Math.sin(side)*4,vz:Math.cos(side)*4,vy:3,sore:this.time+75});this.fell(p,1.2);this.react(p,"swipe")}
    }
    if(c.price){this.cash-=c.price;c.price=0;this.emit("coin",c);this.crowd.mutter("bought")}
    this.sat=this.time;this.lean=0;c.driver="hero";c.track=c.goal=c.way=undefined;c.left=c.daze=c.harm=c.door=0;this.linger=0;this.target=this.offer=this.lost=this.parted=this.easy="";if(this.haul?.c===c)this.haul=undefined;
    h.state="ride";h.ride=c.id;h.vx=h.vy=h.vz=0;this.emit("door",c,1,c.model);
    const seen=!taken&&!c.keep&&this.actors.find(a=>a.state==="stroll"&&!a.fixed&&Math.hypot(a.x-c.x,a.z-c.z)<9&&this.time>a.hush);if(seen)this.react(seen,"swipe");
  }
  spare(){
    // The furthest passer-by quietly becomes whoever was at the wheel.
    let best:Actor|undefined,far=90;for(const a of this.actors)if(!a.fixed&&a.floor===undefined&&a.kind!=="goon"){const d=Math.hypot(a.x-this.hero.x,a.z-this.hero.z);if(d>far){far=d;best=a}}return best;
  }
  leave(force=false){
    const h=this.hero,c=this.riding;if(!c)return;
    const v=speed(c),s=specs[c.model],high=c.y-Math.max(0,this.world.floor(c.x,c.z,c.y)),half=s.spots[s.spots.length-1];
    h.ride="";c.driver="";c.left=this.time;this.cool=force?"":c.id;if(!force){this.parted=c.id;this.quit=this.time}this.linger=this.keen=0;
    let x=c.x,z=c.z,y=c.y+s.tall,score=0;
    // Step out where there is room, and onto a jetty before the water.
    for(const a of [Math.PI/2,-Math.PI/2,Math.PI,0])for(const far of [.5,1.7]){
      const d=s.r+(Math.abs(Math.cos(a))>.5?half:0)+far,px=c.x+Math.sin(c.yaw+a)*d,pz=c.z+Math.cos(c.yaw+a)*d,deck=this.world.floor(px,pz,c.y+.3,1.5);
      if(this.world.hit(px,pz,.36,Math.max(c.y,deck)+.1,1.6))continue;const k=(s.kind==="boat"&&high<1&&deck>-.5?4:2)-far*.1-Math.abs(Math.cos(a))*.2;if(k>score){score=k;x=px;z=pz;y=Math.max(c.y,k>3?deck:c.y)+.1}
    }
    Object.assign(h,{x,z,y,yaw:c.yaw,vx:c.vx*.86,vz:c.vz*.86,vy:v>7||force?4.4:1,ground:false,roll:0,air:0,peak:c.y});this.leapt=false;
    if(high>7){h.state="chute";h.vy=5;this.emit("chute",h)}else if(v>7||force){h.state="tumble";h.stun=.35;h.safe=1;this.emit("bail",h,clamp(v/50))}else{h.state="foot";this.emit("door",c,.6,c.model)}
  }
  // The help a driver never notices.
  // Thrown off, the ride goes tumbling on with you and ends up just ahead of where you stand up.
  sure(id:string){return id===this.easy||id===this.lost&&this.time<this.thrown+8}
  toss(c:Vehicle){this.lost=c.id;this.thrown=this.time;this.haul={c,t:0,x:c.x,y:c.y,z:c.z,yaw:c.yaw,side:1,down:0};Object.assign(c,{vx:0,vy:0,vz:0,spin:0,turbo:0,stuck:0})}
  // Open ground a few steps ahead of him, on his side of every wall.
  spot(c:Vehicle,dir:number,yaw:number){
    const h=this.hero,s=specs[c.model],long=s.spots[s.spots.length-1],y0=this.world.floor(h.x,h.z,h.y+.3);
    for(let i=0;i<13;i++)for(const gap of [1.7,2.3,1.2,3.2]){
      const a=dir+(i%2?-1:1)*Math.ceil(i/2)*.42,sin=Math.sin(a),cos=Math.cos(a),r=gap+s.r+long*Math.abs(Math.cos(yaw-a)),x=h.x+sin*r,z=h.z+cos*r,y=this.fits(c,x,z,yaw,y0);if(y===undefined)continue;
      let q=.5;while(q<r&&!this.world.hit(h.x+sin*q,h.z+cos*q,.32,y0,1.6,.62))q+=.5;if(q>=r)return {x,y,z};
    }
  }
  // Somebody rides one up from behind you and hops off.
  bring(c:Vehicle,yaw:number,who?:Actor,line?:string,beside=false){
    const h=this.hero,s=specs[c.model],back=this.view+Math.PI;
    for(const r of [36,30,24,18,13])for(let i=0;i<7;i++){
      const a=back+(i%2?-1:1)*Math.ceil(i/2)*.32,x=h.x+Math.sin(a)*r,z=h.z+Math.cos(a)*r,y=this.fits(c,x,z,a+Math.PI,h.y);if(y===undefined)continue;
      let q=0,f=y;for(;q<r-3;q+=1.5){const px=x-Math.sin(a)*q,pz=z-Math.cos(a)*q;f=this.world.floor(px,pz,f,.75);if(shore(px,pz)<1||this.world.hit(px,pz,s.r+.3,f,s.tall,.75))break}if(q<r-3)continue;
      this.put(c,x,z,a+Math.PI,y);c.driver=who?who.id:"npc";this.haul={c,t:0,x,y,z,yaw,side:i%2?-1:1,who,line,down:0,turn:beside?.8:0};this.emit("honk",c,1,c.model);return true;
    }
    return false;
  }
  carry(dt:number){
    const f=this.haul,h=this.hero,c=f?.c;if(!f||!c)return;f.t+=dt;
    if(h.state==="chute"||h.state==="ride"||f.t>5){this.haul=undefined;c.driver="";c.ground=false;this.drop(f);return}
    if(!f.at||this.tick%6===0)f.at=this.spot(c,this.aim+(f.turn??0)*f.side,f.yaw)??f.at;
    const x0=c.x,z0=c.z,l=Math.hypot(f.x-h.x,f.z-h.z)||1,at=f.at??{x:h.x+(f.x-h.x)/l*4,y:h.y,z:h.z+(f.z-h.z)/l*4};let done=false;
    if(f.who||c.driver){
      // In a curve past his shoulder, braking hard.
      const u=Math.min(1,f.t/1.5),e=1-(1-u)*(1-u),px=h.x+Math.cos(this.aim)*2.8*f.side,pz=h.z-Math.sin(this.aim)*2.8*f.side,a=(1-e)*(1-e),b=2*e*(1-e),k=e*e;
      c.x=f.x*a+px*b+at.x*k;c.z=f.z*a+pz*b+at.z*k;c.y=this.world.floor(c.x,c.z,c.y,.75);done=u>=1;
      const v=Math.hypot(c.x-x0,c.z-z0)/dt;if(v>3)c.yaw+=wrap(Math.atan2(c.x-x0,c.z-z0)-c.yaw)*Math.min(1,dt*14);
      if(f.who)Object.assign(f.who,{x:c.x,y:c.y+.4,z:c.z,yaw:c.yaw,vx:0,vy:0,vz:0,state:"drive"});
    }else{
      // Over and over beside him, sparks at every bounce.
      const k=1-Math.exp(-7*dt),down=h.state==="tumble"||!h.ground,hop=Math.sin(f.t*7)*Math.exp(-1.8*f.t),was=Math.sin((f.t-dt)*7);
      c.x+=(down?h.vx*dt:0)+(at.x-c.x)*k;c.z+=(down?h.vz*dt:0)+(at.z-c.z)*k;c.y=this.world.floor(c.x,c.z,Math.max(at.y,h.y)+.4)+Math.abs(hop)*1.3;c.yaw+=wrap(f.yaw-c.yaw)*k*.6;c.roll=specs[c.model].kind==="bike"?hop*1.4:hop*.3;c.pitch=0;
      if(was*Math.sin(f.t*7)<0&&f.t<1.4)this.emit("crash",c,.35*Math.exp(-f.t),c.model);
      f.down=down?0:f.down+dt;done=f.down>.05&&Math.hypot(at.x-c.x,at.z-c.z)<.3||f.down>.45;
    }
    if(!done){c.vx=c.vz=0;return}
    // No room beside him? What was brought stops short, on the way it came.
    this.haul=undefined;if(!f.at&&c.driver){this.put(c,c.x,c.z,c.yaw,c.y);this.drop(f);return}
    if(!f.at){this.ready(h,f.yaw,c.id,1.5,this.aim);this.drop(f);return}
    const {x,z}=c;this.put(c,at.x,at.z,f.yaw,at.y);if(Math.hypot(x-c.x,z-c.z)<.6)Object.assign(c,{x,z});this.lost=c.id;this.drop(f);
  }
  // Whoever brought it steps off on the far side.
  drop(f:Haul){
    const a=f.who,c=f.c;if(!a)return;const s=(specs[c.model].r+.9)*f.side,x=c.x+Math.cos(this.aim)*s,z=c.z-Math.sin(this.aim)*s,y=this.world.floor(x,z,c.y,.6),free=!this.world.hit(x,z,.4,y,1.7,.62);
    Object.assign(a,{x:free?x:c.x,z:free?z:c.z,y:free?y:c.y+.4,vx:0,vy:4,vz:0,state:"still",yaw:angle(c,this.hero)});if(f.line)this.speak(a,f.line,2.4);this.emit("door",c,.6,c.model);
  }
  assist(dt:number,c:Vehicle,drive:Drive,input:Command){
    const side=Math.sign(input.x)*clamp((Math.abs(input.x)-.3)/.35),to=this.lead,v=speed(c);this.lean=side&&Math.sign(side)===Math.sign(this.lean)?this.lean+side*dt:side*dt;if(!to||drive.go<=0)return;
    if(v>9&&shore(c.x+c.vx*.8,c.z+c.vz*.8)<3&&shore(c.x,c.z)>0){
      // Close to the water it lines you up with the shore and no further. Hold the wheel over and it lets you in.
      const {nx,nz}=inland(c),fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),k=fx*nz-fz*nx<0?-1:1,par=wrap(Math.atan2(nz*k,-nx*k)-c.yaw),meant=Math.abs(this.lean)>.45&&drive.steer*par<0;
      if(fx*nx+fz*nz<0&&Math.abs(par)<1&&!meant){const help=clamp(par*3,-1,1);if(drive.steer*par<=0||Math.abs(drive.steer)<Math.abs(help))drive.steer=help;return}
      if(meant)return;
    }
    const off=wrap(angle(c,to)-c.yaw),wide=Math.abs(off);
    // Turning onto the road, the wheel goes light as the nose comes round, so nobody swings past it.
    const slack=Math.abs(input.x),loose=input.jump||input.slide;if(slack>.08&&v>7&&!loose&&off*drive.steer>0){if(wide<.55)drive.steer*=Math.max(.35,Math.min(1,wide*4));else if(wide>.8&&wide<1.9&&v>16)drive.go=0}
    // The bike follows the line it was shown, hands off or with a light touch. Mean it, and it is all yours.
    if((to.d<11||shore(c.x,c.z)>25)&&wide<.9&&!loose){const k=(1-.6*slack)*(1-clamp((Math.abs(this.lean)-.3)/.4));drive.steer=clamp(drive.steer*(1-.4*k)+clamp(off*3,-1,1)*k,-1,1);const top=(to.v??99)+(input.sprint?6:0);if(v>top+8){drive.go=-1;drive.boost=false}else if(v>top+2||slack<.3&&wide>.34&&v>20){drive.go=0;drive.boost=false}}
  }
  // The backwash carries wheels up the beach, and a wave throws them out of the shallows. Keep the wheel over and the sea lets you in.
  surf(c:Vehicle,dt:number){
    const d=shore(c.x,c.z);if(Math.abs(this.lean)>1.4&&this.dry<2||d>12||d<-60||c.y>2)return;
    const {nx,nz}=inland(c);
    if(!c.sunk){const out=c.vx*nx+c.vz*nz,want=clamp((12-d)/3,0,6);if(!c.ground||out>=want)return;const add=(want-out)*(1-Math.exp(-5*clamp((12-d)/10)*dt)),was=Math.atan2(c.vx,c.vz);c.vx+=nx*add;c.vz+=nz*add;if(!c.touch)c.yaw+=wrap(Math.atan2(c.vx,c.vz)-was)*clamp(speed(c)/6-.3);return}
    const s=specs[c.model],k=c.vx*nz-c.vz*nx<0?-1:1;let x=c.x,z=c.z,far=0;while(far<70&&shore(x,z)<7){const n=inland({x,z});x+=n.nx*2;z+=n.nz*2;far+=2}
    for(let i=0;i<9;i++){
      const side=(i%2?-1:1)*Math.ceil(i/2)*5*k+4*k,px=x+nz*side,pz=z-nx*side,y=this.world.floor(px,pz,this.world.land(px,pz)+1),l=Math.hypot(px-c.x,pz-c.z)||1,t=clamp(l/30,.6,1.05);
      if(shore(px,pz)<3||this.world.hit(px,pz,s.r+.4,y,s.tall,.75))continue;let q=0;while(q<l&&!this.world.hit(c.x+(px-c.x)*q/l,c.z+(pz-c.z)*q/l,s.r+.2,1.2,1.6,.75))q+=2;if(q<l)continue;
      Object.assign(c,{sunk:0,wet:false,y:.2,vx:(px-c.x)/t,vz:(pz-c.z)/t,vy:gravity*t/2+1,ground:false,spin:0});this.emit("splash",c,1,c.model);if(this.time>this.zip.hush)this.crowd.mutter("surf");return;
    }
  }
  drive(dt:number,input:Command,press:boolean){
    const h=this.hero,c=this.riding;if(!c){h.state="foot";h.ride="";return}
    // Hammering the button to get in must not throw you straight back out.
    if(press&&this.time-this.sat>.9){this.leave();return}
    // Pull up beside the one you came for and you hop straight across.
    const next=this.offer&&this.offer!==c.id?this.vehicle(this.offer):undefined;
    if(next&&!next.driver&&!next.sunk&&next.price<=this.cash&&speed(c)<22&&Math.abs(next.y-c.y)<2&&this.gap(next,c)<specs[c.model].r+1.9){c.driver="";c.left=this.time;this.enter(next);this.cool=c.id;return}
    const s=specs[c.model],was=c.ground,air=c.air,vy=c.vy,wet=c.wet;
    this.steer=input.x;
    const drive:Drive={go:input.y,steer:-input.x,boost:input.sprint,hop:input.jump,slide:input.slide,rise:this.rise};
    if(input.sprint&&input.y>=0&&!drive.go)drive.go=1;this.eager=drive.go>.3;this.shunt=Math.max(0,this.shunt-dt*.5);
    this.assist(dt,c,drive,input);
    // Coming up to the one you want, the brakes know it.
    if(next&&!next.driver&&!input.sprint&&drive.go>0&&speed(c)>12&&Math.hypot(next.x-c.x,next.z-c.z)<6+speed(c)*.8)drive.go=-.5;
    ride(c,this.world,drive,dt);
    if(c.rescued)this.emit("rescue",c);if(c.hopped)this.emit("jump",c,.6,c.model);if(c.paid)this.emit("boost",c,c.paid,c.model);
    if(c.wet&&!wet)this.emit("splash",c,clamp(speed(c)/30,.4),c.model);
    if(this.dry)this.surf(c,dt);
    // Cars do not float. Riders do.
    if(c.sunk){this.emit("splash",c,1,c.model);this.leave(true);const k=Math.min(1,11/(speed(c)||1));h.vx*=k;h.vz*=k;h.vy=7;h.safe=2;return}
    if(c.crash>.02){this.emit("crash",c,c.crash,c.model);if(c.crash>.45)this.crowd.witness("crash",c.x,c.z,18)}
    // Flying into a building is survivable, if undignified.
    if(s.kind==="plane"&&c.crash>.35&&c.y-this.world.floor(c.x,c.z,c.y)>8){this.leave(true);h.vx*=-.6;h.vz*=-.6;return}
    // A hard stop throws the rider off two wheels. Everyone else keeps the car.
    if(s.kind==="bike"&&c.crash>.85){this.leave(true);h.vy=7;this.toss(c);return}
    if(!was&&c.ground&&air>.25){
      this.emit(s.kind==="boat"||c.wet?"splash":"land",c,clamp(-vy/20),c.model);
      // Real air pays out in speed, and the street loves it.
      if(air>.95&&s.kind!=="plane"){if(!c.wet){c.turbo=Math.max(c.turbo,Math.min(1.5,.3+air*.4));this.emit("boost",c,.4,c.model)}this.crowd.witness("cheer",c.x,c.z,48,3)}
    }
    h.x=c.x;h.y=c.y;h.z=c.z;h.yaw=c.yaw;h.vx=c.vx;h.vy=c.vy;h.vz=c.vz;h.ground=c.ground;h.air=c.air;this.pace=speed(c);
  }
  punch(){
    const h=this.hero;h.swing=.32;h.combo=(h.combo+1)%2;let best:Actor|undefined,near=2.9;
    for(const a of this.actors){const dx=a.x-h.x,dz=a.z-h.z,d=Math.hypot(dx,dz);if(Math.abs(a.y-h.y)>1.4||a.state==="drive")continue;if(d>.8&&(dx*Math.sin(h.yaw)+dz*Math.cos(h.yaw))/d<.3)continue;const k=d+(a.state==="down"?1.2:0)+(a.fixed?1.6:0);if(k<near){near=k;best=a}}
    if(best){const d=Math.hypot(best.x-h.x,best.z-h.z);h.yaw=angle(h,best);this.crowd.strike(best,h.x,h.z,6.5);const go=clamp((d-.9)*9,1.5,12);h.vx=Math.sin(h.yaw)*go;h.vz=Math.cos(h.yaw)*go;return}
    for(const p of this.near(h.x+Math.sin(h.yaw),h.z+Math.cos(h.yaw))){
      const f=props[p.kind];if(this.gone.has(p)||heft(p)>7||Math.hypot(p.x-h.x-Math.sin(h.yaw)*.8,p.z-h.z-Math.cos(h.yaw)*.8)>f[0]+.7)continue;
      this.smash(p,Math.sin(h.yaw)*9,Math.cos(h.yaw)*9);return;
    }
    this.emit("swing",h);
  }
  // Nobody dies here. You go down, some of your cash goes flying, and you can pick it up again.
  hurt(vx:number,vz:number,force:number){
    const h=this.hero;if(h.safe>0||h.state==="tumble"||h.state==="ride"||h.state==="chute")return;
    const lost=Math.min(this.cash,Math.round(force*60));Object.assign(h,{vx,vz,vy:3.6+force*3,ground:false,state:"tumble",stun:.15+force*.3,safe:1.4});this.mercy=this.time+2.6;
    if(lost){this.cash-=lost;this.spill(h,lost,0,0)}this.emit("hit",h,force);
  }
  // Notes flutter out and lie there until somebody walks over them.
  spill(p:{x:number;y:number;z:number},cash:number,sin:number,cos:number){
    const n=clamp(Math.ceil(cash/20),1,8);let left=Math.round(cash);
    for(let i=0;i<n;i++){const value=Math.round(left/(n-i)),a=this.rng()*6.283,k=1.5+this.rng()*2.5;left-=value;if(this.drops.length>60)this.drops.shift();
      this.drops.push({x:p.x,y:p.y+1,z:p.z,vx:Math.sin(a)*k+sin*3,vy:4.5+this.rng()*3,vz:Math.cos(a)*k+cos*3,value,spin:this.rng()*6,born:this.time,until:this.time+24})}
  }
  // Traffic, chasers and racers all steer for a point ahead of them.
  motor(dt:number){
    const h=this.hero;
    for(const c of this.cars){
      if(c.id===h.ride||c===this.haul?.c)continue;
      if(named.has(c.driver)){const a=this.actor(c.driver);if(a)Object.assign(a,{x:c.x,y:c.y+.4,z:c.z,yaw:c.yaw,vx:0,vy:0,vz:0,state:"drive"})}
      const d=Math.hypot(c.x-h.x,c.z-h.z);c.fuse=Math.max(0,c.fuse-dt);c.daze=Math.max(0,c.daze-dt);
      if(c.sunk){
        ride(c,this.world,still,dt);
        if(c.sunk>2.6){const {driver,goal}=c;if(driver==="npc")this.respawn(c);else if(specs[c.model].kind==="car"||specs[c.model].kind==="bike"){this.tow(c,driver?c:h);c.driver=driver;c.goal=goal;this.emit("rescue",c)}}
        continue;
      }
      if(!c.driver){
        if(speed(c)>.05||!c.ground||c.vy){ride(c,this.world,still,dt);if(c.ground&&specs[c.model].kind!=="boat"){const k=Math.exp(-1.6*dt);c.vx*=k;c.vz*=k}}
        // Borrowed cars find their own way home once nobody is looking.
        if(c.left&&this.time-c.left>45&&d>130){if(c.id[0]==="t"&&!c.keep&&c.home.x===0&&c.home.z===0){c.driver="npc";c.left=c.harm=c.daze=0;this.respawn(c);continue}Object.assign(c,{...c.home,vx:0,vy:0,vz:0,spin:0,pitch:0,roll:0,left:0,sunk:0,ground:true})}
        continue;
      }
      if(c.daze>0){ride(c,this.world,still,dt);continue}
      let aim:Point,want:number;
      if(c.goal){aim=c.goal;want=c.goal.v??specs[c.model].top*.8}
      else if(c.track){
        if(d>240||this.time<.05){if(d>240&&(this.tick+c.id.length*7)%20===0)this.respawn(c);if(d>240)continue}
        const t=c.track,v=speed(c);if((this.tick+c.id.length*3+c.id.charCodeAt(c.id.length-1))%(d<60?3:6)===0)c.s=nearestAlong(t,c).s;else c.s=clamp(c.s+c.dir*v*dt,0,t.length);
        const ahead=c.s+c.dir*(7+v*.55),lane=t.way.width/(t.way.marks===4?8:4)*(t.way.marks===4?(c.id.length%2?1:3):1);
        if(ahead<3||ahead>t.length-3){this.turn(c);continue}
        const p=along(t,ahead),yaw=p.yaw+(c.dir<0?Math.PI:0);aim={x:p.x-Math.cos(yaw)*lane,z:p.z+Math.sin(yaw)*lane};want=t.way.id==="strip"||t.way.id==="loop"?15:t.way.kind==="track"?8:11;
      }else continue;
      const v=speed(c),fx=Math.sin(c.yaw),fz=Math.cos(c.yaw);
      if(!c.goal){
        // Something very fast is coming through. Everyone pulls over.
        if(h.state==="ride"&&this.pace>24&&d<80&&Math.abs(h.y-c.y)<2){const hx=h.vx/this.pace,hz=h.vz/this.pace,f=(c.x-h.x)*hx+(c.z-h.z)*hz,l=(c.x-h.x)*hz-(c.z-h.z)*hx,dot=fx*hx+fz*hz;if(f>2&&f<this.pace*1.3&&Math.abs(l)<3.2&&Math.abs(dot)>.6){const k=Math.abs(l)<.9?dot<0?1:-1:Math.sign(l);aim={x:aim.x+hz*k*4.5,z:aim.z-hx*k*4.5}}}
        // Keep a gap to whatever is in front, lean on the horn, then give up and turn round.
        const block=(x:number,z:number,r:number)=>{const dx=x-c.x,dz=z-c.z,f=dx*fx+dz*fz,l=Math.abs(dx*fz-dz*fx);if(f>0&&f<5+v*1.1&&l<r)want=Math.min(want,Math.max(0,(f-5.5)*1.1))};
        const full=want;for(const o of this.cars)if(o!==c&&Math.abs(o.x-c.x)<26&&Math.abs(o.z-c.z)<26)block(o.x,o.z,1.9);
        // People in the road get a wide berth, and a full stop only from up close.
        // Stand your ground in front of one and it stops for you.
        let side=0;const mind=(x:number,z:number,firm=false)=>{const dx=x-c.x,dz=z-c.z,f=dx*fx+dz*fz,l=dx*fz-dz*fx;if(f<0||f>8+v*1.2||Math.abs(l)>2.3)return;if(firm&&Math.abs(l)<1.7){want=Math.min(want,Math.max(0,(f-4.4)*.9));if(v<4&&!c.hold)c.hold=this.time+6;return}want=Math.min(want,f<5&&Math.abs(l)<1.6?0:Math.max(4.5,f*.7));if(!side)side=l>0?-1:1};
        if(h.state!=="ride"&&Math.abs(h.y-c.y)<1.6)mind(h.x,h.z,Math.hypot(h.vx,h.vz)<9);
        if(d<75)for(const a of this.flow.folk)if(a.state!=="down"&&Math.abs(a.y-c.y)<1.5&&Math.abs(a.x-c.x)<26&&Math.abs(a.z-c.z)<26)mind(a.x,a.z);
        // Once it has stopped for you it waits while you walk round to the door.
        const by=h.state==="foot"&&Math.abs(h.y-c.y)<1.6?this.gap(c,h):9,hold=by<4&&this.time<(c.hold??0);if(by>7)c.hold=0;if(hold){want=side=0;const k=Math.exp(-4*dt);c.vx*=k;c.vz*=k}
        if(side)aim={x:aim.x+fz*side*3.4,z:aim.z-fx*side*3.4};
        if(want<1&&full>1&&!hold){c.honk+=dt;if(c.honk>1.6){c.honk=-1;c.fuse=1;c.dir*=-1;if(d<40){this.emit("honk",c,1,c.model);const a=this.actors.find(p=>p.state==="stroll"&&!p.fixed&&Math.hypot(p.x-c.x,p.z-c.z)<9);if(a)this.crowd.react(a,"honk",false)}else if(d>90&&this.flow.hidden(c.x,c.z,150))this.respawn(c)}}else c.honk=Math.max(0,c.honk-dt);
      }
      else if(v>5)for(const o of this.cars){
        // Anyone in a hurry goes round whatever is in the way.
        if(o===c||o.id===h.ride&&!c.keep||Math.abs(o.x-c.x)>60||Math.abs(o.z-c.z)>60)continue;const dx=o.x-c.x,dz=o.z-c.z,f=dx*fx+dz*fz,l=dx*fz-dz*fx;
        if(f<3||f>7+v*.8||Math.abs(l)>2.6||o.vx*fx+o.vz*fz>v-2)continue;const s=l>0?-1:1,k=Math.min(1,14/f)*4.2;aim={x:aim.x+fz*s*k,z:aim.z-fx*s*k};break;
      }
      const off=wrap(Math.atan2(aim.x-c.x,aim.z-c.z)-c.yaw),corner=clamp(1.25-Math.abs(off)*1.1,.22,1);
      const go=v<want*corner?1:v>want*corner+3?-.7:0,back=c.fuse>0;
      ride(c,this.world,{go:back?-1:go,steer:clamp(off*2.4,-1,1)*(back?-1:1),boost:!!c.goal,hop:false},dt);c.harm+=c.crash;if(c.crash>.03&&d<70)this.emit("crash",c,c.crash,c.model);
      if(!back&&go>0&&v<1&&want>4){c.honk+=dt*2;if(c.honk>2){c.fuse=.8;c.honk=0}}
    }
  }
  // Pursuers take the roads until they can see you, then fan out either side. Told to ram, they make one run at a time at
  // anyone on foot: straight through where you stand, out the other side, round and again.
  pursue(c:Vehicle,i:number,v:number,ram=false){
    const h=this.hero,d=Math.hypot(c.x-h.x,c.z-h.z),side=(i%2?1:-1)*2.6;let to:Point={x:h.x+Math.cos(h.yaw)*side+h.vx*.25,z:h.z-Math.sin(h.yaw)*side+h.vz*.25};
    if(d>45){if(!c.way||(this.tick+i*17)%45===0)c.way=route(this.plan,c,h);to=c.way.find(p=>Math.hypot(p.x-c.x,p.z-c.z)>11)??to}else c.way=undefined;
    c.goal={...to,v};
    if(ram&&d<34){
      const l=d||1,rest=this.time<this.mercy,last=c.run;let run=last;
      if(!run||this.time>run.t||Math.hypot(c.x-run.x,c.z-run.z)<4||rest!==run.rest){const out=!!last&&!last.out&&!rest||d<9,a=out?c.yaw:angle(c,h),r=out?20:l+13,q={x:c.x+Math.sin(a)*r,z:c.z+Math.cos(a)*r},p=out?this.world.road(q.x,q.z):undefined,at=p&&Math.hypot(p.x-q.x,p.z-q.z)<16?p:q;run={x:at.x+(rest?Math.cos(a)*9:0),z:at.z-(rest?Math.sin(a)*9:0),t:this.time+(out?1.8:2.4),out,rest}}
      if(!run.out&&!rest&&d>5){run.x=h.x+h.vx*d*.03+(h.x-c.x)/l*13;run.z=h.z+h.vz*d*.03+(h.z-c.z)/l*13}
      c.run=run;c.goal={x:run.x,z:run.z,v:rest?8:run.out?12:15};
    }else c.run=undefined;
    return d;
  }
  respawn(c:Vehicle){
    const roads=this.plan.tracks.filter(t=>t.way.traffic),h=this.hero;
    for(let k=0;k<6;k++){
      const t=roads[Math.floor(this.rng()*roads.length)],s=20+this.rng()*(t.length-40),p=along(t,s),d=Math.hypot(p.x-h.x,p.z-h.z);
      if(d>95&&d<230&&this.flow.unseen(p.x,p.z,p.yaw)&&!this.cars.some(o=>o!==c&&Math.hypot(o.x-p.x,o.z-p.z)<14)){this.place(c,t,s,this.rng()<.5?1:-1);c.color=paints[Math.floor(this.rng()*paints.length)];return}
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
      const a=this.cars[i];if(Math.abs(a.x-h.x)>130||Math.abs(a.z-h.z)>130||a===this.haul?.c)continue;
      const sa=specs[a.model],va=speed(a);
      for(let j=i+1;j<this.cars.length;j++){
        const b=this.cars[j];if(b===this.haul?.c||Math.abs(a.x-b.x)>9||Math.abs(a.z-b.z)>9||Math.abs(a.y-b.y)>1.8)continue;
        if(!va&&!speed(b))continue;
        const sb=specs[b.model];let deep=0,nx=0,nz=0,ka=0,kb=0;
        for(const p of sa.spots)for(const q of sb.spots){const dx=a.x+Math.sin(a.yaw)*p-b.x-Math.sin(b.yaw)*q,dz=a.z+Math.cos(a.yaw)*p-b.z-Math.cos(b.yaw)*q,d=Math.hypot(dx,dz)||.01,o=sa.r+sb.r-d;if(o>deep){deep=o;nx=dx/d;nz=dz/d;ka=p;kb=q}}
        if(!deep)continue;
        // Deep inside each other they part along the line between them, the same way every step.
        if(deep>.7){const x=a.x-b.x,z=a.z-b.z,d=Math.hypot(x,z);if(d>.05){nx=x/d;nz=z/d}}
        // Traffic bounces off anyone the story needs on the road.
        const lead=(c:Vehicle,o:Vehicle)=>c.id===h.ride?1.7:named.has(c.driver)&&o.driver==="npc"?14:1,into=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz,ma=sa.mass*lead(a,b),mb=sb.mass*lead(b,a),all=ma+mb;
        // Whoever has room gives way. A wall behind you means the other one moves.
        deep=Math.min(deep,.5);const free=shove(a,this.world,nx*deep*mb/all,nz*deep*mb/all),k=free?ma/all:1;if(!shove(b,this.world,-nx*deep*k,-nz*deep*k)&&free)shove(a,this.world,nx*deep*ma/all,nz*deep*ma/all);
        // Lean on something and it slides out of your way.
        const own=a.id===h.ride?a:b.id===h.ride?b:undefined;
        if(own&&speed(own)<16&&!own.wet){const o=own===a?b:a,px=Math.cos(own.yaw),pz=-Math.sin(own.yaw),s=(o.x-own.x)*px+(o.z-own.z)*pz<0?-1:1;if((o.vx*px+o.vz*pz)*s<8){const k=.9/Math.max(1,specs[o.model].mass*.5);o.vx+=px*s*k;o.vz+=pz*s*k;if(o.driver==="npc")o.daze=Math.max(o.daze,.3)}
          // Keep pushing and it hops clean over you.
          if(this.eager&&!o.keep&&(this.shunt+=.04)>1.2){this.shunt=0;o.vx*=.2;o.vz*=.2;o.vy=11;o.ground=false;o.spin+=s*3;o.daze=Math.max(o.daze,1);this.emit("crash",o,.5,o.model)}}
        if(into<0){
          const p=-into*1.35/all,hard=clamp((-into-3)/38);
          a.vx+=nx*p*mb;a.vz+=nz*p*mb;b.vx-=nx*p*ma;b.vz-=nz*p*ma;
          a.spin+=(Math.cos(a.yaw)*nx-Math.sin(a.yaw)*nz)*Math.sign(ka)*hard*4.8*mb/all;b.spin-=(Math.cos(b.yaw)*nx-Math.sin(b.yaw)*nz)*Math.sign(kb)*hard*4.8*ma/all;
          for(const o of [a,b])if(hard>.25&&o.id!==h.ride&&(o===a?mb:ma)>all*.15){o.vy+=hard*7;o.ground=false;o.daze=.5+hard;o.harm+=hard*1.4}
          if(hard>.03)this.emit("crash",{x:(a.x+b.x)/2,y:a.y+.6,z:(a.z+b.z)/2},hard,a.model);
        }
      }
      if(va<3)continue;
      for(const p of this.near(a.x,a.z,4)){
        const f=props[p.kind],heavy=heft(p);if(this.gone.has(p)||a.y>p.y+f[1]||a.y+sa.tall<p.y)continue;
        for(const k of sa.spots){
          const dx=a.x+Math.sin(a.yaw)*k-p.x,dz=a.z+Math.cos(a.yaw)*k-p.z,d=Math.hypot(dx,dz)||.01,need=sa.r+f[0]*.8;if(d>need)continue;
          if(va>heavy*Math.sqrt(1/Math.max(.35,sa.mass))){this.smash(p,a.vx,a.vz);const loss=clamp(heavy*.012/sa.mass,0,.3);a.vx*=1-loss;a.vz*=1-loss}
          else{const x=a.x,z=a.z;a.crash=0;bounce(a,dx/d,dz/d,Math.min(need-d,.5),k,sa);if(wedged(a,this.world)>.04){a.x=x;a.z=z}a.y=Math.max(a.y,this.world.floor(a.x,a.z,a.y,.75));if(a.crash>.05){a.harm+=a.crash;this.emit("crash",a,a.crash,a.model)}}
          break;
        }
      }
      if(a.id===h.ride||a.driver&&Math.abs(a.x-h.x)<76&&Math.abs(a.z-h.z)<76)for(const p of this.flow.folk){
        if(p.state==="down"||p.fixed||Math.abs(p.x-a.x)>6||Math.abs(p.z-a.z)>6||Math.abs(p.y-a.y)>1.6||this.gap(a,p)>.3)continue;
        this.crowd.bowl(p,a.vx,a.vz);
      }
      if(a.driver&&a.id!==h.ride&&h.state!=="ride"&&va>6&&Math.abs(h.y-a.y)<1.4&&this.gap(a,h)<.36&&this.ahead(a,h)>.45)this.hurt(a.vx*.8,a.vz*.8,clamp(va/40,.2));
    }
  }
  smash(p:Prop,vx:number,vz:number){
    if(p.kind==="mast"||p.kind==="rock"||this.gone.has(p))return;
    this.gone.add(p);const v=Math.hypot(vx,vz);
    if(this.loose.length>90)this.loose.shift();
    this.loose.push({...p,at:p,vx:vx*(.8+this.rng()*.4),vz:vz*(.8+this.rng()*.4),vy:3+v*.16+this.rng()*2,spin:(this.rng()-.5)*14,tilt:0,gone:this.time+(p.kind==="pin"?14:26)});
    this.emit("break",p,clamp(v/40,.2),p.kind);const cash=loot[p.kind];if(cash)this.spill(p,cash,0,0);
  }
  fly(dt:number){
    const h=this.hero;
    for(let i=this.loose.length;i--;){
      const p=this.loose[i];
      if(p.vy||p.vx||p.vz){
        p.x+=p.vx*dt;p.z+=p.vz*dt;p.vy-=22*dt;p.y+=p.vy*dt;p.tilt+=p.spin*dt;
        const f=Math.max(-.2,this.world.floor(p.x,p.z,p.y,.3));
        if(p.y<f){p.y=f;const ball=p.kind==="ball",k=ball?.86:.6;p.vy=p.vy<-3?-p.vy*(ball?.72:.38):0;p.vx*=k;p.vz*=k;p.spin*=k;if(!p.vy&&Math.hypot(p.vx,p.vz)<.6){p.vx=p.vz=p.spin=0;p.tilt=Math.PI/2}}
      }
      if(this.time>p.gone&&Math.hypot(p.at.x-h.x,p.at.z-h.z)>45){this.gone.delete(p.at);this.loose.splice(i,1)}
    }
    for(const p of this.drops)if(p.vy||p.vx||p.vz){
      p.x+=p.vx*dt;p.z+=p.vz*dt;p.vy-=16*dt;p.y+=p.vy*dt;p.spin+=dt*7;const f=Math.max(0,this.world.floor(p.x,p.z,p.y,.3))+.12,hit=this.world.hit(p.x,p.z,.2,p.y,.2,.1);
      if(hit){p.x+=hit.nx*hit.depth;p.z+=hit.nz*hit.depth;p.vx=p.vz=0}if(p.y<f){p.y=f;p.vy=p.vy<-3?-p.vy*.35:0;p.vx*=.5;p.vz*=.5;if(!p.vy)p.vx=p.vz=0}
    }
  }
  collect(){
    const h=this.hero,c=this.riding;
    for(let i=this.drops.length;i--;){
      const p=this.drops[i],d=Math.hypot(p.x-h.x,p.z-h.z);
      if(this.time>p.until){this.drops.splice(i,1);continue}
      if(this.time-p.born>.45&&d<(c?4:1.25)&&Math.abs(p.y-h.y)<2.2&&(!c||this.gap(c,p)<.9)){this.drops.splice(i,1);this.cash+=p.value;this.emit("coin",p,clamp(p.value/60))}
    }
    this.plan.parcels.forEach((p,i)=>{if(this.parcels.has(i)||Math.abs(p.x-h.x)>3.2||Math.abs(p.z-h.z)>3.2||Math.abs(p.y-h.y)>3.4)return;this.parcels.add(i);this.cash+=100;this.emit("parcel",{x:p.x,y:p.y+1,z:p.z},1)});
  }
}
const press=(h:{x:number;z:number;vx:number;vz:number},nx:number,nz:number,by:number)=>{h.x+=nx*by;h.z+=nz*by;const into=h.vx*nx+h.vz*nz;if(into<0){h.vx-=nx*into;h.vz-=nz*into}};
const named=new Set(["skeet","duke"]);
const inland=(p:Point)=>{const x=shore(p.x+2,p.z)-shore(p.x-2,p.z),z=shore(p.x,p.z+2)-shore(p.x,p.z-2),l=Math.hypot(x,z)||1;return {nx:x/l,nz:z/l}};
const still:Drive={go:0,steer:0,boost:false,hop:false};
