import * as T from "three";
import { tempers } from "../../../city/cast";
import type { Actor,Game,Hero,Vehicle } from "../../../city/game";
import { badges,garage,mounts,type Mount } from "../../../city/garage";
import type { ModelData } from "../../../city/model";
import { specs } from "../../../city/ride";
import { clamp,mix,smooth,wrap } from "../../../city/spatial";
import { deals,looks,type Town } from "../../../city/town";
import { manes,outfits,skins,tailor } from "../../../city/wardrobe";
import type { Caster } from "./daylight";
import { acts,boxing,carry,cheer,cower,film,flail,gaits,greet,hang,leap,phase,Pose,punch,reach,slots,speech,sprawl,squash,stand,strides,swim,talk,tuck,walk,width,type Bone } from "./poses";
import { Puppet,type Light,type PaintKit } from "./rig";
import { Troupe } from "./troupe";

const kits:Record<string,string[]>={
  zip:[looks[0],"#ff5a3c","#c98357","#392632","#2b3b63"],moxie:["#ffb52e","#f0483e","#8a5230","#ff6f9f","#3a6fd0"],skeet:["#3b2f4f","#8ccf5a","#d9966a","#8ccf5a","#24304a"],
  duke:["#fff7e8","#ffc22e","#f1bf94","#e8b04a","#fff7e8"],nana:["#ff7fa5","#ffb52e","#b8733f","#f4efe2","#2f6f9e"],ferro:["#24457a","#24304a","#d9966a","#f4efe2","#f4efe2"],goon:["#24304a","#ffc22e"],cop:["#5f93d8","#24304a"],
};
const cloth=["#ff7fa5","#2fa6a0","#ffb52e","#f0483e","#3a6fd0","#f4efe2","#9a6be0","#8ccf5a"],denim=["#3a6fd0","#f4efe2","#ff8a3c","#2b3b63","#f0483e","#2fa6a0"],named=new Set(["moxie","skeet","duke","nana","ferro"]),dark=new Set(["goon","suit","mime","cop"]),grey=new Set(["retiree","preacher","detector"]);
const build:Record<string,number>={duke:1.13,skeet:1.05,ferro:1.07,nana:.92,moxie:1};
const hash=(s:string)=>{let h=7;for(let i=0;i<s.length;i++)h=h*31+s.charCodeAt(i)|0;h=Math.imul(h^h>>>15,0x2c1b3c6d);h=Math.imul(h^h>>>12,0x297a2d39);return (h^h>>>15)>>>1};
export const flame=["#ffb52e","#ff7a3c","#ffe08a"];
type Body={p:Puppet;bones:Bone[];seed:number;size:number;key:string;off:Float32Array;out:Float32Array;fade:number;ease:number;phase:number;fresh:number;travel:number;tilt:number;lift:number;gaze:number;rest:number;thud:number;sway:number;kick:number;was:number;phone:boolean;veil:number};
const pose=new Pose(),m=new T.Matrix4(),n=new T.Matrix4(),k=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),v=new T.Vector3(),pole=new T.Vector3(),s=new T.Vector3(1,1,1),ahead=new T.Vector3();
// Turn a body about its middle, so a fall tumbles rather than swings from the feet.
const place=(out:T.Matrix4,x:number,y:number,z:number,yaw:number,pitch=0,roll=0,pivot=0,lift=pivot,grow=1)=>
  out.compose(v.set(x,y+lift*grow,z),q.setFromEuler(e.set(pitch,yaw,roll,"YXZ")),s.set(grow,grow,grow)).multiply(k.makeTranslation(0,-pivot,0));

