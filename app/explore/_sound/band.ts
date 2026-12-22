import {between,fade,Filter,gauss,Mode,noise,press,TAU,type Rng} from "./dsp.ts";
import {strike} from "./hits.ts";

export const pitch=(midi:number)=>440*2**((midi-69)/12);
// A plucked string: a kink runs both ways and loses a little top each time it
// passes the bridge. The string moves in two directions that never quite
// agree, which is what makes the note breathe. The wooden body adds its own.
type Wood={dull:number;long:number;at:number;soft:number;body:[number,number,number][];level:number};
const strings:Record<string,Wood>={
  steel:{dull:.2,long:2.7,at:.16,soft:5200,body:[[102,2.4,4],[204,2.6,5],[430,2,2],[2600,.7,3]],level:.5},
  nylon:{dull:.42,long:1.9,at:.24,soft:2300,body:[[96,2.4,5],[190,2.4,6],[390,2,3]],level:.62},
  bass:{dull:.55,long:1.5,at:.3,soft:900,body:[[62,2,5],[108,2.2,5],[190,2,3],[700,.8,2]],level:.8},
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
  return [fade(out,rate,.0015,Math.min(.4,seconds*.3))];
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
};
