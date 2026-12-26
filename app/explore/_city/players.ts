import * as T from "three";
import { tempers } from "../../../city/cast";
import type { Clip,Hold } from "../../../city/film";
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
import { People } from "./people";

const kits:Record<string,string[]>={
  zip:[looks[0],"#e4dfd4","#c08a60","#2b1f1b","#33363c"],moxie:["#ffb52e","#f0483e","#8a5230","#ff6f9f","#3a6fd0"],skeet:["#3b2f4f","#8ccf5a","#d9966a","#8ccf5a","#24304a"],
  duke:["#fff7e8","#ffc22e","#f1bf94","#e8b04a","#fff7e8"],nana:["#ff7fa5","#ffb52e","#b8733f","#f4efe2","#2f6f9e"],ferro:["#24457a","#24304a","#d9966a","#f4efe2","#f4efe2"],goon:["#24304a","#ffc22e"],cop:["#5f93d8","#24304a"],crew:["#24262c","#e0a83a"],mechanic:["#4f6272","#d9a441"],mime:["#ece6d8","#a9463a"],preacher:["#ddd5c2","#7a5f3c"],// Shirt or coat, trimming, skin, hair, trousers.
  host:["#8f3563","#d9b25a","#8a5230","#2a1f1b","#2b1b30"],rosa:["#e4d9c3","#b5483d","#a8703f","#3a231b","#3f6a6c"],hank:["#a5583f","#5a4632","#e0b394","#e4dfd4","#6f6a4c"],della:["#8a7aa0","#6a4f68","#8a5a3c","#e4dfd4","#6a4f68"],lulu:["#33313b","#c4683a","#d9a987","#a9482c","#4a6791"],nico:["#c99a3c","#6b5138","#c08a60","#2a1f1b","#39465c"],otis:["#9c4638","#8f6b3a","#6b3f28","#6a625a","#4a6284"],
  captain:["#c79433","#e4dccb","#d9a283","#c9c4b8","#2b3448"],gateman:["#5f7075","#4a5a4c","#c99a78","#d6d1c4","#5f7075"],mechanic1:["#4f6272","#d9a441","#c08a60","#2a1f1b","#4f6272"],mechanic2:["#5a6a5a","#b5583f","#8a5a3c","#4a4440","#5a6a5a"],mechanic3:["#4f6272","#d9a441","#e6bb9c","#c9a25e","#4f6272"],sandy:["#5f93d8","#24304a","#b97f56","#5a3524","#24304a"],mover:["#4a6a86","#b5483d","#c08a60","#3a2a20","#3c4048"],landlady:["#7d8a5e","#8f5a4a","#dba98a","#a59a8c","#8f5a4a"],
};
// What a few of them pass for across the street, and the one officer who answers every call.
const afar:Record<string,string>={rosa:"foodie",lulu:"skater",nico:"foodie",otis:"foodie",captain:"suit",landlady:"foodie",della:"foodie"},face=(id:string)=>id.startsWith("officer")?"sandy":id;
// What people buy, once it has been through the wash.
const cloth=["#cf7f8f","#3f8783","#d3a045","#b9503f","#4a6c9c","#e8e1d0","#7f6a99","#7f9a58"],denim=["#4a6791","#d8cfb9","#a9703f","#33405c","#8f4a3d","#52706a"],office=["#2c3850","#45474d","#5b5146","#39443f"],wild=new Set(["influencer","skater","dancer","surfer"]),washed=new T.Color("#8f8778"),wash=(c:string)=>"#"+new T.Color(c).lerp(washed,.24).getHexString(),worn=new Map<string,PaintKit>(),named=new Set(["khan","invoice","vale","gupta","moxie","skeet","duke","nana","ferro","pip"]),dark=new Set(["goon","suit","mime","cop","crew","mechanic"]),grey=new Set(["retiree","preacher","detector"]);
const build:Record<string,number>={duke:1.13,skeet:1.05,ferro:1.07,nana:.92,moxie:1,khan:1.09,vale:1.03,invoice:1.03,gupta:.92,pip:.96};
const hash=(s:string)=>{let h=7;for(let i=0;i<s.length;i++)h=h*31+s.charCodeAt(i)|0;h=Math.imul(h^h>>>15,0x2c1b3c6d);h=Math.imul(h^h>>>12,0x297a2d39);return (h^h>>>15)>>>1};
export const flame=["#ffb52e","#ff7a3c","#ffe08a"];
type Spot={x:number;y:number;z:number};type Beam={x:number;z:number;t:number;on:boolean};type Given="torch"|"account"|"envelope"|"pads";
type Body={p:Puppet;bones:Bone[];seed:number;size:number;key:string;off:Float32Array;out:Float32Array;fade:number;ease:number;phase:number;fresh:number;travel:number;tilt:number;lift:number;gaze:number;rest:number;thud:number;sway:number;kick:number;was:number;phone:boolean;veil:number;near:number;cut:number;habit?:string;gift?:Given};
const pose=new Pose(),m=new T.Matrix4(),n=new T.Matrix4(),k=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),v=new T.Vector3(),pole=new T.Vector3(),s=new T.Vector3(1,1,1),ahead=new T.Vector3(),seat=new T.Matrix4(),still={at:new T.Vector3(),transform:new T.Matrix4()};
// Turn a body about its middle, so a fall tumbles rather than swings from the feet.
const place=(out:T.Matrix4,x:number,y:number,z:number,yaw:number,pitch=0,roll=0,pivot=0,lift=pivot,grow=1)=>
  out.compose(v.set(x,y+lift*grow,z),q.setFromEuler(e.set(pitch,yaw,roll,"YXZ")),s.set(grow,grow,grow)).multiply(k.makeTranslation(0,-pivot,0));

