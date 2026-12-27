import * as T from "./engine";
import type { Mount } from "../../../city/garage";
import { shore } from "../../../city/land";
import { first } from "../../../city/pack";
import { clamp,mix,smooth,wrap } from "../../../city/spatial";
import type { Town } from "../../../city/town";
import type { World } from "../../../city/world";
import { current,fetched,once,picture,take } from "../../../city/transport";
import type { Caster } from "./daylight";
import type { Doll } from "./doll";
import { ARM,BROW,CALF,CHEST,CLAV,CORNER,EYE,FOOT,FORE,Feet,HAND,HEAD,JAW,LIDB,LIDT,LIP,NECK,PELVIS,Pose,SPINE,Spring,THIGH,TOE,WAIST,FINGER,frame,gait,readMoves,spin,times,upper,V,type Move } from "./motion";
import type { Light } from "./rig";
import { Cast,readFigure,type Figure } from "./skin";
import { Press } from "./squeeze";
import type * as Wear from "./wardrobe";

type Spot={x:number;y:number;z:number};
// What a body does once its legs are gone. It comes after the first picture, before anybody can fall.
export const late:{Doll?:typeof Doll;clothes?:typeof Wear}={};
type Sex="m"|"f";
// Somebody in the world, and everything about how they have been moving that the next frame has to carry on from.
export class Soul {
  seed:number;cast:string;size=1;thrown=0;wide=1;sex:Sex="m";dyes?:readonly number[];wears?:Wear.Look;pose=new Pose();out=new Pose();off=new Float32Array(256);ox=0;oy=0;oz=0;fade=0;ease=.2;key="";
  feet=new Feet();phase=0;v=0;side=0;firm=1;lean=new Spring();roll=new Spring();bob=new Spring();twist=new Spring();was={v:0,yaw:0,x:0,y:0,z:0};turn=new Float32Array([0,0,0,1]);
  yaw=0;nod=0;eye=0;up=0;blink=1;next=1;dart=0;dartUp=0;until=0;talk=0;mood=0;act="";t=0;last=0;share=0;doll?:Doll;rise=0;calm=0;veil=0;hop=0;fresh=0;near=0;fog=0;fist=0;age=9;soak=0;open=0;scare=-9;roof=false;checked=-9;wait=0;seen=0;sx=0;sy=0;sz=0;pace=0;grasp=0;ache=0;hurt=0;spot=0;nurse=0;veer=0;held:Hold={x:0,y:0,z:0,i:0};
  // Where they were last drawn, and where they are still coming from when a seat and the ground change places.
  px=0;py=0;pz=0;pt=new Float32Array([0,0,0,1]);gx=0;gy=0;gz=0;gt=new Float32Array([0,0,0,1]);glide=0;gease=.4;over=0;foot=0;spare?:Float32Array;
  constructor(cast:string,seed:number){this.cast=cast;this.seed=seed;this.phase=seed%1;this.next=1+seed%3}
}
export type Going={x:number;y:number;z:number;yaw:number;vx:number;vy:number;vz:number;ground:boolean;air:number;state:string;clip?:string;says:boolean;look?:Spot;swing:number;combo:number;calm:boolean;guard?:boolean;pads?:number;hold?:Hold;off?:number;sea?:boolean;deep?:boolean;stun?:number;jolt?:number;from?:number};
// How long it takes to get up off the ground, and how long before they have to be on their feet they start on it. The last of it is straightening up, which goes on while they walk.
const rising=1.4;export const wake=1.15;
// Something one hand is on, and which hand.
export type Hold={x:number;y:number;z:number;i:number};
export type Seat={at:T.Matrix4;mount:Mount;steer:number;pivot?:T.Vector3;turn?:T.Quaternion;mate:boolean;speed:number;top:number;bike:boolean;pedal:boolean;yaw:number;ground:boolean;air:number;low:number;says:boolean;calm:boolean;door?:Hold;rear?:number;feet?:boolean};
const spare=new Pose(),knee=new Pose(),A=new Float32Array(4),B=new Float32Array(4),B4=new Float32Array(4),spot=new T.Vector3(),eyed=new T.Vector3(),grip=new T.Vector3(),way=new T.Quaternion();
const {sin,cos,abs,exp,hypot,max,min,PI}=Math;
export class People {
  group=new T.Group();casters:Caster[]=[];light:Light;small:boolean;fine:boolean;figures=new Map<string,Figure>();casts=new Map<string,Cast>();moves=new Map<string,Move>();press:Press;plain:Press;souls=new Map<string,Soul>();files:Record<string,string>={...first};
  ready?:(root:T.Object3D)=>Promise<void>;zoom=1;lens=new T.Vector3();asked=new Set<string>();gone=false;frame=0;damp=0;still=0;stood={x:0,z:0};world?:World;
  constructor(scene:T.Scene,light:Light,renderer:T.WebGLRenderer,small:boolean,fine:boolean){this.light=light;this.small=small;this.fine=fine;this.press=new Press(renderer);this.plain=new Press(renderer,"flat");scene.add(this.group)}
  // The player's own body, small, before anything else. The rest of the town follows once the city is open.
  async open(){await Promise.all([this.learn("core"),this.bring("max",1,".s",true)])}
  async learn(name:string,lane=0){for(const m of readMoves(await once(this.files[name+".moves"],k=>fetched(k,lane))))this.moves.set(m.name,m)}
  private async clothes(name:string,size:string,tiny:boolean,lane:number){const get=(key:string)=>tiny?take(key,k=>picture(k)):picture(key,lane),[a,b]=await Promise.all([get(this.files[name+size+".color"]),get(this.files[name+size+".relief"])]);return (layers:number)=> (tiny?this.plain:this.press).press(a,b,layers)}
  // The player is seen from closer than anybody, so each layer of his pictures is a file of its own, twice as sharp. In one file they would be too tall for a phone.
  private async suit(name:string,layers:number){const {press}=this,side=this.small?1024:2048,size=this.small?".m.":".",coat=press.pile(side,layers),relief=press.pile(side,layers);await Promise.all(Array.from({length:layers},async(_,i)=>{const [a,b]=await Promise.all(["color","relief"].map(k=>picture(this.files[name+size+i+"."+k],2)));await press.add(a,b,coat,relief,i)}));return {coat,relief}}
  // Size "s" is the small one. The very first body is not squeezed, because that takes a shader of its own.
  async bring(name:string,copies:number,size:""|".s"|".m"="",tiny=false){
    if(!this.files[name+size+".body"])this.files={...(await current()).people,...first};
    const body=this.files[name+size+".body"],own=name==="max"&&!tiny,lane=own||this.casts.size>6?2:tiny?0:1,cloth=own?undefined:this.clothes(name,this.small?".s":size,tiny,lane);cloth?.catch(()=>{});const fig=readFigure(await(tiny?once(body,k=>fetched(k)):fetched(body,lane))),wear=cloth?await (await cloth)(fig.layers):await this.suit(name,fig.layers);if(this.gone)return;
    // Nobody steps into the picture before their shader is made, or the picture waits for it.
    const c=new Cast(fig,this.light,wear,copies,this.fine);if(!tiny)await this.ready?.(c.group);if(this.gone){c.dispose();return}this.seat(name,c);if(own&&this.ready)void c.soak(this.ready);
  }
  private seat(name:string,c:Cast){this.drop(name);this.casts.set(name,c);this.figures.set(name,c.fig);this.group.add(c.group);this.casters.push(...c.meshes as unknown as Caster[])}
  private drop(name:string){const c=this.casts.get(name);if(!c)return;const gone=new Set<unknown>(c.meshes);this.casters=this.casters.filter(o=>!gone.has(o));c.dispose();this.casts.delete(name)}
  // Everything that was left out of the first picture.
  async rest(){this.files={...(await current()).people,...first};await Promise.all([this.bring("max",1,this.small?".m":""),this.learn("fem",1),this.learn("acts",2)])}
  soul(id:string,cast:string,seed:number){let s=this.souls.get(id);if(!s||s.cast!==cast){const old=s;s=new Soul(cast,seed);if(old){s.phase=old.phase;s.feet.fresh=true}this.souls.set(id,s)}return s}
  // One body, one step on from where it was.
  carry(b:Soul,g:Going,dt:number,time:number,floor:(x:number,z:number,y:number)=>number,near=true){
    const fig=this.figures.get(b.cast)!,{pose:p,was}=b,joints=fig.bones,hip=fig.hip,size=b.size,s=sin(g.yaw),c=cos(g.yaw),h=max(dt,.004),t=time+b.seed*3,wet=g.state==="swim",fwd=g.vx*s+g.vz*c,side=g.vx*c-g.vz*s;let go=hypot(g.vx,g.vz);
    b.t+=dt;if(hypot(g.x-was.x,g.y-was.y,g.z-was.z)>2.5||b.fresh===0){b.feet.fresh=true;b.v=go;was.v=fwd;was.yaw=g.yaw}b.fresh=1;
    // Whoever goes into the sea falling is limp until the water has slowed him, and only then swims.
    b.soak=g.state==="swim"?b.soak+dt:0;const sunk=g.state==="swim"&&!!b.doll&&b.soak<(hypot(g.vx,g.vz)>2.4&&b.soak>.5?.8:1.4),low=g.state==="down"||g.state==="tumble",rest=low&&!sunk&&!g.sea&&g.ground&&(g.stun??9)<wake&&hypot(g.vx,g.vz)<1.8,down=low&&!rest||sunk;
    if(down&&late.Doll){
      if(!b.doll){const v=hypot(g.vx,g.vy,g.vz);b.hurt=max(clamp((v-2)/13),clamp(((g.stun??0)-1.8)/2));b.ache=b.veer=0;b.doll=new late.Doll(b.out,was.x,was.y,was.z,was.yaw,size,g.vx,g.vy,g.vz,clamp(go*.17,0,2)+.6,b.seed)}
      b.doll.step(dt,(x,z,y)=>floor(x,z,y),g,sunk||g.sea,(x,z,r,y)=>this.world?.hit(x,z,r,y,.05,0));b.doll.dress(p,joints,g.x,g.y,g.z,g.yaw,size);this.face(b,g,dt,t,near,!sunk);for(let i=52;i<64;i++)p.link(i,joints);
      b.out.copy(p);b.out.w.set(p.w);b.out.p.set(p.p);b.rise=sunk?0:1;b.key="down";Object.assign(was,{x:g.x,y:g.y,z:g.z,yaw:g.yaw});this.stand(b,g.yaw);return;
    }
    if(b.doll){
      // They get up the way they lie, head first, and turn round once they are on their feet. The side they came down on is the sore one.
      const {at}=b.doll,o=b.out,q=o.q;b.spot=(b.seed*7%3|0)*2+(at[10]>at[19]?1:0);b.veer=wet?0:wrap(b.doll.yaw-g.yaw);b.ache=wet?0:.3+.7*b.hurt;
      const a=sin(-b.veer/2),d=cos(-b.veer/2),x=q[0],y=q[1],z=q[2],w=q[3],e=sin(b.veer),f=cos(b.veer),ox=o.x,oz=o.z;q[0]=d*x+a*z;q[1]=d*y+a*w;q[2]=d*z-a*x;q[3]=d*w-a*y;o.x=ox*f-oz*e;o.z=ox*e+oz*f;
      b.doll=undefined;b.off.fill(0);b.feet.fresh=true;b.key="down";was.yaw=g.yaw+b.veer}
    if(b.veer){const k=b.rise>.5&&go<2?0:1-exp(-dt*(go>.6?9:4.5));b.veer=abs(b.veer)<.01?0:b.veer*(1-k);g={...g,yaw:g.yaw+b.veer}}
    if(rest){g={...g,vx:0,vz:0};go=0}
    // Getting off something is a step down, not a fall: the legs unfold exactly as fast as the seat is left.
    const seat=b.key.startsWith("ride"),off=(seat||b.glide>0)&&hypot(g.vx,g.vy,g.vz)<5,air=!g.ground&&g.state==="foot"&&!off,chute=g.state==="chute",walks=!air&&!wet&&!chute;
    b.v+=(go-b.v)*(1-exp(-dt*(go>b.v?16:13)));
    // Which way the legs go: turned toward the way of travel, or backward when that is nearer.
    let way=go>.4?Math.atan2(side,fwd):0,sign=1;if(abs(way)>1.9){way-=PI*Math.sign(way);sign=-1}b.side+=(clamp(way,-1.1,1.1)-b.side)*(1-exp(-dt*9));
    const share=smooth(clamp((b.v-.12)/.95)),idle=this.moves.get(b.sex==="f"&&this.moves.has("fidle")?"fidle":"idle")!,walk=gait(this.moves,b.sex,max(b.v,1),hip*size);
    p.start();let key=walks?"go":air&&g.sea?"dive":g.state;
    if(walk)b.phase+=sign*b.v*dt/max(.3,walk[3]);b.phase-=Math.floor(b.phase);
    if(wet)this.swim(p,b,go,t);else if(chute)this.hang(p,g,t);else if(air&&g.sea)this.dive(p,g);else if(air)this.leap(p,b,g,t);
    else{p.add(idle,t/idle.time*(.92+.16*(b.seed%1)),1-share);if(walk&&share>0){p.add(walk[0],b.phase,share*(1-walk[2]));p.add(walk[1],b.phase,share*walk[2])}p.even()}
    // Whatever the hands are up to goes over the top of the walk.
    const act=wet||chute||air&&g.clip!=="carry"?undefined:g.clip;if(act!==b.act){b.act=act??"";b.last=b.t;key+=b.act}if(act)key=(go>.4?"go":"")+act;
    if(act==="bowl"){const k=1-smooth(clamp((g.pads??2)-1));p.y-=.2*k;p.bend(PELVIS,.22*k);p.bend(SPINE,.2*k);p.bend(CHEST,.12*k);p.bend(NECK,-.4*k);p.bend(THIGH[1],.4*k);p.bend(THIGH[0],-.35*k)}else if(act==="bow"){p.y-=.05;p.bend(PELVIS,.5+.03*sin(t*7));p.bend(SPINE,.3);p.bend(CHEST,.16+.05*sin(t*7));p.bend(NECK,-.3);for(const i of [0,1]){p.bend(THIGH[i],-.85);p.bend(CALF[i],.7);p.bend(FOOT[i],-.35)}}else if(act)this.gesture(p,b,act,go,t);
    if(g.guard&&!g.swing){this.guard(p,b,t,go);key="guard"}
    if(g.swing>0){this.punch(p,b,g);key="hit"+g.combo}
    // Weight. Pushing off tips a body forward and stopping rocks it back, and it leans into a bend.
    const gain=clamp((fwd-was.v)/h,-30,30),spin=clamp(wrap(g.yaw-was.yaw)/h,-7,7);was.v=fwd;was.yaw=g.yaw;
    const calm=g.calm?0:1,lean=b.lean.step(walks?clamp(gain*.011,-.2,.26)*calm:0,130,17,dt),roll=b.roll.step(walks?clamp(-spin*b.v*.016,-.26,.26)*calm:0,90,15,dt),twist=b.twist.step(clamp(spin*.07,-.32,.32)*calm,70,13,dt);
    if(b.hop>0&&g.ground){b.bob.v-=min(4.2,b.hop*.34);b.hop=0}if(air)b.hop=max(b.hop,-g.vy);const bob=clamp(b.bob.step(0,150,18,dt),-.32,.06);
    if(walks){
      if(abs(b.side)>.02){p.bend(PELVIS,0,b.side*share);p.bend(SPINE,0,-b.side*share*.4);p.bend(WAIST,0,-b.side*share*.35);p.bend(CHEST,0,-b.side*share*.25)}
      turnAll(p,lean*.55,0,roll);p.bend(SPINE,lean*.25+max(0,-bob)*.9,twist*.35,-roll*.25);p.bend(CHEST,lean*.2+max(0,-bob)*.8,twist*.45,-roll*.3);p.bend(NECK,-lean*.4-max(0,-bob)*1.1,0,-roll*.3);
      if(go<.3)p.bend(CHEST,.012*sin(t*1.45),0,0);
    }
    this.look(b,g,dt,t,near);if((g.jolt??9)<.6&&!g.swing)this.flinch(p,g.jolt!,g.from!);
    // Getting up goes by way of hands and knees.
    const left=b.rise;if(left>0){b.rise=max(0,left-dt/rising*(go>3?1.8:1));this.kneel(p,1-left,b.spot&1)}
    // A change of what a body is doing starts from where it was and lets the difference die away.
    if(b.key.startsWith("ride"))this.slide(b,g.x,g.y,g.z,.42);b.glide=max(0,b.glide-dt/b.gease);
    if(b.key!==key){if(b.key&&near){const from=b.key==="down";settle(b,p,from?wet?.7:.6:off?seat?.42:max(.16,b.glide*b.gease):air||key.startsWith("hit")?.13:g.ground&&b.key==="foot"?.16:.3)}b.key=key}
    if(b.fade>0){b.fade=max(0,b.fade-dt/b.ease);blend(b,p,smooth(b.fade))}
    // The far leg goes over the back of the saddle.
    if(off&&g.off&&!seat){const i=g.off>0?1:0,k=sin(PI*b.glide);p.bend(THIGH[i],.75*k);p.bend(CALF[i],.7*k);p.bend(PELVIS,.25*k)}
    // What hurts is favoured for a while: a stoop, and a dip onto the bad leg at every step.
    if(b.ache>0&&walks){b.ache=max(0,b.ache-(left>.2?0:dt/5.5*(go>3.4?2.5:1)));const k=smooth(clamp(b.ache*2.4))*(1-smooth(clamp((b.v-3)/3))*.7)*(1-smooth(clamp(left*3))),i=b.spot&1,m=i?1:-1,on=(i?p.right:p.left)*share*k;p.bend(SPINE,.13*k+.05*on,0,m*.13*on);p.bend(CHEST,.12*k);p.bend(NECK,-.1*k);p.bend(CALF[i],-.22*k*share*(1-on));p.y-=.034*on}
    this.face(b,g,dt,t,near,false);
    p.solve(joints,hip);
    // Whatever is lowest rests on the ground while they do.
    if(left>0&&walks){let low=9;for(const j of low4)low=min(low,p.p[j*3+1]);low=min(low,p.p[1]-.05,p.p[HEAD*3+1]-.03);p.y-=(low-.075)*smooth(clamp(left*4))*smooth(clamp((1-left)*6))/hip;p.solve(joints,hip);
      // Until the knees are under him his hips stay down, and his feet drag along the ground.
      const top=mix(.17,.53*hip,smooth(clamp((1-left)/.34)));if(1-left<.4&&p.p[1]>top){p.y-=(p.p[1]-top)/hip;p.solve(joints,hip);for(const i of [0,1]){const f=FOOT[i]*3;if(p.p[f+1]<.08){p.reach(THIGH[i],CALF[i],FOOT[i],p.p[f],.08,p.p[f+2],[(i?-1:1)*.35,-.35,1]);p.trail(FOOT[i],joints)}}}
      if(near)this.prop(p,joints,1-left,b.spot&1)}
    b.firm+=((walks&&b.rise<.3?1:0)-b.firm)*(1-exp(-dt*(walks?18:30)));
    if(near&&b.firm>.02){b.feet.plant(p,joints,{x:g.x,y:g.y,z:g.z,yaw:g.yaw,size,go,dt,floor:(x,z)=>floor(x,z,g.y),firm:b.firm});b.feet.apply(p,joints,g.yaw,size,b.firm,0,bob,0)}else b.feet.fresh=true;
    if(chute)for(const i of [0,1]){p.reach(ARM[i],FORE[i],HAND[i],(i?-.225:.225)/size,1.7/size,.0,[i?-1:1,-.4,-.2]);p.trail(HAND[i],joints)}
    b.fist+=(+(!!g.guard||g.swing>0)-b.fist)*(1-exp(-dt*(g.swing>0?26:11)));if(b.fist>.02&&near)this.fists(b,p,joints,g,t);
    if(near&&(act==="bowl"||act==="carry"||act==="pads"||act==="bow"||act==="brolly"||act==="sweep"))this.work(p,joints,act,g.pads??0);
    if(near&&wet)this.scull(p,joints,(.01-g.y)/size,1-smooth(clamp(go/1.7)),t);
    if(near)this.hold(b,p,g,dt);
    b.nurse+=((b.ache>.02&&b.rise<.24&&walks&&!act&&!g.guard&&!g.swing&&!g.hold&&go<4.4?1:0)-b.nurse)*(1-exp(-dt*7));if(near&&b.nurse>.02)this.nurse(b,p,joints);
    b.out.copy(p);b.out.w.set(p.w);b.out.p.set(p.p);Object.assign(was,{x:g.x,y:g.y,z:g.z});
    this.stand(b,g.yaw,wet?0:chute?clamp(go*.02,0,.25):0);
  }
  private stand(b:Soul,yaw:number,pitch=0){const a=sin(pitch/2),d=cos(pitch/2),e=sin(yaw/2),f=cos(yaw/2);b.turn[0]=a*f;b.turn[1]=d*e;b.turn[2]=-a*e;b.turn[3]=d*f}
  // Eyes get there first, then the head, and the shoulders only as far as they must.
  private look(b:Soul,g:Going,dt:number,t:number,near:boolean){
    let yaw=0,up=0,on=false;
    if(g.look){const dx=g.look.x-g.x,dy=g.look.y-g.y-1.6*b.size,dz=g.look.z-g.z,off=wrap(Math.atan2(dx,dz)-g.yaw);if(abs(off)<2){yaw=clamp(off,-1.25,1.25);up=clamp(-Math.atan2(dy,hypot(dx,dz)),-.7,.6);on=true}}
    else if(near){if(t>b.until){b.until=t+1.2+(sin(t*91.7+b.seed)+1)*1.9;b.dart=sin(t*37.1+b.seed*5)*.42;b.dartUp=sin(t*53.3)*.1}yaw=b.v>1?b.dart*.35:b.dart;up=b.dartUp}
    const k=1-exp(-dt*(on?6:3.2));b.yaw+=(yaw-b.yaw)*k;b.nod+=(up-b.nod)*k;const e=1-exp(-dt*22);b.eye+=(clamp(yaw-b.yaw,-.5,.5)-b.eye)*e;b.up+=(clamp(up-b.nod,-.3,.3)-b.up)*e;
    const p=b.pose;p.bend(CHEST,0,b.yaw*.16);p.bend(NECK,b.nod*.35,b.yaw*.34);p.bend(HEAD,b.nod*.6,b.yaw*.5);
  }
  // Lids, eyes, jaw and brows.
  private face(b:Soul,g:Going,dt:number,t:number,near:boolean,out:boolean){
    if(!near)return;const p=b.pose;b.next-=dt;if(b.next<0){b.next=2.1+(sin(t*71.3+b.seed*9)+1)*1.7;b.blink=0}b.blink=min(1,b.blink+dt/.19);
    const shut=out?.9:max(b.rise>.15?.45:0,1-abs(b.blink*2-1)*1.15),wander=.012*sin(t*3.1+b.seed)+.008*sin(t*7.7),x=b.eye+wander,y=b.up;
    b.talk+=((g.says?1:0)-b.talk)*min(1,dt*9);const say=b.talk*(.5+.5*sin(t*11.3))*(.55+.45*sin(t*6.1+1))*(.6+.4*sin(t*2.3)),joy=g.clip==="laugh"||g.clip==="cheer"||g.clip==="wave"||g.clip==="dance"?1:g.state==="fight"||g.swing>0||b.ache>.2?-.9:.12;b.mood+=(joy-b.mood)*min(1,dt*5);
    for(const s of [0,1]){p.set(EYE[s],y,x,0);p.set(LIDT[s],-y*.45+shut*.62-.03*max(0,b.mood),-x*.8,0);p.set(LIDB[s],-y*.7-shut*.16-.1*max(0,b.mood),-x*.9,0);p.set(CORNER[s],0,0,0);p.set(BROW[s],-.05*b.mood-.05*b.talk*sin(t*1.9),0,0)}
    p.set(JAW,(b.cast==="max"?.03+.09*say:.11*say)+.1*max(0,b.mood-.5)+(out?.08:0));p.set(LIP,-.03*say);
  }
  // Two legs that cross in the air, arms that keep the balance, and everything reaching for the ground at the end.
  private leap(p:Pose,b:Soul,g:Going,t:number){
    const run=this.moves.get("run")!,far=clamp(b.v/6),fall=clamp(-g.vy/11),late=clamp((-g.vy-(g.deep?4:13))/(g.deep?8:11)),s=b.phase<.5?1:-1;p.add(run,s>0?.3:.8,1);p.even();p.x=0;p.y=1;p.z=0;p.left=p.right=0;
    const up=clamp(g.vy/6);for(const i of [0,1]){const lead=(i?-1:1)*s,f=lead>0?mix(-1.05,-.5,fall):mix(.35,-.1,fall)*far-.12;p.set(THIGH[i],mix(f,-.35-.15*lead,late),0,(i?-1:1)*(.04+.2*late));p.set(CALF[i],mix(lead>0?1.15:.95,.35,fall)*(1-up*.25)+late*.35);p.set(FOOT[i],.5*(1-fall)+.1);
      p.set(CLAV[i],0,0,(i?-1:1)*(.08+.1*fall));p.set(ARM[i],mix(-.2*lead,-.35,fall)-late*.3+.12*late*sin(t*13+i*2),0,(i?-1:1)*mix(-.42,-.1,fall)+(i?-1:1)*late*.6);p.set(FORE[i],-.35-.3*(1-fall),(i?1:-1)*.5,0);p.grip(i,.3)}
    p.set(SPINE,.1+.05*up);p.set(CHEST,.08+late*.1);
    // From a stand both legs push off straight, come up at the top and reach down again, and the arms throw him up.
    const still=(1-far)*(1-late);if(still>0){const v=clamp(g.vy/7.5,-1,1),tuck=1-v*v,rise=max(0,v),sink=max(0,-v),to=(j:number,x:number,y:number,z:number)=>p.ease(j,x,y,z,still);
      for(const i of [0,1]){const m=i?-1:1,odd=i?1:.82;to(THIGH[i],.12*rise-.62*tuck*odd-.3*sink,0,m*.05);to(CALF[i],.1*rise+1.05*tuck*odd+.34*sink,0,0);to(FOOT[i],.75*rise+.35*tuck-.05*sink,0,0);
        to(ARM[i],-.95*rise-.4*tuck+.1*sink,0,m*(-.38+.3*sink+.08*tuck));to(FORE[i],-.9*rise-1.05*tuck-.55*sink,-m*.3,0)}
      to(SPINE,-.08*rise+.2*tuck+.12*sink,0,0);to(CHEST,-.05*rise+.12*tuck,0,0)}
    // A long way down nobody holds still: he tips forward, runs on nothing and reaches for whatever there is.
    if(late){p.bend(PELVIS,late*(.5+.12*sin(t*1.9)),late*.2*sin(t*1.3),late*.16*sin(t*2.3));p.bend(NECK,-late*.35);for(const i of [0,1]){const u=t*6.6+i*PI*.9;p.bend(THIGH[i],late*.5*sin(u));p.bend(CALF[i],late*.45*(1+sin(u-1.2)));p.bend(ARM[i],late*.55*sin(t*7.4+i*2.1),0,late*.4*cos(t*7.4+i*2.1));p.bend(FORE[i],-late*.35*(1+sin(t*7.4+i*2.1+1)))}}
  }
  // Off a pier he goes in hands first.
  private dive(p:Pose,g:Going){
    const k=smooth(clamp((3-g.vy)/12)),far=smooth(clamp((4.5-g.vy)/4));p.start();p.even();p.left=p.right=0;p.x=0;p.y=1;p.z=0;p.set(PELVIS,2.45*k);p.set(SPINE,.16*far*(1-k));p.set(CHEST,.1);p.set(NECK,-.25+.3*k);p.set(HEAD,-.2+.2*k);
    for(const i of [0,1]){const m=i?-1:1;p.set(THIGH[i],-.5*far*(1-k),0,m*.03);p.set(CALF[i],.35*far*(1-k));p.set(FOOT[i],1);p.set(CLAV[i],0,0,m*.3*far);p.set(ARM[i],0);turnBone(p,ARM[i],-3*far,0,-m*.12*far);p.set(FORE[i],-.25*(1-k));p.grip(i,.02)}
  }
  // Front crawl when there is somewhere to go, treading water when there is not.
  private swim(p:Pose,b:Soul,go:number,t:number){
    const k=smooth(clamp(go/1.7)),u=t*(3.6+go*.55);b.mood=0;p.start();p.even();p.left=p.right=0;p.x=0;p.y=mix(.67,1.04,k)+.016*sin(t*2.1);p.z=mix(0,-.1,k);p.set(PELVIS,mix(.12,1.36,k),mix(0,.18*sin(u),k),mix(0,.16*sin(u),k));p.set(SPINE,mix(.05,.1,k));p.set(CHEST,mix(.05,.12,k),k*.22*sin(u));p.set(NECK,mix(-.1,-.5,k));p.set(HEAD,mix(-.1,-.55,k),k*.35*max(0,sin(u-.4)));
    for(const i of [0,1]){const m=i?-1:1,a=u+(i?PI:0),kick=sin(a*2.1);
      p.set(THIGH[i],mix(-.75+.3*sin(t*4.2+i*PI),-.08+.26*kick,k),0,m*mix(.35,.03,k));p.set(CALF[i],mix(1.05+.4*sin(t*4.2+i*PI+1),.22-.2*sin(a*2.1+.6),k));p.set(FOOT[i],mix(.5,.95,k));
      const turn=((a%(2*PI))+2*PI)%(2*PI),over=turn<PI?mix(-3.0,-.1,turn/PI):mix(-.1,3.28,(turn-PI)/PI);
      p.set(ARM[i],0);p.bend(ARM[i],0,0,-m*.75*k);turnBone(p,ARM[i],mix(-.55,over,k),m*mix(.5*sin(t*3.1),0,k),m*mix(.25,turn>PI?.35:.05,k));p.set(FORE[i],mix(-.5,turn<PI?-.5*sin(turn):-1.1*sin(turn-PI),k),m*mix(-.5,0,k),0);p.grip(i,.12)}
  }
  private hang(p:Pose,g:Going,t:number){
    p.start();p.even();p.left=p.right=0;p.x=0;p.y=1;p.z=0;p.set(PELVIS,.06*sin(t*1.3),0,.05*sin(t*1.1));p.set(CHEST,-.08);p.set(NECK,.12);
    for(const i of [0,1]){const m=i?-1:1;p.set(THIGH[i],-.62-.1*sin(t*1.6+i*2)-(i?.16:0),0,m*.07);p.set(CALF[i],.95+.14*sin(t*1.7+i)-(i?.2:0));p.set(FOOT[i],.5);p.set(CLAV[i],0,0,m*.3);p.set(ARM[i],-.2,0,m*2.02);p.set(FORE[i],-.25,0,m*.35);p.grip(i,.95)}
    void g;
  }
  // A blow that does not floor anybody still goes through them: the head first, then the back, and the hands come up.
  private flinch(p:Pose,time:number,from:number){
    const k=time<.07?time/.07:(1-smooth((time-.07)/.53)),z=cos(from)*k,x=sin(from)*k;p.y-=.05*k;p.bend(SPINE,.22*z,.1*k,-.2*x);p.bend(CHEST,.3*z,.24*k,-.22*x);p.bend(NECK,.25*z,-.2*k,-.2*x);p.bend(HEAD,.35*z,-.35*k,-.25*x);
    for(const i of [0,1]){const m=i?-1:1;p.bend(THIGH[i],-.3*k);p.bend(CALF[i],.45*k);p.bend(ARM[i],-.75*k,0,m*.25*k);p.bend(FORE[i],-1.25*k,m*.4*k)}
  }
  // Side on, knees soft, fists by the chin, never quite still.
  private guard(p:Pose,b:Soul,t:number,go=0){
    const k=go>.5?0:1,u=sin(t*5.2),w=sin(t*2.6);
    if(k){p.x=.02*w;p.y=.955+.012*u;p.z=0;p.left=p.right=1;p.set(PELVIS,.06,-.42);for(const i of [0,1]){p.set(THIGH[i],i?.1:-.4,i?-.25:.1,(i?-1:1)*.07);p.set(CALF[i],i?.52:.5);p.set(FOOT[i],i?-.18:.02)}}
    p.set(SPINE,.1,.08*k);p.set(WAIST,.04,.08*k);p.set(CHEST,.1+.012*u,.1*k);p.set(NECK,.05,.1*k);p.set(HEAD,.02,.06*k);
    for(const i of [0,1]){const m=i?-1:1;p.set(CLAV[i],0,-m*.08,m*.05);p.set(ARM[i],0,0,-m*.7);p.set(FORE[i],0);p.set(HAND[i],0);p.grip(i,1)}
    void b;
  }
  // It starts at the back foot, goes round with the hips and only then down the arm, and the other hand stays up.
  private punch(p:Pose,b:Soul,g:Going){
    const u=clamp(1-g.swing/.32),i=g.combo?0:1,m=i?-1:1,out=u<.42?smooth(u/.42):1-smooth((u-.42)/.58)*.9,wind=clamp(1-u*5);this.guard(p,b,b.t,g.air?1:hypot(g.vx,g.vz)>5?1:0);
    if(hypot(g.vx,g.vz)<=5&&g.ground){p.z=.13*out-.03*wind;p.y-=.03*out;p.bend(THIGH[1],.22*out,0,0);p.bend(FOOT[1],.3*out)}
    p.bend(PELVIS,.05*out,-m*(-.34*out+.12*wind));p.bend(SPINE,.05*out,m*.16*out);p.bend(WAIST,0,m*.2*out);p.bend(CHEST,.1*out,m*(.3*out-.2*wind));p.bend(NECK,0,-m*.4*out);p.bend(HEAD,0,-m*.3*out);
    p.set(CLAV[i],0,-m*.3*out,m*.08*out);
  }
  // Off the ground: hands and knees with the head hanging, the good foot under him, a hand on that knee, and only then up.
  private kneel(p:Pose,u:number,bad:number){
    const q=spare,sway=.05*sin(u*19);q.copy(p);q.x=.02;q.y=.5;q.z=-.12;q.set(PELVIS,1.32,0,sway*.5);q.set(SPINE,.08);q.set(WAIST,.04);q.set(CHEST,.02);q.set(NECK,.16+sway);q.set(HEAD,.22+sway*1.4,sway);
    for(const i of [0,1]){const m=i?-1:1;q.set(THIGH[i],-1.36,0,m*.1);q.set(CALF[i],1.62);q.set(FOOT[i],.75);q.set(CLAV[i],0);q.set(HAND[i],0);q.grip(i,.12);this.aimArm(q,i,-1.28)}
    if(u>.4){
      const o=knee,g=1-bad,m=g?-1:1;o.copy(q);o.y=.5;o.z=-.04;o.set(PELVIS,.5,0,m*.05);o.set(SPINE,.2);o.set(CHEST,.16);o.set(NECK,-.08);o.set(HEAD,.02);o.set(THIGH[g],-1.95,0,m*.1);o.set(CALF[g],1.5);o.set(FOOT[g],-.04);o.set(THIGH[bad],-.42,0,-m*.06);o.set(CALF[bad],1.5);o.set(FOOT[bad],.62);
      this.aimArm(o,g,-1.25,.62);this.aimArm(o,bad,-.35,.5);const k=smooth(clamp((u-.4)/.2)),fold=sin(PI*k);q.toward(o,k);
      // The foot that comes forward is lifted past the other knee, or the whole body would ride up over it.
      q.bend(THIGH[g],-.5*fold);q.bend(CALF[g],.95*fold);q.bend(FOOT[g],-.5*fold);
    }
    p.toward(q,1-smooth(clamp((u-.68)/.32)));
  }
  // Palms flat on the ground, and then one of them on the knee he pushes himself up from.
  private prop(p:Pose,joints:Float32Array,u:number,bad:number){
    const floor=1-smooth(clamp((u-.4)/.12)),up=smooth(clamp((u-.46)/.12))*(1-smooth(clamp((u-.8)/.16)));
    for(const i of [0,1]){
      const m=i?-1:1,o=HAND[i]*3,S=ARM[i]*3,K=CALF[i]*3,on=i===bad?0:up;if(floor<.02&&on<.02)continue;const k=max(floor,on),x=on>floor?p.p[K]+m*.02:p.p[S]+m*.05,y=on>floor?p.p[K+1]+.085:.06,z=on>floor?p.p[K+2]+.03:p.p[S+2]+.07;
      p.reach(ARM[i],FORE[i],HAND[i],mix(p.p[o],x,k),mix(p.p[o+1],y,k),mix(p.p[o+2],z,k),[m*.6,on>floor?-.4:.1,-1]);if(k>.5)this.lay(p,joints,i,on>floor?[-m*.3,-.6,.75]:[m*.12,-.12,1],on>floor?[0,-.75,-.6]:[0,-1,-.1]);else p.trail(HAND[i],joints);
    }
  }
  // An arm that hangs from the shoulder, swung forward and then bent at the elbow.
  private aimArm(p:Pose,i:number,x:number,bend=.12){const m=i?-1:1;p.set(ARM[i],x,0,0);p.bend(ARM[i],0,0,-m*1.3);p.set(FORE[i],0,-m*bend,0)}
  // Hands just under the surface, out and in again, and the palms push whichever way they go.
  private scull(p:Pose,joints:Float32Array,top:number,k:number,t:number){
    if(k<.03)return;const u=t*3.4;top=min(top,p.p[ARM[0]*3+1]+.1);for(const i of [0,1]){const m=i?-1:1,o=HAND[i]*3,s=sin(u+(i?.5:0)),v=cos(u+(i?.5:0));p.reach(ARM[i],FORE[i],HAND[i],mix(p.p[o],p.p[ARM[i]*3]+m*(.2+.19*s),k),mix(p.p[o+1],top-.09+.045*v,k),mix(p.p[o+2],p.p[ARM[i]*3+2]+.36-.08*s,k),[m*.8,-1,-.5]);
      if(k>.6)this.lay(p,joints,i,[m*(.35+.3*s),.02,.9],[-m*v*.55,-.9,0]);else p.trail(HAND[i],joints)}
  }
  // One hand on what hurts: the hip he landed on, the small of the back, or the ribs on the other side.
  private nurse(b:Soul,p:Pose,joints:Float32Array){
    const i=b.spot&1,m=i?-1:1,kind=b.spot>>1,k=smooth(clamp(b.nurse)),h=kind===2?1-i:i,n=h?-1:1,o=HAND[h]*3,T=THIGH[i]*3,S=SPINE*3,C=CHEST*3,rub=.02*sin(b.t*6.4),
      [x,y,z]=kind===0?[p.p[T]+m*.115,p.p[T+1]+.075+rub,p.p[T+2]+.03]:kind===1?[p.p[S]+m*.085,p.p[S+1]+.05+rub,p.p[S+2]-.165]:[p.p[C]+m*.1,p.p[C+1]-.15+rub,p.p[C+2]+.2],q=HAND[h]*4;
    p.reach(ARM[h],FORE[h],HAND[h],mix(p.p[o],x,k),mix(p.p[o+1],y,k),mix(p.p[o+2],z,k),kind===2?[n,-.7,.15]:[n*.75,-.1,-1]);
    for(let j=0;j<4;j++)B4[j]=p.w[q+j];this.lay(p,joints,h,kind===0?[-m*.1,-.85,.5]:kind===1?[-m*.75,-.6,.1]:[-n*.85,-.25,.3],kind===0?[-m,-.05,0]:kind===1?[0,.1,1]:[-n*.25,0,-1]);
    let dot=0,l=0;for(let j=0;j<4;j++)dot+=B4[j]*p.w[q+j];for(let j=0;j<4;j++){p.w[q+j]=B4[j]*(1-k)*(dot<0?-1:1)+p.w[q+j]*k;l+=p.w[q+j]**2}l=Math.sqrt(l)||1;for(let j=0;j<4;j++)p.w[q+j]/=l;for(let j=FINGER[h];j<FINGER[h]+15;j++)p.link(j,joints);
  }
  // A clip over the arms and back while walking, over everything while standing.
  private gesture(p:Pose,b:Soul,act:string,go:number,t:number){
    const m=this.moves.get((b.sex==="f"?"f":"m")+act)??this.moves.get(act);if(!m)return;
    spare.start();spare.add(m,(b.t-b.last+(b.seed%1)*2)/m.time,1);spare.even();void t;
    if(go>.4)p.toward(spare,1,upper);else p.toward(spare,1);
  }
  // Hips on the seat, hands on the wheel or the bars, feet on the pedals, and a back that feels the road.
  ride(b:Soul,o:Seat,dt:number,time:number,near:boolean){
    const fig=this.figures.get(b.cast)!,{pose:p,size}=b,{mount:n,mate}=o,joints=fig.bones,hip=fig.hip,t=time+b.seed*3,back=mate&&!n.seat[0],alive=o.calm?0:1,x=mate?n.stand?.42:-n.seat[0]:n.seat[0],y=n.seat[1]+(back?.05:o.rear?.04:0),z=n.seat[2]-(back&&!n.stand?.42:0)-(o.rear??0);b.t+=dt;
    // A crash throws everybody aboard at the windscreen and lets them drop back.
    const lost=b.pace-o.speed,gain=clamp(-lost/max(dt,.004),-30,30);b.pace=o.speed;if(lost>2.5&&lost/max(dt,.004)>60)b.thrown=max(b.thrown,min(1,lost/13));b.thrown=max(0,b.thrown-dt/.4);
    const push=b.lean.step(alive*(clamp(-gain*.0062,-.16,.2)+b.thrown*.62),110,12,dt),fast=clamp(o.speed/o.top),tilt=b.roll.step(alive*clamp(o.steer*fast*1.6,-.3,.3),80,12,dt),lean=n.lean+(o.bike?fast*.34:0),free=o.bike&&!mate&&!o.ground&&o.air>.5&&o.speed>8&&!o.calm;
    p.start();const sit=this.moves.get(n.stand?b.sex==="f"&&this.moves.has("fidle")?"fidle":"idle":b.sex==="f"&&this.moves.has("fsit")?"fsit":"sit")??this.moves.get("idle")!;p.add(sit,t/sit.time,1);p.even();p.x=p.y=p.z=0;
    if(sit.name.endsWith("idle")&&!n.stand)for(const i of [0,1]){p.set(THIGH[i],-1.5);p.set(CALF[i],1.3)}
    if(n.stand){p.y=0;p.bend(SPINE,.06+push);p.bend(CHEST,.05+fast*.08,0,tilt*.3)}
    else{p.bend(PELVIS,lean*.55+push*.3,0,o.bike?-tilt*.25:0);p.bend(SPINE,lean*.25+push*.3,-tilt*.15,-tilt*.3);p.bend(CHEST,lean*.3+push*.5+.008*sin(t*1.6),-tilt*.15,-tilt*.35);p.bend(NECK,-lean*.45-push*.3,tilt*.4,tilt*.3);p.bend(HEAD,-lean*.35-push*.15,tilt*.5,tilt*.2)}
    const pull=n.pull??0,wx=(o.bike?0:x),wy=n.hands[1]+sin(n.rake)*pull,wz=n.hands[2]-cos(n.rake)*pull;
    // Whoever drives sits up as far as the wheel asks, and no higher than the roof lets them.
    if(!mate&&!o.bike)for(let i=0;i<3;i++){p.solve(joints,hip);const far=max(...ARM.map((a,k)=>hypot(p.p[a*3]-(wx+(k?-1:1)*n.hands[0]-x)/size,p.p[a*3+1]-(wy-y)/size,p.p[a*3+2]-(wz-.08-z)/size)))-.475,over=n.roof?p.p[HEAD*3+1]*size+y+.262-n.roof:0;if(far>.004){const f=min(.3,far*1.6);p.bend(n.stand?SPINE:PELVIS,f*.45);p.bend(CHEST,f*.55);p.bend(NECK,-f*.6);p.bend(HEAD,-f*.4)}if(over>.002)p.y-=over/hip}
    if(o.low){p.y-=.42*o.low/hip;p.bend(CHEST,.5*o.low);p.bend(NECK,-.2*o.low)}if(free)p.y+=.12;
    const g={x:0,y:0,z:0,yaw:o.yaw,vx:0,vy:0,vz:0,ground:true,air:0,state:"ride",says:o.says,swing:0,combo:0,calm:o.calm} as Going;b.v=mate?0:2;this.look(b,g,dt,t,near);
    if(mate&&o.says){spare.start();const m=this.moves.get(b.sex==="f"?"ftalk":"talk");if(m){spare.add(m,(b.t+b.seed)/m.time,1);spare.even();p.toward(spare,.8,upper)}}
    const key="ride"+mate;let from=false;if(b.key!==key){if(b.key&&near){from=!b.key.startsWith("ride");settle(b,p,from?.4:.32);if(!from)b.ox=b.oy=b.oz=0}b.key=key;b.act=""}if(b.fade>0){b.fade=max(0,b.fade-dt/b.ease);blend(b,p,smooth(b.fade))}
    if(!mate&&!free)for(const i of [0,1])p.grip(i,.86);this.face(b,g,dt,t,near,false);p.solve(joints,hip);
    // At a stand one foot comes off its rest and takes the weight.
    b.foot=clamp(b.foot+(o.bike&&!mate&&o.ground&&o.feet&&o.speed<1.1?dt/.28:-dt/.2));
    for(const i of [0,1]){
      const m=i?-1:1;
      if(!mate||back){
        if(mate)spot.set(m*.15,n.seat[1]+.02,n.seat[2]+.02);else if(free&&!i)spot.set(m*.6+x,y+1.05+.06*sin(t*11),z+.05+.12*sin(t*9));
        else{spot.set(wx+m*n.hands[0],wy,wz);if(o.pivot&&o.turn){spot.sub(o.pivot).applyQuaternion(o.turn).add(o.pivot)}}
        // Which way the back of the hand and the fingers lie: over the top of a bar, round the side of a wheel.
        const dir=mate?[-m*.35,-.1,.9]:free&&!i?[m*.3,.95,0]:o.bike||n.stand?[-m*.12,-.3,.95]:[-m*.2,.3,.93],palm=mate?[-m,0,0]:o.bike||n.stand?[0,-.95,-.3]:free&&!i?[0,0,1]:[-m*.95,-.2,-.12];
        if(!mate&&!o.bike&&o.turn){grip.set(dir[0],dir[1],dir[2]).applyQuaternion(o.turn);dir[0]=grip.x;dir[1]=grip.y;dir[2]=grip.z;grip.set(palm[0],palm[1],palm[2]).applyQuaternion(o.turn);palm[0]=grip.x;palm[1]=grip.y;palm[2]=grip.z}
        if(!i&&!mate&&o.door){const far=hypot(o.door.x-x-.19,o.door.y-y-.42,o.door.z-z),k=smooth(clamp((.74-far)/.18));spot.lerp(grip.set(o.door.x,o.door.y,o.door.z),k)}
        const l=hypot(dir[0],dir[1],dir[2]);spot.x+=-dir[0]/l*.088-palm[0]*.028;spot.y+=-dir[1]/l*.088-palm[1]*.028;spot.z+=-dir[2]/l*.088-palm[2]*.028;
        p.reach(ARM[i],FORE[i],HAND[i],(spot.x-x)/size,(spot.y-y)/size,(spot.z-z)/size,[m*(o.bike?.95:.6),-.75,-.4]);
        this.lay(p,joints,i,dir,palm);
      }
      if(n.stand)continue;
      const turn=b.phase*2*PI+(i?PI:0),down=i?0:smooth(b.foot),lx=mix((o.bike?0:x)+m*n.feet[0],.36,down),ly=mix(n.feet[1]+.085+(o.pedal?cos(turn)*.15:0),.115,down)+.12*4*down*(1-down),lz=mix(n.feet[2]-.06+(o.pedal?sin(turn)*.15:0)-(back?.12:0)-(o.rear??0)-(free?.15:0),n.seat[2]+.2,down);
      p.reach(THIGH[i],CALF[i],FOOT[i],((mate&&!o.bike?-m*0+x+m*n.feet[0]:lx)-x)/size,(ly-y)/size,(lz-z)/size,[m*(o.bike?.42:.16),.4,1]);
      const pitch=o.bike?mix(.1,0,down):-.55;p.w[FOOT[i]*4]=sin(pitch/2);p.w[FOOT[i]*4+1]=0;p.w[FOOT[i]*4+2]=0;p.w[FOOT[i]*4+3]=cos(pitch/2);
      const f=FOOT[i]*3,e=TOE[i]*3;spin(p.w,FOOT[i]*4,joints[e]-joints[f],joints[e+1]-joints[f+1],joints[e+2]-joints[f+2]);for(let k=0;k<3;k++)p.p[e+k]=p.p[f+k]+V[k];p.w.copyWithin(TOE[i]*4,FOOT[i]*4,FOOT[i]*4+4);
    }
    if(o.pedal){b.phase+=max(0,o.speed)*dt*.24;b.phase%=1}
    b.out.copy(p);b.out.w.set(p.w);b.out.p.set(p.p);b.fresh=1;b.feet.fresh=true;b.doll=undefined;b.rise=0;
    o.at.decompose(spot,way,grip);b.turn[0]=way.x;b.turn[1]=way.y;b.turn[2]=way.z;b.turn[3]=way.w;spot.set(x,y,z).applyMatrix4(o.at);b.sx=spot.x;b.sy=spot.y;b.sz=spot.z;b.glide=max(0,b.glide-dt/b.gease);b.over=n.over??0;if(from)this.slide(b,b.sx,b.sy,b.sz,n.over?.5:.4);Object.assign(b.was,{x:b.sx,y:b.sy,z:b.sz,yaw:o.yaw});
  }
  // A hand on the edge of a door, for as long as the arm reaches it.
  private hold(b:Soul,p:Pose,g:Going,dt:number){
    const h=b.held,c=g.hold;let on=0;if(c){const x=c.x-g.x,z=c.z-g.z,s=sin(g.yaw),k=cos(g.yaw);h.x=(x*k-z*s)/b.size;h.y=(c.y-g.y)/b.size;h.z=(x*s+z*k)/b.size;h.i=c.i;const a=ARM[c.i]*3;on=hypot(h.x-p.p[a],h.y-p.p[a+1],h.z-p.p[a+2])<.84?1:0}
    b.grasp+=(on-b.grasp)*(1-exp(-dt*16));const k=b.grasp,o=HAND[h.i]*3;if(k>.02)p.reach(ARM[h.i],FORE[h.i],HAND[h.i],mix(p.p[o],h.x,k),mix(p.p[o+1],h.y,k),mix(p.p[o+2],h.z,k),[h.i?-.6:.6,-1,-.3]);
  }
  // Both fists where the pose before only meant them to be: by the chin, or out in front.
  private fists(b:Soul,p:Pose,joints:Float32Array,g:Going,t:number){
    const u=g.swing>0?clamp(1-g.swing/.32):1,hit=g.swing>0?u<.42?smooth(u/.42):1-smooth((u-.42)/.58):0,w=g.swing>0?g.combo?0:1:-1,H=HEAD*3,k=b.fist;
    for(const i of [0,1]){
      const m=i?-1:1,o=HAND[i]*3,out=i===w?hit:0,sway=.012*sin(t*5.2+i*2),tx=p.p[H]+m*mix(.105,.02,out),ty=p.p[H+1]+mix(i?-.13:-.1,-.06,out)+sway,tz=p.p[H+2]+mix(i?.19:.3,.68,out)+sway*.6;
      p.reach(ARM[i],FORE[i],HAND[i],mix(p.p[o],tx,k),mix(p.p[o+1],ty,k),mix(p.p[o+2],tz,k),[m*mix(.35,.6,out),-1,-.15]);
      const e=FORE[i]*3;this.lay(p,joints,i,[p.p[o]-p.p[e],p.p[o+1]-p.p[e+1],p.p[o+2]-p.p[e+2]],[-m*(1-out)*.9,-out,-.35*(1-out)]);
    }
  }
  // Hands that have a job: round a drum, inside two mitts, or on the knees while he gets his breath back.
  private work(p:Pose,joints:Float32Array,act:string,show:number){
    // One hand holds an umbrella up or a detector out in front.
    if(act==="sweep"){p.reach(ARM[1],FORE[1],HAND[1],-.25,.92,.32,[-.6,-1,-.5]);this.lay(p,joints,1,[0,-.3,1],[.3,-.9,0]);p.grip(1,.9);return}
    // The elbow stays by the ribs and the fist comes up before the chest.
    if(act==="brolly"){const S=ARM[1]*3,k=(p.p[HEAD*3+1]-p.p[1])/.62;p.reach(ARM[1],FORE[1],HAND[1],p.p[S]+.075*k,p.p[S+1]-.17*k,p.p[S+2]+.235*k,[-.5,-1,-.35]);this.lay(p,joints,1,[.55,.35,.75],[.8,-.1,-.6]);p.grip(1,.95);return}
    const H=HEAD*3,S=CHEST*3;
    // Two hands under the ball, then one: it goes back beside the leg and forward again.
    if(act==="bowl"){const two=smooth(clamp(show-1)),a=min(show,1.1),A=ARM[1]*3;for(const i of two>.5?[0,1]:[1]){const m=i?-1:1;p.reach(ARM[i],FORE[i],HAND[i],mix(p.p[A]-.06,p.p[S]+m*.12-.24,two),mix(p.p[A+1]-.54*cos(a),p.p[S+1]-.24,two),mix(p.p[A+2]+.54*sin(a),p.p[S+2]+.3,two),[m*.7*two,-two,-.4]);this.lay(p,joints,i,two>.5?[-m*.3,-.2,1]:[0,-cos(a),sin(a)],two>.5?[-m*.8,.6,0]:[0,sin(a),cos(a)])}return}
    for(const i of [0,1]){
      const m=i?-1:1,K=CALF[i]*3,up=act==="pads"?clamp(show*-m):0,[x,y,z]=act==="bow"?[p.p[K]+m*.03,p.p[K+1]+.09,p.p[K+2]+.07]:act==="carry"?[p.p[S]+m*.27,p.p[S+1]-.31+show*.1,p.p[S+2]+.47+show*.09]:[p.p[H]+m*mix(.27,.17,up),p.p[H+1]-mix(.52,.1,up),p.p[H+2]+mix(.2,.46,up)];
      p.reach(ARM[i],FORE[i],HAND[i],x,y,z,[m*.7,-1,-.4]);
      if(act==="bow")this.lay(p,joints,i,[-m*.2,-.9,.35],[0,-.35,-1]);else if(act==="carry"){this.lay(p,joints,i,[-m*.25,-.1,1],[-m,0,-.2]);p.grip(i,.12)}else this.lay(p,joints,i,[0,mix(.35,1,up),mix(.9,.05,up)],[-m*(1-up)*.4,mix(-.9,0,up),mix(.3,1,up)]);
    }
  }
  // On a sunbed: back up against the rest, legs out, one knee up now and then.
  lounge(b:Soul,x:number,y:number,z:number,yaw:number,dt:number,time:number,near:boolean){
    const fig=this.figures.get(b.cast)!,{pose:p,size}=b,t=time+b.seed*9,k=b.seed*10%1,breath=.012*sin(t*1.3);b.t+=dt;p.start();p.even();p.left=p.right=0;p.x=0;p.y=.49/size/fig.hip;p.z=-.09/size/fig.hip;
    p.set(PELVIS,-1.15);p.set(SPINE,.27+breath);p.set(WAIST,.12);p.set(CHEST,.05+breath);p.set(NECK,.2);p.set(HEAD,.1);
    const g={x,y,z,yaw,vx:0,vy:0,vz:0,ground:true,air:0,state:"bed",says:false,swing:0,combo:0,calm:false} as Going;this.look(b,g,dt,t*.3,near);
    for(const i of [0,1]){const m=i?-1:1,knee=k>.45&&i===(k>.7?1:0)?1:0;p.set(THIGH[i],-.4-.62*knee,0,m*.05);p.set(CALF[i],.06+1.25*knee);p.set(FOOT[i],.5-.45*knee);this.aimArm(p,i,-.1);p.grip(i,.25)}
    this.face(b,g,dt,t,near,k<.6);p.solve(fig.bones,fig.hip);
    // One arm behind the head, a hand on the stomach, or both down by their sides on the cushion.
    for(const i of [0,1]){const m=i?-1:1,how=(b.seed*23+i*.37)%1,H=HEAD*3,W=WAIST*3,q=p.p;
      if(how<.3&&!(i&&(b.seed*23)%1<.3)){p.reach(ARM[i],FORE[i],HAND[i],q[H]+m*.07,q[H+1]+.02,q[H+2]-.1,[m,.5,-.1]);this.lay(p,fig.bones,i,[-m*.9,.3,0],[0,.55,.8])}
      else if(how<.62){p.reach(ARM[i],FORE[i],HAND[i],q[W]+m*.07,q[W+1]+.12,q[W+2]+.13,[m,-.2,-.6]);this.lay(p,fig.bones,i,[-m*.85,.1,.35],[0,-.75,-.65])}
      else{p.reach(ARM[i],FORE[i],HAND[i],m*.27/size,.47/size,.0,[m*.8,-.3,-.6]);this.lay(p,fig.bones,i,[m*.05,-.12,1],[0,-1,-.1])}}b.out.copy(p);b.out.w.set(p.w);b.out.p.set(p.p);this.stand(b,yaw);
  }
  // Turn a hand so its fingers point one way and its palm another, and bring the fingers along.
  private lay(p:Pose,joints:Float32Array,i:number,dir:number[],palm:number[]){
    const m=i?-1:1,H=HAND[i]*3,F=(FINGER[i]+6)*3,d=[joints[F]-joints[H],joints[F+1]-joints[H+1],joints[F+2]-joints[H+2]];frame([m*d[1],-m*d[0],0],d,A);A[0]*=-1;A[1]*=-1;A[2]*=-1;frame(palm,dir,B);times(B,0,A,0,p.w,HAND[i]*4);
    for(let k=FINGER[i];k<FINGER[i]+15;k++)p.link(k,joints);
  }
  // From the ground to a seat, or back, they pass through everything between.
  private slide(b:Soul,x:number,y:number,z:number,ease:number){if(b.age<.1||hypot(x-b.px,y-b.py,z-b.pz)>3.2)return;b.gx=b.px;b.gy=b.py;b.gz=b.pz;b.gt.set(b.pt);b.glide=1;b.gease=ease}
  // Draw somebody where they are now.
  show(b:Soul,x:number,y:number,z:number){
    const c=this.casts.get(b.cast);if(!c)return;let turn=b.turn;
    if(b.glide>0){const k=smooth(b.glide);x+=(b.gx-x)*k;y+=(b.gy-y)*k+b.over*4*k*(1-k);z+=(b.gz-z)*k;let dot=0,l=0;for(let i=0;i<4;i++)dot+=b.gt[i]*turn[i];for(let i=0;i<4;i++){A[i]=turn[i]*(1-k)+b.gt[i]*k*(dot<0?-1:1);l+=A[i]*A[i]}l=Math.sqrt(l)||1;for(let i=0;i<4;i++)A[i]/=l;turn=A}
    b.px=x;b.py=y;b.pz=z;b.pt.set(turn);const d=hypot(x-this.lens.x,y+1-this.lens.y,z-this.lens.z)*this.zoom;b.near=d;
    c.add(b.out,x,y,z,turn,b.size,d<(this.small?3.2:5.5)?0:d<(this.small?13:22)?1:2,b.veil,b.dyes,b.wide);
  }
  begin(eye:T.PerspectiveCamera){this.lens.copy(eye.position);this.zoom=Math.tan(eye.fov*PI/360)*1.9;this.frame++}
  end(){for(const c of this.casts.values())c.end()}
  // Rain soaks him slowly and the sea at once, and the sun takes a minute to dry him.
  dress(k:number,wet:number,dt:number){const {uniforms:u}=this.casts.get("max")??{};if(!u)return;const d=this.damp+=(wet>this.damp?min(wet-this.damp,dt*(wet>.95?3:.09)):-min(this.damp,dt/60));u.damp.value=smooth(clamp(d));u.hue.value=k*PI/3}
  hero({game,jobs,bowl}:Town,dt:number,time:number,calm:boolean,seen:boolean,hold?:Hold,off=0){
    if(!this.casts.has("max"))return false;const h=game.hero,b=this.soul("zip","max",.37),floor=(x:number,z:number,y:number)=>game.world.floor(x,z,y);
    // Against a wall he goes nowhere, so his legs do not either.
    const go=hypot(h.vx,h.vz),real=h.state==="foot"&&go>.4?clamp(game.pace/go):1;
    // Left standing, he looks about, stretches or scratches his head now and then. The first step ends it.
    this.still=h.state==="foot"&&go<.1&&h.ground&&!h.clip&&!h.swing&&!h.stun&&!hold&&!calm&&game.zip.said<game.time&&hypot(h.x-this.stood.x,h.z-this.stood.z)<1?this.still+dt:0;this.stood={x:h.x,z:h.z};const turn=(this.still-7)/11,spare=turn>0&&turn%1<.36&&!game.world.hit(h.x,h.z,.85,h.y+.4,1.2,0)?["look","scratch","look","stretch"][Math.floor(turn)%4]:undefined;
    // Whatever goes past him close by and fast gets a look, and so does whoever speaks to him.
    let look:Spot|undefined,best=9;for(const c of game.cars){const d=hypot(c.x-h.x,c.z-h.z),v=hypot(c.vx,c.vz);if(v>4&&d<best){best=d;look=c}}for(const a of game.actors)if(a.said>game.time){const d=hypot(a.x-h.x,a.z-h.z);if(d<4&&d<best){best=d;look={x:a.x,y:a.y+1.6,z:a.z}}}if(look&&h.state==="foot")eyed.set(look.x,look.y+(best<4?.2:.9),look.z);
    // After a crash or a bad fall it takes him a while to walk it off.
    if(game.lame>game.time&&!b.doll)b.ache=max(b.ache,min(.8,(game.lame-game.time)/5));
    this.carry(b,{look:look&&h.state==="foot"?eyed:undefined,x:h.x,y:h.y,z:h.z,yaw:h.yaw,vx:h.vx*real,vy:h.vy,vz:h.vz*real,ground:h.ground,air:h.air,state:h.state,clip:h.clip??spare,says:game.zip.said>game.time,swing:h.swing,combo:h.combo,calm,hold,off,pads:bowl?.hand??(h.clip==="carry"?min(1,(jobs.now?.hand??0)*4):0),stun:h.stun,deep:h.state==="foot"&&!h.ground&&h.y-floor(h.x,h.z,h.y)>40,sea:shore(h.x,h.z)<0&&(h.state==="tumble"?h.y<.4:h.state==="foot"&&go>2&&h.peak>2.4&&h.peak<30&&floor(h.x+h.vx*.4,h.z+h.vz*.4,h.y)<-.6)},dt,time,floor);
    if(seen)this.show(b,h.x,h.y,h.z);return true;
  }
  dispose(){this.gone=this.press.closed=this.plain.closed=true;for(const n of [...this.casts.keys()])this.drop(n);this.group.removeFromParent()}
}
const low4=[...TOE,...FOOT,...CALF,...HAND];
// Turn the whole body about its feet, by turning the hips and moving them along.
function turnAll(p:Pose,x:number,_y:number,z:number){turnBone(p,PELVIS,x,0,z);p.z+=Math.sin(x)*p.y*.55;p.x-=Math.sin(z)*p.y*.8}
// A turn on top of the one a bone already has, in its parent's frame.
function turnBone(p:Pose,b:number,x:number,y:number,z:number){p.bend(b,x,y,z)}
function settle(b:Soul,p:Pose,ease:number){
  const {off,out}=b,q=p.q,o=out.q;for(let i=0;i<256;i+=4){
    // What has to be added to the new pose to look like the old one.
    const ax=o[i],ay=o[i+1],az=o[i+2],aw=o[i+3],bx=-q[i],by=-q[i+1],bz=-q[i+2],bw=q[i+3];let x=aw*bx+ax*bw+ay*bz-az*by,y=aw*by-ax*bz+ay*bw+az*bx,z=aw*bz+ax*by-ay*bx+az*bw,w=aw*bw-ax*bx-ay*by-az*bz;if(w<0){x=-x;y=-y;z=-z;w=-w}off[i]=x;off[i+1]=y;off[i+2]=z;off[i+3]=w}
  b.ox=out.x-p.x;b.oy=out.y-p.y;b.oz=out.z-p.z;b.fade=1;b.ease=ease;
}
function blend(b:Soul,p:Pose,k:number){
  const {off}=b,q=p.q;for(let i=0;i<256;i+=4){
    let x=off[i]*k,y=off[i+1]*k,z=off[i+2]*k,w=off[i+3]*k+1-k;const l=hypot(x,y,z,w)||1;x/=l;y/=l;z/=l;w/=l;
    const bx=q[i],by=q[i+1],bz=q[i+2],bw=q[i+3];q[i]=w*bx+x*bw+y*bz-z*by;q[i+1]=w*by-x*bz+y*bw+z*bx;q[i+2]=w*bz+x*by-y*bx+z*bw;q[i+3]=w*bw-x*bx-y*by-z*bz}
  p.x+=b.ox*k;p.y+=b.oy*k;p.z+=b.oz*k;
}
