import type { Atlas, Street } from "./atlas.ts";
import { angle, clamp, distance, nearestOn, offset, onSolid, point, sweep, wrap, type Point, type Solid } from "./spatial.ts";
import { splitStreets, intersection, type Strip } from "./network.ts";
import { shore } from "./terrain.ts";

export type Mode="walk"|"car"|"bike"|"transit"|"water"|"step-free";
export type Directions={path:Point[];streets:string[];total:number;mode:Mode;note:string};
export type RouteRequest={from:Point;to:Point;mode:Mode;avoid:string[];layer?:number};
type Edge={to:number;name:string;weight:number;distance:number};
type RoadNode=Point&{key:number;edges:Edge[]};
type MapData=Pick<Atlas,"roads"|"lines"|"barriers">;

function link(a:RoadNode,b:RoadNode,name:string,weight:number,oneWay=false){
  if(a===b)return;
  const len=distance(a,b);
  a.edges.push({to:b.key,name,distance:len,weight});
  if(!oneWay)b.edges.push({to:a.key,name,distance:len,weight});
}
function solve(nodes:RoadNode[],start:RoadNode,target:RoadNode,driving:boolean) {
  const cost=new Float64Array(nodes.length).fill(Infinity);
  const rank=new Float64Array(nodes.length).fill(Infinity),parents=new Int32Array(nodes.length).fill(-1);
  const names:string[]=[],todo=new Set([start.key]);
  cost[start.key]=0;rank[start.key]=0;
  while(todo.size){
    let n=-1,v=Infinity;
    for(const i of todo)if(rank[i]<v){n=i;v=rank[i]}
    if(n===-1)break;
    if(n===target.key){
      const path:Point[]=[],streets:string[]=[];
      let total=0;
      while(n!==-1){
        const {x,z}=nodes[n];
        if(path.length){total+=distance(path.at(-1)!,nodes[n])}
        path.push({x,z});if(names[n]!==undefined)streets.push(names[n]);n=parents[n];
      }
      return {path:path.reverse(),streets:streets.reverse(),total};
    }
    todo.delete(n);
    for(const e of nodes[n].edges){
      const c=cost[n]+e.weight+(driving&&names[n]&&names[n]!==e.name?2.35:0);
      if(c>=cost[e.to])continue;
      names[e.to]=e.name;
      cost[e.to]=c;rank[e.to]=c+distance(nodes[e.to],target)/44;
      parents[e.to]=n;todo.add(e.to);
    }
  }
}
function visible(a:Point,b:Point,boxes:Solid[],avoid:Strip[],mode:Mode) {
  if(avoid.some(s=>intersection(s,{a,b})))return false;
  const radius=mode==="car"?.93:.44;
  if(boxes.some(box=>sweep(a,b,box,radius) || onSolid(b,box,radius)))return false;
  const len=distance(a,b);
  if(len>6)for(let i=1;i<len/4;i++){
    const t=i*4/len,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
    if(shore(x,z)<-1)return false;
  }
  return true;
}
function localBoxes(barriers:Solid[],p:Point,size:number){
  return barriers.filter(b=>Math.abs(b.x-p.x)<size+b.w && Math.abs(b.z-p.z)<size+b.d);
}

