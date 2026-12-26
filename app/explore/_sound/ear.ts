import type {Game} from "../../../city/game.ts";
import {along,cellSize,nearestAlong,north,nx,shore,west} from "../../../city/land.ts";
import type {Block} from "../../../city/plan.ts";
import {clamp} from "../../../city/spatial.ts";
import {surface,type World} from "../../../city/world.ts";
import type {Hall} from "./space.ts";
import type {Way} from "./stage.ts";

export type Spot={x:number;y:number;z:number};
export type Placed={d:number;pan:number;level:number;cut:number;way:Way};
// You hear from just behind your own head, and turn it with the camera.
export class Ear {
  x=0;y=0;z=0;yaw=0;world?:World;
  set(at:Spot,eye:Spot&{yaw:number},world:World){const k=.3;this.x=at.x+(eye.x-at.x)*k;this.y=at.y+(eye.y-at.y)*k;this.z=at.z+(eye.z-at.z)*k;this.yaw=eye.yaw;this.world=world}
  // How loud, how far to the side and how dull. It stays near full loudness within `size` metres.
  place(p:Spot,size:number,range:number):Placed{
    const dx=p.x-this.x,dy=p.y-this.y,dz=p.z-this.z,d=Math.hypot(dx,dy,dz),s=Math.sin(this.yaw),c=Math.cos(this.yaw),front=dx*s+dz*c,right=dz*s-dx*c,behind=clamp(-front/(d+3));
    // Something at arm's length is in front of you as much as beside you.
    return {d,pan:clamp(right/(4+d*.8),-.92,.92),level:size/(size+d)*clamp((range-d)/(range*.35)),cut:18000/(1+(d/34)**1.3)*(1-.35*behind),way:[right,dy,front+(d<3?1.5:0)]};
  }
  // How much of the way from here to there is through something solid, in metres. A fence is not a wall, and sound comes round a lamp post.
  walls(p:Spot,most=70){
    const {world:w}=this;if(!w)return 0;const dx=p.x-this.x,dy=p.y-this.y,dz=p.z-this.z,d=Math.hypot(dx,dz);if(d<2||d>most)return 0;
    const n=Math.min(40,Math.ceil(d/1.4));let thick=0;for(let i=1;i<n;i++){const u=i/n,b=w.hit(this.x+dx*u,this.z+dz*u,.05,this.y+dy*u,.1,0)?.block;if(b&&Math.min(b.w,b.d)>.6)thick+=d/n}
    return thick;
  }
  // What a wall leaves: most of the bass, little of the rest.
  behind(q:Placed,thick:number):Placed{if(thick<=0)return q;const k=clamp(thick/7);return {...q,level:q.level*(.62-.3*k),cut:Math.min(q.cut,1500-900*k)}}
  // The kind of place this is, by how far off the walls are in eight directions and whether there is a lid on it.
  zone():Hall{
    const {world:w,x,y,z}=this;if(!w)return "open";let walls=0,near=0;
    for(let i=0;i<8;i++){const a=i*Math.PI/4,s=Math.sin(a),c=Math.cos(a);for(let d=2;d<=26;d+=2){const b=w.hit(x+s*d,z+c*d,.3,y+1,1,0)?.block;if(b&&Math.min(b.w,b.d)>2){walls++;if(d<=9)near++;break}}}
    const lid=w.near(x,z).some(b=>b.kind!=="rail"&&(b.hang?b.top-b.hang:b.base)>y+.4&&(b.hang?b.top-b.hang:b.base)<y+9&&inside(b,x,z));
    return lid?"tunnel":walls>=4||near>=3?"street":"open";
  }
}
const inside=(b:Block,x:number,z:number)=>{const dx=x-b.x,dz=z-b.z,s=Math.sin(b.yaw),c=Math.cos(b.yaw);return Math.abs(dx*c-dz*s)<=b.w/2&&Math.abs(dx*s+dz*c)<=b.d/2};
// The same list as `soils` in city/shape.ts, by ear.
const laid=["","pavement","pavement","grass","asphalt","sand","pavement","pavement"];
// What is under a point, as a foot or a tyre would tell it.
export function footing(game:Game,x:number,y:number,z:number):string{
  const {world,plan}=game,d=shore(x,z);
  let top=world.land(x,z),deck:Block|undefined;
  for(const b of world.near(x,z)){
    if(b.kind==="rail")continue;
    if(!inside(b,x,z))continue;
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
