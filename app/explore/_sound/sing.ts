import {between,fade,Filter,gauss,noise,saw,TAU,type Rng} from "./dsp.ts";
import {parts,type Note} from "./songs.ts";

// Nobody sings words. Each voice is a buzz shaped by a mouth: five resonances in hertz, with their strength in dB and their width.
const vowels:Record<string,[number,number,number][]>={
  "":[[430,0,85],[830,-4,95],[2600,-13,150],[3150,-15,180],[4200,-20,320]],
  a:[[740,0,105],[1190,-3,115],[2720,-9,160],[3400,-13,190],[4500,-18,340]],
  u:[[340,0,75],[680,-10,90],[2450,-20,140],[3150,-24,160],[4000,-30,240]],
};
type Singer={size:number;tune:number;late:number;shift:number;air:number;pan:number;level:number;vowel?:string};
const swift=(t:number)=>t<=0?0:t>=1?1:t*t*(3-2*t);
// One person, one breath. Notes run into each other, long ones begin to shake, and the first of a phrase is reached for from below.
function voice(notes:Note[],n:number,me:Singer,r:Rng,rate:number){
  const out=new Float32Array(n),air=noise(n,r),bank=vowels[""].map(()=>new Filter()),soft=new Filter("low",6200,.6,rate),breath=new Filter("high",5200,.6,rate),floor=new Filter("high",130,.7,rate),shake=between(r,5.1,5.8),deep=between(r,.2,.34),gains=new Float64Array(5);
  let k=0,p=r(),pitch=0,drift=0,gate=0,mouth=0,push=0;
  for(let i=0;i<n;i++){
    const t=i/rate-me.late;
    if(i%32===0){
      while(k<notes.length-1&&t>=notes[k+1].at-.02)k++;
      const o=notes[k],since=t-o.at,first=!k||notes[k-1].at+notes[k-1].long<o.at-.02,again=k>0&&notes[k-1].note===o.note,next=notes[k+1],end=o.at+o.long-(next&&next.at<=o.at+o.long+.02?0:.05);
      drift+=(gauss(r)*.07-drift)*.02;
      const goal=o.note+me.shift+me.tune+drift+(first?-1.2*Math.exp(-Math.max(0,since)/.045):0)+deep*Math.sin(TAU*shake*t)*swift((since-.22)/.4);
      pitch=pitch?pitch+(goal-pitch)*(first&&since<.02?1:1-Math.exp(-32/rate/.02)):goal;
      const on=since>-.015&&t<end,dip=k&&!first?1-(again?.8:.36)*Math.exp(-(((since-.004)/.03)**2)):1,swell=.86+.14*swift(since/.3)-.2*swift((since-.9)/1.6);
      push=on?dip*swell:0;mouth+=((o.vowel==="a"?1:0)-mouth)*(1-Math.exp(-32/rate/.05));
      const hz=440*2**((pitch-69)/12);
      for(let f=0;f<5;f++){
        const from=vowels[me.vowel??""][f],to=vowels.a[f],u=me.vowel?mouth*.35:mouth,c=(from[0]+(to[0]-from[0])*u)*me.size,db=from[1]+(to[1]-from[1])*u;
        // A singer lifts the lowest resonance to meet a high note.
        const at=f?c:Math.max(c,hz*1.03);bank[f].set("band",at,at/(from[2]+(to[2]-from[2])*u)/1.25,rate);gains[f]=10**(db/20);
      }
    }
    gate+=(push-gate)*(1-Math.exp(-1/rate/(push>gate?.018:.045)));
    const hz=440*2**((pitch-69)/12)/rate;p=(p+hz)%1;
    const x=(soft.run(saw(p,hz))*.8+air[i]*me.air*(.35+.65*p))*gate;let y=0;
    for(let f=0;f<5;f++)y+=bank[f].run(x)*gains[f];y+=breath.run(air[i])*me.air*.35*gate;
    out[i]=floor.run(y);
  }
  return out;
}
// Who stands where: the tune in the middle, doubled at both sides, with a harmony under it and the octaves around it.
export function sing(key:string,r:Rng,rate:number,small:boolean){
  const {tune,under,seconds,choir}=parts(key),n=Math.round((seconds+.4)*rate),sides=[new Float32Array(n),new Float32Array(n)],high=Math.max(...tune.map(o=>o.note))<77;
  const one=(notes:Note[],me:Partial<Singer>)=>{
    const own={size:between(r,.96,1.05),tune:between(r,-.07,.07),late:between(r,0,.016),shift:0,air:.05,pan:0,level:1,...me},v=voice(notes,n,own,r,rate),a=(own.pan+1)*Math.PI/4,left=Math.cos(a)*own.level,right=Math.sin(a)*own.level;
    for(let i=0;i<n;i++){sides[0][i]+=v[i]*left;sides[1][i]+=v[i]*right}
  };
  if(choir==="solo"){one(tune,{tune:0,air:.09});if(!small)for(const pan of [-.6,.6])one(tune,{pan,level:.22,air:.12})}
  else if(choir==="hum"){one(tune,{tune:0,air:.1,vowel:"u"});for(const pan of [-.75,.75])one(under,{pan,level:.42,vowel:"u"})}
  else if(choir==="crowd"){for(let i=0,all=small?5:9;i<all;i++)one(i%3===2?under:tune,{pan:(i/(all-1)-.5)*1.7,level:.6,tune:between(r,-.16,.16),late:between(r,0,.03),size:between(r,.9,1.1),shift:i%4===3?-12:0,air:.1})}
  else{
    one(tune,{tune:0,level:.95});for(const pan of [-.62,.62])one(tune,{pan,level:.55});
    for(const pan of [-.9,.9])one(under,{pan,level:.5});
    if(!small){one(tune,{shift:-12,pan:-.3,level:.42,size:.92});if(high)one(tune,{shift:12,pan:.35,level:.13,air:.16,vowel:"u"})}
    // By the last lap the grandstand knows it too.
    if(choir==="all")for(let i=0,all=small?3:6;i<all;i++)one(i%3===2?under:tune,{pan:(i/(all-1)-.5)*1.9,level:.42,tune:between(r,-.18,.18),late:between(r,.005,.04),size:between(r,.9,1.1),shift:i%2?-12:0,air:.12});
  }
  // A phone keeps one channel, and the player doubles it by singing it twice.
  if(small){sides[0].forEach((v,i)=>{sides[0][i]=v+sides[1][i]});sides.pop()}
  // The room takes the last of the breath.
  const top=Math.max(...sides.map(s=>s.reduce((m,v)=>Math.max(m,Math.abs(v)),0)));
  return sides.map(s=>{for(let i=0;i<n;i++)s[i]=Math.tanh(s[i]/top*1.5)/Math.tanh(1.5)*.62;return fade(s,rate,.004,.12)});
}

