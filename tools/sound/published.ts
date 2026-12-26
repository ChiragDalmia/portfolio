import {octaves,propulsion,rolling} from "../../app/explore/_sound/car.ts";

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
