import { circuits,drivers,type Result } from "./circuit.ts";

export type Cup={races:Result[];qualifying:Result|null;records:number[]};
export const emptyCup:Cup={races:[],qualifying:null,records:[]};
export function validResult(value:Result){
  return !!value&&Number.isFinite(value.time)&&value.time>0&&Number.isFinite(value.bestLap)&&value.bestLap>0&&
    Array.isArray(value.order)&&value.order.length===drivers.length&&drivers.every((_,i)=>value.order.includes(i));
}
export function validCup(cup:Cup){
  return !!cup&&Array.isArray(cup.races)&&cup.races.length<=circuits.length&&cup.races.every(validResult)&&
    (cup.qualifying===null||cup.races.length<circuits.length&&validResult(cup.qualifying))&&
    Array.isArray(cup.records)&&cup.records.length>=cup.races.length&&cup.records.length<=circuits.length&&
    cup.records.every(n=>Number.isFinite(n)&&n>0);
}
