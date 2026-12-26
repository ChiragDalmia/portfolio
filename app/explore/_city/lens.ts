import { line,type Bowl } from "../../../city/bowl";
import type { Game } from "../../../city/game";
import { specs } from "../../../city/ride";
import type { Look,Shot } from "../../../city/film";
import type { Chunk } from "../../../city/shape";
import { clamp,mix,wrap } from "../../../city/spatial";

// The walls as drawn, gathered a few metres around the hero, so trim and awnings count too.
export class Walls {
  x=1e9;y=0;z=1e9;near:number[]=[];all;
  constructor(chunks:Chunk[]){
    this.all=chunks.filter(c=>c.layer==="solid").map(c=>{
      const p=new Int16Array(c.geometry,0,c.vertices*3),box=[1e9,-1e9,1e9,-1e9];
      for(let i=0;i<p.length;i+=3){box[0]=Math.min(box[0],p[i]);box[1]=Math.max(box[1],p[i]);box[2]=Math.min(box[2],p[i+2]);box[3]=Math.max(box[3],p[i+2])}
      return {p,ix:new Uint16Array(c.geometry,c.vertices*10,c.indices),x:c.x,z:c.z,box};
    });
  }
  gather(x:number,y:number,z:number){
    this.x=x;this.y=y;this.z=z;this.near.length=0;const r=1300;
    for(const c of this.all){
      const {p,ix,box}=c,u=(x-c.x)*100,v=(z-c.z)*100,h=y*100;if(u+r<box[0]||u-r>box[1]||v+r<box[2]||v-r>box[3])continue;
      for(let i=0;i<ix.length;i+=3){
        const a=ix[i]*3,b=ix[i+1]*3,d=ix[i+2]*3,ax=p[a]-u,bx=p[b]-u,dx=p[d]-u;if(ax>r&&bx>r&&dx>r||ax<-r&&bx<-r&&dx<-r)continue;
        const az=p[a+2]-v,bz=p[b+2]-v,dz=p[d+2]-v;if(az>r&&bz>r&&dz>r||az<-r&&bz<-r&&dz<-r)continue;
        const ay=p[a+1]-h,by=p[b+1]-h,dy=p[d+1]-h;if(ay>r&&by>r&&dy>r||ay<-r&&by<-r&&dy<-r)continue;
        this.near.push(ax,ay,az,bx-ax,by-ay,bz-az,dx-ax,dy-ay,dz-az);
      }
    }
  }
  // The first wall along a line, as a share of its length. Backs are not drawn, so only a side that faces the far end can hide this one.
  ray(ox:number,oy:number,oz:number,x:number,y:number,z:number,hides=false){
    const n=this.near;let best=Infinity;ox=(ox-this.x)*100;oy=(oy-this.y)*100;oz=(oz-this.z)*100;x*=100;y*=100;z*=100;
    for(let i=0;i<n.length;i+=9){
      const ax=n[i+3],ay=n[i+4],az=n[i+5],bx=n[i+6],by=n[i+7],bz=n[i+8],hx=y*bz-z*by,hy=z*bx-x*bz,hz=x*by-y*bx,det=ax*hx+ay*hy+az*hz;if(Math.abs(det)<1e-6||hides&&det>0)continue;
      const sx=ox-n[i],sy=oy-n[i+1],sz=oz-n[i+2],u=(sx*hx+sy*hy+sz*hz)/det;if(u<0||u>1)continue;
      const cx=sy*az-sz*ay,cy=sz*ax-sx*az,cz=sx*ay-sy*ax,v=(x*cx+y*cy+z*cz)/det;if(v<0||u+v>1)continue;
      const t=(bx*cx+by*cy+bz*cz)/det;if(t>0&&t<best)best=t;
    }
    return best;
  }
}

