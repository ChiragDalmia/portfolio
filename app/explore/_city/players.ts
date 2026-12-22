import * as T from "three";
import { tempers } from "../../../city/cast";
import type { Actor,Game,Vehicle } from "../../../city/game";
import { garage } from "../../../city/garage";
import type { ModelData } from "../../../city/model";
import { specs } from "../../../city/ride";
import { clamp,mix } from "../../../city/spatial";
import type { Story } from "../../../city/story";
import { manes,outfits,skins,tailor } from "../../../city/wardrobe";
import type { Caster } from "./daylight";
import { Puppet,type Light,type PaintKit } from "./rig";
import { Troupe } from "./troupe";

const kits:Record<string,string[]>={
  zip:["#33c3b2","#ff5a3c","#c98357","#392632","#2b3b63"],moxie:["#ffb52e","#f0483e","#8a5230","#ff7fa5","#3a6fd0"],skeet:["#3b2f4f","#8ccf5a","#d9966a","#8ccf5a","#24304a"],
  duke:["#fff7e8","#ffc22e","#f1bf94","#e8b04a","#fff7e8"],nana:["#ff7fa5","#ffb52e","#b8733f","#f4efe2","#2f6f9e"],ferro:["#24457a","#24304a","#d9966a","#f4efe2","#f4efe2"],goon:["#24304a","#ffc22e"],
};
const cloth=["#ff7fa5","#2fa6a0","#ffb52e","#f0483e","#3a6fd0","#f4efe2","#9a6be0","#8ccf5a"],denim=["#3a6fd0","#f4efe2","#ff8a3c","#2b3b63","#f0483e","#2fa6a0"];
const hash=(s:string)=>{let h=7;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h};
export const open=new Set(["moto","bmx","bike","scooter","jetski","launch","convertible","buggy","cart","plane","comet","gold","racer"]);
const two=new Set(["moto","bmx","bike","scooter","jetski"]);
export const flame=["#ffb52e","#ff7a3c","#ffe08a"];
type Body={p:Puppet;phase:number;fresh:number;clip:number;travel:number;flat:number};
const m=new T.Matrix4(),k=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),v=new T.Vector3(),s=new T.Vector3(1,1,1);
// Turn a body about its middle, so a fall tumbles rather than swings from the feet.
export const stand=(out:T.Matrix4,x:number,y:number,z:number,yaw:number,pitch=0,roll=0,pivot=0,squash=1)=>
  out.compose(v.set(x,y+pivot,z),q.setFromEuler(e.set(pitch,yaw,roll,"YXZ")),s.set(1/Math.sqrt(squash),squash,1/Math.sqrt(squash))).multiply(k.makeTranslation(0,-pivot,0));

