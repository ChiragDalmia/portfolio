import type { Paint,XYZ } from "../../../city/mesh";
import { load } from "../../../city/school";
import { Kit,cream,dark,pine,ply,steel } from "./kit";
import { car,hazard,plainly,sign,stencil,within,type Draw } from "./print";
import type { Part,Prop } from "./props";

// Call Sheet, as the camera sees it: eight drums with a name chalked on them, four bays with a sign you can read from the road,
// four small clouds, one drum that rattles, and what was in it.
type G=CanvasRenderingContext2D;
const kit=()=>new Kit(),ink="#17181c";
// The four warnings, drawn for this town. Each has its own shape and its own word, so nothing depends on the colour.
export const tints=["#e8584a","#a97be6","#7cc653","#ffb52e"];
const marks:((g:G)=>void)[]=[
  // Something that burns: a flame with a smaller one inside it, on a match.
  g=>{const f=(k:number)=>{g.beginPath();g.moveTo(.05*k,-.95*k);g.bezierCurveTo(.12*k,-.5*k,.62*k,-.3*k,.56*k,.2*k);g.bezierCurveTo(.5*k,.6*k,.2*k,.66*k,0,.66*k);g.bezierCurveTo(-.36*k,.66*k,-.62*k,.4*k,-.56*k,.02*k);g.bezierCurveTo(-.52*k,-.2*k,-.36*k,-.26*k,-.34*k,-.5*k);g.bezierCurveTo(-.2*k,-.4*k,-.12*k,-.26*k,-.1*k,-.1*k);g.bezierCurveTo(.06*k,-.36*k,.02*k,-.7*k,.05*k,-.95*k);g.fill()};
    f(1);g.save();g.globalCompositeOperation="destination-out";g.translate(.02,.28);f(.44);g.restore();g.fillRect(-.62,.76,1.24,.13)},
  // Something that eats what it lands on: a bottle, three drops, and a slab with a hole in it.
  g=>{within(g,-.34,-.6,()=>{g.rotate(1.05);g.fillRect(-.17,-.42,.34,.62);g.fillRect(-.09,.16,.18,.26);g.fillRect(-.15,.36,.3,.09)});for(const [x,y,r] of [[.16,-.28,.09],[.2,.02,.11],[.16,.3,.08]]){g.beginPath();g.moveTo(x,y-r*2);g.quadraticCurveTo(x+r*1.7,y+r,x,y+r);g.quadraticCurveTo(x-r*1.7,y+r,x,y-r*2);g.fill()}
    g.beginPath();g.moveTo(-.85,.5);g.lineTo(-.2,.5);g.quadraticCurveTo(-.1,.78,.1,.74);g.quadraticCurveTo(.34,.86,.46,.5);g.lineTo(.85,.5);g.lineTo(.85,.92);g.lineTo(-.85,.92);g.fill()},
  // Something that wants to leave: a gas bottle with its cap off and three short lines.
  g=>{g.beginPath();g.moveTo(-.3,.9);g.lineTo(-.3,-.2);g.quadraticCurveTo(-.3,-.5,-.1,-.54);g.lineTo(-.1,-.7);g.lineTo(.1,-.7);g.lineTo(.1,-.54);g.quadraticCurveTo(.3,-.5,.3,-.2);g.lineTo(.3,.9);g.fill();g.lineWidth=.1;g.lineCap="round";for(const [a,b,c,d] of [[0,-.82,0,-.98],[-.24,-.76,-.42,-.92],[.24,-.76,.42,-.92]]){g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()}
    g.save();g.globalCompositeOperation="destination-out";g.fillRect(-.3,.02,.6,.09);g.fillRect(-.3,.5,.6,.09);g.restore()},
  // Something you must not drink: a skull who found out, over a crossed knife and fork.
  g=>{g.beginPath();g.ellipse(0,-.34,.52,.48,0,0,7);g.fill();g.beginPath();g.roundRect(-.29,-.06,.58,.42,.1);g.fill();g.save();g.globalCompositeOperation="destination-out";for(const s of [-1,1]){within(g,s*.22,-.3,()=>{g.lineWidth=.085;g.lineCap="round";for(const a of [-1,1]){g.beginPath();g.moveTo(-.1,-.1*a);g.lineTo(.1,.1*a);g.stroke()}});g.fillRect(s*.1-.02,.14,.045,.24)}g.beginPath();g.moveTo(0,-.12);g.lineTo(.07,.03);g.lineTo(-.07,.03);g.fill();g.restore();
    g.lineWidth=.12;g.lineCap="round";for(const s of [-1,1]){g.beginPath();g.moveTo(-.62*s,.5);g.lineTo(.62*s,.92);g.stroke()}},
];
const words=["FLAMMABLE","CORROSIVE","UNDER PRESSURE","TOXIC"];
// The diamond itself. The mark is cut on a sheet of its own, so its holes show the colour behind.
const warning=(i:number):Draw=>(g,w)=>{
  within(g,w/2,w/2,()=>{g.rotate(Math.PI/4);const s=w*.69;for(const [k,c] of [[1,ink],[.955,"#fffaf0"],[.88,ink],[.855,tints[i]]] as const){g.fillStyle=c;g.beginPath();g.roundRect(-s*k/2,-s*k/2,s*k,s*k,s*.05*k);g.fill()}});
  const c=document.createElement("canvas"),n=c.width=c.height=Math.max(8,Math.round(w*.5)),m=c.getContext("2d")!;m.translate(n/2,n/2);m.scale(n*.42,n*.42);m.fillStyle=m.strokeStyle=ink;marks[i](m);g.drawImage(c,w*.25,w*.25);
};
const round=(k:Kit,y:number,r:number,w:number,h:number,draw:Draw,px=300,warm=.6)=>{for(let i=0;i<4;i++){const a=i*Math.PI/2;k.print(Math.sin(a)*r,y,Math.cos(a)*r,w,h,draw,{yaw:a,px,warm})}};
function body(k:Kit,color:Paint,r=.35,h=.98){
  k.k("metal").cylinder(0,0,0,r,h,color,20);for(const y of [-.48,-.17,.17,.48])k.cylinder(0,y*h/.98,0,r+.018,.035,color,20);
}
function drum(i:number):Prop{
  const k=kit(),label=kit();body(k,["#5d87a8","#7a8f86","#a9896a","#8c8398"][(i*3+(i>>2))%4]);k.k("plain").cylinder(0,.495,0,.31,.02,"#4a5663",18);k.k("chrome").cylinder(.16,.512,0,.05,.03,"#d5d9de",10);
  // Chalk on a square of blackboard paint, in two lines if it needs them.
  round(k,.0,.372,.5,.32,(g,w,h)=>{sign(load[i].toUpperCase().split(" "),{bg:"#1c2126",ink:"#fbf7ea",font:plainly,pad:.12})(g,w,h);g.strokeStyle="rgba(251,247,234,.7)";g.lineWidth=h*.025;g.strokeRect(h*.06,h*.06,w-h*.12,h*.88)},420);
  round(label,0,.384,.66,.66,warning(i%4),420,.8);
  // It turns over in the air about its own middle.
  const pose:Part["pose"]=p=>({pitch:p.t}),at:XYZ=[0,.5,0];
  return {kit:kit(),moves:true,parts:[{kit:k,at,pose},{kit:label,at,pose:p=>({pitch:p.t,show:p.on})}]};
}
// Four bays in a row along x. He comes from the front and the signs stand at the back.
export const row=[-6.6,-2.2,2.2,6.6];
function bays():Prop{
  const k=kit();
  row.forEach((x,i)=>k.put(x,0,0,0,()=>{
    const c=tints[i];k.k("plain");for(const [a,b,w,d] of [[0,1.45,3,.14],[0,-1.05,3,.14],[-1.45,.2,.14,2.5],[1.45,.2,.14,2.5]])k.tape(a,b,w,d,"#fffaf0");
    k.print(0,.018,.2,2.5,2.1,(g,w,h)=>{g.fillStyle=c;g.globalAlpha=.88;g.fillRect(0,0,w,h);g.globalAlpha=.3;g.strokeStyle=ink;g.lineWidth=w*.02;for(let j=-6;j<14;j++){g.beginPath();g.moveTo(w*j*.12,h);g.lineTo(w*(j*.12+.7),0);g.stroke()}g.globalAlpha=1},{pitch:-Math.PI/2,px:120,warm:.5});
    // The sign: a painted board on two legs, with sandbags because of last time.
    k.k("wood");for(const s of [-1,1]){k.rod([s*.92,0,-1.4],[s*.92,2.75,-1.4],.045,pine,5);k.rod([s*.92,1.5,-1.4],[s*.92,.03,-2.2],.03,pine,4);k.sandbag(s*.92,-1.52,s)}
    k.box(0,1.72,-1.4,2.16,2.2,.07,ply);k.print(0,1.72,-1.36,2.1,2.14,(g,w,h)=>{g.fillStyle="#fffaf0";g.fillRect(0,0,w,h);within(g,(w-h*.8)/2,h*.01,()=>warning(i)(g,h*.8,h*.8));within(g,0,h*.8,()=>sign([words[i]],{bg:ink,ink:"#fffaf0",font:plainly,pad:.1})(g,w,h*.2))},{px:300,warm:.9});
    k.print(0,1.72,-1.44,2.1,2.14,stencil("THIS WAY ROUND","#6b4a2a"),{yaw:Math.PI,px:80});
  }));
  return {kit:k};
}
// A cartoon of a cloud. It is small, then it is large, then it is bits, and then nobody can prove anything.
function cloud(i:number):Prop{
  const c=tints[i],puff=(n:number,r:number,wide:number,high:number,seed:number)=>{const k=kit();k.k("cloth");for(let j=0;j<n;j++){const a=j*2.4+seed,q=Math.sqrt((j+.4)/n)*wide,s=r*(.72+(j*7%5)*.13);k.put(Math.sin(a)*q,high*(.35+(j*5%7)/7),Math.cos(a)*q,a,()=>k.pillow(s*2,s*1.7,s*2,j%4===1?"#fffaf0":c,5))}return k};
  const cut=[0,.09,.2,.42,.62,.85],frames=[puff(5,.3,.35,.5,1),puff(10,.5,.9,1.3,2),puff(14,.62,1.35,1.9,3),puff(12,.4,1.8,2.5,4),puff(9,.2,2.3,3,5)];
  return {kit:kit(),moves:true,parts:frames.map((k,j)=>({kit:k,pose:p=>({show:p.t>=cut[j]&&p.t<cut[j+1],yaw:p.t*1.3})}))};
}
// The ninth drum. It lies on its side with its axis along x, and rolls towards +z.
function ninth():Prop{
  const k=kit(),lid=kit(),lay=(o:Kit,draw:()=>void)=>o.put(0,0,0,0,draw,0,Math.PI/2),pose:Part["pose"]=p=>p.on?{pitch:p.t}:{roll:.6};
  lay(k,()=>{body(k,"#c2483a");round(k,.0,.372,.5,.32,sign(["NOTHING"],{bg:"#1c2126",ink:"#fbf7ea",font:plainly,pad:.2}),420);k.k("plain").cylinder(0,-.495,0,.31,.02,"#5b2620",18)});
  lay(lid,()=>{lid.k("plain").cylinder(0,.495,0,.33,.03,"#7e2f26",18);lid.k("chrome").cylinder(.16,.515,0,.05,.03,"#d5d9de",10)});
  // With the lid off, it is dark in there.
  const mouth=kit();lay(mouth,()=>{mouth.k("plain").put(0,.506,0,0,()=>mouth.disc(0,0,0,.6,.6,"#0b0c10",18))});
  return {kit:kit(),moves:true,parts:[{kit:k,at:[0,.37,0],pose},{kit:lid,at:[0,.37,0],pose:p=>({...pose(p,0,9),show:p.on})},{kit:mouth,at:[0,.37,0],pose:p=>({...pose(p,0,9),show:!p.on})}]};
}
// Seven number plates. The last one is off a taxi that was never late.
export const plates=["OT 1966","ROSA 2","LUL 4","HD 40","BXR 08","MR 733","ON TIME 1"];
function plate(i:number):Prop{
  const k=kit(),taxi=i===6,w=taxi?.86:.72,h=taxi?.3:.25,face=(g:G,a:number,b:number)=>{g.fillStyle=taxi?"#ffc21f":["#fffaf0","#dfe9f2","#fffaf0","#f3e6c8","#fffaf0","#d9ead7"][i];g.fillRect(0,0,a,b);g.strokeStyle=ink;g.lineWidth=b*.05;g.beginPath();g.roundRect(b*.07,b*.07,a-b*.14,b*.86,b*.1);g.stroke();sign([plates[i]],{bg:"",ink,font:plainly,pad:.14})(g,a,b);g.fillStyle="#8b919c";for(const x of [.05,.95]){g.beginPath();g.arc(a*x,b*.5,b*.045,0,7);g.fill()}};
  k.k("metal").box(0,0,0,w,h,.016,taxi?"#e0a520":"#b9bfc7");k.print(0,0,.0095,w-.01,h-.01,face,{px:700,warm:.8,glow:taxi?.12:0});k.print(0,0,-.0095,w-.01,h-.01,(g,a,b)=>{g.fillStyle="#aab0b8";g.fillRect(0,0,a,b)},{yaw:Math.PI,px:60});
  // Above nothing it rolls end over end, at `t`. Below, it is on its way to lying flat, which is -1.
  return {kit:kit(),moves:true,parts:[{kit:k,pose:p=>p.t<0?{pitch:Math.PI/2*Math.max(-1,p.t),show:p.on}:{roll:-p.t,show:p.on}}]};
}
// Two photographs on a flight case. The same cream car, twice.
function photos():Prop{
  const k=kit();k.trunk(0,0,0,1.25,.5,.72,0,"#2b2f3a","SCRIPTS");
  const shot=(draw:Draw,note:string):Draw=>(g,w,h)=>{g.fillStyle="#fffaf0";g.fillRect(0,0,w,h);g.save();g.beginPath();g.rect(w*.04,w*.04,w*.92,h*.76);g.clip();draw(g,w,h);g.restore();g.fillStyle=ink;g.font="italic 700 "+h*.1+"px 'Segoe Print', 'Bradley Hand', cursive";g.textAlign="center";g.textBaseline="middle";g.fillText(note,w/2,h*.91)},paint="#f3e3b8";
  const wreck=shot((g,w,h)=>{g.fillStyle="#6d7178";g.fillRect(0,0,w,h);g.fillStyle="#4d5158";for(let i=0;i<6;i++)g.fillRect(w*i*.18,0,w*.08,h);g.fillStyle="#3a3230";g.fillRect(0,h*.68,w,h);// What a press leaves of a car: half the height, a roof like an unmade bed, and one wheel facing the wrong way.
    within(g,w*.5,h*.74,()=>{const u=w*.075,p=(c:string,l:number[])=>{g.fillStyle=c;g.beginPath();for(let i=0;i<l.length;i+=2)g.lineTo(u*l[i],-u*l[i+1]);g.fill()};p(paint,[-4.9,.2,-5,1.2,-4.2,1.7,-3.3,1.2,-2.4,1.9,-1.7,1.5,-1,2.3,-.2,1.3,.7,1.8,1.6,1.2,2.5,1.9,3.5,1.3,4.6,1.6,4.8,.7,4.3,.1]);p("#1d2430",[-1.9,1.2,-1.1,1.8,-.4,1,-1.2,.9]);p("#1d2430",[.3,1.1,1,1.4,1.7,.9,.8,.8]);p("#b8a67c",[-4.6,.5,-3.2,.9,-2.6,.4,-1,.8,.4,.4,1.9,.7,3,.3,4.4,.8,4.3,.1,-4.8,.2]);
      for(const [x,s] of [[-3.1,1],[3,.45]]){g.save();g.translate(u*x,-u*.35);g.rotate(.5);g.scale(s,1);for(const [r,c] of [[.95,"#101116"],[.45,"#b9bfc7"]] as const){g.fillStyle=c;g.beginPath();g.arc(0,0,u*r,0,7);g.fill()}g.restore()}});
    hazard("#f2b21b",ink)(g,w,h*.17);g.fillStyle="#2b2e35";g.fillRect(0,h*.17,w,h*.26);g.fillStyle="#454a55";g.fillRect(w*.3,h*.04,w*.07,h*.36);g.fillRect(w*.63,h*.04,w*.07,h*.36)},"take 3");
  const ferry=shot((g,w,h)=>{const s=g.createLinearGradient(0,0,0,h);s.addColorStop(0,"#26375f");s.addColorStop(1,"#e59a6a");g.fillStyle=s;g.fillRect(0,0,w,h);g.fillStyle="#1f3d52";g.fillRect(0,h*.6,w,h*.3);g.fillStyle="#e9e6dc";g.beginPath();g.moveTo(w*.52,h*.12);g.lineTo(w,h*.12);g.lineTo(w,h*.7);g.lineTo(w*.52,h*.62);g.fill();g.fillStyle="#1a1d24";g.fillRect(w*.58,h*.26,w*.4,h*.36);g.fillStyle="#7a6a58";g.beginPath();g.moveTo(0,h*.86);g.lineTo(w*.66,h*.6);g.lineTo(w*.8,h*.62);g.lineTo(w*.2,h);g.lineTo(0,h);g.fill();within(g,w*.38,h*.76,()=>{g.rotate(-.31);car(g,0,0,w*.5,paint)})},"same night");
  for(const [x,a,draw] of [[-.3,.1,wreck],[.3,-.07,ferry]] as const)k.put(x,.515,.02,a,()=>{k.k("plain").box(0,0,0,.52,.008,.42,"#e9e2d0");k.print(0,.006,0,.52,.42,draw,{pitch:-Math.PI/2,px:900,warm:.9})});
  // The flask, and the lid he drinks out of.
  k.k("chrome").cylinder(.53,.66,-.24,.05,.3,"#7b1f26",12);k.cylinder(.53,.83,-.24,.042,.05,steel,12);k.k("plain").cylinder(.42,.54,-.27,.04,.06,cream,10,.046);k.disc(.42,.572,-.27,.07,.07,"#5a3520",10);
  k.k("plain").box(-.6,.25,.37,.02,.02,.02,dark);return {kit:k};
}
export const lesson:Record<string,()=>Prop>={bays,ninth,photos,...Object.fromEntries([...load.map((_,i)=>["drum"+i,()=>drum(i)] as const),...tints.map((_,i)=>["cloud"+i,()=>cloud(i)] as const),...plates.map((_,i)=>["plate"+i,()=>plate(i)] as const)])};
