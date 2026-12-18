import type { Runtime } from "../runtime";

export type Controls={
  step:boolean;
  finish:(score:number,won:boolean,text:string)=>void;
  start:()=>void;
  r:Runtime;
};
export type Round={score:number;won:boolean;text:string};
