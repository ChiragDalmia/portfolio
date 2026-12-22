import * as T from "three";
import { fleet } from "../../../city/atlas";
import { clamp,mix,offset,random,smooth } from "../../../city/spatial";
import type { Feel } from "../../../city/sim";
import type { View } from "./view";

// Everything the world throws back at the player: dust, smoke, spray, tyre
// marks, wakes, leaves and rain on the ground. All of it is pooled.
const dust:Record<string,string>={grass:"#a7ad74",sand:"#ecd6a6",snow:"#f4faff",path:"#dcc7a2",asphalt:"#cdc6bb",kerb:"#d9d2c6",rail:"#c4bbad",roof:"#d9d2c6",water:"#e6f8ff"};
const leaves=["#e7a13a","#cf5a2f","#8fae4a","#f0c04e"];
const party=["#ffd24d","#ef4934","#38d3c0","#4d8dff","#ff86b4","#fff6d8"];
const wooded:Record<string,number>={commons:2.1,cedar:2.4,studio:1,square:.9,quay:.7,exchange:.8,summit:1.2,isles:.8};
const base=new T.Vector3(),scale=new T.Vector3(),turn=new T.Quaternion(),rotation=new T.Euler(),matrix=new T.Matrix4(),tint=new T.Color();
const any=(a:number,b:number)=>a+Math.random()*(b-a);
function lace(){
  // Bubbles pressed together: bright where two cells meet.
  const n=64,data=new Uint8Array(n*n*4),rand=random(88),cells=Array.from({length:22},()=>[rand()*n,rand()*n]);
  for(let i=0;i<n*n;i++){
    const x=i%n,y=Math.floor(i/n),d=Math.hypot(x-31.5,y-31.5)/31.5;
    const [a,b]=cells.map(c=>Math.hypot(c[0]-x,c[1]-y)).sort((p,q)=>p-q);
    data.fill(255*smooth(1.15-d*1.15)*clamp(1.12-(b-a)*.2),i*4,i*4+4);
  }
  const t=new T.DataTexture(data,n,n);t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}

