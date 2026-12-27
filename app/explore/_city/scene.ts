import * as T from "./engine";
import type { Event,Game } from "../../../city/game";
import { shore } from "../../../city/land";
import type { Prop } from "../../../city/plan";
import { specs,speed } from "../../../city/ride";
import type { Chunk } from "../../../city/shape";
import { clamp,mix,type Point } from "../../../city/spatial";
import { van } from "../../../city/transport";
import type { Town } from "../../../city/town";
import { Mesh } from "../../../city/mesh";
import { Cinema,emulated,look } from "./engine";
import type { Bake } from "./bake";
import type { Canopy,Skids } from "./effects";
import type { Foam } from "./foam";
import { Particles } from "./engine";
import { Chart,type Stamps } from "./chart";
import { BEAMS,Shadows,daylight,lightRig,type Caster } from "./daylight";
import { cityRig } from "./facade";
import type { Guide } from "./guide";
import type { Indoors } from "./indoors";
import { later,Lens } from "./lens";
import { Talk } from "./lettering";
import { Crowd } from "./folk";
import { late,People } from "./people";
import { Queue } from "./queue";
import { geometry,mirrorRig } from "./rig";
import { Scenery,coastMap } from "./scenery";
import { Notes,Sand } from "./sand";
import { heavens } from "./sky";
import { Vehicles } from "./vehicles";
import type { Weather } from "./weather";

