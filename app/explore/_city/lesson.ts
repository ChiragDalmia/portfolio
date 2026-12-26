import type { Paint,XYZ } from "../../../city/mesh";
import { lane } from "../../../city/rooms";
import { load } from "../../../city/school";
import { Kit,cream,dark,pine,ply,steel } from "./kit";
import { brush,car,hazard,plainly,sign,stencil,type,within,type Draw } from "./print";
import type { Part,Prop } from "./props";

// Call Sheet, as the camera sees it: eight drums with a name chalked on them, four bays with a sign you can read from the road,
// four small clouds, one drum that rattles, and what was in it. Then the street the cones stand in, which is paint and pine.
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
  const c=document.createElement("canvas"),n=c.width=c.height=Math.max(8,Math.round(w*.5)),m=c.getContext("2d",{willReadFrequently:true})!;m.translate(n/2,n/2);m.scale(n*.42,n*.42);m.fillStyle=m.strokeStyle=ink;marks[i](m);g.drawImage(c,w*.25,w*.25);
};
// A label goes round the drum, so it is painted once and cut into upright strips that lie on the tin. Four of them, one for every side.
const round=(k:Kit,y:number,r:number,w:number,h:number,draw:Draw,px=300,warm=.6)=>{
  const n=Math.ceil(w/.13),wide=w/r/n;let whole:HTMLCanvasElement|undefined;
  const cut=(i:number):Draw=>(g,a,b)=>{if(whole?.width!==a*n){whole=document.createElement("canvas");whole.width=a*n;whole.height=b;draw(whole.getContext("2d")!,a*n,b)}g.drawImage(whole,i*a,0,a,b,0,0,a,b)};
  for(let side=0;side<4;side++)for(let i=0;i<n;i++){const a=side*Math.PI/2+(i-(n-1)/2)*wide,l=r*Math.cos(wide/2);k.print(Math.sin(a)*l,y,Math.cos(a)*l,2.1*r*Math.sin(wide/2),h,cut(i),{yaw:a,px,warm})}
};
function body(k:Kit,color:Paint,r=.35,h=.98){
  k.k("metal").cylinder(0,0,0,r,h,color,20);for(const y of [-.48,-.17,.17,.48])k.cylinder(0,y*h/.98,0,r+.018,.035,color,20);
}
function drum(i:number):Prop{
  const k=kit(),label=kit();body(k,["#5d87a8","#7a8f86","#a9896a","#8c8398"][(i*3+(i>>2))%4]);k.k("plain").cylinder(0,.495,0,.31,.02,"#4a5663",18);k.k("chrome").cylinder(.16,.512,0,.05,.03,"#d5d9de",10);
  // Chalk on a square of blackboard paint, in two lines if it needs them.
  round(k,.0,.378,.5,.32,(g,w,h)=>{sign(load[i].toUpperCase().split(" "),{bg:"#1c2126",ink:"#fbf7ea",font:plainly,pad:.12})(g,w,h);g.strokeStyle="rgba(251,247,234,.7)";g.lineWidth=h*.025;g.strokeRect(h*.06,h*.06,w-h*.12,h*.88)},420);
  round(label,0,.388,.6,.6,warning(i%4),420,.8);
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
// The ninth drum. It lies on its side with its axis along x, and rolls towards +z. Below nothing `t` stands it up: -1 is straight, and either side of that it is on one edge.
function ninth():Prop{
  const k=kit(),lid=kit(),lay=(o:Kit,draw:()=>void)=>o.put(0,0,0,0,draw,0,Math.PI/2),pose:Part["pose"]=p=>!p.on?{roll:.6}:p.t<0?{roll:-Math.PI/2+p.t+1,y:.13}:{pitch:p.t};
  lay(k,()=>{body(k,"#c2483a");round(k,.0,.378,.5,.32,sign(["NOTHING"],{bg:"#1c2126",ink:"#fbf7ea",font:plainly,pad:.2}),420);k.k("plain").cylinder(0,-.495,0,.31,.02,"#5b2620",18)});
  lay(lid,()=>{lid.k("plain").cylinder(0,.495,0,.33,.03,"#7e2f26",18);lid.k("chrome").cylinder(.16,.515,0,.05,.03,"#d5d9de",10)});
  // With the lid off, it is dark in there.
  const mouth=kit();lay(mouth,()=>{mouth.k("plain").put(0,.506,0,0,()=>mouth.disc(0,0,0,.6,.6,"#0b0c10",18))});
  return {kit:kit(),moves:true,parts:[{kit:k,at:[0,.37,0],pose},{kit:lid,at:[0,.37,0],pose:p=>({...pose(p,0),show:p.on})},{kit:mouth,at:[0,.37,0],pose:p=>({...pose(p,0),show:!p.on})}]};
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
// Three metres of blue foam with a joke on it. It gives when somebody lands on it: `t` is seconds since they did, and nothing happens at nothing.
function mat():Prop{
  const top=(h:number,dip:number):Kit=>{
    const k=kit(),n=9,at=(i:number,j:number):XYZ=>{const x=(i/n-.5)*3,z=(j/n-.5)*3;return [x,h-dip*Math.exp(-(x*x+z*z)*1.3)+(dip<0?-dip*.3*Math.exp(-((Math.hypot(x,z)-1.1)**2)*6):0),z]};k.k("cloth");
    for(let i=0;i<n;i++)for(let j=0;j<n;j++)k.quad(at(i,j+1),at(i+1,j+1),at(i+1,j),at(i,j),"#2f62b8");
    for(let a=0;a<4;a++)k.put(0,0,0,a*Math.PI/2,()=>{k.quad([-1.5,.04,1.5],[1.5,.04,1.5],[1.5,h,1.5],[-1.5,h,1.5],"#254f98");k.box(0,h-.03,1.505,3.02,.05,.03,"#ffc93c");k.box(0,.07,1.505,3.02,.05,.03,"#ffc93c");for(const x of [-1,1])k.box(x,h*.5,1.52,.34,.07,.03,"#17181c");
      if(a!==2)k.print(0,h*.52,1.515,1.5,h*.5,sign(["SOFT ENOUGH"],{bg:"",ink:"#fffaf0",pad:.04}),{px:240,warm:.7})});
    return k;
  };
  const cut=[0,.02,.14,.3,.46,.64,99],frames=[top(.75,.03),top(.55,.46),top(.62,.3),top(.86,-.2),top(.71,.12),top(.75,.03)];
  return {kit:kit(),moves:true,parts:frames.map((k,i)=>({kit:k,pose:p=>({show:i?p.t>=cut[i]&&p.t<cut[i+1]:p.t<cut[1]})}))};
}
// The one wheel that did not want to stay with the rest. `t` rolls it.
function twin():Prop{
  const k=kit();k.put(0,0,0,0,()=>{k.k("rubber").cylinder(0,-.11,0,.34,.22,"#17181c",18);k.k("chrome").cylinder(0,-.12,0,.2,.24,"#b9bfc7",10)},0,Math.PI/2);
  return {kit:kit(),moves:true,parts:[{kit:k,pose:p=>({pitch:p.t,show:p.on})}]};
}
// A stunt card: whoever it belongs to, photographed at the wrong moment by somebody who was laughing. `text` is the name on it.
const terrible=(g:G,w:number,h:number)=>{
  const u=w/100,oval=(x:number,y:number,a:number,b:number,c:string,tilt=0)=>{g.fillStyle=c;g.beginPath();g.ellipse(x*u,y*u,a*u,b*u,tilt,0,7);g.fill()},shape=(c:string,...p:number[])=>{g.fillStyle=c;g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i]*u,p[i+1]*u);g.fill()};
  g.save();g.beginPath();g.rect(0,0,w,h);g.clip();g.fillStyle="#8fcbd6";g.fillRect(0,0,w,h);for(let i=0;i<9;i++)shape("#ffffff66",108,8+i*14,60+i%3*9,11+i*14,108,12+i*14);
  g.translate(0,h*.5-56*u);shape("#ff5a3c",12,125,20,96,40,86,62,87,82,98,90,125);shape("#c98f68",40,72,60,72,62,92,50,99,38,90);oval(50,54,22,28,"#dca67c",.12);oval(27,58,4,7,"#c98f68",.2);
  // Hair with a train to catch.
  shape("#3a2418",30,46,33,28,46,20,62,24,72,38,69,44,60,34,48,31,36,38);for(const [x,y,a,b] of [[66,30,96,14],[70,37,99,30],[62,25,86,4],[52,21,70,-2]])shape("#3a2418",x-7,y+2,a,b,x+4,y+9);
  // One eye open, one eye not, and a mouth that can see it coming.
  oval(41,47,7,7.6,"#fff");oval(42.5,48,2.6,3,"#1c120c");g.strokeStyle="#1c120c";g.lineCap="round";g.lineWidth=2.4*u;for(const [a,b,c,d] of [[56,44,68,49],[56,51,67,47],[33,35,47,33],[56,36,69,40]]){g.beginPath();g.moveTo(a*u,b*u);g.lineTo(c*u,d*u);g.stroke()}
  oval(51,68,11,12.5,"#4a1518",.1);shape("#fff",42,60,60,62,58,65.5,43,63.5);oval(53,75,6.5,4.6,"#e2707a",.1);oval(34,60,5,3,"#e88f77");oval(66,63,5,3,"#e88f77");g.restore();
};
// The card itself, for the close-up and for the hand that gets it.
export const stunt=(g:G,a:number,b:number,name:string)=>{
  g.fillStyle="#ffcb2e";g.fillRect(0,0,a,b);g.fillStyle=ink;g.fillRect(0,0,a,b*.19);sign(["STUNT CARD"],{bg:"",ink:"#ffcb2e",pad:.12})(g,a,b*.19);
  within(g,a*.05,b*.26,()=>{g.fillStyle="#fffaf0";g.fillRect(-a*.012,-a*.012,a*.4+a*.024,b*.66+a*.024);terrible(g,a*.4,b*.66)});
  within(g,a*.49,b*.27,()=>sign([name.toUpperCase()],{bg:"",ink,font:plainly,pad:.03,align:"left"})(g,a*.47,b*.2));g.fillStyle=ink;g.fillRect(a*.5,b*.48,a*.44,b*.007);
  // All of it lies left of where a thumb goes.
  within(g,a*.49,b*.49,()=>sign(["8 DRUMS","SOME CONES"],{bg:"",ink,font:type,pad:.06,align:"left"})(g,a*.28,b*.17));
  within(g,a*.73,b*.82,()=>{g.rotate(-.09);g.strokeStyle="#b3121d";g.lineWidth=b*.016;g.strokeRect(-a*.2,-b*.085,a*.4,b*.17);within(g,-a*.2,-b*.085,()=>sign(["CLEARED"],{bg:"",ink:"#b3121d",font:plainly,pad:.1})(g,a*.4,b*.17))})
};
// The yard behind Safe Enough, as a film crew left it. Drawn in the yard's own metres, whose x runs the other way.
const fronts:[name:string,wall:string,trim:string][]=[["BANK","#d8cdb4","#5b5344"],["SOUP","#c96a4a","#fff1d6"],["TOWN HALL","#e9e2cf","#1f6f73"],["TOYS","#6f9fc4","#fff7e8"],["HOTEL","#8a4b5c","#ffe2a0"],["PETS","#7fae7a","#fff7e8"],["CINEMA","#3a4368","#ffcf5a"],["BAKERY","#e6b65a","#7c2f34"]];
const house=([name,wall,trim]:typeof fronts[number]):Draw=>(g,w,h)=>{
  g.fillStyle=wall;g.fillRect(0,0,w,h);g.fillStyle="#00000014";for(let y=0;y<h;y+=h*.055)g.fillRect(0,y,w,h*.012);g.fillStyle=trim;g.fillRect(0,0,w,h*.05);g.fillRect(0,h*.62,w,h*.035);for(const x of [0,w*.965])g.fillRect(x,0,w*.035,h);
  // Every window has the same painted lamp in it, and nobody home.
  for(const y of [.1,.36])for(let i=0;i<3;i++){const x=w*(.12+i*.285);g.fillStyle=trim;g.fillRect(x-w*.012,h*y-w*.012,w*.214,h*.2+w*.024);const s=g.createLinearGradient(0,h*y,0,h*(y+.2));s.addColorStop(0,"#22344e");s.addColorStop(1,"#5d86a0");g.fillStyle=s;g.fillRect(x,h*y,w*.19,h*.2);g.fillStyle="#ffffff38";g.beginPath();g.moveTo(x,h*(y+.2));g.lineTo(x+w*.1,h*y);g.lineTo(x+w*.15,h*y);g.lineTo(x+w*.05,h*(y+.2));g.fill();g.fillStyle=trim;g.fillRect(x+w*.09,h*y,w*.012,h*.2)}
  within(g,w*.06,h*.665,()=>sign([name],{bg:trim,ink:wall,pad:.12})(g,w*.88,h*.1));
  g.fillStyle="#1d2430";g.fillRect(w*.08,h*.79,w*.42,h*.18);g.fillStyle="#ffffff30";g.fillRect(w*.1,h*.8,w*.12,h*.16);g.fillStyle="#3b2a24";g.fillRect(w*.62,h*.79,w*.22,h*.21);g.fillStyle="#d8b45a";g.fillRect(w*.79,h*.89,w*.02,w*.03);
};
// Port 510 from the sea on a very good morning. The last fifth is still a drawing.
const skyline:Draw=(g,w,h)=>{
  const s=g.createLinearGradient(0,0,0,h);s.addColorStop(0,"#2f7fa8");s.addColorStop(.55,"#9fd3cf");s.addColorStop(.78,"#ffd9a0");g.fillStyle=s;g.fillRect(0,0,w,h);const sea=h*.8;
  g.fillStyle="#fff3c4";g.beginPath();g.arc(w*.3,h*.52,h*.13,0,7);g.fill();g.fillStyle="#ffffff40";g.beginPath();g.arc(w*.3,h*.52,h*.2,0,7);g.fill();g.fillStyle="#fffaf0";for(const [x,y,r] of [[.1,.2,.07],[.15,.17,.1],[.2,.21,.07],[.52,.13,.06],[.56,.1,.09],[.61,.14,.06],[.42,.34,.05],[.45,.32,.06]]){g.beginPath();g.ellipse(w*x,h*y,h*r*1.9,h*r*.7,0,0,7);g.fill()}
  g.fillStyle="#6fa39a";g.beginPath();g.moveTo(0,sea);for(let i=0;i<=24;i++)g.lineTo(w*i/24,h*(.66-.07*Math.sin(i*.9)-.03*Math.sin(i*2.3)));g.lineTo(w,sea);g.fill();
  for(let i=0;i<30;i++){const x=w*(.03+i*.0325),q=h*(.12+((i*7)%11)*.021);g.fillStyle=["#c96a4a","#e9e2cf","#3f7f94","#e6b65a","#a9596a","#dfe9e4"][i*5%6];g.fillRect(x,sea-q,w*.03,q);g.fillStyle="#22344e90";for(let y=sea-q+h*.02;y<sea-h*.03;y+=h*.04)for(const k of [.005,.018])g.fillRect(x+w*k,y,w*.007,h*.02)}
  // The Crown, the lighthouse and a crane, so that nobody can mistake it.
  g.fillStyle="#f4e6bf";g.fillRect(w*.47,h*.2,w*.04,sea-h*.2);g.fillStyle="#ffc23d";g.beginPath();for(let i=0;i<=6;i++)g.lineTo(w*(.462+i*.0093),h*(i%2?.2:.1));g.lineTo(w*.518,h*.24);g.lineTo(w*.462,h*.24);g.fill();g.fillStyle="#22344e90";for(let y=.28;y<.78;y+=.05)g.fillRect(w*.474,h*y,w*.032,h*.022);
  for(let i=0;i<5;i++){g.fillStyle=i%2?"#c8372d":"#fffaf0";g.fillRect(w*(.095+i*.001),sea-h*(.09*(i+1)),w*(.022-i*.002),h*.09)}g.strokeStyle="#c8372d";g.lineWidth=h*.014;g.beginPath();g.moveTo(w*.66,sea);g.lineTo(w*.66,h*.36);g.lineTo(w*.74,h*.44);g.moveTo(w*.66,h*.44);g.lineTo(w*.63,h*.44);g.stroke();
  g.fillStyle="#2b7f92";g.fillRect(0,sea,w,h-sea);g.fillStyle="#ffffff50";for(let i=0;i<60;i++)g.fillRect(w*((i*37)%100)/100,sea+h*.02+(i*13%17)/17*h*.16,w*.018,h*.006);
  const bare=w*.8;g.fillStyle="#efe6d0";g.beginPath();g.moveTo(w,0);g.lineTo(bare,0);for(let i=0;i<=10;i++)g.lineTo(bare+Math.sin(i*2.7)*w*.018,h*i/10);g.lineTo(w,h);g.fill();
  g.strokeStyle="#7d7466";g.lineWidth=h*.006;for(let i=0;i<5;i++){const q=h*(.2+(i*3%4)*.06);g.strokeRect(w*(.835+i*.031),sea-q,w*.026,q)}g.beginPath();g.moveTo(w*.82,sea);g.lineTo(w,sea);g.stroke();within(g,w*.835,h*.2,()=>sign(["MORE SKY","THURSDAY"],{bg:"",ink:"#7d7466",font:brush,pad:.05})(g,w*.13,h*.2));
};
function course():Prop{
  const k=kit(),X=(x:number)=>-x,half=Math.PI/2;
  // Houses, one plank thick, down both sides. The left side of the street faces the right side, and neither can see its own back.
  const front=(x:number,z:number,yaw:number,w:number,h:number,i:number)=>k.put(X(x),0,z,yaw,()=>{
    k.k("wood").box(0,h/2,-.05,w,h,.08,ply);k.print(0,h/2,0,w,h,house(fronts[i%fronts.length]),{px:52,warm:.8});for(const u of [-w*.36,w*.36]){k.k("wood").box(u,h/2,-.13,.1,h-.1,.09,pine);k.rod([u,h*.72,-.16],[u,.04,-1.9],.05,pine,4);k.sandbag(u,-1.8,u)}
    if(i%3===1)k.print(0,h*.6,-.1,w*.6,h*.2,stencil("THIS IS THE BACK","#5a3d22"),{yaw:Math.PI,px:60});
  });
  for(let i=0;i<5;i++){front(34.4,4.4+i*8.6,half*1,7.4,5.2+(i*5%3)*.7,i);front(-34.4,6.4+i*8.4,-half,7.2,5+(i*7%3)*.8,i+4)}
  // The sky, on a frame, with somebody still painting it.
  const far=58.6,wide=50,tall=13;k.k("cloth").box(X(1),tall/2+.8,far+.06,wide,tall,.06,"#efe6d0");k.print(X(1),tall/2+.8,far,wide,tall,skyline,{yaw:Math.PI,px:28,warm:.8});
  for(const x of [-24.4,-8,8.6,26.4])k.truss([X(x),0,far+.6],[X(x),tall+1.4,far+.6],.5,steel);k.truss([X(-24.4),tall+1.1,far+.6],[X(26.4),tall+1.1,far+.6],.5,steel);
  k.k("wood");for(const x of [19.6,20.5])k.rod([X(x),0,far-2.4],[X(x),9.4,far-.15],.05,"#d8a63a",5);for(let i=1;i<17;i++)k.rod([X(19.6),i*.55,far-2.4+i*.132],[X(20.5),i*.55,far-2.4+i*.132],.03,"#d8a63a",4);
  for(const [x,c] of [[18.4,"#2f7fa8"],[17.9,"#ffd9a0"],[18.2,"#c96a4a"]] as const)k.k("plain").cylinder(X(x),.17,far-2.6+(x-18)*.7,.16,.34,c,12);
  // Lamps down both sides, looking in over the houses' shoulders, and two soft ones at the start.
  for(const [x,z] of [[-32.8,2.2],[-32.8,19],[-32.8,43],[32.8,1.4],[32.8,17.4],[32.8,42]]){const yaw=Math.atan2(X(0)-X(x),23-z);k.stand(X(x),z,4.6,dark,.7,false);k.head(X(x),4.9,z,yaw,.42,.36,"#fff0cf",dark,0)}
  for(const [x,z] of [[-22,-1.9],[-15,-1.9]]){k.stand(X(x),z,2.6,dark,.6);k.softbox(X(x),2.9,z,Math.atan2(X(-27)-X(x),6.5-z),.2,1.3,1,"#fff2d8",0)}
  // Mats on the rail wherever somebody has already gone straight on.
  const pad=(x:number,z:number,yaw:number,i:number)=>k.put(X(x),0,z,yaw,()=>{const c=["#2f62b8","#c8372d","#e6a92f"][i%3];k.k("cloth").put(0,.66,0,0,()=>k.pillow(2.5,1.32,.44,c,6),-.07);for(const y of [.36,.96])k.box(0,y,.235,2.4,.06,.02,"#17181c")});
  for(let i=0;i<4;i++)pad(31.5,14.4+i*2.6,half,i);for(let i=0;i<3;i++)pad(-31.5,21.4+i*2.6,-half,i+1);for(let i=0;i<4;i++)pad(12.4+i*2.6,45.5,Math.PI,i);for(let i=0;i<5;i++)pad(-24+i*2.6,45.5,Math.PI,i+2);
  k.tyres(X(-28.9),1.7,4,.36,0,"#1d1e22","#fff7e8");k.tyres(X(-28.1),1.6,5,.36);k.tyres(X(-27.3),1.7,4,.36,0,"#1d1e22","#c8372d");
  // The middle of it: a tower of lamps on a heap of cases, and somebody's idea of road markings.
  k.truss([X(-19),0,17.5],[X(-19),7.4,17.5],.7,steel);k.box(X(-19),7.5,17.5,2.6,.12,.9,dark);for(const [a,yaw] of [[-.9,-.7],[0,.4],[.9,2.4]] as const)k.head(X(-19)+a,8,17.5,yaw,.5,.4,"#fff0cf",dark,0);k.trunk(X(-20.2),0,17.4,1.1,.7,.8,.2,"#2b2f3a","BULBS");k.trunk(X(-17.8),0,17.8,1.1,.7,.8,-.3,"#5a4c36","MORE BULBS");k.trunk(X(-17.8),.7,17.8,.9,.5,.6,.1,"#2b2f3a","SNACKS");
  for(let i=0;i<9;i++)k.tape(X(-20.4),3+i*.82,2.6,.46,"#e9e4d6",0,.012);for(let i=0;i<9;i++)k.tape(X(17.6)+(i-4)*.8,25,.46,2.6,"#e9e4d6",-.35,.012);
  k.print(X(6.6),.013,31.5,13,3.4,(g,w,h)=>{g.globalAlpha=.5;sign(["MIND THE CONES"],{bg:"",ink:"#fffaf0",pad:.05})(g,w,h);g.globalAlpha=1},{yaw:Math.PI,pitch:-Math.PI/2,px:50});
  // Everything he left on the tar the last time somebody took this test.
  for(const [a,b] of [[2.55,3.4],[4.5,5.7],[6.2,7.1],[8.5,9.6]])for(const s of [-.78,.78])for(let t=a;t<b;t+=.05){const [x0,z0]=lane(t),[x1,z1]=lane(t+.05),dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz),out=1.1*Math.sin((t-a)/(b-a)*Math.PI);k.tape(X(x0+dx/2+dz/l*(s+out)),z0+dz/2-dx/l*(s+out),.2,l*1.1,s>0?"#40434f":"#464a57",Math.atan2(-dx,dz),.011)}
  // The camera's own railway along the near side, and three boards that have seen people like him before.
  for(const z of [-1.1,-1.9])k.k("chrome").rod([X(-26),.09,z],[X(26),.09,z],.035,"#aeb4bd",6);k.k("wood");for(let i=0;i<27;i++)k.box(X(-26+i*2),.03,-1.5,.16,.06,1.3,pine);
  const board=(x:number,w:number,lines:string[],bg:string,tint:string)=>{k.k("wood");for(const s of [-1,1])k.rod([X(x)+s*w*.4,0,-2.6],[X(x)+s*w*.4,3.2,-2.6],.05,pine,5);k.box(X(x),2.5,-2.55,w,1.5,.06,ply);k.print(X(x),2.5,-2.515,w-.06,1.44,sign(lines,{bg,ink:tint,edge:tint}),{px:150,warm:.8})};
  board(-9,4.2,["SLOW IN","TIDY OUT"],"#1f6f73","#fff7e8");board(4,4.6,["QUIET PLEASE","CONES RESTING"],"#ffc93c",ink);board(17,4.6,["ACTORS, PLEASE","USE THE BRAKE"],"#b3121d","#fff7e8");
  // Flags from lamp post to lamp post.
  const flags=(a:XYZ,b:XYZ,sag:number,n:number)=>{k.k("plain").hang(a,b,sag,.018,"#fffaf0",16);for(let i=0;i<n;i++){const t=(i+.5)/n,p=(u:number):XYZ=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u-sag*4*u*(1-u),a[2]+(b[2]-a[2])*u],l=p(t-.32/n),r=p(t+.32/n),m=p(t),d:XYZ=[m[0],m[1]-.85,m[2]],c=["#ff5a3c","#ffd23f","#1f9f9a","#fffaf0","#3a6fc4"][i%5];k.k("cloth").face([l,r,d],c);k.face([r,l,d],c)}};
  flags([X(-30.8),8.4,1],[X(30.8),8.4,1],1.3,40);flags([X(-30.8),8.4,45],[X(30.8),8.4,45],1.3,40);for(const x of [-30.8,30.8])flags([X(x),8.4,1],[X(x),8.4,45],1.2,28);flags([X(-30.8),8.6,1],[X(30.8),8.6,45],1.8,44);
  // Three examiners and what they think of him. `text` is a figure each.
  const marks=[-1.7,0,1.7],table=4.6;k.k("cloth").box(X(table),.42,47.7,5.6,.84,.9,"#24304a");k.print(X(5.7),.46,47.24,3.1,.5,sign(["EXAMINERS"],{bg:"",ink:"#ffd9a0",pad:.04}),{yaw:Math.PI,px:130});
  for(const x of marks){k.k("wood").box(X(table)+x,1.12,47.62,.96,.52,.04,ply);k.k("plain").box(X(table)+x,.86,47.7,.5,.04,.3,dark)}for(const x of [-2.5,2.4])k.k("plain").cylinder(X(table)+x,.92,47.85,.05,.16,cream,10,.06);
  k.chair(X(9.6),49.2,Math.PI,"KHAN","#7b1f26");
  return {kit:k,moves:true,screens:marks.map((x,i)=>({at:[[X(table)+x,1.12,47.595]] as XYZ[],w:.9,h:.46,yaw:Math.PI,px:[220,112] as [number,number],glow:.1,key:p=>p.text?.[i]??"-",draw:(g,w,h,p)=>sign([p.text?.[i]??"-"],{bg:"#fffaf0",ink,font:plainly,pad:.06})(g,w,h)}))};
}
// A camera on the end of a long arm, which looks wherever `t` says.
function crane():Prop{
  const k=kit(),arm=kit();k.k("plain").box(0,.34,0,2,.3,2,"#c8372d");k.k("rubber");for(const x of [-.85,.85])for(const z of [-.75,.75])k.put(x,.3,z,0,()=>k.cylinder(0,0,0,.3,.24,"#17181c",14),0,Math.PI/2);k.k("plain").cylinder(0,1.4,0,.2,1.9,dark,12);k.print(0,.36,1.01,1.7,.24,sign(["DO NOT CLIMB, STEVE"],{bg:"",ink:"#fffaf0",font:plainly,pad:.04}),{px:200});
  arm.put(0,2.5,0,0,()=>{arm.truss([0,0,-2.4],[0,0,6.4],.34,"#d9dde3",.03);arm.k("plain");for(const z of [-2.6,-2.25])arm.box(0,-.1,z,.8,.7,.28,"#23262e");arm.put(0,-.55,6.5,0,()=>{arm.k("plain").box(0,0,0,.3,.36,.6,"#25272d");arm.put(0,0,.4,0,()=>arm.cylinder(0,0,0,.1,.26,"#101116",14,.13),Math.PI/2);arm.rod([0,.15,0],[0,.6,0],.04,steel,6);arm.box(.17,.1,-.1,.02,.06,.06,"#ff3b30",0,220)},.3)},-.28);
  return {kit:k,moves:true,parts:[{kit:arm,pose:p=>({yaw:p.t})}]};
}
// A camera on a trolley, which runs beside him as far as the rails go.
function dolly():Prop{
  const k=kit();k.k("wood").box(0,.2,0,1.7,.08,1.1,ply);k.k("rubber");for(const x of [-.6,.6])for(const z of [-.4,.4])k.put(x,.12,z,0,()=>k.cylinder(0,0,0,.09,.07,"#17181c",12),Math.PI/2);k.k("chrome");for(const z of [-.48,.48])k.rod([.8,.24,z],[.8,1.05,z],.022,"#aeb4bd",5);k.rod([.8,1.05,-.48],[.8,1.05,.48],.024,"#aeb4bd",5);
  k.k("plain").cylinder(.2,.62,.1,.07,.8,dark,10);k.put(.2,1.28,.12,0,()=>{k.k("plain").box(0,0,0,.24,.3,.52,"#25272d");k.box(0,.24,-.08,.1,.2,.42,"#17181c");k.put(0,0,.34,0,()=>k.cylinder(0,0,0,.09,.22,"#101116",14,.11),Math.PI/2);k.box(0,.02,-.3,.1,.1,.12,"#c8372d");k.put(0,.1,.46,0,()=>k.quad([-.2,0,0],[.2,0,0],[.23,.05,.16],[-.23,.05,.16],"#17181c"))},.06);k.k("chrome").rod([.2,1.2,-.1],[.36,1.02,-.5],.014,steel,5);
  return {kit:k,moves:true};
}
export const lesson:Record<string,()=>Prop>={bays,ninth,photos,mat,twin,course,dolly,crane,...Object.fromEntries([...load.map((_,i)=>["drum"+i,()=>drum(i)] as const),...tints.map((_,i)=>["cloud"+i,()=>cloud(i)] as const),...plates.map((_,i)=>["plate"+i,()=>plate(i)] as const)])};
