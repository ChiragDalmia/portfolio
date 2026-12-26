import {clamp} from "../../../city/spatial.ts";
import type {Event} from "../../../city/game.ts";
import type {PropKind} from "../../../city/plan.ts";
import {specs} from "../../../city/ride.ts";
import type {Sting} from "./groove.ts";
import {nearest} from "./tuning.ts";
import type {Bus} from "./stage.ts";

// One event in layers: the edge, then the body of whatever was hit, then what it left behind.
export type Layer={key:string;level:number;rate?:number;delay?:number;cut?:number;bus?:Bus;echo?:number};
// `size` is how far it stays loud and `range` how far it carries, in metres.
export type Heard={layers:Layer[];size:number;range:number;dip?:[number,number];drop?:number;sting?:Sting};
type Stuff="wood"|"metal"|"glass"|"soft"|"plant"|"sand"|"pin"|"wet"|"hydrant"|"drum";
// What each thing on the street breaks into, and how low it sounds.
export const stuff:Record<PropKind,[Stuff,number,Stuff?]>={
  lamp:["metal",.7,"glass"],signal:["metal",.75,"glass"],palm:["plant",.7,"wood"],tree:["plant",.62,"wood"],parasol:["soft",.8,"wood"],lounger:["wood",1.2,"soft"],chair:["wood",1.35],bin:["metal",1.05,"soft"],bench:["wood",.85],
  hydrant:["hydrant",1],meter:["metal",1.35],crate:["wood",1],cone:["soft",1.35],stall:["wood",.8,"glass"],cafe:["wood",1.05,"glass"],barrel:["drum",1.12],board:["wood",1.25],castle:["sand",1],bush:["plant",1.1],flower:["plant",1.2,"glass"],hedge:["plant",.95],
  box:["metal",.95,"soft"],buoy:["drum",1.3,"wet"],pin:["pin",1],tyres:["soft",.62],flamingo:["soft",1.7],duck:["soft",1.5],fence:["wood",1.15],mast:["metal",.6],rock:["sand",.7],cactus:["plant",1.3],ball:["soft",.7],drum:["drum",1],melon:["wet",1.05],pump:["metal",.72,"wet"],speaker:["metal",1.2,"soft"],
};
const horns:Record<string,string>={bus:"honk:truck",camper:"honk:truck",van:"honk:low",pickup:"honk:low",wagon:"honk:low",gold:"honk:low",cart:"honk:small",moto:"honk:small",buggy:"honk:small",jetski:"honk:small",bmx:"ringer",launch:"honk:boat",plane:"honk:boat",tug:"honk:tug"};
const frame=(model?:string)=>{const kind=specs[model??""]?.kind;return kind==="bike"?"wheels":kind==="boat"?"boat":kind?"car":"body"};

