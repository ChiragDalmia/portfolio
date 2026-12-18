import { burst, cover, glow, grad, layer, motes, oval, path, rect, shape, type, type Brush, type Build } from "./paint";
import { clamp, ease, mix, type Box } from "./play";
import { frame, studio } from "./studio";

function photo(c:Brush, image:HTMLCanvasElement, box:Box,highlight=false) {
  const {x,y,w,h} = box;
  rect(c,"#0a0b2166",x-4,y-1,w+12,h+19,10);
  rect(c,highlight?"#ffdf70":"#fff7de",x-5,y-5,w+10,h+10,8);
  cover(c,image,box);
}

const build:Build = (v,image) => {
  const {w,h,pixel,reduced} = v;
  const tall=w<h, stack=w/h<.86;
  const pw = stack?Math.min(w*.392,h*.188):Math.min(w*.211,h*.287);
  const lw = stack?Math.min(w*.77,h*.435):Math.min(w*.482,h*.734);
  const px = w*(stack?.30:.264), py=h*(stack?.686:.553);
  const lx = w*(stack?.539:.677), ly=h*(stack?.411:.535);
  const source = { x:px-pw*.429,y:py-pw*.32,w:pw*.858,h:pw*.64 };
  const target = { x:lx-lw*.316,y:ly-lw*.194,w:lw*.632,h:lw*.426 };
  const bg = studio(v);
  const devices = layer(w,h,pixel,c=>{
    c.save(); c.translate(lx,ly); c.scale(lw/540,lw/540);
    oval(c,"#100e26ac",0,198,342,19);
    glow(c,0,0,420,"#80a9ff44");
    frame(c,-270,-166,540,332,14);
    rect(c,grad(c,-152,150,"#263463","#322651"),-259,-150,518,302,6);
    shape(c,"#fff6e309",[-259,-150,136,-150,-75,151,-259,151]);
    oval(c,"#85efbf",-228,-125,5);
    type(c,"Room 510",-211,-124,16,"#f1f4ff");
    for(let i=0;i<2;i++) {
      oval(c,"#182047",205+i*19,-126,15);
      oval(c,i?"#ffa474":"#a396ff",205+i*19,-126,12);
      oval(c,"#41356b",205+i*19,-129,3);
      oval(c,"#41356b",205+i*19,-121,6,3);
    }
    shape(c,grad(c,162,208,"#bebcd3","#86779b"),[-270,162,270,162,318,201,-318,201]);
    for(let i=0;i<4;i++) for(let j=0;j<17;j++) {
      const k = 1+i*.044;
      rect(c,"#2c2441",(j-8.5)*28*k,165+i*6,26*k,4,1);
    }
    rect(c,"#a799b3",-63,189,126,10,2);
    rect(c,"#453456",-319,200,638,8,4);
    rect(c,"#ffbc98",-318,200,636,2);
    rect(c,"#61506d",-45,200,90,4,3);
    c.restore();

    c.save(); c.translate(px,py); c.scale(pw/214,pw/214);
    oval(c,"#15123188",5,197,139,14);
    glow(c,0,0,231,"#b577ff66");
    frame(c,-107,-191,214,382,32);
    rect(c,grad(c,-184,185,"#494185","#231d49"),-99,-183,198,366,25);
    rect(c,"#0e1224",-37,-178,74,17,14);
    rect(c,"#eceeff",-32,171,64,3,2);
    type(c,"3:00",-83,-166,12,"#fdf8ff");
    type(c,"Quicture",0,-114,24,"#fff7e7","center",800);
    for(let i=-1;i<=1;i++) oval(c,i ? "#a9a7c9":"#fff7db",i*14,98,3);
    rect(c,"#7665dd",-36,119,72,31,17);
    path(c,"#f8f4ff","M-11 135 h22 M4 128 l7 7 -7 7",2.8);
    c.restore();
  });

  function arc(t:number) {
    return { x:mix(px,lx,t)+Math.sin(t*Math.PI)*(stack?w*.22:0),
      y:mix(py,ly,t)-Math.sin(t*Math.PI)*(stack?0:h*.084) };
  }

  return { source,target,draw(c,s) {
    c.drawImage(bg,0,0,w,h);
    const t = s.time, step=s.step;
    for(let i=0;i<5;i++) {
      const u=(t*.32+i*.19)%1;
      glow(c,w*.91+Math.sin(i+t)*7,h*.69-72-u*47,10,"#ffefce28",1.3);
    }
    c.drawImage(devices,0,0,w,h);
    const {x,y,w:tw,h:th} = target;
    const ready = step===1;
    const active = ready?"#ffdd65":"#ced2f6";
    c.save();
    c.setLineDash([11,8]);
    c.beginPath(); c.roundRect(x,y,tw,th,19); c.lineWidth=ready?4:2.5; c.strokeStyle=active; c.stroke();
    c.restore();
    const dest = {x:lx,y:y+th*.5};
    if (step<3) {
      glow(c,dest.x,dest.y,tw*.51,ready?"#ffcb5642":"#4e76ff38");
      c.save(); c.translate(dest.x,dest.y); c.scale(lw/500,lw/500);
      c.lineJoin="round"; c.lineCap="round";
      path(c,active,"M0 -34 V11 M-16 -5 L0 12 L16 -5 M-27 9 V24 Q-27 30 -21 30 H21 Q27 30 27 24 V9",5);
      c.restore();
    }
    if (step<2) {
      const start = stack?.27:.226, end = stack?.63:.40;
      for(let i=0;i<7;i++) {
        const p=arc(mix(start,end,(i+t*.94)%7/7));
        oval(c,active,p.x,p.y,i%2?2.5:3.6);
      }
      const p=arc(end);
      c.save(); c.translate(p.x,p.y); c.rotate(stack?-1.33:0);
      path(c,"#fff3cb","M-7 -9 L3 0 L-7 9",4);
      c.restore();
    }
    if (image) {
      const rise = reduced ? 1 : ease(s.age/.22);
      const box = { ...source };
      if (ready) {
        box.w*=1+rise*.12; box.h*=1+rise*.12;
        box.x = (s.drag?.x ?? px)-box.w*.5;
        box.y = (s.drag?.y ?? py-20*rise)-box.h*.5;
      }
      if (!ready) photo(c,image,source,!step);
      if (step===2) {
        const n=ease(s.value);
        for(let i=0;i<33;i++) {
          const p=arc(clamp(n*1.5-i*.014));
          glow(c,p.x,p.y,9+i*.4,i%2?"#90edff8a":"#ffdf6f98");
        }
        const p=arc(n);
        box.w=mix(source.w*1.12,tw,n); box.h=mix(source.h*1.12,th,n);
        box.x=(s.release ? mix(s.release.x,dest.x,n) : p.x)-box.w*.5;
        box.y=(s.release ? mix(s.release.y,dest.y,n) : p.y-20*(1-n)+(dest.y-ly)*n)-box.h*.5;
      }
      if (ready || step===2) {
        glow(c,box.x+box.w/2,box.y+box.h/2,box.w,"#ffcb5740");
        photo(c,image,box,true);
      }
      if (step===3) {
        photo(c,image,target);
        if (!reduced) burst(c,dest.x,dest.y,s.age/.72,"#98ffe5");
      }
    }
    motes(c,v,t,"#ffdda2",tall?40:80,11);
  }};
};
export default build;