const m=new T.Matrix4(),v=new T.Vector3(),fwd=new T.Vector3(),focus=new T.Vector3(),ahead=new T.Vector3();
const m0=new T.Color(),night=new T.Color(.01,.013,.03);
// Once fetched, the weather, the rooms and the dust are there from the first frame, also after the graphics card has let go of the picture.
let gear:[typeof Weather,typeof Indoors,typeof import("./effects")]|undefined;
export type Options={small:boolean;fine:boolean;calm:boolean;stamps:Stamps;works:{title:string;x:number;z:number}[];level:number};
export type Beat={strong:number;weak:number;ms:number};
export class Scene {
  lit=new Set<string>();gone=false;aside=0;town:Town;renderer:T.WebGLRenderer;scene=new T.Scene();eye=new T.PerspectiveCamera(58,1.6,.22,1900);light={...lightRig(),...mirrorRig(),...cityRig()};sky:ReturnType<typeof heavens>;cinema:Cinema;shadows:Shadows;scenery:Scenery;vehicles:Vehicles;people:People;crowd?:Crowd;guide?:Guide;talk:Talk;air:Particles;skids?:Skids;foam?:Foam;chart:Chart;lens:Lens;sand:Sand;notes:Notes;indoors?:Indoors;
  canopy?:Canopy;bit:T.BufferGeometry;look=look();hour=17.6;time=0;w=1;h=1;samples=4;version=1;place?:number;small:boolean;calm:boolean;spin=new Map<Prop,number>();steps=0;loss=0;dark=0;weather?:Weather;staging?:Promise<void>;effects?:typeof import("./effects");stop=0;beat:Beat={strong:0,weak:0,ms:0};level=0;frame=0;unrest=3;rode?:string;bump=-9;booms:{t:number;x:number;y:number;z:number;n:number}[]=[];
  jobs:(()=>unknown)[]=[];weak:boolean;fine:boolean;bake?:Bake;baking?:Generator|null;sent?:Promise<void>;queue:Queue;busy=0;usual=8;fit?:boolean;
  constructor(canvas:HTMLCanvasElement,context:WebGL2RenderingContext,town:Town,chunks:Chunk[]|undefined,o:Options){
    const {game}=this.town=town;this.small=o.small;this.calm=o.calm;this.level=o.level;this.fine=o.fine;this.weak=emulated(context);
    this.queue=new Queue(context);this.renderer=new T.WebGLRenderer({canvas,context,alpha:false,antialias:false});this.renderer.info.autoReset=false;this.renderer.capabilities.getMaxAnisotropy();this.renderer.debug.checkShaderErrors=process.env.NODE_ENV!=="production"||location.search.includes("qa");
    const {light,scene}=this;light.haze.value=.34;light.wind.value=.42;
    this.sky=heavens(light,o.fine,coastMap(game.plan.stock!.coast));scene.add(this.sky.dome,this.sky.water);
    this.cinema=new Cinema(this.renderer,o.small,light);this.shadows=new Shadows(this.renderer,light,o.small);light.direct.value=this.cinema.capable&&o.level<5?0:1;
    this.scenery=new Scenery(scene,light,game.plan,o.small,o.fine);this.vehicles=new Vehicles(scene,light,game,o.small,o.fine);this.people=new People(scene,light,this.renderer,o.small,o.fine);this.people.ready=o=>this.ready(o);
    this.air=new Particles(scene,light,o.small?260:620);this.talk=new Talk(9);
    this.chart=new Chart(light,game.plan,o.stamps,o.works,o.small);
    const bit=new Mesh();bit.quad([0,0,0],[1,0,0],[1,1,0],[0,1,0],"#fff",1);this.bit=geometry(bit.build());
    this.lens=new Lens(game);if(chunks)this.lay(chunks);this.sand=new Sand(scene,light);this.notes=new Notes(scene,light);const h=game.hero;this.sand.lay(h.x,h.y,h.z,h.yaw);if(h.ride||game.world.ground(h.x,h.z,h.y)!=="sand")this.sand.left=0;
    this.jobs.push(()=>this.chart.fit(this.eye.aspect));
    if(gear)this.crew();
    // The shaders write finished colour themselves, so drawing straight to the glass needs no second set.
    scene.matrixWorldAutoUpdate=true;this.renderer.outputColorSpace=T.LinearSRGBColorSpace;
  }
  // The player's own body. The finer one follows by itself.
  async body(){const p=this.people;await p.open();if(this.gone)return;await this.ready(p.group);if(this.gone)return;await this.ready(new T.InstancedMesh(this.bit,this.scenery.plain,1));if(this.gone)return;this.crowd=new Crowd(p,this.scenery.plain);setTimeout(()=>{if(!this.gone)p.rest().catch(()=>{})},900)}
  // Every event in the simulation has a look.
  play(e:Event,game:Game){this.effects?.play(this,e,game)}
  private crew(){const [W,I,E]=gear!,{scenery}=this,rooms=new I(this.scene,this.light,scenery,this.fine,this.renderer,[scenery.group,scenery.loose,this.sky.dome,this.sky.water]);void this.ready(rooms.group);this.indoors=rooms;this.effects=E;this.canopy=new E.Canopy(scenery);this.scene.add(this.canopy.mesh);this.guide=new E.Guide(this.light);this.skids=new E.Skids(this.light.time);for(const o of [this.guide.marks,this.guide.flare,this.skids.mesh])void this.ready(o).then(()=>{if(!this.gone)this.scene.add(o)});this.foam=new E.Foam(this,this.town.game);this.weather=new W(this,this.town)}
  lay(chunks:Chunk[]){this.scenery.lay(chunks);this.lens.walls.add(chunks).add(this.scenery.sets.splice(0));this.lens.still=true}
  rank(level:number){this.level=level;this.plainly(false)}
  // Without the film behind it the picture has no haze and no glow. It goes there at once when a machine needs it, and comes back only where the view changes anyway.
  private plainly(cut:boolean){const to=this.cinema.capable&&this.level<5?0:1;if(to||cut)this.light.direct.value=to}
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
    try{meet(new T.Mesh(this.bit,this.scenery.earth));meet(this.chart.mesh);this.draw(town)}finally{r.render=draw;for(const o of shy)o.visible=false}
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
  // Everybody and everything near by is on the glass.
  get whole(){return this.vehicles.open&&this.vehicles.short<this.vehicles.now&&!!this.crowd?.here}
  // The weather, the inside of every room and the dust come after the first picture.
  send(){if(!this.weather)this.staging??=van.turn(0,()=>Promise.all([import("./weather"),import("./indoors"),import("./effects"),import("./doll"),import("../../../city/later"),import("./wardrobe")])).then(([a,b,c,d,,w])=>{late.Doll=d.Doll;late.clothes=w;gear=[a.Weather,b.Indoors,c];if(!this.gone)this.crew()},()=>{setTimeout(()=>{this.staging=undefined},4000)})}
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
  // The aircraft over the bay tows the name of the place, and stays home after dark.
  tow(game:Game,time:number,home:boolean){
    this.scenery.kite.visible=!home;if(home)return;
    const w=3.72-time*.11,x=222+Math.cos(w)*116,z=-190+Math.sin(w)*230,yaw=Math.atan2(Math.sin(w)*116,-Math.cos(w)*230),y=25+Math.sin(time*.4)*1.2;
    this.vehicles.extra("tow","plane",m.compose(v.set(x,y,z),q.setFromEuler(e.set(0,yaw,-.12,"YXZ")),one),"#f0483e",time);
    const s=this.scenery;s.kite.position.set(x-Math.sin(yaw)*19.5,y+1.2,z-Math.cos(yaw)*19.5);s.kite.rotation.set(0,yaw-Math.PI/2,0);
    s.shout("PORT 510");
  }
  mood={wet:0,rain:0,fog:0,grey:0};
  prepare(town:Town,goal:Point&{y?:number}|undefined,dt:number,moved=false){
    const {game,missions,games}=town,{indoors,scenery,sky}=this,{eye,lens,light,vehicles}=this,h=game.hero,c=game.riding;this.time+=dt;this.frame++;light.time.value=this.time;
    // Loading, and the first seconds of anything new, say nothing about how fast this machine is.
    this.unrest=this.time<14&&(this.jobs.length>0||!!this.baking)?3:Math.max(0,this.unrest-dt);
    // Out of the door the city goes, and only what is in the room is left.
    if(indoors?.set(town.room,game)){this.version++;lens.still=true;const out=!town.room;scenery.group.visible=sky.water.visible=out;sky.dome.visible=out||indoors.open;this.scene.background=out||indoors.open?null:night;for(const b of this.talk.pool)b.until=0}
    this.hour=town.sky.hour;const mood=Object.assign(this.mood,town.sky.now);
    const inside=!!town.room&&!indoors?.open,hour=this.hour,peek=!!indoors&&!!town.lift?.up&&town.lift.time>2.5&&indoors.cabin.seen!==town.lift,shut=peek?undefined:town.room,grey=shut?0:mood.grey,day=daylight(light,hour,{cover:mix(.03,1,grey),sea:true}),u=this.sky.uniforms;
    u.trueSun.value.copy(day.real);u.cover.value=mix(.17,1,grey);u.night.value=day.nightly*(1-grey);this.dark=day.nightly;u.rush.value=this.look.speed;light.haze.value=shut&&inside?0:mix(.34,.7,grey);light.wet.value=shut?0:mood.wet;light.murk.value.z=shut?0:mood.fog;light.murk.value.w=shut?0:mood.rain;
    // At night low cloud and fog hold the glow of the city.
    if(grey)light.mist.value.lerp(m0.setRGB(.034+.075*mood.fog,.031+.082*mood.fog,.044+.1*mood.fog),grey*day.nightly*.9);
    // A low sun sets the edge of the sky alight and leaves the top of it deep.
    const gold=day.golden**2*(1-grey);if(gold&&!inside){light.mist.value.lerp(m0.setRGB(.82,.43,.41),gold*.7);light.zenith.value.lerp(m0.setRGB(.09,.17,.46),gold*.6);light.glow.value.multiplyScalar(1+gold*.75)}
    if(town.lift)indoors?.ride(town.lift);indoors?.shine();
    if(town.bowl&&later.watch)later.watch(lens,town.bowl,game,dt,eye.aspect,this.calm);else{lens.chat=!!town.menu;lens.update(game,dt,eye.aspect,this.calm,inside?town.room:undefined)}
    // From inside a wall you see out of it.
    this.scenery.paint.side=lens.inside?T.FrontSide:T.DoubleSide;
    const k=lens.shake*lens.shake,t=this.time*41;eye.position.set(lens.x+Math.sin(t)*k*.16,lens.y+Math.sin(t*1.3+2)*k*.18,lens.z+Math.cos(t*.9)*k*.16);
    eye.rotation.set(-lens.pitch+Math.sin(t*1.1)*k*.012,lens.yaw+Math.PI+Math.cos(t*.8)*k*.012,lens.roll,"YXZ");eye.fov=lens.fov;eye.near=lens.near;
    // A panel at the side leaves him and whoever he deals with in the middle of what is left of the picture.
    this.aside=mix((town.menu&&eye.aspect>1?eye.aspect>1.9?.23:.12:0),this.aside,this.calm?0:Math.exp(-dt*7));if(this.aside>.002)eye.setViewOffset(eye.aspect,1,eye.aspect*this.aside,0,eye.aspect,1);else eye.clearViewOffset();eye.updateMatrixWorld();
    this.sky.dome.position.copy(eye.position);light.eye.value.copy(eye.position);light.subject.value.set(h.x,h.y+1,h.z,1);const b=lens.back;light.wall.value.w=0;if(b){light.wall.value.set(b.nx,b.nz,b.at,1);light.plot.value.set(b.x,b.z,b.half,b.y)}
    fwd.set(Math.sin(lens.yaw),0,Math.cos(lens.yaw));
    this.sand.update(dt,moved);this.notes.update(game.drops,game.time,this.time);
    const flat=town.room?undefined:this.scenery.better?.sea?.lift(this,game,dt,this.calm);
    this.people.casts.get("max")?.into(!town.room&&h.state!=="ride"&&h.y<.02&&shore(h.x,h.z)<2?this.scenery.better?.sea?.crest(this,h.x,h.z)??0:undefined);
    vehicles.begin(this.time);if(!town.room||indoors?.open){if(!town.room)this.tow(game,this.time,day.nightly>.6);vehicles.update(game,eye,dt,this.time,this.calm,day.nightly,mood.wet,this.level)}else indoors?.hangar(vehicles,this.time);if(town.school.soon)vehicles.expect("hatch",this.time);vehicles.end();this.crowd?.update(town,eye,dt,this.time,this.calm,vehicles.frames,Math.hypot(lens.x-h.x,lens.y-h.y-1,lens.z-h.z)>.85);this.weather?.update(town,day.nightly,dt);
    for(const l of game.loose)if(l.spin)this.spin.set(l.at,(this.spin.get(l.at)??0)+l.spin*dt*.4);
    if(!town.room){this.scenery.update(town,this.time,dt,this.calm);if(this.scenery.fell(game)){if(!this.small)this.version++;if(this.bake?.ready)this.bake.lamps(this.scenery.lit())}}else this.scenery.better?.ease(9,h);this.bake?.ease(dt);this.scenery.sift(game,eye,this.spin);if(this.bake)this.bake.grass.visible=this.level<3&&!town.room&&this.bake.lawn(game.plan,eye.position.x,eye.position.z);
    this.effects?.trails(this,game,dt);flat?.();this.air.step(dt);this.talk.update(this.time,eye,game.world);const pin=town.room?undefined:this.chart.pin;if(town.bowl)this.guide?.lane(town.bowl,h.y);else this.guide?.update(game,missions.trail,!!town.room,pin??goal,!!pin,eye);
    this.chart.know(games.best);this.chart.update(game,goal,eye,dt,this.time,this.calm);
    // Headlights once it is dark enough to want them.
    this.beams(game,day.nightly>.1&&!town.room?day.nightly:0);
    if(games.cops.length&&!this.calm){const on=Math.floor(this.time*9)%2,dark=day.nightly;for(const o of games.cops)for(const size of dark>.3?[.11,.42]:[.11])this.air.add({x:o.x+(on?.3:-.3)*Math.cos(o.yaw),y:o.y+1.95,z:o.z-(on?.3:-.3)*Math.sin(o.yaw),vx:o.vx,vz:o.vz,life:.05,size,color:on?"#ff2b2b":"#2b6bff",alpha:size>.2?.07*dark:.8,glow:1,drag:0})}
    this.canopy?.update(game,dt,this.time,!!town.room);
    const l=this.look,fast=c?clamp((speed(c)/specs[c.model].top-.62)/.5):0;l.speed+=((this.calm?0:fast*.3)-l.speed)*Math.min(1,dt*4);this.loss=Math.max(0,this.loss-dt);l.mute=Math.min(1,this.loss*2.2);l.sun=day.up>.02?day.real:undefined;l.bloom=mix(.42,.78,day.nightly)+.3*light.murk.value.z*day.nightly;l.shaft.set(.13,.085,.045).multiplyScalar(day.golden*.25+.1);if(inside){l.sun=undefined;l.bloom=.5;l.shaft.set(0,0,0)}
    return day;
  }
  // Yours first, then the nearest cars that somebody drives and that shine on anything in sight.
  private beams(game:Game,night:number){
    const {light,eye,lit}=this,own=game.riding,most=this.level>2?1:this.small?2:BEAMS;lit.clear();let n=0;
    if(night){
      const near:[Game["cars"][number],number][]=[];for(const o of game.cars){if(o!==own&&(!o.driver||o.harm>1.2)||o.sunk||specs[o.model].kind==="boat"||specs[o.model].kind==="plane"&&o!==own)continue;const x=o.x+Math.sin(o.yaw)*12-eye.position.x,z=o.z+Math.cos(o.yaw)*12-eye.position.z,d=Math.hypot(x,z);if(o===own||d<60&&x*fwd.x+z*fwd.z>-6)near.push([o,o===own?-1:d])}
      near.sort((a,b)=>a[1]-b[1]);
      for(const [o,d] of near.slice(0,most)){
        // Lamps that were smashed light nothing. Further off a beam fades, so that none jumps on. You only ever see yours from behind, where it needs to be stronger to read.
        const nose=specs[o.model].spots.at(-1)!+.5,s=Math.sin(o.yaw),c=Math.cos(o.yaw),dim=o===own?1:clamp((60-d)/20),broke=(o.dents??[]).filter(q=>q[2]>nose*.7&&q[3]>.2).length;
        // Somebody close behind shines on his boot, not through it onto the road ahead.
        const ax=own&&o!==own?own.x-o.x:0,az=own&&o!==own?own.z-o.z:0,gap=Math.hypot(ax,az),hid=gap>0&&gap<26&&(ax*s+az*c)/gap>.94?.2:1;
        const w=night*2.6*dim*hid*Math.max(.12,1-broke*.32);if(w<.01)continue;light.beam.value[n].set(o.x+s*nose,o.y+.78,o.z+c*nose,w);light.beamDir.value[n].set(s,-Math.sin(o.pitch)*.9-.012,c).normalize();lit.add(o.id);n++;
      }
    }
    for(;n<BEAMS;n++)light.beam.value[n].w=0;
  }
  draw({game,room}:Town){
    const r=this.renderer,h=game.hero,l=this.look,{indoors}=this;r.info.reset();
    // Nobody sees a room before it has arrived.
    if(room&&!indoors){r.setRenderTarget(null);r.clear();return}focus.set(h.x,Math.max(0,h.y),h.z);ahead.copy(fwd);
    // From far up a real shadow has blurred away long before it lands.
    this.shadows.draw(this.scene,focus,ahead,room?indoors!.casters:this.scenery.still,!room&&h.y-game.world.floor(h.x,h.z,h.y)>45?undefined:this.casters(),this.version,this.level,h.y,room?indoors!.open?30:13:0);
    this.vehicles.reflect(r,this.scene,this.vehicles.stand(focus),[this.people.group,this.air.mesh,...this.guide?[this.guide.marks]:[]],!room&&this.level<3&&(!this.small||this.level<2),this.light.direct);
    const place=room?.door.id;if(place!==this.place||this.chart.up>.9){this.place=place;this.plainly(true)}
    if(room)indoors!.glass.draw(r,this.scene,this.eye,this.w,this.h);
    const many=this.level>(this.small?4:3)?1:Math.min(this.level>1?2:4,this.samples);this.light.grit.value=this.light.direct.value>.5?1:1/Math.max(1,many);if(this.light.direct.value>.5){r.setRenderTarget(null);r.render(this.scene,this.eye)}
    else{this.light.blend.value=this.level>1?.5:.03;l.occlude=this.level<2?.62:0;this.cinema.render(this.scene,this.eye,this.w,this.h,l,many>1?many:0,this.time)}
    // Words and the map go on last, where no glow or sun can wash them out.
    r.autoClear=false;r.setRenderTarget(null);r.render(this.chart.up<.01?this.talk.scene:this.chart.scene,this.eye);r.autoClear=true;
  }
  *casters():Generator<Caster>{yield* this.scenery.moving;for(const f of this.scenery.fields)yield f.seen as unknown as Caster;if(this.crowd)yield* this.people.casters;if(this.canopy)yield this.canopy.mesh as Caster}
  dispose(){this.gone=true;this.weather?.dispose();this.foam?.dispose();this.scenery.dispose();this.vehicles.dispose();this.crowd?.dispose();this.people.dispose();this.guide?.dispose();this.talk.dispose();this.indoors?.dispose();this.chart.dispose();this.sand.dispose();this.notes.dispose();this.air.dispose();this.cinema.dispose();this.shadows.dispose();this.bake?.dispose();this.renderer.dispose()}
}
const q=new T.Quaternion(),e=new T.Euler(),one=new T.Vector3(1,1,1);
