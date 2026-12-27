import { along,nearestAlong,shore } from "./land.ts";
import { gigs } from "./missions.ts";
import type { Save } from "./save.ts";
import type { Point } from "./spatial.ts";
import type { Town } from "./town.ts";

// Where somebody finds himself after the page was closed under him, and what he is told about it.
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
export const washed="The page was closed at sea, so you are on the nearest shore.",landed="The page was closed in the air, so you are on the ground below.",stepped="The page was closed on a roof, so you are down at the door.";
// Dry ground with room for a person, looked for in rings around him.
function land(t:Town,p:Point){
  const w=t.game.world;
  for(let r=0;r<900;r+=r<60?3:9){const n=r?Math.min(40,8+r/4|0):1;for(let i=0;i<n;i++){const a=i/n*Math.PI*2,x=p.x+Math.sin(a)*r,z=p.z+Math.cos(a)*r,y=w.land(x,z);if(shore(x,z)>4&&w.floor(x,z,y+1,1.2)<y+1&&!w.hit(x,z,.6,y+.2,1.6))return {x,z,y:w.floor(x,z,y+1,1.2)}}}
}
type Berth=Pick<Save,"at"|"how">;
export function berth(t:Town,old?:Point):Berth|undefined{
  const g=t.game,h=g.hero,d=t.room&&t.doors[t.room.door.id],w=g.world,at=(p:Point&{y:number;yaw?:number},how?:Save["how"]):Berth=>({at:{x:p.x,y:p.y,z:p.z,yaw:p.yaw??h.yaw},how});
  if(d)return at(d);
  const c=g.riding,floor=w.floor(h.x,h.z,h.y+.5),sea=shore(h.x,h.z)<1&&floor<.3;
  if(!sea&&h.ground&&h.y<40&&(h.state==="foot"||h.state==="ride"))return at(h);
  // A hop or a tumble is over in a moment, and the last place is still round the corner.
  if(!sea&&h.y-floor<8&&h.y<40&&old&&gap(old,h)<60)return;
  if(!sea&&h.ground&&!c||!sea&&h.y>=40&&h.y-floor<3){
    const b=t.doors.filter(o=>gap(o,h)<Math.hypot(o.building.w,o.building.d)/2+8).sort((p,q)=>gap(p.building,h)-gap(q.building,h))[0];if(b)return at(b,"roof");
    const s=g.plan.tracks.map(o=>[o,nearestAlong(o,h)] as const).sort((p,q)=>p[1].d-q[1].d)[0],q=along(s[0],s[1].s),p=land(t,q);if(p)return at(p,"roof");
  }
  const p=land(t,h);return p&&at(p,sea?"sea":"air");
}
const hands:Record<string,string>={courier:"Your parcel run was dropped when you left. Moxie has another.",taxi:"Your fare got out when you left. Any hotel has another.",boat:"The boat trip was dropped when you left. Ask Cap Ferro again.",tow:"The car recovery was dropped when you left. Ask Nana Bolt again.",cones:"The cone course was dropped when you left. Safe Enough has it.",bowl:"Your bowling was dropped when you left. The lane is still there."};
export const doing=(t:Town)=>t.missions.now?.id??t.jobs.now?.kind??(t.school.now?"cones":t.bowl&&t.bowl.phase!=="over"?"bowl":undefined);
// One line for each thing that is not as he left it. A mission also gets its arrows back, so he can walk straight to where it starts.
export function news(t:Town,{doing:id,how}:Pick<Save,"doing"|"how">){
  const out=how?[{sea:washed,air:landed,roof:stepped}[how]]:[],m=gigs.find(o=>o.id===id),s=t.missions;
  if(m){const again=s.done.has(m.id)&&gigs.some(o=>!s.done.has(o.id));if(!again){s.near=m;s.led=true}out.push('"'+m.title+'" was dropped when you left. '+(again?s.speaker(m.who)+" has it again.":"Follow the arrow to start again."))}
  else if(id&&hands[id])out.push(hands[id]);return out;
}
