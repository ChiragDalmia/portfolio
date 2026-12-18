import { block, ease, type Play } from "./play";
import { burst, glow, grad, layer, line, motes, oval, path, rect, seed, shape, tau, type, type Brush, type Build } from "./paint";

function tower(c:Brush,x:number,y:number,size:number) {
  c.save();
  c.translate(x,y); c.scale(size,size);
  shape(c,"#533958",[-16,0,-4,-209,-1,-278,1,-278,5,-209,14,0]);
  shape(c,"#ed976f",[1,-278,4,-198,15,0,6,0]);
  rect(c,"#563451",-1.5,-334,3,98);
  for(let i=0;i<5;i++) rect(c,"#f68375",-1.5,-325+i*10,3,4);
  shape(c,"#87475e",[-5,-277,-6,-287,6,-287,4,-277]);
  shape(c,"#442f50",[-20,-231,-18,-242,-6,-246,6,-246,19,-242,20,-231,11,-219,-10,-219]);
  rect(c,"#382951",-24,-239,48,4,2);
  rect(c,"#f7956c",-23,-236,46,1.4);
  for (let i=0;i<13;i++) rect(c,i%3?"#ffcf7d":"#e58861",-18+i*3,-232,2.1,3);
  shape(c,"#df7461",[-10,-220,-22,-227,22,-227,10,-220]);
  rect(c,"#513256",-12,-222,25,3,1);
  oval(c,"#fff6bf",0,-334,2.4); glow(c,0,-334,12,"#ff6765cc");
  c.restore();
}

function skyline(c:Brush,w:number,h:number,front:boolean,portrait:boolean) {
  const horizon = h*.575, rng = seed(front ? 98 : 504);
  const u = Math.min(h/760,w/1050);
  if (!front) {
    rect(c,grad(c,0,horizon,"#142655","#51477b","#c36185","#ff936b","#ffd684"),0,0,w,horizon+2);
    const x = w*(portrait?.73:.722), y = h*(portrait?.41:.356), r = Math.min(h*.084,w*.114);
    glow(c,x,y,r*4.9,"#ffb34cc9");
    glow(c,x,y,r*2,"#ffe780a9");
    oval(c,grad(c,y-r,y+r,"#fff9ce","#ffd580"),x,y,r);
    for (let i=0;i<26;i++) {
      const x = rng()*w, y = h*(.08+rng()*.35), length = w*(.035+rng()*.18);
      for (let n=0;n<8;n++) {
        const dx = x+rng()*length, dy = y+rng()*h*.018;
        shape(c,n===7?"#ffdb9a65":i%2?"#ffc09331":"#f4a5b121",[dx-length*.4,dy,dx,dy-rng()*4,dx+length*rng(),dy,dx,dy+1]);
      }
    }
    for (let i=0;i<150;i++) rect(c,"#fff7d39a",rng()*w,rng()*h*.26,1.6,1.6);
    rect(c,grad(c,horizon,h*.78,"#ffb675","#d7786b","#734769","#202953"),0,horizon,w,h*.45);
    for(let i=0;i<540;i++) {
      const rx=rng()*w,ry=rng()*h*.19;
      rect(c,Math.abs(x-rx)<r*1.4?"#fff3b08c":i%3?"#fed6ac42":"#15143640",rx,horizon+ry,2+rng()*38,1+rng()*2);
    }
  }

  const facade = front ? ["#2a2c51","#483659","#343051","#523559"] : ["#a6566d","#bd6475","#b8596e","#d3756d"];
  let x=0;
  while (x<w) {
    const bw = (front?28+rng()*54:12+rng()*35)*u;
    const bh = (front ? 19+rng()**2*126 : 36+rng()**1.8*142)*u;
    const top = horizon-bh, tone = facade[Math.floor(rng()*4)];
    rect(c,tone,x,top,bw,bh);
    rect(c,tone,x+bw*.13,top-4*u,bw*.68,5*u);
    if (rng()>.6) {
      rect(c,tone,x+bw*.35,top-13*u,bw*.22,12*u);
      rect(c,tone,x+bw*.4,top-25*u,u,18*u);
    }
    rect(c,front?"#b35a64":"#eb896f",x+bw*.76,top,bw*.24,bh);
    rect(c,"#ffbf72",x+bw-2*u,top,2*u,bh);
    const spacing = (rng()>.5 ? 8 : 5)*u;
    for(let wy=top+6*u;wy<horizon-2;wy+=8*u) {
      for(let wx=x+3*u;wx<x+bw*.7;wx+=spacing)
        rect(c,rng()>.76 ? "#ffdd85" : front?"#82709091":"#ffc58c59",wx,wy,spacing*.55,3*u);
    }
    if (front) {
      rect(c,"#301b4555",x,horizon,bw,bh*.34);
      for(let i=0;i<10;i++) rect(c,i%3?"#ffc5814d":"#38133982",x+rng()*bw,horizon+rng()*42*u,1+rng()*14,u*1.6);
    }
    x+=bw*(.75+.23*rng());
  }
  if (front) {
    const domeX=w*.435, r=86*u;
    oval(c,"#d58076",domeX,horizon-r*.25,r,r*.52);
    oval(c,"#453453",domeX-8*u,horizon-r*.25,r*.95,r*.5);
    for (let i=0;i<6;i++) line(c,"#ed93736b",2,[domeX-r+i*9*u,horizon-21*u,domeX-22*u+i*5*u,horizon-64*u]);
    rect(c,"#33294d",0,horizon-18*u,w,21*u);
    for(let i=0;i<240;i++) rect(c,i%3?"#ffb058":"#fb8972",rng()*w,horizon-rng()*14*u,3*u,1.5*u);
  } else {
    tower(c,w*(portrait?.565:.58),horizon,Math.min(h*(portrait?.00089:.00131),w*.00186));
  }
}

