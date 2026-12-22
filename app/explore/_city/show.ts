import {ease,clamp} from "../tour/play";
import {grad,rect,oval,seed,cover,glow,tau,type Brush} from "../tour/paint";

export const duration=9;
const paper="#fff5d8",gold="#ffcc46",sea="#82f9d2",navy="#111945";
const tones=[paper,gold,sea,"#fa729c"];

function burst(c:Brush,x:number,y:number,t:number,tint:string){
  if(t<0||t>2)return;
  c.save();
  c.translate(x,y);
  c.globalAlpha=1-ease(t-.99);
  for(let i=0;i<14;i++){
    c.rotate(tau/14);
    const reach=(i%2?72:95)*ease(t*.85);
    rect(c,tint,reach,0,14*(1-t*.5),3,2);
    oval(c,paper,reach*.65,0,1.9);
  }
  c.restore();
}
function skyline(c:Brush,t:number){
  const rand=seed(510);
  for(let i=0;i<130;i++){
    oval(c,paper,rand()*960,rand()*350,rand()*1.3+.51);
  }
  c.globalCompositeOperation="lighter";
  for(let band=0;band<2;band++){
    const shade=c.createLinearGradient(0,0,0,270);
    shade.addColorStop(0,"#1a394200");shade.addColorStop(.65,band?"#33808528":"#6240854a");
    shade.addColorStop(1,band?"#4effa871":"#b86bee61");
    c.fillStyle=shade;
    for(let i=0;i<320;i++){
      const h=137+Math.sin(2.1*band+i*.029+t*.51)*30+Math.sin(i*.01+t*.17)*45+i*.22;
      c.fillRect(i*3,0,3,h);
    }
  }
  c.globalCompositeOperation="source-over";
  for(let i=0;i<30;i++){
    const x=i*35-30,y=440-(24+rand()*103)-(i===24?98:0),w=35+rand()*23;
    rect(c,i%3?"#252550":navy,x,y,w,449-y);
    for(let ix=x+7;ix<x+w-6;ix+=10)for(let iy=y+8;iy<440;iy+=13){
      if(rand()>.52)rect(c,tones[Math.floor(rand()*3)],ix,iy,5,2.3);
    }
  }
  rect(c,navy,0,447,960,93);
  for(let i=0;i<210;i++){
    rect(c,i%4?"#4555898e":"#fca467d4",rand()*960+7*Math.sin(t+rand()*8),450+rand()*80,rand()*28+3,1.7);
  }
  c.save();c.translate(855,360);
  c.lineWidth=3;c.strokeStyle=gold;
  c.beginPath();c.arc(0,0,69,0,tau);c.stroke();
  c.beginPath();c.moveTo(-36,87);c.lineTo(0,0);c.lineTo(36,87);c.stroke();
  c.rotate(t*.12);
  for(let i=0;i<16;i++){
    c.rotate(tau/16);rect(c,paper,0,0,69,1);
    oval(c,tones[i%4],69,0,5.5);glow(c,69,0,13,gold+"90");
  }
  c.restore();
}
function scarf(c:Brush,t:number){
  const end=ease((t-.28)/3)*1120-100;
  c.save();c.lineJoin="round";c.lineCap="round";
  c.beginPath();
  for(let x=-100;x<=end;x+=4){
    const h=382+28*Math.sin(x*.011-t*.78)-x*.036+44*Math.sin(x*.005+1.6);
    c.lineTo(x,h);
  }
  for(const [w,color] of [[26,"#ac193d"],[21,"#f63737"],[3,"#ffb275"]] as const){
    c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  c.restore();
}
export function paintShow(canvas:HTMLCanvasElement,photo:HTMLCanvasElement,t:number){
  const c=canvas.getContext("2d")!;
  if(canvas.width!==960||canvas.height!==540){canvas.width=960;canvas.height=540}
  rect(c,grad(c,0,455,"#0b1a4d","#383477","#eb688e","#ffc456"),0,0,960,540);
  skyline(c,t);
  burst(c,118,134,t-4.2,sea);burst(c,781,140,t-5.1,gold);burst(c,490,245,t-5.9,paper);
  burst(c,893,107,t-7.43,sea);burst(c,435,95,t-7.71,gold);
  const unfold=ease((t-.6)/2);
  c.save();c.translate(480-231*unfold,259);c.rotate(-.11*unfold);
  const size=1.57-unfold*.56;c.scale(size,size);
  rect(c,"#12154069",-194,-135,410,306,8);rect(c,paper,-204,-145,408,304,8);
  cover(c,photo,{x:-191,y:-132,w:382,h:251});
  c.font="bold 18px monospace";c.fillStyle=navy;c.fillText("510  /  QUAY     •     ROOM 510",-179,144);
  c.restore();scarf(c,t);
  c.save();c.translate(480+160*(1-ease((t-1.8)/1.55)),0);c.rotate(-.055);
  c.globalAlpha=clamp((t-1.8)*1.4);
  c.font="bold 23px monospace";c.fillStyle=sea;c.fillText("THE  5:10  RUN",21,143);
  for(const [i,title] of ["PORT 510","FESTIVAL"].entries()){
    const y=231+i*82;
    c.font='italic 1000 87px "Arial Black",Arial,sans-serif';
    c.fillStyle=navy;c.fillText(title,5,y+7,404);
    c.fillStyle=i?gold:paper;c.fillText(title,0,y,404);
  }
  c.restore();
  c.save();c.textAlign="center";c.font="bold 21px monospace";c.fillStyle=paper;
  c.globalAlpha=ease((t-3.08)*1.1);
  c.fillText("FLEETVIEW   /   QUICTURE   /   HACKCANADA   /   WKT",480,500,896);
  c.restore();
}

// What the big screens play before anyone has sent a photo.
export function standby(){
  const canvas=document.createElement("canvas");canvas.width=960;canvas.height=540;
  const c=canvas.getContext("2d")!;
  rect(c,grad(c,0,455,"#0b1a4d","#383477","#eb688e","#ffc456"),0,0,960,540);
  skyline(c,2.4);scarf(c,9);
  c.save();c.translate(70,96);c.rotate(-.045);
  c.font="bold 27px monospace";c.fillStyle=sea;c.fillText("TONIGHT  5:10  PM",6,34);
  for(const [i,title] of ["PORT 510","FESTIVAL"].entries()){
    c.font='italic 1000 118px "Arial Black",Arial,sans-serif';
    c.fillStyle=navy;c.fillText(title,7,152+i*112,620);
    c.fillStyle=i?gold:paper;c.fillText(title,0,144+i*112,620);
  }
  c.restore();
  rect(c,navy,0,484,960,56);
  c.textAlign="center";c.font="bold 23px monospace";c.fillStyle=paper;
  c.fillText("SEND A PHOTO FROM ROOM 510 AND SEE IT UP HERE",480,520,900);
  return canvas;
}

export function wheelShow(canvas:HTMLCanvasElement,cards:HTMLCanvasElement[],scarf:string,t:number){
  const c=canvas.getContext("2d")!;
  if(canvas.width!==960||canvas.height!==540){canvas.width=960;canvas.height=540}
  rect(c,grad(c,0,455,"#101d49","#304880","#ac5475","#fe9a4b"),0,0,960,540);
  skyline(c,t);
  c.save();c.translate(480,265);
  c.strokeStyle=gold;c.lineWidth=7;c.beginPath();c.arc(0,0,196,0,tau);c.stroke();
  c.strokeStyle=scarf;c.lineWidth=14;c.beginPath();c.arc(0,0,185,0,tau);c.stroke();
  for(let i=0;i<cards.length;i++){
    const a=i*tau/cards.length+t*.14;
    const x=Math.cos(a)*196,y=Math.sin(a)*196;
    c.strokeStyle=paper;c.lineWidth=2;c.beginPath();c.moveTo(0,0);c.lineTo(x,y);c.stroke();
    rect(c,paper,x-49,y-29,98,58,4);c.drawImage(cards[i],x-46,y-26,92,52);
  }
  rect(c,navy,-123,-66,246,132,12);
  c.fillStyle=gold;c.textAlign="center";c.font="italic 900 32px sans-serif";c.fillText("PORT 510",0,-11);
  c.fillStyle=paper;c.font="bold 17px monospace";c.fillText("TWELVE VIEWS",0,24);
  c.restore();
}

export function poster(photo:HTMLCanvasElement){
  const canvas=document.createElement("canvas");
  paintShow(canvas,photo,duration-.39);
  return canvas;
}
