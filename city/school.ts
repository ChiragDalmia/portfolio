import type { Loose,Vehicle } from "./game.ts";
import type { Menu,Row } from "./menu.ts";
import { up } from "./rooms.ts";
import { offset,type Point } from "./spatial.ts";
import type { Spot,Town } from "./town.ts";

// Safe Enough. Three tests, three certificates, and better work for whoever has them.
export type Cert="labels"|"cones"|"course";
export const certs:Record<Cert,[title:string,opens:string]>={labels:["Hazard labels","Hazardous courier loads that pay more"],cones:["Cone course","Executive taxi fares and quicker car recoveries"],course:["Course builder","Trained staff who sell a fifth more"]};
export const facts:[string,string][]=[["Days since the last incident","0"],["Cones lost","1,204"],["Cones found","3"]];
const bays=["Flammable","Corrosive","Gas under pressure","Toxic"],load:[string,number][]=[["Petrol can",0],["Battery acid",1],["Gas cylinder",2],["Rat poison",3],["Paint thinner",0],["Drain cleaner",1],["Welding gas",2],["Pesticide",3]],tints=["#e8584a","#9a6be0","#8ccf5a","#ffb52e"];
export const steps=["Enrolment","Identity","Training","Attendance","Assessment","Issuance","Verification"];
const clues=["A learner signs up","Prove who is learning","Take the course","Show who turned up","Check what they know","Give out the credential","An employer checks it"];
// Down the yard and back again, a pair of cones at each gate.
export const gates:[x:number,z:number,yaw:number][]=[[-9,9,1.57],[1,14,1.2],[11,9,1.9],[21,14,1.2],[27,23,0],[20,33,-1.9],[9,37,-1.4],[-2,32,-1.8],[-13,37,-1.4],[-24,31,-2.4]];
export const limits={labels:50,cones:36};
type Drum=Loose&{is:number;done:boolean};
export class School {
  town:Town;now:""|Cert="";time=0;drums:Drum[]=[];held?:Drum;wrong=0;gate=0;hits=0;row:string[]=[];cones:Loose[]=[];car?:Vehicle;last={id:"",ok:false,at:-1};
  constructor(town:Town){this.town=town}
  get left(){return this.now==="labels"||this.now==="cones"?Math.max(0,Math.ceil(limits[this.now]-this.time)):-1}
  get todo(){
    if(this.now==="labels")return this.held?"Carry the "+load[this.held.is][0].toLowerCase()+" to its bay":"Sort the drums: "+this.drums.filter(d=>d.done).length+" of "+load.length;
    if(this.now==="cones")return "Gate "+Math.min(gates.length,this.gate+1)+" of "+gates.length+", cones hit "+this.hits+" of 2";
    return "";
  }
  get goal():Point|undefined{
    const r=this.town.room;if(!r)return;if(this.now==="cones"){const g=gates[Math.min(this.gate,gates.length-1)];return r.at(g[0],g[1])}
    if(this.now==="labels")return this.held?undefined:this.drums.find(d=>!d.done);
  }
  item(kind:Loose["kind"],p:Point,tint:string,size=1):Loose{const o={kind,x:p.x,z:p.z,y:up,yaw:0,size,tint,vx:0,vy:0,vz:0,spin:0,tilt:0,gone:1e12} as Loose;o.at=o;return o}
  menu():Menu{
    const t=this.town,row=(c:Cert,act:()=>void):Row=>({text:certs[c][0],value:t.certs.has(c)?"Passed":"",note:certs[c][1],act});
    return {title:"Safe Enough",text:"Training and certificates for people who drive near other people. Pass a test and better work opens up.",facts,rows:[row("labels",()=>this.labels()),row("cones",()=>this.drive()),row("course",()=>this.build()),{text:"Leave",act:()=>t.close()}]};
  }
  // Pick a drum up, read its label, carry it to the right bay.
  labels(){
    const t=this.town,r=t.room!;t.close();this.clear();this.now="labels";this.time=this.wrong=0;const order=load.map((_,i)=>i).sort(()=>t.game.rng()-.5);
    this.drums=order.map((is,i)=>({...this.item("drum",r.mark("drum"+i),"#c8d2d8",1.05),is,done:false}));for(const d of this.drums)d.at=d;t.game.items.push(...this.drums);t.game.emit("start",t.game.hero,.8,"test");t.tell("Read each drum and carry it to its bay.");
  }
  drop(bay:number){
    const t=this.town,g=t.game,d=this.held!,ok=load[d.is][1]===bay,p=t.room!.mark("bay"+bay),n=this.drums.filter(o=>o.done&&load[o.is][1]===bay).length;
    if(!ok){this.wrong++;this.time+=6;g.emit("shut",g.hero);t.tell(load[d.is][0]+" does not belong with "+bays[bay].toLowerCase()+". Six seconds gone.");return}
    this.held=undefined;d.done=true;d.tint=tints[bay];Object.assign(d,{...offset(p,t.room!.yaw,-1,n*.9-.4),y:up});g.emit("coin",g.hero,.4);if(this.drums.every(o=>o.done))this.pass("labels");
  }
  // The yard: ten gates, one car and nobody else's bumper to worry about.
  drive(){
    const t=this.town,g=t.game;t.close();this.clear();t.swap("yard");const r=t.room!,s=r.mark("start");this.now="cones";this.time=this.gate=this.hits=0;
    const c=this.car=g.car("trainer","hatch",s.x,s.z,r.yaw-Math.PI/2,"#ffb52e",up);c.loan=c.keep=true;g.enter(c);Object.assign(g.hero,{x:c.x,y:c.y,z:c.z,yaw:c.yaw});
    for(const [x,z,yaw] of gates)for(const k of [-1,1]){const p=r.at(x+Math.cos(yaw)*k*2.9,z-Math.sin(yaw)*k*2.9);this.cones.push(this.item("cone",p,"#ff8a3c",1.5))}g.items.push(...this.cones);g.emit("start",g.hero,.8,"test");t.tell("Through every gate. Two cones is the most you may touch.");
  }
  // Seven steps from signing up to an employer checking the card.
  build(){
    const t=this.town;this.clear();this.row=[];this.wrong=0;this.now="course";const order=steps.map((_,i)=>i).sort(()=>t.game.rng()-.5);
    const show=()=>{
      const n=this.row.length;if(n===steps.length){t.open({title:"Ready to launch",text:"All seven steps are in order, from the first sign-up to an employer checking the credential.",lines:steps.map((s,i)=>i+1+". "+s),rows:[{text:"Launch the course",act:()=>{t.close();this.pass("course")}}]});return}
      t.open({title:"Build a course",text:"What comes "+(n?"after "+steps[n-1].toLowerCase():"first")+"? Mistakes left: "+(3-this.wrong)+".",lines:this.row.map((s,i)=>i+1+". "+s),rows:[...order.filter(i=>!this.row.includes(steps[i])).map(i=>({text:steps[i],note:clues[i],act:()=>{if(i===n){this.row.push(steps[i]);t.game.emit("coin",t.game.hero,.2)}else{this.wrong++;t.game.emit("shut",t.game.hero);if(this.wrong>=3){t.close();this.fail("The order went wrong three times.");return}}show()}})),{text:"Stop",act:()=>{t.close();this.now=""}}]});
    };show();
  }
  pass(c:Cert){const t=this.town;this.last={id:c,ok:true,at:t.game.time};this.clear();const first=!t.certs.has(c);t.certs.add(c);t.trade.trained=t.certs.has("course");if(c==="cones")t.swap("school");t.game.emit("win",t.game.hero,.8,"cert");t.tell(first?"Certificate earned. "+certs[c][1]+".":"Passed again.")}
  fail(why:string){const t=this.town,was=this.now as Cert;this.last={id:was,ok:false,at:t.game.time};this.clear();if(was==="cones")t.swap("school");t.game.emit("fail",t.game.hero,.4,"test");t.open({title:"Not this time",text:why,rows:[{text:"Try again",act:()=>{t.close();if(was==="labels")this.labels();else if(was==="cones")this.drive();else this.build()}},{text:"Leave it",act:()=>t.close()}]})}
  clear(){const g=this.town.game,mine=new Set<Loose>([...this.drums,...this.cones]);g.items=g.items.filter(o=>!mine.has(o));if(this.car){if(g.hero.ride===this.car.id){g.hero.ride="";g.hero.state="foot"}g.cars=g.cars.filter(c=>c!==this.car);this.car=undefined}this.drums=[];this.cones=[];this.held=undefined;this.now=""}
  step(dt:number){
    const t=this.town,g=t.game,h=g.hero;if(!this.now||this.now==="course"||t.menu)return;this.time+=dt;
    if(this.now==="labels"&&this.held)Object.assign(this.held,{x:h.x+Math.sin(h.yaw)*.62,z:h.z+Math.cos(h.yaw)*.62,y:h.y+.62,yaw:h.yaw});
    if(this.now==="cones"){
      const r=t.room!;for(const c of this.cones)if(!c.vy&&!c.vx&&c.gone>1e11&&g.riding&&g.gap(g.riding,c)<.25){c.gone=1e11;c.vx=h.vx*.8;c.vz=h.vz*.8;c.vy=4;c.spin=8;this.hits++;g.emit("break",c,.3,"cone")}
      for(const c of this.cones)if(c.vx||c.vy||c.vz){c.x+=c.vx*dt;c.z+=c.vz*dt;c.vy-=22*dt;c.y+=c.vy*dt;c.tilt+=c.spin*dt;if(c.y<up){c.y=up;c.vx=c.vy=c.vz=c.spin=0;c.tilt=Math.PI/2}}
      const now=gates[this.gate],p=now&&r.at(now[0],now[1]);if(p&&Math.hypot(h.x-p.x,h.z-p.z)<2.9){this.gate++;g.emit("coin",h,.4)}
      if(h.state!=="ride"){this.fail("You got out before the end.");return}if(this.hits>2){this.fail("Three cones down. Slow in, tidy out.");return}if(this.gate>=gates.length){this.pass("cones");return}
    }
    if(this.time>limits[this.now])this.fail("Out of time.");
  }
  spots():Spot[]{
    const t=this.town,r=t.room;if(!r||r.kind!=="school")return [];
    if(this.now==="labels")return this.held?bays.map((b,i)=>({...r.mark("bay"+i),r:1.7,text:"Put it with "+b.toLowerCase(),go:()=>this.drop(i)})):this.drums.filter(d=>!d.done).map(d=>({x:d.x,z:d.z,r:1.25,text:"Pick up the "+load[d.is][0].toLowerCase(),go:()=>{this.held=d;t.game.emit("step",t.game.hero,.8)}}));
    return [{...r.mark("labels"),r:1.5,text:"Hazard label test",go:()=>this.labels()},{...r.mark("yard"),r:1.6,text:"Cone course",go:()=>this.drive()},{...r.mark("course"),r:1.5,text:"Course builder",go:()=>this.build()}];
  }
}
