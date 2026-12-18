import { burst, glow, grad, layer, motes, oval, path, rect, seed, shape, tau, type Brush, type Build } from "./paint";
import { clamp, ease, gates, mix } from "./play";

function pine(c:Brush,x:number,y:number,h:number,tint:string,snow:string) {
  const w=h*.23;
  rect(c,tint,x-w*.08,y-h*.56,w*.16,h*.56);
  for(let i=0;i<3;i++) {
    const b=y-h*(.47-i*.205), top=b-h*.53, r=w*(.51+i*.23);
    shape(c,tint,[x,top,x+r,b,x,b-r*.23,x-r,b]);
    shape(c,snow,[x,top,x+r*.84,b-h*.096,x+r*.33,b-h*.167,x,b-h*.129,x-r*.24,b-h*.16,x-r*.82,b-h*.096]);
  }
}

function ridge(c:Brush,w:number,h:number,near:boolean,u:number) {
  const random=seed(near ? 32 : 79);
  const base=h*(near?.722:.647);
  const ice=near?"#78b5dd":"#8a9fdd";
  const dark=near?"#203c74":"#4e538d";
  let x=-126*u;
  while (x<w+100) {
    const height = (73+random()*149)*u, top = base-height;
    const width = (123+random()*211)*u;
    const off = random()*width*.4;
    shape(c,dark,[x-width,base,x-width*.4,top+height*.31,x-off*.2,top+height*.086,x,top,x+width*.32,top+height*.45,x+width,base]);
    shape(c,ice,[x-width,base,x-width*.4,top+height*.31,x-off*.2,top+height*.086,x,top,x-width*.12,top+height*.41,x-width*.27,top+height*.36,x-width*.34,top+height*.62]);
    shape(c,"#c3f2ff",[x-width*.4,top+height*.31,x-off*.2,top+height*.086,x,top,x+width*.14,top+height*.2,x+width*.045,top+height*.156,x-width*.09,top+height*.262,x-width*.06,top+height*.17]);
    shape(c,"#aecef433",[x,top,x+width*.32,top+height*.45,x+width,base,x+off,base,x+width*.18,top+height*.44]);
    for(let i=0;i<8;i++) {
      const dx = random()*width*.73;
      shape(c,"#12285733",[x-dx,top+height*(.24+dx/width*.8),x-dx*.8,base,x-dx*1.5,base]);
    }
    x+=width*(.51+random()*.45);
  }
  rect(c,grad(c,base-h*.15,base,"#668aff00",near?"#23356d":"#bf8bc4"),0,base-h*.15,w,h*.16);
  rect(c,near?"#243669":"#bc8cc2",0,base,w,h*.16);
}

// Sample a pair of tiny light ramps. Each ribbon still folds independently
// without asking the renderer to shade hundreds of gradients per frame.
function ramp(violet:boolean) {
  return layer(8,256,1,c=>{
    const g=c.createLinearGradient(0,0,0,256);
    g.addColorStop(0,"#04084100");
    g.addColorStop(.48,violet?"#643ac920":"#1cb8e827");
    g.addColorStop(.81,violet?"#9336d454":"#16df8f77");
    g.addColorStop(.93,violet?"#dd72eb7a":"#48ffb3ab");
    g.addColorStop(1,violet?"#e4659600":"#148e5d00");
    rect(c,g,0,0,8,256);
  });
}

function curtain(c:Brush,w:number,h:number,t:number,band:number,small:boolean,light:HTMLCanvasElement) {
  const bottom = h*(band?.388:.337);
  const breadth = h*(band?.29:.334);
  c.save(); c.globalCompositeOperation="lighter";
  const step = Math.max(small?5:2,w/(small?240:720));
  for(let x=-84;x<w+84;x+=step) {
    const n=x/w, angle=t*.225+n*6.5+band*1.73;
    const y=bottom + h*(.102*Math.sin(angle)+.036*Math.sin(angle*2.2-.8)+.015*Math.sin(angle*4.7));
    const amp=.5+.24*Math.cos(angle*2)+.16*Math.sin(n*213+Math.cos(n*89)*3+t*.64);
    c.globalAlpha=clamp(amp*(band?.8:1.1));
    c.save(); c.transform(1,0,-.12+(n-.5)*.38,.72+amp*.63,x,y);
    c.drawImage(light,0,-breadth,step+.5,breadth);
    c.restore();
  }
  c.restore();
}

