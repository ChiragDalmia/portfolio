import type { Pose } from "../../../city/story";
import type { Puff } from "../particles";
import { stuff,type Paint,type XYZ } from "../../../city/mesh";
import { Kit,amber,cream,dark,pine,ply,red,steel,tan } from "./kit";
import { corners } from "./corners";
import { lesson } from "./lesson";
import { autograph,billed,board,broadcast,brush,car,diamond,digits,footage,hazard,khan,ledger,plainly,sign,signs,stencil,tour,type,within,type Draw } from "./print";
import { rays,torch as beam } from "../../../city/reels/watch";

// Every set the crew builds, drawn to the numbers in city/sets.ts. Each stands at its own middle, front along +z.
export type Part={kit:Kit;at?:XYZ;yaw?:number;thin?:boolean;
  // Thin things cast no shadow. Where it is now: tip and turn about its own hinge, how far up, or whether it is there at all.
  pose?:(p:Pose,time:number)=>{pitch?:number;yaw?:number;roll?:number;y?:number;show?:boolean}};
// A picture that changes. It is only drawn again when its key does.
export type Screen={at:XYZ[];w:number;h:number;px:[number,number];glow:number;light?:boolean;yaw?:number;pitch?:number;twin?:number;key:(p:Pose,time:number)=>string|number;draw:(g:CanvasRenderingContext2D,w:number,h:number,p:Pose,time:number)=>void};
export type Prop={kit:Kit;parts?:Part[];screens?:Screen[];
  // It goes places, so its shadow is drawn every frame and nothing on it is textured by where it stands.
  moves?:boolean;
  // Smoke, so many puffs a second from here, and what is different about it.
  puffs?:{at:XYZ;rate:number;as?:Partial<Puff>}[]};
const kit=()=>new Kit();
const paper="#f4efe0",brick="#8f4a3a";

function lot():Prop{
  const k=kit(),front=-3.5;
  // Four fronts of a street that does not exist. Real windows, painted plywood, nothing behind.
  const flat=(x:number,w:number,h:number,kind:"brick"|"plaster"|"tile",color:Paint)=>{
    k.k(kind).box(x,h/2,front,w,h,.08,color);k.k("wood").box(x,h/2,front-.06,w-.02,h-.02,.04,ply);
    for(let i=0;i<=Math.round(w/1.2);i++)k.box(x-w/2+.05+i*(w-.1)/Math.round(w/1.2),h/2,front-.14,.07,h-.1,.1,pine);for(const y of [.1,h*.5,h-.1])k.box(x,y,front-.14,w,.09,.1,pine);
  };
  const glass=(x:number,y:number,w:number,h:number,seed:number,style=1)=>k.window([[x-w/2,y-h/2,front+.06],[x+w/2,y-h/2,front+.06],[x+w/2,y+h/2,front+.06],[x-w/2,y+h/2,front+.06]],w,h,seed,style);
  const shop=(x:number,w:number,theme:number,h=2.3)=>k.window([[x-w/2,.45,front+.06],[x+w/2,.45,front+.06],[x+w/2,.45+h,front+.06],[x-w/2,.45+h,front+.06]],w,h,0,36+theme,stuff.shop);
  flat(-5.4,6.2,6,"brick",brick);for(const [i,x] of [-7.4,-5.4,-3.4].entries()){glass(x,4.6,1.1,1.6,20+i*37);k.k("concrete").box(x,3.72,front+.1,1.35,.12,.2,"#b9ad99");k.box(x,5.48,front+.08,1.35,.16,.14,"#b9ad99")}
  shop(-6.8,2.5,1);k.k("wood").box(-4.1,1.25,front+.07,1.1,2.5,.08,"#28463f");k.k("plain").box(-3.7,1.2,front+.13,.05,.3,.05,"#d8b45a");k.k("concrete").box(-5.4,5.92,front+.14,6.4,.2,.36,"#a89c88");k.box(-5.4,2.98,front+.12,6.2,.34,.2,"#6f3a2e");
  k.print(-6.1,2.98,front+.225,3.6,.3,sign(["THE LAST RESORT"],{bg:"",ink:"#ffe3a6",pad:.02}),{glow:.9});
  // The hotel sign hangs out over the street, on real chain.
  k.k("plain").box(-2.75,4.3,front+.5,.14,2.7,.62,"#251a33");for(const s of [0,1])k.print(-2.75+(s?.075:-.075),4.3,front+.5,.56,2.6,sign(["H","O","T","E","L"],{bg:"",ink:"#ff7fb2",pad:.03}),{yaw:s?Math.PI/2:-Math.PI/2,glow:1.7});
  for(const y of [3.1,5.5])k.rod([-2.75,y,front],[-2.75,y,front+.8],.025,steel,5);
  flat(-.2,4.2,4.7,"plaster","#6f8f8a");shop(-.9,2.1,2,2);k.k("wood").box(1,1.2,front+.07,1,2.4,.08,"#7c2f34");glass(1,1.75,.7,.9,3,1);k.k("plaster").box(-.2,4.62,front+.12,4.4,.22,.32,"#53706c");
  for(let i=0;i<8;i++)k.k("cloth").quad([-2+i*.52,2.62,front+.05],[-2+i*.52,2.38,front+1],[-1.48+i*.52,2.38,front+1],[-1.48+i*.52,2.62,front+.05],i%2?"#efe6d0":"#a93a36");
  k.print(-.2,3.5,front+.05,3.3,.75,sign(["NO SLEEP CAFE"],{bg:"#2a3d3b",ink:"#ffe9bd",edge:"#ffe9bd"}),{glow:.55});
  // Barber pole.
  k.k("plain");for(let i=0;i<7;i++)k.cylinder(1.72,1.5+i*.13,front+.2,.075,.13,["#f4efe4","#c8372d","#f4efe4","#2c5aa8"][i%4],10,.075,60);for(const y of [1.38,2.42])k.cylinder(1.72,y,front+.2,.1,.09,"#d5d9de",10);
  flat(3.1,2.4,5.2,"plaster","#20222c");k.print(3.1,2.6,front+.045,2.36,5.1,(g,w,h)=>{const s=g.createLinearGradient(0,0,0,h);s.addColorStop(0,"#0c1330");s.addColorStop(.6,"#27315e");s.addColorStop(1,"#4a3a52");g.fillStyle=s;g.fillRect(0,0,w,h);
    // A painted alley: two walls that run away to a lit door.
    g.fillStyle="#3b2a2c";g.beginPath();g.moveTo(0,0);g.lineTo(w*.36,h*.36);g.lineTo(w*.36,h*.8);g.lineTo(0,h);g.fill();g.fillStyle="#2c2230";g.beginPath();g.moveTo(w,0);g.lineTo(w*.66,h*.36);g.lineTo(w*.66,h*.8);g.lineTo(w,h);g.fill();g.fillStyle="#15161d";g.beginPath();g.moveTo(0,h);g.lineTo(w*.36,h*.8);g.lineTo(w*.66,h*.8);g.lineTo(w,h);g.fill();
    g.fillStyle="#ffcf7a";g.fillRect(w*.45,h*.66,w*.12,h*.14);g.globalAlpha=.25;g.beginPath();g.moveTo(w*.45,h*.8);g.lineTo(w*.57,h*.8);g.lineTo(w*.8,h);g.lineTo(w*.25,h);g.fill();g.globalAlpha=1;g.fillStyle="#e7e9f5";g.beginPath();g.arc(w*.52,h*.17,w*.09,0,7);g.fill();g.strokeStyle="#10121b";g.lineWidth=3;for(let i=0;i<4;i++){g.beginPath();g.moveTo(0,h*(.2+i*.1));g.quadraticCurveTo(w/2,h*(.27+i*.09),w,h*(.18+i*.1));g.stroke()}},{warm:.8,px:110});
  flat(8.1,7.7,5.4,"tile","#d9cdb4");k.k("plain").box(8.1,3.05,front+.16,7.8,.5,.3,"#7b1f26");k.box(8.1,3.32,front+.3,7.8,.05,.06,"#ff6a4d",0,200);k.box(8.1,2.78,front+.3,7.8,.05,.06,"#ff6a4d",0,200);
  k.print(8.1,3.05,front+.32,5.4,.4,sign(["OPEN ALL NIGHT, MOST NIGHTS"],{bg:"",ink:"#fff0c8",pad:.02}),{glow:1.1});shop(6.4,3.4,0,2.05);shop(10.6,2.1,3,2.05);k.k("wood").box(8.95,1.25,front+.07,1,2.5,.08,"#7b1f26");glass(8.95,1.7,.7,1.2,9,2);for(const [i,x] of [5.4,7.2,9,10.8].entries())glass(x,4.35,1.05,1.2,70+i*41);k.k("plaster").box(8.1,5.35,front+.14,7.9,.2,.36,"#b3a488");
  k.k("concrete").box(1.75,.09,front+.35,20.6,.18,.62,"#8d8f95");
  // Behind: braces, sandbags, and an honest label.
  for(let i=0;i<8;i++){const x=-8+i*2.79;k.k("wood").rod([x,3.9,front-.16],[x,.05,-5.1],.045,pine,4);k.rod([x,1.6,front-.16],[x,.05,-5.1],.03,pine,4);k.sandbag(x,-5.05,i,i%3?"#3a3f4c":"#5a4c36")}
  k.print(-5.4,3.4,front-.21,4.6,1.1,stencil("NOT A REAL HOTEL","#3b2f24"),{yaw:Math.PI,px:90});k.print(8,3.4,front-.21,5,1,stencil("STREET B  /  THIS SIDE OUT","#3b2f24"),{yaw:Math.PI,px:90});
  // Two towers carry the rain, and the pipes run right across the picture.
  for(const x of [-10,13.2]){
    k.truss([x,.05,-2.5],[x,7.4,-2.5],.5);k.truss([x,7.15,-3.1],[x,7.15,2.3],.36);k.k("plain").box(x,.06,-2.5,1.5,.08,1.5,"#4a4f5a");for(const [a,b] of [[-.6,-.6],[.6,-.6],[-.6,.6],[.6,.6]])k.sandbag(x+a,-2.5+b,a*b*3);
    k.k("plain");k.rod([x,7.3,-3],[x+(x<0?-2.6:2.6),.1,-4.6],.012,"#c9ced6",3);k.rod([x,7.3,2.2],[x+(x<0?-2.4:2.4),.1,3.6],.012,"#c9ced6",3);
    // Fire hose up the leg.
    k.k("cloth").run([[x+.32,.05,-2],[x+.34,2.4,-2.15],[x+.31,5,-2.15],[x+.3,7,-2.2]],.055,"#b84a34",6);
  }
  for(const z of [-.5,1.9]){for(let i=0;i<8;i++){const a=-10+i*2.9,sag=(t:number)=>7.05-Math.sin(t*Math.PI)*.22;k.k("plain").rod([a,sag(i/8),z],[a+2.9,sag((i+1)/8),z],.045,"#b46a3c",7);k.cylinder(a+1.45,sag((i+.5)/8)-.09,z,.05,.12,"#d9b36a",7,.03);k.cylinder(a+2.9,sag((i+1)/8),z,.07,.12,"#8a4f2c",7)}}
  k.lead([[-10,-1.9],[-11.4,-4.6],[-7.5,-6.6],[-5.2,-8]],"#b84a34",.05);k.lead([[13.2,-1.9],[12.8,-5.8],[2,-6.6],[-2.6,-8]],"#b84a34",.05);
  // The water cart and the generator that nobody can hear over.
  k.put(-4,.0,-8.2,0,()=>{k.k("plain").box(0,.42,0,2.8,.12,1.4,dark);k.box(-.55,1.05,0,1.6,1.15,1.25,"#c9582c");for(let i=0;i<6;i++)k.box(-1.36,.75+i*.13,0,.03,.05,1,"#7e3518");k.put(.85,1,0,0,()=>k.cylinder(0,0,0,.52,1.15,"#5d87a8",14),Math.PI/2);for(const s of [-1,1])for(const x of [-.9,.9])k.put(x,.3,s*.72,0,()=>k.cylinder(0,0,0,.3,.16,"#17181c",12),Math.PI/2);k.print(-.55,1.1,.64,1.4,.5,stencil("LOUD","#fff"),{px:120});k.print(-.55,1.1,-.64,1.4,.5,stencil("LOUD","#fff"),{px:120,yaw:Math.PI})});
  // The moon. It is on a stand.
  k.stand(-20,4.7,7.4,dark,1.1);k.sandbag(-20.9,4.5);k.sandbag(-19.4,5.4,2);k.k("plain");
  for(let i=0;i<6;i++)for(let j=0;j<14;j++){const at=(u:number,v:number):XYZ=>{const a=v/14*Math.PI*2,b=(u/6-.5)*Math.PI;return [-20+Math.cos(b)*Math.sin(a)*1.35,8.4+Math.sin(b)*1.05,4.7+Math.cos(b)*Math.cos(a)*1.35]};k.quad(at(i,j),at(i,j+1),at(i+1,j+1),at(i+1,j),"#d6e6ff",1,i===2?165:240)}
  k.cylinder(-20,7.34,4.7,.2,.2,dark,8);k.lamp(-18.5,7,2.5,2.2);k.lamp(-15,6,0,1.6);k.lead([[-20,5],[-14,5.6],[-9,5.7],[-3,5.4]]);
  k.softbox(-5.2,3.5,-1.95,.5,.45,1.5,1.1,"#cfe2ff",1.1);k.stand(-5.6,-2.35,3.3);
  k.head(30,4.6,4.5,-1.95,.32,.42,"#e6f0ff",dark,1.6);k.stand(30,4.5,4.1,dark,.8);k.k("cloth").quad([27.6,3,3.2],[27.9,3,4.9],[27.9,5,4.9],[27.6,5,3.2],"#eef1f6");k.stand(27.75,4.05,3.1);
  k.lamp(12,5,.5,1.8);k.lamp(4,5,.5,1.6);
  // Track, a dolly with a camera on it, and marks where it stops.
  k.k("wood");for(let i=0;i<13;i++)k.box(1.2+i,.03,3.5,.18,.05,1.25,pine);k.k("chrome");for(const z of [3.1,3.9])k.rod([.8,.09,z],[13.6,.09,z],.035,"#c9ced6",6);
  k.put(3,.1,3.5,Math.PI,()=>{k.k("plain").box(0,.2,0,1.55,.09,.95,"#20232b");for(const a of [-.62,.62])for(const b of [-.4,.4])k.put(a,.09,b,0,()=>k.cylinder(0,0,0,.09,.06,"#d5d9de",10),Math.PI/2);k.run([[-.75,.25,.3],[-.95,1.05,.36],[-.95,1.05,-.36],[-.75,.25,-.3]],.022,steel,5);k.cylinder(0,.7,0,.09,1,"#343944",10);k.cylinder(0,1.24,0,.16,.1,steel,10);lens(k,0,1.5,0,.12);k.box(.5,.42,0,.36,.36,.36,"#4a4f5a")});
  for(const x of [2,8,12.4])k.tape(x,2.75,.4,.05,"#ff5a3c",Math.PI/2);
  // The crane leans over the bonnet.
  k.put(-9.6,0,4.4,1.86,()=>{k.k("plain").box(0,.4,0,1.4,.16,1.9,"#20232b");for(const a of [-.7,.7])for(const b of [-.7,.7])k.put(a,.24,b,0,()=>k.cylinder(0,0,0,.24,.2,"#17181c",12),0,Math.PI/2);k.cylinder(0,1.05,0,.16,1.2,"#c9582c",10);k.box(0,1.75,0,.4,.3,.5,"#20232b");
    k.put(0,1.85,0,0,()=>{k.truss([0,0,-2.4],[0,0,11],.34,"#c9ced6",.026);k.k("plain");for(let i=0;i<4;i++)k.box(0,-.05,-2.55-i*.14,.62,.62,.12,"#3a3f4c");k.rod([0,.75,0],[0,.18,10.6],.012,steel,3);k.rod([0,.75,0],[0,.18,-2.3],.012,steel,3);k.rod([0,0,0],[0,.8,0],.03,steel,5);
      k.put(0,-.35,11,.55,()=>{k.k("plain").rod([0,.4,0],[0,-.1,0],.04,dark,6);lens(k,0,-.3,0,.42)})},-.26)});
  // Video village: a tent, three screens, a kettle.
  k.put(28.6,0,-4.6,0,()=>{const u=2.2,v=1.6;k.k("plain");for(const a of [-u,u])for(const b of [-v,v]){k.rod([a,0,b],[a,2.35,b],.032,"#d5d9de",6);k.sandbag(a,b)}
    k.k("cloth");const top:XYZ=[0,3.3,0],c:XYZ[]=[[-u,2.35,v],[u,2.35,v],[u,2.35,-v],[-u,2.35,-v]];for(let i=0;i<4;i++){const a=c[i],b=c[(i+1)%4];k.face([a,b,top],i%2?"#22262f":"#2b303b");k.quad([a[0],2.08,a[2]],[b[0],2.08,b[2]],b,a,"#1b1e26")}k.quad([-u,.1,-v],[u,.1,-v],[u,2.35,-v],[-u,2.35,-v],"#1b1e26");k.quad([u,.1,v],[u,.1,-v],[u,2.35,-v],[u,2.35,v],"#22262f");
    k.print(0,2.215,v+.01,3.6,.22,sign(["VIDEO VILLAGE. POPULATION: OPINIONS."],{bg:"",ink:cream,font:plainly,pad:.02}),{px:210,warm:.8});
    k.k("wood").box(0,.8,-.4,3.2,.05,.75,"#6d5136");k.k("plain");for(const a of [-1.45,1.45])for(const b of [-.7,-.1])k.rod([a,0,b],[a,.8,b],.025,steel,5);
    k.monitor(-.95,1.15,-.45,.18,-.06,.8,(g,w,h)=>footage(g,w,h,0));k.monitor(.02,1.2,-.5,0,-.06,.95,(g,w,h)=>footage(g,w,h,1));k.monitor(.98,1.15,-.45,-.18,-.06,.72,(g,w,h)=>footage(g,w,h,2));
    k.k("plain").cylinder(-1.45,.91,-.2,.05,.13,"#e8551f",8,.06);k.cylinder(1.4,.9,-.15,.045,.12,"#f1e8d2",8,.05);k.box(.5,.84,-.12,.3,.015,.22,paper);k.box(0,2.2,.1,1.6,.05,.06,"#ffe2b0",0,200);k.lamp(0,2,.7,1.1)});
  k.lead([[27.4,-3],[24.4,-4.4],[20,-4.6],[13.4,-3.4]]);
  // Chairs. Khan's is the only one that has been ironed.
  k.chair(20,3,Math.PI/2,"KHAN","#7b1f26");k.chair(27.6,-2.55,Math.PI,"DIRECTOR","#1b1d24",dark,.25);k.chair(29.2,-2.5,Math.PI+.3,"HIS UNCLE");k.chair(22.6,-2.6,.4,"STUNTS","#2b4a6b");k.chair(6,4.7,2.7,"NOT A CHAIR","#4a4f5a");
  // Effects drums, all empty, all labelled.
  const marks:Draw[]=[diamond("#f08a24","bang","1"),diamond("#d63a2e","fire","3"),diamond("#58a55c","smoke","2"),diamond("#4a86c8","drop","4","#fff")];
  for(const [i,x,z,c] of [[0,16.3,-2.9,"#c8372d"],[1,17.1,-3.1,"#e0a72c"],[2,17.9,-2.75,"#2c5aa8"],[3,18.75,-3,"#c8372d"],[1,17.5,-2.4,"#8b919c"]] as [number,number,number,string][]){k.drum(x,z,c);k.print(x,.47,z+.3,.5,.5,marks[i],{px:240,warm:.7})}
  k.drum(17.5,-2.95,"#e0a72c",.8,.27,.89);k.print(17.5,1.33,-2.67,.44,.44,diamond("#d63a2e","fire","3"),{px:240,warm:.7});
  k.put(15.4,0,-2.3,.35,()=>{k.k("plain").run([[-.28,0,.1],[0,1,0],[.28,0,.1]],.014,"#e8551f",4);k.run([[-.28,0,-.3],[0,1,0],[.28,0,-.3]],.014,"#e8551f",4);k.print(0,.55,.09,.5,.62,sign(["EFFECTS","ALL EMPTY","PROBABLY"],{bg:"#f2b21b",ink:"#17181c",font:plainly,sizes:[1,1.2,.8]}),{px:300,pitch:-.2})});
  // The call sheet has one line on it.
  k.put(-5.3,0,-2.5,.45,()=>{k.k("wood");for(const s of [-.5,.5])k.rod([s,0,.14],[s*.8,1.95,0],.03,pine,4);k.rod([0,0,-.6],[0,1.8,0],.026,pine,4);k.box(0,1.2,.07,1.12,1.36,.04,"#5b4229");k.print(0,1.2,.095,.98,1.24,(g,w,h)=>{g.fillStyle=paper;g.fillRect(0,0,w,h);g.fillStyle="#17181c";g.textAlign="left";g.textBaseline="middle";const t=(s:string,y:number,px:number,font=type,x=.08)=>{g.font=font.replace("@",String(px));g.fillText(s,w*x,y,w*(.92-x))};t("CALL SHEET",h*.09,h*.085,plainly);t("Day 41 of 30",h*.17,h*.05);g.fillRect(w*.08,h*.215,w*.84,3);[["CAST",billed()+", KHAN"],["WEATHER","OURS"],["LUNCH","NO"]].forEach(([a,b],i)=>{t(a,h*(.28+i*.06),h*.045);t(b,h*(.28+i*.06),h*.045,type,.4)});g.fillStyle="#fff3a8";g.fillRect(w*.05,h*.47,w*.9,h*.3);g.fillStyle="#b3231b";t("DRIVE WHEN",h*.55,h*.1,plainly);t("KHAN GETS IN.",h*.68,h*.1,plainly);g.strokeStyle="#c9c0a8";g.lineWidth=2;for(let i=0;i<3;i++){g.beginPath();g.moveTo(w*.08,h*(.84+i*.05));g.lineTo(w*.92,h*(.84+i*.05));g.stroke()}},{px:420,warm:.9});
    for(const [x,y] of [[-.46,1.79],[.46,1.79]])k.k("plain").put(x,y,.1,0,()=>k.disc(0,0,0,.05,.05,red,8),Math.PI/2);k.lamp(0,2,1.2,.7);k.k("plain").rod([0,1.95,0],[0,2.12,.3],.014,dark,4);k.box(0,2.12,.32,.5,.05,.08,"#ffe2b0",0,220)});
  // Trunks, an apple box or two, cones, and tape for everybody's toes.
  k.trunk(24.6,0,-3.2,1.2,.8,.7,.05,"#2b2f3a","CAMERA A");k.trunk(24.5,.82,-3.25,.8,.42,.55,-.1,"#6b2a2a","SNACKS");k.trunk(-11.6,0,-3.8,1.1,.7,.7,.3,"#2b4a6b","RAIN");k.trunk(10.6,0,4.7,.9,.55,.6,.1,"#2b2f3a","LENSES");
  k.k("wood");for(const [x,z,y,a] of [[21.6,4.2,.1,.2],[21.6,4.2,.3,.32],[-1.2,4.9,.1,1]])k.put(x,y,z,a,()=>k.box(0,0,0,.5,.19,.3,ply));
  for(const x of [-14.6,24])k.cone(x,4.4);k.cone(-13.6,-2.4);k.cone(21,-2.2,.9);
  const mark=(x:number,z:number,c:string,yaw:number)=>{k.tape(x,z,.5,.06,c,yaw);k.put(x,0,z,yaw,()=>k.tape(0,.17,.06,.3,c))};
  mark(-2,-1,"#ffd23c",0);mark(20,3,"#ff5a8a",Math.PI/2);mark(26,3,"#5ad0ff",0);for(const [x,z] of [[7.7,-1.15],[12.3,-1.15],[7.7,1.15],[12.3,1.15]]){k.tape(x,z,.34,.06,"#f4f1e6");k.tape(x+(x<10?-.14:.14),z+(z<0?.12:-.12),.06,.3,"#f4f1e6")}
  // Cables, and the yellow ramps where the car has to cross them.
  k.lead([[-5.6,-2.1],[-6.6,.2],[-6.2,3],[-3,5.4]]);k.lead([[3,4.2],[1,5.2],[-3,5.4],[-3.4,2.2],[-3.2,-2.8],[-4,-7.4]]);k.lead([[30,4.8],[22,5.5],[13,5.4],[3,5.3]]);
  for(const z of [-.9,0,.9])k.put(-6.45,0,z,0,()=>{k.k("plain");k.quad([-.32,.005,.44],[0,.07,.44],[0,.07,-.44],[-.32,.005,-.44],"#17181c");k.quad([0,.07,.44],[.32,.005,.44],[.32,.005,-.44],[0,.07,-.44],"#17181c");k.quad([-.07,.075,.44],[.07,.075,.44],[.07,.075,-.44],[-.07,.075,-.44],"#f2b21b")});
  for(const z of [-.9,0,.9])k.put(-3.3,0,z,0,()=>{k.k("plain");k.quad([-.32,.005,.44],[0,.07,.44],[0,.07,-.44],[-.32,.005,-.44],"#17181c");k.quad([0,.07,.44],[.32,.005,.44],[.32,.005,-.44],[0,.07,-.44],"#17181c");k.quad([-.07,.075,.44],[.07,.075,.44],[.07,.075,-.44],[-.07,.075,-.44],"#f2b21b")});
  // The rain itself. The streaks fall one gap and start again, so a few hundred of them never stop.
  // Whatever would fall between the car and a lens looking in through its windscreen is a part of its own, and t turns it off.
  const rain=kit(),close=kit(),gap=1.75;for(const r of [rain,close])r.k("plain");for(let i=0;i<360;i++){const x=-9.6+i*.618034%1*22.4,z=-1.9+i*.754878%1*4.6,o=i*.381966%1*gap,lean=Math.sin(i*2.1)*.03;for(let n=-1;n<4;n++){const y=o+n*gap;if(y<5.3)(x>7.6?close:rain).rod([x+lean*(7-y),y,z],[x+lean*(7-y-.34),y+.34,z],.0026,"#9db4d6",3,55)}}
  return {kit:k,parts:[{kit:rain,thin:true,pose:(p,t)=>({y:gap*(1-t*5.2%1),show:p.on})},{kit:close,thin:true,pose:(p,t)=>({y:gap*(1-t*5.2%1),show:p.on&&p.t<.5})}]};
}
// A film camera seen from outside: body, magazine, lens, matte box, finder.
function lens(k:Kit,x:number,y:number,z:number,drop:number){
  k.put(x,y,z,0,()=>{k.k("plain").box(0,0,-.05,.2,.24,.46,"#17191f");k.put(0,.24,-.12,0,()=>k.cylinder(0,0,0,.15,.13,"#262a33",12),0,Math.PI/2);k.put(0,.24,-.34,0,()=>k.cylinder(0,0,0,.13,.13,"#262a33",12),0,Math.PI/2);k.put(0,.02,.28,0,()=>{k.cylinder(0,0,0,.075,.24,"#2d323d",12);k.cylinder(0,.05,0,.082,.03,steel,12)},Math.PI/2);
    k.box(0,.02,.42,.3,.22,.04,"#101216");for(const s of [-1,1])k.quad([s*.15,-.1,.42],[s*.2,-.13,.6],[s*.2,.17,.6],[s*.15,.13,.42],"#101216");k.quad([-.15,.13,.42],[.15,.13,.42],[.2,.2,.62],[-.2,.2,.62],"#101216");k.k("glass").put(0,.02,.445,0,()=>k.disc(0,0,0,.13,.13,"#23304f",12),Math.PI/2);
    k.k("plain").box(.16,.05,-.18,.1,.08,.2,"#17191f");k.box(.16,.08,-.3,.08,.08,.08,"#e0452e",0,220);k.rod([0,-.12,0],[0,-.12-drop*.5,0],.04,steel,6);k.box(0,-.15,0,.24,.05,.34,steel)});
}
// One supermarket trolley: a wire basket on a wire frame. Its handle is at the origin and it points along +z.
function trolley(k:Kit,z:number,flap="#c8372d"){
  k.put(0,0,z,0,()=>{const w=.26,c="#c3c9d2",r=.008;k.k("plain");
    // Basket, wider at the top, longer at the front.
    const at=(u:number,t:number,h:number):XYZ=>[u*(w-.05*(1-h)),.5+h*.44,.06+.04*(1-h)+t*(.82-.12*(1-h))];
    for(const h of [0,.33,.66,1])k.run([at(-1,0,h),at(-1,1,h),at(1,1,h),at(1,0,h),at(-1,0,h)],h===1?.013:r,c,3);
    for(let i=0;i<=8;i++){for(const u of [-1,1])k.rod(at(u,i/8,0),at(u,i/8,1),r*.8,c,3);k.rod(at(-1,i/8,0),at(1,i/8,0),r*.8,c,3)}
    for(let i=1;i<6;i++){const u=i/3-1;k.rod(at(u,1,0),at(u,1,1),r*.8,c,3);k.rod(at(u,0,0),at(u,1,0),r*.8,c,3)}
    // The lower frame narrows to the front so that the next one fits.
    k.run([[-.27,.12,-.02],[-.27,.94,-.04]],.014,c,4);k.run([[.27,.12,-.02],[.27,.94,-.04]],.014,c,4);k.run([[-.27,.16,-.02],[-.18,.16,.74],[.18,.16,.74],[.27,.16,-.02]],.014,c,4);for(const s of [-1,1])k.rod([s*.2,.16,.5],[s*.21,.5,.12],.012,c,4);
    k.rod([-.29,.95,-.04],[.29,.95,-.04],.02,flap,7);k.box(0,.9,.045,.42,.13,.012,flap);
    for(const [a,b] of [[-.27,-.02],[.27,-.02],[-.18,.72],[.18,.72]]){k.box(a,.12,b,.04,.09,.05,steel);k.put(a,.055,b-.02,0,()=>k.cylinder(0,0,0,.055,.03,"#17181c",9),0,Math.PI/2)}});
}
function carts():Prop{const k=kit();for(let i=0;i<6;i++)trolley(k,.72+i*.33,["#c8372d","#c8372d","#1f7f7c","#c8372d","#c8372d","#d99a22"][i]);k.k("cloth").run([[-.2,.9,.74],[0,.84,1.5],[.2,.9,2.3]],.012,"#e0a72c",4);return {kit:k,moves:true}}
function cart():Prop{const k=kit();trolley(k,-.42);k.print(0,.9,-.36,.38,.1,sign(["LEFT FRONT WHEEL: NO"],{bg:"#f1e8d2",ink:"#17181c",font:plainly,pad:.05}),{px:600,yaw:Math.PI});
  // One lonely melon.
  k.k("plain").put(.03,.66,.1,.4,()=>k.pillow(.2,.2,.28,"#3d7a3a"));return {kit:k,moves:true}}
