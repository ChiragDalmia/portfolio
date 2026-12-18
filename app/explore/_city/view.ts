import * as T from "three";
import { fleet,type Place } from "../../../city/atlas";
import { blend,type Quality } from "../../../city/time";
import { angle,clamp,distance,hash,mix,offset,rad,smooth,wrap,type Point,type Pose } from "../../../city/spatial";
import { onLine,ridePosition,scheduled } from "../../../city/transit";
import { canStand,hit } from "../../../city/motion";
import { Path } from "../../../city/path";
import type { Simulation } from "../../../city/sim";
import type { Stream } from "./stream";
import { lightRig,Workshop,type Rig } from "./rig";
import { StreetLife } from "./StreetLife";
import { Landscape } from "./landscape";
import { monitor } from "./monitor";
import type { Drawable } from "./native";
import { GpuTimer } from "./gpu";
import { Sky } from "./sky";

const mat=new T.Matrix4(),rotation=new T.Quaternion(),size=new T.Vector3(),origin=new T.Vector3();
const rot=new T.Euler(),aim=new T.Vector3();
const screen=new T.Vector3();
const paintOf=(sim:Simulation,model:string)=>sim.profile.paints[model]??fleet[model]?.color;
function background(el:HTMLElement) {
  return getComputedStyle(el).getPropertyValue("--display").trim()||"sans-serif";
}
const shadowShape=()=>{
  const geo=new T.CircleGeometry(1,12);geo.rotateX(-Math.PI*.5);return geo;
};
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
  scene=new T.Scene();light=lightRig();sky:Sky;
  traffic=new StreetLife(this.scene);
  landscape:Landscape;workshop:Workshop;
  shadows=new T.InstancedMesh(shadowShape(),new T.MeshBasicMaterial({color:"#2e2447",transparent:true,opacity:.29,depthWrite:false,polygonOffset:true,polygonOffsetUnits:-1,polygonOffsetFactor:-1}),150);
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
  room?:Place;
  survey?:{centre:Point;range:number;yaw:number;pitch:number};
  practiceRoad?:Path;
  rebind(stream:Stream,sim:Simulation){
    this.workshop.sweep(true);this.landscape.dispose();
    this.sim=sim;this.stream=stream;this.current=sim.at;this.reveal=undefined;
    this.practiceRoad=undefined;
    for(const obj of this.screens.values()){obj.removeFromParent();obj.geometry.dispose();obj.material.dispose()}
    this.screens.clear();this.marquee?.dispose();this.photo?.dispose();this.photo=undefined;
    this.landscape=new Landscape(this.scene,stream,this.light,background(this.canvas));
    this.workshop=new Workshop(stream,this.light);
    this.first=true;
  }
  constructor(canvas:HTMLCanvasElement,context:WebGL2RenderingContext,stream:Stream,sim:Simulation) {
    this.stream=stream;this.canvas=canvas;this.sim=sim;
    const renderer=new T.WebGLRenderer({canvas,context,alpha:false,antialias:context.getContextAttributes()?.antialias===true,powerPreference:"high-performance"});
    this.renderer=renderer;
    this.gpu=new GpuTimer(context);
    this.renderer.info.autoReset=false;this.renderer.setClearColor(0x94d0eb);
    this.workshop=new Workshop(stream,this.light);
    this.sky=new Sky(this.scene,this.light);
    this.landscape=new Landscape(this.scene,stream,this.light,background(canvas));
    this.current=sim.at;
    for(const b of [this.shadows,this.signals,this.arrows,this.pickups]){
      b.frustumCulled=false;b.count=0;this.scene.add(b);
    }
    this.signals.setColorAt(0,new T.Color("#ffcd43"));
    this.shadows.renderOrder=2;
  }
  size(q:Quality){
    const {clientWidth,clientHeight}=this.canvas;
    const w=Math.max(1,clientWidth),h=Math.max(1,clientHeight);
    const p=this.sim.settings;
    const limit=this.stream.small?948000:2090000;
    const factor=p.graphics==="Battery"?.73:p.graphics==="High"?1:p.graphics==="Balanced"?.9:1;
    const ratio=Math.min(window.devicePixelRatio||1,Math.sqrt(limit/(w*h)))*factor*[1,.86,.76,.7,.66,.6][q.level];
    const width=Math.max(2,Math.floor(w*ratio)),height=Math.max(2,Math.floor(h*ratio));
    if(width!==this.canvas.width || height!==this.canvas.height){
      this.renderer.setSize(width,height,false);
      this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
    }
    this.metrics.width=width;this.metrics.height=height;
    this.level=q.level;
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
    this.owned=false;this.renderer.resetState();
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
      if(w.view===0){
        const away=this.camera.aspect<.9?135:93;
        const focus=offset(centre,p.yaw,0,-4.7);
        const eye=offset(focus,p.yaw,away*.29,away);
        this.camera.position.set(eye.x,y+36,eye.z);
        this.camera.lookAt(focus.x,y+36,focus.z);
      }else{
        const eye=offset(p,p.yaw,0,w.view===1?1.67:-1.67);
        this.camera.position.set(eye.x,p.y+1.22,eye.z);
        const target=offset(eye,p.yaw,w.view===1?-105:-66,w.view===1?98:-69);
        this.camera.lookAt(target.x,p.y+1.1-(p.y-y)*(w.view===1?.33:.25),target.z);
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
    const c=hit({...p,y:base},target,walls,.25,.31,ride?.from.id??sim.seat?.id);
    const t=seat?1:c?clamp(c.t-.032,ride?.87:.09,1):1;
    const tx=mix(p.x,target.x,t),tz=mix(p.z,target.z,t);
    const ty=Math.max(sim.ground.land.sample(tx,tz,p.y,a.layer).y+.526,base+(p.y+height-base)*t);
    const snap=this.first||t<.89||Math.hypot(this.camera.position.x-tx,this.camera.position.z-tz)>radius*.77;
    const ease=snap||sim.settings.reduced?1:1-Math.exp(-delta*19);
    this.camera.position.lerp(aim.set(tx,ty,tz),ease);
    const targetHeight=seat?height:1.425+(portrait?.111:0)+size*.201+speed*.45;
    const look=offset(p,dir,ride&&!seat?side*.07:side,seat?35:2.62+speed*6);
    const cameraFocus=seat?targetHeight:targetHeight-radius*Math.sin(sim.tilt)*.172;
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
    }else if(trip){
      // From the open centre doors, follow the step down and swing behind
      // the jacket. Camera or movement input hands control back on that tick.
      const u=smooth(trip.elapsed/trip.duration);
      const x=mix(trip.start.x-3.12,tx,u),z=mix(trip.start.z+7.36,tz,u);
      this.camera.position.set(x,mix(p.y+1.84,ty,u)+Math.sin(u*Math.PI)*1.17,z);
      this.camera.lookAt(mix(p.x+.62,look.x,u),p.y+mix(1.26,cameraFocus,u),mix(p.z,look.z,u));
    }else this.camera.lookAt(look.x,p.y+cameraFocus,look.z);
    const fov=(portrait?61:52)+(steady||sim.settings.reduced?0:run*7);
    if(Math.abs(this.camera.fov-fov)>.075){this.camera.fov=fov;this.camera.updateProjectionMatrix()}
    this.camera.updateMatrixWorld();
  }
  near(p:Point,max=108) {return distance(this.current,p)<max}
  addCar(id:string,model:string,p:Pose,travel=0,steer=0,roll=0,pitch=0,door=0,forced=false) {
    const v=fleet[model];
    const d=distance(this.current,p);
    if(!forced && d>(this.stream.small?91:140)-this.level*6)return;
    const rig=this.workshop.borrow(model+(d>39&&!forced?"-mid":""),id,this.scene,{body:paintOf(this.sim,model)});
    if(!rig)return;
    rig.put(p,0,pitch,roll);
    if(d<57||forced)rig.drive(travel,steer,this.sim.elapsed,door);
    if(v)this.shadow(p,v.w,v.d);
    return rig;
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
    if(!this.survey&&!ride&&!sim.wheel&&(!def||def.family==="wheels"||a.ride==="kayak"||a.ride==="jetski"||a.ride==="sled"||a.ride==="convertible")){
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
        else if(a.surface==="water")dy=-.78;
        else if(!reduced)dy=.032*Math.abs(Math.sin(a.stride*3.4));
        person.put(current,dy,a.surface==="water"&&!def?1.05:0,roll);
        person.person(clip,clip==="walk"?a.stride*.42:time,Math.abs(a.speed),reduced);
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
        const rig=this.workshop.borrow(d<34?"resident":"resident-mid",q.id,this.scene,{coat:q.color,scarf:palettes[hash(1,q.id)%palettes.length]});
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
  display(picture:HTMLCanvasElement){
    this.photo?.dispose();
    const tex=new T.CanvasTexture(picture);tex.colorSpace=T.SRGBColorSpace;this.photo=tex;
    for(const id of ["door-quicture","pit-board","screen"]){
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
    this.size(q);this.draw(1,q);
    if(this.renderer.compileAsync)await this.renderer.compileAsync(this.scene,this.camera);
    this.warm=true;
  }
  draw(alpha:number,q:Quality) {
    if(!this.owned)return;
    const sim=this.sim,stamp=performance.now(),delta=clamp((stamp-this.last)/1000,.001,.09);
    this.last=stamp;
    this.renderer.info.reset();
    const current=this.current=blend(sim.previous,sim.at,alpha);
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
    this.sky.draw(sim,this.camera,this.effects,this.level,this.stream.small);
    this.stream.update(current,sim.at.speed,fleet[sim.at.ride]?.brake??15,sim.at.flying?sim.at.y:0,
      [sim.safe,...sim.goal?[sim.goal.approach]:[],...sim.skiff?[sim.skiff]:[],...sim.parked?[sim.parked]:[],...sim.mission?[sim.mission]:[],...sim.ride?[sim.ride.to]:[]],q.level);
    const budget=performance.now();
    this.landscape.draw(sim,current,this.level);
    this.tileCost=performance.now()-budget;
    this.workshop.begin();this.shadowCount=0;
    this.actors();this.traffic.draw(this);this.fixtures();
    this.workshop.sweep();
    this.gpu.begin();
    try{this.renderer.render(this.scene,this.camera)}finally{this.gpu.end()}
    this.metrics.gpu=this.gpu.latest;
    this.first=false;
    const {info}=this.renderer;
    this.metrics.calls=info.render.calls;this.metrics.triangles=info.render.triangles;
    this.metrics.memory=this.stream.allocation+this.canvas.width*this.canvas.height*8+info.memory.textures*1398101;
    this.frames++;this.elapsed+=delta;
    if(this.elapsed>1){this.metrics.fps=Math.round(this.frames/this.elapsed);this.frames=0;this.elapsed=0}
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
    this.gpu.dispose();this.traffic.dispose();this.workshop.sweep(true);this.landscape.dispose();this.sky.dispose();
    for(const obj of [this.shadows,this.signals,this.arrows,this.pickups]){obj.dispose();obj.geometry.dispose();obj.material.dispose()}
    for(const obj of this.screens.values()){obj.geometry.dispose();obj.material.dispose()}
    this.photo?.dispose();this.marquee?.dispose();
    for(const texture of this.cache.values())texture.dispose();
    this.scene.clear();this.renderer.dispose();
  }
}
