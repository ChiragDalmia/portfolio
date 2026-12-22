import { along,nearestAlong,type Track } from "./land.ts";
import type { Plan } from "./plan.ts";
import type { Point } from "./spatial.ts";

// The shortest way along the roads. Junctions are found once and kept.
type Link={a:number;b:number;t:Track;from:number;to:number;d:number};
type Net={at:Point[];links:Link[][]};
const nets=new WeakMap<Plan,Net>();
function net(plan:Plan):Net{
  const old=nets.get(plan);if(old)return old;
  const at:Point[]=[],stops=new Map<Track,{s:number;n:number}[]>(),node=(p:Point)=>{let i=at.findIndex(q=>Math.hypot(q.x-p.x,q.z-p.z)<14);if(i<0){i=at.length;at.push({x:p.x,z:p.z})}return i};
  const stop=(t:Track,s:number,n:number)=>{const l=stops.get(t)??[];if(!l.some(o=>o.n===n))l.push({s,n});stops.set(t,l)};
  for(const t of plan.tracks)for(const s of [0,t.length])stop(t,s,node(along(t,s)));
  for(const t of plan.tracks)for(const o of plan.tracks){
    if(t===o)continue;let last=-99;
    for(let s=0;s<=t.length;s+=3){const p=along(t,s),q=nearestAlong(o,p);if(q.d<2.6&&s-last>30){last=s;const n=node(p);stop(t,s,n);stop(o,q.s,n)}}
    for(const s of [0,t.length]){const p=along(t,s),q=nearestAlong(o,p);if(q.d<14){const n=node(p);stop(o,q.s,n)}}
  }
  const links:Link[][]=at.map(()=>[]);
  for(const [t,l] of stops){l.sort((a,b)=>a.s-b.s);for(let i=1;i<l.length;i++){const a=l[i-1],b=l[i],d=b.s-a.s;links[a.n].push({a:a.n,b:b.n,t,from:a.s,to:b.s,d});links[b.n].push({a:b.n,b:a.n,t,from:b.s,to:a.s,d})}}
  const made={at,links};nets.set(plan,made);return made;
}
const entry=(plan:Plan,p:Point)=>{let best={t:plan.tracks[0],s:0,d:Infinity};for(const t of plan.tracks){const n=nearestAlong(t,p);if(n.d<best.d)best={t,...n}}return best};
// Boats leave the marina by its mouth before they turn for anywhere else.
export function sail(from:Point,to:Point):Point[]{
  const out:Point[]=[],inside=(p:Point)=>p.x>62&&p.x<172&&p.z>385&&p.z<470;
  if(inside(from)&&!inside(to)){if(from.z<440&&from.x<150)out.push({x:from.x,z:446});if(from.x<176)out.push({x:182,z:440})}
  if(inside(to)&&!inside(from))out.push({x:182,z:440});
  return [...out,{x:to.x,z:to.z}];
}
export function route(plan:Plan,from:Point,to:Point):Point[]{
  const straight=Math.hypot(from.x-to.x,from.z-to.z),a=entry(plan,from),b=entry(plan,to);
  if(straight<45||a.d+b.d>straight)return [{x:to.x,z:to.z}];
  const {at,links}=net(plan),out:Point[]=[];
  const lay=(t:Track,s0:number,s1:number)=>{const n=Math.max(1,Math.round(Math.abs(s1-s0)/6));for(let i=0;i<=n;i++){const p=along(t,s0+(s1-s0)*i/n);out.push({x:p.x,z:p.z})}};
  const ends=(e:typeof a)=>{const l:{n:number;s:number;d:number}[]=[];for(const list of links)for(const k of list)if(k.t===e.t&&Math.min(k.from,k.to)<=e.s+.01&&Math.max(k.from,k.to)>=e.s-.01&&!l.some(o=>o.n===k.a))l.push({n:k.a,s:k.from,d:Math.abs(k.from-e.s)});return l};
  const start=ends(a),stop=ends(b),cost=new Array(at.length).fill(Infinity),via:(Link|undefined)[]=[],done=new Set<number>();
  for(const s of start)cost[s.n]=s.d;
  for(;;){
    let u=-1;for(let i=0;i<cost.length;i++)if(!done.has(i)&&cost[i]<(u<0?Infinity:cost[u]))u=i;
    if(u<0)break;done.add(u);
    for(const l of links[u])if(cost[u]+l.d<cost[l.b]){cost[l.b]=cost[u]+l.d;via[l.b]=l}
  }
  const end=stop.reduce((m,s)=>cost[s.n]+s.d<cost[m.n]+m.d?s:m,stop[0]);
  if(a.t===b.t&&Math.abs(a.s-b.s)<=(end?cost[end.n]+end.d:Infinity))lay(a.t,a.s,b.s);
  else if(end){const legs:Link[]=[];let n=end.n;while(via[n]){legs.unshift(via[n]!);n=via[n]!.a}
    lay(a.t,a.s,start.find(s=>s.n===n)?.s??a.s);for(const l of legs)lay(l.t,l.from,l.to);lay(b.t,end.s,b.s)}
  out.push({x:to.x,z:to.z});
  // Junction corners double back a few metres. Start from the furthest point already within reach.
  let skip=0;for(let i=0;i<Math.min(9,out.length-1);i++)if(Math.hypot(out[i].x-from.x,out[i].z-from.z)<8)skip=i+1;
  return out.slice(skip);
}
