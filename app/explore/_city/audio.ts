import {fleet} from "../../../city/atlas";
import type {Cue,Feel,Simulation} from "../../../city/sim";
import {clamp} from "../../../city/spatial";
import type {Preferences} from "../../../city/profile";
import {audioContext} from "../sound";
import type {Cue as Prop} from "../stage/cue";
import {once,prop,ring} from "../_sound/cues";
import {Radio} from "../_sound/radio";
import {Scene,type Files} from "../_sound/scene";
import {follow,Stage,type Cast} from "../_sound/stage";
import {midi,nearest} from "../_sound/tuning";

export type Beat="tap"|"move"|"good"|"bad"|"win"|"lose";
export type Page="menu"|"room"|"none";
const honks:Record<string,string>={
  tug:"honk:tug",launch:"honk:boat",plane:"honk:boat",jetski:"honk:small",moto:"honk:small",cart:"honk:small",snowmobile:"honk:small",sled:"sleigh",
  plough:"honk:truck",van:"honk:low",camper:"honk:low",pickup:"honk:low",wagon:"honk:low",bike:"ringer",bmx:"ringer",cargo:"ringer",board:"whistle",scooter:"whistle",kayak:"whistle",
};
export class CitySound {
  audio=audioContext();
  stage:Stage;scene:Scene;radio:Radio;
  setting?:Preferences;page:Page="none";suspended=false;tick=0;area="";
  asleep?:ReturnType<typeof setTimeout>;ends=new AbortController();
  constructor(files:Files,small=false){
    this.stage=new Stage(this.audio,small);this.scene=new Scene(this.stage,files);this.radio=new Radio(this.stage,this.scene.bank);
    const {signal}=this.ends;
    addEventListener("port510:cue",e=>{if(this.rouse())prop(this.stage,this.scene.bank,(e as CustomEvent<Prop>).detail)},{signal});
    addEventListener("click",e=>{
      const key=e.target instanceof Element?e.target.closest("button,a,summary,select,input"):null;
      if(key?.closest(".p-world")&&!key.closest(".p-arena,.p-sound,:disabled")&&this.rouse())this.one("switch",{level:.45,echo:.06});
    },{capture:true,signal});
  }
  // Menus stop the city to save power. A click wakes only the controls, and
  // they go back to sleep once it has rung out.
  rouse(){
    if(document.hidden||this.audio.state==="closed")return false;
    if(!this.suspended)return true;
    if(this.page==="none"||!this.setting)return false;
    clearTimeout(this.asleep);
    if(this.page==="menu")this.asleep=setTimeout(()=>void this.audio.suspend().catch(()=>{}),2200);
    this.stage.menu=true;this.scene.bank.hold(false);this.stage.adjust(this.setting,false);
    void this.audio.resume().catch(()=>{});
    return true;
  }
  one(key:string,cast?:Cast,patience?:number){once(this.stage,this.scene.bank,key,cast,patience)}
  ring(pitches:number[],level?:number,gap?:number){if(this.rouse())ring(this.stage,this.scene.bank,pitches.map(midi),level,gap)}
  adjust(setting:Preferences){
    this.setting=setting;
    this.stage.adjust(setting,this.suspended&&!this.stage.menu);this.radio.tune(setting.station);
  }
  cue(cue:Cue,sim:Simulation){
    const {at}=sim,{scene}=this;
    if(cue==="step"||cue==="water")scene.step(cue==="water"?"water":at.surface,clamp(Math.abs(at.speed)/5.5,.45,1),sim);
    else if(cue==="bell")scene.gong(sim);
    else if(cue==="horn"){this.one(honks[at.ride]??"honk:car",{level:.62,echo:.3});this.stage.dip(.75,.4)}
    else if(cue==="shutter")this.one("shutter",{level:.7});
    else if(cue==="click")this.one("switch",{level:.6});
    else if(cue==="brake"){this.one("screech",{bus:"engine",level:1.5,echo:.2});if(["bus","plough"].includes(at.ride))this.one("air",{bus:"engine",level:.4,delay:.3})}
    else if(cue==="wave"||cue==="jump")this.one("cloth",{level:.75,echo:.08});
    else this.ring([587,740,880,1175],.42);
  }
  feel(kind:Feel,force:number,sim:Simulation){
    const {surface,ride}=sim.at,{scene}=this,family=fleet[ride]?.family??"",frame=family==="water"||family==="air"?"boat":family==="wheels"?"wheels":family==="street"||family==="utility"||ride==="tram"?"car":"body";
    if(kind==="hop"){this.one("cloth",{bus:"ambience",level:.6});if(!ride)scene.step(surface,.6,sim)}
    if(kind==="land"){
      const k=clamp(force/9,.3,1);
      if(frame==="boat")this.one("splash",{bus:"ambience",level:.8*k});else this.one("land:"+frame,{bus:ride?"engine":"ambience",level:.95*k,cut:5000+13000*k});
      if(!ride)scene.step(surface,.7+k*.6,sim);
    }
    if(kind==="hit"){
      const k=clamp(force/11,.25,1);
      this.one("crash:"+frame,{bus:ride?"engine":"ambience",level:.95*k,rate:1.12-.14*k,cut:4000+14000*k,echo:.3});
      if(k>.45)this.stage.dip(.6,.3);
    }
    if(kind==="splash")this.one("splash",{bus:"ambience",level:.9,echo:.2});
    if(kind==="collect"){this.one("coin",{level:.7,echo:.25});this.ring([1047,1319,1568,2093],.3,.052)}
    if(kind==="cheer"){this.ring([523,659,784,1047,1319],.45,.085);this.one("cheer",{level:1.5,delay:.25,echo:.3},2)}
  }
  // The arcade's cabinets are older than their screens: bars, knockers, relays.
  beat(kind:Beat){
    if(!this.rouse())return;
    if(kind==="tap")this.one("tap:wood",{level:.55});
    if(kind==="move")this.one("tap:enamel",{level:.5});
    if(kind==="good")this.ring([523,784],.4,.08);
    if(kind==="bad"){this.one("tram-held",{level:.55});this.ring([165],.3)}
    if(kind==="win"){this.ring([523,659,784,1047],.45,.1);this.one("cheer",{level:1.2,delay:.35},2)}
    if(kind==="lose")this.ring([330,262,196],.42,.17);
  }
  update(sim:Simulation){
    const {audio,stage,scene}=this,now=audio.currentTime;
    if(this.suspended||audio.state!=="running"||now<this.tick)return;
    this.tick=now+.046;
    const family=fleet[sim.at.ride]?.family,inside=!!sim.ride||family==="street"||family==="utility";
    follow(stage.room.frequency,inside?3200:16000,now,.12);
    scene.update(sim,now,inside);
    const region=sim.atlas.regions.findIndex(r=>r.id===sim.region);
    if(this.area!==sim.region){
      if(this.area&&this.setting?.station){const {key,rate}=nearest("vibe",57+region);this.one(key,{bus:"music",level:.3,rate,echo:.5},2)}
      this.area=sim.region;
    }
    this.radio.update(Math.max(0,region),this.setting?.station===4&&sim.complete);
  }
  pause(){
    if(this.audio.state==="closed")return;
    clearTimeout(this.asleep);
    this.suspended=true;this.stage.menu=false;
    this.scene.bank.hold(true);this.stage.halt();
    this.stage.main.gain.cancelScheduledValues(this.audio.currentTime);this.stage.main.gain.value=0;
    void this.audio.suspend().catch(()=>{});
  }
  // A page has opened over the street. Rooms have a door and an air of their own.
  enter(page:Page){
    const from=this.page;
    if(!this.suspended||page==="none")this.pause();
    this.page=page;
    if(page===from||page==="none")return;
    this.scene.indoors(page==="room"?.5*(this.setting?.ambience??0):0);
    if(page==="menu"&&from==="room")this.rouse();
    if(page==="room"&&this.rouse()){this.stage.space("room");this.one("latch",{level:.7,echo:.3})}
  }
  play(setting:Preferences){
    clearTimeout(this.asleep);
    this.suspended=false;this.stage.menu=false;this.page="none";
    this.scene.bank.hold(false);this.scene.room.set(0);this.adjust(setting);
    void this.audio.resume().catch(()=>this.pause());
  }
  dispose(){this.ends.abort();this.pause();this.scene.dispose();void this.audio.close().catch(()=>{})}
}
