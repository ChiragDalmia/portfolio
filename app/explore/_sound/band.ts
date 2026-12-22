import {between,fade,Filter,gauss,level,Mode,noise,press,TAU,type Rng} from "./dsp.ts";
import {strike,thump} from "./hits.ts";

export const pitch=(midi:number)=>440*2**((midi-69)/12);
// A plucked string: a kink runs both ways and loses a little top each time it
// passes the bridge. The string moves in two directions that never quite
// agree, which is what makes the note breathe. The wooden body adds its own.
type Wood={dull:number;long:number;at:number;soft:number;body:[number,number,number][];level:number};
const strings:Record<string,Wood>={
  steel:{dull:.16,long:2.7,at:.09,soft:6400,body:[[210,1.6,3],[1250,.9,3],[2900,.8,5]],level:.5},
  nylon:{dull:.42,long:1.9,at:.24,soft:2300,body:[[96,2.4,5],[190,2.4,6],[390,2,3]],level:.62},
};
export function pluck(kind:string,midi:number,r:Rng,rate:number,seconds:number){
  const w=strings[kind],hz=pitch(midi)*(1+.0006*gauss(r)),n=Math.round(seconds*rate),out=new Float32Array(n);
  for(const [split,share,life] of [[1,.62,1],[1+between(r,.0006,.0013),.38,.6]]){
    const period=rate/(hz*split),damp=w.dull*between(r,.85,1.15),size=Math.floor(period-damp-.35),line=new Float32Array(size),rest=period-damp-size,all=(1-rest)/(1+rest);
    const keep=10**(-3/(hz*w.long*life*(110/hz)**.28)),at=w.at*between(r,.8,1.2),round=new Filter("low",w.soft*between(r,.8,1.25)*(hz/220)**.35,.6,rate);
    // The finger pulls the string into a corner and lets go.
    for(let i=0;i<size;i++){const u=i/size;line[i]=(u<at?u/at:(1-u)/(1-at))-.5}
    let last=0;
    for(let i=0;i<size;i++){const v=line[i];line[i]=round.run((v-last)*size*.11+(r()*2-1)*.1);last=v}
    let k=0,old=0,x1=0,y1=0;
    for(let i=0;i<n;i++){
      const v=line[k],soft=(v*(1-damp)+old*damp)*keep;
      old=v;
      const y=all*soft+x1-all*y1;
      x1=soft;y1=y;line[k]=y;k=k+1===size?0:k+1;out[i]+=v*share;
    }
  }
  const body=w.body.map(([f,q,g])=>new Filter("peak",f*between(r,.98,1.02),q,rate,g)),floor=new Filter("high",pitch(midi)*.6,.6,rate);
  for(let i=0;i<n;i++){let y=floor.run(out[i]);for(const b of body)y=b.run(y);out[i]=y*w.level*.3}
  // Skin and nail leave the string a moment before it speaks.
  strike(out,1,[[180,.02,.5],[420,.015,.4],[1300,.006,.3]],2.4,.05*w.level,r,rate);
  return [fade(level(out,.5),rate,.0015,Math.min(.4,seconds*.3))];
}
// Two saws and a sine through a filter that snaps shut. The bend at the end
// adds the overtones a phone can still play when the bottom is missing.
export function bass(midi:number,r:Rng,rate:number,seconds:number){
  const hz=pitch(midi),n=Math.round(seconds*rate),out=new Float32Array(n),low=new Filter(),two=new Filter();
  let a=r(),b=r(),c=0;
  const saw=(p:number,step:number)=>{let y=2*p-1;if(p<step){const t=p/step;y-=t+t-t*t-1}else if(p>1-step){const t=(p-1)/step;y-=t*t+t+t+1}return y};
  for(let i=0;i<n;i++){
    const t=i/rate,s1=hz*1.0018/rate,s2=hz*.9982/rate;
    if(i%32===0){const f=hz*(1.7+6.2*Math.exp(-t/.055)+2*Math.exp(-t/.3));low.set("low",f,1.15,rate);two.set("low",f*1.7,.6,rate)}
    a=(a+s1)%1;b=(b+s2)%1;c=(c+hz/rate)%1;
    const x=two.run(low.run((saw(a,s1)+saw(b,s2))*.42))+Math.sin(TAU*c)*.62;
    out[i]=Math.tanh(x*1.7)*Math.min(1,t/.0035)*Math.exp(-t/.62);
  }
  return [fade(level(out,.72),rate,.001,.08)];
}
// A tenor pan: hammered from an oil drum, each note a dent whose octave wakes
// a moment after the strike and beats against its neighbours.
export function pan(midi:number,r:Rng,rate:number,seconds:number){
  const hz=pitch(midi)*(1+.0006*gauss(r)),n=Math.round(seconds*rate),out=new Float32Array(n),long=.5*(523/hz)**.3;
  const parts:[number,number,number,number][]=[[1,1,1,.002],[1.0035,.35,.8,.004],[2.003,.62,.72,.016],[2.996,.2,.42,.012],[4.02,.13,.3,.008],[5.1,.05,.16,.003],[.5,.07,.5,.01]];
  for(const [ratio,level,life,wake] of parts){
    if(hz*ratio>rate*.44)continue;
    const w=TAU*hz*ratio*(1+.0008*gauss(r))/rate,k=Math.exp(-1/(long*life*rate)),up=Math.exp(-1/(wake*rate)),lv=level*between(r,.82,1.15);
    let g=1,q=1,p=0;
    // The metal is stiffer while it moves far, so the note settles from above.
    for(let i=0;i<n;i++){out[i]+=Math.sin(p)*g*(1-q)*lv;p+=w*(1+.006*g*g);g*=k;q*=up}
  }
  strike(out,2,[[410,.02,.6],[930,.012,.5],[2350,.007,.35]],.9,.16,r,rate);
  return [fade(level(out,.6),rate,.0012,Math.min(.3,seconds*.35))];
}
// A small horn section: three players who never quite start together.
export function brass(midi:number,r:Rng,rate:number,seconds:number){
  const hz=pitch(midi),n=Math.round(seconds*rate),out=new Float32Array(n),bell=new Filter("peak",1250,.9,rate,5),floor=new Filter("high",hz*.7,.6,rate);
  for(let v=0;v<3;v++){
    const own=hz*(1+(v-1)*.0032+.0006*gauss(r)),late=v*between(r,.003,.009),low=new Filter(),bite=between(r,.85,1.15);
    let p=r();
    for(let i=0;i<n;i++){
      const t=i/rate-late;if(t<0)continue;
      const lip=Math.min(1,t/.028),step=own*(.978+.022*lip+.0035*Math.sin(TAU*5.3*t)*Math.min(1,t/.3))/rate;
      if(i%32===0)low.set("low",hz*(1.3+5.4*bite*lip*Math.exp(-t/.34)+1.4*lip),.8,rate);
      p=(p+step)%1;let y=2*p-1;
      if(p<step){const u=p/step;y-=u+u-u*u-1}else if(p>1-step){const u=(p-1)/step;y-=u*u+u+u+1}
      out[i]+=low.run(y)*lip*Math.exp(-t/.85);
    }
  }
  for(let i=0;i<n;i++)out[i]=floor.run(bell.run(out[i]));
  return [fade(level(out,.6),rate,.002,.09)];
}
// An electric piano: a hammer, a stiff steel tine and a pickup that bends the
// wave more the harder it swings.
export function tine(midi:number,r:Rng,rate:number,seconds:number){
  const hz=pitch(midi)*(1+.0005*gauss(r)),n=Math.round(seconds*rate),out=new Float32Array(n),push=new Float32Array(n),hard=between(r,.72,1.05);
  press(push,2,between(r,1.4,2.2),hard,rate);
  const low=new Mode(hz,2.6*(220/hz)**.35,1,rate),bell=new Mode(hz*between(r,6.2,6.5),.34,.17*hard,rate),bar=new Mode(hz*between(r,1.997,2.003),1.1,.06,rate),knock=[new Mode(190,.03,.12,rate),new Mode(870,.012,.06,rate)];
  for(let i=0;i<n;i++){
    const x=low.run(push[i])+bell.run(push[i])+bar.run(push[i]),near=x*.95+.42;
    let y=near/Math.sqrt(1+near*near*1.7)-.42/Math.sqrt(1+.42*.42*1.7);
    for(const k of knock)y+=k.run(push[i]);
    out[i]=y*.42;
  }
  const lift=new Filter("high",hz*.5,.6,rate);lift.over(out);
  return [fade(out,rate,.0012,Math.min(.45,seconds*.3))];
}
// Tuned metal bars. A plain bar rings at 1, 2.76 and 5.4 times its note, and
// one cut thin in the middle at 1, 4 and 10.
export function bar(midi:number,r:Rng,rate:number,seconds:number,cut:boolean){
  const hz=pitch(midi)*(1+.0004*gauss(r)),n=Math.round(seconds*rate),out=new Float32Array(n),long=Math.min(seconds*.9,(cut?2.3:1.7)*(440/hz)**.35);
  const parts:[number,number,number][]=cut?[[1,1,1],[3.98,.3,.22],[9.9,.09,.09]]:[[1,1,1],[2.756,.42,.32],[5.404,.17,.16],[8.93,.07,.06]];
  // No bar is even all round, so every note is a close pair.
  for(const split of [1-between(r,.0003,.0009),1+between(r,.0003,.0009)])for(const [ratio,life,level] of parts){
    const push=new Float32Array(Math.ceil(rate*.004)),m=new Mode(hz*ratio*split,long*life*between(r,.9,1.1),level*between(r,.8,1.15)*.21,rate);
    if(hz*ratio>rate*.44)continue;
    press(push,1,between(r,cut?1.3:.5,cut?2:.8),1,rate);
    for(let i=0;i<n-2;i++)out[i+2]+=m.run(i<push.length?push[i]:0);
  }
  strike(out,2,[[310,.02,.5],[1250,.008,.5],[3100,.004,.3]],cut?1.8:.7,.05,r,rate);
  if(cut){const turn=between(r,4.6,5.4),from=r();for(let i=0;i<n;i++)out[i]*=.88+.12*Math.sin(TAU*(from+turn*i/rate))}
  return [fade(out,rate,.0012,Math.min(.5,seconds*.35))];
}
const skin=(hz:number,long:number,slap:number)=>(r:Rng,rate:number)=>{
  const n=Math.round((long*4+.05)*rate),out=new Float32Array(n),f=hz*between(r,.985,1.015);
  thump(out,1,f*1.16,f,long,.6,()=>.5,rate,.9);strike(out,2,[[f*1.59,long*.8,.6],[f*2.3,long*.45,.35],[f*3.6,.02,.3]],1.6,.3,r,rate);
  strike(out,1,[[1250,.012,.8],[2500,.008,.7],[4300,.005,.5]],.5,slap,r,rate);
  return [fade(level(out,.7),rate,.0008,.05)];
};
const dust=(seconds:number,hz:number,fall:number,top:number,soft=.002)=>(r:Rng,rate:number)=>{
  const n=Math.round(seconds*rate),out=noise(n,r),band=new Filter("band",hz*between(r,.94,1.06),.6,rate),high=new Filter("high",hz*.55,.7,rate);
  for(let i=0;i<n;i++){const t=i/rate;out[i]=high.run(band.run(out[i]))*Math.min(1,t/soft)*Math.exp(-t/fall)}
  return [fade(level(out,top),rate,.0008,.02)];
};
// Skins, wires and cymbals. The skin starts tight and slackens as it rings.
export const kit:Record<string,(r:Rng,rate:number)=>Float32Array[]>={
  kick(r,rate){
    const n=Math.round(.42*rate),out=new Float32Array(n),low=between(r,49,53);
    let p=0,q=0;
    for(let i=0;i<n;i++){const t=i/rate,f=low*(1+.75*Math.exp(-t/.021));p+=f/rate;q+=f*1.59/rate;out[i]=(Math.sin(TAU*p)*Math.exp(-t/.095)+Math.sin(TAU*q)*.3*Math.exp(-t/.04))*Math.min(1,t/.0018)*.62}
    strike(out,2,[[310,.014,.6],[1450,.006,.5],[3100,.004,.3]],1.2,.26,r,rate);
    return [fade(out,rate,.0008,.08)];
  },
  snare(r,rate){
    const n=Math.round(.3*rate),out=new Float32Array(n),air=noise(n,r),wires=new Filter("band",between(r,2900,3500),.42,rate),soft=new Filter("low",8200,.6,rate);
    strike(out,2,[[186,.1,1],[331,.07,.7],[498,.045,.4],[720,.03,.3]],2.2,.36,r,rate);
    let buzz=.5;
    for(let i=2;i<n;i++){const t=(i-2)/rate;if(i%48===0)buzz+=(r()-buzz)*.5;out[i]+=soft.run(wires.run(air[i]))*Math.min(1,t/.004)*Math.exp(-t/.062)*(.6+.6*buzz)*.34}
    return [fade(out,rate,.0008,.08)];
  },
  brush(r,rate){
    const seconds=between(r,.2,.27),n=Math.round(seconds*rate),out=new Float32Array(n),air=noise(n,r),sweep=new Filter("band",between(r,3400,4300),.45,rate),soft=new Filter("low",7600,.6,rate);
    let grain=.5;
    for(let i=0;i<n;i++){const u=i/n;if(i%40===0)grain+=(r()-grain)*.55;out[i]=soft.run(sweep.run(air[i]))*Math.sin(Math.PI*u**.7)**1.5*(.4+grain)*.2}
    return [fade(out,rate,.002,.05)];
  },
  hat(r,rate){
    const n=Math.round(.16*rate),out=new Float32Array(n);
    // Two thin plates have too many resonances to count.
    for(let k=0;k<34;k++)strike(out,2+r()*rate*.0015,[[4200*(2.9**r()),.018+.05*r(),1]],.12,.045*between(r,.4,1),r,rate);
    return [fade(new Filter("high",5200,.7,rate).over(out),rate,.0006,.05)];
  },
  shaker:dust(.13,6400,.026,.4,.016),conga:skin(196,.13,.16),tumba:skin(147,.17,.1),slap:skin(300,.045,.7),tom:skin(98,.22,.24),
  clap(r,rate){
    const n=Math.round(.32*rate),out=new Float32Array(n),air=noise(n,r),band=new Filter("band",1350,.75,rate),high=new Filter("high",620,.6,rate),hands=[0,between(r,.009,.012),between(r,.02,.025),between(r,.031,.036)];
    for(let i=0;i<n;i++){const t=i/rate;let g=0;for(const [k,h] of hands.entries())if(t>=h)g=Math.max(g,Math.exp(-(t-h)/(k===3?.062:.0055)));out[i]=high.run(band.run(air[i]))*g}
    return [fade(level(out,.6),rate,.0006,.05)];
  },
  open(r,rate){
    const n=Math.round(.5*rate),out=noise(n,r),band=new Filter("band",8200,.8,rate),high=new Filter("high",5600,.7,rate);
    for(let i=0;i<n;i++){const t=i/rate;out[i]=high.run(band.run(out[i]))*Math.min(1,t/.0015)*(.55*Math.exp(-t/.05)+.45*Math.exp(-t/.17))}
    for(let k=0;k<16;k++)strike(out,2,[[4600*(2.2**r()),.12+.1*r(),1]],.15,.02,r,rate);
    return [fade(level(out,.42),rate,.0008,.08)];
  },
  block(r,rate){const n=Math.round(.13*rate),out=new Float32Array(n);strike(out,2,[[1080,.034,1],[1690,.02,.6],[2850,.01,.3]],.6,1,r,rate);return [fade(level(out,.5),rate,.0006,.03)]},
  cymbal(r,rate){
    const n=Math.round(2.1*rate),out=noise(n,r),band=new Filter("band",6800,.45,rate),high=new Filter("high",2600,.6,rate);
    for(let i=0;i<n;i++){const t=i/rate;out[i]=high.run(band.run(out[i]))*Math.min(1,t/.003)*(.5*Math.exp(-t/.09)+.5*Math.exp(-t/.62))*.5}
    for(let k=0;k<26;k++)strike(out,2+r()*rate*.002,[[2700*(3.6**r()),.4+.9*r(),1]],.2,.022,r,rate);
    return [fade(level(out,.5),rate,.0008,.5)];
  },
};
