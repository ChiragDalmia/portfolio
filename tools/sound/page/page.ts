import {CitySound} from "../../../app/explore/_city/audio.ts";
import {fresh} from "../../../city/profile.ts";
import type {Cue,Simulation} from "../../../city/sim.ts";
import {offset} from "../../../city/spatial.ts";
import {Path} from "../../../city/path.ts";
import {Chart,type Side} from "./chart.ts";
import {sounds,type Knob,type State} from "./sounds.ts";

const make=<K extends keyof HTMLElementTagNameMap>(tag:K,props:Record<string,unknown>={},...kids:(Node|string)[])=>{
  const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e;
};
const nav=document.querySelector("nav")!,main=document.querySelector("main")!,volume=document.querySelector<HTMLInputElement>("#volume")!;
// A tram loop well away from everything else: two straights and two bends.
const loop:number[][]=[];
for(let x=-80;x<80;x+=8)loop.push([x,-622]);
for(let a=-90;a<90;a+=6)loop.push([80+22*Math.cos(a*Math.PI/180),-600+22*Math.sin(a*Math.PI/180)]);
for(let x=80;x>-80;x-=8)loop.push([x,-578]);
for(let a=90;a<=270;a+=6)loop.push([-80+22*Math.cos(a*Math.PI/180),-600+22*Math.sin(a*Math.PI/180)]);
loop[loop.length-1]=loop[0].slice();
const path=new Path(loop);
const profile=fresh("listening",510,false),prefs=profile.preferences;
const sim={
  at:{x:0,y:1,z:250,yaw:0,speed:0,slide:0,drift:0,surface:"asphalt",ride:"",layer:0,floor:1,flying:false,along:0},
  camera:0,elapsed:0,hour:12,region:"quay",weather:"clear",wheel:undefined,blade:false,complete:false,crossing:false,ride:undefined as unknown,doors:0,
  line:{path,line:{model:"tram"},visits:[]},tram:{s:0,waiting:false,direction:1,due:9,at:{}},
  ground:{wet:0,land:{sample:()=>({material:sim.at.surface})}},traffic:{vehicles:[]},services:[],
  atlas:{regions:[{id:"quay"}]},level:0,intensity:(k:string)=>k==="rain"?sim.level:0,
};
const world=sim as unknown as Simulation&typeof sim;
export type World=typeof sim;
type Build={sound:CitySound;tap:AnalyserNode;trim:GainNode};
const builds:Partial<Record<Side,Build>>={};
let side:Side|undefined,key="steps",act=-1,began=0,last=performance.now(),state:State={};
const memory:Record<string,State>={};
let sync=()=>{};
const chart=new Chart();

