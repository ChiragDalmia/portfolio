import { cell,key,night } from "./flow.ts";
import { shore } from "./land.ts";

// Nobody walks about in swimwear at night. This is who they are with something on.
const dressed:Record<string,string>={surfer:"skater",lifeguard:"tourist",gym:"skater",yogi:"foodie",bather:"tourist",dancer:"influencer"};
// Out of your sight they put something on, and four in five leave the beach. In the morning they are back in their swimwear.
night.fall=(flow,fresh)=>{
  const {game:g,dull}=flow,h=g.hero,n=g.actors.length,first=!flow.turn,away=(x:number,z:number)=>fresh||first&&Math.hypot(x-h.x,z-h.z)>25||flow.hidden(x,z,110,30);
  for(let i=fresh||first?n:Math.min(n,14);i--;){
    const a=g.actors[flow.turn++%n];if(a.fixed||a.stay||a.state!=="stroll"||a.id[0]!=="p"||!away(a.x,a.z))continue;
    if(dull&&dressed[a.kind]){a.day=a.kind;a.kind=dressed[a.kind]}else if(!dull&&a.day){a.kind=a.day;a.day=undefined}
    if(!dull||a.floor!==undefined||shore(a.x,a.z)>95||a.y>2.2||a.roll<.2)continue;
    const free=[0,1,2].flatMap(k=>[...flow.slots.get(key(40+k,a.z+(k-1)*cell))??[],...flow.slots.get(key(22,a.z+(k-1)*cell))??[]]).filter(s=>!s.sand&&!s.queue&&away(s.x,s.z)&&!g.actors.some(o=>Math.abs(o.x-s.x)<3&&Math.abs(o.z-s.z)<3)),s=free[Math.floor(a.roll*free.length)];
    if(s&&Math.hypot(s.x-h.x,s.z-h.z)>9)Object.assign(a,{x:s.x,y:s.y,z:s.z,home:{x:s.x,z:s.z},axis:s.yaw,walk:10,yaw:s.yaw??0,look:undefined,role:undefined,pal:undefined,vx:0,vy:0,vz:0,goal:undefined,until:0});
  }
};
