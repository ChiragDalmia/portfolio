import type { Coach } from "../../../city/coach";
import type { Command,Event,Game,Vehicle } from "../../../city/game";
import { usual } from "../../../city/menu";
import { plan } from "../../../city/plan";
import { fresh,type Save,type Settings } from "../../../city/save";
import { specs } from "../../../city/ride";
import { shape } from "../../../city/shape";
import { clamp,wrap,type Point } from "../../../city/spatial";
import { lead } from "../../../city/story";
import { Town } from "../../../city/town";
import { Clock,dt,Presentation,Quality } from "../../../city/time";
import { current,models,type Manifest } from "../../../city/transport";
import { onto,venues,type Stamp } from "./chart";
import { Controls } from "./controls";
import type { SessionProps } from "./entry";
import { Hud,type Go } from "./hud";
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
      if(Math.abs(a[k]-o.x)+Math.abs(a[k+2]-o.z)>6||Math.abs(a[k+1]-o.y)>6)return;
      o.x=a[k]+(o.x-a[k])*t;o.y=a[k+1]+(o.y-a[k+1])*t;o.z=a[k+2]+(o.z-a[k+2])*t;o.yaw=a[k+3]+wrap(o.yaw-a[k+3])*t;if(Math.abs(wrap(b[k+3]-a[k+3]))>1.6){o.yaw=b[k+3];return}if(o.pitch!==undefined)o.pitch=a[k+4]+(o.pitch-a[k+4])*t;if(o.roll!==undefined)o.roll=a[k+5]+wrap(o.roll-a[k+5])*t;
    });
  }
  restore(){this.list.forEach((o,i)=>{const b=this.now,k=i*6;o.x=b[k];o.y=b[k+1];o.z=b[k+2];o.yaw=b[k+3];if(o.pitch!==undefined)o.pitch=b[k+4];if(o.roll!==undefined)o.roll=b[k+5]})}
}
// How fast the camera turns, in three steps.
const paces=[.65,1,1.6],pace=(look:number)=>look<.85?1:look<1.3?2:3;
const marks=(s:Settings)=>({sound:s.sound,music:s.music,captions:s.captions,motion:s.motion,graphics:s.graphics,text:s.text,look:pace(s.look),invert:+s.invert});
const keepsake=(c:Scene)=>({hour:c.hour,yaw:c.lens.yaw,pitch:c.lens.pitch,pin:c.chart.pin,left:c.sand.left,at:c.sand.at});
const wear=(c:Scene,k:ReturnType<typeof keepsake>)=>{const {hour,yaw,pitch,pin,left,at}=k;Object.assign(c,{hour});Object.assign(c.lens,{yaw,pitch,still:true});c.chart.pin=pin;Object.assign(c.sand,{left,at})};
// The city holds its breath while you read about a project, then carries on from the same second.
let nap:{save:Save;town:Town;chunks?:ReturnType<typeof shape>;tips:Set<string>;roamed:number;look:ReturnType<typeof keepsake>}|undefined;
// The games with no record in them yet, at the wheel and on foot.
const ideas:Record<keyof typeof venues,[string,string]>={bowl:["Bowl five frames","Bowl five frames"],box:["Box with Mrs. Gupta","Box with Mrs. Gupta"],air:["Try the long jump","Get some wheels for the long jump"],flat:["Go flat out on the strip","Get some wheels and go flat out"],buoy:["Get a boat for the buoy run","Get a boat for the buoy run"]};
// Opening a sleeping sound card stops a page on Windows for a third of a second, so a silent clip wakes it first.
const rouse=async()=>{if(!/Windows/.test(navigator.userAgent))return false;try{const hush=new Audio(new URL("../_sound/hush.wav",import.meta.url).href);hush.muted=true;return await Promise.race([hush.play().then(()=>true),new Promise<boolean>(r=>setTimeout(r,1500,false))])}catch{return false}};
export class Play {
  props:SessionProps;canvas:HTMLCanvasElement;glass:HTMLElement;off=new AbortController();store=new Store();save:Save=fresh();town!:Town;hud!:Hud;scene!:Scene;controls!:Controls;sound?:Sound;audio?:AudioContext;awake?:Promise<boolean>;
  clock=new Clock();cadence=new Presentation();quality!:Quality;between=new Between();small=small();gl!:WebGL2RenderingContext;raf=0;last=0;cost=0;next?:keyof typeof venues;ready=false;gone=false;lost=false;leaving=false;
  saved=0;loud=false;roamed=0;tips=new Set<string>();coach?:Coach;pace=1;world=0;job="";drop=0;behind=0;better?:number;due=0;spoken="";told="";gaps:number[]=[];voices:NonNullable<Manifest["voices"]>={};chunks?:ReturnType<typeof shape>;fleet?:Awaited<ReturnType<typeof models>>;
  constructor(canvas:HTMLCanvasElement,glass:HTMLElement,props:SessionProps){this.canvas=canvas;this.glass=glass;this.props=props}
  get game(){return this.town.game}
  get story(){return this.town.story}
  get games(){return this.town.games}
  get settings():Settings{return this.save.settings}
  get calm(){return !this.settings.motion}
  async boot(){
    const gl=this.canvas.getContext("webgl2",{alpha:false,antialias:false,stencil:false,depth:true,powerPreference:"high-performance"});if(!gl)throw new Error("webgl");this.gl=gl;
    if(!hushed())this.awake=rouse();
    // The city is planned while the rest is still on its way, and takes shape then too if the line is slow. A slow phone
    // needs a moment to unpack what has already arrived, and the shaders should not wait behind the city for that.
    const parts=Promise.all([models(),this.props.scene()]),opened=this.store.open(),laid=nap?undefined:plan(this.props.works);
    if(laid&&!await Promise.race([parts,new Promise(r=>setTimeout(r,200))]))this.chunks=shape(laid);
    const [fleet,view]=await parts,saved=await opened;await document.fonts?.ready;if(this.gone)return;
    this.fleet=fleet;this.save=(this.store.state==="visit"?nap?.save:undefined)??saved??nap?.save??fresh({contrast:matchMedia("(prefers-contrast: more)").matches});
    if(!this.settings.chosen)this.settings.motion=matchMedia("(prefers-reduced-motion: reduce)").matches?0:1;
    const s=this.save,rest=nap&&nap.save.cash===s.cash&&nap.save.done===s.done&&nap.save.mission===s.mission&&nap.save.take===s.take?nap:undefined;
    const p=rest?.town.plan??laid??plan(this.props.works),t=this.town=rest?.town??new Town(p,s,this.small,this.props.works),g=t.game;g.events.length=0;
    if(rest)Object.assign(this,{chunks:rest.chunks,tips:rest.tips,roamed:rest.roamed});
    else if(s.mission>0||s.take>0||s.done){if(s.at)Object.assign(g.hero,s.at,{y:g.world.floor(s.at.x,s.at.z,60)});if(!s.take)t.arrive()}
    // A link to one project puts you at its door.
    const hut=p.works.find(w=>w.id===this.props.at),door=hut&&t.doors.find(d=>d.name===hut.title);
    if(door){t.story.prompt=false;t.hold=99;t.close();t.exit();if(g.riding)g.leave();const {x,y,z,yaw}=door;Object.assign(g.hero,{x,y,z,yaw:yaw+Math.PI,vx:0,vy:0,vz:0,state:"foot"})}
    this.build(view.Scene);if(rest){wear(this.scene,rest.look);if(this.props.at)this.scene.lens.yaw=g.hero.yaw}
    this.controls=new Controls(this.canvas,{
      settings:()=>this.settings,live:()=>this.ready&&!this.gone&&!this.leaving,riding:()=>{const c=this.game.riding;return c&&specs[c.model].kind},fresh:()=>this.roamed<.6,panel:()=>!!this.town.menu||this.town.letter,menu:this.pick,view:()=>this.scene.lens.yaw,reading:()=>this.scene.chart.open,
      look:(x,y)=>this.scene.lens.look(x,y),map:this.map,aim:(x,y)=>this.aim(()=>this.scene.chart.aim(x,y)),nudge:(x,y)=>this.aim(()=>this.scene.chart.nudge(x,y)),turn:n=>this.aim(()=>this.scene.chart.turn(n)),off:()=>this.scene.chart.away,press:this.press,wake:this.wake,
    });
    this.hud=new Hud(this.glass,{key:k=>this.controls.label(k),hold:(k,on)=>{if(on)this.wake();this.controls.hold(k,on)},wing:()=>this.controls.wing,map:()=>this.map(),turn:open=>{this.controls.free(open);if(!open)this.canvas.focus({preventScroll:true})},cue:name=>this.sound?.cue(name)});
    this.sketch();const o={signal:this.off.signal};this.back();
    // What the card forgot is let go of while it is still forgotten. Afterwards nothing would know whose it was.
    addEventListener("resize",this.size,o);addEventListener("pagehide",()=>this.keep(true),o);addEventListener("pageshow",this.back,o);addEventListener("focus",this.back,o);document.addEventListener("visibilitychange",()=>{this.sound?.pause(document.hidden||this.lost);this.clock.clear();this.last=0;if(document.hidden)this.keep(true);else this.back();if(this.lost)this.patience()},o);
    this.canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();this.scene.dispose();this.lost=true;this.sound?.pause(true);this.patience()},o);this.canvas.addEventListener("webglcontextrestored",()=>{
      clearTimeout(this.drop);const look=keepsake(this.scene);this.build(view.Scene);const c=this.scene;wear(c,look);this.sketch();
      void c.warm(t,this.goal).then(()=>{if(c===this.scene&&!this.gl.isContextLost()){this.lost=false;this.last=0;this.clock.clear();this.sound?.pause(document.hidden)}});
    },o);
    // The shaders compile elsewhere, which leaves time for the shape of the city.
    const c=this.scene,warm=c.warm(t,this.goal);if(!this.chunks)c.lay(this.chunks=shape(p));
    if(this.settings.sound||this.settings.music)void this.awake?.then(up=>{if(!up||this.ready||this.gone||this.loud)return;this.audio=new AudioContext({latencyHint:"interactive"});return this.audio.suspend()}).catch(()=>{});
    // Somebody halfway through the story waits a moment for the rest of it. A first visit asks for it once the city is open.
    const late=!this.story.ready&&(s.mission>0||s.take>0)&&!s.done?this.reels():undefined;if(late)c.send();await warm;if(late)await Promise.race([late,new Promise(r=>setTimeout(r,4000))]);if(this.gone)return;t.expects=true;
    nap=undefined;this.ready=true;if(!s.name&&!t.menu)t.ask(()=>{s.name=t.name;this.keep(true)});this.frame(performance.now());this.last=this.cost=0;this.props.ready();if(!this.story.ready&&!late)void this.reels();void import("../../../city/coach").then(m=>{this.coach=new m.Coach(this.tips)},()=>{});this.canvas.focus({preventScroll:true});
  }
  // A lost picture gets eight seconds of somebody looking before the game gives up.
  patience(){clearTimeout(this.drop);if(!document.hidden)this.drop=window.setTimeout(()=>{if(this.lost&&!this.gone)this.props.fail("graphics")},8000)}
  sketch(){const c=this.controls;this.scene.sand.draw(c.using,["up","left","down","right"].map(k=>c.label(k)),this.settings.leftHand)}
  build(Make:typeof Scene){
    const g=this.settings.graphics;this.quality=new Quality(g===1?30:60);this.quality.level=this.rank(g);
    // Whatever the last picture was loading when it was cut off has left its settings behind.
    for(const flip of [this.gl.UNPACK_FLIP_Y_WEBGL,this.gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL])this.gl.pixelStorei(flip,false);
    this.scene=new Make(this.canvas,this.gl,this.town,this.fleet!,this.chunks,{small:this.small,fine:!this.small,calm:this.calm,stamps:marks(this.settings),works:this.game.plan.works,level:this.quality.level});
    if(!g&&this.scene.weak)this.quality.level=5;this.tune();this.size();
  }
  rank(g:number){return [this.small?3:0,4,this.small?3:2,0][g]}
  // A machine that cannot hold sixty at the last step holds a steady thirty one step richer.
  settle(gap:number,cost:number){
    const q=this.quality,was=q.level,c=this.scene,{better}=this;
    // A better picture is got ready first, and comes on at a cut or behind a panel, or after ten seconds without either.
    if(better!==undefined&&(this.due+=gap)&&c.stage!.finer()&&(this.due>1e4||c.cuts!==this.story.cuts||this.town.menu)){q.level=better;q.risen=0;this.better=undefined;this.size();return}
    if(c.unrest){q.rest();return}if(q.observe(gap,cost)){if(q.level<was&&c.stage){this.better=q.level;q.level=was;this.due=0;return}this.better=undefined;this.size()}
    if(q.fps===60&&was===5&&q.level===5&&(this.behind+=gap>21?1:-.2)>90){q.limit(30);q.level=4;q.rest();this.size()}else this.behind=Math.max(0,this.behind);
  }
  size=()=>{const w=Math.max(1,this.canvas.clientWidth),h=Math.max(1,this.canvas.clientHeight),r=Math.min(devicePixelRatio||1,this.small?2:3,Math.sqrt(pixels[this.quality.level]*(this.small?.62:1)/(w*h)));this.scene.rank(this.quality.level);this.scene.size(w,h,r)};
  tune(){const s=this.settings,c=this.scene;this.glass.style.setProperty("--size",String([.88,1,1.25][s.text]));this.glass.dataset.bold=String(s.contrast);this.glass.dataset.calm=String(this.calm);c.calm=this.calm;c.talk.size=[.84,1,1.32][s.text];c.talk.bold=s.contrast;Object.assign(c.chart.stamps,marks(s));this.sound?.set({sound:s.sound,music:s.music})}
  // Sound waits for the first touch, as browsers insist.
  wake=()=>{
    if(this.sound){this.sound.start();return}if(this.loud||!this.settings.sound&&!this.settings.music)return;this.loud=true;
    const {audio}=this;void audio?.resume().catch(()=>{});
    void Promise.all([import("./sound"),this.awake]).then(([m])=>{if(this.gone)return;this.sound=new m.Sound(this.small,audio);this.sound.set({sound:this.settings.sound,music:this.settings.music});this.sound.start()}).catch(()=>{setTimeout(()=>{this.loud=false},3000)});
  };
  // What the trail is for once the story is over, and what to say while it leads to something to ride.
  trail(){
    const t=this.town,c=this.game.riding,to=this.goal,boat=c&&specs[c.model].kind==="boat",next=boat?"buoy":this.next;t.idea=!to||t.goal?undefined:t.hail??(next&&{x:to.x,z:to.z,y:to.y,text:boat?"Hit the buoys":ideas[next][+!c]});return to;
  }
  // With the city won, the way leads to the nearest game nobody has a record in yet, by way of something to ride if it takes one.
  get goal():(Point&{y?:number})|undefined{
    const t=this.town,s=this.story,g=this.game,h=g.hero,c=g.riding,{best,now,buoys}=this.games,to=t.goal;if(to||t.room||t.bowl||t.jobs.now||!s.done||s.film)return to;if(t.hail&&!now)return t.hail;
    const far=(p:Point)=>Math.hypot(p.x-h.x,p.z-h.z),close=<P extends Point>(list:P[])=>list.sort((a,b)=>far(a)-far(b)).at(0),afloat=(v:Vehicle)=>specs[v.model].kind==="boat",at=(k:keyof typeof venues)=>g.plan.spots[venues[k]];
    if(c&&afloat(c))return now==="buoy"||best.buoy===undefined?close(buoys.filter(p=>!g.gone.has(p))):undefined;
    const left=(Object.keys(venues) as (keyof typeof venues)[]).filter(k=>best[k]===undefined);if(now||!left.length)return;
    const near=left.reduce((a,b)=>far(at(b))<far(at(a))?b:a);if(!this.next||!left.includes(this.next)||far(at(near))<far(at(this.next))-60)this.next=near;
    const {next}=this;return ((next==="buoy"?false:c)||next==="box"||next==="bowl"?undefined:close(g.cars.filter(v=>!v.driver&&!v.sunk&&(next==="buoy"?afloat(v):/car|bike/.test(specs[v.model].kind)&&specs[v.model].top>30&&v.y-g.world.land(v.x,v.z)<2))))??at(next);
  }
  rumble(strong:number,weak:number,ms:number){if(!this.calm)this.controls.rumble(strong,weak,ms)}
  // The first press on a pad only brings out the letters, so nobody is named before they have seen them.
  pick=(way:Go)=>{if(this.town.letter){this.turn?.(way);return}if(this.town.menu?.name&&this.controls.using==="pad"&&this.hud.hand!=="pad")return;this.hud.go(way,this.town)};
  aim(fn:()=>void){const c=this.scene.chart,was=c.over;fn();if(c.over&&c.over!==was)this.sound?.cue("over")}
  map=(on=!this.scene.chart.open)=>{const c=this.scene.chart;if(on===c.open||on&&(this.town.menu||this.town.letter||this.town.bowl?.phase==="power"))return;c.open=on;this.tips.add("map");if(on){c.over=undefined;c.away=false;const [x,y]=onto(this.game.hero);c.cursor={x,y}}this.sound?.cue(on?"open":"close");this.rumble(0,.25,40)};
  press=()=>{
    const c=this.scene.chart,hit=c.press(),s=this.settings;if(!hit)return;if(hit==="away"){this.map(false);return}
    if(hit==="pin"){
      // A pin beside a named place goes to its door. Nobody can walk into a tower, so a pin on one slides to its street.
      const {city,world}=this.game,w=city?.world??world,p=c.pin!,y=w.land(p.x,p.z),b=w.hit(p.x,p.z,.6,y+.3,1.6)?.block,r=c.place(p)??(b?.kind==="wall"&&b.top>y+3?w.street(p.x,p.z):undefined);if(r)c.pin={x:r.x,z:r.z};
      this.sound?.cue("pin");this.rumble(.2,.5,70);setTimeout(()=>{if(!this.gone)this.map(false)},380);return}
    this.sound?.cue(hit==="lift"?"move":"stamp");if(hit==="lift")return;if(hit==="exit"){if(this.story.again){this.map(false);this.story.home()}else this.leave();return}
    this.stamp(hit,s);
  };
  stamp(k:Exclude<Stamp,"exit">,s:Settings){
    const next=(n:number,of:number)=>(n+1)%of;
    if(k==="sound")s.sound=([1,2,3,0] as const)[s.sound];else if(k==="music")s.music=([1,2,3,0] as const)[s.music];else if(k==="captions")s.captions=next(s.captions,2) as 0|1;else if(k==="motion"){s.motion=next(s.motion,2) as 0|1;s.chosen=true}
    else if(k==="look")s.look=paces[pace(s.look)%3];else if(k==="invert")s.invert=!s.invert;
    else if(k==="text")s.text=next(s.text,3) as 0|1|2;else{s.graphics=next(s.graphics,4) as 0|1|2|3;this.quality.limit(s.graphics===1?30:60);this.quality.level=this.rank(s.graphics);this.better=undefined;this.size()}
    if((k==="sound"||k==="music")&&!this.sound)this.wake();this.tune();this.keep(true);
  }
  step=()=>{
    const t=this.town,g=t.game,film=this.story.film;
    // Six seconds of black is as long as anybody waits for the cast.
    if(film?.wait){if((film.held+=dt)<6&&this.scene.short(t))return;film.wait=false}
    // A door opens on the dark for as long as the room behind it is still on its way.
    if(t.room&&!this.scene.indoors){this.scene.send();return}
    this.between.mark(g);const cmd:Command=this.controls.sample();t.step(dt,cmd);
    // After the black of a slow start, the moment before the first shot is black too.
    const on=this.story.film;if(on)on.wait=on.i<0?t.hold>0&&this.story.cuts<2||this.scene.short(t):!on.i&&on.t<=dt&&this.scene.short(t);
    if(Math.abs(cmd.x)+Math.abs(cmd.y)>.2)this.roamed+=dt;
    for(let i=0;i<g.events.length;i++){const e=g.events[i];this.scene.play(e,g);this.sound?.play(e,g);if(e.kind==="say"&&!this.story.film)this.tell(e);if(e.kind==="line"){this.aloud(this.story.speaker(e.who!)+": "+e.what);for(const b of this.scene.talk.pool)if(b.who&&b.rank<2)b.until=0}if(e.kind==="parcel"||e.kind==="win"||e.kind==="start"||e.what==="spend")this.saved=0}
    g.events.length=0;if(!this.scene.chart.open)this.hint(cmd);if(t.letter&&!this.shut)this.write();
    // What the glass says is said aloud too, once.
    const word=t.note?.text??(t.menu?"":t.todo.replace(/ \(.*/,""));if(word&&word!==this.told){this.told=word;this.aloud(this.hud.words(word))}
    // A pin comes out when you reach it, or when the story moves on.
    const c=this.scene.chart,job=this.story.index+"."+this.story.step;if(c.pin&&!t.room&&(job!==this.job||Math.hypot(c.pin.x-g.hero.x,c.pin.z-g.hero.z)<(g.riding?13:5))){c.pin=undefined;this.sound?.cue("pin")}this.job=job;
  };
  // The clapperboard opens on a real letter to a real person. The page has it only when it is asked for.
  shut?:()=>void;turn?:(way:Go)=>void;
  write(){
    const t=this.town,done=()=>{this.shut=this.turn=undefined;t.letter=false;if(!this.gone)this.controls.free(false)};this.shut=done;this.controls.free(true);
    import("./contact").then(m=>{if(this.gone)return;const {close,turn}=m.openContact({root:this.glass.parentElement!,pad:this.controls.using==="pad",name:t.name===usual?"":t.name,onClose:done,onLate:sent=>t.tell(sent?"Your message was sent.":"Your message did not go. Your words are still on the clapperboard.")});Object.assign(this,{shut:close,turn})},()=>{done();t.tell("The form did not load. Try the clapperboard again.")});
  }
  aloud(text:string){const node=document.getElementById("p-live");if(node&&text!==this.spoken)node.textContent=this.spoken=text}
  // The coach looks on from the moment the city is open. What he says is said aloud too, with the keys by name.
  hint(cmd:Command){
    const {hud,controls,settings:s}=this,touch=controls.using==="touch",tip=this.coach?.step(this.town,cmd,dt,{touch,left:s.leftHand,invert:s.invert,unsaved:this.store.stuck});
    if(tip&&tip!==hud.tipped)this.aloud([...tip.key.split(" ").filter(k=>k).map(k=>hud.key(k)),tip.text].join(" "));hud.tipped=tip;
  }
  tell(e:Event){const h=this.game.hero;if(e.what&&(Math.hypot(e.x-h.x,e.z-h.z)<16||Object.values(lead).some(([name])=>e.what!.startsWith(name))))this.aloud(e.what)}
  // The story travels after the city is open, while a name is being typed. A bad line is tried again, and the city is open to roam meanwhile.
  reels(wait=1500):Promise<void>{
    return import("../../../city/reels/index").then(async({missions,sets,script,people,corners})=>{
      const {voices={}}=await current().catch(()=>({} as Partial<Manifest>));if(this.gone)return;const fresh=!this.story.ready;this.voices=voices;this.story.load({missions,sets,script,people,corners},Object.fromEntries(Object.entries(voices).map(([id,v])=>[id,v[1]])));
      if(fresh&&(this.save.mission||this.save.take)&&!this.story.done&&!this.save.at)this.story.resume();
    }).catch(()=>{
      if(this.gone)return;const t=this.town;
      // A new version of the page has moved the reels. Only a fresh page can find them.
      if(wait>6000&&!t.menu&&!t.bowl&&!t.jobs.now){t.open({title:"The crew is stuck in traffic",text:"The story did not load. The city is open, and nothing you have is lost.",rows:[{text:"Call them again",act:()=>{this.keep(true);location.reload()}},{text:"Look round the city",act:()=>t.close()}]});wait=60000}
      setTimeout(()=>void this.reels(Math.min(120000,wait*2)),wait);
    });
  }
  frame=(now:number)=>{
    if(this.gone)return;this.raf=requestAnimationFrame(this.frame);if(this.lost||document.hidden)return;
    if(!this.cadence.due(now,this.quality.fps,!this.last))return;const gap=this.last?now-this.last:16.7,t=clamp(gap/1000,.001,.05),begin=performance.now();this.last=now;
    const c=this.scene;this.controls.poll(t);let alpha=1;
    // While you read the map the world all but holds its breath.
    this.pace+=((c.chart.open?.1:this.story.n.slow||1)-this.pace)*(1-Math.exp(-t*14));this.world+=gap*this.pace;
    if(c.stop>0){c.stop-=t;this.clock.clear();this.clock.previous=this.world}else{alpha=this.clock.run(this.world,this.step)}
    this.between.blend(alpha);
    // A step in quality clears the glass, so it comes before the picture and never after.
    if(this.settings.graphics===0&&this.cost)this.settle(gap,this.cost);
    this.sketch();c.chart.again=this.story.again;c.prepare(this.town,this.trail(),t,this.roamed>1.6);this.hud.update(this.town,this.controls.using,c.chart.open,this.settings.leftHand,!!this.settings.captions);
    this.sound?.update(this.town,{x:c.eye.position.x,y:c.eye.position.y,z:c.eye.position.z,yaw:c.lens.yaw},c.hour%24,t);
    c.draw(this.town);this.between.restore();c.later(this.town,performance.now()-begin);
    const b=c.beat;if(b.strong+b.weak>0){this.rumble(b.strong,b.weak,b.ms);c.beat={strong:0,weak:0,ms:0}}
    this.cost=performance.now()-begin;
    if((this.saved-=t)<=0){this.saved=6;this.keep()}
    this.gaps.push(gap);if(this.gaps.length>600)this.gaps.shift();
  };
  // The game went on in another tab, so this one catches up.
  back=()=>void this.store.back().then(stale=>{if(stale&&!this.gone)location.reload()});
  keep(now=false){
    if(!this.ready)return;const t=this.town,s=this.save,h=t.game.hero,d=t.room?.door,{name}=s,{bed,film}=this.story;Object.assign(s,t.save());s.name=name&&t.name;
    // Somebody indoors comes back to the doorstep, and somebody the camera is moving about does not wake up where it left him.
    if(bed)s.at={x:bed[0],z:bed[1],yaw:bed[2]};else if(!film&&(d||h.state==="foot"&&h.ground&&h.y<40)){const {x,z,yaw}=d??h;s.at={x,z,yaw}}
    void this.store.save(s,now);
  }
  leave(place?:string){if(this.leaving)return;this.leaving=true;this.keep(true);if(document.pointerLockElement)document.exitPointerLock();this.canvas.style.transition=this.calm?"none":"opacity .32s ease";this.canvas.style.opacity="0";setTimeout(()=>{if(!this.gone)this.props.exit(place)},this.calm?0:330)}
  dispose(){this.keep(true);this.gone=true;this.shut?.();if(this.ready){const {save,town,chunks,tips,roamed}=this;nap={save,town,chunks,tips,roamed,look:keepsake(this.scene)}}clearTimeout(this.drop);this.off.abort();cancelAnimationFrame(this.raf);this.controls?.dispose();this.hud?.dispose();if(this.sound)this.sound.dispose();else void this.audio?.close().catch(()=>{});this.scene?.dispose();void this.store.close()}
}
