// Everything printed, painted or projected on a set. It only knows a canvas, so it needs nothing else from the city.
export type Draw=(g:CanvasRenderingContext2D,w:number,h:number)=>void;
type G=CanvasRenderingContext2D;
export const plainly="800 @px 'Arial Narrow', 'Helvetica Neue', Arial, sans-serif",brush="italic 900 @px 'Segoe Print', 'Bradley Hand', 'Chalkboard SE', 'Comic Sans MS', cursive",type="700 @px 'Courier New', monospace";
const ink="#17181c",cream="#f1e8d2",red="#c8372d";
let shown="";
// The game's own display letter, asked for once.
const display=()=>shown||=("400 @px "+(getComputedStyle(document.querySelector(".explore")??document.body).getPropertyValue("--display").trim()||"Impact")+", 'Arial Narrow', sans-serif");
// The name on every board. It is whoever is playing, in capitals, and cut short where there is no room for it.
let star="Max";
export const starring=(name:string)=>{const now=name!==star;star=name;return now},billed=(most=12)=>{const s=star.toUpperCase();return s.length>most?s.slice(0,most-1).trim()+".":s},signs=()=>star;
export const within=(g:G,x:number,y:number,draw:()=>void)=>{g.save();g.translate(x,y);draw();g.restore()};
type Style={bg?:string;ink?:string;font?:string;edge?:string;pad?:number;sizes?:number[];align?:CanvasTextAlign};
// Lettering. The biggest that fits, one line under another.
export const sign=(lines:string[],{bg="#1b1d24",ink:tint=cream,font="",edge="",pad=.1,sizes=[],align="center"}:Style={}):Draw=>(g,w,h)=>{
  if(bg){g.fillStyle=bg;g.fillRect(0,0,w,h)}if(edge){g.strokeStyle=edge;g.lineWidth=h*.035;g.strokeRect(h*.05,h*.05,w-h*.1,h-h*.1)}
  const name=font||display(),k=(i:number)=>sizes[i]??1,all=lines.reduce((s,_,i)=>s+k(i),0),room=h*(1-pad*2),side=Math.min(w*pad*.7,h*.35);g.font=name.replace("@","100");
  const u=Math.min(...lines.map((s,i)=>Math.min(room/all/1.02,(w-side*2)/(Math.max(1,g.measureText(s).width)/100)/k(i))));
  g.fillStyle=tint;g.textAlign=align;g.textBaseline="middle";let y=h/2-u*all*1.02/2;
  lines.forEach((s,i)=>{const p=u*k(i);g.font=name.replace("@",String(p));g.fillText(s,align==="left"?side:w/2,y+p*.55);y+=p*1.02});
};
export const stencil=(text:string,tint="#e8e4d8")=>sign([text],{bg:"",ink:tint,font:plainly,pad:.04});
// The one Mrs. Gupta kept has the price of a record on it. Any other has a name, an address of sorts and a stamp.
export function envelope(g:CanvasRenderingContext2D,w:number,h:number,mango:boolean){
  const say=(s:string,x:number,y:number,px:number,tint:string,font=brush,wide=w)=>{g.font=font.replace("@",String(px));g.textAlign="center";g.textBaseline="middle";g.fillStyle=tint;g.fillText(s,x,y,wide)};
  g.fillStyle="#efe6cf";g.fillRect(0,0,w,h);g.fillStyle="#c9bc99";g.globalAlpha=.35;g.fillRect(0,h*.9,w,h*.1);g.globalAlpha=1;
  if(mango)within(g,w*.5,h*.53,()=>{g.rotate(-.06);g.translate(-w*.34,-h*.29);sign(["MANGO RECORDS","2.50"],{bg:"#ffb52e",ink:"#7c1717",edge:"#c8372d",font:plainly,pad:.12,sizes:[1,1.35]})(g,w*.68,h*.58)});
  else{say(billed(),w*.42,h*.5,h*.17,"#22314d",brush,w*.6);say("the one in the red car",w*.42,h*.7,h*.1,"#22314d",brush,w*.7);g.fillStyle="#2fa6a0";g.fillRect(w*.82,h*.1,w*.13,h*.24);say("510",w*.885,h*.22,h*.1,"#fff7e8",plainly)}
}
// Slanted warning stripes.
export const hazard=(a="#f2b21b",b=ink):Draw=>(g,w,h)=>{g.fillStyle=a;g.fillRect(0,0,w,h);g.fillStyle=b;for(let x=-h*2;x<w+h;x+=h*1.3){g.beginPath();g.moveTo(x,h);g.lineTo(x+h*.65,h);g.lineTo(x+h*1.65,0);g.lineTo(x+h,0);g.fill()}};
// A warning diamond with a mark drawn in it, the way they are on real drums. None of these is a real class.
export const diamond=(color:string,mark:string,n:string,tint="#111"):Draw=>(g,w)=>{
  g.translate(w/2,w/2);g.rotate(Math.PI/4);const s=w*.68;g.fillStyle="#fff";g.fillRect(-s/2,-s/2,s,s);g.fillStyle=color;g.fillRect(-s*.46,-s*.46,s*.92,s*.92);g.strokeStyle=tint;g.lineWidth=s*.02;g.strokeRect(-s*.42,-s*.42,s*.84,s*.84);g.rotate(-Math.PI/4);g.fillStyle=tint;
  const r=w*.14;within(g,0,-w*.1,()=>{g.beginPath();
    if(mark==="fire"){g.moveTo(0,-r*1.2);g.bezierCurveTo(r*1.3,-r*.2,r*.9,r,0,r);g.bezierCurveTo(-r*.9,r,-r*1.1,0,-r*.5,-r*.4);g.bezierCurveTo(-r*.4,0,-r*.1,0,0,-r*1.2)}
    else if(mark==="bang")for(let i=0;i<16;i++){const a=i/16*Math.PI*2,q=i%2?r*.55:r*1.2;g.lineTo(Math.sin(a)*q,-Math.cos(a)*q)}
    else if(mark==="smoke")for(const [x,y,q] of [[-.5,.3,.6],[.4,.35,.7],[0,-.3,.75]]){g.moveTo(x*r+q*r,y*r);g.arc(x*r,y*r,q*r,0,7)}
    else{g.moveTo(0,-r*1.2);g.bezierCurveTo(r*1.1,r*.2,r*.7,r,0,r);g.bezierCurveTo(-r*.7,r,-r*1.1,r*.2,0,-r*1.2)}
    g.fill()});
  g.font=plainly.replace("@",String(w*.14));g.textAlign="center";g.textBaseline="middle";g.fillText(n,0,w*.14);
};
// A name as somebody in a hurry signs it: the letters, then a flourish.
export function autograph(g:G,name:string,x:number,y:number,px:number,tint:string,tilt:number,i:number,wide=9999){
  within(g,x,y,()=>{g.rotate(tilt);g.font=brush.replace("@",String(px)).replace("900","400");g.textAlign="center";g.textBaseline="alphabetic";g.fillStyle=g.strokeStyle=tint;
    // A long name is signed smaller, never off the edge.
    const fit=Math.min(1,wide/(g.measureText(name).width*1.12));if(fit<1){px*=fit;g.font=brush.replace("@",String(px)).replace("900","400")}
    const w=g.measureText(name).width,a=-w*.52,b=w*.6;g.fillText(name,0,0);
    g.lineWidth=px*.055;g.lineCap="round";g.beginPath();g.moveTo(a,px*.24);for(let t=0;t<=1.001;t+=.04)g.lineTo(a+(b-a)*t+Math.sin(t*9+i)*px*.12*(1-t),px*(.24+Math.sin(t*(7+i%3*3)+i)*.11*(1-t*.5)-t*.12));g.stroke()});
}
// Khan as his record company saw him: all hair, collar and teeth. On a photograph he has signed it, on the sleeve it has a price on it.
export const khan=(cover=false):Draw=>(g,w,h)=>{
  const u=w/100,oval=(x:number,y:number,a:number,b:number,c:string,tilt=0)=>{g.fillStyle=c;g.beginPath();g.ellipse(x*u,y*u,a*u,b*u,tilt,0,7);g.fill()},shape=(c:string,...p:number[])=>{g.fillStyle=c;g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i]*u,p[i+1]*u);g.fill()};
  g.fillStyle="#f7f1e2";g.fillRect(0,0,w,h);within(g,5*u,5*u,()=>{g.beginPath();g.rect(0,0,w-10*u,h-(cover?10:24)*u);g.clip();g.translate(-5*u,-5*u);
    const sky=g.createLinearGradient(0,0,0,h);sky.addColorStop(0,cover?"#5b2a86":"#f0913c");sky.addColorStop(1,cover?"#f0517a":"#f7cf6b");g.fillStyle=sky;g.fillRect(0,0,w,h);
    g.translate(0,cover?18*u:4*u);for(let i=0;i<14;i++){const a=i/14*Math.PI*2;shape("#ffffff22",50,46,50+Math.cos(a)*120,46+Math.sin(a)*120,50+Math.cos(a+.2)*120,46+Math.sin(a+.2)*120)}
    // A coat with its collar up, a shirt with its collar down, and no reason for either.
    shape("#1c2338",2,125,13,94,38,78,62,78,87,94,98,125);shape("#f1e8d2",36,82,64,82,53,122,47,122);shape("#a36c49",42,70,58,70,60,84,50,108,40,84);shape("#28314d",24,86,33,62,44,84,38,112);shape("#28314d",76,86,67,62,56,84,62,112);g.strokeStyle="#e0ab3d";g.lineWidth=1.6*u;g.beginPath();g.arc(50*u,82*u,9*u,.3,2.84);g.stroke();
    oval(50,48,19,25,"#b97f58");oval(30.5,49,3.5,6,"#a87049");oval(69.5,49,3.5,6,"#a87049");
    // The beard he was told not to grow, and the hair that arrives a moment before he does.
    g.fillStyle="#23232c";g.beginPath();g.moveTo(31*u,50*u);g.quadraticCurveTo(33*u,76*u,50*u,77*u);g.quadraticCurveTo(67*u,76*u,69*u,50*u);g.quadraticCurveTo(66*u,60*u,60*u,57.5*u);g.quadraticCurveTo(50*u,53.5*u,40*u,57.5*u);g.quadraticCurveTo(34*u,60*u,31*u,50*u);g.fill();
    oval(50,25,22,12,"#1d1d26",-.1);oval(60,17,17,10,"#1d1d26",-.35);oval(41,22,13,8,"#1d1d26",-.3);shape("#1d1d26",29,26,35,26,34,48,30.5,46);shape("#1d1d26",71,26,65,26,66,48,69.5,46);g.strokeStyle="#c9ccd6";g.lineWidth=1.5*u;for(const d of [0,4,8]){g.beginPath();g.moveTo((38+d)*u,(27-d*.4)*u);g.quadraticCurveTo((52+d)*u,(12-d*.3)*u,(68+d*.7)*u,(15+d*.5)*u);g.stroke()}
    for(const s of [-1,1]){oval(50+s*8.5,45,4.2,3.2,"#fff");oval(50+s*8.5+1,45.2,2.1,2.6,"#2a1a12");g.fillStyle="#1d1d26";g.save();g.translate((50+s*8.5)*u,(38.5-(s>0?2.5:0))*u);g.rotate(s*.16);g.fillRect(-5.5*u,-1.2*u,11*u,2.4*u);g.restore()}
    shape("#a36c49",50,46,54,55.5,47,55.5);g.fillStyle="#fff";g.beginPath();g.moveTo(40*u,60*u);g.quadraticCurveTo(50*u,63*u,60*u,60*u);g.quadraticCurveTo(50*u,72*u,40*u,60*u);g.fill();
    g.fillStyle="#fff";g.beginPath();for(let i=0;i<8;i++){const a=i/8*Math.PI*2,r=i%2?1:4.6;g.lineTo((57+Math.sin(a)*r)*u,(62.5-Math.cos(a)*r)*u)}g.fill()});
  if(!cover)return autograph(g,"Khan",50*u,h-8*u,17*u,"#1c3f8a",-.06,1);
  within(g,0,5*u,()=>sign(["KHAN SINGS"],{bg:"",ink:"#ffe08a",pad:.06})(g,w,24*u));
  g.save();g.translate(80*u,82*u);g.rotate(.2);oval(0,0,14,14,"#ffd21f");within(g,-12*u,-9*u,()=>sign(["WAS 9.00","NOW FREE"],{bg:"",ink:"#c0201c",font:plainly,pad:.02})(g,24*u,18*u));g.restore();
};
// A side view of a car, for posters and screens.
export function car(g:G,x:number,y:number,w:number,color:string){
  const u=w/10,path=(c:string,p:number[])=>{g.fillStyle=c;g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(u*p[i],-u*p[i+1]);g.fill()};
  within(g,x-w/2,y,()=>{path(color,[0,.6,.2,1.9,2.4,2.2,3.6,3.5,6.4,3.5,7.7,2.2,9.8,1.8,10,.6]);path("#1d2430",[2.9,2.2,3.8,3.2,4.9,3.2,4.9,2.2]);path("#1d2430",[5.2,2.2,5.2,3.2,6.3,3.2,7.2,2.2]);
    for(const c of [2.1,7.9])for(const [r,f] of [[1,"#101116"],[.5,"#b9bfc7"]] as const){g.fillStyle=f;g.beginPath();g.arc(u*c,-u*.6,u*r,0,7);g.fill()}});
}
const text=(g:G,s:string,x:number,y:number,px:number,tint:string,font=plainly,align:CanvasTextAlign="left")=>{g.font=font.replace("@",String(px));g.textAlign=align;g.textBaseline="alphabetic";g.fillStyle=tint;g.fillText(s,x,y)};
const slab=(g:G,x:number,y:number,w:number,h:number,r:number,tint:string)=>{g.fillStyle=tint;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()};
const ball=(g:G,x:number,y:number,r:number,tint:string)=>{g.fillStyle=tint;g.beginPath();g.arc(x,y,Math.max(0,r),0,7);g.fill()};
const wash=(g:G,w:number,h:number,a:string,b:string)=>{const s=g.createLinearGradient(0,0,w*.3,h);s.addColorStop(0,a);s.addColorStop(1,b);g.fillStyle=s;g.fillRect(0,0,w,h)};

