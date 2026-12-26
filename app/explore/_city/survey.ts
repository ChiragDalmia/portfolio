import type { Game } from "../../../city/game";
import { coast,easternmost,north,shore,southern,west } from "../../../city/land";
import type { Plan } from "../../../city/plan";
import { clamp,type Point } from "../../../city/spatial";
import { edge,k,onto,order,places,span,spot,venues,type Chart,type Sheet,type Stamp } from "./chart";
import { font,sheet } from "./lettering";

// The unit's location map, on the same paper as the call sheet. It is only needed once somebody opens it.
const paper="#efeae0",ink="#191512",signal="#ffc51a",grey="#a49d92";
const names:Record<Stamp,string>={sound:"SOUND",music:"MUSIC",captions:"CAPTIONS",motion:"MOTION",graphics:"PICTURE",text:"TEXT SIZE",look:"LOOK SPEED",invert:"FLIP LOOK",exit:"LEAVE"};
const label=(g:CanvasRenderingContext2D,t:string,x:number,y:number,px:number,align:CanvasTextAlign="center",color=ink)=>{g.font=font(px);g.textAlign=align;g.textBaseline="middle";g.lineJoin="round";g.lineWidth=px*.3;g.strokeStyle=paper;g.strokeText(t,x,y);g.fillStyle=color;g.fillText(t,x,y)};
export function draw({W,H,u,title}:Sheet,plan:Plan,works:{title:string;x:number;z:number}[]){
  const c=sheet(W,H,true),g=c.getContext("2d")!;
  g.fillStyle=paper;g.fillRect(0,0,W,H);g.save();g.beginPath();g.rect(edge,edge,span.x,span.z);g.clip();g.fillStyle="#9fb4b6";g.fillRect(edge,edge,span.x,span.z);
  const cell=6;for(let z=north;z<southern;z+=cell)for(let x=west;x<easternmost;x+=cell){const d=shore(x+cell/2,z+cell/2);if(d<-26)continue;const [a,b]=onto({x,z});g.fillStyle=d<-9?"#adc0c0":d<0?"#c2cfcc":d<20&&x>0?"#eee0bd":Math.hypot(x+268,z+92)<120?"#c9cfb0":"#e0d9ca";g.fillRect(a,b,cell*k+1,cell*k+1)}
  g.strokeStyle="#84999c";g.lineWidth=2;for(let i=0;i<46;i++){const x=coast(-500+i*22)+50+(i*97)%420,z=-560+(i*173)%1120;if(shore(x,z)>-40)continue;const [a,b]=onto({x,z});g.beginPath();g.moveTo(a,b);g.quadraticCurveTo(a+6,b-7,a+12,b);g.quadraticCurveTo(a+18,b+7,a+24,b);g.stroke()}
  for(const pass of [0,1])for(const t of plan.tracks){g.beginPath();for(let i=0;i<t.n;i++){const [a,b]=onto({x:t.x[i],z:t.z[i]});if(i)g.lineTo(a,b);else g.moveTo(a,b)}g.lineCap=g.lineJoin="round";g.lineWidth=t.way.width*k+(pass?0:5);g.strokeStyle=pass?(t.way.id==="runway"?"#8f8a82":t.way.id==="pier"?"#b99a72":"#fdfbf6"):"#7a7268";g.stroke()}
  for(const s of plan.buildings){const [a,b]=onto(s);g.save();g.translate(a,b);g.rotate(-s.yaw);g.fillStyle=s.h>45?"#5e574f":"#bdb3a2";g.fillRect(-s.w*k/2,-s.d*k/2,s.w*k,s.d*k);g.restore()}
  for(const [text,at,side,game,small] of places){const s=spot(plan,at);if(!s||small&&u===1.72)continue;const [a,b]=onto(s),r=5+u*2,px=25*u;g.fillStyle=game?paper:ink;g.beginPath();g.arc(a,b,r,0,7);g.fill();g.strokeStyle=game?ink:paper;g.lineWidth=game?2.5*u:3;g.stroke();if(side==="e"||side==="w")label(g,text,a+(r+8*u)*(side==="e"?1:-1),b+2*u,px,side==="e"?"left":"right");else label(g,text,clamp(a,edge+90*u,edge+span.x-90*u),b+(side==="n"?-27:29)*u,px)}
  label(g,"SUNDIAL BEACH",...onto(u>1?{x:300,z:-534}:{x:262,z:-352}),34*u);
  if(works.length){const [a,b]=onto({x:works[0].x,z:-476});label(g,"BEACH HUTS",a+24*u,b,25*u,"left")}
  g.restore();g.strokeStyle=ink;g.lineWidth=6;g.strokeRect(edge,edge,span.x,span.z);
  label(g,"PORT 510",...title,56*(1+(u-1)*.75));return c;
}
function icon(g:CanvasRenderingContext2D,id:Stamp,x:number,y:number,r:number,on:number,hot:boolean){
  g.save();g.translate(x,y);g.scale(r/54,r/54);r=54;
  if(hot){g.fillStyle=ink;g.beginPath();g.roundRect(-r-8,-r-8,r*2+16,r*2+16,16);g.fill()}
  // What is on is yellow. What is off is only an outline.
  g.fillStyle=hot||on&&id!=="exit"?signal:id==="exit"?ink:paper;g.beginPath();g.roundRect(-r,-r,r*2,r*2,10);g.fill();if(!on){g.strokeStyle=grey;g.lineWidth=4;g.stroke()}
  g.strokeStyle=g.fillStyle=id==="exit"&&!hot?paper:on?ink:"#6d675f";g.lineWidth=6;g.lineCap=g.lineJoin="round";const p=(...a:number[])=>{g.beginPath();for(let i=0;i<a.length;i+=2)g.lineTo(a[i],a[i+1])};
  if(id==="sound"){p(-26,-9,-13,-9,2,-22,2,22,-13,9,-26,9);g.fill();if(on)for(let i=1;i<=on;i++){g.beginPath();g.arc(4,0,6+i*8,-.8,.8);g.stroke()}}
  else if(id==="music"){g.beginPath();g.arc(-12,16,8,0,7);g.arc(16,11,8,0,7);g.fill();p(-5,16,-5,-18,23,-23,23,11);g.stroke()}
  else if(id==="captions"){g.beginPath();g.roundRect(-28,-21,56,34,8);g.stroke();p(-10,14,-16,26,2,14);g.fill();p(-16,-8,16,-8);g.stroke();p(-16,3,6,3);g.stroke()}
  else if(id==="motion"){g.beginPath();g.arc(13,-20,7,0,7);g.fill();p(6,-9,-6,6,6,14,0,30);g.stroke();p(-6,6,-20,18);g.stroke();p(6,-9,20,0);g.stroke();if(on){p(-30,-12,-14,-12);g.stroke();p(-32,0,-20,0);g.stroke()}}
  else if(id==="graphics"){for(let i=0;i<4;i++){g.globalAlpha=on===0?.95:i<on?1:.3;g.fillRect(-26+i*14,16-i*11,10,10+i*11)}g.globalAlpha=1;if(on===0){g.font=font(24);g.textAlign="center";g.fillText("AUTO",0,-14)}}
  else if(id==="text"){g.textAlign="center";g.textBaseline="middle";g.font=font([30,40,52][on]??40);g.fillText("Aa",0,2)}
  else if(id==="look"){g.beginPath();g.ellipse(0,-9,27,15,0,0,7);g.stroke();g.beginPath();g.arc(0,-9,6,0,7);g.fill();for(let i=0;i<3;i++){g.globalAlpha=i<on?1:.35;p(-21+i*15,16,-13+i*15,23,-21+i*15,30);g.stroke()}g.globalAlpha=1}
  else if(id==="invert"){p(-13,24,-13,-22);g.stroke();p(-24,-10,-13,-22,-2,-10);g.stroke();p(13,-24,13,22);g.stroke();p(2,10,13,22,24,10);g.stroke()}
  else{p(-24,-26,8,-26,8,26,-24,26);g.closePath();g.stroke();p(-6,0,30,0);g.stroke();p(18,-12,30,0,18,12);g.stroke()}
  g.restore();
}
// Everything that moves is drawn over the printed sheet.
export function paint(m:Chart,game:Game,goal:Point|undefined,time:number){
  const g=m.c!.getContext("2d")!,{s,plan,over}=m,{u,title}=s;g.drawImage(m.base!,0,0);
  if(over){const px=34*u;g.fillStyle=paper;g.fillRect(title[0]-122*u*(u===1.72?.78:1),title[1]-px,244*u*(u===1.72?.78:1),px*2);label(g,m.again&&over==="exit"?"GARAGE":names[over],...title,u===1.72?46:40*u)}
  // While a scene is shot again, the way out goes back to the shop and says so: under the stamp, or beside it on a small sheet.
  if(m.again){const b=s.box(order.length-1),tall=u===1.72;if(u===1)label(g,"BACK TO GARAGE",b.x,b.y+b.r+18,26);else if(!tall||!over){if(tall){g.fillStyle=paper;g.fillRect(title[0]-164,title[1]-60,328,120)}["BACK TO","GARAGE"].forEach((t,i)=>label(g,t,b.x-b.r-26,b.y-27+i*54,52,"right"))}}
  order.forEach((id,i)=>{const b=s.box(i);icon(g,id,b.x,b.y,b.r*.86,id==="exit"?1:m.stamps[id],over===id)});
  // The shop is his once the story is over.
  if(game.won){const [a,b]=onto({x:-27,z:-466}),r=5+u*2;g.fillStyle=ink;g.beginPath();g.arc(a,b,r,0,7);g.fill();label(g,"YOUR GARAGE",a-r-8*u,b+2*u,25*u,"right")}
  plan.parcels.forEach((p,i)=>{if(!game.parcels.has(i))return;const [a,b]=onto(p);g.fillStyle="#5e574f";g.fillRect(a-5,b-5,10,10)});
  // A game you hold a record in turns gold.
  for(const [id,at] of Object.entries(venues))if(m.best[id]!==undefined){const [a,b]=onto(plan.spots[at]),r=8+u*3;g.fillStyle=signal;g.strokeStyle=ink;g.lineWidth=2.5*u;g.beginPath();for(let i=0;i<10;i++){const q=r*(i%2?.72:1.55),w=i*Math.PI/5;g.lineTo(a+Math.sin(w)*q,b-Math.cos(w)*q)}g.closePath();g.stroke();g.fill()}
  // The next scene.
  if(goal){const [a,b]=onto(goal),r=(19+Math.sin(time*5)*3)*u;for(const [w,c] of [[13,ink],[7,signal]] as const){g.strokeStyle=c;g.lineWidth=w*u;g.beginPath();g.arc(a,b,r,0,7);g.stroke()}g.fillStyle=ink;g.beginPath();g.arc(a,b,5*u,0,7);g.fill()}
  if(m.pin){const [a,b]=onto(m.pin);needle(g,u,a,b)}
  const h=game.hero,[a,b]=onto(h);g.save();g.translate(a,b);g.scale(u,u);g.rotate(Math.PI-h.yaw);g.fillStyle=ink;g.strokeStyle="#fff";g.lineWidth=5;g.beginPath();g.moveTo(0,-19);g.lineTo(13,14);g.lineTo(0,7);g.lineTo(-13,14);g.closePath();g.stroke();g.fill();g.restore();
  if(!over)needle(g,u,m.cursor.x,m.cursor.y,.62);
  m.t.needsUpdate=true;
}
function needle(g:CanvasRenderingContext2D,u:number,x:number,y:number,alpha=1){g.save();g.translate(x,y);g.scale(u,u);g.globalAlpha=alpha;g.strokeStyle=ink;g.lineWidth=5;g.beginPath();g.moveTo(0,0);g.lineTo(7,-28);g.stroke();g.fillStyle="#1fb6d8";g.strokeStyle="#fff";g.lineWidth=4;g.beginPath();g.arc(10,-40,14,0,7);g.fill();g.stroke();g.restore()}
