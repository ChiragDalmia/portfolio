import type { XYZ } from "../../../city/mesh";
import { Kit,amber,cream,pine,red,steel,teal } from "./kit";
import { autograph,billed,brush,car,plainly,sign,type,within,type Draw } from "./print";
import type { Prop } from "./props";

// The last scene, and the five things nobody is told about. Same workshop as props.ts, same rules.
type G=CanvasRenderingContext2D;
const paper="#efe7d3",ink="#17181c",kit=()=>new Kit();
// A long name in a list is squeezed before it runs into its price.
const say=(g:G,s:string,x:number,y:number,px:number,tint=ink,font=plainly,align:CanvasTextAlign="center")=>{g.font=font.replace("@",String(px));g.textAlign=align;g.textBaseline="middle";g.fillStyle=tint;g.fillText(s,x,y,align==="left"?px*10.8:undefined)};
// He painted it himself, so no two letters agree.
const own:Draw=(g,w,h)=>{
  g.fillStyle="#f3ead2";g.fillRect(0,0,w,h);g.strokeStyle="#ddd0ae";g.lineWidth=3;for(let i=1;i<5;i++){g.beginPath();g.moveTo(0,h*i/5+Math.sin(i)*3);g.bezierCurveTo(w*.3,h*i/5+4,w*.6,h*i/5-5,w,h*i/5+2);g.stroke()}
  const hand=(s:string,y:number,px:number,tint:string)=>{g.font=brush.replace("@",String(px));g.textBaseline="alphabetic";g.textAlign="left";const all=g.measureText(s).width;let x=(w-all)/2;[...s].forEach((c,i)=>{g.save();g.translate(x,y+Math.sin(i*2.3)*px*.025);g.rotate(Math.sin(i*3.7)*.025);g.fillStyle=tint;g.fillText(c,0,0);x+=g.measureText(c).width;g.restore()})};
  hand("Driver wanted.",h*.52,h*.47,"#b3281f");hand("Experience optional.",h*.88,h*.31,"#22314d");g.strokeStyle="#b3281f";g.lineWidth=h*.022;g.lineCap="round";g.beginPath();g.moveTo(w*.26,h*.61);g.bezierCurveTo(w*.4,h*.57,w*.6,h*.65,w*.74,h*.585);g.stroke();
};
// `y` is where its middle is. `t` is how far it leans: a half is level. The ropes end at the parapet, so the parts of them that are over it are not there.
const sign10=():Prop=>{
  const b=kit(),up=.62,step=.8;b.k("wood").box(0,0,0,7,1.24,.08,"#7a5230");b.print(0,0,.045,6.84,1.08,own,{px:130,warm:1.3,glow:.12});for(const x of [-2.6,2.6])b.k("plain").box(x,up-.04,.03,.16,.2,.12,steel);
  const rope=(i:number)=>{const k=kit();k.k("cloth");for(const x of [-2.6,2.6])k.rod([x,up+i*step,.02],[x,up+(i+1)*step,.02],.018,"#c9ab72",5);return k};
  return {kit:kit(),moves:true,parts:[{kit:b,pose:p=>({roll:(p.t-.5)*.5})},...[0,1,2,3,4].map(i=>({kit:rope(i),thin:true,pose:(p:{y:number})=>({show:p.y+up+(i+1)*step<6.35})}))]};
};
const shutter=():Prop=>{
  const k=kit(),c=kit(),z=2.06;c.k("ribbed");for(let i=0;i<19;i++)c.box(-3.9,.1+i*.14,z,5.3,.128,.05,i%2?"#3f7f86":"#458a92");c.k("plain").box(-3.9,.03,z,5.3,.07,.09,"#2b5c62");for(const s of [-.5,.5])c.box(-3.9+s,.24,z+.05,.05,.12,.06,steel);c.box(-3.9,.3,z+.06,1.05,.04,.04,steel);
  c.print(-4.9,1.62,z+.035,1.15,.8,(g,w,h)=>{g.fillStyle=paper;g.fillRect(0,0,w,h);say(g,"SHUT TILL",w/2,h*.26,h*.25);say(g,"SUMMER",w/2,h*.52,h*.27);say(g,"which one?",w*.56,h*.82,h*.15,"#2c4fa8",brush)},{px:260});for(const s of [-1,1])c.k("plain").put(-4.9+s*.5,2.0,z+.04,0,()=>c.box(0,0,0,.2,.07,.004,amber),0,s*.7);
  k.k("plain").box(-1.42,.05,2.5,.1,.08,.07,"#d9b36a",.4);k.run([[-1.46,.08,2.5],[-1.46,.16,2.48],[-1.38,.16,2.52],[-1.38,.08,2.52]],.012,steel,5);
  return {kit:k,moves:true,parts:[{kit:c,pose:p=>({y:2.35*p.t})}]};
};
// A sidewalk as wide as he says it is.
const curb=():Prop=>{
  const k=kit(),w=13.2,d=4.6,h=.12;k.k("concrete").box(-.2,h/2-.1,-.12,w,h+.2,d-.25,"#b9b2a4");for(let i=0;i<13;i++)k.box(-.2-w/2+w/13*(i+.5),h/2-.1,d/2-.12,w/13-.03,h+.21,.26,i%2?"#d6d0c3":"#cdc6b7");
  k.k("plain");for(let i=1;i<6;i++)k.tape(-.2-w/2+i*w/6,-.12,.025,d-.25,"#8f887b",0,h+.004);k.tape(-.2,0,w,.025,"#8f887b",0,h+.004);
  k.print(4.1,h+.012,1.62,2.7,.62,sign(["NO PARKING"],{bg:"",ink:"#c99a1e",font:plainly,pad:.02}),{pitch:-Math.PI/2,px:150});return {kit:k};
};
// The tenth. It has been everywhere, and nobody has explained it. `on` is the clapperboard standing in it, its face to whoever pushes.
const tenth=(trolley:(k:Kit,z:number,flap?:string)=>void,cover:Draw)=>():Prop=>{
  const k=kit(),b=kit();trolley(k,-.42,teal);k.print(0,.9,-.36,.38,.1,sign(["10"],{bg:paper,ink,font:plainly,pad:.02}),{px:700,yaw:Math.PI});
  // It has kept something from everywhere it went: a cone, some weed from the harbour, a record nobody wanted.
  k.put(-.08,.56,-.08,.3,()=>k.cone(0,0,.42));k.k("leaf").run([[.27,.98,-.1],[.3,.7,-.02],[.26,.5,.1]],.02,"#2f6b3f",4);k.k("plain").put(.1,.7,.12,.3,()=>{k.box(0,0,0,.3,.3,.012,"#d99a22");k.disc(0,.02,0,.01,.01,ink)},-.35);
  b.put(0,1.4,.02,Math.PI+.09,()=>{b.k("plain").box(0,0,0,1.4,.07,.96,"#191b22");b.box(0,.01,-.56,1.4,.075,.14,"#f4f1e8");for(let i=0;i<6;i++)b.box(-.58+i*.235,.012,-.56,.11,.078,.142,ink);b.print(0,.038,.0,1.34,.92,cover,{pitch:-Math.PI/2,px:480,warm:1})},.85,-.03);
  return {kit:k,moves:true,parts:[{kit:b,pose:p=>({show:p.on})}]};
};
// Every dollar since the first night, on one sheet of paper. It starts in Khan's hand and ends some way down the sidewalk.
// The top of it is a thing in his hands. The rest is on the ground.
const items:[string,string][]=[["Roof tape","40"],["Lunch","12"],["Dramatic pauses, two","30"],["Cone, one","8"],["Nap, one","30"],["Bolt, one","5"],["Performance as bolt","85"],["Album, one","20"],["Hearing the album","20"],["Suit, pressed","60"],["Door, four hours of","100"],["Posters, five","50"],["Final form, observed","50"]];
const list=(from:number,to:number,head=false):Draw=>(g,a,b)=>{g.fillStyle=paper;g.fillRect(0,0,a,b);const n=to-from+(head?2.4:0),u=b/n;let y=u*(head?2.9:.5);if(head){say(g,"INVOICE",a/2,u*.95,a*.15);say(g,"to Khan",a/2,u*1.9,a*.08,ink,type)}
    for(const [t,v] of items.slice(from,to)){say(g,t,a*.06,y,Math.min(u*.62,a*.066),ink,type,"left");say(g,v,a*.94,y,Math.min(u*.62,a*.072),ink,type,"right");y+=u}};
