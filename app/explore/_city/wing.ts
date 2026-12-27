import type { Game,Vehicle } from "../../../city/game";
import { axes,dot,face,swing } from "../../../city/ride";
import { clamp,mix } from "../../../city/spatial";
import type { Lens } from "./lens";

// The camera that chases a plane. It goes where the plane goes a moment later, over the top of a loop as well,
// leans partly into a roll, and always comes back to the horizon by itself. A steady one keeps its horizon level throughout.
export function wing(l:Lens,c:Vehicle,game:Game,dt:number,aspect:number,calm:boolean){
  const cut=l.still,[,roof,nose]=axes(c),go=[c.vx,c.vy,c.vz],v=Math.hypot(...go),pace=clamp(v/62),clear=c.y-Math.max(0,game.world.floor(c.x,c.z,c.y,.75)),narrow=clamp((1.25-aspect)/.75),ease=(k:number)=>cut?1:1-Math.exp(-dt*k);
  const cam=cut?{yaw:c.yaw,pitch:.12,roll:0}:{yaw:l.yaw,pitch:l.pitch,roll:calm?0:-l.roll};l.still=false;l.hold=Math.max(0,l.hold-dt*1.6);
  if(!l.hold){
    // Mostly where it points, partly where it really goes, so a slide and a stall can be seen.
    const flow=v>8&&dot(nose,go)>0?.35/v:0,flat=Math.hypot(nose[0],nose[2])||1,aim=calm?[nose[0]/flat,nose[1]*.4,nose[2]/flat]:nose.map((n,i)=>n*.65+go[i]*flow),e=axes(cam),[left,top,look]=e;
    if(!calm||roof[1]>.2){
      const x=dot(aim,left),y=dot(aim,top),far=Math.hypot(x,y),by=far>1e-6?Math.atan2(far,dot(aim,look))*ease(calm?2.2:6)/far:0;
      swing(look,left,x*by);swing(look,top,y*by);face(cam,e);
    }
    if(!calm)cam.roll+=(1.5*Math.sin(Math.atan2(-dot(roof,left),dot(roof,top)))-2.3*Math.sin(cam.roll)*Math.cos(cam.pitch))*Math.min(dt,.05);
  }
  if(calm)cam.roll=0;
  l.yaw=cam.yaw;l.pitch=cam.pitch;l.roll=-cam.roll;
  // Down by the waves it sits low behind the tail. Speed pulls it back and opens the lens.
  const low=clamp(1-(clear-2)/14)*Math.max(0,roof[1]),[,top,look]=axes(cam),rise=mix(2.7,1.3,low);
  l.far+=(mix(10.5,calm?12:16,pace)*(1+narrow*.24)-l.far)*ease(1.6);
  const x=c.x+top[0]*rise,y=c.y+1.5+top[1]*rise,z=c.z+top[2]*rise,w=game.world,n=Math.ceil(l.far/.9);
  let open=1;for(let i=2;i<=n;i++){const t=i/n*l.far;if(w.hit(x-look[0]*t,z-look[2]*t,.3,y-look[1]*t-.3,.6,0)){open=Math.max(.3,(i-1.2)/n);break}}
  l.gap+=(open-l.gap)*(cut?1:ease(open<l.gap?22:3));const far=l.far*Math.min(l.gap,open+.06);
  l.x=x-look[0]*far;l.z=z-look[2]*far;l.y=Math.max(y-look[1]*far,.9,w.floor(l.x,l.z,y-look[1]*far,.6)+.55);
  l.inside=!!w.hit(l.x,l.z,.15,l.y-.1,.2,0);l.ax=c.x;l.ay=c.y+1.5;l.az=c.z;
  l.fov+=((60+(calm?0:pace*pace*15+low*pace*4))*(1+narrow*.32)-l.fov)*ease(3);
  // The air lets go of the wings a little before the plane does.
  l.shake=calm?0:Math.max(0,l.shake-dt*2.6,c.ground?0:Math.max((c.wing?.stall??0)*.5,(c.wing?.warn??0)*.26),low*pace*.13);
}
