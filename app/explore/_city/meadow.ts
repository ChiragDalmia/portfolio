import * as T from "three";
import { Mesh } from "../../../city/mesh";
import { publicSquare,shore } from "../../../city/terrain";
import { hash,onSolid,random,type Point } from "../../../city/spatial";
import type { Simulation } from "../../../city/sim";
import { geometry,paintMaterial,type Light } from "./rig";

// A carpet of grass that follows the visitor. Each cell owns one slot, so
// walking replaces only the row that left the range.
const step=.66;
function tuft(blossom:boolean){
  const m=new Mesh(),rand=random(blossom?71:29);
  for(let i=0;i<(blossom?4:7);i++){
    const a=rand()*6.283,r=.05+rand()*.4,x=Math.cos(a)*r,z=Math.sin(a)*r,h=.2+rand()*.26,lean=.05+rand()*.11,b=rand()*6.283;
    const u=Math.cos(b)*.032,w=Math.sin(b)*.032,tx=x+Math.cos(b+1.5)*lean,tz=z+Math.sin(b+1.5)*lean;
    m.quad([x-u,-.03,z-w],[x+u,-.03,z+w],[tx+u*.5,h*.62,tz+w*.5],[tx-u*.5,h*.62,tz-w*.5],"#a4b48f");
    m.face([[tx-u*.5,h*.62,tz-w*.5],[tx+u*.5,h*.62,tz+w*.5],[tx*1.18-x*.18,h,tz*1.18-z*.18]],"#ffffff");
  }
  if(blossom)for(let i=0;i<3;i++){
    const a=i*2.1+.4,x=Math.cos(a)*.24,z=Math.sin(a)*.24,h=.24+i*.05;
    m.cylinder(x,h,z,.055,.05,["#ffffff","#ffe08a","#ff9ab0"][i],5,.03);
  }
  return geometry(m.build());
}
const mat=new T.Matrix4(),size=new T.Vector3(),tint=new T.Color();
export class Meadow {
  side:number;grass:T.InstancedMesh;blooms:T.InstancedMesh;
  decks?:Point[];
  owner:Int32Array;x=NaN;z=NaN;queue:[number,number][]=[];
  material:T.ShaderMaterial;
  constructor(scene:T.Scene,light:Light,small:boolean){
    this.side=small?38:76;
    const reach=this.side*step*.5-1;
    // Its own edge, shorter than the trees'.
    this.material=paintMaterial({...light,reach:{value:reach}},{SWAY:".55",GRASS:1,RAMP:"9."},false);
    const n=this.side*this.side;
    this.grass=new T.InstancedMesh(tuft(false),this.material,n);this.blooms=new T.InstancedMesh(tuft(true),this.material,Math.ceil(n/8));
    this.owner=new Int32Array(n).fill(-1);
    for(const m of [this.grass,this.blooms]){
      m.frustumCulled=false;m.setColorAt(0,tint.set("#ffffff"));
      mat.makeScale(0,0,0);for(let i=0;i<m.count;i++)m.setMatrixAt(i,mat);
      scene.add(m);
    }
  }
  private plant(ix:number,iz:number,sim:Simulation,solids:ReturnType<Simulation["ground"]["solid"]>){
    const n=this.side,slot=((iz%n+n)%n)*n+(ix%n+n)%n,key=(ix+4096)*8192+iz+4096;
    if(this.owner[slot]===key)return;
    this.owner[slot]=key;
    const seed=hash(ix*92821^iz*68917,"g"),x=(ix+.5+((seed&255)/255-.5)*.9)*step,z=(iz+.5+((seed>>8&255)/255-.5)*.9)*step;
    const lush=Math.sin(x*.061)*Math.cos(z*.053)+Math.sin(x*.17+z*.11)*.4;
    let scale=0,y=0;
    if(lush+((seed>>16&255)/255)>-.12&&!publicSquare(x,z)&&shore(x,z)>9.5){
      const s=sim.ground.land.sample(x,z);
      if(s.material==="grass"&&!this.decks!.some(d=>Math.abs(d.x-x)<2.4&&Math.abs(d.z-z)<2.4)&&Math.hypot(s.normalX,s.normalZ)<.9&&!solids.some(b=>onSolid({x,z},b,.3))){
        y=sim.ground.land.ground(x,z);scale=(.75+(seed>>20&255)/255*.65)*(.8+Math.max(0,lush)*.35);
      }
    }
    const bloom=slot%8===0;
    const spin=(seed&1023)/163;
    mat.makeRotationY(spin).scale(size.set(scale*.01,scale*.01,scale*.01)).setPosition(x,y,z);
    this.grass.setMatrixAt(slot,mat);
    this.grass.setColorAt(slot,tint.set(x< -318&&z< -172?"#8fb560":x>=-388&&x<443&&z>=-252&&z<376?"#a9cf7c":"#83c673").offsetHSL(((seed>>12&255)/255-.5)*.05,0,((seed>>9&255)/255-.5)*.09));
    if(bloom){
      if((seed>>5&7)>2)mat.makeScale(0,0,0);
      this.blooms.setMatrixAt(slot/8,mat);this.blooms.setColorAt(slot/8,tint.set("#ffffff"));
    }
  }
  draw(sim:Simulation,p:Point,level:number,limit=1.1){
    this.decks??=sim.atlas.places.filter(p=>["lookout","marker","bench","rack"].includes(p.prefab));
    const show=level<4&&!sim.at.flying&&!sim.wheel;
    this.grass.visible=this.blooms.visible=show;
    if(!show)return;
    const cx=Math.floor(p.x/step),cz=Math.floor(p.z/step),n=this.side,half=n>>1;
    if(cx!==this.x||cz!==this.z){
      const jump=!(Math.abs(cx-this.x)<half&&Math.abs(cz-this.z)<half);
      if(jump)this.queue=[];
      for(let i=0;i<n;i++)for(let j=0;j<n;j++){
        const ix=cx-half+i,iz=cz-half+j;
        if(jump||Math.abs(ix-this.x+.5)>half-1||Math.abs(iz-this.z+.5)>half-1)this.queue.push([ix,iz]);
      }
      this.x=cx;this.z=cz;
    }
    if(!this.queue.length)return;
    const start=performance.now();
    let changed=false;
    while(this.queue.length&&performance.now()-start<limit){
      for(let k=0;k<24&&this.queue.length;k++){
        const [ix,iz]=this.queue.pop()!;
        if(Math.abs(ix-this.x)>half||Math.abs(iz-this.z)>half)continue;
        this.plant(ix,iz,sim,sim.ground.solid({x:ix*step,z:iz*step}));changed=true;
      }
    }
    if(changed)for(const m of [this.grass,this.blooms]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
  }
  forget(){this.decks=undefined;this.owner.fill(-1);this.x=this.z=NaN;this.queue=[]}
  dispose(){for(const m of [this.grass,this.blooms]){m.removeFromParent();m.geometry.dispose();m.dispose()}this.material.dispose()}
}
