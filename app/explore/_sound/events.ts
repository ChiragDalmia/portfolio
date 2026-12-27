import {clamp} from "../../../city/spatial.ts";
import type {Event} from "../../../city/game.ts";
import type { PropKind } from "../../../city/props.ts";
import {specs} from "../../../city/ride.ts";
import {nearest} from "./bars.ts";
import type {Bus} from "./stage.ts";

// One event in layers: the edge, then the body of whatever was hit, then what it left behind.
export type Layer={key:string;level:number;rate?:number;delay?:number;cut?:number;bus?:Bus;echo?:number};
// `size` is how far it stays loud and `range` how far it carries, in metres. `sting` is one of the two pieces of music that belong to a moment.
export type Heard={layers:Layer[];size:number;range:number;dip?:[number,number];sting?:"win"|"jump"};
type Stuff="wood"|"metal"|"glass"|"soft"|"plant"|"sand"|"pin"|"wet"|"hydrant"|"drum";
// What each thing on the street breaks into, and how low it sounds.
export const stuff:Record<PropKind,[Stuff,number,Stuff?]>={
  lamp:["metal",.7,"glass"],signal:["metal",.75,"glass"],palm:["plant",.7,"wood"],tree:["plant",.62,"wood"],parasol:["soft",.8,"wood"],lounger:["wood",1.2,"soft"],chair:["wood",1.35],bin:["metal",1.05,"soft"],bench:["wood",.85],
  hydrant:["hydrant",1],meter:["metal",1.35],lantern:["metal",1.5,"glass"],crate:["wood",1],cone:["soft",1.35],stall:["wood",.8,"glass"],cafe:["wood",1.05,"glass"],barrel:["drum",1.12],board:["wood",1.25],castle:["sand",1],bush:["plant",1.1],flower:["plant",1.2,"glass"],hedge:["plant",.95],
  box:["metal",.95,"soft"],buoy:["drum",1.3,"wet"],pin:["pin",1],tyres:["soft",.62],flamingo:["soft",1.7],duck:["soft",1.5],fence:["wood",1.15],mast:["metal",.6],rock:["sand",.7],cactus:["plant",1.3],ball:["soft",.7],drum:["drum",1],melon:["wet",1.05],pump:["metal",.72,"wet"],speaker:["metal",1.2,"soft"],
};
// What was recorded breaking, and what is still drawn.
const real:Partial<Record<Stuff,string>>={wood:"wood",metal:"metal",glass:"glass",wet:"splash"};
const broken=(s:Stuff)=>real[s]??"break:"+s;
const horns:Record<string,[key:string,rate:number]>={
  bus:["horn-big",.8],camper:["horn-big",.95],van:["horn#1",.84],pickup:["horn#1",.8],wagon:["horn#0",.88],taxi:["horn#0",1.04],gold:["horn#1",.92],comet:["horn#1",1.04],coupe:["horn#0",1.12],cart:["horn#2",1.3],moto:["horn#2",1.12],buggy:["horn#2",1],jetski:["horn#2",1.2],
  bmx:["ringer",1],launch:["horn-big",1.3],plane:["horn-big",1.4],tug:["fog",1.35],
};
// What a foot meets. Wet sand is sand with a little water in it, and grass gives.
const underfoot:Record<string,[key:string,rate:number,cut:number,level:number]>={
  sand:["step-sand",1,9000,.8],wet:["step-sand",.9,6500,.75],wood:["step-wood",1,14000,.95],pavement:["step-hard",1,15000,.8],asphalt:["step-hard",.93,8500,.75],grass:["step-soft",1.05,5200,.8],tile:["step-tile",1,14000,.7],water:["step-water",1,14000,.8],
};
export const surfaces=Object.keys(underfoot);
const frame=(model?:string)=>{const kind=specs[model??""]?.kind;return kind==="bike"?"wheels":kind==="boat"?"boat":kind?"car":"body"};
// One foot down. The left never sounds quite like the right.
export function foot(ground:string,force:number,left:boolean,r=Math.random):Layer[]{
  const [key,rate,cut,level]=underfoot[ground]??underfoot.pavement,push=(.24+.62*force)*level*(1+.16*(r()*2-1));
  return [{key,level:push,rate:rate*(left?.982:1.018)*(1.05-.09*force)*(1+.035*(r()*2-1)),cut:cut*(.55+.45*force),bus:"engine",echo:.1},...(ground==="wet"?[{key:"step-water",level:push*.35,rate:1.15,cut:7000,bus:"engine" as Bus,echo:.05}]:[]),
    ...(r()<.3+.4*force?[{key:"cloth",level:.035+.06*force,rate:1.2+.2*r(),delay:.03,cut:7000,bus:"engine" as Bus,echo:.02}]:[])];
}
// `own` is something that happened to you, `seat` the vehicle you are in.
export function hear(e:Event,own:boolean,ground:string,seat="",r=Math.random):Heard{
  const f=clamp(e.force),vary=(by:number)=>1+by*(r()*2-1),of=frame(e.what),far=own?14:9;
  const out=(layers:Layer[],more:Partial<Heard>={}):Heard=>({layers:layers.map(l=>({...l,level:l.level*vary(.1),rate:(l.rate??1)*vary(.035)})),size:far,range:120,...more});
  switch(e.kind){
    case "line":case "cue":return out([]);
    case "step":return out(foot(ground,f,r()<.5,r),{size:5,range:35});
    case "jump":
      if(e.what)return out([{key:"hop",level:.6},{key:of==="boat"?"splash":"land:"+of,level:.2,rate:1.3}],{size:9,range:60});
      return out([...foot(ground,.9,false,r),{key:"cloth",level:.22,delay:.02}],{size:6,range:40});
    case "land":{
      if(!e.what)return out([...foot(ground,1,true,r).map(l=>({...l,level:l.level*(.8+.7*f),rate:(l.rate??1)*.88})),...foot(ground,.7,false,r).map(l=>({...l,delay:.045+.03*r()})),...(f>.45?[{key:"body",level:.5*f,rate:1.1}]:[]),{key:"cloth",level:.12+.2*f}],{size:8,range:50});
      return out([{key:of==="boat"?"crash:boat":"land:"+of,level:.35+.6*f,rate:1.14-.26*f,cut:4000+9000*f},...(f>.35?[{key:"metal",level:.2*f,rate:.7,cut:6000},{key:"scrape#0",level:.3*f,rate:.9,delay:.03}]:[])],{dip:own&&f>.6?[.75,.12]:undefined});
    }
    case "splash":return out(f>.55||of==="car"?[{key:"plunge",level:.45+.55*f,rate:of==="body"?1.1:.84},{key:"splash",level:.5*f,rate:.7,delay:.14},...(e.force>1.3?[{key:"plunge",level:.2*Math.min(2,e.force-1),rate:.55,delay:.05},{key:"splash",level:.22*Math.min(2,e.force-1),rate:.52,delay:.6}]:[])]:[{key:"splash",level:.3+.7*f,rate:1.2-.4*f}],{range:100});
    case "punch":return out([{key:"punch",level:.5+.35*f,rate:1.12-.2*f},...(f>.9?[{key:"body",level:.5,rate:1.05,delay:.012}]:[])],{range:70,dip:f>.9?[.7,.1]:undefined});
    case "swing":return out([{key:"swing",level:.6},{key:"cloth",level:.25}],{size:6,range:40});
    case "hit":return out([{key:"body",level:.45+.45*f,rate:.95},{key:"punch",level:.3+.3*f,rate:.8},...(f>.4&&own?[{key:"grunt",level:.34*f,delay:.05}]:[])],{dip:own?[.65,.18]:undefined});
    case "crash":{
      // What happens to him stands well clear of his own engine.
      const k=f**.75,near=own?1.65:1,hard=(l:Layer[])=>l.map(o=>({...o,level:Math.min(1.42,o.level*near)}));if(of==="boat")return out(hard([{key:"crash:boat",level:.35+.6*k},{key:"wood",level:.6*k,rate:.7},{key:"body",level:.5*k,rate:.7,cut:900},{key:"splash",level:.4*k,delay:.03}]),{range:160,dip:own&&f>.3?[.7,.2]:undefined});
      if(of==="wheels")return out(hard([{key:"crash:wheels",level:.3+.5*k},{key:"metal",level:.35+.6*k,rate:1.1},{key:"body",level:.6*k,rate:.75,cut:1200},...(f>.2?[{key:"glass",level:.45*k,delay:.03}]:[]),...(f>.4?[{key:"scrape",level:.6*k,delay:.05},{key:"body",level:.5*k,delay:.09}]:[])]),{range:150,dip:own&&f>.3?[.65,.2]:undefined});
      // A touch is a panel, a knock is two of them, and past that it is a whole car. The weight under it is drawn, since a small speaker hears the rest.
      return out(hard([
        ...(f>.58?[{key:"crash-big",level:.55+.45*f,rate:1.12-.16*f}]:f>.2?[{key:"crash",level:.35+.6*k,rate:1.1-.14*f}]:[{key:"metal",level:.25+k,rate:.82,cut:9000}]),
        {key:"crash:car",level:.25+.45*k,rate:1.05-.2*f,cut:700+900*f},...(own&&f>.12?[{key:"body",level:.3+.6*k,rate:.62,cut:500}]:[]),...(f>.12&&f<=.58?[{key:"scrape",level:.55*k,delay:.02}]:[]),...(f>.34?[{key:"glass",level:.5*k,delay:.03+.05*r()}]:[]),...(f>.8?[{key:"crash",level:.5,rate:.8,delay:.22}]:[]),
        // What came off lands one piece at a time.
        ...(f>.58?[.45,.8,1.25].map((d,i)=>({key:i===1?"glass":"metal",level:(.34-.08*i)*k,rate:.85+.3*r(),delay:d+.2*r()})):[]),
      ]),{size:own?18:13,range:200,dip:f>.22&&own?[1-.7*k,.12+.7*f]:undefined});
    }
    case "glass":return out([{key:"glass",level:.45+.5*f,rate:.92},{key:"glass",level:.3+.3*f,rate:.74,delay:.14+.08*r()}],{size:18,range:140});
    case "break":{
      const [main,pitch,more]=stuff[e.what as PropKind]??["wood",1],k=f**.6;
      return out([{key:broken(main),level:.4+.55*k,rate:pitch*(1.08-.14*f)},...(more?[{key:broken(more),level:.25+.35*k,delay:.012}]:[]),...(main==="drum"?[{key:"metal",level:.4*k,rate:.7}]:[]),...(e.what==="meter"?[0,.07,.15].map((delay,i)=>({key:"coin",level:(.4-.08*i)*(.3+.7*k),rate:.94+.05*i,delay:.1+delay})):[])],{size:12,range:110,dip:f>.7&&own?[.8,.12]:undefined});
    }
    case "coin":return out(Array.from({length:1+Math.round(f*3)},(_,i)=>({key:"coin",level:.36-.05*i,rate:1+.06*i,delay:i*.075,bus:"ui" as Bus,echo:.2})),{size:30});
    case "door":
      if(of==="wheels"||of==="boat")return out([{key:of==="boat"?"step-wood":"latch",level:.5,rate:.9},{key:"cloth",level:.35,delay:.03}],{size:7,range:50});
      if(of==="car")return out([{key:"car-door#"+(f>.8?0:1),level:.5,rate:1.02},{key:"cloth",level:.25,delay:.1},...(f>.8?[{key:"car-door#"+(r()<.5?1:3),level:.75,delay:.42+.08*r()}]:[]),...(e.who==="theft"?[{key:"glass",level:.35,rate:1.1}]:[])],{size:8,range:60});
      return out([{key:"door",level:.6}],{size:8,range:50});
    case "bail":return out([{key:"car-door#1",level:.5},{key:"cloth",level:.6},{key:"body",level:.6*f,delay:.2},{key:"grunt",level:.25,delay:.24}]);
    case "chute":return out([{key:"chute",level:.9},{key:"cloth",level:.5,rate:.8}],{size:16});
    case "cheer":return out([{key:"cheer",level:.6}],{size:24,range:180});
    case "parcel":return out([{key:"pin",level:.5,bus:"ui"},{key:"paper:move",level:.7,bus:"ui"}],{size:30});
    case "fail":return out([{key:"break:drum",level:.4,rate:.6,bus:"ui",cut:900}],{size:40});
    case "win":return out([{key:"stamp",level:.6,bus:"ui"}],{size:40,range:400,sting:"win"});
    case "start":
      if(e.what==="siren")return out([{key:"siren",level:.3}],{size:22,range:260});
      if(e.what==="firework")return out([{key:"firework",level:.55+.6*f,rate:vary(.12)},{key:"break:drum",level:.4*f,rate:.6}],{size:60,range:600});
      if(e.what==="lift")return out([81,77].map((n,i)=>({...nearest(n),level:.4,delay:i*.34,bus:"ui" as Bus,echo:.3})),{size:30});
      if(e.what==="slide")return out([{key:"whoosh",level:.3,rate:.6,cut:1800},{key:"latch",level:.3,rate:.7,delay:.9}],{size:10,range:40});
      if(e.what)return out([{key:"stamp",level:.6,bus:"ui"},{key:"paper:move",level:.7,delay:.09,bus:"ui"}],{size:20});
      // A ring in the sky answers higher each time. The gym bell and a starter's whistle do the rest.
      if(specs[seat]?.kind==="plane"){const n=nearest(72+2*Math.round(f*9));return out([{...n,level:.45,bus:"ui",echo:.35},{...n,rate:n.rate*1.5,level:.35,delay:.09,bus:"ui",echo:.35}],{size:60,range:400})}
      return out(seat?[{key:"whistle",level:.5}]:[{key:"lap-bell",level:.7},{key:"lap-bell",level:.55,delay:.24}],{size:24,range:160});
    case "blast":return out([{key:"blast",level:.65+.4*f,rate:1.06-.16*f},{key:"crash-big",level:.4+.4*f,rate:.8,delay:.03},{key:"glass",level:.4,delay:.12}],{size:46,range:500,dip:[.3,.5]});
    case "say":return out([]);
    case "rescue":return out([{key:"swing",level:.6,rate:.7},{key:of==="body"||of==="boat"?"cloth":"land:"+of,level:.35,rate:1.1,delay:.12}]);
    case "honk":{const [key,rate]=horns[e.what??""]??["horn#0",.96+.08*r()];return out([{key,rate,level:.42,echo:.22}],{size:own?20:12,range:150})}
    case "shut":return out([{key:"door",level:.35,rate:.9}],{size:12,range:60});
  }
}
