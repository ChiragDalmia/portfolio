import * as T from "three";
import type { Actor,Event,Game } from "../../../city/game";
import { cellSize,north,nx,shore,west } from "../../../city/land";
import type { ModelData } from "../../../city/model";
import type { Prop } from "../../../city/plan";
import { axes,specs,speed } from "../../../city/ride";
import type { Chunk } from "../../../city/shape";
import { lead } from "../../../city/story";
import { clamp,mix,type Point,wrap } from "../../../city/spatial";
import type { Town } from "../../../city/town";
import { Mesh } from "../../../city/mesh";
import { Cinema,emulated,look } from "../cinema";
import type { Look } from "../../../city/film";
import type { Bake } from "./bake";
import { Particles } from "../particles";
import { Chart,type Stamps } from "./chart";
import { Shadows,daylight,lightRig,type Caster } from "./daylight";
import { cityRig } from "./facade";
import { Guide } from "./guide";
import { Indoors } from "./indoors";
import { Lens,Walls } from "./lens";
import { Plate,Talk } from "./lettering";
import { Players,flame } from "./players";
import { geometry,mirrorRig,type Light } from "./rig";
import { Scenery,coastMap } from "./scenery";
import { Notes,Sand } from "./sand";
import { common } from "./shading";
import { heavens } from "./sky";
import type { Stage } from "./stage";
import type { Weather } from "./weather";

