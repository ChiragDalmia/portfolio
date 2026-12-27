import * as T from "./engine";
import type { Game } from "../../../city/game";
import { easternmost,north,southern,west } from "../../../city/land";
import type { Plan } from "../../../city/plan";
import { clamp,type Point } from "../../../city/spatial";
import { sheet } from "./lettering";
import type { Light } from "./rig";

export type Stamp="sound"|"music"|"captions"|"motion"|"graphics"|"text"|"look"|"invert"|"hand"|"exit";
export type Stamps=Record<Exclude<Stamp,"exit">,number>;
const order:Stamp[]=["sound","music","captions","motion","graphics","text","look","invert","hand","exit"];
export const edge=56,span={x:1188,z:1168};
export const k=Math.min(span.x/(easternmost-west),span.z/(southern-north)),left=edge+(span.x-(easternmost-west)*k)/2,top=edge+(span.z-(southern-north)*k)/2;
export const onto=(p:Point)=>[left+(p.x-west)*k,top+(p.z-north)*k] as const;
// Name, spot, and the side of its dot with room for the name. Games are drawn hollow. An upright phone leaves out the ones marked small.
type Named=[name:string,at:string|Point,side:"n"|"s"|"e"|"w",game?:boolean,small?:boolean];
export const places:Named[]=[["PELICAN PIER","wheel","e"],["SUGAR HILL","mansion","n"],["CROWN TOWER","tower","w"],["NANA BOLT","garage","n"],["MARINA","ferro","e"],["AIRFIELD","hangar","n"],["CONE COURSE","school","w",true],["FILM SET",{x:-128,z:337},"n"],["FREIGHT YARD",{x:-143,z:470},"w"],["DRIVE-IN",{x:-338,z:60},"n"],["MANGO RECORDS",{x:-106,z:-119},"e",false,true],["YACHT","yacht","n"],["BOWLING","bowling","e",true],["BOXING","ring","e",true],["LONG JUMP","jump","s",true],["FLAT OUT","flat","n",true],["BUOY RUN","buoys","e",true],["BEACH HUTS",{x:56,z:-394},"w"]];
export const spot=(plan:Plan,at:string|Point):Point|undefined=>typeof at==="string"?plan.spots[at]:at;
// Where each game you can hold a record in is played.
export const venues={bowl:"bowling",box:"ring",air:"jump",flat:"flat",buoy:"buoys",cones:"school"} as const;
// A pin, called after the place it is in, and a name as it was last put on the paper.
export type Pin=Point&{name:string;at?:boolean};
export type Name={text:string;x:number;y:number;w:number;h:number;px:number;at?:Point};
// The same map on three sheets: stamps down the side, under it on an upright phone, or in two columns on one held sideways.
export type Sheet={W:number;H:number;u:number;title?:[number,number];word:number;box:(i:number)=>{x:number;y:number;r:number}};
const sheets:Record<"desk"|"tall"|"wide",Sheet>={
  desk:{W:1536,H:1280,u:1,title:[1410,96],word:21,box:i=>({x:1410,y:184+i*112,r:40})},
  tall:{W:1300,H:1812,u:1.72,word:44,box:i=>({x:156+i%5*247,y:i<5?1346:1612,r:92})},
  wide:{W:1950,H:1280,u:1.8,title:[1596,52],word:50,box:i=>({x:i%2?1770:1422,y:180+Math.floor(i/2)*232,r:94})},
};
// A folded paper map, held up in both hands. Tap it and the pin goes in.
export class Chart {
  scene=new T.Scene();node=new T.Group();mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;base?:HTMLCanvasElement;c?:HTMLCanvasElement;t!:T.CanvasTexture;s:Sheet=sheets.desk;small:boolean;works:{title:string;x:number;z:number}[];best:Partial<Record<string,number>>={};printer?:typeof import("./survey");asked=false;up=0;open=false;led=false;away=false;zoom=1;shift={x:0,y:0};order=order;names:Name[]=[];laid="";pin?:Pin;cursor={x:645,y:640};drawn=-1;stamps:Stamps;box=new T.Vector4();over?:Stamp;plan:Plan;
  // What is printed on a key, by what it does.
  keys?:(name:string)=>string;pad?:()=>boolean;
  constructor(light:Light,plan:Plan,stamps:Stamps,works:{title:string;x:number;z:number}[],small:boolean){
    this.stamps=stamps;this.plan=plan;this.works=works;this.small=small;
    const g=new T.PlaneGeometry(1,1,24,16);
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthFunc:T.AlwaysDepth,side:T.DoubleSide,uniforms:{map:{value:null as T.Texture|null},fold:{value:1},time:light.time},
      vertexShader:`uniform float fold;uniform float time;varying vec2 uv0;varying float lit;
        float zig(float x){return abs(fract(x)-.5)*2.;}
        void main(){uv0=uv;vec3 p=position;float a=zig(uv.x*2.),b=zig(uv.y*1.5+.25);p.z+=(a-.5)*(.035+fold*.34)+(b-.5)*(.02+fold*.1);p.x*=1.-fold*.55;p.y*=1.-fold*.25;p.z+=sin(uv.x*5.+time*1.7)*.006;
        float sx=fract(uv.x*2.)<.5?-1.:1.,sy=fract(uv.y*1.5+.25)<.5?-1.:1.;lit=1.+sx*(.045+fold*.2)+sy*.028;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader:`uniform sampler2D map;varying vec2 uv0;varying float lit;void main(){vec4 t=texture2D(map,uv0);if(t.a<.5)discard;gl_FragColor=vec4(t.rgb*lit,1.);}`}));
    this.mesh.frustumCulled=false;this.node.add(this.mesh);this.node.visible=false;this.scene.add(this.node);
  }
  // The press that prints it comes once the city is open, and is asked again if the line dropped. Until then the sheet is blank, and already works.
  fit(aspect:number){
    const s=sheets[aspect<1?"tall":this.small?"wide":"desk"],m=this.printer;
    if(s!==this.s||!this.c){
      this.s=s;this.base=undefined;this.c=sheet(s.W,s.H,true);const g=this.c.getContext("2d")!;g.fillStyle="#efeae0";g.fillRect(0,0,s.W,s.H);
      this.t?.dispose();this.t=new T.CanvasTexture(this.c);this.t.colorSpace=T.NoColorSpace;this.t.anisotropy=4;this.mesh.material.uniforms.map.value=this.t;
    }
    if(m)this.base??=m.draw(s,this.plan);else if(!this.asked){this.asked=true;void import("./survey").then(m=>{this.printer=m;this.fit(aspect)}).catch(()=>{setTimeout(()=>{this.asked=false},2000)})}
  }
  // The place a press is on: the name itself, or the nearest dot. A finger is not as sharp as a needle.
  place(p:Point,x:number,y:number):Pin|undefined{
    const n=this.names.find(n=>n.at&&Math.abs(n.x-x)<n.w/2&&Math.abs(n.y-y)<n.h/2),far=(q:Point)=>Math.hypot(q.x-p.x,q.z-p.z),say=(s:string)=>s.toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase());
    const all=[...places.map(([name,at])=>({name:say(name),at:spot(this.plan,at)})),...this.works.map(w=>({name:w.title,at:w as Point}))].filter(o=>o.at),r=all.find(o=>o.at===n?.at)??all.sort((a,b)=>far(a.at!)-far(b.at!))[0];
    return r&&(r.at===n?.at||far(r.at!)<14*this.s.u)?{x:r.at!.x,z:r.at!.z,name:r.name,at:true}:undefined;
  }
  know(best:Partial<Record<string,number>>){this.best=best}
  // Which thumb walks is only a question on glass.
  show(glass:boolean){this.order=glass?order:order.filter(id=>id!=="hand")}
  // Screen position, both axes from -1 to 1, to a point on the sheet.
  aim(nx:number,ny:number){this.led=false;const b=this.box,x=(nx-b.x)/b.z,y=(b.y-ny)/b.w;this.away=Math.abs(x-.5)>.53||Math.abs(y-.5)>.53;this.cursor={x:clamp(x)*this.s.W,y:clamp(y)*this.s.H};this.feel()}
  // Two fingers spread the paper, and one then moves it about. The edges never come away from where they were.
  spread(dx:number,dy:number,by=1,nx=0,ny=0){
    const {shift:s,box:b,zoom}=this,z=this.zoom=clamp(zoom*by,1,3),k=z/zoom-1,cx=b.x+b.z/2,cy=b.y-b.w/2,far=1-1/z;s.x=clamp(s.x+dx+(cx-nx)*k,-b.z/zoom*z*far/2,b.z/zoom*z*far/2);s.y=clamp(s.y+dy+(cy-ny)*k,-b.w/zoom*z*far/2,b.w/zoom*z*far/2);this.over=undefined;
  }
  // Where the cursor is on the screen.
  get spot(){const {box:b,cursor:c,s}=this;return {x:b.x+c.x/s.W*b.z,y:b.y-c.y/s.H*b.w}}
  // The cursor stops at the last row of stamps, so running along the edge meets every one.
  nudge(x:number,y:number){this.led=true;const {W,H,box}=this.s,end=box(this.order.length-1);this.away=false;this.cursor.x=clamp(this.cursor.x+x,20,Math.min(W-20,end.x));this.cursor.y=clamp(this.cursor.y+y,20,Math.max(end.y,Math.min(H-20,1224)));if(this.zoom>1){const p=this.spot;this.spread(clamp(p.x,-.9,.9)-p.x,clamp(p.y,-.85,.85)-p.y)}this.feel()}
  turn(n:number){const {order}=this,at=this.over?order.indexOf(this.over)+n:n>0?0:-1,{x,y}=this.s.box((at+order.length)%order.length);this.away=false;this.cursor={x,y};this.feel()}
  feel(){
    let best=1.3;this.over=undefined;if(!this.away)this.order.forEach((id,i)=>{// The word under a stamp is as good as the stamp.
      const b=this.s.box(i),dy=this.cursor.y-b.y,d=Math.hypot(b.x-this.cursor.x,dy-clamp(dy,0,b.r*1.35))/b.r*(id==="exit"?1.3:1);if(d<best){best=d;this.over=id}});
  }
  // One press: a stamp turns, or the pin goes in.
  press():Stamp|"pin"|"lift"|"away"|undefined{
    if(this.away)return "away";if(this.over)return this.over;const {x,y}=this.cursor;if(x<edge||x>edge+span.x||y<edge||y>edge+span.z)return;
    const p={x:(x-left)/k+west,z:(y-top)/k+north};if(this.pin){const [a,b]=onto(this.pin);const {u}=this.s,near=this.small?70:26;if(Math.min(Math.hypot(a-x,b-y),Math.hypot(a+10*u-x,b-40*u-y))<near){this.pin=undefined;return "lift"}}
    this.pin=this.place(p,x,y)??{...p,name:"Your pin"};return "pin";
  }
  update(game:Game,goal:Point|undefined,eye:T.PerspectiveCamera,dt:number,time:number,calm:boolean){
    this.up=calm?+this.open:clamp(this.up+(this.open?dt*5.2:-dt*6.5));this.node.visible=this.up>.002;if(!this.node.visible){this.drawn=-1;this.zoom=1;this.shift.x=this.shift.y=0;return}
    this.fit(eye.aspect);const {W,H}=this.s,u=1-(1-this.up)**3,z=1.5,tall=Math.tan(eye.fov*Math.PI/360)*z*2,wide=tall*eye.aspect,size=Math.min(tall*.93,wide*.96*H/W);
    const Z=this.zoom,sy=size/tall*Z,sx=size*W/H/wide*Z,ox=this.shift.x-(this.s===sheets.wide?Math.max(0,1-sx/Z)*.55:0),oy=this.shift.y;v.set(ox*wide/2,oy*tall/2-(1-u)*tall*1.05,-z).applyMatrix4(eye.matrixWorld);this.node.position.copy(v);this.node.quaternion.copy(eye.quaternion).multiply(q.setFromAxisAngle(axis,-(1-u)*.9));this.node.scale.set(size*W/H*Z,size*Z,size*Z);
    this.mesh.material.uniforms.fold.value=1-u;this.box.set(ox-sx,oy+sy,sx*2,sy*2);
    if(time-this.drawn>.033||this.drawn<0){this.drawn=time;this.printer?.paint(this,game,goal,time)}
  }
  dispose(){this.mesh.geometry.dispose();this.mesh.material.dispose();this.t?.dispose()}
}
const v=new T.Vector3(),q=new T.Quaternion(),axis=new T.Vector3(1,0,0);
