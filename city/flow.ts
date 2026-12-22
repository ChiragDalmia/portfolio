import { tempers } from "./cast.ts";
import type { Actor,Game,Vehicle } from "./game.ts";
import { along,coast,nearestAlong,track,type Track } from "./land.ts";
import { paints } from "./plan.ts";
import { speed } from "./ride.ts";
import { wrap,type Point } from "./spatial.ts";

type Slot=Point&{y:number;yaw?:number;sand:boolean};
const sandy=new Set(["surfer","influencer","kid","gym","lifeguard","detector","yogi","dancer","retiree"]),cell=60,key=(x:number,z:number)=>(Math.floor(x/cell)+99)*999+Math.floor(z/cell)+99;
// Buggies have the run of the wet sand and carts the promenade.
const rough=new Set(["buggy","moto","pickup","cart","convertible"]);
const lane=(id:string,points:number[][])=>track({id,name:id,kind:"track",width:9,walk:0,marks:0,traffic:true,points});
export const sands=[lane("sand",[[108,-440],[108,-275],[119,-262],[119,-238],[107,-224],[107,-50],[110,-38],[110,-22],[107,-8],[108,60]]),lane("prom",[[178,118],[185,130],[189,142],[191,160],[192,200],[192,240],[193,285],[192,308],[184,320],[176,332],[168,342]])];
// The city is always busy where you are. Everyone arrives from somewhere you cannot see.
export class Flow {
  game:Game;slots=new Map<number,Slot[]>();roads:Track[];people:number;cars:number;was:Point;folk:Actor[]=[];
  constructor(game:Game,small:boolean){
    this.game=game;this.people=small?7:11;this.cars=small?4:7;this.was={...game.hero};this.roads=[...game.plan.tracks.filter(t=>t.way.traffic),...sands];
    const w=game.world,add=(x:number,z:number,y:number,sand:boolean,yaw?:number)=>{const f=w.floor(x,z,y,.7);if(Math.abs(f-y)>1.2||w.hit(x,z,.6,f,1.7))return;const k=key(x,z),l=this.slots.get(k),s={x,z,y:f,yaw,sand};if(l)l.push(s);else this.slots.set(k,[s])};
    for(const t of game.plan.tracks)if(t.way.walk||t.way.kind==="loop")for(let s=6;s<t.length-6;s+=9)for(const k of [-1,1]){const p=along(t,s),l=(t.way.width/2+(t.way.walk?t.way.walk*.55:2))*k;add(p.x+Math.cos(p.yaw)*l,p.z-Math.sin(p.yaw)*l,p.y,false,p.yaw)}
    for(let z=-480,i=0;z<70;z+=11,i++)for(let x=63+i%2*5;x<coast(z)-7;x+=11)if(Math.abs(x-107)>4)add(x,z,w.land(x,z),true);
    for(let z=104,i=0;z<345;z+=11,i++)for(let x=128+i%2*5;x<coast(z)-5;x+=11)if(Math.abs(x-190)>4)add(x,z,w.land(x,z),true);
  }
  // Behind you, behind a building, or too far off to notice.
  hidden(x:number,z:number,far:number,near=24){
    const g=this.game,h=g.hero,dx=x-h.x,dz=z-h.z,d=Math.hypot(dx,dz);if(d>far)return true;if(d<near)return false;
    if(Math.abs(wrap(Math.atan2(dx,dz)-g.view))>1.45)return true;
    const n=Math.ceil(d/5),y=Math.max(0,h.y)+2.6;for(let i=1;i<n;i++)if(g.world.hit(h.x+dx*i/n,h.z+dz*i/n,.1,y,.4,1.5)?.block.kind==="wall")return true;
    return false;
  }
  unseen(x:number,z:number,yaw:number){for(const k of [-8,0,8])if(!this.hidden(x+Math.cos(yaw)*k,z-Math.sin(yaw)*k,175))return false;return true}
  step(){
    const g=this.game,h=g.hero;if(g.tick%10!==1)return;
    const fresh=g.tick<3||Math.hypot(h.x-this.was.x,h.z-this.was.z)>40;this.was={x:h.x,z:h.z};
    this.folk=g.actors.filter(a=>a.state!=="drive"&&Math.abs(a.x-h.x)<70&&Math.abs(a.z-h.z)<70);
    if(h.y>30)return;
    const v=Math.hypot(h.vx,h.vz),reach=v>14?Math.min(1.5,80/v):0,at={x:h.x+h.vx*reach,z:h.z+h.vz*reach};
    this.fill(at,fresh);this.drive(at,fresh);
  }
  fill(at:Point,fresh:boolean){
    const g=this.game,h=g.hero;let near=0;for(const a of g.actors)if(a.state!=="drive"&&Math.hypot(a.x-at.x,a.z-at.z)<56)near++;
    if(near>=this.people)return;
    const free:Slot[]=[];for(const dx of [-cell,0,cell])for(const dz of [-cell,0,cell])for(const s of this.slots.get(key(at.x+dx,at.z+dz))??[]){const d=Math.hypot(s.x-at.x,s.z-at.z);if(d<52&&(fresh?Math.hypot(s.x-h.x,s.z-h.z)>9:this.hidden(s.x,s.z,105)))free.push(s)}
    if(!free.length)return;
    const idle=g.actors.filter(a=>!a.fixed&&!a.stay&&a.floor===undefined&&a.kind!=="goon"&&a.state==="stroll"&&Math.hypot(a.x-h.x,a.z-h.z)>110&&Math.hypot(a.x-at.x,a.z-at.z)>70);
    for(let n=fresh?this.people-near:3;n--&&idle.length&&free.length;){
      const s=free.splice(Math.floor(g.rng()*free.length),1)[0];if(g.actors.some(a=>Math.abs(a.x-s.x)<3&&Math.abs(a.z-s.z)<3)){n++;continue}
      let best=0,most=-1;idle.forEach((a,i)=>{const k=Math.min(400,Math.hypot(a.x-h.x,a.z-h.z))+(sandy.has(a.kind)===s.sand?500:0);if(k>most){most=k;best=i}});
      const a=idle.splice(best,1)[0];Object.assign(a,{x:s.x,y:s.y,z:s.z,home:{x:s.x,z:s.z},axis:s.yaw,walk:g.rng()<.3?0:12,yaw:s.yaw===undefined?g.rng()*6.283:s.yaw+(g.rng()<.5?0:Math.PI),vx:0,vy:0,vz:0,goal:undefined,until:0,hush:0,sore:0,hp:2,cash:tempers[a.kind]?.cash??0});
    }
  }
  drive(at:Point,fresh:boolean){
    const g=this.game,h=g.hero;let close=0,round=0;const spare:Vehicle[]=[];
    for(const c of g.cars){
      if(c.driver!=="npc"||!c.track)continue;const d=Math.hypot(c.x+c.vx*1.4-at.x,c.z+c.vz*1.4-at.z),e=Math.hypot(c.x-h.x,c.z-h.z);
      if(d<54&&speed(c)>1.5)close++;if(d<150)round++;else if(e>105&&(e>230||this.hidden(c.x,c.z,190)))spare.push(c);
    }
    if(!spare.length||close>=this.cars&&round>=this.cars*2)return;
    spare.sort((a,b)=>Math.hypot(b.x-h.x,b.z-h.z)-Math.hypot(a.x-h.x,a.z-h.z));
    const near=this.roads.map(t=>({t,...nearestAlong(t,at)})).filter(o=>o.d<54).sort((a,b)=>a.d-b.d);
    for(const o of near)for(const gap of close<this.cars?[26,40,52,70,100,186]:[100,140,186])for(const side of g.rng()<.5?[-1,1]:[1,-1]){
      const s=o.s+side*(gap+g.rng()*8);if(s<8||s>o.t.length-8)continue;const p=along(o.t,s),e=Math.hypot(p.x-h.x,p.z-h.z);
      if(e<(fresh?18:24)||!fresh&&!this.unseen(p.x,p.z,p.yaw)||g.cars.some(c=>Math.abs(c.x-p.x)<13&&Math.abs(c.z-p.z)<13))continue;
      // Always on the way past you.
      const i=sands.includes(o.t)?spare.findIndex(q=>rough.has(q.model)):0;if(i<0)break;
      const c=spare.splice(i,1)[0];c.color=paints[Math.floor(g.rng()*paints.length)];g.place(c,o.t,s,-side);if(gap<56)close++;if(!spare.length||!fresh||close>=this.cars)return;
    }
  }
}