// The cast stays dressed for as long as the page is open, also when the graphics card has let go of the picture.
let kept:{acting:typeof import("./acting");data:Map<string,ModelData>}|undefined;
export class Players {
  people?:People;group=new T.Group();casters:Caster[]=[];crews=new Map<string,Troupe>();roster=new Map<string,number>();wanted=new Set<string>();data=new Map<string,ModelData>();bodies=new Map<string,Body>();
  light:Light;fine:boolean;small:boolean;models:Map<string,ModelData>;squash=1;built=0;lean=0;bank=0;was={v:0,yaw:0};lens=new T.Vector3();hero:{x:number;y:number;z:number;ride?:string}={x:0,y:0,z:0};jacket=0;
  // Where the speed plate is fixed, ready to hand to a mesh.
  badge=new T.Matrix4();plated="";screened=0;free=false;slow=true;due=false;last=[0,0];zoom=1;cuts=0;
  // Close-up bodies, story clothes, clips and props. They come once the city is open.
  acting?:typeof import("./acting");asked=0;making:string[]=[];needle?:ReturnType<typeof import("./acting")["sculpt"]>;voice?:Spot&{who:string};
  // Everything printed that is in somebody's hand this frame, for whoever does the printing. And where the torches are.
  pages:{hold:string;at:T.Matrix4;lit:boolean}[]=[];papers=0;gifts:[Given,Beam][]=[];
  leads:(Spot&{who:string})[]=[];faces={x:0,y:0,z:0,yaw:0,talks:false,dt:0,t:0,calm:false,who:"",asleep:false,to:undefined as Spot|undefined};
  constructor(scene:T.Scene,light:Light,models:Map<string,ModelData>,game:Game,small:boolean,fine:boolean){
    this.light=light;this.models=models;this.fine=fine;this.small=small;scene.add(this.group);
    const count=new Map<string,number>(),add=(id:string,by=1)=>count.set(id,(count.get(id)??0)+by);
    for(const a of game.actors)add(this.dress(a.id,a.kind,a.hold));
    for(const id of ["zip",...named])count.set(id,1);add("goon",5);add("cop",3);for(const id of ["skater","retiree","surfer","suit","gym","dancer","foodie","yogi","influencer","lifeguard","tourist"])add(id,2);
    for(const id of Object.keys(outfits))if(tempers[id])add(id,small?2:3);
    for(const [id,c] of count)this.roster.set(id,c);
    count.clear();for(const c of game.cars)add(c.model);add("plane");add("sedan",4);add("coupe",3);add("comet",1);add("buggy",2);add("moto",1);for(const [id] of deals)add(id);
    for(const id of ["hatch","sedan","taxi","coupe","pickup","wagon","van","convertible","bus","moto"])add(id,3);
    for(const [id,c] of count)this.roster.set(id,c);
    if(kept){this.data=kept.data;this.join(kept.acting)}
  }
  model(name:string){
    let d=this.data.get(name);if(d)return d;
    d=this.acting?.cast[name]?.()??(outfits[name]?tailor(name):garage[name]?garage[name]():this.models.get(name));
    if(!d)throw new Error("Missing model "+name);this.data.set(name,d);return d;
  }
  // An outfit or a car is made when somebody first comes into range in it, or in a spare moment before that.
  crew(name:string){
    let c=this.crews.get(name);const r=this.roster.get(name),at=name.startsWith("prop:")?-1:this.making.indexOf(name);
    // Whoever is on the street and not dressed yet is next in line. A thing to hold is quick to make, and nobody waits for it.
    if(at>=0){this.due=true;if(at>1){this.making.splice(at,1);this.making.splice(1,0,name)}}
    if(c||!r||!this.acting&&!outfits[name]&&!garage[name]&&!this.models.has(name))return c;
    if(at>=0&&!this.data.has(name))return c;
    c=new Troupe(this.model(name),this.light,r,this.fine);this.crews.set(name,c);this.built++;this.group.add(c.mesh);this.casters.push(c.mesh);if(c.low)this.casters.push(c.low.mesh);return c;
  }
  // The story brings its own people and cars. Room is made for them before they are on.
  reserve(count:Record<string,number>){
    this.fetch();for(const [id,n] of Object.entries(count)){
      if((this.roster.get(id)??0)>=n)continue;this.roster.set(id,n);
      this.drop(id);this.wanted.add(id);
    }
  }
  fetch(){if(this.acting||this.asked<0)return;this.asked=-1e9;import("./acting").then(m=>this.join(m),()=>{this.asked=-240})}
  // The real cast takes over from its stand-ins.
  join(m:typeof import("./acting")){
    this.acting=m;kept={acting:m,data:this.data};for(const id of Object.keys(m.cast))this.roster.set(id,Math.max(this.roster.get(id)??0,m.copies[id]??1));this.making=Object.keys(m.cast);for(const id of this.making)this.wanted.delete(id);
  }
  // Tailoring for as many milliseconds as a frame has left over, and one body a frame, or as much as it takes while the picture is black. A stand-in keeps the part until the real thing is dressed. A busy machine on a fast road dresses nobody who is not in the picture.
  sew(ms:number,idle=true){
    if(!(idle||this.due||this.slow||this.free))return;
    for(const end=performance.now()+ms;this.making.length;){
      const id=this.making[0],d=this.data.get(id);if(!d||!("made" in d)){
        this.needle??=this.acting!.sculpt(id);if(this.needle)for(;;){const r=this.needle.next();if(r.done){this.data.set(id,r.value);break}if(performance.now()>end)return}
        this.drop(id);
      }
      this.needle=undefined;this.making.shift();this.wanted.add(id);if(ms<9||performance.now()>end)return;
    }
  }
  // Whether anybody on this set is still being dressed. They go to the front of the line.
  short({game}:Town){
    const a=this.acting;if(!a){this.fetch();return true}const {focus}=game,h=game.hero,need=new Set(["zip"]);if(h.hold)need.add(a.prop(h.hold));
    for(const o of game.actors){if(!o.fixed||focus&&Math.hypot(o.x-focus.x,o.z-focus.z)>120)continue;need.add(this.dress(o.id,o.kind,o.hold));if(o.hold)need.add(a.prop(o.hold))}
    const [now,...rest]=this.making,left=rest.filter(id=>need.has(id));if(left.length)this.making=[now,...left,...rest.filter(id=>!need.has(id))];return left.length>0||need.has(now);
  }
  drop(id:string){const c=this.crews.get(id);if(!c)return;c.dispose();this.group.remove(c.mesh);this.casters=this.casters.filter(o=>o!==c.mesh&&o!==c.low?.mesh);this.crews.delete(id)}
  // Somebody far off waits a frame or two for an outfit nobody has worn yet, so the first picture is not kept waiting. So does the second new outfit of any frame.
  waits(name:string,d:number){if(d<24&&!this.built||this.crews.has(name)||!this.roster.has(name))return false;if(!this.making.includes(name))this.wanted.add(name);return true}
  // Whoever has no clothes yet borrows a suit until they arrive.
  dress(id:string,kind:string,hold?:string){const c=this.acting?.cast;if(id==="vale"&&hold==="hat"&&c)return "guise";kind=afar[id]??kind;return c?.[id]||outfits[id]?id:c?.[kind]||outfits[kind]?kind:"suit"}
  // A stranger who comes near the lens is swapped for somebody with a face, once that somebody has been made.
  // What counts is how big they look: a long lens brings a far one close. Nobody new is made for a street you race through.
  closer(id:string,name:string,d:number){
    const a=this.acting,own=!!a?.folk.has(id=face(id));if(!a||name==="guise"||!own&&!a.crowd.has(name)||(d*=this.zoom)>30&&!(own&&d<90))return name;
    const to=own?id:name+":"+hash(id)%2,is=this.bodies.get(id)?.p.data;
    if(!this.crews.has(to)){if(!this.roster.has(to)&&(own||this.slow||this.free)){this.roster.set(to,own?2:8);this.making.splice(1,0,to)}return name}
    return d<(this.small?9:14)*(is&&is===this.data.get(to)?1.2:1)?to:name;
  }
  body(id:string,name:string,kit?:()=>PaintKit):Body{
    const old=this.bodies.get(id),data=this.model(name);if(old&&old.p.data===data)return old;
    const p=new Puppet(data),h=hash(id),bones=slots.map(i=>p.byName.get(i)!);
    // New clothes, same person: they go on doing what they were doing.
    const b:Body=old&&bones[0]&&old.bones[0]?{...old,p,bones}:{p,bones,seed:h%997/9,size:1,key:"",off:new Float32Array(width),out:new Float32Array(width),fade:0,ease:.2,phase:h%100/100,fresh:0,travel:0,tilt:0,lift:.9,gaze:0,rest:0,thud:0,sway:0,kick:0,was:0,phone:false,veil:0,near:0,cut:-1};
    if(b.bones[0])b.size=-(b.bones[4].at.y+b.bones[5].at.y)/.71;
    if(kit)p.set(kit());this.bodies.set(id,b);return b;
  }
  kit(id:string,kind:string):PaintKit{
    id=face(id);const own=kits[id],old=!own&&worn.get(id+kind);if(old)return old;const h=hash(id),look=(tempers[kind]?.look??cloth).map(wash),job=kits[kind];
    const l=own??[job?.[0]??(kind==="suit"?office[(h>>3)%4]:h%3?cloth[(h>>3)%8]:look[0]),job?.[1]??(h%2?look[1]:cloth[(h>>6)%8]),skins[(h>>5)%6],manes[grey.has(kind)?5:(h>>9)%(dark.has(kind)?4:wild.has(kind)?8:5)],dark.has(kind)?"#24304a":denim[(h>>12)%6]],kit={body:l[0],scarf:l[1],skin:l[2],hair:l[3],coat:l[4]};
    if(!own)worn.set(id+kind,kit);return kit;
  }
  // Anyone between the lens and the courier fades out of the shot.
  veil(b:Body,x:number,y:number,z:number,dt:number){
    const a=this.lens,h=this.hero,dx=h.x-a.x,dz=h.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)),high=a.y+(h.y+1-a.y)*t-y,off=Math.hypot(x-a.x-dx*t,z-a.z-dz*t);
    // His own passengers stay in the picture.
    if(h.ride&&!b.veil&&Math.hypot(x-h.x,z-h.z)<1.9)return 0;
    const lens=a.y-y,near=Math.hypot(x-a.x,z-a.z,lens>1.8?lens-1.8:Math.min(0,lens))<2.4,blocks=off<.7&&high>-.4&&high<2.2&&t*Math.hypot(dx,dz)<Math.hypot(dx,dz)-1.1;
    b.veil=clamp(b.veil+((near||blocks)&&!this.free?dt:-dt)/.2);return b.veil;
  }
  // So does any car that parks itself in front of yours or has the camera inside it. In a film it is whatever drives past within a step of the glass.
  screen(b:Body,c:Vehicle,dt:number){
    const {x,y,z}=c,{kind,spots,tall,r}=specs[c.model],a=this.lens,h=this.hero,u=a.x-x,w=a.z-z,s=Math.sin(c.yaw),k=Math.cos(c.yaw),room=r+(this.free?1.4:.5),over=Math.abs(u*k-w*s)<room&&Math.abs(u*s+w*k)<spots[spots.length-1]+room&&a.y>y-.5&&a.y<y+tall+1;
    if(this.free||over){b.veil=clamp(b.veil+(over&&(!this.free||kind==="car"&&Math.hypot(c.vx,c.vz)>1)?dt:-dt)/.07);return b.veil}
    // Nor does the one he is standing beside hide him.
    const p=h.x-x,q=h.z-z;let from=0,to=1;for(const [i,j,m] of [[u*k-w*s,p*k-q*s,r],[u*s+w*k,p*s+q*k,spots[spots.length-1]+r],[a.y-y-tall/2,h.y+1.1-y-tall/2,tall/2]]){const g=[(-m-i)/(j-i||1e-6),(m-i)/(j-i||1e-6)];from=Math.max(from,Math.min(...g));to=Math.min(to,Math.max(...g))}
    const dx=h.x-a.x,dz=h.z-a.z,far=Math.hypot(dx,dz)||1,on=((x-a.x)*dx+(z-a.z)*dz)/far,off=Math.abs((x-a.x)*dz-(z-a.z)*dx)/far;
    b.veil=clamp(b.veil+(from<to||off<1.9&&on>-2.5&&on<far-2&&Math.abs(y-h.y)<2.6?dt:-dt)/.2);return b.veil;
  }
  // Everyone in range is posed, placed and handed to one draw per outfit.
  update(town:Town,eye:T.PerspectiveCamera,dt:number,time:number,calm:boolean,seen=true){
    this.built=0;this.due=false;if(++this.asked%600===30)this.fetch();
    this.cuts=town.story.cuts;const {game}=town,h=game.hero,at=this.lens.copy(eye.position),look=eye.getWorldDirection(ahead),far=this.small?62:105,wheels=this.small?150:260;this.hero=h;this.slow=Math.hypot(h.x-this.last[0],h.z-this.last[1])<9*dt;this.last=[h.x,h.z];this.zoom=Math.tan(eye.fov*Math.PI/360)*1.9;
    const shown=(x:number,y:number,z:number,d:number,r:number)=>{const dx=x-at.x,dy=y-at.y,dz=z-at.z;return d<20||dx*look.x+dy*look.y+dz*look.z>-r};
    // Whoever has the line is where everybody looks.
    this.papers=0;this.gifts=[];for(const [n,p] of game.sets){const what=n==="clue"?"envelope":n==="account"||n==="pads"?n:n.startsWith("torch")?"torch":undefined;if(what)this.gifts.push([what,p])}
    const line=town.story.line;this.leads=[{who:"zip",x:h.x,y:h.y+1.5,z:h.z}];for(const a of game.actors)if(a.fixed&&this.acting&&(a.x-at.x)**2+(a.z-at.z)**2<900)this.leads.push({who:a.id,x:a.x,y:a.y+1.5*this.tall(a),z:a.z});
    this.voice=line&&this.leads.find(o=>o.who===(line.who==="max"?"zip":line.who));
    const seats=new Set<string>();for(const c of game.cars)for(const id of [c.driver,c.mate])if(id)seats.add(id);
    this.plated="";if(this.jacket!==town.look){this.jacket=town.look;kits.zip[0]=looks[town.look];this.bodies.get("zip")?.p.set(this.kit("zip","zip"))}
    for(const c of game.cars){
      const d=Math.hypot(c.x-at.x,c.y-at.y,c.z-at.z);if(d>wheels||!shown(c.x,c.y,c.z,d,8)||this.waits(c.model,d))continue;
      this.machine(c,game,dt,time,calm,d);
    }
    for(let i=0;i<game.actors.length;i++){
      const a=game.actors[i];if(seats.has(a.id))continue;
      const d=Math.hypot(a.x-at.x,a.z-at.z);if(d>far&&!a.fixed||d>170||!shown(a.x,a.y,a.z,d,3))continue;
      const name=this.closer(a.id,this.dress(a.id,a.kind,a.hold),d);if(this.waits(name,d))continue;const b=this.body(a.id,name,()=>this.kit(a.id,a.kind));b.near=d;
      b.fresh+=dt;if(d<34||(game.tick+i)%3===0||!b.key){this.act(a,b,game,b.fresh,time,calm);b.fresh=0}
      place(m,a.x,a.y-(a.y<-.9?.05:0),a.z,a.yaw,b.tilt,0,.9,b.lift,this.tall(a));
      const veil=d<14||b.veil?this.veil(b,a.x,a.y,a.z,dt):0;this.crew(name)?.add(b.p,m,d<48,veil,this.far(d));if(a.state!=="down")this.held(b,a.id,a.clip,b.gift??a.hold??b.habit,m,dt,d<30,veil);
    }
    // In somebody else's car he has been drawn already, and one body cannot sit and stand at once.
    this.people?.begin(eye);if(h.state!=="ride"&&!seats.has("max")&&!this.people?.hero(town,dt,time,calm,seen))this.zip(town,dt,time,calm,seen);this.people?.end();
    for(const [id,c] of this.crews){
      c.end();const {over}=c;if(!over)continue;c.over=0;
      // Nobody in the story is ever left out for want of a costume.
      if(this.acting?.cast[id])console.error("Not enough room for "+id+": "+c.max+" copies, "+(c.max+over)+" wanted");this.reserve({[id]:Math.max(c.max+over,c.max*2)});
    }
  }
  far(d:number){return d*this.zoom>(this.small?4.5:6)}
  tall(a:Actor){return a.size??build[a.id]??(a.kind==="kid"?.74:.95+(hash(a.id)%9)*.012)}
  // What is in the hand goes where the hand went.
  held(b:Body,id:string,clip:Clip|undefined,hold:string|undefined,at:T.Matrix4,dt:number,near:boolean,veil=0){
    const a=this.acting;if(!a)return;for(const h of [hold??(clip==="phone"?clip:undefined),clip==="write"&&hold!=="pen"?"pen":undefined] as const)if(h){const name=a.prop(h),c=this.crew(name);if(c){const g=this.body(id+name,name);const to=a.carried(b.p,h,at,dt,g.p,this.free?this.lens:undefined);c.add(g.p,to,near,veil,near&&this.far(b.near));if(a.sheets[h]&&veil<.5){const o=this.pages[this.papers++]??=({hold:h,at:new T.Matrix4(),lit:true});o.hold=h;o.at.copy(to);o.lit=!!this.given(to.elements[12],to.elements[14],1.2)?.[1].on}}}
  }
  // Whoever stands where a torch shines from has it in his hand, and whoever stands at the long invoice is holding it.
  given(x:number,z:number,r=.6){return this.gifts.find(([,p])=>Math.abs(p.x-x)<r&&Math.abs(p.z-z)<r)}
  // Where a pair of eyes should be: on whoever is speaking, or else on somebody close by.
  eyes(who:string,x:number,y:number,z:number,yaw:number,talks:boolean,dt:number,t:number,calm:boolean,asleep=false){
    const f=this.faces,v=this.voice;Object.assign(f,{who,x,y,z,yaw,talks,dt,t,calm,asleep,to:undefined});if(!this.acting)return;
    if(v&&v.who!==who&&(v.x-x)**2+(v.z-z)**2<260){f.to=v;return}
    let best=talks?120:30;for(const o of this.leads){const d=(o.x-x)**2+(o.z-z)**2;if(o.who!==who&&d<best){best=d;f.to=o}}
  }
  // Wheels, springs and hulls, then whoever is sitting on them.
  machine(c:Vehicle,game:Game,dt:number,time:number,calm:boolean,d:number){
    const own=c.id===game.hero.ride,spec=specs[c.model],b=this.body(c.id,c.model,()=>({body:c.color,scarf:"#ff4a48"})),p=b.p,f=c.vx*Math.sin(c.yaw)+c.vz*Math.cos(c.yaw),wet=spec.kind==="boat",bike=spec.kind==="bike",car=spec.kind==="car",live=!calm&&spec.kind!=="plane"&&d<70,u=p.sus;
    if(p.lastKit[0]!==c.color)p.set({body:c.color,scarf:p.lastKit[1]});
    // Past a certain speed spokes only blur, so the eye is given a slower wheel.
    b.travel+=clamp(f,-13,13)*dt;
    if(live)p.settle(c,dt,bike?1.1:wet?1.7:clamp(spec.mass,.6,2.4),c.ground);
    const heave=live?u.heave*(wet?1.6:1):0,dive=live?u.dive*(bike?.8:wet?.9:1.5):0,lean=live&&!bike?u.lean*(wet?-1.4:1.5):0,sway=car?.085*Math.tanh((c.roll+lean)/.085):c.roll+lean;
    const steer=clamp(c.spin*(bike?.11:.24),-.5,.5);
    if(d<70)this.roll(b,mounts[c.model],steer,heave,dive,car?sway:lean,c.driver?time:0);
    const idle=wet?clamp(1-Math.abs(f)/12):0,bob=wet&&!calm?Math.sin(time*1.3+c.home.x)*.09*(.35+idle*.65):0,chop=wet&&!calm&&c.ground?clamp(Math.abs(f)/30)*Math.sin(time*9.5+c.home.z)*.022:0;
    place(m,c.x,c.y+bob+heave+(c.wheel?Math.max(0,Math.sin(-c.pitch))*.6:0),c.z,c.yaw,c.pitch-dive+chop,sway+(calm?0:idle*Math.sin(time*1.1+c.home.z)*.035),spec.kind==="plane"?1.5:0);
    // A closed car only has people in it when they are people we know.
    const open=mounts[c.model],mount=open??((own||c.mate||named.has(c.driver))&&d<60?this.acting?.seats[c.model]:undefined);
    this.screened=own||d>16&&!b.veil?0:this.free&&mount?0:this.screen(b,c,dt);this.crew(c.model)?.add(p,m,d<60,this.screened||(mount&&!open?-1:0));
    if(own){const [y,z,wide,tilt]=badges[c.model];this.plated=c.model;this.badge.multiplyMatrices(m,n.compose(v.set(0,y,z),q.setFromEuler(e.set(tilt,Math.PI,0,"XYZ")),s.setScalar(wide)))}
    if(!mount||!own&&d>90)return;
    if(!open){const g=this.body(c.id+"cabin","prop:cabin");g.p.rotate("Helm",0,0,-steer*2.4);const room=this.acting!.seats[c.model],trim=g.p.byName.get("Trim")!,u=room.up,[mid,half]=room.well??[0,.8];trim.at.y=room.belt-mount.seat[1];trim.at.z=mid-mount.seat[2];g.p.byName.get("Dash")!.at.y=u;g.p.byName.get("Helm")!.at.y=.2-u*.4;g.p.update();g.p.byName.get("Seats")!.transform.scale(s.setScalar(room.size**1.6));trim.transform.scale(s.set(1,room.well?(room.belt-.225)/.63:.03,half));const car=this.crew(c.model);if(car)this.acting!.glaze(car,this.light,room,!this.free&&(this.lens.x-c.x)*Math.sin(c.yaw)+(this.lens.z-c.z)*Math.cos(c.yaw)<-2.4);this.crew("prop:cabin")?.add(g.p,n.copy(m).multiply(k.makeTranslation(0,mount.seat[1],mount.seat[2])),d<30,this.screened||-2)}
    // The seats move with the car, and `m` is needed again for the next one.
    seat.copy(m);if(c.driver)this.rider(c,seat,own,f,p,game,dt,time,calm,d,mount,steer,false);if(c.mate)this.rider(c,seat,own,f,p,game,dt,time,calm,d,mount,steer,true);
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
  rider(c:Vehicle,at:T.Matrix4,own:boolean,f:number,ride:Puppet,game:Game,dt:number,time:number,calm:boolean,d:number,mount:Mount,steer:number,mate:boolean){
    const h=game.hero,bike=specs[c.model].kind==="bike"||c.model==="jetski",pedal=c.model==="bmx",who=(mate?c.mate:c.driver)!,me=own&&!mate||who==="max",actor=me?game.zip:game.actor(who),known=me||actor&&(named.has(who)||mate),kind=me?"zip":known?this.dress(who,actor!.kind):outfits[who]?who:["surfer","dancer","tourist","suit","skater","foodie"][hash(c.id)%6];
    const worn=me||known&&named.has(who)?kind:this.closer(me?"zip":known?who:"rider:"+c.id+kind,kind,d);if(!own&&this.waits(worn,d))return;
    // The other seat: beside the driver, or behind on anything with a saddle.
    const b=this.body(me?"zip":known?who:"rider:"+c.id+kind,worn,()=>this.kit(me?"zip":known?who:named.has(kind)?kind:c.id,known&&actor&&!me?actor.kind:kind)),p=pose,B=b.bones,t=time+b.seed,back=mate&&!mount.seat[0],fit="size" in mount?mount.size as number:1,ox=mate?mount.stand?.42:-mount.seat[0]:mount.seat[0],oy=mount.seat[1]-this.hip(b)*fit+(back?c.model==="plane"?.2:.05:0),oz=mount.seat[2]-(back&&!mount.stand?c.model==="plane"?.95:.44:0);
    // Low roofs fit people a touch smaller.
    n.multiplyMatrices(at,k.makeTranslation(ox,oy,oz)).scale(v.setScalar(fit));
    if(d<45||own||!b.key){
      const cut=this.free&&b.cut!==this.cuts;if(cut)b.sway=b.kick=0;const gain=calm||cut?0:clamp((f-b.was)/Math.max(dt,.004),-40,40);b.was=f;b.kick+=((-gain*.0075-b.sway)*120-b.kick*11)*dt;b.sway=calm?0:clamp(b.sway+b.kick*dt,-.3,.35);
      const fast=clamp(f/specs[c.model].top),lean=mount.lean+(bike?fast*.34:0),air=!c.ground&&c.air>.35&&!calm,free=air&&c.air>.55&&own&&bike,slide=clamp(c.spin*fast*.5,-1,1);
      this.fit(b);p.start();
      if(mount.stand){stand(p,t,{calm:true});p.shift(0,-.07-Math.abs(b.sway)*.2,-.02);p.plant(.1,.1);p.set(0,.08-b.sway*.5);p.set(1,.1+fast*.1-b.sway*.8,0,slide*.12);p.set(2,-.1)}
      else{
        p.shift(bike?slide*.13:0,bike?(air?.13:0)+(pedal&&f>7&&own?.05:0):0,bike?-.06*fast-(air?.08:0):0);
        p.set(0,lean*.5-b.sway*.25,0,bike?-slide*.1:0);p.set(1,lean*.55-b.sway+(bike&&!calm?.02*Math.sin(t*2):0),-slide*.12,-slide*.14);p.set(2,-lean*(bike?.95:.7)+b.sway*.5,clamp(slide*.5,-.5,.5),slide*.12);
      }
      // Down below the glass, chin on the chest.
      const low=c.low?.[+mate];if(low){p.shift(0,-.46*low,.1*low);p.add(1,.42*low);p.add(2,-.2*low)}
      // A rival keeps checking who is behind him.
      const rival=who==="skeet",mark=rival?wrap(Math.atan2(h.x-c.x,h.z-c.z)-c.yaw):0;
      if(rival&&Math.hypot(h.x-c.x,h.z-c.z)<60&&Math.sin(t*1.3)>-.2){const y=Math.abs(mark)<1.2?mark:Math.sign(mark)*2.3;p.add(1,0,y*.32);p.add(2,-.1,y*.5)}
      const talks=!!actor&&actor.said>game.time,tall=h.y+1;this.eyes(me?"zip":who,n.elements[12],tall,n.elements[14],c.yaw,talks,dt,t,calm);
      if(this.faces.to)this.faces.to={x:this.faces.to.x+Math.sin(c.yaw)*(mate?.6:9),y:tall,z:this.faces.to.z+Math.cos(c.yaw)*(mate?.6:9)};
      if(mate)this.acting?.ride(p,b.p,{who:kind,hold:actor&&"hold" in actor?actor.hold as Hold|undefined:undefined,t,dt,calm,talks,size:1,go:Math.abs(f)},slide,b.sway,back);else this.acting?.grip(b.p,1.25,dt);
      this.finish(b,mate?"mate":bike?"ride":"drive",dt,.22,calm);
      const [gx,gy,gz]=mount.hands,[fx,fy,fz]=mount.feet,column=ride.byName.get("Fork")??ride.byName.get("Helm")??still,{at:pivot,transform:turned}=column,wide=bike?0:ox,wheel=column===still?steer*2.4:0;
      for(const i of [-1,1]){
        const arm=i<0?6:12,leg=i<0?3:9,raise=free&&i<0;
        if(mate){if(back&&!mount.stand){v.set(i*.17,this.hip(b)+.16,.3);pole.set(i,-.2,-.6);reach(B[1],B[arm],B[arm+1],B[arm+2],.23,v,pole,false,-1.2)}}
        else if(raise){v.set(i*.55,2.25+.08*Math.sin(t*11),-.05+.15*Math.sin(t*9));pole.set(i,0,-.6)}
        else{v.set(wide+i*gx*Math.cos(wheel)-pivot.x,gy-i*gx*Math.sin(wheel)-pivot.y,gz-pivot.z).applyMatrix4(turned);v.x-=ox;v.y-=oy-.03;v.z-=oz+.075;v.divideScalar(fit);pole.set(i*(bike?.9:.55),-.7,-.35)}
        if(!mate)reach(B[1],B[arm],B[arm+1],B[arm+2],.23,v,pole,false,raise?-2.4:bike?-1.25:-1.05);
        if(mount.stand)continue;
        const crank=b.travel*1.5+(i<0?0:Math.PI);
        v.set(i*fx+(bike?0:ox)-ox,fy-oy+.1+(pedal?Math.cos(crank)*.15:0)+(free?.1:0),fz-oz-.05+(pedal?Math.sin(crank)*.15:0)-(free?.22:0)).divideScalar(fit);pole.set(i*(bike?.42:.12),.35,1);
        reach(B[0],B[leg],B[leg+1],B[leg+2],-B[leg+2].at.y,v,pole,true,bike?.12:-.5);
      }
      this.trim(b,f,time,rival);
    }
    if(mate&&actor&&"hold" in actor)this.held(b,who,undefined,actor.hold as Hold|undefined,n,dt,d<30);
    this.crew(worn)?.add(b.p,n,d<60,"up" in mount?-2:own||d>14&&!b.veil?0:Math.max(this.screened,this.veil(b,n.elements[12],n.elements[13],n.elements[14],dt)),this.far(d));
  }
  hip(b:Body){return b.p.data.joints[1].offset[1]}
  fit(b:Body){pose.thigh=-b.bones[4].at.y;pose.shin=-b.bones[5].at.y;pose.hip=this.hip(b);pose.ankle=pose.hip-pose.thigh-pose.shin}
  // A change of pose keeps the old one's offset and lets it die away, so nothing ever snaps. Except across a cut, where nobody may see him arrive.
  finish(b:Body,key:string,dt:number,ease:number,calm:boolean){
    const a=pose.a,cut=this.free&&b.cut!==this.cuts;b.cut=this.cuts;if(cut)b.fade=0;
    if(b.key!==key){if(b.key&&!calm&&!cut){for(let i=0;i<width;i++){const o=b.out[i]-a[i];b.off[i]=i<45?wrap(o):o}b.fade=1;b.ease=ease}b.key=key}
    else if(b.fade>0)b.fade=Math.max(0,b.fade-dt/b.ease);
    if(b.fade>0){const w=smooth(b.fade);for(let i=0;i<width;i++)a[i]+=b.off[i]*w}
    b.out.set(a);
    for(let i=0;i<15;i++)b.bones[i].q.setFromEuler(e.set(a[i*3],a[i*3+1],a[i*3+2],"XYZ"));
    b.bones[0].at.set(a[45],this.hip(b)+a[46],a[47]);this.acting?.face(b.p,this.faces);b.p.update();
  }
  // Things that follow the body: ponytail, skirt, box, fists and whatever is in hand.
  trim(b:Body,speed:number,time:number,parcel=false){
    const j=b.p.byName,a=b.out,tail=j.get("Tail"),skirt=j.get("Skirt"),phone=j.get("Phone"),loot=j.get("Parcel"),fast=Math.abs(speed),t=time+b.seed;
    if(tail){tail.q.setFromEuler(e.set(clamp(.1+fast*.085+a[6]*-.5-a[3]*.5,.02,1.35)+(fast>1?.13:.03)*Math.sin(t*(fast>1?12:1.8)),0,.1*Math.sin(t*(fast>1?6:1.1)),"XYZ"));tail.transform.compose(tail.at,tail.q,s.set(1,1,1)).premultiply(b.bones[2].transform)}
    if(skirt){const l=-a[9],r=-a[27],open=Math.abs(l-r);skirt.q.setFromEuler(e.set(-(l+r)*.32,0,0,"XYZ"));skirt.transform.compose(skirt.at,skirt.q,s.set(1+open*.05,1-open*.05,1+open*.62)).premultiply(b.bones[0].transform)}
    if(phone&&!b.phone)phone.transform.scale(s.setScalar(0));if(loot&&!parcel)loot.transform.scale(s.setScalar(0));
    if(a[48]!==1)b.bones[8].transform.scale(s.setScalar(a[48]));if(a[49]!==1)b.bones[14].transform.scale(s.setScalar(a[49]));
    this.acting?.follow(b.p,clamp(fast*.05,0,.45)+(fast>1?.05*Math.sin(t*9):.012*Math.sin(t*1.3)));
  }
  act(a:Actor,b:Body,game:Game,dt:number,time:number,calm:boolean){
    const p=pose,go=Math.hypot(a.vx,a.vz),t=time+b.seed,kind=named.has(a.id)||b.p.data===this.data.get(face(a.id))?face(a.id):a.kind,g=gaits[kind]??{},h=game.hero,state=a.state as string,odd=Math.floor(b.seed*9),said=a.said>game.time;
    this.fit(b);p.start();b.phase=(b.phase+dt*strides(go,b.size,g.stride))%1;b.phone=state==="film"||kind==="suit"||kind==="influencer";
    const down=state==="down",flying=down&&Math.abs(a.vy)>.4,rising=down&&a.until-game.time<.42;
    if(flying){b.tilt-=a.spin*dt;b.lift=.9}else if(down&&!rising){b.tilt+=wrap(-1.52-b.tilt)*Math.min(1,dt*15);b.lift+=(.2-b.lift)*Math.min(1,dt*15)}else{b.tilt+=wrap(-b.tilt)*Math.min(1,dt*8);b.lift+=(.9-b.lift)*Math.min(1,dt*9);if(Math.abs(b.tilt)<.01){b.tilt=0;b.lift=.9}}
    // Up close a phone is a thing in a hand, and so are lunch and the end of the world.
    const own=this.acting,near=!!own&&b.p.byName.has("Jaw"),films=near&&state==="film"&&!a.hold,given=near&&(a.fixed||a.role==="pads")&&this.gifts.length&&(!a.hold||a.hold==="pen")?this.given(a.x,a.z):undefined,gift=b.gift=given?.[0],hold=films?"film" as const:gift??a.hold,plays=own&&!down&&a.y>-.9&&(a.clip||hold||state==="still"&&own.knows(kind)),cue={who:kind,clip:a.clip,hold,t,dt,calm,talks:said,size:this.tall(a),go,up:given?.[1].t,film:this.free};
    b.habit=films?"film":near&&!plays&&own.habits[kind]&&!down&&a.y>-.9&&!["flee","fight","cower","cheer","greet"].includes(state)?kind:undefined;
    this.eyes(a.id,a.x,a.y+1.5*cue.size,a.z,a.yaw,said,dt,t,calm,down);if(!plays)own?.grip(b.p,state==="fight"?1.4:go>3?.9:.4,dt);
    let key=kind,ease=.24;
    if(a.y<-.9&&!down){swim(p,t,clamp(go/2));key="swim"}
    else if(rising){p.shift(0,-.4);p.plant(.12,.06);p.set(1,.5);p.arms(.6,.3,.8);key="rise"}
    else if(down){sprawl(p,t,flying);key=flying?"fly":"lie";ease=.12}
    else if(go>.35){
      walk(p,b.phase,go,calm?{}:g);key="go"+state;
      if(state==="flee"){if(!calm)flail(p,t,odd);p.shift(0,-.02)}else if(state==="fight"){p.arm(-1,1.05,.22,2.05,.3);p.arm(1,.95,.24,2,.25)}else if(state==="film")film(p,t);else if(said&&!carry[kind]){const u=Math.sin(t*5.3);p.arm(1,.75+.25*u,.25,1.4+.3*u)}else carry[kind]?.(p,t,b.phase);
      if(plays)key+=own.play(p,b.p,cue);
      this.glance(a,b,h,dt,.8);
    }else if(plays){key=own.play(p,b.p,cue);ease=.38}
    else if(state==="fight"){boxing(p,t,a.swing);key="fight";ease=.12}
    else if(state==="cower"){cower(p,calm?0:t);key="cower"}
    else{
      stand(p,t,{stoop:g.stoop,calm});const turn=Math.floor(t/(phase[kind]??5));
      if(state==="film"){p.shift(0,-.06);p.plant(.1,.08);film(p,calm?0:t);key="film"}
      else if(calm)key="calm";
      else if(state==="greet"){greet(p,t,odd);key="greet"}
      else if(state==="cheer"){cheer(p,t,odd);key="cheer"}
      else if(said||state==="chat"){(speech[kind]??talk)(p,t);key+="says"}
      else if(acts[kind]&&!this.free){acts[kind](p,t,turn);key+=turn}
      this.glance(a,b,h,dt,kind==="gym"||kind==="dancer"||kind==="yogi"?.25:1);
    }
    if(b.habit&&!films)own?.wield(p,b.p,cue);
    this.finish(b,key,dt,ease,calm);this.trim(b,go,time,a.id==="skeet"&&!down);
  }
  // Eyes find the courier long before the body bothers to turn.
  glance(a:Actor,b:Body,h:Hero,dt:number,much:number){
    const dx=h.x-a.x,dz=h.z-a.z,off=wrap(Math.atan2(dx,dz)-a.yaw),want=dx*dx+dz*dz<90&&Math.abs(off)<1.9?clamp(off,-1.05,1.05)*much:0;
    b.gaze+=(want-b.gaze)*Math.min(1,dt*7);pose.a[7]=mix(pose.a[7],b.gaze,Math.min(1,Math.abs(b.gaze)*3));
  }
  zip({game,bowl}:Town,dt:number,time:number,calm:boolean,seen:boolean){
    const h=game.hero,b=this.body("zip","zip",()=>this.kit("zip","zip")),p=pose,go=Math.hypot(h.vx,h.vz),air=!h.ground&&h.state==="foot",was=this.was,step=Math.max(dt,.004);
    this.fit(b);p.start();
    const lead=calm?0:clamp((go-was.v)/step*.0065,-.24,.2);was.v=go;this.lean+=(lead-this.lean)*Math.min(1,dt*10);
    const turn=wrap(h.yaw-was.yaw)/step;was.yaw=h.yaw;this.bank+=((calm?0:clamp(-turn*go*.0036,-.3,.3))-this.bank)*Math.min(1,dt*9);
    b.phase=(b.phase+dt*(air?.3:strides(go,b.size)))%1;
    if(this.squash<.95&&h.ground)b.thud=Math.max(b.thud,clamp((1-this.squash)*2.9));b.thud=Math.max(0,b.thud-dt*4.6);
    let key="idle",ease=.17,pitch=this.lean,roll=this.bank,pivot=.88,lift=.88,y=h.y;
    if(h.state==="swim"){
      const kick=clamp(go/3);b.gaze+=(kick-b.gaze)*Math.min(1,dt*6);swim(p,time*(go>5?1.35:1),b.gaze);key="swim";pitch=1.36*b.gaze;y+=mix(-.34,-.02,b.gaze)+(calm?0:Math.sin(time*2.2)*.045);roll=0;pivot=lift=1;ease=.25;
    }else if(h.state==="chute"){hang(p,calm?0:time,go);key="chute";ease=.3;pivot=lift=2;pitch=clamp(go*.022,0,.3)+(calm?0:Math.sin(time*1.6)*.05);roll=this.bank*1.6+(calm?0:Math.sin(time*1.1)*.05)}
    else if(h.state==="tumble"){tuck(p);key="tumble";ease=.1;b.tilt=h.roll;b.lift+=(.5-b.lift)*Math.min(1,dt*12);roll=0}
    else{
      const strike=h.swing>0?1-h.swing/.32:-1;
      const own=this.acting,said=game.zip.said>game.time,cue={who:"zip",clip:h.clip,hold:h.hold,t:time,dt,calm,talks:said,size:1,go,film:this.free};
      if(air||strike>=0||go>.6&&!h.clip&&!h.hold)own?.grip(b.p,strike>=0?1.45:go>3?1:.4,dt);
      // Falling far, he lies on the air with everything spread out.
      if(air){leap(p,h.vy,b.phase<.5?1:-1,h.air,time);pitch+=1.12*clamp((-h.vy-14)/12);key="air"+(b.phase<.5);ease=.12}
      else if(go>.6){walk(p,b.phase,go);key="run";if(own&&(h.clip||h.hold||said))key+=own.play(p,b.p,cue)}
      else if(own&&strike<0&&(h.clip||h.hold||said)){key=own.play(p,b.p,cue);ease=.35;b.rest=0}
      else if(bowl&&bowl.phase!=="over"&&strike<0){stand(p,time,{calm:true});p.arm(1,bowl.phase==="power"?-1.1*bowl.power:.75,.1,.35);p.add(1,.22);key="bowl"+bowl.phase;b.rest=0}
      else{
        if(own&&b.rest>1.1){key=own.play(p,b.p,cue);ease=.45}else stand(p,time,{calm});b.rest+=dt;
        if(!calm&&!this.free&&b.rest>9&&b.rest%13>8){const i=Math.floor(b.rest/13)%4;key+=i;own?.grip(b.p,i===1?.9:.3,dt);if(i===0){for(const w of [-1,1])p.arm(w,.95,.12,2.25,-.12);p.shift(0,.02*Math.max(0,Math.sin(time*7)))}else if(i===1){p.arm(1,.85,.1,1.85,.75);p.look(-.1,.36)}else if(i===2){p.arms(2.75,.3,1.2);p.add(1,-.22);p.look(0,-.2)}else{p.arm(1,-.42,.78,1.55,.9);p.arm(-1,-.42,.78,1.55,.9)}}
      }
      if(go>.6||air||strike>=0)b.rest=0;
      if(b.thud>0&&!air)squash(p,b.thud*(go>6?.45:1));
      if(strike>=0){punch(p,strike,h.combo?1:-1,go>6||air);key="hit"+h.combo;ease=.09;pitch*=.4}
      b.gaze=0;
    }
    if(h.state!=="tumble"){b.tilt+=wrap(-b.tilt)*Math.min(1,dt*12);b.lift+=(.88-b.lift)*Math.min(1,dt*10);if(b.lift<.87)lift=Math.min(lift,b.lift)}else lift=b.lift;
    this.eyes("zip",h.x,h.y+1.5,h.z,h.yaw,game.zip.said>game.time,dt,time,calm);this.finish(b,key,dt,ease,calm);this.trim(b,h.state==="foot"?go:0,time);
    place(m,h.x,y,h.z,h.yaw,pitch+b.tilt,roll,pivot,lift);
    if(this.squash!==1){const w=mix(1,this.squash,.6);m.multiply(k.makeScale(1/Math.sqrt(w),w,1/Math.sqrt(w)))}
    if(seen){this.crew("zip")!.add(b.p,m);if(h.state==="foot")this.held(b,"zip",h.clip,h.hold,m,dt,true)}
  }
  dispose(){for(const c of this.crews.values())c.dispose();this.group.removeFromParent()}
}
