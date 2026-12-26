import { tempers } from "./cast.ts";
import type { Actor,Game,Vehicle } from "./game.ts";
import { along,cellSize,coast,nearestAlong,north,nx,shore,track,west,type Track } from "./land.ts";
import { paints,props } from "./props.ts";
import { speed } from "./ride.ts";
import { clamp,wrap,type Point } from "./spatial.ts";

type Slot=Point&{y:number;yaw?:number;sand:boolean;queue?:boolean};
type Place=Point&{y:number;look?:number;walk:number;role?:"talk"|"watch"|"act"|"pal"};
const sandy=new Set(["surfer","influencer","kid","gym","lifeguard","detector","yogi","dancer","retiree"]),acts={sand:["dancer","gym","yogi"],town:["dancer","mime","preacher"]},cell=60,key=(x:number,z:number)=>(Math.floor(x/cell)+99)*999+Math.floor(z/cell)+99,road=(x:number,z:number)=>Math.floor(x/3+400)*2000+Math.floor(z/3+400);
// Nobody walks about in swimwear at night. This is who they are with something on.
export const dressed:Record<string,string>={surfer:"skater",lifeguard:"tourist",gym:"skater",yogi:"foodie",bather:"tourist",dancer:"influencer"};
// Buggies have the run of the wet sand and carts the promenade.
const rough=new Set(["buggy","moto","pickup","cart","convertible"]);
const lane=(id:string,points:number[][])=>track({id,name:id,kind:"track",width:9,walk:0,marks:0,traffic:true,points});
export const sands=[lane("sand",[[108,-440],[108,-275],[119,-262],[119,-238],[104.5,-224],[104.5,-75]]),lane("prom",[[178,118],[185,130],[189,142],[191,160],[192,200],[192,240],[193,285],[192,308],[184,320],[176,332],[168,342]])];
const off=(line:number[][],p:Point)=>{let d=Infinity;for(let i=1;i<line.length;i++){const [ax,az]=line[i-1],dx=line[i][0]-ax,dz=line[i][1]-az,k=clamp(((p.x-ax)*dx+(p.z-az)*dz)/(dx*dx+dz*dz||1));d=Math.min(d,Math.hypot(ax+dx*k-p.x,az+dz*k-p.z))}return d};
// The city is always busy where you are. Everyone arrives from somewhere you cannot see.
export class Flow {
  game:Game;slots=new Map<number,Slot[]>();roads:Track[];people:number;cars:number;was:Point;folk:Actor[]=[];hill:Track;ring:Track;reach=new Map<Track,number[]>();paved=new Set<number>();yards=new Set<number>();trail?:()=>number[][];
  constructor(game:Game,small:boolean){
    this.game=game;this.people=small?14:26;this.cars=small?4:7;this.was={...game.hero};const of=(kind:string)=>game.plan.tracks.find(t=>t.way.kind===kind)!;this.hill=of("hill");this.ring=of("loop");this.roads=[...game.plan.tracks.filter(t=>t.way.traffic),...sands,this.hill];
    for(const t of this.roads)this.reach.set(t,[Math.min(...t.x)-55,Math.max(...t.x)+55,Math.min(...t.z)-55,Math.max(...t.z)+55]);
    const w=game.world,add=(x:number,z:number,y:number,sand:boolean,yaw?:number)=>{const f=w.floor(x,z,y,.7);if(Math.abs(f-y)>1.2||w.hit(x,z,.6,f,1.7)||this.flight(x,z))return;const k=key(x,z),l=this.slots.get(k),s={x,z,y:f,yaw,sand};if(l)l.push(s);else this.slots.set(k,[s])};
    // Where two streets meet, the pavement of one is the middle of the other.
    const lanes=new Set<number>(),cut=(x:number,z:number)=>Math.floor(x/1.5+800)*4000+Math.floor(z/1.5+800);for(const t of this.roads)for(let s=0;s<t.length;s+=1.2)for(let p=along(t,s),l=.3-t.way.width/2;l<t.way.width/2;l+=1.2)lanes.add(cut(p.x+Math.cos(p.yaw)*l,p.z-Math.sin(p.yaw)*l));
    for(const t of game.plan.tracks)if(t.way.walk||t===this.ring||t===this.hill||t.way.id.startsWith("key"))for(let s=6;s<t.length-6;s+=7)for(const k of [-1,1]){const p=along(t,s),l=(t.way.width/2+(t.way.walk?t.way.walk*.55:2))*k,x=p.x+Math.cos(p.yaw)*l,z=p.z-Math.sin(p.yaw)*l;if(!lanes.has(cut(x,z)))add(x,z,p.y,false,p.yaw)}
    for(const t of game.plan.tracks)for(let s=0,r=t.way.width/2+(t.way.walk??0)+1;s<t.length;s+=2.5){const p=along(t,s);for(let l=-r;l<=r;l+=2.5)this.paved.add(road(p.x+Math.cos(p.yaw)*l,p.z-Math.sin(p.yaw)*l))}
    for(const p of game.plan.props)if(p.kind==="stall"){const yaw=p.yaw??0,x=p.x+Math.sin(yaw)*1.5,z=p.z+Math.cos(yaw)*1.5,k=key(x,z),l=this.slots.get(k),s={x,z,y:p.y,yaw,sand:false,queue:true};if(nearestAlong(this.ring,s).d<this.ring.way.width/2+3)continue;if(l)l.push(s);else this.slots.set(k,[s])}
    // The marina quay, and the island well clear of the runway.
    const spread=(x0:number,x1:number,z0:number,z1:number,gap:number)=>{for(let z=z0,i=0;z<=z1;z+=gap,i++)for(let x=x0+i%2*gap/2;x<=x1;x+=gap){const y=w.floor(x,z,w.land(x,z),1.5);if(y>.7&&!this.paved.has(road(x,z)))add(x,z,y,false)}};
    spread(64,122,392,470,9);spread(390,455,-126,86,11);spread(501,512,-110,60,11);
    for(let x=100,i=0;x<276;x+=5.5,i++)for(const k of i%3?[-1,1]:[-1,0,1]){const z=k*(x>246?13:i%2?6.2:4.4)-250;if(!w.hit(x,z,.9,5.3,1.7))add(x,z,5.3,false,Math.PI/2)}
    for(let z=-480,i=0;z<70;z+=11,i++)for(let x=63+i%2*5;x<coast(z)-7;x+=11)if(Math.abs(x-107)>4)add(x,z,w.land(x,z),true);
    for(let z=104,i=0;z<345;z+=11,i++)for(let x=128+i%2*5;x<coast(z)-5;x+=11)if(Math.abs(x-190)>4)add(x,z,w.land(x,z),true);
  }
  // The pier fills up when the sun goes down.
  onPier(p:Point){return p.x>92&&p.x<285&&Math.abs(p.z+250)<22}
  // Under the way through the air off a ramp, or where it comes down.
  flight(x:number,z:number){return this.game.plan.ramps.some(r=>{const dx=x-r.x,dz=z-r.z;if(dx*dx+dz*dz>6500)return false;const s=Math.sin(r.yaw??0),c=Math.cos(r.yaw??0),f=dx*s+dz*c;return f>-12&&f<80&&Math.abs(dx*c-dz*s)<5.5})}
  // The squares and everything else that is paved between the streets, worked out the first time you come near.
  around(x:number,z:number):readonly Slot[]{
    const n=key(x,z);let l=this.slots.get(n);if(this.yards.has(n))return l??[];this.yards.add(n);if(!l)this.slots.set(n,l=[]);
    const w=this.game.world,{zone,spots,ramps}=this.game.plan,x0=Math.floor(x/cell)*cell,z0=Math.floor(z/cell)*cell,busy=[spots.bowling,spots.ring,spots.jump,spots.flat,spots.garage,spots.tower,...ramps];
    for(let i=0;i<7;i++)for(let j=0;j<7;j++){
      const px=x0+4+i*8.6+j%2*3,pz=z0+4+j*8.6,k=zone[Math.floor((pz-north)/cellSize)*nx+Math.floor((px-west)/cellSize)];if(!k||k===5||this.paved.has(road(px,pz)))continue;
      const y=w.land(px,pz);if(y<.2||Math.abs(w.land(px+3,pz)-y)+Math.abs(w.land(px,pz+3)-y)>.8||Math.abs(w.floor(px,pz,y,.7)-y)>.6||w.hit(px,pz,1.3,y,1.7)||busy.some(p=>Math.hypot(p.x-px,p.z-pz)<11)||this.flight(px,pz)||nearestAlong(this.ring,{x:px,z:pz}).d<this.ring.way.width/2+1)continue;
      l.push({x:px,z:pz,y:w.floor(px,pz,y,.7),sand:false});
    }
    return l;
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
    this.evening(fresh);
    if(h.y-g.world.land(h.x,h.z)>30)return;
    const v=Math.hypot(h.vx,h.vz),reach=v>14?Math.min(1.5,80/v):0,at={x:h.x+h.vx*reach,z:h.z+h.vz*reach};
    this.fill(v>14||fresh?at:{x:h.x+Math.sin(g.view)*14,z:h.z+Math.cos(g.view)*14},fresh,this.people);
    // On foot the street ahead fills up long before you can make anyone out.
    if(v<14){const d=fresh?72:96;this.fill({x:h.x+Math.sin(g.view)*d,z:h.z+Math.cos(g.view)*d},fresh,this.people*1.3)}
    this.drive(at,fresh);
  }
  // Friends side by side, a chat, a queue, or a few people round somebody who performs. Hardly anyone is out alone.
  knot(s:Slot):Place[]{
    const g=this.game,r=g.rng(),yaw=s.yaw??g.rng()*6.283,out:Place[]=[],at=(side:number,front:number,look:number,role?:Place["role"],walk=0)=>out.push({x:s.x+Math.cos(yaw)*side+Math.sin(yaw)*front,z:s.z-Math.sin(yaw)*side+Math.cos(yaw)*front,y:s.y,look,role,walk});
    if(s.queue)for(let i=0;i<3;i++)at(i%2*.18,i*1.05,yaw+Math.PI);
    else if(s.yaw===undefined&&r<.3){at(0,0,yaw,"act");for(let i=0,n=g.small?3:4;i<n;i++){const k=(i-(n-1)/2)*.62;at(Math.sin(k)*2.5,Math.cos(k)*2.5,yaw+k+Math.PI,"watch")}}
    else if(s.yaw!==undefined&&r<.4){const k=g.rng()<.5?0:Math.PI;at(-.48,0,yaw+k,undefined,12);at(.48,0,yaw+k,"pal")}
    else if(r<.88)for(let i=0,n=g.rng()<.35?3:2;i<n;i++){const k=i*6.283/n;at(Math.sin(k)*.72,Math.cos(k)*.72,yaw+k+Math.PI,"talk")}
    else at(0,0,yaw+(g.rng()<.5?0:Math.PI),undefined,12);
    return out;
  }
  // Fewer people are out after dark or in the rain, and next to nobody is on the sand.
  hour=17.6;turn=0;
  get dark(){return this.hour>20.3||this.hour<5.4}
  get dull(){return this.dark||this.game.world.wet>.4}
  // Out of your sight they put something on, and four in five leave the beach. In the morning they are back in their swimwear.
  evening(fresh:boolean){
    const {game:g,dull}=this,h=g.hero,n=g.actors.length;if(!n)return;
    for(let i=fresh?n:14;i--;){
      const a=g.actors[this.turn++%n];if(a.fixed||a.stay||a.state!=="stroll"||a.id[0]!=="p"||!fresh&&!this.hidden(a.x,a.z,110,30))continue;
      if(dull&&dressed[a.kind]){a.day=a.kind;a.kind=dressed[a.kind]}else if(!dull&&a.day){a.kind=a.day;a.day=undefined}
      if(!dull||a.floor!==undefined||shore(a.x,a.z)>95||a.y>2.2||a.roll<.2)continue;
      const free=[0,1,2].flatMap(k=>[...this.slots.get(key(40+k,a.z+(k-1)*cell))??[],...this.slots.get(key(22,a.z+(k-1)*cell))??[]]).filter(s=>!s.sand&&!s.queue&&(fresh||this.hidden(s.x,s.z,110,30))&&!g.actors.some(o=>Math.abs(o.x-s.x)<3&&Math.abs(o.z-s.z)<3)),s=free[Math.floor(a.roll*free.length)];
      if(s&&Math.hypot(s.x-h.x,s.z-h.z)>9)Object.assign(a,{x:s.x,y:s.y,z:s.z,home:{x:s.x,z:s.z},axis:s.yaw,walk:10,yaw:s.yaw??0,look:undefined,role:undefined,pal:undefined,vx:0,vy:0,vz:0,goal:undefined,until:0});
    }
  }
  fill(at:Point,fresh:boolean,people:number){
    const g=this.game,h=g.hero,w=g.world,{dull}=this;people*=(this.onPier(at)&&this.hour>16.5&&this.hour<23?1.35:this.dark?.72:1)*(1-.4*Math.min(1,w.wet));let near=0,close=0;for(const a of g.actors)if(a.state!=="drive"){const d=Math.hypot(a.x-at.x,a.z-at.z);if(d<56)near++;if(d<28)close++}
    const fx=Math.sin(g.view),fz=Math.cos(g.view),need=people*.55;if(near>=people*(close<need?1.35:1))return;
    const free:Slot[]=[],by:Slot[]=[],start=g.tick<3?26:9;for(const dx of [-cell,0,cell])for(const dz of [-cell,0,cell])for(const s of this.around(at.x+dx,at.z+dz)){if(dull&&s.sand&&Math.abs(Math.floor(s.x*7+s.z*3))%5)continue;const d=Math.hypot(s.x-at.x,s.z-at.z);if(d<52&&Math.hypot(s.x-h.x,s.z-h.z)>start)(d<28?by:free).push(s)}
    if(near>=people)free.length=0;
    const idle=g.actors.filter(a=>!a.fixed&&!a.stay&&a.floor===undefined&&a.kind!=="goon"&&a.state==="stroll"&&Math.hypot(a.x-h.x,a.z-h.z)>110&&Math.hypot(a.x-at.x,a.z-at.z)>70);let line:number[][]|undefined;
    for(let n=fresh?Math.ceil(Math.max(people-near,need-close)):3,tries=fresh?90:9;n>0&&tries--&&idle.length;){
      // First the few round you, then the rest of the street.
      const from=by.length&&(close<need||!free.length)?by:free;if(!from.length)break;
      let pick=0,top=Infinity;for(let k=0;k<3;k++){const i=Math.floor(g.rng()*from.length),o=from[i],d=Math.hypot(o.x-at.x,o.z-at.z)-((o.x-at.x)*fx+(o.z-at.z)*fz)*.4;if(d<top){top=d;pick=i}}
      const s=from.splice(pick,1)[0];if(!fresh&&!this.hidden(s.x,s.z,105)||g.actors.some(a=>Math.abs(a.x-s.x)<4&&Math.abs(a.z-s.z)<4)||g.cars.some(c=>Math.abs(c.x-s.x)<4.5&&Math.abs(c.z-s.z)<4.5))continue;
      line??=this.trail?.()??[];if(line.length>1&&off(line,s)<4.5)continue;
      let lead:Actor|undefined;
      // Whose stroll would lead across the ring road stays where he is.
      const far=nearestAlong(this.ring,s).d,roam=far>30||s.yaw!==undefined&&[-12,-6,6,12].every(k=>nearestAlong(this.ring,{x:s.x+Math.sin(s.yaw!)*k,z:s.z+Math.cos(s.yaw!)*k}).d>this.ring.way.width/2+1);
      for(const p of this.knot(s)){
        const y=w.floor(p.x,p.z,p.y,.7);if(!idle.length||Math.abs(y-p.y)>.6||w.hit(p.x,p.z,.45,y,1.7)||g.near(p.x,p.z).some(q=>Math.hypot(q.x-p.x,q.z-p.z)<props[q.kind][0]*q.size+.45)||!fresh&&!this.hidden(p.x,p.z,105)){if(!lead)break;continue}
        let best=0,most=-1;idle.forEach((a,i)=>{const k=Math.min(400,Math.hypot(a.x-h.x,a.z-h.z))+(sandy.has(a.kind)===s.sand?500:0)+(p.role==="act"&&acts[s.sand?"sand":"town"].includes(a.kind)?900:0);if(k>most){most=k;best=i}});
        const a=idle.splice(best,1)[0];Object.assign(a,{x:p.x,y,z:p.z,home:{x:p.x,z:p.z},axis:s.queue?undefined:s.yaw,walk:roam?p.walk:0,yaw:p.look??0,look:p.walk&&roam?undefined:p.look,role:p.role,pal:p.role==="pal"?lead:undefined,vx:0,vy:0,vz:0,goal:undefined,until:0,hush:0,sore:0,hp:2,cash:tempers[a.kind]?.cash??0});
        lead??=a;n--;if(Math.hypot(a.x-at.x,a.z-at.z)<28)close++;
      }
    }
  }
  drive(at:Point,fresh:boolean){
    const g=this.game,h=g.hero;let close=0,round=0;const spare:Vehicle[]=[];
    for(const c of g.cars){
      if(c.driver!=="npc"||!c.track||c.keep)continue;const d=Math.hypot(c.x+c.vx*1.4-at.x,c.z+c.vz*1.4-at.z),e=Math.hypot(c.x-h.x,c.z-h.z);
      if(d<54&&speed(c)>1.5)close++;if(d<150)round++;else if(e>105&&(e>230||this.hidden(c.x,c.z,190)))spare.push(c);
    }
    if(!spare.length||close>=this.cars&&round>=this.cars*2)return;
    spare.sort((a,b)=>Math.hypot(b.x-h.x,b.z-h.z)-Math.hypot(a.x-h.x,a.z-h.z));
    const near=this.roads.filter(t=>{const [x0,x1,z0,z1]=this.reach.get(t)!;return at.x>x0&&at.x<x1&&at.z>z0&&at.z<z1}).map(t=>({t,...nearestAlong(t,at)})).filter(o=>o.d<54).sort((a,b)=>a.d-b.d);
    // Two or three find their way up the hill, unless a job is on its way there.
    let room=near.some(o=>o.t===this.hill)?3-g.cars.filter(c=>c.track===this.hill&&c.driver==="npc").length:0;
    for(const o of near)for(const gap of close<this.cars?[26,40,52,70,100,186]:[100,140,186])for(const side of g.rng()<.5?[-1,1]:[1,-1]){
      const s=o.s+side*(gap+g.rng()*8);if(s<8||s>o.t.length-8||o.t===this.hill&&room<1)continue;const p=along(o.t,s),e=Math.hypot(p.x-h.x,p.z-h.z);
      if(e<(fresh?18:24)||!fresh&&!this.unseen(p.x,p.z,p.yaw)||g.cars.some(c=>Math.abs(c.x-p.x)<13&&Math.abs(c.z-p.z)<13))continue;
      if(o.t===this.hill&&this.trail?.().some(([x,z])=>nearestAlong(this.hill,{x,z}).d<9))break;
      // Always on the way past you.
      const i=sands.includes(o.t)?spare.findIndex(q=>rough.has(q.model)):0;if(i<0)break;
      const c=spare.splice(i,1)[0];c.color=paints[Math.floor(g.rng()*paints.length)];g.place(c,o.t,s,-side);if(o.t===this.hill)room--;if(gap<56)close++;if(!spare.length||!fresh||close>=this.cars)return;
    }
  }
}
