import * as T from "three";
import { Mesh,type XYZ } from "../../../city/mesh";
import { leaf,up,type Room } from "../../../city/rooms";
import { offset } from "../../../city/spatial";
import type { Caster } from "./daylight";
import { signage,wording } from "./lettering";
import { cityMaterial,type CityLight } from "./facade";
import { geometry } from "./rig";

const cm=.01,bare=()=>{const k=new Mesh();k.box(0,0,0,.1,.1,.1,"#ffffff");return geometry(k.build())};
const bright=(hex:string)=>{const n=parseInt(hex.slice(1),16);return (n>>16)*.3+(n>>8&255)*.59+(n&255)*.11>150};
// The room he is in, built when he walks in. Its walls only show from inside, so the camera may stand behind them.
export class Indoors {
  light:CityLight;room?:Room;group=new T.Group();shell:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;stuff:Caster;sign?:ReturnType<typeof signage>;still:Caster[];
  constructor(scene:T.Scene,light:CityLight,paint:T.Material,cast:T.Material,fine:boolean){
    this.light=light;this.shell=new T.Mesh(bare(),cityMaterial(light,{GLASS:1},fine));this.stuff=new T.Mesh(bare(),paint);this.stuff.shade=cast;this.stuff.layers.enable(1);this.still=[this.stuff];
    for(const o of [this.shell,this.stuff]){o.scale.setScalar(cm);o.frustumCulled=false;this.group.add(o)}this.group.visible=false;scene.add(this.group);
  }
  get open(){return this.room?.kind==="yard"}
  // True on the frame the room changes.
  set(room?:Room){
    if(room===this.room)return false;this.room=room;this.group.visible=!!room;this.wipe();if(!room)return true;
    // One sided from here on. Until now it matched the buildings, so both share a shader.
    this.shell.material.side=T.FrontSide;
    const {door,yaw,layout:l,kind}=room;this.group.position.set(door.x,up,door.z);this.group.rotation.y=yaw;this.shell.geometry=geometry(this.open?this.yard(l.w,l.d):this.walls(room));this.stuff.geometry=geometry(this.things(room));
    if(!this.open){
      const s=[{text:kind==="school"?"SAFE ENOUGH":door.name.toUpperCase(),x:0,z:l.d-.14,y:l.h-.62,yaw:Math.PI,h:.62,color:bright(l.trim)?"#24304a":"#fff7e8",glow:.4,wide:l.w*.62,back:l.trim},...l.labels.map(o=>({...o,x:-o.x,yaw:0,glow:.3}))],words=wording(s);
      this.sign=signage(s,this.light,words);this.group.add(this.sign);
    }
    return true;
  }
  walls({layout:{w,d,h,floor,wall,trim}}:Room){
    const k=new Mesh(),x=w/2,n=Math.round(w/1.2),r=Math.round(d/1.2);
    for(let i=0;i<n;i++)for(let j=0;j<r;j++){const a=-x+i*w/n,b=-x+(i+1)*w/n,p=j*d/r,q=(j+1)*d/r;k.quad([a,0,q],[b,0,q],[b,0,p],[a,0,p],floor,(i+j)%2?1:.94)}
    // Four walls, each with a skirting board and a band of colour under the ceiling.
    const side=(a:XYZ,b:XYZ,light:number)=>{for(const [lo,hi,c,s] of [[0,.2,trim,.8],[.2,1.05,wall,.86],[1.05,1.13,trim,1],[1.13,h-.24,wall,1],[h-.24,h,trim,.94]] as const)k.quad([a[0],lo,a[2]],[b[0],lo,b[2]],[b[0],hi,b[2]],[a[0],hi,a[2]],c,light*s)};
    side([x,0,d],[-x,0,d],1);side([-x,0,d],[-x,0,0],.9);side([x,0,0],[x,0,d],.96);side([-x,0,0],[-1.1,0,0],.92);side([1.1,0,0],[x,0,0],.92);
    // The way out is a doorway full of daylight.
    k.quad([-1.1,2.5,0],[1.1,2.5,0],[1.1,h,0],[-1.1,h,0],wall,.92);k.quad([-1.1,0,-.05],[1.1,0,-.05],[1.1,2.5,-.05],[-1.1,2.5,-.05],"#fff1ce",1,225);
    for(const [a,b,lo,hi] of [[-1.26,-1.1,0,2.66],[1.1,1.26,0,2.66],[-1.1,1.1,2.5,2.66]])k.quad([a,lo,.03],[b,lo,.03],[b,hi,.03],[a,hi,.03],trim);
    k.quad([-x,h,0],[x,h,0],[x,h,d],[-x,h,d],wall,.8);return k.build();
  }
  // Tar with a kerb, open to the sky, and scrubland as far as the haze.
  yard(w:number,d:number){
    const k=new Mesh({x:0,z:0},100),x=w/2;k.quad([-x,0,d],[x,0,d],[x,0,0],[-x,0,0],"#5a5f75");
    for(let i=0;i<8;i++)for(let j=0;j<8;j++){const a=-160+i*40,b=-137+j*40;k.quad([a,-.06,b+40],[a+40,-.06,b+40],[a+40,-.06,b],[a,-.06,b],"#d9c08c",(i*5+j*3)%4?1:.96)}
    return k.build();
  }
  things({layout:l}:Room){
    const k=new Mesh();
    for(const t of l.things){
      const x=-t.x,y=t.y+t.h/2;
      if(t.color===leaf)for(let i=0;i<9;i++){const a=i*2.4,r=.35+i%3*.12,s=Math.sin(a),c=Math.cos(a),up=t.y+t.h*(1.15-r*.7);k.face([[x-c*.08,t.y,t.z+s*.08],[x+c*.08,t.y,t.z-s*.08],[x+s*r+c*.12,up,t.z+c*r-s*.12],[x+s*r*1.7,up-.08,t.z+c*r*1.7],[x+s*r-c*.12,up,t.z+c*r+s*.12]],i%2?leaf:"#3f7f58")}
      else if(!t.round)k.box(x,y,t.z,t.w,t.h,t.d,t.color,0,t.glow,t.y>.3);
      else if(t.d>.11)k.cylinder(x,y,t.z,t.w/2,t.h,t.color,t.w>1.4?16:10,t.w/2,t.glow);
      else k.face(Array.from({length:20},(_,i):XYZ=>{const a=-i/20*Math.PI*2;return [x+Math.sin(a)*t.w/2,t.y+Math.cos(a)*t.h/2,t.z-.06]}),t.color,1,t.glow);
    }
    if(this.open){
      const x=l.w/2;for(const [cx,cz,w,d] of [[0,0,l.w,.3],[0,l.d,l.w,.3],[-x,l.d/2,.3,l.d],[x,l.d/2,.3,l.d]])k.box(cx,.14,cz,w,.28,d,"#fff7e8");
      for(let i=0;i<=16;i++)for(const z of [0,l.d])k.box(-x+i*l.w/16,.6,z,.12,1.2,.12,i%2?"#ffb52e":"#1f6f73");for(let i=1;i<12;i++)for(const a of [-x,x])k.box(a,.6,i*l.d/12,.12,1.2,.12,i%2?"#ffb52e":"#1f6f73");
      for(const z of [0,l.d])k.box(0,1.1,z,l.w,.1,.07,"#f4f8f7");for(const a of [-x,x])k.box(a,1.1,l.d/2,.07,.1,l.d,"#f4f8f7");
    }else k.box(0,.015,.95,2,.03,1.3,"#24304a");
    return k.build();
  }
  // The same good light at any hour: a high warm lamp over his shoulder and a bright room.
  shine(){
    const u=this.light;if(this.open||!this.room)return;const s=offset({x:0,z:0},this.room.yaw,.34,-.42);u.sunDir.value.set(s.x,.86,s.z).normalize();
    u.sun.value=.72;u.key.value.set(1.7,1.46,1.12);u.skyTop.value.set(.74,.7,.66);u.skyLow.value.set(.5,.42,.36);u.mist.value.setRGB(.5,.42,.36);u.zenith.value.setRGB(.34,.3,.32);u.glow.value.setRGB(0,0,0);u.lamp.value.set(0,0,0);u.exposure.value=.95;
  }
  wipe(){this.shell.geometry.dispose();this.stuff.geometry.dispose();if(this.sign){this.sign.removeFromParent();this.sign.geometry.dispose();(this.sign.material.uniforms.map.value as T.Texture).dispose();this.sign.material.dispose();this.sign=undefined}}
  dispose(){this.wipe();this.shell.material.dispose();this.group.removeFromParent()}
}