// A five-section low-floor car. The glazing, wheels, hinges, lights and
// overhead pickup share one local coordinate system, independent of the camera.
function streetcar(c:Brush) {
  c.lineJoin = "round";
  const dark = "#111931", red = "#dd2935";
  oval(c,"#100f20d9",0,1,331,9);
  for(const x of [-251,-218,-16,16,212,246]) {
    oval(c,dark,x,-10,12);
    oval(c,"#697691",x,-10,6);
    oval(c,"#1d2337",x,-10,3);
  }
  for (let i=0;i<5;i++) rect(c,"#594055",-277+i*113,-111,96,25,6);
  line(c,dark,5,[44,-108,95,-143,52,-168]);
  line(c,"#fb8a5e",2,[45,-111,91,-143,52,-166]);
  line(c,dark,3,[19,-165,24,-169,77,-169,82,-165]);
  rect(c,"#8a3641",-319,-50,636,35,4);
  const sections = [-326,-184,-64,64,184,326];
  for (let i=0;i<5;i++) {
    const x = sections[i], w = sections[i+1]-x;
    if (i) {
      rect(c,dark,x-9,-95,18,82);
      for(let n=-6;n<6;n+=3) rect(c,"#615268",x+n,-92,1,73);
    }
    const l=x+(i?6:0), right=x+w-(i===4?0:6);
    rect(c,grad(c,-104,-17,"#ff7555",red,"#930e30"),l,-104,right-l,88,7);
    rect(c,grad(c,-92,-22,"#fff4d5","#dec9b7"),l,-92,right-l,56,3);
    rect(c,"#862138",l,-15,right-l,4);
    rect(c,"#ffce89",l+6,-103,right-l-12,1.8);
    rect(c,dark,l,-82,right-l,39);
    for(let j=0;j<4;j++) {
      const wx=l+4+j*(right-l-7)/4, ww=(right-l-7)/4-3;
      rect(c,grad(c,-79,-44,"#ea9959","#96525c","#363557"),wx,-79,ww,33,2);
      rect(c,"#ffe4a8",wx+1,-77,ww-2,2);
      rect(c,"#ffcb799e",wx+4,-73,1.7,26);
      if ((i+j)%3) {
        oval(c,"#2c2844",wx+ww*.59,-61,4.7,5.6);
        oval(c,"#26243f",wx+ww*.52,-49,9,7);
      }
      shape(c,"#fff3cf30",[wx,-79,wx+ww*.72,-79,wx+ww*.27,-47,wx,-47]);
    }
    const door=l+(i===4?12:(right-l-34)*.62);
    rect(c,dark,door,-85,34,70,3);
    for(let j=0;j<2;j++) {
      const dx = door+2+j*16;
      rect(c,"#9c3342",dx,-83,14,65);
      rect(c,"#36283b",dx+1,-79,12,51,3);
      rect(c,"#f5b05b",dx+3,-76,1.8,44);
      rect(c,"#ffd196",dx+1,-23,12,2);
    }
    rect(c,"#fba862",l+5,-20,4,2);
  }
  for (const s of [-1,1]) {
    c.save(); c.scale(s,1);
    path(c,grad(c,-101,-12,"#ff6240","#cf1d38","#910f2b"),"M297 -104 H318 Q335 -103 340 -79 L347 -47 Q350 -30 338 -16 H297 Z");
    path(c,dark,"M301 -98 H318 Q332 -96 335 -75 L342 -46 H302 Z");
    shape(c,"#45557a",[305,-77,328,-78,336,-50,305,-50]);
    shape(c,"#ffa669",[323,-78,329,-78,337,-51,331,-51]);
    rect(c,"#ffe2af",300,-38,44,3);
    path(c,"#d2b9ab","M314 -13 H339 L345 -26 H349 L345 -10 H314 Z");
    rect(c,s===1?"#fffad9":"#ff5357",334,-31,11,5,2);
    c.restore();
  }
  type(c,"510",316,-87,11,"#ffbf57","center",900);
  type(c,"TORONTO",-270,-30,8.4,"#fff1d4","center");
  type(c,"4510",279,-28,9,"#fff1d4","center");
  glow(c,340,-31,27,"#fff5bbd6");
}

