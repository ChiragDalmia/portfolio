import { bed } from "./crowd.ts";
import { cell,key,night } from "./flow.ts";
import type { Actor } from "./game.ts";
import { shore } from "./land.ts";
import type { Prop } from "./plan.ts";

// Nobody walks about in swimwear at night. This is who they are with something on.
const dressed:Record<string,string>={surfer:"skater",lifeguard:"tourist",gym:"skater",yogi:"foodie",bather:"tourist",dancer:"influencer"};
let beds:Prop[]|undefined;
// Out of your sight they put something on, and four in five leave the beach. In the morning they are back in their swimwear.
night.fall=(flow,fresh)=>{
  const {game:g,dull,hour}=flow,h=g.hero,{wet}=g.world,n=g.actors.length,first=!flow.turn,away=(x:number,z:number)=>fresh||first&&Math.hypot(x-h.x,z-h.z)>25||flow.hidden(x,z,110,30);
  // The first drops, or the sun low over the sea, and those you can see get up as well, and walk off the sand on their own feet.
  const time=wet>.02||hour>18.9||hour<5.4;
  if(time&&g.crowd.sunny&&wet<.2){const p=(beds??=g.plan.props.filter(bed)).find(p=>Math.hypot(p.x-h.x,p.z-h.z)<75&&!g.crowd.up.has(p)&&!g.gone.has(p));if(p){g.crowd.up.add(p);g.actors.push(g.person(bed(p),"","bather",p.x,p.z,p.yaw,14))}}
  for(let i=fresh||first?n:Math.min(n,14);i--;){
    const a=g.actors[flow.turn++%n];if(a.fixed||a.stay||a.state!=="stroll"||a.id[0]!=="p"&&a.kind!=="bather")continue;
    const gone=away(a.x,a.z),bare=a.kind in dressed;if(gone&&dull&&bare){if(a.kind!=="bather")a.day=a.kind;a.kind=dressed[a.kind]}else if(gone&&!dull&&!time&&a.day){a.kind=a.day;a.day=undefined}
    
    // Whoever has run up against a hut tries for another way home.
    if(gone?!dull:!time||shore(a.home.x,a.home.z)>95&&a.goal)continue;if(a.floor!==undefined&&!bare||shore(a.x,a.z)>95||a.y>2.2||a.roll<.2&&!(bare&&!gone))continue;
    const all=[0,1,2].flatMap(k=>[...flow.slots.get(key(40+k,a.z+(k-1)*cell))??[],...flow.slots.get(key(22,a.z+(k-1)*cell))??[]]).filter(s=>!s.sand&&!s.queue&&(!gone||away(s.x,s.z)&&!g.actors.some(o=>Math.abs(o.x-s.x)<3&&Math.abs(o.z-s.z)<3))),out=gone?all:all.filter(s=>away(s.x,s.z)),free=out.length?out:all,s=free[Math.floor((a.roll+hour*5)%1*free.length)];if(!s)continue;
    const home:Partial<Actor>={home:{x:s.x,z:s.z},axis:s.yaw,walk:10,floor:undefined,look:undefined,role:undefined,pal:undefined};
    if(!gone)Object.assign(a,home,{goal:{x:s.x,z:s.z},until:g.time+60,rest:0,pace:Math.max(a.pace,wet>.02?2.9:1.7)});
    else if(Math.hypot(s.x-h.x,s.z-h.z)>9)Object.assign(a,home,{x:s.x,y:s.y,z:s.z,yaw:s.yaw??0,vx:0,vy:0,vz:0,goal:undefined,until:0});
  }
};