export const total=list(0,6,true);
const account=():Prop=>{
  const k=kit(),w=.36;
  k.print(.02,.02,.72,w,1.1,list(6,13),{pitch:-Math.PI/2,yaw:.03,px:620});
  k.print(.05,.024,1.72,w,.9,(g,a,b)=>{g.fillStyle=paper;g.fillRect(0,0,a,b);g.fillStyle=ink;g.fillRect(a*.06,b*.08,a*.88,b*.012);say(g,"TOTAL",a*.06,b*.2,a*.13,ink,plainly,"left");say(g,"510",a*.94,b*.2,a*.2,red,plainly,"right");say(g,"read before signing",a/2,b*.4,a*.075,ink,type);g.fillRect(a*.1,b*.74,a*.8,b*.008);say(g,"SIGNED",a*.1,b*.8,a*.06,ink,type,"left")},{pitch:-Math.PI/2,yaw:.05,px:620});
  // Only once he has read it, and a stroke at a time. `t` is how much of it is there, up to a half.
  const name=[.3,.45,.6,.75,1].map(k=>{const s=kit();s.print(.05,.03,1.78,w*.9,.24,(g,a,b)=>{g.beginPath();g.rect(0,0,a*k,b);g.clip();autograph(g,"Khan",a*.5,b*.64,b*.5,"#1f3f9a",-.05,3)},{pitch:-Math.PI/2,yaw:.05,px:700});return s});
  const paid=kit();paid.print(.05,.034,2.07,w*.95,.14,(g,a,b)=>{g.translate(a/2,b/2);g.rotate(-.06);g.strokeStyle=red;g.lineWidth=b*.05;g.strokeRect(-a*.45,-b*.34,a*.9,b*.68);say(g,"PAID IN FULL",0,b*.02,b*.32,red)},{pitch:-Math.PI/2,yaw:.05,px:700});
  return {kit:k,moves:true,parts:[...name.map((s,i)=>({kit:s,thin:true,pose:(p:{t:number})=>({show:p.t>i*.1&&(i>3||p.t<=(i+1)*.1)})})),{kit:paid,thin:true,pose:p=>({show:p.t>.8})}]};
};
// Everything Hank and Della own, on the roof of the camper.
const load=():Prop=>{
  const k=kit();k.k("wood");for(const s of [-1,1])k.rod([s*.8,.06,-1.7],[s*.8,.06,1.5],.03,pine,5);for(const z of [-1.4,-.2,1.1])k.rod([-.9,.05,z],[.9,.05,z],.03,pine,5);
  k.trunk(-.35,.1,.9,1,.45,.6,.1,"#8a5a3c","");k.trunk(.45,.1,.75,.6,.6,.5,-.15,"#2c5aa8","");k.put(0,.36,-.6,.04,()=>k.pillow(1.6,.4,1.5,"#d8687c"));k.put(-.1,.72,-.7,-.1,()=>k.pillow(1.3,.3,1.1,"#e8c46a"));k.k("plain").put(.6,.55,.1,.2,()=>{k.cylinder(0,.25,0,.02,.6,steel,5);k.cylinder(0,.62,0,.2,.24,cream,10,.1)});
  for(const s of [0,1])k.put(.74+s*.1,.75,-.4,0,()=>k.box(0,0,0,.08,.03,2.6,s?"#c8372d":"#d94f3d"),-.03);k.put(-.55,.86,.9,.6,()=>k.chair(0,0,0,"DELLA","#1f7f7c"),Math.PI*.55);k.k("cloth").run([[-.9,.1,-.2],[-.5,.92,-.3],[.5,.92,-.3],[.9,.1,-.2]],.016,amber,4);k.run([[-.9,.1,1],[-.4,.66,1],[.5,.76,.9],[.9,.1,1]],.016,amber,4);
  return {kit:k,moves:true};
};

