import {address,type Recording} from "../../../city/transport.ts";
import type {Door,Room} from "../../../city/rooms.ts";
import {clamp} from "../../../city/spatial.ts";
import type {Ear} from "./ear.ts";
import {follow,type Stage} from "./stage.ts";

export const stations:[track:string,name:string][]=[["radio-1","Coral Wave"],["radio-2","Boardwalk 100"],["radio-3","Low Tide"],["radio-4","Night Mile"]];
// Who has the speakers on, and which station they like.
const plays:Record<string,number>={records:0,cafe:2,food:1,salon:3,gear:1,hotel:2,cup:2,taco:1,mango:0,sunset:2,raft:0};
const key="port510:radio";
// A loudspeaker somewhere in the world. The file streams in as it plays, and a station that is missing is only quiet.
class Speaker {
  stage:Stage;list:Record<string,Recording>;el?:HTMLAudioElement;shape:BiquadFilterNode;thin:BiquadFilterNode;out:GainNode;pan:StereoPannerNode;track="";level=0;still=0;primed=false;
  constructor(stage:Stage,list:Record<string,Recording>,floor:number){
    this.stage=stage;this.list=list;const a=stage.audio;this.thin=a.createBiquadFilter();this.thin.type="highpass";this.thin.frequency.value=floor;this.shape=a.createBiquadFilter();this.shape.type="lowpass";this.shape.frequency.value=8000;
    this.out=a.createGain();this.out.gain.value=0;this.pan=a.createStereoPanner();this.thin.connect(this.shape).connect(this.out).connect(this.pan).connect(stage.buses.music);
  }
  // A phone lets a player start by itself only if a finger has started it once. Nothing at all does for that, so no station is fetched before somebody listens to it.
  prime(){
    if(this.primed||!Object.keys(this.list).some(k=>k.startsWith("radio-")))return;this.primed=true;
    try{const el=this.el=new Audio();el.loop=true;el.preload="none";this.stage.audio.createMediaElementSource(el).connect(this.thin);el.src=new URL("./hush.wav",import.meta.url).href;void el.play().then(()=>{if(!this.level)el.pause()}).catch(()=>{})}catch{}
  }
  load(track:string){
    const r=this.list[track];if(!this.el||!r||this.track===track)return;this.track=track;this.el.src=address(r[0]);
    // A station was on the air before you tuned in.
    const {el}=this,seek=()=>{try{el.currentTime=Date.now()/1000%Math.max(1,r[1]-4)}catch{}};if(el.readyState)seek();else el.addEventListener("loadedmetadata",seek,{once:true});
  }
  set(track:string|undefined,level:number,cut:number,pan=0,ease=.15){
    const now=this.stage.audio.currentTime,{el}=this,on=!!track&&level>.004&&!!this.list[track];this.level=on?level:0;
    follow(this.out.gain,this.level,now,ease);follow(this.shape.frequency,cut,now,ease);follow(this.pan.pan,clamp(pan,-1,1),now,.12);if(!el)return;
    if(on){this.still=now;if(this.track!==track){this.load(track);void el.play().catch(()=>{})}else if(el.paused&&!el.error)void el.play().catch(()=>{})}
    else if(!el.paused&&now-this.still>1)el.pause();
  }
  stop(){this.el?.pause();this.el?.removeAttribute("src")}
}
export class Radio {
  stage:Stage;car:Speaker;shop:Speaker;at:number;riding=false;
  constructor(stage:Stage,list:Record<string,Recording>){
    this.stage=stage;this.car=new Speaker(stage,list,85);this.shop=new Speaker(stage,list,130);let was:string|null=null;try{was=localStorage.getItem(key)}catch{}
    this.at=was===null?0:clamp(Math.round(Number(was)||0),-1,stations.length-1);
  }
  // One press: the next station, and after the last one, off. It stays that way in the next car.
  tune(){if(!this.riding)return;this.at=this.at+1>=stations.length?-1:this.at+1;try{localStorage.setItem(key,String(this.at))}catch{}}
  get dial(){return this.riding?this.at<0?"Radio off":stations[this.at][1]:""}
  prime(){this.car.prime();this.shop.prime()}
  // A record picked in the shop is a station of its own, and louder than the usual one.
  update({ear,doors,room,riding,disc}:{ear:Ear;doors:Door[];room?:Room;riding:boolean;disc:number}){
    this.riding=riding;this.car.set(riding&&this.at>=0?stations[this.at][0]:undefined,1.35,9500);
    if(room&&room.kind!=="yard"){const n=disc?disc-1:plays[room.kind];this.shop.set(n===undefined?undefined:stations[n][0],disc?.75:.34,6500);return}
    // From the street a shop is mostly its bass, and more of it the nearer you are to the open door.
    let best:Door|undefined,near=22;for(const d of doors)if(plays[d.kind]!==undefined){const g=Math.hypot(d.x-ear.x,d.z-ear.z);if(g<near&&Math.abs(d.y-ear.y)<6){near=g;best=d}}
    if(!best){this.shop.set(undefined,0,600,0,.4);return}
    const at={x:best.x,y:best.y+1.6,z:best.z},q=ear.behind(ear.place(at,3,22),ear.walls(at));this.shop.set(stations[plays[best.kind]][0],q.level*(riding?.14:.34),Math.min(q.cut,500+2600*clamp(1-near/9)),q.pan,.3);
  }
  dispose(){this.car.stop();this.shop.stop()}
}
