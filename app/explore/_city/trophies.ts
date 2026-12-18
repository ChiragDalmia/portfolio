import { gpKey,pitKey,read } from "../campaign.ts";
import { emptyCup,validCup } from "../cup.ts";
import { standings, type Result } from "../circuit.ts";
import { award,type Profile } from "../../../city/profile.ts";
import { hash } from "../../../city/spatial.ts";

export function register(p:Profile,id:string,result:Result,round:number,cup?:Result[]){
  const key="result:"+id+":"+round+":"+hash(510,JSON.stringify(result)).toString(36);
  if(!Number.isFinite(result.time)||result.time<=0)return false;
  const updated=award(p.outcomes,key);
  const score=id+"-best-"+round;
  p.scores[score]=Math.min(p.scores[score]??Infinity,result.bestLap);
  if(cup?.length===3){
    const placement=1+standings(cup).findIndex(v=>v.id===0);
    const name="cup:"+id;
    award(p.outcomes,name+":"+hash(510,JSON.stringify(cup)));
    p.scores[name]=Math.min(placement,p.scores[name]??Infinity);
    award(p.unlocks,"trophy-"+id);
  }
  return updated;
}
export async function restoreTrophies(disk:Storage,p:Profile) {
  const gp=read(disk,gpKey,emptyCup,validCup);
  let changed=false;
  if(!gp.invalid&&!gp.conflict){
    const v=gp.value;
    v.races.forEach((r,i)=>{if(register(p,"grand-prix",r,i,v.races.slice(0,i+1)))changed=true});
    if(v.qualifying&&register(p,"qualifying",v.qualifying,v.races.length))changed=true;
  }
  if(disk.getItem(pitKey)){
    const [{validSeason,rounds},{standingsFor}]=await Promise.all([import("../pit-wall/strategy.ts"),import("../rules.ts")]);
    const pw=read(disk,pitKey,[[]],validSeason);
    if(!pw.choose&&!pw.invalid&&!pw.conflict){
      const roundsPlayed=pw.value.filter((v,i)=>v.length===rounds[i].water.length);
      const races=standingsFor(roundsPlayed,pw.rules);
      races.forEach((r,i)=>{if(register(p,"pit-wall-"+pw.rules,r,i,races.slice(0,i+1)))changed=true});
    }
  }
  return changed;
}