// What the camera saw. 0 the hero car, 1 its star, 2 the rain, 3 and 4 the race, 5 the proof.
export function footage(g:G,w:number,h:number,shot:number,t=0){
  const u=h/100,ground=h*.72;
  if(shot===3||shot===4){
    wash(g,w,h,"#0c1326","#16233f");
    if(shot===3){g.strokeStyle="#3d4f78";g.lineWidth=u*7;g.lineJoin="round";g.beginPath();const p=[[.2,.2],[.72,.16],[.85,.34],[.7,.5],[.84,.72],[.5,.85],[.18,.74],[.3,.48]];p.forEach(([x,y])=>g.lineTo(w*x,h*y));g.closePath();g.stroke();g.strokeStyle="#ffe08a";g.lineWidth=u*2;g.stroke();for(const [i,c] of ["#ff4a36","#46f07a","#3c8cff"].entries())ball(g,w*p[i*2+1][0],h*p[i*2+1][1],u*5,c)}
    else for(let j=0;j<4;j++){text(g,["TIRES","FUEL",billed(6),"TEA"][j],w*.08,h*(.24+j*.2),u*12,"#aebbdc");slab(g,w*.42,h*(.16+j*.2),w*.5,u*9,3,"#26355a");slab(g,w*.42,h*(.16+j*.2),w*.5*[.72,.5,.93,.2][j],u*9,3,["#46f07a","#ffe08a","#7fe0ff","#ff4a36"][j])}return;
  }
  wash(g,w,h,"#141b38","#5a3a52");for(let i=0;i<9;i++){const x=w*(i/8),b=h*(.2+(i*37%5)*.07);g.fillStyle="#1a2036";g.fillRect(x-w*.07,b,w*.12,ground-b);g.fillStyle="#f7c46a";for(let j=0;j<5;j++)if((i*3+j*5)%4<2)g.fillRect(x-w*.05+(j%2)*w*.045,b+h*(.05+(j>>1)*.1),w*.02,h*.04)}
  g.fillStyle="#1b1e29";g.fillRect(0,ground,w,h);g.fillStyle="#8c93a8";const go=t*w*.5;for(let i=0;i<5;i++)g.fillRect(((i*w*.26-go)%(w*1.3)+w*1.3)%(w*1.3)-w*.15,h*.86,w*.13,h*.02);
  if(shot===0)car(g,w*.5,h*.86,w*.62,"#d9433a");
  if(shot===1){ball(g,w*.5,h*.42,h*.2,"#c98a5e");slab(g,w*.5-h*.36,h*.62,h*.72,h*.5,h*.16,"#7b1f26");g.fillStyle=ink;g.beginPath();g.arc(w*.5,h*.36,h*.21,Math.PI,0);g.fill();g.fillRect(w*.5-h*.15,h*.4,h*.13,h*.06);g.fillRect(w*.5+h*.02,h*.4,h*.13,h*.06)}
  if(shot===2){car(g,w*.4,h*.86,w*.42,"#f2c22b");g.strokeStyle="#b9cdf0";g.lineWidth=u*.8;for(let i=0;i<26;i++){const x=i*53%100/100*w,y=i*31%70/100*h;g.beginPath();g.moveTo(x,y);g.lineTo(x-u*5,y+u*16);g.stroke()}}
  if(shot===5){// The wreck that never was: the crew lowers a dented shell while the real car drives off whole.
    const p=(t%7)/7;car(g,w*(.36+p*.9),h*.84,w*.3,"#f2c22b");within(g,w*.3,h*(.3+Math.min(1,p*2.4)*.54),()=>{g.strokeStyle="#c9ced6";g.lineWidth=u;g.beginPath();g.moveTo(0,-h);g.lineTo(0,-h*.16);g.stroke();g.rotate(.09);car(g,0,0,w*.3,"#7d6320")});text(g,"TAKE "+(1+Math.floor(t/7)%4),w*.05,h*.95,u*9,"#fff",type);slab(g,w*.62,h*.06,w*.34,h*.13,3,red);text(g,"NOT A WRECK",w*.79,h*.155,u*8.5,"#fff",plainly,"center")}
  g.strokeStyle="rgba(255,255,255,.75)";g.lineWidth=Math.max(1,u);for(const [x,y,a,b] of [[.06,.08,1,1],[.94,.08,-1,1],[.06,.92,1,-1],[.94,.92,-1,-1]]){if(shot===5&&b<0)continue;g.beginPath();g.moveTo(w*x+a*u*9,h*y);g.lineTo(w*x,h*y);g.lineTo(w*x,h*y+b*u*9);g.stroke()}if(shot!==5||t%1<.5)ball(g,w*.12,h*.17,u*3.4,"#ff3324");
}
// Mr. Vale, live, in his kindest white suit. `t` is the time, `live` how far the grey has cleared, and `wanted` the name under the picture beside him.
export function broadcast(g:G,w:number,h:number,t:number,live:number,wanted=""){
  const u=h/100;if(live<1){wash(g,w,h,"#8e939d","#a7abb3");g.fillStyle="#c3c7ce";g.fillRect(0,h*(t*.7%1),w,u*7);if(live<.4)return}
  g.save();g.globalAlpha=Math.min(1,(live-.4)/.6+.05);wash(g,w,h,"#39465e","#8a6f61");
  for(const [x,y,r] of [[.1,.3,17],[.25,.16,9],[.86,.22,13],[.95,.5,20]])ball(g,w*x,h*y,u*r,"rgba(255,226,170,.16)");
  const x=w*(wanted?.33:.5),talk=Math.abs(Math.sin(t*9)*Math.sin(t*3.7+1)),skin="#e8b591",hair="#d9b672",suit="#ece4d2",wool="#23232b",nod=Math.sin(t*1.3)*u*.7;
  // Shoulders in white, a black roll neck and two soft lapels.
  slab(g,x-u*37,h*.72,u*74,h*.6,u*20,suit);g.fillStyle=wool;g.beginPath();g.moveTo(x-u*12,h*.72);g.lineTo(x+u*12,h*.72);g.lineTo(x,h*1.12);g.fill();
  for(const s of [-1,1]){g.fillStyle="#d8cdb6";g.beginPath();g.moveTo(x+s*u*11,h*.71);g.lineTo(x+s*u*19,h*.78);g.lineTo(x+s*u*13,h*.83);g.lineTo(x+s*u*2,h*1.06);g.fill()}
  slab(g,x-u*8,h*.6,u*16,u*14,u*6,"#c99270");slab(g,x-u*11.5,h*.675,u*23,u*9,u*3.5,wool);
  within(g,x,h*.42+nod,()=>{
    slab(g,-u*17,-u*25,u*34,u*48,u*15,skin);for(const s of [-1,1])ball(g,s*u*17.5,u*1,u*4,skin);
    slab(g,-u*18,-u*28,u*36,u*10,u*5,hair);slab(g,-u*9,-u*31,u*27,u*11,u*5.5,hair);slab(g,-u*18,-u*24,u*3.4,u*15,u*1.7,hair);slab(g,u*14.6,-u*24,u*3.4,u*15,u*1.7,hair);
    const shut=t%4.1<.13;for(const s of [-1,1]){slab(g,s*u*7-u*4,-u*7.6,u*8,u*1.4,u*.7,hair);if(shut)slab(g,s*u*7-u*2.6,-u*.8,u*5.2,u*1,u*.5,"#8c5a42");else{ball(g,s*u*7,-u*.6,u*2.7,"#fff");ball(g,s*u*7,-u*.4,u*1.5,"#3b2c25")}}
    slab(g,-u*1.6,u*1,u*3.2,u*7,u*1.6,"#cc9270");g.fillStyle="#6b2f2a";g.beginPath();g.ellipse(0,u*13.4,u*6.4,u*(.9+talk*3),0,0,7);g.fill();g.strokeStyle="#b87a5d";g.lineWidth=u*.9;g.beginPath();g.arc(0,u*8,u*9.5,.5,2.64);g.stroke();
  });
  if(wanted){// The kindest wanted poster in the world.
    within(g,w*.77,h*.42,()=>{g.rotate(.03);slab(g,-u*24,-u*31,u*48,u*62,u*1.5,"#f6f0e0");slab(g,-u*20,-u*27,u*40,u*36,1,"#9cc4d6");slab(g,-u*13,-u*3,u*26,u*13,u*6,"#5d6779");ball(g,0,-u*11,u*9,"#b67a55");for(const [x,y,r] of [[-7,-17,4.4],[-2.4,-20,5],[3.4,-19.6,5],[7.6,-16,4]])ball(g,u*x!,u*y!,u*r!,"#2b201c");for(const s of [-1,1])ball(g,s*u*3.4,-u*10,u*1.2,ink);
      text(g,wanted.toUpperCase().slice(0,12),0,u*21,u*Math.min(11,70/Math.max(4,wanted.length)),ink,plainly,"center");text(g,"PLEASE DO NOT SHOUT",0,u*28,u*4.4,"#6a6357",plainly,"center")})}
  g.fillStyle="rgba(20,24,38,.78)";g.fillRect(0,h*.86,w,h*.14);text(g,wanted?"HE IS ONLY DANGEROUS":"GOOD MORNING, PORT 510",w*.04,h*.955,u*8.4,"#f6f0e0");
  slab(g,w-u*25,u*5,u*20,u*9,u*2,red);ball(g,w-u*20.5,u*9.5,u*1.8,t%1<.6?"#fff":"#f0a8a0");text(g,"LIVE",w-u*17.5,u*12.4,u*7.6,"#fff");g.restore();
}
// The night shift's one spreadsheet.
export const ledger:Draw=(g,w,h)=>{g.fillStyle="#0d1f17";g.fillRect(0,0,w,h);const u=h/100;text(g,"OUTGOING, HONEST MARGARET",w*.05,u*14,u*9,"#7ff0a8",type);[["TAXI, YELLOW","SCRAP"],["WAGON, BLUE","SCRAP"],["COUPE, GOLD","SCRAP"],["ANCHOVIES","ANCHOVIES"]].forEach(([a,b],i)=>{text(g,a,w*.05,u*(34+i*16),u*9,"#c9f7d8",type);text(g,b,w*.95,u*(34+i*16),u*9,i<3?"#ffb35c":"#c9f7d8",type,"right")});g.fillStyle="#7ff0a8";g.fillRect(w*.05,u*90,u*6,u*3)};
// The big screens. The first line of what they are told is the title, the rest is the running order.
// The seven red figures of the old meter. With nothing to show they are only the glass they were behind.
export function digits(g:G,w:number,h:number,fare=""){const red="#ff3a28",at=(s:string,c:string)=>{g.fillStyle=c;g.fillText(s,w*.97,h*.54,w*.94)};g.fillStyle="#180605";g.fillRect(0,0,w,h);g.textAlign="right";g.textBaseline="middle";g.font=plainly.replace("@",String(h*.8));at("88888.88","#3a0d09");if(fare){g.shadowColor=red;g.shadowBlur=h*.09;at(fare,red);g.shadowBlur=0}}
// What the live camera sees. ROAD is a dark street with somebody coming, METER is an old taxi meter, and MUTE is the moment after it.
function live(g:G,w:number,h:number,[what,by="0",on=""]:string[]){
  const u=h/100,t=Number(by);g.fillStyle="#05060a";g.fillRect(0,0,w,h);
  if(what==="ROAD"){
    wash(g,w,h,"#060812","#131a30");g.fillStyle="#0b0d15";g.beginPath();g.moveTo(w*.49,h*.46);g.lineTo(w*.51,h*.46);g.lineTo(w*1.05,h);g.lineTo(-w*.05,h);g.fill();g.fillStyle="#3b4058";for(let i=0;i<7;i++){const k=(i/7)**2;g.fillRect(w*.5-u*(.3+k*2),h*(.47+k*.53),u*(.6+k*4),u*(1+k*9))}
    // Two small yellow lights. Behind them another pair, and then another.
    for(let i=5;i>=0;i--){const n=ease((t*8-i)*.5);if(n<=0)continue;const k=(.03+.34*t*t)/(1+i*.55),x=w*(.5+(i%2?1:-1)*.012*(i>0?1:0)),y=h*(.465+k*.75),far=w*k*.42;g.globalAlpha=n;g.fillStyle="#0d0e14";g.fillRect(x-far*1.3,y-far*1.7,far*2.6,far*2);
      for(const s of [-1,1]){for(const [r,c] of [[4.2,"rgba(255,214,120,.16)"],[2.2,"rgba(255,226,150,.4)"],[1,"#fff6d8"]] as [number,string][])ball(g,x+s*far,y,Math.max(u*.9,far*.2)*r,c);g.fillStyle="rgba(255,220,140,.25)";g.fillRect(x+s*far-far*.12,y+far*.5,far*.24,far*1.6)}
      if(!i&&on==="1")ball(g,x+far*1.32,y+far*.05,Math.max(u*1.3,far*.2),"#ff9a1e");g.globalAlpha=1}
  }else if(what==="DESK"){
    // A charming man, a desk, some flowers.
    wash(g,w,h,"#2a1f33","#6b3f4e");for(let i=0;i<7;i++)slab(g,w*(.02+i*.145),0,w*.1,h*.7,0,i%2?"#4c2f42":"#573749");ball(g,w*.5,h*.36,h*.15,"#e6b58f");slab(g,w*.5-h*.17,h*.17,h*.34,h*.12,h*.06,"#d9b36a");slab(g,w*.5-h*.3,h*.52,h*.6,h*.5,h*.12,"#e9e2d3");slab(g,w*.5-h*.07,h*.5,h*.14,h*.3,h*.03,ink);
    for(const x of [-.05,.05])ball(g,w*.5+h*x,h*.35,h*.014,ink);g.strokeStyle=ink;g.lineWidth=u*1.2;g.beginPath();g.arc(w*.5,h*.38,h*.055,.35,2.8);g.stroke();slab(g,w*.12,h*.78,w*.76,h*.3,u*2,"#3b231c");slab(g,w*.23,h*.6,w*.06,h*.2,u*2,"#dfe6ee");for(let i=0;i<7;i++)ball(g,w*(.2+(i%4)*.04),h*(.42+(i*37%5)*.04),h*.055,["#ff7fa5","#fff3dc","#f0483e"][i%3]);
  }else{
    // The one from under the tarp, three fares on. "METER\n-1" is one click of it earlier, and MUTE is the moment it stops.
    const on=what==="METER",W=w*.88,H=W*.36;slab(g,w*.06,h*.17,W,h*.74,u*5,"#15161c");within(g,w*.06+(W-H/.3513*.96)/2,h*.24,()=>digits(g,H/.3513*.96,H*.96,on?(48219.6+.2*t).toFixed(2):""));
    [["FOR HIRE",.1,"left"],["WAITING",.5,"center"],["TARIFF 1",.9,"right"]].forEach(([s,x,a])=>text(g,s as string,w*(x as number),h*.86,u*7,on?"#ffb648":"#4a4436",plainly,a as CanvasTextAlign))}
  text(g,"LIVE",w*.955,h*.105,u*8,"#fff",plainly,"right");if(what!=="MUTE")ball(g,w*.84,h*.078,u*2.4,"#ff3324");
}
export function board(g:G,w:number,h:number,words?:string,page=0){
  if(words&&/^(ROAD|METER|MUTE|DESK)/.test(words)){live(g,w,h,words.split("\n"));return}
  wash(g,w,h,"#0b1230","#241237");const u=h/100,gold="#ffe08a";
  if(words){const [top,...rows]=words.split("\n"),step=Math.min(17,72/Math.max(1,rows.length));g.fillStyle=red;g.fillRect(0,0,w,u*20);sign([top],{bg:"",ink:"#fff",pad:.12})(g,w,u*20);rows.slice(0,6).forEach((s,i)=>{const y=u*(25+i*step);g.fillStyle=i%2?"#141c40":"#1b2550";g.fillRect(u*3,y,w-u*6,u*(step-1.6));within(g,u*6,y,()=>sign([s],{bg:"",ink:i?"#eef1ff":gold,pad:.08,align:"left"})(g,w-u*12,u*(step-1.6)))});return}
  for(let j=0;j<2;j++)for(let i=0;i<Math.ceil(w/(u*7));i++){g.fillStyle=(i+j)%2?"#f1ede2":ink;g.fillRect(i*u*7,u*86+j*u*7,u*7,u*7)}
  if(page===1){text(g,"TRACK",w*.06,u*18,u*11,gold);text(g,"3 LAPS",w*.94,u*18,u*11,"#fff",plainly,"right");g.lineJoin="round";g.strokeStyle="#4a5b94";g.lineWidth=u*6;g.beginPath();[[.3,.28],[.62,.26],[.74,.4],[.62,.54],[.72,.72],[.4,.76],[.24,.6]].forEach(([x,y])=>g.lineTo(w*x,h*y));g.closePath();g.stroke();g.strokeStyle=gold;g.lineWidth=u*1.6;g.stroke();return}
  within(g,0,u*8,()=>sign(page?["TONIGHT.","EVERY SCREEN."]:["PORT 510","GRAND PRIX"],{bg:"",ink:page?"#fff":gold,pad:.05})(g,w,u*74));
}

