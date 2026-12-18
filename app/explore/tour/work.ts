import { burst, glow, grad, line, motes, oval, path, rect, shape, type, type Brush, type Build } from "./paint";
import { clamp, ease, mix, type Play } from "./play";
import { studio } from "./studio";

const navy="#05192d", red="#d40448", fog="#eaefef", ink="#374757";

function certificate(c:Brush,x:number,y:number,size:number) {
  c.save(); c.translate(x,y); c.scale(size,size); c.rotate(-.12);
  rect(c,"#04142433",-72,-38,158,109,10);
  rect(c,"#fffef9",-79,-54,158,109,9);
  rect(c,navy,-57,-29,68,8,3);
  for (let i=0;i<3;i++) rect(c,"#a5b5c0",-56, i*13-8,84-i*14,5,2);
  shape(c,red,[31,19,63,19,72,65,54,59,43,72]);
  oval(c,"#faad40",46,15,26); oval(c,"#ffdd78",46,15,19);
  path(c,navy,"M36 14 l8 8 13 -15",5); c.restore();
}

function frontend(c:Brush,s:Play,w:number,h:number) {
  const progress = s.value;
  const width=mix(w,w*.43,progress);
  const left=-width/2;
  const phone=progress>.62;
  const k=Math.min(1,h/300,width/(phone?216:454));
  c.save();
  rect(c,"#ffffff",left,-h*.5,width,h,10);
  c.beginPath(); c.roundRect(left,-h*.5,width,h,10); c.clip();
  rect(c,fog,left,-h*.5,width,44,6);
  type(c,Math.round(mix(1280,390,progress))+" px",0,-h*.5+23,19,ink,"center");
  rect(c,navy,left,-h*.5+44,width,h-44);
  const tx = phone?0:left+width*.074;
  const align = phone?"center":"left";
  type(c,"We Know Training",tx,phone?-65:-38,Math.max(17,k*21),"#ffe1eb",align);
  type(c,"Credentialing",tx,phone?-31:12,(phone?29:34)*k,"#fff",align,800);
  type(c,"platform",tx,phone?0:48,(phone?29:34)*k,"#fff",align,800);
  certificate(c,phone?0:width*.25,phone?80:17,k*(phone?.72:.92));
  c.restore();
  for (const side of [-1,1]) {
    const x=side*(width/2+8);
    rect(c,"#ffdd6b",x-10,-32,20,64,10);
    line(c,navy,3,[x,-12,x,12]);
  }
}

function explainer(c:Brush,s:Play,w:number) {
  const p=s.value;
  const centers=[-.32,0,.32];
  type(c,"ReadyEngine",0,-106,33,navy,"center",800);
  const a=w*.32;
  line(c,"#a7bcc2",6,[-a,12,a,12]);
  line(c,red,6,[-a,12,-a+2*a*p,12]);
  for (let i=0;i<3;i++) {
    const x=centers[i]*w;
    const amount=ease((p-i*.36)*4+.1);
    c.save(); c.translate(x,12);
    c.scale(.92+Math.sin(amount*Math.PI)*.12,.92+Math.sin(amount*Math.PI)*.12);
    oval(c,"#ccdadd",0,0,52); oval(c,"#fff",0,0,49);
    if (amount>0) oval(c,navy,0,0,52*amount);
    const color=amount>.7?"#fff7ed":ink;
    if (!i) path(c,color,"M-25 -20 L0 -14 25 -20 V18 L0 24 -25 18Z M0 -14 V24",4);
    if (i===1) {
      for(let j=0;j<3;j++) rect(c,color,-23+j*17,23-(j+1)*14,11,(j+1)*14,2);
    }
    if (i===2) path(c,color,"M-24 1 l18 18 31 -38",7);
    c.restore();
    type(c,["Learn","Practice","Ready"][i],x,93,21,navy,"center");
  }
  if (p>0 && p<1) glow(c,-a+2*a*p,12,31,"#ff498278");
}

