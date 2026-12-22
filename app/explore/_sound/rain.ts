import {between,bubble,bubbleSize,fade,Filter,Mode,noise,press,scaled,TAU,type Rng} from "./dsp.ts";

export const roofs=["street","leaves","roof","water"] as const;
export type Under=typeof roofs[number];
// Drop sizes in still air follow Marshall and Palmer, and fall speed follows
// Atlas. Together they say how often each size arrives and how hard.
export function dropSize(r:Rng,millimetres=20){
  const slope=4.1*millimetres**-.21;
  for(;;){
    const d=.7-Math.log(1-r())/slope;
    if(d<5.6&&r()<speed(d)/9.4)return d;
  }
}
export const speed=(d:number)=>9.65-10.3*Math.exp(-.6*d);
const panel:[number,number,number][]=[[148,.05,.9],[231,.045,1],[347,.04,.95],[498,.034,.8],[742,.026,.62],[1120,.018,.4],[1730,.011,.22]];

// One drop landing. The hit lasts as long as the drop takes to flatten.
export function drop(under:Under,r:Rng,rate:number,size=dropSize(r)){
  const v=speed(size),hard=size*size*v*v/170,ms=size/v*between(r,.42,.8);
  const long=under==="roof"?.075:under==="street"?.016:.03,n=Math.round(long*rate),out=new Float32Array(n),push=new Float32Array(n);
  if(under==="roof"){
    press(push,4,ms*2.2,hard*.034,rate);
    for(const [f,t,g] of panel){
      const m=new Mode(f*between(r,.9,1.12),t*between(r,.7,1.3),g*between(r,.2,1),rate);
      for(let i=0;i<n;i++)out[i]+=m.run(push[i])*.8;
    }
  }else if(under==="leaves"){
    // A leaf gives way, so the hit is slower, then flutters.
    press(push,4,ms*1.5,hard,rate);
    for(let k=0;k<5;k++){
      const hz=scaled(r,380,5200),m=new Mode(hz,between(r,.0025,.009),between(r,.3,1),rate);
      for(let i=0;i<n;i++)out[i]+=m.run(push[i])*.021*(hz/1500)**.5;
    }
    for(let i=1;i<n;i++)out[i]+=(push[i]-push[i-1])*1.4;
  }else{
    // Radiated pressure follows the change in force, so take its slope.
    press(push,3,ms*(under==="water"?2.4:1.5),hard,rate,1);
    for(let i=1;i<n;i++)out[i]=(push[i]-push[i-1])*(under==="water"?1.6:3.2);
  }
  if(under==="street"){
    // The film of water and the grit below it add a low tick.
    const low=new Mode(scaled(r,210,1100),between(r,.005,.012),.052*between(r,.4,1.4),rate);
    for(let i=0;i<n;i++)out[i]+=low.run(push[i]);
    // The crown breaks up and its beads land around it.
    const band=new Filter("band",scaled(r,2200,5200),.8,rate),air=noise(n,r),reach=between(r,.001,.0034);
    for(let i=4;i<n;i++)out[i]+=band.run(air[i])*hard*.034*Math.exp(-(i-4)/rate/reach);
    if(r()<.34)bubble(out,between(r,.0008,.004)*rate,scaled(r,.0006,.0024),hard*.1*between(r,.3,1),rate,.12);
  }
  if(under==="water"){
    const big=size>2.2;
    bubble(out,between(r,.001,.006)*rate,big?bubbleSize(r,.0007,.0034,.0016):scaled(r,.00028,.0011),hard*.24*between(r,.3,1),rate,.12);
    for(let i=0;i<n;i++)out[i]*=.55;
  }
  return fade(out,rate,.0001,long*.25);
}
// Rain across an open street. Each near drop is placed on its own. Past a few
// metres one grain stands for a cluster. The buffer wraps round without a seam.
export function shower(under:Under,r:Rng,rate:number,seconds:number,density=1){
  const n=Math.round(seconds*rate),sides=[new Float32Array(n),new Float32Array(n)];
  const bank=Array.from({length:150},()=>drop(under,r,rate)),dull=bank.map(d=>new Filter("low",4300,.6,rate).over(Float32Array.from(d)));
  const place=(near:number,far:number,count:number,level:number)=>{
    for(let i=0;i<count;i++){
      const away=Math.sqrt(near*near+r()*(far*far-near*near)),k=Math.floor(r()*bank.length),grain=away>6?dull[k]:bank[k];
      const side=Math.sin(r()*TAU),gain=level/away*(r()<.5?-1:1)*between(r,.55,1.3),lag=Math.round(side*.00032*rate),at=Math.floor(r()*n);
      const left=gain*Math.sqrt(.5+.4*side),right=gain*Math.sqrt(.5-.4*side);
      for(let ch=0;ch<2;ch++){
        const out=sides[ch],g=ch?right:left;
        let p=at+(ch?lag:-lag);
        if(p<0)p+=n;
        for(let j=0;j<grain.length;j++){if(p>=n)p-=n;out[p++]+=grain[j]*g}
      }
    }
  };
  place(2.2,6,Math.round(2600*seconds*density),1);
  place(6,28,Math.round(5200*seconds*density),4.1);
  // Facades and soft ground hold back the lowest and highest parts.
  for(const side of sides)settle(side,[new Filter("peak",2900,.55,rate,under==="street"?-4.5:0),new Filter("shelf",8200,.7,rate,under==="roof"?-9:under==="street"?2:-2)]);
  return sides;
}
// Runs a filter twice round a looping buffer so its start matches its end.
export function settle(data:Float32Array,chain:Filter[]){
  for(const f of chain){
    for(let i=Math.max(0,data.length-9000);i<data.length;i++)f.run(data[i]);
    f.over(data);
  }
  return data;
}
