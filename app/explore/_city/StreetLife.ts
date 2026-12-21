import * as T from "three";
import { progression } from "../../../city/progression";
import { drifter } from "../../../city/jobs";
import { fleet,type Place } from "../../../city/atlas";
import { onLine } from "../../../city/transit";
import { green, phase } from "../../../city/lanes";
import type { Simulation } from "../../../city/sim";
import { clamp,distance,hash,offset,wrap,type Point,type Pose,type Solid } from "../../../city/spatial";
import type { View } from "./view";
import { castMaterial,paintMaterial,type Light } from "./rig";
import { MIRROR,MOVING,type Caster } from "./daylight";

const coats=["#ec624a","#ea9b32","#14917c","#347298","#494a85","#9e4275","#c5493b","#efe3bb"];
const base=new T.Vector3(),scale=new T.Vector3(),quaternion=new T.Quaternion();
const rotation=new T.Euler(),matrix=new T.Matrix4(),colour=new T.Color();
const sphere=new T.Sphere();
export class StreetLife{
  mesh:T.InstancedMesh<T.BoxGeometry,T.ShaderMaterial>&Caster;
  frustum=new T.Frustum();
  n=0;
  constructor(scene:T.Scene,light:Light){
    const g=new T.BoxGeometry(),paint=new Uint8Array(96).fill(255);
    for(let i=3;i<96;i+=4)paint[i]=0;
    g.setAttribute("paint",new T.BufferAttribute(paint,4,true));
    this.mesh=new T.InstancedMesh(g,paintMaterial(light,{},false),1700);
    this.mesh.shade=castMaterial(light);
    this.mesh.layers.enable(MIRROR);this.mesh.layers.enable(MOVING);
    this.mesh.count=0;this.mesh.frustumCulled=false;
    this.mesh.setColorAt(0,colour);scene.add(this.mesh);
  }
  box(p:Point,y:number,yaw:number,w:number,h:number,d:number,tint:string,tilt=0,pitch=0,glow=0){
    if(this.n>=this.mesh.instanceMatrix.count)return;
    base.set(p.x,y,p.z);scale.set(w,h,d);
    quaternion.setFromEuler(rotation.set(pitch,yaw,tilt,"YXZ"));
    this.mesh.setMatrixAt(this.n,matrix.compose(base,quaternion,scale));
    colour.set(tint);if(glow)colour.multiplyScalar(1+glow);
    this.mesh.setColorAt(this.n++,colour);
  }
  inFrame(p:Pose,r:number){
    sphere.center.set(p.x,p.y+1,p.z);sphere.radius=r;
    return this.frustum.intersectsSphere(sphere);
  }
  fence(b:Solid,now:number){
    const {yaw,base:y,w}=b;
    this.box(b,y+.85,yaw,w,.48,.15,"#fc6232");
    for(let n=-w/2+.27;n<w/2-.15;n+=.62){
      this.box(offset(b,yaw,n,0),y+.85,yaw,.245,.47,.165,"#fff6d0",-.5);
    }
    for(const sign of [-1,1]){
      const p=offset(b,yaw,w*.4*sign,0);
      this.box(p,y+.54,yaw,.115,1.12,.12,"#354558");
      this.box(p,y+.123,yaw,.31,.14,.68,"#43506c");
      this.box(p,y+1.24,yaw,.2,.25,.2,now%1<.5?"#ffc33b":"#a24b23",0,0,now%1<.5?3:0);
    }
  }
  lights(sim:Simulation,p:Pose) {
    for(const j of sim.traffic.graph.lights){
      if(distance(j,p)>103)continue;
      const y=sim.ground.land.ground(j.x,j.z);
      if(!this.inFrame({...j,y,yaw:0},15))continue;
      const state=phase(j,sim.elapsed,sim.crossing);
      for(const e of j.exits){
        const side=e.road.width*.5+1.02;
        const site=offset(j,e.yaw,side,j.crossing?4.86:8.72);
        // A signal must never stand between the lens and the visitor.
        if(distance(site,this.eye)<4.2)continue;
        const h=sim.ground.land.ground(site.x,site.z);
        const go=green(j,e.yaw,sim.elapsed,sim.crossing);
        this.box(site,h+1.63,e.yaw,.125,3.2,.125,"#434867");
        this.box(site,h+2.86,e.yaw,.67,1.45,.44,"#23273e");
        for(let k=0;k<3;k++){
          const lit=k===0?go:k===1?state==="hold":!go&&state!=="hold";
          this.box(offset(site,e.yaw,0,.234),h+2.43+k*.422,e.yaw,.33,.318,.055,lit?["#38ffb4","#ffa22b","#ff2a26"][k]:"#504757",0,0,lit?2.2:0);
        }
      }
      if(!j.crossing){
        const e=j.exits.find(l=>l.vertical&&l.length>8)??j.exits[0];
        for(let n=-e.road.width*.5+.55;n<e.road.width*.5;n+=1.04){
          const q=offset(j,e.yaw,n,9);
          this.box(q,sim.ground.land.ground(q.x,q.z)+.097,e.yaw,.62,.014,3.11,"#f4edcf");
        }
      }
    }
  }
  cables(sim:Simulation,p:Pose){
    if(p.z> -41||Math.abs(p.x+254)>174)return;
    for(const s of sim.services){
      const chair=s.line.model==="chair";
      if(!chair&&s.line.model!=="funicular")continue;
      const near=s.path.closest(p);
      if(near.distance>171)continue;
      const step=s.path.total/48;
      let a=onLine(s,0,1);
      for(let i=1;i<=48;i++){
        const b=onLine(s,step*i,1);
        if(distance(a,p)<171){
          const mid={x:(a.x+b.x)*.5,z:(a.z+b.z)*.5};
          const y=(a.y+b.y)/2;
          const pitch=Math.atan2(a.y-b.y,step),length=Math.hypot(a.y-b.y,step)+.115;
          if(chair){
            this.box(mid,y+4.27,a.yaw,.086,.08,length,"#36496a",0,pitch);
            if(i%8===1||i===48){
              const pole=offset(a,a.yaw,2.49,0);
              this.box(pole,a.y-1.49,a.yaw,.322,11.65,.323,"#36526a");
              this.box(offset(a,a.yaw,1.06,0),a.y+4.6,a.yaw,3.65,.236,.377,"#346888");
              this.box(pole,a.y-6.5,a.yaw,.94,1.334,.858,"#e44932");
              for(const side of [-1,1])this.box(offset(a,a.yaw,0,side*.53),a.y+4.31,a.yaw,.22,.27,.251,"#313450");
            }
          }else{
            this.box(mid,y-.33,a.yaw,3.19,.365,length,"#575963",0,pitch);
            for(const sign of [-1,1])this.box(offset(mid,a.yaw,sign*.986,0),y-.092,a.yaw,.162,.174,length,"#acbbbc",0,pitch);
            this.box(a,a.y-.108,a.yaw,2.64,.174,.316,"#564139",0,pitch);
            if(i%3===1)this.box(a,a.y-1.13,a.yaw,1.2,1.46,1.3,"#b4a689");
          }
        }
        a=b;
      }
    }
  }
  painted:Place[]=[];
  stamp="";
  displays(sim:Simulation,p:Pose,time:number){
    const profile=sim.profile;
    const stamp=profile.world+"|"+profile.tickets.join()+"|"+profile.postcards.join();
    if(stamp!==this.stamp){
      this.stamp=stamp;
      this.painted=progression(profile,sim.atlas).districts.flatMap(d=>d.painted&&d.shelter?[d.shelter]:[]);
    }
    for(const stop of this.painted){
      if(distance(p,stop)>105)continue;
      const yaw=(stop.yaw??0)*Math.PI/180,q=offset(stop,yaw,0,-2.7);
      const y=sim.ground.land.sample(q.x,q.z).y;
      this.box(q,y+3.23,yaw,5.3,.33,3.2,"#ffb538");
      this.box(q,y+2.93,yaw,5.4,.27,3.24,"#1bcebe");
    }
    const near=(id:string)=>{
      const q=sim.map.get(id);return q&&distance(q,p)<105?q:undefined;
    };
    const fountain=near("fountain");
    if(fountain&&profile.outcomes.includes("piano-fountain")){
      const y=sim.ground.land.ground(fountain.x,fountain.z);
      for(let i=0;i<12;i++){
        const h=1.4+Math.sin(time*3+i)*.58;
        this.box(offset(fountain,i*Math.PI/6,0,2.3),y+1+h/2,0,.16,h,.16,["#ffc550","#55ffe1","#ff7f9e"][i%3],0,0,1.4);
      }
    }
    const stage=near("door-canudance");
    if(stage&&profile.outcomes.includes("awning-beat")){
      const y=sim.ground.land.ground(stage.x,stage.z);
      for(let i=0;i<8;i++)this.box(offset(stage,0,2*i-7,1),y+4.2,0,1.61,.19,1.7,
        i<=(Math.floor(time*3)%10)||sim.settings.reduced?"#ffbb32":"#8e4677",0,0,1);
    }
    const light=near("beacon");
    if(light&&profile.outcomes.includes("beacon-filters")){
      const yaw=time*.42;
      this.box(offset(light,yaw,0,27),24,yaw,.94,.78,54,"#ffe3a6");
    }
    if(sim.ride?.service.line.id==="festival-510"||profile.outcomes.includes("opening-night")){
      for(const x of sim.atlas.places)if(x.primary&&distance(p,x)<94&&(sim.ride?.service.line.id==="festival-510"||x.area==="studio")){
        const yaw=(x.yaw??0)*Math.PI/180;
        this.box(x,sim.ground.land.ground(x.x,x.z)+4.4,yaw,12,.32,.4,"#ffd06d",0,0,2);
      }
    }
    if(profile.outcomes.includes("aurora-mirrors")){
      const stage=near("screen");
      if(stage)for(let i=0;i<24;i++)this.box(offset(stage,0,i-12,0),13+Math.sin(i*.29+time),0,1.08,3,.19,i%2?"#7ce4bf":"#a592ee",0,0,1.2);
    }
  }
  eye={x:0,z:0};
  begin({camera}:View){
    this.n=0;this.eye.x=camera.position.x;this.eye.z=camera.position.z;
    this.frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  }
  draw(view:View){
    const {sim,current:p,stream,workshop}=view;
    const time=sim.elapsed,reduced=sim.settings.reduced;
    this.displays(sim,p,reduced?0:time);
    if(sim.profile.job?.id==="harbour-tow"){
      const float=sim.map.get("drifter");
      const boat=sim.skiff??(float&&drifter(sim,float));
      if(boat&&distance(boat,p)<135){
        this.box(boat,.32,boat.yaw,1.9,.61,3.8,"#e65531");
        this.box(boat,.67,boat.yaw,1.69,.16,3.4,"#ffeac2");
        for(const end of [-1,1])this.box(offset(boat,boat.yaw,0,end),.82,boat.yaw,1.65,.18,.32,"#774533");
        if(sim.skiff)this.box({x:(p.x+boat.x)/2,z:(p.z+boat.z)/2},.84,Math.atan2(p.x-boat.x,p.z-boat.z),.08,.08,distance(p,boat),"#f3d270");
      }
    }
    const objective=sim.goal;
    if(objective?.prefab==="buoy"&&sim.at.ride==="plane"){
      const step=sim.profile.job;
      const limits=step&&sim.map.get(step.id)?.steps?.[step.stage]?.values;
      const low=limits?.[2]??1,high=limits?.[3]??22;
      for(const side of [-1,1]){
        this.box(offset(objective,p.yaw,side*25,0),(low+high)/2,p.yaw,1,high-low,1,"#ffbc36");
        this.box(objective,side===1?high:low,p.yaw,51,.6,1,"#fff3ce");
      }
    }
    if(sim.profile.job?.id==="two-in-frame"&&distance(p,{x:-53,z:358})<100){
      const t=view.shot||reduced?0:(time%12)-6;
      const s=sim.line.path.closest({x:-53+t*8,z:359}).s;
      view.convoy("photo-tram","tram",p,s,{s,direction:1,open:false});
      const boat={x:-70-t*4,z:449};
      this.box(boat,.68,0,14,1.34,3,"#db5636");
      this.box(boat,8.6,0,.28,17,.28,"#ffe69a");
      for(let i=0;i<15;i++)this.box(offset(boat,0,4-i*.25,0),i+2,0,8-i*.5,1.04,.16,"#fff3d1");
    }
    this.lights(sim,p);this.cables(sim,p);
    if(sim.region==="ridge")for(const id of ["snow-cross","snow-turn"]){
      const bank=sim.map.get(id);if(!bank||distance(p,bank)>90)continue;
      const y=sim.ground.land.ground(bank.x,bank.z);
      const open=sim.profile.outcomes.includes("cleared-"+id);
      for(let i=-4;i<=4;i++){
        const side=open?Math.sign(i)*(4.5+Math.abs(i)*.28):i;
        this.box(offset(bank,0,0,side),y+.12,0,1.7,i===0&&open?.01:.49+.19*Math.sin(i*2),1.2,"#f4fbff",i*.054);
      }
    }
    const payload=sim.profile.job?.items.length??0;
    if(payload&&["cargo","pickup","cart","bike","van"].includes(sim.at.ride)){
      const heavy=sim.at.ride!=="cargo"&&sim.at.ride!=="bike";
      const load=offset(p,p.yaw,0,heavy?-fleet[sim.at.ride].d*.27:-.57);
      const y=p.y+(heavy?1.26:1.07),scale=heavy?1:.52;
      const wobble=reduced?0:sim.at.roll*.38;
      this.box(load,y,p.yaw,scale,.53*scale,.81*scale,"#eca553",wobble);
      this.box(load,y,p.yaw,.125*scale,.544*scale,.825*scale,"#fff2cd",wobble);
    }
    const arcade=sim.map.get("arcade");
    if(arcade&&distance(p,arcade)<141){
      const y=sim.ground.land.ground(arcade.x,arcade.z);
      for(const [i,badge] of ["arcade-scarf","neon-paint"].entries())if(sim.profile.unlocks.includes(badge)){
        const sign=i?1:-1;
        this.box(offset(arcade,0,7.4*sign,-1.27),y+8.8,0,12,.245,.31,i?"#ee81ef":"#50ffdb");
        for(let k=0;k<6;k++)this.box(offset(arcade,0,(k+2)*sign*1.73,-1.25),y+8.23,0,.51,.51,.34,"#ffdf86",.785);
      }
    }
    if(sim.profile.contacts.includes("nia")||sim.profile.job?.id==="nia"){
      const count=sim.profile.contacts.includes("nia")?3:sim.profile.job?.stage??0;
      for(const id of ["lens-amber","lens-blue","lens-violet"].slice(0,count)){
        const lens=sim.map.get(id);
        if(lens&&distance(lens,p)<128){
          const y=sim.ground.land.ground(lens.x,lens.z);
          this.box(lens,y+3,0,.12,6,.12,lens.color!);
          this.box(lens,y+6,0,.8,.85,.8,lens.color!,Math.PI/4);
        }
      }
    }
    for(const b of sim.traffic.works)if(distance(b,p)<152)this.fence(b,reduced?0:time);
    if(sim.gate)this.fence(sim.gate,reduced?0:time);
    const traffic=sim.traffic;
    traffic.level=view.level;
    let animated=0;
    for(const c of traffic.vehicles){
      if(!this.inFrame(c,4.9))continue;
      const model=fleet[c.model];
      const rig=view.addCar("lane"+c.id,c.model,c,c.travelled,clamp(wrap(c.yaw-c.lane.yaw),-.4,.4));
      if(!rig)continue;
      if(c.signal&&(reduced||time%.82<.46)){
        for(const side of [-1,1])this.box(offset(c,c.yaw,c.signal*model.w*.39,side*model.d*.484),c.y+.59,c.yaw,.236,.137,.135,"#ffb524",0,0,3);
      }
    }
    for(const w of traffic.people){
      const d=distance(p,w);
      if(d>(stream.small?82:120)||!this.inFrame(w,1.67))continue;
      const close=d<(view.level>2?21:36)&&animated<(stream.small?6:12);
      const rig=workshop.borrow(close?"resident":"resident-mid","walk"+w.id,view.scene,
        {coat:coats[hash(sim.profile.seed,String(w.id))%coats.length],scarf:coats[(w.id+3)%coats.length]});
      if(!rig)continue;
      rig.put(w,close&&!reduced?.027*Math.abs(Math.sin(w.stride*3.4)):0);
      if(close){rig.person((w.wave??0)>time?"wave":w.speed>.05?"walk":"idle",w.speed>.05?w.stride*.41:time,w.speed,reduced);animated++}
      if(view.level<2||d<20)view.shadow(w,.82,.78);
    }
    this.mesh.count=this.n;this.mesh.instanceMatrix.needsUpdate=true;
    if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;
  }
  dispose(){
    this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.shade?.dispose();this.mesh.dispose();
    this.mesh.removeFromParent();
  }
}