function poles(c:Brush,offset:number,w:number,u:number,near:boolean) {
  for(let x=offset%(near?790:428)-300;x<w+100;x+=near?790:428) {
    const hh=near?235:163;
    const size = near ? 1.32 : u;
    c.save(); c.translate(x,0); c.scale(size,size);
    const metal = near?"#12162c":"#25223c";
    shape(c,metal,[-5,9,-2,-hh,2,-hh,6,9]);
    rect(c,"#ce7363",2,-hh,1.3,hh);
    path(c,metal,`M0 ${-hh+30} q4 -34 35 -30 h13`,4);
    rect(c,metal,26,-hh-3,34,6,3);
    rect(c,"#ffffcf",30,-hh+3,28,3);
    glow(c,44,-hh+4,45,"#ffb24d80");
    c.restore();
  }
}

const build: Build = (v) => {
  const { w,h,pixel,reduced } = v;
  const portrait = w<h;
  const scale = Math.min(w*(portrait?.00113:.00077),h*.00135);
  const floor = h*(portrait?.671:.72);
  const sky = layer(w*1.07,h,pixel,c=>skyline(c,w*1.07,h,false,portrait));
  const shore = layer(w*1.2,h,pixel,c=>skyline(c,w*1.2,h,true,portrait));
  const tram = layer(736,204,pixel*scale*1.1,c=>{ c.translate(355,178); streetcar(c); });
  const start = portrait?.435:.348;
  const pace = portrait?.48:.54;
  const shift = portrait?.365:.316;

  return { draw(c,s) {
    const t = s.time, progress=s.value, inZone = !!s.step;
    const camera = reduced ? 0 : shift*progress*w;
    c.drawImage(sky,-camera*.16,0,w*1.07,h);
    c.drawImage(shore,-camera*.44,0,w*1.2,h);
    glow(c,w*.764-camera*.16,h*.48,h*.39,"#ff963e4d");
    for (let i=0;i<6;i++) {
      const x=w*(.27+i*.03)+Math.sin(i*2)*23+t*5%w-camera*.23;
      const y=h*(.38+i%3*.018)+Math.sin(i*2)*23;
      const dy=5*Math.cos(i+t*3);
      line(c,"#3b2649",2,[x-8,y-dy,x,y,x+8,y-dy]);
    }
    c.save(); c.translate(0,floor); c.rotate(-.027);
    rect(c,grad(c,-14,h*.28,"#743d52","#2e2b4a","#131a33"),-20,-14,w+50,h*.52);
    for(let i=0;i<140;i++) {
      const x=(i*137.9-camera+2*w)%w,y=i*3.7%(h*.32);
      rect(c,i%3?"#ffb48c25":"#1819364a",x,y,14+i%57,1+i%3);
    }
    line(c,"#171730",6,[-20,-32,w+10,-32]);
    for(let x=-camera%66;x<w;x+=66) rect(c,"#1c1f38",x,-32,3,21);
    poles(c,-camera,w,scale,false);
    rect(c,"#2b2138",-20,-169*scale,w+60,1.9);
    for(const y of [0,7,78,94]) {
      rect(c,"#171427",-20,y,w+50,7);
      rect(c,"#d7886f",-20,y,w+50,y<8?2:3);
    }
    const project = (x:number,y:number) => [
      w*(start + x*pace + (reduced ? -.3*x : 0)) - camera+(y-.5)*w*.106, (y-.5)*h*.238,
    ];
    const pts = block.flatMap(([x,y])=>project(x,y));
    const [gx,gy] = project(block[0][0],block[0][1]);
    const signal = inZone ? "#86ffdb" : "#ffe167";
    shape(c, inZone ? "#42ffd43d":"#ffcb3a28",pts);
    c.setLineDash([10,7]);
    line(c,signal,3,[...pts,...pts.slice(0,2)]);
    c.setLineDash([]);
    line(c,signal,2,[gx,gy,gx,gy-77]);
    glow(c,gx,gy,80,signal+"59");
    oval(c,signal,gx,gy,6);
    const tag = portrait?1.13:1;
    c.save(); c.translate(gx,gy-82); c.scale(tag,tag);
    rect(c,"#111b34",-73,-17,146,34,17);
    oval(c,signal,-54,0,4.5);
    type(c,"DOWNTOWN",7,1,15,signal,"center");
    c.restore();

    const x=w*(start+(pace-(reduced?.3:0))*progress)-camera;
    c.save(); c.translate(x,0); c.scale(scale,scale);
    shape(c,grad(c,-30,10,"#fff1ae82","#ffc47a04"),[338,-29,587,-45,583,22,341,-26]);
    c.drawImage(tram,-355,-178,736,204);
    c.globalAlpha = .24; c.scale(1,-.52); c.drawImage(tram,-355,-178,736,204);
    c.restore();
    const pin = -125*scale;
    tracking(c,s,x,pin,signal);
    c.restore();

    // The foreground parapet tracks faster than the waterfront.
    const base=h*.864;
    rect(c,grad(c,base,h,"#252139","#0b1329"),0,base,w,h-base);
    rect(c,"#ffac7377",0,base,w,2);
    for(let i=0;i<12;i++) {
      const x=(i*317-camera*1.46+2*w)%w;
      rect(c,"#100f24",x,base-15,13,43,3);
      rect(c,"#ea936c",x+1,base-13,12,2);
    }
    glow(c,w*.79-camera*.13,h*.41,w*.29,"#ff773822");
    motes(c,v,t,"#ffd67f",54,13);
  }};
};

function tracking(c:Brush,s:Play,x:number,y:number,signal:string) {
  const a = s.step ? ease(s.age/.7) : (s.time*.72)%1;
  const r = 13+a*27;
  if (!s.reduced) {
    c.globalAlpha = 1-a;
    c.beginPath(); c.arc(x,y,r,0,tau); c.strokeStyle=signal; c.lineWidth=3; c.stroke();
    c.globalAlpha = 1;
    if (s.step) burst(c,x,y,s.age/.82,signal);
  }
  shape(c,"#101c37",[x-8,y+9,x,y+22,x+8,y+9]);
  oval(c,"#101c37",x,y,17);
  oval(c,signal,x,y,11);
  oval(c,"#101c37",x,y,5);
  if (!s.step && !s.value) {
    const dx = Math.sin(s.time*3)*4;
    for (let i=0;i<3;i++) {
      const a=x+32+i*14+dx;
      line(c,"#101c37",8,[a,y-9,a+9,y,a,y+9]);
      line(c,signal,4,[a,y-9,a+9,y,a,y+9]);
    }
  }
}

export default build;
