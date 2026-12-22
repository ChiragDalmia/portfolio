import {finishBook} from "../../../city/progression";
import {task,pressable,begin,abandon,respond,retry,playStep,finishStep} from "../../../city/jobs";
import { byId, fleet, resolvePlace, type Atlas, type Place } from "../../../city/atlas";
import { award, fresh, reconcile, type Action, type Preferences, type Weather, type Profile, type Picture } from "../../../city/profile";
import { Clock,Quality,Presentation,Samples } from "../../../city/time";
import { Simulation,activeWeather,type Event } from "../../../city/sim";
import { distance,rad,type Point } from "../../../city/spatial";
import { pilot } from "../../../city/pilot";
import { cabTrip,festivalRide,onLine } from "../../../city/transit";
import { address,current,payload } from "../../../city/transport";
import { nextTurn,type Directions } from "../../../city/route";
import { canStand,start } from "../../../city/motion";
import { Stream } from "./stream";
import { Store } from "./shelf";
import { Input } from "./input";
import { placeFromHash,type SessionProps } from "./entry";
import type { Studio } from "./editor/studio";
import type { EditSession } from "../../../city/revision";
import type { CitySound } from "./audio";
import type { View } from "./view";

export type Page="wheel"|"gp"|"pit"|"shelf"|"phone"|"pause"|"map"|"read"|"work"|"visit"|"play"|"garage"|"pass"|"links"|"photo"|"settings"|"radio"|"messages"|"races"|"taxi"|"transit"|"talk"|"rest"|"results"|"festival"|"wall"|"arcade"|"editor"|"rescue"|"lost"|"help"|"job";
export type Panel={page:Page;id?:string;detail?:string;key:number};
export type Turn=ReturnType<typeof nextTurn>;
export type App=Pick<Panel,"page"|"id"|"detail">;
export const phoneApps:[Page,string][]=[["map","Map & Transit"],["work","Work"],["messages","Messages"],["photo","Camera & Album"],
  ["garage","Garage"],["races","Race Control"],["pass","City Pass"],["radio","Radio & Forecast"],["links","Guestlog & Links"],["settings","Settings"]];
const isSmall=()=>matchMedia("(pointer:coarse)").matches||Math.min(innerHeight,innerWidth)<=569||navigator.hardwareConcurrency<=4;
const contextOptions:WebGLContextAttributes={alpha:false,powerPreference:"high-performance",preserveDrawingBuffer:false,stencil:false,depth:true};
// Phones start at 30 and move up to 60 once they show room to spare.
function fps(p:Preferences,small:boolean):[30|60,30|60]{
  const held=p.cap||p.graphics==="Battery";
  return [held||small&&p.graphics!=="High"?30:60,held?30:60];
}