// Only the sound on show is left running, so nothing else colours it.
type Old={wind:{out:GainNode};hum:{out:GainNode};creatures:()=>void;buses:Record<string,AudioNode>};
function air(){
  const on=key==="city",now=builds.new?.sound.scene,was=builds.old?.sound as unknown as Old|undefined;
  if(now){for(const part of [now.ambience,now.passers])if(on)delete (part as {update?:unknown}).update;else part.update=()=>{};if(!on)for(const b of [now.ambience.wind,now.ambience.leaves,now.ambience.city])b.set(0)}
  if(was){if(on)delete (was as {creatures?:unknown}).creatures;else was.creatures=()=>{};for(const l of [was.wind,was.hum]){l.out.disconnect();if(on)l.out.connect(was.buses.ambience)}}
}
async function build(which:Side):Promise<Build>{
  const have=builds[which];
  if(have)return have;
  const sound:CitySound=which==="new"?new CitySound({render:"/render.js",live:"/live.js"},matchMedia("(pointer:coarse)").matches):new (await import("/old.js" as string)).CitySound();
  const a=sound.audio,tap=a.createAnalyser(),trim=a.createGain(),out=which==="new"?sound.stage.main:(sound as unknown as {main:GainNode}).main;
  tap.fftSize=8192;tap.smoothingTimeConstant=0;out.connect(tap);
  builds[which]={sound,tap,trim};air();
  return builds[which]!;
}
async function listen(which?:Side){
  if(side)builds[side]?.sound.pause();
  side=which;
  document.querySelectorAll<HTMLButtonElement>(".play button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.side===side)));
  if(!which)return;
  const b=await build(which);
  if(side!==which)return;
  b.sound.play({...prefs,volume:+volume.value/100});chart.clear(which);last=performance.now();
}
function run(i:number){
  act=act===i?-1:i;began=sim.elapsed;
  document.querySelectorAll<HTMLButtonElement>(".acts button[aria-pressed]").forEach((b,j)=>b.setAttribute("aria-pressed",String(j===act)));
  if(act>=0&&!side)void listen("new");
}
const cue=(c:Cue)=>{if(side)builds[side]?.sound.cue(c,world)};
function tick(){
  const now=performance.now(),dt=Math.min(.1,(now-last)/1000);
  last=now;
  if(!side)return;
  sim.elapsed+=dt;
  const sound=sounds[key],shown=sound.acts[act];
  if(shown){
    const t=sim.elapsed-began;
    if(t>shown.seconds)run(act);else{shown.play(state,t);sync()}
  }
  sound.apply(state,sim,dt,cue);
  const b=builds[side];
  if(!b)return;
  b.sound.update(world);sound.after?.(state,b.sound,side);
  chart.listen(side,b.tap);
}
setInterval(tick,24);
setInterval(()=>{if(side)chart.draw(sounds[key].target?.(state),sounds[key].bright?.(state))},400);

function dial(k:Knob){
  if("picks" in k){
    const box=make("fieldset",{},make("legend",{textContent:k.label}),make("div",{className:"picks"},...k.picks.map(([value,label])=>{
      const input=make("input",{type:"radio",name:k.name,value,checked:state[k.name]===value,onchange:()=>{state[k.name]=value;act=-1;chart.clear();sync()}});
      return make("label",{},input,label);
    })));
    return {box,sync(){box.querySelectorAll("input").forEach(i=>i.checked=i.value===state[k.name])}};
  }
  const input=make("input",{type:"range",min:String(k.min),max:String(k.max),step:String(k.step??(k.max-k.min)/200),id:k.name}),out=make("output");
  out.htmlFor.add(k.name);
  input.oninput=()=>{state[k.name]=+input.value;if(act>=0)run(act);k.moved?.(state);chart.clear();sync()};
  return {box:make("div",{className:"dial"},make("label",{htmlFor:k.name},k.label,out),input),
    sync(){input.value=String(state[k.name]);out.textContent=k.say(+state[k.name],state)}};
}
function show(next:string){
  memory[key]=state;key=next;act=-1;
  const s=sounds[key];
  state=memory[key]??{...s.start};chart.clear("new");chart.clear("old");s.place(sim);air();
  nav.querySelectorAll("button").forEach(b=>b.setAttribute("aria-current",String(b.value===key)));
  const dials=s.knobs.map(dial),note=make("p",{className:"note"});
  sync=()=>{for(const d of dials)d.sync();note.textContent=s.note?.(state)??""};
  const pick=(which:Side,label:string,sub:string)=>{
    const b=make("button",{type:"button",onclick:()=>void listen(side===which?undefined:which)},label,make("small",{textContent:sub}));
    b.dataset.side=which;b.setAttribute("aria-pressed",String(side===which));return b;
  };
  const acts=s.acts.map((a,i)=>{const b=make("button",{type:"button",textContent:a.label,onclick:()=>run(i)});b.setAttribute("aria-pressed","false");return b});
  const extra=(s.cues??[]).map(([label,c])=>make("button",{type:"button",textContent:label,onclick:()=>{if(side)cue(c);else void listen("new").then(()=>cue(c))}}));
  const single=(s.singles??[]).map(([label,play])=>make("button",{type:"button",textContent:label,onclick:()=>void (side==="new"?Promise.resolve():listen("new")).then(()=>play(builds.new!.sound,world))}));
  main.replaceChildren(
    make("h2",{textContent:s.title}),make("p",{className:"about",textContent:s.about}),
    make("div",{className:"play"},pick("old","Old","The game as it was"),pick("new","New","Rebuilt from the physics")),
    make("div",{className:"acts"},...acts,...extra,...single),
    ...(dials.length?[make("section",{className:"panel"},make("div",{className:"dials"},...dials.map(d=>d.box)),note)]:[]),
    ...(s.source?[make("section",{className:"panel"},chart.figure(s.source))]:[]),
  );
  sync();requestAnimationFrame(()=>chart.draw(s.target?.(state),s.bright?.(state)));
}
for(const [id,s] of Object.entries(sounds))nav.append(make("button",{type:"button",value:id,textContent:s.title,onclick:()=>show(id)}));
volume.oninput=()=>{for(const b of Object.values(builds))b.sound.adjust({...prefs,volume:+volume.value/100})};
addEventListener("visibilitychange",()=>{if(document.hidden)void listen()});
state={...sounds.steps.start};show("steps");
Object.assign(window,{bench:{builds,sim,listen,show,run,path,offset,get state(){return state},chart}});
