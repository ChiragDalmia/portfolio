import type { WebGLRenderer } from "three";
import type { Quality } from "../../city/time.ts";
import type { Skyline,Street } from "../../city/atlas.ts";
import type { Result } from "./circuit.ts";

export type GameHost={
  surface:HTMLCanvasElement;
  isolated:boolean;
  practice?:number;
  passenger?:boolean;
  small:boolean;
  reduced:boolean;
  flat:boolean;
  quality:Quality;
  skyline:Skyline[];
  terrain:(x:number,z:number)=>number;
  roads:Street[];
  borrow:()=>WebGLRenderer;
  release:()=>void;
  leave:()=>void;
  result:(id:string,result:Result,round:number,classification?:Result[])=>void;
  record:(key:string,time:number,ghost?:number[])=>void;
  ghost?:(key:string)=>number[]|undefined;
};