export class Runtime {
  props:SessionProps;
  canvas:HTMLCanvasElement;
  signal=new AbortController();
  editor?:Studio;
  editAccess?:EditSession;
  store=new Store();
  stream!:Stream;
  sim!:Simulation;
  input!:Input;
  view?:View;
  clock=new Clock();
  cadence=new Presentation();
  arcadeSpot=0;
  selectCabinet(i:number){this.arcadeSpot=i}
  // Games that take the whole screen and run their own frames.
  get staged(){const p=this.panel;return p?.page==="gp"||p?.page==="pit"||p?.page==="arcade"&&p.detail==="7"}
  acceptInvitation(id:string){
    this.sim.encounters.invitation=undefined;
    this.open("talk",id);
  }
  advanceWheel(){
    const wheel=this.sim.wheel;
    if(!wheel)return;
    wheel.elapsed=(wheel.elapsed+12.75)%51;
    this.sim.gondola(wheel.elapsed/51);
    this.notify();
  }
  setSound(sound?:CitySound){
    this.sound?.dispose();
    this.sound=sound;
    try{localStorage.setItem("port510:sound",sound?"1":"0")}catch{}
    sound?.play(this.setting);
    sound?.cue("chime",this.sim);
    this.edit({audio:!!sound});
  }
  // Rooms keep a little of their own sound. A game on its own stage brings its own.
  quiet(){
    const page=this.panel?.page??"";
    this.sound?.enter(this.staged?"none":["visit","play","arcade"].includes(page)?"room":"menu");
  }
  // Browsers hold sound until the first gesture, and the city can open without one.
  wakeSound(){
    if(navigator.userActivation?.hasBeenActive!==false){void this.toggleSound();return}
    const gestures=["keydown","pointerup"] as const,opts={capture:true,signal:this.signal.signal};
    const wake=(e:KeyboardEvent|PointerEvent)=>{
      for(const type of gestures)window.removeEventListener(type,wake,true);
      if(!this.sound&&!(e.target instanceof Element&&e.target.closest(".p-sound")))void this.toggleSound();
    };
    for(const type of gestures)window.addEventListener(type,wake,opts);
  }
  async toggleSound(){
    if(this.sound){this.setSound();this.notify();return}
    try{
      const {CitySound}=await import("./audio");
      if(this.disposed||this.sound)return;
      const {sound:files}=this.stream.manifest;
      if(!files)throw new Error("This city has no sound files");
      const sound=new CitySound({render:address(files.render),live:address(files.live)},this.small);
      this.setSound(sound);
      if(!this.active)this.quiet();
    }catch{this.say("Audio is unavailable. Captions are available in Settings.")}
    this.notify();
  }
  samples=new Samples();
  quality!:Quality;
  flat=false;
  blocked=false;
  ready=false;
  disposed=false;
  pending="";
  toast="";
  caption="";captionUntil=0;
  sound?:CitySound;
  error="";
  contact="";
  picture?:HTMLCanvasElement;
  sent?:HTMLCanvasElement;
  route?:Directions;
  nextTurn?:Turn;
  routeFor="";
  routeTime=0;
  stack:Panel[]=[];
  savedFocus?:HTMLElement;
  rev=0;
  key=0;
  request=0;
  raf=0;
  lastUi=0;
  lastFrame=0;
  gate=0;
  toastTimer=0;
  // A hard knock holds the world still for a few frames.
  pauseUntil=0;alpha=1;
  countLoss=0;
  contextGone=false;
  listeners=new Set<()=>void>();
  get panel(){return this.stack.at(-1)}
  get p(){return this.sim.profile}
  get atlas(){return this.sim.atlas}
  get task(){return task(this.sim)}
  get setting(){return this.p.preferences}
  get place(){return byId(this.atlas,this.panel?.id)}
  get active(){return this.ready&&!this.pending&&!this.panel&&!this.disposed&&!this.contextGone}
  get small(){return this.stream.small}
  constructor(canvas:HTMLCanvasElement,props:SessionProps){this.canvas=canvas;this.props=props}
  subscribe=(fn:()=>void)=>{this.listeners.add(fn);return ()=>{this.listeners.delete(fn)}};
  snapshot=()=>this.rev;
  notify=()=>{if(!this.disposed){this.rev++;for(const fn of this.listeners)fn()}};
  async boot(){
    const {launch}=this.props;
    const signal=this.signal.signal;
    const storage=this.store.open();
    const small=isSmall();
    let gl:WebGL2RenderingContext|null=null;
    if(!launch.flat)try{gl=this.canvas.getContext("webgl2",{...contextOptions,antialias:false})}catch{}
    this.flat=!gl;this.blocked=!gl&&!launch.flat;
    const renderer=gl?import("./view").catch(()=>undefined):undefined;
    const manifest=await current(signal);
    const [atlas,saved,three]=await Promise.all([payload<Atlas>(manifest.index,signal),storage,renderer]);
    if(this.disposed)return;
    if(manifest.format!==atlas.format)throw new Error("Incompatible city data");
    if(!three){this.flat=true;this.blocked=!launch.flat}
    const data=saved?reconcile(saved,atlas,manifest.revision):fresh(manifest.revision,atlas.seed,matchMedia("(prefers-reduced-motion: reduce)").matches);
    const entry=resolvePlace(atlas,launch.at);
    const spawn=byId(atlas,atlas.spawn)!;
    let landing=entry&& !atlas.blocked.includes(entry.area)?entry:launch.resume&&saved?undefined:spawn;
    const stream=this.stream=new Stream(atlas,manifest,small,this.flat);
    if(!this.flat){
      const position=landing?.approach??data.anchor;
      await Promise.all([stream.arrive(position),stream.model("avatar"),stream.model("resident"),stream.model("tram"),stream.model("bellows")]);
    }
    if(this.disposed)return;
    const sim=this.sim=new Simulation(atlas,data,{ready:p=>this.flat||stream.ready(p),failed:p=>stream.missing(p),solids:p=>this.flat?atlas.barriers:stream.solids(p)},landing);
    sim.traffic.mobile=small||!stream.worker;
    if(!landing&&!canStand(sim.at,sim.ground,sim.at.y)){
      landing=byId(atlas,data.anchor.id)??spawn;
      if(!this.flat)await stream.arrive(landing.approach);
      sim.goto(landing);
    }
    if(!launch.resume&&!entry){
      sim.profile.route="";sim.clearWeather();sim.profile.automatic=true;
      if(!this.flat)sim.arriveFromTram();
    }
    this.quality=new Quality(...fps(this.setting,small));
    if(!this.flat&&gl&&three){
      try{
        this.view=new three.View(this.canvas,gl,stream,sim);
        this.view.effects=this.props.flags.effects;
        await this.view.prepare(this.quality);
      }catch(e) {
        if(this.disposed)return;
        console.error("Port 510 graphics",e);
        this.view?.dispose();this.view=undefined;
        this.flat=this.blocked=true;
      }
    }
    if(this.disposed)return;
    this.input=new Input(this.canvas,sim,this.command,()=>this.active&&!this.flat,()=>this.pause());
    this.store.change=()=>{if(this.store.state!=="saving")this.notify()};
    const opts={signal};
    this.canvas.addEventListener("webglcontextlost",this.lost,opts);
    this.canvas.addEventListener("webglcontextrestored",this.restore,opts);
    window.addEventListener("popstate",this.pop,opts);
    window.addEventListener("hashchange",this.hash,opts);
    window.addEventListener("resize",this.resize,opts);
    window.addEventListener("pagehide",this.checkpoint,opts);
    window.addEventListener("blur",()=>this.sound?.pause(),opts);
    document.addEventListener("visibilitychange",()=>{if(document.hidden)this.sound?.pause()},opts);
    window.addEventListener("focus",()=>{if(this.active&&!this.flat)this.sound?.play(this.setting)},opts);
    window.addEventListener("keydown",this.backKey,opts);
    this.ready=true;
    if(this.p.delivered)void this.restoreDelivery().catch(()=>this.say("Your photo is saved. Reopen the show to load the picture."));
    else if(this.view)void import("./show").then(m=>{if(!this.disposed&&!this.sent)this.view?.display(m.standby(),["pit-board","screen"])}).catch(()=>{});
    if(launch.sound)this.wakeSound();
    this.setRoute();
    this.checkpoint();
    try{
      if(!this.editor&&(localStorage.getItem("pit-wall:1")||localStorage.getItem("grand-prix:1")))
        void import("./trophies").then(async m=>{
          if(!this.disposed&&await m.restoreTrophies(localStorage,this.p))this.checkpoint();
        }).catch(()=>{});
    }catch{}
    this.props.ready();
    this.notify();
    if(launch.wall)this.open("wall");
    else if(entry?.kind==="building"&&landing===entry)this.visit(entry);
    else if(launch.at&&!entry)this.say("That address has moved. Try the directory.");
    this.raf=requestAnimationFrame(this.frame);
    if(!this.panel)requestAnimationFrame(()=>this.focus());
  }
  focus(){if(!this.disposed&&!this.panel&&!this.flat)this.canvas.focus({preventScroll:true})}
  resize=()=>{
    if(this.view?.owned){this.view.size(this.quality);this.view.first=true}
    this.notify();
  };
  backKey=(e:KeyboardEvent)=>{
    if(this.staged||document.querySelector(".p-arena dialog[open]"))return;
    if(!this.panel||e.key!=="Escape"||e.isComposing||e.defaultPrevented||e.repeat)return;
    e.preventDefault();this.back();
  };
  hash=()=>{
    const key=placeFromHash(location.hash,this.props.guide);
    const p=resolvePlace(this.atlas,key);
    if(p)this.open("map",p.id);
  };
  pop=()=>{
    if(this.panel&&history.state?.port510==="world")this.dismiss(false);
  };
  open(page:Page,id?:string,detail?:string,replace=false){
    if(this.disposed)return;
    if(!this.panel){
      this.savedFocus=document.activeElement instanceof HTMLElement?document.activeElement:undefined;
      history.pushState({port510:"overlay"},"");
    }
    if(replace)this.stack.pop();
    this.stack.push({page,id,detail,key:++this.key});this.quiet();
    this.input?.clear();this.clock.clear();this.lastFrame=0;
    this.checkpoint();this.notify();
  }
  async checkEditor(){
    if(!this.props.flags.editor||this.disposed||this.flat||this.editor)return;
    try{
      const res=await fetch("/api/city",{method:"POST",headers:{"Content-Type":"application/json","X-Port510":"editor"},
        body:JSON.stringify({op:"open"}),signal:this.signal.signal,cache:"no-store"});
      this.editAccess=res.ok?await res.json():undefined;
      if(!this.disposed)this.notify();
    }catch{this.editAccess=undefined}
  }
  async editCity(){
    if(this.editor||!this.editAccess||!this.view)return;
    try{
      const {Studio}=await import("./editor/studio");
      if(this.disposed||this.panel?.page!=="pause")return;
      this.editor=new Studio(this,this.editAccess);
      this.open("editor",undefined,undefined,true);
    }catch{this.error="The editor did not load. Your last checkpoint is safe.";this.open("rescue")}
  }
  back=()=>{
    if(this.pending){this.cancelTravel();return}
    if(this.stack.length<=1){this.dismiss();return}
    this.stack.pop();this.quiet();this.notify();
  };
  dismiss=(historyChange=true)=>{
    if(!this.stack.length)return;
    if(this.editor&&!this.editor.testing)this.editor.close();
    if(!this.flat&&!document.hidden)this.sound?.play(this.setting);
    this.stack=[];this.clock.clear();this.input?.clear();this.lastFrame=0;
    this.notify();
    if(historyChange&&history.state?.port510==="overlay")history.back();
    requestAnimationFrame(()=>{
      if(this.panel||this.disposed)return;
      if(this.savedFocus?.isConnected&&this.savedFocus!==document.body)this.savedFocus.focus({preventScroll:true});
      else this.focus();
      this.savedFocus=undefined;
    });
  };
  say(text:string,duration=3900){
    window.clearTimeout(this.toastTimer);this.toast=text;
    this.toastTimer=window.setTimeout(()=>{this.toast="";this.notify()},duration);
    this.notify();
  }
  checkpoint=()=>{
    if(!this.ready||this.disposed||this.editor)return;
    if(finishBook(this.p,this.atlas))this.say("City Pass complete · Harbour Suite unlocked on the radio.");
    if(!this.sim.ride)this.sim.anchor();
    void this.store.save(this.p);
  };
  async restoreProfile(profile:Profile){
    const next=reconcile(profile,this.atlas,this.stream.manifest.revision);
    const target=this.sim.map.get(next.anchor.id)??byId(this.atlas,this.atlas.spawn)!;
    if(!this.flat)await this.stream.arrive(target.approach);
    if(this.disposed)return;
    this.sim.profile=next;
    this.sim.weather=next.weather;
    this.picture=this.sent=undefined;
    await this.store.save(next,true);
    await this.travel(target,false);
    this.resize();
  }
  paint(model:string,shade:string){this.p.paints[model]=shade;this.checkpoint();this.notify()}
  applyReward(kind:"paint"|"scarf"){
    if(kind==="paint"&&this.p.unlocks.includes("neon-paint"))this.p.paints.coupe="#e44fd9";
    if(kind==="scarf"&&this.p.unlocks.includes("arcade-scarf"))this.p.scarf="#29dac9";
    this.checkpoint();this.say(kind==="paint"?"Neon coupe paint applied.":"Arcade scarf equipped.");
  }
  collectView(view:Profile["views"][string]){
    this.p.views[view.district]=view;
    award(this.p.postcards,view.district);
    this.checkpoint();
  }
  setPhoto(image:HTMLCanvasElement,info?:Picture){
    this.picture=image;
    if(info)this.p.photo=info;
  }
  async restoreDelivery(){
    const delivery=this.p.delivered;
    const image=this.sent??await (await import("./postcard")).recoverPrint(this,delivery);
    if(this.disposed||this.p.delivered!==delivery)return;
    if(!this.sent){this.sent=image;this.view?.display(image)}
    if(this.sim.complete&&this.view){
      const {poster}=await import("./show");
      if(!this.disposed&&this.sent===image)this.view?.lightShow(poster(image));
    }
    return image;
  }
  deliver(image:HTMLCanvasElement,sample:Picture){
    this.sent=image;
    this.p.delivered=this.p.photo??sample;
    this.view?.display(image);this.view?.showBoard();
  }
  setTime(value:number){this.p.clock=value;if(this.p.automatic)this.setWeather("automatic");this.sim.closures();this.setRoute(true);this.checkpoint();this.notify()}
  setWeather(value:Weather|"automatic"){
    this.p.automatic=value==="automatic";
    this.p.weather=value==="automatic"?activeWeather(this.sim.time,this.p.seed):value;
    this.sim.conditions(true);
    this.checkpoint();this.notify();
  }
  freeze(){this.sim.clockFrozen=!this.sim.clockFrozen;this.notify()}
  toggleRun(){this.input.toggled=!this.input.toggled;this.notify()}
  toggleFollow(){
    if(this.sim.guided?.length||this.sim.pilot){this.sim.guided=undefined;this.sim.pilot=undefined;this.notify()}
    else this.follow();
  }
  setMode(mode:Profile["mode"]){this.p.mode=mode;this.setRoute(true);this.notify();this.checkpoint()}
  retry(p?:Place){
    this.stream.failed.clear();this.stream.next=0;this.sim.notifiedGate=false;
    if(p)void this.travel(p);else this.dismiss();
  }
  edit(prefs:Partial<Preferences>){
    Object.assign(this.setting,prefs);
    this.sound?.adjust(this.setting);
    this.quality.limit(...fps(this.setting,this.small));
    this.resize();this.checkpoint();
  }
  pause(){
    if(this.active){this.open("pause");this.checkpoint()}
  }
  lost=(e:globalThis.Event)=>{
    e.preventDefault?.();
    this.contextGone=true;this.countLoss++;
    this.open("lost");
  };
  restore=()=>{
    if(this.disposed)return;
    this.contextGone=false;this.view?.reset();this.resize();
    this.notify();
  };
  useFlat(){
    this.flat=true;this.blocked=true;this.contextGone=false;
    this.view?.dispose();this.view=undefined;this.stream.shrink();
    this.dismiss();
  }
  command=(key:Action)=>{
    if(this.panel&&key==="pause"){this.back();return}
    if(!this.active)return;
    const sim=this.sim;
    switch(key){
      case "act":this.action();return;
      case "phone":this.open("phone");return;
      case "pause":this.pause();return;
      case "map":this.open("map");return;
      case "photo":this.open("photo");return;
      case "next":
        if(sim.at.ride&&this.task?.near){sim.dismount();this.notify();return}
        sim.cycle();this.notify();return;
      case "centre":sim.camera=sim.at.yaw;sim.tilt=.09;return;
      case "shoulder":sim.shoulder*=-1;return;
      case "wave":sim.gesture=1.8;sim.traffic.greet(sim);sim.cue("wave");return;
      case "special":
        if(sim.wheel){sim.wheel.view=(sim.wheel.view+1)%3;this.notify();return}
        if(sim.ride){sim.ride.view=(sim.ride.view+1)%3;return}
        if(sim.at.ride==="plough"){
          sim.blade=!sim.blade;sim.cue("click");this.say(sim.blade?"Blade down · 18 km/h limit":"Blade raised");return;
        }
        if(sim.at.ride){
          if(!sim.stopService())sim.cue(sim.at.ride==="tram"?"bell":"horn");
          return;
        }
        sim.gesture=1.4;sim.traffic.greet(sim);sim.cue("wave");return;
    }
  };
  action(){
    const sim=this.sim;
    if(sim.wheel){
      if(this.task?.step.verb==="photo"&&this.task.near)this.doTask();
      else{sim.leaveWheel();this.notify()}
      return;
    }
    if(sim.ride){void this.travel(sim.ride.service.line.id==="festival-510"?sim.ride.from:sim.ride.to,false);return}
    if(pressable(this.task,sim.at.ride)&&!sim.seat){this.doTask();return}
    if(sim.seat){sim.goto(sim.seat);return}
    if(sim.at.ride){if(sim.dismount())this.setRoute(true);this.notify();return}
    if(sim.prompt)this.visit(sim.prompt.p);
    else this.open("map");
  }
  visit(p:Place){
    if(!this.sim.canSee(p)){this.say("This address is closed. Reading is still available in Work.");return}
    const sim=this.sim;
    if(this.task?.target.id===p.id&&this.task.near){this.doTask();return}
    if(p.content){
      award(this.p.work,p.content);
      this.open("visit",p.id);return;
    }
    switch(p.handler){
      case "borrow":
        if(p.prefab==="racer"){this.open("races",p.id);return}
        if(this.flat){this.open("garage",p.id);return}
        if(sim.mount(p)){this.dismiss();this.setRoute(true)}break;
      case "talk":this.open("talk",p.id);break;
      case "rest":sim.seat=p;sim.at.speed=0;this.open("rest",p.id);break;
      case "signal":sim.cross=7;sim.cue("bell");this.say("Walk signal called. The crossing is yours.");break;
      case "climb":sim.climb(p);break;
      case "vault":sim.vault(p);break;
      case "transit":this.open("transit",p.id);break;
      case "ticket":
        if(award(this.p.tickets,p.id)){sim.cue("chime");sim.feel("collect");this.say("Transfer collected · "+p.label);this.checkpoint()}
        break;
      case "wall":this.open("wall",p.id);break;
      case "wheel":this.open("wheel",p.id);break;
      case "arcade":this.open("arcade",p.id);break;
      case "pickup":case "arch":{
        const offer=this.atlas.places.find(o=>o.kind==="activity"&&o.steps?.some(s=>s.target===p.id));
        this.open(offer?"job":"visit",offer?.id??p.id);break;
      }
      case "task":this.open("job",p.id);break;
      case "depot":this.open("garage",p.id);break;
      case "festival":this.open("festival",p.id);break;
      case "grand-prix":this.open("races",p.id);break;
      case "pit-wall":this.open("pit",p.id);break;
      case "radio":case "clock":this.open("radio",p.id);break;
      case "photo":this.open("photo",p.id);break;
      default:this.open("visit",p.id);
    }
    this.notify();
  }
  givePrint(p:Place){
    if(this.p.job?.id===p.id)abandon(this.sim);
    award(this.p.contacts,p.id);award(this.p.outcomes,p.id);award(this.p.seen,p.id);
    if(p.reward)award(this.p.unlocks,p.reward);
    this.checkpoint();this.setRoute(true);this.dismiss();this.say("Mira added to Messages · Race-night print");
  }
  async beginJob(p:Place,assisted:boolean){
    if(this.pending)return;
    if(!assisted&&!this.flat&&p.prefab==="route"&&distance(this.sim.at,p)>25){
      await this.travel(p,false,true);
      if(this.disposed||this.pending||distance(this.sim.at,p)>25)return;
    }
    if(begin(this.sim,p,assisted||this.flat)){
      this.checkpoint();this.setRoute(true);
      this.open("job",p.id,"active",true);
    }
  }
  endJob(){
    abandon(this.sim);this.checkpoint();this.setRoute(true);this.dismiss();this.say("Errand set aside. You can start it again at any time.");
  }
  retryJob(){retry(this.sim);this.setRoute(true);this.checkpoint();this.notify()}
  async boardFestival(){
    if(this.pending||this.flat||!this.p.unlocks.includes("harbour-suite"))return;
    const from=this.sim.map.get("stop-quay")!,to=this.sim.map.get("stop-harbour")!;
    if(this.sim.line.line.stops.some(id=>!this.sim.canSee(this.sim.map.get(id)!))){
      this.say("The festival line has a closed stop.");return;
    }
    const request=++this.request;
    this.pending="Boarding at 510 Quay";this.notify();
    try{
      const ride=festivalRide(this.sim.line,from,to);
      await this.stream.arrive(from.approach);
      if(this.request!==request||this.disposed)return;
      this.sim.goto(from);
      this.sim.takeSeat(ride);
      this.pending="";this.dismiss();this.say("Festival 510 · Seat view. Use View to change seats.");
    }catch{this.say("The platform is unavailable. Try boarding again.")}
    finally{if(request===this.request){this.pending="";this.notify()}}
  }
  async loan(){
    const j=this.task;
    if(!j||j.step.verb!=="board"||!j.step.vehicle||this.flat||this.pending)return;
    const {owner,target,state}=j;
    const remote=["brake-point","ribbon-run","marshals-lap","service-bay"].includes(owner.id);
    const spot=remote?owner:target;
    const request=++this.request;
    this.pending="Preparing "+target.label;this.notify();
    try{
      await Promise.all([this.stream.arrive(spot.approach),this.stream.model(target.prefab)]);
      if(this.disposed||request!==this.request||this.task?.state!==state)return;
      if(owner.prefab==="route"&&state.stage>0&&distance(this.sim.at,spot)>25)state.assisted=true;
      this.sim.goto(spot);
      const pose=remote?{x:spot.x,z:spot.z,y:this.sim.at.y,yaw:(spot.yaw??0)*rad}:undefined;
      if(!this.sim.mount(target,pose))throw Error();
      finishStep(this.sim,j);this.afterTask(owner,state.assisted);
    }catch{if(request===this.request)this.say("The loan could not load. Retry or choose Tour by name.")}
    finally{if(request===this.request){this.pending="";this.notify()}}
  }
  async assist(){
    const j=this.task;
    if(!j)return;
    j.state.assisted=true;
    if(!j.near)await this.travel(j.target,false,true);
    if(!this.pending&&this.task?.near&&!this.disposed)this.open("job",j.owner.id,"active",true);
  }
  doTask(answer?:number){
    const j=this.task;
    if(!j)return "";
    const {step,state,target}=j;
    if(!j.near)return "Move closer to "+target.label+".";
    if(target.prefab==="wheel"&&step.verb==="board"&&!state.assisted){
      this.sim.boardWheel(target);this.sim.wheel!.view=2;
      if(this.setting.reduced)this.sim.gondola(.5);
      finishStep(this.sim,j);this.afterTask(j.owner,false);return "";
    }
    if(step.verb==="brake"&&target.prefab==="stop"&&!state.assisted&&!this.sim.doors)this.sim.stopService();
    if(step.verb==="photo"){this.open("photo",target.id);return ""}
    if(step.verb==="launch"){
      if(target.circuit!==undefined){
        if(!this.flat)this.open("gp",target.id,(state.assisted?"ride-":"practice-")+target.circuit);
        else this.open("pit",target.id,"practice-"+target.circuit);
        return "";
      }
      this.open("play",target.content??target.id);return "";
    }
    if(step.options&&answer===undefined){this.open("job",j.owner.id,"active",true);return ""}
    if(step.verb==="board"&&target.prefab==="stop"&&!state.assisted){
      if(!this.sim.ride)this.open("transit",target.id);
      return "";
    }
    if(step.verb==="board"&&target.kind==="vehicle"&&!state.assisted){
      if(this.sim.at.ride!==target.prefab&&!this.sim.mount(target))return "Move to the vehicle first.";
      finishStep(this.sim,j);
    }else{
      const reason=respond(this.sim,answer);
      if(reason){
        if(!this.panel)this.say(reason);
        this.notify();return reason;
      }
    }
    this.afterTask(j.owner,state.assisted);
    return "";
  }
  afterTask(owner:Place,assisted:boolean){
    this.checkpoint();this.setRoute(true);
    const done=!this.task;
    if(done){
      this.sim.events=this.sim.events.filter(e=>e.type!=="finished");
      this.open("job",owner.id,"complete",true);
    }else if(assisted||this.flat)this.open("job",owner.id,"active",true);
    else{this.dismiss();this.say(this.task!.step.text)}
    this.notify();
  }
  read(id:string){
    award(this.p.work,id);this.open("read",id);
  }
  setRoute(force=false){
    const goal=this.sim.goal;
    if(!goal){this.route=undefined;this.routeFor="";this.nextTurn=undefined;return}
    if(this.sim.ride||this.routeFor===goal.id&&!force)return;
    this.routeFor=goal.id;this.routeTime=this.sim.elapsed;
    const q=this.sim.place(goal);
    const start={x:this.sim.at.x,z:this.sim.at.z};
    const layer=this.sim.at.layer;
    const vehicle=fleet[this.sim.at.ride];
    const mode=vehicle?(["water","air"].includes(vehicle.family)?"water":vehicle.family==="wheels"?"bike":"car"):this.p.mode;
    void this.stream.route({from:start,to:{x:q.x,z:q.z},avoid:this.sim.blocked,mode,layer}).then(path=>{
      if(this.disposed||this.routeFor!==goal.id)return;
      this.route=path;this.nextTurn=nextTurn(path,this.sim.at);
      this.notify();
    }).catch(()=>{});
  }
  pin(place:Place,follow=false) {
    this.p.route=place.id;this.sim.guided=undefined;this.sim.pilot=undefined;this.setRoute(true);
    this.checkpoint();this.dismiss();
    this.say("Directions to "+place.label);
    if(follow)this.follow();
  }
  follow(){
    const goal=this.sim.goal;
    if(!goal)return;
    const q=this.sim.place(goal);
    void this.stream.route({from:this.sim.at,to:q,mode:this.sim.at.ride?"car":"step-free",avoid:this.sim.blocked}).then(path=>{
      if(this.sim.goal?.id===goal.id){
        this.route=path;
        if(this.sim.at.ride){
          this.sim.pilot=pilot(this.sim,path);
          this.say(this.sim.pilot?"Drive assist on. Steer or brake to take over.":"Park here and continue on foot.");
        } else this.sim.guided=path.path.slice(1);
        this.notify();
      }
    }).catch(()=>{});
  }
  passStop(from:Place,to:Place,line:Simulation["line"]){
    const task=this.task;
    if(task?.step.verb==="board"&&task.target.id===from.id&&line.line.stops.includes(to.id))finishStep(this.sim,task);
    void this.travel(to,false);
  }
  async requestVehicle(stop:Place,p:Place){
    if(this.pending||this.flat)return;
    const request=++this.request;
    this.pending="Finding a clear bay";this.notify();
    try{
      const [{findBay}]=await Promise.all([import("../../../city/depot"),this.stream.arrive(stop.approach),this.stream.model(p.prefab)]);
      if(this.request!==request||this.disposed)return;
      const spot=findBay(this.sim,stop,p.prefab);
      if(!spot){this.pending="";this.say("No clear bay. You can still borrow the vehicle at its home.");return}
      this.sim.goto(stop);
      if(this.sim.mount(p,spot)){
        this.pending="";this.dismiss();this.setRoute(true);this.checkpoint();
      }
    }catch{if(request===this.request)this.say("This bay is unavailable. Try the home depot.")}
    finally{if(request===this.request){this.pending="";this.notify()}}
  }
  async hail(place:Place){
    if(this.pending||this.flat)return;
    const sim=this.sim,request=++this.request;
    this.input.clear();this.pending="Meeting your driver";this.notify();
    try{
      const from=byId(this.atlas,this.p.anchor.id)??byId(this.atlas,this.atlas.spawn)!;
      const route=await this.stream.route({from:{x:sim.at.x,z:sim.at.z},to:sim.place(place),mode:"car",avoid:sim.blocked,layer:sim.at.layer});
      if(this.disposed||request!==this.request)return;
      const ride=cabTrip(this.atlas,route,from,place);
      if(!ride||!sim.traffic.meetCab(ride)){this.pending="";this.say("No road connection. Try a nearby stop or go directly.");return}
      await Promise.all([this.stream.model("taxi"),this.stream.arrive(onLine(ride.service,0,1))]);
      if(this.disposed||request!==this.request)return;
      sim.takeSeat(ride);this.pending="";this.route=route;this.routeFor=place.id;
      this.dismiss();this.say("City taxi · "+place.label);
    } catch {
      if(request!==this.request||this.disposed)return;
      this.pending="";this.error="The taxi couldn’t reach the curb. You can retry or travel directly.";this.open("rescue",place.id);
    } finally{if(request===this.request)this.notify()}
  }
  cancelTravel(){++this.request;this.pending="";this.clock.clear();this.notify()}
  async travel(p:Place,open=true,keep=false){
    if(this.pending||!this.sim.canSee(p))return;
    const request=++this.request;
    this.input.clear();this.pending=p.label;this.error="";this.notify();
    try{
      const staging=this.sim.staging(p);
      if(!staging)throw new Error("No open landing");
      if(!this.flat)await this.stream.arrive(this.sim.place(staging));
      if(this.disposed||this.request!==request)return;
      if(this.p.job?.id&&this.sim.map.get(this.p.job.id)?.prefab==="route")this.p.job.assisted=true;
      this.sim.goto(staging);this.pending="";
      if(staging.prefab==="lookout")this.sim.camera=(staging.yaw??0)*rad;
      this.routeFor="";this.setRoute();this.checkpoint();
      if(this.view){
        this.view.first=true;
        if(staging.kind==="building")this.view.frame(staging);
        this.view.draw(1,this.quality);
      }
      const last=this.key;
      if(keep){this.notify();return}
      if(open&&p.handler)this.visit(p);
      if(this.key!==last&&this.panel)this.stack=[this.panel];
      else {this.dismiss();this.focus();if(!this.toast)this.say(p.label)}
    }catch{
      if(this.request!==request)return;
      this.pending="";
      this.error="That block couldn’t load. Your last position is safe.";
      this.open("rescue",p.id);
    }
    this.clock.clear();this.notify();
  }
  async recover(point:Point=this.sim.safe){
    if(!this.flat&&!this.stream.ready(point)){
      const dest=byId(this.atlas,this.p.anchor.id)??byId(this.atlas,this.atlas.spawn)!;
      await this.travel(dest,false);return;
    }
    this.sim.leaveRide();this.sim.reset(start(point,this.sim.ground.land,this.sim.safe.yaw));
    this.sim.safe={...this.sim.at};this.dismiss();this.checkpoint();this.say("Back on safe ground.");
  }
  adopt(pet:Profile["pet"]){
    if(pet){this.p.pet=pet;award(this.p.unlocks,"friend-"+pet)}
    this.p.companion=!!pet;this.checkpoint();this.notify();
  }
  souvenir(id:string,score:number){
    award(this.p.unlocks,id);this.p.scores[id]=Math.max(this.p.scores[id]??0,score);
  }
  outcome(id:string,success:boolean){
    if(!success)return;
    award(this.p.outcomes,id);
    if(this.atlas.work.some(w=>w.id===id))award(this.p.work,id);
    playStep(this.sim,id);
    if(["fleetview","quicture","hackcanada","wkt"].includes(id))award(this.p.stories,id);
    if(this.sim.complete&&this.p.stories.includes(id))void this.restoreDelivery().catch(()=>{});
    if(this.sim.goal?.content===id||byId(this.atlas,this.p.route)?.content===id)this.p.route="";
    this.sim.cue("chime");this.checkpoint();this.setRoute(true);
    this.open("results",id,undefined,true);
  }
  dispatch(e:Event){
    if(e.type==="sound"){
      if(this.active)this.sound?.cue(e.cue,this.sim);
      const labels={bell:"Streetcar bell",horn:"Horn",brake:"Braking",shutter:"Camera shutter",chime:"Chime",wave:"Wave",water:"",step:"",click:"",jump:""};
      if(labels[e.cue]&&this.setting.captions){this.caption=labels[e.cue];this.captionUntil=this.sim.elapsed+1.45}
    }else if(e.type==="feel"){
      const {kind,force}=e;
      this.view?.fx.event(kind,force,this.view);
      if(this.active)this.sound?.feel(kind,force,this.sim);
      if(kind==="hit"){
        this.input.rumble(force*.11,force*.07,70+force*13);
        if(force>4.6&&!this.setting.reduced&&!this.setting.steady)this.pauseUntil=performance.now()+Math.min(85,28+force*4);
      }else if(kind==="land")this.input.rumble((force-3)*.09,.2,45+force*5);
      else if(kind==="hop")this.input.rumble(0,.22,32);
      else if(kind==="collect"||kind==="cheer")this.input.rumble(.12,.5,110);
      else this.input.rumble(.25,.4,90);
    }else if(e.type==="message")this.say(e.text);
    else if(e.type==="finished")this.open("job",e.id,"complete");
    else if(e.type==="save")this.checkpoint();
    else if(e.type==="repair"&&!this.pending){
      this.error="This block isn’t ready. Wait here, retry, or choose another route.";
      this.open("rescue");
    }else if(e.type==="place") {
      const destination=byId(this.atlas,e.id);
      if(destination)void this.travel(this.sim.ride?.service.line.id==="festival-510"?this.sim.ride.from:destination,false);
    }else if(e.type==="recover")void this.recover();
    else if(e.type==="turn")this.setRoute(true);
  }
  frame=(now:number)=>{
    if(this.disposed||!this.ready)return;
    this.raf=requestAnimationFrame(this.frame);
    if(document.hidden)return;
    if(this.staged)return;
    this.input.poll();
    if(!this.active||this.flat)return;
    const {sim,quality,view}=this;
    const elapsed=now-this.lastFrame;
    if(!this.cadence.due(now,quality.fps,!this.lastFrame))return;
    const start=performance.now();
    if(now<this.pauseUntil)this.clock.previous=now;
    else this.alpha=this.clock.run(now,()=>sim.tick(this.input.sample()));
    if(sim.at.ride&&sim.at.drift>.35)this.input.rumble(.08,.16+sim.at.drift*.2,110);
    const alpha=this.alpha;
    const simCost=performance.now()-start;
    while(sim.events.length)this.dispatch(sim.events.shift()!);
    if(!this.active)return;
    this.sound?.update(sim);
    if(this.caption&&this.captionUntil<sim.elapsed)this.caption="";
    if(now-this.lastUi>=99){
      this.lastUi=now;
      if(sim.goal?.id!==this.routeFor)this.setRoute();
      if(this.route){
        this.nextTurn=nextTurn(this.route,sim.at);
        if(!sim.ride&&this.nextTurn.off>12&&sim.elapsed-this.routeTime>1.6)this.setRoute(true);
      }
      this.notify();
    }
    try {view?.draw(alpha,quality)}
    catch(error){
      console.error("Port 510 frame",error);
      this.error="The 3D view was interrupted. Your checkpoint is safe.";
      this.open("lost");
    }
    const cost=performance.now()-start;
    if(this.lastFrame&&view){
      const m=view.metrics;
      this.samples.push(elapsed,cost,simCost,m.gpu,view.tileCost,m.calls,m.triangles,m.width*m.height,m.memory,this.stream.allocation+this.samples.values.byteLength);
      if(quality.observe(elapsed,cost,m.gpu))this.resize();
    }
    this.lastFrame=now;
  };
  quit=()=>{
    this.checkpoint();this.props.exit();
  };
  dispose(){
    this.disposed=true;++this.request;
    window.cancelAnimationFrame(this.raf);window.clearTimeout(this.toastTimer);
    this.signal.abort();
    this.sound?.dispose();this.editor?.close();this.input?.dispose();this.view?.dispose();this.stream?.dispose();
    void this.store.close().catch(()=>{});
    this.listeners.clear();
  }
}
