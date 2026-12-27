import { back,line } from "../../../city/bowl";
import { clamp,wrap } from "../../../city/spatial";
import { later } from "./lens";

// Bowling is watched from behind the line, and from further down the lane while the ball runs.
later.watch=(l,lane,game,dt,aspect,calm)=>{
  const tall=aspect<1,on=calm?+(lane.z>1):clamp(lane.z/back),x=line.x+(tall?.3:.75)*(1-on*.6),far0=tall?5.8:4.1,z=line.z+far0-on*(far0+13.2),fov=tall?38:36,k=l.lane&&l.fov===fov&&!calm?1-Math.exp(-dt*(lane.phase==="aim"?3:7)):1;l.lane=true;l.still=true;
  l.x+=(x-l.x)*k;l.y+=(game.hero.y+1.75-on*.55-l.y)*k;l.z+=(z-l.z)*k;const far=l.z-line.z+back+.3;l.yaw=Math.PI+Math.atan2(l.x-line.x,far);l.pitch=Math.atan2(l.y-game.hero.y-.2,far);l.roll=l.shake=0;l.fov=fov;l.inside=false;
};
// How far back it can stand in a room, looking that way, before a wall or a piece of furniture comes between them. The lift is so small that it stands outside the wall, which is only drawn from within.
later.room=(l,r,h,yaw,side,flat,up,least=.1,soon=0)=>{
  const {w:wide,d,h:tall,things}=r.layout,mx=h.vx*soon,mz=h.vz*soon,ax=l.ax+mx,az=l.az+mz,a=r.local({x:ax,z:az}),e=r.local({x:ax-Math.cos(yaw)*side-Math.sin(yaw)*flat,z:az+Math.sin(yaw)*side-Math.cos(yaw)*flat}),y=l.ay-r.y,pad=r.kind==="lift"?1.2:0,back=pad?-pad:.35-2.8*Math.max(0,Math.cos(wrap(yaw-r.yaw)))**8;
  const most=(from:number,to:number,lo:number,hi:number)=>to<lo?(lo-from)/(to-from):to>hi?(hi-from)/(to-from):1;let open=clamp(Math.min(most(a.x,e.x,.32-wide/2-pad,wide/2-.32+pad),most(a.z,e.z,back,d-.35+pad),most(y,y+up,.3,tall-.4)),.02);
  // A round room ends sooner than the square it is drawn in.
  if(r.layout.round){const R=r.layout.round-.4,x=e.x-a.x,z=e.z-a.z,o=a.z-d/2,A=x*x+z*z,B=a.x*x+o*z,C=a.x*a.x+o*o-R*R;if(A>1e-4)open=clamp(Math.min(open,(-B+Math.sqrt(Math.max(0,B*B-A*C)))/A),.02)}
  const p=r.local({x:h.x+mx,z:h.z+mz}),long=Math.hypot(side,flat,up);
  for(const t of things.flatMap(t=>t.as==="craft"?[t,{...t,w:8.6,d:2.8,y:1.6,h:1.5,z:t.z-1.4}]:[t]))if(t.y+t.h>1.15&&t.y<tall-.6&&t.w*t.d<30)for(const from of [1.5,1.2]){
    let lo=0,hi=1;const x=[p.x,h.y-r.y+from,p.z],v=[e.x-p.x,y+up-x[1],e.z-p.z],c=[t.x,t.y+t.h/2,t.z],half=[t.w/2+.12,t.h/2+.04,t.d/2+.12];
    for(let i=0;i<3;i++){const u=(c[i]-half[i]-x[i])/v[i],k=(c[i]+half[i]-x[i])/v[i];if(Math.abs(v[i])<1e-6){if(Math.abs(x[i]-c[i])>half[i])hi=-1}else{lo=Math.max(lo,Math.min(u,k));hi=Math.min(hi,Math.max(u,k))}}
    if(lo<hi&&lo>0)open=Math.min(open,Math.max(least/long,lo-.2/long));
  }
  return open;
};