export function directions(atlas:MapData,request:RouteRequest):Directions {
  const {from,to,mode,avoid}=request;
  const car=mode==="car",boat=mode==="water",step=mode==="step-free";
  const selected=mode==="transit"||step?"walk":mode;
  const streets:Street[]=[...atlas.roads.filter(r=>r.circuit===undefined&&r.modes.includes(selected))];
  if(boat||mode==="transit")for(const l of atlas.lines)if(!boat||l.model==="ferry")
    streets.push({...l,width:4,prefab:"transit",modes:["transit"],layer:0});
  const {strips,closures}=splitStreets(streets,avoid);
  const nodes:RoadNode[]=[],lookup=new Map<string,RoadNode>();
  const node=(p:Point,layer=0)=>{
    const id=Math.round(p.x*10)+"$"+Math.round(p.z*10)+"$"+layer;
    let n=lookup.get(id);
    if(!n){
      n={x:p.x,z:p.z,key:nodes.length,edges:[]};
      nodes.push(n);lookup.set(id,n);
    }
    return n;
  };
  const startLayer=strips.some(s=>s.road.layer===request.layer)?request.layer??0:0;
  const start=node(from,startLayer),finish=node(to);
  function attach(origin:RoadNode,isStart:boolean){
    const nearest=strips.map(s=>({s,q:nearestOn(origin,s.a,s.b)}))
      .filter(({s,q})=>{
        // A ground route can only join an elevated road at a portal.
        if(isStart&&startLayer)return s.road.layer===startLayer;
        if(!s.road.layer)return true;
        const ends=s.road.points;
        return distance(q,point(ends[0]))<.05||distance(q,point(ends.at(-1)!))<.05;
      })
      .sort((a,b)=>a.q.d2-b.q.d2).slice(0,13);
    const range=clamp(Math.sqrt(nearest[0]?.q.d2??400)+48,60,240);
    const boxes=localBoxes(atlas.barriers,origin,range);
    const nearNodes=[origin];
    for(const {s,q} of nearest){
      if(q.d2>range*range)continue;
      s.n.push(q);
      nearNodes.push(node(q,s.road.layer));
    }
    // Add tangent routes around a building at the end of a street. Only
    // obstacles between the origin and one of its access points need corners.
    if(!boat&&!(isStart&&startLayer))for(const b of boxes)if(nearNodes.slice(1,14).some(n=>sweep(origin,n,b,1))){
      for(const i of [-1,1])for(const j of [-1,1]){
        const p=offset(b,b.yaw,i*(b.w/2+1.3),j*(b.d/2+1.3));
        if(distance(origin,p)<range)nearNodes.push(node(p));
      }
    }
    for(let i=0;i<nearNodes.length;i++)for(let j=i+1;j<nearNodes.length;j++){
      const a=nearNodes[i],b=nearNodes[j];
      if(a===b||distance(a,b)>range)continue;
      if(boat||visible(a,b,boxes,closures,mode))link(a,b,boat?"Open water":car?isStart?"Leave parking":"Walk to the curb":"Approach",distance(a,b)/(boat?6:car?1.55:2.2));
    }
  }
  attach(start,true);attach(finish,false);
  if(!boat && !startLayer && distance(from,to)<(car?16:93) && visible(from,to,localBoxes(atlas.barriers,from,105),closures,mode))link(start,finish,"Direct path",distance(from,to)/2.2);
  for(const s of strips){
    const r=s.road,layer=r.layer;
    s.n.sort((a,b)=>distance(a,s.a)-distance(b,s.a));
    let prev=node(s.a,layer);
    if(layer!==0 && distance(point(r.points[0]),s.a)<.1)link(prev,node(s.a),"Ramp",.1);
    for(const pt of s.n){
      const n=node(pt,layer);
      const speed=r.prefab==="transit"?r.speed:car?r.speed:mode==="bike"?6:2.2;
      const risk=(r.prefab==="path"||r.prefab==="crossing"||layer)?1:step?1.22:1.06;
      link(prev,n,r.name,risk*distance(prev,n)/speed+(r.prefab==="transit"?1:0));
      prev=n;
    }
    if(layer!==0 && distance(point(r.points.at(-1)!),s.b)<.1)link(prev,node(s.b),"Ramp",.1);
  }
  const result=solve(nodes,start,finish,car);
  if(result)return {...result,mode,note:car&&result.streets.at(-1)==="Walk to the curb"?"Park and finish on foot.":""};
  if(mode==="car"||mode==="bike"){
    const walk=directions(atlas,{...request,mode:"step-free"});
    return {...walk,note:"Leave your ride here and continue on foot. "+walk.note};
  }
  return {mode,path:[{x:from.x,z:from.z}],total:0,streets:[],note:"No through route. Use a stop or travel directly to the entrance."};
}
export function nextTurn(route:Directions,current:Point) {
  let best=Infinity,i=0,remaining=0;
  for(let j=0;j<route.path.length-1;j++){
    const a=route.path[j],b=route.path[j+1],q=nearestOn(current,a,b);
    if(q.d2<best){best=q.d2;i=j;remaining=distance(q,b)}
  }
  const path=route.path;
  let turn="Arrive",metres=remaining,onto="";
  for(let k=i+1;k<path.length-1;k++){
    const bend=wrap(angle(path[k],path[k+1])-angle(path[k-1],path[k]));
    if(Math.abs(bend)>.44){turn=bend>0?"Left":"Right";onto=route.streets[k];break}
    metres+=distance(path[k],path[k+1]);
  }
  for(let k=i+1;k<path.length-1;k++)remaining+=distance(path[k],path[k+1]);
  return {turn,onto,metres:Math.round(metres),remaining:Math.round(remaining),i,off:Math.sqrt(best),street:route.streets[i]??""};
}
