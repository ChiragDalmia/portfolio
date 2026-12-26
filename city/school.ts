import type { Loose,Vehicle } from "./game.ts";
import type { Menu,Row } from "./menu.ts";
import { gates,lane,up } from "./rooms.ts";
import { offset,type Point } from "./spatial.ts";
import type { Spot,Town } from "./town.ts";

// Safe Enough. Three tests, three certificates, and better work for whoever has them.
export type Cert="labels"|"cones"|"course";
export const certs:Record<Cert,[title:string,opens:string]>={labels:["Hazard labels","Hazardous courier loads that pay more"],cones:["Cone course","Executive taxi fares and quicker car recoveries"],course:["Course builder","Trained staff who sell a fifth more"]};
export const facts:[string,string][]=[["Days since the last incident","0"],["Cones lost","1,204"],["Cones found","3"]];
export const bays=["Flammable","Corrosive","Gas under pressure","Toxic"];
// What is chalked on each drum. Its bay is its number, four at a time.
export const load=["Gasoline","Battery acid","Laughing gas","Rat poison","Paint thinner","Drain cleaner","Welding gas","Weed killer"];
const tints=["#e8584a","#9a6be0","#8ccf5a","#ffb52e"];
export const steps=["Enrolment","Identity","Training","Attendance","Assessment","Issuance","Verification"];
const clues=["A learner signs up","Prove who is learning","Take the course","Show who turned up","Check what they know","Give out the credential","An employer checks it"];
export const limits={labels:60,cones:26};
export const half=3,slip=5,rule="Follow the white line through every gate. Two cones is the most you may touch.";
export type News="pick"|"throw"|"right"|"wrong"|"slow"|"gate"|"miss"|"cone"|"again"|"pass";
export type Loss="late"|"hit"|"out";
// A mission may borrow a test. It hears every move as it is made, with the number of the drum, bay, gate, cone or step, and brings its own words.
// It ends in `last`: ok is true once it is passed. Until then a lost take starts again by itself.
export type Dress={hear?:(news:News,n:number)=>void;
  // What it says when a take is lost, by the reason, and `n` counts them.
  lost?:(why:Loss,n:number)=>[title:string,text:string];
  // The label test somewhere other than the classroom.
  field?:{y:number;yaw:number;drums:Point[];bays:Point[]};
  // The course builder: its name, what it asks for step n, and the last button.
  title?:string;ask?:(n:number,left:number)=>string;launch?:string};
