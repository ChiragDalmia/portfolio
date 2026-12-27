import * as T from "./engine";
import { Mesh,stuff,type XYZ } from "../../../city/mesh";
import type { Game } from "../../../city/game";
import { board,gates,lane,leaf,Room,up } from "../../../city/rooms";
import { offset } from "../../../city/spatial";
import { World } from "../../../city/world";
import type { Caster } from "./daylight";
import { Glass } from "./glass";
import type { Lift } from "../../../city/lift";
import { GLOW,PAINT,STEEL,Solid } from "./decor";
import { Interior } from "./interior";
import { font,picture,sheet,signage,wording } from "./lettering";
import type { Scenery } from "./scenery";
import type { Vehicles } from "./vehicles";
import { cityMaterial,type CityLight } from "./facade";
import { geometry } from "./rig";
import { common } from "./shading";
import "./within";

// From high above, looking down on everything near a door.
const wide=new T.OrthographicCamera(-190,190,190,-190,0,260);wide.rotation.x=-Math.PI/2;
const stand=new T.Matrix4(),cm=.01,bare=()=>{const k=new Mesh();k.box(0,0,0,.1,.1,.1,"#ffffff");return geometry(k.build())};
const flat:XYZ[]=[[0,1,0],[0,1,0],[0,1,0],[0,1,0]];
// A flat lot with nothing on it, from its middle front, and how low the tar lies over it.
export const lot={x:-72,y:1.32,z:498,yaw:Math.PI};
const bright=(hex:string)=>{const n=parseInt(hex.slice(1),16);return (n>>16)*.3+(n>>8&255)*.59+(n&255)*.11>150};
// The panel: what each of them gives, and where he sits.
const marking:[string,number,number][]=[["3",-9.6,1],["2",-6.6,0],["3",-3.8,1],["NO",-.6,0],["1",2.4,1],["3.5",5.6,0]];
const drop=(s:ReturnType<typeof signage>)=>{s.removeFromParent();s.geometry.dispose();(s.material.uniforms.map.value as T.Texture).dispose();s.material.dispose()};
// What moves in the lift: two leaves with a slim window each, the floors going by behind them, and the number over the door.
class Cabin {
  group=new T.Group();leaves:T.Mesh[];shaft:T.Mesh;lit:T.Mesh;slab:T.Mesh;c=sheet(256,96);t=picture(this.c);text="";seen?:Lift;
  constructor(light:CityLight,goods:T.Material){
    const mesh=(k:Solid,z:number)=>{const m=new T.Mesh(k.build(),goods);m.frustumCulled=false;m.position.z=z;this.group.add(m);return m},leaf=(s:number)=>{const k=new Solid().of(PAINT,"#b08c55",.34).box(0,0,0,1.12,1.02,.05,.006).box(0,1.86,0,1.12,.66,.05,.006);for(const e of [-1,1])k.box(e*.34,1.02,0,.44,.84,.05,.006);return k.of(STEEL,"#8f8576",.3).box(-s*.545,0,.03,.03,2.52,.02,.004)};
    this.lit=mesh(new Solid().of(GLOW,"#ffb04a",.4,3).box(0,0,0,.066,.066,.02,.01),.083);this.leaves=[-1,1].map(s=>mesh(leaf(s),-.05));this.shaft=mesh(new Solid().of(PAINT,"#17181c",.9).box(0,0,0,2.3,2.6,.02,.002),-.13);this.slab=mesh(new Solid().of(PAINT,"#5d564c",.9).box(0,0,0,2.3,.3,.02,.002).of(GLOW,"#ffd9a0",.4,5).box(0,-.12,0,2.3,.07,.02,.002),-.11);
    const sign=new T.Mesh(new T.PlaneGeometry(.72,.27),new T.ShaderMaterial({uniforms:{...light,map:{value:this.t}},vertexShader:"varying vec2 uv0;void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",fragmentShader:`varying vec2 uv0;uniform sampler2D map;${common} void main(){gl_FragColor=emit(pow(texture2D(map,uv0).rgb,vec3(2.2))*1.6,1.);}`}));
    sign.position.set(0,3.4,.05);for(const m of [...this.leaves,this.shaft,this.slab])m.scale.y=1.27;this.group.add(sign);
  }
  update(l:Lift){
    // The button he pressed, on the panel by the doors.
    this.lit.position.x=l.up?-1.685:-1.555;this.lit.position.y=l.up?1.72:1.09;
    const way=l.moving||l.time<1.6?l.up?"\u25b2 ":"\u25bc ":"",text=way+l.floor;for(const [i,m] of this.leaves.entries())m.position.x=(i?1:-1)*(1.66-l.shut*1.1);
    this.shaft.visible=this.slab.visible=l.shut>.98;this.slab.position.y=3.17-l.high*27/3%1*3.3;if(this.text===text)return;
    this.text=text;const g=this.c.getContext("2d")!;g.fillStyle="#141210";g.fillRect(0,0,256,96);g.fillStyle="#ffb04a";g.font=font(80);g.textAlign="center";g.textBaseline="middle";g.fillText(text,128,52);this.t.needsUpdate=true;
  }
  dispose(){for(const m of this.group.children as T.Mesh[])m.geometry.dispose();this.t.dispose()}
}
// The room he is in, built when he walks in. Its walls only show from inside, so the camera may stand behind them.
export class Indoors {
  light:CityLight;room?:Room;glass=new Glass();group=new T.Group();shell:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;stuff:Caster;signs:ReturnType<typeof signage>[]=[];still:Caster[];
  // What stands round the cones, and the real town round that: the yard borrows a bare lot in the middle of it.
  dress=new T.Group();town=new T.Group();yardage:Caster;cabin:Cabin;
  // The light that gets through the door.
    // Every room behind a door. The yard has walls of its own.
  game?:Game;scenery:Scenery;inner:Interior;scene:T.Scene;renderer:T.WebGLRenderer;closed:Caster[];outside:T.Object3D[];
  constructor(scene:T.Scene,light:CityLight,scenery:Scenery,fine:boolean,renderer:T.WebGLRenderer,outside:T.Object3D[]){
    const {paint,cast,small}=scenery;this.scenery=scenery;this.scene=scene;this.renderer=renderer;this.outside=outside;this.inner=new Interior(light,cast,small,fine);this.cabin=new Cabin(light,this.inner.goods);this.group.add(this.inner.group,this.glass.group,this.cabin.group);this.closed=[this.inner.stuff];
    this.light=light;this.shell=new T.Mesh(bare(),cityMaterial(light,{GLASS:1},fine));this.stuff=new T.Mesh(bare(),paint);this.yardage=new T.Mesh(bare(),paint);this.still=[this.stuff,this.yardage];for(const o of this.still){o.shade=cast;o.layers.enable(1)}
    for(const o of [this.shell,this.stuff,this.yardage]){o.scale.setScalar(cm);o.frustumCulled=false;(o===this.yardage?this.dress:this.group).add(o)}this.group.add(this.dress);this.dress.add(this.town);const o=offset({x:0,z:0},-lot.yaw,-lot.x,-lot.z);this.town.position.set(o.x,-lot.y,o.z);this.town.rotation.y=-lot.yaw;this.group.visible=false;
    scene.add(this.group);
  }
  get casters(){return this.open?this.still:this.closed}
  get open(){return this.room?.kind==="yard"}
  // True on the frame the room changes.
  set(room:Room|undefined,game:Game){
    if(room===this.room)return false;this.game=game;const lobby=room?.kind==="lift"&&this.room?.kind==="crown";if(lobby)this.lobby();this.room=room;this.cabin.group.visible=room?.kind==="lift";this.group.visible=!!room;this.wipe();this.glass.set(room);if(!room)return true;
    // One sided from here on. Until now it matched the buildings, so both share a shader.
    this.shell.material.side=T.FrontSide;
    const {door,yaw,layout:l,kind}=room,b=board(l);if(!this.open){if(!lobby)this.roof(room);this.inner.set(room,door.name.toUpperCase())}this.inner.group.visible=!this.open;this.shell.visible=this.stuff.visible=this.open;this.group.position.set(door.x,up,door.z);this.group.rotation.y=yaw;this.dress.visible=this.open;if(this.open){this.shell.geometry=geometry(this.yard(l.w,l.d));this.stuff.geometry=geometry(this.things(room))}
    const paint=(s:Parameters<typeof signage>[0],to:T.Group)=>{const m=signage(s,this.light,wording(s));this.signs.push(m);to.add(m)};
    this.town.clear();
    if(this.open){
      // All of a tile, whatever part of it the lens last saw from the street.
      for(const c of this.scenery.chunks as Caster[]){if(c.trim||Math.hypot(c.position.x-lot.x,c.position.z-lot.z)>(this.scenery.small?260:460))continue;const o=new T.Mesh(c.geometry,c.material);o.position.copy(c.position);o.scale.copy(c.scale);o.onBeforeRender=()=>o.geometry.setDrawRange(0,Infinity);this.town.add(o)}
      const k=new Mesh();this.grounds(k);this.yardage.geometry=geometry(k.build());paint([{text:"SAFE ENOUGH",x:-6,z:-2.92,y:3.46,yaw:0,h:.75,color:"#1f6f73",glow:0,wide:6,back:"#fff7e8"}],this.group);
      paint([{text:"SILENCE. SOMEBODY IS TRYING.",x:-2,z:49.68,y:5.5,yaw:Math.PI,h:.42,color:"#fff7e8",glow:0},...marking.map(([text,x,row])=>({text,x:x-.34,y:.6+row*.7+1.3,z:51+row*1.5-.4,yaw:Math.PI,h:.5,color:"#24304a",glow:0}))],this.dress);
    }else if(kind!=="lift")paint([{text:kind==="school"?"SAFE ENOUGH":door.name.toUpperCase(),x:0,z:l.round?l.d/2-1.16:l.d-.14,y:b.y,yaw:Math.PI,h:b.h,color:bright(l.trim)?"#24304a":"#fff7e8",glow:.4,wide:b.wide,back:l.trim},...l.labels.map(o=>({...o,x:-o.x,yaw:0,glow:.3}))],this.group);
    return true;
  }
  // The city is put away while he is indoors, so it is brought out for the picture.
  // It stands still, so it shows what stands still: every palm and lamp round the door, and no shadow of a car that has long gone.
  roof(room:Room){
    const was=this.outside.map(o=>o.visible),{casting}=this.scenery.light,cars=casting.value.x;for(const o of this.outside)o.visible=true;
    wide.position.set(room.door.x,200,room.door.z);wide.updateMatrixWorld();this.scenery.sift(this.game!,wide,new Map(),false);casting.value.x=0;this.inner.take(this.renderer,this.scene,this.outside,room,World.of(room.plan),room.door.y);casting.value.x=cars;this.outside.forEach((o,i)=>{o.visible=was[i]});
  }
  // The lobby as it is seen from the lift.
  lobby(){const {group,inner}=this,r=group.rotation.y,p=offset(group.position,r,0,18.3);inner.shoot(this.renderer,this.scene,[group],p.x,up+1.6,p.z,r);inner.lobby=true;inner.paint.uniforms.stand.value=-.9;inner.paint.uniforms.seen.value.w=16.6}
  // While the doors are shut the picture behind them is changed for wherever it is going. Called while the light still belongs to the street.
  ride(l:Lift){
    this.cabin.update(l);const w=1.1*(1-l.shut);(this.inner.paint.uniforms.panes.value as T.Vector4[])[0].set(-w,w,0,3.2);if(l.time<2.5||this.cabin.seen===l||!this.room)return;this.cabin.seen=l;
    if(l.up){this.roof(this.room);return}
    const own=this.room,r=new Room(own.plan,own.door,"crown");this.roof(new Room(own.plan,l.town.doors.find(d=>d.kind==="crown")!));this.cabin.group.visible=false;this.inner.set(r,"CROWN TOWER");this.shine(r);this.lobby();this.inner.set(own,"CROWN TOWER");this.cabin.group.visible=true;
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
  // The plane that is in for a check is a real one, with its nose to the door. The clock it gets steps by whole turns of the propeller, which stands still that way.
  hangar(v:Vehicles,time:number){
    const r=this.room,t=r?.layout.things.find(t=>t.as==="craft");if(!r||!t)return;const p=r.at(t.x,t.z-.7);v.extra("bay","plane",stand.makeRotationY(r.yaw+Math.PI).setPosition(p.x,up+.39,p.z),"#9a6be0",Math.floor(time*20/Math.PI)*Math.PI/20,2);
  }
  // The same good light at any hour: a high warm lamp over his shoulder, and a room dark enough for the door to be the brightest thing in it.
  shine(room=this.room){
    const u=this.light;if(this.open||!room)return;const s=offset({x:0,z:0},room.yaw,.34,-.42);u.sunDir.value.set(s.x,.86,s.z).normalize();
    this.inner.hour();u.sun.value=.72;u.key.value.set(1.7,1.42,1.04);u.skyTop.value.set(.6,.57,.57);u.skyLow.value.set(.42,.35,.31);u.mist.value.setRGB(.5,.42,.36);u.zenith.value.setRGB(.34,.3,.32);u.glow.value.setRGB(0,0,0);u.lamp.value.set(0,0,0);u.exposure.value=.95;
  }
  wipe(){this.shell.geometry.dispose();this.stuff.geometry.dispose();this.yardage.geometry.dispose();for(const s of this.signs.splice(0))drop(s)}
  dispose(){this.wipe();this.cabin.dispose();this.glass.dispose();this.inner.dispose();this.shell.material.dispose();this.group.removeFromParent()}
}
