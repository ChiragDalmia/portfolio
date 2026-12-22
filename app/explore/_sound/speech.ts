import {between,fade,Filter,level,noise,scaled,settle,TAU,type Rng} from "./dsp.ts";

// Nobody here speaks a language. They hum the shape of one: a buzz through
// three resonances that slide from vowel to vowel, opened by a consonant.
const vowels=[[730,1090,2440],[530,1840,2480],[340,2190,2900],[570,840,2410],[360,900,2240],[500,1420,1960],[640,1250,2300]];
// Pitch of the folds and size of the head, against an ordinary one.
export const throats:Record<string,[number,number]>={deep:[96,.84],mid:[138,.97],high:[205,1.14],thin:[258,1.3]};
export function syllable(kind:string,r:Rng,rate:number){
  const [low,size]=throats[kind],long=between(r,.095,.165),n=Math.round((long+.05)*rate),out=new Float32Array(n),air=noise(n,r);
  const from=vowels[Math.floor(r()*vowels.length)],to=r()<.45?vowels[Math.floor(r()*vowels.length)]:from,start=r(),nasal=start<.3,plosive=start>.62;
  const bank=[new Filter(),new Filter(),new Filter()],soft=new Filter("low",3600,.6,rate),hz=low*between(r,.95,1.06),lift=between(r,-.06,.08),q=[5,8,10],gain=[1,.62,.3];
  let phase=0,last=0;
  for(let i=0;i<n;i++){
    const t=i/rate,u=Math.min(1,t/long);
    if(i%64===0){
      // The mouth starts nearly shut and slides open.
      const open=Math.min(1,t/(nasal?.05:.024)),slide=u*u*(3-2*u);
      bank.forEach((f,k)=>f.set("band",size*((from[k]+(to[k]-from[k])*slide)*(k?1:.45+.55*open)),q[k],rate));
    }
    phase=(phase+hz*(1+lift*Math.sin(Math.PI*u)+.012*Math.sin(TAU*5.6*t))/rate)%1;
    const push=phase<.6?Math.sin(Math.PI*phase/.6)**2:0,buzz=(push-last)*rate/hz*.085+air[i]*.035*push;last=push;
    const gate=Math.min(1,t/(nasal?.03:.012))*(t>long-.03?Math.exp(-(t-long+.03)/.016):1);
    let y=0;for(let k=0;k<3;k++)y+=bank[k].run(buzz)*gain[k];
    out[i]=soft.run(y*gate+(plosive?air[i]*.16*Math.exp(-t/.0045):0));
  }
  return [fade(level(out,.6),rate,.002,.02)];
}
// A boardwalk full of people, none close enough to follow. Now and then somebody laughs.
export function murmur(r:Rng,rate:number,seconds:number){
  const n=Math.round(seconds*rate),sides=[new Float32Array(n),new Float32Array(n)],pool=Object.keys(throats).map(k=>Array.from({length:7},()=>syllable(k,r,rate)[0]));
  const say=(word:Float32Array,at:number,rate:number,level:number,side:number,dull:number)=>{
    let y=0;const start=Math.round(at),long=Math.floor(word.length/rate)-1;
    for(let i=0;i<long;i++){const p=i*rate,k=Math.floor(p),x=word[k]+(word[k+1]-word[k])*(p-k);y+=(x-y)*dull;const j=((start+i)%n+n)%n;sides[0][j]+=y*level*(1-side);sides[1][j]+=y*level*(1+side)}
  };
  for(let k=0;k<seconds*4.6;k++){
    const who=pool[Math.floor(r()*pool.length)],side=between(r,-.75,.75),far=scaled(r,1,6),pitch=between(r,.88,1.14),dull=.5/far**.5+.06,laugh=r()<.13;
    let at=r()*n,left=laugh?4+Math.floor(r()*4):3+Math.floor(r()*9);const one=who[Math.floor(r()*who.length)],all=left;
    while(left--){const u=left/all;say(laugh?one:who[Math.floor(r()*who.length)],at,pitch*(laugh?1.12+.16*u:1+.1*Math.sin(u*5)),(laugh?.13*(.45+u):.1)/far*between(r,.6,1),side,dull);at+=rate*(laugh?.135:between(r,.12,.2))}
  }
  const hush=[0,1].map(()=>settle(noise(n,r),[new Filter("band",520,.5,rate)]));
  sides.forEach((s,ch)=>{for(let i=0;i<n;i++)s[i]+=hush[ch][i]*.014});
  return sides;
}