function rider(c:Brush,t:number,tilt:number) {
  c.save();
  c.rotate(tilt);
  // The scarf streams behind the rider, loose end lagging the shoulders.
  const flick=Math.sin(t*6)*6;
  path(c,"#ff503c",`M-19 -46 C-36 -54 -52 ${-30+flick} -69 -43 Q-90 ${-51-flick} -116 ${-40+flick} L-107 ${-34+flick} L-117 ${-31+flick} Q-88 ${-42-flick} -70 -34 C-46 -20 -27 -46 -17 -34Z`);
  path(c,"#ffab61",`M-19 -46 C-36 -54 -52 ${-30+flick} -69 -43 Q-90 ${-51-flick} -116 ${-40+flick}`,2);
  c.lineJoin="round"; c.lineCap="round";
  path(c,"#142345","M-60 8 H49 Q78 8 71 -8 Q67 -14 61 -10 M-35 6 V-7 M40 6 V-7",7);
  path(c,"#ffbc57","M-64 6 H49 Q78 6 71 -8 Q67 -14 61 -10 M-35 6 V-7 M40 6 V-7",4);
  rect(c,"#cf3a42",-58,-9,118,8,3);
  rect(c,"#ffb858",-57,-10,118,3);
  path(c,"#151f43","M-17 -19 Q6 -40 19 -29 L37 -12 H23 L10 -17 L-9 -9Z");
  path(c,"#0b1836","M22 -14 L37 -20 Q47 -17 47 -10 H27Z");
  path(c,"#ff7539","M-29 -14 Q-26 -50 -9 -49 Q13 -52 14 -25 L2 -20 L-2 -10 H-28Z");
  path(c,"#c72a42","M-28 -13 L-22 -36 Q-13 -19 3 -17 L-3 -10Z");
  path(c,"#23193d","M15 -28 L44 -30 L57 -9",2.5);
  path(c,"#ffbd5f","M0 -40 L12 -27 L26 -29",10);
  oval(c,"#24304f",29,-29,6);
  oval(c,"#dc3342",-12,-47,17,10);
  oval(c,"#ffc28c",-5,-60,13,15);
  oval(c,"#331e3b",-16,-59,10,12);
  path(c,"#e73747","M-27 -63 Q-19 -88 -5 -78 Q6 -74 9 -61Z");
  oval(c,"#fffbe0",-13,-80,6);
  rect(c,"#fff9c8",-27,-65,38,7,3);
  rect(c,"#10244b",-8,-59,19,7,3);
  rect(c,"#65dcff",-2,-58,10,3,1);
  rect(c,"#f4383f",-21,-48,31,8,4);
  glow(c,55,-15,36,"#ffae36ab");
  oval(c,"#fff4b8",55,-15,5);
  c.restore();
}

function light(c:Brush,x:number,y:number,r:number,t:number,active:boolean) {
  c.save(); c.translate(x,y);
  const tint=active?"#ffde73":"#a3fdeb";
  glow(c,0,0,r*1.86,active?"#ffc45164":"#6aefef4d");
  c.lineWidth=3.5; c.strokeStyle=tint;
  c.beginPath(); c.arc(0,0,r,0,tau); c.stroke();
  c.rotate(t*.52);
  c.setLineDash([r*.24,r*.16]);
  c.beginPath(); c.arc(0,0,r*1.16,0,tau); c.strokeStyle=tint+"aa"; c.lineWidth=2; c.stroke();
  c.rotate(-t*.52);
  c.scale(r/45,r/45);
  path(c,active?"#fff7b5":"#defaff","M0 -27 Q3 -4 20 0 Q3 3 0 27 Q-3 3 -20 0 Q-3 -4 0 -27");
  c.restore();
}

