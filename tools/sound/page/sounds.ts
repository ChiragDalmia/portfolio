import type {CitySound} from "../../../app/explore/_city/audio.ts";
import {fleet} from "../../../city/atlas.ts";
import {fresh} from "../../../city/profile.ts";
import type {Cue,Simulation} from "../../../city/sim.ts";
import {clamp,mix} from "../../../city/spatial.ts";
import {carAt,rain,steps,tram,water,type Target} from "../published.ts";
import type {Side} from "./chart.ts";
import type {World} from "./page.ts";
import {once,props} from "../../../app/explore/_sound/cues.ts";
import {honks} from "../../../app/explore/_sound/horns.ts";

export type State=Record<string,number|string>;
export type Knob={name:string;label:string}&({picks:[string,string][]}|{min:number;max:number;step?:number;say:(v:number,s:State)=>string;moved?:(s:State)=>void});
export type Sound={
  title:string;about:string;start:State;knobs:Knob[];cues?:[string,Cue][];source?:{text:string;link:string};singles?:[string,(sound:CitySound,w:Simulation)=>void][];
  acts:{label:string;seconds:number;play:(s:State,t:number)=>void}[];
  place:(w:World)=>void;apply:(s:State,w:World,dt:number,cue:(c:Cue)=>void)=>void;after?:(s:State,sound:CitySound,side:Side)=>void;
  target?:(s:State)=>Target|undefined;bright?:(s:State)=>[number,number]|undefined;note?:(s:State)=>string;
};
// Straight lines between [time, value] points.
const line=(points:[number,number][],t:number)=>{
  const i=points.findIndex(p=>p[0]>t);
  if(i===0)return points[0][1];
  if(i<0)return points.at(-1)![1];
  const [a,b]=[points[i-1],points[i]];
  return mix(a[1],b[1],(t-a[0])/(b[0]-a[0]));
};
const percent=(v:number)=>Math.round(v*100)+"%",kmh=(v:number)=>Math.round(v)+" km/h";
const quiet=(w:World)=>{
  Object.assign(w.at,{x:0,z:250,y:1,floor:1,ride:"",speed:0,slide:0,drift:0,surface:"asphalt",along:0});
  Object.assign(w,{camera:0,level:0,ride:undefined,region:"quay"});w.ground.wet=0;w.tram.s=0;w.tram.waiting=false;
};
const floors:[string,string][]=[["kerb","Pavement"],["asphalt","Road"],["grass","Grass"],["path","Gravel path"],["sand","Sand"],["snow","Snow"],["roof","Roof"],["rail","Tram track"],["water","Shallow water"]];
const extra:[string,string][]=[["wood","Wood"],["metal","Metal"]];
let stride=0,held=0,along=0,stopping=0;
const hear=(keys:string[],level=.8):[string,(sound:CitySound)=>void][]=>keys.map(k=>[k.replace(":"," on "),sound=>once(sound.stage,sound.scene.bank,k,{level,echo:.2},2)]);
const prefs=fresh("radio",510,false).preferences;
const near=(s:State)=>s.from==="bend"?160+35:80;

