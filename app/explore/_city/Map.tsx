import { useEffect,useRef } from "react";
import { baseGround } from "../../../city/terrain";
import { clamp,distance,east,south,type Point } from "../../../city/spatial";
import { onLine,scheduled } from "../../../city/transit";
import type { Atlas } from "../../../city/atlas";
import type { Runtime } from "./runtime";

const maps=new WeakMap<Atlas,HTMLCanvasElement>();
function sheet(a:Atlas){
  let map=maps.get(a);
  if(map)return map;
  map=document.createElement("canvas");map.width=2048;map.height=1536;
  const c=map.getContext("2d")!;
  c.translate(east,south);
  c.fillStyle="#2278a4";c.fillRect(-east,-south,2048,1536);
  for(let x=-east;x<east;x+=8)for(let z=-south;z<south;z+=8){
    const height=baseGround(x,z);
    if(height<0)continue;
    c.fillStyle=height<1?"#e7c08a":height>30?"#b2c7d9":height>6||x>450&&z< -242?"#689886":"#7e9696";
    c.fillRect(x,z,8,8);
  }
  for(const [x,z,w,d] of a.skyline){c.fillStyle="#4f697b";c.fillRect(x-w/2,z-d/2,w,d)}
  c.lineJoin=c.lineCap="round";
  for(let pass=0;pass<2;pass++)for(const r of a.roads){
    c.beginPath();
    for(const [x,z] of r.points)c.lineTo(x,z);
    const rail=r.prefab==="rails",walk=r.width<8;
    c.strokeStyle=pass?(rail?"#ff6952":r.circuit!==undefined?"#ffbb53":walk?"#cbdbbc":"#dfe7df"):"#33485a";
    c.lineWidth=Math.max(2,rail?3:r.width*.67)+(pass?0:2.2);c.stroke();
  }
  for(const s of a.lines){
    if(s.model==="tram")continue;
    c.setLineDash([6,5]);c.beginPath();
    for(const [x,z] of s.points)c.lineTo(x,z);
    c.strokeStyle=s.model==="ferry"?"#a9ebff":"#495a95";c.lineWidth=3;c.stroke();
  }
  maps.set(a,map);return map;
}
function draw(canvas:HTMLCanvasElement,r:Runtime,large:boolean,focus?:Point) {
  const sim=r.sim,point=sim.at,atlas=r.atlas;
  const w=canvas.width,h=canvas.height,c=canvas.getContext("2d")!;
  const f=large?w/2048:w/(146+Math.abs(point.speed)*6);
  const x=large?0:point.x,z=large?0:point.z;
  c.setTransform(1,0,0,1,0,0);c.fillStyle="#2278a4";c.fillRect(0,0,w,h);
  c.save();c.translate(w/2,h/2);
  const turn=large||sim.settings.north?0:sim.camera-Math.PI;
  c.rotate(turn);c.scale(f,f);c.translate(-x,-z);
  c.drawImage(sheet(atlas),-east,-south);
  c.lineCap=c.lineJoin="round";
  if(r.route?.path.length){
    for(let i=0;i<2;i++){
      c.beginPath();
      for(const p of r.route.path)c.lineTo(p.x,p.z);
      c.strokeStyle=i?"#ffdf55":"#24334d";c.lineWidth=(i?6:11)/f;c.stroke();
    }
  }
  for(const road of atlas.roads)if(sim.blocked.includes(road.id)){
    c.strokeStyle="#f02c27";c.lineWidth=5/f;c.setLineDash([6/f,6/f]);c.beginPath();
    for(const [u,v] of road.points)c.lineTo(u,v);c.stroke();c.setLineDash([]);
  }
  function marker(p:Point,col:string,kind:"dot"|"square"|"ring",size:number){
    const s=size/f;c.beginPath();
    if(kind==="square")c.rect(p.x-s,p.z-s,2*s,2*s);else c.arc(p.x,p.z,s,0,Math.PI*2);
    if(kind!=="ring"){c.fillStyle=col;c.fill()}
    c.lineWidth=(kind==="ring"?5:3)/f;c.strokeStyle=kind==="ring"?col:"#0b1b31";c.stroke();
  }
  for(const p of atlas.places){
    if(!sim.canSee(p)||!large&&distance(p,point)>145)continue;
    if(p.kind==="building")marker(p,p.content?"#ffe165":"#eeeeff","square",large?5:7);
    if(p.prefab==="stop")marker(p,"#ff6b55","dot",7);
    if(p.kind==="npc"&&(!large||sim.profile.job?.id===p.id))marker(sim.place(p),"#92efcf","dot",5);
    if(p.kind==="vehicle"&&!large&&Math.abs(point.speed)<6)marker(p,"#a8e3fc","square",4);
  }
  for(const s of sim.services){
    const t=scheduled(s,sim.elapsed);
    marker(onLine(s,t.s,t.direction),s.line.model==="tram"?"#ff4538":"#b5e9fb","square",7);
  }
  const pin=focus??(sim.goal?sim.place(sim.goal):undefined);
  if(pin)marker(pin,"#ffed4d","ring",15);
  const yaw=point.yaw;
  c.translate(point.x,point.z);c.scale(1/f,1/f);c.rotate(-yaw);
  c.beginPath();c.moveTo(0,19);c.lineTo(-13,-12);c.lineTo(0,-7);c.lineTo(13,-12);c.closePath();
  c.fillStyle="#fff";c.fill();c.lineWidth=4;c.strokeStyle="#102346";c.stroke();
  c.restore();
  if(large){
    c.font="bold 17px sans-serif";c.textAlign="center";c.lineWidth=5;c.lineJoin="round";
    for(const d of atlas.regions){
      const u=d.x*f+w*.5,v=d.z*f+h*.5-19;
      c.strokeStyle="#15263b";c.strokeText(d.name,u,v);c.fillStyle="#fffdf2";c.fillText(d.name,u,v);
    }
  }else{
    const a=w*.5+Math.sin(turn)*w*.411,b=h*.5-Math.cos(turn)*h*.411;
    c.beginPath();c.fillStyle="#09192e";c.arc(a,b,19,0,Math.PI*2);c.fill();
    c.fillStyle="#fff";c.font="bold 21px sans-serif";c.textAlign="center";c.fillText("N",a,b+8);
  }
}
export default function MapCanvas({r,large=false,focus}:{r:Runtime;large?:boolean;focus?:Point}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{if(ref.current)draw(ref.current,r,large,focus)});
  return <canvas aria-hidden width={large?1024:360} height={large?768:360} ref={ref} className={large?"city-roadmap":"city-mini"}/>;
}
export function metres(n:number){return n<1000?Math.round(clamp(n,0,999))+" m":(n/1000).toFixed(1)+" km"}
