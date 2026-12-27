import * as T from "./engine";
import type { CarMesh } from "../../../city/cars";
import type { Game,Vehicle } from "../../../city/game";
import { mounts,type Mount } from "../../../city/garage";
import type { XYZ } from "../../../city/mesh";
import { poise,specs } from "../../../city/ride";
import { clamp,wrap } from "../../../city/spatial";
import { car,early,known,type Detail } from "../../../city/transport";
import { body,dents,first,look,printed,shade,under,width } from "./coachwork";
import { MIRROR,MOVING,type Light } from "./daylight";

// Where a body is on the screen this frame, how far its wheels are turned, and where people sit in it. A wheel or a pair of bars turns about `pivot`.
export type Frame={at:T.Matrix4;steer:number;mount?:Mount;pivot?:T.Vector3;turn?:T.Quaternion;near:number;door:number;lost?:number;busy?:boolean};
// Springs, doors and lamps of one vehicle, for as long as it is anywhere near.
type State={drop:number[];nose:number;lay:number;rest:number;travel:number;x:number;z:number;y:number;yaw:number;speed:number;rise:number;heave:number;dive:number;lean:number;vh:number;vd:number;vl:number;live:boolean;door:number;other:number;ajar:number;rode?:boolean;brake:number;blink:number;seed:number;paint:T.Color;trim:T.Color;ink:string;detail:number;was:number;fade:number;seen:number;level:number;gone:number};
type Batch={geometry:T.InstancedBufferGeometry;rows:T.InstancedBufferAttribute;n:number};
type Level=Batch&{mesh:CarMesh;solid:T.Mesh;glass?:T.Mesh;shadow:T.Mesh;cast:Batch};
const details:Detail[]=["far","mid","near"],q=new T.Quaternion(),p=new T.Quaternion(),e=new T.Euler(),v=new T.Vector3(),n=new T.Matrix4(),one=new T.Vector3(1,1,1),axis=new T.Vector3(),ahead=new T.Vector3();
const corner=(name:string,x:number)=>(name[name.length-2]==="F"?0:2)+(x<0?1:0);
const hash=(s:string)=>{let h=7;for(let i=0;i<s.length;i++)h=Math.imul(h,31)+s.charCodeAt(i)|0;h=Math.imul(h^h>>>15,0x2c1b3c6d);return (h^h>>>13)>>>0};
// Seats and trimmings nobody chose.
const hides=["#1b1b1d","#2a211b","#5a3420","#b9a78c","#3a1715","#23272e"].map(c=>new T.Color(c));
class Kind {
  levels:(Level|undefined)[]=[];asked:number[]=[-1e9,-1e9,-1e9];name:string;
  constructor(name:string){this.name=name}
  get best(){return this.levels[0]??this.levels[1]??this.levels[2]}
}
export class Vehicles {
  group=new T.Group();frames=new Map<string,Frame>();kinds=new Map<string,Kind>();states=new Map<string,State>();
  cells:Float32Array;fleet:T.DataTexture;rows:number;used=0;light:Light;small:boolean;blank:Level;wall=0;shown=0;cut=true;eyed=new T.Vector3();shades:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>;
  wishes:{kind:Kind;level:number;rank:number}[]=[];busy=0;open=false;now=0;low=false;short=0;
  round:T.WebGLCubeRenderTarget;eyes:T.CubeCamera;side=0;turns=0;shared:Record<string,T.IUniform>;solid:T.ShaderMaterial;glass:T.ShaderMaterial;cast:T.ShaderMaterial;
  constructor(scene:T.Scene,light:Light,game:Game,small:boolean,fine:boolean){
    this.light=light;this.small=small;this.rows=Math.max(48,game.cars.length+16);this.cells=new Float32Array(this.rows*width*4);this.fleet=this.table();
    this.round=new T.WebGLCubeRenderTarget(small?64:128,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});this.eyes=new T.CubeCamera(.3,420,this.round);
    this.shared={...light,fleet:{value:this.fleet},round:{value:this.round.texture},rounded:{value:0},prints:{value:printed()}};
    // The whole fleet shares three materials. A blank with nothing to show stands in for it, so they are compiled before the first car is here.
    const {shared:uniforms}=this,defines:Record<string,number>={CITY:1,BONES:1,...fine?{SOFT:1}:{}},side=T.DoubleSide,common={vertexShader:body,fragmentShader:look,uniforms,side};this.solid=new T.ShaderMaterial({...common,defines});
    this.glass=new T.ShaderMaterial({...common,defines:{...defines,GLASS:1},transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor});
    this.cast=new T.ShaderMaterial({vertexShader:body,fragmentShader:shade,uniforms:{fleet:uniforms.fleet},defines:{CAST:1},side,colorWrite:false,polygonOffset:true,polygonOffsetFactor:1.2,polygonOffsetUnits:2});
    this.blank=this.make({place:new Int16Array(12),slope:new Int16Array(6),ink:new Uint8Array(12),skin:new Uint8Array(12),index:new Uint16Array(6),solid:3,box:[[0,0,0],[1,1,1]]} as unknown as CarMesh);
    const g=new T.InstancedBufferGeometry();g.setAttribute("position",new T.BufferAttribute(new Float32Array([-1,0,-1,-1,0,1,1,0,1,1,0,-1]),3));g.setIndex([0,1,2,0,2,3]);g.setAttribute("row",new T.InstancedBufferAttribute(Float32Array.from({length:this.rows},(_,i)=>i),1));
    this.shades=new T.Mesh(g,new T.ShaderMaterial({...under,uniforms:{fleet:this.shared.fleet},transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}));this.shades.frustumCulled=false;this.shades.renderOrder=1;this.group.add(this.shades);
    scene.add(this.group);
  }
  private table(){const t=new T.DataTexture(this.cells,width,this.rows,T.RGBAFormat,T.FloatType);t.needsUpdate=true;return t}
  // What is not here yet goes on a list: every kind from far off first, then closer, the nearest before the rest. What did not arrive is asked for again a little later.
  private want(kind:Kind,level:number,now:number,d:number){if(!kind.levels[level]&&now-kind.asked[level]>5&&(this.open||level===0))this.wishes.push({kind,level,rank:level*1e4+d})}
  // One that will be under his nose in a moment is fetched whole before he gets there.
  expect(name:string,time:number){const k=this.kind(name);for(let i=0;i<(this.small&&this.low?2:3);i++)this.want(k,i,time,0)}
  // From here on the rest may travel: the game is running.
  release(){if(this.open)return;this.open=true;for(const k of this.kinds.values())k.asked.fill(-1e9)}
  private send(now:number){
    this.wishes.sort((a,b)=>a.rank-b.rank);
    for(const {kind,level} of this.wishes){
      if(this.busy>1)break;if(now-kind.asked[level]<5)continue;kind.asked[level]=now;this.busy++;const name=known(kind.name)?kind.name:"coupe";
      // Until the game is ready, only what came with the first picture is used.
      void (this.open?car(name,details[level]):early(name).then(here=>here?car(name,"far"):undefined)).then(d=>{if(d&&this.group.parent)kind.levels[level]=this.make(d)},()=>{}).finally(()=>{this.busy--});
    }
    this.wishes.length=0;
  }
  private make(d:CarMesh):Level{
    const data={place:new T.BufferAttribute(d.place,4),slope:new T.BufferAttribute(d.slope,2),ink:new T.BufferAttribute(d.ink,4,true),skin:new T.BufferAttribute(d.skin,4,true)},index=new T.BufferAttribute(d.index,1);
    // Who is seen in this degree of detail and whose shadow is drawn with it are two lists over the same corners.
    const batch=():Batch=>{const geometry=new T.InstancedBufferGeometry(),rows=new T.InstancedBufferAttribute(new Float32Array(this.rows*2),2);rows.setUsage(T.DynamicDrawUsage);for(const [k,a] of Object.entries({...data,row:rows}))geometry.setAttribute(k,a);geometry.setIndex(index);geometry.instanceCount=0;return {geometry,rows,n:0}},seen=batch(),cast=batch();
    const mesh=(material:T.ShaderMaterial,from:number,count:number,g=seen.geometry)=>{const o=new T.Mesh(g,material);o.frustumCulled=false;o.onBeforeRender=()=>g.setDrawRange(from,count);this.group.add(o);return o};
    const solid=mesh(this.solid,0,d.solid);solid.layers.enable(MIRROR);
    let glass:T.Mesh|undefined;if(d.solid<d.index.length){glass=mesh(this.glass,d.solid,d.index.length-d.solid);glass.renderOrder=2}
    const shadow=mesh(this.cast,0,d.solid,cast.geometry);shadow.layers.set(MOVING);
    return {...seen,mesh:d,solid,glass,shadow,cast};
  }
  state(c:Vehicle):State{
    let s=this.states.get(c.id);if(s)return s;const h=hash(c.plate??c.id);
    s={drop:[0,0,0,0],nose:0,lay:0,rest:0,travel:h%100,x:0,z:0,y:0,yaw:0,speed:0,rise:0,heave:0,dive:0,lean:0,vh:0,vd:0,vl:0,live:false,door:0,other:0,ajar:0,brake:0,blink:0,seed:h%997/997,paint:new T.Color(),trim:new T.Color("#1c1d20"),ink:"",detail:-1,was:-1,fade:1,seen:0,level:0,gone:0};
    this.states.set(c.id,s);return s;
  }
  // A sprung body over wheels that stay on the road.
  private settle(s:State,c:Vehicle,dt:number,weight:number){
    if(dt<=0)return;const dx=c.x-s.x,dz=c.z-s.z,reset=!s.live||dt>.12||dx*dx+dz*dz>16||Math.abs(c.y-s.y)>2;
    const speed=reset?0:(dx*Math.sin(c.yaw)+dz*Math.cos(c.yaw))/dt,turn=reset?0:clamp(wrap(c.yaw-s.yaw)/dt,-2.6,2.6),rise=reset?0:(c.y-s.y)/dt,gain=reset?0:clamp((speed-s.speed)/dt,-15,15);
    if(reset)s.heave=s.dive=s.lean=s.vh=s.vd=s.vl=0;s.x=c.x;s.y=c.y;s.z=c.z;s.yaw=c.yaw;s.speed=speed;s.live=true;
    const h=Math.min(dt,.034),pull=112/weight,damp=9.4/Math.sqrt(weight);
    s.vd+=(pull*(gain*.0041*weight-s.dive)-damp*s.vd)*h;s.dive=clamp(s.dive+s.vd*h,-.09,.09);
    s.vl+=(pull*(clamp(speed*turn,-17,17)*.0042*weight-s.lean)-damp*s.vl)*h;s.lean=clamp(s.lean+s.vl*h,-.12,.12);
    s.vh+=(-pull*1.5*s.heave-damp*1.1*s.vh)*h-(c.ground?clamp(rise-s.rise,-3,3)*.55:0);s.heave=clamp(s.heave+s.vh*h,-.11,.11);s.rise=rise;
    // Letting go of the throttle is no braking. Those in the traffic also hold their brakes where they wait.
    s.brake=clamp(s.brake+(c.stop||c.driver==="npc"&&(gain<-2.5||speed<.4)?dt*12:-dt*6));
  }
  // Nothing is drawn until it has been counted.
  begin(time:number){this.now=time;const t=performance.now()/1000;this.wall=Math.min(.1,t-this.shown);this.shown=t;this.frames.clear();this.used=0;for(const k of this.kinds.values())for(const l of k.levels)if(l)l.n=l.cast.n=0}
  // Everything on wheels, on water and in the air that can be seen, placed and handed over in one table.
  update(game:Game,eye:T.PerspectiveCamera,dt:number,time:number,calm:boolean,night:number,wet=0,rank=0){
    const lens=v.copy(eye.position).clone(),to=eye.getWorldDirection(ahead),zoom=Math.tan(eye.fov*Math.PI/360)*1.9,far=this.small?rank>2?140:170:280,h=game.hero,near:{c:Vehicle;d:number}[]=[];this.cut=lens.distanceTo(this.eyed)>6;this.eyed.copy(lens);
    for(const c of game.cars){const dx=c.x-lens.x,dy=c.y-lens.y,dz=c.z-lens.z,d=Math.hypot(dx,dy,dz);if(d<far&&(d<24||dx*to.x+dy*to.y+dz*to.z>-8))near.push({c,d})}
    // The nearest few are drawn down to the stitching.
    // On a phone that struggles nothing is, and only what stands within a few steps is drawn better than from far off.
    near.sort((a,b)=>a.d-b.d);const low=this.low=rank>2,{small}=this;let best=small?+!low:low?1:3,good=low?small?2:7:small?5:11;const touch=small?8:13,close=small?low?15:26:46,mine=small&&low?1:2;
    for(const {c,d} of near){
      const s=this.state(c),own=c.id===h.ride,seen=d*zoom,keep=s.level===2?1.25:1,fine=own?mine:best>0&&seen<touch*keep?2:good>0&&seen<close*(s.level===1?1.15:1)?1:0;if(fine===2)best--;else if(fine===1)good--;
      s.level=fine;this.one(c,s,game,dt,time,calm,night,wet,d,fine,own);
    }
  }
  // The plane that tows a banner is nobody's.
  extra(id:string,model:string,at:T.Matrix4,paint:string,time:number,level=0){
    const s=this.state({id} as Vehicle);if(s.ink!==paint){s.ink=paint;s.paint.set(paint)}
    const kind=this.kind(model),l=this.pick(kind,level,time,500);if(!l||this.used>=this.rows)return;this.fill(l,s,at,this.used*width*4,{time,steer:0,spin:0,prop:time*40,heave:0,dive:0,lean:0,lay:0},[0,0,0,0,0,0],0,0,0);this.put(l,this.used++,1);
  }
  private kind(name:string){let k=this.kinds.get(name);if(!k)this.kinds.set(name,k=new Kind(name));return k}
  private pick(k:Kind,level:number,time:number,d:number){if(d<50&&!k.levels[level])this.short=this.now;for(let i=0;i<=level;i++)if(i===0||i===level)this.want(k,i,time,d);for(let i=level;i>=0;i--)if(k.levels[i])return k.levels[i];return k.best}
  private put(l:Batch,row:number,fade:number){const a=l.rows.array as Float32Array;a[l.n*2]=row;a[l.n*2+1]=fade;l.n++}
  private one(c:Vehicle,s:State,game:Game,dt:number,time:number,calm:boolean,night:number,wet:number,d:number,fine:number,own:boolean){
    const spec=specs[c.model],mount=mounts[c.model],f=c.vx*Math.sin(c.yaw)+c.vz*Math.cos(c.yaw),boat=spec.kind==="boat",bike=spec.kind==="bike",wheels=spec.kind==="car",live=!calm&&spec.kind!=="plane"&&d<70,cut=!s.live;
    if(s.ink!==c.color){s.ink=c.color;s.paint.set(c.color)}
    // Past a certain speed spokes seem to turn backwards on a screen, so the eye is given a slower wheel.
    s.travel+=9*Math.tanh(f/9)*dt;if(live)this.settle(s,c,dt,bike?1.1:boat?1.7:clamp(spec.mass,.6,2.4));
    const lean=live&&!bike?s.lean*(boat?-1.4:1.5):0,[heave,dive,sway]=wheels?poise(c.model,s.heave*+live,s.dive*+live,c.roll+lean):[live?s.heave*(boat?1.6:1):0,live?s.dive*(bike?.8:.9):0,c.roll+lean];
    const steer=clamp(c.spin*(bike?.11:.24),-.55,.55),idle=boat?clamp(1-Math.abs(f)/12):0,bob=boat&&!calm?Math.sin(time*1.3+c.home.x)*.09*(.35+idle*.65):0,chop=boat&&!calm&&c.ground?clamp(Math.abs(f)/30)*Math.sin(time*9.5+c.home.z)*.022:0;
    // It stands on the ground under its four wheels, not only on the middle of itself.
    let nose=0,lay=0,rest=0;if(wheels&&live&&d<45&&c.ground&&!c.wet&&!c.wheel&&Math.abs(c.pitch)<.6&&Math.abs(c.roll)<.5){
      const a=Math.sin(c.yaw),b=Math.cos(c.yaw),far=spec.spots[spec.spots.length-1],half=spec.r*.85,at=(x:number,z:number)=>{const u=c.x+b*x+a*z,w=c.z-a*x+b*z,y=game.world.floor(u,w,c.y+.3,.35);return Math.abs(y-c.y)>.75?c.y:y},[p,q,r,o]=[at(half,far),at(-half,far),at(half,-far),at(-half,-far)];
      nose=clamp(Math.atan2((r+o-p-q)/2,far*2)-c.pitch,-.3,.3);lay=clamp(Math.atan2((p+r-q-o)/2,half*2),-.35,.35);rest=clamp((p+q+r+o)/4-c.y,-.18,.18)}
    // Left alone, a bike leans on its stand. With somebody on it, it leans on the foot they put down.
    if(bike&&!c.driver&&!own&&!c.down&&!c.wet&&c.ground&&Math.abs(f)<1)lay=-.16;else if(bike&&c.ground&&!c.wet&&!c.down&&!c.wheel&&Math.abs(f)<1.1)lay=-.075;
    // On land a plane stands on its wheels, which are below its floats. A wreck has none left.
    // On the sea its floats lie a good third deep.
    if(spec.kind==="plane"&&c.ground)rest=c.y>.15?c.wing?.dead?.16:.39:-.15;
    const settle=cut?1:1-Math.exp(-dt*(c.ground?15:3));s.nose+=(nose-s.nose)*settle;s.lay+=(lay-s.lay)*settle;s.rest+=(rest-s.rest)*settle;
    let frame=this.frames.get(c.id);if(!frame)this.frames.set(c.id,frame={at:new T.Matrix4(),steer:0,near:d,door:0});
    const pivot=spec.kind==="plane"?1.5:0;
    frame.at.compose(v.set(c.x,c.y+bob+heave+s.rest+(c.wheel?Math.max(0,Math.sin(-c.pitch))*.6:0)+pivot,c.z),q.setFromEuler(e.set(c.pitch-dive+chop+s.nose,c.yaw,sway+s.lay+(calm?0:idle*Math.sin(time*1.1+c.home.z)*.035),"YXZ")),one);if(pivot)frame.at.multiply(n.makeTranslation(0,-pivot,0));
    // A bus he leans against makes room for the lens that would be in it, with everybody on board. So does a plane, and a wreck, whose wings hang any way they like, from further off.
    const px=this.eyed.x-c.x,pz=this.eyed.z-c.z,sa=Math.sin(c.yaw),ca=Math.cos(c.yaw),wings=spec.kind==="plane",room=wings?c.wing?.dead?1.6:.5:.3,within=!own&&spec.tall>1.9&&this.eyed.y>c.y-.5&&this.eyed.y<c.y+spec.tall+Math.min(room,2)&&Math.abs(px*ca-pz*sa)<spec.r+room&&Math.abs(px*sa+pz*ca)<spec.spots[spec.spots.length-1]+spec.r+room+(wings?1:0);
    s.gone=cut?+within:clamp(s.gone+(within?1:-1)*this.wall/.16);
    Object.assign(frame,{steer,mount:s.gone>.5?undefined:mount,near:d,lost:c.wing?.dead?c.wing.lost:0,pivot:undefined,turn:undefined});
    // Only the door on his side swings, and it follows him in and out.
    const rode=!!c.driver||own;s.rode??=rode;if(rode!==s.rode){if(s.live&&d<40)s.ajar=.62;s.rode=rode}s.ajar=Math.max(0,s.ajar-dt);const board=game.hero.board?.car===c.id?game.hero.board:c.board,by=board?.car===c.id?board.out?clamp(Math.min(board.t/.25,(1-board.t)/.38)):clamp(Math.min((board.t-(mount?.door?.2:.12))/(mount?.door?.14:.23),(1-board.t)/.2)):undefined,wide=by??(s.ajar>.12?1:0),swing=Math.min(1,dt*(by!==undefined?30:s.ajar>.12?14:10));
    if(board?.car===c.id&&board.side<0){s.other+=(wide-s.other)*swing;s.door-=s.door*swing}else{s.door+=(wide-s.door)*swing;s.other-=s.other*Math.min(1,dt*10)}frame.door=(board?.car===c.id&&board.side<0?s.other:s.door)*1.05;
    if(this.used>=this.rows)return;const kind=this.kind(c.model),l=this.pick(kind,fine,time,own?0:d);if(!l)return;
    // One degree of detail melts into the next, by the clock on the wall: a slow phone must not stretch it. After a leap of the lens there is nothing to melt from.
    const at=l.mesh===kind.levels[2]?.mesh?2:l.mesh===kind.levels[1]?.mesh?1:0;if(s.detail!==at){const born=s.detail<0&&!this.cut;s.was=time-s.seen<.2&&!this.cut?s.detail:-1;s.detail=at;s.fade=s.was<0&&!born?1:0}s.seen=time;s.fade=Math.min(1,s.fade+this.wall/(s.was<0?.7:.16));
    // Close by, every wheel finds the road for itself: up on the kerb, down in the gutter, hanging in the air.
    const near=wheels&&live&&fine===2&&!c.wet,ease=near?1-Math.exp(-dt*26):1;for(const [name,,[x,,z]] of l.mesh.joints)if(name.startsWith("Wheel")){
      let to=0;if(near){v.set(x,0,z).applyMatrix4(frame.at);const flat=v.y-heave-z*dive-x*sway;to=c.ground?clamp(game.world.floor(v.x,v.z,flat+.1,.3)-flat,-.1,.09):-.09}
      const i=corner(name,x);s.drop[i]+=(to-s.drop[i])*ease}
    const row=this.used++,blink=Math.sin(time*8.4+s.seed*6)>0?6:0,dark=clamp((night-.22)*5),lamps=rode&&!c.sunk?1:0,hazard=c.harm>=1||c.daze>0&&!own?1:0,side=!own&&Math.abs(c.spin)>.3&&Math.abs(f)>1?Math.sign(c.spin):0;
    this.fill(l,s,frame.at,row*width*4,{time,steer,spin:s.travel,prop:c.driver||own?time*31:0,heave,dive,lean:wheels?sway:lean,lay:s.lay},[lamps*(1.2+dark*9),lamps*(c.held?1:s.brake),blink*(hazard||(side>0?1:0)),blink*(hazard||(side<0?1:0)),lamps&&f<-.5?5:0,lamps*dark*1.5],c.harm,clamp(Math.abs(f)/78),dark*lamps,frame);
    this.scars(c,row*width*4,l.mesh.box);const o=row*width*4;this.cells[o+59]=wet;this.cells[o+63]=(boat||spec.kind==="plane"?0:c.ground?1:clamp(1-c.air*3));
    // A shadow has no use for stitching: from the far body, or on a computer from the one after the nearest.
    if(d<(this.low?16:this.small?45:80)){const from=kind.levels[!this.small&&fine===2?1:0]??kind.levels[0];if(from)this.put(from.cast,row,1)}
    if(s.gone>=1)return;this.put(l,row,s.fade*(1-s.gone));if(s.fade<1&&!s.gone){const old=kind.levels[s.was];if(old)this.put(old,row,s.fade-1.001)}
  }
  // A body shorter than the circles it bumps with is dented where its metal is, not in the air in front of it.
  private scars(c:Vehicle,o:number,[low,high]:[XYZ,XYZ]){const list=c.dents??[];for(let i=0;i<dents;i++){const d=list[i],k=o+(8+i)*4;for(let j=0;j<4;j++)this.cells[k+j]=d?j===2?clamp(d[2],low[2]+.06,high[2]-.03):j?d[j]:clamp(d[0],low[0]+.1,high[0]-.1):0}}
  private fill(l:Level,s:State,at:T.Matrix4,o:number,r:{time:number;steer:number;spin:number;prop:number;heave:number;dive:number;lean:number;lay:number},[head,brake,left,right,back,tail]:number[],harm:number,speed:number,glow:number,frame?:Frame){
    const c=this.cells,w=at.elements,{joints}=l.mesh;for(let i=0;i<3;i++){c[o+i*4]=w[i];c[o+i*4+1]=w[i+4];c[o+i*4+2]=w[i+8];c[o+i*4+3]=w[i+12]}
    const hide=hides[Math.floor(s.seed*hides.length)];c.set([s.paint.r*.86,s.paint.g*.86,s.paint.b*.86,.12+s.seed*.25,s.trim.r,s.trim.g,s.trim.b,harm,head,brake,left,right,back,tail,s.seed,0,hide.r,hide.g,hide.b,0],o+12);const [low,high]=l.mesh.box;c.set([speed,.12+speed*.6,glow,0,high[0],high[1]*.5,(high[2]-low[2])/2,0],o+56);
    for(let j=1;j<joints.length;j++){
      const [name,up,place]=joints[j],k=o+(first+j*2)*4;let [x,y,z]=place;q.identity();
      // The body heaves and rolls while every wheel stays on the road.
      if(name.startsWith("Wheel")||name.startsWith("Hub")){const front=name[name.length-2]==="F",turn=front?r.steer:0;q.setFromEuler(e.set(name[0]==="W"?r.spin/Math.max(.2,y):0,turn,0,"YXZ"));y+=-r.heave-z*r.dive-x*r.lean+s.drop[corner(name,x)]}
      else if(name==="Steer"||name==="Fork"){const rake=frame?.mount?.rake??.42;if(name==="Fork")axis.set(0,Math.cos(rake),-Math.sin(rake));else {axis.set(0,Math.sin(rake),-Math.cos(rake));const near=frame?.mount?.pull??0;y+=axis.y*near;z+=axis.z*near}q.setFromAxisAngle(axis,r.steer*(frame?.mount?.turns??4.4));if(frame){frame.pivot=new T.Vector3(x,y,z);frame.turn=q.clone()}}
      else if(name.startsWith("Door"))q.setFromEuler(e.set(0,name==="DoorL"?s.door*-1.05:s.other*1.05,0));
      else if(name==="Stand")q.setFromEuler(e.set(clamp(-r.lay*7)*1.45-1.45,0,0));
      else if(name==="Crank")q.setFromEuler(e.set(r.spin*1.5,0,0));
      // The wing that hit something trails back along the body, and the other one is bent up.
      else if(name.startsWith("Wing")&&frame?.lost){const k=name==="WingL"?1:-1;q.setFromEuler(e.set(0,k*(k===frame.lost?1.15:.1),k*(k===frame.lost?-.3:.09),"YXZ"))}
      else if(name==="Propeller")q.setFromEuler(e.set(0,0,r.prop));
      if(up>0){const a=o+(first+up*2)*4;p.set(c[a],c[a+1],c[a+2],c[a+3]);const [ux,uy,uz]=joints[up][2];v.set(x-ux,y-uy,z-uz).applyQuaternion(p);x=v.x+c[a+4];y=v.y+c[a+5];z=v.z+c[a+6];q.premultiply(p)}
      c[k]=q.x;c[k+1]=q.y;c[k+2]=q.z;c[k+3]=q.w;c[k+4]=x;c[k+5]=y;c[k+6]=z;c[k+7]=Math.max(.1,place[1]);
    }
  }
  end(){
    this.send(this.now);
    this.shades.geometry.instanceCount=this.used;this.shades.visible=this.used>0;
    for(const k of this.kinds.values())for(const l of k.levels)if(l){l.solid.visible=l.n>0;l.shadow.visible=l.cast.n>0;if(l.glass)l.glass.visible=l.n>0;for(const b of [l,l.cast]){b.geometry.instanceCount=b.n;if(b.n){b.rows.clearUpdateRanges();b.rows.addUpdateRange(0,b.n*2);b.rows.needsUpdate=true}}}
    if(this.used)this.fleet.needsUpdate=true;if(this.states.size>400)for(const id of this.states.keys())if(!this.frames.has(id))this.states.delete(id);
  }
  // Where the lamps of a model are, left one of each pair.
  lamps(model:string):{head?:XYZ;tail?:XYZ}{return this.kinds.get(model)?.best?.mesh.lamps??{}}
  // Where the picture of the street is taken: over the nearest car, or else beside whoever is walking.
  stand(hero:T.Vector3){let best:Frame|undefined;for(const f of this.frames.values())if(!best||f.near<best.near)best=f;return best&&best.near<30?v.setFromMatrixPosition(best.at).add(axis.set(0,.95,0)):v.copy(hero).add(axis.set(0,1,0))}
  // A picture of the street all round, one side of it a frame, for paint and glass to give back. The people and the cars themselves are not in it.
  reflect(renderer:T.WebGLRenderer,scene:T.Scene,at:T.Vector3,hide:T.Object3D[],on:boolean,direct:{value:number}){
    if(!on||direct.value>.5){this.shared.rounded.value=0;this.turns=0;return}
    const {eyes,round}=this,was=renderer.getRenderTarget(),clear=renderer.autoClear,left=hide.filter(o=>o.visible);if(eyes.coordinateSystem!==renderer.coordinateSystem){eyes.coordinateSystem=renderer.coordinateSystem;eyes.updateCoordinateSystem()}
    // The first time round, all of it at once.
    eyes.position.copy(at);eyes.updateMatrixWorld();for(const o of left)o.visible=false;this.group.visible=false;renderer.autoClear=true;direct.value=-1;
    for(let i=this.turns<6?6:1;i>0;i--){round.texture.generateMipmaps=i===1;renderer.setRenderTarget(round,this.side);renderer.render(scene,eyes.children[this.side] as T.Camera);this.side=(this.side+1)%6;this.turns++}
    direct.value=0;renderer.setRenderTarget(was);renderer.autoClear=clear;for(const o of left)o.visible=true;this.group.visible=true;this.shared.rounded.value=1;
  }
  dispose(){this.group.removeFromParent();this.round.dispose();this.fleet.dispose();for(const k of this.kinds.values())for(const l of [this.blank,...k.levels]){l?.geometry.dispose();l?.cast.geometry.dispose()}for(const m of [this.solid,this.glass,this.cast])m.dispose()}
}