// A drum can stand in a set's place too, where the picture shows what is written on it: `t` is how far it has tipped over, `on` that it has its label.
type Drum=Loose&{is:number;done:boolean;t:number;on:boolean;born:number;busy:boolean;home:Point};
type Cone=Loose&{gate:number;down:boolean;base:number};
export class School {
  town:Town;now:""|Cert="";time=0;drums:Drum[]=[];held?:Drum;wrong=0;gate=0;hits=0;row:string[]=[];cones:Cone[]=[];car?:Vehicle;last={id:"",ok:false,at:-1};by:Dress={};tries=0;going=false;over=0;idle=0;y=up;
  constructor(town:Town){this.town=town}
  // After three lost takes of the cone course there is room for one more cone and five more seconds, and after six for plenty.
  get most(){return this.tries<3?2:this.tries<6?3:5}
  get limit(){return this.now==="cones"?limits.cones+this.most*5-10:limits.labels}
  get left(){return this.now==="labels"||this.now==="cones"?Math.max(0,Math.ceil(this.limit-this.time)):-1}
  get todo(){
    if(this.now==="labels")return this.held?"Carry the "+load[this.held.is].toLowerCase()+" to its bay":"Sort the drums: "+this.drums.filter(d=>d.on).length+" of "+load.length;
    if(this.now==="cones")return "Gate "+Math.min(gates.length,this.gate+1)+" of "+gates.length+", cones hit "+this.hits+" of "+this.most;
    return "";
  }
  get goal():Point|undefined{
    const {room,game:{hero:h}}=this.town;if(this.now==="cones")return room&&room.at(...gates[Math.min(this.gate,gates.length-1)]);
    if(this.now==="labels"&&!this.held){const d=this.drums.filter(d=>!d.on&&!d.busy).sort((a,b)=>Math.hypot(a.x-h.x,a.z-h.z)-Math.hypot(b.x-h.x,b.z-h.z))[0];return d&&{x:d.x,z:d.z}}
  }
  hear(news:News,n=0){this.idle=0;this.by.hear?.(news,n)}
  item<T extends object>(kind:Loose["kind"],p:Point,tint:string,size:number,more:T,y=this.y):Loose&T{const o={kind,x:p.x,z:p.z,y,yaw:0,size,tint,vx:0,vy:0,vz:0,spin:0,tilt:0,gone:1e12,...more} as unknown as Loose&T;o.at=o;return o}
  menu():Menu{
    const t=this.town,row=(c:Cert,act:()=>void):Row=>({text:certs[c][0],value:t.certs.has(c)?"Passed":"",note:certs[c][1],act});
    return {title:"Safe Enough",text:"Training and certificates for people who drive near other people. Pass a test and better work opens up.",facts,rows:[row("labels",()=>this.labels()),row("cones",()=>this.drive()),row("course",()=>this.build()),{text:"Leave",act:()=>t.close()}]};
  }
  // A test begins, or begins again.
  open(c:Cert,by:Dress,again=false){this.town.close();this.clear();this.now=c;this.by=by;this.time=this.wrong=this.gate=this.hits=this.over=this.idle=0;this.going=false;if(!again)this.tries=0;this.town.game.emit("start",this.town.game.hero,.8,again?"retry":"test")}
  // Read what is written on a drum, then carry or throw it to the right bay.
  labels(by:Dress={},again=false){
    const t=this.town,g=t.game,r=t.room,f=by.field;if(!f&&!r)return;this.open("labels",by,again);this.y=f?.y??up;const order=load.map((_,i)=>i).sort(()=>g.rng()-.5);
    this.drums=order.map((is,i)=>{const home=f?f.drums[i]:r!.mark("drum"+i);return this.item("drum",home,"#c8d2d8",1.05,{is,done:false,t:0,on:false,born:g.time,busy:false,home})});for(const d of this.drums)d.yaw=f?.yaw??r!.yaw;
    // The film crew's own drums have writing on them. Without them, plain ones do.
    if(f)for(const d of this.drums)g.sets.set("drum"+d.is,d);if(!f||!t.story.sets.drum0)g.items.push(...this.drums);if(!again)t.tell("Read each drum and take it to the bay it belongs in. You can carry it, or throw it.");
  }
  bay(i:number):Point{return this.by.field?.bays[i]??this.town.room!.mark("bay"+i)}
  // Which bay this is standing in.
  inside(p:Point,r:number){return [0,1,2,3].findIndex(i=>{const b=this.bay(i);return Math.hypot(b.x-p.x,b.z-p.z)<r})}
  drop(bay:number,d=this.held!){
    const t=this.town,g=t.game,p=this.bay(bay),n=this.drums.filter(o=>o.on&&o.is%4===bay).length;this.free();
    if(d.is%4!==bay){
      // It comes straight back out, all the way to where it stood.
      this.wrong++;this.time+=slip;const y=this.y+.4,go=.9;Object.assign(d,{x:p.x,z:p.z,y,vy:11*go-.4/go,vx:(d.home.x-p.x)/go,vz:(d.home.z-p.z)/go,spin:14,busy:true});g.emit("blast",{...p,y:this.y+.3},.3,"small");
      t.tell(load[d.is]+" is not "+bays[bay].toLowerCase()+". "+slip+" seconds gone.");this.hear("wrong",bay);return;
    }
    Object.assign(d,{...offset(p,this.by.field?.yaw??t.room!.yaw,(n-.5)*.95,0),y:this.y+.5,vx:0,vz:0,vy:2,spin:0,t:0,tilt:0,on:true,done:true,busy:true,tint:tints[bay]});g.emit("coin",{...p,y:this.y+1},.4);this.hear("right",bay);if(this.drums.every(o=>o.on))this.pass("labels");
  }
  free(){if(this.held){this.held=undefined;this.town.game.hero.clip=undefined}}
  toss(){const g=this.town.game,h=g.hero,d=this.held!,s=Math.sin(h.yaw),c=Math.cos(h.yaw);this.free();Object.assign(d,{vx:s*6.4+h.vx*.5,vz:c*6.4+h.vz*.5,vy:5.6,spin:9,busy:true});g.emit("swing",h);this.hear("throw",d.is)}
  // The yard: ten gates, one car and nobody else's bumper to worry about.
  drive(by:Dress={},again=false){
    const t=this.town,g=t.game;t.close();if(!t.room)t.enter(t.doors.find(d=>d.kind==="school")!);if(!t.room)return;this.clear();if(t.room.kind!=="yard")t.swap("yard");this.open("cones",by,again);this.y=up;
    const r=t.room!,s=r.mark("start"),c=this.car=g.car("trainer","hatch",s.x,s.z,r.yaw-Math.PI/2,"#ffb52e",up);c.loan=c.keep=true;g.enter(c);Object.assign(g.hero,{x:c.x,y:c.y,z:c.z,yaw:c.yaw});
    gates.forEach((_,i)=>{for(const k of [-1,1])this.cones.push(this.item("cone",this.post(i,k*half),"#ff8a3c",1.3,{gate:i,down:false,base:1.3}))});g.items.push(...this.cones);if(!again)t.tell(rule);
  }
  // A point beside the middle of a gate, square to the line.
  post(i:number,side:number):Point{const a=lane(i+.9),b=lane(i+1.1),l=Math.hypot(b[0]-a[0],b[1]-a[1]);return this.town.room!.at(gates[i][0]+(b[1]-a[1])/l*side,gates[i][1]-(b[0]-a[0])/l*side)}
  // Seven steps from signing up to an employer checking the card.
  build(by:Dress={},again=false,why=""){
    const t=this.town,g=t.game;this.open("course",by,again);this.row=[];const order=steps.map((_,i)=>i).sort(()=>g.rng()-.5);
    const show=()=>{
      const n=this.row.length,left=3-this.wrong,lines=this.row.map((s,i)=>i+1+". "+s),title=by.title??"Build a course";
      if(n===steps.length){t.open({title:"Ready to launch",text:"All seven steps are in order, from the first sign-up to an employer checking the credential.",lines,rows:[{text:by.launch??"Launch the course",act:()=>{t.close();this.pass("course")}}]});return}
      t.open({title,text:why||(by.ask?.(n,left)??"What comes "+(n?"after "+steps[n-1].toLowerCase():"first")+"? Mistakes left: "+left+"."),lines,rows:[...order.filter(i=>!this.row.includes(steps[i])).map(i=>({text:steps[i],note:clues[i],act:()=>{
        why="";if(i===n){this.row.push(steps[i]);g.emit("coin",g.hero,.2);this.hear("right",i)}else{this.wrong++;g.emit("shut",g.hero);this.hear("wrong",n);if(this.wrong>2){this.fail("hit","The order went wrong three times.");return}}show()}})),{text:"Stop",act:()=>{t.close();this.now=""}}]});
    };show();
  }
  pass(c:Cert){const t=this.town;this.last={id:c,ok:true,at:t.game.time};this.hear("pass");this.clear(true);const first=!t.certs.has(c);t.certs.add(c);t.trade.trained=t.certs.has("course");if(c==="cones")t.swap("school");t.game.emit("win",t.game.hero,.8,"cert");t.tell(first?"Certificate earned. "+certs[c][1]+".":"Passed again.")}
  // No panel and no question. A word about it, a moment to see what happened, and the same test again.
  fail(loss:Loss,why:string){
    const t=this.town,c=this.now as Cert,l=this.by.lost,[title,text]=l?l(loss,this.tries):["Again",why];this.tries++;this.last={id:c,ok:false,at:t.game.time};t.game.emit("fail",t.game.hero,.4,"test");
    if(c==="course"){this.build(this.by,true,title+". "+text);return}t.tell(title+". "+text);this.free();this.over=1.5;
  }
  clear(keep=false){
    const g=this.town.game,mine=new Set<Loose>([...this.drums,...this.cones]);for(const o of [g,g.city])if(o)o.items=o.items.filter(o=>!mine.has(o));this.free();
    // What has been sorted may stay where it was put, until somebody takes the set down.
    if(!keep)for(const d of this.drums)if(g.sets.get("drum"+d.is)===d as unknown)g.sets.delete("drum"+d.is);
    if(this.car){if(g.hero.ride===this.car.id){g.hero.ride="";g.hero.state="foot"}g.cars=g.cars.filter(c=>c!==this.car);this.car=undefined}this.drums=[];this.cones=[];this.now="";
  }
  step(dt:number){
    const t=this.town,g=t.game,h=g.hero;if(!this.now||this.now==="course"||t.menu)return;const c=this.now;if(c==="labels"&&this.by.field&&t.room)return;
    if(this.over){this.over-=dt;this.fly(dt);if(this.over<=0){this.over=0;this.hear("again",this.tries);if(c==="labels")this.labels(this.by,true);else this.drive(this.by,true)}return}
    // The clock starts with him.
    if(this.going){this.time+=dt;this.idle+=dt;if(this.idle>9)this.hear("slow")}else if(c==="cones"?Math.hypot(h.vx,h.vz)>1:this.held)this.going=true;
    this.fly(dt);
    if(c==="labels"){
      if(this.held&&h.state!=="foot"){const d=this.held;this.free();d.busy=true}
      if(this.held){const d=this.held;h.clip="carry";Object.assign(d,{x:h.x+Math.sin(h.yaw)*.66,z:h.z+Math.cos(h.yaw)*.66,y:h.y+.5,yaw:h.yaw,vx:0,vy:0,vz:0,t:0,tilt:0})}
      // Drums are heavier than he is.
      else for(const d of this.drums){const x=h.x-d.x,z=h.z-d.z,l=Math.hypot(x,z);if(!d.busy&&l<.74&&l>.01&&h.y<this.y+.9){h.x=d.x+x/l*.74;h.z=d.z+z/l*.74}}
    }else{
      const r=t.room!,q=r.local(h),n=this.gate,[a,b]=[lane(n+.9),lane(n+1.1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]),x=q.x-gates[n][0],z=q.z-gates[n][1],on=(x*(b[0]-a[0])+z*(b[1]-a[1]))/l,off=Math.abs(x*(b[1]-a[1])-z*(b[0]-a[0]))/l;
      for(const o of this.cones){
        o.size+=((o.gate===n?1.9+Math.sin(g.time*7)*.12:o.gate===n+1?1.3:1)-o.size)*Math.min(1,dt*9);
        if(!o.down&&g.riding&&g.gap(g.riding,o)<.2){const v=Math.hypot(h.vx,h.vz),k=g.rng()-.5;Object.assign(o,{down:true,vx:h.vx*1.15-h.vz*k*.6,vz:h.vz*1.15+h.vx*k*.6,vy:4.5+v*.22,spin:9+v*.5,yaw:Math.atan2(h.vx,h.vz)});this.hits++;g.emit("break",o,.3,"cone");this.hear("cone",o.gate)}
      }
      if(on>0&&on<4&&off<8){
        if(off<half+.3){g.emit("coin",h,.4);for(const o of this.cones)if(o.gate===n&&!o.down){o.vy=4.4;o.spin=0}this.hear("gate",n)}else{this.time+=3;g.emit("shut",h);t.tell("Missed the gate. Three seconds gone.");this.hear("miss",n)}
        this.gate++;if(this.gate>=gates.length&&this.hits<=this.most){this.pass("cones");return}
      }
      if(h.state!=="ride"){if(this.by.hear)this.fail("out","Back in the car.");else{this.clear();t.swap("school")}return}if(this.hits>this.most){this.fail("hit","Too many cones down. Slow in, quick out.");return}
    }
    if(this.time>this.limit)this.fail("late","Out of time.");
  }
  // Drums and cones in the air, and what becomes of them.
  fly(dt:number){
    const g=this.town.game;
    for(const d of this.drums)if(d.busy){
      d.vy-=22*dt;d.x+=d.vx*dt;d.z+=d.vz*dt;d.y+=d.vy*dt;d.t+=d.spin*dt;const w=g.world.hit(d.x,d.z,.36,d.y,.9,.3);if(w){d.x+=w.nx*w.depth;d.z+=w.nz*w.depth;d.vx*=-.4;d.vz*=-.4}
      if(d.y<=this.y){
        const hard=-d.vy;d.y=this.y;if(Math.hypot(d.x-d.home.x,d.z-d.home.z)<1&&hard>6){d.x=d.home.x;d.z=d.home.z;d.vx=d.vz=0}if(!d.on&&!this.over){const i=this.inside(d,1.5);if(i>=0){this.drop(i,d);continue}}
        // It bounces once or twice, and then it stands up, because that is what they do.
        d.vy=hard>2.4?hard*.36:0;d.vx*=.55;d.vz*=.55;d.spin*=.5;if(hard>2.4)g.emit("land",d,.2);if(!d.vy){d.busy=false;d.vx=d.vz=d.spin=d.t=0}
      }d.tilt=d.t;
    }
    for(const c of this.cones)if(c.vx||c.vy||c.vz){
      c.x+=c.vx*dt;c.z+=c.vz*dt;c.vy-=22*dt;c.y+=c.vy*dt;c.tilt+=c.spin*dt;const w=g.world.hit(c.x,c.z,.3,c.y,.6,.2);if(w){c.x+=w.nx*w.depth;c.z+=w.nz*w.depth;c.vx*=-.5;c.vz*=-.5}
      if(c.y<up){const hard=-c.vy;c.y=up;if(!c.down){c.vy=0;continue}if(hard>2){c.vy=hard*.5;c.vx*=.72;c.vz*=.72;c.spin*=.7}else{c.vx=c.vy=c.vz=c.spin=0;c.tilt=Math.PI/2}}
    }
  }
  spots():Spot[]{
    const t=this.town,r=t.room,h=t.game.hero,y=this.y;if(this.now==="labels"){
      if(this.over)return [];
      if(this.held){const near=this.inside(h,2.1);return near<0?[{x:h.x,z:h.z,r:1,text:"Throw the "+load[this.held.is].toLowerCase(),go:()=>this.toss()}]:[{...this.bay(near),y,r:2.1,text:"Put it with "+bays[near].toLowerCase(),go:()=>this.drop(near)}]}
      return this.drums.filter(d=>!d.on&&!d.busy).map(d=>({x:d.x,z:d.z,y,r:1.4,text:"Pick up the "+load[d.is].toLowerCase(),go:()=>{this.held=d;t.game.emit("step",h,.8);this.hear("pick",d.is)}}));
    }
    if(!r||r.kind!=="school")return [];
    return [{...r.mark("labels"),r:1.5,text:"Hazard label test",go:()=>this.labels()},{...r.mark("yard"),r:1.6,text:"Cone course",go:()=>this.drive()},{...r.mark("course"),r:1.5,text:"Course builder",go:()=>this.build()}];
  }
}
