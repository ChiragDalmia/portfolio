import type { Game } from "../../../city/game";
import { along,coast,easternmost,north,shore,southern,west } from "../../../city/land";
import type { Plan } from "../../../city/plan";
import { clamp,type Point } from "../../../city/spatial";
import { edge,k,onto,places,span,spot,venues,type Chart,type Name,type Sheet,type Stamp } from "./chart";
import { font,sheet } from "./lettering";

// The map of the town, drawn on paper. It is only needed once somebody opens it.
const paper="#efeae0",ink="#191512",signal="#ffc51a",grey="#a49d92";
// Under each button stands what it is set to now.
const names:Record<Stamp,string[]>={sound:["SOUND OFF","SOUND LOW","SOUND MID","SOUND HIGH"],music:["MUSIC OFF","MUSIC LOW","MUSIC MID","MUSIC HIGH"],captions:["CAPTIONS OFF","CAPTIONS ON"],motion:["MOTION LOW","MOTION FULL"],graphics:["PICTURE AUTO","PICTURE LOW","PICTURE MID","PICTURE HIGH"],text:["TEXT SMALL","TEXT MID","TEXT LARGE"],look:["LOOK SLOW","LOOK SLOW","LOOK MID","LOOK FAST"],invert:["INVERT OFF","INVERT ON"],hand:["SWAP THUMBS"],exit:["PROJECT LIST"]};
const typed=[["mouse","Look around"],["up left down right","Walk, drive"],["run","Run, full speed"],["hop","Jump, handbrake"],["act","Get in, open, talk"],["click","Hit"],["job","Start or drop a job"],["reset","Unstick the car"],["tune","Car radio"],["veer act","Turn a plane"],["run slow","Its throttle"]];
const padded=[["R STICK","Look around"],["L STICK","Walk, steer"],["RB","Run, turn a plane"],["RT","Drive or fly faster"],["LT","Brake, fly slower"],["A","Jump, handbrake"],["X","Get in, open, talk"],["B","Hit"],["LB","Start or drop a job"],["D-PAD RIGHT","Car radio"],["VIEW","Unstick the car"]];
const label=(g:CanvasRenderingContext2D,t:string,x:number,y:number,px:number,align:CanvasTextAlign="center",color=ink,most?:number)=>{g.font=font(px);g.textAlign=align;g.textBaseline="middle";g.lineJoin="round";g.lineWidth=px*.3;g.strokeStyle=paper;g.strokeText(t,x,y,most);g.fillStyle=color;g.fillText(t,x,y,most)};
// Everything of a kind that is higher out of the sea than this, as one shape with the bends of the real waterline. Whole squares go in as one strip a row: a shape of ten thousand pieces holds the graphics card, and the game with it, for seconds.
export const above=(g:CanvasRenderingContext2D,ground:number[][],level:number,color:string,sand=false)=>{
  g.fillStyle=color;g.beginPath();
  ground.forEach((row,j)=>{const next=ground[j+1];let from=-1;if(next)row.forEach((_,i)=>{
    const last=i+1===row.length,c=[row[i],row[i+1],next[i+1],next[i]],full=!last&&!(sand&&west+i*cell<0)&&c.every(d=>d>=level);
    if(full){if(from<0)from=i;return}if(from>=0){const [a,b]=onto({x:west+from*cell,z:north+j*cell}),[x,y]=onto({x:west+i*cell,z:north+(j+1)*cell});g.rect(a,b,x-a,y-b);from=-1}
    if(last||sand&&west+i*cell<0||c.every(d=>d<level))return;let first=true;
    c.forEach((d,n)=>{const e=c[(n+1)%4],[x,z]=corners[n],[u,v]=corners[(n+1)%4],go=(f:number)=>{const [a,b]=onto({x:west+(i+x+(u-x)*f)*cell,z:north+(j+z+(v-z)*f)*cell});if(first)g.moveTo(a,b);else g.lineTo(a,b);first=false};if(d>=level)go(0);if(d>=level!==e>=level)go((level-d)/(e-d))});g.closePath();
  })});g.fill();
};
const cell=6,corners=[[0,0],[1,0],[1,1],[0,1]];
export function draw({W,H,u,title}:Sheet,plan:Plan){
  const c=sheet(W,H,true),g=c.getContext("2d")!;
  g.fillStyle=paper;g.fillRect(0,0,W,H);g.save();g.beginPath();g.rect(edge,edge,span.x,span.z);g.clip();g.fillStyle="#9fb4b6";g.fillRect(edge,edge,span.x,span.z);
  const ground=Array.from({length:Math.ceil((southern-north)/cell)+1},(_,j)=>Array.from({length:Math.ceil((easternmost-west)/cell)+1},(_,i)=>shore(west+i*cell,north+j*cell)));
  above(g,ground,-26,"#adc0c0");above(g,ground,-9,"#c2cfcc");above(g,ground,0,"#e0d9ca");above(g,ground,0,"#eee0bd",true);above(g,ground,20,"#e0d9ca");
  const [hx,hz]=onto({x:-268,z:-92});g.fillStyle="#c9cfb0";g.beginPath();g.arc(hx,hz,120*k,0,7);g.fill();
  g.strokeStyle="#84999c";g.lineWidth=2;for(let i=0;i<46;i++){const x=coast(-500+i*22)+50+(i*97)%420,z=-560+(i*173)%1120;if(shore(x,z)>-40)continue;const [a,b]=onto({x,z});g.beginPath();g.moveTo(a,b);g.quadraticCurveTo(a+6,b-7,a+12,b);g.quadraticCurveTo(a+18,b+7,a+24,b);g.stroke()}
  for(const pass of [0,1])for(const t of plan.tracks){g.beginPath();for(let i=0;i<t.n;i++){const [a,b]=onto({x:t.x[i],z:t.z[i]});if(i)g.lineTo(a,b);else g.moveTo(a,b)}g.lineCap=g.lineJoin="round";g.lineWidth=t.way.width*k+(pass?0:5);g.strokeStyle=pass?(t.way.id==="runway"?"#8f8a82":t.way.id==="pier"?"#b99a72":"#fdfbf6"):"#7a7268";g.stroke()}
  for(const s of plan.buildings){const [a,b]=onto(s);g.save();g.translate(a,b);g.rotate(-s.yaw);g.fillStyle=s.h>45?"#5e574f":"#bdb3a2";g.fillRect(-s.w*k/2,-s.d*k/2,s.w*k,s.d*k);g.restore()}
  for(const [,at,,game,small] of places){const s=spot(plan,at);if(!s||small&&u===1.72)continue;const [a,b]=onto(s);g.fillStyle=game?paper:ink;g.beginPath();g.arc(a,b,5+u*2,0,7);g.fill();g.strokeStyle=game?ink:paper;g.lineWidth=game?2.5*u:3;g.stroke()}
  g.restore();g.strokeStyle=ink;g.lineWidth=6;g.strokeRect(edge,edge,span.x,span.z);
  if(title)label(g,"PORT 510",...title,56*(1+(u-1)*.2));return c;
}
// Every name finds a side of its dot where it covers no other name, no dot, not him and not the job. The size he chose for text counts here too.
function lay(g:CanvasRenderingContext2D,m:Chart,taken:number[][]):Name[]{
  // Who chooses first gets the best room, so it is tried twice: in the usual order, and with what is beside him in front.
  const him=([,at]:typeof places[number])=>{const p=spot(m.plan,at),[a,b]=p?onto(p):[0,0];return Math.hypot(a-taken[0][0],b-taken[0][1])<150*m.s.u?0:1},one=deal(g,m,taken,places),two=one.cost>2?deal(g,m,taken,[...places].sort((p,q)=>him(p)-him(q))):one;return (two.cost<one.cost?two:one).out;
}
function deal(g:CanvasRenderingContext2D,m:Chart,taken:number[][],list:typeof places):{out:Name[];cost:number}{
  const {s:{u},plan,stamps}=m,big=[.92,1.08,1.36][stamps.text]??1,out:Name[]=[];let sum=0;const dots=places.flatMap(([,at,,,small])=>{const p=spot(plan,at);if(!p||small&&u===1.72)return [];const [a,b]=onto(p);return [[a,b,6+u*2]]});
  const roads=plan.tracks.filter(t=>t.way.traffic).flatMap(t=>Array.from({length:Math.floor(t.length/8)},(_,i)=>onto(along(t,i*8))));
  const put=(text:string,px:number,tries:number[][],at?:Point)=>{
    g.font=font(px);const w=g.measureText(text).width,h=px*.96;let best:Name|undefined,least=Infinity;
    tries.forEach(([x,y,to=0],i)=>{
      const q={text,x:clamp(x+to*w/2,edge+w/2+6*u,edge+span.x-w/2-6*u),y:clamp(y,edge+h*.7,edge+span.z-h*.7),w,h,px,at};let cost=i*.1+Math.abs(q.x-x-to*w/2)/20;
      // Two names on one line need a gap, or they read as one.
      for(const o of out)if(Math.abs(o.x-q.x)<(o.w+w)/2+px*(Math.abs(o.y-q.y)<h*.5?.6:.05)&&Math.abs(o.y-q.y)<(o.h+h)/2)cost+=20;
      for(const [a,b,r,weight=5] of [...dots,...taken]){const dx=Math.max(0,Math.abs(a-q.x)-w/2),dy=Math.max(0,Math.abs(b-q.y)-h/2);if(dx*dx+dy*dy<r*r)cost+=weight}
      // A name across a street is no loss. One that lies along it hides the way.
      for(const [a,b] of roads)if(Math.abs(a-q.x)<w/2&&Math.abs(b-q.y)<h/2)cost+=.028;
      if(cost<least){least=cost;best=q}
    // The beach is there to see. Its name stays off a sheet that has no room for it.
    });if(best&&(at||least<20)){out.push(best);sum+=least}
  };
  for(const [text,at,side,,small] of list){
    const p=spot(plan,at);if(!p||small&&u===1.72)continue;const [a,b]=onto(p),px=25*u*big,e=13+u*3,n=px*.62+11*u,ways:Record<string,number[]>={e:[a+e,b,1],w:[a-e,b,-1],n:[a,b-n],s:[a,b+n]};
    put(text,px,[ways[side],..."ewns".split("").filter(k=>k!==side).map(k=>ways[k]),[a+e*.6,b-n,1],[a+e*.6,b+n,1],[a-e*.6,b-n,-1],[a-e*.6,b+n,-1],[a+e*4,b,1],[a-e*4,b,-1],[a,b-n*1.8],[a,b+n*1.8],[a+e*2,b-n*1.8,1],[a+e*2,b+n*1.8,1],[a-e*2,b-n*1.8,-1],[a-e*2,b+n*1.8,-1],[a,b-n*3],[a,b+n*3]],p);
  }
  put("SUNDIAL BEACH",34*u*Math.min(big,1.1),[-352,-376,-400,-328,-424,-304,-448,-280,-472,-250,-534].flatMap(z=>[262,330,400,475,540].map(x=>[...onto({x,z})])));
  return {out,cost:sum};
}
function icon(g:CanvasRenderingContext2D,id:Stamp,x:number,y:number,r:number,on:number,hot:boolean){
  g.save();g.translate(x,y);g.scale(r/54,r/54);r=54;
  if(hot){g.fillStyle=ink;g.beginPath();g.roundRect(-r-8,-r-8,r*2+16,r*2+16,16);g.fill()}
  // What is on is yellow. What is off is only an outline.
  g.fillStyle=(id==="exit"?hot:on)?signal:id==="exit"?ink:paper;g.beginPath();g.roundRect(-r,-r,r*2,r*2,10);g.fill();if(!on){g.strokeStyle=grey;g.lineWidth=4;g.stroke()}
  g.strokeStyle=g.fillStyle=id==="exit"&&!hot?paper:on?ink:"#6d675f";g.lineWidth=6;g.lineCap=g.lineJoin="round";const p=(...a:number[])=>{g.beginPath();for(let i=0;i<a.length;i+=2)g.lineTo(a[i],a[i+1])};
  if(id==="sound"){p(-26,-9,-13,-9,2,-22,2,22,-13,9,-26,9);g.fill();if(on)for(let i=1;i<=on;i++){g.beginPath();g.arc(4,0,6+i*8,-.8,.8);g.stroke()}}
  else if(id==="music"){if(on)for(let i=0;i<3;i++){g.globalAlpha=i<on?1:.22;g.fillRect(-15+i*11,27,8,6)}g.globalAlpha=1;g.beginPath();g.arc(-12,16,8,0,7);g.arc(16,11,8,0,7);g.fill();p(-5,16,-5,-18,23,-23,23,11);g.stroke()}
  else if(id==="captions"){g.beginPath();g.roundRect(-28,-21,56,34,8);g.stroke();p(-10,14,-16,26,2,14);g.fill();p(-16,-8,16,-8);g.stroke();p(-16,3,6,3);g.stroke()}
  else if(id==="motion"){g.beginPath();g.arc(13,-20,7,0,7);g.fill();p(6,-9,-6,6,6,14,0,30);g.stroke();p(-6,6,-20,18);g.stroke();p(6,-9,20,0);g.stroke();if(on){p(-30,-12,-14,-12);g.stroke();p(-32,0,-20,0);g.stroke()}}
  else if(id==="graphics"){for(let i=0;i<3;i++){g.globalAlpha=on===0?.95:i<on?1:.3;const h=on?14+i*14:8+i*6;g.fillRect(-23+i*17,on?26-h:30-h,12,h)}g.globalAlpha=1;if(on===0){g.font=font(27);g.textAlign="center";g.textBaseline="middle";g.fillText("AUTO",0,-15)}}
  else if(id==="text"){g.textAlign="center";g.textBaseline="middle";g.font=font([30,40,52][on]??40);g.fillText("Aa",0,2)}
  else if(id==="look"){g.beginPath();g.ellipse(0,-9,27,15,0,0,7);g.stroke();g.beginPath();g.arc(0,-9,6,0,7);g.fill();for(let i=0;i<3;i++){g.globalAlpha=i<on?1:.35;p(-21+i*15,16,-13+i*15,23,-21+i*15,30);g.stroke()}g.globalAlpha=1}
  else if(id==="hand"){g.beginPath();g.roundRect(-31,-19,62,38,8);g.stroke();g.beginPath();g.arc(on>1?14:-14,0,9,0,7);g.fill()}
  else if(id==="invert"){p(-13,24,-13,-22);g.stroke();p(-24,-10,-13,-22,-2,-10);g.stroke();p(13,-24,13,22);g.stroke();p(2,10,13,22,24,10);g.stroke()}
  else{p(-24,-26,8,-26,8,26,-24,26);g.closePath();g.stroke();p(-6,0,30,0);g.stroke();p(18,-12,30,0,18,12);g.stroke()}
  g.restore();
}
// Everything that moves is drawn over the printed sheet.
export function paint(m:Chart,game:Game,goal:Point|undefined,time:number){
  const g=m.c!.getContext("2d")!,{s,plan,over,order}=m,{u}=s;g.drawImage(m.base!,0,0);
  order.forEach((id,i)=>{const b=s.box(i),r=b.r*.86;icon(g,id,b.x,b.y,r,id==="exit"?1:m.stamps[id],over===id);label(g,names[id][id==="exit"?0:m.stamps[id]]??names[id][0],b.x,b.y+r+s.word*.78,s.word*(s.u===1.72?[.94,1,1.14]:[.9,1,1.2])[m.stamps.text],"center",ink,Math.abs(s.box(1).x-s.box(0).x)*.93)});
  plan.parcels.forEach((p,i)=>{if(!game.parcels.has(i))return;const [a,b]=onto(p);g.fillStyle="#5e574f";g.fillRect(a-5,b-5,10,10)});
  // What every key does, printed on the sea. A phone has no keys and no room for it.
  const pad=!!m.pad?.();if(!m.small&&m.keys)(pad?padded:typed).forEach(([ks,does],i)=>{
    const y=806+i*39;let x=1010;g.textBaseline="middle";g.textAlign="center";
    for(const k of pad?[ks]:ks.split(" ").reverse()){const t=pad?k:k==="tune"?"T":k==="mouse"?"MOUSE":k==="click"?"CLICK":m.keys!(k);g.font=font(20);const w=Math.max(30,g.measureText(t).width+14);x-=w;g.fillStyle=ink;g.beginPath();g.roundRect(x,y-15,w,30,4);g.fill();g.fillStyle=paper;g.fillText(t,x+w/2,y+1);x-=5}
    g.font=font(22);g.textAlign="left";g.fillStyle=ink;g.fillText(does,1022,y+1);
  });
  // A game you hold a record in turns gold.
  for(const [id,at] of Object.entries(venues))if(m.best[id]!==undefined){const [a,b]=onto(plan.spots[at]),r=8+u*3;g.fillStyle=signal;g.strokeStyle=ink;g.lineWidth=2.5*u;g.beginPath();for(let i=0;i<10;i++){const q=r*(i%2?.72:1.55),w=i*Math.PI/5;g.lineTo(a+Math.sin(w)*q,b-Math.cos(w)*q)}g.closePath();g.stroke();g.fill()}
  // Where the job is.
  if(goal){const [a,b]=onto(goal),r=(19+Math.sin(time*5)*3)*u;for(const [w,c] of [[13,ink],[7,signal]] as const){g.strokeStyle=c;g.lineWidth=w*u;g.beginPath();g.arc(a,b,r,0,7);g.stroke()}g.fillStyle=ink;g.beginPath();g.arc(a,b,5*u,0,7);g.fill()}
  if(m.pin){const [a,b]=onto(m.pin);needle(g,u,a,b)}
  const h=game.hero,[a,b]=onto(h),pin=m.pin&&onto(m.pin),key=[s.W,m.stamps.text,...[h,goal,m.pin].map(p=>p&&onto(p).map(n=>Math.round(n/9)))].join();
  if(m.laid!==key){m.laid=key;m.names=lay(g,m,[[a,b,24*u,14],...goal?[[...onto(goal),29*u,9]]:[],...pin?[[pin[0]+10*u,pin[1]-40*u,18*u]]:[]])}for(const n of m.names)label(g,n.text,n.x,n.y,n.px);
  g.save();g.translate(a,b);g.scale(u,u);g.rotate(Math.PI-h.yaw);g.fillStyle=ink;g.strokeStyle="#fff";g.lineWidth=5;g.beginPath();g.moveTo(0,-19);g.lineTo(13,14);g.lineTo(0,7);g.lineTo(-13,14);g.closePath();g.stroke();g.fill();g.restore();
  // A finger needs no pointer, and one resting on the map would hide the names round him.
  if(!over&&(m.led||!m.small))needle(g,u,m.cursor.x,m.cursor.y,.62);
  m.t.needsUpdate=true;
}
function needle(g:CanvasRenderingContext2D,u:number,x:number,y:number,alpha=1){g.save();g.translate(x,y);g.scale(u,u);g.globalAlpha=alpha;g.strokeStyle=ink;g.lineWidth=5;g.beginPath();g.moveTo(0,0);g.lineTo(7,-28);g.stroke();g.fillStyle="#1fb6d8";g.strokeStyle="#fff";g.lineWidth=4;g.beginPath();g.arc(10,-40,14,0,7);g.fill();g.stroke();g.restore()}