// A man, a taxi, and the same smile twelve times. He is a little older in every one.
const driver=(year:number,son=false):Draw=>(g,w,h)=>{
  g.fillStyle="#f7f2e4";g.fillRect(0,0,w,h);const a=w*.09,b=h*.07,pw=w-a*2,ph=h*.68;within(g,a,b,()=>{
    g.beginPath();g.rect(0,0,pw,ph);g.clip();const s=g.createLinearGradient(0,0,0,ph);s.addColorStop(0,son?"#6fb4e8":["#c9b48c","#c4b690","#b9bd9c","#a9c0b0"][Math.floor(year/3)]);s.addColorStop(1,son?"#ffe3b0":"#e6d3a4");g.fillStyle=s;g.fillRect(0,0,pw,ph);g.fillStyle=son?"#7c8a96":"#8f7f63";g.fillRect(0,ph*.8,pw,ph*.2);
    car(g,pw*.62,ph*.9,pw*.82,"#e8b21f");g.fillStyle="#1d1e22";g.fillRect(pw*.55,ph*.47,pw*.14,ph*.05);
    const x=pw*.25,top=ph*(son?.2:.26),r=pw*.085,skin="#b57a50",hair=son?"#1b1512":`rgb(${28+year*15},${24+year*15},${22+year*15})`;
    g.fillStyle=son?"#7b1f26":["#3c4a63","#5a4a3a","#2f5a4c"][year%3];g.beginPath();g.roundRect(x-r*1.7,top+r*2,r*3.4,ph*.42,r*.7);g.fill();g.fillStyle="#24262d";g.fillRect(x-r*1.3,top+r*2+ph*.36,r*1.1,ph*.32);g.fillRect(x+r*.2,top+r*2+ph*.36,r*1.1,ph*.32);
    g.fillStyle=skin;g.beginPath();g.arc(x,top+r,r,0,7);g.fill();g.fillRect(x-r*.35,top+r*1.6,r*.7,r*.6);g.fillStyle=hair;g.beginPath();g.arc(x,top+r*.72,r*1.02,Math.PI,0);g.fill();if(!son){g.beginPath();g.ellipse(x,top+r*1.42,r*.55,r*.17,0,0,7);g.fill();if(year>5){g.fillStyle="#3c4a63";g.fillRect(x-r*1.15,top+r*.34,r*2.3,r*.2)}}
    // The arm on the roof, as if the taxi were a horse. The son has not found out where to put his yet.
    g.strokeStyle=son?"#7b1f26":["#3c4a63","#5a4a3a","#2f5a4c"][year%3];g.lineWidth=r*.7;g.lineCap="round";g.beginPath();g.moveTo(x+r*1.3,top+r*2.5);if(son)g.lineTo(x+r*1.7,top+r*5);else g.lineTo(x+r*3.1,top+r*2.1);g.stroke();
    if(son){g.fillStyle="#fff";for(const s of [-1,1]){g.beginPath();g.arc(x+s*r*.38,top+r*.95,r*.24,0,7);g.fill()}g.fillStyle="#111";for(const s of [-1,1]){g.beginPath();g.arc(x+s*r*.38,top+r*.95,r*.1,0,7);g.fill()}g.strokeStyle="#5c2a1c";g.lineWidth=r*.12;g.beginPath();g.moveTo(x-r*.3,top+r*1.55);g.lineTo(x+r*.3,top+r*1.55);g.stroke()}
    else{g.strokeStyle="#5c2a1c";g.lineWidth=r*.13;g.beginPath();g.arc(x,top+r*1.35,r*.42,.4,2.74);g.stroke();g.fillStyle="rgba(120,80,30,"+(.26-year*.02)+")";g.fillRect(0,0,pw,ph)}
  });say(g,son?"TRAINEE OF THE MONTH":"DRIVER OF THE MONTH",w/2,h*.83,w*(son?.074:.078),red);say(g,son?"(supervised)":["JANUARY","FEBRUARY","MARCH","APRIL","MAY","JUNE","JULY","AUGUST","SEPTEMBER","OCTOBER","NOVEMBER","DECEMBER"][year],w/2,h*.92,w*.08,ink,type);
};
const frames=():Prop=>{
  const k=kit(),last=kit(),one=(o:Kit,x:number,y:number,size:number,draw:Draw,wood:string,roll=0)=>o.put(x,y,0,0,()=>{o.k("wood").box(0,0,.02,.52*size,.64*size,.04,wood);o.print(0,0,.043,.46*size,.58*size,draw,{px:420,warm:1,glow:.06})},0,roll);
  for(let i=0;i<12;i++)one(k,-3.85+i*.6,1.62+Math.sin(i*2.1)*.015,1,driver(i),i%2?"#5c3f26":"#6b4a2c",Math.sin(i*1.7)*.02);
  one(last,3.65,1.62,1.25,driver(12,true),"#b9893a",-.03);return {kit:k,parts:[{kit:last,pose:p=>({show:p.t>.5})}]};
};
// The top of the lighthouse has a floor for whoever climbs it, one length of rail on the side with the view, and the bill for it.
const view=():Prop=>{
  const k=kit();k.k("wood");for(let i=0;i<14;i++)k.box(0,-.05,.3+i*.585,8.3,.1,.56,i%3?"#a5825c":"#97744f");for(const x of [-3.9,0,3.9])k.box(x,-.17,4.1,.16,.14,8.2,"#7c5d3e");
  for(const x of [-1.7,0,1.7])k.box(x,.52,.1,.09,1.04,.09,"#f4efe2");for(const y of [.55,1.06])k.box(0,y,.1,3.6,.07,.1,"#f4efe2");
  k.put(.35,.86,.165,0,()=>bill(k),-.06,.05);return {kit:k};
};
const bill=(k:Kit)=>{k.k("plain").box(0,0,0,.24,.32,.006,paper);k.print(0,0,.005,.24,.32,(g,w,h)=>{g.fillStyle="#fbf6e8";g.fillRect(0,0,w,h);say(g,"INVOICE",w/2,h*.13,w*.17);say(g,"View, one",w*.08,h*.36,w*.1,ink,type,"left");say(g,"4.00",w*.92,h*.36,w*.1,ink,type,"right");say(g,"Sunset: extra",w*.08,h*.5,w*.1,ink,type,"left");say(g,"SIGN HERE",w*.08,h*.74,w*.08,ink,type,"left");g.fillRect(w*.08,h*.82,w*.84,h*.008);say(g,"(no pen)",w*.7,h*.9,w*.09,"#2c4fa8",brush)},{px:1500,warm:1,glow:.15});for(const s of [-1,1])k.k("plain").put(s*.1,.15,.006,0,()=>k.box(0,0,0,.09,.035,.003,amber),0,-s*.7)};
// Chalk, gone over many times by people who meant it.
const cross=():Prop=>{const k=kit();for(const [a,d,o] of [[.78,1.1,0],[-.8,1.05,0],[.72,.9,.03],[-.86,.8,-.03]])k.tape(o,o,.075,d,"#f4f1e6",a,.012);k.print(0,.014,.72,1.1,.2,(g,w,h)=>say(g,"one more take",w/2,h/2,h*.66,"#f4f1e6",brush),{pitch:-Math.PI/2,px:260,warm:1});return {kit:k}};
// The post outside the set. Whoever lost the job is under whoever has it.
const notice=():Prop=>{
  const k=kit(),names=["RITA","TOM","BIG LEN","PRIYA","OSKAR","JUNE","WES"];k.k("wood");for(const x of [-.42,.42])k.box(x,1.05,-.06,.1,2.1,.1,"#6b4a2c");k.box(0,1.5,0,1.15,.95,.05,"#8a6340");k.box(0,2.02,0,1.3,.07,.16,"#5c3f26");
  names.forEach((n,i)=>k.put(-.27+i%4*.17+(i>3?.05:0),1.36+(i>3?.27:0)+Math.sin(i*3)*.02,.028+i*.004,0,()=>k.print(0,0,0,.3,.4,(g,w,h)=>{g.fillStyle=["#e4dac0","#d9cfb4","#efe7d3"][i%3];g.fillRect(0,0,w,h);say(g,"DRIVER",w/2,h*.14,w*.2);say(g,"WANTED",w/2,h*.3,w*.2);say(g,n,w/2,h*.62,w*.19,"#2c4fa8",brush);g.strokeStyle=red;g.lineWidth=w*.035;g.beginPath();g.moveTo(w*.12,h*.66);g.lineTo(w*.88,h*.57);g.stroke()},{px:360}),0,Math.sin(i*2.3)*.12));
  // His is on top, and one corner has come away.
  k.put(.3,1.42,.062,0,()=>{k.print(0,0,0,.42,.56,(g,w,h)=>{g.fillStyle="#fbf6e8";g.beginPath();g.moveTo(0,0);g.lineTo(w,0);g.lineTo(w,h);g.lineTo(w*.34,h);g.lineTo(0,h*.76);g.fill();say(g,"DRIVER",w/2,h*.14,w*.2,red);say(g,"WANTED",w/2,h*.28,w*.2,red);say(g,"CASH. TONIGHT.",w/2,h*.44,w*.1);say(g,"No questions.",w/2,h*.54,w*.085,ink,type);const who=billed(9);say(g,who,w*.6,h*.76,w*Math.min(.24,1.05/who.length),"#2c4fa8",brush)},{px:360});k.k("plain").face([[-.21,-.145,.001],[-.067,-.28,.001],[-.06,-.14,.045]] as XYZ[],"#d9d0ba")},0,.04);
  k.k("plain");for(const [x,y] of [[.3,1.68],[.12,1.67],[-.3,1.55],[-.1,1.78]])k.cylinder(x,y,.075,.014,.014,red,6);return {kit:k};
};
export const corners=(trolley:(k:Kit,z:number,flap?:string)=>void,cover:Draw):Record<string,()=>Prop>=>({sign:sign10,shutter,curb,tenth:tenth(trolley,cover),account,load,frames,view,cross,notice});
