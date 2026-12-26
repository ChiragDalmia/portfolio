import type {Game} from "../../../city/game.ts";
import {along,cellSize,nearestAlong,north,nx,shore,west} from "../../../city/land.ts";
import type {Block} from "../../../city/plan.ts";
import {clamp} from "../../../city/spatial.ts";
import {surface} from "../../../city/world.ts";

export type Spot={x:number;y:number;z:number};
export type Placed={d:number;pan:number;level:number;cut:number};
// You hear from just behind your own head, and turn it with the camera.
export class Ear {
  x=0;y=0;z=0;yaw=0;
  set(at:Spot,eye:Spot&{yaw:number}){const k=.3;this.x=at.x+(eye.x-at.x)*k;this.y=at.y+(eye.y-at.y)*k;this.z=at.z+(eye.z-at.z)*k;this.yaw=eye.yaw}
  // How loud, how far to the side and how dull. It stays near full loudness within `size` metres.
  place(p:Spot,size:number,range:number):Placed{
    const dx=p.x-this.x,dy=p.y-this.y,dz=p.z-this.z,d=Math.hypot(dx,dy,dz),s=Math.sin(this.yaw),c=Math.cos(this.yaw),behind=clamp(-(dx*s+dz*c)/(d+3));
    return {d,pan:clamp((dz*s-dx*c)/(4+d*.8),-.92,.92),level:size/(size+d)*clamp((range-d)/(range*.35)),cut:18000/(1+(d/34)**1.3)*(1-.35*behind)};
  }
}
// The same list as `soils` in city/shape.ts, by ear.
const laid=["","pavement","pavement","grass","asphalt","sand","pavement","pavement"];
// What is under a point, as a foot or a tyre would tell it.
export function footing(game:Game,x:number,y:number,z:number):string{
  const {world,plan}=game,d=shore(x,z);
  let top=world.land(x,z),deck:Block|undefined;
  for(const b of world.near(x,z)){
    if(b.kind==="rail")continue;
    const dx=x-b.x,dz=z-b.z,s=Math.sin(b.yaw),c=Math.cos(b.yaw);
    if(Math.abs(dx*c-dz*s)>b.w/2||Math.abs(dx*s+dz*c)>b.d/2)continue;
    const t=surface(b,x,z);if(t>top-.02&&t<=y+.8){top=t;deck=b}
  }
  if(d<0&&top<-.2&&y<.5)return "water";
  const planks=Math.abs(z+250)<28&&x>47||x>52&&x<68&&z>-487&&z<-47||d<2&&Math.abs(z+30)>12;
  if(deck&&planks)return "wood";
  for(const t of plan.tracks){
    const n=nearestAlong(t,{x,z}),half=t.way.width/2;
    if(n.d<half+t.way.walk&&Math.abs(along(t,n.s).y-top)<2)return n.d<half?"asphalt":"pavement";
  }
  if(deck)return "pavement";
  return laid[plan.zone[Math.floor((z-north)/cellSize)*nx+Math.floor((x-west)/cellSize)]??0]||(x>49&&z<108&&z>-512||d<11?"sand":"grass");
}
