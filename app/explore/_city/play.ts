import { Game,type Command,type Event,type Vehicle } from "../../../city/game";
import { Games } from "../../../city/games";
import { plan } from "../../../city/plan";
import { fresh,type Save,type Settings } from "../../../city/save";
import { speed,specs } from "../../../city/ride";
import { shape } from "../../../city/shape";
import { clamp,offset,wrap,type Point } from "../../../city/spatial";
import { Story } from "../../../city/story";
import { Clock,dt,Presentation,Quality } from "../../../city/time";
import { models } from "../../../city/transport";
import { onto,venues,type Stamp } from "./chart";
import { Controls } from "./controls";
import type { SessionProps } from "./entry";
import type { Scene } from "./scene";
import type { Sound } from "./sound";
import { hushed,Store } from "./store";

// Asked for at once, so the models travel while the city is being planned.
models().catch(()=>{});
const small=()=>matchMedia("(pointer:coarse)").matches||Math.min(innerHeight,innerWidth)<=569||navigator.hardwareConcurrency<=4;
// How many pixels each step of quality may spend.
const pixels=[2.9e6,2.1e6,1.5e6,1.05e6,.72e6,.46e6];
type Moving={x:number;y:number;z:number;yaw:number;pitch?:number;roll?:number};
// The world ticks sixty times a second. Pictures fall between ticks.
class Between {
  list:Moving[]=[];was=new Float32Array(0);now=new Float32Array(0);
  mark(game:Game){
    this.list=[game.hero,...game.cars,...game.actors];const n=this.list.length*6;if(this.was.length<n){this.was=new Float32Array(n+120);this.now=new Float32Array(n+120)}
    this.list.forEach((o,i)=>{const a=this.was,k=i*6;a[k]=o.x;a[k+1]=o.y;a[k+2]=o.z;a[k+3]=o.yaw;a[k+4]=o.pitch??0;a[k+5]=o.roll??0});
  }
  blend(t:number){
    this.list.forEach((o,i)=>{
      const a=this.was,b=this.now,k=i*6;b[k]=o.x;b[k+1]=o.y;b[k+2]=o.z;b[k+3]=o.yaw;b[k+4]=o.pitch??0;b[k+5]=o.roll??0;
      if(Math.abs(a[k]-o.x)+Math.abs(a[k+2]-o.z)>6)return;
      o.x=a[k]+(o.x-a[k])*t;o.y=a[k+1]+(o.y-a[k+1])*t;o.z=a[k+2]+(o.z-a[k+2])*t;o.yaw=a[k+3]+wrap(o.yaw-a[k+3])*t;if(o.pitch!==undefined)o.pitch=a[k+4]+(o.pitch-a[k+4])*t;if(o.roll!==undefined)o.roll=a[k+5]+wrap(o.roll-a[k+5])*t;
    });
  }
  restore(){this.list.forEach((o,i)=>{const b=this.now,k=i*6;o.x=b[k];o.y=b[k+1];o.z=b[k+2];o.yaw=b[k+3];if(o.pitch!==undefined)o.pitch=b[k+4];if(o.roll!==undefined)o.roll=b[k+5]})}
}
// How fast the camera turns, in three steps.
const paces=[.65,1,1.6],pace=(look:number)=>look<.85?1:look<1.3?2:3;
const marks=(s:Settings)=>({sound:s.sound,music:s.music,captions:s.captions,motion:s.motion,graphics:s.graphics,text:s.text,look:pace(s.look),invert:+s.invert});
const keepsake=(c:Scene)=>({hour:c.hour,cash:c.cash,yaw:c.lens.yaw,pitch:c.lens.pitch,pin:c.chart.pin,left:c.sand.left,at:c.sand.at});
const wear=(c:Scene,k:ReturnType<typeof keepsake>)=>{const {hour,cash,yaw,pitch,pin,left,at}=k;Object.assign(c,{hour,cash});Object.assign(c.lens,{yaw,pitch,still:true});c.chart.pin=pin;Object.assign(c.sand,{left,at})};
// The city holds its breath while you read about a project, then carries on from the same second.
let nap:{save:Save;game:Game;story:Story;games:Games;chunks?:ReturnType<typeof shape>;tips:Set<string>;roamed:number;look:ReturnType<typeof keepsake>}|undefined;
// Opening a sleeping sound card stops a page on Windows for a third of a second, so a silent clip wakes it first.
const rouse=async()=>{if(!/Windows/.test(navigator.userAgent))return false;try{const hush=new Audio(new URL("../_sound/hush.wav",import.meta.url).href);hush.muted=true;return await Promise.race([hush.play().then(()=>true),new Promise<boolean>(r=>setTimeout(r,1500,false))])}catch{return false}};
export class Play {
  props:SessionProps;canvas:HTMLCanvasElement;off=new AbortController();store=new Store();save:Save=fresh();game!:Game;story!:Story;games!:Games;scene!:Scene;controls!:Controls;sound?:Sound;audio?:AudioContext;awake?:Promise<boolean>;
  clock=new Clock();cadence=new Presentation();quality!:Quality;between=new Between();small=small();gl!:WebGL2RenderingContext;raf=0;last=0;cost=0;next?:keyof typeof venues;ready=false;gone=false;lost=false;leaving=false;
  door=0;armed=false;saved=0;loud=false;roamed=0;tips=new Set<string>();rode=0;rest=0;swum=0;pace=1;world=0;job="";drop=0;behind=0;spoken="";lefty?:boolean;gaps:number[]=[];chunks?:ReturnType<typeof shape>;fleet?:Awaited<ReturnType<typeof models>>;
  constructor(canvas:HTMLCanvasElement,props:SessionProps){this.canvas=canvas;this.props=props}
  get settings():Settings{return this.save.settings}
  get calm(){return !this.settings.motion}
  async boot(){
    const gl=this.canvas.getContext("webgl2",{alpha:false,antialias:false,stencil:false,depth:true,powerPreference:"high-performance"});if(!gl)throw new Error("webgl");this.gl=gl;
    if(!hushed())this.awake=rouse();
    // The city is planned while the rest is still on its way, and takes shape then too if the line is slow.
    const parts=Promise.all([models(),this.props.scene()]),opened=this.store.open(),laid=nap?undefined:plan(this.props.works);
    if(laid&&!await Promise.race([parts,new Promise(r=>setTimeout(r,20))]))this.chunks=shape(laid);
    const [fleet,view]=await parts,saved=await opened;await document.fonts?.ready;if(this.gone)return;
    this.fleet=fleet;this.save=(this.store.state==="visit"?nap?.save:undefined)??saved??nap?.save??fresh({contrast:matchMedia("(prefers-contrast: more)").matches});
    if(!this.settings.chosen)this.settings.motion=matchMedia("(prefers-reduced-motion: reduce)").matches?0:1;
    const s=this.save,rest=nap&&nap.save.cash===s.cash&&nap.save.done===s.done&&nap.save.mission===s.mission?nap:undefined;
    const p=rest?.game.plan??laid??plan(this.props.works),g=this.game=rest?.game??new Game(p,this.small);g.events.length=0;
    if(rest){Object.assign(this,{story:rest.story,games:rest.games,chunks:rest.chunks,tips:rest.tips,roamed:rest.roamed})}
    else{g.cash=s.cash;for(const i of s.parcels)g.parcels.add(i);this.story=new Story(g,s.done?6:s.mission);this.games=new Games(g,s.best)}
    if(!rest&&(s.mission>0||s.done)){this.story.resume();if(s.at&&!this.story.mission)Object.assign(g.hero,s.at,{y:g.world.floor(s.at.x,s.at.z,60)})}
    if(this.props.at){const hut=p.works.find(w=>w.id===this.props.at);if(hut&&g.riding)g.leave(true);if(hut)Object.assign(g.hero,{x:hut.x+4.5,z:hut.z,y:g.world.floor(hut.x+4.5,hut.z,9),yaw:Math.PI/2,vx:0,vy:0,vz:0,state:"foot"})}
    this.build(view.Scene);if(rest){wear(this.scene,rest.look);if(this.props.at)this.scene.lens.yaw=g.hero.yaw}
    this.controls=new Controls(this.canvas,{
      settings:()=>this.settings,live:()=>this.ready&&!this.gone&&!this.leaving,riding:()=>{const c=this.game.riding;return c&&specs[c.model].kind},fresh:()=>this.roamed<.6,slow:()=>{const c=this.game.riding;return !!c&&speed(c)<6},near:this.near,view:()=>this.scene.lens.yaw,reading:()=>this.scene.chart.open,
      look:(x,y)=>this.scene.lens.look(x,y),map:this.map,aim:(x,y)=>this.aim(()=>this.scene.chart.aim(x,y)),nudge:(x,y)=>this.aim(()=>this.scene.chart.nudge(x,y)),turn:n=>this.aim(()=>this.scene.chart.turn(n)),off:()=>this.scene.chart.away,press:this.press,wake:this.wake,self:this.self,
    });
    this.sketch();const o={signal:this.off.signal};this.back();
    addEventListener("resize",this.size,o);addEventListener("pagehide",()=>this.keep(true),o);addEventListener("pageshow",this.back,o);addEventListener("focus",this.back,o);document.addEventListener("visibilitychange",()=>{this.sound?.pause(document.hidden||this.lost);this.clock.clear();this.last=0;if(document.hidden)this.keep(true);else this.back();if(this.lost)this.patience()},o);
    this.canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();this.lost=true;this.sound?.pause(true);this.patience()},o);this.canvas.addEventListener("webglcontextrestored",()=>{
      clearTimeout(this.drop);const look=keepsake(this.scene);this.scene.dispose();this.build(view.Scene);const c=this.scene;wear(c,look);this.sketch();
      void c.warm(g,this.story,this.games,this.goal).then(()=>{if(c===this.scene){this.lost=false;this.last=0;this.clock.clear();this.sound?.pause(document.hidden)}});
    },o);
    // The shaders compile elsewhere, which leaves time for the shape of the city.
    const c=this.scene,warm=c.warm(g,this.story,this.games,this.goal);if(!this.chunks)c.lay(this.chunks=shape(p));
    if(this.settings.sound||this.settings.music)void this.awake?.then(up=>{if(!up||this.ready||this.gone||this.loud)return;this.audio=new AudioContext({latencyHint:"interactive"});return this.audio.suspend()}).catch(()=>{});
    await warm;if(this.gone)return;
    nap=undefined;this.ready=true;this.frame(performance.now());this.last=this.cost=0;this.props.ready();this.canvas.focus({preventScroll:true});
  }
  // A lost picture gets eight seconds of somebody looking before the game gives up.
  patience(){clearTimeout(this.drop);if(!document.hidden)this.drop=window.setTimeout(()=>{if(this.lost&&!this.gone)this.props.fail("graphics")},8000)}
  sketch(){const c=this.controls;this.scene.sand.draw(c.using,["up","left","down","right"].map(k=>c.label(k)),this.lefty??=this.settings.leftHand)}
  build(Make:typeof Scene){
    const g=this.settings.graphics;this.quality=new Quality(g===1?30:60);this.quality.level=this.rank(g);
    this.scene=new Make(this.canvas,this.gl,this.game,this.fleet!,this.chunks,{small:this.small,fine:!this.small,calm:this.calm,stamps:marks(this.settings),works:this.game.plan.works,level:this.quality.level});
    if(!g&&this.scene.weak)this.quality.level=5;this.tune();this.size();
  }
  rank(g:number){return [this.small?3:0,4,this.small?3:2,0][g]}
  // A machine that cannot hold sixty at the last step holds a steady thirty one step richer.
  settle(gap:number,cost:number){
    const q=this.quality,was=q.level;if(q.observe(gap,cost))this.size();
    if(q.fps===60&&was===5&&q.level===5&&(this.behind+=gap>21?1:-.2)>90){q.limit(30);q.level=4;q.rest();this.size()}else this.behind=Math.max(0,this.behind);
  }
  size=()=>{const w=Math.max(1,this.canvas.clientWidth),h=Math.max(1,this.canvas.clientHeight),r=Math.min(devicePixelRatio||1,this.small?2:3,Math.sqrt(pixels[this.quality.level]*(this.small?.62:1)/(w*h)));this.scene.rank(this.quality.level);this.scene.size(w,h,r)};
  tune(){const s=this.settings,c=this.scene;c.calm=this.calm;c.talk.size=[.84,1,1.32][s.text];c.talk.bold=s.contrast;Object.assign(c.chart.stamps,marks(s));this.sound?.set({sound:s.sound,music:s.music})}
  // Sound waits for the first touch, as browsers insist.
  wake=()=>{
    if(this.sound){this.sound.start();return}if(this.loud||!this.settings.sound&&!this.settings.music)return;this.loud=true;
    const {audio}=this;void audio?.resume().catch(()=>{});
    void Promise.all([import("./sound"),this.awake]).then(([m])=>{if(this.gone)return;this.sound=new m.Sound(this.small,audio);this.sound.set({sound:this.settings.sound,music:this.settings.music});this.sound.start()}).catch(()=>{setTimeout(()=>{this.loud=false},3000)});
  };
  // With the city won, the way leads to the nearest game nobody has a record in yet, by way of something to ride if it takes one.
  get goal():(Point&{y?:number})|undefined{
    const s=this.story,g=this.game,h=g.hero,c=g.riding,{best,now,buoys}=this.games;if(!s.done||s.party>0&&s.party<30&&s.fete.said<4)return s.goal as (Point&{y?:number})|undefined;
    const far=(p:Point)=>Math.hypot(p.x-h.x,p.z-h.z),close=<P extends Point>(list:P[])=>list.sort((a,b)=>far(a)-far(b)).at(0),afloat=(v:Vehicle)=>specs[v.model].kind==="boat",at=(k:keyof typeof venues)=>g.plan.spots[venues[k]];
    if(c&&afloat(c))return now==="buoy"||best.buoy===undefined?close(buoys.filter(p=>!g.gone.has(p))):undefined;
    const left=(Object.keys(venues) as (keyof typeof venues)[]).filter(k=>best[k]===undefined);if(now||!left.length)return;
    const near=left.reduce((a,b)=>far(at(b))<far(at(a))?b:a);if(!this.next||!left.includes(this.next)||far(at(near))<far(at(this.next))-60)this.next=near;
    const {next}=this;return (c||next==="box"?undefined:close(g.cars.filter(v=>!v.driver&&!v.sunk&&!v.price&&(next==="buoy"?afloat(v):/car|bike/.test(specs[v.model].kind)&&specs[v.model].top>30&&v.y-g.world.land(v.x,v.z)<2))))??at(next);
  }
  rumble(strong:number,weak:number,ms:number){if(!this.calm)this.controls.rumble(strong,weak,ms)}
  aim(fn:()=>void){const c=this.scene.chart,was=c.over;fn();if(c.over&&c.over!==was)this.sound?.cue("over")}
  // The bag on Zip's back holds the map, and so does the car once he sits in one: all of it at a stop, the upper half at speed, clear of a resting thumb. Early taps on Zip are only taps.
  self=(x:number,y:number)=>{
    if(this.roamed<6&&!this.story.index)return false;const {hero:h,riding:c}=this.game,{clientWidth:w,clientHeight:t}=this.canvas,[a,b]=this.scene.where(h.x,h.y+(c?1.1:1.15),h.z);
    if(c&&specs[c.model].kind!=="bike"){
      const {spots,r,tall}=specs[c.model],l=spots[spots.length-1]+r,all=[-r,r].flatMap(i=>[-l,l].flatMap(k=>[speed(c)<6?0:tall/2,tall].map(e=>{const p=offset(c,c.yaw,i,k);return this.scene.where(p.x,c.y+e,p.z)}))),within=(n:number,k:0|1,pad:number)=>n>Math.min(...all.map(p=>p[k]))-pad&&n<Math.max(...all.map(p=>p[k]))+pad;
      return within(x,0,16/w)&&within(y,1,16/t);
    }
    return Math.abs(x-a)*w/2<Math.max(26,t*.038)&&Math.abs(y-b)*t/2<Math.max(32,t*.05);
  };
  // Somebody in a fight with Zip, near enough to punch.
  near=()=>{const g=this.game,h=g.hero;return g.actors.some(a=>{const x=a.x-h.x,z=a.z-h.z,d=Math.hypot(x,z);return d<2.7&&a.state==="fight"&&Math.abs(a.y-h.y)<1.4&&(d<.8||(x*Math.sin(h.yaw)+z*Math.cos(h.yaw))/d>.2)})};
  map=(on=!this.scene.chart.open)=>{const c=this.scene.chart;if(on===c.open)return;c.open=on;this.tips.add("map");if(on){c.over=undefined;c.away=false;const [x,y]=onto(this.game.hero);c.cursor={x,y}}this.sound?.cue(on?"open":"close");this.rumble(0,.25,40)};
  press=()=>{
    const c=this.scene.chart,hit=c.press(),s=this.settings;if(!hit)return;if(hit==="away"){this.map(false);return}
    if(hit==="pin"){
      // A pin beside a named place goes to its door. Nobody can walk into a tower, so a pin on one slides to its street.
      const w=this.game.world,p=c.pin!,y=w.land(p.x,p.z),b=w.hit(p.x,p.z,.6,y+.3,1.6)?.block,r=c.place(p)??(b?.kind==="wall"&&b.top>y+3?w.road(p.x,p.z):undefined);if(r)c.pin={x:r.x,z:r.z};
      this.sound?.cue("pin");this.rumble(.2,.5,70);setTimeout(()=>{if(!this.gone)this.map(false)},380);return}
    this.sound?.cue(hit==="lift"?"move":"stamp");if(hit==="lift")return;if(hit==="exit"){this.leave();return}
    this.stamp(hit,s);
  };
  stamp(k:Exclude<Stamp,"exit">,s:Settings){
    const next=(n:number,of:number)=>(n+1)%of;
    if(k==="sound")s.sound=([1,2,3,0] as const)[s.sound];else if(k==="music")s.music=([1,2,3,0] as const)[s.music];else if(k==="captions")s.captions=next(s.captions,2) as 0|1;else if(k==="motion"){s.motion=next(s.motion,2) as 0|1;s.chosen=true}
    else if(k==="look")s.look=paces[pace(s.look)%3];else if(k==="invert")s.invert=!s.invert;
    else if(k==="text")s.text=next(s.text,3) as 0|1|2;else{s.graphics=next(s.graphics,4) as 0|1|2|3;this.quality.limit(s.graphics===1?30:60);this.quality.level=this.rank(s.graphics);this.size()}
    if((k==="sound"||k==="music")&&!this.sound)this.wake();this.tune();this.keep(true);
  }
  step=()=>{
    const g=this.game,s=this.story;this.between.mark(g);const cmd:Command=this.controls.sample();g.step(dt,cmd);s.update(dt);this.games.update(dt,!!s.mission,s.index>0&&!s.step&&!s.chasers.length&&!s.boards.size);
    if(Math.abs(cmd.x)+Math.abs(cmd.y)>.2)this.roamed+=dt;
    for(let i=0;i<g.events.length;i++){const e=g.events[i];this.scene.play(e,g);this.sound?.play(e,g);if(e.kind==="say")this.tell(e);if(e.kind==="parcel"||e.kind==="win"||e.kind==="start")this.saved=0}
    g.events.length=0;this.hints(cmd);this.huts();
    // A pin comes out when you reach it, or when the story moves on.
    const c=this.scene.chart,job=this.story.index+"."+this.story.step;if(c.pin&&(job!==this.job||Math.hypot(c.pin.x-g.hero.x,c.pin.z-g.hero.z)<(g.riding?13:5))){c.pin=undefined;this.sound?.cue("pin")}this.job=job;Object.assign(this.story,{pin:c.pin});
  };
  // Zip mutters the one control you have not found yet, and only when it matters.
  hints(cmd:Command){
    const g=this.game,c=g.riding,u=this.controls.using;if(c&&cmd.sprint)this.tips.add("boost");if(c&&c.charge>.2)this.tips.add("drift");if(c)this.rode+=dt;
    const say=(id:string,keys:string,pad:string,touch:string)=>{if(this.tips.has(id))return;this.tips.add(id);const line=u==="pad"?pad:u==="touch"?touch:keys,node=document.getElementById("p-live");this.scene.talk.say(line,"#9dffb0",g.hero,this.scene.time,2.6,{who:g.hero,big:1.3,rank:2});if(node)node.textContent=this.spoken=line};
    const {index,party}=this.story,finale=index===5||party>0&&party<30,name=(k:string)=>this.controls.label(k);this.rest=c&&speed(c)<2?this.rest+dt:0;this.swum=g.hero.state==="swim"?this.swum+dt:0;
    if(c&&this.rode>2.6)say("boost","Hold "+name("run")+"! Floor it!","Squeeze that bumper! Floor it!","Push further! Floor it!");
    if(c&&this.rode>5&&this.rest>2.4&&!finale)say("off",name("act")+" and I'm out!","B and I'm out!","One tap and I'm out!");
    if(c&&this.rode>22&&Math.abs(cmd.x)>.6&&speed(c)>24&&/car|bike/.test(specs[c.model].kind))say("drift","Hold "+name("hop")+"! Swing it!","Hold A! Swing it!","Other thumb down! Swing it!");
    if(g.eject)say("drop",name("hop")+" and I drop in!","A and I drop in!","Flick up and I drop in!");
    if(this.swum>2.5)say("leap",name("hop")+" and I'll leap!","A and I'll leap!","Flick up and I'll leap!");
    if(this.store.stuck&&this.roamed>12)say("stuck","This tab won't save!","This tab won't save!","This tab won't save!");
    if(!finale&&(!this.story.mission||this.story.index>0)&&this.roamed>40&&(!c||specs[c.model].kind==="bike"&&speed(c)<4))say("map","Map's in my bag. "+name("map")+".","Map's in my bag. Press Y.","Map's in my bag. Tap it.");
  }
  // Linger in a doorway, facing in, and the project behind it opens.
  huts(){
    const g=this.game,h=g.hero;let near:{id:string}|undefined,close=99;for(const w of g.plan.works){const d=Math.hypot(w.x+.5-h.x,w.z-h.z);if(d<close){close=d;near=w}}
    if(close>5)this.armed=true;if(this.armed&&near&&close<1.7&&h.state==="foot"&&Math.sin(h.yaw)<-.4&&!this.scene.chart.open&&Math.hypot(h.vx,h.vz)<1.2){this.door+=dt;if(this.door>.85){this.door=0;this.armed=false;this.leave(near.id)}}else this.door=0;
  }
  tell(e:Event){const node=document.getElementById("p-live");if(!node||!e.what||e.what===this.spoken)return;const h=this.game.hero;if(Math.hypot(e.x-h.x,e.z-h.z)>16&&!/^(Moxie|Skeet|Duke|Nana|Cap)/.test(e.what))return;this.spoken=e.what;node.textContent=e.what}
  frame=(now:number)=>{
    if(this.gone)return;this.raf=requestAnimationFrame(this.frame);if(this.lost||document.hidden)return;
    if(!this.cadence.due(now,this.quality.fps,!this.last))return;const gap=this.last?now-this.last:16.7,t=clamp(gap/1000,.001,.05),begin=performance.now();this.last=now;
    const c=this.scene;this.controls.poll(t);let alpha=1;
    // While you read the map the world all but holds its breath.
    this.pace+=((c.chart.open?.1:1)-this.pace)*(1-Math.exp(-t*14));this.world+=gap*this.pace;
    if(c.stop>0){c.stop-=t;this.clock.clear();this.clock.previous=this.world}else{alpha=this.clock.run(this.world,this.step)}
    this.between.blend(alpha);
    // A step in quality clears the glass, so it comes before the picture and never after.
    if(this.settings.graphics===0&&this.cost)this.settle(gap,this.cost);
    this.sketch();c.prepare(this.game,this.story,this.games,this.goal,t,this.roamed>1.6);
    this.sound?.update(this.game,this.story,this.games,{x:c.eye.position.x,y:c.eye.position.y,z:c.eye.position.z,yaw:c.lens.yaw},c.hour%24,t);
    c.draw(this.game,this.story);this.between.restore();c.later();
    const b=c.beat;if(b.strong+b.weak>0){this.rumble(b.strong,b.weak,b.ms);c.beat={strong:0,weak:0,ms:0}}
    this.cost=performance.now()-begin;
    if((this.saved-=t)<=0){this.saved=6;this.keep()}
    this.gaps.push(gap);if(this.gaps.length>600)this.gaps.shift();
  };
  // The game went on in another tab, so this one catches up.
  back=()=>void this.store.back().then(stale=>{if(stale&&!this.gone)location.reload()});
  keep(now=false){
    if(!this.ready)return;const g=this.game,s=this.save,h=g.hero,foot=h.state==="foot"&&h.ground;s.mission=Math.min(5,this.story.index);s.done=this.story.done;s.cash=g.cash;s.parcels=[...g.parcels];s.best=this.games.best;if(foot)s.at={x:h.x,z:h.z,yaw:h.yaw};
    void this.store.save(s,now);
  }
  leave(place?:string){if(this.leaving)return;this.leaving=true;this.keep(true);if(document.pointerLockElement)document.exitPointerLock();this.canvas.style.transition=this.calm?"none":"opacity .32s ease";this.canvas.style.opacity="0";setTimeout(()=>{if(!this.gone)this.props.exit(place)},this.calm?0:330)}
  dispose(){this.keep(true);this.gone=true;if(this.ready){const {save,game,story,games,chunks,tips,roamed}=this;nap={save,game,story,games,chunks,tips,roamed,look:keepsake(this.scene)}}clearTimeout(this.drop);this.off.abort();cancelAnimationFrame(this.raf);this.controls?.dispose();if(this.sound)this.sound.dispose();else void this.audio?.close().catch(()=>{});this.scene?.dispose();void this.store.close()}
}
