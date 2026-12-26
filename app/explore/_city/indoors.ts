import * as T from "three";
import { four,Mesh,rgb,stuff,type XYZ } from "../../../city/mesh";
import { lane,leaf,up,type Room } from "../../../city/rooms";
import { clamp,mix,offset,smooth } from "../../../city/spatial";
import type { Caster } from "./daylight";
import { inked,picture,sheet,signage,wording } from "./lettering";
import { cityMaterial,type CityLight } from "./facade";
import { geometry } from "./rig";

const cm=.01,bare=()=>{const k=new Mesh();k.box(0,0,0,.1,.1,.1,"#ffffff");return geometry(k.build())};
const bright=(hex:string)=>{const n=parseInt(hex.slice(1),16);return (n>>16)*.3+(n>>8&255)*.59+(n&255)*.11>150};
// A street seen out of a shop at noon, out of focus: every corner of a coarse sheet has its own colour, and they run into each other.
const front=["#e8907c","#f3dcb4","#7fc3bd","#dd8f9f","#c9b6d9"];
function street(x:number,y:number){
  const near=(at:number,half:number,v=x)=>smooth((half-Math.abs(v-at))/.12),lay=(c:number[],to:string,k:number)=>c.map((v,i)=>mix(v,rgb(to)[i],clamp(k,0,1))),b=Math.floor((x+3.6)/1.25),in1=((x+3.6)/1.25-b-.5)*1.25,roof=2.05+[.25,0,.4,.1,.3,.15][b];
  let c=lay([...rgb("#fff3d8")],"#9fd2ea",smooth((y-1.9)/1));
  c=lay(c,front[b%5],smooth((roof-y)/.12));for(const s of [-1,1])c=lay(c,"#6d7f96",near(s*.3,.13,in1)*near(1.78,.13,y)*.8);
  c=lay(c,b%2?"#e8584a":"#2fa6a0",near(0,.5,in1)*near(1.42,.09,y));c=lay(c,"#4a5468",near(0,.46,in1)*near(1.1,.2,y)*.85);
  c=lay(c,"#fff2d6",smooth((.86-y)/.08));c=lay(c,"#8d8f9c",smooth((.74-y)/.1));c=lay(c,"#fff0cf",smooth((.3-y)/.12));
  c=lay(c,"#ffc02e",near(-.95,.72)*near(.72,.17,y));c=lay(c,"#ffc02e",near(-.95,.4)*near(.98,.13,y));c=lay(c,"#33415c",near(-.95,.3)*near(.99,.07,y));for(const s of [-1.45,-.45])c=lay(c,"#24262c",near(s,.14)*near(.55,.1,y));
  c=lay(c,"#7a5638",near(1.15+(y-1)*.12,.05)*near(1.4,.9,y));for(let i=0;i<5;i++)c=lay(c,"#4f9a5c",near(1.3+(i-2)*.24,.16)*near(2.42-(i-2)**2*.07,.13,y));
  return c;
}
// The panel: what each of them gives, and where he sits.
const marking:[string,number,number][]=[["3",-9.6,1],["2",-6.6,0],["3",-3.8,1],["NO",-.6,0],["1",2.4,1],["3.5",5.6,0]];
// The room he is in, built when he walks in. Its walls only show from inside, so the camera may stand behind them.
export class Indoors {
  light:CityLight;room?:Room;group=new T.Group();shell:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;stuff:Caster;signs:ReturnType<typeof signage>[]=[];still:Caster[];
  // What stands round the cones on an ordinary day. A film crew brings its own street, so then it is gone.
  dress=new T.Group();yardage:Caster;
  constructor(scene:T.Scene,light:CityLight,paint:T.Material,cast:T.Material,fine:boolean){
    this.light=light;this.shell=new T.Mesh(bare(),cityMaterial(light,{GLASS:1},fine));this.stuff=new T.Mesh(bare(),paint);this.yardage=new T.Mesh(bare(),paint);this.still=[this.stuff,this.yardage];for(const o of this.still){o.shade=cast;o.layers.enable(1)}
    for(const o of [this.shell,this.stuff,this.yardage]){o.scale.setScalar(cm);o.frustumCulled=false;(o===this.yardage?this.dress:this.group).add(o)}this.group.add(this.dress);this.group.visible=false;scene.add(this.group);
  }
  get open(){return this.room?.kind==="yard"}
  // True on the frame the room changes.
  set(room?:Room){
    if(room===this.room)return false;this.room=room;this.group.visible=!!room;this.wipe();if(!room)return true;
    // One sided from here on. Until now it matched the buildings, so both share a shader.
    this.shell.material.side=T.FrontSide;
    const {door,yaw,layout:l,kind}=room;this.group.position.set(door.x,up,door.z);this.group.rotation.y=yaw;this.shell.geometry=geometry(this.open?this.yard(l.w,l.d):this.walls(room));this.stuff.geometry=geometry(this.things(room));this.dress.visible=this.open;
    const paint=(s:Parameters<typeof signage>[0],to:T.Group)=>{const m=signage(s,this.light,wording(s));this.signs.push(m);to.add(m)};
    if(this.open){
      const k=new Mesh();this.grounds(k);this.yardage.geometry=geometry(k.build());paint([{text:"SAFE ENOUGH",x:-6,z:-2.92,y:3.2,yaw:0,h:1.1,color:"#1f6f73",glow:0}],this.group);
      paint([{text:"SILENCE. SOMEBODY IS TRYING.",x:-2,z:49.68,y:5.5,yaw:Math.PI,h:.42,color:"#fff7e8",glow:0},...marking.map(([text,x,row])=>({text,x:x-.34,y:.6+row*.7+1.3,z:51+row*1.5-.4,yaw:Math.PI,h:.5,color:"#24304a",glow:0}))],this.dress);
    }else paint([{text:kind==="school"?"SAFE ENOUGH":door.name.toUpperCase(),x:0,z:l.d-.14,y:l.h-.62,yaw:Math.PI,h:.62,color:bright(l.trim)?"#24304a":"#fff7e8",glow:.4,wide:l.w*.62,back:l.trim},...l.labels.map(o=>({...o,x:-o.x,yaw:0,glow:.3}))],this.group);
    if(!this.open)this.shafts();
    return true;
  }
  walls({layout:{w,d,h,floor,wall,trim}}:Room){
    const k=new Mesh(),x=w/2,n=Math.round(w/1.2),r=Math.round(d/1.2);
    for(let i=0;i<n;i++)for(let j=0;j<r;j++){const a=-x+i*w/n,b=-x+(i+1)*w/n,p=j*d/r,q=(j+1)*d/r;k.quad([a,0,q],[b,0,q],[b,0,p],[a,0,p],floor,(i+j)%2?1:.94)}
    // Four walls, each with a skirting board and a band of colour under the ceiling.
    const side=(a:XYZ,b:XYZ,light:number)=>{for(const [lo,hi,c,s] of [[0,.2,trim,.8],[.2,1.05,wall,.86],[1.05,1.13,trim,1],[1.13,h-.24,wall,1],[h-.24,h,trim,.94]] as const)k.quad([a[0],lo,a[2]],[b[0],lo,b[2]],[b[0],hi,b[2]],[a[0],hi,a[2]],c,light*s)};
    side([x,0,d],[-x,0,d],1);side([-x,0,d],[-x,0,0],.9);side([x,0,0],[x,0,d],.96);side([-x,0,0],[-1.1,0,0],.92);side([1.1,0,0],[x,0,0],.92);
    // The way out is a doorway with the street in it.
    k.quad([-1.1,2.5,0],[1.1,2.5,0],[1.1,h,0],[-1.1,h,0],wall,.92);k.quad([-1.1,0,0],[1.1,0,0],[3.4,0,-2],[-3.4,0,-2],"#fff0cf",1,150);k.of=stuff.paint;
    for(let i=0;i<48;i++)for(let j=0;j<22;j++)for(const three of [[[0,0],[1,0],[1,1]],[[0,0],[1,1],[0,1]]]){
      const p=three.map(([a,b]):XYZ=>[(i+a)/48*6.8-3.4,(j+b)/22*3.1,-2]),at=k.colors.length;k.face(p,"#ffffff");p.forEach(([x,y],n)=>{const [r,g,b]=street(x,y);k.colors[at+n]=four(r,g,b,170)});
    }
    k.of=-1;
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
  // The sun comes in with whoever opens the door: leaning sheets of lit dust across the opening, and the patch they end in.
  shafts(){
    const c=sheet(128,256),g=c.getContext("2d")!,pos:number[]=[],uv:number[]=[],ink:number[]=[],index:number[]=[];
    for(let i=0;i<9;i++){const x=12+i*13,s=g.createLinearGradient(x-10,0,x+10,0);s.addColorStop(0,"rgba(255,255,255,0)");s.addColorStop(.5,`rgba(255,255,255,${.05+i*5%4*.045})`);s.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=s;g.fillRect(x-10,0,20,256)}
    g.fillStyle="#fff";for(let i=0;i<90;i++){g.globalAlpha=.12+i%3*.1;g.beginPath();g.arc(8+i*47%112,i*83%256,.5+i%4*.22,0,7);g.fill()}g.globalAlpha=1;
    g.globalCompositeOperation="destination-in";const fade=g.createLinearGradient(0,0,0,256);fade.addColorStop(0,"rgba(0,0,0,0)");fade.addColorStop(.4,"#fff");fade.addColorStop(.6,"rgba(0,0,0,.7)");fade.addColorStop(1,"rgba(0,0,0,0)");g.fillStyle=fade;g.fillRect(0,0,128,256);
    const lay=(a:XYZ,b:XYZ,p:XYZ,q:XYZ,k:number)=>{const i=pos.length/3;pos.push(...a,...b,...p,...q);uv.push(0,1,1,1,1,0,0,0);for(let n=0;n<4;n++)ink.push(1,.86,.6,k);index.push(i,i+2,i+1,i,i+3,i+2)};
    for(const y of [1.9,2.45])lay([-1.05,y,.06],[1.05,y,.06],[1.05+y*.5,.03,.06+y*1.9],[-1.05+y*.5,.03,.06+y*1.9],.5);for(let i=0;i<3;i++)lay([-1.05,.03+i*.004,.1],[1.05,.03+i*.004,.1],[2.4,.03+i*.004,5.6],[.1,.03+i*.004,5.6],1.2);
    // Dust is not a thing: whatever stands in it, and the focus of the lens, looks straight through.
    const m=inked(pos,uv,ink,index,picture(c),this.light);m.material.depthWrite=false;this.signs.push(m);this.group.add(m);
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
    for(let n=0;n<11;n++){
      const t=.7+n*.93,wide=(n*7%5-2)*.22,run=1.1+n*3%4*.35;for(const s of [-.72,.72])for(let i=0;i<8;i++){const at=(u:number)=>{const [x,z]=lane(t+u*.28*run),[p,q]=lane(t+u*.28*run+.01),l=Math.hypot(p-x,q-z)||1,o=s+wide+Math.sin(u*2.4)*u*(n%2?1.5:-1.4);return {x:-(x-(q-z)/l*o),z:z+(p-x)/l*o,a:-(q-z)/l,b:-(p-x)/l}},p=at(i/8),q=at((i+1)/8),w=.1;
        k.quad([p.x+p.a*w,.012,p.z+p.b*w],[p.x-p.a*w,.012,p.z-p.b*w],[q.x-q.a*w,.012,q.z-q.b*w],[q.x+q.a*w,.012,q.z+q.b*w],"#3b3f50");k.quad([q.x+q.a*w,.012,q.z+q.b*w],[q.x-q.a*w,.012,q.z-q.b*w],[p.x-p.a*w,.012,p.z-p.b*w],[p.x+p.a*w,.012,p.z+p.b*w],"#3b3f50")}
    }
    // More tires, wherever the last lot worked.
    for(const [x,z,n] of [[29.9,16.5,4],[29.9,17.7,3],[29.9,18.9,4],[-29.9,14,3],[-29.9,15.2,4],[-29.9,22,2],[12,44.7,3],[13.2,44.7,2],[-20,44.7,4],[-21.2,44.7,3],[9,1.3,3],[10.2,1.3,2]])for(let i=0;i<n;i++){k.cylinder(x,i*.27+.13,z,.5,.26,i===n-1?"#fff7e8":"#24262c",14);k.disc(x,i*.27+.265,z,.5,.5,"#15161a",10)}
    // The town they are not allowed out into yet: palms, then roofs, then towers.
    for(let i=0;i<26;i++){const a=(i+.5)/26*Math.PI*2,r=52+i*37%23,x=Math.sin(a)*r*1.15,z=25+Math.cos(a)*r;if(Math.abs(x)<44&&z>-14&&z<62)continue;const h=6+i*5%4,bend=(i%3-1)*.7;k.rod([x,-.1,z],[x+bend,h*.6,z],.2,"#8a6340",6);k.rod([x+bend,h*.6,z],[x+bend*1.6,h,z],.16,"#8a6340",6);for(let j=0;j<8;j++){const b=j*.785+i,s=Math.sin(b),c=Math.cos(b),o=(d:number,y:number,w=0):XYZ=>[x+bend*1.6+s*d+c*w,h+y,z+c*d-s*w];for(const e of [1,-1])k.face(e>0?[o(0,0),o(1.3,.5,.34),o(2.9,-.7),o(1.3,.5,-.34)]:[o(1.3,.5,-.34),o(2.9,-.7),o(1.3,.5,.34),o(0,0)],j%2?leaf:"#3f7f58")}}
    for(let i=0;i<64;i++){const a=i/64*Math.PI*2,far=i%2,r=far?205:138+i*31%26,h=far?22+i*47%46:8+i*29%17,w=9+i*13%9,x=Math.sin(a)*r,z=23+Math.cos(a)*r,c=far?["#8f9fc0","#a08fb5","#8fb0bd"][i%3]:["#e6a48c","#f3d9b0","#8fc4bd","#d98f9d","#c9b6d9"][i%5];k.box(x,h/2-.1,z,w,h,w*.8,c,-a);if(!far){k.box(x,h+.3,z,w+.8,.7,w*.8+.8,"#fff7e8",-a);const s=Math.sin(a),q=Math.cos(a);for(let f=2.4;f<h-1.5;f+=3)k.box(x-s*w*.41,f,z-q*w*.41,w*.8,1.1,.3,"#5f7f95",-a)}}
  }
  // The same good light at any hour: a high warm lamp over his shoulder, and a room dark enough for the door to be the brightest thing in it.
  shine(){
    const u=this.light;if(this.open||!this.room)return;const s=offset({x:0,z:0},this.room.yaw,.34,-.42);u.sunDir.value.set(s.x,.86,s.z).normalize();
    u.sun.value=.72;u.key.value.set(1.7,1.42,1.04);u.skyTop.value.set(.6,.57,.57);u.skyLow.value.set(.42,.35,.31);u.mist.value.setRGB(.5,.42,.36);u.zenith.value.setRGB(.34,.3,.32);u.glow.value.setRGB(0,0,0);u.lamp.value.set(0,0,0);u.exposure.value=.95;
  }
  wipe(){this.shell.geometry.dispose();this.stuff.geometry.dispose();this.yardage.geometry.dispose();for(const s of this.signs.splice(0)){s.removeFromParent();s.geometry.dispose();(s.material.uniforms.map.value as T.Texture).dispose();s.material.dispose()}}
  dispose(){this.wipe();this.shell.material.dispose();this.group.removeFromParent()}
}
