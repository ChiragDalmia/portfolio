import * as T from "./engine";
import { back,ball,line,pin,type Bowl } from "../../../city/bowl";
import type { Vehicle } from "../../../city/game";
import { stuff } from "../../../city/mesh";
import { clamp } from "../../../city/spatial";
import { extras,fine,grain,lid,Things,type Crowd } from "./folk";
import { FORE,HAND } from "./motion";
import type { Soul } from "./people";
import { geometry } from "./rig";
import type { Frame } from "./vehicles";

const m=new T.Matrix4(),v=new T.Vector3(),q=new T.Quaternion(),hand=new T.Quaternion(),tip=new T.Vector3(),fling=new T.Vector3(),long=new T.Vector3(),small=new T.Vector3().setScalar(1/grain);
// Twenty-two centimetres of blue and white marble with three holes, round because every corner knows which way it faces.
const globe=()=>{const k=fine(),n=22,at=(i:number,j:number):[number,number,number]=>{const a=i/n*Math.PI*2,b=j/12*Math.PI;return [Math.sin(b)*Math.sin(a),Math.cos(b),Math.sin(b)*Math.cos(a)]},big=(l:[number,number,number][],r:number)=>l.map(([x,y,z]):[number,number,number]=>[x*r,y*r,z*r]);k.of=stuff.coat;
  for(let j=0;j<12;j++)for(let i=0;i<n;i++){const l=[at(i,j+1),at(i+1,j+1),at(i+1,j),at(i,j)],w=Math.sin(i*.9+j*1.7)+Math.sin(j*2.3-i*.5);k.face(big(l,ball.r),w>.5?"#2f62d8":w>-.4?"#2a5acb":"#2552bd",1,0,0,l)}
  for(const [x,z] of [[-.1,.32],[.1,.32],[0,.62]]){const c=Math.sqrt(1-x*x-z*z);k.rod(big([[x,c,z]],ball.r*.96)[0],big([[x,c,z]],ball.r*1.004)[0],.011,"#0b1024",8)}return geometry(k.build())};
const disc=()=>{const k=fine();lid(k,0,.1,"#b08450");lid(k,.001,.074,"#7d5c36");return geometry(k.build())};
// The ball hangs from his fingers until the bottom of the swing, touches down a little way on and rolls.
extras.roll=(on:Crowd,o:Bowl,b:Soul,h:{x:number;y:number;z:number},seen:boolean)=>{
  // Every pin rests in a little shade of its own, long under one that lies down.
  const under=on.things.under??=new Things(disc(),on.paint,on.group);for(const p of o.pins)if(!p.out){const l=clamp(p.tilt/1.2)*pin.h/2,s=1+l*5;under.add(m.compose(v.set(line.x+p.x+Math.sin(p.dir)*l,h.y+.063,line.z-p.z-Math.cos(p.dir)*l),q.setFromAxisAngle(tip.set(0,1,0),-p.dir),long.set(1,1,s).multiplyScalar(1/grain)))}
  if(o.phase==="over"||o.z>back+2||!o.z&&!seen)return;q.set(b.turn[0],b.turn[1],b.turn[2],b.turn[3]);
  if(!o.z){const {p}=b.out,r=HAND[1]*3,l=HAND[0]*3,f=FORE[1]*3;if(o.hand>1.5)v.set((p[l]+p[r])/2,(p[l+1]+p[r+1])/2+.03,(p[l+2]+p[r+2])/2+.09);else{tip.set(p[r]-p[f],p[r+1]-p[f+1],p[r+2]-p[f+2]).normalize();v.set(p[r],p[r+1],p[r+2]).addScaledVector(tip,.17)}v.multiplyScalar(b.size).applyQuaternion(q);v.x+=h.x;v.y+=h.y;v.z+=h.z;fling.copy(v)}
  else{const k=clamp(o.z/1.6),y=h.y+ball.r+.06-Math.max(0,o.z-back-1.95)*.6;v.set(line.x+o.x+(fling.x-line.x)*(1-k),y+Math.max(0,fling.y-y)*(1-k*k),line.z-o.z+(fling.z-line.z)*(1-k));q.premultiply(hand.setFromAxisAngle(tip.set(-1,0,0),o.z/ball.r))}
  (on.things.ball??=new Things(globe(),on.paint,on.group)).add(m.compose(v,q,small));
};
// Something hot in a paper wrap: bread, a leaf and whatever is under it.
export const wrap=()=>{const k=fine();k.rod([0,-.055,0],[0,.03,0],.031,"#f3ead6",10);k.rod([0,.005,0],[0,.017,0],.0325,"#d8483a",10);k.rod([0,.03,0],[0,.042,0],.037,"#6fa04a",9);k.rod([0,.042,0],[0,.054,0],.034,"#a4502e",10);k.rod([0,.054,0],[0,.078,0],.033,"#d99a4e",10);k.rod([0,.078,0],[0,.088,0],.026,"#e3ab60",10);lid(k,-.055,-.031,"#d8d3c6");lid(k,.078,.033,"#d99a4e");lid(k,.088,.026,"#e3ab60");return geometry(k.build())};
extras.food=on=>new Things(wrap(),on.paint,on.group);
// A parcel is strapped on behind a saddle, across the bars of a BMX, or stands on the seat beside him, high enough to be seen.
extras.strap=(on:Crowd,c:Vehicle,f:Frame)=>{
  const {seat:[x,y,z],hands,stand}=f.mount!,bars=c.model==="bmx";q.identity();if(bars)v.set(0,hands[1]+.13,hands[2]+.06);else if(x){v.set(-x,y+.3,z+.04);q.setFromAxisAngle(fling.set(0,0,1),Math.PI/2)}else v.set(stand?.55:0,y+.15,stand?z:z-.5);
  if(bars&&f.pivot&&f.turn){v.sub(f.pivot).applyQuaternion(f.turn).add(f.pivot);q.copy(f.turn)}on.things.parcel.add(m.compose(v,q,small).premultiply(f.at));
};
