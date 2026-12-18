import {award,result,type Profile} from "./profile.ts";
export const cabinets=[
 ["Grand Prix","Choose a practice circuit or continue the shared cup. Set the quickest clean lap.","Best lap"],
 ["Pit Wall","Plan a stint or run the season. Make a tyre call each lap and protect your lead.","Best lap"],
 ["Follow the 510","Move the tram to the entry line at 87%. One crossing rings the bell.","Boundary accuracy"],
 ["Room 510","Pick up the original and send it to the laptop. Each successful delivery counts.","Deliveries"],
 ["Northern Lights","Rise, dip and rise again. Change direction at each ribbon.","Clean gates"],
 ["Studio Shift","Resize, scrub the motion, test a signup and pick a descriptive title.","First tries"],
 ["Switchyard","Set both points for the matching platform, then release each tram. Five departures.","Arrivals"],
 ["Breakpoint","Fit each shopfront to the available width. Keep the type readable and give each card room.","Layout checks"],
 ["Wheel Crew","Read the forecast, fit the right tyres in order, then wait for a clear exit.","Clean changes"],
 ["Snow Day","Plough the snowy blocks in the fewest moves. Keep the bus stop clear and return to the depot.","Efficiency"],
 ["Harbour Lights","Watch the wheel, then repeat the lamps by shape. Each round adds one lamp.","Longest sequence"],
 ["Parcel Panic","Pair parcels for nearby stops, then plan a short route back to the depot.","Stops within budget"],
] as const;
export const numberOf=(n:number)=>String(n).padStart(2,"0");
export function key(n:number,practice=false){return "cabinet-"+numberOf(n)+(practice?"-steps":"")}
export function stamp(p:Profile,n:number,score:number,practice=false){
  if(!Number.isInteger(n)||n<1||n>12||!Number.isFinite(score)||score<0)return;
  const id=key(n,practice);
  if(n<3)p.scores[id]=Math.min(p.scores[id]??Infinity,score);
  else if(n===4)p.scores[id]=(p.scores[id]??0)+1;
  else result(p,id,score);
  award(p.outcomes,key(n));
  for(const row of [0,1]){
    if(cabinets.slice(0,6).every((_,i)=>p.outcomes.includes(key(1+row*6+i))))
      award(p.unlocks,row===0?"arcade-scarf":"neon-paint");
  }
}