// The drive-in's feature: a whole portfolio in forty seconds. Pictures and words only, so the mission can run it, stop it or start it anywhere.
type Slide={name:string;line:string;a:string;b:string;tint:string;art:(g:G,w:number,h:number,t:number)=>void};
const ease=(t:number)=>{t=Math.min(1,Math.max(0,t));return 1-(1-t)**3};
const slides:Slide[]=[
  {name:"",line:"",a:"#0d1230",b:"#4a1f4f",tint:"#ffd98a",art(g,w,h,t){
    for(let i=0;i<34;i++){const f=(Math.sin(t*2+i*1.7)+1)/2;ball(g,(i*97%100)/100*w,(i*53%62)/100*h,h*(.004+f*.005),"#fff4d6")}g.fillStyle="rgba(255,226,160,.16)";for(const s of [-1,1]){g.beginPath();g.moveTo(w*(.5+s*.38),h);g.lineTo(w*(.5+s*.2+Math.sin(t*.9+s)*.13),0);g.lineTo(w*(.5+s*.2+Math.sin(t*.9+s)*.13+.13),0);g.fill()}
    text(g,"STARLITE PRESENTS",w/2,h*.24,h*.085,"#ffd98a",plainly,"center");within(g,0,h*.3,()=>sign(["THINGS THAT WORK"],{bg:"",ink:"#fff",pad:.05})(g,w,h*.36));text(g,"Built by Chirag. No stunts.",w/2,h*.82,h*.1,"#f7d9e6",plainly,"center")}},
  {name:"FleetView",line:"Real streetcars on a live map.",a:"#0c2a35",b:"#0f5a5c",tint:"#7ff0dc",art(g,w,h,t){
    g.lineWidth=h*.018;g.strokeStyle="#1d6f72";for(let i=0;i<7;i++){g.beginPath();g.moveTo(w*(.4+i*.1),0);g.lineTo(w*(.36+i*.1),h);g.stroke()}for(let i=0;i<4;i++){g.beginPath();g.moveTo(w*.38,h*(.14+i*.25));g.lineTo(w,h*(.1+i*.25));g.stroke()}
    g.strokeStyle="#ff6a4d";g.lineWidth=h*.03;g.lineJoin="round";const p=[[.4,.88],[.55,.86],[.58,.36],[.8,.32],[.82,.1],[1.02,.08]];g.beginPath();p.forEach(([x,y])=>g.lineTo(w*x,h*y));g.stroke();
    for(const o of [0,.36,.7]){const f=(o+t*.07)%1*(p.length-1),i=Math.floor(f),k=f-i,x=w*(p[i][0]+(p[i+1][0]-p[i][0])*k),y=h*(p[i][1]+(p[i+1][1]-p[i][1])*k);ball(g,x,y,h*(.09+.03*Math.sin(t*5+o*9)),"rgba(127,240,220,.25)");slab(g,x-h*.075,y-h*.05,h*.15,h*.1,h*.025,"#fff");slab(g,x-h*.055,y-h*.03,h*.11,h*.04,2,"#d63a2e")}
    slab(g,w*.79,h*.55,w*.18,h*.32,8,"#092027");text(g,"510",w*.81,h*.68,h*.1,"#fff");text(g,Math.round(24+Math.sin(t*2)*6)+" km/h",w*.81,h*.8,h*.075,"#7ff0dc")}},
  {name:"CodeMentor AI",line:"Paste code. Get an honest grade.",a:"#181433",b:"#3a2a78",tint:"#c9b6ff",art(g,w,h,t){
    slab(g,w*.47,h*.1,w*.36,h*.78,10,"#0e0c20");for(const [i,c] of ["#ff6a5c","#ffd05c","#5ce08a"].entries())ball(g,w*.495+i*h*.055,h*.17,h*.016,c);
    for(let i=0;i<8;i++){const n=ease(t*2.2-i*.22),bad=i===3||i===5,x=w*(.49+(i%3)*.018);if(bad&&t>1.8){g.fillStyle="rgba(255,106,92,.25)";g.fillRect(w*.475,h*(.225+i*.078),w*.35,h*.07)}slab(g,x,h*(.245+i*.078),w*(.12+(i*29%13)*.012)*n,h*.032,4,bad?"#ff8f80":["#8fa2ff","#7fe0c0","#d9d3f5"][i%3])}
    const k=ease((t-1.9)*2);if(k>0)within(g,w*.86,h*.5,()=>{g.rotate(-.14);g.scale(2-k,2-k);g.globalAlpha=k;ball(g,0,0,h*.24,"#ffd05c");ball(g,0,0,h*.205,"#181433");text(g,"B+",0,h*.085,h*.24,"#ffd05c",plainly,"center");g.globalAlpha=1})}},
  {name:"Photosynth-AI",line:"Old photos, brought back.",a:"#10321f",b:"#3f7a2f",tint:"#d6f58a",art(g,w,h,t){
    within(g,w*.71,h*.5,()=>{g.rotate(.03);slab(g,-w*.2,-h*.42,w*.4,h*.84,4,"#fbf7ea");const a=w*.37,b=h*.66,x=-a/2,y=-h*.38,cut=x+a*(.5+.46*Math.sin(t*1.25-.9));
      const view=(new_:boolean)=>{g.fillStyle=new_?"#7cc8ef":"#a99c82";g.fillRect(x,y,a,b);ball(g,x+a*.76,y+b*.26,b*.12,new_?"#ffe28a":"#cfc3a6");g.fillStyle=new_?"#3f8f52":"#7d7259";g.beginPath();g.moveTo(x,y+b);g.lineTo(x,y+b*.7);g.lineTo(x+a*.3,y+b*.42);g.lineTo(x+a*.55,y+b*.72);g.lineTo(x+a*.78,y+b*.5);g.lineTo(x+a,y+b*.74);g.lineTo(x+a,y+b);g.fill();g.fillStyle=new_?"#d9483b":"#5e543f";g.fillRect(x+a*.42,y+b*.7,a*.16,b*.18);g.beginPath();g.moveTo(x+a*.39,y+b*.7);g.lineTo(x+a*.5,y+b*.56);g.lineTo(x+a*.61,y+b*.7);g.fill();if(!new_){g.strokeStyle="#d9cfb4";g.lineWidth=2;for(const [p,q,r,s] of [[.1,.1,.5,.5],[.6,.05,.9,.8],[.2,.9,.45,.3]]){g.beginPath();g.moveTo(x+a*p,y+b*q);g.lineTo(x+a*r,y+b*s);g.stroke()}}};
      view(false);g.save();g.beginPath();g.rect(x,y,cut-x,b);g.clip();view(true);g.restore();g.fillStyle="#fff";g.fillRect(cut-2,y,4,b);ball(g,cut,y+b/2,h*.04,"#fff")})}},
  {name:"DocIntelligence",line:"Ask a PDF anything.",a:"#2f1622",b:"#8a2f3f",tint:"#ffc3b0",art(g,w,h,t){
    within(g,w*.6,h*.52,()=>{g.rotate(-.05);slab(g,-w*.11,-h*.4,w*.22,h*.82,4,"#fbf6ea");for(let i=0;i<9;i++){const y=-h*.32+i*h*.082,hot=[1,4,6].indexOf(i),n=ease(t*1.8-hot*.6-.3);if(hot>=0){g.fillStyle=["#ffe08a","#a8e8c0","#a9d0ff"][hot];g.fillRect(-w*.09,y-h*.018,w*.13*n,h*.062)}slab(g,-w*.09,y,w*(.16-(i%3)*.025),h*.022,2,"#6e6455")}});
    const says=(s:string,y:number,own:boolean,at:number)=>{const n=ease((t-at)*3);if(n<=0)return;g.globalAlpha=n;g.font=plainly.replace("@",String(h*.08));const a=g.measureText(s).width+h*.11,x=own?w*.97-a:w*.735;slab(g,x,h*y+(1-n)*h*.08,a,h*.15,h*.06,own?"#ffc3b0":"#fff");text(g,s,x+h*.055,h*(y+.102)+(1-n)*h*.08,h*.08,"#2f1622");g.globalAlpha=1};says("How much?",.16,true,.5);says("$510.00",.36,false,1.2);says("Due when?",.56,true,1.9);says("Friday.",.76,false,2.6)}},
  {name:"AnatomyAR",line:"See your heart where it really is.",a:"#0c1f3f",b:"#1f4f8f",tint:"#a9dcff",art(g,w,h,t){
    const x=w*.72,beat=1+.1*Math.max(0,Math.sin(t*6.4))**4;slab(g,x-w*.125,h*.04,w*.25,h*.92,14,"#0a0f1c");slab(g,x-w*.115,h*.08,w*.23,h*.84,6,"#2f6fae");ball(g,x,h*.29,h*.115,"#e0a67e");slab(g,x-h*.23,h*.42,h*.46,h*.5,h*.1,"#f1e8d2");
    g.strokeStyle="#7fd0ff";g.lineWidth=h*.014;for(const s of [-1,1])for(let i=0;i<4;i++){g.beginPath();g.ellipse(x+s*h*.02,h*(.53+i*.075),h*.15,h*.035,0,s>0?-1.5:1.6,s>0?1.2:4.4);g.stroke()}
    within(g,x+h*.035,h*.6,()=>{g.scale(beat,beat);g.fillStyle="#e23a3a";g.beginPath();g.moveTo(0,h*.09);g.bezierCurveTo(-h*.14,-h*.01,-h*.06,-h*.11,0,-h*.045);g.bezierCurveTo(h*.06,-h*.11,h*.14,-h*.01,0,h*.09);g.fill()});
    g.strokeStyle="#ffe08a";g.lineWidth=h*.012;const k=h*.045;for(const [a,b,c,d] of [[-1,.12,1,1],[1,.12,-1,1],[-1,.88,1,-1],[1,.88,-1,-1]]){g.beginPath();g.moveTo(x+a*w*.1+c*k,h*b);g.lineTo(x+a*w*.1,h*b);g.lineTo(x+a*w*.1,h*b+d*k);g.stroke()}text(g,Math.round(72+Math.sin(t)*3)+" bpm",w*.97,h*.2,h*.09,"#ffe08a",plainly,"right")}},
  {name:"ScanTerra",line:"Scan it. Know what it costs the planet.",a:"#2a2410",b:"#6f7a1f",tint:"#e6f08a",art(g,w,h,t){
    slab(g,w*.56,h*.2,w*.17,h*.68,8,"#f1e8d2");slab(g,w*.56,h*.2,w*.17,h*.16,8,"#d9782b");text(g,"BEANS",w*.645,h*.325,h*.1,"#fff",plainly,"center");g.fillStyle=ink;for(let i=0;i<17;i++)g.fillRect(w*.58+i*w*.0078,h*.52,w*(.002+(i*7%3)*.0016),h*.24);const y=h*(.64+Math.sin(t*3.4)*.12);g.fillStyle="#ff3a2a";g.fillRect(w*.555,y,w*.18,h*.014);g.fillStyle="rgba(255,58,42,.2)";g.fillRect(w*.555,y-h*.04,w*.18,h*.09);
    const n=ease((t-.8)*.9),x=w*.87;g.lineCap="round";g.lineWidth=h*.065;g.strokeStyle="rgba(255,255,255,.18)";g.beginPath();g.arc(x,h*.5,h*.26,-Math.PI*1.25,Math.PI*.25);g.stroke();g.strokeStyle="#9be84a";g.beginPath();g.arc(x,h*.5,h*.26,-Math.PI*1.25,-Math.PI*1.25+Math.PI*1.5*.82*n+.001);g.stroke();text(g,String(Math.round(82*n)),x,h*.57,h*.24,"#fff",plainly,"center");text(g,"of 100",x,h*.7,h*.085,"#e6f08a",plainly,"center")}},
  {name:"ARchatPet",line:"Your pet in 3D, with opinions.",a:"#3a1a44",b:"#c25a7a",tint:"#ffd0e4",art(g,w,h,t){
    const x=w*.7,y=h*.62;g.strokeStyle="rgba(255,255,255,.4)";g.lineWidth=2;for(let i=0;i<4;i++){g.beginPath();g.ellipse(x,h*.86,h*(.2+i*.09),h*(.05+i*.022),0,0,7);g.stroke()}const tail=Math.sin(t*9)*.35;
    within(g,x,y,()=>{g.lineCap="round";g.strokeStyle="#d98a3c";g.lineWidth=h*.055;g.beginPath();g.moveTo(-h*.2,h*.08);g.quadraticCurveTo(-h*.34,-h*.02,-h*.3+tail*h*.2,-h*.2);g.stroke();slab(g,-h*.23,-h*.05,h*.4,h*.24,h*.1,"#e89a48");for(const a of [-.18,-.06,.06,.13])slab(g,h*a-h*.025,h*.12,h*.055,h*.15,h*.02,"#d98a3c");ball(g,h*.17,-h*.13,h*.15,"#e89a48");g.fillStyle="#a85f22";for(const s of [-1,1]){g.beginPath();g.ellipse(h*(.17+s*.13),-h*.14,h*.045,h*.1,s*.3,0,7);g.fill()}ball(g,h*.12,-h*.15,h*.02,ink);ball(g,h*.23,-h*.15,h*.02,ink);ball(g,h*.18,-h*.09,h*.026,ink);if(Math.sin(t*7)>0)slab(g,h*.155,-h*.06,h*.05,h*.05,h*.02,"#ff6a7a")});
    const n=ease((t-.9)*2.6);g.globalAlpha=n;slab(g,w*.79,h*.1,w*.19,h*.26,h*.08,"#fff");g.fillStyle="#fff";g.beginPath();g.moveTo(w*.81,h*.33);g.lineTo(w*.785,h*.45);g.lineTo(w*.85,h*.34);g.fill();text(g,"Walk?",w*.885,h*.27,h*.13,"#3a1a44",plainly,"center");g.globalAlpha=1}},
  {name:"CanUDance",line:"Dance. Get a score. Dance again.",a:"#130f2e",b:"#5b1f8a",tint:"#ffe08a",art(g,w,h,t){
    for(let i=0;i<5;i++){const on=Math.floor(t*4+i)%5===0;g.fillStyle=on?"rgba(255,224,138,.35)":"rgba(255,255,255,.07)";g.beginPath();g.moveTo(w*(.5+i*.1),0);g.lineTo(w*(.44+i*.11),h);g.lineTo(w*(.54+i*.11),h);g.fill()}
    const figure=(x:number,c:string,late:number)=>{const b=Math.sin((t-late)*6.28),s=h*.01;g.strokeStyle=c;g.lineCap=g.lineJoin="round";g.lineWidth=s*4.4;const hip=[x+b*s*5,h*.58],neck=[x-b*s*3,h*.34];const l=(p:number[][])=>{g.beginPath();p.forEach(([a,d])=>g.lineTo(a,d));g.stroke()};l([hip,neck]);l([hip,[x-s*9,h*.73],[x-s*8,h*.88]]);l([hip,[x+s*9,h*.72],[x+s*9,h*.88]]);l([neck,[x-s*11,h*(.42-b*.1)],[x-s*15,h*(.34-b*.2)]]);l([neck,[x+s*11,h*(.42+b*.1)],[x+s*15,h*(.34+b*.2)]]);ball(g,neck[0]-b*s,h*.23,s*7,c)};
    figure(w*.58,"#ffe08a",0);figure(w*.75,"#7fe0ff",.09);const n=ease((t-1.4)*1.8);if(n>0)within(g,w*.9,h*.46,()=>{g.scale(n,n);g.rotate(.1);slab(g,-w*.065,-h*.24,w*.13,h*.44,10,"#fff");text(g,"9",0,h*.05,h*.3,"#5b1f8a",plainly,"center");text(g,"of 10",0,h*.155,h*.08,"#5b1f8a",plainly,"center")})}},
  {name:"",line:"",a:"#23122f",b:"#a8433a",tint:"#ffe08a",art(g,w,h,t){
    ball(g,w*.5,h*(1.06-ease(t*.5)*.1),h*.4,"#ffcf6a");g.fillStyle="#241026";g.fillRect(0,h*.9,w,h*.1);for(let i=0;i<9;i++){const x=w*(.06+i*.11);g.fillRect(x,h*.8,h*.17,h*.12);g.beginPath();g.moveTo(x-h*.02,h*.8);g.lineTo(x+h*.085,h*.7);g.lineTo(x+h*.19,h*.8);g.fill()}within(g,0,h*.06,()=>sign(["ALL OF IT IS REAL"],{bg:"",ink:"#fff",pad:.05})(g,w,h*.36));text(g,"Every one has a hut on the boardwalk.",w/2,h*.56,h*.095,"#ffe7b0",plainly,"center")}},
];
export const tour={slides,length:40,draw(g:G,w:number,h:number,at:number){
  // Between shows the screen says when to come back. Nobody has ever come back.
  if(at<0){wash(g,w,h,"#141b38","#23306a");sign(["BACK IN TEN MINUTES"],{bg:"",ink:"#ffe08a",pad:.24})(g,w,h);return}
  const n=slides.length,f=Math.min(n-1e-4,Math.max(0,at)*n),i=Math.floor(f),s=slides[i],t=(f-i)*this.length/n,last=this.length/n;
  wash(g,w,h,s.a,s.b);g.save();s.art(g,w,h,t);g.restore();
  if(s.name){const k=ease(t*2.4),x=w*.045-(1-k)*w*.06;g.globalAlpha=k;g.fillStyle=s.tint;g.fillRect(x,h*.33,w*.055,h*.022);within(g,x,h*.38,()=>{const room=w*.4;let px=h*.21;g.font=plainly.replace("@",String(px));px=Math.min(px,px*room/g.measureText(s.name).width);text(g,s.name,0,h*.16,px,"#fff")});
    g.font=plainly.replace("@",String(h*.088));const words=s.line.split(" ");let row="",y=h*.655;for(const v of words){if(row&&g.measureText(row+" "+v).width>w*.36){text(g,row,x,y,h*.088,s.tint);row=v;y+=h*.105}else row=row?row+" "+v:v}text(g,row,x,y,h*.088,s.tint);g.globalAlpha=1}
  // A wipe, and the little burn in the corner that tells the projectionist to change reels.
  const out=Math.max(0,(t-last+.28)/.28),into=Math.max(0,1-t/.28);if(out>0&&i<n-1){g.fillStyle="#08090d";g.fillRect(0,0,w*ease(out),h)}else if(into>0&&i){g.fillStyle="#08090d";g.fillRect(w*ease(1-into),0,w,h)}if(t>last-.8&&t<last-.55)ball(g,w*.95,h*.1,h*.03,"#fff6df");
}};
