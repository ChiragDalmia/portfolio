import * as T from "three";
import type { Game } from "../../../city/game";
import { coast,easternmost,north,shore,southern,west } from "../../../city/land";
import type { Plan } from "../../../city/plan";
import { clamp,type Point } from "../../../city/spatial";
import { font,sheet } from "./lettering";
import type { Light } from "./rig";

export type Stamp="sound"|"music"|"captions"|"motion"|"graphics"|"text"|"look"|"invert"|"exit";
export type Stamps=Record<Exclude<Stamp,"exit">,number>;
const order:Stamp[]=["sound","music","captions","motion","graphics","text","look","invert","exit"],exit=order.length-1;
const edge=56,span={x:1188,z:1168},paper="#f6e7c4",ink="#24304a",sea="#7fcfd0";
const k=Math.min(span.x/(easternmost-west),span.z/(southern-north)),left=edge+(span.x-(easternmost-west)*k)/2,top=edge+(span.z-(southern-north)*k)/2;
export const onto=(p:Point)=>[left+(p.x-west)*k,top+(p.z-north)*k] as const;
// Name, spot, and the side of its dot with room for the name. Games have their own colour.
const places:[string,string,"n"|"s"|"e"|"w",boolean?][]=[["PELICAN PIER","wheel","e"],["SUGAR HILL","mansion","n"],["CROWN TOWER","tower","w"],["NANA'S","garage","s"],["MARINA","ferro","e"],["AIRSTRIP","hangar","n"],["WE KNOW TRAINING","school","w"],["THE BOSS","yacht","n"],["BOWLING","bowling","e",true],["PAD WORK","ring","e",true],["LONG JUMP","jump","s",true],["FLAT OUT","flat","n",true],["BUOY RUN","buoys","n",true]];
// Where each game you can hold a record in is played.
export const venues={bowl:"bowling",box:"ring",air:"jump",flat:"flat",buoy:"buoys"} as const;
// The same map on three sheets: stamps down the side, under it on an upright phone, or in two columns on one held sideways.
type Sheet={W:number;H:number;u:number;title:[number,number];box:(i:number)=>{x:number;y:number;r:number}};
const sheets:Record<"desk"|"tall"|"wide",Sheet>={
  desk:{W:1536,H:1280,u:1,title:[1410,104],box:i=>({x:1410,y:206+i*122,r:47})},
  tall:{W:1300,H:1812,u:1.72,title:[897,1658],box:i=>({x:156+(i<exit?i%5:4)*247,y:i<5?1364:1658,r:94})},
  wide:{W:1950,H:1280,u:1.8,title:[1596,112],box:i=>({x:i%2||i===exit?1770:1422,y:i<exit?250+Math.floor(i/2)*206:1150,r:92})},
};
// A folded paper map, held up in both hands. Tap it and the pin goes in.
export class Chart {
  node=new T.Group();mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>;base!:HTMLCanvasElement;c?:HTMLCanvasElement;t!:T.CanvasTexture;s:Sheet=sheets.desk;small:boolean;works:{title:string;x:number;z:number}[];best:Partial<Record<string,number>>={};won=false;up=0;open=false;away=false;pin?:Point;cursor={x:645,y:640};drawn=-1;stamps:Stamps;box=new T.Vector4();over?:Stamp;plan:Plan;
  constructor(scene:T.Scene,light:Light,plan:Plan,stamps:Stamps,works:{title:string;x:number;z:number}[],small:boolean){
    this.stamps=stamps;this.plan=plan;this.works=works;this.small=small;
    const g=new T.PlaneGeometry(1,1,24,16);
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthFunc:T.AlwaysDepth,side:T.DoubleSide,uniforms:{map:{value:null as T.Texture|null},direct:light.direct,exposure:light.exposure,fold:{value:1},time:light.time},
      vertexShader:`uniform float fold;uniform float time;varying vec2 uv0;varying float lit;
        float zig(float x){return abs(fract(x)-.5)*2.;}
        void main(){uv0=uv;vec3 p=position;float a=zig(uv.x*2.),b=zig(uv.y*1.5+.25);p.z+=(a-.5)*(.035+fold*.34)+(b-.5)*(.02+fold*.1);p.x*=1.-fold*.55;p.y*=1.-fold*.25;p.z+=sin(uv.x*5.+time*1.7)*.006;
        float sx=fract(uv.x*2.)<.5?-1.:1.,sy=fract(uv.y*1.5+.25)<.5?-1.:1.;lit=1.+sx*(.045+fold*.2)+sy*.028;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader:`uniform sampler2D map;uniform float direct;uniform float exposure;varying vec2 uv0;varying float lit;void main(){vec4 t=texture2D(map,uv0);if(t.a<.5)discard;vec3 c=t.rgb*lit;gl_FragColor=vec4(direct>.5?c:pow(c,vec3(2.2))*.8/exposure,1.);}`}));
    this.mesh.renderOrder=30;this.mesh.frustumCulled=false;this.node.add(this.mesh);this.node.visible=false;scene.add(this.node);
  }
  // Printed once the game is running, or when it is first opened.
  fit(aspect:number){
    const s=sheets[aspect<1?"tall":this.small?"wide":"desk"];if(s===this.s&&this.c)return false;this.s=s;this.c=sheet(s.W,s.H);this.base=this.draw(this.plan,this.works);
    this.t?.dispose();this.t=new T.CanvasTexture(this.c);this.t.colorSpace=T.NoColorSpace;this.t.anisotropy=4;this.mesh.material.uniforms.map.value=this.t;return true;
  }
  draw(plan:Plan,works:{title:string;x:number;z:number}[]){
    const {W,H,u,title}=this.s,c=sheet(W,H),g=c.getContext("2d")!,label=(t:string,x:number,y:number,px:number,color=ink,line=paper,align:CanvasTextAlign="center")=>{g.font=font(px);g.textAlign=align;g.textBaseline="middle";g.lineJoin="round";g.lineWidth=px*.28;g.strokeStyle=line;g.strokeText(t,x,y);g.fillStyle=color;g.fillText(t,x,y)};
    g.fillStyle=paper;g.fillRect(0,0,W,H);g.save();g.beginPath();g.rect(edge,edge,span.x,span.z);g.clip();g.fillStyle=sea;g.fillRect(edge,edge,span.x,span.z);
    const cell=6;for(let z=north;z<southern;z+=cell)for(let x=west;x<easternmost;x+=cell){const d=shore(x+cell/2,z+cell/2);if(d<-26)continue;const [a,b]=onto({x,z});g.fillStyle=d<-9?"#93dad6":d<0?"#b4e6dc":d<20&&x>0?"#fbe3a6":Math.hypot(x+268,z+92)<120?"#c9dc9a":"#f0dcae";g.fillRect(a,b,cell*k+1,cell*k+1)}
    g.strokeStyle="#5db6ba";g.lineWidth=2;for(let i=0;i<46;i++){const x=coast(-500+i*22)+50+(i*97)%420,z=-560+(i*173)%1120;if(shore(x,z)>-40)continue;const [a,b]=onto({x,z});g.beginPath();g.moveTo(a,b);g.quadraticCurveTo(a+6,b-7,a+12,b);g.quadraticCurveTo(a+18,b+7,a+24,b);g.stroke()}
    for(const pass of [0,1])for(const t of plan.tracks){g.beginPath();for(let i=0;i<t.n;i++){const [a,b]=onto({x:t.x[i],z:t.z[i]});if(i)g.lineTo(a,b);else g.moveTo(a,b)};g.lineCap=g.lineJoin="round";g.lineWidth=t.way.width*k+(pass?0:5);g.strokeStyle=pass?(t.way.id==="strip"?"#ffc05a":t.way.id==="runway"?"#c9c2b4":t.way.id==="pier"?"#d9a066":"#fffaf0"):"#8d7a5c";g.stroke()}
    for(const s of plan.buildings){const [a,b]=onto(s);g.save();g.translate(a,b);g.rotate(-s.yaw);g.fillStyle=s.h>45?"#d9674a":"#d8b98a";g.fillRect(-s.w*k/2,-s.d*k/2,s.w*k,s.d*k);g.restore()}
    for(const [text,id,side,game] of places){const s=plan.spots[id];if(!s||id==="yacht"&&this.won)continue;const [a,b]=onto(s);const r=5+u*2;g.fillStyle=game?"#12807c":"#f0483e";g.beginPath();g.arc(a,b,r,0,7);g.fill();g.strokeStyle="#fff";g.lineWidth=3;g.stroke();if(side==="e")label(text,a+r+8*u,b+2*u,25*u,ink,paper,"left");else if(side==="w")label(text,a-r-8*u,b+2*u,25*u,ink,paper,"right");else label(text,clamp(a,edge+90*u,edge+span.x-90*u),b+(side==="n"?-27:29)*u,25*u)}
    label("SUNDIAL BEACH",...onto(u>1?{x:300,z:-534}:{x:262,z:-352}),34*u,"#c23a2c");
    if(works.length){const [a,b]=onto({x:works[0].x,z:-476});label("BEACH HUTS",a+24*u,b,25*u,ink,paper,"left")}
    g.restore();g.strokeStyle=ink;g.lineWidth=5;g.strokeRect(edge,edge,span.x,span.z);
    label("PORT 510",...title,56*(1+(u-1)*.75),"#f0483e");return c;
  }
  icon(g:CanvasRenderingContext2D,id:Stamp,x:number,y:number,r:number,on:number){
    const hot=this.over===id;g.save();g.translate(x,y);g.rotate((order.indexOf(id)%2?1:-1)*.05);g.scale(r/54*(hot?1.14:1),r/54*(hot?1.14:1));r=54;
    if(hot){g.strokeStyle=ink;g.lineWidth=7;g.beginPath();g.arc(0,0,r+9,0,7);g.stroke()}
    g.fillStyle=id==="exit"?"#24304a":on?"#f0483e":"#b9ab8b";g.beginPath();for(let i=0;i<28;i++){const a=i/28*Math.PI*2,q=r*(i%2?1:.91);g.lineTo(Math.cos(a)*q,Math.sin(a)*q)}g.closePath();g.fill();
    g.strokeStyle=g.fillStyle="#fff7e8";g.lineWidth=6;g.lineCap=g.lineJoin="round";const p=(...a:number[])=>{g.beginPath();for(let i=0;i<a.length;i+=2)g.lineTo(a[i],a[i+1])};
    if(id==="sound"){p(-26,-9,-13,-9,2,-22,2,22,-13,9,-26,9);g.fill();if(on)for(let i=1;i<=on;i++){g.beginPath();g.arc(4,0,6+i*8,-.8,.8);g.stroke()}}
    else if(id==="music"){g.beginPath();g.arc(-12,16,8,0,7);g.arc(16,11,8,0,7);g.fill();p(-5,16,-5,-18,23,-23,23,11);g.stroke()}
    else if(id==="captions"){g.beginPath();g.roundRect(-28,-21,56,34,8);g.stroke();p(-10,14,-16,26,2,14);g.fill();p(-16,-8,16,-8);g.stroke();p(-16,3,6,3);g.stroke()}
    else if(id==="motion"){g.beginPath();g.arc(13,-20,7,0,7);g.fill();p(6,-9,-6,6,6,14,0,30);g.stroke();p(-6,6,-20,18);g.stroke();p(6,-9,20,0);g.stroke();if(on){p(-30,-12,-14,-12);g.stroke();p(-32,0,-20,0);g.stroke()}}
    else if(id==="graphics"){for(let i=0;i<4;i++){g.globalAlpha=on===0?.95:i<on?1:.35;g.fillRect(-26+i*14,16-i*11,10,10+i*11)}g.globalAlpha=1;if(on===0){g.font=font(24);g.textAlign="center";g.fillText("AUTO",0,-14)}}
    else if(id==="text"){g.textAlign="center";g.textBaseline="middle";g.font=font([30,40,52][on]??40);g.fillText("Aa",0,2)}
    else if(id==="look"){g.beginPath();g.ellipse(0,-9,27,15,0,0,7);g.stroke();g.beginPath();g.arc(0,-9,6,0,7);g.fill();for(let i=0;i<3;i++){g.globalAlpha=i<on?1:.35;p(-21+i*15,16,-13+i*15,23,-21+i*15,30);g.stroke()}g.globalAlpha=1}
    else if(id==="invert"){p(-13,24,-13,-22);g.stroke();p(-24,-10,-13,-22,-2,-10);g.stroke();p(13,-24,13,22);g.stroke();p(2,10,13,22,24,10);g.stroke()}
    else{p(-24,-26,8,-26,8,26,-24,26);g.closePath();g.stroke();p(-6,0,30,0);g.stroke();p(18,-12,30,0,18,12);g.stroke()}
    g.restore();
  }
  // The named place a pin all but touches.
  place(p:Point){return places.map(([,id])=>this.plan.spots[id]).find(s=>s&&Math.hypot(s.x-p.x,s.z-p.z)<14)}
  // The boss leaves the map with the city won.
  know(best:Partial<Record<string,number>>,won:boolean){this.best=best;if(won!==this.won){this.won=won;if(this.c)this.base=this.draw(this.plan,this.works)}}
  // Everything that moves is drawn over the printed sheet.
  paint(game:Game,goal:Point|undefined,time:number){
    const g=this.c!.getContext("2d")!,{u}=this.s;g.drawImage(this.base,0,0);
    order.forEach((id,i)=>{const b=this.s.box(i);this.icon(g,id,b.x,b.y,b.r,id==="exit"?1:this.stamps[id])});
    this.plan.parcels.forEach((p,i)=>{if(!game.parcels.has(i))return;const [a,b]=onto(p);g.fillStyle="#35a3c0";g.fillRect(a-5,b-5,10,10)});
    // A game you hold a record in turns gold.
    for(const [id,at] of Object.entries(venues))if(this.best[id]!==undefined){const [a,b]=onto(this.plan.spots[at]),r=8+u*3;g.fillStyle="#ffc21a";g.strokeStyle=ink;g.lineWidth=2.5*u;g.beginPath();for(let i=0;i<10;i++){const q=r*(i%2?.72:1.55),w=i*Math.PI/5;g.lineTo(a+Math.sin(w)*q,b-Math.cos(w)*q)}g.closePath();g.stroke();g.fill()}
    if(goal){const [a,b]=onto(goal),r=(20+Math.sin(time*5)*4)*u,q=9*u;g.strokeStyle="#ff2f63";g.lineWidth=7*u;g.beginPath();g.arc(a,b,r,0,7);g.stroke();g.beginPath();g.moveTo(a-q,b-q);g.lineTo(a+q,b+q);g.moveTo(a+q,b-q);g.lineTo(a-q,b+q);g.stroke()}
    if(this.pin){const [a,b]=onto(this.pin);this.needle(g,a,b,"#1fb6d8")}
    const h=game.hero,[a,b]=onto(h);g.save();g.translate(a,b);g.scale(u,u);g.rotate(Math.PI-h.yaw);g.fillStyle=ink;g.strokeStyle="#fff";g.lineWidth=5;g.beginPath();g.moveTo(0,-19);g.lineTo(13,14);g.lineTo(0,7);g.lineTo(-13,14);g.closePath();g.stroke();g.fill();g.restore();
    if(!this.over)this.needle(g,this.cursor.x,this.cursor.y,"#1fb6d8",.62);
    this.t.needsUpdate=true;
  }
  needle(g:CanvasRenderingContext2D,x:number,y:number,color:string,alpha=1){g.save();g.translate(x,y);g.scale(this.s.u,this.s.u);g.globalAlpha=alpha;g.strokeStyle=ink;g.lineWidth=5;g.beginPath();g.moveTo(0,0);g.lineTo(7,-28);g.stroke();g.fillStyle=color;g.strokeStyle="#fff";g.lineWidth=4;g.beginPath();g.arc(10,-40,14,0,7);g.fill();g.stroke();g.restore()}
  // Screen position, both axes from -1 to 1, to a point on the sheet.
  aim(nx:number,ny:number){const b=this.box,x=(nx-b.x)/b.z,y=(b.y-ny)/b.w;this.away=Math.abs(x-.5)>.53||Math.abs(y-.5)>.53;this.cursor={x:clamp(x)*this.s.W,y:clamp(y)*this.s.H};this.feel()}
  // The cursor stops at the last row of stamps, so running along the edge meets every one.
  nudge(x:number,y:number){const {W,H,box}=this.s,end=box(exit);this.away=false;this.cursor.x=clamp(this.cursor.x+x,20,Math.min(W-20,end.x));this.cursor.y=clamp(this.cursor.y+y,20,Math.max(end.y,Math.min(H-20,1224)));this.feel()}
  turn(n:number){const at=this.over?order.indexOf(this.over)+n:n>0?0:-1,{x,y}=this.s.box((at+order.length)%order.length);this.away=false;this.cursor={x,y};this.feel()}
  feel(){
    let best=1.3;this.over=undefined;if(!this.away)order.forEach((id,i)=>{const b=this.s.box(i),d=Math.hypot(b.x-this.cursor.x,b.y-this.cursor.y)/b.r*(i<exit?1:1.3);if(d<best){best=d;this.over=id}});
  }
  // One press: a stamp turns, or the pin goes in.
  press():Stamp|"pin"|"lift"|"away"|undefined{
    if(this.away)return "away";if(this.over)return this.over;const {x,y}=this.cursor;if(x<edge||x>edge+span.x||y<edge||y>edge+span.z)return;
    const p={x:(x-left)/k+west,z:(y-top)/k+north};if(this.pin){const [a,b]=onto(this.pin);const {u}=this.s,near=this.small?70:26;if(Math.min(Math.hypot(a-x,b-y),Math.hypot(a+10*u-x,b-40*u-y))<near){this.pin=undefined;return "lift"}}
    this.pin=p;return "pin";
  }
  update(game:Game,goal:Point|undefined,eye:T.PerspectiveCamera,dt:number,time:number,calm:boolean){
    this.up=calm?+this.open:clamp(this.up+(this.open?dt*5.2:-dt*6.5));this.node.visible=this.up>.002;if(!this.node.visible){this.drawn=-1;return}
    this.fit(eye.aspect);const {W,H}=this.s,u=1-(1-this.up)**3,z=1.5,tall=Math.tan(eye.fov*Math.PI/360)*z*2,wide=tall*eye.aspect,size=Math.min(tall*.93,wide*.96*H/W);
    v.set(0,-(1-u)*tall*1.05,-z).applyMatrix4(eye.matrixWorld);this.node.position.copy(v);this.node.quaternion.copy(eye.quaternion).multiply(q.setFromAxisAngle(axis,-(1-u)*.9));this.node.scale.set(size*W/H,size,size);
    this.mesh.material.uniforms.fold.value=1-u;const sy=size/tall,sx=size*W/H/wide;this.box.set(-sx,sy,sx*2,sy*2);
    if(time-this.drawn>.033||this.drawn<0){this.drawn=time;this.paint(game,goal,time)}
  }
  dispose(){this.node.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();this.t?.dispose()}
}
const v=new T.Vector3(),q=new T.Quaternion(),axis=new T.Vector3(1,0,0);
