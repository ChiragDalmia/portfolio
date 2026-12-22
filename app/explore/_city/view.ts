import * as T from "three";
import { fleet,type Place } from "../../../city/atlas";
import { blend,dt,type Quality } from "../../../city/time";
import { angle,clamp,distance,hash,mix,offset,rad,smooth,wrap,type Point,type Pose } from "../../../city/spatial";
import { onLine,ridePosition,scheduled } from "../../../city/transit";
import { canStand,hit } from "../../../city/motion";
import { Path } from "../../../city/path";
import type { Simulation } from "../../../city/sim";
import type { Stream } from "./stream";
import { kitFor } from "../../../city/catalogue";
import { shore } from "../../../city/terrain";
import { Cinema,emulated,look as picture } from "../cinema";
import { Particles } from "../particles";
import { Effects } from "./effects";
import { LAMPS,Shadows,type Caster } from "./daylight";
import { lightRig,mirrorRig,Workshop,type Rig } from "./rig";
import { Mirror } from "./mirror";
import { Meadow } from "./meadow";
import { StreetLife } from "./StreetLife";
import { Landscape } from "./landscape";
import { monitor } from "./monitor";
import type { Drawable } from "./native";
import { GpuTimer } from "./gpu";
import { Sky } from "./sky";

const mat=new T.Matrix4(),rotation=new T.Quaternion(),size=new T.Vector3(),origin=new T.Vector3();
const rot=new T.Euler(),aim=new T.Vector3(),ahead=new T.Vector3(),heart=new T.Vector3();
const screen=new T.Vector3();
const paintOf=(sim:Simulation,model:string)=>sim.profile.paints[model]??fleet[model]?.color;
function background(el:HTMLElement) {
  return getComputedStyle(el).getPropertyValue("--display").trim()||"sans-serif";
}
const shadowShape=()=>{
  const geo=new T.PlaneGeometry(2.7,2.7);geo.rotateX(-Math.PI*.5);return geo;
};
function softDisc(){
  const n=64,data=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++){
    const d=Math.hypot(i%n-31.5,Math.floor(i/n)-31.5)/31.5;
    data[i*4+3]=255*smooth(1-d);
  }
  const t=new T.DataTexture(data,n,n);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t;
}
function brass(){
  const p=new T.Shape();
  p.moveTo(-.35,.19);p.lineTo(.35,.19);p.lineTo(.35,.061);
  p.absarc(.35,0,.061,Math.PI/2,Math.PI*1.5,false);p.lineTo(.35,-.19);
  p.lineTo(-.35,-.19);p.lineTo(-.35,-.061);
  p.absarc(-.35,0,.061,-Math.PI/2,Math.PI/2,false);p.closePath();
  for(let i=0;i<5;i++){const punch=new T.Path();punch.absarc(.16,-.136+i*.068,.016,0,2*Math.PI);p.holes.push(punch)}
  const hole=new T.Path();hole.absarc(-.119,0,.086,0,2*Math.PI);p.holes.push(hole);
  return new T.ExtrudeGeometry(p,{depth:.066,bevelThickness:.007,bevelSize:.006,bevelSegments:1,curveSegments:4});
}
function solidColor(c:string){return new T.MeshBasicMaterial({color:c})}
const palettes=["#ffc04a","#df414b","#f4823e","#318abc","#47a688","#af56a7"];
export const outfit=(p:Place)=>({coat:p.color,scarf:palettes[hash(1,p.id)%palettes.length]});
export type Metrics={calls:number;triangles:number;memory:number;width:number;height:number;fps:number;gpu:number};
export type Overlay={x:number;y:number;away:boolean;distance:number;side:number};
export type CameraMode="follow"|"wide"|"seat";
export type ReturnAnchor={yaw:number;tilt:number;pose:Pose};

