import {between,fade,Filter,noise,TAU,type Rng} from "./dsp.ts";

// Birds whose songs are close to pure whistles, and a field cricket. These
// are the animals a simple model can match. Points are [seconds, hertz].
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
// "Fee-bee". The first note starts 1.13 times above the second, and slides
// down about 200 Hz as it goes (Weisman and others, Condor 1990).
export function chickadee(r:Rng,rate:number){
  const bee=between(r,3120,3480),fee=bee*1.134,first=between(r,.36,.42),gap=between(r,.09,.13),last=between(r,.36,.42);
  const a=whistled([[0,fee+between(r,170,230)],[.18,fee+20],[first,fee]],r,rate),b=whistled([[0,bee+12],[last,bee-6]],r,rate);
  // Halfway through, the second note dips and swells again.
  const dip=Math.round(last*.46*rate),wide=rate*.018;
  for(let i=0;i<b.length;i++)b[i]*=1-.72*Math.exp(-(((i-dip)/wide)**2));
  return lay(first+gap+last+.03,rate,[[.01,a,.3],[.01+first+gap,b,.26]]);
}
// The white-throated sparrow: two long whistles, then three quick triplets.
export function sparrow(r:Rng,rate:number){
  const low=between(r,2850,3250),high=low*between(r,1.26,1.34),notes:[number,Float32Array,number][]=[];
  let t=.01;
  const add=(hz:number,seconds:number,level:number,gap:number)=>{notes.push([t,whistled([[0,hz*1.006],[seconds*.3,hz],[seconds,hz*.997]],r,rate,.04,.016,.03,.05),level]);t+=seconds+gap};
  add(low,between(r,.62,.8),.2,between(r,.08,.12));add(high,between(r,.7,.88),.26,between(r,.09,.13));
  for(let k=0;k<3;k++){add(high,between(r,.17,.2),.25,.03);add(high*.998,between(r,.1,.12),.22,.03);add(high,between(r,.1,.12),.22,between(r,.07,.1))}
  return lay(t+.02,rate,notes);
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
