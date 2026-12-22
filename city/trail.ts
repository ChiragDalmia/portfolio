import { along,coast,isle,nearestAlong,shore,track,type Track } from "./land.ts";
import type { Plan } from "./plan.ts";
import { World } from "./world.ts";
import { bank,specs } from "./ride.ts";
import type { Point } from "./spatial.ts";

// The shortest way along the roads. Junctions are found once and kept.
type Link={a:number;b:number;t:Track;from:number;to:number;d:number};
type Spot=Point&{y?:number;ride?:string};
type Ride=Spot&{model:string;price?:number;driver?:string;sunk?:number};
type Net={at:Point[];links:Link[][]};
const land=(plan:Plan)=>World.of(plan);
// The open sand is a way too, with paths up to the strip where nothing stands in between.
const sands=new WeakMap<Plan,Track[]>(),lane=(z:number)=>[88+(z+336)*.058,z];
function ways(plan:Plan){
  const old=sands.get(plan);if(old)return old;
  const sand=(points:number[][])=>{const t=track({id:"sand",name:"The beach",kind:"street",width:6,walk:0,marks:0,traffic:false,points});for(let i=0;i<t.n;i++)t.y[i]=land(plan).land(t.x[i],t.z[i]);return t};
  const all=[...plan.tracks,sand([lane(-470),lane(245)]),...[-440,-350,-300,-215,-160,-108,-60,-12,18,71,132,225].map(z=>sand([[28,z],lane(z)]))];sands.set(plan,all);return all;
}
const nets=new WeakMap<Plan,Net>();
function net(plan:Plan):Net{
  const old=nets.get(plan);if(old)return old;
  const at:Point[]=[],stops=new Map<Track,{s:number;n:number}[]>(),node=(p:Point)=>{let i=at.findIndex(q=>Math.hypot(q.x-p.x,q.z-p.z)<14);if(i<0){i=at.length;at.push({x:p.x,z:p.z})}return i};
  const stop=(t:Track,s:number,n:number)=>{const l=stops.get(t)??[];if(!l.some(o=>o.n===n))l.push({s,n});stops.set(t,l)};
  for(const t of ways(plan))for(const s of [0,t.length])stop(t,s,node(along(t,s)));
  const box=(t:Track)=>[Math.min(...t.x)-14,Math.max(...t.x)+14,Math.min(...t.z)-14,Math.max(...t.z)+14],all=ways(plan).map(t=>({t,b:box(t)}));
  for(const {t,b:c} of all)for(const {t:o,b} of all){
    if(t===o||c[0]>b[1]||c[1]<b[0]||c[2]>b[3]||c[3]<b[2])continue;let last=-99;const level=(p:{y:number},s:number)=>Math.abs(along(o,s).y-p.y)<2;
    // Nothing can be closer than the last gap allows, so the walk skips ahead by it.
    for(let s=0,on=3;s<=t.length;s+=on){on=3;const p=along(t,s);if(p.x<b[0]||p.x>b[1]||p.z<b[2]||p.z>b[3])continue;const q=nearestAlong(o,p);on=Math.max(1,Math.ceil((q.d-2.6)/3))*3;if(q.d<2.6&&s-last>30&&level(p,q.s)){last=s;const n=node(p);stop(t,s,n);stop(o,q.s,n)}}
    for(const s of [0,t.length]){const p=along(t,s),q=nearestAlong(o,p);if(q.d<14&&level(p,q.s)){const n=node(p);stop(o,q.s,n)}}
  }
  const links:Link[][]=at.map(()=>[]);
  for(const [t,l] of stops){l.sort((a,b)=>a.s-b.s);for(let i=1;i<l.length;i++){const a=l[i-1],b=l[i],d=b.s-a.s;links[a.n].push({a:a.n,b:b.n,t,from:a.s,to:b.s,d});links[b.n].push({a:b.n,b:a.n,t,from:b.s,to:a.s,d})}}
  const made={at,links};nets.set(plan,made);return made;
}
// A road up the hill or underfoot is further than it looks, and nobody steps off the side of a bridge.
const entry=(plan:Plan,p:Spot)=>{
  let best={t:plan.tracks[0],s:0,d:Infinity},least=Infinity;
  for(const t of ways(plan)){
    const n=nearestAlong(t,p),bridge=t.way.kind==="bridge",gap=(y:number)=>p.y===undefined?0:Math.max(0,Math.abs(y-p.y)-1.8);let s=n.s,k=n.d+gap(along(t,s).y)*4;
    if(bridge&&(gap(along(t,s).y)||n.d>(p.y===undefined?t.way.width/2+1:24)))k+=500;
    if(t.way.kind==="hill"&&p.y!==undefined)for(let i=0;i<t.n;i++){const c=Math.hypot(t.x[i]-p.x,t.z[i]-p.z)+gap(t.y[i])*4;if(c<k-2){k=c;s=t.s[i]}}
    if(k<least){least=k;const c=along(t,s);best={t,s,d:Math.hypot(c.x-p.x,c.z-p.z)}}
  }
  return best;
};
// Boats leave the marina by its mouth before they turn for anywhere else.
export function sail(from:Point,to:Point):Point[]{
  const out:Point[]=[],inside=(p:Point)=>p.x>62&&p.x<172&&p.z>385&&p.z<470;
  if(inside(from)&&!inside(to)){if(from.z<440&&from.x<150)out.push({x:from.x,z:446});if(from.x<176)out.push({x:182,z:440})}
  if(inside(to)&&!inside(from))out.push({x:182,z:440});
  return [...out,{x:to.x,z:to.z}];
}
const paved=new WeakMap<Plan,Map<number,number>>(),square=(x:number,z:number)=>(Math.floor(x/3)+900)*2000+Math.floor(z/3)+900;
function streets(plan:Plan){
  const old=paved.get(plan);if(old)return old;const m=new Map<number,number>();
  for(const t of ways(plan).toSorted((a,b)=>+(a.way.kind==="bridge")-+(b.way.kind==="bridge")))for(let s=0;s<t.length;s+=1.5){const p=along(t,s);for(let l=0;l<t.way.width/2-1;l+=1.5)for(const k of [-l,l]){const n=square(p.x+Math.cos(p.yaw)*k,p.z-Math.sin(p.yaw)*k);if(t.way.kind!=="bridge"||!m.has(n))m.set(n,p.y)}}
  paved.set(plan,m);return m;
}
// One stride: the height you end up at, or nothing when a wall, a ledge or deep water is in the way.
const stride=(w:World,x:number,z:number,y:number,r:number)=>{const f=w.floor(x,z,y,.6);return f>y+1.1||f<-.7||w.hit(x,z,r,f,1.7,.62)||f>y+.1&&bank(w,x,z,f,.9)?undefined:f};
function clear(w:World,a:Spot,b:Spot,r=.9){
  let y=a.y??w.floor(a.x,a.z,9);const d=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(d/.9);
  for(let i=1;i<n;i++){const f=stride(w,a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,y,i<3?.4:r);if(f===undefined)return false;y=f}
  return b.y===undefined||Math.abs(y-b.y)<1.4;
}
// Feeling the way out from under a pier or round a building, a pace at a time.
// The squares stay put as you move, so the way does not flicker.
function feel(w:World,from:Spot,done:(x:number,z:number,y:number)=>boolean,pace:number,r:number,span:number,afloat?:Spot):Spot[]|undefined{
  const size=span*2+1,seen=new Int32Array(size*size).fill(-1),y0=from.y??w.floor(from.x,from.z,9),ox=Math.round(from.x/pace)*pace,oz=Math.round(from.z/pace)*pace,queue=[{i:span,j:span,y:y0,from:-1}];seen[span*size+span]=0;
  const back=(q:number)=>{const out:Spot[]=[];for(let k=q;k>0;k=queue[k].from)out.unshift({x:ox+(queue[k].i-span)*pace,z:oz+(queue[k].j-span)*pace,y:queue[k].y});return out};let last=0,least=Infinity;
  for(let q=0;q<queue.length;q++){
    const c=queue[q],x=q?ox+(c.i-span)*pace:from.x,z=q?oz+(c.j-span)*pace:from.z;
    if(q&&done(x,z,c.y))return back(q);
    if(afloat){const d=Math.hypot(x-afloat.x,z-afloat.z);if(d<least-.01){least=d;last=q}}
    for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
      const i=c.i+di,j=c.j+dj;if(i<0||j<0||i>=size||j>=size||seen[i*size+j]>=0)continue;
      const tx=ox+(i-span)*pace,tz=oz+(j-span)*pace,mid=stride(w,(x+tx)/2,(z+tz)/2,c.y,q?r:.4),y=mid===undefined?undefined:stride(w,tx,tz,mid,r);if(y===undefined)continue;
      seen[i*size+j]=q;queue.push({i,j,y,from:q});
    }
  }
  // A boat is reached from the nearest plank.
  if(last)return back(last);
}
// Cut the corners the search left behind.
const pull=(w:World,from:Spot,path:Spot[],r:number)=>{const out:Spot[]=[];let at=from,i=0;while(i<path.length){let k=path.length-1;while(k>i&&!clear(w,at,path[k],r))k-=Math.max(1,(k-i)>>2);out.push(at=path[k]);i=k+1}return out};
// The drawbridge stands open, so on foot the key and the mainland are two shores with the sea between them.
const gap=249,cut=(t:Track,a:number,b:number)=>t.way.id==="causeway"&&along(t,a).x<gap!==along(t,b).x<gap;
const side=(p:Spot)=>{
  const y=p.y??9,pier=p.x<296&&Math.abs(p.z+250)<30;
  return shore(p.x,p.z)>-45||y>.3&&(pier||Math.abs(p.z+30)<9)?p.x>gap&&!pier?2:1:0;
};
// The nearest beach with nothing but water on the way.
function landfall(w:World,from:Spot,key:boolean):Spot|undefined{
  const all:Point[]=[];if(key)for(let a=0;a<6.28;a+=.13)all.push({x:isle.x+Math.sin(a)*(isle.rx-4),z:isle.z+Math.cos(a)*(isle.rz-5)});else for(let z=-520;z<520;z+=8)all.push({x:coast(z)-3,z});
  const far=(p:Point)=>Math.hypot(p.x-from.x,p.z-from.z);
  return all.filter(p=>shore(p.x,p.z)>1).sort((a,b)=>far(a)-far(b)).find(p=>{const n=Math.ceil(far(p)/1.5);for(let i=2;i<n;i++)if(w.hit(from.x+(p.x-from.x)*i/n,from.z+(p.z-from.z)*i/n,.5,-1.05,1.7,2.5))return false;return true});
}
// Whether a straight run ends in thin air before it ends at a wall.
function ledge(w:World,from:Spot,to:Point,y:number){
  const d=Math.hypot(to.x-from.x,to.z-from.z);
  for(let s=.5;s<d;s+=.5){const x=from.x+(to.x-from.x)*s/d,z=from.z+(to.z-from.z)*s/d,f=w.floor(x,z,y);if(f<y-3)return true;if(w.hit(x,z,.42,f,1.7,.62))return false;y=f}
  return true;
}
// Something to cross with: wheels fast enough for the jump, or whatever floats or flies.
function lift(from:Spot,here:number,rides:Ride[]){
  let best:Ride|undefined,least=here?Infinity:(from.y??0)>.3?90:45;
  for(const r of rides){
    const s=specs[r.model],wheels=s.kind==="car"||s.kind==="bike",at=side(r);if(r.price||r.driver||r.sunk||at!==here&&(at||wheels||shore(r.x,r.z)<-40)||wheels&&s.top<42)continue;
    const d=Math.hypot(r.x-from.x,r.z-from.z)*(here&&!at?2:1);if(d<least){least=d;best=r}
  }
  return best;
}
export function route(plan:Plan,from:Spot,to:Spot,rides:Ride[]=plan.parked):Point[]{
  const w=land(plan);
  if(from.ride===""){
    const y=from.y??0,drop=y-(to.y??w.floor(to.x,to.z,2)),here=side(from),there=side(to);
    // From a roof the quickest way to something close below is over the edge.
    if(drop>6&&y-w.land(from.x,from.z)>5&&Math.abs(from.z+30)>9&&Math.hypot(to.x-from.x,to.z-from.z)<45+drop*.5&&ledge(w,from,to,y))return [{x:to.x,z:to.z}];
    if(there&&here!==there){
      const c=lift(from,here,rides);if(c)return route(plan,from,{x:c.x,z:c.z,y:c.y});
      const p=landfall(w,from,there===2);if(p)return [p,...route(plan,{...p,y:w.land(p.x,p.z),ride:""},to,rides)];
    }
  }
  const afoot=(from.y??0)>-.8&&Math.abs((from.y??0)-w.floor(from.x,from.z,(from.y??9)+.3))<2;let path=roads(plan,from,to);
  if(!afoot||clear(w,from,path[0]))return path;
  const on=streets(plan),far=Math.max(Math.abs(to.x-from.x),Math.abs(to.z-from.z)),there=(x:number,z:number,y:number)=>Math.hypot(x-to.x,z-to.z)<2.6&&(to.y===undefined||Math.abs(to.y-y)<1.4),road=(x:number,z:number,y:number)=>Math.abs((on.get(square(x,z))??99)-y)<1;
  const wet=w.land(to.x,to.z)<-.4&&(to.y===undefined||to.y<1.2),find=(done:typeof there,fine:boolean)=>{for(const [pace,r,span] of fine?[[2,1.05,46],[1,.42,34],[.5,.42,60]]:[[2,1.05,46],[1,.42,34]]){const way=feel(w,from,done,pace,r,span,wet&&done===there?to:undefined);if(way)return {end:way[way.length-1],way:pull(w,from,way,r*.9)}}};
  if(path.length===1){const near=far<92?find(there,far<30):undefined;if(near)return [...near.way,{x:to.x,z:to.z}];
    // Out over the sea, down by the water or with something afloat a long way round by road, swim for it.
    const round=roads(plan,from,to,true);let long=0,at=from;for(const p of round){long+=Math.hypot(p.x-at.x,p.z-at.z);at=p}
    if(w.land(from.x,from.z)<-1.5&&((from.y??0)<1.2||wet&&long>3*Math.hypot(to.x-from.x,to.z-from.z)))return path;
    path=round;if(clear(w,from,path[0]))return path}
  // Step round what is in the way and pick the road up further on.
  const next=path.slice(0,Math.min(6,path.length-1)),near=next.length?find((x,z,y)=>next.some(p=>Math.hypot(p.x-x,p.z-z)<2&&Math.abs((p.y??y)-y)<1.4),false):undefined;
  if(near){const k=next.findLastIndex(p=>Math.hypot(p.x-near.end.x,p.z-near.end.z)<2);return [...near.way,...path.slice(k+1)]}
  // No way across from here, so go round by the road.
  const out=find(road,false);if(!out)return path;
  return [...out.way,...roads(plan,{...out.end,ride:from.ride},to,true)];
}
function roads(plan:Plan,from:Spot,to:Spot,round=false):Spot[]{
  const straight=Math.hypot(from.x-to.x,from.z-to.z),a=entry(plan,from),b=entry(plan,to);
  if(!round&&(straight<45||a.d+b.d>straight))return [{x:to.x,z:to.z}];
  const {at,links}=net(plan),out:Spot[]=[],shut=(t:Track,s0:number,s1:number)=>from.ride===""&&cut(t,s0,s1);
  const lay=(t:Track,s0:number,s1:number)=>{const n=Math.max(1,Math.round(Math.abs(s1-s0)/6));for(let i=0;i<=n;i++){const p=along(t,s0+(s1-s0)*i/n);out.push({x:p.x,z:p.z,y:p.y})}};
  const ends=(e:typeof a)=>{const l:{n:number;s:number;d:number}[]=[];for(const list of links)for(const k of list)if(k.t===e.t&&Math.min(k.from,k.to)<=e.s+.01&&Math.max(k.from,k.to)>=e.s-.01&&!shut(k.t,k.from,e.s)&&!l.some(o=>o.n===k.a))l.push({n:k.a,s:k.from,d:Math.abs(k.from-e.s)});return l};
  const start=ends(a),stop=ends(b),cost=new Array(at.length).fill(Infinity),via:(Link|undefined)[]=[],done=new Set<number>();
  for(const s of start)cost[s.n]=s.d;
  for(;;){
    let u=-1;for(let i=0;i<cost.length;i++)if(!done.has(i)&&cost[i]<(u<0?Infinity:cost[u]))u=i;
    if(u<0)break;done.add(u);
    for(const l of links[u])if(cost[u]+l.d<cost[l.b]&&!shut(l.t,l.from,l.to)){cost[l.b]=cost[u]+l.d;via[l.b]=l}
  }
  const end=stop.filter(s=>cost[s.n]<Infinity).reduce<typeof stop[0]|undefined>((m,s)=>m&&cost[m.n]+m.d<=cost[s.n]+s.d?m:s,undefined);
  if(a.t===b.t&&!shut(a.t,a.s,b.s)&&Math.abs(a.s-b.s)<=(end?cost[end.n]+end.d:Infinity))lay(a.t,a.s,b.s);
  else if(end){const legs:Link[]=[];let n=end.n;while(via[n]){legs.unshift(via[n]!);n=via[n]!.a}
    lay(a.t,a.s,start.find(s=>s.n===n)?.s??a.s);for(const l of legs)lay(l.t,l.from,l.to);lay(b.t,end.s,b.s)}
  out.push({x:to.x,z:to.z});
  // Junction corners double back a few metres. Start from the furthest point already within reach.
  let skip=0;for(let i=0;i<Math.min(9,out.length-1);i++)if(Math.hypot(out[i].x-from.x,out[i].z-from.z)<8)skip=i+1;
  return out.slice(skip);
}