// Somebody's birthday, tied to a trolley: high enough to be seen over the roof of a car.
function balloons():Prop{
  const k=kit(),round=[[0,.04],[.14,.37],[.34,.47],[.54,.46],[.74,.37],[.9,.2],[.99,0]];k.k("plain");
  for(const [i,color] of ["#ff4a3d","#ffd23f","#2fb8ff","#ff6fae","#7bd84a","#ff8a1f","#f4efe0"].entries()){
    const a=i*.9,x=i?Math.sin(a)*.95:0,z=i?Math.cos(a)*.95:0,y=i?2.2+(i%3)*.55:3.4;k.rod([0,.95,.36],[x,y,z],.008,"#e9e4d6",3);
    for(let n=1;n<round.length;n++){const [u,r]=round[n-1],[v,top]=round[n];k.cylinder(x,y+(u+v)*.57,z,r,(v-u)*1.14,color,14,top)}
  }
  return {kit:k,moves:true};
}

function yard():Prop{
  const k=kit(),wall:Paint="#7d8b86",x0=35.5,x1=40.8,n=-12.4,s=-3.6;
  // The office: two long walls and a tin roof. Open at both ends, because the doors were stolen, and then the form for the doors.
  const panel=(x:number,z:number,w:number,d:number,y=1.45,h=2.9)=>k.k("ribbed").box(x,y,z,w,h,d,wall);
  panel(x0,-8,.14,8.8);panel(x1,-10.9,.14,3);panel(x1,-5.1,.14,3);panel(x1,-8,.14,2.8,.55,1.1);panel(x1,-8,.14,2.8,2.62,.56);panel(36.9,n,2.8,.14);panel(36.1,s,1.2,.14);panel(40.1,s,1.4,.14);panel(38.9,n,1.2,.14,2.72,.36);panel(38,s,2.7,.14,2.72,.36);
  k.k("wood").box(38.15,.03,-8,5.3,.06,8.8,"#6a5644");k.k("ribbed").box(38.15,2.96,-8,5.9,.1,9.5,"#5b6460",0,0,true);for(const z of [-12.7,-3.3])k.k("metal").box(38.15,2.92,z,5.9,.18,.06,"#3f4643");
  k.k("plain");for(const z of [-9.4,-8,-6.6])k.box(x1,1.72,z,.2,1.25,.07,"#d8d2c2");for(const y of [1.1,2.33])k.box(x1,y,-8,.22,.07,2.9,"#d8d2c2");for(let i=0;i<9;i++)k.put(x1-.12,2.25-i*.1,-8,0,()=>k.box(0,0,0,.012,.09,2.7,"#c9c2ae"),0,.5);
  // Plastic strips, tied to one side.
  k.k("plain");for(let i=0;i<5;i++)k.quad([36.75+i*.07,.1,s+.1],[36.85+i*.07,.1,s+.12],[36.84+i*.09,2.5,s+.1],[36.74+i*.09,2.5,s+.09],"#a9bcc0",.9+i*.04);
  // The table: forms in three trays, one lamp, one stamp, one cold coffee.
  k.k("wood").box(36.15,.79,-8,1.05,.06,2.2,"#8a6340");k.k("metal");for(const a of [-.45,.45])for(const b of [-1,1])k.box(36.15+a,.38,-8+b,.05,.76,.05,"#3c4048");
  const form=(name:string,who:string):Draw=>(g,w,h)=>{g.fillStyle=paper;g.fillRect(0,0,w,h);g.fillStyle="#17181c";g.textBaseline="middle";g.textAlign="center";g.font=plainly.replace("@",String(h*.09));g.fillText("WRECK FORM",w/2,h*.1);g.font=type.replace("@",String(h*.055));g.fillText(name,w/2,h*.2,w*.86);g.fillStyle="#9a927e";for(let i=0;i<6;i++)g.fillRect(w*.1,h*(.29+i*.07),w*(.8-(i*7%3)*.12),h*.016);g.fillStyle="#17181c";g.font=type.replace("@",String(h*.05));g.textAlign="left";g.fillText("SIGNED",w*.1,h*.79);autograph(g,who,w*.6,h*.88,h*.13,"#1f3f9a",-.06,2);g.save();g.translate(w*.74,h*.62);g.rotate(-.25);g.strokeStyle=g.fillStyle="#c8372d";g.lineWidth=h*.012;g.strokeRect(-w*.2,-h*.05,w*.4,h*.1);g.font=plainly.replace("@",String(h*.075));g.textAlign="center";g.fillText("WRECKED",0,h*.005);g.restore()};
  for(const [i,z,who,name] of [[0,-7.3,"Khan","YELLOW TAXI"],[1,-7.75,"Khan","BLUE HATCH"],[2,-8.2,"Khan","PINK CONVERTIBLE"]] as [number,number,string,string][])k.put(36.32,.825,z,Math.PI/2+.12*(i-1),()=>{k.k("plain").box(0,.012,0,.3,.024,.42,"#e4dcc6");k.print(0,.03,0,.3,.42,form(name,who),{pitch:-Math.PI/2,px:900,warm:.9})});
  k.k("plain").box(35.85,.9,-8.8,.3,.16,.4,"#3c4048");k.box(35.85,.99,-8.8,.26,.02,.36,paper);k.cylinder(36.4,.88,-8.85,.045,.12,"#c8372d",8);k.cylinder(36.45,.87,-7.0,.035,.04,"#6d2020",8);k.cylinder(36.45,.93,-7.0,.022,.09,pine,8);
  k.run([[35.75,.82,-7],[35.75,1.25,-7],[36.1,1.42,-7.35]],.014,"#2f7a4c",5);k.put(36.12,1.4,-7.38,.6,()=>k.cylinder(0,0,0,.13,.14,"#2f7a4c",10,.05),.3);k.put(36.12,1.325,-7.38,0,()=>k.disc(0,0,0,.2,.2,"#ffe2a0",10,240),Math.PI);k.lamp(36.6,1.6,-7.4,1.2);
  k.k("metal").box(36,.68,-11.4,.7,1.34,1.2,"#5d6a62");for(const b of [-.3,.3])for(let i=0;i<4;i++)k.k("plain").box(36.36,.2+i*.33,-11.4+b,.02,.29,.55,i===2&&b>0?"#77857c":"#4f5b54");k.trunk(36,1.36,-11.5,.5,.3,.36,.1,"#8a6f4e","LOST");
  k.k("wood").box(40.35,.8,-6.4,.66,.06,1.8,"#8a6340");k.k("metal");for(const b of [-.8,.8])k.box(40.35,.38,-6.4+b,.6,.76,.05,"#3c4048");k.monitor(40.5,1.12,-6.6,-Math.PI/2,-.05,.5,ledger);k.chair(39.4,-6.3,Math.PI/2,"NIGHT","#3c4048",dark);
  k.k("plain").box(38.15,2.86,-8,.12,.05,2.4,"#fff0cc",0,200,true);k.lamp(38,2.6,-8,1.5);
  k.print(x0+.085,1.75,-10.2,1.5,1,(g,w,h)=>{g.fillStyle="#a9835a";g.fillRect(0,0,w,h);for(const [x,y,a,c] of [[.2,.35,-.05,paper],[.5,.4,.04,"#f5e08a"],[.8,.33,.02,paper],[.32,.75,.03,"#cfe3ee"],[.68,.74,-.04,paper]] as [number,number,number,string][]){g.save();g.translate(w*x,h*y);g.rotate(a);g.fillStyle=c;g.fillRect(-w*.12,-h*.16,w*.24,h*.32);g.fillStyle="#8b8474";for(let i=0;i<4;i++)g.fillRect(-w*.09,-h*.1+i*h*.06,w*(.17-(i%2)*.05),h*.016);g.fillStyle=red;g.beginPath();g.arc(0,-h*.13,h*.022,0,7);g.fill();g.restore()}},{yaw:Math.PI/2,px:200});
  k.print(38,2.72,s+.09,2.3,.3,sign(["OFFICE. KNOCK LOUDLY."],{bg:"#e8dfc6",ink:"#17181c",font:plainly}),{px:200,warm:.8});
  // Chain-link along the street, with two ways in that nobody has got round to mending.
  const mesh=(z0:number,z1:number)=>{const m=Math.round((z1-z0)/2.6),w=(z1-z0)/m,x=42.4;k.k("plain");for(let i=0;i<=m;i++){k.rod([x,0,z0+i*w],[x,2.35,z0+i*w],.035,"#7f8790",6);k.rod([x,2.35,z0+i*w],[x+.28,2.62,z0+i*w],.02,"#7f8790",4)}for(const y of [.06,2.32])k.rod([x,y,z0],[x,y,z1],.022,"#7f8790",4);
    const c=.38;for(let z=z0-2.26;z<z1;z+=c)for(const f of [1,-1]){const at=(t:number):XYZ=>[x,f>0?.06+t*2.26:2.32-t*2.26,z+t*2.26],a=Math.max(0,(z0-z)/2.26),b=Math.min(1,(z1-z)/2.26);if(b>a)k.rod(at(a),at(b),.006,"#a3aab3",3)}for(const [y,o] of [[2.44,.1],[2.54,.2],[2.62,.28]])k.rod([x+o,y,z0],[x+o,y,z1],.007,"#8b8f97",3)};
  mesh(-20,11);mesh(15,31);
  // The flap somebody bent back, and the sign that explains it.
  k.k("plain");for(let i=0;i<7;i++){k.rod([42.4,.06+i*.34,11],[43.1+Math.sin(i)*.05,.3+i*.26,11.5+i*.05],.006,"#a3aab3",3);k.rod([42.4,.06+i*.3,11],[43.05,1.9-i*.24,11.6],.006,"#a3aab3",3)}
  k.print(42.45,1.6,8.6,1.5,.9,sign(["PORT 510 CARGO","NO ENTRY","(ENTRY AT BACK)"],{bg:"#f1e8d2",ink:"#b3231b",font:plainly,edge:"#b3231b",sizes:[.7,1.3,.7]}),{yaw:Math.PI/2,px:170});
  // Tyres, some in the way and some doing a job.
  k.tyres(26,6,6);k.tyres(26.8,6.7,5);k.tyres(26.1,7.4,6);k.tyres(26.7,8.4,3);k.put(27.4,.34,7.7,.3,()=>k.tyres(0,0,1),1.35);k.tyres(33.2,1.6,2);k.tyres(-9.4,-2,3);
  // Floodlight mast. It is aimed at the one gap you want to use.
  k.truss([22.5,.3,-4],[22.5,9,-4],.42,"#8b919c",.03);k.k("concrete").box(22.5,.25,-4,1.2,.5,1.2,"#83858a");k.k("plain").box(22.5,9.05,-4,2.6,.1,.12,dark);for(let i=0;i<4;i++)k.head(21.5+i*.67,9.35,-3.95,1.1-i*.12,.42,.24,"#fff3da",dark,0);k.put(22.5,8.4,-4,Math.PI*.8,()=>k.head(0,0,.35,0,.5,.24,"#fff3da",dark,0));
  k.lamp(31,6,.3,1.5);k.lamp(36,5,.8,1.5);k.lamp(25,6,-2,1.2);k.lamp(4,4,0,1.4);k.lamp(13.5,9,1,8);
  k.k("plain").box(22.9,1.1,-3.72,.4,.6,.22,"#6d7a72");k.lead([[22.9,-3.5],[30,-2.2],[34.8,-3.2]]);k.lead([[22.3,-3.4],[12,-2],[2,-3.4],[-3.6,-3]]);
  // The hoist, with a car on it that is missing exactly one bolt.
  k.k("plain");for(const x of [-7.15,-3.85]){k.box(x,1.5,-3.5,.34,3,.4,"#2c5aa8");k.box(x,.04,-3.5,.7,.08,.9,"#1d3f78");for(const z of [-1.2,1.2])k.put(x,1.42,-3.5,0,()=>k.box(x<-5?.6:-.6,0,z*.7,1.1,.1,.12,"#f2b21b",x<-5?-z*.45:z*.45))}k.box(-5.5,3.06,-3.5,3.6,.14,.3,"#2c5aa8");k.print(-5.5,3.06,-3.34,1.6,.13,stencil("MAX LOAD: ASK","#fff"),{px:420});
  k.put(-5.5,1.75,-3.5,0,()=>{shell(k,"#b9462f");k.k("plain").rod([0,-.05,-.4],[0,-.4,-.5],.02,"#17181c",4)});
  // Under it: a pan, a creeper, a lamp in a cage. Beside it: the red chest, open at the drawer with nothing in it.
  k.k("plain").disc(-5.5,.05,-3.9,.8,.8,"#0c0d10",12);k.cylinder(-5.5,.03,-3.9,.42,.06,"#4a4f5a",12);k.box(-6.1,.1,-2.6,.5,.05,1.1,"#c8372d");
  k.put(-2.2,0,-5.2,.1,()=>{k.k("plain").box(0,.55,0,1,.9,.46,"#b3231b");for(let i=0;i<5;i++)k.box(0,.24+i*.17,.24+(i===3?.16:0),.9,.14,i===3?.3:.02,i===3?"#7e1812":"#c8372d");for(let i=0;i<5;i++)k.box(0,.28+i*.17,.26+(i===3?.3:0),.5,.018,.02,steel);k.box(0,1.02,0,1.04,.04,.5,"#4a4f5a");for(const a of [-.4,.4])k.cylinder(a,.06,.15,.055,.05,"#17181c",8);k.box(-.2,1.08,0,.3,.07,.14,steel,.4);k.rod([.1,1.06,.1],[.42,1.06,-.08],.016,steel,5)});
  k.stand(-1.4,-1.6,1.9,"#f2b21b",.5,false);k.put(-1.4,2,-1.6,-2.2,()=>{k.k("plain").box(0,0,0,.5,.34,.12,"#f2b21b");k.quad([-.2,-.13,.065],[.2,-.13,.065],[.2,.13,.065],[-.2,.13,.065],"#fff3da",1,240);k.lamp(0,0,1,1.3)});
  k.lead([[-1.4,-1.4],[2,-2.6],[6,-2.4]],"#e8551f",.016);
  // Three owners' cars nobody was meant to find.
  k.shrouded(-12,-22,0,"#5f86b8",1);k.shrouded(-8.6,-22,.02,"#a39a78",2,"#e0a72c");k.shrouded(-5.2,-22,-.02,"#c07a45",3);
  k.print(-8.6,.72,-19.68,.62,.26,sign(["TAXI, YELLOW"],{bg:paper,ink:"#17181c",font:type}),{px:420});
  // Oil and rain in the low places.
  for(const [x,z,w,d,a] of [[37.6,1,3,1.7,.3],[31,-1.6,3.6,1.6,-.2],[12,3.6,4.4,2.2,.5],[-1,1.6,3,1.5,.1],[19,-14,3.6,2,.8],[-9,-15,4,1.8,-.3]])k.put(x,.012,z,a,()=>{k.k("glass");k.face(Array.from({length:14},(_,i)=>{const t=i/14*Math.PI*2,q=1+Math.sin(t*3+x)*.16+Math.sin(t*5+z)*.08;return [Math.sin(t)*w/2*q,0,Math.cos(t)*d/2*q] as XYZ}),"#141a26")});
  // Pallets and drums along the way in.
  for(const [x,z,c] of [[30.4,9.4,3],[41.2,6,2]])for(let i=0;i<c;i++)k.put(x,i*.15,z,i*.06,()=>{k.k("wood");for(let j=0;j<5;j++)k.box(-.48+j*.24,.125,0,.17,.03,1.15,pine);for(const a of [-.5,0,.5])k.box(0,.06,a,1.1,.09,.1,tan)});
  k.drum(31.2,8.2,"#2c5aa8");k.drum(31.7,8.9,"#c9582c");k.drum(34.4,-1.8,"#8b919c");
  return {kit:k};
}
// A plain little car body on four empty hubs, for when somebody has the wheels.
function shell(k:Kit,color:Paint){
  k.k("coat");const side:[number,number][]=[[-2.05,.05],[-2.1,.55],[-1.95,.72],[-1.15,.78],[-.6,1.22],[.55,1.22],[1.1,.78],[1.95,.68],[2.12,.5],[2.05,.05]],w=.85;
  for(let i=1;i<side.length;i++){const [z0,y0]=side[i-1],[z1,y1]=side[i],u=(y:number)=>y>.8?w*.8:w;k.quad([-u(y0),y0,z0],[-u(y1),y1,z1],[u(y1),y1,z1],[u(y0),y0,z0],i===4||i===6?"#20262f":color)}
  for(const s of [-1,1]){k.quad([s*w,.05,-2.05],[s*w,.05,2.05],[s*w,.72,1.95],[s*w,.74,-1.95],color);k.quad([s*w,.74,-1.15],[s*w,.74,1.1],[s*w*.8,1.22,.55],[s*w*.8,1.22,-.6],"#20262f");k.k("plain").box(s*w,.34,0,.02,.02,3.4,"#7d2f20");k.box(s*w*.99,.1,0,.05,.12,2.2,"#3a3f4c");k.k("coat")}
  k.quad([-w,.05,-2.05],[w,.05,-2.05],[w,.05,2.05],[-w,.05,2.05],"#2a2d35");k.k("plain").box(0,.0,.2,.18,.1,3,"#4a4f5a");k.box(0,.02,1.35,1.5,.09,.12,"#4a4f5a");k.box(0,.02,-1.35,1.5,.09,.12,"#4a4f5a");for(const a of [-1,1])for(const z of [-1.35,1.35])k.put(a*.84,.05,z,0,()=>{k.cylinder(0,0,0,.17,.06,"#8b919c",12);k.cylinder(0,a*-.03,0,.06,.1,"#4a4f5a",8)},0,Math.PI/2);
  for(const s of [-.58,.58]){k.put(s,.5,2.14,0,()=>k.disc(0,0,0,.24,.2,"#e8ecf2",10),Math.PI/2);k.box(s,.5,-2.12,.3,.12,.03,"#c8372d")}
}
function tarps():Prop{const k=kit();k.shrouded(-3.2,0,.01,"#a39a78",4);k.shrouded(0,0,-.02,"#5f86b8",5,"#2f7a4c");k.shrouded(3.2,0,.02,"#c07a45",6);for(const [x,s] of [[-3.2,"NOT A WAGON"],[0,"SCRAP (SHINY)"],[3.2,"MISC."]] as [number,string][])k.print(x,.74,2.4,.7,.24,sign([s],{bg:paper,ink:"#17181c",font:type}),{px:380});return {kit:k}}