// What a mission can ask for by name. A name nobody knows is silent.
type Cue=[layers:Layer[],size?:number,range?:number];
export const cues:Record<string,(f:number)=>Cue>={
  slate:f=>[[{key:"slate",level:.9*f,echo:.3}],16],umbrella:f=>[[{key:"umbrella",level:.8*f},{key:"cloth",level:.4*f}],8,50],bolt:f=>[[{key:"bolt",level:.7*f,echo:.4}],10,80],
  thunder:f=>[[{key:"thunder",level:.5*f,echo:.4}],400,4000],ferry:f=>[[{key:"honk:ferry",level:.8*f,echo:.6}],240,1500],horn:f=>[[{key:"honk:truck",level:.6*f}],20,160],
  carts:f=>[[{key:"crash:wheels",level:.4*f},{key:"break:metal",level:.25*f,rate:1.3}],8,70],crowd:f=>[[{key:"cheer",level:1.1*f},{key:"cheer",level:.8*f,rate:.9,delay:.16}],34,260],
  switch:f=>[[{key:"clunk",level:.8*f,echo:.4}],12,110],whoosh:f=>[[{key:"whoosh",level:.9*f}],14,90],glass:f=>[[{key:"break:glass",level:.8*f}],12],crash:f=>[[{key:"crash:car",level:.7*f},{key:"break:metal",level:.5*f}],16,200],
  splash:f=>[[{key:"splash",level:f}],14],door:f=>[[{key:"latch",level:.5*f},{key:"door",level:.9*f,delay:.09}],8,60],paper:f=>[[{key:"paper:move",level:f}],5,30],stamp:f=>[[{key:"stamp",level:.8*f}],8,50],pen:f=>[[{key:"paper:over",level:.8*f}],4,20],
  phone:f=>[[0,.14,.7,.84].map((delay,i)=>({key:i%2?"bar:81":"bar:84",level:.7*f,delay})),5,30],
  camera:f=>[[{key:"shift",level:.5*f,rate:1.6},{key:"paper:over",level:.6*f,delay:.05}],6,40],whistle:f=>[[{key:"whistle",level:.7*f}],18,140],bell:f=>[[{key:"lap-bell",level:.9*f}],22,180],
  gun:f=>[[{key:"wheel-gun",level:.9*f}],10,90],jack:f=>[[{key:"car-drop",level:.9*f}],10,80],tyre:f=>[[{key:"tire",level:.8*f}],8,60],chute:f=>[[{key:"chute",level:f}],16],
};
for(const [name,same] of Object.entries({clap:"slate",clapper:"slate",trolley:"carts",swell:"crowd",light:"switch",flag:"whoosh",tire:"tyre",photo:"camera"}))cues[name]=cues[same];
// `own` is something that happened to you, `seat` the vehicle you are in.
export function hear(e:Event,own:boolean,ground:string,seat="",r=Math.random):Heard{
  const f=clamp(e.force),vary=(by:number)=>1+by*(r()*2-1),of=frame(e.what),far=own?14:9;
  const out=(layers:Layer[],more:Partial<Heard>={}):Heard=>({layers:layers.map(l=>({...l,level:l.level*vary(.1),rate:(l.rate??1)*vary(.035)})),size:far,range:120,...more});
  switch(e.kind){
    case "line":return out([]);
    case "cue":{const [layers,size=far,range=120]=Object.hasOwn(cues,e.what??"")?cues[e.what!](.3+.7*f):[[]];return out(layers,{size,range})}
    case "step":{
      const push=.26+.5*f,roll=(.085-.06*f)*vary(.18);
      return out([{key:"heel:"+ground,level:push},{key:"toe:"+ground,level:push*(.6+.35*f),delay:roll},...(r()<.4?[{key:"scuff:"+ground,level:push*.5,delay:.12}]:[])],{size:5,range:35});
    }
    case "jump":
      if(e.what)return out([{key:"hop",level:.8},{key:of==="boat"?"break:wet":"land:"+of,level:.25,rate:1.3}],{size:9,range:60});
      return out([{key:"jump",level:.62},{key:"toe:"+ground,level:.5},{key:"cloth",level:.3,delay:.02}],{size:6,range:40});
    case "land":{
      if(!e.what)return out([{key:"land:body",level:.4+.6*f},{key:"heel:"+ground,level:.5+.5*f,rate:.86},{key:"scuff:"+ground,level:.5*f,delay:.05}],{size:8,range:50});
      return out([{key:"land:"+of,level:.35+.7*f,rate:1.14-.26*f,cut:5000+13000*f},...(f>.4?[{key:"crash:body",level:.5*f,rate:.7},{key:"break:metal",level:.22*f,rate:.8,delay:.02}]:[])],{dip:own&&f>.6?[.7,.12]:undefined});
    }
    case "splash":return out([{key:"splash",level:.6+.9*f,rate:1.25-.45*f},...(f>.35?[{key:"break:wet",level:.8*f,rate:.62},{key:"splash",level:.7*f,rate:.72,delay:.09}]:[])],{range:100});
    case "punch":return out([{key:"punch",level:.6+.35*f,rate:1.14-.2*f},...(f>.9?[{key:"land:body",level:.6,rate:.8,delay:.012},{key:"break:soft",level:.35,rate:.8,delay:.02}]:[])],{range:70,dip:f>.9?[.62,.1]:undefined});
    case "swing":return out([{key:"swing",level:1.1},{key:"cloth",level:.4}],{size:6,range:40});
    case "hit":
      return out([{key:"punch",level:.5+.4*f,rate:.86-.12*f},{key:"crash:body",level:.4+.5*f,delay:.004},...(f>.5?[{key:"break:soft",level:.55*f,rate:.7,delay:.03}]:[])],{dip:own?[.6,.18]:undefined});
    case "crash":{
      const k=f**.75,big=f>.42;
      return out([
        {key:"crash:"+(of==="body"?"car":of),level:.3+.62*k,rate:1.18-.24*f,cut:4500+13500*k},
        ...(f>.16?[{key:"break:metal",level:.55*k,rate:.92,delay:.006}]:[]),...(f>.3&&of==="car"?[{key:"break:glass",level:.6*k,delay:.02}]:[]),
        ...(big?[{key:"smash",level:.55+.5*f,rate:1.12-.24*f}]:[]),...(of==="boat"?[{key:"splash",level:.5*k,delay:.03}]:[]),
      ],{size:own?18:13,range:180,dip:f>.22&&own?[1-.75*k,.12+.7*f]:undefined,drop:own&&f>.6?1.1+f:undefined});
    }
    case "break":{
      const [main,pitch,more]=stuff[e.what as PropKind]??["wood",1],k=f**.6;
      return out([{key:"break:"+main,level:.42+.6*k,rate:pitch*(1.08-.14*f)},...(more?[{key:"break:"+more,level:.3+.4*k,delay:.012}]:[]),...(f>.3?[{key:"land:body",level:.5*k,rate:.9}]:[]),...(e.what==="meter"?[0,.07,.15].map((delay,i)=>({key:"coin",level:(.4-.08*i)*(.3+.7*k),rate:.94+.05*i,delay:.1+delay})):[])],{size:12,range:110,dip:f>.7&&own?[.72,.12]:undefined});
    }
    case "coin":return out(Array.from({length:1+Math.round(f*3)},(_,i)=>({key:"coin",level:.5-.07*i,rate:1+.06*i,delay:i*.075,bus:"ui" as Bus,echo:.25})),{size:30});
    case "door":
      if(of==="wheels"||of==="boat")return out([{key:of==="boat"?"heel:wood":"latch",level:.7,rate:.9},{key:"cloth",level:.6,delay:.03}],{size:7,range:50});
      return out(f>.8?[{key:"latch",level:.5},{key:"door",level:.95,delay:.09}]:[{key:"latch",level:.4,rate:1.08},{key:"door",level:.7,rate:1.06,delay:.05}],{size:8,range:60});
    case "bail":return out([{key:"swing",level:1,rate:.8},{key:"cloth",level:.9},{key:"door",level:.5+.3*f,rate:1.12,delay:.03},{key:"land:body",level:.5*f,delay:.2}]);
    case "chute":return out([{key:"chute",level:1},{key:"cloth",level:.6,rate:.8}],{size:16});
    case "boost":return out([{key:"boost",level:1.4+1.1*f,rate:1.1-.16*f},{key:"pop",level:.4+.4*f,rate:.9},...(f>.6?[{key:"boost",level:.9*f,rate:.7,delay:.05}]:[])],{size:12});
    case "cheer":return out([{key:"cheer",level:1.5},{key:"cheer",level:1,rate:.9,delay:.18}],{size:30,range:200});
    case "parcel":return out([{key:"pin",level:.6},{key:"paper:move",level:.8}],{size:30,sting:"parcel"});
    case "fail":return out([{key:"break:drum",level:.4,rate:.7}],{size:40,sting:"fail"});
    case "win":return out([{key:"cheer",level:1.3,delay:.5},{key:"stamp",level:.7}],{size:40,range:400,sting:"win"});
    case "start":
      if(e.what==="siren")return out([{key:"siren",level:.34}],{size:22,range:260});
      if(e.what==="firework")return out([{key:"firework",level:.55+.6*f,rate:vary(.12)},{key:"break:drum",level:.4*f,rate:.6}],{size:60,range:600});
      // "Cut. One more take."
      if(e.what==="retry")return out([{key:"slate",level:.8,bus:"ui",echo:.3}],{size:20});
      if(e.what==="job")return out([{key:"stamp",level:.8,bus:"ui"},{key:"paper:move",level:.9,delay:.09,bus:"ui"}],{size:20});
      if(e.what==="piano")return out([50,62,65,69,72,76].map((n,i)=>({...nearest("tine",n),level:.8,delay:i*.11,bus:"ui" as Bus,echo:.4})),{size:30});
      // A ring in the sky answers higher each time. The gym bell and a starter's whistle do the rest.
      if(specs[seat]?.kind==="plane")return out([0,1,2].map(i=>({key:"tine:"+(60+3*Math.min(6,Math.round(f*9)-1)+[0,3,9][i]),level:.9,delay:i*.06,bus:"ui" as Bus,echo:.4})),{size:60,range:400});
      return out(seat?[{key:"whistle",level:.7,bus:"ui"},{key:"kit:tom",level:.7,delay:.4,bus:"ui"}]:[{key:"lap-bell",level:.9},{key:"lap-bell",level:.7,delay:.24}],{size:24,range:160});
    case "blast":
      if(e.what==="sign")return out([{key:"firework",level:.8},{key:"break:glass",level:.4,rate:1.3},{key:"cheer",level:1.1,delay:.3}],{size:60,range:600,dip:[.6,.4]});
      return out([{key:"blast",level:.65+.4*f,rate:e.what==="safe"?1.35:1.06-.16*f},{key:e.what==="safe"?"break:metal":"break:wood",level:.7,rate:.8,delay:.03},...(e.what==="safe"?[0,1,2].map(i=>({key:"coin",level:.4,delay:.35+i*.09})):[]),...(e.what==="duke"?[{key:"smash",level:.8,rate:.8,delay:.05},{key:"splash",level:1.1,rate:.6,delay:.5},{key:"blast",level:.6,rate:.8,delay:.62}]:[])],{size:46,range:500,dip:[.25,.5],drop:1.1});
    case "say":return out([{key:"cloth",level:.45}],{size:6,range:30});
    case "rescue":return out([{key:"swing",level:.9,rate:.7},{key:"land:"+(of==="body"?"car":of),level:.4,rate:1.1,delay:.12}]);
    case "honk":return out([{key:horns[e.what??""]??"honk:car",level:.5}],{size:own?20:12,range:140});
    case "shut":return out([{key:"coin",level:.35,rate:.7,bus:"ui"},{key:"heel:wood",level:.6,rate:.8,delay:.05}],{size:12,range:60});
  }
}
