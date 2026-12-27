import * as T from "./engine";
import type { Game } from "../../../city/game";
import { Mesh,stuff,type XYZ } from "../../../city/mesh";
import { clamp,mix,smooth } from "../../../city/spatial";
import { geometry } from "./rig";
import type { Scenery } from "./scenery";

// How far over the harness the wing flies, in metres.
const reach=4.4;
export class Canopy {
  mesh:T.Mesh&{shade?:T.Material};full=0;side=1;
  constructor({paint,cast}:Scenery){const o=this.mesh=new T.Mesh(geometry(wing()),paint);o.scale.setScalar(.01);this.mesh.shade=cast;o.layers.enable(3);o.visible=false}
  // The wing snaps open above him and breathes on the way down. When he lands or flies into something it loses its air, swings down past his shoulder and lies on the ground at the end of its lines until he is well away.
  update(game:Game,dt:number,time:number,away:boolean){
    const {mesh:o}=this,{hero:h,world}=game;
    if(h.state==="chute"){
      this.full=o.visible&&this.full>0?Math.min(1,this.full+dt*1.5):.01;const u=1-this.full,k=1-u*u*u*Math.cos(u*7),b=1+Math.sin(time*2.3)*.012;
      o.visible=true;o.rotation.set(clamp(Math.hypot(h.vx,h.vz)*.018,0,.24),h.yaw,Math.sin(time*1.6)*.05,"YXZ");
      // It swings about the shoulders it hangs from, or the straps would leave them.
      o.position.set(0,.62,0).applyEuler(o.rotation);o.position.x+=h.x;o.position.y+=h.y+1.48;o.position.z+=h.z;o.scale.set(.01*(.12+.88*k)*b,.01*(.75+.25*k),.01*(.3+.7*k));
      // It comes down where there is room for it: ahead of him on one side or the other, else behind.
      this.side=[.95,-.95,2.2,-2.2].find(a=>{for(const d of [1.5,3,4.4])if(world.hit(h.x+Math.sin(h.yaw+a)*d,h.z+Math.cos(h.yaw+a)*d,1,h.y+.2,1.6))return false;return true})??2.2;return;
    }
    if(!o.visible)return;if(away||Math.hypot(o.position.x-h.x,o.position.z-h.z)>70){o.visible=false;this.full=0;return}
    if(this.full>0){
      const was=this.full;this.full=Math.max(0,was-dt*.8);const f=1-this.full,fall=f*f*(1.6-.6*f),limp=smooth(f*1.7),p=o.position,s=o.scale;
      o.rotation.y+=this.side*(smooth(f)-smooth(1-was));o.rotation.x=mix(o.rotation.x,1.57,1-Math.exp(-dt*14*fall));o.rotation.z*=1-dt*3;if(!this.full)o.rotation.x=1.57;
      const x=p.x+Math.sin(o.rotation.y)*reach*fall,z=p.z+Math.cos(o.rotation.y)*reach*fall,y=Math.max(0,world.floor(x,z,p.y+.6))+.09;
      p.y=mix(p.y,y,1-Math.exp(-dt*9*fall));if(!this.full)p.y=y;s.x=.01*(1-.28*limp);s.z=.01*(1-.9*limp);
    }
  }
}
// Nine cells, each blown out between its ribs and open at the nose. A line runs from every rib to the straps on his shoulders.
function wing(){
  const k=new Mesh(),cells=9,each=4,n=cells*each,chord=2.1,ts=[.015,.05,.12,.22,.35,.5,.66,.83,1];
  const at=(i:number,t:number,top:number):XYZ=>{
    const a=(i/n-.5)*1.3,puff=Math.abs(Math.sin(i/each*Math.PI)),thick=2.1*(.2969*Math.sqrt(t)-.126*t-.3516*t*t+.2843*t**3-.1036*t**4),r=reach+(top?thick*.85+puff*.09*(1-t*.8):-thick*.15-puff*.05*(1-t));
    return [Math.sin(a)*r,Math.cos(a)*r,chord*(.5-t)*(1-.16*(i/n*2-1)**4)];
  };
  k.of=stuff.cloth;
  for(let i=0;i<n;i++){
    const j=i/each|0,c=j===4?"#f6ead2":j%4===0?"#ffb52e":j%2?"#f2543a":"#2fa6a0";
    for(let t=0;t<ts.length-1;t++){const a=ts[t],b=ts[t+1];k.quad(at(i,a,1),at(i+1,a,1),at(i+1,b,1),at(i,b,1),c);if(t>1)k.quad(at(i,b,0),at(i+1,b,0),at(i+1,a,0),at(i,a,0),c,1,18)}
    // The mouth of the cell, dark inside.
    k.quad(at(i,ts[2],0),at(i+1,ts[2],0),at(i+1,ts[0],1),at(i,ts[0],1),"#3a2a30");
  }
  for(let t=0;t<ts.length-1;t++){const a=ts[t],b=ts[t+1];k.quad(at(n,a,0),at(n,b,0),at(n,b,1),at(n,a,1),"#ffb52e");k.quad(at(0,b,0),at(0,a,0),at(0,a,1),at(0,b,1),"#ffb52e")}
  k.of=stuff.paint;
  for(let j=0;j<=cells;j++){const m=j<cells/2?-1:1;for(const [t,z] of [[.12,.05],[.42,0],[.72,-.05]])k.rod(at(j*each,t,0),[m*.25,.12,z],.009,"#e9e2d2",3);if(j%3===0)k.rod(at(j*each,1,0),[m*.42,0,.05],.009,"#ffb52e",3)}
  for(const m of [-1,1]){k.rod([m*.25,.14,0],[m*.19,-.62,.02],.02,"#23262b",4);k.rod([m*.42,.02,.05],[m*.42,-.12,.05],.022,"#f2543a",5)}
  return k.build();
}
