import * as old from "./pit-wall/classic.ts";
import * as current from "./pit-wall/strategy.ts";
import type { Season, Call,Timing } from "./pit-wall/strategy.ts";

export type Revision="original"|"traffic";
function classicNext(round:number,lap:number,field:Timing[],call:Call):Timing[]{
  // The original algorithm has no thermal or traffic penalty. Project
  // the timed pit exit solely for the animated timing display.
  const next=field.map(car=>{
    const result=old.runLap(round,lap,car,car.id?old.rival(round,lap,car):call);
    const pitLoss=result.stops>car.stops?old.rounds[round].pit:0;
    const exitTime=car.total+pitLoss+(result.last-pitLoss)*current.pitExit;
    return {...result,heat:1,warmup:0,traffic:0,pitLoss,exitTime,rejoin:0,ahead:-1,gap:0};
  });
  const exits=next.slice().sort((a,b)=>a.exitTime-b.exitTime||a.id-b.id);
  exits.forEach((e,i)=>{e.rejoin=i+1;if(i){e.ahead=exits[i-1].id;e.gap=e.exitTime-exits[i-1].exitTime}});
  return next;
}
function classicSim(round:number,calls:Call[]){
  const history:Timing[][]=[old.grid().map((c,i)=>({...current.grid()[i],...c,heat:1}))];
  calls.forEach((c,i)=>history.push(classicNext(round,i,history[i],c)));
  return history;
}
function classicStints(round:number,calls:Call[],history=classicSim(round,calls)){
  const stops=calls.flatMap((c,i)=>i&&c.tire!=="Stay out"?[i]:[]);
  return stops.map((start,i)=>{
    const end=stops[i+1]??calls.length;
    let alternate=history[start],paid=0;
    for(let lap=start;lap<end;lap++){
      alternate=classicNext(round,lap,alternate,{tire:"Stay out",pace:calls[lap].pace});
      if(!paid&&alternate[0].total>history[lap+1][0].total)paid=lap+1;
    }
    return {start:start+1,end,exit:history[start+1][0],paid,gain:+(alternate[0].total-history[end][0].total).toFixed(3)};
  });
}
const classic={simulate:classicSim,nextLap:classicNext,stints:classicStints};
export const rules=(revision:Revision)=>revision==="original"?classic:current;
export function standingsFor(season:Season,revision:Revision){
  return season.map((calls,i)=>current.classify(rules(revision).simulate(i,calls)[calls.length]));
}
