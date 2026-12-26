import type { Look,Shot } from "./film.ts";
import type { Vehicle } from "./game.ts";
import type { Story } from "./story.ts";

// The street is closed while the camera runs. Nothing drives within eight metres of the lens or between it and what it looks at, and nobody strolls through the picture.
// The wide picture and the one on an upright phone both count, so the town is the same whichever of them is on.
type Eye={x:number;y:number;z:number;ux:number;uz:number;far:number;rise:number;back:number;side:number};
const room=8,eye=([x,y,z,tx,ty,tz,fov=46]:Look,back:number,shape=1.6):Eye=>{const far=Math.hypot(tx-x,tz-z)||.01;return {x,y,z,ux:(tx-x)/far,uz:(tz-z)/far,far,rise:(ty-y)/far,back:far*back,side:Math.tan(fov*Math.PI/360)*shape}};
// A narrow screen without a shot of its own stands up to half as far off again (see lens.ts).
const eyes=(s:Story,shot:Shot,ks:number[],now?:Look)=>[...now?[eye(now,shot.tall?0:.47)]:[shot.from,shot.to??shot.from].map(f=>eye(f(s),shot.tall?0:.47)),...shot.tall?ks.map(k=>eye(shot.tall!(s,k),0,.5)):[]];
// Whether something this wide and this high, standing there, is in the way.
const blocks=(e:Eye,x:number,y:number,z:number,round:number,wide:number,high:number)=>{
  const dx=x-e.x,dz=z-e.z,on=dx*e.ux+dz*e.uz,off=Math.abs(dx*e.uz-dz*e.ux),behind=Math.max(-e.back,Math.min(0,on))-on;
  return Math.abs(e.y-y)<7&&(on<0?Math.hypot(off,behind):Math.hypot(off,on))<round||on>0&&on<Math.min(e.far-1.2,30)&&off<wide&&e.y+e.rise*on<y+high&&e.y+e.rise*on>y-.5;
};
// Up to whoever it is about, the whole width of the picture belongs to them.
const beside=(e:Eye,x:number,y:number,z:number,spare:number)=>{const dx=x-e.x,dz=z-e.z,on=dx*e.ux+dz*e.uz;return Math.abs(e.y-y)<7&&on>-spare&&on<Math.min(e.far+1.5,14)+spare&&Math.abs(dx*e.uz-dz*e.ux)<Math.max(0,on)*e.side+spare};
const inWay=(all:Eye[],c:Vehicle,t=0)=>all.some(e=>blocks(e,c.x+c.vx*t,c.y,c.z+c.vz*t,room,2.6,c.model==="bus"||c.model==="van"||c.model==="camper"?3.4:2));
// Traffic, and nobody the story has put there.
const town=(s:Story,c:Vehicle)=>c.driver==="npc"&&!c.keep&&!c.loan&&!s.fleet.has(c.id)&&!s.chasers.includes(c);

// On the cut, whatever is in the way was never there.
export function clear(s:Story,shot:Shot){
  const g=s.game;if(g.city)return;const all=eyes(s,shot,[0,1]);
  for(const c of g.cars)if(town(s,c)&&[0,.8].some(t=>inWay(all,c,t)))for(let i=0;i<4&&inWay(all,c);i++)g.respawn(c);
  // Nobody performs for a film they are not in, and whoever stood in front of it stands beside somebody else. In a long view only the front of the picture is kept free.
  const front=all.map(e=>e.far<40?e:{...e,far:16}),folk=g.actors.filter(a=>!a.fixed&&!a.stay&&a.floor===undefined&&a.state!=="down"&&a.state!=="drive"&&!s.extras.has(a.id)&&!s.fans.includes(a)),hit=(a:{x:number;y:number;z:number;vx:number;vz:number},wide:number)=>[0,1.5,3,4.5].some(t=>front.some(e=>blocks(e,a.x+a.vx*t,a.y,a.z+a.vz*t,1.9+wide,wide,1.9)||beside(e,a.x+a.vx*t,a.y,a.z+a.vz*t,wide*2-.9)));
  let out:typeof folk|undefined;
  for(const a of folk){
    if(all.every(e=>Math.hypot(a.x-e.x,a.z-e.z)>60))continue;if(a.role==="watch"||a.role==="act")a.role=undefined;if(a.state==="cheer"||a.state==="film"){a.state="stroll";a.until=0}
    if(!hit(a,.8))continue;out??=folk.filter(o=>!hit(o,3)).sort((p,q)=>Math.hypot(q.x-all[0].x,q.z-all[0].z)-Math.hypot(p.x-all[0].x,p.z-all[0].z));
    const to=out.pop();if(to)Object.assign(a,{x:to.x+.9,y:to.y,z:to.z,home:{x:to.x+.9,z:to.z},axis:to.axis,goal:undefined,pal:undefined,vx:0,vz:0});
  }
}
// While it runs, traffic waits its turn. What the lens itself has caught up with goes once it is behind it.
export function hold(s:Story,shot:Shot,now:Look,k:number){
  const g=s.game;if(g.city)return;const all=eyes(s,shot,[k],now);
  for(const c of g.cars){
    if(!town(s,c)||Math.abs(c.x-now[0])>60||Math.abs(c.z-now[2])>60)continue;
    const inside=inWay(all,c);if(inside&&all.every(e=>(c.x-e.x)*e.ux+(c.z-e.z)*e.uz<-3))g.respawn(c);
    else if(inside||[.5,1,1.5].some(t=>inWay(all,c,t))){
      // Slowly at first, and then not at all: the one behind may be leaning on it.
      const k=Math.hypot(c.vx,c.vz)<3?0:.9;c.daze=.2;c.vx*=k;c.vz*=k}
  }
}
