import {octaves,propulsion,rolling} from "../../app/explore/_sound/car.ts";
import {passby,thirds} from "../../app/explore/_sound/tram.ts";

// Figures measured on the real thing. Only the shape matters here, so every
// comparison lines the two curves up on their average first.
export type Target={at:number[];level:number[];width:number;source:string;link:string};
const energy=(list:number[])=>10*Math.log10(list.reduce((s,v)=>s+10**(v/10),0));
export function carAt(kmh:number,part:"both"|"tyres"|"engine"="both"):Target{
  const level=octaves.map((_,i)=>{
    const roll=rolling[i][0]+rolling[i][1]*Math.log10(kmh/70),push=propulsion[i][0]+propulsion[i][1]*(kmh-70)/70;
    return part==="tyres"?roll:part==="engine"?push:energy([roll,push]);
  });
  return {at:octaves,level,width:1,source:"EU common noise method, light vehicles (Directive 2015/996, table F-1)",link:"https://eur-lex.europa.eu/eli/dir/2015/996/oj"};
}
export const tram:Target={at:thirds,level:passby,width:3,source:"Tram pass-bys at 55 km/h, Sun, Thompson et al., Applied Acoustics 170 (2020)",link:"https://doi.org/10.1016/j.apacoust.2020.107536"};
const above=[400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000];
const rainfall={source:"Rain at 30 mm/h, Sato et al., Applied Acoustics 172 (2021)",link:"https://doi.org/10.1016/j.apacoust.2020.107616"};
export const rain:Record<"street"|"leaves",Target>={
  street:{at:above,level:[37,38,39,39.5,40,41.5,41,41,41,41,39,36,34,33,31.5],width:3,...rainfall},
  leaves:{at:above,level:[42,44.5,47,48.5,49,48.5,48,48,47.5,47,46,45,42.5,40,36.5],width:3,...rainfall},
};
const shore=[100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000];
export const water:Target={at:shore,level:shore.map(f=>f<=1600?0:-5.5*Math.log2(f/1600)),width:3,
  source:"Waves at the shore, Tollefsen and Byrne, Canadian Acoustics 39 (2011)",link:"https://jcaa.caa-aca.ca/index.php/jcaa/article/view/2485"};
// Brightness in hertz of lab-made footsteps that listeners named correctly.
export const steps={source:"Lab-made footsteps that listeners named by ear, Turchet et al., Applied Acoustics 111 (2016), table 1",link:"https://discovery.ucl.ac.uk/id/eprint/1489922/",
  bright:{pavement:[1121,2093],wood:[777,1878],snow:[6085,6326],path:[10274,10509],water:[935,1905]} as Record<string,[number,number]>};
