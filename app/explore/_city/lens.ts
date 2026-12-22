import type { Game } from "../../../city/game";
import { specs } from "../../../city/ride";
import { clamp,mix,wrap } from "../../../city/spatial";

// One camera for every body. It leads fast things, frames slow ones and never enters a wall.
export class Lens {
  yaw=0;pitch=.1;x=0;y=0;z=0;ax=0;ay=0;az=0;fov=58;far=5;shake=0;hold=0;kick=0;gap=1;roll=0;still=true;spin=0;
  constructor(game:Game){this.yaw=game.hero.yaw;this.snap(game)}
  snap(game:Game){this.still=true;this.update(game,1/60,16/9,false)}
  look(x:number,y:number){this.yaw=wrap(this.yaw+x);this.pitch=clamp(this.pitch+y,-.42,1.05);this.hold=2.2}
  hit(force:number){this.shake=Math.min(1,Math.max(this.shake,force))}
  update(game:Game,dt:number,aspect:number,calm:boolean){
    const h=game.hero,c=game.riding,v=Math.hypot(h.vx,h.vz),kind=c?specs[c.model].kind:"foot",s=c?specs[c.model]:undefined;
    this.hold=Math.max(0,this.hold-dt);const free=this.hold<=0;
    if(c&&v>2.5&&free){
      // Look where the car is going, not only where it points.
      const back=c.vx*Math.sin(c.yaw)+c.vz*Math.cos(c.yaw)<-1.5,flow=Math.atan2(h.vx,h.vz),aim=back?flow:c.yaw+clamp(wrap(flow-c.yaw)*.5,-.5,.5);
      this.yaw=wrap(this.yaw+wrap(aim-this.yaw)*(1-Math.exp(-dt*mix(2.2,5.2,clamp(v/26)))));
      this.pitch+=((kind==="plane"?.13:.115)-this.pitch)*(1-Math.exp(-dt*1.6));
    }else if(!c&&free&&v>1.5&&h.state!=="tumble"&&!calm)this.yaw=wrap(this.yaw+Math.sin(wrap(h.yaw-this.yaw))*Math.min(1,v/7)*dt*1.15);
    const pace=clamp(v/(s?.top??11)),high=clamp((h.y-h.peak)*0+(h.state==="chute"?1:0));
    const want=kind==="foot"?h.state==="chute"?8.5:mix(4.5,5.5,pace):kind==="bike"?mix(4.9,6,pace):kind==="car"?mix(6.3,7.6,pace)+((s!.spots[2]??1)-1.35)*2.3:kind==="boat"?mix(7.4,9,pace)+(s!.mass>3?4:0):mix(12,14.5,pace);
    const wide=aspect<.8?1.24:1;this.far+=(want*wide-this.far)*(1-Math.exp(-dt*3));
    const rise=kind==="foot"?h.state==="swim"?1.7:h.state==="tumble"?1:1.52:kind==="plane"?2.4:s!.tall>2.2?s!.tall*.85:kind==="bike"?1.35:1.42;
    // The point the camera watches eases after the hero, tight sideways and soft in height.
    const lead=calm?0:kind==="foot"?.07:.045,tx=h.x+h.vx*lead,tz=h.z+h.vz*lead,ty=h.y+rise+high*.4;
    const quick=1-Math.exp(-dt*(kind==="foot"?15:24)),soft=1-Math.exp(-dt*(h.ground?11:7+Math.abs(h.vy)*.5));
    if(this.still||Math.hypot(tx-this.ax,tz-this.az)>40){this.ax=tx;this.ay=ty;this.az=tz;this.still=false;this.gap=1}
    this.ax+=(tx-this.ax)*quick;this.ay+=(ty-this.ay)*soft;this.az+=(tz-this.az)*quick;
    const dx=h.x-this.ax,dz=h.z-this.az,off=Math.hypot(dx,dz),most=kind==="foot"?1:1.5;if(off>most){this.ax+=dx*(1-most/off);this.az+=dz*(1-most/off)}
    const p=this.pitch+(kind==="foot"&&h.state!=="chute"?0:0),flat=Math.cos(p)*this.far,up=Math.sin(p)*this.far+(kind==="foot"?.35:.75);
    // A foot of shoulder keeps the horizon and the road in view.
    const side=kind==="foot"&&h.state!=="swim"?.42:0,sx=-Math.cos(this.yaw)*side,sz=Math.sin(this.yaw)*side;
    let open=1;const w=game.world,n=Math.ceil(this.far/.45);
    for(let i=1;i<=n;i++){
      const t=i/n,x=this.ax+sx*t-Math.sin(this.yaw)*flat*t,z=this.az+sz*t-Math.cos(this.yaw)*flat*t,y=this.ay+up*t;
      if(w.hit(x,z,.26,y-.3,.6,.0)){open=Math.max(.14,(i-1.2)/n);break}
    }
    this.gap+=(open-this.gap)*(open<this.gap?1-Math.exp(-dt*26):1-Math.exp(-dt*3.2));
    const g=Math.min(this.gap,open+.12);
    this.x=this.ax+sx*g-Math.sin(this.yaw)*flat*g;this.z=this.az+sz*g-Math.cos(this.yaw)*flat*g;this.y=this.ay+up*g;
    const floor=Math.max(.35,w.floor(this.x,this.z,this.y+.6,.6))+.38;if(this.y<floor)this.y=floor;
    const boost=c&&v>s!.top*1.03?1:0;this.kick+=(boost-this.kick)*(1-Math.exp(-dt*4));
    const base=kind==="foot"?57:kind==="plane"?60:58,fast=calm?0:kind==="foot"?clamp((v-5)/6)*5:pace*pace*15+this.kick*7;
    this.fov+=((base+fast)*(aspect<.8?1.17:1)-this.fov)*(1-Math.exp(-dt*5));
    this.roll+=((calm?0:c&&kind!=="boat"?clamp(c.spin*pace*.03,-.05,.05):0)-this.roll)*(1-Math.exp(-dt*5));
    this.shake=calm?0:Math.max(0,this.shake-dt*2.6);
  }
}