export class View {
  renderer:T.WebGLRenderer;
  gpu:GpuTimer;
  tileCost=0;
  canvas:HTMLCanvasElement;
  camera=new T.PerspectiveCamera(53,1,.075,1420);
  scene=new T.Scene();light={...lightRig(),...mirrorRig()};sky:Sky;
  traffic:StreetLife;cinema:Cinema;shade:Shadows;mirrors:Mirror;meadow:Meadow;particles:Particles;fx:Effects;
  picture=picture();beacons:{x:number;y:number;z:number;w:number}[]=[];lampClock=0;
  // The lens: how far out the boom is, how long it has been held in, the
  // eased height it follows, and how hard the last knock was.
  boom=1;held=0;eyeline=0;lens=52;trauma=0;beat=0;moment=0;leap=0;glance=0;nod=0;close=false;
  disc=softDisc();
  landscape:Landscape;workshop:Workshop;
  shadows=new T.InstancedMesh(shadowShape(),new T.MeshBasicMaterial({color:"#ffffff",map:this.disc,transparent:true,opacity:.5,depthWrite:false,polygonOffset:true,polygonOffsetUnits:-1,polygonOffsetFactor:-1}),150);
  signals=new T.InstancedMesh(new T.SphereGeometry(.148,8,5),solidColor("#ffffff"),16);
  arrows=new T.InstancedMesh(new T.ConeGeometry(.24,.51,4),solidColor("#ffd73e"),64);
  pickups=new T.InstancedMesh(brass(),solidColor("#ffbe29"),92);
  shadowCount=0;stream:Stream;sim:Simulation;
  last=0;warm=false;owned=true;level=0;
  mode:CameraMode="follow";
  metrics:Metrics={calls:0,triangles:0,memory:0,width:0,height:0,fps:0,gpu:0};
  effects=true;
  elapsed=0;frames=0;shot=false;first=true;
  overlay?:Overlay;
  current:Pose;
  depth=0;
  cache=new Map<string,T.Texture>();
  screens=new Map<string,T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>>();
  photo?:T.Texture;
  marquee?:T.Texture;
  target?:Point;
  reveal?:{door:Place;body:Pose;camera:number;tilt:number;end:number};
  // The establishing shot of a doorway, handed over to the follow camera.
  welcome?:{door:Place;body:Pose;camera:number;tilt:number;until:number;k:number;moved:boolean};
  room?:Place;
  survey?:{centre:Point;range:number;yaw:number;pitch:number};
  practiceRoad?:Path;
  rebind(stream:Stream,sim:Simulation){
    this.workshop.sweep(true);this.landscape.dispose();
    this.sim=sim;this.stream=stream;this.current=sim.at;this.reveal=this.welcome=undefined;
    this.practiceRoad=undefined;
    for(const obj of this.screens.values()){obj.removeFromParent();obj.geometry.dispose();obj.material.dispose()}
    this.screens.clear();this.marquee?.dispose();this.photo?.dispose();this.photo=undefined;
    this.landscape=new Landscape(this.scene,stream,this.light,background(this.canvas));
    this.workshop=new Workshop(stream,this.light);
    this.meadow.forget();this.lampPosts();this.fx.clear();this.particles.clear();
    this.first=true;
  }
  constructor(canvas:HTMLCanvasElement,context:WebGL2RenderingContext,stream:Stream,sim:Simulation) {
    this.stream=stream;this.canvas=canvas;this.sim=sim;
    const renderer=new T.WebGLRenderer({canvas,context,alpha:false,antialias:context.getContextAttributes()?.antialias===true,powerPreference:"high-performance"});
    this.renderer=renderer;
    this.gpu=new GpuTimer(context);
    this.renderer.info.autoReset=false;this.renderer.setClearColor(0x94d0eb);
    this.workshop=new Workshop(stream,this.light);
    this.cinema=new Cinema(renderer,stream.small,this.light);
    this.light.direct.value=this.cinema.capable?0:1;
    this.shade=new Shadows(renderer,this.light,stream.small);this.mirrors=new Mirror(this.light);
    this.traffic=new StreetLife(this.scene,this.light);
    this.sky=new Sky(this.scene,this.light,!stream.small);
    this.meadow=new Meadow(this.scene,this.light,stream.small);
    this.particles=new Particles(this.scene,this.light,stream.small?220:480);
    this.fx=new Effects(this.scene,stream.small);
    this.landscape=new Landscape(this.scene,stream,this.light,background(canvas));
    this.current=sim.at;
    for(const b of [this.shadows,this.signals,this.arrows,this.pickups]){
      b.frustumCulled=false;b.count=0;this.scene.add(b);
    }
    this.signals.setColorAt(0,new T.Color("#ffcd43"));
    this.shadows.renderOrder=2;
    this.lampPosts();
  }
  // Everything that glows after dark. The nearest few light their surroundings.
  lampPosts(){
    this.beacons=[];
    for(const p of this.sim.atlas.places){
      if(p.prefab!=="post"&&p.prefab!=="stop")continue;
      const y=this.sim.ground.land.ground(p.x,p.z),stop=p.prefab==="stop",q=stop?offset(p,(p.yaw??0)*rad,0,-1.7):p;
      this.beacons.push({x:q.x,y:y+(stop?2.3:kitFor(p).h),z:q.z,w:stop?.7:1});
    }
  }
  lampLight(p:Point){
    if(this.light.lamp.value.x<.01||--this.lampClock>0)return;
    this.lampClock=12;
    const at=offset(p,this.sim.camera,0,7);
    const extra=this.landscape.lamps(p);
    const near=[...this.beacons.filter(b=>distance(b,at)<48),...extra].sort((a,b)=>distance(a,at)-distance(b,at));
    for(let i=0;i<LAMPS;i++){
      const b=near[i];
      if(b)this.light.lamps.value[i].set(b.x,b.y,b.z,b.w);else this.light.lamps.value[i].w=0;
    }
  }
  kick(amount:number){if(!this.sim.settings.reduced&&!this.sim.settings.steady)this.trauma=Math.min(1,this.trauma+amount)}
  size(q:Quality){
    const {clientWidth,clientHeight}=this.canvas;
    const w=Math.max(1,clientWidth),h=Math.max(1,clientHeight);
    const p=this.sim.settings;
    const limit=this.stream.small?948000:2090000;
    const battery=p.graphics==="Battery";
    const factor=battery?.73:p.graphics==="High"?1:p.graphics==="Balanced"?.9:1;
    const ratio=Math.min(window.devicePixelRatio||1,Math.sqrt(limit/(w*h)))*factor*[1,.86,.76,.7,.66,.6][q.level];
    const width=Math.max(2,Math.floor(w*ratio)),height=Math.max(2,Math.floor(h*ratio));
    if(width!==this.canvas.width || height!==this.canvas.height){
      this.renderer.setSize(width,height,false);
      this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
    }
    this.metrics.width=width;this.metrics.height=height;
    this.level=battery?Math.max(3,q.level):q.level;
  }
  reset(){
    this.first=true;this.owned=true;
    this.renderer.resetState();this.renderer.setRenderTarget(null);
    this.renderer.setScissorTest(false);this.renderer.autoClear=true;
    this.renderer.info.autoReset=false;this.renderer.setClearColor(0x94d0eb);
    this.last=0;
  }
  monitor(canvas:Drawable){return monitor(this.renderer,canvas)}
  borrow(){
    this.owned=false;this.cinema.release();this.renderer.resetState();
    this.renderer.setRenderTarget(null);this.renderer.info.autoReset=true;
    this.renderer.setPixelRatio(1);
    return this.renderer;
  }
  shadow(p:Pose,w:number,d:number,base=p.y) {
    if(this.shadowCount>=150)return;
    origin.set(p.x-.087,base+.033,p.z-.071);
    rotation.setFromEuler(rot.set(0,p.yaw,0));size.set(w*.57,1,d*.56);
    this.shadows.setMatrixAt(this.shadowCount++,mat.compose(origin,rotation,size));
  }
  cameraAt(p:Pose,delta:number){
    const sim=this.sim,a=sim.at,f=fleet[a.ride];
    if(this.survey){
      const w=this.canvas.clientWidth,h=this.canvas.clientHeight;
      const panel=document.querySelector<HTMLElement>(".ed aside:not([hidden])");
      if(panel&&h>w&&w<761)this.camera.setViewOffset(w,h,0,h*.158,w,h);
      else if(panel)this.camera.setViewOffset(w,h,Math.min(w*.17,panel.offsetWidth*.42),0,w,h);
      else this.camera.clearViewOffset();
      const {centre,range,yaw,pitch}=this.survey;
      const site=offset(centre,yaw,0,range*Math.cos(pitch));
      const terrain=sim.ground.land.ground(centre.x,centre.z);
      this.camera.position.set(site.x,terrain+range*Math.sin(pitch),site.z);
      this.camera.fov=53;this.camera.updateProjectionMatrix();
      this.camera.lookAt(centre.x,terrain,centre.z);
      this.camera.updateMatrixWorld();return;
    }
    if(this.camera.view?.enabled)this.camera.clearViewOffset();
    const steady=sim.settings.steady,ride=sim.ride;
    if(sim.wheel){
      const w=sim.wheel;
      const centre=w.anchor;
      const y=sim.ground.land.ground(centre.x,centre.z);
      const turn=w.theta/(Math.PI*2),look=wrap(sim.camera-p.yaw);
      if(w.view===0){
        const away=this.camera.aspect<.9?135:93;
        const focus=offset(centre,p.yaw,0,-4.7);
        const eye=offset(focus,p.yaw+look+mix(.1,.72,turn),0,away);
        this.camera.position.set(eye.x,y+30+12*Math.sin(turn*Math.PI),eye.z);
        this.camera.lookAt(focus.x,y+36,focus.z);
      }else{
        // Follow the cabin off the platform, take a seat above the trees, and
        // pan slowly. Looking around works all the way.
        const out=w.view===1?1:-1,seat=smooth((turn-.045)/.12)*(1-smooth((turn-.9)/.08));
        const facing=p.yaw+(out>0?0:Math.PI)+mix(-1.05,.85,turn)+look;
        const cabin=offset(p,p.yaw,0,out*1.67),crane=offset(p,p.yaw,-9,out*15);
        this.camera.position.set(mix(crane.x,cabin.x,seat),p.y+mix(4.2,1.22,seat),mix(crane.z,cabin.z,seat));
        const far=offset(cabin,facing,0,140);
        this.camera.lookAt(mix(p.x,far.x,seat),mix(p.y,p.y+1.1-(p.y-y)*.62-(sim.tilt-.09)*120,seat),mix(p.z,far.z,seat));
      }
      this.camera.updateMatrixWorld();
      return;
    }
    const tower=a.flying;
    const run=f?Math.min(1,Math.abs(a.speed)/30):0;
    const portrait=this.camera.aspect<.85;
    const speed=tower?1.28:run;
    const tram=ride?.service.line.model==="tram",bus=ride?.service.line.model==="bus";
    const passenger=ride?.service.line.model;
    const size=f?Math.min(10,f.d*.58)+1:ride?tram?18:bus?9:passenger==="ferry"?12:passenger==="chair"?3:passenger==="taxi"?4.3:6:0;
    const lift=steady?2.16:0;
    const seat=ride?.view===1||this.mode==="seat";
    const radius=seat?.16:(ride?.view===2?16:5.51)+size+.58*speed+(portrait?.65:0)+lift;
    const height=seat?tram||bus?2.25:passenger==="ferry"?2.76:passenger==="funicular"?2.13:1.48:2.27+(portrait?.37:0)+size*.32+lift+speed*.35+radius*Math.sin(sim.tilt);
    const side=seat?0:ride?(tram?ride.view===2?14:6.5:Math.min(size*.68,5))*sim.shoulder:(f?.12:.42)*sim.shoulder;
    const dir=sim.camera;
    const target=offset(p,seat&&ride?p.yaw:dir,side,seat&&ride?(tram?14.93:bus?6.34:passenger==="chair"?.72:passenger==="ferry"?4.92:passenger==="funicular"?3.41:2.67):-radius*Math.cos(sim.tilt));
    const base=p.y+(f?1.428:1.31);
    const walls=sim.ground.solid(p);
    const skip=ride?.from.id??sim.seat?.id,from={...p,y:base};
    const reach=(at:Point,r:number)=>{const c=hit(from,at,walls,r,.31,skip);return c?clamp(c.t-.032,ride?.87:.09,1):1};
    const clear=seat?1:reach(target,.25),calm=sim.settings.reduced;
    let t=clear;
    if(!seat&&!ride){
      // Feelers either side draw the boom in before the lens meets a corner.
      const swing=(r:number)=>offset(p,wrap(dir+r),side,-radius*Math.cos(sim.tilt));
      const soft=Math.min(reach(swing(.3),.12),reach(swing(-.3),.12));
      t=Math.min(clear,mix(clear,Math.max(soft,.44),.3));
    }
    if(this.first||calm){this.boom=calm?clear:t;this.held=0}
    else if(t<this.boom-.004){this.boom=Math.min(clear+.05,mix(this.boom,t,1-Math.exp(-delta*13)));this.held=.3}
    else if((this.held-=delta)<=0)this.boom=mix(this.boom,t,1-Math.exp(-delta*2.5));
    const near=this.boom,tight=1-smooth((near*radius-.7)/2.3);
    // Kerbs, steps and hops move the body, not the horizon.
    const direct=this.first||calm||a.flying||!!ride||!!sim.arrival;
    this.eyeline=direct?p.y:clamp(mix(this.eyeline,p.y,1-Math.exp(-delta*(f?11:7.5))),p.y-1.15,p.y+.7);
    const level=this.eyeline;
    const tx=mix(p.x,target.x,near),tz=mix(p.z,target.z,near);
    const ty=Math.max(sim.ground.land.sample(tx,tz,p.y,a.layer).y+.526,level+base-p.y+(height+p.y-base)*near+tight*(f?1.2:.95),
      // A boom shorter than the vehicle would leave the lens in the cabin.
      f&&!seat?level+mix(0,f.w*1.12+1.5,1-smooth((near*radius-f.d*.5-.4)/1.8)):-99);
    const far=Math.hypot(this.camera.position.x-tx,this.camera.position.z-tz);
    const ease=this.first||calm||far>radius*.77+3?1:1-Math.exp(-delta*(22-run*6));
    this.camera.position.lerp(aim.set(tx,ty,tz),ease);
    this.close=!f&&!ride&&!seat&&Math.hypot(this.camera.position.x-p.x,this.camera.position.y-p.y-1.2,this.camera.position.z-p.z)<.86;
    const targetHeight=seat?height:1.425+(portrait?.111:0)+size*.201+speed*.45;
    const look=offset(p,dir,(ride&&!seat?side*.07:side)+(f&&!steady?clamp(a.turn*a.speed*.16,-1.5,1.5):0),seat?35:2.62+speed*6);
    const cameraFocus=(seat?targetHeight:targetHeight-radius*Math.sin(sim.tilt)*.172)+(seat?0:level-p.y);
    const show=this.reveal;
    const trip=sim.arrival;
    if(show&&(sim.elapsed>show.end||distance(show.body,p)>.12||show.camera!==sim.camera||show.tilt!==sim.tilt||sim.at.ride))this.reveal=undefined;
    if(this.reveal){
      const door=this.reveal.door,angle=(door.yaw??0)*rad,base=sim.ground.land.ground(door.x,door.z);
      const centre=offset(door,angle,-3.35,0);
      const site=offset(centre,angle,0,Math.max(10.2,10.7/this.camera.aspect));
      const t=sim.settings.reduced?1:smooth((this.reveal.end-sim.elapsed)/.95);
      this.camera.position.lerp(aim.set(site.x,base+2.86,site.z),t);
      this.camera.lookAt(mix(look.x,centre.x,t),mix(p.y+cameraFocus,base+2.62,t),mix(look.z,centre.z,t));
    }else if(this.welcome&&!this.shot){
      const w=this.welcome,kit=kitFor(w.door),yaw=(w.door.yaw??0)*rad,ground=sim.ground.land.ground(w.door.x,w.door.z);
      w.moved||=distance(w.body,p)>.12||w.camera!==sim.camera||w.tilt!==sim.tilt||!!a.ride;
      if(w.moved||sim.elapsed>w.until)w.k-=delta/(w.moved?.5:1.25);
      const t=smooth(w.k),out=clamp(Math.max(kit.w*.68/Math.min(1.5,this.camera.aspect),kit.h*1.05),9,portrait?26:21);
      const site=offset(w.door,wrap(w.camera+Math.PI),0,out),eye=ground+clamp(kit.h*.3,2.4,4.4);
      const c=hit({...p,y:ground+3.2},site,walls.filter(b=>Math.min(b.w,b.d)>1.3),.35,.4,w.door.id),free=c?clamp(c.t-.05,.35,1):1;
      this.camera.position.lerp(aim.set(mix(p.x,site.x,free),eye,mix(p.z,site.z,free)),t);
      const mid=offset(w.door,yaw,0,-1);
      this.camera.lookAt(mix(look.x,mid.x,t),mix(p.y+cameraFocus,ground+clamp(kit.h*.4,2.6,5.4),t),mix(look.z,mid.z,t));
      if(w.k<=0)this.welcome=undefined;
    }else if(trip){
      // From the open centre doors, follow the step down and swing behind
      // the jacket. Camera or movement input hands control back on that tick.
      const u=smooth(trip.elapsed/trip.duration);
      const x=mix(trip.start.x-3.12,tx,u),z=mix(trip.start.z+7.36,tz,u);
      this.camera.position.set(x,mix(p.y+1.84,ty,u)+Math.sin(u*Math.PI)*1.17,z);
      this.camera.lookAt(mix(p.x+.62,look.x,u),p.y+mix(1.26,cameraFocus,u),mix(p.z,look.z,u));
    }else this.camera.lookAt(look.x,p.y+cameraFocus,look.z);
    const still=steady||calm;
    const fov=(portrait?61:52)+(still?0:f?run*9+a.drift*2:!ride?clamp((Math.abs(a.speed)-2.6)/2.9)*4:0);
    this.lens=this.first||still?fov:mix(this.lens,fov,1-Math.exp(-delta*4.5));
    if(Math.abs(this.camera.fov-this.lens)>.03){this.camera.fov=this.lens;this.camera.updateProjectionMatrix()}
    this.trauma=Math.max(0,this.trauma-delta*1.9);
    if(!still&&!this.shot){
      const s=this.trauma**2,rush=f&&!a.flying?clamp((Math.abs(a.speed)-19)/14)*.0011:0,k=sim.elapsed*31+this.trauma*17;
      if(s+rush>.0002){
        this.camera.rotateX(Math.sin(k*1.13)*Math.cos(k*.37)*(s*.036+rush));
        this.camera.rotateY(Math.sin(k*.91+2)*Math.cos(k*.43)*(s*.032+rush));
        this.camera.rotateZ(Math.sin(k*.77+4)*s*.03);
      }
    }
    this.camera.updateMatrixWorld();
  }
  near(p:Point,max=108) {return distance(this.current,p)<max}
  addCar(id:string,model:string,p:Pose,travel=0,steer=0,roll=0,pitch=0,door=0,forced=false) {
    const v=fleet[model];
    const d=distance(this.current,p);
    if(!forced && d>(this.stream.small?91:140)-this.level*6)return;
    const rig=this.workshop.borrow(model+(d>39&&!forced?"-mid":""),id,this.scene,{body:paintOf(this.sim,model)});
    if(!rig)return;
    const calm=this.sim.settings.reduced,wet=v&&["water","air"].includes(v.family);
    if(model==="plane"&&!(id==="self"&&this.sim.at.flying))roll*=.3;
    if(!calm&&d<48&&v&&!wet&&v.family!=="wheels"&&v.family!=="rail")rig.settle(p,this.beat,v.family==="utility"?1.35:1,p.y<=this.sim.at.floor+.1||id!=="self");
    let float=0;
    if(wet&&!calm&&p.y<.4){
      const t=this.sim.elapsed+p.x*.31,k=1/(1+v.d*.16);
      float=Math.sin(t*1.35)*.055;pitch+=Math.sin(t*1.1+1)*.034*k+(id==="self"?clamp(Math.abs(this.sim.at.speed)*.0065,0,.1):0);roll+=Math.sin(t*.92)*.045*k;
    }
    rig.put(p,float,pitch,roll);
    if(d<57||forced)rig.drive(travel,steer,this.sim.elapsed,door);
    rig.gloss.value=v?.family==="wheels"?.35:.8;
    if(v)this.shadow(p,v.w,v.d);
    if(v&&this.sky.night>.2&&d<120&&!["water","air","wheels","snow"].includes(v.family))this.headlights(p,v.w,v.d,model==="tram"?1.1:.72);
    return rig;
  }
  headlights(p:Pose,w:number,d:number,y:number,back=true){
    for(const side of [-1,1]){
      this.traffic.box(offset(p,p.yaw,side*w*.34,d*.497),p.y+y,p.yaw,.24,.14,.06,"#fff0cf",0,0,5);
      if(back)this.traffic.box(offset(p,p.yaw,side*w*.36,-d*.497),p.y+y,p.yaw,.24,.12,.06,"#ff2a1c",0,0,3.4);
    }
  }
  convoy(id:string,model:string,p:Pose,travel:number,rail?:{s:number;direction:number;open:boolean},force=false){
    if(rail){
      for(let j=0;j<5;j++){
        const q=onLine(this.sim.line,rail.s,rail.direction,j);
        if(j===4)q.yaw+=Math.PI;
        if(force&&this.sim.at.ride==="tram")Object.assign(q,offset(q,q.yaw,0,0));
        const mid=distance(this.current,q)>55;
        const type=j===0||j===4?"tram":"bellows";
        const rig=this.workshop.borrow(type+(mid?"-mid":""),id+j,this.scene,{body:"#ea3232"});
        if(!rig)continue;
        rig.put(q);rig.drive(travel,0,this.sim.elapsed,rail.open?.52:0);
        this.shadow(q,2.75,5.63);
      }
    }else this.addCar(id,model,p,travel);
  }
  actors() {
    const sim=this.sim,a=sim.at,p=this.current,def=fleet[a.ride],reduced=sim.settings.reduced;
    const time=sim.elapsed,roll=reduced?0:a.roll;
    let vehicle:Rig|undefined;
    if(a.ride==="tram")this.convoy("self","tram",p,a.stride,{s:a.along,direction:a.heading,open:sim.doors>0},true);
    else if(def)vehicle=this.addCar("self",a.ride,p,a.stride,a.turn,roll,a.pitch,sim.doors?.84:a.boarding*2,true);
    if(vehicle&&a.ride==="plough"){vehicle.rotate("Blade",sim.blade?0:-.69);vehicle.update()}
    const ride=sim.ride;
    if(!this.survey&&!ride&&!sim.wheel&&(!def||def.family==="wheels"||a.ride==="kayak"||a.ride==="jetski"||a.ride==="sled"||a.ride==="snowmobile"||a.ride==="cart"||a.ride==="convertible")){
      const person=this.workshop.borrow("avatar","hero",this.scene,{scarf:sim.profile.scarf});
      if(person){
        let current=p,dy=0;
        const onBoard=["board","scooter"].includes(a.ride);
        const clip=sim.gesture>0?"wave":sim.seat?"sit":a.surface==="water"&&!def?"swim":
          onBoard?"board":a.ride==="kayak"?"paddle":def?.family==="wheels"&&a.ride!=="moto"?"cycle":def?"drive":a.speed>.15?"walk":"idle";
        if(def&&vehicle){
          const q=vehicle.socket("Seat");
          const y=q.y-(onBoard?.081:.77);
          current={x:q.x,y,z:q.z,yaw:p.yaw+(onBoard&&a.ride==="board"?.91:0)};
        } else if(sim.seat)dy=-.26;
        else if(a.surface==="water")dy=-.78+(reduced?0:Math.sin(time*1.9)*.04);
        else if(!reduced)dy=.032*Math.abs(Math.sin(a.stride*3.4));
        const walking=!def&&!sim.seat&&a.surface!=="water",up=walking&&p.y>a.floor+.05;
        this.leap=reduced||!walking?0:mix(this.leap,up?1:0,1-Math.exp(-this.beat*(up?20:14)));
        let bank=0,pitch=a.surface==="water"&&!def?1.05:0;
        if(walking&&!reduced){
          const s=person.sus,turned=this.beat>0&&s.live?clamp(wrap(p.yaw-s.yaw)/this.beat,-5,5):0;
          s.yaw=p.yaw;s.live=true;
          this.glance=mix(this.glance,-turned*Math.min(a.speed,5.5)*.012,1-Math.exp(-this.beat*9));
          bank=this.glance;pitch=-a.speed*.017;
        }
        person.put(current,dy,pitch,roll+bank);
        person.stretch(walking?1+this.fx.squash:1);
        const near=walking&&a.speed<.15&&sim.gesture<=0?sim.prompt?.p:undefined;
        const face=near?clamp(wrap(angle(p,near)-p.yaw),-.95,.95):0;
        person.sus.dive=0;this.nod=mix(this.nod,near&&Math.abs(wrap(angle(p,near)-p.yaw))<1.9?face:0,1-Math.exp(-this.beat*5));
        person.person(clip,clip==="walk"?a.stride*.42:time,Math.abs(a.speed),reduced,this.beat,reduced||!walking?undefined:()=>{
          if(this.leap>.01)person.leap(this.leap,a.rise);
          if(Math.abs(this.nod)>.02)person.bend("Head",.9,.04,this.nod,0);
        });
        if(this.close&&!def)person.node.visible=false;
        if(!def&&a.surface!=="water")this.shadow(current,.93,.87,a.floor);
      }
    }
    if(!this.survey&&sim.profile.companion&&sim.profile.pet&&sim.onFoot&&a.surface!=="water"){
      const q=offset(p,p.yaw,.781,-.48);
      if(canStand(q,sim.ground,a.floor,undefined,.174)){
        const friend=this.workshop.borrow(sim.profile.pet,"companion",this.scene);
        if(friend){
          const stride=reduced?0:Math.sin(a.stride*5)*Math.min(1,a.speed*.61);
          const body={...q,y:sim.ground.land.sample(q.x,q.z,a.floor).y,yaw:p.yaw};
          friend.put(body,Math.abs(stride)*.059);
          friend.rotate("Tail",0,reduced?0:Math.sin(time*4)*.45);
          friend.rotate("Head",0,a.speed<.1?-.46:0,reduced?0:.084*Math.sin(time*2));
          for(const name of ["FrontL","BackR"])friend.rotate(name,stride*.59);
          for(const name of ["FrontR","BackL"])friend.rotate(name,-stride*.59);
          friend.update();this.shadow(body,.54,.805);
        }
      }
    }
    if(ride?.service.line.id==="festival-510"){
      const s=ridePosition(ride);
      this.convoy("festival-510","tram",p,s,{s,direction:ride.direction,open:a.speed<.18});
    }
    if(ride?.taxi)this.addCar("cab","taxi",p,ridePosition(ride),0,0,0,0,true);
    for(const service of sim.services) {
      const trip=ride?.service===service?ride:undefined;
      const t=scheduled(service,time);
      const along=trip?ridePosition(trip):t.s,dir=trip?trip.direction:t.direction;
      const q=onLine(service,along,dir,2);
      if(!this.near(q,146)&&!trip)continue;
      const model=service.line.model;
      if(model==="tram")this.convoy(service.line.id,model,q,along,{s:along,direction:dir,open:trip?a.speed<.18:t.waiting});
      else {
        const pitch=model==="funicular"?Math.atan2(q.y-onLine(service,along+2*dir,dir).y,2):0;
        const open=trip?a.speed<.2:t.waiting;
        const rig=this.addCar(service.line.id,model,q,along,0,0,pitch,open?.6:0,!!trip);
        if(rig&&model==="chair"&&trip&&trip.view!==1){
          const rider=this.workshop.borrow("avatar","lift-rider",this.scene,{scarf:sim.profile.scarf});
          if(rider){rider.put(q,-.413);rider.person("sit",time,0,reduced)}
        }
      }
    }
    let people=0,cars=0;
    if(!this.survey&&sim.region==="bay"&&Math.abs(p.z)<225){
      const road=sim.atlas.roads.find(v=>v.circuit===0);
      if(road){
        const track=this.practiceRoad??=new Path(road.points);
        const s=(time*32+43)%track.total;
        const demo=track.body(s,2.85);
        if(this.near(demo,139)&&distance(demo,p)>4)this.addCar("test-driver","racer",demo,s,0,0,Math.atan2(track.on(s+1).y-track.on(s-1).y,2));
      }
    }
    const shown=sim.atlas.places.filter(q=>q.kind==="vehicle"||q.kind==="npc"||q.prefab==="wheel"||q.prefab==="lodge");
    for(const q of shown){
      if(!sim.canSee(q))continue;
      const parked=sim.parked?.origin===q.id?sim.parked:sim.mission?.origin===q.id?sim.mission:undefined;
      const actual=q.kind==="npc"?sim.place(q):parked??q;
      const d=distance(p,actual);
      if(d>(q.prefab==="wheel"||q.prefab==="lodge"?376:this.stream.small?89:137))continue;
      const ground=sim.ground.land.sample(actual.x,actual.z);
      const origin={...actual,y:ground.y,yaw:(q.yaw??0)*rad};
      if(q.kind==="vehicle"){
        if(sim.origin===q.id||cars>=(this.stream.small?8:17))continue;
        if(q.prefab==="tram"){
          if(d<80&&!sim.ride&&a.ride!=="tram"){
            const t=this.workshop.borrow("tram","display510",this.scene,{body:"#ba2a25"});
            t?.put(origin);
          }
        }else this.addCar(q.id,q.prefab,parked??origin);
        cars++;
      } else if(q.kind==="npc"){
        if(d>86||people>=(this.stream.small?10:20))continue;
        if(sim.profile.contacts.includes(q.id))Object.assign(origin,offset(origin,origin.yaw,-1.45,0));
        else if(q.id!=="mira")Object.assign(origin,{x:q.x,z:q.z});
        const rig=this.workshop.borrow(d<34?"resident":"resident-mid",q.id,this.scene,outfit(q));
        if(!rig)continue;
        if(d<8)origin.yaw=angle(origin,p);
        rig.put(origin);
        if(d<34)rig.person(d<7&&!sim.profile.job&&time%9<2.1?"wave":"idle",time+.6*q.handle,0,reduced);
        this.shadow(origin,.91,.87);people++;
      }else{
        const wheel=q.prefab==="wheel",rig=this.workshop.borrow(q.prefab+(d>120?"-mid":""),q.id,this.scene);
        if(!rig)continue;
        const loc=offset(q,origin.yaw,0,wheel?-4.7:-10.2);
        rig.put({...origin,...loc});
        if(wheel){
          const theta=sim.wheel?.theta??(reduced?0:time*.11);
          rig.rotate("Rim",0,0,theta);
          for(let i=0;i<16;i++)rig.rotate("Cabin"+String(i).padStart(2,"0"),0,0,-theta);
          rig.update();
        }
      }
    }
  }
  fixtures(){
    const sim=this.sim;
    let n=0,k=0;
    for(const p of sim.atlas.places){
      if(!this.near(p,96))continue;
      if(p.prefab==="switch"){
        const q=offset(p,(p.yaw??0)*rad,0,.23);
        const y=sim.ground.land.sample(q.x,q.z).y;
        mat.makeTranslation(q.x,y+(sim.crossing?2.31:2.67),q.z);
        this.signals.setMatrixAt(n,mat);this.signals.setColorAt(n++,new T.Color(sim.crossing?"#56ffbc":"#ff3721"));
      }
      if(p.kind==="ticket"&&!sim.profile.tickets.includes(p.id)){
        mat.makeRotationY(sim.settings.reduced?0:sim.elapsed*1.36);
        mat.setPosition(p.x,sim.ground.land.sample(p.x,p.z).y+1.12+(sim.settings.reduced?0:Math.sin(sim.elapsed*2.44)*.13),p.z);
        this.pickups.setMatrixAt(k++,mat);
      }
    }
    this.signals.count=n;this.signals.instanceMatrix.needsUpdate=true;
    if(this.signals.instanceColor)this.signals.instanceColor.needsUpdate=true;
    this.pickups.count=k;this.pickups.instanceMatrix.needsUpdate=true;
    this.shadows.count=this.shadowCount;this.shadows.instanceMatrix.needsUpdate=true;
    const dest=sim.goal;
    this.overlay=undefined;this.arrows.count=0;
    if(!dest||this.shot||sim.ride||sim.wheel||this.reveal||sim.arrival&&sim.arrival.elapsed<2.35)return;
    const point=sim.place(dest),d=distance(point,this.current);
    const y=sim.ground.land.sample(point.x,point.z).y;
    screen.set(point.x,y+2.44,point.z).project(this.camera);
    const delta=wrap(angle(this.current,point)-sim.camera);
    const away=screen.z>1||screen.x<-.86||screen.x>.86||screen.y>1;
    this.overlay={x:away?(delta>0?12:88):clamp((screen.x+1)*50,10,90),y:away?46:clamp((1-screen.y)*50+1,18,67),away,distance:Math.round(d),side:Math.sign(delta)};
    if(d<78&&d>4&&sim.settings.arrows) {
      mat.makeRotationX(Math.PI);mat.setPosition(point.x,y+2.05+(sim.settings.reduced?0:.14*Math.cos(sim.elapsed*3)),point.z);
      this.arrows.setMatrixAt(0,mat);this.arrows.count=1;this.arrows.instanceMatrix.needsUpdate=true;
    }
  }
  // Arrive on the open side of the entrance, with the whole frontage in view.
  frame(door:Place){
    const sim=this.sim,p=sim.at,base={...p,y:p.y+1.4},walls=sim.ground.solid(p);
    const room=(side:number)=>{
      const yaw=wrap(p.yaw+side*.58);
      const c=hit(base,offset(p,yaw,0,-9),walls,.3,.35);
      return (c?c.t:1)+(sim.shoulder===side?.02:0);
    };
    const side=room(1)>=room(-1)?1:-1;
    sim.camera=wrap(p.yaw+side*.58);sim.tilt=.03;this.first=true;
    this.welcome=sim.settings.reduced||sim.settings.steady?undefined:{door,body:{...p},camera:sim.camera,tilt:sim.tilt,until:sim.elapsed+1.1,k:1,moved:false};
  }
  showBoard(){
    const door=this.sim.map.get("door-quicture");
    const {camera,tilt,at,elapsed}=this.sim;
    if(door&&distance(door,at)<7){
      this.reveal={door,body:{...at},camera,tilt,end:elapsed+6};
      this.first=true;
    }
  }
  lightShow(frame:HTMLCanvasElement){
    const item=this.screens.get("screen");
    if(!item)return;
    this.marquee?.dispose();
    this.marquee=new T.CanvasTexture(frame);this.marquee.colorSpace=T.SRGBColorSpace;
    item.material.map=this.marquee;
  }
  display(picture:HTMLCanvasElement,boards=["door-quicture","pit-board","screen"]){
    this.photo?.dispose();
    const tex=new T.CanvasTexture(picture);tex.colorSpace=T.SRGBColorSpace;this.photo=tex;
    for(const id of boards){
      const p=this.sim.map.get(id);if(!p)continue;
      const w=id==="door-quicture"?4.69:id==="pit-board"?8.4:15;
      let item=this.screens.get(id);
      if(!item){
        item=new T.Mesh(new T.PlaneGeometry(w,w*.5625),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));
        const q=offset(p,(p.yaw??0)*rad,id==="door-quicture"?-5.67:0,id==="door-quicture"?-.77:id==="pit-board"?.61:-1.09);
        item.rotation.y=(p.yaw??0)*rad;
        item.position.set(q.x,this.sim.ground.land.ground(p.x,p.z)+(id==="door-quicture"?2.27:id==="pit-board"?3:4.81),q.z);
        this.screens.set(id,item);this.scene.add(item);
      }
      item.material.map=tex;
    }
  }
  async prepare(q:Quality) {
    if(emulated(this.renderer.getContext() as WebGL2RenderingContext))q.level=5;
    this.size(q);
    // Rehearse the first frame so every pass starts its shaders together,
    // then wait for them. Drawn cold, each one would stall for the last.
    const renderer=this.renderer,render=renderer.render,end=performance.now()+6000;
    renderer.render=(scene,camera)=>{renderer.compile(scene,camera)};
    // Stands in for the city's picture screens, which arrive a moment later.
    const board=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:new T.Texture(),side:T.DoubleSide}));
    this.scene.add(board);
    try{this.draw(1,q)}finally{renderer.render=render;board.removeFromParent()}
    const programs=(renderer.info.programs??[]) as unknown as {isReady():boolean;getUniforms():unknown}[];
    const left=new Set(programs),rest=()=>new Promise(done=>setTimeout(done,4));
    while(left.size&&performance.now()<end){
      const p=[...left].find(p=>p.isReady());
      if(p){p.getUniforms();left.delete(p)}
      await rest();
    }
    this.first=true;this.shade.far.key="";this.draw(1,q);
    this.warm=true;
  }
  draw(alpha:number,q:Quality) {
    if(!this.owned)return;
    const sim=this.sim,stamp=performance.now(),delta=clamp((stamp-this.last)/1000,.001,.09);
    this.last=stamp;
    this.renderer.info.reset();
    const current=this.current=blend(sim.previous,sim.at,alpha);
    // Exact simulated time between two pictures, free of timer noise.
    const moment=sim.elapsed+(alpha-1)*dt;
    this.beat=this.first?0:clamp(moment-this.moment,0,.1);this.moment=moment;
    this.cameraAt(current,delta);
    if(this.shot){
      // A phone captures the same 16:9 field of view as a landscape display.
      const half=Math.tan(53*rad/2)*Math.max(1,(16/9)/this.camera.aspect);
      this.camera.fov=2*Math.atan(half)/rad;this.camera.updateProjectionMatrix();
      const id=sim.profile.job?.id;
      if(id==="two-in-frame"&&distance(current,sim.map.get("view-quay")!)<8){
        const target=offset({x:-53,z:332},sim.camera,0,54);
        this.camera.position.set(-53,12,332);this.camera.lookAt(target.x,1,target.z);
      }else if(id==="bridge-frame"&&distance(current,sim.map.get("view-pass")!)<8){
        const target=offset({x:-720,z:-303},sim.camera,0,213);
        this.camera.position.set(-720,88,-303);this.camera.lookAt(target.x,24,target.z);
      }else if(sim.wheel&&id==="pier-postcard"){
        const target=offset(current,sim.camera,0,260);
        this.camera.position.set(current.x,current.y+1.2,current.z);this.camera.lookAt(target.x,18,target.z);
      }
      this.camera.updateMatrixWorld();
    }
    if(this.shot&&sim.profile.unlocks.includes("beacon-panorama")&&distance(current,sim.map.get("beacon")!)<6){
      const target=offset(current,sim.camera,0,120);
      this.camera.position.set(current.x,current.y+52,current.z);this.camera.lookAt(target.x,5,target.z);this.camera.updateMatrixWorld();
    }
    this.light.eye.value.copy(this.camera.position);
    this.light.subject.value.set(current.x,current.y+1.1,current.z,this.shot?0:1);
    this.sky.draw(sim,this.camera,this.effects,this.level,this.stream.small);
    this.lampLight(current);
    this.stream.update(current,sim.at.speed,fleet[sim.at.ride]?.brake??15,sim.at.flying?sim.at.y:0,
      [sim.safe,...sim.goal?[sim.goal.approach]:[],...sim.skiff?[sim.skiff]:[],...sim.parked?[sim.parked]:[],...sim.mission?[sim.mission]:[],...sim.ride?[sim.ride.to]:[]],q.level);
    const budget=performance.now();
    this.landscape.draw(sim,current,this.level);
    this.tileCost=performance.now()-budget;
    this.meadow.draw(sim,current,this.level,this.first?14:.9);
    this.workshop.begin();this.shadowCount=0;this.traffic.begin(this);
    this.actors();this.traffic.draw(this);this.fixtures();
    this.workshop.sweep();
    this.fx.step(this.beat,this);
    this.particles.step(sim.settings.reduced?1:this.beat);
    this.gpu.begin();
    try{this.paint(current)}finally{this.gpu.end()}
    this.metrics.gpu=this.gpu.latest;
    this.first=false;
    const {info}=this.renderer;
    this.metrics.calls=info.render.calls;this.metrics.triangles=info.render.triangles;
    this.metrics.memory=this.stream.allocation+this.canvas.width*this.canvas.height*8+info.memory.textures*700000;
    this.frames++;this.elapsed+=delta;
    if(this.elapsed>1){this.metrics.fps=Math.round(this.frames/this.elapsed);this.frames=0;this.elapsed=0}
  }
  *casters():Iterable<Caster>{yield this.traffic.mesh;yield* this.workshop.casters()}
  paint(p:Pose){
    const {renderer,scene,camera,light,level,sim}=this,small=this.stream.small;
    const {width,height}=this.canvas;
    camera.getWorldDirection(ahead);
    const high=camera.position.y-p.y>30||p.y>34;
    heart.set(p.x,p.y+1,p.z);
    if(this.survey)heart.set(this.survey.centre.x,0,this.survey.centre.z);
    aim.set(ahead.x,0,ahead.z);if(aim.lengthSq()>.0001)aim.normalize();
    this.shade.draw(scene,heart,aim,this.landscape.casters(),this.casters(),this.landscape.version,level<4&&!high,high?40:0);
    // Reflections earn their cost only when there is something to mirror.
    const wet=light.wet.value>.08&&!high,coast=shore(p.x,p.z)<150||camera.position.y>9;
    if(!small&&this.effects&&level<3&&(wet||coast))this.mirrors.draw(renderer,scene,camera,wet&&shore(p.x,p.z)>12?p.y-.03:.012,width,height);
    else this.mirrors.rest();
    const look=this.picture;
    if(this.cinema.capable){
      const night=this.sky.night;
      look.bloom=level>4?0:mix(.42,.95,night)+this.sky.golden*.16;look.knee=mix(1.05,.62,night);
      look.occlude=!small&&level<3?.95:0;
      look.speed=sim.settings.reduced||sim.settings.steady||small||level>2?0:clamp((Math.abs(sim.at.speed)-15)/26)*.055;
      look.sun=light.sunDir.value.y>0&&this.sky.night<.5?this.sky.uniforms.trueSun.value:undefined;
      look.shaft.set(.1,.07,.036).multiplyScalar(small||level>2?0:this.sky.golden*(1-light.wet.value));
      this.cinema.render(scene,camera,width,height,look,level<(small?3:2)?4:level<4?2:0,sim.elapsed);
    }else{
      renderer.setRenderTarget(null);renderer.render(scene,camera);
    }
  }
  captureFacing(q:Quality,angle:number){
    const previous=this.sim.camera;
    try{
      this.sim.camera=angle;this.first=true;
      const cam=this.camera.clone(),image=this.capture(q,cam),aspect=cam.aspect/(16/9);
      const mark=(x:number,y:number,z:number)=>{
        const v=new T.Vector3(x,y,z).project(cam);
        return {x:.5+.5*v.x*Math.max(1,aspect),y:.5-.5*v.y*Math.max(1,1/aspect),z:v.z};
      };
      const id=this.sim.profile.job?.id;
      if(id==="two-in-frame"){
        const s=this.sim.line.path.closest({x:-53,z:359}).s;
        const ends=[0,4].map(i=>onLine(this.sim.line,s,1,i));
        return {image,points:[...ends.map(p=>mark(p.x,p.y+1.4,p.z)),mark(-70,17,449),mark(-70,.68,449)]};
      }
      if(id==="bridge-frame")return {image,points:[-800,-640].flatMap(x=>[mark(x,48.33,-100),mark(x,9,-100)])};
      return {image,points:[]};
    }
    finally{this.sim.camera=previous;this.first=true}
  }
  capture(q:Quality,projection?:T.PerspectiveCamera){
    const fov=this.camera.fov;
    this.shot=true;
    try{
      this.draw(1,q);
      projection?.copy(this.camera);
      const canvas=document.createElement("canvas");
      const w=this.canvas.width,h=this.canvas.height;
      const dw=Math.min(w,h*16/9),dh=dw*9/16;
      canvas.width=960;canvas.height=540;
      canvas.getContext("2d")!.drawImage(this.canvas,(w-dw)/2,(h-dh)/2,dw,dh,0,0,960,540);
      return canvas;
    }finally{this.shot=false;this.camera.fov=fov;this.camera.updateProjectionMatrix()}
  }
  dispose(){
    this.gpu.dispose();this.cinema.dispose();this.shade.dispose();this.mirrors.dispose();this.meadow.dispose();this.particles.dispose();this.fx.dispose();this.disc.dispose();this.traffic.dispose();this.workshop.sweep(true);this.landscape.dispose();this.sky.dispose();
    for(const obj of [this.shadows,this.signals,this.arrows,this.pickups]){obj.dispose();obj.geometry.dispose();obj.material.dispose()}
    for(const obj of this.screens.values()){obj.geometry.dispose();obj.material.dispose()}
    this.photo?.dispose();this.marquee?.dispose();
    for(const texture of this.cache.values())texture.dispose();
    this.scene.clear();this.renderer.dispose();
  }
}