export const sounds:Record<string,Sound>={
  steps:{
    title:"Footsteps",about:"Heel, then toe, then sometimes a scuff. Each one strikes the ground and lets the ground ring.",
    start:{speed:2.2,surface:"kerb",wet:0},
    knobs:[{name:"surface",label:"Surface",picks:[...floors,...extra]},
      {name:"speed",label:"Speed",min:1,max:5.5,say:v=>v.toFixed(1)+" m/s, "+(v<2.6?"walk":v<3.8?"jog":"run")},
      {name:"wet",label:"Rain on the ground",min:0,max:1,say:percent}],
    acts:[{label:"Walk every surface",seconds:44,play:(s,t)=>{s.speed=2.2;s.surface=[...floors,...extra][Math.min(10,Math.floor(t/4))][0]}},
      {label:"Walk, then run",seconds:14,play:(s,t)=>{s.speed=line([[0,1.6],[5,2.2],[8,5.5],[14,5.5]],t)}}],
    place:quiet,
    apply:(s,w,dt,cue)=>{
      w.at.speed=+s.speed;w.at.surface=String(s.surface);w.ground.wet=+s.wet;stride+=+s.speed*dt;
      if(stride>.95){stride-=.95;cue(s.surface==="water"?"water":"step")}
    },
    bright:s=>steps.bright[s.surface==="kerb"?"pavement":String(s.surface)],
    note:s=>["wood","metal"].includes(String(s.surface))?"The old game had no "+s.surface+" sound, so Old plays its road step.":"",
    source:{text:steps.source,link:steps.link},
  },
  car:{
    title:"Car",about:"The hatchback: four cylinders firing one by one through a modelled exhaust, plus tyres on the road.",
    start:{speed:0,rpm:830,load:.05,slip:0,surface:"asphalt",wet:0,gears:"auto"},
    knobs:[{name:"speed",label:"Speed",min:0,max:79,say:kmh},
      {name:"rpm",label:"Revs",min:0,max:6100,say:(v,s)=>Math.round(v)+" rpm"+(s.gears==="auto"?", gearbox":""),moved:s=>{s.gears="hand"}},
      {name:"load",label:"Throttle",min:0,max:1,say:(v,s)=>percent(v)+(s.gears==="auto"?", gearbox":""),moved:s=>{s.gears="hand"}},
      {name:"slip",label:"Skid",min:0,max:1,say:percent},
      {name:"wet",label:"Rain on the road",min:0,max:1,say:percent},
      {name:"gears",label:"Revs and throttle",picks:[["auto","Follow the gearbox"],["hand","Set by hand"]]},
      {name:"surface",label:"Surface",picks:[["asphalt","Road"],["kerb","Kerb"],["path","Gravel path"],["grass","Grass"],["sand","Sand"],["snow","Snow"],["rail","Tram track"]]}],
    acts:[{label:"Go for a drive",seconds:31,play:(s,t)=>{
      s.gears="auto";s.surface="asphalt";s.wet=0;
      s.speed=line([[0,0],[3.5,0],[10,52],[15,54],[16.5,38],[19,40],[23,76],[26,76],[29.4,0],[31,0]],t);s.slip=t>16.2&&t<18.2?.8:t>27.6&&t<29.1?.55:0;
    }}],
    place:w=>{quiet(w);w.at.ride="hatch"},
    apply:(s,w)=>{w.at.speed=+s.speed/3.6;w.at.slide=+s.slip?+s.slip*3.9+.9:0;w.at.surface=String(s.surface);w.ground.wet=+s.wet},
    after:(s,sound,side)=>{
      const drive=side==="new"?sound.scene?.drive:undefined;
      if(!drive)return;
      if(s.gears==="hand"){drive.rpm=+s.rpm;drive.load=+s.load}else{s.rpm=drive.rpm;s.load=drive.load}
    },
    target:s=>+s.speed>=20&&s.surface==="asphalt"&&!+s.slip&&!+s.wet?carAt(+s.speed):undefined,
    note:()=>"The old engine only followed speed, so Revs and Throttle change New alone.",
    source:{text:"EU common noise method for light vehicles, Directive 2015/996, from 20 km/h",link:"https://eur-lex.europa.eu/eli/dir/2015/996/oj"},
  },
  tram:{
    title:"Tram",about:"Motor whine, wheels on rail joints, squeal in the bend, brake air, doors and a foot gong.",
    start:{from:"stop",speed:32,stops:"yes"},
    knobs:[{name:"speed",label:"Top speed",min:8,max:55,say:kmh},
      {name:"from",label:"Listen from",picks:[["stop","Beside the stop"],["bend","Beside the bend"],["aboard","On board"]]},
      {name:"stops",label:"At the stop",picks:[["yes","It stops"],["no","It passes"]]}],
    cues:[["Ring the bell","bell"]],
    acts:[{label:"Pass by at 55 km/h",seconds:14,play:(s,t)=>{if(t<.05){along=432;held=55/3.6}s.from="stop";s.stops="no";s.speed=55}},
      {label:"Arrive, stop and leave",seconds:26,play:(s,t)=>{if(t<.05){along=20;held=0}s.from="stop";s.stops="yes";s.speed=32}}],
    place:w=>{quiet(w);along=30;held=0;stopping=0},
    apply:(s,w,dt)=>{
      const total=w.line.path.total,top=+s.speed/3.6,stop=80,ahead=((stop-along)%total+total)%total;
      if(stopping>0)stopping-=dt;
      if(s.stops==="yes"&&stopping<=0&&ahead<held*held/2.2+.4){held=Math.max(0,held-1.1*dt);if(ahead<.5||held<.12){held=0;stopping=5.75;along=stop+.6}}
      else if(stopping<=0)held+=clamp(top-held,-1.2*dt,1.1*dt);
      along=(along+held*dt)%total;
      Object.assign(w.tram,{s:along,waiting:stopping>0});
      const p=w.line.path.on(near(s));
      if(s.from==="aboard"){const at=w.line.path.on(along);Object.assign(w.at,{x:at.x,z:at.z,speed:held});w.camera=at.yaw;w.ride={service:w.line,departure:along,target:along+1,direction:1,elapsed:0,duration:1}}
      else{w.ride=undefined;Object.assign(w.at,{x:p.x+(s.from==="bend"?6:0),z:p.z-(s.from==="bend"?0:6),speed:0});w.camera=s.from==="bend"?-Math.PI/2:0}
    },
    target:()=>tram,
    note:()=>"The measured line is a real tram at 55 km/h, heard from beside the track.",
    source:{text:tram.source,link:tram.link},
  },
  rain:{
    title:"Rain",about:"Thousands of single drops, sized and timed like real rain, landing on whatever is around you.",
    start:{amount:.8,under:"asphalt"},
    knobs:[{name:"amount",label:"Rain",min:0,max:1,say:percent},{name:"under",label:"Where you are",picks:[["asphalt","On the street"],["grass","On grass by trees"],["car","Inside a car"]]}],
    acts:[{label:"A shower comes and goes",seconds:26,play:(s,t)=>{s.amount=line([[0,.05],[9,1],[17,1],[26,.05]],t)}}],
    place:quiet,
    apply:(s,w)=>{w.level=+s.amount;w.weather=w.level?"rain":"clear";w.at.surface=s.under==="car"?"asphalt":String(s.under);w.at.ride=s.under==="car"?"sedan":""},
    target:s=>s.under==="car"?undefined:s.under==="grass"?rain.leaves:rain.street,
    source:{text:rain.street.source,link:rain.street.link},
  },
  water:{
    title:"Harbour water",about:"Small waves slapping the quay wall, each with its own bubbles, over the wash of the open harbour.",
    start:{distance:3},
    knobs:[{name:"distance",label:"Distance from the edge",min:-10,max:110,step:.5,say:v=>v<0?"in a boat, "+Math.round(-v)+" m out":Math.round(v)+" m"}],
    acts:[{label:"Walk down to the edge",seconds:22,play:(s,t)=>{s.distance=line([[0,80],[14,2],[22,2]],t)}}],
    place:quiet,
    apply:(s,w)=>{w.at.z=432-+s.distance;w.at.y=w.at.floor=+s.distance<0?.2:1.2},
    target:()=>water,
    source:{text:water.source,link:water.link},
  },
  fleet:{
    title:"Every vehicle",about:"Each one has its own cylinders, pipes, gears and tyres, or its own motor, chain, hull or board.",
    start:{ride:"coupe",speed:0,slip:0},
    knobs:[{name:"ride",label:"Vehicle",picks:Object.entries(fleet).filter(([id])=>id!=="tram").map(([id,v])=>[id,v.name])},
      {name:"speed",label:"Share of top speed",min:0,max:1,say:(v,s)=>percent(v)+", "+kmh(v*fleet[String(s.ride)].max*3.6)},{name:"slip",label:"Skid",min:0,max:1,say:percent}],
    cues:[["Sound the horn","horn"]],
    acts:[{label:"Go for a drive",seconds:24,play:(s,t)=>{s.speed=line([[0,0],[3,0],[13,.95],[17,1],[21,0],[24,0]],t)}}],
    place:quiet,
    apply:(s,w)=>{
      const id=String(s.ride),v=fleet[id];
      Object.assign(w.at,{ride:id,speed:+s.speed*v.max,slide:+s.slip?+s.slip*3.9+.9:0,flying:v.family==="air"&&+s.speed>.6,surface:["water","air"].includes(v.family)?"water":v.family==="snow"?"snow":"asphalt"});
    },
  },
  city:{
    title:"City air",about:"Wind, leaves, distant streets, whistling birds by day and crickets by night.",
    start:{hour:12,region:"commons",height:1,snow:0},
    knobs:[{name:"region",label:"Where you are",picks:[["commons","Park"],["exchange","Downtown"],["quay","Quay"],["ridge","Mountain"]]},{name:"hour",label:"Hour",min:0,max:24,step:.5,say:v=>v.toFixed(1)},{name:"height",label:"Height",min:1,max:80,say:v=>Math.round(v)+" m"}],
    acts:[],place:quiet,apply:(s,w)=>{w.hour=+s.hour;w.region=String(s.region);w.at.y=w.at.floor=+s.height;w.at.surface="grass"},
  },
  radio:{
    title:"Radio",about:"Plucked strings, struck tines and bars, and a small drum kit.",
    start:{station:"1"},knobs:[{name:"station",label:"Station",picks:[["1","Overhead wires"],["2","Midnight ferry"],["3","Cedar FM"],["4","Festival platform"],["5","Harbour Suite"]]}],
    acts:[],place:quiet,apply:()=>{},after:(s,sound,side)=>{const on=side==="new"?sound.radio.station:(sound as unknown as {station:number}).station;if(on!==+s.station)sound.adjust({...prefs,volume:.6,station:+s.station})},
  },
  knocks:{
    title:"Knocks and crashes",about:"Doors, landings, crashes, coins and applause.",start:{},knobs:[],acts:[],place:quiet,apply:()=>{},
    singles:[...hear(["door","latch","switch","shutter","cloth","coin","land:body","land:car","land:wheels","crash:body","crash:car","crash:wheels","crash:boat","splash","paddle","tower","screech","tick","cheer"]),...Object.keys(honks).map(k=>hear(["honk:"+k])[0]),...hear(["ringer","whistle","sleigh"])],
  },
  games:{
    title:"Games",about:"The arcade, the Grand Prix, the pit wall and the switchyard.",start:{},knobs:[],acts:[],place:quiet,apply:()=>{},
    singles:[...hear(props),...hear(["shift","pop","boost","lamp"]),["Good",s=>s.beat("good")],["Bad",s=>s.beat("bad")],["Win",s=>s.beat("win")],["Lose",s=>s.beat("lose")]],
  },
};