export class Players {
  group=new T.Group();casters:Caster[]=[];crews=new Map<string,Troupe>();data=new Map<string,ModelData>();bodies=new Map<string,Body>();
  light:Light;fine:boolean;small:boolean;models:Map<string,ModelData>;squash=1;lean=0;was={vx:0,vz:0,yaw:0};pack=new T.Matrix4();plate=new T.Matrix4();plated="";head=new T.Vector3();
  constructor(scene:T.Scene,light:Light,models:Map<string,ModelData>,game:Game,small:boolean,fine:boolean){
    this.light=light;this.models=models;this.fine=fine;this.small=small;scene.add(this.group);
    const count=new Map<string,number>(),add=(n:string,by=1)=>count.set(n,(count.get(n)??0)+by);
    for(const a of game.actors)add(outfits[a.id]?a.id:a.kind);
    for(const n of ["zip","moxie","skeet","duke","nana","ferro"])count.set(n,1);add("goon",5);for(const n of ["skater","retiree","surfer","suit","gym"])add(n,2);
    for(const o of Object.keys(outfits))if(tempers[o])add(o,small?2:3);
    for(const [n,c] of count)this.crew(n,c,0);
    count.clear();for(const c of game.cars)add(c.model);add("sedan",4);add("coupe",3);add("comet",1);add("buggy",2);add("moto",1);
    for(const n of ["hatch","sedan","taxi","coupe","pickup","wagon","van","convertible","bus","moto"])add(n,3);
    for(const [n,c] of count)this.crew(n,c,garage[n]?.8:.3);
  }
  model(name:string){
    let d=this.data.get(name);if(d)return d;
    d=outfits[name]?tailor(name,this.models.get("resident")!):garage[name]?garage[name]():this.models.get(name);
    if(!d)throw new Error("Missing model "+name);this.data.set(name,d);return d;
  }
  crew(name:string,max:number,gloss:number){const c=new Troupe(this.model(name),this.light,max,gloss,this.fine);this.crews.set(name,c);this.group.add(c.mesh);this.casters.push(c.mesh);return c}
  body(id:string,name:string,kit:PaintKit):Body{
    let b=this.bodies.get(id);if(b&&b.p.data.name===this.model(name).name)return b;
    b={p:new Puppet(this.model(name)),phase:hash(id)%100/9,fresh:0,clip:0,travel:0,flat:0};b.p.set(kit);this.bodies.set(id,b);return b;
  }
  kit(id:string,kind:string):PaintKit{
    const own=kits[id],h=hash(id),look=tempers[kind]?.look??cloth,job=kits[kind];
    const l=own??[job?.[0]??(h%3?cloth[(h>>3)%8]:look[0]),job?.[1]??(h%2?look[1]:cloth[(h>>6)%8]),skins[(h>>5)%6],manes[kind==="retiree"||kind==="preacher"||kind==="detector"?5:(h>>9)%8],kind==="goon"||kind==="suit"||kind==="mime"?"#24304a":denim[(h>>12)%6]];
    return {body:l[0],scarf:l[1],skin:l[2],hair:l[3],coat:l[4]};
  }
  // Everyone in range is posed, placed and handed to one draw per outfit.
  update(game:Game,story:Story,eye:T.PerspectiveCamera,dt:number,time:number,calm:boolean,seen=true){
    const h=game.hero,at=eye.position,look=eye.getWorldDirection(new T.Vector3()),far=this.small?62:105,wheels=this.small?150:260;
    const shown=(x:number,y:number,z:number,d:number,r:number)=>{const dx=x-at.x,dy=y-at.y,dz=z-at.z;return d<20||dx*look.x+dy*look.y+dz*look.z>-r};
    const seats=new Map<string,Vehicle>();for(const c of game.cars)if(c.driver)seats.set(c.driver,c);
    this.plated="";
    for(const c of game.cars){
      const d=Math.hypot(c.x-at.x,c.y-at.y,c.z-at.z);if(d>wheels||!shown(c.x,c.y,c.z,d,8))continue;
      const own=c.id===h.ride,spec=specs[c.model],b=this.body(c.id,c.model,{body:c.color,scarf:c.model==="moto"?"#24304a":"#fff7e8"}),f=c.vx*Math.sin(c.yaw)+c.vz*Math.cos(c.yaw);
      if(b.p.lastKit[0]!==c.color)b.p.set({body:c.color,scarf:b.p.lastKit[1]});
      b.travel+=f*dt;const wet=spec.kind==="boat",bob=wet?Math.sin(time*1.3+c.home.x)*.09:0,sway=wet&&Math.abs(f)<9?Math.sin(time*1.1+c.home.z)*.035:0;
      if(d<70){if(spec.kind==="car"&&!calm)b.p.settle(c,dt,clamp(spec.mass,.6,2.4),c.ground);b.p.drive(b.travel,clamp(c.spin*.24+(own?-game.steer*.22:0),-.5,.5),time*(c.driver?1:0),c.door*1.05)}
      const u=b.p.sus,live=spec.kind==="car"&&!calm;
      stand(m,c.x,c.y+bob+(live?u.heave:0)-(wet?.12:0),c.z,c.yaw,c.pitch-(live?u.dive*1.4:0),c.roll+(live?u.lean*1.5:0)+sway,0);
      this.crews.get(c.model)?.add(b.p,m);
      if(own){const size=b.p.data.size;this.plated=c.model;this.plate.copy(m);v.set(0,0,0);this.head.set(size[0],size[1],size[2])}
      if(c.driver&&(own||d<90)&&(own||open.has(c.model)))this.rider(c,m,own,game,dt,time,calm,d);
    }
    for(let i=0;i<game.actors.length;i++){
      const a=game.actors[i];if(seats.has(a.id))continue;
      const dx=a.x-at.x,dz=a.z-at.z,d=Math.hypot(dx,dz);if(d>far&&!a.fixed||d>170||!shown(a.x,a.y,a.z,d,3))continue;
      const name=outfits[a.id]?a.id:a.kind,b=this.body(a.id,name,this.kit(a.id,a.kind));
      b.fresh+=dt;if(d<34||(game.tick+i)%3===0||!b.travel){this.act(a,b,b.fresh,time,calm);b.fresh=0;b.travel=1}
      const down=a.state==="down",air=a.vy!==0;b.flat+=((down&&!air?1:0)-b.flat)*Math.min(1,dt*10);
      const tall=(a.kind==="kid"?.74:.95+(hash(a.id)%9)*.012)*(a.state==="cower"?.92:1);
      stand(m,a.x,a.y+(a.y<-.9?-.05:0),a.z,a.yaw,down?air?-a.roll:-1.5*b.flat:0,0,down?mix(.9,.16,b.flat):0,1);
      m.scale(s.set(tall,tall,tall));this.crews.get(name)?.add(b.p,m);
    }
    if(h.state!=="ride")this.zip(game,dt,time,calm,seen);
    for(const c of this.crews.values())c.end();
  }
  // Seated, astride or standing at a tiller.
  rider(c:Vehicle,at:T.Matrix4,own:boolean,game:Game,dt:number,time:number,calm:boolean,d:number){
    const seat=this.model(c.model).joints.find(j=>j.name==="Seat");if(!seat)return;
    const kind=own?"zip":kits[c.driver]&&outfits[c.driver]?c.driver:c.driver==="goon"?"goon":c.driver==="cop"?"lifeguard":["surfer","dancer","tourist","suit","skater","foodie"][hash(c.id)%6];
    const b=this.body(own?"zip":"rider:"+c.id+kind,kind,this.kit(own?"zip":kind==="goon"||kits[kind]?kind:c.id,kind)),bike=two.has(c.model),f=Math.hypot(c.vx,c.vz);
    if(d<40||own){
      b.phase+=dt*(c.model==="bmx"?Math.min(3.4,f*.16):1);
      b.p.person(bike?"cycle":"drive",c.model==="bmx"?b.phase:.2,0,calm,dt,()=>{
        if(bike&&c.model!=="bmx"){b.p.bend("ThighL",1,-1.24,0,.16);b.p.bend("ThighR",1,-1.24,0,-.16);b.p.bend("KneeL",1,1.6);b.p.bend("KneeR",1,1.6)}
        const tuck=clamp(f/60)*.34;b.p.bend("Chest",bike?1:.4,bike?.42+tuck:0,-c.spin*.12,0);b.p.bend("Head",.8,bike?-.34-tuck*.7:0,clamp(c.spin*.24,-.5,.5));
        if(!c.ground&&c.air>.5&&own&&!calm){b.p.bend("ArmL",.9,-2.7,0,-.5);b.p.bend("ElbowL",.9,-.3)}
      });
    }
    m.copy(at);m.multiply(k.makeTranslation(seat.offset[0],seat.offset[1]-.77,seat.offset[2]));
    if(own)this.carry(b.p,m);
    this.crews.get(kind)?.add(b.p,m);m.copy(at);
  }
  act(a:Actor,b:Body,dt:number,time:number,calm:boolean){
    const p=b.p,v=Math.hypot(a.vx,a.vz),t=time+hash(a.id)%17,mood=tempers[a.kind]?.clip??"idle";
    b.phase+=dt*Math.min(v*.42,.9+v*.085);
    if(a.y<-.9){p.person("swim",t,0,calm,dt);return}
    if(a.state==="down"){p.person("idle",t,0,calm,dt,()=>{const w=Math.sin(t*16)*.35;p.bend("ArmL",1,-1.6+w,0,-.9);p.bend("ArmR",1,-1.4-w,0,.9);p.bend("ThighL",1,-.5-w*.5);p.bend("KneeL",1,.7);p.bend("ThighR",1,-.15+w*.4)});return}
    if(v>.5){p.person("walk",b.phase,v,calm,dt,()=>{if(a.state==="flee"&&!calm){const w=Math.sin(t*19)*.3;p.bend("ArmL",1,-2.7+w,0,-.35);p.bend("ArmR",1,-2.7-w,0,.35)}else if(a.state==="fight"){p.bend("ArmR",.8,-1.9);p.bend("ElbowR",.8,-1.2)}});return}
    p.person("idle",t,0,calm,dt,()=>{
      const swing=a.swing>.7?1-(a.swing-.7)/.3:0;
      if(a.state==="fight"){p.bend("ArmL",1,-1.15,0,.2);p.bend("ElbowL",1,-1.9);p.bend("ArmR",1,swing?-1.5:-1.05,0,-.2);p.bend("ElbowR",1,swing?-.1:-1.9);p.bend("Chest",1,.14,swing?.6:-.15);p.bend("ThighL",1,-.32);p.bend("KneeL",1,.4);return}
      if(a.state==="film"){p.bend("ArmR",1,-1.45,.2,0);p.bend("ElbowR",1,-.5);p.bend("ArmL",1,-1.3,-.3,0);p.bend("ElbowL",1,-.8);return}
      if(a.state==="cower"){p.bend("ArmL",1,-2.5,0,.3);p.bend("ElbowL",1,-1.7);p.bend("ArmR",1,-2.5,0,-.3);p.bend("ElbowR",1,-1.7);p.bend("Chest",1,.55);p.bend("ThighL",1,-.7);p.bend("KneeL",1,1.2);p.bend("ThighR",1,-.6);p.bend("KneeR",1,1.1);return}
      if(calm)return;
      const talk=a.said>time-0&&a.fixed,beat=t*Math.PI*2*1.05;
      if(a.id==="moxie"&&talk||mood==="wave"&&(talk||(t*.21)%1<.34)){p.bend("ArmR",1,-2.75,0,.35+Math.sin(t*9)*.3);p.bend("ElbowR",1,-.35);return}
      if(mood==="dance"){
        const w=Math.sin(beat),u=Math.cos(beat*.5);p.bend("Hips",1,0,w*.4,w*.09);p.bend("Chest",1,.05,-w*.5,-w*.12);p.bend("ArmL",1,-1.7-u*1.1,0,-.5);p.bend("ElbowL",1,-.9+w*.5);p.bend("ArmR",1,-1.7+u*1.1,0,.5);p.bend("ElbowR",1,-.9-w*.5);
        p.bend("ThighL",1,-.35-Math.max(0,w)*.5);p.bend("KneeL",1,.5+Math.max(0,w)*.8);p.bend("ThighR",1,-.35-Math.max(0,-w)*.5);p.bend("KneeR",1,.5+Math.max(0,-w)*.8);p.bend("Head",1,.12*Math.sin(beat*2),w*.2);return;
      }
      if(mood==="flex"){const w=.5+.5*Math.sin(t*1.7);p.bend("ArmL",1,-.2,0,-1.45);p.bend("ElbowL",1,-.2,0,1.5+w*.6);p.bend("ArmR",1,-.2,0,1.45);p.bend("ElbowR",1,-.2,0,-1.5-w*.6);p.bend("Chest",1,-.12,w*.3-.15);p.bend("Head",1,0,w*1.1-.5);return}
      if(mood==="yoga"){const w=Math.sin(t*.7)*.04;p.bend("ArmL",1,-3.05,0,.16);p.bend("ArmR",1,-3.05,0,-.16);p.bend("ElbowL",1,-.12);p.bend("ElbowR",1,-.12);p.bend("ThighR",1,-.5,0,.95);p.bend("KneeR",1,2.1);p.bend("Chest",1,0,0,w);return}
      if(a.id==="duke"){p.bend("ArmL",1,.35,0,-.62);p.bend("ElbowL",1,-.4,0,1.5);p.bend("ArmR",1,talk?-1.6:-.7,0,.25+Math.sin(t*4)*.1);p.bend("ElbowR",1,-1.25);p.bend("Chest",1,-.13)}
      if(a.id==="nana"){p.bend("ArmL",1,.4,0,-.6);p.bend("ElbowL",1,-.5,0,1.4);p.bend("ArmR",1,.4,0,.6);p.bend("ElbowR",1,-.5,0,-1.4)}
    });
  }
  zip(game:Game,dt:number,time:number,calm:boolean,seen:boolean){
    const h=game.hero,b=this.body("zip","zip",this.kit("zip","zip")),p=b.p,v=Math.hypot(h.vx,h.vz);
    b.phase+=dt*(h.ground?Math.min(v*.42,.9+v*.085):.35);
    const lead=calm?0:clamp((v-(this.was.vx||0))/Math.max(dt,.004)*.006,-.16,.2);this.was.vx=v;this.lean+=(lead-this.lean)*Math.min(1,dt*9);
    let turn=h.yaw-this.was.yaw;turn=Math.atan2(Math.sin(turn),Math.cos(turn));this.was.yaw=h.yaw;this.was.vz+=(clamp(-turn/Math.max(dt,.004)*v*.0032,-.22,.22)-this.was.vz)*Math.min(1,dt*10);
    let pitch=this.lean+(h.state==="foot"&&h.ground?clamp(v-5)*.12:0),pivot=0,y=h.y,squash=this.squash;
    if(h.state==="swim"){
      const go=clamp(v/3);b.flat+=(go-b.flat)*Math.min(1,dt*6);p.person("swim",time*(v>5?1.4:1),0,calm,dt);pitch=1.28*b.flat;pivot=1;y=h.y+mix(-.32,-.12,b.flat)+Math.sin(time*2.2)*.04;squash=1;
    }else{
      b.flat*=Math.exp(-dt*9);
      const air=!h.ground,strike=h.swing>0?1-h.swing/.32:-1;
      p.person(v>.5&&!air?"walk":"idle",v>.5&&!air?b.phase:time,v,calm,dt,()=>{
        if(h.state==="chute"){for(const [n,x] of [["L",-.22],["R",.22]] as const){p.bend("Arm"+n,1,-2.9,0,x);p.bend("Elbow"+n,1,-.2);p.bend("Thigh"+n,1,-.35-x+Math.sin(time*2+x*9)*.12);p.bend("Knee"+n,1,.5)}return}
        if(h.state==="tumble"){p.bend("ThighL",1,-1.5);p.bend("KneeL",1,1.9);p.bend("ThighR",1,-1.2);p.bend("KneeR",1,1.7);p.bend("ArmL",1,-1.4,0,-.3);p.bend("ArmR",1,-1.2,0,.3);p.bend("ElbowL",1,-1.4);p.bend("ElbowR",1,-1.4);p.bend("Chest",1,.5);return}
        if(air)p.leap(clamp(h.air*9),h.vy);
        if(strike>=0){
          const arm=h.combo?"R":"L",off=h.combo?"L":"R",out=strike<.25?strike*4:1-clamp((strike-.45)/.55),w=h.combo?1:-1;
          p.bend("Arm"+arm,1,mix(-.7,-1.62,out),w*-.25*out,0);p.bend("Elbow"+arm,1,mix(-2,-.05,out));p.bend("Arm"+off,1,-.9,0,-w*.2);p.bend("Elbow"+off,1,-2);p.bend("Chest",1,.16+.1*out,w*.75*out);p.bend("Head",1,-.1,-w*.5*out);
        }
      });
      if(h.state==="tumble"){pitch=h.roll;pivot=.62;squash=1}
      if(h.state==="chute"){pitch=clamp(v*.02,0,.3);pivot=1.4}
    }
    stand(m,h.x,y,h.z,h.yaw,pitch,h.state==="foot"?this.was.vz:0,pivot,squash);
    this.carry(p,m);if(seen)this.crews.get("zip")!.add(p,m);
  }
  // The cash counter rides on the back of the courier box.
  carry(p:Puppet,at:T.Matrix4){this.pack.multiplyMatrices(at,p.byName.get("Chest")!.transform)}
  forget(ids:Set<string>){for(const id of this.bodies.keys())if(!ids.has(id)&&!id.startsWith("rider")&&id!=="zip")this.bodies.delete(id)}
  dispose(){for(const c of this.crews.values())c.dispose();this.group.removeFromParent()}
}
