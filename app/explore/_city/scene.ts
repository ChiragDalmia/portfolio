import * as T from "./engine";
import type { Event,Game } from "../../../city/game";
import type { Prop } from "../../../city/plan";
import { specs,speed } from "../../../city/ride";
import type { Chunk } from "../../../city/shape";
import { clamp,mix,type Point } from "../../../city/spatial";
import type { Town } from "../../../city/town";
import { Mesh } from "../../../city/mesh";
import { Cinema,emulated,look } from "./engine";
import type { Bake } from "./bake";
import { Particles } from "./engine";
import { Chart,type Stamps } from "./chart";
import { BEAMS,Shadows,daylight,lightRig,type Caster } from "./daylight";
import { cityRig } from "./facade";
import { Guide } from "./guide";
import type { Indoors } from "./indoors";
import { Lens } from "./lens";
import { Plate,Talk } from "./lettering";
import { Crowd } from "./folk";
import { late,People } from "./people";
import { Queue } from "./queue";
import { geometry,mirrorRig,type Light } from "./rig";
import { Scenery,coastMap } from "./scenery";
import { Notes,Sand } from "./sand";
import { common } from "./shading";
import { heavens } from "./sky";
import { Vehicles } from "./vehicles";
import type { Weather } from "./weather";

const m=new T.Matrix4(),v=new T.Vector3(),fwd=new T.Vector3(),focus=new T.Vector3(),ahead=new T.Vector3();
const m0=new T.Color(),night=new T.Color(.01,.013,.03);
const froth={
  vertexShader:"attribute float born;uniform float time;varying float old;varying vec3 spot;varying float over;void main(){int k=gl_VertexID%4;over=k==0||k==3?-1.:1.;old=time-born;spot=vec3(position.x,.07,position.z)+vec3(cos(position.y),0.,-sin(position.y))*over*min(2.2,old*.75);gl_Position=projectionMatrix*viewMatrix*vec4(spot,1.);}",
  fragmentShader:`varying float old;varying vec3 spot;varying float over;${common} void main(){float t=old/4.5;if(t>1.)discard;float f=texture2D(grain,spot.xz*.11).r*.6+texture2D(grain,spot.zx*.37+old*.02).r*.4,w=abs(over),e=mix(.34,.6,sqrt(t))-.13*smoothstep(.3,.75,w);float a=smoothstep(e,e+.2,f)*(1.-t)*(1.-smoothstep(.72,1.,w))*mix(.5,.8,w)*smoothstep(0.,.12,old);if(a<.01)discard;gl_FragColor=vec4(emit(vec3(.88,.97,1.)*(skyTop+key*.4),1.).rgb,a);}`};
