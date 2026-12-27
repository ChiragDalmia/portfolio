import type { Bowl } from "../../../city/bowl";
import type { Game } from "../../../city/game";
import { specs } from "../../../city/ride";
import type { Block } from "../../../city/plan";
import { props } from "../../../city/props";
import type { Room } from "../../../city/rooms";
import type { Chunk } from "../../../city/shape";
import { clamp,mix,smooth,wrap } from "../../../city/spatial";

// The walls as drawn, gathered a few metres around the hero, so trim, awnings and shop signs count too.
export class Walls {
  x=1e9;y=0;z=1e9;due=0;near:number[]=[];all:{p:Int16Array;ix:Uint16Array;x:number;y?:number;z:number;box:number[]}[]=[];town?:Set<Block>;
  add(chunks:(Pick<Chunk,"geometry"|"vertices"|"indices"|"x"|"z">&{layer?:string;y?:number})[]){
    this.all.push(...chunks.filter(c=>!c.layer||c.layer==="solid").map(c=>{
      const p=new Int16Array(c.geometry,0,c.vertices*3),box=[1e9,-1e9,1e9,-1e9];
      for(let i=0;i<p.length;i+=3){box[0]=Math.min(box[0],p[i]);box[1]=Math.max(box[1],p[i]);box[2]=Math.min(box[2],p[i+2]);box[3]=Math.max(box[3],p[i+2])}
      return {p,ix:new Uint16Array(c.geometry,c.vertices*10,c.indices),x:c.x,y:c.y,z:c.z,box};
    }));this.x=1e9;return this;
  }
  // What is near is gathered again now and then even if he stands still.
  about(game:Game,x:number,y:number,z:number){
    if(Math.hypot(x-this.x,z-this.z)<=3&&Math.abs(y-this.y)<=3&&Math.abs(game.time-this.due)<1)return this;
    this.gather(x,y,z);this.due=game.time;const quad=(a:number[],b:number[],c:number[],d:number[])=>{for(const [p,q] of [[b,c],[c,d]])this.near.push(...[a[0]-x,a[1]-y,a[2]-z,p[0]-a[0],p[1]-a[1],p[2]-a[2],q[0]-a[0],q[1]-a[1],q[2]-a[2]].map(n=>n*100))};
    const {plan,world}=game,own=this.town??=new Set(plan.blocks),built=new Set<Block>();for(const i of [-13,0,13])for(const j of [-13,0,13])for(const b of world.near(x+i,z+j))if(!own.has(b)&&b.kind!=="ramp")built.add(b);
    for(const b of built){const s=Math.sin(b.yaw),c=Math.cos(b.yaw),at=(i:number,y:number,j:number)=>[b.x+c*i*b.w/2+s*j*b.d/2,y,b.z-s*i*b.w/2+c*j*b.d/2];
      for(const [i,j,k,l] of [[-1,1,1,1],[1,1,1,-1],[1,-1,-1,-1],[-1,-1,-1,1]])quad(at(i,b.base,j),at(k,b.base,l),at(k,b.top,l),at(i,b.top,j));quad(at(-1,b.top,1),at(1,b.top,1),at(1,b.top,-1),at(-1,b.top,-1));quad(at(-1,b.base,-1),at(1,b.base,-1),at(1,b.base,1),at(-1,b.base,1))}
    // A sign with a board counts, and so do letters taller than a house.
    for(const o of plan.signs)if(o.back||o.h>5){const w=((o.wide??o.text.length*o.h*.55)+o.h*.5)/2;if(Math.abs(o.x-x)>13+w||Math.abs(o.z-z)>13+w)continue;const h=o.h*.72,c=Math.cos(o.yaw)*w,s=Math.sin(o.yaw)*w;quad([o.x-c,o.y-h,o.z+s],[o.x+c,o.y-h,o.z-s],[o.x+c,o.y+h,o.z-s],[o.x-c,o.y+h,o.z+s])}
    return this;
  }
  gather(x:number,y:number,z:number){
    this.x=x;this.y=y;this.z=z;this.near.length=0;const r=1300;
    for(const c of this.all){
      const {p,ix,box}=c,u=(x-c.x)*100,v=(z-c.z)*100,h=(y-(c.y??0))*100;if(u+r<box[0]||u-r>box[1]||v+r<box[2]||v-r>box[3])continue;
      for(let i=0;i<ix.length;i+=3){
        const a=ix[i]*3,b=ix[i+1]*3,d=ix[i+2]*3,ax=p[a]-u,bx=p[b]-u,dx=p[d]-u;if(ax>r&&bx>r&&dx>r||ax<-r&&bx<-r&&dx<-r)continue;
        const az=p[a+2]-v,bz=p[b+2]-v,dz=p[d+2]-v;if(az>r&&bz>r&&dz>r||az<-r&&bz<-r&&dz<-r)continue;
        const ay=p[a+1]-h,by=p[b+1]-h,dy=p[d+1]-h;if(ay>r&&by>r&&dy>r||ay<-r&&by<-r&&dy<-r)continue;
        this.near.push(ax,ay,az,bx-ax,by-ay,bz-az,dx-ax,dy-ay,dz-az);
      }
    }
  }
  // The first wall along a line, as a share of its length. From inside a wall the backs of things are not drawn, and then only a side that faces the far end can hide this one.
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

// Nothing nearer than this is ever drawn. A wall between him and the lens moves it up to the far side of that wall.
const close=.22;
// Which way round to look for a clear view of something that stands still: the least turn first.
const ways=[0,.4,-.4,.8,-.8,1.2,-1.2,1.7,-1.7,2.3,-2.3,Math.PI];
const rough={asphalt:.012,pavement:.05,wood:.11,grass:.17,sand:.13,water:0};
let chase:typeof import("./wing").wing|undefined,asked=false;
// How it stands in a room and behind the bowling lane. Neither is needed before the first door, so they come later.
export const later:{room?:(l:Lens,r:Room,h:Game["hero"],yaw:number,side:number,flat:number,up:number,least?:number,soon?:number)=>number;watch?:(l:Lens,lane:Bowl,game:Game,dt:number,aspect:number,calm:boolean)=>void}={};
// One camera for every body. It leads fast things, frames slow ones and never enters a wall.
export class Lens {
  yaw=0;pitch=.1;x=0;y=0;z=0;ax=0;ay=0;az=0;fov=58;far=5;shake=0;hold=0;kick=0;gap=1;roll=0;near=close;rear=0;rode="";turn?:number;round?:number;due=0;still=true;inside=false;lane=false;v=0;push=0;fall=0;bob=0;bobbing=0;tip=0;passed=0;air=false;fell=false;over=0;low=false;dip=0;slip=0;clear=1;wide=0;chat=false;back?:{nx:number;nz:number;at:number;x:number;z:number;half:number;y:number};lean=1;shift=1;
  walls=new Walls();
  constructor(game:Game){this.yaw=game.hero.yaw;this.snap(game)}
  snap(game:Game){this.still=true;this.update(game,1/60,16/9,false)}
  look(x:number,y:number){this.yaw=wrap(this.yaw+x);this.pitch=clamp(this.pitch+y,this.air?-1.5:-.42,this.air?1.5:1.05);this.hold=2.2;this.turn=undefined;if(Math.abs(y)>Math.abs(x)*.5&&Math.abs(y)>.002)this.fell=false}
  hit(force:number){this.shake=Math.min(1,Math.max(this.shake,force))}
  // How much of the way from one point to another is open.
  open(game:Game,x:number,y:number,z:number,dx:number,dy:number,dz:number,skip=0){
    const far=Math.hypot(dx,dy,dz),n=Math.ceil(far/.3),o=this.walls;for(let i=Math.ceil(skip/.3);i<=n;i++){const t=i/n,b=game.world.hit(x+dx*t,z+dz*t,.22,y+dy*t-.2,.4,0)?.block;if(b&&b.kind!=="ramp")return Math.max(0,(i-1)/n)}
    if(!o)return 1;o.about(game,x,y,z);const k=skip/far;return Math.min(1,Math.max(0,k+o.ray(x+dx*k,y+dy*k,z+dz*k,dx*(1-k),dy*(1-k),dz*(1-k))*(1-k)-.25/far));
  }
  update(game:Game,dt:number,aspect:number,calm:boolean,indoors?:Room){
    if(this.lane){this.lane=false;this.still=true}this.near=close;this.pitch-=this.dip;this.dip=0;const was=this.yaw,tilt=this.pitch;
    // A plane has a camera of its own, which can point anywhere and is fetched when the first plane is boarded. Whoever jumps out of one gets the usual view back gently.
    if(game.riding?.model==="plane"){this.air=true;if(chase){chase(this,game.riding,game,dt,aspect,calm);return}if(!asked){asked=true;import("./wing").then(m=>{chase=m.wing},()=>{setTimeout(()=>{asked=false},9000)})}}
    if(this.air){const to=clamp(this.pitch,.1,.5);this.pitch+=(to-this.pitch)*Math.min(1,dt*4);this.roll=wrap(this.roll);this.air=Math.abs(to-this.pitch)>.02}
    const h=game.hero,c=game.riding,v=Math.hypot(h.vx,h.vz),kind=c?specs[c.model].kind:"foot",s=c?specs[c.model]:undefined,cut=this.still,pace=calm?.3:clamp(v/(s?.top??11)),down=h.state==="tumble";
    const rise=kind==="foot"?h.state==="swim"?1.7:down?.6:1.52:s!.tall>2.2?s!.tall*.85:kind==="bike"?mix(1.35,1.15,pace):mix(1.45,1.2,pace);
    // Whoever has just got in wants to see what he got into, wherever he was looking before.
    if(this.rode!==h.ride){this.rode=h.ride;this.hold=this.rear=0;this.turn=c?.yaw;this.due=0}
    this.hold=Math.max(0,this.hold-dt);const free=this.hold<=0;
    if(c&&v>2.5&&free){
      // Look where the car is going, not only where it points. Backing out of a gap at a crawl it stays behind, and only a long way at speed turns it round.
      const f=c.vx*Math.sin(c.yaw)+c.vz*Math.cos(c.yaw);this.turn=undefined;this.rear=clamp(this.rear+(f<-4.5?dt:-dt*2),0,1.4);const back=this.rear>1.2,flow=Math.atan2(h.vx,h.vz),aim=back?flow:f<0?c.yaw:c.yaw+clamp(wrap(flow-c.yaw)*.5+(calm?0:c.spin*.16),-.55,.55);
      this.yaw=wrap(this.yaw+wrap(aim-this.yaw)*(1-Math.exp(-dt*mix(2.2,5.2,clamp(v/26)))));
      this.pitch+=((calm?.115:mix(.13,.075,clamp(v/s!.top)))-this.pitch)*(1-Math.exp(-dt*1.6));
    }else if(c&&free&&!indoors&&!game.city){
      // Standing under an awning or against a wall, it goes round to where the street is.
      if((this.due-=dt)<=0){
        this.due=.3;// Both sides of him have to be in the clear, or a post stands over half the picture.
        const view=(yaw:number)=>{let k=1;for(const a of [0,.8,-.8])if(k>.1)k=Math.min(k,this.open(game,h.x+Math.cos(yaw)*a,h.y+rise,h.z-Math.sin(yaw)*a,-Math.sin(yaw)*7,1.6,-Math.cos(yaw)*7,1.2));return k},now=this.turn??this.yaw;
        if(view(now)<.8){let best=0,most=0;for(const a of ways){const k=view(now+a);if(k>most+.05){most=k;best=a}if(k>.95)break}if(most>view(now)+.15)this.turn=wrap(now+best)}
      }
      if(this.turn!==undefined){const k=cut?1:1-Math.exp(-dt*3.4);this.yaw=wrap(this.yaw+wrap(this.turn-this.yaw)*k);this.pitch+=(.13-this.pitch)*k}
    }else if(!c&&free&&v>1.5&&!down)this.yaw=wrap(this.yaw+Math.sin(wrap(h.yaw-this.yaw))*Math.min(1,v/7)*dt*(calm?.7:1.15));
    // At a counter or beside somebody with something to offer it steps aside, so that he does not hide who he is dealing with.
    if(h.state==="swim")this.pitch=Math.max(-.2,this.pitch);
    if((this.chat||v<1.5&&game.actors.some(a=>a.fixed&&a.said>game.time&&Math.hypot(a.x-h.x,a.z-h.z)<3.2))&&!c){let who:{x:number;z:number}|undefined,near=4;for(const a of game.actors){const d=Math.hypot(a.x-h.x,a.z-h.z);if(d<near&&a.state!=="down"){near=d;who=a}}if(who){const at=Math.atan2(who.x-h.x,who.z-h.z),d=wrap(this.yaw-at);if(d<.6&&d>-.75)this.yaw=wrap(this.yaw+wrap(at+(d>-.3?.62:-.78)-this.yaw)*(calm?1:1-Math.exp(-dt*4)))}}
    // What a long fall tipped down comes back up as soon as he has landed.
    if(this.fell&&h.ground&&!c&&!down&&!this.low){if(free||v>1.5)this.pitch+=(.1-this.pitch)*(1-Math.exp(-dt*3));if(this.pitch<.14)this.fell=false}
    // Under a parachute it sinks below the canopy, so that what he is aiming at is in the picture.
    if(!c&&h.state==="chute"&&free)this.pitch+=(.32-this.pitch)*(1-Math.exp(-dt*1.4));
    // In a long fall it stands back and looks down past him, at what he is falling towards. Out of a plane it does so from the start.
    const dive=!c&&h.state==="foot"&&!h.ground?clamp(h.y-game.world.floor(h.x,h.z,h.y,0)>40?(-h.vy-1)/7:(-h.vy-13)/12):0;if(dive&&free){this.fell=true;this.pitch+=(.62-this.pitch)*(1-Math.exp(-dt*2.6*dive))}
    // Whoever is knocked over is seen from further back and from above, all of him, until he is up again.
    if(down&&free){this.fell=true;this.pitch+=(.36-this.pitch)*(1-Math.exp(-dt*4))}
    // At the start of the cone course it lines up behind the car.
    if(c&&free&&v<2.5&&game.city)this.yaw=wrap(this.yaw+wrap(c.yaw-this.yaw)*(cut?1:1-Math.exp(-dt*5)));
    // In a room the camera stands closer and looks down a little.
    if(indoors){if(free)this.pitch+=(.24-this.pitch)*(cut?1:1-Math.exp(-dt*3));this.pitch=Math.max(-.5,this.pitch)}
    // With reduced motion nothing whips round, whatever has just been hit.
    if(calm&&c&&!cut&&free){const most=2.1*dt;this.yaw=wrap(was+clamp(wrap(this.yaw-was),-most,most));this.pitch=tilt+clamp(this.pitch-tilt,-most,most)}
    const high=h.state==="chute"?1:0,narrow=clamp((1.25-aspect)/.75);
    // A hard start leaves the camera behind for a moment. At full pace it sits close and low.
    this.push=cut?0:this.push+(clamp((v-this.v)/dt*.05,-.7,1)*+!calm-this.push)*(1-Math.exp(-dt*3));this.v=v;const want=indoors?4.4:kind==="foot"?h.state==="chute"?8.5:down?5.6:mix(mix(3.8,4.7,pace),6.4,dive):kind==="bike"?mix(5.5,5,pace)+this.push:kind==="car"?mix(7.1,6.3,pace)+this.push+((s!.spots[2]??1)-1.35)*2.3:mix(7.4,9,pace)+(s!.mass>3?4:0);
    this.far+=(want*(1+narrow*.24)-this.far)*(cut?1:1-Math.exp(-dt*3));
    // The point the camera watches eases after the hero, tight sideways and soft in height. On a long fall it looks ahead, or he would leave by the bottom.
    const lead=calm?0:kind==="foot"?.07:.045,tx=h.x+h.vx*lead,tz=h.z+h.vz*lead,ty=(h.state==="swim"?Math.max(-1.05,h.y):h.y)+rise+high*.4+dive*(h.vy/(7-h.vy*.5)-1.1);
    const quick=1-Math.exp(-dt*(kind==="foot"?15:24)),soft=1-Math.exp(-dt*(h.ground?11:7+Math.abs(h.vy)*.5));
    if(this.still||Math.hypot(tx-this.ax,tz-this.az)>40){this.ax=tx;this.ay=ty;this.az=tz;this.still=false;this.gap=1}
    this.ax+=(tx-this.ax)*quick;this.ay+=(ty-this.ay)*soft;this.az+=(tz-this.az)*quick;
    const dx=h.x-this.ax,dz=h.z-this.az,off=Math.hypot(dx,dz),most=kind==="foot"?1:1.5;if(off>most){this.ax+=dx*(1-most/off);this.az+=dz*(1-most/off)}
    // It never watches from inside a wall that he has just been thrown against.
    if(kind==="foot"&&!indoors){const o=game.world.hit(this.ax,this.az,.3,this.ay-.2,.4,0);if(o&&o.depth<1.4){this.ax+=o.nx*o.depth;this.az+=o.nz*o.depth}}
    // With the hill or a ramp rising behind him, it looks down along the slope. Otherwise it would stand on the slope and look out over his head.
    const w=game.world;if(!indoors){let steep=-1,g=h.y;for(let i=1;i<5;i++){const d=this.far*i/4;g=w.floor(this.ax-Math.sin(this.yaw)*d,this.az-Math.cos(this.yaw)*d,g+this.far*.2,0);steep=Math.max(steep,Math.atan2(g+.6-this.ay-.35,d))}if(steep>this.pitch)this.pitch+=(Math.min(steep,.9)-this.pitch)*(cut?1:1-Math.exp(-dt*5))}
    if(this.low){this.fell=true;const down=mix(.32,.6,narrow);if(this.pitch<down)this.pitch+=(down-this.pitch)*(cut?1:1-Math.exp(-dt*3.5))}
    const flat=Math.cos(this.pitch)*this.far,up=Math.sin(this.pitch)*this.far+(kind==="foot"?.35:.75);
    // A foot of shoulder keeps the horizon and the road in view.
    // While somebody talks to him it moves out wider, so that they are not behind his back.
    const face=kind==="foot"&&v<1.5&&(this.chat||game.actors.some(a=>a.said>game.time&&Math.abs(a.x-h.x)<3.2&&Math.abs(a.z-h.z)<3.2));this.wide+=((face?.42:0)-this.wide)*(cut?1:1-Math.exp(-dt*3));
    // Close beside a wall it changes over to his other shoulder. Where even that would stand in the wall, it slides out along it.
    let side=kind==="foot"&&h.state!=="swim"?.52+this.wide:0;
    if(side&&!indoors){
      const o=this.walls?.about(game,h.x,h.y,h.z),s=Math.sin(this.yaw)*flat,k=Math.cos(this.yaw)*flat,least=2/this.far;
      const room=(lean:number)=>{
        const x=-Math.cos(this.yaw)*lean*side-s,z=Math.sin(this.yaw)*lean*side-k;if(w.hit(this.ax+x*least,this.az+z*least,.26,h.y+2.4,.4,0))return -1;
        let t=Math.min(1,(o?.ray(this.ax,this.ay,this.az,x,up,z)??1)-.35/this.far);for(let i=2;i<=8&&t>i/8;i++)if(w.hit(this.ax+x*i/8,this.az+z*i/8,.26,this.ay+up*i/8-.3,.6,0))t=(i-1)/8;return t;
      };
      let most=room(this.lean);
      if(most<.9){for(const a of [1,-1,-2,2,-3,3]){if(Math.abs(a)>1&&most>=0)break;const t=room(a);if(t>most+.12){most=t;this.lean=a}}}
      else if(this.lean!==1){const a=Math.sign(this.lean);if(room(1)>.98)this.lean=1;else if(a!==this.lean&&room(a)>.9)this.lean=a}
      this.shift+=(this.lean-this.shift)*(cut?1:1-Math.exp(-dt*4));side*=this.shift;
    }else this.shift=this.lean=1;
    // With a wall or a shelf at its back it goes round him, the shorter way, until it has room again. It looks where he will be a moment from now, too.
    if(indoors){
      const long=Math.hypot(side,flat,up),sees=(turn:number)=>Math.min(...[0,.35].map(soon=>later.room?.(this,indoors,h,this.yaw+turn,side,flat,up,.1,soon)??1))*long,now=sees(0);
      if(now>=2.5)this.round=undefined;else{let best=0,most=now;if(this.round!==undefined&&sees(wrap(this.round-this.yaw))>1.9)best=wrap(this.round-this.yaw);else for(let i=1;i<=30;i++){const a=(i+1>>1)*(i%2?.21:-.21),k=sees(a);if(k>most+.05){most=k;best=a}if(k>2.7)break}this.round=wrap(this.yaw+best);this.yaw=wrap(this.yaw+best*(cut?1:1-Math.exp(-dt*mix(26,4,clamp((now-1)/1.5)))))}
    }
    // Beside a van or a bus it goes round to where he can be seen, unless he is looking that way himself.
    if(kind==="foot"&&!indoors&&free){
      const tall=game.cars.filter(e=>specs[e.model].tall>1.9&&specs[e.model].kind!=="boat"&&Math.hypot(e.x-h.x,e.z-h.z)<9),sees=(yaw:number)=>Math.min(1,...tall.map(e=>this.block(e,h.y,-Math.cos(yaw)*side-Math.sin(yaw)*flat,up,Math.sin(yaw)*side-Math.cos(yaw)*flat)));
      if(tall.length&&sees(this.yaw)<.75){const best=ways.find(a=>sees(this.yaw+a*1.1)>.85);if(best)this.yaw=wrap(this.yaw+best*1.1*(cut?1:1-Math.exp(-dt*5)))}
    }
    // In the ring it looks past his shoulder: never from her side, and never with him right in front of her.
    const pads=kind==="foot"&&!indoors&&free&&game.actors.find(a=>a.clip==="pads"&&Math.hypot(a.x-h.x,a.z-h.z)<5);
    if(pads){const to=Math.atan2(pads.x-h.x,pads.z-h.z),off=wrap(this.yaw-to);const hold=(off<0?-1:1)*clamp(Math.abs(off),.85,1.15);if(hold!==off)this.yaw=wrap(this.yaw+(hold-off)*(cut?1:1-Math.exp(-dt*3)))}
    const sx=-Math.cos(this.yaw)*side,sz=Math.sin(this.yaw)*side;
    const n=Math.ceil(this.far/.45),first=(soon:number)=>{
      const ox=this.ax+h.vx*soon,oz=this.az+h.vz*soon;
      for(let i=1;i<=n&&!indoors;i++){const t=i/n,k=w.hit(ox+sx*t-Math.sin(this.yaw)*flat*t,oz+sz*t-Math.cos(this.yaw)*flat*t,.26,this.ay+up*t-.3,.6,.0);if(k&&k.block.kind!=="ramp")return (i-1.2)/n}
      return 1;
    };
    // On foot it also looks where the wall will be a moment from now, and is on its way in before it gets there.
    const ahead=[.1,.2,.3],walks=kind==="foot"&&v>1&&!indoors;let open=first(0),coming=walks?Math.min(...ahead.map(first)):1;
    // Two metres is close enough. Nearer than that it backs into the wall, whose far side is not drawn.
    const near=Math.min(1,(c?2.8:2)/this.far),o=indoors?undefined:this.walls?.about(game,h.x,h.y,h.z),rx=-Math.cos(this.yaw),rz=Math.sin(this.yaw),half=kind==="foot"?.22:kind==="bike"?.3:.7;
    // A pole may cross the view. Whatever hides both shoulders, or a shoulder and the head, brings the camera in.
    if(o){const x=sx-Math.sin(this.yaw)*flat,z=sz-Math.cos(this.yaw)*flat,ray=(a:number,b:number)=>o.ray(this.ax+rx*a,this.ay-b,this.az+rz*a,x-rx*a,up+b,z-rz*a);open=Math.min(open,[ray(0,0),ray(half,.45),ray(-half,.45)].sort((a,b)=>a-b)[1]-.35/this.far);if(walks)coming=Math.min(coming,o.ray(this.ax+h.vx*.2,this.ay,this.az+h.vz*.2,x,up,z)-.35/this.far)}
    // Another car, bus or boat is a wall as well, but one that comes and goes: the arm draws in softly, a little before it arrives.
    // A low car is no wall for a driver, moving or not: the lens goes over it, further down. So whoever follows him does not push it onto his own roof. Only when he looks to the side himself does the one in the next lane count. For somebody lying in the road none is.
    // On foot it lets the low ones drive by beneath it, and comes in front of one that stands at his back. Where that would be right at his neck it climbs instead, and looks down over the roof.
    // Nothing hangs right over the lens: from under an awning a slab of it would fill the top of the picture.
    if(o&&kind==="foot"&&open>near){
      const rise=Math.tan(this.fov*Math.PI/360*.8-this.pitch),x=sx-Math.sin(this.yaw)*flat,z=sz-Math.cos(this.yaw)*flat,hangs=(t:number)=>o.ray(this.ax+x*t,this.ay+up*t,this.az+z*t,Math.sin(this.yaw)*1.5,rise*1.5,Math.cos(this.yaw)*1.5)<1;
      if(rise>.05)for(let t=Math.min(1,open);hangs(t)&&(open=t=Math.max(near,t-.09))>near;);
    }
    let clear=1;this.low=false;if(!indoors)for(const e of game.cars){
      if(e===c)continue;const wall=c?specs[e.model].tall>2.6||!free&&Math.abs(wrap(this.yaw-c.yaw))>.5&&Math.cos(this.yaw-c.yaw)>-.9:specs[e.model].tall>(specs[e.model].kind==="boat"?2.8:1.9);if(!wall&&(c||down||Math.hypot(e.vx,e.vz)>2))continue;
      const k=this.block(e,h.y,sx-Math.sin(this.yaw)*flat,up,sz-Math.cos(this.yaw)*flat),level=wall?k:this.block(e,h.y,sx-Math.sin(this.yaw)*this.far,this.far*.1+.35,sz-Math.cos(this.yaw)*this.far);
      if(wall||level*this.far>2)clear=Math.min(clear,k);else if(level<1)this.low=true;
    }
    this.clear+=(clear-this.clear)*(cut?1:1-Math.exp(-dt*(clear<this.clear?9:2.2)));open=Math.min(Math.max(near,open),Math.max(c?near:.7/this.far,this.clear));
    // It stays between the walls and under the ceiling. Only the wall with the door lets it step back, straight behind whoever comes in. While it is still on its way round a shelf, that shelf thins out.
    if(indoors)open=later.room?.(this,indoors,h,this.yaw,side,flat,up,1.6)??1;
    // A stall or a rock is as good as a wall. Whatever is slimmer is stepped round, below.
    const posts=indoors||v>10?[]:game.near(h.x,h.z,this.far+1).filter(p=>props[p.kind][1]*p.size>1.2&&!game.gone.has(p));
    for(const soon of walks?[0,...ahead]:[0])for(const p of posts){const r=props[p.kind][0]*p.size;if(r<.5)continue;const x=sx-Math.sin(this.yaw)*flat,z=sz-Math.cos(this.yaw)*flat,l=Math.hypot(x,z),ex=p.x-this.ax-h.vx*soon,ez=p.z-this.az-h.vz*soon,s=(ex*x+ez*z)/l,q=Math.abs(ex*z-ez*x)/l;if(q<r+.25&&s>0&&this.ay+up*s/l<p.y+props[p.kind][1]*p.size+.2){const k=Math.max(1.2/this.far,(s-Math.sqrt((r+.25)**2-q*q))/l);if(soon)coming=Math.min(coming,k);else open=Math.min(open,k)}}
    coming=Math.min(open,Math.max(near,coming));
    this.gap+=(coming-this.gap)*(cut?1:coming<this.gap?1-Math.exp(-dt*(open<this.gap?26:11)):1-Math.exp(-dt*3.2));
    const g=Math.min(this.gap,open+.06);
    this.x=this.ax+sx*g-Math.sin(this.yaw)*flat*g;this.z=this.az+sz*g-Math.cos(this.yaw)*flat*g;this.y=this.ay+up*(indoors?Math.max(g,Math.min(.8,(indoors.layout.h-.4-this.ay+indoors.y)/up)):g);
    // Round a trunk, a lamp post or a sign it steps aside, on the side it already is.
    let step=0;for(const p of posts){
      const r=props[p.kind][0]*p.size,ex=p.x-this.x,ez=p.z-this.z,l=ex*rx+ez*rz,f=ex*Math.sin(this.yaw)+ez*Math.cos(this.yaw),need=r+.42;if(r>=.5||this.y>p.y+props[p.kind][1]*p.size+.3||this.y<p.y)continue;
      const left=l-need,right=l+need,go=Math.abs(this.slip)>.05?Math.sign(this.slip):l>0?-1:1;let d=go<0?left:right;
      // One that is not in the way is let be, however the last one was passed.
      if(d*go<0||Math.abs(l)>=need)continue;if(Math.abs(d)>need*1.4)d=go<0?right:left;
      if(w.hit(this.x+rx*d,this.z+rz*d,.26,this.y-.3,.6,0))d=d===left?right:left;d*=(1-smooth((f-.8)/1.2))*(1-smooth((-f-r-.2)/.6));if(Math.abs(d)>Math.abs(step))step=d;
    }
    this.slip+=(step-this.slip)*(cut?1:1-Math.exp(-dt*(Math.abs(step)>Math.abs(this.slip)?12:5)));if(!indoors){this.x+=rx*this.slip;this.z+=rz*this.slip}
    // Where there is no room in front of a car it goes over it, never through it. Over a van or a bus it looks down at him.
    let over=0;if(!indoors)for(const o of game.cars){if(o===c)continue;const u=this.x-o.x,k=this.z-o.z,q=specs[o.model],long=q.spots[q.spots.length-1]+q.r;if(u*u+k*k>(long+2)**2||o.y>h.y+3)continue;const a=Math.sin(o.yaw),b=Math.cos(o.yaw),out=Math.max(Math.abs(u*b-k*a)-q.r,Math.abs(u*a+k*b)-long);over=Math.max(over,(1-smooth(out/(c?.9:this.low&&q.tall<1.9?1.6:.35)))*(o.y+q.tall+.35-this.y))}
    this.over+=(over-this.over)*(cut?1:1-Math.exp(-dt*(over>this.over?c?9:16:4)));if(!indoors){const d=Math.max(.4,Math.hypot(this.x-h.x,this.z-h.z)),y=this.y-h.y-1.3;this.y+=this.over;this.dip=kind==="foot"?Math.max(0,Math.atan2(y+this.over,d)-Math.max(this.pitch,.2))*smooth(this.over/.6):0;this.pitch+=this.dip}
    const floor=Math.max(.35,w.land(this.x,this.z),w.floor(this.x,this.z,this.y+(c?.6:0),c?.6:0))+.38;if(!calm)this.jolt(game,v,dt);this.y+=this.bob;if(this.y<floor)this.y=floor;
    this.inside=!indoors&&!!w.hit(this.x,this.z,.15,this.y-.1,.2,0);this.back=this.inside&&kind==="foot"?this.leans(game):undefined;if(o&&!this.back)this.cut(o,h,c?s!.spots.at(-1)!*Math.abs(Math.cos(this.yaw-c.yaw))+s!.r*Math.abs(Math.sin(this.yaw-c.yaw)):.24,half,!c&&h.state!=="swim",Math.max(.1,w.land(this.x,this.z)));
    const boost=c&&v>s!.top*1.03?1:0;this.kick+=(boost-this.kick)*(1-Math.exp(-dt*4));
    const base=kind==="foot"?54:58,fast=calm?0:kind==="foot"?clamp((v-5)/6)*5:pace*pace*19+this.kick*7;
    this.fov+=(Math.min(98,(base+fast)*(1+narrow*.32))-this.fov)*(cut?1:1-Math.exp(-dt*5));
    this.roll+=((calm?0:c&&kind!=="boat"?clamp(c.spin*pace*.035,-.06,.06):0)+this.tip-this.roll)*(1-Math.exp(-dt*7));
    this.shake=calm?0:Math.max(0,this.shake-dt*3.2);
  }
  // How far the arm reaches before another car, where that car is now or will be in a moment.
  block(o:Game["cars"][number],y:number,dx:number,dy:number,dz:number){
    const s=specs[o.model],long=s.spots[s.spots.length-1]+s.r+.3,wide=s.r+.3,far=this.far+long+4;if(Math.abs(o.x-this.ax)>far||Math.abs(o.z-this.az)>far||Math.abs(o.y-y)>5)return 1;
    const a=Math.sin(o.yaw),b=Math.cos(o.yaw);let best=1;
    for(const soon of [0,.18,.36]){
      const x=this.ax-o.x-o.vx*soon,z=this.az-o.z-o.vz*soon;let from=-1,to=1;
      for(const [p,d,m] of [[x*b-z*a,dx*b-dz*a,wide],[x*a+z*b,dx*a+dz*b,long],[this.ay-o.y-s.tall/2,dy,s.tall/2+(this.rode?.25:.8)]]){const g=[(-m-p)/(d||1e-6),(m-p)/(d||1e-6)];from=Math.max(from,Math.min(...g));to=Math.min(to,Math.max(...g))}
      // Beside a car, looking away from it, nothing is in the way.
      if(from<to&&to>.12)best=Math.min(best,Math.max(0,from));
    }
    return best;
  }
  // The wall at his back, when the lens is behind it: which way it looks, how far out it is, the middle of the house and half its length.
  leans({hero:h,world:w}:Game){
    for(let d=.3;d<this.far;d+=.25){
      const b=w.hit(h.x-Math.sin(this.yaw)*d,h.z-Math.cos(this.yaw)*d,.1,h.y+.9,.5,0)?.block;if(!b)continue;
      const x=h.x-b.x,z=h.z-b.z,s=Math.sin(b.yaw),c=Math.cos(b.yaw),u=x*c-z*s,v=x*s+z*c,a=Math.abs(u)-b.w/2,e=Math.abs(v)-b.d/2;if(Math.max(a,e)<=0)return;
      const side=a>e,k=Math.sign(side?u:v),nx=side?c*k:s*k,nz=side?-s*k:c*k;return {nx,nz,at:nx*h.x+nz*h.z-.02,x:b.x,z:b.z,half:(side?b.d:b.w)/2+.9,y:h.y+.08};
    }
  }
  // What still stands between them is cut away, as on a stage: the picture starts behind it. With his back to a wall there is nothing to cut, so he looks out of his own eyes.
  cut(o:Walls,h:Game["hero"],deep:number,half:number,foot:boolean,ground:number){
    const s=Math.sin(this.yaw),c=Math.cos(this.yaw),f=Math.cos(this.pitch),{x,y,z}=this,far=(px:number,py:number,pz:number)=>((px-x)*s+(pz-z)*c)*f-(py-y)*Math.sin(this.pitch);
    const at=[[0,1.5],[half,1.05],[-half,1.05]].map(([a,b])=>{const p=[h.x-c*a,h.y+b,h.z+s*a],d=[x-p[0],y-p[1],z-p[2]],t=o.ray(p[0],p[1],p[2],d[0],d[1],d[2],this.inside);return t<1?far(p[0]+d[0]*t,p[1]+d[1]*t,p[2]+d[2]*t):0}).filter(d=>d>close).sort((a,b)=>b-a);
    // One shoulder may stay behind a corner.
    if(at.length<2)return;const most=far(h.x,h.y+1,h.z)-deep,want=at[+(at[0]+.04>most)]+.04;
    // It climbs until the ground, or the sea, comes into the picture behind the cut. Any lower and the cut would show what is under it.
    if(want<most||!foot){this.near=Math.max(close,Math.min(want,most));const half2=this.fov*Math.PI/360;this.y=Math.max(this.y,Math.min(this.y+2,ground+(this.near+.1)*Math.sin(this.pitch+half2)/Math.cos(half2)))}else{this.x=h.x;this.y=h.y+1.6;this.z=h.z}
  }
  // A landing pushes the camera down on its springs, rough ground rattles it, and a near miss knocks it over for a blink.
  jolt(game:Game,v:number,dt:number){
    const h=game.hero,c=game.riding;dt=Math.min(dt,.034);if(!h.ground)this.fall=Math.max(0,-h.vy);else if(this.fall){if(this.fall>3.5)this.bobbing-=Math.min(4.5,this.fall*.26);this.fall=0}
    if(c&&h.ground){const way=(h.x+h.z)*1.3;this.bobbing+=rough[c.surface]*Math.min(v,26)*(Math.sin(way)+Math.sin(way*1.7+1))*dt}
    this.bobbing-=(this.bob*170+this.bobbing*15)*dt;this.bob+=this.bobbing*dt;this.tip*=Math.exp(-dt*7);
    if(c&&v>16&&game.time>this.passed+.7)for(const o of game.cars){const x=o.x-h.x,z=o.z-h.z,d=x*x+z*z;if(o===c||d>13||Math.abs(o.y-h.y)>2||Math.hypot(o.vx-h.vx,o.vz-h.vz)<13)continue;this.passed=game.time;this.tip=.05*Math.sign(x*Math.cos(c.yaw)-z*Math.sin(c.yaw));this.hit(.38);break}
  }
}