const hull:[number,number][]=[[-4.2,17],[4.2,17],[5,15.6],[5,-15.8],[4,-17],[-4,-17],[-5,-15.8],[-5,15.6]];
function ferry():Prop{
  const k=kit(),D=1.3,white="#e9e4d6",blue="#24405e",m=hull.length;k.k("plain");
  const band=(y0:number,s0:number,y1:number,s1:number,c:Paint,glow=0)=>hull.forEach(([x,z],i)=>{const [a,b]=hull[(i+1)%m];if(!(i===0&&y1>D+.01))k.quad([x*s0,y0,z*s0],[a*s0,y0,b*s0],[a*s1,y1,b*s1],[x*s1,y1,z*s1],c,1,glow)});
  band(-1.4,.9,.12,.985,"#8f2f26");band(.12,.985,.26,.99,white);band(.26,.99,D-.06,1,blue);band(D-.06,1.012,D+.08,1.012,"#17181c");band(D+.08,1,2.45,1.004,white);
  // Inside of the bulwark, its rail and the holes the sea leaves by.
  hull.forEach(([x,z],i)=>{const [a,b]=hull[(i+1)%m];if(i===0)return;k.quad([a*.965,D,b*.985],[x*.965,D,z*.985],[x*.965,2.45,z*.985],[a*.965,2.45,b*.985],"#cfc9b8");k.quad([x*1.01,2.46,z*1.005],[a*1.01,2.46,b*1.005],[a*.955,2.46,b*.98],[x*.955,2.46,z*.98],"#8d5a35")});
  for(const s of [-1,1]){for(let z=-13;z<=14;z+=3){k.box(s*4.825,D+.14,z,.02,.2,.9,"#17181c");k.box(s*4.7,D+.6,z+1.5,.22,1.12,.09,"#bdb7a6")}for(let i=0;i<7;i++)k.put(s*5.08,.55,-13+i*4.3,0,()=>{k.k("rubber").cylinder(0,0,0,.42,.2,"#1d1e22",12);k.k("plain").cylinder(0,0,0,.2,.22,"#0c0d10",10)},0,Math.PI/2)}
  // The deck, its lanes and a bed for each car.
  k.quad([-4.8,D+.005,15.6],[4.8,D+.005,15.6],[4.8,D+.005,-16.6],[-4.8,D+.005,-16.6],"#56615c");k.quad([-4.1,D+.005,16.95],[4.1,D+.005,16.95],[4.8,D+.005,15.6],[-4.8,D+.005,15.6],"#56615c");
  for(const x of [-1.48,1.48])for(let z=-6;z<16;z+=1.6)k.box(x,D+.012,z,.09,.01,.9,"#e8dfc6");
  [13.2,7.6,2,-3.6].forEach((z,i)=>[-2.95,0,2.95].forEach((x,j)=>{const n=i*3+j+1;for(const s of [-1,1]){k.box(x+s*1.1,D+.012,z-2.35,.4,.01,.08,"#e8dfc6");k.box(x+s*1.1,D+.012,z+2.35,.4,.01,.08,"#e8dfc6");for(const b of [-1.7,1.7]){k.cylinder(x+s*1.3,D+.03,z+b,.09,.04,"#8b919c",8);k.rod([x+s*1.3,D+.05,z+b],[x+s*1.24,D+.03,z+b+.34],.02,"#c9ced6",4)}}
    // Lashings, hooked on and waiting.
    for(const s of [-1,1])k.run([[x+s*1.3,D+.05,z-1.7],[x+s*1.15,D+.03,z-1.2],[x+s*1.34,D+.03,z-.8],[x+s*1.1,D+.03,z-.5]],.022,s>0?"#e8551f":"#c9a227",4);
    k.print(x,D+.016,z-1.9,.8,.6,stencil(String(n),"#e8dfc6"),{pitch:-Math.PI/2,px:110})}));
  k.print(0,D+.016,16.2,7,.7,hazard(),{pitch:-Math.PI/2,px:80});
  // Superstructure: two legs, a bridge deck over the cars, and the wheelhouse on top.
  for(const s of [-1,1]){k.box(s*4.55,3.2,-12,.5,3.9,8,white);for(const z of [-14.6,-9.6])k.box(s*4.28,2.35,z,.05,1.9,.8,blue);k.box(s*4.28,3.05,-12.1,.06,.5,1.5,"#c8372d");k.print(s*4.24,3.05,-12.1,1.4,.42,sign(["FIRE HOSE"],{bg:"",ink:"#fff",font:plainly}),{yaw:-s*Math.PI/2,px:160})}
  k.box(0,5.35,-12,9.8,.5,8.2,white,0,0,true);k.box(0,5.35,-7.88,9.8,.44,.06,blue);k.box(0,5.62,-12,9.8,.04,8.2,"#6f7a72");for(const x of [-3,0,3])for(const z of [-9.4,-13.6]){k.box(x,5.07,z,.9,.06,.2,"#fff0cc",0,220,true)}k.lamp(0,4.6,-9,1.2);
  k.print(0,5.35,-7.84,6.4,.36,sign(["HONEST MARGARET"],{bg:"",ink:"#f4efe2",pad:.02}),{px:160,warm:.9});
  const rail=(points:XYZ[])=>{for(const y of [.55,1.05])k.run(points.map(([a,b,c])=>[a,b+y,c] as XYZ),.022,"#d5d9de",4);for(let i=1;i<points.length;i++){const [a,b]=[points[i-1],points[i]],n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[2]-a[2])/1.3));for(let j=0;j<=n;j++){const t=j/n,x=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t;k.rod([x,a[1],z],[x,a[1]+1.05,z],.02,"#d5d9de",4)}}};
  rail([[-4.8,5.62,-16],[-4.8,5.62,-8],[4.8,5.62,-8],[4.8,5.62,-16],[-4.8,5.62,-16]]);
  // Wheelhouse, with a raked front and warm light behind the glass.
  k.put(0,5.62,-11.4,0,()=>{const w=3.3,d=2.2,h=2.7;k.box(0,.5,0,w*2,1,d*2,white);k.box(0,.98,0,w*2+.06,.1,d*2+.06,blue);
    const lo=[[-w,d],[w,d],[w,-d],[-w,-d]],hi=[[-w,d+.4],[w,d+.4],[w,-d],[-w,-d]];for(let i=0;i<4;i++){const a=lo[i],b=lo[(i+1)%4],c=hi[(i+1)%4],e=hi[i],n=i%2?3:5;k.k("glass").quad([a[0]*.99,1.02,a[1]*.985],[b[0]*.99,1.02,b[1]*.985],[c[0]*.99,2.2,c[1]*.985],[e[0]*.99,2.2,e[1]*.985],"#c79a52",1,i===2?0:64);k.k("plain");for(let j=0;j<=n;j++){const t=j/n;k.rod([a[0]+(b[0]-a[0])*t,1,a[1]+(b[1]-a[1])*t],[e[0]+(c[0]-e[0])*t,2.24,e[1]+(c[1]-e[1])*t],.05,white,4)}}
    k.box(0,h-.3,.15,w*2+.5,.34,d*2+1,white,0,0,true);k.box(0,h-.12,.15,w*2+.62,.06,d*2+1.12,"#c8372d");
    // Wheel, a mug and a plant can be made out from the quay.
    k.put(0,1.25,1.5,Math.PI,()=>{for(let i=0;i<10;i++){const a=i/10*Math.PI*2,b=(i+1)/10*Math.PI*2;k.rod([Math.sin(a)*.4,Math.cos(a)*.4,0],[Math.sin(b)*.4,Math.cos(b)*.4,0],.025,pine,4)}});
    k.rod([0,h-.1,-.6],[0,h+3,-.6],.07,white,8);k.rod([-1.3,h+1.9,-.6],[1.3,h+1.9,-.6],.035,white,5);k.cylinder(0,h+3.05,-.6,.12,.18,"#fff4d8",8,.1,240);k.cylinder(1.3,h+2,-.6,.08,.16,"#ff3a28",8,.08,240);k.box(0,h+1.2,-.3,.9,.12,.2,"#d5d9de");
    for(const s of [-1,1]){k.put(s*2.6,h+.25,1.7,0,()=>k.head(0,0,0,s*.15,.22,.2,"#fff3da",dark,0));k.box(s*(w+.4),1.6,1.2,.25,.3,.4,s>0?"#ff3a28":"#2fe08a",0,240);k.rod([s*2.8,h,-1.8],[s*2.8,h+2.4,-1.8],.012,"#d5d9de",3)}
    k.cylinder(-1.6,h+.12,1.6,.1,.5,"#d9b36a",8,.18)});
  k.lamp(0,5,-4,1.6);k.lamp(0,5,4,1.3);k.lamp(0,4.5,12,1.2);
  // The funnel wears the harbour's number.
  k.cylinder(2.6,7.2,-14.7,.75,3.2,"#c8372d",16,.62);k.cylinder(2.6,7.9,-14.7,.72,.7,white,16,.69);k.cylinder(2.6,8.83,-14.7,.68,.22,"#17181c",16,.66);k.cylinder(2.35,9.1,-14.7,.13,.6,"#3a3f4c",8);k.cylinder(2.85,9.05,-14.7,.1,.5,"#3a3f4c",8);for(const f of [0,1])k.print(2.6,7.9,-14.7+(f?-.74:.74),.9,.5,sign(["510"],{bg:"",ink:"#c8372d"}),{yaw:f?Math.PI:0,px:180});
  // Rafts, rings, a ladder and the ship's one plant.
  for(const s of [-1,1])for(const z of [-15.2,-13.7])k.put(-3.9*s+(s<0?-.1:0),6.05,z,Math.PI/2,()=>{if(s>0||z>-14){k.cylinder(0,0,0,.36,1.1,"#efece2",12);k.cylinder(0,0,0,.375,.1,"#c8372d",12)}},0,Math.PI/2);
  for(const [x,z,a] of [[-4.27,-9,Math.PI/2],[4.27,-9,-Math.PI/2],[-3.6,-7.78,0]] as [number,number,number][])k.put(x,x===-3.6?6.2:4.2,z,a,()=>{for(let i=0;i<12;i++){const b=i/12*Math.PI*2,c=(i+1)/12*Math.PI*2;k.rod([Math.sin(b)*.3,Math.cos(b)*.3,0],[Math.sin(c)*.3,Math.cos(c)*.3,0],.06,i%3?"#e8551f":"#f4efe4",6)}});
  for(let i=0;i<10;i++)k.rod([3.7,1.6+i*.4,-8.1],[4.2,1.6+i*.4,-8.1],.018,"#d5d9de",4);for(const x of [3.7,4.2])k.rod([x,1.3,-8.1],[x,6.6,-8.1],.022,"#d5d9de",4);
  // Freight nobody asked about, chained down under the bridge.
  k.trunk(-2.2,D,-14.4,2,1.6,1.5,.03,"#6d5136","SPARE FAIRNESS");k.trunk(.3,D,-14.6,1.6,1.1,1.2,-.05,"#3f5a4c","ANCHOVIES");k.trunk(.2,D+1.12,-14.6,1,.7,.9,.12,"#5b3a3a","MISC.");k.k("plain").run([[-3.4,D+.05,-13.5],[-2.6,D+1.66,-13.7],[-1.6,D+1.66,-15.1],[-1,D+.05,-15.4]],.025,"#c9a227",4);
  // Bow gear: two posts for the ramp's cables, bitts and a coil of rope.
  for(const s of [-1,1]){k.box(s*3.75,3.1,16.6,.34,3.6,.34,blue);k.box(s*3.75,4.98,16.7,.44,.2,.6,"#f2b21b");k.cylinder(s*4.3,D+.28,13.9,.12,.5,"#17181c",8);k.cylinder(s*4.3,D+.28,13.4,.12,.5,"#17181c",8);k.put(s*3.75,5.2,16.6,0,()=>k.cylinder(0,0,0,.1,.2,amber,8,.1,240));for(let i=0;i<4;i++)k.disc(s*4.35,D+.03+i*.05,11.9,.75-i*.05,.75-i*.05,i%2?"#c7a566":"#b8965a",12)}
  k.print(5.045,1.86,11,7.4,.78,sign(["HONEST MARGARET"],{bg:"",ink:blue,pad:.02}),{yaw:Math.PI/2,px:130});k.print(-5.045,1.86,11,7.4,.78,sign(["HONEST MARGARET"],{bg:"",ink:blue,pad:.02}),{yaw:-Math.PI/2,px:130});
  k.print(0,1.86,-17.1,5.4,.9,sign(["HONEST MARGARET","PORT 510"],{bg:"",ink:blue,pad:.02,sizes:[1,.55]}),{yaw:Math.PI,px:130});
  const r=kit();r.k("plain").box(0,.0,2.45,6.2,.16,4.9,"#5d6761",0,0,true);for(let i=0;i<9;i++)r.box(0,.09,.35+i*.53,5.8,.03,.08,"#454d49");for(const s of [-1,1]){r.box(s*3.02,.14,2.45,.14,.26,4.9,"#f2b21b");r.box(s*1.6,-.16,2.4,.16,.2,4.5,"#3a413d")}for(const z of [.8,2.4,4])r.box(0,-.15,z,6,.18,.14,"#3a413d");
  r.print(0,.105,4.55,5.9,.55,hazard(),{pitch:-Math.PI/2,px:80});r.print(0,-.26,2.5,4.6,1.5,sign(["MIND THE GAP","WE DO"],{bg:"",ink:"#e8dfc6",font:plainly,sizes:[1,.6]}),{pitch:Math.PI/2,px:120});for(const s of [-1,1])r.box(s*2.6,.02,4.92,.5,.14,.2,"#1d1e22");
  return {kit:k,moves:true,parts:[{kit:r,at:[0,1.26,16.95],pose:p=>({pitch:-(1-Math.min(1,Math.max(0,p.t)))*1.48})}],puffs:[{at:[2.35,9.5,-14.7],rate:9}]};
}
function light(n:number):Prop{
  const k=kit();k.k("plain");k.cylinder(0,-.25,0,1.15,1.3,"#d99a22",16,1.3);k.cylinder(0,.5,0,1.3,.2,"#17181c",16);k.cylinder(0,.72,0,1.1,.28,"#d99a22",16,.75);k.disc(0,.87,0,1.5,1.5,"#b98218",16);
  for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4,b=a+Math.PI/2,at=(t:number,q:number):XYZ=>[Math.sin(q)*(.85-.4*t),.85+t*2.7,Math.cos(q)*(.85-.4*t)];k.rod(at(0,a),at(1,a),.055,"#d99a22",6);for(const t of [0,.36,.72]){k.rod(at(t,a),at(t+.28,b),.026,"#b98218",4);k.rod(at(t+.28,a),at(t+.28,b),.03,"#b98218",4)}}
  k.cylinder(0,3.6,0,.72,.1,"#17181c",14);k.cylinder(0,4.98,0,.62,.14,"#17181c",14);k.cylinder(0,5.14,0,.4,.2,"#d99a22",12,.1);k.rod([0,5.2,0],[0,5.75,0],.025,"#17181c",4);for(let i=0;i<4;i++){const a=i*Math.PI/2;k.rod([Math.sin(a)*.58,3.6,Math.cos(a)*.58],[Math.sin(a)*.58,4.95,Math.cos(a)*.58],.03,"#17181c",5)}
  // A number on every side, and a rail to hold while you argue with it.
  for(let i=0;i<4;i++)k.put(0,0,0,i*Math.PI/2,()=>{k.k("plain").box(0,2.05,.62,.96,.96,.05,"#17181c");k.print(0,2.05,.65,.86,.86,sign([String(n+1)],{bg:"#f1e8d2",ink:"#17181c",pad:.02}),{px:130,warm:1.2})});
  for(let i=0;i<10;i++){const a=i/10*Math.PI*2,b=(i+1)/10*Math.PI*2;k.k("plain").rod([Math.sin(a)*1.2,1.3,Math.cos(a)*1.2],[Math.sin(b)*1.2,1.3,Math.cos(b)*1.2],.03,"#d5d9de",4);if(i%2)k.rod([Math.sin(a)*1.2,.55,Math.cos(a)*1.2],[Math.sin(a)*1.2,1.3,Math.cos(a)*1.2],.025,"#d5d9de",4)}
  const lamp=(hold:boolean)=>{const l=kit();l.k("plain");if(!hold){l.cylinder(0,3.92,0,.5,.52,"#ffb02a",14,.5,250);l.cylinder(0,4.55,0,.5,.62,"#8ff03c",14,.5,250)}else l.cylinder(0,4.28,0,.5,1.24,"#ff2a1a",14,.5,250);
    for(let i=0;i<4;i++)l.put(0,0,0,i*Math.PI/2,()=>{l.k("plain").box(0,3.05,.74,1.5,.62,.05,"#101216");l.print(0,3.05,.77,1.4,.54,sign([hold?"HOLD":"GO"],{bg:"",ink:hold?"#ff4a36":"#a8f04a",pad:.04}),{glow:2.4,px:150})});return l};
  return {kit:k,moves:true,parts:[{kit:lamp(false),pose:p=>({show:!p.on})},{kit:lamp(true),pose:p=>({show:p.on})}]};
}