// Flat decals in a ring buffer. Marks stay until reused, foam spreads and fades.
class Decals {
  mesh:T.InstancedMesh<T.PlaneGeometry,T.MeshBasicMaterial>;
  next=0;size:number;
  spots:{x:number;y:number;z:number;yaw:number;w:number;d:number;age:number;life:number;grow:number;level:number;vx:number;vz:number}[]=[];
  constructor(scene:T.Scene,size:number,map:T.Texture|null,foam:boolean){
    const g=new T.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);
    this.size=size;
    this.mesh=new T.InstancedMesh(g,new T.MeshBasicMaterial({map,color:foam?"#ffffff":"#16171d",transparent:true,opacity:foam?1:.36,depthWrite:false,
      blending:foam?T.AdditiveBlending:T.NormalBlending,polygonOffset:true,polygonOffsetFactor:-1.5,polygonOffsetUnits:-2}),size);
    this.mesh.frustumCulled=false;this.mesh.count=0;this.mesh.renderOrder=foam?3:1;
    if(foam)this.mesh.setColorAt(0,tint);
    scene.add(this.mesh);
  }
  put(i:number,x:number,y:number,z:number,yaw:number,w:number,d:number,pitch=0){
    turn.setFromEuler(rotation.set(-pitch,yaw,0,"YXZ"));
    this.mesh.setMatrixAt(i,matrix.compose(base.set(x,y,z),turn,scale.set(w,1,d)));
  }
  mark(x:number,y:number,z:number,yaw:number,w:number,d:number,pitch=0){
    const i=this.next++%this.size;
    this.put(i,x,y,z,yaw,w,d,pitch);
    this.mesh.count=Math.min(this.next,this.size);this.mesh.instanceMatrix.needsUpdate=true;
  }
  foam(x:number,z:number,size:number,life:number,grow:number,level=1,vx=0,vz=0){
    const spot={x,y:.05,z,yaw:any(0,6),w:size,d:size*any(.7,1),age:0,life,grow,level,vx,vz};
    if(this.spots.length<this.size)this.spots.push(spot);else this.spots[this.next++%this.size]=spot;
  }
  spread(dt:number,light:number){
    let n=0;
    this.spots=this.spots.filter(s=>(s.age+=dt)<s.life);
    for(const s of this.spots){
      const u=s.age/s.life,k=1+s.grow*u,ease=1-Math.exp(-1.3*s.age);
      this.put(n,s.x+s.vx*ease,s.y+n%7*.002,s.z+s.vz*ease,s.yaw,s.w*k,s.d*k);
      this.mesh.setColorAt(n++,tint.setScalar(light*s.level*Math.min(1,s.age*7)*(1-u)**1.5));
    }
    this.mesh.count=n;
    if(n){this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true}
  }
  clear(){this.next=0;this.mesh.count=0;this.spots.length=0}
  dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.dispose()}
}
export class Effects {
  marks:Decals;wake:Decals;lace=lace();wash=0;
  bank:Record<string,number>={};
  squash=0;spring=0;
  stride=0;speed=0;trail:{x:number;z:number}[]=[];
  constructor(scene:T.Scene,small:boolean){
    this.marks=new Decals(scene,small?120:280,null,false);
    this.wake=new Decals(scene,small?70:170,this.lace,true);
  }
  due(name:string,rate:number,dt:number){
    const total=(this.bank[name]??Math.random())+Math.max(0,rate)*dt,n=Math.floor(total);
    this.bank[name]=total-n;return Math.min(n,7);
  }
  puff(view:View,p:{x:number;y:number;z:number},color:string,size:number,push=.4,alpha=.42){
    view.particles.add({floor:p.y-.02,x:p.x+any(-.1,.1),y:p.y+.08,z:p.z+any(-.1,.1),vx:any(-push,push),vy:any(.2,.55),vz:any(-push,push),
      life:any(.45,.85),size:size*any(.7,1.1),grow:size*1.9,color,alpha,drag:2.6,gravity:-.25,spin:any(-1,1)});
  }
  event(kind:Feel,force:number,view:View){
    const {sim,current:p,particles:air}=view,a=sim.at,v=fleet[a.ride],reduced=sim.settings.reduced;
    const ground=dust[a.surface]??dust.asphalt,floor=a.floor+.03;
    if(kind==="hop"){this.spring+=2.6}
    if(kind==="land"){this.spring-=Math.min(3.9,force*.62);if(force>6.6)view.kick(Math.min(.42,(force-5)*.07))}
    if(kind==="hit")view.kick(clamp(force*.066,.12,.85));
    if(reduced)return;
    if(kind==="hop")for(let i=0;i<5;i++)this.puff(view,{...p,y:floor},ground,.12,.7);
    if(kind==="land"){
      const n=Math.round(clamp(force*1.5,5,18));
      for(let i=0;i<n;i++){
        const t=i/n*Math.PI*2,s=any(.8,1.35)*Math.min(2,force*.26);
        air.add({x:p.x+Math.sin(t)*.2,y:floor+.05,z:p.z+Math.cos(t)*.2,vx:Math.sin(t)*s,vy:any(.15,.4),vz:Math.cos(t)*s,life:any(.35,.6),size:.09,grow:.2,color:ground,alpha:.5,drag:3.4,floor});
      }
    }
    if(kind==="hit"){
      const nose=offset(p,p.yaw,0,(a.speed<0?1:-1)*-(v?.d??.6)*.5);
      air.burst(Math.round(clamp(force*2.4,5,26)),()=>({x:nose.x+any(-.5,.5),y:p.y+any(.35,.8),z:nose.z+any(-.5,.5),
        vx:any(-3.4,3.4),vy:any(1.2,4.4),vz:any(-3.4,3.4),life:any(.24,.5),size:any(.018,.036),color:"#ffbd5c",alpha:1,glow:1,gravity:13,drag:.6,shape:1,floor}));
      for(let i=0;i<4;i++)this.puff(view,{...nose,y:p.y+.4},"#d5cec2",.24,.9);
    }
    if(kind==="splash"){
      air.burst(20,()=>({x:p.x+any(-.3,.3),y:.1,z:p.z+any(-.3,.3),vx:any(-1.8,1.8),vy:any(1.6,4.2),vz:any(-1.8,1.8),life:any(.4,.75),size:any(.03,.07),color:"#e6f8ff",alpha:.85,gravity:11,drag:.5,shape:1,floor:0}));
      for(let i=0;i<3;i++)this.wake.foam(p.x,p.z,.7+i*.5,1.2+i*.3,2.4);
    }
    if(kind==="collect")air.burst(26,i=>{
      const t=i/26*Math.PI*2;
      return {x:p.x+Math.sin(t)*.35,y:p.y+1,z:p.z+Math.cos(t)*.35,vx:Math.sin(t)*any(1,2.2),vy:any(1.4,3.4),vz:Math.cos(t)*any(1,2.2),life:any(.6,1.15),size:any(.025,.05),color:party[i%2?0:5],alpha:1,glow:1,gravity:3.4,drag:1.8,shape:1};
    });
    if(kind==="cheer")air.burst(view.stream.small?60:120,i=>({x:p.x+any(-1.6,1.6),y:p.y+any(2.3,3.6),z:p.z+any(-1.6,1.6),vx:any(-2.6,2.6),vy:any(1.5,5),vz:any(-2.6,2.6),
      life:any(1.8,3.2),size:any(.05,.085),color:party[i%party.length],alpha:1,glow:.25,gravity:3.2,drag:1.5,shape:2,spin:any(-9,9),floor}));
  }
  step(beat:number,view:View){
    const {sim,current:p,particles:air,level}=view,a=sim.at,v=fleet[a.ride],h=Math.min(beat,.034);
    this.spring+=(-430*this.squash-19*this.spring)*h;
    this.squash=clamp(this.squash+this.spring*h,-.24,.2);
    if(sim.settings.reduced){this.squash=this.spring=0;this.wake.spread(1,0);return}
    const night=view.sky.night;
    this.wake.spread(beat,mix(.62,.1,night));
    if(!beat||view.survey||level>4)return;
    const speed=Math.abs(a.speed),sign=a.speed<0?-1:1,ground=dust[a.surface]??dust.asphalt;
    const slowing=(this.speed-speed)/Math.max(beat,.001);this.speed=speed;
    if(v&&!a.flying&&!sim.ride){
      if(v.family==="water"||v.family==="air"){
        for(let n=this.due("bow",speed>1.4?speed*(a.ride==="kayak"?1.1:3.4):0,beat);n--;){
          const side=Math.random()<.5?-1:1,q=offset(p,p.yaw,side*v.w*.42,v.d*any(.1,.42)*sign),out=offset({x:0,z:0},p.yaw,side*any(.6,1.8),-speed*.12);
          air.add({x:q.x,y:.14,z:q.z,vx:out.x,vy:any(.6,1.2+speed*.12),vz:out.z,life:any(.3,.6),size:any(.018,.045),color:"#f4fcff",alpha:.85,gravity:8,drag:.6,shape:1,floor:0});
          if(n%3===0)air.add({x:q.x,y:.15,z:q.z,vx:out.x*.6,vy:.5,vz:out.z*.6,life:any(.4,.7),size:.12,grow:.4,color:"#e6f5fb",alpha:.16,drag:1.6,floor:0});
        }
        // Foam is laid by distance, so the V stays even at any speed.
        this.wash+=speed*beat;
        if(this.wash>.62){
          this.wash%=.62;
          const power=clamp(speed*.12,.25,1);
          for(const side of [-1,1]){
            const q=offset(p,p.yaw,side*v.w*.3,-v.d*.36*sign),out=offset({x:0,z:0},p.yaw,side*(.6+speed*.13),speed*.05);
            this.wake.foam(q.x,q.z,v.w*.42,1.5+power*1.6,1.5,power,out.x,out.z);
          }
          const q=offset(p,p.yaw,any(-.2,.2),-v.d*.46*sign);
          this.wake.foam(q.x,q.z,v.w*.6,1+power,1.1,power*.9);
        }
        if(a.ride==="jetski"||a.ride==="launch")for(let n=this.due("jet",speed>4?speed*2.6:0,beat);n--;){
          const q=offset(p,p.yaw,any(-.15,.15),-v.d*.5),back=offset({x:0,z:0},p.yaw,any(-.5,.5),-2);
          air.add({x:q.x,y:.2,z:q.z,vx:back.x,vy:any(1.6,3.4),vz:back.z,life:any(.4,.7),size:any(.02,.05),color:"#f4fcff",alpha:.9,gravity:8,drag:.7,shape:1,floor:0});
          if(n%2===0)air.add({x:q.x,y:.3,z:q.z,vx:back.x,vy:1.3,vz:back.z,life:.6,size:.16,grow:.6,color:"#e6f5fb",alpha:.2,drag:1.5,floor:0});
        }
      }else if(v.family!=="rail"){
        const bike=v.family==="wheels",hard=["asphalt","kerb","rail","roof"].includes(a.surface),ready=a.y<a.floor+.08;
        const loose=Math.abs(a.slide)>1.25||a.drift>.3||slowing>6.4&&speed>4.5;
        const wheel=(side:number)=>offset(p,p.yaw,bike?0:side*v.w*.4,-v.axle*.5*sign);
        if(ready&&hard&&loose&&speed>2){
          for(let n=this.due("smoke",26+Math.abs(a.slide)*9,beat);n--;){
            const q=wheel(n%2?1:-1);
            air.add({x:q.x,y:p.y+.1,z:q.z,vx:any(-.5,.5),vy:any(.25,.7),vz:any(-.5,.5),life:any(.6,1.15),size:.2,grow:.95,color:sim.ground.wet>.4?"#dcebf2":"#e9e5df",alpha:.34,drag:1.6,gravity:-.4,spin:any(-1,1),floor:p.y});
          }
          const last=this.trail;
          for(const [i,side] of (bike?[0]:[-1,1]).entries()){
            const q=wheel(side),b=last[i],d=b?Math.hypot(q.x-b.x,q.z-b.z):9;
            if(d>.28){
              if(b&&d<2.2)this.marks.mark((q.x+b.x)/2,p.y+.026,(q.z+b.z)/2,Math.atan2(q.x-b.x,q.z-b.z),bike?.07:.19,d+.04,a.pitch);
              last[i]=q;
            }
          }
        }else this.trail.length=0;
        if(ready&&!hard)for(let n=this.due("dust",speed>1.6?speed*(a.surface==="grass"?1.2:2.3)+Math.abs(a.slide)*7:0,beat);n--;)
          this.puff(view,{...offset(wheel(n%2?1:-1),p.yaw,0,-v.d*.16*sign),y:p.y},ground,.15+speed*.011,.7,a.surface==="grass"?.26:.34);
        if(ready&&hard&&sim.ground.wet>.25)for(let n=this.due("spray",speed>4?speed*2.3*sim.ground.wet:0,beat);n--;){
          const q=wheel(n%2?1:-1),back=offset({x:0,z:0},p.yaw,any(-.4,.4),-1.6*sign);
          air.add({x:q.x,y:p.y+.1,z:q.z,vx:back.x,vy:any(.6,1.7),vz:back.z,life:any(.3,.55),size:.09,grow:.36,color:"#dcecf4",alpha:.3,gravity:3,drag:1.4,floor:p.y});
        }
        if(a.ride==="plough"&&sim.blade)for(let n=this.due("blade",speed*9,beat);n--;){
          const q=offset(p,p.yaw,any(-1.2,1.4),v.d*.54),out=offset({x:0,z:0},p.yaw,any(1,2.8),1);
          air.add({x:q.x,y:p.y+.3,z:q.z,vx:out.x,vy:any(1,2.6),vz:out.z,life:any(.5,.95),size:.2,grow:.45,color:"#f7fbff",alpha:.7,gravity:5,drag:1});
        }
      }
    }else this.trail.length=0;
    const step=Math.floor(a.stride/.95);
    if(!a.ride&&!sim.ride&&step!==this.stride){
      this.stride=step;
      if(a.surface==="water"){
        this.wake.foam(p.x,p.z,.8,1.5,2.2,.8);
        for(let i=0;i<4;i++)air.add({x:p.x+any(-.4,.4),y:.08,z:p.z+any(-.4,.4),vx:any(-.8,.8),vy:any(.8,1.8),vz:any(-.8,.8),life:.4,size:.035,color:"#eefaff",alpha:.8,gravity:9,shape:1,floor:0});
      }else{
        const foot=offset(p,p.yaw,step%2?.12:-.12,-.1);
        if(speed>3.4||["snow","sand"].includes(a.surface))this.puff(view,{...foot,y:a.floor},ground,speed>3.4?.1:.07,.3,.36);
        if(["snow","sand"].includes(a.surface))this.marks.mark(foot.x,a.floor+.028,foot.z,p.yaw,.13,.29);
        if(sim.ground.wet>.4)for(let i=0;i<3;i++)air.add({x:foot.x,y:a.floor+.05,z:foot.z,vx:any(-.7,.7),vy:any(.6,1.4),vz:any(-.7,.7),life:.3,size:.024,color:"#e4f2f8",alpha:.6,gravity:9,shape:1});
      }
    }
    if(level>3)return;
    const share=view.stream.small?.45:1,eye=view.camera.position,look=sim.camera;
    const rain=sim.intensity("rain"),land=sim.ground.land;
    for(let n=this.due("rain",rain*150*share,beat);n--;){
      const q=offset(eye,look,any(-8,8),any(2,17)),y=land.ground(q.x,q.z);
      if(Math.abs(y-p.y)>4)continue;
      const sea=land.sample(q.x,q.z).material==="water";
      if(sea)this.wake.foam(q.x,q.z,.12,.6,2.4,.5);
      else for(let i=0;i<2;i++)air.add({x:q.x,y:y+.04,z:q.z,vx:any(-.5,.5),vy:any(.7,1.4),vz:any(-.5,.5),life:any(.14,.26),size:.018,color:"#e2f1f9",alpha:.7,gravity:9,drag:.2,shape:1});
    }
    const calm=(1-rain)*(1-sim.intensity("snow"));
    const trees=wooded[sim.region]??0;
    for(let n=this.due("leaves",trees*calm*share,beat);n--;){
      const q=offset(eye,look,any(-9,9),any(4,19));
      air.add({x:q.x,y:p.y+any(3,6.5),z:q.z,vx:any(.3,1.2),vy:-.2,vz:any(-.6,.6),life:any(4,6.5),size:any(.045,.075),color:leaves[Math.floor(Math.random()*leaves.length)],alpha:1,gravity:.42,drag:.8,shape:2,spin:any(-3,3),floor:p.y+.05});
    }
    if(night>.5)for(let n=this.due("flies",trees>1?2.6*calm*share:0,beat);n--;){
      const q=offset(eye,look,any(-7,7),any(3,15));
      air.add({x:q.x,y:p.y+any(.4,2.2),z:q.z,vx:any(-.4,.4),vy:any(-.1,.3),vz:any(-.4,.4),life:any(2,4.4),size:.028,color:"#e8ff8a",alpha:1,glow:1,drag:.1,spin:0});
    }
    for(let n=this.due("motes",view.sky.golden*calm*6*share,beat);n--;){
      const q=offset(eye,look,any(-5,5),any(2,11));
      air.add({x:q.x,y:p.y+any(.3,3),z:q.z,vx:any(-.15,.25),vy:any(-.05,.1),vz:any(-.15,.15),life:any(3,5),size:.013,color:"#ffdf9e",alpha:.75,glow:.5,drag:.1});
    }
  }
  clear(){this.marks.clear();this.wake.clear();this.trail.length=0;this.squash=this.spring=0}
  dispose(){this.marks.dispose();this.wake.dispose();this.lace.dispose()}
}
