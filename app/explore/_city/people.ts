import * as T from "three";
import type { Actor,Game } from "../../../city/game";
import { first } from "../../../city/pack";
import { clamp,mix,smooth,wrap } from "../../../city/spatial";
import type { Town } from "../../../city/town";
import { address,current,fetched } from "../../../city/transport";
import type { Caster } from "./daylight";
import { Doll } from "./doll";
import { ARM,BROW,CALF,CHEST,CLAV,CORNER,EYE,FOOT,FORE,Feet,HAND,HEAD,JAW,LIDB,LIDT,LIP,NECK,PELVIS,Pose,SPINE,Spring,THIGH,TOE,WAIST,arms as armsOnly,gait,readMoves,upper,type Move } from "./motion";
import type { Light } from "./rig";
import { Cast,readFigure,type Figure } from "./skin";
import { Press } from "./squeeze";

type Spot={x:number;y:number;z:number};
type Sex="m"|"f";
// Somebody in the world, and everything about how they have been moving that the next frame has to carry on from.
class Soul {
  seed:number;cast:string;size=1;sex:Sex="m";dyes?:readonly number[];pose=new Pose();out=new Pose();off=new Float32Array(256);ox=0;oy=0;oz=0;fade=0;ease=.2;key="";
  feet=new Feet();phase=0;v=0;side=0;firm=1;lean=new Spring();roll=new Spring();bob=new Spring();twist=new Spring();was={v:0,yaw:0,x:0,y:0,z:0};turn=new Float32Array([0,0,0,1]);
  yaw=0;nod=0;eye=0;up=0;blink=1;next=1;dart=0;dartUp=0;until=0;talk=0;mood=0;act="";t=0;last=0;share=0;doll?:Doll;rise=0;calm=0;veil=0;hop=0;fresh=0;near=0;
  constructor(cast:string,seed:number){this.cast=cast;this.seed=seed;this.phase=seed%1;this.next=1+seed%3}
}
export type Going={x:number;y:number;z:number;yaw:number;vx:number;vy:number;vz:number;ground:boolean;air:number;state:string;clip?:string;says:boolean;look?:Spot;swing:number;combo:number;calm:boolean};
const Q=new Float32Array(4),spare=new Pose();
const {sin,cos,abs,exp,hypot,max,min,PI}=Math;
export class People {
  group=new T.Group();casters:Caster[]=[];light:Light;small:boolean;fine:boolean;figures=new Map<string,Figure>();casts=new Map<string,Cast>();moves=new Map<string,Move>();press:Press;souls=new Map<string,Soul>();files:Record<string,string>={...first};
  zoom=1;lens=new T.Vector3();asked=new Set<string>();gone=false;frame=0;
  constructor(scene:T.Scene,light:Light,renderer:T.WebGLRenderer,small:boolean,fine:boolean){this.light=light;this.small=small;this.fine=fine;this.press=new Press(renderer);scene.add(this.group)}
  // The player's own body, small, before anything else. The rest of the town follows once the city is open.
  async open(){await Promise.all([this.learn("core"),this.bring("max",1,true)])}
  async learn(name:string){for(const m of readMoves(await fetched(this.files[name+".moves"])))this.moves.set(m.name,m)}
  private async picture(key:string){const r=await fetch(address(key));if(!r.ok)throw new Error("Something did not load");return createImageBitmap(await r.blob(),{premultiplyAlpha:"none",colorSpaceConversion:"none"})}
  private async clothes(name:string,size:string,layers:number){const [a,b]=await Promise.all([this.picture(this.files[name+size+".color"]),this.picture(this.files[name+size+".relief"])]);return this.press.press(a,b,layers)}
  async bring(name:string,copies:number,tiny=false){
    const fig=readFigure(await fetched(this.files[name+(tiny?".s":"")+".body"])),wear=await this.clothes(name,tiny||this.small&&name!=="max"?".s":"",fig.layers);if(this.gone)return;
    this.seat(name,new Cast(fig,this.light,wear,copies,this.fine));
  }
  private seat(name:string,c:Cast){this.drop(name);this.casts.set(name,c);this.figures.set(name,c.fig);this.group.add(c.group);this.casters.push(...c.meshes as unknown as Caster[])}
  private drop(name:string){const c=this.casts.get(name);if(!c)return;const gone=new Set<unknown>(c.meshes);this.casters=this.casters.filter(o=>!gone.has(o));c.dispose();this.casts.delete(name)}
  // Everything that was left out of the first picture.
  async rest(){this.files={...(await current()).people,...first};await this.bring("max",1)}
  soul(id:string,cast:string,seed:number){let s=this.souls.get(id);if(!s||s.cast!==cast){const old=s;s=new Soul(cast,seed);if(old){s.phase=old.phase;s.feet.fresh=true}this.souls.set(id,s)}return s}
  // One body, one step on from where it was.
  carry(b:Soul,g:Going,dt:number,time:number,floor:(x:number,z:number,y:number)=>number,near=true){
    const fig=this.figures.get(b.cast)!,{pose:p,was}=b,joints=fig.bones,hip=fig.hip,size=b.size,s=sin(g.yaw),c=cos(g.yaw),fwd=g.vx*s+g.vz*c,side=g.vx*c-g.vz*s,go=hypot(g.vx,g.vz),h=max(dt,.004),t=time+b.seed*3;
    b.t+=dt;if(hypot(g.x-was.x,g.y-was.y,g.z-was.z)>2.5||b.fresh===0){b.feet.fresh=true;b.v=go;was.v=fwd;was.yaw=g.yaw}b.fresh=1;
    const down=g.state==="down"||g.state==="tumble";
    if(down){
      if(!b.doll){b.doll=new Doll(b.out,was.x,was.y,was.z,was.yaw,size,g.vx,g.vy,g.vz,clamp(go*.55,0,6)+1.5,b.seed)}
      b.doll.step(dt,(x,z,y)=>floor(x,z,y),g);b.doll.dress(p,joints,g.x,g.y,g.z,g.yaw,size);this.face(b,g,dt,t,near,true);for(let i=52;i<64;i++)p.link(i,joints);
      b.out.copy(p);b.out.w.set(p.w);b.out.p.set(p.p);b.rise=1;b.key="down";Object.assign(was,{x:g.x,y:g.y,z:g.z,yaw:g.yaw});this.stand(b,g.yaw);return;
    }
    if(b.doll){b.doll=undefined;b.off.fill(0);b.feet.fresh=true;b.key="down"}
    const air=!g.ground&&g.state==="foot",wet=g.state==="swim",chute=g.state==="chute",walks=!air&&!wet&&!chute;
    b.v+=(go-b.v)*(1-exp(-dt*(go>b.v?16:13)));
    // Which way the legs go: turned toward the way of travel, or backward when that is nearer.
    let way=go>.4?Math.atan2(side,fwd):0,sign=1;if(abs(way)>1.9){way-=PI*Math.sign(way);sign=-1}b.side+=(clamp(way,-1.1,1.1)-b.side)*(1-exp(-dt*9));
    const share=smooth(clamp((b.v-.12)/.95)),idle=this.moves.get(b.sex==="f"&&this.moves.has("fidle")?"fidle":"idle")!,walk=gait(this.moves,b.sex,max(b.v,1),hip*size);
    p.start();let key=walks?"go":g.state;
    if(walk)b.phase+=sign*b.v*dt/max(.3,walk[3]);b.phase-=Math.floor(b.phase);
    if(wet)this.swim(p,b,go,t);else if(chute)this.hang(p,g,t);else if(air)this.leap(p,b,g,t);
    else{p.add(idle,t/idle.time*(.92+.16*(b.seed%1)),1-share);if(walk&&share>0){p.add(walk[0],b.phase,share*(1-walk[2]));p.add(walk[1],b.phase,share*walk[2])}p.even()}
    // Whatever the hands are up to goes over the top of the walk.
    const act=wet||chute||air?undefined:g.clip;if(act!==b.act){b.act=act??"";b.last=b.t;key+=b.act}if(act)key=(go>.4?"go":"")+act;
    if(act)this.gesture(p,b,act,go,t);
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
    this.look(b,g,dt,t,near);
    // A change of what a body is doing starts from where it was and lets the difference die away.
    if(b.key!==key){if(b.key&&near){const from=b.key==="down";settle(b,p,from?.95:air||key.startsWith("hit")?.13:g.ground&&b.key==="foot"?.16:.3)}b.key=key}
    if(b.fade>0){b.fade=max(0,b.fade-dt/b.ease);blend(b,p,smooth(b.fade))}
    // Getting up goes by way of hands and knees.
    if(b.rise>0){b.rise=max(0,b.rise-dt/.95);this.kneel(p,smooth(clamp(b.rise*1.6)))}
    this.face(b,g,dt,t,near,false);
    p.solve(joints,hip);
    b.firm+=((walks&&b.rise<.4?1:0)-b.firm)*(1-exp(-dt*(walks?18:30)));
    if(near&&b.firm>.02){b.feet.plant(p,joints,{x:g.x,y:g.y,z:g.z,yaw:g.yaw,size,go,dt,floor:(x,z)=>floor(x,z,g.y),firm:b.firm});b.feet.apply(p,joints,g.yaw,size,b.firm,0,bob,0)}else b.feet.fresh=true;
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
    const shut=out?.9:max(0,1-abs(b.blink*2-1)*1.15),wander=.012*sin(t*3.1+b.seed)+.008*sin(t*7.7),x=b.eye+wander,y=b.up;
    b.talk+=((g.says?1:0)-b.talk)*min(1,dt*9);const say=b.talk*(.5+.5*sin(t*11.3))*(.55+.45*sin(t*6.1+1))*(.6+.4*sin(t*2.3)),joy=g.clip==="laugh"||g.clip==="cheer"||g.clip==="wave"||g.clip==="dance"?1:g.state==="fight"||g.swing>0?-.8:.12;b.mood+=(joy-b.mood)*min(1,dt*5);
    for(const s of [0,1]){p.set(EYE[s],y,x,0);p.set(LIDT[s],-y*.45+shut*.62-.03*max(0,b.mood),-x*.8,0);p.set(LIDB[s],-y*.7-shut*.16-.1*max(0,b.mood),-x*.9,0);p.set(CORNER[s],0,0,0);p.set(BROW[s],-.05*b.mood-.05*b.talk*sin(t*1.9),0,0)}
    p.set(JAW,.03+.15*say+.1*max(0,b.mood-.5)+(out?.08:0));p.set(LIP,-.03*say);
  }
  // Two legs that cross in the air, arms that keep the balance, and everything reaching for the ground at the end.
  private leap(p:Pose,b:Soul,g:Going,t:number){
    const run=this.moves.get("run")!,far=clamp(b.v/6),fall=clamp(-g.vy/11),late=clamp((-g.vy-13)/11),s=b.phase<.5?1:-1;p.add(run,s>0?.3:.8,1);p.even();p.x=0;p.y=1;p.z=0;p.left=p.right=0;
    const up=clamp(g.vy/6);for(const i of [0,1]){const lead=(i?-1:1)*s,f=lead>0?mix(-1.05,-.5,fall):mix(.35,-.1,fall)*far-.12;p.set(THIGH[i],mix(f,-.35-.15*lead,late),0,(i?-1:1)*(.04+.2*late));p.set(CALF[i],mix(lead>0?1.15:.95,.35,fall)*(1-up*.25)+late*.35);p.set(FOOT[i],.5*(1-fall)+.1);
      p.set(CLAV[i],0,0,(i?-1:1)*(.08+.1*fall));p.set(ARM[i],mix(-.2*lead,-.35,fall)-late*.3+.12*late*sin(t*13+i*2),0,(i?-1:1)*mix(-.35,.35,fall)+(i?-1:1)*late*.35);p.set(FORE[i],-.35-.3*(1-fall),(i?1:-1)*.5,0);p.grip(i,.3)}
    p.set(SPINE,.1+.05*up);p.set(CHEST,.08+late*.1);
  }
  // Front crawl when there is somewhere to go, treading water when there is not.
  private swim(p:Pose,b:Soul,go:number,t:number){
    const k=smooth(clamp(go/2.2)),u=t*(3.6+go*.55);b.mood=0;p.start();p.even();p.left=p.right=0;p.x=0;p.y=mix(.42,.94,k)+.02*sin(t*2.1);p.z=mix(0,-.1,k);p.set(PELVIS,mix(.12,1.42,k),mix(0,.18*sin(u),k),mix(0,.16*sin(u),k));p.set(SPINE,mix(.05,-.08,k));p.set(CHEST,mix(.05,-.1,k),k*.22*sin(u));p.set(NECK,mix(-.1,-.35,k));p.set(HEAD,mix(-.1,-.55,k),k*.35*max(0,sin(u-.4)));
    for(const i of [0,1]){const m=i?-1:1,a=u+(i?PI:0),kick=sin(a*2.1);
      p.set(THIGH[i],mix(-.75+.3*sin(t*4.2+i*PI),-.08+.26*kick,k),0,m*mix(.35,.03,k));p.set(CALF[i],mix(1.05+.4*sin(t*4.2+i*PI+1),.22-.2*sin(a*2.1+.6),k));p.set(FOOT[i],mix(.5,.95,k));
      const turn=((a%(2*PI))+2*PI)%(2*PI),over=turn<PI?mix(-3.0,-.1,turn/PI):mix(-.1,3.28,(turn-PI)/PI);
      p.set(ARM[i],0);p.bend(ARM[i],0,0,-m*.75*k);turnBone(p,ARM[i],mix(-.55,over,k),m*mix(.5*sin(t*3.1),0,k),m*mix(.25,turn>PI?.35:.05,k));p.set(FORE[i],mix(-.5,turn<PI?-.5*sin(turn):-1.1*sin(turn-PI),k),m*mix(-.5,0,k),0);p.grip(i,.12)}
  }
  private hang(p:Pose,g:Going,t:number){
    p.start();p.even();p.left=p.right=0;p.x=0;p.y=1;p.z=0;p.set(PELVIS,.06*sin(t*1.3),0,.05*sin(t*1.1));p.set(CHEST,-.08);p.set(NECK,.12);
    for(const i of [0,1]){const m=i?-1:1;p.set(THIGH[i],-.32-.08*sin(t*1.6+i*2),0,m*.06);p.set(CALF[i],.4+.1*sin(t*1.7+i));p.set(FOOT[i],.55);p.set(CLAV[i],0,0,m*.3);p.set(ARM[i],-.2,0,m*2.02);p.set(FORE[i],-.25,0,m*.35);p.grip(i,.95)}
    void g;
  }
  private punch(p:Pose,b:Soul,g:Going){
    const u=1-g.swing/.32,i=g.combo?0:1,m=i?-1:1,out=Math.sin(clamp(u*1.25)*PI)**1.2,o=1-i,wind=clamp(1-u*4)*.5;
    p.bend(PELVIS,0,m*-.25*out);p.bend(CHEST,.12*out,m*(-.62*out+.35*wind));p.bend(HEAD,0,m*.55*out);
    p.set(CLAV[i],0,-m*.25*out,0);p.set(ARM[i],0,0,-m*.2);turnBone(p,ARM[i],mix(-.5,-1.42,out)+wind*.5,-m*.25*out,0);p.set(FORE[i],-mix(2.1,.12,out)*.8,-m*mix(1,.05,out),0);p.set(HAND[i],0);p.grip(i,1);
    p.set(ARM[o],0,0,m*.2);turnBone(p,ARM[o],-.75,m*.3,0);p.set(FORE[o],-1.75,m*1.05,0);p.grip(o,1);
  }
  private kneel(p:Pose,k:number){
    if(k<=0)return;spare.copy(p);const q=spare;q.y=mix(p.y,.52,1);q.bend(PELVIS,.75);q.bend(NECK,-.5);for(const i of [0,1]){const m=i?-1:1;q.set(THIGH[i],i?-1.9:-1.1,0,m*.12);q.set(CALF[i],i?1.75:1.95);q.set(FOOT[i],.2);q.set(ARM[i],-.9,0,-m*.45);q.set(FORE[i],-.35)}p.toward(q,k);
  }
  // A clip over the arms and back while walking, over everything while standing.
  private gesture(p:Pose,b:Soul,act:string,go:number,t:number){
    const m=this.moves.get((b.sex==="f"?"f":"m")+act)??this.moves.get(act);if(!m)return;
    spare.start();spare.add(m,(b.t-b.last+(b.seed%1)*2)/m.time,1);spare.even();void t;
    if(go>.4)p.toward(spare,1,upper);else p.toward(spare,1);
  }
  // Draw somebody where they are now.
  show(b:Soul,x:number,y:number,z:number){
    const c=this.casts.get(b.cast);if(!c)return;const d=hypot(x-this.lens.x,y+1-this.lens.y,z-this.lens.z)*this.zoom;b.near=d;
    c.add(b.out,x,y,z,b.turn,b.size,d<(this.small?5:9)?0:d<(this.small?14:26)?1:2,b.veil,b.dyes);
  }
  begin(eye:T.PerspectiveCamera){this.lens.copy(eye.position);this.zoom=Math.tan(eye.fov*PI/360)*1.9;this.frame++}
  end(){for(const c of this.casts.values())c.end()}
  hero({game}:Town,dt:number,time:number,calm:boolean,seen:boolean){
    if(!this.casts.has("max"))return false;const h=game.hero,b=this.soul("zip","max",.37),floor=(x:number,z:number,y:number)=>game.world.floor(x,z,y);
    this.carry(b,{x:h.x,y:h.y,z:h.z,yaw:h.yaw,vx:h.vx,vy:h.vy,vz:h.vz,ground:h.ground,air:h.air,state:h.state,clip:h.clip,says:game.zip.said>game.time,swing:h.swing,combo:h.combo,calm},dt,time,floor);
    if(seen)this.show(b,h.x,h.y,h.z);return true;
  }
  dispose(){this.gone=true;for(const n of [...this.casts.keys()])this.drop(n);this.group.removeFromParent()}
}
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
void Q;void armsOnly;void TOE;export type { Actor,Game };
