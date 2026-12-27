import * as T from "./engine";
import type { Game } from "../../../city/game";
import { Mesh } from "../../../city/mesh";
import { clamp } from "../../../city/spatial";
import { geometry } from "./rig";
import type { Scenery } from "./scenery";

export class Canopy {
  mesh:T.Mesh&{shade?:T.Material};full=0;
  constructor({paint,cast}:Scenery){const o=this.mesh=new T.Mesh(geometry(parachute()),paint);o.scale.setScalar(.01);this.mesh.shade=cast;o.layers.enable(3);o.visible=false}
  // The canopy snaps open above him, breathes on the way down, and falls ahead and to one side of him when he lands, out of the way of the lens behind his back. It lies there until he is well away.
  update(game:Game,dt:number,time:number,away:boolean){
    const {mesh:o}=this,h=game.hero;if(h.state==="chute"){this.full=o.visible&&this.full>0?Math.min(1,this.full+dt*1.5):.01;const u=1-this.full,k=1-u*u*u*Math.cos(u*7),b=1+Math.sin(time*2.3)*.012;o.visible=true;o.position.set(h.x,h.y+2.1,h.z);o.rotation.set(clamp(Math.hypot(h.vx,h.vz)*.018,0,.24),h.yaw,Math.sin(time*1.6)*.05,"YXZ");o.scale.set(.01*(.2+.8*k)*b,.01*(1.3-.3*k),.01*(.2+.8*k)*b);return}
    if(!o.visible)return;if(away||Math.hypot(o.position.x-h.x,o.position.z-h.z)>70){o.visible=false;this.full=0;return}
    if(this.full>0){
      // It only comes down as far as it is clear of him.
      const p=o.position,dx=p.x-h.x,dz=p.z-h.z,d=Math.hypot(dx,dz),clear=clamp((d-1.4)/2.2),off=Math.max(0,3.8-d)*(1-Math.exp(-dt*8)),x=d>.3?dx/d:Math.sin(o.rotation.y-.8),z=d>.3?dz/d:Math.cos(o.rotation.y-.8);
      this.full=Math.max(0,this.full-dt*1.1*clear);const u=this.full,k=u*u*(3-2*u);p.x+=x*off;p.z+=z*off;const y=Math.max(0,game.world.floor(p.x,p.z,h.y+.5));p.y+=(y+k*2-p.y)*(1-Math.exp(-dt*6*clear));o.scale.y=.01*(.05+.95*k);o.rotation.x+=(.7*k*clear-o.rotation.x)*(1-Math.exp(-dt*5));o.rotation.z*=1-dt*3;
    }
  }
}
// Sixteen gores, each blown out between its seams, with a vent at the top and a line from every other seam.
function parachute(){
  const k=new Mesh(),n=16,m=4,r=3.1,p=(i:number,a:number):[number,number,number]=>{const t=i/n/m*Math.PI*2,out=Math.abs(Math.sin(i/m*Math.PI)),q=Math.sin(a)*r*(1+out*.07*Math.min(1,a*1.4));return [Math.sin(t)*q*1.18,1.6+Math.cos(a)*r*.78-out*.16*Math.max(0,a-1)*3,Math.cos(t)*q*.86]};
  for(let i=0;i<n*m;i++){const c=(i/m|0)%2?"#f2543a":"#f6ead2";for(let j=0;j<8;j++)k.quad(p(i,.07+(j+1)*.158),p(i+1,.07+(j+1)*.158),p(i+1,.07+j*.158),p(i,.07+j*.158),c,1);if(i%(m*2)===0)k.rod(p(i,1.33),[i<n*m/2?.25:-.25,-.3,0],.005,"#fff7e8",3)}
  for(const m of [-1,1]){k.rod([m*.25,-.3,0],[m*.19,-.62,.02],.016,"#23262b",4);k.rod([m*.25,-.28,0],[m*.25,-.4,0],.022,"#f2543a",5)}
  return k.build();
}