function grid():Prop{
  const k=kit(),H=8.6,ink="#17181c";
  for(const s of [-1,1]){k.truss([s*11.3,.1,0],[s*11.3,H+1.2,0],.85,"#c9ced6",.045);k.k("concrete").box(s*11.3,.2,0,1.5,.5,1.8,"#83858a");for(const z of [-1.6,1.6])k.k("plain").rod([s*11.3,3.4,0],[s*11.3,.1,z],.03,steel,5);k.k("cloth").box(s*11.3,2.3,0,1,3.2,1,"#7b1f26");for(const f of [0,1])k.print(s*11.3,2.3,f?-.51:.51,.92,3.1,sign(["5","1","0"],{bg:"",ink:"#ffe08a"}),{yaw:f?Math.PI:0,glow:.35,px:110})}
  k.truss([-11.8,H,0],[11.8,H,0],.85,"#c9ced6",.045);
  // The name both ways, and a sheet of light under it.
  k.k("plain").box(0,H+1.15,0,13,1.2,.3,ink);for(const f of [0,1]){k.print(0,H+1.15,f?.16:-.16,12.6,1.06,sign(["PORT 510 GRAND PRIX"],{bg:"",ink:"#ffe08a",pad:.03}),{yaw:f?0:Math.PI,glow:1.5,px:110});for(let i=0;i<10;i++)k.k("plain").box(-6.2+i*1.38,H+1.85,f?.12:-.12,.12,.12,.12,"#fff0cc",0,230)}
  k.box(0,H-1.05,0,4.2,1.25,.35,ink);k.print(0,H-2.05,-.19,3.6,.5,sign(["PASSENGERS PLEASE HOLD ON"],{bg:ink,ink:cream,font:plainly}),{yaw:Math.PI,px:130,glow:.4});for(const s of [-1.9,1.9])k.rod([s,H-.4,0],[s,H-1.7,0],.04,steel,5);
  for(const s of [-1,1]){k.box(s*6,H-2,0,5.3,3.1,.36,ink);k.box(s*6,H-3.57,0,5.3,.06,.4,steel);for(const a of [-2.2,2.2])k.rod([s*6+a,H-.5,0],[s*6+a,H+.2,0],.04,steel,5);for(const a of [-1.8,0,1.8])k.lamp(s*6+a,5.5,-2.5,.9)}
  for(const s of [-1,1])for(const z of [-3.2,3.2])k.lamp(s*4,6,z*2.4,1.6);
  for(const x of [-9.6,-8.4,8.4,9.6])k.head(x,H-.75,-.2,Math.PI+(x>0?.25:-.25),.75,.26,"#fff3da",dark,0);
  // Paint on the road: a chequered line, boxes, and numbers the drivers read upside down.
  const Y=.03;for(let i=0;i<32;i++)for(let j=0;j<3;j++)k.tape(-9.3+i*.6,-1+j*.4-.4,.6,.4,(i+j)%2?"#eeeae0":"#1a1b20",0,Y);
  [[4,-5],[-4,-10],[4,-15],[-4,-20]].forEach(([x,z],i)=>{const a=x;for(const s of [-1,1])k.tape(a+s*1.35,z+.1,.12,4.2,"#eeeae0",0,Y);k.tape(a,z+2.45,2.82,.14,"#eeeae0",0,Y);k.print(a,Y+.005,z-2.7,1.4,1,stencil(String(i+1),"#eeeae0"),{pitch:-Math.PI/2,yaw:Math.PI,px:90});if(i===2||i===3)k.tape(a,z+2.9,.5,.3,"#ff9a3c",0,Y)});
  // The podium: three steps, one of them earned.
  const step=(z:number,h:number,c:string,n:string)=>{k.k("plain").box(12.9,h/2,z,1.7,h,1.68,"#f1ede2");k.box(12.9,h+.01,z,1.74,.05,1.72,c);k.print(12.04,h/2,z,1.3,h*.8,sign([n],{bg:"",ink:ink,pad:.02}),{yaw:-Math.PI/2,px:170,warm:.9})};
  step(-4,.8,"#e0b23c","1");step(-5.7,.55,"#b9bfc7","2");step(-2.3,.35,"#b5764a","3");
  k.k("cloth").quad([9.9,.02,-.9],[12,.02,-.9],[12,.02,-7.1],[9.9,.02,-7.1],"#8f2430");
  // Behind it the wall every interview is given in front of.
  k.k("plain").box(14.6,1.8,-4,.12,3.6,6.8,ink);const wall:Draw=(g,w,h)=>{g.fillStyle="#141b33";g.fillRect(0,0,w,h);g.textAlign="center";g.textBaseline="middle";for(let j=0;j<5;j++)for(let i=0;i<5-j%2;i++){const x=w*(.1+(i+(j%2)*.5)*.2),y=h*(j+.55)/5;if((i+j)%2){g.fillStyle="#ffe08a";g.font=plainly.replace("@",String(h*.05));g.fillText("PORT 510",x,y-h*.024);g.fillText("GRAND PRIX",x,y+h*.03)}else{const c=h*.03;for(let a=0;a<4;a++)for(let b=0;b<3;b++){g.fillStyle=(a+b)%2?"#fff":"#c8372d";g.fillRect(x-c*2+a*c,y-c*1.5+b*c,c,c)}}}};
  k.print(14.52,1.8,-4,6.7,3.5,wall,{yaw:-Math.PI/2,warm:1.3,px:120});for(const z of [-7.2,-.8]){k.k("plain").rod([14.7,3.55,z],[15.6,.05,z],.035,steel,5);k.sandbag(15.5,z);k.softbox(12.2,3.6,z+(z<-4?-.7:.7),(z<-4?-.9:-2.25),.35,.9,.7,"#fff2d8",1.1);k.stand(12.5,z+(z<-4?-.9:.9),3.4)}
  // The live camera, on its pedestal, with a lamp that says so.
  k.put(8.9,0,-.9,2.35,()=>{k.k("plain");for(let i=0;i<3;i++){const a=i*Math.PI*2/3;k.rod([0,.35,0],[Math.sin(a)*.5,.08,Math.cos(a)*.5],.04,"#4a4f5a",5);k.cylinder(Math.sin(a)*.5,.07,Math.cos(a)*.5,.07,.12,ink,8)}k.cylinder(0,.75,0,.1,.9,"#4a4f5a",10);k.cylinder(0,1.18,0,.24,.05,steel,12);k.put(0,1.52,0,0,()=>{k.box(0,0,0,.3,.36,.7,"#d5d9de");k.box(0,.02,-.1,.31,.12,.4,"#c8372d");k.put(0,0,.5,0,()=>k.cylinder(0,0,0,.13,.4,ink,12),Math.PI/2);k.box(0,.02,.74,.42,.34,.08,ink);k.k("glass").put(0,.0,.79,0,()=>k.disc(0,0,0,.2,.2,"#2a3a60",12),Math.PI/2);k.k("plain").box(0,.27,-.1,.2,.12,.14,"#ff3324",0,240);k.box(.02,.24,-.42,.34,.24,.1,ink);k.rod([-.1,-.1,-.3],[-.34,-.28,-.75],.02,ink,4);k.rod([.1,-.1,-.3],[.34,-.28,-.75],.02,ink,4)});
    k.print(.156,1.5,-.08,.5,.16,sign(["LIVE 5"],{bg:"",ink:"#fff",font:plainly,pad:.02}),{yaw:Math.PI/2,px:300})});k.lead([[8.9,-.4],[9.6,1.4],[12,2.6],[14.8,3]]);
  k.tape(11.2,-4,.5,.07,"#ffd23c",Math.PI/2,.035);k.put(11.2,0,-4,Math.PI/2,()=>k.tape(0,.17,.07,.3,"#ffd23c",0,.035));
  const ad=(s:string,c:string):Draw=>sign([s],{bg:c,ink:"#fff",pad:.16});
  k.fence(-10.4,-7.4,11.4,Math.PI/2,(g,w,h)=>ad("GO "+billed()+". OR ANYONE.","#24405e")(g,w,h));k.fence(-10.4,7.4,11.4,Math.PI/2,ad("PORT 510 GRAND PRIX","#7b1f26"));k.fence(10.4,7.4,11.4,Math.PI/2,ad("PORT 510 GRAND PRIX","#7b1f26"));k.fence(10.4,-11,4.2,Math.PI/2,ad("GULLS DO NOT HAVE RIGHT OF WAY","#1f6a68"));
  // Bunting out to the lamp posts.
  for(const [a,b] of [[[-11.3,8.4,.3],[-11.3,5.6,14]],[[11.3,8.4,.3],[11.3,5.6,14]]] as [XYZ,XYZ][]){k.hang(a,b,1,.012,ink,14);for(let i=1;i<14;i++){const t=i/14,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t-4*t*(1-t),z=a[2]+(b[2]-a[2])*t;k.k("cloth").face([[x,y,z-.24],[x,y,z+.24],[x,y-.5,z]],["#c8372d","#ffe08a","#2c8f8a","#f1ede2"][i%4])}}
  const lights=(live:boolean,i:number)=>{const l=kit();for(const y of [H-.78,H-1.3])for(const f of [-.19,.19])l.k("plain").put(-1.6+i*.8,y,f,0,()=>l.disc(0,0,0,.42,.42,live?"#46f07a":"#ff2a1a",14,250),f<0?-Math.PI/2:Math.PI/2);return l};
  const green=kit();for(let i=0;i<5;i++){for(const y of [H-1.3])for(const f of [-.19,.19])green.k("plain").put(-1.6+i*.8,y,f,0,()=>green.disc(0,0,0,.42,.42,"#46f07a",14,250),f<0?-Math.PI/2:Math.PI/2)}
  for(let i=0;i<5;i++)for(const y of [H-.78,H-1.3])for(const f of [-.18,.18])k.k("plain").put(-1.6+i*.8,y,f,0,()=>k.disc(0,0,0,.48,.48,"#2a2d35",14),f<0?-Math.PI/2:Math.PI/2);
  return {kit:k,parts:[...[0,1,2,3,4].map(i=>({kit:lights(false,i),pose:(p:Pose)=>({show:p.on&&p.t*5>i+.5})})),{kit:green,pose:p=>({show:!p.on})}],
    screens:[{at:[[-6,H-2,.2],[6,H-2,.2]],w:5,h:2.8125,px:[512,288],glow:1.15,twin:.4,key:(p,t)=>(p.text??"")+(p.text?0:Math.floor(t/4)%3),draw:(g,w,h,p,t)=>board(g,w,h,p.text,Math.floor(t/4)%3)}]};
}
function box():Prop{
  const k=kit(),ink="#17181c",gold="#ffe08a",plum="#5a2142";
  // The awning, with a scalloped edge she sewed herself.
  for(const x of [-6.2,2.9])for(const z of [-3.6,3.6]){k.k("plain").rod([x,0,z],[x,3.55,z],.05,"#d5d9de",8);k.sandbag(x-.1,z+.3)}
  k.k("cloth");for(let i=0;i<9;i++){const a=-6.4+i*1.06,b=a+1.06,c=i%2?cream:plum;k.quad([a,3.5,3.8],[b,3.5,3.8],[b,4.05,0],[a,4.05,0],c);k.quad([a,4.05,0],[b,4.05,0],[b,3.5,-3.8],[a,3.5,-3.8],c);for(const z of [3.8,-3.8])for(let j=0;j<3;j++){const x=a+j*1.06/3,w=1.06/3;k.face([[x,3.5,z],[x+w,3.5,z],[x+w,3.2,z],[x+w/2,3.08,z],[x,3.2,z]],c)}}
  for(const x of [-6.4,3.14])k.face([[x,3.5,3.8],[x,4.05,0],[x,3.5,-3.8]],plum);
  for(const f of [0,1])k.print(-1.63,3.95,f?-3.86:3.86,6.4,.62,sign(["NANA BOLT RACING"],{bg:plum,ink:gold,edge:gold}),{yaw:f?Math.PI:0,glow:.7,px:150});k.print(-1.63,3.36,-3.83,4,.2,sign(["EST. BEFORE YOU WERE BORN"],{bg:"",ink:"#17181c",font:plainly,pad:.02}),{yaw:Math.PI,px:170});
  k.k("plain");for(const x of [-4.4,-1.6,1.2]){k.box(x,3.42,0,.14,.07,3,"#fff0cc",0,225,true);k.lamp(x,3,0,1.25)}
  // The bay, the stop line, and where her crew keep their toes.
  const Y=.02;for(const s of [-1,1])k.tape(s*1.75,0,.14,7,gold,0,Y);for(const z of [-3.5,3.5])k.tape(0,z,3.64,.14,gold,0,Y);k.tape(0,2.6,3.3,.3,"#eeeae0",0,Y);k.print(0,Y+.005,-4.9,3,1.5,(g,w,h)=>stencil(billed(),gold)(g,w,h),{pitch:-Math.PI/2,yaw:Math.PI,px:90});k.print(0,Y+.005,3.05,2.4,.42,stencil("STOP. NO, REALLY.","#eeeae0"),{pitch:-Math.PI/2,yaw:Math.PI,px:130});
  for(const s of [-1,1])for(const z of [-1.45,1.45]){k.tape(s*2.1,z,.5,.08,"#ff5a3c",0,Y);k.tape(s*2.32,z,.08,.6,"#ff5a3c",0,Y)}
  // Tyres on shelves, in blankets, with a colour for each kind.
  k.put(-5.1,0,-1.4,0,()=>{k.k("plain");for(const a of [-.45,.45])for(const b of [-1.75,0,1.75])k.rod([a,0,b],[a,2,b],.03,"#c8372d",5);for(const y of [.28,1.12,1.96])for(const a of [-.3,.3])k.rod([a,y,-1.75],[a,y,1.75],.025,"#c8372d",5);
    for(const y of [.62,1.46])for(let i=0;i<8;i++)k.put(0,y,-1.5+i*.43,0,()=>{k.k("rubber").cylinder(0,0,0,.33,.28,"#1d1e22",14);k.k("plain").cylinder(0,0,0,.335,.05,i<4?"#ff3a28":y>1?"#3c8cff":"#ffd23c",14);k.cylinder(0,0,0,.2,.3,"#c9ced6",10);k.cylinder(0,0,0,.1,.31,"#4a4f5a",8)},Math.PI/2);k.print(.48,2.12,0,3,.26,sign(["SOFT / HARD / RAIN / GLOVES"],{bg:ink,ink:cream,font:plainly}),{yaw:Math.PI/2,px:170,warm:.9})});
  k.tyres(-3.7,-2.9,4,.33,0,"#1d1e22","#c9ced6");k.tyres(-3.65,-2.1,3,.33,0,"#1d1e22","#c9ced6");
  // Tool cabinet and its boiled sweets.
  k.put(-5.1,0,2.4,Math.PI/2,()=>{k.k("plain").box(0,.6,0,1.6,1.1,.72,plum);for(let i=0;i<4;i++)for(const a of [-.4,.4]){k.box(a,.28+i*.23,.37,.72,.19,.02,"#74305a");k.box(a,.32+i*.23,.39,.4,.02,.02,"#d5d9de")}k.box(0,1.17,0,1.64,.05,.76,"#4a4f5a");k.cylinder(-.5,1.31,0,.1,.22,"#cfe6ee",10);k.cylinder(-.5,1.29,0,.085,.15,"#ff8a4d",8);k.cylinder(-.5,1.45,0,.07,.06,"#c8372d",10);k.box(.35,1.27,0,.4,.14,.24,"#c8372d");k.rod([.2,1.38,0],[.5,1.38,0],.014,"#17181c",4);k.print(0,1.6,-.3,1.3,.66,sign(["BE QUICK.","BE POLITE."],{bg:"#f1e8d2",ink:"#17181c",font:brush}),{px:190,warm:1});k.box(0,1.58,-.33,1.36,.72,.03,pine)});
  // Air line on a boom, and four guns where hands expect them.
  k.k("plain");for(const s of [-1,1]){k.rod([-4.6,3.3,s*2.3],[1.7,3.2,s*2.3],.035,"#8b919c",6);for(const x of [-2.4,2.4])k.hang([x>0?1.7:-2.4,3.22,s*2.3],[x,1.05,s*1.5],.3,.018,"#e8551f",8)}
  for(const s of [-1,1])for(const z of [-1.5,1.5])k.put(s*2.45,0,z,s>0?-Math.PI/2:Math.PI/2,()=>{k.k("plain").rod([0,0,0],[0,.9,0],.025,steel,6);k.cylinder(0,.02,0,.2,.04,ink,10);k.put(0,1.02,0,0,()=>{k.put(0,0,.1,0,()=>{k.cylinder(0,0,0,.075,.34,gold,10);k.cylinder(0,.22,0,.045,.12,steel,8)},Math.PI/2);k.box(0,-.14,-.02,.06,.22,.08,ink)})});
  k.put(-2.9,0,3,.4,()=>{k.k("plain").box(0,.16,0,.5,.1,1.3,"#c8372d");for(const z of [-.5,.5])for(const a of [-.27,.27])k.put(a,.1,z,0,()=>k.cylinder(0,0,0,.1,.06,ink,10),0,Math.PI/2);k.rod([0,.2,-.5],[0,1.1,-1.1],.025,"#c8372d",5);k.box(0,.24,.4,.24,.08,.24,steel)});
  // Her stand by the wall: three screens, two stools, one umbrella that has been to every race.
  k.put(6.8,0,2,0,()=>{k.k("plain").box(0,.09,0,1.5,.18,3.2,"#3a3f4c");for(const a of [-1.45,1.45])for(const b of [-.6,.6])k.rod([b,.18,a],[b,2.35,a],.035,plum,6);k.box(.2,1.08,0,.75,.06,3,"#d5d9de");k.box(.45,.6,0,.05,.95,3,plum);k.print(.48,.62,0,2.7,.6,sign(["TALK LESS. TURN MORE."],{bg:"",ink:gold}),{yaw:Math.PI/2,px:160,warm:.9});k.k("cloth").quad([-.75,2.4,1.6],[.95,2.28,1.6],[.95,2.28,-1.6],[-.75,2.4,-1.6],plum);
    k.monitor(.35,1.5,-.95,-Math.PI/2,-.08,.74,(g,w,h)=>board(g,w,h,undefined,1));k.monitor(.38,1.52,0,-Math.PI/2,-.08,.84,(g,w,h)=>footage(g,w,h,3));k.monitor(.35,1.5,.95,-Math.PI/2,-.08,.74,(g,w,h)=>footage(g,w,h,4));
    for(const z of [-.7,.7]){k.k("plain").cylinder(-.35,.5,z,.03,.66,steel,6);k.cylinder(-.35,.85,z,.19,.08,"#c8372d",12)}k.cylinder(.15,1.17,1.3,.045,.13,"#f1e8d2",8);k.lamp(-.2,2,0,.9)});
  // The pit board: her words go here.
  k.put(9.2,0,-3,0,()=>{k.k("plain").rod([0,0,0],[0,2.5,0],.045,ink,8);k.cylinder(0,.04,0,.42,.08,"#4a4f5a",12);k.box(0,2.05,0,1.5,1.9,.08,ink);k.box(0,3.04,0,1.6,.08,.12,gold)});
  return {kit:k,screens:[{at:[[9.2,2.05,.045-3]],w:1.4,h:1.8,px:[336,432],glow:.55,twin:.09,key:p=>p.text??"",draw:(g,w,h,p)=>{const l=(p.text??billed()+"\nP 3\nBREATHE").split("\n");g.fillStyle="#0e0f13";g.fillRect(0,0,w,h);l.forEach((s,i)=>{const r=h/l.length;within(g,0,r*i,()=>sign([s],{bg:i%2?"#17191f":"#0e0f13",ink:["#ffe08a","#ffffff","#7fe0ff"][i%3],pad:.06})(g,w,r))})}}]};
}
function drivein():Prop{
  const k=kit();for(let i=0;i<9;i++)k.cone(-7+i*1.28,2.1,1.25);
  for(const x of [-4.6,.8])k.put(x,0,1.2,0,()=>{k.k("plain");for(const s of [-2.1,2.1]){k.rod([s,0,.35],[s,1.15,0],.035,"#d5d9de",5);k.rod([s,0,-.35],[s,1.15,0],.035,"#d5d9de",5);k.cylinder(s,1.26,0,.1,.16,amber,10,.1,240)}for(const y of [.95,.55])k.box(0,y,0,4.7,.3,.05,"#f4efe4");k.print(0,.95,.03,4.7,.3,hazard("#e8551f","#f4efe4"),{px:80});k.print(0,.95,-.03,4.7,.3,hazard("#e8551f","#f4efe4"),{px:80,yaw:Math.PI});k.print(0,.55,.03,4.4,.28,sign([x<0?"RAMP CLOSED":"IT KNOWS WHAT IT DID"],{bg:"",ink:"#17181c",pad:.02}),{px:170,warm:1})});
  // The arrow, all bulbs, points at the lane that is open.
  k.put(4.1,0,1.6,0,()=>{k.k("plain").rod([0,0,0],[0,2.1,0],.07,"#1f7f7c",8);k.k("concrete").cylinder(0,.1,0,.32,.2,"#83858a",10);const a:[number,number][]=[[-1.5,2.35],[.45,2.35],[.45,1.95],[1.5,2.8],[.45,3.65],[.45,3.25],[-1.5,3.25]];
    for(const z of [.09,-.09]){k.k("plain").face(a.slice(1,6).map(([x,y])=>[x,y,z] as XYZ),"#c8372d");k.quad([-1.5,2.35,z],[.45,2.35,z],[.45,3.25,z],[-1.5,3.25,z],"#c8372d")}a.forEach(([x,y],i)=>{const [u,v]=a[(i+1)%a.length];k.quad([x,y,.09],[u,v,.09],[u,v,-.09],[x,y,-.09],"#7e1812");const n=Math.round(Math.hypot(u-x,v-y)/.26);for(let j=0;j<n;j++){const t=j/n;k.put(x+(u-x)*t,y+(v-y)*t,.1,0,()=>k.disc(0,0,0,.12,.12,"#ffe9b8",7,250),Math.PI/2)}});
    k.print(-.42,2.8,.1,1.9,.62,sign(["CARS THIS WAY"],{bg:"",ink:"#fff3d0",pad:.02}),{px:190,glow:1.1});k.lamp(0,2.6,1.6,1.1)});
  // Speaker posts for the bay by the lane.
  for(const [x,z] of [[11.6,-35],[11.6,-29]]){k.k("plain").rod([x,0,z],[x,1.35,z],.045,"#d5d9de",7);k.k("concrete").cylinder(x,.06,z,.2,.12,"#83858a",10);for(const s of [-1,1]){k.k("plain").box(x+s*.16,1.2,z,.2,.3,.16,"#8b919c");for(let i=0;i<4;i++)k.box(x+s*.16,1.1+i*.06,z+.085,.14,.02,.01,"#17181c")}k.k("rubber").run([[x+.16,1.05,z],[x+.2,.6,z+.1],[x+.05,.3,z]],.014,"#17181c",4)}
  // Ground bulbs all the way to the bay.
  for(const [x,z] of [[4.3,-3],[4.3,-8],[4.3,-13],[4.3,-18]])k.k("plain").cylinder(x,.1,z,.07,.2,"#ffd58a",7,.05,230);
  return {kit:k,screens:[{at:[[0,10.2,-67.35]],w:29.6,h:13,px:[656,288],glow:1.05,key:(p,t)=>p.on?Math.floor(p.t*tour.length*12)+(p.t?0:Math.floor(t*2)%2):"off",draw:(g,w,h,p)=>tour.draw(g,w,h,p.on?p.t:-1)}]};
}
// Eight parked cars put their lights on, one after another along the row. Any car's lamps shine once it is dark, so each pair has a dark cover until it is its turn. How high they are and how far apart, in the order of unit.ts.
function row():Prop{
  // Two pools of light that start at the lamps and are gone before the paper ends.
  const wash:Draw=(g,w,h)=>{for(const e of [-1,1]){g.save();g.translate(w*(.5+e*.1),0);g.scale(w*.4/(h*.5),1);const s=g.createRadialGradient(0,h*.05,0,0,h*.5,h*.5);for(const [at,a] of [[0,.42],[.12,.28],[.35,.13],[.65,.045],[1,0]])s.addColorStop(at,`rgba(${[255,226,180].map(v=>Math.round(v*Math.min(1,.2+a*3)))},${a})`);g.fillStyle=s;g.fillRect(-h,0,h*2,h);g.restore()}};
  const at=[[.655,.625],[.51,.69],[.655,.655],[1.11,.805],[.98,.73],[.58,.61],[.655,.65],[.805,.695]];
  return {kit:kit(),parts:at.flatMap(([y,half],i):Part[]=>{const on=kit(),off=kit(),a=-25.4+i*3.1,b=2;for(const s of [-half,half]){on.k("plain").put(a+s,y,b+.04,0,()=>on.disc(0,0,0,.34,.26,"#fff1cf",12,255),Math.PI/2);off.k("plain").box(a+s,y,b-.02,.42,.2,.1,"#23262e")}on.print(a,.03,b+5.4,4,10,wash,{pitch:-Math.PI/2,glow:.8,px:26});return [{kit:on,thin:true,pose:p=>({show:p.t*8>i+.5})},{kit:off,thin:true,pose:p=>({show:p.t*8<=i+.5})}]})};
}
// The harbour in chalk and chart paper, six toy cars in a queue and one ferry that has seen soap.
function chart():Prop{
  const k=kit();k.put(0,0,0,0,()=>{
    k.k("plain").box(0,-.006,0,1.36,.008,.86,"#efe6cf");
    k.print(0,.002,0,1.34,.84,(g,w,h)=>{
      g.fillStyle="#efe6cf";g.fillRect(0,0,w,h);g.fillStyle="#9fc4cf";g.beginPath();g.moveTo(w*.56,0);g.bezierCurveTo(w*.5,h*.3,w*.68,h*.42,w*.6,h*.62);g.bezierCurveTo(w*.55,h*.8,w*.66,h*.9,w*.62,h);g.lineTo(w,h);g.lineTo(w,0);g.fill();
      g.strokeStyle="#6f97a5";g.lineWidth=2;for(let i=1;i<5;i++){g.beginPath();g.moveTo(w*(.58+i*.07),0);g.bezierCurveTo(w*(.53+i*.07),h*.3,w*(.69+i*.06),h*.42,w*(.62+i*.07),h*.62);g.lineTo(w*(.63+i*.07),h);g.stroke()}
      g.strokeStyle="#c8372d";g.lineWidth=w*.008;g.setLineDash([w*.022,w*.014]);g.beginPath();g.moveTo(w*.05,h*.82);g.bezierCurveTo(w*.2,h*.3,w*.4,h*.75,w*.7,h*.5);g.stroke();g.setLineDash([]);g.beginPath();g.arc(w*.77,h*.48,w*.075,0,7);g.stroke();
      g.fillStyle="#8a7b5e";for(const [x,y] of [[.1,.12],[.2,.1],[.3,.14],[.12,.3],[.36,.3]])g.fillRect(w*x,h*y,w*.07,h*.09);g.font=type.replace("@",String(h*.08));g.fillStyle="#1d2a4d";g.fillText("GATE",w*.44,h*.4);g.fillText("11 MIN",w*.42,h*.93)},{pitch:-Math.PI/2,px:560,warm:1});
    const toy=(x:number,z:number,yaw:number,c:Paint)=>k.put(x,0,z,yaw,()=>{k.k("plain").box(0,.03,0,.062,.034,.13,c);k.box(0,.058,-.008,.052,.026,.066,c);k.box(0,.057,-.008,.054,.016,.05,"#23262e");for(const s of [-1,1])for(const w of [-.042,.042])k.put(s*.031,.014,w,0,()=>k.cylinder(0,0,0,.014,.012,"#17181c",8),0,Math.PI/2)});
    ["#2b4a7c","#ff7a2a","#f1e8d2","#f2789f","#3fb7a5","#2f7fd6"].forEach((c,i)=>toy(-.52+i*.15,.24-Math.sin(i*.75)*.12,1.45+Math.cos(i*.9)*.25,c));
    k.put(.38,0,.0,.3,()=>{k.k("plain").box(0,.03,0,.13,.05,.3,"#f4efe0");k.box(0,.075,-.03,.1,.04,.16,"#ffffff");k.cylinder(0,.115,-.05,.016,.05,"#c8372d",10)});
    k.k("plain").cylinder(-.56,.05,-.3,.05,.11,"#c98f2f",14);k.cylinder(.58,.05,.32,.05,.11,"#2f7a4c",14);
  },.1);return {kit:k};
}
function garage():Prop{
  const k=kit(),F=2.2,wall:Paint="#b7713f",x0=-6.6,x1=-1.2,mid=-3.9;
  // A front built over the shut shop: old brick, a tall parapet, one door.
  k.k("brick").box(-7.4,2.55,F/2,1.6,5.1,F,wall);k.box(1.7,2.55,F/2,5.8,5.1,F,wall);k.box(mid,3.9,F/2,5.4,2.4,F,wall,0,0,true);k.k("concrete").box(-1.8,5.18,F/2,13.1,.18,F+.3,"#cdbf9f");k.box(-1.8,.16,F+.03,12.8,.32,.08,"#7d7566");k.quad([x0,.02,F],[x1,.02,F],[x1,.02,0],[x0,.02,0],"#6d6a66");k.k("plaster").quad([x0,0,.2],[x1,0,.2],[x1,2.7,.2],[x0,2.7,.2],"#d8c39a");for(const x of [x0,x1])k.quad([x+(x<-5?.005:-.005),0,F],[x+(x<-5?.005:-.005),0,0],[x+(x<-5?.005:-.005),2.7,0],[x+(x<-5?.005:-.005),2.7,F],"#cdb588");
  k.k("plaster").box(mid,2.69,F/2,5.4,.02,F,"#bda679",0,0,true);
  // The roller door and the sign move, so they are in corners.ts. The rope for the sign hangs beside the door.
  k.k("plain");for(const x of [x0+.05,x1-.05])k.box(x,1.35,F-.12,.1,2.7,.14,"#4a4f5a");k.box(-.95,5.02,F+.22,.08,.2,.34,dark);k.put(-.95,4.95,F+.34,0,()=>k.cylinder(0,0,0,.09,.05,steel,10),0,Math.PI/2);k.k("cloth").rod([-.95,4.95,F+.42],[-.95,.75,F+.36],.017,"#c9ab72",5);
  for(const s of [-1,1])k.k("plain").box(mid+s*2.82,1.35,F+.03,.2,2.75,.1,"#e8dfc6");k.box(mid,2.8,F+.03,5.84,.2,.1,"#e8dfc6");
  for(const x of [-4.6,-1.6,1.4]){k.k("plain").run([[x,5.0,F+.05],[x,5.25,F+.4],[x,5.12,F+.72]],.022,dark,5);k.put(x,5.05,F+.76,0,()=>k.cylinder(0,0,0,.2,.16,"#2f7a4c",10,.07));k.put(x,4.965,F+.76,0,()=>k.disc(0,0,0,.3,.3,"#ffe2a0",10,240),Math.PI);k.lamp(x,4,F+1.4,.9)}
  // Inside: the bench, the board with an outline for every tool he does not own yet.
  k.k("wood").box(-2.9,.9,.36,2.3,.08,.6,"#9a6d41");for(const x of [-3.95,-1.85])k.box(x,.43,.36,.09,.86,.5,"#7a5230");k.box(-2.9,.3,.36,2,.05,.5,"#7a5230");k.trunk(-3.4,.33,.36,.5,.34,.36,0,"#b3231b","");k.k("plain").drum(-2.3,.36,"#2c5aa8",.42,.13,.33);k.box(-3.5,1.02,.32,.22,.16,.2,"#3a3f4c");k.cylinder(-3.5,1.15,.32,.03,.12,steel,6);k.box(-2.4,.97,.4,.5,.06,.12,steel,.3);k.cylinder(-2,1.01,.3,.05,.14,"#f1e8d2",8);
  k.print(-2.9,1.78,.215,2.2,1.1,(g,w,h)=>{g.fillStyle="#b98a55";g.fillRect(0,0,w,h);g.fillStyle="#8a6238";for(let x=8;x<w;x+=12)for(let y=8;y<h;y+=12)g.fillRect(x,y,2,2);g.strokeStyle=g.fillStyle="#2b2f3a";g.lineCap="round";g.lineWidth=9;const tool=(x:number,own:boolean,head:()=>void)=>{g.save();g.translate(w*x,h*.18);g.setLineDash(own?[]:[5,9]);g.lineWidth=own?10:3;g.beginPath();g.moveTo(0,h*.08);g.lineTo(0,h*.46);g.stroke();head();g.restore()};
    tool(.1,true,()=>{g.fillRect(-22,-6,44,20)});tool(.24,false,()=>{g.beginPath();g.arc(0,0,13,.4,5.9);g.stroke()});tool(.36,true,()=>{g.beginPath();g.lineWidth=8;g.arc(0,0,12,2,7.4);g.stroke()});tool(.5,false,()=>{g.strokeRect(-14,-8,28,16)});tool(.64,false,()=>{g.beginPath();g.moveTo(-12,-8);g.lineTo(12,-8);g.lineTo(0,14);g.closePath();g.stroke()});g.font=type.replace("@",String(h*.056));g.fillStyle="#17181c";g.textAlign="center";g.fillText("HAMMER",w*.1,h*.78);g.fillText("SOON",w*.24,h*.78);g.fillText("SPANNER",w*.36,h*.78);g.fillText("SOON",w*.5,h*.78);g.fillText("SOON",w*.64,h*.78);
    // One photograph, pinned up.
    g.save();g.translate(w*.85,h*.42);g.rotate(.05);g.fillStyle="#fff";g.fillRect(-w*.09,-h*.24,w*.18,h*.46);g.translate(-w*.078,-h*.2);footage(g,w*.156,h*.3,1);g.restore()},{px:200,warm:1.4});
  // The sofa came with the building.
  k.put(-5.4,0,.72,.04,()=>{k.k("cloth").box(0,.25,0,1.95,.3,.8,"#8a5a3a");k.put(0,.62,-.3,0,()=>k.box(0,0,0,1.95,.6,.22,"#7d5034"),-.12);for(const s of [-1,1]){k.box(s*.95,.42,.02,.2,.46,.8,"#7d5034");k.put(s*.42,.47,.06,0,()=>k.pillow(.84,.2,.66,s>0?"#9a6744":"#93613f"))}k.put(.5,.68,.0,.3,()=>k.pillow(.42,.36,.16,"#1f7f7c"),-.35);k.k("plain");for(const a of [-.85,.85])for(const b of [-.3,.3])k.box(a,.05,b,.07,.1,.07,"#3a2a1c");k.put(-.5,.585,.2,.1,()=>k.tape(0,0,.3,.07,"#aeb4bd"))});
  k.put(-1.98,0,1.42,-2.5,()=>{trolley(k,-.4);k.k("plain").drum(0,-.05,"#c8372d",.3,.1,.52);k.put(.05,.62,.22,.4,()=>k.pillow(.3,.16,.26,"#e0a72c"))});
  k.k("plain").rod([-4.4,2.68,1],[-4.4,2.25,1],.01,dark,4);k.cylinder(-4.4,2.22,1,.05,.12,"#ffd58a",8,.04,250);k.rod([-2.6,2.68,.9],[-2.6,2.3,.9],.01,dark,4);k.cylinder(-2.6,2.26,.9,.05,.12,"#ffd58a",8,.04,250);k.lamp(-4.4,2,1.2,1.6);k.lamp(-3,2,2.6,1.4);
  // To the right of the door: a window, a poster from the film, tyres, a pot plant that is trying.
  k.window([[.5,1.1,F+.02],[2.5,1.1,F+.02],[2.5,2.5,F+.02],[.5,2.5,F+.02]],2,1.4,77,1);k.k("concrete").box(1.5,1.04,F+.08,2.3,.12,.22,"#cdbf9f");k.print(3.55,1.75,F+.02,1.05,1.5,(g,w,h)=>{const s=g.createLinearGradient(0,0,0,h);s.addColorStop(0,"#1a2350");s.addColorStop(.55,"#c65a4a");s.addColorStop(1,"#f0b25a");g.fillStyle=s;g.fillRect(0,0,w,h);g.fillStyle="#ffe9bd";g.beginPath();g.arc(w*.62,h*.46,w*.18,0,7);g.fill();g.fillStyle="#17181c";g.fillRect(0,h*.68,w,h*.32);car(g,w*.5,h*.69,w*.52,"#f2c22b");within(g,w*.06,h*.05,()=>sign(["ONE MORE","TAKE"],{bg:"",ink:"#fff3d6"})(g,w*.88,h*.3))},{px:200,warm:1});
  k.tyres(4.1,2.7,3);k.k("plain").cylinder(-7.3,.2,F+.4,.2,.4,"#b5633c",10,.25);k.k("leaf");for(let i=0;i<9;i++){const a=i*2.4,l=.35+i%3*.1;k.k("plain").quad([-7.3,.4,F+.4],[-7.3+Math.sin(a)*l*.5-.05,.4+l*.8,F+.4+Math.cos(a)*l*.5],[-7.3+Math.sin(a)*l,.4+l*.9,F+.4+Math.cos(a)*l],[-7.3+Math.sin(a)*l*.5+.05,.4+l*.7,F+.4+Math.cos(a)*l*.5],i%2?"#3f7a3c":"#549a48")}
  return {kit:k};
}
// Everybody read it first.
const cover:Draw=(g,a,b)=>{g.fillStyle="#1c1f27";g.fillRect(0,0,a,b);g.strokeStyle="#e9e6dc";g.lineWidth=3;const row=[.16,.36];for(const r of row){g.beginPath();g.moveTo(0,b*r);g.lineTo(a,b*r);g.stroke()}for(const x of [.36,.68]){g.beginPath();g.moveTo(a*x,b*.16);g.lineTo(a*x,b*.36);g.stroke()}g.fillStyle="#f4f1e8";g.textAlign="center";g.textBaseline="middle";const t=(s:string,x:number,y:number,px:number,f=plainly)=>{g.font=f.replace("@",String(px));g.fillText(s,a*x,b*y)};t("ONE MORE TAKE",.5,.085,b*.115);t("SCENE",.09,.2,b*.04);t("TAKE",.42,.2,b*.04);t("ROLL",.745,.2,b*.04);t("10",.2,.275,b*.13);t("LAST",.52,.275,b*.1);t("510",.85,.275,b*.13);
    const cast:[string,number,number,number,string,number][]=[["Khan",.2,.53,.15,"#ffd166",-.07],["Invoice",.5,.49,.1,"#ff8fa3",.05],["Nana Bolt",.78,.54,.09,"#9be7ff",-.05],["Ferro",.17,.73,.1,"#c3f584",.08],["Moxie",.42,.7,.105,"#ffb86b",-.05],["Skeet",.63,.76,.09,"#e6e2d6",.06],["Duke",.86,.77,.1,"#f7a8ff",.04],["Mrs. Gupta",.3,.92,.095,"#ffffff",.02],[signs(),.73,.94,.12,"#ffd166",-.05]];cast.forEach(([s,x,y,px,ink,tilt],i)=>autograph(g,s,a*x,b*y,b*px,ink,tilt,i,a*.42))};