let chase:typeof import("./wing").wing|undefined,asked=false;
// One camera for every body. It leads fast things, frames slow ones and never enters a wall.
export class Lens {
  yaw=0;pitch=.1;x=0;y=0;z=0;ax=0;ay=0;az=0;fov=58;far=5;shake=0;hold=0;kick=0;gap=1;roll=0;still=true;inside=false;star=false;lane=false;t=0;v=0;push=0;fall=0;bob=0;bobbing=0;tip=0;passed=0;air=false;
  walls?:Walls;
  constructor(game:Game){this.yaw=game.hero.yaw;this.snap(game)}
  snap(game:Game){this.still=true;this.update(game,1/60,16/9,false)}
  look(x:number,y:number){this.yaw=wrap(this.yaw+x);this.pitch=clamp(this.pitch+y,this.air?-1.5:-.42,this.air?1.5:1.05);this.hold=2.2}
  hit(force:number){this.shake=Math.min(1,Math.max(this.shake,force))}
  // Bowling is watched from behind the line, and from further down the lane while the ball runs.
  watch(lane:Bowl,game:Game,dt:number,aspect:number,calm:boolean){
    const h=game.hero,z=line.z+5-(calm?0:clamp(lane.z*.8,0,12.6)),fov=aspect<1?72:52,k=this.lane&&this.fov===fov?1-Math.exp(-dt*(lane.phase==="aim"?3:6)):1;this.lane=true;this.still=true;
    this.x+=(line.x-this.x)*k;this.y+=(h.y+2.7-this.y)*k;this.z+=(z-this.z)*k;this.yaw=Math.PI;this.pitch=.14;this.roll=this.shake=0;this.fov=fov;this.inside=false;
  }
  // How much of the way from one point to another is open, for a camera that is not on the hero.
  open(game:Game,x:number,y:number,z:number,dx:number,dy:number,dz:number,skip=0){
    const far=Math.hypot(dx,dy,dz),n=Math.ceil(far/.3),o=this.walls;for(let i=Math.ceil(skip/.3);i<=n;i++){const t=i/n,b=game.world.hit(x+dx*t,z+dz*t,.22,y+dy*t-.2,.4,0)?.block;if(b&&b.kind!=="ramp")return Math.max(0,(i-1)/n)}
    if(!o)return 1;if(Math.hypot(x-o.x,z-o.z)>3||Math.abs(y-o.y)>3)o.gather(x,y,z);const k=skip/far;return Math.min(1,Math.max(0,k+o.ray(x+dx*k,y+dy*k,z+dz*k,dx*(1-k),dy*(1-k),dz*(1-k))*(1-k)-.25/far));
  }
  // Somebody else holds the camera. A narrow screen widens the lens and steps back, so both people stay in the picture.
  shoot([x,y,z,tx,ty,tz,fov=46]:Look,game:Game,aspect:number,shot?:Pick<Shot,"clear"|"hand">&{tall?:unknown},dt=0){
    const slim=aspect<1&&shot?.tall?1:Math.max(1,1.5/aspect),wide=Math.min(1.6,slim),back=clamp(slim*.72/wide,1,1.6)-1,hand=dt?shot?.hand??0:0;
    if(shot?.clear){const k=this.open(game,tx,ty,tz,x-tx,y-ty,z-tz,.6);if(k*Math.hypot(x-tx,y-ty,z-tz)>1){x=tx+(x-tx)*k;y=ty+(y-ty)*k;z=tz+(z-tz)*k}}
    if(back){const k=back*this.open(game,x,y,z,(x-tx)*back,(y-ty)*back,(z-tz)*back);x+=(x-tx)*k;y+=(y-ty)*k;z+=(z-tz)*k}
    const dx=tx-x,dy=ty-y,dz=tz-z,t=this.t+=dt,sway=(a:number)=>hand*(Math.sin(t*1.3+a)+.6*Math.sin(t*2.9+a*2)+.25*Math.sin(t*7.1+a));this.lane=true;this.still=true;this.inside=false;this.x=x+sway(1)*.012;this.z=z+sway(4)*.012;this.y=Math.max(y,game.world.floor(x,z,y,.2)+.3)+sway(2)*.014;
    this.yaw=Math.atan2(dx,dz)+sway(0)*.0045;this.pitch=-Math.atan2(dy,Math.hypot(dx,dz)||.01)+sway(3)*.004;this.roll=sway(5)*.0025;this.shake*=.9;this.fov=wide===1?fov:Math.min(92,2*Math.atan(Math.tan(fov*Math.PI/360)*wide)*180/Math.PI);
  }
  update(game:Game,dt:number,aspect:number,calm:boolean,indoors=false){
    if(this.lane){this.lane=false;this.still=true}
    // A plane has a camera of its own, which can point anywhere and is fetched when the first plane is boarded. Whoever jumps out of one gets the usual view back gently.
    if(game.riding?.model==="plane"){this.air=true;if(chase){chase(this,game.riding,game,dt,aspect,calm);return}if(!asked){asked=true;import("./wing").then(m=>{chase=m.wing},()=>{setTimeout(()=>{asked=false},9000)})}}
    if(this.air){const to=clamp(this.pitch,.1,.5);this.pitch+=(to-this.pitch)*Math.min(1,dt*4);this.roll=wrap(this.roll);this.air=Math.abs(to-this.pitch)>.02}
    const h=game.hero,c=game.riding,v=Math.hypot(h.vx,h.vz),kind=c?specs[c.model].kind:"foot",s=c?specs[c.model]:undefined,cut=this.still;
    this.hold=Math.max(0,this.hold-dt);const free=this.hold<=0;
    if(c&&v>2.5&&free){
      // Look where the car is going, not only where it points.
      const back=c.vx*Math.sin(c.yaw)+c.vz*Math.cos(c.yaw)<-1.5,flow=Math.atan2(h.vx,h.vz),aim=back?flow:c.yaw+clamp(wrap(flow-c.yaw)*.5+(calm?0:c.spin*.16),-.55,.55);
      this.yaw=wrap(this.yaw+wrap(aim-this.yaw)*(1-Math.exp(-dt*mix(2.2,5.2,clamp(v/26)))));
      this.pitch+=((calm?.115:mix(.13,.075,clamp(v/s!.top)))-this.pitch)*(1-Math.exp(-dt*1.6));
    }else if(!c&&free&&v>1.5&&h.state!=="tumble")this.yaw=wrap(this.yaw+Math.sin(wrap(h.yaw-this.yaw))*Math.min(1,v/7)*dt*(calm?.7:1.15));
    // Under a parachute it sinks below the canopy, so that what he is aiming at is in the picture.
    if(!c&&h.state==="chute"&&free)this.pitch+=(.32-this.pitch)*(1-Math.exp(-dt*1.4));
    // In a long fall it stands back and looks down past him, at what he is falling towards. Out of a plane it does so from the start.
    const dive=!c&&h.state==="foot"&&!h.ground?clamp(h.y-game.world.floor(h.x,h.z,h.y,0)>40?(-h.vy-1)/7:(-h.vy-13)/12):0;if(dive&&free)this.pitch+=(.62-this.pitch)*(1-Math.exp(-dt*2.6*dive));
    // Walls hide nothing from inside a room, so the camera stands back and looks down a little.
    if(indoors){if(free)this.pitch+=(.44-this.pitch)*(cut?1:1-Math.exp(-dt*3));this.pitch=Math.max(.16,this.pitch)}
    // The winner is seen from the front, a little from below.
    if(this.star&&free){const k=calm?1:1-Math.exp(-dt*1.5);this.yaw=wrap(this.yaw+wrap(h.yaw+Math.PI-1.05-this.yaw)*k);this.pitch+=(-.02-this.pitch)*k}
    const pace=calm?.3:clamp(v/(s?.top??11)),high=h.state==="chute"?1:0,narrow=clamp((1.25-aspect)/.75);
    // A hard start leaves the camera behind for a moment. At full pace it sits close and low.
    this.push=cut?0:this.push+(clamp((v-this.v)/dt*.05,-.7,1)*+!calm-this.push)*(1-Math.exp(-dt*3));this.v=v;const want=indoors?6.6:kind==="foot"?h.state==="chute"?8.5:this.star?7.6:mix(mix(3.8,4.7,pace),6.4,dive):kind==="bike"?mix(5.5,5,pace)+this.push:kind==="car"?mix(7.1,6.3,pace)+this.push+((s!.spots[2]??1)-1.35)*2.3:mix(7.4,9,pace)+(s!.mass>3?4:0);
    this.far+=(want*(1+narrow*.24)-this.far)*(cut?1:1-Math.exp(-dt*3));
    const rise=kind==="foot"?h.state==="swim"?1.7:h.state==="tumble"?1:1.52:s!.tall>2.2?s!.tall*.85:kind==="bike"?mix(1.35,1.15,pace):mix(1.45,1.2,pace);
    // The point the camera watches eases after the hero, tight sideways and soft in height. On a long fall it looks ahead, or he would leave by the bottom.
    const lead=calm?0:kind==="foot"?.07:.045,tx=h.x+h.vx*lead,tz=h.z+h.vz*lead,ty=h.y+rise+high*.4+dive*(h.vy/(7-h.vy*.5)-1.1);
    const quick=1-Math.exp(-dt*(kind==="foot"?15:24)),soft=1-Math.exp(-dt*(h.ground?11:7+Math.abs(h.vy)*.5));
    if(this.still||Math.hypot(tx-this.ax,tz-this.az)>40){this.ax=tx;this.ay=ty;this.az=tz;this.still=false;this.gap=1}
    this.ax+=(tx-this.ax)*quick;this.ay+=(ty-this.ay)*soft;this.az+=(tz-this.az)*quick;
    const dx=h.x-this.ax,dz=h.z-this.az,off=Math.hypot(dx,dz),most=kind==="foot"?1:1.5;if(off>most){this.ax+=dx*(1-most/off);this.az+=dz*(1-most/off)}
    const flat=Math.cos(this.pitch)*this.far,up=Math.sin(this.pitch)*this.far+(kind==="foot"?.35:.75);
    // A foot of shoulder keeps the horizon and the road in view.
    const side=kind==="foot"&&h.state!=="swim"?.52:0,sx=-Math.cos(this.yaw)*side,sz=Math.sin(this.yaw)*side;
    let open=1;const w=game.world,n=Math.ceil(this.far/.45);
    for(let i=1;i<=n&&!indoors;i++){
      const t=i/n,x=this.ax+sx*t-Math.sin(this.yaw)*flat*t,z=this.az+sz*t-Math.cos(this.yaw)*flat*t,y=this.ay+up*t,k=w.hit(x,z,.26,y-.3,.6,.0);
      if(k&&k.block.kind!=="ramp"){open=(i-1.2)/n;break}
    }
    // Two metres is close enough. Nearer than that it backs into the wall, whose far side is not drawn, unless something really is in the way.
    const near=Math.min(1,(c?2.8:2)/this.far);
    if(!c&&this.walls&&!indoors){
      const o=this.walls,dx=sx-Math.sin(this.yaw)*flat,dz=sz-Math.cos(this.yaw)*flat,rx=-Math.cos(this.yaw)*.22,rz=Math.sin(this.yaw)*.22;if(Math.hypot(h.x-o.x,h.z-o.z)>3||Math.abs(h.y-o.y)>3)o.gather(h.x,h.y,h.z);
      // A pole may cross the view. Whatever hides both shoulders, or a shoulder and the head, brings the camera in.
      const wall=(k:number,hides:boolean)=>[o.ray(this.ax,this.ay,this.az,dx*k,up*k,dz*k,hides),o.ray(this.ax+rx,this.ay-.45,this.az+rz,dx*k-rx,up*k+.45,dz*k-rz,hides),o.ray(this.ax-rx,this.ay-.45,this.az-rz,dx*k+rx,up*k+.45,dz*k+rz,hides)].sort((a,b)=>a-b)[1];
      open=Math.max(near,Math.min(open,wall(1,false)-.35/this.far));for(let i=0;i<2;i++){const t=wall(open,true);if(t<1)open=Math.max(.14,open*t-.2/this.far)}
    }else open=Math.max(near,open);
    this.gap+=(open-this.gap)*(cut?1:open<this.gap?1-Math.exp(-dt*26):1-Math.exp(-dt*3.2));
    const g=Math.min(this.gap,open+.06);
    this.x=this.ax+sx*g-Math.sin(this.yaw)*flat*g;this.z=this.az+sz*g-Math.cos(this.yaw)*flat*g;this.y=this.ay+up*g;
    const floor=Math.max(.35,w.land(this.x,this.z),w.floor(this.x,this.z,this.y+(c?.6:0),c?.6:0))+.38;if(!calm)this.jolt(game,v,dt);this.y+=this.bob;if(this.y<floor)this.y=floor;
    this.inside=!indoors&&!!w.hit(this.x,this.z,.15,this.y-.1,.2,0);
    const boost=c&&v>s!.top*1.03?1:0;this.kick+=(boost-this.kick)*(1-Math.exp(-dt*4));
    const base=kind==="foot"?54:58,fast=calm?0:kind==="foot"?clamp((v-5)/6)*5:pace*pace*19+this.kick*7;
    this.fov+=(Math.min(98,(base+fast)*(1+narrow*.32))-this.fov)*(cut?1:1-Math.exp(-dt*5));
    this.roll+=((calm?0:c&&kind!=="boat"?clamp(c.spin*pace*.035,-.06,.06):0)+this.tip-this.roll)*(1-Math.exp(-dt*7));
    this.shake=calm?0:Math.max(0,this.shake-dt*3.2);
  }
  // A landing pushes the camera down on its springs, and a near miss knocks it over for a blink.
  jolt(game:Game,v:number,dt:number){
    const h=game.hero,c=game.riding;dt=Math.min(dt,.034);if(!h.ground)this.fall=Math.max(0,-h.vy);else if(this.fall){if(this.fall>3.5)this.bobbing-=Math.min(4.5,this.fall*.26);this.fall=0}
    this.bobbing-=(this.bob*170+this.bobbing*15)*dt;this.bob+=this.bobbing*dt;this.tip*=Math.exp(-dt*7);
    if(c&&v>16&&game.time>this.passed+.7)for(const o of game.cars){const x=o.x-h.x,z=o.z-h.z,d=x*x+z*z;if(o===c||d>13||Math.abs(o.y-h.y)>2||Math.hypot(o.vx-h.vx,o.vz-h.vz)<13)continue;this.passed=game.time;this.tip=.05*Math.sign(x*Math.cos(c.yaw)-z*Math.sin(c.yaw));this.hit(.38);break}
  }
}
