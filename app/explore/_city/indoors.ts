import * as T from "three";
import { Mesh,rgb,type RGB,type XYZ } from "../../../city/mesh";
import { lane,leaf,up,type Mood,type Room } from "../../../city/rooms";
import { mix,offset } from "../../../city/spatial";
import type { Caster } from "./daylight";
import { signage,wording } from "./lettering";
import { cityMaterial,type CityLight } from "./facade";
import { geometry } from "./rig";
import { common } from "./shading";

const cm=.01,bare=()=>{const k=new Mesh();k.box(0,0,0,.1,.1,.1,"#ffffff");return geometry(k.build())};
const bright=(hex:string)=>{const n=parseInt(hex.slice(1),16);return (n>>16)*.3+(n>>8&255)*.59+(n&255)*.11>150};
// The panel: what each of them gives, and where he sits.
const marking:[string,number,number][]=[["3",-9.6,1],["2",-6.6,0],["3",-3.8,1],["NO",-.6,0],["1",2.4,1],["3.5",5.6,0]];
// What the lamps do for each kind of record: the light from above, what comes back off the floor, and the lamps themselves.
const tones:Record<Mood["tone"],[top:number[],low:number[],lamp:number[]]>={
  house:[[.56,.49,.45],[.42,.34,.28],[1.9,1.36,.84]],slow:[[.25,.33,.62],[.21,.2,.4],[.95,1.05,1.9]],steady:[[.6,.45,.28],[.44,.31,.2],[2.3,1.5,.76]],loud:[[.55,.22,.4],[.35,.15,.28],[2.5,.9,1.4]],still:[[.4,.4,.45],[.33,.29,.28],[.62,.56,.5]]};
