import {useEffect,useRef} from "react";
import { Raycaster,Vector2,Vector3 } from "three";
import { byId } from "../../../../city/atlas";
import { clamp,inside,offset,rad,wrap,angle,type Point } from "../../../../city/spatial";
import { outline,kitFor } from "../../../../city/catalogue";
import type {Studio} from "./studio";

type Drag={id:number;x:number;y:number;at:Point;centre:Point;yaw:number;pitch:number;node?:number;found?:string;multi:boolean;mode:string};
const blue="#90deff",gold="#ffe067",lime="#71edb6",pink="#ff806d",white="#faf9ef";
function mount(canvas:HTMLCanvasElement,s:Studio){
  const ctx=canvas.getContext("2d")!,view=s.r.view!,c=s.camera,ray=new Raycaster(),plane=new Vector3(),pt=new Vector3();
  let w=0,h=0,last=0,handle=0,drag:Drag|undefined,hover:Point|undefined;
  let markers:{x:number;y:number;id:string;node?:number}[]=[];
  const project=(p:Point,y?:number)=>{
    pt.set(p.x,y??s.r.sim.ground.land.ground(p.x,p.z)+.17,p.z).project(view.camera);
    return {x:(pt.x+1)*w*.5,y:(1-pt.y)*h*.5,behind:pt.z>1};
  };
  const ground=(x:number,y:number)=>{
    ray.setFromCamera(new Vector2(x/w*2-1,1-y/h*2),view.camera);
    const v=ray.ray;
    let height=s.r.sim.ground.land.ground(c.centre.x,c.centre.z);
    for(let i=0;i<3;i++){
      v.at(clamp((height-v.origin.y)/Math.min(v.direction.y,-.02),0,2000),plane);
      height=s.r.sim.ground.land.ground(plane.x,plane.z);
    }
    return {x:clamp(plane.x,-1022,1022),z:clamp(plane.z,-766,766)};
  };
  function drawLine(a:Point,b:Point,ink:string,thickness=1){
    const p=project(a),q=project(b);if(p.behind||q.behind)return;
    ctx.strokeStyle=ink;ctx.lineWidth=thickness;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();
  }
  function ring(a:Point,r:number,color:string){
    const p=project(a),q=project({x:a.x+r,z:a.z});
    if(p.behind)return;
    ctx.strokeStyle=color;ctx.lineWidth=1.7;ctx.beginPath();ctx.arc(p.x,p.y,Math.hypot(q.x-p.x,q.y-p.y),0,Math.PI*2);ctx.stroke();
  }
  function label(x:number,y:number,value:string,ink:string){
    ctx.textAlign="center";ctx.font="bold 12px Inter, sans-serif";ctx.lineWidth=4;ctx.strokeStyle="#081631";ctx.strokeText(value,x,y);
    ctx.fillStyle=ink;ctx.fillText(value,x,y);
  }
  function draw(time:number){
    handle=requestAnimationFrame(draw);
    if(s.closed||s.testing||!s.world||time-last<(drag?15:74))return;
    last=time;
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!w||!h)return;
    const dpi=Math.min(1.5,devicePixelRatio);
    if(canvas.width!==Math.round(w*dpi)||canvas.height!==Math.round(h*dpi)){
      canvas.width=Math.round(w*dpi);canvas.height=Math.round(h*dpi);ctx.setTransform(dpi,0,0,dpi,0,0);
    }
    s.draw();ctx.clearRect(0,0,w,h);markers=[];
    const centre=c.centre,range=c.range*1.35;
    const enabled=s.layer;
    for(const scale of [c.range>100?10:5,128]){
      if(!enabled.has(scale===128?"Tile boundaries":"Grid"))continue;
      const count=Math.ceil(range/scale);
      for(let i=-count;i<=count;i++){
        const x=(Math.round(centre.x/scale)+i)*scale,z=(Math.round(centre.z/scale)+i)*scale;
        const ink=scale===128?"#ffe384c9":"#fff9e739",width=scale===128?2:1;
        drawLine({x,z:centre.z-range},{x,z:centre.z+range},ink,width);
        drawLine({x:centre.x-range,z},{x:centre.x+range,z},ink,width);
      }
    }
    if(enabled.has("Traffic")||s.selected?.kind==="road")for(const road of s.atlas.roads){
      const picked=road.id===s.selected?.id;
      if(!picked&&!enabled.has("Traffic"))continue;
      for(let i=1;i<road.points.length;i++){
        const [x,z]=road.points[i],[u,v]=road.points[i-1],end={x,z},start={x:u,z:v};
        if(Math.abs((x+u)*.5-centre.x)>range+Math.abs(x-u)*.5||Math.abs((z+v)*.5-centre.z)>range+Math.abs(z-v)*.5)continue;
        const yaw=angle(start,end),mid={x:(x+u)/2,z:(z+v)/2},ink=road.closed?pink:picked?gold:blue;
        drawLine(start,end,ink,picked?3:1.5);
        for(const side of [-1,1])drawLine(mid,offset(mid,yaw,1.1*side,-2),ink,2);
      }
    }
    if(enabled.has("Colliders"))for(const b of s.world.atlas.barriers){
      if(Math.hypot(b.x-centre.x,b.z-centre.z)>range)continue;
      const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>offset(b,b.yaw,b.w*.5*u,b.d*.5*v));
      corners.forEach((p,i)=>drawLine(p,corners[(i+1)%4],pink,2));
    }
    for(const row of s.rows){
      const p=byId(s.atlas,row.id)??row,selected=s.pick.includes(row.id);
      if(Math.hypot(p.x-centre.x,p.z-centre.z)>range&&!selected)continue;
      const ink=selected?gold:row.kind==="building"?blue:row.kind==="vehicle"?lime:white;
      const loc=project(p);
      if(!loc.behind&&loc.x>0&&loc.x<w&&loc.y>0&&loc.y<h){
        markers.push({...loc,id:row.id});
        if(selected)ring(p,.89,gold);
        if(enabled.has("Addresses")||selected){
          ctx.beginPath();ctx.arc(loc.x,loc.y,selected?7:4,0,Math.PI*2);
          ctx.fillStyle=ink;ctx.fill();ctx.lineWidth=2;ctx.strokeStyle="#14223c";ctx.stroke();
          if(selected||c.range<79&&(row.kind==="building"||row.kind==="npc"))
            label(loc.x,loc.y-10,row.name??row.id,ink);
        }
        if(row.kind==="scatter")ring(p,row.radius??3,lime);
        if(row.parent&&enabled.has("Portal links")){const parent=byId(s.atlas,row.parent);if(parent)drawLine(p,parent,gold,2)}
        if("approach" in p){
          const place=byId(s.atlas,p.id)!;
          if(enabled.has("Spawn clearance"))ring(place.approach,1.5,"#fecf8d");
          if(enabled.has("Camera clearance"))ring(place.approach,6.2,blue);
          if(enabled.has("Doors")&&row.kind==="building"){
            const q=offset(place,(row.yaw??0)*rad,0,2.7);drawLine(place,q,lime,3);ring(q,.65,lime);
          }
          if(enabled.has("Portal links"))for(const step of row.steps??[]){
            const t=byId(s.atlas,step.target);if(t)drawLine(place,t,blue,2);
          }
        }
        if(selected||enabled.has("Footprints")){
          const b=outline({...row,x:p.x,z:p.z},0),kit=kitFor(row);
          if(b||selected){
            const frame=b??{...p,yaw:(row.yaw??0)*rad,w:kit.w,d:kit.d};
            const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>offset(frame,frame.yaw,u*frame.w/2,v*frame.d/2));
            corners.forEach((q,i)=>drawLine(q,corners[(i+1)%4],selected?gold:"#fff5ba83",selected?3:1.3));
          }
        }
        if(selected&&s.tool==="rotate"){ring(p,4.5,gold);drawLine(p,offset(p,(row.yaw??0)*rad,0,4.5),gold,4)}
        if(selected&&s.tool==="move"){drawLine(p,{x:p.x+6,z:p.z},pink,4);drawLine(p,{x:p.x,z:p.z-6},blue,4)}
      }
      if(selected)row.points?.forEach(([x,z],i)=>{
        const q=project({x,z});if(q.behind)return;
        markers.unshift({...q,id:row.id,node:i});ctx.fillStyle=i===s.node?pink:gold;ctx.fillRect(q.x-5,q.y-5,10,10);
        label(q.x,q.y-12,String(i+1),gold);
      });
    }
    if(enabled.has("LOD"))for(const radius of [35,100,250])ring(centre,radius,gold);
    const cursor=hover??s.cursor,spot=project(cursor);
    if(!spot.behind){
      ctx.lineWidth=2;ctx.strokeStyle=gold;ctx.beginPath();ctx.moveTo(spot.x-12,spot.y);ctx.lineTo(spot.x+12,spot.y);
      ctx.moveTo(spot.x,spot.y-12);ctx.lineTo(spot.x,spot.y+12);ctx.stroke();
      if(drag||s.tool==="stamp")label(spot.x,spot.y+25,cursor.x+", "+cursor.z,gold);
    }
    if(enabled.has("Performance")){
      const m=view.metrics;
      label(w*.4,h-70,m.calls+" draws · "+m.triangles+" triangles · "+(m.memory/1048576).toFixed(1)+" MiB estimated",white);
    }
  }
  const abort=new AbortController(),opts={signal:abort.signal};
  canvas.addEventListener("pointerdown",e=>{
    canvas.setPointerCapture(e.pointerId);
    const x=e.offsetX,y=e.offsetY,at=ground(x,y);
    const marker=markers.filter(t=>Math.hypot(x-t.x,y-t.y)<(e.pointerType==="touch"?20:12)).sort((a,b)=>Math.hypot(x-a.x,y-a.y)-Math.hypot(x-b.x,y-b.y))[0];
    drag={id:e.pointerId,x,y,at,centre:{...c.centre},pitch:c.pitch,yaw:c.yaw,node:marker?.node,found:marker?.id,multi:e.shiftKey||e.ctrlKey||e.metaKey,mode:e.button===2?"orbit":s.tool};
  },opts);
  canvas.addEventListener("contextmenu",e=>e.preventDefault(),opts);
  canvas.addEventListener("pointermove",e=>{
    if(!w)return;
    const x=e.offsetX,y=e.offsetY;
    hover=s.grid(ground(x,y));
    if(drag?.id!==e.pointerId)return;
    const dx=x-drag.x,dy=y-drag.y;
    if(drag.mode==="orbit"){c.pitch=clamp(drag.pitch+dy*.006,.17,1.568);c.yaw=wrap(drag.yaw-dx*.006)}
    if(drag.mode==="pan"||drag.mode==="select"&&!drag.found){
      const pos=offset(drag.centre,drag.yaw,-dx/h*c.range,-dy/h*c.range);
      if(inside(pos.x,pos.z,2))c.centre=pos;
    }
  },opts);
  canvas.addEventListener("pointerup",e=>{
    const d=drag;drag=undefined;if(!d||e.pointerId!==d.id)return;
    const pos=s.grid(ground(e.offsetX,e.offsetY));s.cursor=pos;
    const moved=Math.hypot(d.x-e.offsetX,d.y-e.offsetY)>4;
    if(d.mode==="stamp")s.add(pos);
    else if(d.mode==="nodes"&&s.selected?.points){
      const points=s.selected.points.map(a=>[...a]),i=d.node??s.node;
      points[i]=[pos.x,pos.z,...points[i].slice(2)];s.node=i;s.edit(s.selected.id,{points,x:points[0][0],z:points[0][1]});
    }else if(d.mode==="move"&&s.selected){
      const old=s.grid(d.at);s.transform(moved?pos.x-old.x:pos.x-s.selected.x,moved?pos.z-old.z:pos.z-s.selected.z);
    }else if(d.mode==="rotate"&&s.selected)s.transform(0,0,Math.round(angle(s.selected,pos)/rad/5)*5-(s.selected.yaw??0));
    else if(!moved&&d.found){s.choose(d.found,d.multi,false);s.node=d.node??0}
    s.notify();
  },opts);
  canvas.addEventListener("pointercancel",()=>{drag=undefined},opts);
  canvas.addEventListener("wheel",e=>{e.preventDefault();c.range=clamp(c.range*Math.exp(e.deltaY*.001),12,500);s.notify()},{signal:abort.signal,passive:false});
  handle=requestAnimationFrame(draw);
  return ()=>{abort.abort();cancelAnimationFrame(handle)};
}
export default function Viewport({s}:{s:Studio}){
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>mount(canvas.current!,s),[s]);
  return <canvas className="ed-viewport" aria-label="City editing view. Select objects by name in the Objects tab or click a marker." ref={canvas}/>;
}