function analytics(c:Brush,s:Play,w:number) {
  if (s.step===2) {
    rect(c,navy,-46,-122,92,59,8);
    path(c,"#fee3ea","M-46 -119 L0 -83 46 -119",5);
    type(c,"Training updates",0,-11,35,navy,"center",800);
    // A native button is positioned here by the controller.
    return;
  }
  type(c,"sign_up",0,-103,34,navy,"center",800);
  const f=s.reduced?1:clamp(s.age/.97);
  line(c,"#bccad4",5,[-w*.32,10,w*.32,10]);
  line(c,"#04785f",5,[-w*.32,10,(f*2-1)*w*.32,10]);
  for(let i=0;i<3;i++) {
    const x=(i-1)*w*.32, active=f>=i*.5;
    oval(c,active?"#03775f":"#bacad3",x,10,33);
    if (active) line(c,"#fff",5,[x-14,10,x-3,21,x+16,-2]);
    type(c,["Click","GTM","GA4"][i],x,81,23,ink,"center");
  }
}

function search(c:Brush,s:Play,w:number) {
  const x=-w*.412, ready=s.step===5;
  type(c,"SEARCH PREVIEW",x,-106,17,ink);
  oval(c,red,x+19,-43,19); type(c,"R",x+19,-42,21,"white","center");
  type(c,"relo.ca",x+55,-44,22,ink);
  const title=ready?"Alberta real estate courses":s.wrong?"Home":"Page title";
  type(c,title,x,12,Math.min(33,w*.061),ready?"#2348b5":s.wrong?red:"#667582","left",700);
  type(c,"Relo",x,55,25,navy);
  if (ready) {
    line(c,"#027956",5,[x,106,x+8,114,x+24,94]);
    type(c,"Subject and location",x+37,106,21,"#026451");
  } else {
    rect(c,"#bfced2",x,99,w*.65,9,5);
    rect(c,"#bfced2",x,121,w*.42,9,5);
  }
}

const build:Build = v => {
  const {w,h,reduced}=v;
  const sky=studio(v,true);
  const tall=w<h;
  const width=Math.min(w*(tall?.893:.59),h*.985);
  const height=tall?Math.min(h*.404,width*.987):width*.549;
  const x=w*(tall?.5:.575), y=h*(tall?.529:.533);
  const u=Math.min(width/620,height/350);
  const bw=(width-24)/u, bh=(height-24)/u;
  const source={x:x-width/2,y:y-height/2,w:width,h:height};
  const target={x:x-102*u,y:y+45*u,w:204*u,h:62*u};
  return {source,target,draw(c,s) {
    c.drawImage(sky,0,0,w,h);
    const end = s.step===6;
    glow(c,x,y,width*.79,end?"#ffc2629c":"#73bbff56");
    c.save(); c.translate(x,y);
    const bottom=height/2;
    rect(c,"#342642",-width*.08,bottom-1,width*.16,h*.057+4);
    rect(c,"#aaa3ba",-width*.19,bottom+h*.057,width*.38,12,6);
    rect(c,"#15152b",-width/2-7,-bottom-7,width+14,height+14,23);
    rect(c,grad(c,-bottom,bottom,"#b4c1dd","#726087"),-width/2,-bottom,width,height,19);
    rect(c,navy,-width/2+3,-bottom+3,width-6,height-6,16);
    c.scale(u,u);
    c.lineJoin="round"; c.lineCap="round";
    rect(c,end?navy:fog,-bw/2,-bh/2,bw,bh,10);
    if (s.step===0) frontend(c,s,bw,bh);
    else if (s.step===1) explainer(c,s,bw);
    else if (s.step<=3) analytics(c,s,bw);
    else if (s.step<6) search(c,s,bw);
    else {
      glow(c,0,-54,bw*.53,"#365178ae");
      certificate(c,0,-54,1.14);
      type(c,"We Know Training",0,58,38,"#fff8ef","center",800);
      type(c,"Frontend Developer",0,101,22,"#c9dfed","center",500);
      if (!reduced) burst(c,0,-57,s.age/1.4,"#ffdd91");
    }
    c.restore();
    motes(c,v,s.time,"#ffdda7",72,12);
  }};
};

export default build;
