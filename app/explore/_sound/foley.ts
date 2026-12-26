import type {Actor,Game,Vehicle} from "../../../city/game.ts";
import {specs} from "../../../city/ride.ts";
import {clamp} from "../../../city/spatial.ts";
import type {Air} from "../../../city/story.ts";
import type {Bank} from "./bank.ts";
import {vary} from "./dsp.ts";
import type {Ear,Placed,Spot} from "./ear.ts";
import {drum} from "./tuning.ts";
import {Bed,type Stage} from "./stage.ts";

// What the film sets and the weather bring with them. Most of it starts by itself when the set or the prop is there.
export class Foley {
  stage:Stage;bank:Bank;rain:Bed;roof:Bed;stands:Bed;whirr:Bed;carts:Bed;flash=0;joy=0;shake=0;tick=0;meter=false;was=new Map<string,Spot>();wheel?:Placed;held=new Map<string,Actor["hold"]>();lights=new Map<string,boolean>();
  constructor(stage:Stage,bank:Bank){
    this.stage=stage;this.bank=bank;this.rain=new Bed(stage,bank,"rain",.8);this.roof=new Bed(stage,bank,"roof",.5);this.stands=new Bed(stage,bank,"stands",.8);this.whirr=new Bed(stage,bank,"whirr");this.carts=new Bed(stage,bank,"rattle",.3);
  }
  // Cues that change something instead of making one noise.
  set(name:string,force:number){
    if(name==="crowd")this.joy=Math.max(this.joy,force);else if(name==="carts"||name==="trolley")this.shake=Math.max(this.shake,force);else if(name==="meter")this.meter=true;else if(name==="meter:off")this.meter=false;
  }
  taxi(game:Game):Vehicle|undefined{return game.vehicle("taxi")??game.cars.find(c=>c.model==="taxi"&&c.loan)}
  update({game,air,ear,now,pulse,ticking,put}:{game:Game;air:Air;ear:Ear;now:number;pulse:number;ticking:boolean;put:(cue:string,p:Spot,force:number)=>void}){
    const {bank,stage}=this,{sets}=game,c=game.riding,shut=!!c&&["car","bus"].includes(specs[c.model].kind)&&!["buggy","convertible","racer","cart"].includes(c.model),low=clamp(1-(ear.y-90)/60),wet=air.rain*low;
    this.joy*=.985;this.shake*=.9;
    this.rain.set(wet*(shut?.26:.5),shut?2600:9000+6000*wet,.5);this.roof.set(shut?wet*.75:0,7000,.25);
    // Thunder stays over the horizon and takes its time.
    if(wet>.45&&now>this.flash){if(this.flash)bank.soon("thunder",b=>stage.play(b,{level:(.16+.3*Math.random())*wet,pan:Math.random()*1.4-.7,rate:vary(.16),cut:900+1600*Math.random(),echo:.3}),4,2);else bank.ask("thunder",2,2.6);this.flash=now+(this.flash?16+Math.random()*26:5)}
    const at=(names:string[],size:number,range:number)=>names.map(n=>sets.get(n)).filter(p=>!!p).map(p=>ear.place({x:p.x,y:p.y+2,z:p.z},size,range)).sort((a,b)=>b.level-a.level)[0];
    // The grandstand rises with the race.
    const grid=at(["grid"],38,420),noise=Math.max((grid?.level??0)*(.22+.4*pulse+.6*this.joy),.5*this.joy);this.stands.set(noise,grid?Math.max(1500,grid.cut):5000,.35,(grid?.pan??0)*.5);
    const reel=at(["drivein","dish"],5,60);this.whirr.set((reel?.level??0)*.4,reel?.cut??9000,.2,reel?.pan??0);
    // Trolleys rattle while they roll. One that got away is heard all down an empty street and over his own engine, one on a string behind the car is mostly drowned by it, and one in the sea says nothing.
    for(const name of ["carts","cart"]){
      const p=sets.get(name),old=this.was.get(name);if(!p){this.was.delete(name);continue}this.was.set(name,{x:p.x,y:p.y,z:p.z});const v=old?Math.hypot(p.x-old.x,p.z-old.z)/.045:0;if(v<.3||v>70||p.y<.5)continue;
      const one=name==="cart",tow=one&&c&&(p.x-c.x)*Math.sin(c.yaw)+(p.z-c.z)*Math.cos(c.yaw)<-2;this.wheel=ear.place({x:p.x,y:p.y+.7,z:p.z},one&&!tow?60:7,one?180:70);this.wheel.level*=tow?.5:one&&c?5:1;this.shake=Math.max(this.shake,clamp(v/3.2));
    }
    const q=this.wheel;this.carts.set(this.shake*(q?.level??.5)*.9,q?.cut??9000,.07,q?.pan??0);if(this.shake<.01)this.wheel=undefined;
    for(let i=0;i<5;i++){const p=sets.get("light"+i),old=this.lights.get("light"+i);if(p){if(old!==undefined&&old!==p.on)put("switch",{x:p.x,y:p.y+3,z:p.z},1);this.lights.set("light"+i,p.on)}else if(old!==undefined)this.lights.delete("light"+i)}
    for(const a of game.actors){const old=this.held.get(a.id);if(old===a.hold)continue;if(old==="umbrella"&&a.hold==="folded")put("umbrella",{x:a.x,y:a.y+1.6,z:a.z},.8);if(a.hold)this.held.set(a.id,a.hold);else this.held.delete(a.id)}
    // The meter runs in his father's taxi. In the quiet song it is the drummer.
    // Under a sheet in the freight yard it is only a dashboard, and it ticks all the same.
    const under=sets.get("meter"),taxi=under??this.taxi(game),m=taxi&&ear.place({x:taxi.x,y:taxi.y+1,z:taxi.z},9,80);
    if((this.meter||under)&&!ticking&&m&&now>this.tick){this.tick=now+60/88;const h=drum("meter",.8);if(m.level>.03)bank.soon(h.key,b=>stage.play(b,{level:.55*m.level,pan:m.pan,cut:m.cut,rate:vary(.01)}),.2,2)}
    return m&&{pan:m.pan*.9,level:.45+1.1*m.level};
  }
}
