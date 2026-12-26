import * as T from "./engine";
import { Mesh,stuff,type XYZ } from "../../../city/mesh";
import { board,gates,lane,leaf,up,type Room } from "../../../city/rooms";
import { bays,load } from "../../../city/school";
import { mix,offset } from "../../../city/spatial";
import { World } from "../../../city/world";
import type { Caster } from "./daylight";
import { Glass } from "./glass";
import { Interior } from "./interior";
import { signage,wording } from "./lettering";
import type { Scenery } from "./scenery";
import { cityMaterial,type CityLight } from "./facade";
import { geometry } from "./rig";

// Just clear of the corners of a drum, which has ten.
export const label=.383;
const cm=.01,bare=()=>{const k=new Mesh();k.box(0,0,0,.1,.1,.1,"#ffffff");return geometry(k.build())};
const flat:XYZ[]=[[0,1,0],[0,1,0],[0,1,0],[0,1,0]];
// A flat lot with nothing on it, from its middle front, and how low the tar lies over it.
export const lot={x:-72,y:1.32,z:498,yaw:Math.PI};
const bright=(hex:string)=>{const n=parseInt(hex.slice(1),16);return (n>>16)*.3+(n>>8&255)*.59+(n&255)*.11>150};
// The panel: what each of them gives, and where he sits.
const marking:[string,number,number][]=[["3",-9.6,1],["2",-6.6,0],["3",-3.8,1],["NO",-.6,0],["1",2.4,1],["3.5",5.6,0]];
const drop=(s:ReturnType<typeof signage>)=>{s.removeFromParent();s.geometry.dispose();(s.material.uniforms.map.value as T.Texture).dispose();s.material.dispose()};
// A long name in two rows, so its letters stay as big as a short one's.
const split=(s:string)=>{const i=s.length>10?s.lastIndexOf(" "):-1;return i<0?[s]:[s.slice(0,i),s.slice(i+1)]};
// The room he is in, built when he walks in. Its walls only show from inside, so the camera may stand behind them.
// Flat signs that were set round the origin, `n` to a turn, laid on a drum.
export function bend(g:T.BufferGeometry,r:number,n=2){
  const [p,u,c]=["position","uv","ink"].map(k=>g.getAttribute(k).array),pos:number[]=[],uv:number[]=[],ink:number[]=[],index:number[]=[];
  for(let q=0;q<p.length/12;q++){
    const i=q*12,x=(p[i]+p[i+3])/2,z=(p[i+2]+p[i+5])/2,plate=Math.hypot(x,z)<.05,half=plate?Math.PI/n:Math.hypot(p[i+3]-p[i],p[i+5]-p[i+2])/r/2,out=r+(plate?.003:.006),turn=Math.atan2(x,z),at=pos.length/3;
    for(let j=0;j<=16;j++)for(const top of [0,1]){const t=j/16,a=(t*2-1)*half+turn;pos.push(Math.sin(a)*out,p[i+1+top*6],Math.cos(a)*out);uv.push(mix(u[q*8],u[q*8+2],t),u[q*8+1+top*4]);ink.push(...c.slice(q*16,q*16+4));if(j<16&&top)index.push(at+j*2,at+j*2+2,at+j*2+3,at+j*2,at+j*2+3,at+j*2+1)}
  }
  g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setAttribute("ink",new T.Float32BufferAttribute(ink,4));g.setIndex(index);
}
export class Indoors {
  light:CityLight;room?:Room;glass=new Glass();group=new T.Group();shell:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;stuff:Caster;signs:ReturnType<typeof signage>[]=[];still:Caster[];
  notes:ReturnType<typeof signage>[]=[];
  // What stands round the cones, and the real town round that: the yard borrows a bare lot in the middle of it.
  dress=new T.Group();town=new T.Group();yardage:Caster;
  // The light that gets through the door.
    // Every room behind a door. The yard has walls of its own.
  scenery:Scenery;inner:Interior;scene:T.Scene;renderer:T.WebGLRenderer;closed:Caster[];outside:T.Object3D[];
  constructor(scene:T.Scene,light:CityLight,scenery:Scenery,fine:boolean,renderer:T.WebGLRenderer,outside:T.Object3D[]){
    const {paint,cast,small}=scenery;this.scenery=scenery;this.scene=scene;this.renderer=renderer;this.outside=outside;this.inner=new Interior(light,cast,small,fine);this.group.add(this.inner.group,this.glass.group);this.closed=[this.inner.stuff];
    this.light=light;this.shell=new T.Mesh(bare(),cityMaterial(light,{GLASS:1},fine));this.stuff=new T.Mesh(bare(),paint);this.yardage=new T.Mesh(bare(),paint);this.still=[this.stuff,this.yardage];for(const o of this.still){o.shade=cast;o.layers.enable(1)}
    for(const o of [this.shell,this.stuff,this.yardage]){o.scale.setScalar(cm);o.frustumCulled=false;(o===this.yardage?this.dress:this.group).add(o)}this.group.add(this.dress);this.dress.add(this.town);const o=offset({x:0,z:0},-lot.yaw,-lot.x,-lot.z);this.town.position.set(o.x,-lot.y,o.z);this.town.rotation.y=-lot.yaw;this.group.visible=false;
    scene.add(this.group);
  }
  get casters(){return this.open?this.still:this.closed}
  get open(){return this.room?.kind==="yard"}
  // True on the frame the room changes.
  set(room?:Room){
    if(room===this.room)return false;this.room=room;this.group.visible=!!room;this.wipe();this.glass.set(room);if(!room)return true;
    // One sided from here on. Until now it matched the buildings, so both share a shader.
    this.shell.material.side=T.FrontSide;
    const {door,yaw,layout:l,kind}=room,b=board(l);if(!this.open){this.inner.take(this.renderer,this.scene,this.outside,room,World.of(room.plan),door.y);this.inner.set(room,door.name.toUpperCase())}this.inner.group.visible=!this.open;this.shell.visible=this.stuff.visible=this.open;this.group.position.set(door.x,up,door.z);this.group.rotation.y=yaw;this.dress.visible=this.open;if(this.open){this.shell.geometry=geometry(this.yard(l.w,l.d));this.stuff.geometry=geometry(this.things(room))}
    const paint=(s:Parameters<typeof signage>[0],to:T.Group)=>{const m=signage(s,this.light,wording(s));this.signs.push(m);to.add(m)};
    this.town.clear();
    if(this.open){
      // All of a tile, whatever part of it the lens last saw from the street.
      for(const c of this.scenery.chunks as Caster[]){if(c.trim||Math.hypot(c.position.x-lot.x,c.position.z-lot.z)>(this.scenery.small?260:460))continue;const o=new T.Mesh(c.geometry,c.material);o.position.copy(c.position);o.scale.copy(c.scale);o.onBeforeRender=()=>o.geometry.setDrawRange(0,Infinity);this.town.add(o)}
      const k=new Mesh();this.grounds(k);this.yardage.geometry=geometry(k.build());paint([{text:"SAFE ENOUGH",x:-6,z:-2.92,y:3.46,yaw:0,h:.75,color:"#1f6f73",glow:0,wide:6,back:"#fff7e8"}],this.group);
      paint([{text:"SILENCE. SOMEBODY IS TRYING.",x:-2,z:49.68,y:5.5,yaw:Math.PI,h:.42,color:"#fff7e8",glow:0},...marking.map(([text,x,row])=>({text,x:x-.34,y:.6+row*.7+1.3,z:51+row*1.5-.4,yaw:Math.PI,h:.5,color:"#24304a",glow:0}))],this.dress);
    }else paint([{text:kind==="school"?"SAFE ENOUGH":door.name.toUpperCase(),x:0,z:l.d-.14,y:b.y,yaw:Math.PI,h:b.h,color:bright(l.trim)?"#24304a":"#fff7e8",glow:.4,wide:b.wide,back:l.trim},...l.labels.map(o=>({...o,x:-o.x,yaw:0,glow:.3}))],this.group);
    if(kind==="school"){
      // What belongs in each bay, on the wall over it and on the mat in front of it.
      const names=bays.map(b=>split(b.toUpperCase())),all=names.flatMap((rows,i)=>rows.map((text,j)=>({text,at:room.layout.marks["bay"+i],y:(rows.length-1)/2-j,two:rows.length>1})));
      paint(all.map(({text,at,y,two})=>({text,x:-9.85,z:at.z,y:1.55+y*.29,yaw:Math.PI/2,h:two?.25:.36,wide:1.8,color:"#24304a",glow:.15})),this.group);
      paint(all.map(({text,at,y},i)=>({text,x:-at.z,y:7.95-y*-.4,z:0,yaw:0,h:.34,wide:1.9,color:i===1||i===0?"#fff7e8":"#24304a",glow:.1})),this.group);this.signs[this.signs.length-1].rotation.set(-Math.PI/2,Math.PI/2,0,"YXZ");this.signs[this.signs.length-1].position.y=-.03;
    }
    return true;
  }
  // Tar with a kerb, open to the sky.
  yard(w:number,d:number){
    const k=new Mesh({x:0,z:0},100),x=w/2;k.of=stuff.concrete;k.face([[-x,0,d],[x,0,d],[x,0,0],[-x,0,0]],"#5d5a57",1,0,0,flat);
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
    {
      const x=l.w/2;for(const [cx,cz,w,d] of [[0,0,l.w,.3],[0,l.d,l.w,.3],[-x,l.d/2,.3,l.d],[x,l.d/2,.3,l.d]])k.box(cx,.14,cz,w,.28,d,"#fff7e8");
      for(let i=0;i<=16;i++)for(const z of [0,l.d])k.box(-x+i*l.w/16,.6,z,.12,1.2,.12,i%2?"#ffb52e":"#1f6f73");for(let i=1;i<12;i++)for(const a of [-x,x])k.box(a,.6,i*l.d/12,.12,1.2,.12,i%2?"#ffb52e":"#1f6f73");
      for(const z of [0,l.d])k.box(0,1.1,z,l.w,.1,.07,"#f4f8f7");for(const a of [-x,x])k.box(a,1.1,l.d/2,.07,.1,l.d,"#f4f8f7");
    }
    return k.build();
  }
  // What a driving test looks like from the inside: six examiners who have seen it all, and the marks of those who came before.
  grounds(k:Mesh){
    const coats=["#7d5a78","#3f6a6c","#a5583f","#59658a","#8a7a4a","#6a4f68"],skins=["#c99a78","#8a5230","#e0b394","#6b3f28","#d9a283","#a8703f"],hair=["#d6d1c4","#2a1f1b","#a59a8c","#1f1a18","#6b4731","#e4dfd4"];
    marking.forEach(([,x,row],i)=>{
      const z=51+row*1.5,y=.6+row*.7,j=i*5%6;k.box(x,y+.32,z+.1,.46,.62,.3,coats[i]);k.box(x,y+.08,z-.24,.4,.17,.5,"#2b2f3a");for(const s of [-1,1])k.box(x+s*.11,y-.22,z-.46,.13,.5,.14,"#2b2f3a");
      k.rod([x,y+.6,z+.1],[x,y+.72,z+.09],.06,skins[j],8);k.cylinder(x,y+.84,z+.08,.115,.24,skins[j],12,.1);k.cylinder(x,y+.975,z+.11,.128,.11,hair[j],12,.07);k.box(x,y+.87,z+.17,.23,.2,.1,hair[j]);
      // One arm up with the card on a stick. Nobody looks pleased.
      k.rod([x-.26,y+.56,z+.06],[x-.36,y+.42,z-.24],.055,coats[i],6);k.rod([x-.36,y+.42,z-.24],[x-.34,y+.66,z-.36],.05,coats[i],6);k.rod([x-.34,y+.56,z-.38],[x-.34,y+1.0,z-.38],.014,"#8a6340",5);k.box(x-.34,y+1.3,z-.38,.84,.62,.02,"#fff7e8");k.rod([x+.26,y+.56,z+.06],[x+.16,y+.24,z-.26],.055,coats[i],6);
    });
    // A roof over them, a line of flags, and more flags down both sides.
    for(const x of [-16.6,12.6])for(const z of [50.4,57])k.cylinder(x,2.9,z,.09,5.8,"#1f6f73",8);k.box(-2,5.9,53.8,30.6,.16,8.2,"#ffb52e",0,0,true);k.box(-2,5.5,49.75,30.6,.7,.08,"#1f6f73");
    const flags=(a:XYZ,b:XYZ,n:number)=>{const at=(t:number):XYZ=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-Math.sin(t*Math.PI)*.9,a[2]+(b[2]-a[2])*t];for(let i=0;i<n;i++){const p=at(i/n),q=at((i+1)/n),c=[(p[0]+q[0])/2,(p[1]+q[1])/2-.62,(p[2]+q[2])/2] as XYZ,tint=["#e8584a","#fff7e8","#2fa6a0","#ffb52e"][i%4];k.rod(p,q,.012,"#fff7e8",3);k.face([p,q,c],tint);k.face([q,p,c],tint)}};
    const pole=(x:number,z:number)=>k.cylinder(x,2.6,z,.07,5.2,"#fff7e8",6);for(const x of [-31.6,31.6]){for(const z of [6,20,34,45])pole(x,z);for(const [a,b] of [[6,20],[20,34],[34,45]])flags([x,5.1,a],[x,5.1,b],16)}flags([-17,5.7,49.6],[-31.6,5.1,45],14);flags([13,5.7,49.6],[31.6,5.1,45],18);
    // Everybody brakes in the same places, and too late.
    k.of=stuff.rubber;for(let n=0;n<11;n++){
      const t=.7+n*.93,wide=(n*7%5-2)*.22,run=1.1+n*3%4*.35;for(const s of [-.72,.72])for(let i=0;i<8;i++){const at=(u:number)=>{const [x,z]=lane(t+u*.28*run),[p,q]=lane(t+u*.28*run+.01),l=Math.hypot(p-x,q-z)||1,o=s+wide+Math.sin(u*2.4)*u*(n%2?1.5:-1.4);return {x:-(x-(q-z)/l*o),z:z+(p-x)/l*o,a:-(q-z)/l,b:-(p-x)/l}},p=at(i/8),q=at((i+1)/8),w=.1;
        k.face([[p.x+p.a*w,.012,p.z+p.b*w],[p.x-p.a*w,.012,p.z-p.b*w],[q.x-q.a*w,.012,q.z-q.b*w],[q.x+q.a*w,.012,q.z+q.b*w]],"#28282b",1,0,0,flat);k.face([[q.x+q.a*w,.012,q.z+q.b*w],[q.x-q.a*w,.012,q.z-q.b*w],[p.x-p.a*w,.012,p.z-p.b*w],[p.x+p.a*w,.012,p.z+p.b*w]],"#28282b",1,0,0,flat)}
    }
    // The line to follow, in one piece from the first gate to the last.
    k.of=stuff.paint;for(let t=.12;t<gates.length+1;t+=.1){const at=(t:number)=>{const [x,z]=lane(t),[p,q]=lane(t+.01),l=Math.hypot(p-x,q-z)||1;return [[-x-(q-z)/l*.12,.016,z-(p-x)/l*.12],[-x+(q-z)/l*.12,.016,z+(p-x)/l*.12]] as XYZ[]},[a,b]=at(t),[c,d]=at(t+.1);k.face([a,b,d,c],"#fff7e8",1,0,0,flat);k.face([c,d,b,a],"#fff7e8",1,0,0,flat)}
    k.of=-1;
    // More tires, wherever the last lot worked.
    for(const [x,z,n] of [[29.9,16.5,4],[29.9,17.7,3],[29.9,18.9,4],[-29.9,14,3],[-29.9,15.2,4],[-29.9,22,2],[12,44.7,3],[13.2,44.7,2],[-20,44.7,4],[-21.2,44.7,3],[9,1.3,3],[10.2,1.3,2]])for(let i=0;i<n;i++){k.cylinder(x,i*.27+.13,z,.5,.26,i===n-1?"#fff7e8":"#24262c",14);k.disc(x,i*.27+.265,z,.5,.5,"#15161a",10)}
    // The town they are not allowed out into yet: palms, then roofs, then towers.
    for(let i=0;i<26;i++){const a=(i+.5)/26*Math.PI*2,r=52+i*37%23,x=Math.sin(a)*r*1.15,z=25+Math.cos(a)*r;if(Math.abs(x)<44&&z>-14&&z<62)continue;const h=6+i*5%4,bend=(i%3-1)*.7;k.rod([x,-.1,z],[x+bend,h*.6,z],.2,"#8a6340",6);k.rod([x+bend,h*.6,z],[x+bend*1.6,h,z],.16,"#8a6340",6);for(let j=0;j<8;j++){const b=j*.785+i,s=Math.sin(b),c=Math.cos(b),o=(d:number,y:number,w=0):XYZ=>[x+bend*1.6+s*d+c*w,h+y,z+c*d-s*w];for(const e of [1,-1])k.face(e>0?[o(0,0),o(1.3,.5,.34),o(2.9,-.7),o(1.3,.5,-.34)]:[o(1.3,.5,-.34),o(2.9,-.7),o(1.3,.5,.34),o(0,0)],j%2?leaf:"#3f7f58")}}
  }
  // The same good light at any hour: a high warm lamp over his shoulder, and a room dark enough for the door to be the brightest thing in it.
  shine(){
    const u=this.light,{room}=this;if(this.open||!room)return;const s=offset({x:0,z:0},room.yaw,.34,-.42);u.sunDir.value.set(s.x,.86,s.z).normalize();
    this.inner.hour();u.sun.value=.72;u.key.value.set(1.7,1.42,1.04);u.skyTop.value.set(.6,.57,.57);u.skyLow.value.set(.42,.35,.31);u.mist.value.setRGB(.5,.42,.36);u.zenith.value.setRGB(.34,.3,.32);u.glow.value.setRGB(0,0,0);u.lamp.value.set(0,0,0);u.exposure.value=.95;
  }
  // One paper label goes round each drum with the name on it three times, so it reads from any side, and follows wherever the drum goes.
  tags(drums:readonly {x:number;y:number;z:number;yaw:number;tilt:number;is:number}[]){
    if(!drums.length&&!this.notes.length)return;const {position:o,rotation:r}=this.group;
    if(this.notes.length!==drums.length){for(const n of this.notes.splice(0))drop(n);for(const d of drums){const rows=load[d.is].toUpperCase().split(" "),s=rows.flatMap((text,j)=>[0,1,2].map(i=>({text,x:0,z:0,y:.52+(rows.length/2-.5-j)*.235,yaw:i*Math.PI/1.5,h:.17,wide:.62,color:"#24304a",glow:.1,back:"#f4efe2"}))),n=signage(s,this.light,wording(s));bend(n.geometry,label,3);this.notes.push(n);this.group.add(n)}}
    drums.forEach((d,i)=>{const n=this.notes[i],p=offset({x:0,z:0},-r.y,d.x-o.x,d.z-o.z);n.position.set(p.x,d.y-o.y,p.z);n.rotation.set(d.tilt,d.yaw-r.y,0,"YXZ")});
  }
  wipe(){for(const n of this.notes.splice(0))drop(n);this.shell.geometry.dispose();this.stuff.geometry.dispose();this.yardage.geometry.dispose();for(const s of this.signs.splice(0))drop(s)}
  dispose(){this.wipe();this.glass.dispose();this.inner.dispose();this.shell.material.dispose();this.group.removeFromParent()}
}