// Ribbons that remember where the tyres let go, or where a hull cut the water. Foam keeps its heading in place of a height, so it can spread.
class Skids {
  n=0;max=360;mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;pos:T.BufferAttribute;born:T.BufferAttribute;last:(number[]|undefined)[]=[];
  foam?:Light;
  constructor(scene:T.Scene,time:{value:number},foam?:Light){
    this.foam=foam;const g=new T.BufferGeometry(),i:number[]=[];this.pos=new T.BufferAttribute(new Float32Array(this.max*12),3);this.born=new T.BufferAttribute(new Float32Array(this.max*4).fill(-99),1);
    for(let k=0;k<this.max;k++)i.push(k*4,k*4+1,k*4+2,k*4,k*4+2,k*4+3);g.setAttribute("position",this.pos);g.setAttribute("born",this.born);g.setIndex(i);
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6,uniforms:foam?{...foam,time}:{time},...foam?froth:{vertexShader:"attribute float born;uniform float time;varying float a;void main(){a=1.-smoothstep(5.,14.,time-born);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",fragmentShader:"varying float a;void main(){if(a<.01)discard;gl_FragColor=vec4(.012,.012,.02,a*.5);}"}}));
    this.mesh.frustumCulled=false;this.mesh.renderOrder=1;scene.add(this.mesh);
  }
  lay(k:number,x:number,y:number,z:number,yaw:number,w:number,time:number,on:boolean){
    const px=Math.cos(yaw)*w,pz=-Math.sin(yaw)*w,now=[x-px,y+.035,z-pz,x+px,y+.035,z+pz,time],old=this.last[k];if(!on){this.last[k]=undefined;return}
    if(old){const d=Math.hypot(old[0]-now[0],old[2]-now[2]);if(d<(this.foam?1.6:.5))return;if(d<(this.foam?9:5)){const i=this.n++%this.max,p=this.pos.array as Float32Array;p.set([old[0],old[1],old[2],old[3],old[4],old[5],now[3],now[4],now[5],now[0],now[1],now[2]],i*12);(this.born.array as Float32Array).set([old[6],old[6],time,time],i*4);for(const a of [this.pos,this.born]){a.needsUpdate=true}}}
    this.last[k]=now;
  }
}
// Once fetched, the weather, the rooms and the dust are there from the first frame, also after the graphics card has let go of the picture.
let gear:[typeof Weather,typeof Indoors,typeof import("./effects")]|undefined;
export type Options={small:boolean;fine:boolean;calm:boolean;stamps:Stamps;works:{title:string;x:number;z:number}[];level:number};
export type Beat={strong:number;weak:number;ms:number};
export class Scene {
  lit=new Set<string>();gone=false;town:Town;renderer:T.WebGLRenderer;scene=new T.Scene();eye=new T.PerspectiveCamera(58,1.6,.22,1900);light={...lightRig(),...mirrorRig(),...cityRig()};sky:ReturnType<typeof heavens>;pool?:T.Mesh;cinema:Cinema;shadows:Shadows;scenery:Scenery;vehicles:Vehicles;people:People;crowd?:Crowd;guide:Guide;talk:Talk;air:Particles;skids:Skids;foam:Skids;chart:Chart;lens:Lens;sand:Sand;notes:Notes;indoors?:Indoors;
  plate:Plate;canopy:T.Mesh&{shade?:T.Material};full=0;look=look();hour=17.6;time=0;w=1;h=1;samples=4;version=1;small:boolean;calm:boolean;spin=new Map<Prop,number>();steps=0;loss=0;weather?:Weather;staging?:Promise<void>;effects?:typeof import("./effects");stop=0;beat:Beat={strong:0,weak:0,ms:0};level=0;frame=0;unrest=3;rode?:string;bump=-9;booms:{t:number;x:number;y:number;z:number;n:number}[]=[];
  jobs:(()=>unknown)[]=[];weak:boolean;fine:boolean;bake?:Bake;baking?:Generator|null;sent?:Promise<void>;queue:Queue;busy=0;usual=8;fit?:boolean;
  constructor(canvas:HTMLCanvasElement,context:WebGL2RenderingContext,town:Town,chunks:Chunk[]|undefined,o:Options){
    const {game}=this.town=town;this.small=o.small;this.calm=o.calm;this.level=o.level;this.fine=o.fine;this.weak=emulated(context);
    this.queue=new Queue(context);this.renderer=new T.WebGLRenderer({canvas,context,alpha:false,antialias:false});this.renderer.info.autoReset=false;this.renderer.capabilities.getMaxAnisotropy();this.renderer.debug.checkShaderErrors=process.env.NODE_ENV!=="production"||location.search.includes("qa");
    const {light,scene}=this;light.haze.value=.34;light.wind.value=.42;
    this.sky=heavens(light,o.fine,coastMap(game.plan.stock!.coast));scene.add(this.sky.dome,this.sky.water);
    this.cinema=new Cinema(this.renderer,o.small,light);this.shadows=new Shadows(this.renderer,light,o.small);light.direct.value=this.cinema.capable&&o.level<4?0:1;
    this.scenery=new Scenery(scene,light,game.plan,o.small,o.fine);this.vehicles=new Vehicles(scene,light,game,o.small,o.fine);this.people=new People(scene,light,this.renderer,o.small,o.fine);
    this.guide=new Guide(scene,light);this.air=new Particles(scene,light,o.small?260:620);this.skids=new Skids(scene,light.time);this.foam=new Skids(scene,light.time,light);this.talk=new Talk(9);
    this.plate=new Plate(scene,light);this.chart=new Chart(light,game.plan,o.stamps,o.works,o.small);
    this.canopy=new T.Mesh(geometry(parachute()),this.scenery.paint);this.canopy.scale.setScalar(.01);this.canopy.shade=this.scenery.cast;this.canopy.layers.enable(3);this.canopy.visible=false;scene.add(this.canopy);
    this.lens=new Lens(game);if(chunks)this.lay(chunks);this.sand=new Sand(scene,light);this.notes=new Notes(scene,light);const h=game.hero;this.sand.lay(h.x,h.y,h.z,h.yaw);if(h.ride||game.world.ground(h.x,h.z,h.y)!=="sand")this.sand.left=0;
    // Coming back in the rain, the first picture is already grey and the road already wet.
    Object.assign(this.mood,town.sky.over(town.missions.now?.air));this.jobs.push(()=>this.chart.fit(this.eye.aspect));
    if(gear)this.crew();
    // The shaders write finished colour themselves, so drawing straight to the glass needs no second set.
    scene.matrixWorldAutoUpdate=true;this.renderer.outputColorSpace=T.LinearSRGBColorSpace;
  }
  // The player's own body. The finer one follows by itself.
  async body(){const p=this.people;await p.open();if(this.gone)return;await this.ready(p.group);if(this.gone)return;await this.ready(new T.InstancedMesh(this.canopy.geometry,this.scenery.plain,1));if(this.gone)return;this.crowd=new Crowd(p,this.scenery.plain);setTimeout(()=>{if(!this.gone)p.rest().catch(()=>{})},900)}
  // Every event in the simulation has a look.
  play(e:Event,game:Game){this.effects?.play(this,e,game)}
  private crew(){const [W,I,E]=gear!,{scenery}=this,rooms=new I(this.scene,this.light,scenery,this.fine,this.renderer,[scenery.group,this.sky.dome,this.sky.water,this.vehicles.group]);void this.ready(rooms.group);this.indoors=rooms;this.effects=E;this.pool=this.sky.pool();this.scene.add(this.pool);void this.ready(this.pool);this.weather=new W(this,this.town)}
  lay(chunks:Chunk[]){this.scenery.lay(chunks);this.lens.walls.add(chunks);this.lens.still=true}
  rank(level:number){this.level=level;this.light.direct.value=this.cinema.capable&&level<4?0:1}
  // Where a point of the world falls on the glass, both axes from -1 to 1.
  where(x:number,y:number,z:number){v.set(x,y,z).project(this.eye);return [v.x,v.y] as const}
  // Something new for the picture: its shaders are compiled off the glass and drawn once out of sight, so it never arrives with a jolt.
  async ready(root:T.Object3D){
    this.busy++;const r=this.renderer,left:[T.Mesh,{isReady():boolean}][]=[],end=performance.now()+9000,dot=new T.WebGLRenderTarget(4,4),stage=new T.Scene();
    root.traverse(o=>{const {material:a}=o as T.Mesh;if(!a)return;const one=o.clone(false) as T.Mesh;one.scale.setScalar(0);one.visible=true;one.frustumCulled=false;one.layers.set(0);r.compile(one,this.eye,this.scene);left.push([one,(r.properties.get(a) as {currentProgram:{isReady():boolean}}).currentProgram])});
    while(!this.gone&&left.length&&performance.now()<end){
      const i=left.findIndex(([,p])=>p.isReady());if(i<0){await new Promise(done=>setTimeout(done,8));continue}
      await this.queue.drained(400);if(this.gone)break;
      const [one]=left.splice(i,1)[0],was=r.getRenderTarget(),g=one.geometry as T.InstancedBufferGeometry,n=g.instanceCount;stage.children=[one];r.setRenderTarget(dot);if(!n)g.instanceCount=1;r.render(stage,this.eye);g.instanceCount=n;r.setRenderTarget(was);(one as T.InstancedMesh).dispose?.();
    }
    dot.dispose();this.busy--;
  }
  // Every shader is started together, and each is drawn once out of sight the moment it is ready, because Windows finishes a shader on its first draw.
  async warm(town:Town,goal?:Point,tell?:(part:number)=>void){
    const r=this.renderer,draw=r.render,end=performance.now()+6000,met=new Set<string>();let left:[T.Mesh,{isReady():boolean}][]=[];
    // Two hundred buildings share three materials, so one mesh of each kind stands in for all of them.
    const meet=(o:T.Object3D)=>{
      const {material:a,instanceColor:b}=o as T.InstancedMesh,id=a&&(a as T.Material).uuid+(b===undefined?0:b?2:1);if(!id||met.has(id))return;met.add(id);
      const one=o.clone(false) as T.Mesh;one.scale.setScalar(0);one.visible=true;one.frustumCulled=false;one.layers.set(0);r.compile(one,this.eye);left.push([one,(r.properties.get(a) as {currentProgram:{isReady():boolean}}).currentProgram]);
    };
    // What is already here goes first, so its shaders compile while the characters are made.
    this.scene.traverse(meet);r.render=s=>s.traverse(meet);this.prepare(town,goal,1/60);const shy:T.Object3D[]=[];this.scene.traverse(o=>{if(!o.visible){o.visible=true;shy.push(o)}});
    try{meet(new T.Mesh(this.canopy.geometry,this.scenery.earth));meet(this.chart.mesh);this.draw(town)}finally{r.render=draw;for(const o of shy)o.visible=false}
    const dot=new T.WebGLRenderTarget(4,4),stage=new T.Scene(),all=left.length;
    while(!this.gone&&left.length&&performance.now()<end){
      tell?.(1-left.length/all);const now=left.filter(([,p])=>p.isReady());left=left.filter(l=>!now.includes(l));
      if(now.length){stage.children=now.map(([one])=>one);r.setRenderTarget(dot);r.render(stage,this.eye);for(const [one] of now)(one as T.InstancedMesh).dispose?.()}
      if(left.length)await new Promise(done=>setTimeout(done,4));
    }
    dot.dispose();this.version++;tell?.(1);
  }
  // The first picture is finished behind the loading screen, so the first step the player takes is as smooth as the last.
  async settle(town:Town){this.draw(town);await this.queue.drained(1500)}
  // The weather, the inside of every room and the dust come after the first picture.
  send(){if(!this.weather)this.staging??=Promise.all([import("./weather"),import("./indoors"),import("./effects"),import("./doll"),import("../../../city/later"),import("./wardrobe")]).then(([a,b,c,d,,w])=>{late.Doll=d.Doll;late.clothes=w;gear=[a.Weather,b.Indoors,c];if(!this.gone)this.crew()},()=>{setTimeout(()=>{this.staging=undefined},4000)})}
  // Whatever could wait for the first picture, one piece a frame, and nothing at all in a frame that has cost more than most.
  later(spent:number){
    this.vehicles.release();
    const slow=spent>this.usual*1.4+2;this.usual+=(spent-this.usual)*.06;if(this.frame<8)return;this.send();
    if(this.queue.clear){if(!slow)this.chore();if(this.jobs.length||this.baking)this.queue.mark()}
  }
  private chore():unknown{
    const job=this.jobs.shift();if(job)return job();
    if(this.weak||!this.scenery.group.visible)return;
    // Not part of the first visit's download. Should it never arrive, the city simply stays plain.
    this.sent??=import("./bake").then(({Bake})=>{if(this.gone)return;this.bake=new Bake(this.renderer,this.light,this.small);this.baking=this.bake.steps(this.scene,this.scenery.chunks,()=>this.scenery.lit())},()=>{this.baking=null});
    if(this.baking?.next().done)this.baking=null;
    if(this.baking===null)this.scenery.wares??=import("./wares").then(({Wares})=>{if(this.gone)return;const w=new Wares(this.scenery,this.light,this.small,this.fine,this.sky.water);w.open(this.people.press,o=>this.ready(o),()=>{this.version++}).catch(e=>{if(!this.gone)console.warn(e)});return w});
  }
  // The shaders of the next step up in quality, one at a time while the last one is still on the glass. True once it can be switched on without a jolt.
  finer(){
    if(this.fit===undefined){
      this.fit=false;const {cinema,bake,scenery}=this,met=new Set<string>(),list:T.Object3D[]=Object.values(cinema.passes).map(p=>new T.Mesh(cinema.quad.geometry,p));if(bake)list.push(bake.grass);
      for(const m of [...scenery.still,...this.casters()]){const a=m.shade as T.ShaderMaterial|undefined,key=a&&JSON.stringify(a.defines)+a.vertexShader.length+!!(m as unknown as T.InstancedMesh).isInstancedMesh+!!(m as unknown as T.InstancedMesh).instanceColor;if(!key||met.has(key))continue;met.add(key);const one=m.clone(false);one.material=a!;list.push(one)}
      void (async()=>{for(const o of list)await this.ready(o);this.fit=true})();
    }
    return this.fit;
  }
  size(w:number,h:number,ratio:number){this.w=Math.max(2,Math.round(w*ratio));this.h=Math.max(2,Math.round(h*ratio));this.renderer.setPixelRatio(1);this.renderer.setSize(this.w,this.h,false);if(Math.abs(this.eye.aspect-w/h)>.05)this.lens.still=true;this.eye.aspect=w/h;this.talk.low=760/h}
  knock(strong:number,weak:number,ms:number,shake=strong){this.lens.hit(shake);if(strong+weak>this.beat.strong+this.beat.weak)this.beat={strong,weak,ms}}
  behind(yaw:number){Object.assign(this.lens,{yaw,hold:0,still:true})}
  // The aircraft over the bay tows the name of the place.
  tow(game:Game,time:number){
    const w=3.72-time*.11,x=222+Math.cos(w)*116,z=-190+Math.sin(w)*230,yaw=Math.atan2(Math.sin(w)*116,-Math.cos(w)*230),y=25+Math.sin(time*.4)*1.2;
    this.vehicles.extra("tow","plane",m.compose(v.set(x,y,z),q.setFromEuler(e.set(0,yaw,-.12,"YXZ")),one),"#f0483e",time);
    const s=this.scenery;s.kite.position.set(x-Math.sin(yaw)*19.5,y+1.2,z-Math.cos(yaw)*19.5);s.kite.rotation.set(0,yaw-Math.PI/2,0);
    s.shout("PORT 510");
  }
  mood={wet:0,rain:0,fog:0};
  prepare(town:Town,goal:Point&{y?:number}|undefined,dt:number,moved=false){
    const {game,missions,games}=town,{indoors,scenery,sky}=this,{eye,lens,light,vehicles}=this,h=game.hero,c=game.riding;this.time+=dt;this.frame++;light.time.value=this.time;
    // Loading, and the first seconds of anything new, say nothing about how fast this machine is.
    this.unrest=this.time<14&&(this.jobs.length>0||!!this.baking)?3:Math.max(0,this.unrest-dt);
    // Out of the door the city goes, and only what is in the room is left.
    if(indoors?.set(town.room)){this.version++;lens.still=true;const out=!town.room;scenery.group.visible=sky.water.visible=out;sky.dome.visible=out||indoors.open;this.scene.background=out||indoors.open?null:night;for(const b of this.talk.pool)b.until=0}
    indoors?.tags(town.school.drums);
    this.hour=town.sky.hour;const {mood}=this,air=town.sky.over(missions.now?.air);for(const k of ["wet","rain","fog"] as const)mood[k]+=(air[k]-mood[k])*(1-Math.exp(-dt*(k==="wet"?.12:.25)));
    const inside=!!town.room&&!indoors?.open,hour=this.hour,grey=town.room?0:Math.max(Math.min(1,mood.rain*2.5),mood.wet*.45,mood.fog*.8),day=daylight(light,hour,{cover:mix(.03,1,grey),sea:true}),u=this.sky.uniforms;
    indoors?.shine();u.trueSun.value.copy(day.real);const wet=h.state==="swim"&&!town.room;u.swimmer.value.set(h.x,h.z,wet?.62:0);if(this.pool){this.pool.visible=wet;this.pool.position.x=h.x;this.pool.position.z=h.z}u.cover.value=mix(.17,1,grey);u.night.value=day.nightly*(1-grey);u.rush.value=this.look.speed;light.haze.value=inside?0:mix(.34,.7,grey);light.wet.value=town.room?0:mood.wet;light.murk.value.z=town.room?0:mood.fog;light.murk.value.w=town.room?0:mood.rain;
    // At night low cloud and fog hold the glow of the city.
    if(grey)light.mist.value.lerp(m0.setRGB(.034+.075*mood.fog,.031+.082*mood.fog,.044+.1*mood.fog),grey*day.nightly*.9);
    // A low sun sets the edge of the sky alight and leaves the top of it deep.
    const gold=day.golden**2*(1-grey);if(gold&&!inside){light.mist.value.lerp(m0.setRGB(.82,.43,.41),gold*.7);light.zenith.value.lerp(m0.setRGB(.09,.17,.46),gold*.6);light.glow.value.multiplyScalar(1+gold*.75)}
    if(town.bowl)lens.watch(town.bowl,game,dt,eye.aspect,this.calm);else lens.update(game,dt,eye.aspect,this.calm,inside?town.room:undefined);
    // From inside a wall you see out of it.
    this.scenery.paint.side=lens.inside?T.FrontSide:T.DoubleSide;
    const k=lens.shake*lens.shake,t=this.time*41;eye.position.set(lens.x+Math.sin(t)*k*.16,lens.y+Math.sin(t*1.3+2)*k*.18,lens.z+Math.cos(t*.9)*k*.16);
    eye.rotation.set(-lens.pitch+Math.sin(t*1.1)*k*.012,lens.yaw+Math.PI+Math.cos(t*.8)*k*.012,lens.roll,"YXZ");eye.fov=lens.fov;eye.near=lens.near;eye.updateProjectionMatrix();eye.updateMatrixWorld();
    this.sky.dome.position.copy(eye.position);light.eye.value.copy(eye.position);light.subject.value.set(h.x,h.y+1,h.z,1);
    fwd.set(Math.sin(lens.yaw),0,Math.cos(lens.yaw));
    this.sand.update(dt,moved);this.notes.update(game.drops,game.time,this.time);
    vehicles.begin(this.time);if(!town.room||indoors?.open){if(!town.room)this.tow(game,this.time);vehicles.update(game,eye,dt,this.time,this.calm,day.nightly,mood.wet,this.level)}vehicles.end();this.crowd?.update(town,eye,dt,this.time,this.calm,vehicles.frames,Math.hypot(lens.x-h.x,lens.y-h.y-1,lens.z-h.z)>.85);this.weather?.update(town,day.nightly,dt);
    for(const l of game.loose)if(l.spin)this.spin.set(l.at,(this.spin.get(l.at)??0)+l.spin*dt*.4);
    if(!town.room){this.scenery.update(town,this.time,dt,this.calm);if(this.scenery.fell(game)){if(!this.small)this.version++;if(this.bake?.ready)this.bake.lamps(this.scenery.lit())}}this.bake?.ease(dt);this.scenery.sift(game,eye,this.spin);if(this.bake)this.bake.grass.visible=this.level<3&&!town.room&&this.bake.lawn(game.plan,eye.position.x,eye.position.z);
    this.effects?.trails(this,game,dt);this.air.step(dt);this.talk.update(this.time,eye,game.world);const pin=town.room?undefined:this.chart.pin;if(town.bowl)this.guide.lane(town.bowl,h.y);else this.guide.update(game,missions.trail,!!town.room,pin??goal,!!pin,eye);
    this.chart.know(games.best);this.chart.update(game,goal,eye,dt,this.time,this.calm);
    // Headlights once it is dark enough to want them.
    this.beams(game,day.nightly>.1&&!town.room?day.nightly:0);
    if(games.cops.length&&!this.calm){const o=games.cops[Math.floor(this.time*2)%games.cops.length],on=Math.floor(this.time*9)%2;this.air.add({x:o.x+(on?.3:-.3)*Math.cos(o.yaw),y:o.y+1.95,z:o.z-(on?.3:-.3)*Math.sin(o.yaw),vx:o.vx,vz:o.vz,life:.12,size:.75,color:on?"#ff3b3b":"#3b7bff",alpha:.6,glow:1,drag:0})}
    this.sail(game,dt,!!town.room);
    // The numbers live on the plate you drive.
    const text=games.text;this.plate.mesh.visible=!!vehicles.plated;
    if(c&&vehicles.plated){
      this.plate.mesh.matrixAutoUpdate=false;this.plate.mesh.matrix.copy(vehicles.badge);this.plate.mesh.matrixWorldNeedsUpdate=true;
      this.plate.set(text||Math.round(Math.hypot(speed(c),c.model==="plane"?c.vy:0)*3.6)+" KM/H");
    }
    const l=this.look,fast=c?clamp((speed(c)/specs[c.model].top-.62)/.5):0;l.speed+=((this.calm?0:fast*.3)-l.speed)*Math.min(1,dt*4);this.loss=Math.max(0,this.loss-dt);l.mute=Math.min(1,this.loss*2.2);l.sun=day.up>.02?day.real:undefined;l.bloom=mix(.42,.78,day.nightly)+.3*light.murk.value.z*day.nightly;l.shaft.set(.13,.085,.045).multiplyScalar(day.golden*.8+.15);if(inside){l.sun=undefined;l.bloom=.5;l.shaft.set(0,0,0)}
    return day;
  }
  // Yours first, then the nearest cars that somebody drives and that shine on anything in sight.
  private beams(game:Game,night:number){
    const {light,eye,lit}=this,own=game.riding,most=this.level>2?1:this.small?2:BEAMS;lit.clear();let n=0;
    if(night){
      const near:[Game["cars"][number],number][]=[];for(const o of game.cars){if(o!==own&&(!o.driver||o.harm>1.2)||o.sunk||specs[o.model].kind==="boat"||specs[o.model].kind==="plane"&&o!==own)continue;const x=o.x+Math.sin(o.yaw)*12-eye.position.x,z=o.z+Math.cos(o.yaw)*12-eye.position.z,d=Math.hypot(x,z);if(o===own||d<60&&x*fwd.x+z*fwd.z>-6)near.push([o,o===own?-1:d])}
      near.sort((a,b)=>a[1]-b[1]);
      for(const [o,d] of near.slice(0,most)){
        // Lamps that were smashed light nothing. Further off a beam fades, so that none jumps on.
        const nose=specs[o.model].spots.at(-1)!+.5,s=Math.sin(o.yaw),c=Math.cos(o.yaw),dim=o===own?1:clamp((60-d)/20),broke=(o.dents??[]).filter(q=>q[2]>nose*.7&&q[3]>.2).length;
        const w=night*1.5*dim*Math.max(.12,1-broke*.32);if(w<.01)continue;light.beam.value[n].set(o.x+s*nose,o.y+.78,o.z+c*nose,w);light.beamDir.value[n].set(s,-Math.sin(o.pitch)*.9-.012,c).normalize();lit.add(o.id);n++;
      }
    }
    for(;n<BEAMS;n++)light.beam.value[n].w=0;
  }
  draw({game,room}:Town){
    const r=this.renderer,h=game.hero,l=this.look,{indoors}=this;r.info.reset();
    // Nobody sees a room before it has arrived.
    if(room&&!indoors){r.setRenderTarget(null);r.clear();return}focus.set(h.x,Math.max(0,h.y),h.z);ahead.copy(fwd);
    this.shadows.draw(this.scene,focus,ahead,room?indoors!.casters:this.scenery.still,this.casters(),this.version,this.level<3,h.y,room?indoors!.open?30:13:0);
    this.vehicles.reflect(r,this.scene,this.vehicles.stand(focus),[this.people.group,this.air.mesh,this.guide.marks,this.plate.mesh],!room&&this.level<3&&(!this.small||this.level<2),this.light.direct);
    if(this.light.direct.value>.5){r.setRenderTarget(null);r.render(this.scene,this.eye)}
    else{this.light.blend.value=this.level>1?.5:.03;l.occlude=this.level<2?1:0;this.cinema.render(this.scene,this.eye,this.w,this.h,l,this.level>3?0:this.level>1?Math.min(2,this.samples):this.samples,this.time)}
    // Words and the map go on last, where no glow or sun can wash them out.
    r.autoClear=false;r.setRenderTarget(null);r.render(this.chart.up<.01?this.talk.scene:this.chart.scene,this.eye);r.autoClear=true;
  }
  // The canopy snaps open above him, breathes on the way down, and drops ahead of him when he lands. It lies there until he is well away.
  sail(game:Game,dt:number,away:boolean){
    const {canopy:o}=this,h=game.hero;if(h.state==="chute"){this.full=o.visible&&this.full>0?Math.min(1,this.full+dt*1.5):.01;const u=1-this.full,k=1-u*u*u*Math.cos(u*7),b=1+Math.sin(this.time*2.3)*.012;o.visible=true;o.position.set(h.x,h.y+2.1,h.z);o.rotation.set(clamp(Math.hypot(h.vx,h.vz)*.018,0,.24),h.yaw,Math.sin(this.time*1.6)*.05,"YXZ");o.scale.set(.01*(.2+.8*k)*b,.01*(1.3-.3*k),.01*(.2+.8*k)*b);return}
    if(!o.visible)return;if(away||Math.hypot(o.position.x-h.x,o.position.z-h.z)>70){o.visible=false;this.full=0;return}
    if(this.full>0){this.full=Math.max(0,this.full-dt*.8);const u=this.full,k=u*u*(3-2*u),p=o.position;p.x+=Math.sin(o.rotation.y)*dt*9*u;p.z+=Math.cos(o.rotation.y)*dt*9*u;const y=Math.max(0,game.world.floor(p.x,p.z,h.y+.5));p.y+=(y+k*2-p.y)*(1-Math.exp(-dt*6));o.scale.y=.01*(.05+.95*k);o.rotation.x*=1-dt*3;o.rotation.z*=1-dt*3}
  }
  *casters():Generator<Caster>{yield* this.scenery.moving;for(const f of this.scenery.fields)yield f.seen as unknown as Caster;if(this.crowd)yield* this.people.casters;yield this.canopy as Caster}
  dispose(){this.gone=true;this.weather?.dispose();this.scenery.dispose();this.vehicles.dispose();this.crowd?.dispose();this.people.dispose();this.guide.dispose();this.talk.dispose();this.plate.dispose();this.indoors?.dispose();this.chart.dispose();this.sand.dispose();this.notes.dispose();this.air.dispose();this.cinema.dispose();this.shadows.dispose();this.bake?.dispose();this.renderer.dispose()}
}
const q=new T.Quaternion(),e=new T.Euler(),one=new T.Vector3(1,1,1);
// Sixteen gores, each blown out between its seams, with a vent at the top and a line from every other seam.
function parachute(){
  const k=new Mesh(),n=16,m=4,r=3.1,p=(i:number,a:number):[number,number,number]=>{const t=i/n/m*Math.PI*2,out=Math.abs(Math.sin(i/m*Math.PI)),q=Math.sin(a)*r*(1+out*.07*Math.min(1,a*1.4));return [Math.sin(t)*q*1.18,1.6+Math.cos(a)*r*.78-out*.16*Math.max(0,a-1)*3,Math.cos(t)*q*.86]};
  for(let i=0;i<n*m;i++){const c=(i/m|0)%2?"#f2543a":"#f6ead2";for(let j=0;j<8;j++)k.quad(p(i,.07+(j+1)*.158),p(i+1,.07+(j+1)*.158),p(i+1,.07+j*.158),p(i,.07+j*.158),c,1);if(i%(m*2)===0)k.rod(p(i,1.33),[i<n*m/2?.25:-.25,-.3,0],.012,"#fff7e8",3)}
  return k.build();
}
