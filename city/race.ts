import { along } from "./land.ts";
import type { Game,Vehicle } from "./game.ts";
import type { Plan } from "./plan.ts";
import { specs,speed,thrust } from "./ride.ts";
import { angle,clamp,wrap,type Point } from "./spatial.ts";

// Lines to drive along, and somebody on them. A ring ends where it begins.
export type Line=number[][];
// The long way round town: The Kink from one end to the other, and home down the strip.
const laps=new WeakMap<Plan,Line>();
export function lap(plan:Plan):Line{
  let l=laps.get(plan);if(l)return l;l=[];const loop=plan.tracks.find(t=>t.way.id==="loop")!;
  for(let s=12;s<loop.length-12;s+=13){const p=along(loop,s);l.push([p.x,p.z])}for(let z=440;z>-470;z-=40)l.push([28,z]);laps.set(plan,l);return l;
}
export const length=(line:Line,ring=false)=>line.reduce((n,a,i)=>{const b=line[i+1]??(ring?line[0]:a);return n+Math.hypot(b[0]-a[0],b[1]-a[1])},0);
// How far along a line somebody is, and how far off it. Where it crosses itself, your last place says which branch you are on.
export function abreast(line:Line,p:Point,ring=false,was=-1){
  let best=Infinity,cost=Infinity,at=0,s=0;const n=line.length-(ring?0:1),total=was<0?0:length(line,ring);
  for(let i=0;i<n;i++){const a=line[i],b=line[(i+1)%line.length],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,k=clamp(((p.x-a[0])*dx+(p.z-a[1])*dz)/l/l),d=Math.hypot(a[0]+dx*k-p.x,a[1]+dz*k-p.z);const off=Math.abs(s+l*k-was),q=d+(was<0||Math.min(off,Math.abs(off-total))<90?0:25);if(q<cost){cost=q;best=d;at=s+l*k}s+=l}
  return {s:at,d:best,total:s};
}
export function ahead(line:Line,s:number,ring=false):Point{
  const n=line.length-(ring?0:1);if(ring){const total=length(line,true);s=(s%total+total)%total}
  for(let i=0;i<n;i++){const a=line[i],b=line[(i+1)%line.length],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;if(s<=l||i===n-1){const k=Math.min(1,s/l);return {x:a[0]+(b[0]-a[0])*k,z:a[1]+(b[1]-a[1])*k}}s-=l}
  return {x:line[0][0],z:line[0][1]};
}
// How fast you can be going now and still make every bend in the next few seconds.
export function limit(line:Line,s:number,v:number,ring=false){
  let top=99,a=ahead(line,s,ring),b=ahead(line,s+8,ring);
  for(let t=8;t<20+v*v/20;t+=8){const c=ahead(line,s+t+8,ring),bend=Math.abs(wrap(angle(b,c)-angle(a,b)));a=b;b=c;if(bend>.06)top=Math.min(top,Math.sqrt(190/bend+20*Math.max(0,t-8)))}
  return top;
}
// Somebody who knows this road by heart, at this speed or as fast as the next bend allows. His engine is a little better than yours, and no more than that. `side` keeps him off the middle.
// Behind something that will not budge he backs off, and tries the other side of the road each time.
export function drive(g:Game,c:Vehicle,line:Line,want:number,dt:number,ring=false,side=0){
  // Whole numbers are how often he has backed off, and the rest is how long he has stood still since.
  let jam=c.jam??0;const tries=Math.floor(jam);if(speed(c)<2&&want>5&&!c.fuse){jam+=dt;if(jam-tries>.6){jam=tries+1;c.fuse=1.6+tries*.6}}else if(speed(c)>6)jam=Math.max(0,jam-dt*.4);c.jam=jam;
  // Rubbing doors in a race smokes a little. It never sets anybody on fire.
  for(const o of [c,g.riding])if(o)o.harm=Math.min(o.harm,1);
  const him=abreast(line,c,ring,c.s),w=speed(c),far=ahead(line,him.s+9+w*.42,ring),next=ahead(line,him.s+12+w*.42,ring),yaw=angle(far,next),pace=Math.min(want,limit(line,him.s,w,ring)),cos=Math.cos(yaw),sin=Math.sin(yaw);
  if(jam>=1){
    // How far to the side of the road the thing in front sits, and how much of the road it fills.
    const over=(p:Point)=>(p.x-far.x)*cos-(p.z-far.z)*sin,own=over(c),o=g.cars.find(o=>{const f=(o.x-c.x)*sin+(o.z-c.z)*cos;return o!==c&&f>-3&&f<14&&Math.abs(over(o)-own)<7}),turn=o?wrap(o.yaw-yaw):0,s=o&&specs[o.model],at=o?over(o):0,room=s?Math.abs(Math.sin(turn))*(s.spots[s.spots.length-1]+s.r)+Math.abs(Math.cos(turn))*s.r+specs[c.model].r+.7:6.5;
    side=at+room*((own<at?-1:1)*(tries%4>2?-1:1));if(Math.abs(side)>10)side=2*at-side;
    // He is beside it before he looks further on.
    if(o){const p=ahead(line,him.s+clamp((o.x-c.x)*sin+(o.z-c.z)*cos-2,2.5,9+w*.42),ring);far.x=p.x;far.z=p.z}
  }
  const to={x:far.x+cos*side,z:far.z-sin*side};c.s=him.s;c.goal={...to,v:pace};c.daze=Math.min(c.daze,.3);
  if(c.ground&&!c.daze&&!c.fuse&&him.d<16&&!c.sunk){const k=Math.min(1,dt*2.4),turn=wrap(angle(c,to)-c.yaw);c.yaw+=turn*Math.min(1,dt*5);if(Math.abs(turn)<1){const s=specs[c.model],sin=Math.sin(c.yaw),cos=Math.cos(c.yaw),f=c.vx*sin+c.vz*cos,l=(c.vx*cos-c.vz*sin)*(1-k),to=f+Math.min((pace-f)*k,thrust(s,f,s.top*1.2,true)*dt);c.vx=sin*to+cos*l;c.vz=cos*to-sin*l}}
  // In the sea or stuck behind something, and nobody is looking: he is back on the road.
  if(tries>2&&g.flow.hidden(c.x,c.z,70,14)){lift(g,c,line,him.s+16,ring);c.jam=0}else if((c.sunk||him.d>18)&&g.flow.hidden(c.x,c.z,70,14))lift(g,c,line,him.s,ring);
  return him;
}
// Puts a car on the line, already rolling, with whoever is in it.
export function lift(g:Game,c:Vehicle,line:Line,s:number,ring=false,v=16){const p=ahead(line,s,ring),yaw=angle(p,ahead(line,s+5,ring)),{driver,mate}=c;g.put(c,p.x,p.z,yaw,g.world.floor(p.x,p.z,3)).driver=driver;c.mate=mate;c.vx=Math.sin(yaw)*v;c.vz=Math.cos(yaw)*v;c.s=s}