export class Players {
  group=new T.Group();casters:Caster[]=[];crews=new Map<string,Troupe>();roster=new Map<string,number>();wanted=new Set<string>();data=new Map<string,ModelData>();bodies=new Map<string,Body>();
  light:Light;fine:boolean;small:boolean;models:Map<string,ModelData>;squash=1;lean=0;bank=0;was={v:0,yaw:0};lens=new T.Vector3();hero:{x:number;y:number;z:number;ride?:string}={x:0,y:0,z:0};jacket=0;
  // Where the cash counter and the speed plate are fixed, ready to hand to a mesh.
  tag=new T.Matrix4();worn=false;badge=new T.Matrix4();plated="";screened=0;free=false;
  constructor(scene:T.Scene,light:Light,models:Map<string,ModelData>,game:Game,small:boolean,fine:boolean){
    this.light=light;this.models=models;this.fine=fine;this.small=small;scene.add(this.group);
    const count=new Map<string,number>(),add=(id:string,by=1)=>count.set(id,(count.get(id)??0)+by);
    for(const a of game.actors)add(outfits[a.id]?a.id:a.kind);
    for(const id of ["zip",...named])count.set(id,1);add("goon",5);add("cop",3);for(const id of ["skater","retiree","surfer","suit","gym","dancer","foodie","yogi","influencer","lifeguard","tourist"])add(id,2);
    for(const id of Object.keys(outfits))if(tempers[id])add(id,small?2:3);
    for(const [id,c] of count)this.roster.set(id,c);
    count.clear();for(const c of game.cars)add(c.model);add("plane");add("sedan",4);add("coupe",3);add("comet",1);add("buggy",2);add("moto",1);for(const [id] of deals)add(id);
    for(const id of ["hatch","sedan","taxi","coupe","pickup","wagon","van","convertible","bus","moto"])add(id,3);
    for(const [id,c] of count)this.roster.set(id,c);
  }
  model(name:string){
    let d=this.data.get(name);if(d)return d;
    d=outfits[name]?tailor(name):garage[name]?garage[name]():this.models.get(name);
    if(!d)throw new Error("Missing model "+name);this.data.set(name,d);return d;
  }
  // An outfit or a car is made when somebody first comes into range in it, or in a spare moment before that.
  crew(name:string){
    let c=this.crews.get(name);const r=this.roster.get(name);if(c||!r)return c;
    c=new Troupe(this.model(name),this.light,r,this.fine);this.crews.set(name,c);this.group.add(c.mesh);this.casters.push(c.mesh);return c;
  }
  // The story brings its own people and cars. Room is made for them before they are on.
  reserve(count:Record<string,number>){
    for(const [id,n] of Object.entries(count)){
      const c=this.crews.get(id);if((this.roster.get(id)??0)>=n)continue;this.roster.set(id,n);
      if(c){c.dispose();this.group.remove(c.mesh);this.casters=this.casters.filter(o=>o!==c.mesh);this.crews.delete(id)}this.wanted.add(id);
    }
  }
  // Somebody far off waits a frame or two for an outfit nobody has worn yet, so the first picture is not kept waiting.
  waits(name:string,d:number){if(d<24||this.crews.has(name)||!this.roster.has(name))return false;this.wanted.add(name);return true}
  body(id:string,name:string,kit:PaintKit):Body{
    let b=this.bodies.get(id);const data=this.model(name);if(b&&b.p.data===data)return b;
    const p=new Puppet(data),h=hash(id);
    b={p,bones:slots.map(i=>p.byName.get(i)!),seed:h%997/9,size:1,key:"",off:new Float32Array(width),out:new Float32Array(width),fade:0,ease:.2,phase:h%100/100,fresh:0,travel:0,tilt:0,lift:.9,gaze:0,rest:0,thud:0,sway:0,kick:0,was:0,phone:false,veil:0};
    if(b.bones[0])b.size=-(b.bones[4].at.y+b.bones[5].at.y)/.71;
    p.set(kit);this.bodies.set(id,b);return b;
  }
  kit(id:string,kind:string):PaintKit{
    const own=kits[id],h=hash(id),look=tempers[kind]?.look??cloth,job=kits[kind];
    const l=own??[job?.[0]??(h%3?cloth[(h>>3)%8]:look[0]),job?.[1]??(h%2?look[1]:cloth[(h>>6)%8]),skins[(h>>5)%6],manes[grey.has(kind)?5:(h>>9)%(dark.has(kind)?4:8)],dark.has(kind)?"#24304a":denim[(h>>12)%6]];
    return {body:l[0],scarf:l[1],skin:l[2],hair:l[3],coat:l[4]};
  }
  // Anyone between the lens and the courier fades out of the shot.
  veil(b:Body,x:number,y:number,z:number,dt:number){
    const a=this.lens,h=this.hero,dx=h.x-a.x,dz=h.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)),high=a.y+(h.y+1-a.y)*t-y,off=Math.hypot(x-a.x-dx*t,z-a.z-dz*t);
    // His own passengers stay in the picture.
    if(h.ride&&!b.veil&&Math.hypot(x-h.x,z-h.z)<1.9)return 0;
    const lens=a.y-y,near=Math.hypot(x-a.x,z-a.z,lens>1.8?lens-1.8:Math.min(0,lens))<2.4,blocks=off<.7&&high>-.4&&high<2.2&&t*Math.hypot(dx,dz)<Math.hypot(dx,dz)-1.1;
    b.veil=clamp(b.veil+((near||blocks)&&!this.free?dt:-dt)/.2);return b.veil;
  }
  // So does any car that parks itself in front of yours.
  screen(b:Body,x:number,y:number,z:number,dt:number){
    const a=this.lens,h=this.hero,dx=h.x-a.x,dz=h.z-a.z,far=Math.hypot(dx,dz)||1,on=((x-a.x)*dx+(z-a.z)*dz)/far,off=Math.abs((x-a.x)*dz-(z-a.z)*dx)/far;
    b.veil=clamp(b.veil+(off<1.9&&on>-2.5&&on<far-2&&Math.abs(y-h.y)<2.6&&!this.free?dt:-dt)/.2);return b.veil;
  }
  // Everyone in range is posed, placed and handed to one draw per outfit.
  update(town:Town,eye:T.PerspectiveCamera,dt:number,time:number,calm:boolean,seen=true){
    const {game}=town,h=game.hero,at=this.lens.copy(eye.position),look=eye.getWorldDirection(ahead),far=this.small?62:105,wheels=this.small?150:260;this.hero=h;
    const shown=(x:number,y:number,z:number,d:number,r:number)=>{const dx=x-at.x,dy=y-at.y,dz=z-at.z;return d<20||dx*look.x+dy*look.y+dz*look.z>-r};
    const seats=new Set<string>();for(const c of game.cars)if(c.driver)seats.add(c.driver);
    this.plated="";if(this.jacket!==town.look){this.jacket=town.look;kits.zip[0]=looks[town.look];this.bodies.get("zip")?.p.set(this.kit("zip","zip"))}
    for(const c of game.cars){
      const d=Math.hypot(c.x-at.x,c.y-at.y,c.z-at.z);if(d>wheels||!shown(c.x,c.y,c.z,d,8)||this.waits(c.model,d))continue;
      this.machine(c,game,dt,time,calm,d);
    }
    for(let i=0;i<game.actors.length;i++){
      const a=game.actors[i];if(seats.has(a.id))continue;
      const d=Math.hypot(a.x-at.x,a.z-at.z);if(d>far&&!a.fixed||d>170||!shown(a.x,a.y,a.z,d,3))continue;
      const name=outfits[a.id]?a.id:a.kind;if(this.waits(name,d))continue;const b=this.body(a.id,name,this.kit(a.id,a.kind));
      b.fresh+=dt;if(d<34||(game.tick+i)%3===0||!b.key){this.act(a,b,game,b.fresh,time,calm);b.fresh=0}
      const tall=a.size??build[a.id]??(a.kind==="kid"?.74:.95+(hash(a.id)%9)*.012);
      place(m,a.x,a.y-(a.y<-.9?.05:0),a.z,a.yaw,b.tilt,0,.9,b.lift,tall);
      this.crew(name)?.add(b.p,m,d<48,d<14||b.veil?this.veil(b,a.x,a.y,a.z,dt):0);
    }
    if(h.state!=="ride")this.zip(town,dt,time,calm,seen);
    for(const c of this.crews.values())c.end();
  }
  // Wheels, springs and hulls, then whoever is sitting on them.
  machine(c:Vehicle,game:Game,dt:number,time:number,calm:boolean,d:number){
    const own=c.id===game.hero.ride,spec=specs[c.model],b=this.body(c.id,c.model,{body:c.color,scarf:"#ff4a48"}),p=b.p,f=c.vx*Math.sin(c.yaw)+c.vz*Math.cos(c.yaw),wet=spec.kind==="boat",bike=spec.kind==="bike",car=spec.kind==="car",live=!calm&&spec.kind!=="plane"&&d<70,u=p.sus;
    if(p.lastKit[0]!==c.color)p.set({body:c.color,scarf:p.lastKit[1]});
    // Past a certain speed spokes only blur, so the eye is given a slower wheel.
    b.travel+=clamp(f,-13,13)*dt;
    if(live)p.settle(c,dt,bike?1.1:wet?1.7:clamp(spec.mass,.6,2.4),c.ground);
    const heave=live?u.heave*(wet?1.6:1):0,dive=live?u.dive*(bike?.8:wet?.9:1.5):0,lean=live&&!bike?u.lean*(wet?-1.4:1.5):0,sway=car?.085*Math.tanh((c.roll+lean)/.085):c.roll+lean;
    const steer=clamp(c.spin*(bike?.11:.24),-.5,.5);
    if(d<70)this.roll(b,mounts[c.model],steer,heave,dive,car?sway:lean,c.driver?time:0);
    const idle=wet?clamp(1-Math.abs(f)/12):0,bob=wet&&!calm?Math.sin(time*1.3+c.home.x)*.09*(.35+idle*.65):0,chop=wet&&!calm&&c.ground?clamp(Math.abs(f)/30)*Math.sin(time*9.5+c.home.z)*.022:0;
    place(m,c.x,c.y+bob+heave+(c.wheel?Math.max(0,Math.sin(-c.pitch))*.6:0),c.z,c.yaw,c.pitch-dive+chop,sway+(calm?0:idle*Math.sin(time*1.1+c.home.z)*.035),spec.kind==="plane"?1.5:0);
    this.screened=own||d>16&&!b.veil?0:this.screen(b,c.x,c.y,c.z,dt);this.crew(c.model)?.add(p,m,d<60,this.screened);
    if(own){const [y,z,wide,tilt]=badges[c.model];this.plated=c.model;this.badge.multiplyMatrices(m,n.compose(v.set(0,y,z),q.setFromEuler(e.set(tilt,Math.PI,0,"XYZ")),s.setScalar(wide)))}
    if(c.driver&&(own||d<90)&&mounts[c.model])this.rider(c,m,own,f,p,game,dt,time,calm,d);
  }
  // The body heaves and rolls while every wheel stays on the road.
  roll(b:Body,mount:Mount|undefined,steer:number,heave:number,dive:number,lean:number,time:number){
    const {joints,data}=b.p;
    for(let i=1;i<joints.length;i++){
      const j=joints[i],{offset:[x,y,z],parent}=data.joints[i],[,up,on]=parent?data.joints[parent].offset:[0,0,0];
      if(j.name.startsWith("Wheel")){j.q.setFromEuler(e.set(b.travel/(y+up),j.name.includes("Front")&&!parent?steer:0,0,"YXZ"));j.at.y=y-heave-(z+on)*dive-x*lean}
      else if((j.name==="Fork"||j.name==="Helm")&&mount)j.q.setFromAxisAngle(pole.set(0,Math.cos(mount.rake),-Math.sin(mount.rake)),steer*mount.turns);
      else if(j.name==="Crank")j.q.setFromEuler(e.set(b.travel*1.5,0,0,"XYZ"));
      else if(j.name==="Propeller")j.q.setFromEuler(e.set(0,0,time*31,"XYZ"));
    }
    b.p.update();
  }
  // Hips on the seat, hands on the bars, feet on the pegs, and a spine that feels the road.
  rider(c:Vehicle,at:T.Matrix4,own:boolean,f:number,ride:Puppet,game:Game,dt:number,time:number,calm:boolean,d:number){
    const mount=mounts[c.model],h=game.hero,bike=specs[c.model].kind==="bike"||c.model==="jetski",pedal=c.model==="bmx",who=c.driver,kind=own?"zip":outfits[who]?who:["surfer","dancer","tourist","suit","skater","foodie"][hash(c.id)%6];
    if(!own&&this.waits(kind,d))return;const b=this.body(own?"zip":"rider:"+c.id+kind,kind,this.kit(own?"zip":named.has(kind)?kind:c.id,kind)),p=pose,B=b.bones,t=time+b.seed,ox=mount.seat[0],oy=mount.seat[1]-this.hip(b),oz=mount.seat[2];
    n.multiplyMatrices(at,k.makeTranslation(ox,oy,oz));
    if(d<45||own||!b.key){
      const gain=calm?0:clamp((f-b.was)/Math.max(dt,.004),-40,40);b.was=f;b.kick+=((-gain*.0075-b.sway)*120-b.kick*11)*dt;b.sway=calm?0:clamp(b.sway+b.kick*dt,-.3,.35);
      const fast=clamp(f/specs[c.model].top),lean=mount.lean+(bike?fast*.34:0),air=!c.ground&&c.air>.35&&!calm,free=air&&c.air>.55&&own&&bike,slide=clamp(c.spin*fast*.5,-1,1);
      this.fit(b);p.start();
      if(mount.stand){stand(p,t,{calm:true});p.shift(0,-.07-Math.abs(b.sway)*.2,-.02);p.plant(.1,.1);p.set(0,.08-b.sway*.5);p.set(1,.1+fast*.1-b.sway*.8,0,slide*.12);p.set(2,-.1)}
      else{
        p.shift(bike?slide*.13:0,bike?(air?.13:0)+(pedal&&f>7&&own?.05:0):0,bike?-.06*fast-(air?.08:0):0);
        p.set(0,lean*.5-b.sway*.25,0,bike?-slide*.1:0);p.set(1,lean*.55-b.sway+(bike&&!calm?.02*Math.sin(t*2):0),-slide*.12,-slide*.14);p.set(2,-lean*(bike?.95:.7)+b.sway*.5,clamp(slide*.5,-.5,.5),slide*.12);
      }
      // A rival keeps checking who is behind him.
      const rival=who==="skeet",mark=rival?wrap(Math.atan2(h.x-c.x,h.z-c.z)-c.yaw):0;
      if(rival&&Math.hypot(h.x-c.x,h.z-c.z)<60&&Math.sin(t*1.3)>-.2){const y=Math.abs(mark)<1.2?mark:Math.sign(mark)*2.3;p.add(1,0,y*.32);p.add(2,-.1,y*.5)}
      this.finish(b,bike?"ride":"drive",dt,.22,calm);
      const [gx,gy,gz]=mount.hands,[fx,fy,fz]=mount.feet,column=ride.byName.get("Fork")??ride.byName.get("Helm")!,{at:pivot,transform:turned}=column,wide=bike?0:ox;
      for(const i of [-1,1]){
        const arm=i<0?6:12,leg=i<0?3:9,raise=free&&i<0;
        if(raise){v.set(i*.55,2.25+.08*Math.sin(t*11),-.05+.15*Math.sin(t*9));pole.set(i,0,-.6)}
        else{v.set(wide+i*gx-pivot.x,gy-pivot.y,gz-pivot.z).applyMatrix4(turned);v.x-=ox;v.y-=oy-.03;v.z-=oz+.075;pole.set(i*(bike?.9:.55),-.7,-.35)}
        reach(B[1],B[arm],B[arm+1],B[arm+2],.23,v,pole,false,raise?-2.4:bike?-1.25:-1.05);
        if(mount.stand)continue;
        const crank=b.travel*1.5+(i<0?0:Math.PI);
        v.set(i*fx+(bike?0:ox)-ox,fy-oy+.1+(pedal?Math.cos(crank)*.15:0)+(free?.1:0),fz-oz-.05+(pedal?Math.sin(crank)*.15:0)-(free?.22:0));pole.set(i*(bike?.42:.12),.35,1);
        reach(B[0],B[leg],B[leg+1],B[leg+2],-B[leg+2].at.y,v,pole,true,bike?.12:-.5);
      }
      this.trim(b,f,time,rival);
    }
    if(own)this.anchor(b,n);this.crew(kind)?.add(b.p,n,d<60,own||d>14&&!b.veil?0:Math.max(this.screened,this.veil(b,n.elements[12],n.elements[13],n.elements[14],dt)));
  }
  hip(b:Body){return b.p.data.joints[1].offset[1]}
  fit(b:Body){pose.thigh=-b.bones[4].at.y;pose.shin=-b.bones[5].at.y;pose.hip=this.hip(b);pose.ankle=pose.hip-pose.thigh-pose.shin}
  // A change of pose keeps the old one's offset and lets it die away, so nothing ever snaps.
  finish(b:Body,key:string,dt:number,ease:number,calm:boolean){
    const a=pose.a;
    if(b.key!==key){if(b.key&&!calm){for(let i=0;i<width;i++){const o=b.out[i]-a[i];b.off[i]=i<45?wrap(o):o}b.fade=1;b.ease=ease}b.key=key}
    else if(b.fade>0)b.fade=Math.max(0,b.fade-dt/b.ease);
    if(b.fade>0){const w=smooth(b.fade);for(let i=0;i<width;i++)a[i]+=b.off[i]*w}
    b.out.set(a);
    for(let i=0;i<15;i++)b.bones[i].q.setFromEuler(e.set(a[i*3],a[i*3+1],a[i*3+2],"XYZ"));
    b.bones[0].at.set(a[45],this.hip(b)+a[46],a[47]);b.p.update();
  }
  // Things that follow the body: ponytail, skirt, box, fists and whatever is in hand.
  trim(b:Body,speed:number,time:number,parcel=false){
    const j=b.p.byName,a=b.out,tail=j.get("Tail"),skirt=j.get("Skirt"),pack=j.get("Pack"),phone=j.get("Phone"),loot=j.get("Parcel"),fast=Math.abs(speed),t=time+b.seed;
    if(tail){tail.q.setFromEuler(e.set(clamp(.1+fast*.085+a[6]*-.5-a[3]*.5,.02,1.35)+(fast>1?.13:.03)*Math.sin(t*(fast>1?12:1.8)),0,.1*Math.sin(t*(fast>1?6:1.1)),"XYZ"));tail.transform.compose(tail.at,tail.q,s.set(1,1,1)).premultiply(b.bones[2].transform)}
    if(skirt){const l=-a[9],r=-a[27],open=Math.abs(l-r);skirt.q.setFromEuler(e.set(-(l+r)*.32,0,0,"XYZ"));skirt.transform.compose(skirt.at,skirt.q,s.set(1+open*.05,1-open*.05,1+open*.62)).premultiply(b.bones[0].transform)}
    if(pack){pack.q.setFromEuler(e.set(b.sway,0,0,"XYZ"));pack.transform.compose(pole.copy(pack.at).setY(pack.at.y-Math.abs(b.sway)*.09),pack.q,s.set(1,1,1)).premultiply(b.bones[1].transform)}
    if(phone&&!b.phone)phone.transform.scale(s.setScalar(0));if(loot&&!parcel)loot.transform.scale(s.setScalar(0));
    if(a[48]!==1)b.bones[8].transform.scale(s.setScalar(a[48]));if(a[49]!==1)b.bones[14].transform.scale(s.setScalar(a[49]));
  }
  act(a:Actor,b:Body,game:Game,dt:number,time:number,calm:boolean){
    const p=pose,go=Math.hypot(a.vx,a.vz),t=time+b.seed,kind=named.has(a.id)?a.id:a.kind,g=gaits[kind]??{},h=game.hero,state=a.state as string,odd=Math.floor(b.seed*9),said=a.said>game.time;
    this.fit(b);p.start();b.phase=(b.phase+dt*strides(go,b.size,g.stride))%1;b.phone=state==="film"||kind==="suit"||kind==="influencer";
    const down=state==="down",flying=down&&Math.abs(a.vy)>.4,rising=down&&a.until-game.time<.42;
    if(flying){b.tilt-=a.spin*dt;b.lift=.9}else if(down&&!rising){b.tilt+=wrap(-1.52-b.tilt)*Math.min(1,dt*15);b.lift+=(.2-b.lift)*Math.min(1,dt*15)}else{b.tilt+=wrap(-b.tilt)*Math.min(1,dt*8);b.lift+=(.9-b.lift)*Math.min(1,dt*9);if(Math.abs(b.tilt)<.01){b.tilt=0;b.lift=.9}}
    let key=kind,ease=.24;
    if(a.y<-.9&&!down){swim(p,t,clamp(go/2));key="swim"}
    else if(rising){p.shift(0,-.4);p.plant(.12,.06);p.set(1,.5);p.arms(.6,.3,.8);key="rise"}
    else if(down){sprawl(p,t,flying);key=flying?"fly":"lie";ease=.12}
    else if(go>.35){
      walk(p,b.phase,go,calm?{}:g);key="go"+state;
      if(state==="flee"){if(!calm)flail(p,t,odd);p.shift(0,-.02)}else if(state==="fight"){p.arm(-1,1.05,.22,2.05,.3);p.arm(1,.95,.24,2,.25)}else if(state==="film")film(p,t);else if(said&&!carry[kind]){const u=Math.sin(t*5.3);p.arm(1,.75+.25*u,.25,1.4+.3*u)}else carry[kind]?.(p,t,b.phase);
      this.glance(a,b,h,dt,.8);
    }else if(state==="fight"){boxing(p,t,a.swing);key="fight";ease=.12}
    else if(state==="cower"){cower(p,calm?0:t);key="cower"}
    else{
      stand(p,t,{stoop:g.stoop,calm});const turn=Math.floor(t/(phase[kind]??5));
      if(state==="film"){p.shift(0,-.06);p.plant(.1,.08);film(p,calm?0:t);key="film"}
      else if(calm)key="calm";
      else if(state==="greet"){greet(p,t,odd);key="greet"}
      else if(state==="cheer"){cheer(p,t,odd);key="cheer"}
      else if(said||state==="chat"){(speech[kind]??talk)(p,t);key+="says"}
      else if(acts[kind]){acts[kind](p,t,turn);key+=turn}
      this.glance(a,b,h,dt,kind==="gym"||kind==="dancer"||kind==="yogi"?.25:1);
    }
    this.finish(b,key,dt,ease,calm);this.trim(b,go,time,a.id==="skeet"&&!down);
  }
  // Eyes find the courier long before the body bothers to turn.
  glance(a:Actor,b:Body,h:Hero,dt:number,much:number){
    const dx=h.x-a.x,dz=h.z-a.z,off=wrap(Math.atan2(dx,dz)-a.yaw),want=dx*dx+dz*dz<90&&Math.abs(off)<1.9?clamp(off,-1.05,1.05)*much:0;
    b.gaze+=(want-b.gaze)*Math.min(1,dt*7);pose.a[7]=mix(pose.a[7],b.gaze,Math.min(1,Math.abs(b.gaze)*3));
  }
  zip({game,bowl}:Town,dt:number,time:number,calm:boolean,seen:boolean){
    const h=game.hero,b=this.body("zip","zip",this.kit("zip","zip")),p=pose,go=Math.hypot(h.vx,h.vz),air=!h.ground&&h.state==="foot",was=this.was,step=Math.max(dt,.004);
    this.fit(b);p.start();
    const lead=calm?0:clamp((go-was.v)/step*.0065,-.24,.2);was.v=go;this.lean+=(lead-this.lean)*Math.min(1,dt*10);
    const turn=wrap(h.yaw-was.yaw)/step;was.yaw=h.yaw;this.bank+=((calm?0:clamp(-turn*go*.0036,-.3,.3))-this.bank)*Math.min(1,dt*9);
    b.phase=(b.phase+dt*(air?.3:strides(go,b.size)))%1;
    // The box is heavy: it lags a jump and lands after you do.
    b.kick+=clamp((h.vy-b.was)*.012,-.35,.35)*18-(b.sway*190+b.kick*12)*dt;b.was=h.vy;b.sway=calm?0:clamp(b.sway+b.kick*dt,-.16,.3);
    if(this.squash<.95&&h.ground)b.thud=Math.max(b.thud,clamp((1-this.squash)*2.9));b.thud=Math.max(0,b.thud-dt*4.6);
    let key="idle",ease=.17,pitch=this.lean,roll=this.bank,pivot=.88,lift=.88,y=h.y;
    if(h.state==="swim"){
      const kick=clamp(go/3);b.gaze+=(kick-b.gaze)*Math.min(1,dt*6);swim(p,time*(go>5?1.35:1),b.gaze);key="swim";pitch=1.36*b.gaze;y+=mix(-.34,-.02,b.gaze)+(calm?0:Math.sin(time*2.2)*.045);roll=0;pivot=lift=1;ease=.25;
    }else if(h.state==="chute"){hang(p,calm?0:time,go);key="chute";ease=.3;pivot=lift=2;pitch=clamp(go*.022,0,.3)+(calm?0:Math.sin(time*1.6)*.05);roll=this.bank*1.6+(calm?0:Math.sin(time*1.1)*.05)}
    else if(h.state==="tumble"){tuck(p);key="tumble";ease=.1;b.tilt=h.roll;b.lift+=(.5-b.lift)*Math.min(1,dt*12);roll=0}
    else{
      const strike=h.swing>0?1-h.swing/.32:-1;
      if(air){leap(p,h.vy,b.phase<.5?1:-1,h.air,time);key="air"+(b.phase<.5);ease=.12}
      else if(go>.6){walk(p,b.phase,go);key="run"}
      else if(bowl&&bowl.phase!=="over"&&strike<0){stand(p,time,{calm:true});p.arm(1,bowl.phase==="power"?-1.1*bowl.power:.75,.1,.35);p.add(1,.22);key="bowl"+bowl.phase;b.rest=0}
      else{
        stand(p,time,{calm});b.rest+=dt;
        if(!calm&&b.rest>5){const i=Math.floor(b.rest/2.6)%4;key+=i;if(i===0){for(const w of [-1,1])p.arm(w,.95,.12,2.25,-.12);p.shift(0,.02*Math.max(0,Math.sin(time*7)))}else if(i===1){p.arm(1,.85,.1,1.85,.75);p.look(-.1,.36)}else if(i===2){p.arms(2.75,.3,1.2);p.add(1,-.22);p.look(0,-.2)}else{p.arm(1,-.42,.78,1.55,.9);p.arm(-1,-.42,.78,1.55,.9)}}
      }
      if(go>.6||air||strike>=0)b.rest=0;
      if(b.thud>0&&!air)squash(p,b.thud*(go>6?.45:1));
      if(strike>=0){punch(p,strike,h.combo?1:-1,go>6||air);key="hit"+h.combo;ease=.09;pitch*=.4}
      b.gaze=0;
    }
    if(h.state!=="tumble"){b.tilt+=wrap(-b.tilt)*Math.min(1,dt*12);b.lift+=(.88-b.lift)*Math.min(1,dt*10);if(b.lift<.87)lift=Math.min(lift,b.lift)}else lift=b.lift;
    this.finish(b,key,dt,ease,calm);this.trim(b,h.state==="foot"?go:0,time);
    place(m,h.x,y,h.z,h.yaw,pitch+b.tilt,roll,pivot,lift);
    if(this.squash!==1){const w=mix(1,this.squash,.6);m.multiply(k.makeScale(1/Math.sqrt(w),w,1/Math.sqrt(w)))}
    if(seen){this.anchor(b,m);this.crew("zip")!.add(b.p,m)}
  }
  // The cash counter sits flush in the back of the courier box.
  anchor(b:Body,at:T.Matrix4){this.worn=true;this.tag.multiplyMatrices(at,b.p.byName.get("Pack")!.transform).multiply(k.compose(pole.set(0,-.02,-.2555),q.setFromEuler(e.set(0,Math.PI,0,"XYZ")),s.setScalar(.395)))}
  dispose(){for(const c of this.crews.values())c.dispose();this.group.removeFromParent()}
}
