import type { Cross } from "./lights.ts";
import { along,easternmost,nearestAlong,north,shore,southern,west,type Track } from "./land.ts";
import { tempers,type Mood } from "./cast.ts";
import { Crowd } from "./crowd.ts";
import { Flow,sands } from "./flow.ts";
import { mounts } from "./garage.ts";
import { type Plan,type Prop } from "./plan.ts";
import { props,paints } from "./props.ts";
import { bank,body,bounce,dent,gale,middle,ride,shove,specs,speed,wedged,wheels,type Body,type Drive } from "./ride.ts";
import { angle,clamp,hash,random,wrap,type Point } from "./spatial.ts";
import type { Search } from "./trail.ts";
import { smashed } from "./trades.ts";
import { World } from "./world.ts";

export type Command={x:number;y:number;sprint:boolean;jump:boolean;act:boolean;click?:boolean;talk?:boolean;drift?:boolean;view:number;reset?:boolean;pitch?:number;yaw?:number;power?:number;throttle?:number};
export const idle:Command={x:0,y:0,sprint:false,jump:false,act:false,view:0};
export type Event={kind:"step"|"jump"|"land"|"splash"|"punch"|"swing"|"hit"|"crash"|"break"|"coin"|"door"|"bail"|"chute"|"cheer"|"parcel"|"fail"|"win"|"start"|"blast"|"say"|"rescue"|"honk"|"shut"|"line"|"cue"|"glass";x:number;y:number;z:number;force:number;yaw?:number;what?:string;who?:string};
export type State="stroll"|"greet"|"chat"|"flee"|"fight"|"down"|"film"|"cheer"|"drive"|"follow"|"still"|"cower"|"help";
export type Actor=Point&{id:string;name:string;kind:string;y:number;vx:number;vy:number;vz:number;yaw:number;home:Point;walk:number;state:State;until:number;goal?:Point;say:string;said:number;hush:number;hp:number;cash:number;swing:number;wait:number;sore:number;spin:number;pace:number;roll:number;fixed:boolean;floor?:number;axis?:number;look?:number;role?:string;day?:string;pal?:Actor;stay?:boolean;wet?:number;size?:number;lift?:number;clip?:"talk"|"pads"|"wave"|"shrug"|"carry";struck?:[time:number,way:number];cross?:Cross;jam?:number;last?:[number,number];fear?:Point;rest?:number;daze?:number};
export type Vehicle=Body&{id:string;color:string;driver:string;guest?:string;board?:Boarding&{who:string};track?:Track;dir:number;s:number;home:{x:number;y:number;z:number;yaw:number};left:number;jam?:number;burn?:number;goal?:Point&{v?:number};way?:Point[];hunt?:Search;fuse:number;daze:number;harm:number;keep:boolean;honk:number;mine?:boolean;loan?:boolean;mate?:string;plate?:string;low?:[wheel:number,mate:number];loose?:boolean;wait?:number;pass?:number;past?:Point;red?:number};
export type Loose=Prop&{vx:number;vy:number;vz:number;spin:number;tilt:number;gone:number;at:Prop};
export type Drop=Point&{y:number;vx:number;vy:number;vz:number;value:number;spin:number;born:number;until:number};
export type Hero={x:number;y:number;z:number;vx:number;vy:number;vz:number;yaw:number;state:"foot"|"ride"|"swim"|"tumble"|"chute";ground:boolean;ride:string;swing:number;roll:number;stun:number;safe:number;air:number;peak:number;combo:number;clip?:"carry"|"bow"|"bowl"|"drink";board?:Boarding};
// Getting in or out: which side of what, how far along from 0 to 1, and where he stood when he began.
export type Boarding={car:string;side:1|-1;t:number;last:number;out:boolean;x:number;y:number;z:number;yaw:number};
// Something E would do right now, and the words for it.
// With `now` it works at any speed.
export type Prompt={text:string;go:()=>void;now?:boolean};
const gravity=26,reach=1.5;
// What a driver shouts after somebody he could not miss.
const shouts=["Are you all right?","Look where you're going!","I had the green light!","You came out of nowhere!","Is anything broken?","Watch the road!"];
// What the street furniture is hiding. Honest work pays better.
const loot:Partial<Record<Prop["kind"],number>>={meter:4,box:2,crate:3,castle:1,barrel:2};
const none:readonly Prop[]=[];
const heft=(p:Prop)=>p.kind==="ball"?.2:props[p.kind][2];
// Metres a second: a push that only just counts, a full push, and running.
export const stroll=1.4,walk=4.2,run=8.2,stroke=3,crawl=5;
// What happens on the road when something goes wrong comes a moment after the city opens.
export const road:{halt?:(this:Game,c:Vehicle,v:number,foot:number)=>number;cross?:(this:Game)=>void;pursue?:(this:Game,c:Vehicle,i:number,v:number)=>number;free?:(this:Game,c:Vehicle,past:Point)=>boolean;fling?:(this:Game,vx:number,vz:number,hard:number)=>void}={};
export class Game {
  zip:Actor;heavy:Actor;plan:Plan;world:World;rng=random(9127);time=0;tick=0;crowd:Crowd;flow:Flow;
  hero:Hero;actors:Actor[]=[];cars:Vehicle[]=[];loose:Loose[]=[];drops:Drop[]=[];gone=new Set<Prop>();events:Event[]=[];
  cash=0;eased?:Point&{t:number};parcels=new Set<number>();pinch:number[][]=[];view=0;pace=0;traffic:number;grid=new Map<number,Prop[]>();buffered=0;hush=false;coyote=0;lame=0;haul?:Point&{y:number;until:number};grip:Point={x:0,z:0};leapt=false;acted=false;held=false;pressed=false;busy=false;horn=0;prompt?:Prompt;spent=false;pep=0;swept=0;aim?:Point;shoes=1;fins=1;items:Loose[]=[];named=new Set<string>();small:boolean;city?:{world:World;actors:Actor[];cars:Vehicle[];loose:Loose[];drops:Drop[];items:Loose[];grid:Map<number,Prop[]>};
  constructor(plan:Plan,small=false){
    this.plan=plan;this.small=small;this.world=new World(plan);this.crowd=new Crowd(this);
    const s=plan.spots.spawn;
    this.hero={x:s.x,y:s.y,z:s.z,vx:0,vy:0,vz:0,yaw:s.yaw,state:"foot",ground:true,ride:"",swing:0,roll:0,stun:0,safe:0,air:0,peak:0,combo:0};
    this.zip=this.person("zip","Max","max",s.x,s.z,s.yaw);this.heavy=this.person("heavy","Palomar's man","goon",s.x,s.z);
    for(const p of plan.props){const k=this.key(p.x,p.z),l=this.grid.get(k);if(l)l.push(p);else this.grid.set(k,[p])}
    plan.people.forEach((p,i)=>this.actors.push(this.person("p"+i,p.name,p.kind,p.x,p.z,p.yaw,p.walk,p.y)));
    plan.parked.forEach((p,i)=>{const c=this.car(p.id??"v"+i,p.model,p.x,p.z,p.yaw,p.color,p.y);c.keep=!!p.id});
    this.traffic=small?18:32;
    const roads=plan.tracks.filter(t=>t.way.traffic);
    for(let i=0;i<this.traffic;i++){
      const t=roads[i%roads.length],c=this.car("t"+i,["hatch","sedan","taxi","coupe","pickup","wagon","van","convertible","bus","moto","buggy","cart","pickup","buggy"][i%14],0,0,0,"");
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
    const v:Vehicle={...b,id,color,driver:"",dir:1,s:0,home:{x,y:at,z,yaw},left:0,fuse:0,daze:0,harm:0,keep:false,honk:0};
    this.cars.push(v);return v;
  }
  actor(id:string){return id==="zip"?this.zip:id==="heavy"?this.heavy:this.actors.find(a=>a.id===id)??this.city?.actors.find(a=>a.id===id)}
  vehicle(id:string){return this.cars.find(c=>c.id===id)??this.city?.cars.find(c=>c.id===id)}
  get riding(){return this.hero.ride?this.vehicle(this.hero.ride):undefined}
  emit(kind:Event["kind"],p:{x:number;y:number;z:number},force=1,what?:string,who?:string){if(this.events.length<96)this.events.push({kind,x:p.x,y:p.y,z:p.z,force,what,who})}
  speak(a:Actor,text:string,seconds=2.1){this.crowd.speak(a,text,seconds)}
  react(a:Actor,mood:Mood){this.crowd.react(a,mood)}
  fell(a:Actor,seconds:number){this.crowd.fell(a,seconds)}
  // Nobody meets his double: it gets the colour that the nearest of its kind wearing it is furthest from.
  paint(c:Vehicle,p:Point){
    const from=Math.floor(Math.abs(p.x*7+p.z*3+this.tick));let far=-1;
    for(let i=0;i<paints.length;i++){const k=paints[(from+i)%paints.length];let d=1e9;for(const o of this.cars)if(o!==c&&o.model===c.model&&o.color===k)d=Math.min(d,Math.hypot(o.x-p.x,o.z-p.z));if(d>far){far=d;c.color=k}}
  }
  place(c:Vehicle,t:Track,s:number,dir:number){
    const p=along(t,s),lane=t.way.width/(t.way.marks===4?8:4)*(t.way.marks===4?(c.id.length%2?1:3):1);
    c.track=t;c.dir=dir;c.s=s;c.yaw=p.yaw+(dir<0?Math.PI:0);
    // Traffic keeps to the right of the way it is going.
    c.x=p.x-Math.cos(c.yaw)*lane;c.z=p.z+Math.sin(c.yaw)*lane;c.y=this.world.floor(c.x,c.z,p.y+1);
    c.vx=Math.sin(c.yaw)*10;c.vz=Math.cos(c.yaw)*10;c.vy=0;c.spin=0;c.left=c.fuse=c.daze=c.harm=c.sunk=c.pitch=0;c.dents=c.down=undefined;this.paint(c,c);
  }
  step(dt:number,input:Command){
    this.time+=dt;this.tick++;this.view=input.view;
    const press=input.act&&!this.acted,jump=input.jump&&!this.held,again=!!input.reset&&!this.pressed;this.acted=input.act;this.held=input.jump;this.pressed=!!input.reset;if(!input.act)this.spent=false;
    const h=this.hero,b=h.board;if(b&&(b.t+=dt/b.last)>=1)h.board=undefined;h.swing=Math.max(0,h.swing-dt);h.stun=Math.max(0,h.stun-dt);h.safe=Math.max(0,h.safe-dt);this.buffered=jump?.14:Math.max(0,this.buffered-dt);
    // Reading a panel keeps his hands busy.
    if(this.busy){this.buffered=0;this.spent=true;input={...idle,view:input.view}}
    else if(again)this.reset();
    // E takes what is in front of him, and hits when nothing is. A click only ever hits: it also turns the camera, and nobody means to go through a door by looking round.
    else if(press&&!input.click&&this.prompt&&(this.prompt.now||h.state!=="ride"||speed(this.riding!)<7)){this.spent=true;const {go}=this.prompt;this.prompt=undefined;go()}
    else if(press&&(h.state==="foot"||h.state==="swim")&&h.swing<=.12&&!(input.talk&&this.hello()))this.punch();
    if(h.state==="ride")this.drive(dt,input,jump&&!this.busy);else this.foot(dt,input,jump&&!this.busy);
    this.zip.x=h.x;this.zip.y=h.y;this.zip.z=h.z;
    if(!this.city){this.flow.step();if(this.tick%10===3)road.cross?.call(this)}this.crowd.step(dt);this.motor(dt);this.clash();this.fly(dt);this.collect();
  }
  // Only ever because the player asked: himself and whatever he is in, on the nearest road, or open water for a boat.
  reset(){
    const h=this.hero,c=this.riding;if(this.city)return;
    if(c){if(specs[c.model].kind==="boat"||specs[c.model].kind==="plane"){const p=this.sea(h);this.put(c,p.x,p.z,c.yaw,0);c.driver="hero"}else{if(this.aim||!this.clearing(c))this.road(c);c.driver="hero"}Object.assign(h,{x:c.x,y:c.y,z:c.z,yaw:c.yaw})}
    // On his feet he has no need of it, unless he is caught in something.
    else{if(h.state==="foot"&&h.ground&&!this.world.hit(h.x,h.z,.3,h.y,1.7,this.world.step))return;const p=this.deck(h)??this.world.street(h.x,h.z);if(!p)return;Object.assign(h,{x:p.x,z:p.z,y:this.world.floor(p.x,p.z,p.y+1),vx:0,vy:0,vz:0,state:"foot",ground:true,stun:0,air:0})}
    this.emit("rescue",h);
  }
  // With nowhere to be he stays where he is: a few steps off, on his wheels and facing away from whatever he ran into. Asked again on the same spot, it is the road after all.
  clearing(c:Vehicle){
    if(this.world.near(c.x,c.z).some(b=>b.kind==="pool"&&Math.hypot(b.x-c.x,b.z-c.z)<b.w*.75))return false;const was=this.eased,stuck=c.touch>0;this.eased={x:c.x,z:c.z,t:this.time};if(was&&this.time-was.t<12&&Math.hypot(c.x-was.x,c.z-was.z)<14)return false;
    const yaw=stuck?Math.atan2(c.nx,c.nz):c.yaw;for(const r of stuck?[3.5,6,9]:[0,3,6,9])for(let i=0;i<(r?8:1);i++){const a=yaw+(i+1>>1)*(i%2?1:-1)*Math.PI/4,x=c.x+Math.sin(a)*r,z=c.z+Math.cos(a)*r,y=this.fits(c,x,z,yaw,c.y);if(y!==undefined&&!this.world.hit(x+Math.sin(yaw)*4,z+Math.cos(yaw)*4,1,y,1.4,.75)){this.put(c,x,z,yaw,y);return true}}
    return false;
  }
  // Off the side of the pier, back up onto the pier. The nearest road is a long way off.
  deck(at:Point){return at.x>170&&at.x<340&&Math.abs(at.z+250)<70?{x:clamp(at.x,190,256),z:-250,y:this.plan.spots.pierEnd.y}:undefined}
  // The nearest open water.
  sea(at:Point):Point{
    for(let r=0;r<900;r+=12)for(let i=0;i<16;i++){const a=i*Math.PI/8,x=clamp(at.x+Math.sin(a)*r,west+30,easternmost-30),z=clamp(at.z+Math.cos(a)*r,north+30,southern-30);if(shore(x,z)<-14&&!this.world.hit(x,z,9,0,3,.2)&&!this.cars.some(c=>c.id!==this.hero.ride&&Math.hypot(c.x-x,c.z-z)<9))return {x,z}}
    return at;
  }
  // On foot, in the water, tumbling or under a parachute.
  foot(dt:number,input:Command,jump:boolean){
    const h=this.hero,was={...h,vx:0,vy:0,vz:0},w=this.world,fx=Math.sin(input.view),fz=Math.cos(input.view),x0=h.x,z0=h.z;if(h.state==="swim"&&h.stun>0)input=idle;
    let mx=fx*input.y-fz*input.x,mz=fz*input.y+fx*input.x;let m=Math.hypot(mx,mz);if(m>1){mx/=m;mz/=m}
    // Whoever climbs is on his way over the edge, with no key held but that one.
    const haul=this.haul;if(haul){if(this.time>haul.until||m>.15||h.state!=="foot"||h.ground&&h.y>haul.y-.2)this.haul=undefined;else{mx=haul.x;mz=haul.z;m=1}}
    const wet=shore(h.x,h.z)<-3&&w.floor(h.x,h.z,h.y+.3)<-.75&&h.y<.2&&h.vy<=0;
    if(h.state==="foot"&&wet)this.plunge();
    // Under water until it has carried him up again.
    const deep=h.state==="swim"&&(h.y<-1.06||h.vy<-4);
    if(h.state==="swim"&&!wet&&w.floor(h.x,h.z,h.y+1.2)>-.85)h.state="foot";
    if(h.state==="tumble"&&h.ground&&h.stun<=0&&Math.hypot(h.vx,h.vz)<6)h.state="foot";
    const swim=h.state==="swim",free=h.state==="foot"||swim,chute=h.state==="chute",fast=input.sprint&&(swim||chute||this.time>this.lame),push=m>.15,quick=(this.time<this.pep?1.25:1)*(swim?this.fins:this.shoes),low=chute&&!fast&&h.y-Math.max(0,w.floor(h.x,h.z,h.y))<7,
      // A thumb that is only half way over strolls.
      top=(swim?deep?1:fast?crawl:stroke:fast?run:stroll+(walk-stroll)*clamp((m-.15)/.85))*quick/Math.max(m>1?1:m,.15);
    // Out where the map ends a current sets back to land, stronger the farther he goes.
    const off=(v:number,a:number,b:number)=>clamp((a+44-v)/34)-clamp((v-b+44)/34),pull=swim?crawl*1.3*quick:0,cx=off(h.x,west,easternmost)*pull,cz=off(h.z,north,southern)*pull;
    if(cx||cz){if(this.time>this.swept)this.emit("cue",h,1,"current");this.swept=this.time+9}
    if(free){
      // Quick to start, quicker to stop, and still steerable in the air.
      const k=1-Math.exp(-(swim?7:!h.ground?push?5.5:.6:push?13:18)*dt);h.vx+=(mx*top+cx-h.vx)*k;h.vz+=(mz*top+cz-h.vz)*k;
      if(push)h.yaw+=wrap(Math.atan2(mx,mz)-h.yaw)*(1-Math.exp(-15*dt));
    }else if(chute){
      // The canopy swings round to the stick and glides where it points. Sprint tucks into a dive.
      if(push)h.yaw+=clamp(wrap(Math.atan2(mx,mz)-h.yaw)*3,-2.4,2.4)*dt;
      const v=push?fast?25:low?7:16:3,k=1-Math.exp(-2*dt);h.vx+=(Math.sin(h.yaw)*v-h.vx)*k;h.vz+=(Math.cos(h.yaw)*v-h.vz)*k;
    }else{const k=Math.exp(-(h.ground?2.4:.2)*dt);h.vx*=k;h.vz*=k;h.roll+=Math.hypot(h.vx,h.vz)*dt*.9}
    this.coyote=h.ground?.12:Math.max(0,this.coyote-dt);
    if(free&&this.buffered>0&&(this.coyote>0||swim)&&!deep){const edge=swim?this.ledge():undefined;if(edge!==undefined)this.haul={...this.grip,y:edge,until:this.time+1.3};h.vy=!swim?9.8:edge===undefined?4.6:Math.sqrt(2*gravity*(edge-h.y+.35));h.ground=false;this.leapt=!swim;this.coyote=this.buffered=0;h.y+=.02;if(swim)h.state="foot";this.emit("jump",h)}
    // Close to the ground the canopy flares, unless he is diving. Whoever dives into the ground rolls.
    // Hold the button to carry the jump higher. Let go and it drops off early.
    if(deep)h.vy+=(7-h.vy*3)*dt;else if(chute){const sink=fast?-15:low?-4.5:-9.5;h.vy+=(sink-h.vy)*(1-Math.exp(-(h.vy<sink?5:2)*dt))}else h.vy=Math.max(-42,h.vy-gravity*(h.vy<=0?1.1:!this.leapt?1:input.jump?.7:1.9)*dt);if(h.vy<=0)this.leapt=false;
    const n=Math.max(1,Math.ceil(Math.hypot(h.vx,h.vy,h.vz)*dt/.28));
    for(let i=0;i<n;i++){
      const px=h.x,py=h.y,pz=h.z;h.x+=h.vx*dt/n;h.z+=h.vz*dt/n;h.y+=h.vy*dt/n;this.pinch=this.pinch.filter(j=>(j[2]-=dt/n)>0);this.obstruct(h,px,pz,this.pinch);
      // Your head slides round an overhang and stops at a ceiling.
      const head=h.vy>0?w.hit(h.x,h.z,.3,h.y,1.7,.3):undefined;if(head&&!w.hit(h.x,h.z,.3,h.y-h.vy*dt/n,1.7,.3)){const x=h.x+head.nx*(head.depth+.07),z=h.z+head.nz*(head.depth+.07);if(head.depth<.35&&!w.hit(x,z,.3,h.y,1.7,.3)){h.x=x;h.z=z}else{h.y-=h.vy*dt/n;h.vy=0}}
      const ex=clamp(h.x,west+8,easternmost-8),ez=clamp(h.z,north+8,southern-8);if(ex!==h.x){h.x=ex;h.vx=0}if(ez!==h.z){h.z=ez;h.vz=0}
      for(let k=0,from:{nx:number;nz:number}|undefined;;k++){const c=w.hit(h.x,h.z,.36,h.y,1.7,h.ground?w.step:.25);if(!c)break;
        // Two walls that close in on him are a corner. He stops where he was, or steps back out.
        if(from&&from.nx*c.nx+from.nz*c.nz<-.25&&(w.hit(px,pz,.36,py,1.7,w.step)?.depth??0)<=c.depth){
          const ox=from.nx+c.nx,oz=from.nz+c.nz,l=Math.hypot(ox,oz);if(l>.12){const go=Math.max(0,(h.vx*ox+h.vz*oz)/l);h.x=px;h.z=pz;h.vx=ox/l*go;h.vz=oz/l*go;break}}
        from??=c;
        // Pinned between two things. The last clear spot wins.
        if(k>3){if(c.depth>.12&&(w.hit(px,pz,.36,py,1.7,w.step)?.depth??0)<c.depth){h.x=px;h.y=py;h.z=pz;h.vx=h.vz=0;h.vy=Math.min(h.vy,0)}break}
        h.x+=c.nx*c.depth;h.z+=c.nz*c.depth;const into=h.vx*c.nx+h.vz*c.nz;if(into<0){h.vx-=c.nx*into;h.vz-=c.nz*into}}
      // Feet scramble up a slope that wheels cannot. Only a real cliff sends you back down.
      const steep=free&&push&&!swim?bank(w,h.x,h.z,h.y,.8):undefined;if(steep){const up=Math.min(0,h.vx*steep.nx+h.vz*steep.nz)*.45;h.x-=steep.nx*up*dt/n;h.z-=steep.nz*up*dt/n}
      const cliff=h.state==="swim"?undefined:bank(w,h.x,h.z,h.y,steep?2.3:1.5);if(cliff){const into=Math.min(0,h.vx*cliff.nx+h.vz*cliff.nz);h.x-=cliff.nx*into*dt/n;h.z-=cliff.nz*into*dt/n;h.vx+=cliff.nx*(12*dt/n-into);h.vz+=cliff.nz*(12*dt/n-into)}
      const floor=h.state==="swim"?deep?Math.min(-1.05,w.land(h.x,h.z)+.4):-1.05:w.floor(h.x,h.z,h.y,h.ground?w.step:.3);
      if(deep){if(h.y>=-1.05&&h.vy>=0){h.y=-1.05;h.vy=0}else if(h.y<floor){h.y=floor;h.vy=Math.max(0,h.vy)}h.ground=true}
      else if(h.y<=floor||h.ground&&h.vy<=0&&h.y-floor<.45){
        if(!h.ground&&(h.vy<-5||h.state==="chute")){this.emit(h.state==="swim"?"splash":"land",h,clamp(-h.vy/22));if(h.vy<-19&&(h.state==="foot"||h.state==="tumble")){h.state="tumble";h.stun=Math.max(h.stun,1.8+clamp((-h.vy-19)/23)*3.6);if(h.vy<-27)this.lame=this.time+h.stun+8;h.vx*=.5;h.vz*=.5}}
        if(h.state==="chute"){h.state="foot";if(h.vy<-11){h.state="tumble";h.stun=1.6;h.vx*=.5;h.vz*=.5}}
        h.y=floor;h.vy=0;h.ground=true;h.air=0;h.peak=floor;
        // Ground that rises into an overhang is a wall.
        if(h.state!=="swim"&&h.y>py&&(w.hit(h.x,h.z,.34,h.y,1.7,w.step)?.depth??0)>.4&&!w.hit(px,pz,.34,py,1.7,w.step)){h.x=px;h.y=py;h.z=pz;h.vx=h.vz=0}
      }else h.ground=false;
    }
    if(!h.ground){h.air+=dt;h.peak=Math.max(h.peak,h.y)}
    if(h.state==="swim"&&!deep){h.y=Math.max(h.y,-1.05);h.ground=true}
    if(shore(h.x,h.z)<0&&h.y<-1.2&&h.state!=="swim"){h.y=-1.05;this.plunge()}
    this.pace=Math.hypot(h.x-x0,h.z-z0)/dt;
    // Off a roof or out of a plane, a second press opens the parachute. Without it he meets the ground, and gets up again.
    if(jump&&!h.ground&&h.vy<-4&&(h.state==="foot"||h.state==="tumble")&&h.y-Math.max(0,w.floor(h.x,h.z,h.y))>5){h.state="chute";this.buffered=0;this.emit("chute",h)}
    if(!Number.isFinite(h.x+h.y+h.z+h.vx+h.vy+h.vz+h.yaw))Object.assign(h,was);
    // Below everything there is only ever the ground above him.
    else if(h.y<-20)Object.assign(h,{y:Math.max(-1.05,w.floor(h.x,h.z,400,0)),vy:0});
  }
  // The top of a dock or a quay near enough for a swimmer to pull himself up on. In open water a kick lifts him no more than half a metre.
  ledge(){
    const h=this.hero;let top:number|undefined;for(const i of [0,1,-1,2,-2,3,-3,4])for(const r of [.6,1.2]){const a=h.yaw+i*Math.PI/4,y=this.world.floor(h.x+Math.sin(a)*r,h.z+Math.cos(a)*r,1.65,0);if(y>-.6&&y>(top??-9)+.05){top=y;this.grip={x:Math.sin(a),z:Math.cos(a)}}}
    return top;
  }
  // Into the sea. The harder he comes down, the deeper he goes and the longer it takes him to come up. A splash of 1 is a good jump, 3 is a hundred metres.
  plunge(){const h=this.hero,v=-h.vy;h.state="swim";h.stun=v>22?1+clamp((v-22)/20)*2.4:0;if(v>27){this.lame=this.time+h.stun+12;this.crowd.winded(h.stun+.8)}h.vy=v>8?v*-.5:0;h.vx*=.5;h.vz*=.5;if(v>4)this.emit("splash",h,clamp(v/14,.3,3))}
  // Room for something with wheels, clear of walls, water, clutter and other cars.
  fits(c:Vehicle,x:number,z:number,yaw:number,y:number){
    const b={...c,x,z,yaw,y:this.world.floor(x,z,y,.5)};
    if(Math.abs(b.y-y)>.7||shore(x,z)<2&&b.y<1||wedged(b,this.world))return;
    if(this.cars.some(o=>o!==c&&Math.hypot(o.x-x,o.z-z)<4.6)||[...this.near(x,z,3.4)].some(p=>!this.gone.has(p)&&Math.hypot(p.x-x,p.z-z)<props[p.kind][0]+1.9))return;
    return b.y;
  }
  put(c:Vehicle,x:number,z:number,yaw:number,y=this.world.floor(x,z,9)){
    Object.assign(c,{x,z,y,yaw,vx:0,vy:0,vz:0,spin:0,pitch:0,roll:0,ground:true,wet:false,sunk:0,touch:0,wing:undefined,fuse:0,daze:0,harm:0,dents:undefined,down:undefined,left:this.time,driver:"",track:undefined,goal:undefined,way:undefined,home:{x,y,z,yaw}});
    // Whoever is in it is there at once, and so is the camera behind him.
    if(this.hero.ride===c.id)Object.assign(this.hero,{x,y,z,yaw});return c;
  }
  // Back on the nearest road, in its own lane, with clear road ahead, and the way he was sent if he was sent anywhere.
  road(c:Vehicle,at:Point=this.hero){
    const deck=this.deck(at),to=this.aim;if(deck)return this.tow(c,at);let best:[number,number,number,number]|undefined,least=Infinity;
    for(const t of this.plan.tracks){
      if(t.way.kind==="bridge"||t.way.kind==="track"||t.way.id==="runway")continue;const n=nearestAlong(t,at);if(n.d>least+60)continue;
      for(let i=-7;i<=7;i++){
        const s=clamp(n.s+i*7,4,t.length-4),p=along(t,s),far=Math.hypot(p.x-at.x,p.z-at.z)+(to?Math.hypot(p.x-to.x,p.z-to.z)*.6:0);if(far>=least)continue;
        // The way that leads there, or else the way he already faces.
        const lead=to?(to.x-p.x)*Math.sin(p.yaw)+(to.z-p.z)*Math.cos(p.yaw):Math.cos(p.yaw-c.yaw),lane=t.way.width/(t.way.marks===4?8:4);
        for(const [k,more] of [[lead<0?-1:1,0],[lead<0?1:-1,45]]){
          const yaw=p.yaw+(k<0?Math.PI:0),x=p.x-Math.cos(yaw)*lane,z=p.z+Math.sin(yaw)*lane;if(far+more>=least)continue;const y=this.fits(c,x,z,yaw,p.y);if(y===undefined||!this.open(c,t,s,k,lane))continue;
          least=far+more;best=[x,z,yaw,y];
        }
      }
    }
    return best?this.put(c,...best):this.tow(c,at);
  }
  // Thirty metres of road with nothing standing in them, and nobody coming up from behind.
  open(c:Vehicle,t:Track,s:number,k:number,lane:number){
    const w=this.world,me=along(t,s),sin=Math.sin(me.yaw)*k,cos=Math.cos(me.yaw)*k,mx=me.x-cos*lane,mz=me.z+sin*lane;let y=NaN;
    if(this.cars.some(o=>{const dx=o.x-mx,dz=o.z-mz,f=dx*sin+dz*cos;return o!==c&&o.driver&&f>-34&&f<13&&Math.abs(dx*cos-dz*sin)<2.6&&(o.vx*sin+o.vz*cos>-2)}))return false;for(let d=0;d<=30;d+=3){
      const at=s+d*k;if(at<1||at>t.length-1)return d>17;const p=along(t,at),yaw=p.yaw+(k<0?Math.PI:0),x=p.x-Math.cos(yaw)*lane,z=p.z+Math.sin(yaw)*lane,f=w.floor(x,z,p.y+.6);
      if(Math.abs(f-(Number.isNaN(y)?f:y))>1.4||w.hit(x,z,1.05,f,1.5,.5)||this.cars.some(o=>o!==c&&Math.hypot(o.x-x,o.z-z)<3.4&&(!o.driver||d<13))||this.near(x,z,2).some(q=>!this.gone.has(q)&&Math.hypot(q.x-x,q.z-z)<props[q.kind][0]+1.2))return false;y=f;
    }
    return true;
  }
  // Half up on the kerb of the nearest street, out of the way of traffic.
  tow(c:Vehicle,at:Point=this.hero){
    const deck=this.deck(at);if(deck)for(const k of [0,-8,8,-16,16,-24]){const x=clamp(deck.x+k,190,256),y=this.fits(c,x,deck.z,-Math.PI/2,deck.y);if(y!==undefined)return this.put(c,x,deck.z,-Math.PI/2,y)}
    let best=Infinity,t=this.plan.tracks[0],s=0;for(const o of this.plan.tracks){if(o.way.kind==="bridge")continue;const n=nearestAlong(o,at);if(n.d<best){best=n.d;t=o;s=n.s}}
    for(let i=0;i<24;i++){
      const p=along(t,clamp(s+(i%4<2?1:-1)*Math.floor(i/4)*7,2,t.length-2)),k=i%2?1:-1,l=(t.way.width/2+1.1)*k,x=p.x+Math.cos(p.yaw)*l,z=p.z-Math.sin(p.yaw)*l,y=this.fits(c,x,z,p.yaw,p.y);
      if(y!==undefined)return this.put(c,x,z,p.yaw,y);
    }
    const p=along(t,s);return this.put(c,p.x,p.z,p.yaw,this.world.floor(p.x,p.z,p.y+1));
  }
  // Cars and solid street furniture stop a walker, and so does the car he sits in while it stands. Caught between two cars he slips out, never passed to and fro.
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
      if(Math.abs(c.x-h.x)>7||Math.abs(c.z-h.z)>7||c.id===this.hero.ride&&((h as Hero)===this.hero||speed(c)>1))continue;
      const s=specs[c.model];if(h.y>c.y+s.tall-.1||h.y+1.7<c.y)continue;
      const at=middle(c),fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),half=s.spots[s.spots.length-1],u=clamp((h.x-at.x)*fx+(h.z-at.z)*fz,-half,half),dx=h.x-at.x-fx*u,dz=h.z-at.z-fz*u,d=Math.hypot(dx,dz),need=s.r*.92+.3;
      if(d>=need)continue;
      // A boat that lies on the sand gives to a shoulder.
      if(s.kind==="boat"&&!c.driver&&d>1e-4&&shore(c.x,c.z)>-2.4){const into=-(h.vx*dx+h.vz*dz)/d,has=-(c.vx*dx+c.vz*dz)/d;if(into>1&&has<1.5){c.vx-=dx/d*(1.5-has);c.vz-=dz/d*(1.5-has)}}
      if(d>1e-4)push(dx/d,dz/d,need-d);else push(fz,-fx,need);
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
  // The nearest thing he could get into. The one he was sent to comes first, whatever is parked against it, and he need not be so close.
  beside(first?:unknown):Vehicle|undefined{
    const h=this.hero;if(h.state!=="foot"&&h.state!=="swim")return;let best:Vehicle|undefined,near=h.state==="swim"?2.6:reach;
    for(const c of this.cars){
      if(Math.abs(c.x-h.x)>9||Math.abs(c.z-h.z)>9||Math.abs(c.y-h.y)>2.6||c.sunk||c.wing?.dead||c.driver&&(c.keep||c.driver!=="npc")||speed(c)>7)continue;
      const d=this.gap(c,h)-(specs[c.model].kind==="plane"?2:0);if(c===first&&d<2.6)return c;if(d<near){near=d;best=c}
    }
    return best;
  }
  // Anybody else gets in the way he does: over to the door, and then into the seat.
  usher(a:Actor,c:Vehicle,seat:"driver"|"mate"|"guest",at:Point,pace=2,now=false){
    const d=Math.hypot(at.x-a.x,at.z-a.z);
    if(d<.9||now){c[seat]=a.id;c.board={...this.door(c,a,false),who:a.id};this.emit("door",c,.6,c.model);return true}
    Object.assign(a,{state:"follow",clip:undefined,pace:d>4?pace*1.8:pace,goal:{x:a.x+(at.x-a.x)*(1+1.3/Math.max(d,.1)),z:a.z+(at.z-a.z)*(1+1.3/Math.max(d,.1))}});return false;
  }
  // Somebody still at the wheel is asked to step out, and the whole street sees it.
  enter(c:Vehicle){
    const h=this.hero,taken=c.driver==="npc";h.board=this.door(c,h,false);
    if(taken){
      const p=this.spare();if(p){const side=c.yaw+Math.PI/2;Object.assign(p,{x:c.x+Math.sin(side)*1.9,z:c.z+Math.cos(side)*1.9,y:c.y,vx:0,vz:0,vy:0,sore:this.time+75});this.react(p,"swipe");this.crowd.temper(p)}
    }
    c.driver="hero";c.track=c.goal=c.way=c.down=undefined;c.left=c.daze=0;this.spent=true;
    h.state="ride";h.ride=c.id;h.vx=h.vy=h.vz=0;this.emit("door",c,1,c.model,taken||!c.mine&&!c.loan&&!c.keep?"theft":undefined);
    const seen=!taken&&!c.keep&&!c.mine&&!c.loan&&this.actors.find(a=>a.state==="stroll"&&!a.fixed&&Math.hypot(a.x-c.x,a.z-c.z)<9&&this.time>a.hush);if(seen)this.react(seen,"swipe");
  }
  // The side of it he is nearest to. From the far end of it he needs a moment longer to walk round.
  door(c:Vehicle,h:{x:number;y:number;z:number;yaw:number},out:boolean):Boarding{const dx=h.x-c.x,dz=h.z-c.z;return {car:c.id,side:dx*Math.cos(c.yaw)-dz*Math.sin(c.yaw)>0?1:-1,t:0,last:out?.5:clamp(.6+Math.hypot(dx,dz)*.2,.85,1.25),out,x:h.x,y:h.y,z:h.z,yaw:h.yaw}}
  spare(ok:(a:Actor)=>boolean=()=>true){
    // The furthest passer-by quietly becomes whoever was at the wheel.
    let best:Actor|undefined,far=90;for(const a of this.actors)if(!a.fixed&&a.floor===undefined&&a.kind!=="goon"&&ok(a)){const d=Math.hypot(a.x-this.hero.x,a.z-this.hero.z);if(d>far){far=d;best=a}}return best;
  }
  // Space always gets him out, moving or not.
  leave(){
    const h=this.hero,c=this.riding;if(!c)return;
    const v=speed(c),s=specs[c.model],high=c.y-Math.max(0,this.world.floor(c.x,c.z,c.y)),half=s.spots[s.spots.length-1];
    h.ride="";c.driver="";c.left=this.time;c.loose=v>1;this.buffered=0;if(s.kind==="bike"&&v>3&&!c.wet)c.down=this.rng()<.5?-1:1;
    let x=c.x,z=c.z,y=c.y+s.tall,score=0;
    // Step out where there is room, clear of the door that has to shut again, and onto a jetty before the water.
    const door=mounts[c.model]?.door,aft=door?door[0]-door[1]-.12:0;for(const a of [Math.PI/2,-Math.PI/2,Math.PI,0])for(const far of [.5,1.7]){
      const d=s.r+(Math.abs(Math.cos(a))>.5?half:0)+(door&&far<1?.4:far),by=Math.abs(Math.cos(a))>.5?0:aft,px=c.x+Math.sin(c.yaw+a)*d+Math.sin(c.yaw)*by,pz=c.z+Math.cos(c.yaw+a)*d+Math.cos(c.yaw)*by,deck=this.world.floor(px,pz,c.y+.3,1.5);
      if(this.world.hit(px,pz,.36,Math.max(c.y,deck)+.1,1.6))continue;const k=(s.kind==="boat"&&high<1&&deck>-.5?4:2)-far*.1-Math.abs(Math.cos(a))*.2;if(k>score){score=k;x=px;z=pz;y=Math.max(c.y,k>3?deck:c.y)+.1}
    }
    Object.assign(h,{x,z,y,yaw:c.yaw,vx:c.vx*.86,vz:c.vz*.86,vy:v>7?1.6:v>2?.6:0,ground:false,roll:0,air:0,peak:c.y,board:this.door(c,{x,y,z,yaw:c.yaw},true)});this.leapt=false;
    if(high>7){h.state="foot";h.vy=3;this.emit("bail",h,.6)}else if(v>7){h.state="tumble";h.stun=1.5+clamp((v-7)/40)*1.3;h.safe=1;this.emit("bail",h,clamp(v/50))}else{h.state="foot";this.emit("door",c,.6,c.model)}
  }
  drive(dt:number,input:Command,out:boolean){
    const h=this.hero,c=this.riding;if(!c){h.state="foot";h.ride="";return}
    if(out){this.leave();return}
    const s=specs[c.model],{ground:was,air,vx,vy,vz,wet}=c,dead=c.wing?.dead;
    // Nothing moves off before he is in the seat.
    if(h.board&&h.board.t<.7&&c.ground)input={...idle,view:input.view};
    const drive:Drive={...input,go:input.y,steer:-input.x,boost:input.sprint,hop:input.drift??(input.act&&!this.spent)};
    if(c.burn&&s.kind==="car"){drive.go*=.5;drive.boost=false}
    ride(c,this.world,drive,dt);
    if(s.kind==="plane"&&gale(c.x,c.z)[2]>.15){if(this.time>this.swept)this.emit("cue",h,1,"wind");this.swept=this.time+9}
    if(c.hopped)this.emit("jump",c,.6,c.model);
    if(c.wet&&!wet)this.emit("splash",c,clamp(speed(c)/30,.4),c.model);
    // Cars do not float. Riders do.
    if(c.sunk){this.emit("splash",c,1,c.model);this.leave();const k=Math.min(1,11/(speed(c)||1));// Off a bike he goes over the bars and in, whichever way up. Out of a car he comes up beside it.
      Object.assign(h,{vx:h.vx*k,vz:h.vz*k,safe:2},s.kind==="bike"?{state:"tumble",vy:3.2,stun:.4}:{state:"swim",y:-2.2,vy:0,stun:0,ground:true,board:undefined});return}
    if(c.crash>.02){c.harm+=c.crash;if(c.crash>.5)this.lame=Math.max(this.lame,this.time+5+c.crash*6);this.emit("crash",c,c.crash,c.model);const glass=c.crash>.08&&smashed(this.plan.buildings,c,s.spots,s.r);if(glass)this.events.push({kind:"glass",...glass,force:c.crash});if(c.crash>.45)this.crowd.witness("crash",c.x,c.z,18);else if(c.crash>.14)this.crowd.scare(c.x,c.z,5.5,1.6)}
    // A boat that stops dead throws him over the bow. Off a jet ski it takes less, and off a bike 35 km an hour is plenty.
    if(c.crash>(s.kind==="bike"?.165:s.kind!=="boat"?9:c.model==="jetski"?.16:c.model==="tug"?.3:.2)){road.fling?.call(this,vx,vz,c.crash);return}
    // A plane that has hit something throws him clear, away from what it hit. He can still open his parachute, and he always gets up.
    if(c.wing?.dead&&!dead){this.emit("blast",c,.6);this.crowd.scare(c.x,c.z,24);// Off the ground or the sea the blast throws him back, so what is left of the plane lies in front of him.
      const {nx,nz}=c,flat=Math.hypot(nx,nz)<.5,a=c.yaw;this.leave();Object.assign(h,{state:"tumble",vx:flat?-Math.sin(a)*8.5:nx*6+c.vx*.5,vz:flat?-Math.cos(a)*8.5:nz*6+c.vz*.5,vy:flat?6:5,stun:2.4,safe:4,ground:false});return}
    if(!was&&c.ground&&air>.25){
      this.emit(s.kind==="boat"||c.wet||s.kind==="plane"&&c.y<.1?"splash":"land",c,clamp(-vy/20),c.model);
      // The street loves real air.
      if(air>.95&&s.kind!=="plane")this.crowd.witness("cheer",c.x,c.z,48,3);
    }
    h.x=c.x;h.y=c.y;h.z=c.z;h.yaw=c.yaw;h.vx=c.vx;h.vy=c.vy;h.vz=c.vz;h.ground=c.ground;h.air=c.air;this.pace=speed(c);
  }
  // A key that opens doors does not hit whoever stands in front of him. He says hello.
  hello(){
    const h=this.hero,sin=Math.sin(h.yaw),cos=Math.cos(h.yaw);let best:Actor|undefined,near=3.4;
    for(const a of this.actors){const dx=a.x-h.x,dz=a.z-h.z,d=Math.hypot(dx,dz);if(d<near&&(d<.8||dx*sin+dz*cos>d*.3)&&Math.abs(a.y-h.y)<1.4&&!/^(drive|down|fight|flee|help)$/.test(a.state)&&a.kind!=="goon"){near=d;best=a}}
    // In the ring every key is a punch.
    if(!best||best.role==="pads")return false;if(best.said<this.time){h.yaw=angle(h,best);if(!best.fixed&&!/^(cower|follow)$/.test(best.state))this.crowd.pose(best,"greet",3);this.react(best,best.sore>this.time?"again":"near")}
    return true;
  }
  punch(){
    const h=this.hero;h.swing=.32;h.combo=(h.combo+1)%2;let best:Actor|undefined,near=2.9,friend:Actor|undefined;
    for(const a of this.actors){const dx=a.x-h.x,dz=a.z-h.z,d=Math.hypot(dx,dz);if(Math.abs(a.y-h.y)>1.4||a.state==="drive")continue;
      // Nobody lifts a hand to a child. A wave gets an answer.
      if(a.kind==="kid"){if(d<1.9)friend??=a;continue}
      if(this.named.has(a.id)&&a.role!=="pads"){if(d<1.9&&(dx*Math.sin(h.yaw)+dz*Math.cos(h.yaw))/d>.5)friend=a;continue}if(d>.8&&(dx*Math.sin(h.yaw)+dz*Math.cos(h.yaw))/d<.3)continue;const k=d+(a.state==="down"?1.2:0)+(a.fixed?1.6:0);if(k<near){near=k;best=a}}
    if(best){const d=Math.hypot(best.x-h.x,best.z-h.z);h.yaw=angle(h,best);this.crowd.strike(best,h.x,h.z,6.5);const go=clamp((d-.9)*9,1.5,12);h.vx=Math.sin(h.yaw)*go;h.vz=Math.cos(h.yaw)*go;return}
    // Friends feel it and say what they think of it. More than that he does not do to them.
    if(friend?.kind==="kid"){h.swing=0;this.hello();return}
    if(friend){friend.struck=[this.time,Math.atan2(friend.x-h.x,friend.z-h.z)];this.emit("punch",friend,.4);if(this.time>friend.said)this.crowd.react(friend,"punch");return}
    for(const p of this.near(h.x+Math.sin(h.yaw),h.z+Math.cos(h.yaw))){
      const f=props[p.kind];if(this.gone.has(p)||heft(p)>7||Math.hypot(p.x-h.x-Math.sin(h.yaw)*.8,p.z-h.z-Math.cos(h.yaw)*.8)>f[0]+.7)continue;
      this.smash(p,Math.sin(h.yaw)*9,Math.cos(h.yaw)*9);return;
    }
    this.emit("swing",h);
  }
  // Traffic that cannot stop in time knocks him over. It never costs him anything. How long he flies, lies there and takes to get up goes with how fast it was.
  knock(vx:number,vz:number,v:number){
    const h=this.hero;if(h.safe>0||h.state==="tumble"||h.state==="ride"||h.state==="chute")return false;
    const force=clamp(v/20,.2),stun=2+clamp((v-4)/14);Object.assign(h,{vx,vz,vy:2+force*5,ground:false,state:"tumble",stun,safe:stun+1.5});this.emit("hit",h,force);return true;
  }
  // Notes flutter out and lie there until somebody walks over them.
  spill(p:{x:number;y:number;z:number},cash:number,sin:number,cos:number){
    const n=clamp(Math.ceil(cash/20),1,8);let left=Math.round(cash);
    for(let i=0;i<n;i++){const value=Math.round(left/(n-i)),a=this.rng()*6.283,k=1.5+this.rng()*2.5;left-=value;if(this.drops.length>60)this.drops.shift();
      this.drops.push({x:p.x,y:p.y+1,z:p.z,vx:Math.sin(a)*k+sin*3,vy:4.5+this.rng()*3,vz:Math.cos(a)*k+cos*3,value,spin:this.rng()*6,born:this.time,until:this.time+24})}
  }
  // Traffic, chasers and racers all steer for a point ahead of them.
  motor(dt:number){
    const h=this.hero,cops=this.cars.filter(c=>c.goal&&(c.driver==="cop"||c.s!==undefined&&c.driver&&c.driver!=="npc"&&c.vx**2+c.vz**2>400));
    for(const c of this.cars){
      // A fire takes half the pull and is out in eight seconds. What is left only smokes.
      if(c.harm>2){c.burn=(c.burn??0)+dt;if(c.burn>8||c.wet){c.burn=0;c.harm=1.6}}else c.burn=0;
      if(c.board&&(c.board.t+=dt/c.board.last)>=1)c.board=undefined;
      // Whoever is at the wheel or beside it goes where the car goes.
      for(const id of [c.driver,c.mate,c.guest])if(id&&(id===c.guest||this.named.has(id))){const a=this.actor(id);if(a)Object.assign(a,{x:c.x,y:c.y+.4,z:c.z,yaw:c.yaw,vx:0,vy:0,vz:0,state:"drive"})}
      if(c.id===h.ride)continue;
      const d=Math.hypot(c.x-h.x,c.z-h.z);c.fuse=Math.max(0,c.fuse-dt);c.daze=Math.max(0,c.daze-dt);
      // Other people have theirs mended once it is out of sight.
      if(d>160&&c.dents&&!c.left&&!c.mine&&!c.keep){c.dents=undefined;c.harm=0}
      if(c.sunk){
        ride(c,this.world,still,dt);
        if(c.sunk>2.6&&(d>70||c.y<-specs[c.model].tall-.9||c.sunk>9&&(c.sunk>20||this.flow.hidden(c.x,c.z,70,8)))){const {driver,goal}=c;if(driver==="npc")this.respawn(c);else if(specs[c.model].kind==="car"||specs[c.model].kind==="bike"){this.tow(c,c);c.driver=driver;c.goal=goal}}
        if(!c.wing||!c.left)continue;
      }
      if(!c.driver){
        // Nobody flies it any more: the engine runs down, the nose goes over and it comes down there.
        if(!c.sunk&&(speed(c)>.05||!c.ground||c.vy||c.wing?.dead||c.down&&Math.abs(c.roll)<1.3)){const w=c.wing,up=!!w&&!w.dead&&!c.ground;ride(c,this.world,up?{...still,throttle:Math.max(0,w.throttle-dt*.8),pitch:c.pitch<.75?-.45:0,steer:.07}:still,dt);if(up&&w.dead)this.emit("blast",c,.6);if(c.crash>.03){c.harm+=c.crash;if(d<70)this.emit("crash",c,c.crash,c.model)}
          // One he jumped out of rolls on in gear. One that was parked has its brake on, and only slides.
          if(c.ground&&wheels(specs[c.model])&&!c.down){const v=speed(c),k=Math.max(0,1-(c.loose?1.3:6.5)*dt/(v||1));c.vx*=k;c.vz*=k;if(v<.4)c.loose=false}else if(c.ground&&specs[c.model].kind==="plane"){const k=Math.exp(-1.6*dt);c.vx*=k;c.vz*=k}}
        // Borrowed cars find their own way home once nobody is looking.
        if(c.left&&!c.mine&&this.time-c.left>45&&d>130){if(c.id[0]==="t"&&!c.keep&&c.home.x===0&&c.home.z===0){c.driver="npc";c.left=c.harm=c.daze=0;c.dents=undefined;this.respawn(c);continue}Object.assign(c,{...c.home,harm:0,dents:undefined,wing:undefined,down:undefined,vx:0,vy:0,vz:0,spin:0,pitch:0,roll:0,left:0,sunk:0,ground:true})}
        continue;
      }
      if(c.daze>0){ride(c,this.world,{...still,go:-+(c.daze>.31&&c.vx*Math.sin(c.yaw)+c.vz*Math.cos(c.yaw)>1)},dt);continue}
      let aim:Point,want:number;
      if(c.goal){aim=c.goal;want=c.goal.v??specs[c.model].top*.8}
      else if(c.track){
        if(d>240||this.time<.05){if(d>240&&!c.keep&&(this.tick+c.id.length*7)%20===0)this.respawn(c);if(d>240)continue}
        const t=c.track,v=speed(c);if((this.tick+c.id.length*3+c.id.charCodeAt(c.id.length-1))%(d<60?3:6)===0)c.s=nearestAlong(t,c).s;else c.s=clamp(c.s+c.dir*v*dt,0,t.length);
        const ahead=c.s+c.dir*((c.pass?4.5:7)+v*.55),wide=t.way.marks===4,own=t.way.width/(wide?8:4)*(wide&&!(c.id.length%2)?3:1),lane=c.pass?beyond(t,own):own;
        // Where the street ends he turns off, once the light lets him.
        if((ahead<3||ahead>t.length-3)&&(road.halt?.call(this,c,v,6)??Infinity)===Infinity){this.turn(c);continue}
        const p=along(t,ahead),yaw=p.yaw+(c.dir<0?Math.PI:0);aim={x:p.x-Math.cos(yaw)*lane,z:p.z+Math.sin(yaw)*lane};want=(t.way.id==="strip"||t.way.id==="loop"?15:t.way.kind==="track"?8:11)*temper(c);
        if(c.pass){const q=c.past!,s=specs[c.model],far=(q.x-c.x)*Math.sin(c.yaw)+(q.z-c.z)*Math.cos(c.yaw);want=Math.min(want,5.5);if(this.time>c.pass||far<-(s.spots[s.spots.length-1]+5))c.pass=undefined}
      }else continue;
      const v=speed(c),fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),{brake}=specs[c.model],foot=Math.min(6.5,brake*.8);let held=false,late=false;
      if(!c.goal){
        // Something very fast is coming through. Everyone pulls over.
        if(h.state==="ride"&&this.pace>24&&d<80&&Math.abs(h.y-c.y)<2){const hx=h.vx/this.pace,hz=h.vz/this.pace,f=(c.x-h.x)*hx+(c.z-h.z)*hz,l=(c.x-h.x)*hz-(c.z-h.z)*hx,dot=fx*hx+fz*hz;if(f>2&&f<this.pace*1.3&&Math.abs(l)<3.2&&Math.abs(dot)>.6){const k=Math.abs(l)<.9?dot<0?1:-1:Math.sign(l);aim={x:aim.x+hz*k*4.5,z:aim.z-hx*k*4.5}}}
        // Keep a gap to whatever is in front, lean on the horn, go round it when the other lane is free, and in the end turn round.
        const spots=specs[c.model].spots,half=spots[spots.length-1]+specs[c.model].r,
          // The speed from which an ordinary foot on the brake still stops it in so many metres, and how far ahead that makes a driver look.
          stop=(d:number,has=0)=>Math.sqrt(has*has+2*foot*Math.max(0,d)),look=9+v*.6+v*v/2/foot,
          block=(o:Vehicle)=>{
            if(c.pass&&o===c.past)return;
            // The nearest piece of it that is in his way. A bus across the road is as wide as it is long.
            const at=middle(o),dx=at.x-c.x,dz=at.z-c.z,s=specs[o.model],e=s.spots[s.spots.length-1],ox=Math.sin(o.yaw),oz=Math.cos(o.yaw),l=dx*fz-dz*fx,on=ox*fx+oz*fz,over=ox*fz-oz*fx;let a=-e,b=e;
            if(Math.abs(over)>.02){const p=(-1.9-l)/over,q=(1.9-l)/over;a=Math.max(a,Math.min(p,q));b=Math.min(b,Math.max(p,q))}else if(Math.abs(l)>=1.9)return;if(a>=b)return;
            const m=dx*fx+dz*fz,f=m+(on>0?a:b)*on;if(f<=0||f>look||on>.7&&m<half*.6)return;const most=stop(f-half-s.r-1.6,Math.max(0,o.vx*fx+o.vz*fz)*.9);if(most<want){want=most;front=o}};let front:Vehicle|Hero|Actor|undefined;
        // A siren or somebody racing behind them, or on the way to meet them: over to the kerb, and slowly.
        for(const o of cops){const dx=o.x-c.x,dz=o.z-c.z,f=dx*fx+dz*fz,l=dx*fz-dz*fx;if(Math.hypot(dx,dz)<44&&Math.abs(l)<9){want=Math.min(want,f>0&&f<16?1:6);aim={x:aim.x-fz*3.2,z:aim.z+fx*3.2};break}}
        const line=road.halt?.call(this,c,v,foot)??Infinity;c.red=line<24?1:0;if(line<Infinity)want=Math.min(want,line<.9?0:stop(line-.7));
        // What he would do on an empty road. Whatever holds him up beyond that tries his patience.
        const full=want;
        // A driver sees you coming at a crossing or in his lane, and stands on the brake before you meet.
        const own=this.riding;if(own&&!(c.pass&&own===c.past)&&d<60&&Math.abs(own.y-c.y)<2){
          const px=own.x-c.x,pz=own.z-c.z,f=px*fx+pz*fz,l=px*fz-pz*fx,qx=own.vx-c.vx,qz=own.vz-c.vz,shut=-(qx*fx+qz*fz),meet=-(px*qx+pz*qz)/Math.max(1,qx*qx+qz*qz);
          if(f>0&&(f<9+shut*1.3&&Math.abs(l)<3.2||meet>0&&meet<.7+v*.13&&Math.hypot(px+qx*meet,pz+qz*meet)<4.2)){const on=own.vx*fx+own.vz*fz<-2;want=on&&meet>.5?Math.min(want,5):0;front=own;if(on)aim={x:aim.x-fz*4.4,z:aim.z+fx*4.4}}
        }
        for(const o of this.cars)if(o!==c&&Math.abs(o.x-c.x)<34&&Math.abs(o.z-c.z)<34)block(o);
        // People in the road get a wide berth. Stand in front of a car and it stops for you, leans on the horn, and waits. It only goes round when there is a whole lane of room.
        let side=0,wide=3.4;const mind=(p:Hero|Actor,firm=false)=>{const dx=p.x-c.x,dz=p.z-c.z,f=dx*fx+dz*fz;let l=dx*fz-dz*fx;if(f<0||f>(firm?look+4:8+v*1.2))return;
          // On his way round somebody he creeps, and stops short of him all the same.
          if(c.pass&&p===c.past){const {r}=specs[c.model],u=clamp(f,0,half-r),e=f-u,n=Math.hypot(e,l);want=n<r+1.2&&e/n>.35?0:Math.min(want,3.4);if(Math.abs(l)<r+2){side=(aim.x-c.x)*fz-(aim.z-c.z)*fx>0?1:-1;wide=3.2}return}
          // Where he will be by the time it gets there counts as much as where he is.
          if(firm){const to=l+(p.vx*fz-p.vz*fx)*Math.min(1.2,f/Math.max(v,4));if(Math.abs(to)<Math.abs(l))l=to}
          // Somebody on the line between two lanes is passed slowly, with the horn and with more room.
          if(firm&&Math.abs(l)>=1.9&&Math.abs(l)<3.6&&c.track&&nearestAlong(c.track,p).d<c.track.way.width/2-.3){want=Math.min(want,Math.max(5,stop(f-half-2)));if(!side){side=l>0?-1:1;wide=1.5}if(f<16&&v>4&&this.time>this.horn&&d<30){this.horn=this.time+2.4+this.rng();this.emit("honk",c,.7,c.model)}return}
          if(Math.abs(l)>2.3)return;
          if(firm&&(Math.abs(l)<1.9||v<3&&f<7)){const most=stop(f-half-3.4);if(most<want){want=most;front=p}if(f<half+9.8)held=true;
            // Too close to stop: he stands on the brake, on the horn, and pulls to the side.
            if(v>5&&v*v/1.9/brake>f-half-.8){late=true;side=l>0?-1:1}return}want=Math.min(want,f<5&&Math.abs(l)<1.6?0:Math.max(4.5,f*.7));if(!side)side=l>0?-1:1};
        // On the open beach there is room all round him.
        if(h.state!=="ride"&&Math.abs(h.y-c.y)<1.6)mind(h,Math.hypot(h.vx,h.vz)<9&&(!sands.includes(c.track!)||Math.hypot(h.x-c.x,h.z-c.z)<half+3.4));
        // Whoever stands there hears the horn, again and again.
        if(held||late){if((v<4||late)&&this.time>this.horn&&d<30){this.horn=this.time+1.6+this.rng()*2.2;this.emit("honk",c,1,c.model)}}
        // Round the people on the road, but never past one who is lying there.
        if(d<75)for(const a of this.flow.folk)if(Math.abs(a.y-c.y)<1.5&&Math.abs(a.x-c.x)<26&&Math.abs(a.z-c.z)<26)mind(a,a.state==="down");
        if(side){const k=late?7:wide;aim={x:aim.x+fz*side*k,z:aim.z-fx*side*k}}
        const roomy=()=>!this.cars.some(o=>o!==c&&Math.hypot(o.x-c.x+fx*(half+5),o.z-c.z+fz*(half+5))<specs[o.model].spots.at(-1)!+specs[c.model].r+1.4);
        if(c.pass&&want<.5&&v<.5&&!c.fuse&&roomy())c.fuse=1;
        // Whoever stands in the queue for a light knows what he waits for. A ring of cars that wait for each other does not.
        if(front&&want<1&&!c.red){const n=(front as Vehicle).red;c.red=n&&n<9?n+1:0}
        if(want<1&&full>1&&!c.pass&&!c.red){c.honk+=dt;c.wait=(c.wait??0)+dt;
          // The first in the queue goes round, once he has looked. The others wait for the ones before them.
          if(front&&c.wait>1.9+temper(c)&&(this.tick+c.id.length*5)%12===0&&!((front as Vehicle).wait!>0&&c.wait<9)&&(front as Actor).state!=="down"&&(front as Hero).state!=="tumble"&&road.free?.call(this,c,front)){
            c.pass=this.time+9;c.past=front;c.wait=c.honk=0;if(roomy())c.fuse=1;if(d<40)this.emit("honk",c,.6,c.model);
          }else if(!held&&c.wait>2.6&&this.time>this.horn&&d<45&&front&&specs[(front as Vehicle).model]&&(!(front as Vehicle).driver||(front as Vehicle).id===h.ride)){
            // Something was left standing in the road, or he sits in it and waits.
            this.horn=this.time+1.8+temper(c)*.8;this.emit("honk",c,.8,c.model);
          }else if(!held&&c.wait>11||held&&c.wait>40){c.wait=0;c.honk=-1;c.fuse=1;c.dir*=-1;if(d<40){this.emit("honk",c,1,c.model);const a=this.actors.find(p=>p.state==="stroll"&&!p.fixed&&Math.hypot(p.x-c.x,p.z-c.z)<9);if(a)this.crowd.react(a,"honk",false)}else if(d>90&&this.flow.hidden(c.x,c.z,150))this.respawn(c)}}else{c.honk=Math.max(0,c.honk-dt);if(v>1.5)c.wait=0}
      }
      else if(v>(c.driver==="cop"?.5:5))for(const o of this.cars){
        // Anyone in a hurry goes round whatever is in the way.
        if(o===c||o.id===h.ride&&!c.keep||Math.abs(o.x-c.x)>60||Math.abs(o.z-c.z)>60)continue;const dx=o.x-c.x,dz=o.z-c.z,f=dx*fx+dz*fz,l=dx*fz-dz*fx;
        if(f<3||f>7+v*.8||Math.abs(l)>2.6||o.vx*fx+o.vz*fz>v-2)continue;const s=l>0?-1:1,k=Math.min(1,14/f)*4.2;aim={x:aim.x+fz*s*k,z:aim.z-fx*s*k};break;
      }
      const off=wrap(Math.atan2(aim.x-c.x,aim.z-c.z)-c.yaw),corner=clamp(1.25-Math.abs(off)*1.1,.22,1);
      const back=c.fuse>0&&(!held||!!c.pass),over=v-want*corner,
        go=(c.vx*fx+c.vz*fz<-.3?!held:over<0&&!(held&&want<.6))?1:c.goal?over>2?-1:0:late?-.5:over>.4||held&&want<1.5&&v>.6?-clamp(over*4/brake,.2):0;
      // Stopped for him is stopped: the brake holds it there.
      if(held&&want<.6&&v<.8)c.vx=c.vz=0;
      ride(c,this.world,{go:back?v>3.5?.3:-1:go,steer:clamp(off*2.4,-1,1)*(back?c.pass?0:-1:1),boost:!!c.goal,hop:false},dt);c.harm+=c.crash;if(c.crash>.03&&d<70)this.emit("crash",c,c.crash,c.model);
      if(!back&&go>0&&v<1&&want>4&&!c.red){c.honk+=dt*2;if(c.honk>2){c.fuse=.8;c.honk=0}}
    }
  }
  pursue(c:Vehicle,i:number,v:number){return road.pursue?.call(this,c,i,v)??99}
  respawn(c:Vehicle){
    const roads=this.plan.tracks.filter(t=>t.way.traffic),h=this.hero;
    for(let k=0;k<6;k++){
      const t=roads[Math.floor(this.rng()*roads.length)],s=20+this.rng()*(t.length-40),p=along(t,s),d=Math.hypot(p.x-h.x,p.z-h.z);
      if(d>95&&d<230&&this.flow.unseen(p.x,p.z,p.yaw)&&!this.cars.some(o=>o!==c&&Math.hypot(o.x-p.x,o.z-p.z)<14)){this.place(c,t,s,this.rng()<.5?1:-1);return}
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
    const h=this.hero;let off:[number,number,number]|undefined;
    for(let i=0;i<this.cars.length;i++){
      const a=this.cars[i];if(Math.abs(a.x-h.x)>130||Math.abs(a.z-h.z)>130)continue;
      const sa=specs[a.model],va=speed(a);
      for(let j=i+1;j<this.cars.length;j++){
        const b=this.cars[j];if(Math.abs(a.x-b.x)>11||Math.abs(a.z-b.z)>11||Math.abs(a.y-b.y)>1.8)continue;
        if(!va&&!speed(b))continue;
        const sb=specs[b.model],pa=middle(a),pb=middle(b);let deep=0,all=0,nx=0,nz=0,ka=0,kb=0;
        for(const p of sa.spots)for(const q of sb.spots){const dx=pa.x+Math.sin(a.yaw)*p-pb.x-Math.sin(b.yaw)*q,dz=pa.z+Math.cos(a.yaw)*p-pb.z-Math.cos(b.yaw)*q,d=Math.hypot(dx,dz)||.01,o=sa.r+sb.r-d;if(o<=0)continue;deep=Math.max(deep,o);all+=o;nx+=dx/d*o;nz+=dz/d*o;ka+=p*o;kb+=q*o}
        // A wing passes over a car and not over a van, a bus or another wing.
        for(const [o,s,po,e,t,pe,k] of [[a,sa,pa,b,sb,pb,1],[b,sb,pb,a,sa,pa,-1]] as const)if(s.kind==="plane"&&t.tall>1.8)for(const w of [-4.2,-2.6,2.6,4.2])for(const q of t.spots){const dx=po.x+Math.cos(o.yaw)*w-pe.x-Math.sin(e.yaw)*q,dz=po.z-Math.sin(o.yaw)*w-pe.z-Math.cos(e.yaw)*q,d=Math.hypot(dx,dz)||.01,m=.5+t.r-d;if(m<=0)continue;deep=Math.max(deep,m);all+=m;nx+=dx/d*m*k;nz+=dz/d*m*k}
        if(!deep)continue;
        // A nose that lies in the dip between two parts of a long side is pushed straight out, not from one part to the other and back.
        const flat=Math.hypot(nx,nz)||1;nx/=flat;nz/=flat;ka/=all;kb/=all;
        // Deep inside each other they part along the line between them, the same way every step.
        if(deep>.7){const x=a.x-b.x,z=a.z-b.z,d=Math.hypot(x,z);if(d>.05){nx=x/d;nz=z/d}}
        // Traffic bounces off anyone a mission needs on the road, and off whatever it has left at the curb. Nobody shoves the player: whoever drives into him takes the bump himself.
        const own=a.id===h.ride?a:b.id===h.ride?b:undefined,lead=(c:Vehicle,o:Vehicle)=>(this.named.has(c.driver)||c.keep&&!c.driver)&&o.driver==="npc"?14:1,wet=sa.kind==="boat"&&sb.kind==="boat"?.45:0,wa=sa.mass*lead(a,b),wb=sb.mass*lead(b,a),ma=Math.max(wa,wb*wet),mb=Math.max(wb,wa*wet);all=ma+mb;
        if(own){const o=own===a?b:a,k=own===a?1:-1,at=(o.vx*nx+o.vz*nz)*k;if(at>0){o.vx-=nx*at*k*1.2;o.vz-=nz*at*k*1.2}}
        const into=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;
        // Whoever has room gives way. A wall behind you means the other one moves. The last two centimetres stay, so that a press is one long touch and not a new one every other step.
        deep=clamp(deep-.02,0,.5);
        const other=own===a?b:a,way=own===a?-1:1,pinned=!!own&&other.touch>0&&(other.nx*nx+other.nz*nz)*way<-.4;
        // What already stands against a wall is part of the wall.
        if(own){const o=other,k=way;if(pinned||!shove(o,this.world,nx*deep*k,nz*deep*k))shove(own,this.world,-nx*deep*k,-nz*deep*k)}
        else{const free=shove(a,this.world,nx*deep*mb/all,nz*deep*mb/all),k=free?ma/all:1;if(!shove(b,this.world,-nx*deep*k,-nz*deep*k)&&free)shove(a,this.world,nx*deep*ma/all,nz*deep*ma/all)}
        // Lean on something and it slides out of your way.
        if(own&&!pinned&&speed(own)<16&&!own.wet){const o=own===a?b:a,px=Math.cos(own.yaw),pz=-Math.sin(own.yaw),s=(o.x-own.x)*px+(o.z-own.z)*pz<0?-1:1;if((o.vx*px+o.vz*pz)*s<8){const k=.9/Math.max(1,specs[o.model].mass*.5);o.vx+=px*s*k;o.vz+=pz*s*k;if(o.driver==="npc")o.daze=Math.max(o.daze,.3)}}
        if(into<0){
          // A press rests there. Only a real knock springs back.
          const p=-into*(into<-3?1.15:1)/all,hard=clamp((-into-3)/38);if(own&&into<-9.7&&specs[own.model].kind==="bike")off=[own.vx,own.vz,hard];
          a.vx+=nx*p*mb;a.vz+=nz*p*mb;b.vx-=nx*p*ma;b.vz-=nz*p*ma;
          if(a!==own)a.spin+=(Math.cos(a.yaw)*nx-Math.sin(a.yaw)*nz)*Math.sign(ka)*hard*4.8*mb/all;if(b!==own)b.spin-=(Math.cos(b.yaw)*nx-Math.sin(b.yaw)*nz)*Math.sign(kb)*hard*4.8*ma/all;
          // Only something as heavy as itself takes a car off its wheels.
          for(const o of [a,b]){const by=(o===a?mb:ma)/all;if(hard>.25&&o.id!==h.ride&&by>.12){o.daze=.5+hard;if(by>.42){o.vy+=hard*8*(by-.3);o.ground=false}}}
          // Both of them carry it away, the lighter one the more. Two in a queue that touch have nothing to show for it.
          if(hard>.03){const k=1.3*-into;for(const [o,m,way,at] of [[a,mb,-1,ka],[b,ma,1,kb]] as const){const share=k*Math.min(1,1.25*m/all);o.harm+=hard*Math.min(1,1.4*m/all);if(own||hard>.22)dent(o,nx*way,nz*way,share,at)}}
          if(hard>.03)this.emit("crash",{x:(a.x+b.x)/2,y:a.y+.6,z:(a.z+b.z)/2},hard,a.model);
        }
      }
      if(a.id===h.ride||a.driver){for(const p of this.flow.folk)if(p.state==="down"&&!p.fixed)this.clear(a,p);if(h.state==="tumble"&&h.ground)this.clear(a,h)}
      if(va<.1)continue;
      for(const p of this.near(a.x,a.z,4)){
        const f=props[p.kind],heavy=heft(p);if(this.gone.has(p)||va<3&&heavy<6||a.y>p.y+f[1]||a.y+sa.tall<p.y)continue;
        for(const k of sa.spots){
          const dx=a.x+Math.sin(a.yaw)*k-p.x,dz=a.z+Math.cos(a.yaw)*k-p.z,d=Math.hypot(dx,dz)||.01,need=sa.r+f[0]*(heavy<7?.8:1);if(d>need)continue;
          if(va>heavy*Math.sqrt(1/Math.max(.35,sa.mass))){this.smash(p,a.vx,a.vz);const loss=clamp(heavy*.012/sa.mass,0,.3);a.vx*=1-loss;a.vz*=1-loss}
          else{const x=a.x,z=a.z,{vx,vz}=a;a.crash=0;bounce(a,dx/d,dz/d,Math.min(need-d,.5));if(wedged(a,this.world)>.04){a.x=x;a.z=z}a.y=Math.max(a.y,this.world.floor(a.x,a.z,a.y,.75));if(a.crash>.05){a.harm+=a.crash;this.emit("crash",a,a.crash,a.model);if(a.id===h.ride&&sa.kind==="bike"&&a.crash>.165)off=[vx,vz,a.crash]}}
          break;
        }
      }
      if(a.id===h.ride||(a.driver||va>3)&&Math.abs(a.x-h.x)<76&&Math.abs(a.z-h.z)<76)for(const p of this.flow.folk){
        if(p.state==="down"||p.fixed||Math.abs(p.x-a.x)>6||Math.abs(p.z-a.z)>6||Math.abs(p.y-a.y)>1.6||this.gap(a,p)>.3)continue;
        this.crowd.bowl(p,a.vx,a.vz,a.id===h.ride);
      }
      if(a.driver&&a.id!==h.ride&&h.state!=="ride"&&va>3.5&&Math.abs(h.y-a.y)<1.4&&this.gap(a,h)<.36&&this.ahead(a,h)>.45){if(this.knock(a.vx*.8,a.vz*.8,va))this.shaken(a,va)}
    }
    if(off&&this.riding)road.fling?.call(this,...off);
  }
  // Nothing comes to rest on somebody who lies there, or creeps over him: it stops, and he is nudged out from under it.
  clear(c:Vehicle,p:Hero|Actor){
    const s=specs[c.model];if(Math.abs(p.x-c.x)>7||Math.abs(p.z-c.z)>7||Math.abs(p.y-c.y)>1.4)return;
    const fx=Math.sin(c.yaw),fz=Math.cos(c.yaw),half=s.spots[s.spots.length-1],u=clamp((p.x-c.x)*fx+(p.z-c.z)*fz,-half,half);let dx=p.x-c.x-fx*u,dz=p.z-c.z-fz*u,d=Math.hypot(dx,dz);const need=s.r+.8;if(d>=need)return;
    if(d<.05){dx=fz;dz=-fx;d=1}dx/=d;dz/=d;const into=c.vx*dx+c.vz*dz,by=Math.min(need-d,.16);if(into>0&&c.id!==this.hero.ride){c.vx-=dx*into;c.vz-=dz*into}
    if(this.world.hit(p.x+dx*by,p.z+dz*by,.36,p.y,.8,.5))shove(c,this.world,-dx*by,-dz*by);else{p.x+=dx*by;p.z+=dz*by}
  }
  // Whoever ran into him feels it too. A rider wobbles, or comes off. A driver stays on the horn and shouts.
  shaken(c:Vehicle,v:number){
    const side=this.rng()<.5?-1:1;
    if(specs[c.model].kind==="bike"){
      const p=v>7&&c.driver==="npc"&&this.spare();if(!p){c.spin+=side*2.4;c.daze=.8;return}
      Object.assign(p,{x:c.x+Math.cos(c.yaw)*side*.9,z:c.z-Math.sin(c.yaw)*side*.9,y:c.y+.5,yaw:c.yaw,vx:c.vx*.6,vz:c.vz*.6,vy:2.4,home:{x:c.x,z:c.z},goal:undefined});this.fell(p,3);
      Object.assign(c,{driver:"",track:undefined,left:this.time,down:side,vx:c.vx*.55,vz:c.vz*.55});c.spin+=side*2;this.emit("crash",c,.3,c.model);return;
    }
    c.vx*=.85;c.vz*=.85;this.horn=this.time+1.4;this.emit("honk",c,1,c.model,shouts[Math.floor(this.rng()*shouts.length)]);
  }
  smash(p:Prop,vx:number,vz:number){
    if(p.kind==="mast"||p.kind==="rock"||this.gone.has(p))return;
    this.gone.add(p);const v=Math.hypot(vx,vz);if(p.kind==="lounger")this.crowd.topple(p,vx,vz);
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
    if(!this.city)this.plan.parcels.forEach((p,i)=>{if(this.parcels.has(i)||Math.abs(p.x-h.x)>3.2||Math.abs(p.z-h.z)>3.2||Math.abs(p.y-h.y)>3.4)return;this.parcels.add(i);this.cash+=25;this.emit("parcel",{x:p.x,y:p.y+1,z:p.z},1)});
  }
}
// The lane next to this one, to the left of it when there is one that way.
export const beyond=(t:Track,own:number)=>t.way.marks===4?t.way.width/8*(own>t.way.width/5?1:3):-own;
// Nobody drives like his neighbour. A bus takes its time, a motorbike does not, and every driver has a foot of his own.
const temper=(c:Vehicle)=>clamp(.55+specs[c.model].top*.0095,.7,1.14)*(.88+.24*(hash(7,c.id)%97)/97);
const press=(h:{x:number;z:number;vx:number;vz:number},nx:number,nz:number,by:number)=>{h.x+=nx*by;h.z+=nz*by;const into=h.vx*nx+h.vz*nz;if(into<0){h.vx-=nx*into;h.vz-=nz*into}};
const still:Drive={go:0,steer:0,boost:false,hop:false,throttle:0};