const m=new T.Matrix4(),v=new T.Vector3(),fwd=new T.Vector3(),focus=new T.Vector3(),ahead=new T.Vector3();
const words={punch:["POW!","BAM!","WHAP!"],crash:["CRUNCH!","KRASH!","WHAM!"],hit:["OOF!","BONK!"]};
const m0=new T.Color(),night=new T.Color(.01,.013,.03),cast=new Set(["zip",...Object.keys(lead)]);
const inks=["#ffd23f","#ff7a5c","#5fe3ff"];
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
// Sand, grass and earth throw up dust. Squares, yards, car parks and anything built are as hard as the road.
const loose=new Set([0,3,5]),soft=({world,plan}:Game,x:number,y:number,z:number)=>!world.road(x,z)&&y-world.land(x,z)<.2&&loose.has(plan.zone[Math.floor((z-north)/cellSize)*nx+Math.floor((x-west)/cellSize)]);
// Once fetched, the crew's gear is there from the first frame, also after the graphics card has let go of the picture.
let gear:[typeof Stage,typeof Weather]|undefined;
export type Options={small:boolean;fine:boolean;calm:boolean;stamps:Stamps;works:{title:string;x:number;z:number}[];level:number};
export type Beat={strong:number;weak:number;ms:number};
export class Scene {
  gone=false;town:Town;renderer:T.WebGLRenderer;scene=new T.Scene();eye=new T.PerspectiveCamera(58,1.6,.22,1900);light={...lightRig(),...mirrorRig(),...cityRig()};sky:ReturnType<typeof heavens>;cinema:Cinema;shadows:Shadows;scenery:Scenery;players:Players;guide:Guide;talk:Talk;air:Particles;skids:Skids;foam:Skids;chart:Chart;lens:Lens;sand:Sand;notes:Notes;indoors:Indoors;
  plate:Plate;canopy:T.Mesh&{shade?:T.Material};look=look();hour=17.6;time=0;w=1;h=1;samples=4;version=1;small:boolean;calm:boolean;spin=new Map<Prop,number>();steps=0;loss=0;shot?:Look;cuts=-1;stage?:Stage;weather?:Weather;staging?:Promise<void>;stop=0;beat:Beat={strong:0,weak:0,ms:0};level=0;frame=0;unrest=3;rode?:string;bump=-9;booms:{t:number;x:number;y:number;z:number;n:number}[]=[];words=0;
  jobs:(()=>unknown)[]=[];weak:boolean;bake?:Bake;baking?:Generator;sent?:Promise<void>;
  constructor(canvas:HTMLCanvasElement,context:WebGL2RenderingContext,town:Town,models:Map<string,ModelData>,chunks:Chunk[]|undefined,o:Options){
    const {game}=this.town=town;this.small=o.small;this.calm=o.calm;this.level=o.level;this.weak=emulated(context);
    this.renderer=new T.WebGLRenderer({canvas,context,alpha:false,antialias:false});this.renderer.info.autoReset=false;this.renderer.capabilities.getMaxAnisotropy();this.renderer.debug.checkShaderErrors=process.env.NODE_ENV!=="production"||location.search.includes("qa");
    const {light,scene}=this;light.haze.value=.34;light.wind.value=.42;
    this.sky=heavens(light,o.fine,coastMap());scene.add(this.sky.dome,this.sky.water);
    this.cinema=new Cinema(this.renderer,o.small,light);this.shadows=new Shadows(this.renderer,light,o.small);light.direct.value=this.cinema.capable&&o.level<4?0:1;
    this.scenery=new Scenery(scene,light,game.plan,o.small,o.fine);this.players=new Players(scene,light,models,game,o.small,o.fine);
    this.guide=new Guide(scene,light);this.air=new Particles(scene,light,o.small?260:620);this.skids=new Skids(scene,light.time);this.foam=new Skids(scene,light.time,light);this.talk=new Talk(9);
    this.plate=new Plate(scene,light);this.chart=new Chart(light,game.plan,o.stamps,o.works,o.small);
    this.canopy=new T.Mesh(geometry(parachute()),this.scenery.paint);this.canopy.scale.setScalar(.01);this.canopy.shade=this.scenery.cast;this.canopy.layers.enable(3);this.canopy.visible=false;scene.add(this.canopy);
    this.indoors=new Indoors(scene,light,this.scenery.paint,this.scenery.cast,o.fine);
    this.lens=new Lens(game);if(chunks)this.lay(chunks);this.sand=new Sand(scene,light);this.notes=new Notes(scene,light);const h=game.hero;this.sand.lay(h.x,h.y,h.z,h.yaw);
    for(const name of [...this.players.roster.keys()].reverse())this.jobs.push(()=>this.players.crew(name));
    this.jobs.push(()=>this.chart.fit(this.eye.aspect));
    if(gear)this.crew();
    // The shaders write finished colour themselves, so drawing straight to the glass needs no second set.
    scene.matrixWorldAutoUpdate=true;this.renderer.outputColorSpace=T.LinearSRGBColorSpace;
  }
  private crew(){const [S,W]=gear!;this.weather=new W(this,this.town);this.stage=new S(this)}
  // Lights a set brings with it: every one that is up now, each time that changes. They join the baked light of the street.
  lay(chunks:Chunk[]){this.scenery.lay(chunks);this.lens.walls=new Walls(chunks);this.lens.still=true}
  rank(level:number){this.level=level;this.light.direct.value=this.cinema.capable&&level<4?0:1}
  // Where a point of the world falls on the glass, both axes from -1 to 1.
  where(x:number,y:number,z:number){v.set(x,y,z).project(this.eye);return [v.x,v.y] as const}
  // Something new for the picture: its shaders are compiled off the glass and drawn once out of sight, so it never arrives with a jolt.
  async ready(root:T.Object3D){
    const r=this.renderer,left:[T.Mesh,{isReady():boolean}][]=[],end=performance.now()+4000,dot=new T.WebGLRenderTarget(4,4),stage=new T.Scene();
    root.traverse(o=>{const {material:a}=o as T.Mesh;if(!a)return;const one=o.clone(false) as T.Mesh;one.scale.setScalar(0);one.visible=true;one.frustumCulled=false;one.layers.set(0);r.compile(one,this.eye,this.scene);left.push([one,(r.properties.get(a) as {currentProgram:{isReady():boolean}}).currentProgram])});
    while(!this.gone&&left.length&&performance.now()<end){
      const i=left.findIndex(([,p])=>p.isReady());if(i<0){await new Promise(done=>setTimeout(done,8));continue}
      const [one]=left.splice(i,1)[0],was=r.getRenderTarget();stage.children=[one];r.setRenderTarget(dot);r.render(stage,this.eye);r.setRenderTarget(was);(one as T.InstancedMesh).dispose?.();await new Promise(done=>setTimeout(done));
    }
    dot.dispose();
  }
  // Every shader is started together, and each is drawn once out of sight the moment it is ready, because Windows finishes a shader on its first draw.
  async warm(town:Town,goal?:Point){
    const r=this.renderer,draw=r.render,end=performance.now()+6000,met=new Set<string>();let left:[T.Mesh,{isReady():boolean}][]=[];
    // Two hundred buildings share three materials, so one mesh of each kind stands in for all of them.
    const meet=(o:T.Object3D)=>{
      const {material:a,instanceColor:b}=o as T.InstancedMesh,id=a&&(a as T.Material).uuid+(b===undefined?0:b?2:1);if(!id||met.has(id))return;met.add(id);
      const one=o.clone(false) as T.Mesh;one.scale.setScalar(0);one.visible=true;one.frustumCulled=false;one.layers.set(0);r.compile(one,this.eye);left.push([one,(r.properties.get(a) as {currentProgram:{isReady():boolean}}).currentProgram]);
    };
    // What is already here goes first, so its shaders compile while the characters are made.
    this.scene.traverse(meet);r.render=s=>s.traverse(meet);this.prepare(town,goal,1/60);const shy:T.Object3D[]=[];this.scene.traverse(o=>{if(!o.visible){o.visible=true;shy.push(o)}});
    try{meet(new T.Mesh(this.canopy.geometry,this.scenery.earth));meet(this.chart.mesh);this.draw(town)}finally{r.render=draw;for(const o of shy)o.visible=false}
    const dot=new T.WebGLRenderTarget(4,4),stage=new T.Scene();
    while(!this.gone&&left.length&&performance.now()<end){
      const now=left.filter(([,p])=>p.isReady());left=left.filter(l=>!now.includes(l));
      if(now.length){stage.children=now.map(([one])=>one);r.setRenderTarget(dot);r.render(stage,this.eye);for(const [one] of now)(one as T.InstancedMesh).dispose?.()}
      if(left.length)await new Promise(done=>setTimeout(done,4));
    }
    dot.dispose();this.version++;
  }
  // The crew's own gear comes with the story, after the first picture or with it.
  send(){this.players.fetch();if(!this.stage)this.staging??=Promise.all([import("./stage"),import("./weather")]).then(([a,b])=>{gear=[a.Stage,b.Weather];if(!this.gone)this.crew()},()=>{setTimeout(()=>{this.staging=undefined},4000)})}
  // Whether a film would open on strangers and bare ground.
  short(town:Town){this.send();return this.players.short(town)||!this.weather?.ready}
  // Whatever could wait for the first picture, one piece a frame.
  later(){
    if(this.frame<8)return;for(const name of this.players.wanted){this.players.wanted.delete(name);return this.players.crew(name)}
    const job=this.jobs.shift();if(job)return job();
    this.send();
    if(this.weak||!this.scenery.group.visible)return;
    // Not part of the first visit's download. Should it never arrive, the city simply stays plain.
    this.sent??=import("./bake").then(({Bake})=>{if(this.gone)return;this.bake=new Bake(this.renderer,this.light,this.small);this.baking=this.bake.steps(this.scene,this.scenery.chunks,()=>this.scenery.lit())},()=>{});
    if(this.baking?.next().done)this.baking=undefined;
  }
  size(w:number,h:number,ratio:number){this.w=Math.max(2,Math.round(w*ratio));this.h=Math.max(2,Math.round(h*ratio));this.renderer.setPixelRatio(1);this.renderer.setSize(this.w,this.h,false);if(Math.abs(this.eye.aspect-w/h)>.05)this.lens.still=true;this.eye.aspect=w/h;this.talk.low=760/h}
  knock(strong:number,weak:number,ms:number,shake=strong){this.lens.hit(shake);if(strong+weak>this.beat.strong+this.beat.weak)this.beat={strong,weak,ms}}
  behind(yaw:number){Object.assign(this.lens,{yaw,hold:0,still:true})}
  // Fireworks go up where you are looking.
  show(n:number,at:{x:number;y:number;z:number}){for(let i=0;i<n;i++){const a=this.lens.yaw+(Math.random()-.5)*1.3,d=48+Math.random()*55;this.booms.push({t:this.time+.2+i*.3,x:at.x+Math.sin(a)*d,y:at.y+15+Math.random()*24,z:at.z+Math.cos(a)*d,n:1})}}
  comic(list:string[],p:{x:number;y:number;z:number},big=1){if(this.shot||this.time-this.words<.16)return;this.words=this.time;const i=Math.floor(Math.random()*3);this.talk.say(list[Math.floor(Math.random()*list.length)],inks[i],{x:p.x,y:p.y+1.2,z:p.z},this.time,.75,{big:big*1.5,drift:1.5})}
  // Every event in the simulation has a look.
  play(e:Event,game:Game){
    const {air,calm}=this,h=game.hero,d=Math.hypot(e.x-h.x,e.z-h.z),own=d<4,r=()=>Math.random()-.5,sand=shore(e.x,e.z)<30&&e.y<2;
    if(d>150&&e.kind!=="blast"&&e.kind!=="say")return;
    const dust=(n:number,k:number,c=sand?"#f3d9a4":"#cfc4b4")=>air.burst(this.small?Math.ceil(n*.5):n,()=>({x:e.x+r()*k,y:e.y+.12,z:e.z+r()*k,vx:r()*k*5,vy:.6+Math.random()*k*1.6,vz:r()*k*5,life:.45+Math.random()*.5,size:.14*k+.08,grow:.55*k,color:c,alpha:.5,drag:3.2}));
    const sparks=(n:number,k:number)=>air.burst(this.small?Math.ceil(n*.5):n,()=>({x:e.x+r(),y:e.y+.7,z:e.z+r(),vx:r()*13*k,vy:2+Math.random()*6*k,vz:r()*13*k,life:.35+Math.random()*.5,size:.045,color:flame[Math.floor(Math.random()*3)],alpha:1,gravity:14,drag:.7,shape:1,glow:1,floor:e.y}));
    const paper=(n:number,colors:string[],k=1,up=5)=>air.burst(n,i=>({x:e.x+r()*k,y:e.y+.9,z:e.z+r()*k,vx:r()*7*k,vy:up*(.6+Math.random()*.6),vz:r()*7*k,life:1.1+Math.random()*1.1,size:.12,color:colors[i%colors.length],alpha:1,gravity:7,drag:1.5,shape:2,spin:9,floor:e.y+.05}));
    const spray=(n:number,k:number)=>air.burst(this.small?Math.ceil(n*.5):n,()=>({x:e.x+r()*k,y:.1,z:e.z+r()*k,vx:r()*7*k,vy:2.5+Math.random()*5*k,vz:r()*7*k,life:.6+Math.random()*.5,size:.13,grow:.32,color:"#e9fbff",alpha:.75,gravity:15,drag:.6}));
    switch(e.kind){
      case "jump":dust(5,.5);this.players.squash=1.16;break;
      case "land":if(e.what){dust(16,1.4);this.knock(.35*e.force+.15,.3,110,e.force*.7)}else{dust(6+e.force*10,.6+e.force*.5);if(own){this.players.squash=.8-.18*e.force;if(e.force>.6)this.knock(.4,.2,90,.35)}}break;
      case "splash":spray(26,1+e.force);if(own)this.knock(.2,.4,140,.2);break;
      case "swing":if(own)this.knock(0,.12,30,0);break;
      case "punch":sparks(7,.5);dust(5,.4,"#fff7e8");this.comic(words.punch,e,e.force);this.stop=e.force>.8?.085:.05;this.knock(.15+.65*e.force,.1+.6*e.force,60+80*e.force,.4);break;
      case "hit":dust(8,.8);this.comic(words.hit,e,.9);if(own)this.knock(.25+.45*e.force,.5*e.force,160,.6);break;
      // The dust rolls away from the wreck so the hit itself stays in view.
      case "crash":if(own&&e.force>.3)air.hush(h.x,h.z,8,.1);sparks(8+e.force*30,.6+e.force);air.burst((this.small?.5:1)*(6+e.force*14),i=>{const a=i*2.4,k=1.2+e.force*1.2;return {x:e.x+Math.sin(a)*k,y:e.y+.12,z:e.z+Math.cos(a)*k,vx:Math.sin(a)*(3+e.force*4),vy:.5+Math.random(),vz:Math.cos(a)*(3+e.force*4),life:.4+Math.random()*.4,size:.13,grow:.5,color:"#a9a3a8",alpha:.28,drag:3}});if(own&&e.force>.12)this.bump=this.time;if(e.force>.3)this.comic(words.crash,e,.9+e.force*.7);if(d<9){this.knock(e.force,e.force*.9,80+e.force*180,.25+e.force*.9);if(e.force>.35)this.stop=.04+e.force*.06}break;
      case "break":{if(e.what==="pin"){dust(4,.5);this.knock(.1+e.force*.4,.3,60,.1);break}const c=e.what==="melon"?["#e8343f","#2f8f4a"]:e.what==="castle"||e.what==="cactus"?["#f3d9a4"]:e.what==="parasol"||e.what==="flamingo"?["#ff7fa5","#fff7e8"]:e.what==="crate"||e.what==="bench"||e.what==="lounger"?["#c98f5a","#e8c08a"]:["#cfd6dc","#ffb52e"];paper(9,c,.8,4);dust(5,.6);if(e.what==="hydrant")this.booms.push({t:this.time,x:e.x,y:e.y,z:e.z,n:-1});if(d<7)this.knock(.25+e.force*.3,.4,70,.18+e.force*.25);break}
      case "coin":paper(10,["#7be08a","#ffe08a"],.7,5);if(own)this.knock(0,.3,50,0);break;
      case "shut":this.knock(.1,.5,90,.06);break;
      case "parcel":paper(26,["#4fe3ff","#ffe08a","#ff7fa5"],1.2,8);sparks(12,.6);this.talk.say("+$25","#7dffa0",{x:e.x,y:e.y+.6,z:e.z},this.time,1.1,{big:1.3,drift:1.6});this.knock(.2,.7,160,.15);break;
      case "door":if(e.what==="in"||e.what==="out"){this.behind(h.yaw);break}if(own){dust(6,.7);this.knock(.25,.4,80,.12)}break;
      case "bail":dust(14,1);this.knock(.5,.5,150,.4);break;
      case "chute":this.knock(.3,.5,160,.3);break;
      case "boost":if(own)this.knock(.25,.6,180,.12);break;
      case "cheer":case "win":if(!e.force)break;for(let i=0;i<4;i++)paper(this.small?8:16,["#ff5a3c","#ffd23f","#4fe3ff","#ff7fa5","#fff7e8"],2.4,8+i*2.5);if(e.kind==="win"&&!calm)this.show(5,e);this.knock(.3,.8,260,.12);break;
      case "blast":sparks(60,1.8);dust(30,2.6,"#ffcaa0");paper(24,["#ffb52e","#fff7e8","#24304a"],2.2,11);this.comic(["BOOM!"],e,1.8);this.knock(1,1,320,.9);this.stop=.09;break;
      case "rescue":dust(12,1.4,"#fff7e8");if(own&&game.riding)this.behind(game.riding.yaw);break;
      case "honk":if(this.chart.stamps.captions&&d<45)this.talk.say("HONK!","#ffe08a",{x:e.x,y:e.y+1.8,z:e.z},this.time,.8,{big:.8,drift:.6});break;
      case "say":{const a=game.actor(e.who!);if(a&&(d<70||cast.has(a.id)))this.speak(a,game);break}
      // Losing drains the colour out of the day until you are back on the line.
      case "fail":this.loss=1.7;dust(10,1.6,"#6d6a75");this.knock(.25,.7,420,.2);break;
      case "start":if(e.what==="retry"){this.loss=0;this.behind(h.yaw);dust(14,1.6);if(own)this.knock(.3,.5,120,.2)}
        else if(e.what==="race"){
          // The flag drops far enough ahead to be driven through.
          const far=16+Math.hypot(h.vx,h.vz)*.55,x=h.x+Math.sin(h.yaw)*far,z=h.z+Math.cos(h.yaw)*far;this.words=0;this.comic(["GO!"],{x,y:h.y+2.2,z},4);this.knock(.6,.8,260,.4);
          air.burst(this.small?40:90,i=>({x:x+r()*17,y:h.y+4+Math.random()*4,z:z+r()*17,vx:r()*6,vy:Math.random()*4,vz:r()*6,life:1.6+Math.random(),size:.16,color:["#ffd23f","#ff5a3c","#fff7e8"][i%3],alpha:1,gravity:5,drag:1.2,shape:2,spin:9,floor:h.y+.05}));
          if(!calm)for(let i=0;i<4;i++)this.booms.push({t:this.time+.1+i*.2,x:x+Math.sin(h.yaw)*50+r()*50,y:h.y+24+Math.random()*12,z:z+Math.cos(h.yaw)*50+r()*50,n:1});
        }
        else if(e.what==="siren"){if(this.chart.stamps.captions)this.talk.say("WEE-OO!","#5fb8ff",{x:e.x,y:e.y+2.4,z:e.z},this.time,1.4,{big:.9,hold:true})}else if(e.what==="job"||e.what==="test")paper(12,["#fff7e8","#ffd23f"],1,5);else if(e.what!=="piano"){sparks(16,.9);if(own)this.knock(.2,.6,120,.1)}break;
    }
  }
  speak(a:Actor,game:Game){
    const own=cast.has(a.id),h=game.hero,d=Math.hypot(a.x-h.x,a.z-h.z),met=a.state!=="stroll"&&a.state!=="chat"&&d<9;
    // Indoors, and wherever the camera stands still, only the scene speaks. Strangers keep it to themselves.
    const step=this.town.story.now;if(!own&&(step?.view||game.city&&step?.indoors))return;this.talk.say(a.say,own?"#fff3c4":"#ffffff",a,this.time,Math.max(1.5,a.said-game.time),{who:a,hold:own,big:own?1.35:d<5?1.1:met?1:.8,rank:own?2:met?1:0});
  }
  // Smoke, sand, foam, flame and wind that last as long as their cause.
  trails(game:Game,dt:number){
    if(game.hero.ride)this.rode=game.hero.ride;const {air,calm}=this,r=()=>Math.random()-.5,often=(rate:number)=>Math.random()<rate*dt*(this.small?.55:1);
    for(const [i,c] of game.cars.entries()){
      const x=c.x-this.lens.x,z=c.z-this.lens.z;if(x*x+z*z>8100)continue;const s=specs[c.model],f=speed(c),own=c.id===game.hero.ride,half=s.spots[s.spots.length-1]||.8,sin=Math.sin(c.yaw),cos=Math.cos(c.yaw),bx=c.x-sin*half,bz=c.z-cos*half;
      const slip=Math.abs(c.vx*cos-c.vz*sin),dirt=c.ground&&s.kind!=="boat"&&s.kind!=="plane"&&c.y<4&&soft(game,c.x,c.y,c.z);
      if(c.sunk){
        const far=1.2+Math.min(1,c.sunk)*1.4;
        if(often(c.sunk<1?90:34)){const a=Math.random()*6.283;air.add({x:c.x+Math.cos(a)*far*Math.random(),y:.06,z:c.z+Math.sin(a)*far*Math.random(),vx:Math.cos(a)*.7,vy:1.2+Math.random()*(c.sunk<1?3.4:1.2),vz:Math.sin(a)*.7,life:.8,size:.17,grow:.6,color:"#f1fdff",alpha:.62,gravity:5,drag:1,floor:.02})}
        if(often(16)){const a=Math.random()*6.283;air.add({x:c.x+Math.cos(a)*far,y:.05,z:c.z+Math.sin(a)*far,vx:Math.cos(a)*.5,vz:Math.sin(a)*.5,life:2.4,size:.6,grow:1.5,color:"#e4fbff",alpha:.34,drag:1.5,floor:.04})}
        continue;
      }
      if(s.kind==="boat"){
        if(f>3)for(const k of [-1,1])for(let n=this.small?1:4;n--;)if(often(f*1.6)){const t=Math.random()*dt*1.3,w=k*(.45+Math.random()*.6);air.add({x:bx+cos*w-c.vx*t,y:.1+Math.random()*.25,z:bz-sin*w-c.vz*t,vx:cos*k*Math.random()*(1+f*.09)+r()*2,vy:.6+Math.random()*(1+f*.06),vz:-sin*k*Math.random()*(1+f*.09)+r()*2,life:.25+Math.random()*.35,size:.025+Math.random()*.07,grow:.1+Math.random()*.2,color:"#f1fdff",alpha:.18+Math.random()*(this.small?.14:.3),gravity:8,drag:.9,floor:.02})}
        this.foam.lay(i,bx,c.yaw,bz,c.yaw,half>1.5?.8:.45,this.time,f>3&&c.y<.6);continue;
      }
      if(s.kind==="plane"){const [w]=axes(c);if(!c.ground)for(const k of [-1,1])if(often(28))air.add({x:c.x+w[0]*k*5-sin,y:c.y+1.5+w[1]*k*5,z:c.z+w[2]*k*5-cos,life:1.3,size:.09,grow:.5,color:"#ffffff",alpha:.32,drag:0});continue}
      const sliding=!(own&&f<8||c.id===this.rode&&this.time-this.bump<.7)&&c.ground&&(s.kind==="bike"?slip>5:slip>4.5||c.drift>.55&&f>8);
      if(own){const w=s.kind==="bike"?0:.72;for(const k of [0,1])this.skids.lay(k,bx+cos*(k*2-1)*w,c.y,bz-sin*(k*2-1)*w,c.yaw,s.kind==="bike"?.07:.13,this.time,sliding&&!dirt&&(w>0||k===0))}
      // Tyre smoke rides along behind you and takes the colour of the boost you have saved.
      const {charge,turbo}=c,ripe=charge>=1?"#ffb3e6":charge>=.7?"#ffd9a0":charge>=.35?"#bfeaff":"#f1ecee";
      if(sliding)for(const k of [-1,1])for(let i=own&&!this.small?2:1;i--;)if(often(own?58:34))air.add({x:bx+cos*k*.7+r()*.4-c.vx*dt*i*.5,y:c.y+.2,z:bz-sin*k*.7+r()*.4-c.vz*dt*i*.5,vx:c.vx*(own?.36:.12)+r()*2,vy:.9+Math.random()*.8,vz:c.vz*(own?.36:.12)+r()*2,life:.7+Math.random()*.4,size:own?.34:.28,grow:own?1.7:1.35,color:dirt?"#efd29a":own?ripe:"#e9e4e8",alpha:own?.36:.42,drag:1.5,floor:c.y});
      if(dirt&&f>7&&this.mood.wet<.3&&often(f*.8))air.add({x:bx+r(),y:c.y+.12,z:bz+r(),vx:-sin*f*.1+r()*2,vy:1.2+f*.045,vz:-cos*f*.1+r()*2,life:.85,size:.2,grow:.95,color:"#f0d6a0",alpha:.5,gravity:1.6,drag:1.3,floor:c.y});
      if(own&&charge>=.35&&sliding)for(const k of [-1,1])if(often(70))air.add({x:bx+cos*k*.72,y:c.y+.1,z:bz-sin*k*.72,vx:c.vx*.35+r()*5,vy:1.5+Math.random()*3.5,vz:c.vz*.35+r()*5,life:.28+Math.random()*.2,size:.05+charge*.03,color:charge>=1?"#ff5fd0":charge>=.7?"#ffb02e":"#5fd4ff",alpha:1,gravity:9,shape:1,glow:1,drag:.4,floor:c.y});
      if(own&&(turbo>0||f>s.top*1.02)&&!calm)for(const k of s.kind==="bike"?[.4]:[-1,1])air.add({x:bx+cos*k*.62-sin*.25,y:c.y+.32+r()*.06,z:bz-sin*k*.62-cos*.25,vx:c.vx*.9-sin*3,vy:.2,vz:c.vz*.9-cos*3,life:.1+Math.random()*.09,size:.13,grow:-.1,color:Math.random()<.5?"#58c8ff":"#ffb55a",alpha:.95,shape:1,glow:1,drag:0});
    }
    const h=game.hero,p=Math.hypot(h.vx,h.vz);
    if(h.state==="foot"&&h.ground&&p>3){this.steps+=p*dt;if(this.steps>(p>7?2.1:1.5)){this.steps=0;const beach=shore(h.x,h.z)<32&&h.y<1;game.emit("step",h,clamp(p/11),beach?"sand":"stone");if(beach||p>7)air.burst(beach?3:1,()=>({x:h.x+r()*.3,y:h.y+.06,z:h.z+r()*.3,vx:-h.vx*.12+r(),vy:.7+Math.random(),vz:-h.vz*.12+r(),life:.42,size:.07,grow:.28,color:beach?"#f6dfae":"#ddd3c4",alpha:.5,gravity:3,drag:2}))}}
    if(h.state==="swim"){if(often(p*3+3))air.add({x:h.x+r()*.9,y:.06,z:h.z+r()*.9,vx:r()*1.6,vy:p*.2+.4,vz:r()*1.6,life:.8,size:.12,grow:.7,color:"#f1fdff",alpha:.5,gravity:4,drag:1,floor:.02})}
    for(const a of game.actors)if((a.wet??0)>game.time&&often(16))air.add({x:a.x+r()*.7,y:a.y+.5+Math.random()*1.1,z:a.z+r()*.7,life:.6,size:.035,color:"#c9f3ff",alpha:.85,gravity:9,drag:.2,floor:a.y+.02});
    for(let i=this.booms.length;i--;){
      const b=this.booms[i],age=this.time-b.t;if(age<0)continue;
      if(b.n<0){if(age>9||Math.hypot(b.x-h.x,b.z-h.z)>70)this.booms.splice(i,1);else if(often(60))air.add({x:b.x+r()*.2,y:b.y+.3,z:b.z+r()*.2,vx:r()*2.4,vy:9+Math.random()*3,vz:r()*2.4,life:1.2,size:.16,grow:.55,color:"#e2f8ff",alpha:.6,gravity:11,drag:.3,floor:b.y});continue}
      this.booms.splice(i,1);const c=["#ff5a7d","#ffd23f","#5fe3ff","#9dff8a","#ff9a4d"][Math.floor(Math.random()*5)];
      air.burst(this.small?26:58,k=>{const a=k*2.399,y=1-2*((k+.5)/(this.small?26:58)),q=Math.sqrt(1-y*y),f=11+Math.random()*2.5;return {x:b.x,y:b.y,z:b.z,vx:Math.cos(a)*q*f,vy:y*f+2,vz:Math.sin(a)*q*f,life:1.4+Math.random()*.5,size:.3,color:k%5?c:"#ffffff",alpha:1,gravity:4.5,drag:1.1,shape:1,glow:1}});
      game.emit("start",{x:b.x,y:b.y,z:b.z},.6,"firework");
    }
  }
  // The aircraft over the bay tows the name of whatever is being filmed.
  tow(game:Game,time:number){
    const w=3.72-time*.11,x=222+Math.cos(w)*116,z=-190+Math.sin(w)*230,yaw=Math.atan2(Math.sin(w)*116,-Math.cos(w)*230),y=25+Math.sin(time*.4)*1.2;
    if(!this.players.waits("plane",99)){
      const b=this.players.body("tow","plane",{body:"#f0483e",scarf:"#fff7e8"});b.p.rotate("Propeller",0,0,time*40);b.p.update();
      m.compose(v.set(x,y,z),q.setFromEuler(e.set(0,yaw,-.12,"YXZ")),one);this.players.crew("plane")!.add(b.p,m);
    }
    const s=this.scenery;s.kite.position.set(x-Math.sin(yaw)*19.5,y+1.2,z-Math.cos(yaw)*19.5);s.kite.rotation.set(0,yaw-Math.PI/2,0);
    s.shout(this.advert);
  }
  advert="ONE MORE TAKE";mood={wet:0,rain:0,fog:0};
  prepare(town:Town,goal:Point&{y?:number}|undefined,dt:number,moved=false){
    const {game,story,games}=town,{indoors,scenery,sky}=this,{eye,lens,light,players}=this,h=game.hero,c=game.riding;this.time+=dt;this.frame++;light.time.value=this.time;
    // A cut is a cut: the light, the weather and the lens are all where they should be on its first frame.
    const snap=this.cuts!==story.cuts;this.cuts=story.cuts;const was=this.shot;this.shot=story.film?story.film.view(story,this.calm,eye.aspect):story.now?.view?.(story,eye.aspect);if(snap){lens.still=true;this.version++}
    // Loading, and the first seconds of anything new, say nothing about how fast this machine is.
    this.unrest=!!was!==!!this.shot||this.time<14&&(this.jobs.length>0||!!this.baking)?3:Math.max(0,this.unrest-dt);
    // A film hands him back with the camera behind him, not where the last shot stood.
    if(was&&!this.shot){this.behind((c??h).yaw);lens.pitch=.16}
    // Time of day follows the story, then drifts on its own once it is over.
    if(story.dawn){this.hour=story.dawn;story.dawn=0}const drift=story.done&&!story.film,want=drift?this.hour+dt/70:story.film?.hour??story.mission?.hour??17.6;if(snap&&!drift)this.hour=want;if(drift)this.hour=want>53.9?want-24:want;else this.hour+=clamp(want-this.hour,-1,1)*Math.min(1,dt*.09)+Math.sign(want-this.hour)*Math.min(Math.abs(want-this.hour),dt*.012);
    // Out of the door the city goes, and only what is in the room is left.
    if(indoors.set(town.room)){this.version++;lens.still=true;const out=!town.room;scenery.group.visible=sky.water.visible=out;sky.dome.visible=out||indoors.open;this.scene.background=out||indoors.open?null:night;for(const b of this.talk.pool)b.until=0;this.players.bodies.delete("guest0");this.players.bodies.delete("guest1")}
    const {shot,mood}=this;for(const k of ["wet","rain","fog"] as const)mood[k]+=(story.air[k]-mood[k])*(snap?1:1-Math.exp(-dt*(k==="wet"?.3:.7)));
    const inside=!!town.room&&!indoors.open,hour=this.hour%24,grey=town.room?0:Math.max(mood.rain*.92,mood.wet*.45,mood.fog*.8),day=daylight(light,hour,{cover:mix(.03,1,grey),sea:true}),u=this.sky.uniforms;
    indoors.shine();u.trueSun.value.copy(day.real);u.cover.value=mix(.17,1,grey);u.night.value=day.nightly*(1-grey);u.rush.value=this.look.speed;light.haze.value=inside?0:mix(.34,.7,grey);light.wet.value=town.room?0:mood.wet;light.murk.value.z=town.room?0:mood.fog;light.murk.value.w=town.room?0:mood.rain;
    // At night low cloud and fog hold the glow of the city.
    if(grey)light.mist.value.lerp(m0.setRGB(.034+.075*mood.fog,.031+.082*mood.fog,.044+.1*mood.fog),grey*day.nightly*.9);
    // A low sun sets the edge of the sky alight and leaves the top of it deep.
    const gold=day.golden**2*(1-grey);if(gold&&!inside){light.mist.value.lerp(m0.setRGB(.82,.43,.41),gold*.7);light.zenith.value.lerp(m0.setRGB(.09,.17,.46),gold*.6);light.glow.value.multiplyScalar(1+gold*.75)}
    // On a night shoot the moon is a lamp on a crane.
    if(shot&&day.nightly&&!town.room){light.key.value.multiplyScalar(1+1.6*day.nightly);light.skyTop.value.multiplyScalar(1+.7*day.nightly)}
    // Low in the seat at the drive-in there is only the screen to look at, unless he looks round.
    lens.star=false;if(shot)lens.shoot(shot,game,eye.aspect,story.film?.shot??story.now,this.calm?0:dt);else if(town.bowl)lens.watch(town.bowl,game,dt,eye.aspect,this.calm);else{if(story.n.low&&lens.hold<=0){const k=Math.min(1,dt*1.6);lens.pitch+=(.03-lens.pitch)*k;lens.yaw+=wrap(Math.atan2(-336-h.x,41-h.z)-lens.yaw)*k}lens.update(game,dt,eye.aspect,this.calm,inside)}
    // From inside a wall you see out of it.
    this.scenery.paint.side=lens.inside?T.FrontSide:T.DoubleSide;
    const k=lens.shake*lens.shake,t=this.time*41;eye.position.set(lens.x+Math.sin(t)*k*.16,lens.y+Math.sin(t*1.3+2)*k*.18,lens.z+Math.cos(t*.9)*k*.16);
    eye.rotation.set(-lens.pitch+Math.sin(t*1.1)*k*.012,lens.yaw+Math.PI+Math.cos(t*.8)*k*.012,lens.roll,"YXZ");eye.fov=lens.fov;eye.updateProjectionMatrix();eye.updateMatrixWorld();
    this.sky.dome.position.copy(eye.position);light.eye.value.copy(eye.position);light.subject.value.set(h.x,h.y+1,h.z,shot?0:1);
    players.squash+=(1-players.squash)*Math.min(1,dt*13);if(h.vy>3&&h.state==="foot")players.squash=Math.max(players.squash,1.07);
    fwd.set(Math.sin(lens.yaw),0,Math.cos(lens.yaw));
    if(!town.room)this.tow(game,this.time);this.sand.update(dt,moved);this.notes.update(game.drops,game.time,this.time);
    players.free=!!shot;players.update(town,eye,dt,this.time,this.calm,!!shot||Math.hypot(lens.x-h.x,lens.y-h.y-1,lens.z-h.z)>.85);this.stage?.update(town,dt,this.time,this.calm);this.weather?.update(town,day.nightly,dt,snap);
    for(const l of game.loose)if(l.spin)this.spin.set(l.at,(this.spin.get(l.at)??0)+l.spin*dt*.4);
    if(!town.room){this.scenery.update(town,this.time,dt,this.calm);if(this.scenery.fell(game)){if(!this.small)this.version++;if(this.bake?.ready)this.bake.lamps(this.scenery.lit())}}this.bake?.ease(dt);this.scenery.sift(game,eye,this.spin);if(this.bake)this.bake.grass.visible=this.level<3&&!town.room&&this.bake.lawn(game.plan,eye.position.x,eye.position.z);
    this.trails(game,dt);this.air.step(dt);this.talk.mute=!!story.film;this.talk.update(this.time,eye);const pin=town.room?undefined:this.chart.pin;if(town.bowl)this.guide.lane(town.bowl,h.y);else this.guide.update(game,story.trail,!!town.room,pin??goal,!!pin,eye,story.track);
    this.chart.know(games.best);this.chart.update(game,goal,eye,dt,this.time,this.calm);
    // Headlights once it is dark enough to want them.
    // There is one beam. In the drive-in his own lights are off, and it belongs to the car that is looking for him.
    const b=light.beam.value,q=town.story.n.beam?game.vehicle("search")??c:c,s=q&&specs[q.model];if(q&&s&&s.kind!=="boat"&&day.nightly>.1&&!town.room)b.set(q.x+Math.sin(q.yaw)*1.6,q.y+.8,q.z+Math.cos(q.yaw)*1.6,day.nightly*1.15);else b.w=0;if(q)light.beamDir.value.set(Math.sin(q.yaw),-.1,Math.cos(q.yaw)).normalize();
    if(games.cops.length&&!this.calm){const o=games.cops[Math.floor(this.time*2)%games.cops.length],on=Math.floor(this.time*9)%2;this.air.add({x:o.x+(on?.3:-.3)*Math.cos(o.yaw),y:o.y+1.95,z:o.z-(on?.3:-.3)*Math.sin(o.yaw),vx:o.vx,vz:o.vz,life:.12,size:.75,color:on?"#ff3b3b":"#3b7bff",alpha:.6,glow:1,drag:0})}
    // In a film a parked car can light the actors, and the taxi has its indicator on.
    const lamp=town.story.film?.shot?.lamp,lit=lamp?game.vehicle(lamp):undefined;if(lit){light.beam.value.set(lit.x+Math.sin(lit.yaw)*1.6,lit.y+.8,lit.z+Math.cos(lit.yaw)*1.6,day.nightly*1.15);light.beamDir.value.set(Math.sin(lit.yaw),-.02,Math.cos(lit.yaw)).normalize()}
    const cab=town.story.n.turn?game.vehicle("taxi"):undefined;if(cab&&this.time*1.5%1<.5){const f=Math.sin(cab.yaw),k=Math.cos(cab.yaw);for(const e of [1.95,-2])this.air.add({x:cab.x+f*e-k*.78*town.story.n.turn,y:cab.y+.74,z:cab.z+k*e+f*.78*town.story.n.turn,vx:cab.vx,vz:cab.vz,life:.06,size:e>0?.26:.22,color:"#ffa126",alpha:.9,glow:1,drag:0})}
    this.canopy.visible=h.state==="chute";if(this.canopy.visible){this.canopy.position.set(h.x,h.y+2.1,h.z);this.canopy.rotation.set(clamp(Math.hypot(h.vx,h.vz)*.018,0,.24),h.yaw,Math.sin(this.time*1.6)*.05,"YXZ")}
    // The numbers live on the plate you drive.
    const text=games.text;this.plate.mesh.visible=!!players.plated;
    if(c&&players.plated){
      this.plate.mesh.matrixAutoUpdate=false;this.plate.mesh.matrix.copy(players.badge);this.plate.mesh.matrixWorldNeedsUpdate=true;
      this.plate.set(text||Math.round(speed(c)*3.6)+" KM/H");
    }
    // On film the rays leave the shadows dark, and a close-up hardly has any: faces come first.
    const l=this.look,fast=c?clamp((speed(c)/specs[c.model].top-.62)/.5):0;l.speed+=((this.calm?0:fast*.3)-l.speed)*Math.min(1,dt*4);this.loss=Math.max(0,this.loss-dt);l.mute=Math.min(1,this.loss*2.2);l.sun=day.up>.02?day.real:undefined;l.bloom=mix(.42,.78,day.nightly)+.3*light.murk.value.z*day.nightly;l.under=shot&&day.up<=.02?.5:0;l.shaft.set(.13,.085,.045).multiplyScalar((day.golden*.8+.15)*(shot?clamp((Math.hypot(shot[3]-shot[0],shot[4]-shot[1],shot[5]-shot[2])-1)/14,.1,.6):1));if(inside){l.sun=undefined;l.bloom=.5;l.shaft.set(0,0,0)}
    return day;
  }
  draw({game,room}:Town){
    const r=this.renderer,h=game.hero,l=this.look;let away=0;r.info.reset();focus.set(h.x,Math.max(0,h.y),h.z);ahead.copy(fwd);
    // Near shadows go where the camera is looking, which in a film may be nowhere near the hero.
    if(this.shot){const [x,y,z,tx,ty,tz]=this.shot,k=Math.min(1,26/(Math.hypot(tx-x,tz-z)||1));away=Math.hypot(tx-this.lens.x,ty-this.lens.y,tz-this.lens.z);focus.set(x+(tx-x)*k,Math.max(0,y+(ty-y)*k),z+(tz-z)*k);ahead.multiplyScalar(0)}
    this.shadows.draw(this.scene,focus,ahead,room?this.indoors.still:this.scenery.still,this.casters(),this.version,this.level<3,h.y,room?this.indoors.open?30:13:0,away&&clamp(away*1.6,15,this.small?25:34));l.film=away>0;l.focus=this.level<2?away:0;
    if(this.light.direct.value>.5){r.setRenderTarget(null);r.render(this.scene,this.eye)}
    else{this.light.blend.value=this.level>1?.5:.03;l.occlude=this.level<2?1:0;this.cinema.render(this.scene,this.eye,this.w,this.h,l,this.level>1?0:this.samples,this.time)}
    // Words and the map go on last, where no glow or sun can wash them out.
    r.autoClear=false;r.setRenderTarget(null);r.render(this.chart.up<.01?this.talk.scene:this.chart.scene,this.eye);r.autoClear=true;
  }
  *casters():Generator<Caster>{yield* this.scenery.moving;for(const f of this.scenery.fields)yield f.seen as unknown as Caster;yield* this.players.casters;if(this.stage)yield* this.stage.casters;yield this.canopy as Caster}
  dispose(){this.gone=true;this.stage?.dispose();this.weather?.dispose();this.scenery.dispose();this.players.dispose();this.guide.dispose();this.talk.dispose();this.plate.dispose();this.indoors.dispose();this.chart.dispose();this.sand.dispose();this.notes.dispose();this.air.dispose();this.cinema.dispose();this.shadows.dispose();this.bake?.dispose();this.renderer.dispose()}
}
const q=new T.Quaternion(),e=new T.Euler(),one=new T.Vector3(1,1,1);
function parachute(){
  const k=new Mesh(),n=12,r=3.1,p=(i:number,a:number):[number,number,number]=>{const t=i/n*Math.PI*2,q=Math.sin(a)*r*(a>1.2?1+.03*Math.cos(t*n/2*2):1);return [Math.sin(t)*q*1.18,1.6+Math.cos(a)*r*.78,Math.cos(t)*q*.86]};
  for(let i=0;i<n;i++){const c=i%2?"#ff5a3c":"#fff3d6";for(const [a,b] of [[0,.5],[.5,.95],[.95,1.32]])k.quad(p(i,b),p(i+1,b),p(i+1,a),p(i,a),c,1);if(i%2===0)k.rod(p(i,1.32),[i<n/2?.25:-.25,-.3,0],.018,"#fff7e8",3)}
  return k.build();
}
