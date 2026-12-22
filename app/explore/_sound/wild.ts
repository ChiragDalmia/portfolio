import {between,fade,Filter,noise,TAU,type Rng} from "./dsp.ts";

// A gull, a sparrow and a field cricket. Points are [seconds, hertz].
type Line=[number,number][];
function whistled(line:Line,r:Rng,rate:number,upper=.035,breath=.02,rise=.018,fall=.04){
  const seconds=line.at(-1)![0],n=Math.round(seconds*rate),out=new Float32Array(n),air=noise(n,r),slim=new Filter("band",line[0][1],9,rate);
  let k=0,phase=0,wobble=0;
  for(let i=0;i<n;i++){
    const t=i/rate;
    while(k<line.length-2&&t>line[k+1][0])k++;
    const [a,b]=[line[k],line[k+1]],u=(t-a[0])/(b[0]-a[0]),hz=a[1]+(b[1]-a[1])*u*u*(3-2*u);
    wobble+=(air[i]-wobble)*.003;
    phase=(phase+hz*(1+wobble*.035)/rate)%1;
    if(i%128===0)slim.set("band",hz,9,rate);
    const p=TAU*phase,open=Math.min(1,t/rise)**1.5*Math.min(1,(seconds-t)/fall)**1.2;
    out[i]=(Math.sin(p)+upper*Math.sin(2*p+.6)+upper*.3*Math.sin(3*p)+slim.run(air[i])*breath*6)*open*(1+wobble*2.4);
  }
  return out;
}
const lay=(seconds:number,rate:number,notes:[number,Float32Array,number][])=>{
  const out=new Float32Array(Math.round(seconds*rate));
  for(const [at,note,level] of notes){const s=Math.round(at*rate);for(let i=0;i<note.length&&s+i<out.length;i++)out[s+i]+=note[i]*level}
  return [fade(out,rate,.001,.02)];
};
// A herring gull: a long mew that cracks upwards, then a run of shorter ones
// falling away. The rasp is the voice box flapping some seventy times a second.
export function gull(r:Rng,rate:number){
  const calls=1+Math.floor(r()*4.2),base=between(r,780,960),notes:[number,Float32Array,number][]=[];
  let t=.01;
  for(let k=0;k<calls;k++){
    const long=(k?between(r,.19,.27):between(r,.36,.56)),n=Math.round(long*rate),out=new Float32Array(n),air=noise(n,r),rasp=between(r,58,82),high=base*between(r,1.5,1.72)*(1-.045*k),mouth=[new Filter("band",1750,2.2,rate),new Filter("band",3100,3,rate)];
    let phase=0,wobble=0;
    for(let i=0;i<n;i++){
      const u=i/n,hz=u<.3?base+(high-base)*Math.sin(Math.PI*.5*u/.3):high-(high-base*.94)*((u-.3)/.7)**1.5;
      wobble+=(air[i]-wobble)*.004;phase=(phase+hz*(1+wobble*.09)/rate)%1;
      const p=TAU*phase,x=Math.sin(p)+.7*Math.sin(2*p+.4)+.5*Math.sin(3*p+1)+.3*Math.sin(4*p)+.18*Math.sin(5*p+2),open=Math.min(1,u*14)*Math.min(1,(1-u)*5)**1.2;
      out[i]=(x*.22+mouth[0].run(x)*.5+mouth[1].run(x)*.34)*open*(.72+.28*Math.sin(TAU*rasp*i/rate))*(1+air[i]*.1);
    }
    notes.push([t,out,.42*.88**k]);t+=long+between(r,.05,.1);
  }
  return lay(t+.05,rate,notes);
}
// A house sparrow's chirp: a fast sweep up and over, with strong overtones.
export function chirp(r:Rng,rate:number){
  const low=between(r,2300,2900),high=low*between(r,1.5,1.9),long=between(r,.075,.115);
  const note=whistled([[0,low],[long*between(r,.3,.45),high],[long,low*between(r,1,1.15)]],r,rate,between(r,.2,.36),.05,.007,.022);
  return lay(long+.03,rate,[[.005,note,.28]]);
}
// A fall field cricket: each chirp is a few strokes of a toothed wing at
// about 4.7 kHz (dominant pitch from the Singing Insects archive).
export function cricket(r:Rng,rate:number){
  const pulses=3+Math.floor(r()*2.4),gap=between(r,.036,.042),long=between(r,.017,.021),hz=between(r,4580,4820),n=Math.round((pulses*gap+.02)*rate),out=new Float32Array(n);
  let phase=0;
  for(let k=0;k<pulses;k++){
    const start=Math.round((.003+k*gap*between(r,.985,1.015))*rate),count=Math.round(long*rate),level=.22*(.62+.38*Math.min(1,k/2))*between(r,.92,1.06);
    for(let i=0;i<count&&start+i<n;i++){
      const u=i/count;
      phase=(phase+hz*(1.018-.034*u)/rate)%1;
      const p=TAU*phase,open=Math.min(1,u/.28)**1.4*Math.min(1,(1-u)/.3)**1.3;
      out[start+i]+=(Math.sin(p)+.05*Math.sin(2*p+1)+.018*Math.sin(3*p))*open*level;
    }
  }
  return [fade(out,rate,.001,.008)];
}
