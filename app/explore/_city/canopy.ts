import * as T from "./engine";
import type { Game } from "../../../city/game";
import { Mesh } from "../../../city/mesh";
import { clamp } from "../../../city/spatial";
import { geometry } from "./rig";
import type { Scenery } from "./scenery";

export class Canopy {
  mesh:T.Mesh&{shade?:T.Material};full=0;
  constructor({paint,cast}:Scenery){const o=this.mesh=new T.Mesh(geometry(parachute()),paint);o.scale.setScalar(.01);this.mesh.shade=cast;o.layers.enable(3);o.visible=false}
  // The canopy snaps open above him, breathes on the way down, and drops ahead of him when he lands. It lies there until he is well away.
  update(game:Game,dt:number,time:number,away:boolean){
    const {mesh:o}=this,h=game.hero;if(h.state==="chute"){this.full=o.visible&&this.full>0?Math.min(1,this.full+dt*1.5):.01;const u=1-this.full,k=1-u*u*u*Math.cos(u*7),b=1+Math.sin(time*2.3)*.012;o.visible=true;o.position.set(h.x,h.y+2.1,h.z);o.rotation.set(clamp(Math.hypot(h.vx,h.vz)*.018,0,.24),h.yaw,Math.sin(time*1.6)*.05,"YXZ");o.scale.set(.01*(.2+.8*k)*b,.01*(1.3-.3*k),.01*(.2+.8*k)*b);return}
    if(!o.visible)return;if(away||Math.hypot(o.position.x-h.x,o.position.z-h.z)>70){o.visible=false;this.full=0;return}
    if(this.full>0){this.full=Math.max(0,this.full-dt*.8);const u=this.full,k=u*u*(3-2*u),p=o.position;p.x+=Math.sin(o.rotation.y)*dt*9*u;p.z+=Math.cos(o.rotation.y)*dt*9*u;const y=Math.max(0,game.world.floor(p.x,p.z,h.y+.5));p.y+=(y+k*2-p.y)*(1-Math.exp(-dt*6));o.scale.y=.01*(.05+.95*k);o.rotation.x*=1-dt*3;o.rotation.z*=1-dt*3}
  }
}
// Sixteen gores, each blown out between its seams, with a vent at the top and a line from every other seam.
function parachute(){
  const k=new Mesh(),n=16,m=4,r=3.1,p=(i:number,a:number):[number,number,number]=>{const t=i/n/m*Math.PI*2,out=Math.abs(Math.sin(i/m*Math.PI)),q=Math.sin(a)*r*(1+out*.07*Math.min(1,a*1.4));return [Math.sin(t)*q*1.18,1.6+Math.cos(a)*r*.78-out*.16*Math.max(0,a-1)*3,Math.cos(t)*q*.86]};
  for(let i=0;i<n*m;i++){const c=(i/m|0)%2?"#f2543a":"#f6ead2";for(let j=0;j<8;j++)k.quad(p(i,.07+(j+1)*.158),p(i+1,.07+(j+1)*.158),p(i+1,.07+j*.158),p(i,.07+j*.158),c,1);if(i%(m*2)===0)k.rod(p(i,1.33),[i<n*m/2?.25:-.25,-.3,0],.012,"#fff7e8",3)}
  return k.build();
}