// Sun in the air: slices through whatever comes in at the door, stretched along the light, with the dust of nine years in it.
const rays=(light:CityLight,way:{value:T.Vector3},strong:{value:number})=>{
  const p:number[]=[],ix:number[]=[],slice=(c:number[][])=>{const i=p.length/3;for(const q of c)p.push(...q);ix.push(i,i+1,i+2,i,i+2,i+3)};
  for(let i=0;i<9;i++){const x=(i-4)/4.4;slice([[x,0,0],[x,1,0],[x,1,1],[x,0,1]])}for(let i=0;i<7;i++){const y=(i+.5)/7;slice([[-1,y,0],[1,y,0],[1,y,1],[-1,y,1]])}
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(p,3));g.setIndex(ix);
  const m=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{...light,way,strong},
    vertexShader:`uniform vec3 way;varying vec3 at;varying vec3 spot;varying float seen;void main(){at=position;vec3 to=mat3(modelMatrix)*way;seen=smoothstep(0.,2.5,dot(cameraPosition-modelMatrix[3].xyz,normalize(vec3(to.x,0.,to.z))));vec4 w=modelMatrix*vec4(vec3(position.x*1.08,position.y*${high.toFixed(1)},0.)+way*position.z,1.);spot=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`uniform float strong;varying vec3 at;varying vec3 spot;varying float seen;${common} void main(){
      float d=distance(spot,cameraPosition),side=(1.-smoothstep(.55,1.,abs(at.x)))*smoothstep(0.,.3,at.y)*(1.-smoothstep(.72,1.,at.y)),veil=.55+.9*texture2D(grain,spot.xy*.11+vec2(time*.006,spot.z*.09)).r;
      vec4 a=texture2D(grain,spot.zy*.9+vec2(spot.x,time*.011)),b=texture2D(grain,spot.xz*1.1+vec2(time*.008,spot.y));float mote=smoothstep(.86,.97,a.b*.5+b.a*.5)*(1.-smoothstep(3.,9.,d))*5.;
      gl_FragColor=emit(key*strong*seen*side*(veil+mote)*pow(max(0.,1.-at.z),1.2)*smoothstep(.25,1.6,d),1.);}`}));m.frustumCulled=false;m.renderOrder=3;return m;
};
// A record shop has a window over its door.
const high=3.5;
// Every other shop has the same hour of the afternoon at its door: which way the light falls, and how much of that it does before it meets the floor.
const sun=[.27,-.4,.87] as const,reach=2.5/.4;
// The room he is in, built when he walks in. Its walls only show from inside, so the camera may stand behind them.
export class Indoors {
  light:CityLight;room?:Room;group=new T.Group();shell:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;stuff:Caster;signs:ReturnType<typeof signage>[]=[];still:Caster[];
  // What stands round the cones on an ordinary day. A film crew brings its own street, so then it is gone.
  dress=new T.Group();yardage:Caster;
  // The wall with the door in it, for the sun only, and the light that gets through.
  front:Caster;way={value:new T.Vector3()};strong={value:0};rays:T.Mesh;now?:number[];cut=0;
  constructor(scene:T.Scene,light:CityLight,paint:T.Material,cast:T.Material,fine:boolean){
    this.light=light;this.shell=new T.Mesh(bare(),cityMaterial(light,{GLASS:1},fine));this.stuff=new T.Mesh(bare(),paint);this.yardage=new T.Mesh(bare(),paint);this.front=new T.Mesh(bare(),paint);this.still=[this.stuff,this.yardage,this.front];for(const o of this.still){o.shade=cast;o.layers.enable(1)}
    this.front.layers.set(1);for(const o of [this.shell,this.stuff,this.yardage,this.front]){o.scale.setScalar(cm);o.frustumCulled=false;(o===this.yardage?this.dress:this.group).add(o)}this.group.add(this.dress);this.group.visible=false;
    // It hangs on the walls, which are measured in centimetres, so that it is made ready together with them.
    this.rays=rays(light,this.way,this.strong);this.rays.scale.setScalar(1/cm);this.shell.add(this.rays);scene.add(this.group);
  }
  get open(){return this.room?.kind==="yard"}
  // True on the frame the room changes.
  set(room?:Room){
    if(room===this.room)return false;this.room=room;this.group.visible=!!room;this.wipe();this.now=undefined;if(!room)return true;
    // One sided from here on. Until now it matched the buildings, so both share a shader.
    this.shell.material.side=T.FrontSide;
    const {door,yaw,layout:l,kind}=room;this.group.position.set(door.x,up,door.z);this.group.rotation.y=yaw;this.shell.geometry=geometry(this.open?this.yard(l.w,l.d):this.walls(room));this.stuff.geometry=geometry(this.things(room));this.dress.visible=this.open;this.front.geometry=geometry(this.mask());
    const paint=(s:Parameters<typeof signage>[0],to:T.Group)=>{const m=signage(s,this.light,wording(s));this.signs.push(m);to.add(m)};
    if(this.open){
      const k=new Mesh();this.grounds(k);this.yardage.geometry=geometry(k.build());paint([{text:"SAFE ENOUGH",x:-6,z:-2.92,y:3.2,yaw:0,h:1.1,color:"#1f6f73",glow:0}],this.group);
      paint([{text:"SILENCE. SOMEBODY IS TRYING.",x:-2,z:49.68,y:5.5,yaw:Math.PI,h:.42,color:"#fff7e8",glow:0},...marking.map(([text,x,row])=>({text,x:x-.34,y:.6+row*.7+1.3,z:51+row*1.5-.4,yaw:Math.PI,h:.5,color:"#24304a",glow:0}))],this.dress);
    }else paint([{text:kind==="school"?"SAFE ENOUGH":door.name.toUpperCase(),x:0,z:l.d-.14,y:l.h-.62,yaw:Math.PI,h:.62,color:bright(l.trim)?"#24304a":"#fff7e8",glow:.4,wide:l.w*.62,back:l.trim},...l.labels.map(o=>({...o,x:-o.x,yaw:0,glow:.3}))],this.group);
    return true;
  }
  walls({layout:{w,d,h,floor,wall,trim,things},kind}:Room){
    const k=new Mesh(),x=w/2,n=Math.round(w/1.2),r=Math.round(d/1.2),mango=kind==="mango",top=mango?high:2.5;
    for(let i=0;i<n;i++)for(let j=0;j<r;j++){const a=-x+i*w/n,b=-x+(i+1)*w/n,p=j*d/r,q=(j+1)*d/r;k.quad([a,0,q],[b,0,q],[b,0,p],[a,0,p],floor,(i+j)%2?1:.94)}
    // An upright phone stands behind the shop, so the floor goes on for a bit.
    if(mango)k.quad([-x,0,d+9],[x,0,d+9],[x,0,d],[-x,0,d],floor,.8);
    // Four walls, each with a skirting board and a band of colour under the ceiling.
    // In the record shop they are brighter behind a lamp, darker in the corners and under the ceiling.
    const lit=(p:number,y:number,q:number)=>{if(!mango)return 1;let s=.5;for(const t of things)if(t.round&&t.glow>200&&t.y>2)s+=.62*Math.exp(-((p+t.x)**2+(q-t.z)**2)*.05-(y-t.y+.9)**2*.16);return Math.min(1.12,s)};
    const side=(a:XYZ,b:XYZ,light:number)=>{const m=mango?Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[2]-a[2])/.8)):1,at=(i:number,y:number):XYZ=>[mix(a[0],b[0],i/m),y,mix(a[2],b[2],i/m)];
      for(const [lo,hi,c,s] of [[0,.2,trim,.8],[.2,1.05,wall,.86],[1.05,1.13,trim,1],[1.13,h-.24,wall,1],[h-.24,h,trim,.94]] as const){const n=mango?Math.max(1,Math.round((hi-lo)/.6)):1;for(let i=0;i<m;i++)for(let j=0;j<n;j++){const y=mix(lo,hi,j/n),z=mix(lo,hi,(j+1)/n),p=at(i+.5,0);k.quad(at(i,y),at(i+1,y),at(i+1,z),at(i,z),c,light*s*lit(p[0],(y+z)/2,p[2]))}}};
    side([x,0,d],[-x,0,d],1);side([-x,0,d],[-x,0,0],.9);side([x,0,0],[x,0,d],.96);side([-x,0,0],[-1.1,0,0],.92);side([1.1,0,0],[x,0,0],.92);
    // The way out, and the street it leads to.
    k.quad([-1.1,top,0],[1.1,top,0],[1.1,h,0],[-1.1,h,0],wall,mango?.8:.92);this.street(k,mango?0:3.5);
    // Where the sun lands. In the record shop it is the real one, and moves.
    if(!mango)k.quad([sun[0]*reach-1,.006,sun[2]*reach],[1+sun[0]*reach,.006,sun[2]*reach],[1,.006,.06],[-1,.006,.06],rgb(floor).map((v,i)=>mix(v,[255,222,160][i],.45)) as RGB,1,26);
    for(const [a,b,lo,hi] of [[-1.26,-1.1,0,top+.16],[1.1,1.26,0,top+.16],[-1.1,1.1,2.5,2.66],...top>3?[[-1.1,1.1,top,top+.16],[-.4,-.34,2.66,top],[.34,.4,2.66,top]]:[]])k.quad([a,lo,.03],[b,lo,.03],[b,hi,.03],[a,hi,.03],trim);
    k.quad([-x,h,0],[x,h,0],[x,h,d],[-x,h,d],wall,.8);return k.build();
  }
  // The other side of the road, as far as anybody can see from the counter. It shines by itself, because the sun is on it all day.
  street(k:Mesh,along:number){
    k.quad([-60,-9,-50],[60,-9,-50],[60,9,-50],[-60,9,-50],"#f6e3c4",1,172);k.quad([-60,9,-50],[60,9,-50],[60,40,-50],[-60,40,-50],"#b9d3e6",1,172);
    for(const [a,b,c,g] of [[0,-2.8,"#cdbfa8",96],[-2.8,-9.6,"#6d6a72",70],[-9.6,-12.4,"#cdbfa8",96]] as const)k.quad([-40,-.08,a],[40,-.08,a],[40,-.08,b],[-40,-.08,b],c,1,g);
    k.quad([-40,-.07,-6.1],[40,-.07,-6.1],[40,-.07,-6.25],[-40,-.07,-6.25],"#f2c84b",1,110);
    ["#e6917c","#f0dcb4","#7fc0b8","#d98f9d","#f2b56a","#a9b7d8","#e6917c","#f0dcb4"].forEach((c,i)=>{const x=along-26+i*7.2,h=6+i*5%4*1.3;k.box(x,h/2,-14.6,7,h,4.4,c,0,118);k.box(x,h+.15,-14.5,7.3,.3,4.6,"#fff7e8",0,130);
      k.quad([x-2.9,.5,-12.36],[x+1,.5,-12.36],[x+1,2.5,-12.36],[x-2.9,2.5,-12.36],"#4d6a78",1,80);k.quad([x+1.6,0,-12.36],[x+2.7,0,-12.36],[x+2.7,2.4,-12.36],[x+1.6,2.4,-12.36],"#5b4038",1,70);
      k.quad([x-3.2,2.75,-11.3],[x+3.2,2.75,-11.3],[x+3.2,3.3,-12.36],[x-3.2,3.3,-12.36],["#d5443c","#2fa6a0","#5b2a86","#ffb52e"][i%4],1,120);for(let f=4.1;f<h-1;f+=1.9)for(const o of [-2.1,0,2.1])k.quad([x+o-.6,f,-12.36],[x+o+.6,f,-12.36],[x+o+.6,f+1.1,-12.36],[x+o-.6,f+1.1,-12.36],"#6f8b99",1,84)});
    for(const [x,z,h] of [[-7.4,-10.6,7.6],[3.4,-10.9,8.6],[13,-10.4,7],[-19,-10.7,8]].map(([x,z,h])=>[x+along*.6,z,h])){k.rod([x,-.1,z],[x+.5,h,z],.15,"#8f6f52",6);for(let i=0;i<9;i++){const a=i*.698+x,s=Math.sin(a),c=Math.cos(a);k.quad([x+.5,h,z],[x+.5+s*1.1+c*.2,h+.55,z+c*1.1],[x+.5+s*2.4,h-.35,z+c*2.4],[x+.5+s*1.1-c*.2,h+.45,z+c*1.1],i%2?leaf:"#3f7f58",1,90);k.quad([x+.5+s*1.1-c*.2,h+.45,z+c*1.1],[x+.5+s*2.4,h-.35,z+c*2.4],[x+.5+s*1.1+c*.2,h+.55,z+c*1.1],[x+.5,h,z],i%2?leaf:"#3f7f58",1,90)}}
  }
  // The front wall as the sun meets it: a door, and three panes over it.
  mask(){
    const k=new Mesh();for(const s of [-1,1])k.box(s*6.1,6,-.15,10,12,.2,"#ffffff");k.box(0,8+high/2,-.15,2.4,16-high,.2,"#ffffff");k.box(0,2.58,-.15,2.4,.16,.2,"#ffffff");for(const x of [-.37,.37])k.box(x,3,-.15,.07,1,.2,"#ffffff");return k.build();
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
  shine(calm=false){
    const u=this.light,{room}=this;this.front.visible=!!room?.mood;this.rays.visible=!!room&&!this.open;if(this.open||!room)return;this.rays.scale.y=(room.kind==="mango"?1:2.5/high)/cm;if(room.mood){this.play(room,room.mood,calm);return}const s=offset({x:0,z:0},room.yaw,.34,-.42);u.sunDir.value.set(s.x,.86,s.z).normalize();
    u.sun.value=.72;this.way.value.set(sun[0],sun[1]*high/2.5,sun[2]).multiplyScalar(9);this.strong.value=.04;u.key.value.set(1.7,1.42,1.04);u.skyTop.value.set(.6,.57,.57);u.skyLow.value.set(.42,.35,.31);u.mist.value.setRGB(.5,.42,.36);u.zenith.value.setRGB(.34,.3,.32);u.glow.value.setRGB(0,0,0);u.lamp.value.set(0,0,0);u.exposure.value=.95;
  }
  // A story in here is lit by the door and by the record. Whatever changes takes a moment, and time only for as long as he is not looking.
  play({yaw,layout,door}:Room,{day,tone,cut}:Mood,calm:boolean){
    const u=this.light,time=u.time.value,want=[day,...tones[tone].flat(),tone==="loud"?1:0],was=this.cut===cut?this.now:undefined,k=was?1-Math.exp(-Math.min(.1,time-was[11])*(tone==="still"?16:3.2)):1,now=this.now=want.map((v,i)=>was?mix(was[i],v,k):v);now[11]=time;this.cut=cut;
    const d=now[0],a=mix(-.42,.3,d),e=mix(.4,.13,d)+Math.sin(d*Math.PI)*.22,flat=Math.cos(e),s=offset({x:0,z:0},yaw,-Math.sin(a)*flat,-Math.cos(a)*flat);
    u.sunDir.value.set(s.x,Math.sin(e),s.z).normalize();this.way.value.set(Math.sin(a),-Math.tan(e),Math.cos(a)).multiplyScalar(13);this.strong.value=.011;
    u.sun.value=.72;u.key.value.set(mix(3.6,4.6,d),mix(3.2,2.7,d),mix(2.7,1.1,d));
    // On a loud one the lamps take turns, about once a second, between the red and the blue. Whoever asked for less motion gets both at once.
    const beat=now[10]*(calm?.5:.5+.5*Math.sin(time*7.2)),c=(i:number,to:number)=>mix(now[i],to,beat*.75);u.skyTop.value.set(c(1,.16),c(2,.16),c(3,.5));u.skyLow.value.set(c(4,.1),c(5,.08),c(6,.26));u.lamp.value.set(c(7,.4),c(8,.5),c(9,1.7));
    let n=0;for(const t of layout.things)if(t.round&&t.glow>200&&t.y>2){const p=offset(door,yaw,-t.x,t.z);u.lamps.value[n++].set(p.x,up+t.y,p.z,1)}if(u.lamps.value[n])u.lamps.value[n].w=0;
    u.mist.value.setRGB(now[4],now[5],now[6]);u.zenith.value.setRGB(now[1]*.6,now[2]*.6,now[3]*.6);u.glow.value.setRGB(0,0,0);u.exposure.value=1.05;
  }
  wipe(){this.shell.geometry.dispose();this.front.geometry.dispose();this.stuff.geometry.dispose();this.yardage.geometry.dispose();for(const s of this.signs.splice(0)){s.removeFromParent();s.geometry.dispose();(s.material.uniforms.map.value as T.Texture).dispose();s.material.dispose()}}
  dispose(){this.wipe();this.shell.material.dispose();this.rays.geometry.dispose();(this.rays.material as T.Material).dispose();this.group.removeFromParent()}
}