const build:Build = (v) => {
  const {w,h,pixel,reduced,small}=v, u=Math.min(h/760,w/995);
  const violet=ramp(true), green=ramp(false);
  const sky=layer(w,h,pixel,c=>{
    rect(c,grad(c,0,h*.74,"#050a25","#111e4b","#294a7f","#ab86bb"),0,0,w,h);
    const random=seed(338);
    for(let i=0;i<560;i++) {
      const x=random()*w,y=random()*h*.58;
      oval(c,"#dbfbffd9",x,y,random()**4*1.9+.37);
      if (i%33===0) glow(c,x,y,11,"#c6fffbc4");
    }
    const x=w*.812,y=h*.24,r=Math.min(52*u,w*.052);
    glow(c,x,y,r*4,"#b8deff61"); oval(c,"#f6fff7",x,y,r);
    for(let i=0;i<9;i++) oval(c,"#c3c3df59",x+(random()-.5)*r*1.46,y+(random()-.5)*r*1.36,r*(.03+random()*.16));
    glow(c,w*.53,h*.34,w*.47,"#118eff45",.38);
  });
  const peaks=layer(w*1.42,h*.8,pixel,c=>{ridge(c,w*1.42,h,false,u);ridge(c,w*1.42,h,true,u);});
  const drift = (x:number)=> h*(.728+.032*Math.sin(x/w*5)-.042*Math.cos(x/w*8));
  const trees=layer(w*1.66,h*.5,pixel,c=>{
    const random=seed(67);
    for(let i=0;i<255;i++) {
      const x=random()*w*1.66;
      pine(c,x,drift(x)-h*.35,(26+random()*91)*u,"#111e4b","#5493bc");
    }
    c.beginPath(); c.moveTo(0,h*.5);
    for(let x=0;x<w*1.66+10;x+=8) c.lineTo(x,drift(x)-h*.35);
    c.lineTo(w*1.66,h*.5); c.fillStyle=grad(c,h*.28,h*.5,"#cdf5ff","#628bdb"); c.fill();
  });
  const riderX=w*(w<h?.285:.338);
  const gap = w*.43;
  const altitude = (n:number)=>h*(.713-n*.31);

  return { draw(c,s) {
    const { travel,time:t,step }=s;
    const scroll=reduced?0:travel*w;
    c.drawImage(sky,0,0,w,h);
    const layers=v.layers??7;
    if(layers&1){
    curtain(c,w,h,t+travel,1,small,violet);
    curtain(c,w,h,t+travel,0,small,green);
    }
    c.drawImage(peaks,-scroll*.116,0,w*1.42,h*.8);
    c.drawImage(trees,-scroll*.21,h*.35,w*1.66,h*.5);
    const snow = h*.802;
    rect(c,grad(c,snow,h,"#84bae8","#233173"),0,snow,w,h-snow);
    for(let i=0;i<42;i++) {
      const x=(i*74.1-scroll*.39+3*w)%w;
      rect(c,i%2?"#e7edff69":"#465fb432",x,h*(.776+(i*.0147)%.072),8+i%25,2);
    }
    const low=drift(riderX+scroll*.21);
    const scale=Math.min(w*.00148,h*.00164);
    const fly=ease(s.value*3.2);
    const slope=Math.atan2(drift(riderX+scroll*.21+20)-drift(riderX+scroll*.21-20),40);
    const ground=low-7*scale;
    const y=mix(ground,Math.min(ground,altitude(s.value)+scale*26),fly);
    const lift = (low-y)/h;
    oval(c,"#283f833e",riderX,low,84*scale*(1-lift),8*scale);
    if ((layers&4)&&!reduced && s.auto) {
      for(let i=0;i<76;i++) {
        const p=(i*.293+t*(i%2?.88:.69))%1;
        const x=riderX-35*scale-p*w*.29;
        const py=y+scale*(2+Math.sin(i*23)*p*34+p*p*38)+s.speed*p*54;
        oval(c,i%3?"#bdffffab":"#fee187e6",x,py,(1-p)*3.4*scale);
      }
    }
    if (step<gates.length) {
      const nextY=altitude(gates[step]);
      const dx = reduced?gap:gap*(step+1-travel);
      const nextX=riderX+dx;
      if((layers&4)&&dx>w*.13) {
        for(let i=1;i<14;i++) {
          const a=i/14;
          const py=mix(y-25*scale,nextY,ease(a));
          oval(c,"#fff5bcaf",riderX+dx*a,py,1.5+Math.sin(i-t*4)*.8);
        }
      }
      light(c,nextX,nextY,Math.min(49*scale+8,w*.081),layers&4?t:0,true);
    }
    if ((layers&4)&&step && !reduced) burst(c,riderX-gap*(travel-step),altitude(gates[step-1]),s.age/.79,"#a0ffed");
    c.save(); c.translate(riderX,y); c.scale(scale,scale);
    rider(c,t,mix(slope,clamp(-s.speed*.18,-.25,.23),fly)); c.restore();

    for(let i=0;i<16;i++) {
      const x=(i*w*.196-scroll*.72+w*4)%(w*1.5)-w*.24;
      pine(c,x,h*1.08,(.151+.16*((i*17%12)/12))*h,"#0b183c","#31528c");
    }
    if(layers&2)motes(c,v,t,"#d9f9ff",198,86);
  }};
};
export default build;