function clapper():Prop{
  const k=kit(),w=1.8,h=1.25,y=1.42;k.k("wood");for(const s of [-1,1]){k.rod([s*.7,.03,.34],[s*.62,.76,.12],.035,pine,6);k.rod([s*.66,.03,-.5],[s*.5,2.15,-.12],.032,pine,6)}k.box(0,.76,.1,1.7,.07,.2,pine);k.rod([-.66,.4,.23],[.66,.4,.23],.022,pine,5);for(const s of [-1,1])k.rod([s*.66,.4,.23],[s*.62,.4,-.36],.02,pine,5);
  k.k("plain").box(0,y,-.02,w,h,.06,dark);
  // Inside the board.
  k.print(0,y,.013,w-.1,h-.1,(g,a,b)=>{g.fillStyle="#f6eedb";g.fillRect(0,0,a,b);g.strokeStyle="#c8372d";g.lineWidth=b*.012;g.strokeRect(b*.05,b*.05,a-b*.1,b*.9);g.fillStyle="#17213d";g.textAlign="center";g.textBaseline="alphabetic";const t=(s:string,at:number,px:number)=>{g.font=plainly.replace("@",String(px));g.fillText(s,a/2,at)};t("Want to make",b*.34,b*.17);t("something",b*.52,b*.17);g.fillStyle="#c8372d";t("with Chirag?",b*.71,b*.2);g.strokeStyle="#17213d";g.lineWidth=b*.014;g.lineCap="round";g.beginPath();g.moveTo(a*.28,b*.8);g.bezierCurveTo(a*.42,b*.76,a*.6,b*.85,a*.74,b*.785);g.stroke()},{px:560,warm:1,glow:.12});
  // The cover, hinged on the left, and the stick, hinged with it.
  const c=kit();c.k("plain").box(w/2,0,.03,w,h,.045,"#191b22");c.box(w/2,h/2+.09,.03,w,.17,.05,"#17181c");const teeth:Draw=(g,a,b)=>{g.fillStyle="#f4f1e8";g.fillRect(0,0,a,b);g.fillStyle="#17181c";for(let x=-b;x<a;x+=b*1.9){g.beginPath();g.moveTo(x,b);g.lineTo(x+b*.95,b);g.lineTo(x+b*1.9,0);g.lineTo(x+b*.95,0);g.fill()}};c.print(w/2,h/2+.09,.057,w,.16,teeth,{px:200,warm:.8});
  c.print(w/2,0,.054,w-.06,h-.06,cover,{px:560,warm:1});
  c.print(w/2,0,.005,w-.1,h-.1,sign(["Good. You opened it."],{bg:"#f6eedb",ink:"#17213d",font:brush}),{yaw:Math.PI,px:240});
  const s=kit();s.k("plain").box(w/2,.09,0,w,.17,.055,"#17181c");for(const f of [0,1])s.print(w/2,.09,f?.03:-.03,w,.16,teeth,{px:200,warm:.8,yaw:f?0:Math.PI});s.put(.06,.06,.03,0,()=>s.disc(0,0,0,.09,.09,"#d9b36a",10),Math.PI/2);
  const smooth=(t:number)=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
  // The stick snaps first, the cover follows.
  return {kit:k,moves:true,parts:[{kit:c,at:[-w/2,y,.02],pose:p=>({yaw:-smooth((p.t-.2)/.8)*2.5})},{kit:s,at:[-w/2,y+h/2+.18,.04],pose:p=>({roll:.42*(p.t<.12?1-p.t/.12:0),yaw:-smooth((p.t-.2)/.8)*2.5})}]};
}
function roof():Prop{
  const k=kit(),Y=.025,end=12.2,wide=4.6;
  // One lane from where he waits to where the crew ran out of plywood: two bright lines, crash mats outside them, and arrows down the middle.
  for(const s of [-1,1]){
    k.k("plain");for(let i=0;i<19;i++){const z=end-.6-i*3.4;k.quad([s*3.7-.13,Y,z],[s*3.7+.13,Y,z],[s*3.7+.13,Y,z-2.5],[s*3.7-.13,Y,z-2.5],i%2?"#ffd23c":"#fff6df",1,150)}
    k.k("cloth");for(let i=0;i<12;i++)k.box(s*4.75,.13,-2.4-i*3.9,1.1,.24,2.5,i%2?"#2f6fb0":"#c9462f");
  }
  for(let i=0;i<11;i++)if(i!==2)for(const s of [-1,1])k.put(0,0,7.4-i*5.2,0,()=>{k.k("plain").quad(s<0?[-1.7,Y,-1.2]:[1.7,Y,-.3],s<0?[0,Y,.35]:[0,Y,1.25],s<0?[0,Y,1.25]:[0,Y,.35],s<0?[-1.7,Y,-.3]:[1.7,Y,-1.2],i<3?"#ff5a3c":"#ffd23c",1,120)});
  k.print(0,Y,end-.45,8.8,.7,hazard("#ffd23c","#c8372d"),{pitch:-Math.PI/2,px:90,warm:1});k.print(0,Y+.005,-3.1,4.6,1.5,stencil("KEEP GOING","#f4efe4"),{pitch:-Math.PI/2,yaw:Math.PI,px:110,warm:1});
  // The way out: plywood on scaffolding, all the way down to the pavement, and a rail to keep the carpenters on it.
  k.k("wood");for(let i=0;i<10;i++)k.box(0,-.05,.62+i*1.22,wide*2,.1,1.2,i%3?ply:pine);k.k("plain").box(0,-.2,end+.03,wide*2,.3,.06,"#ffd23c");
  for(const s of [-1,1]){
    const x=s*(wide-.08);k.truss([x,-.32,0],[x,-.32,end],.4);for(const z of [5.9,end-.4]){k.truss([x,-.5,z],[x,-10.8,z],.4);k.sandbag(x,z)}
    k.k("plain");for(const y of [.55,1.02])k.rod([x,y,0],[x,y,end],.035,"#ff9a3c",6);for(let i=0;i<=7;i++)k.rod([x,0,i*end/7],[x,1.02,i*end/7],.035,"#c9ced6",6);
    for(let i=0;i<4;i++)k.cylinder(x,1.1,2+i*3.3,.07,.1,"#ffe6a8",8,.05,235);
  }
  for(const [a,b] of [[-1,1],[1,-1]]){k.k("plain").rod([a*wide,-.7,end-.4],[b*wide,-10.4,end-.4],.03,steel,5);k.rod([a*wide,-.7,5.9],[b*wide,-10.4,5.9],.03,steel,5)}
  // The railing used to run right across. Somebody with a grinder had a plan.
  const rail=(a:number,b:number)=>{k.k("plain");for(const y of [.55,1.02])k.rod([a,y,-.25],[b+(b-a)/Math.abs(b-a)*(y>.8?.1:-.1),y+(y>.8?-.03:.02),-.25],.035,"#c9ced6",6);const n=Math.max(1,Math.round(Math.abs(b-a)/1.3));for(let i=0;i<=n;i++){const x=a+(b-a)*i/n;if(i<n||n<2)k.rod([x,0,-.25],[x,1.02,-.25],.035,"#c9ced6",6)}k.cylinder(b,.55,-.25,.05,.05,"#ff9a3c",6,.05,120)};
  rail(14.8,4.5);rail(-19.6,-4.5);for(const x of [-3.4,-1.8,-.2,1.4])k.cylinder(x,.05,-.25,.05,.1,"#8b919c",7);
  // The piece they took out, and the grinder that did it.
  k.put(8.4,.08,-4.6,.5,()=>{k.k("plain");for(const z of [-.24,.24])k.rod([-2.6,0,z],[2.6,0,z],.035,"#c9ced6",6);for(const x of [-2,-.6,.8,2.2])k.rod([x,0,-.24],[x,0,.6],.03,"#c9ced6",6)});k.put(7.2,.1,-2.6,.8,()=>{k.k("plain").box(0,.02,0,.14,.12,.4,"#e0a72c");k.put(0,-.02,.26,0,()=>k.cylinder(0,0,0,.12,.02,steel,12),.3)});
  k.cone(5.6,-.9);k.cone(-5.6,-.9);k.trunk(6.7,0,-7.4,.9,.5,.6,.2,"#2b2f3a","BRAVERY");
  k.put(5.8,0,-2.6,Math.PI+.25,()=>{k.k("wood").box(0,1,-.03,.1,2,.08,pine);k.k("concrete").cylinder(0,.08,0,.28,.16,"#83858a",10);k.box(0,1.5,.02,1.7,1.1,.04,ply);k.print(0,1.5,.045,1.62,1.02,sign(["NO JUMPING","TAKE 2: JUMP"],{bg:"#f1e8d2",ink:"#b3231b",font:brush,sizes:[1,1.15]}),{px:240,warm:1.4})});
  // Two work lamps that make the edge easy to find at night.
  for(const [x,a] of [[5,-2.3],[-5.2,2.3]]){k.stand(x,-.95,1.4,"#f2b21b",.4,false);k.put(x,1.5,-.95,a,()=>{k.k("plain").box(0,0,0,.42,.3,.1,"#f2b21b");k.quad([-.17,-.11,.055],[.17,-.11,.055],[.17,.11,.055],[-.17,.11,.055],"#fff3da",1,250)},.25)}k.lamp(0,2.5,-2,1.5);k.lamp(0,3,-8,1.1);k.lamp(0,2.4,8,1.3);k.lead([[3.4,-.9],[6,-1.8],[7,-6]],"#e8551f",.016);
  return {kit:k};
}
function dish():Prop{
  const k=kit();
  // The projector: a lamp house, two reels and a lens pointed at the whole city.
  k.put(-10.4,0,2,Math.PI*.5,()=>{k.k("plain");for(const a of [-.5,.5])for(const b of [-.32,.32])k.rod([a*1.3,0,b*1.5],[a*.8,.85,b*.7],.035,dark,6);k.box(0,.87,0,1.5,.07,.7,"#3a3f4c");k.put(0,1.24,-.1,0,()=>{k.box(0,0,0,.5,.62,1.05,"#7d8b86");k.box(0,.0,0,.52,.08,1.07,"#c8372d");for(let i=0;i<5;i++)k.box(0,.33,-.35+i*.13,.4,.03,.05,"#4a5550");k.put(0,.05,.68,0,()=>{k.cylinder(0,0,0,.13,.42,"#23262e",12,.16);k.cylinder(0,.21,0,.17,.05,steel,12)},Math.PI/2);k.put(0,.05,.915,0,()=>k.disc(0,0,0,.28,.28,"#fff0cc",12,240),Math.PI/2);k.rod([0,.3,-.25],[0,.62,-.3],.1,"#4a5550",8)});
    for(const [y,z,r] of [[2.05,.2,.4],[2,-.62,.36]]){k.put(.3,y,z,0,()=>{for(const s of [-.05,.05])for(let i=0;i<14;i++){const a=i/14*Math.PI*2,b=(i+1)/14*Math.PI*2;k.k("plain").quad([Math.sin(a)*r*.82,s,Math.cos(a)*r*.82],[Math.sin(a)*r,s,Math.cos(a)*r],[Math.sin(b)*r,s,Math.cos(b)*r],[Math.sin(b)*r*.82,s,Math.cos(b)*r*.82],"#c9ced6")}for(let i=0;i<5;i++){const a=i/5*Math.PI*2;k.rod([0,0,0],[Math.sin(a)*r*.85,0,Math.cos(a)*r*.85],.025,"#c9ced6",4)}k.cylinder(0,0,0,r*.6,.07,"#3a2430",14)},0,Math.PI/2);k.rod([.2,1.45,z*.5],[.27,y,z],.03,dark,5)}});
  // Cans of film on the floor, labelled by somebody careful.
  k.put(-11.8,0,4.6,.1,()=>{k.trunk(0,0,0,1.6,.62,.7,0,"#4a4f5a","VALE. PRIVATE.");for(const [x,z,n] of [[-.45,0,5],[.3,.05,3]] as [number,number,number][])for(let i=0;i<n;i++){k.k("plain").cylinder(x+Math.sin(i*2)*.02,.67+i*.075,z+Math.cos(i*3)*.02,.2,.06,i%2?"#aeb4bd":"#8b919c",16);k.cylinder(x,.705+i*.075,z,.17,.012,"#d5d9de",16)}k.print(-.45,1.032,0,.26,.13,sign(["THE TRUTH"],{bg:paper,ink:"#17181c",font:type}),{pitch:-Math.PI/2,px:600})});
  for(const [x,z] of [[-10.9,5.7],[-12.6,3.6]])k.k("plain").cylinder(x,.04,z,.21,.07,"#aeb4bd",16);
  // The monitor that shows what is on them. It is turned to the landing circle.
  k.put(-9,0,4.6,2.2,()=>{k.trunk(0,0,0,1.1,.85,.6,0,"#2b2f3a","PLAYBACK");k.k("plain").box(0,.92,0,.4,.12,.3,dark);k.box(0,1.42,-.05,1.36,.86,.1,"#17191f")});
  // The dish stands on its own mount. The bowl is a part, because it turns.
  k.k("concrete").box(12.4,.15,3,2.4,.3,2.4,"#8d8a84");k.k("plain").cylinder(12.4,.9,3,.32,1.3,"#d5d9de",12,.24);k.box(13.3,.65,3.7,.6,.8,.4,"#6d7a72");k.box(13.3,.85,3.92,.1,.06,.02,"#46f07a",0,230);
  k.lead([[12.2,4.2],[6,8.4],[-2,8.8],[-8.6,5.2]]);k.lead([[-9.4,4.4],[-10.4,3.2],[-10.6,2.6]]);k.cone(10.6,5,.9);
  const b=kit(),R=1.75,rings=5,n=18;b.k("plain").rod([0,0,0],[0,.5,0],.16,"#c9ced6",8);b.box(0,.5,-.1,.7,.36,.4,"#8b919c");
  b.put(0,1.15,.15,0,()=>{const at=(i:number,j:number):XYZ=>{const r=R*i/rings,a=j/n*Math.PI*2;return [Math.sin(a)*r,Math.cos(a)*r,r*r*.2]},way=(i:number,j:number,s:number):XYZ=>{const r=R*i/rings,a=j/n*Math.PI*2,l=Math.hypot(1,r*.4);return [-Math.sin(a)*r*.4/l*s,-Math.cos(a)*r*.4/l*s,s/l]};
    for(let i=1;i<=rings;i++)for(let j=0;j<n;j++){const q:[number,number][]=[[i-1,j],[i-1,j+1],[i,j+1],[i,j]];b.face(q.map(([u,v])=>at(u,v)),"#e9e6dc",1,0,0,q.map(([u,v])=>way(u,v,1)));b.face(q.map(([u,v])=>{const p=at(u,v);return [p[0],p[1],p[2]-.05] as XYZ}).reverse(),"#b9b5a8",1,0,0,q.map(([u,v])=>way(u,v,-1)).reverse())}
    for(let j=0;j<n;j++){const p=at(rings,j),q=at(rings,j+1);b.rod([p[0],p[1],p[2]-.02],[q[0],q[1],q[2]-.02],.04,"#c8372d",4)}for(let i=0;i<3;i++){const p=at(rings,i*6+3);b.rod([p[0]*.9,p[1]*.9,p[2]],[0,0,1.6],.022,steel,4)}b.cylinder(0,0,1.6,.1,.26,dark,8);b.put(0,0,1.62,0,()=>b.disc(0,0,0,.12,.12,"#ff3324",8,240),Math.PI/2)},-.7);
  return {kit:k,parts:[{kit:b,at:[12.4,1.5,3],pose:(p,t)=>({yaw:p.on?t*.35:2.6})}],screens:[{at:[[-9+Math.sin(2.2)*.01,1.42,4.6+Math.cos(2.2)*.01]],w:1.24,h:.7,px:[448,252],glow:1.1,yaw:2.2,key:p=>Math.floor(p.t*240),
    // Nothing on it until somebody presses play.
    draw(g,w,h,p){if(p.t)footage(g,w,h,5,p.t*40);else{g.fillStyle="#0b0d14";g.fillRect(0,0,w,h);g.fillStyle="#46f07a";g.font=plainly.replace("@",String(h*.1));g.textAlign="center";g.fillText("PRESS PLAY",w/2,h*.54)}}}]};
}
// Clean, new, and labelled in very neat writing. `text` is the name.
function can():Prop{
  const k=kit();k.k("plain").cylinder(0,0,0,.24,.09,"#dfe3e9",28);k.cylinder(0,.05,0,.225,.012,"#f3f5f8",28);
  return {kit:k,screens:[{at:[[0,.066,0]],w:.36,h:.2,px:[720,400],glow:.12,pitch:-Math.PI/2,key:p=>p.text??"",draw(g,w,h,p){
    g.fillStyle=paper;g.fillRect(0,0,w,h);g.strokeStyle="#c8372d";g.lineWidth=h*.03;g.strokeRect(h*.05,h*.05,w-h*.1,h*.9);g.fillStyle="#17181c";g.textAlign="center";g.textBaseline="middle";
    g.font=type.replace("@",String(h*.42));g.fillText((p.text??"").toUpperCase(),w/2,h*.4,w*.84);g.font=type.replace("@",String(h*.2));g.fillText("SATURDAY",w/2,h*.75)}}]};
}
// Nothing but smoke. It hangs where it was made and says which way he went, red enough to be read against the sea.
const smoke=():Prop=>({kit:kit(),moves:true,puffs:[{at:[0,1.3,-4.6],rate:32,as:{vx:0,vy:1.5,vz:0,life:2.2,size:.26,grow:1.9,color:"#d63a36",alpha:.095,drag:.2}}]});
// Fire. A flame is a puff that is brighter than the lamps, small and quick at the bottom and gone before it is a cloud. The last five are on whoever stands at `burning`.
const burning:XYZ=[-2.5,.02,-2.9];
function blaze():Prop{
  const k=kit(),lit=(at:XYZ,rate:number,size:number,color="#ff7a24",life=.62)=>({at,rate,as:{life,size,grow:-.35,color,glow:.85,alpha:.62,gravity:-1.6,drag:.2,vx:.35,vz:.05}});
  // What fell off it: a door, a hubcap and two tires.
  k.put(2.9,.05,-2.1,.7,()=>k.k("plain").box(0,0,0,1.1,.07,.8,"#6b5420"));k.k("plain").cylinder(-3.6,.04,1.1,.24,.05,"#8b919c",14);k.tyres(3.6,.9,2);k.lamp(-.6,1.9,-1.6,3.4);
  return {kit:k,moves:true,puffs:[
    ...([[-1.5,.9,.2],[-.8,1.3,-.5],[0,1.5,.4],[.7,1.4,-.4],[1.5,1,.1],[-.2,.8,-1]] as XYZ[]).flatMap(p=>[lit(p,16,.62),lit([p[0]+.2,p[1]-.15,p[2]],9,.34,"#ffc04a")]),
    ...([[0,.8,0],[-1,1.2,0]] as XYZ[]).map(at=>({at,rate:9,as:{life:2.6,size:.7,grow:1.1,color:"#3a3436",alpha:.3,vy:2.4,vx:.7}})),
    ...([[0,1.5,.16],[-.26,1.36,.05],[.26,1.36,.05],[-.3,.95,.05],[.1,.7,.14],[-.42,1.7,0],[.42,1.7,0]] as XYZ[]).map(([x,y,z],i)=>lit([burning[0]+x,burning[1]+y,burning[2]+z],34,.2,i%2?"#ffb040":"#ff7a24",.3)),
  ]};
}
const ease=(t:number)=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
// The top of the stairs on Crown Tower. The walls are thick enough to look like a building and thin enough to have a person inside.
function hatch():Prop{
  const k=kit(),wall:Paint="#c9b48a";
  k.k("plaster");for(const s of [-1,1])k.box(s*1.05,1.32,-1.3,.9,2.64,2.6,wall,0,0,true);k.box(0,1.32,-2.5,1.2,2.64,.2,wall,0,0,true);k.box(0,2.37,-1.3,1.2,.54,2.6,wall,0,0,true);
  k.k("concrete").box(0,2.72,-1.3,3.3,.16,2.9,"#8d8a84");k.box(0,.03,-1.2,1.18,.06,2.4,"#6d6a66");k.k("ribbed").box(1.0,2.98,-1.7,.8,.4,.8,steel);
  // A lamp in a cage over the door, and a frame that has been painted once too often.
  k.k("plain");for(const s of [-1,1])k.box(s*.62,1.06,.03,.08,2.16,.08,"#5a5f6a");k.box(0,2.15,.03,1.32,.09,.08,"#5a5f6a");k.box(0,2.42,.06,.34,.1,.1,dark);k.box(0,2.36,.1,.24,.08,.12,"#ffe2a0",0,220);k.lamp(0,1.9,.9,.5);
  // The light of the lift behind whoever is standing there, so that he is somebody and not a hole.
  k.box(0,1.25,-2.38,.86,2.3,.03,"#c98a4a",0,90);for(const s of [-1,1])k.box(s*.5,1.25,-2.34,.07,2.3,.06,"#ffe2a0",0,235);k.box(0,2.06,-1.1,.5,.05,.5,"#ffe9bd",0,235);k.lamp(0,1.75,-.75,1.1);
  k.print(1.08,1.62,.012,.66,.44,sign(["ROOF DOOR","OPENS FROM","THIS SIDE ONLY"],{bg:"#f1e8d2",ink:"#8d2f27",sizes:[1.2,.8,.8]}));k.sandbag(1.32,.4,.3);
  const d=kit();d.k("ribbed").box(.55,1.04,-.03,1.1,2.06,.06,"#a8392f");d.k("plain").box(.55,1.02,.02,1.02,.12,.05,"#8d2f27");d.box(.95,1.02,.06,.1,.2,.08,steel);d.rod([.2,1.32,.05],[1.06,1.32,.05],.03,steel,6);d.print(.55,1.66,.006,.66,.2,sign(["NO WAY BACK"],{bg:"#f2b21b",ink:"#17181c"}));
  return {kit:k,parts:[{kit:d,at:[-.55,.02,0],pose:p=>({yaw:-ease(p.t)*1.9})}]};
}
// Three screens on the front of the tower. They wake up one after another as t goes from 0 to 1, and the words are the name on the picture.
function vision():Prop{
  const k=kit(),big=[[0,9.4,13.4],[-12.4,7.8,7.6],[12.4,7.8,7.6]];k.k("plain");
  for(const [x,y,w] of big){const h=w*.5625;k.box(x,y,.22,w+.5,h+.5,.34,dark);k.box(x,y+h/2+.34,.26,w*.6,.14,.5,steel);for(const s of [-1,1])k.rod([x+s*w*.4,y-h/2-.2,.1],[x+s*w*.4,y-h/2-.9,-.1],.06,steel,6)}
  // What they throw on the faces under them.
  for(const x of [-5,1,7])k.lamp(x,3.8,6,3);
  return {kit:k,screens:big.map(([x,y,w],i)=>({at:[[x,y,.41]] as XYZ[],w,h:w*.5625,px:(i?[320,180]:[640,360]) as [number,number],glow:1.6,key:(p:Pose,t:number)=>(p.t*3.4<i?"off":Math.floor((t+p.t)*10))+(p.text??""),draw:(g:CanvasRenderingContext2D,w:number,h:number,p:Pose,t:number)=>{if(p.t*3.4<i){g.fillStyle="#0d1018";g.fillRect(0,0,w,h);return}broadcast(g,w,h,t,Math.min(1,(p.t*3.4-i)*1.1),i?"":p.text)}}))};
}
// The roller door at Nana Bolt's. Its foot is at y 0, and it goes up behind the wall over the mouth.
function roller():Prop{
  const k=kit();for(let i=0;i<24;i++){const y=.42+i*.29;k.k("plain").box(0,y,0,23.6,.24,.09,i%2?"#c9742c":"#bd6a26");k.box(0,y+.145,-.01,23.6,.05,.05,"#7d451b")}
  k.box(0,.14,0,23.8,.28,.2,"#23262e");k.k("rubber").box(0,.02,0,23.7,.07,.16,"#121317");
  for(const s of [0,1]){k.print(0,.14,s?-.105:.105,23.6,.24,hazard(),{yaw:s?Math.PI:0,px:60});k.print(0,3.4,s?-.05:.05,11,1.9,stencil("NANA BOLT",cream),{yaw:s?Math.PI:0,px:90})}
  for(const x of [-11.6,11.6]){k.k("plain").box(x,.34,0,.3,.4,.24,amber);k.box(x,.34,.13,.12,.12,.02,red,0,200)}
  // The one lamp that is on once it is down, over the bonnet.
  k.k("plain").rod([-1.6,7.2,-6.5],[-1.6,5.3,-6.5],.02,dark,3);k.cylinder(-1.6,5.2,-6.5,.42,.3,"#2f6d5a",12,.12);k.disc(-1.6,5.04,-6.5,.7,.7,"#ffe3a6",12,240);k.lamp(-1.6,4.6,-6.5,2.4);
  return {kit:k,moves:true};
}
// The ground a torch lights. The torch itself is in the hand of whoever stands there. The light stops where his eyes do: `text` is how far each ray got, in fifths of a metre.
function torch():Prop{
  const wide=Math.sin(beam.half)*beam.far*2;
  const draw:Screen["draw"]=(g,w,h,p)=>{
    const list=p.text?.split(",").map(Number);if(!p.on||!list||list.length<rays)return;const u=h/beam.far,warm=p.t,at=(i:number,k=1):[number,number]=>{const a=beam.half*(i/(rays-1)*2-1),d=list[i]/5*u*k;return [w/2-Math.sin(a)*d,h-Math.cos(a)*d]};
    const glow=g.createRadialGradient(w/2,h,0,w/2,h,h),tint=(a:number)=>`rgba(255,${Math.round(236-warm*92)},${Math.round(186-warm*140)},${a})`;glow.addColorStop(0,tint(.24));glow.addColorStop(.06,tint(.78+warm*.22));glow.addColorStop(.55,tint(.5+warm*.4));glow.addColorStop(.9,tint(.28+warm*.4));glow.addColorStop(1,tint(0));
    g.fillStyle=glow;g.beginPath();g.moveTo(w/2,h);for(let i=0;i<rays;i++)g.lineTo(...at(i));g.fill();
    // Its sides, and the edge of a shadow in it, fade over the last metre in steps too small to see, first in colour and then altogether, and there is no light at all past where he can see.
    g.beginPath();for(const i of [0,rays-1]){g.moveTo(w/2,h);g.lineTo(...at(i))}for(let i=1;i<rays;i++)if(Math.abs(list[i]-list[i-1])>15){g.moveTo(...at(i-1));g.lineTo(...at(i))}g.lineCap="round";for(const how of ["source-atop","destination-out"] as const){g.globalCompositeOperation=how;for(let i=8;i;i--){g.globalAlpha=1-Math.sqrt(1-1/i);g.lineWidth=i*.28*u;g.stroke()}}g.globalAlpha=1;g.globalCompositeOperation="source-over";
  };
  return {kit:kit(),moves:true,screens:[{at:[[0,.05,beam.far/2]],w:wide,h:beam.far,px:[Math.round(wide/beam.far*320),320],glow:.1,light:true,yaw:Math.PI,pitch:-Math.PI/2,key:p=>p.on?p.text+","+Math.round(p.t*8):"",draw}]};
}
// Under the sheet: a yellow bonnet, a dark windscreen and a fare that has been running for years.
// `t` lifts it: a little and the back hem is up in somebody's hands, all the way and the camera is in there with it.
function meter():Prop{
  const under=kit(),k=kit(),flap=kit(),roof:Paint="#26221c";k.k("cloth");k.quad([.95,.2,-.5],[-.95,.2,-.5],[-.95,1.32,-.42],[.95,1.32,-.42],roof);k.quad([.95,1.32,-.42],[-.95,1.32,-.42],[-.8,1.22,1],[.8,1.22,1],roof);for(const s of [-1,1])k.quad([s*.95,.2,s>0?-.5:1],[s*.95,.2,s>0?1:-.5],[s*.85,1.25,s>0?1:-.5],[s*.85,1.25,s>0?-.5:1],roof);
  k.k("coat").box(0,.5,.1,1.8,.24,1.1,"#e0a72c");k.box(0,.63,-.05,1.7,.05,.5,"#c98f1e");k.k("plain");for(let i=0;i<9;i++)k.box(-.72+i*.18,.6,.655,.09,.09,.012,i%2?"#17181c":"#f1e8d2");
  k.box(0,.82,-.1,.44,.28,.2,"#17181c");k.box(0,.82,.002,.4,.24,.012,"#0c0d10");for(const s of [-1,1])k.cylinder(s*.26,.82,-.08,.018,.06,"#8b919c",8);k.put(.27,.93,-.06,0,()=>k.rod([0,-.02,0],[.02,.15,.02],.012,"#c9ced6",6));k.box(.29,1.09,-.04,.13,.07,.02,"#c8372d");
  k.print(0,.735,.012,.34,.045,sign(["FOR HIRE     WAITING     TARIFF 1"],{bg:"",ink:"#c9a86a",font:type}),{px:900,glow:.5});
  // A photograph somebody tucked into the corner of the glass.
  k.print(-.33,.78,.01,.13,.17,(g,w,h)=>{g.fillStyle="#e9dfc6";g.fillRect(0,0,w,h);g.fillStyle="#7e95a3";g.fillRect(w*.08,h*.07,w*.84,h*.72);car(g,w*.58,h*.76,w*.66,"#e0a72c");g.fillStyle="#3a2a20";g.beginPath();g.arc(w*.26,h*.38,w*.09,0,7);g.fill();g.fillRect(w*.18,h*.48,w*.17,h*.3);g.beginPath();g.arc(w*.45,h*.55,w*.065,0,7);g.fill();g.fillRect(w*.39,h*.62,w*.12,h*.17)},{px:1400,warm:.8});
  under.lamp(0,.8,.5,.35);
  flap.k("cloth");for(let i=0;i<8;i++){const at=(n:number,z:number,y:number):XYZ=>[(n/4-1)*.97,y+Math.sin(n*2.1)*.02*z,-1.95-z*(.98+.03*Math.sin(n*1.7))];flap.quad(at(i+1,0,.98),at(i,0,.98),at(i,1,1.1),at(i+1,1,1.1),"#a39a78",1-.05*(i%2));flap.quad(at(i+1,1,1.1),at(i,1,1.1),at(i,1.03,.98),at(i+1,1.03,.98),"#8f8768")}
  // It runs from the moment the cover is off, and never past what it reads at the end of the story.
  let bare=0;const fare=(p:{t:number},t:number)=>{if(p.t<.5)bare=t;return (48216.6+Math.min(8,Math.max(0,Math.floor(t-bare)))*.2).toFixed(2)};
  return {kit:under,parts:[{kit:k,pose:p=>({show:p.t>.5})},{kit:flap,pose:p=>({show:p.t>0&&p.t<.5})}],screens:[
    {at:[[0,.845,.0125]],w:.37,h:.13,px:[592,208],glow:1.5,key:fare,draw(g,w,h,p,t){digits(g,w,h,fare(p,t))}},
    // From outside it is only a red light that comes and goes under the hem.
    {at:[[0,.03,0]],w:3.6,h:6.2,px:[116,200],glow:1.6,yaw:Math.PI,pitch:-Math.PI/2,key:(_p,t)=>t%1<.5?1:0,draw(g,w,h,_p,t){const c=g.createRadialGradient(w/2,h/2,w*.2,w/2,h/2,w*.5);c.addColorStop(0,"rgba(255,58,40,"+(t%1<.5?.5:.22)+")");c.addColorStop(1,"rgba(255,58,40,0)");g.save();g.translate(0,h/2);g.scale(1,h/w);g.translate(0,-h/2+(h-w)/2-(h-w)/2);g.fillStyle=c;g.fillRect(0,-h,w,h*3);g.restore()}}]};
}
// One wreck form, close enough to read: what it is about, or "DRIVER|name" for the last one in the pile. "CAR||DAY" has a day on it and nobody's signature yet.
// The house paper: a heading to be read across a room, and one small line nobody reads.
function blank(g:CanvasRenderingContext2D,w:number,h:number,title:string,no:string){
  const put=(s:string,x:number,y:number,px:number,font=type,align:CanvasTextAlign="left",tint="#17181c")=>{g.font=font.replace("@",String(px));g.textAlign=align;g.textBaseline="alphabetic";g.fillStyle=tint;g.fillText(s,x,y,w*.84)},rule=(y:number)=>{g.fillStyle="#b7ad95";g.fillRect(w*.08,y,w*.84,2)};
  g.fillStyle=paper;g.fillRect(0,0,w,h);put("VALE PICTURES",w*.08,h*.05,h*.024,plainly,"left","#8b2a22");put(no,w*.92,h*.05,h*.024,plainly,"right","#8b8474");put(title,w/2,h*.151,h*.112,plainly,"center");rule(h*.17);
  put("SIGNED",w*.08,h*.72,h*.026,plainly,"left","#8b8474");rule(h*.91);put("DO NOT READ BEFORE SIGNING",w/2,h*.965,h*.021,plainly,"center","#8b8474");return {put,rule};
}
export function wreck(g:CanvasRenderingContext2D,w:number,h:number,about:string){
  const [name="",who,day]=about.split("|"),blue="#1f3f9a",{put,rule}=blank(g,w,h,"WRECK FORM","FORM 9");
  if(!who){put("VEHICLE",w*.08,h*.225,h*.024,plainly,"left","#8b8474");put(name,w*.08,h*.28,h*.05);rule(h*.3);put("CONDITION",w*.08,h*.35,h*.024,plainly,"left","#8b8474");put("DESTROYED IN FILMING",w*.08,h*.4,h*.043);rule(h*.42);put(day?"DATE":"OWNER TOLD",w*.08,h*.47,h*.024,plainly,"left","#8b8474");put(day??"BY LETTER, WITH PHOTOGRAPH",w*.08,h*.515,h*(day?.05:.036));rule(h*.535);within(g,w*.72,h*.62,()=>{g.rotate(-.2);g.strokeStyle="#c8372d";g.lineWidth=7;g.strokeRect(-w*.19,-h*.045,w*.38,h*.09);put("WRECKED",0,h*.023,h*.064,plainly,"center","#c8372d")})}
  else{put("DRIVER RESPONSIBLE",w*.08,h*.225,h*.026,plainly,"left","#8b2a22");put(who,w*.08,h*.335,h*.095);rule(h*.36);put("HIRED BY",w*.08,h*.41,h*.024,plainly,"left","#8b8474");put("NOBODY. SEE DRIVER.",w*.08,h*.455,h*.04);rule(h*.475);put("DATE",w*.08,h*.525,h*.024,plainly,"left","#8b8474");put("MONDAY",w*.08,h*.585,h*.06);rule(h*.605)}
  // Large, generous, and a star at the end, as on the photographs.
  if(!day){autograph(g,"Khan",w*.44,h*.855,h*.17,blue,-.07,2);within(g,w*.83,h*.745,()=>{g.strokeStyle=blue;g.lineWidth=h*.007;g.lineJoin="round";g.beginPath();for(let i=0;i<=5;i++){const a=i*Math.PI*.8;g.lineTo(Math.sin(a)*h*.05,-Math.cos(a)*h*.05)}g.stroke()})}
}
// One at a time, on the pile. What it is about is in `text`.
function form():Prop{
  const k=kit();for(const [y,a,c] of [[-.026,.07,"#ddd4be"],[-.018,-.05,"#e6dec9"],[-.01,.03,"#ece5d3"]] as [number,number,string][])k.put(a*.2,y,0,a,()=>k.k("plain").box(0,0,0,.42,.006,.58,c));
  return {kit:k,screens:[{at:[[0,0,0]],w:.42,h:.58,px:[840,1160],glow:.12,pitch:-Math.PI/2,key:p=>p.text??"",draw:(g,w,h,p)=>wreck(g,w,h,p.text??"")}]};
}
// Mrs. Gupta's pads, worn on arms that hinge at her shoulders. `t` is which one is up: 1 for the one on his left, -1 for the other, 0 for neither.
function pads():Prop{
  const mitt=(s:number)=>{const k=kit();k.put(0,0,.55,0,()=>{
      k.k("cloth");k.put(0,0,0,0,()=>k.cylinder(0,-.05,0,.185,.085,s<0?"#8f1d2c":"#1f3f8f",18,.165),Math.PI/2);k.put(0,0,.036,0,()=>k.cylinder(0,0,0,.15,.012,"#f1e8d2",18),Math.PI/2);k.box(0,-.05,-.075,.15,.1,.07,dark);
      if(s<0){k.print(0,.005,.054,.19,.225,khan(),{px:1500,warm:.6});for(const [x,y] of [[-.075,.105],[.075,.105],[-.075,-.1],[.075,-.1]])k.print(x,y,.057,.07,.026,sign([""],{bg:"#e9dfb4"}),{px:200})}
      else for(const [r,c] of [[.12,"#c8372d"],[.075,"#f1e8d2"],[.04,"#c8372d"]] as [number,string][])k.print(0,0,.052+(.13-r)*.02,r*2,r*2,(g,w)=>{g.fillStyle=c;g.beginPath();g.arc(w/2,w/2,w/2,0,7);g.fill()},{px:600})});
    return {kit:k,at:[s*.19,1.26,.04] as XYZ,pose:(p:Pose)=>{const up=Math.max(0,-s*p.t);return {pitch:.62-up*.72+Math.max(0,s*p.t)*.4,yaw:-s*up*.12,y:up*.05}}}};
  return {kit:kit(),parts:[mitt(-1),mitt(1)],moves:true};
}
// The envelope she kept is the one in her hand. This only says where to look.
const clue=():Prop=>({kit:kit(),moves:true});
// Nine years of "Khan Sings", at the kerb, with the one word left to say.
function album():Prop{
  const k=kit();k.k("wood").box(0,.32,0,1.7,.08,.8,ply);for(const z of [-.37,.37])k.box(0,.49,z,1.7,.26,.05,pine);for(const x of [-.83,.83])k.box(x,.49,0,.05,.26,.8,pine);k.box(0,.49,0,.04,.24,.72,pine);
  for(const [x,z] of [[-.62,-.3],[.62,-.3],[-.62,.3],[.62,.3]]){k.box(x,.23,z,.06,.12,.08,steel);k.put(x,.12,z,0,()=>k.cylinder(0,0,0,.12,.06,"#17181c",12),Math.PI/2)}
  k.k("plain");for(const s of [-1,1])for(let i=0;i<11;i++)k.put(s*.42,.37,-.29+i*.055,0,()=>k.box(0,.3,0,.6,.6,.014,["#5b2a86","#f7f1e2","#f0517a"][i%3]),-.2+i*.006);
  for(const s of [-1,1])k.put(s*.42,.37,.275,0,()=>k.print(0,.3,.009,.6,.6,khan(true),{px:900}),-.14);
  k.k("wood");for(const x of [-.6,.6])k.box(x,1.18,-.37,.05,1.55,.05,pine);k.box(0,1.71,-.335,1.4,.52,.04,ply);k.print(0,1.71,-.31,1.34,.46,sign(["PLEASE"],{bg:"#f1e8d2",ink:"#c8372d",font:brush,pad:.08}),{px:420});k.print(0,.49,.398,1.5,.2,sign(["KHAN SINGS. TAKE ONE. TAKE NINE."],{bg:"#5b2a86",ink:"#ffe08a",pad:.14}),{px:420});
  return {kit:k};
}
// Mango Records from the inside. x is mirrored, because a room counts from whoever walks in.
function stock():Prop{
  const k=kit(),colors=["#f0483e","#2fa6a0","#ffd26f","#5b2a86","#ff8fb8","#3a6fd0","#f1e8d2","#24304a"];let n=0;
  // Only paint, so that nobody looking in through the wall sees the back of them.
  const cover=(x:number,y:number,z:number,yaw:number)=>{const i=n++,a=colors[i*5%8],b=colors[(i*5+3+i%2)%8];k.print(x,y,z,.64,.64,(g,w)=>{g.fillStyle="#2a1b1e";g.fillRect(0,0,w,w);g.fillStyle=a;g.fillRect(w*.02,w*.02,w*.96,w*.96);g.fillStyle=b;
    if(i%4===0){for(const r of [.34,.2]){g.fillStyle=r>.3?b:a;g.beginPath();g.arc(w*.5,w*.56,w*r,0,7);g.fill()}g.fillStyle=b}else if(i%4===1)for(let j=0;j<4;j++)g.fillRect(w*.02,w*(.26+j*.18),w*.96,w*.08);else if(i%4===2){g.beginPath();g.moveTo(w*.12,w*.9);g.lineTo(w*.5,w*.24);g.lineTo(w*.88,w*.9);g.fill()}else g.fillRect(w*.44,w*.24,w*.42,w*.62);g.fillRect(w*.1,w*.09,w*(.3+i%3*.16),w*.07)},{yaw,px:210,glow:.12})};
  for(const y of [2.05,2.85])for(const s of [-1,1]){for(let z=1.1;z<8;z+=.84)cover(s*6.4,y,z,-s*Math.PI/2);for(let x=2;x<6;x+=.84)cover(s*x,y,.09,0)}
  // The rack he may ignore.
  k.put(-1.75,0,.75,.35,()=>{k.k("plain");for(const x of [-.36,.36])k.rod([x,0,-.2],[x,1.62,-.2],.02,steel,6);for(const [y,z] of [[.35,.12],[.95,0]]){k.box(0,y,z-.05,.76,.04,.24,steel);for(let i=0;i<3;i++)k.put(0,y+.31,z-.1+i*.03,0,()=>k.box(0,0,0,.6,.6,.014,i%2?"#f0517a":"#5b2a86"),-.14);k.put(0,y+.31,z-.028,0,()=>k.print(0,0,.009,.6,.6,khan(true),{px:700,glow:.3}),-.14)}
    k.box(0,1.68,-.18,.8,.2,.03,"#ffd21f");k.print(0,1.68,-.16,.78,.18,sign(["MARKED DOWN"],{bg:"#ffd21f",ink:"#c0201c",font:plainly,pad:.08}),{px:500,glow:.3})});
  // Indoors only what moves is on the list of things that cast a shadow.
  return {kit:k,moves:true};
}
// Vale's shipping list, held close to the chest. `t` is how much of it has been read: three lines, and the words come up under a finger.
function list():Prop{
  const k=kit(),skin="#c08a60",lines=[["SIX CARS","FIRST ON: THE CREAM SEDAN"],["ONE FERRY","FROM THE MARINA"],["SIX O'CLOCK","KINDLY BE PROMPT"]],row=(i:number)=>.074-i*.098;
  k.k("plain").box(0,0,-.003,.54,.36,.004,"#e4dbc6");k.box(0,.001,-.0045,.012,.36,.002,"#cfc4a8");for(const s of [-1,1])k.put(s*.272,-.162,.012,0,()=>k.pillow(.034,.085,.026,skin),0,s*.5);
  const tip=kit();tip.k("plain").put(.235,0,.014,0,()=>{tip.pillow(.024,.075,.022,skin);tip.put(.004,-.05,-.004,0,()=>tip.pillow(.03,.06,.028,skin),0,-.2)},0,1.2);
  return {kit:k,moves:true,parts:[{kit:tip,at:[0,0,0],pose:p=>({show:p.t<1,y:row(Math.min(2,Math.floor(p.t*3)))-.012})}],screens:[{at:[[0,0,0]],w:.54,h:.36,px:[1350,900],glow:.42,key:p=>p.t.toFixed(3),draw(g,w,h,p){
    g.fillStyle=paper;g.fillRect(0,0,w,h);g.strokeStyle="#d8cdb2";g.lineWidth=3;g.beginPath();g.moveTo(w/2,0);g.lineTo(w/2,h);g.stroke();g.textBaseline="alphabetic";g.textAlign="left";
    const put=(s:string,x:number,y:number,px:number,tint:string,font=plainly)=>{g.font=font.replace("@",String(px));g.fillStyle=tint;g.fillText(s,x,y,w*.82)};put("VALE PICTURES",w*.05,h*.085,h*.05,"#8b2a22");g.textAlign="right";put("SHIPPING",w*.95,h*.085,h*.05,"#8b8474");g.textAlign="left";
    lines.forEach(([big,small],i)=>{const y=h*(.29+i*.272),k=Math.min(1,Math.max(0,p.t*3-i)),all=big.length+small.length,n=Math.floor(k*all*1.25);g.fillStyle="#d8cdb2";g.fillRect(w*.05,y-h*.19,w*.9,3);
      // Not read yet is only a smudge of type.
      if(k<1){g.fillStyle="#e6ddc6";g.fillRect(w*.05,y-h*.125,w*.5,h*.12);g.fillRect(w*.05,y+h*.022,w*.6,h*.034)}
      if(n){g.fillStyle=paper;g.fillRect(w*.04,y-h*.135,w*.56*Math.min(1,n/big.length),h*.14);put(big.slice(0,n),w*.05,y,h*.17,"#17181c")}if(n>big.length){g.fillStyle=paper;g.fillRect(w*.04,y+h*.015,w*.66*Math.min(1,(n-big.length)/small.length),h*.05);put(small.slice(0,n-big.length),w*.05,y+h*.06,h*.056,"#a03a30",type)}});
  }}]};
}
export const props:Record<string,()=>Prop>={stock,list,roller,balloons,torch0:torch,torch1:torch,torch2:torch,torch3:torch,meter,form,can,smoke,blaze,pads,clue,album,lot,carts,cart,yard,tarps,ferry,light0:()=>light(0),light1:()=>light(1),light2:()=>light(2),light3:()=>light(3),light4:()=>light(4),grid,box,drivein,row,chart,garage,clapper,roof,dish,hatch,vision,...lesson,...corners(trolley,cover)};
