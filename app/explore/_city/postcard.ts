import type {Place} from "../../../city/atlas";
import {hash,random} from "../../../city/spatial";
import {timeString} from "../../../city/time";
import {night} from "../../../city/sim";
import type {Picture} from "../../../city/profile";
import type {Runtime} from "./runtime";

export function canvas(w=960,h=540){
  const c=document.createElement("canvas");c.width=w;c.height=h;return c;
}
export const jpeg=(c:HTMLCanvasElement)=>new Promise<Blob>((resolve,reject)=>c.toBlob(blob=>blob?resolve(blob):reject(new Error("Image capture failed.")),"image/jpeg",.92));
export function frame(source:HTMLCanvasElement,title:string,photo:Picture,zoom=1,x=.5,y=.5){
  const c=canvas(),g=c.getContext("2d")!,b=photo.border;
  const w=source.width/zoom,h=source.height/zoom;
  g.drawImage(source,(source.width-w)*x,(source.height-h)*y,w,h,0,0,960,540);
  if(!b)return c;
  const trim=["","#ffefc8","#19304d","#fece47","#b32c45"][b];
  g.lineWidth=36;g.strokeStyle=trim;g.strokeRect(0,0,960,540);
  g.fillStyle=trim;g.fillRect(0,471,960,69);
  g.fillStyle=b%2?"#13223c":"#fff1c8";
  g.font="italic 900 31px sans-serif";g.fillText(title.toUpperCase(),26,518,620);
  g.font="bold 18px sans-serif";g.textAlign="right";
  g.fillText("PORT 510   /   "+timeString(photo.time).toUpperCase(),929,515,270);
  if(b===4){g.setLineDash([13,13]);g.lineWidth=4;g.strokeStyle="#ffe097";g.strokeRect(9,9,942,522)}
  return c;
}
export function illustrated(r:Runtime,info:Picture){
  const c=canvas(),g=c.getContext("2d")!,rng=random(info.seed);
  const d=r.atlas.regions.find(d=>d.id===info.district)??r.atlas.regions[0];
  const dark=night(info.time),snow=info.sky==="snow",lake=["quay","bay","isles","harbour"].includes(d.id);
  const sky=g.createLinearGradient(0,0,0,415);
  sky.addColorStop(0,dark?"#102149":info.sky==="clear"?"#3292c7":"#6c8ab3");
  sky.addColorStop(1,dark?"#99589a":snow?"#f4fafb":"#ffe6bc");
  g.fillStyle=sky;g.fillRect(0,0,960,540);
  g.fillStyle=dark?"#f7e6cd":"#ffe090";g.beginPath();g.arc(741,136,73,0,2*Math.PI);g.fill();
  for(let i=0;i<21;i++){
    g.fillStyle=i%3===0?d.color:"#27557b";
    const x=i*49-14,top=134+rng()*206,w=49+rng()*30;
    if(snow||["ridge","pass","cedar"].includes(d.id)){
      g.beginPath();g.moveTo(x-108,417);g.lineTo(x+w/2,top);g.lineTo(x+w+108,419);g.fill();
      g.fillStyle="#dfeaff";g.beginPath();g.moveTo(x+w/2-31,top+41);g.lineTo(x+w/2,top);g.lineTo(x+w/2+25,top+34);g.fill();
    }else{
      g.fillRect(x,top,w,412-top);g.fillStyle=dark?"#ffdb80":"#a0dbf0";
      for(let j=top+17;j<385;j+=21)g.fillRect(x+7,j,w*.39,6);
    }
  }
  g.fillStyle=lake?"#0d72ab":snow?"#e4f3ff":"#163457";g.fillRect(0,394,960,146);
  for(let i=0;i<45;i++){g.fillStyle=d.accent;g.fillRect(rng()*960,404+rng()*128,4+rng()*110,3)}
  if(d.id==="pass"||d.id==="bay"){
    g.fillStyle="#ed512c";g.fillRect(70,352,820,18);
    for(const x of [188,758])g.fillRect(x,176,16,226);
    g.strokeStyle="#ff8b45";g.lineWidth=8;g.beginPath();g.moveTo(70,351);g.lineTo(196,178);
    g.quadraticCurveTo(480,460,766,178);g.lineTo(889,351);g.stroke();
  }
  if(d.id==="quay"){
    g.fillStyle="#d6362c";g.fillRect(120,323,425,81);g.fillStyle="#ffebbb";
    for(let i=0;i<8;i++)g.fillRect(132+51*i,335,39,36);
    g.fillRect(732,285,5,132);g.beginPath();g.moveTo(740,287);g.lineTo(810,393);g.lineTo(740,393);g.fill();
    g.fillStyle="#13264d";g.fillRect(684,413,151,17);
  }
  if(d.id==="harbour"){
    g.strokeStyle="#ffbf45";g.lineWidth=10;g.beginPath();g.arc(668,255,156,0,Math.PI*2);g.stroke();
    for(let n=0;n<12;n++){
      const theta=Math.PI*n/6;g.beginPath();g.moveTo(668,255);g.lineTo(668+156*Math.cos(theta),255+156*Math.sin(theta));g.stroke();
    }
  }
  g.fillStyle="#162744";g.fillRect(42,43,536,110);
  g.fillStyle="#ffe7ac";g.font="italic 900 45px sans-serif";g.fillText(d.name.toUpperCase(),60,98,490);
  g.font="bold 21px sans-serif";g.fillText(d.landmark,61,132,499);
  return c;
}
export function printView(r:Runtime,spot:Place){
  const v=r.p.views[spot.area];
  const info:Picture=v??{source:"album",border:1,district:spot.area,sky:"clear",time:1030,seed:hash(r.atlas.seed,spot.id)};
  return frame(illustrated(r,info),spot.label,info,v?.zoom,v?.x,v?.y);
}
export async function recoverPrint(r:Runtime,pic?:Picture){
  if(pic?.source!=="album")return (await import("../tour/world")).crossingPhoto((pic?.seed??9200)/10000);
  const shot=r.store.shots.find(s=>s.id===pic.shot);
  if(shot){
    try{
      const c=canvas(),bitmap=await createImageBitmap(shot.image);
      c.getContext("2d")!.drawImage(bitmap,0,0,960,540);bitmap.close();return c;
    }catch{}
  }
  const district=r.atlas.regions.find(d=>d.id===pic.district);
  return frame(illustrated(r,pic),district?.name??"Port 510",pic);
}
