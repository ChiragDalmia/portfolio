import {Filter} from "../../app/explore/_sound/dsp.ts";
import {render} from "../../app/explore/_sound/recipes.ts";
import {play,sheet,songs,type Part} from "../../app/explore/_sound/songs.ts";
import type {Hit} from "../../app/explore/_sound/tuning.ts";
import {pump} from "../../app/explore/_sound/groove.ts";
import {fft} from "./analyse.ts";

// Mixes music without a sound card, the way the stage does it before the limiter, so it can be measured and drawn.
export const rate=32000;
const shelf=new Map<string,Float32Array[]>();
export const take=(key:string,small=false)=>{const id=key+small;let s=shelf.get(id);if(!s)shelf.set(id,s=render(key,0,rate,small));return s};
export type Timed=Hit&{at:number};
export function mix(hits:Timed[],seconds:number,{beat=.12,room=true,small=false}={}){
  const n=Math.round(seconds*rate),dry=[new Float32Array(n),new Float32Array(n)],soft=[new Float32Array(n),new Float32Array(n)],tape=[new Float32Array(n),new Float32Array(n)],wet=[new Float32Array(n),new Float32Array(n)];
  for(const h of hits){
    const src=take(h.key,small),two=src.length>1,low=src.map(()=>new Filter("low",Math.min(h.cut,15000),.4,rate)),from=Math.round((h.at+h.late)*rate),to=h.soft?soft:dry,len=src[0].length,fall=h.fade??Math.min(.07,.02+(h.hold??0)*.25),hold=h.hold??99,a=(two?h.pan<=0?h.pan+1:h.pan:(h.pan+1)/2)*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
    for(let i=0;from+i<n;i++){
      const late=i/rate-hold;if(late>fall*6)break;let p=i*h.rate;if(h.loop){const start=h.loop*rate;if(p>=len-1)p=start+(p-start)%(len-1-start)}else if(p>=len-1)break;
      const k=Math.floor(p),u=p-k,g=h.level*(late>0?Math.exp(-late/fall):1),x=src.map((d,ch)=>low[ch].run(d[k]+(d[k+1]-d[k])*u)*g);if(from+i<0)continue;
      const l=two?h.pan<=0?x[0]+x[1]*c:x[0]*c:x[0]*c,r=two?h.pan<=0?x[1]*s:x[1]+x[0]*s:x[0]*s;
      to[0][from+i]+=l;to[1][from+i]+=r;wet[0][from+i]+=x[0]*h.echo;wet[1][from+i]+=(x[1]??x[0])*h.echo;if(h.tape){const m=(x[0]+(x[1]??x[0]))/2*h.tape;tape[0][from+i]+=m}
    }
  }
  // The pump: everything soft ducks under each kick.
  const kicks=hits.filter(h=>h.key==="kit:kick"&&h.level>.4).map(h=>Math.round((h.at+h.late)*rate)).sort((a,b)=>a-b);let g=1,k=0,since=1e9;
  for(let i=0;i<n;i++){while(k<kicks.length&&kicks[k]<=i){since=0;k++}const t=since++/rate,to=t<pump.hold?pump.depth:1;g+=(to-g)*(1-Math.exp(-1/rate/(to<1?pump.down:pump.up)));for(const ch of [0,1])dry[ch][i]+=soft[ch][i]*g}
  const lag=Math.round(beat*3*rate),dull=new Filter("low",3200,.6,rate),thin=new Filter("high",260,.6,rate),l=new Float32Array(n),r=new Float32Array(n);
  for(let i=0;i<n;i++){const back=i>=lag?dull.run(thin.run(r[i-lag]))*.38:0;l[i]=tape[0][i]+back;r[i]=i>=lag?l[i-lag]:0;if(i+lag<n){dry[0][i+lag]+=l[i]*.42*.9;dry[1][i+lag]+=l[i]*.42*.1;dry[1][i+lag]+=r[i]*.42*.9;dry[0][i+lag]+=r[i]*.42*.1}}
  if(room){const hall=take("hall:stage",small);dry.forEach((d,ch)=>{const y=convolve(wet[ch],hall[ch]);for(let i=0;i<n;i++)d[i]+=y[i]})}
  return dry;
}
function convolve(a:Float32Array,b:Float32Array){
  let size=1;while(size<a.length+b.length)size*=2;const ar=new Float64Array(size),ai=new Float64Array(size),br=new Float64Array(size),bi=new Float64Array(size);ar.set(a);br.set(b);
  // Browsers level an echo by its power before they use it.
  let e=0;for(const v of b)e+=v*v;const k=1/Math.max(Math.sqrt(e/b.length),.000125)*.00125*44100/rate;fft(ar,ai);fft(br,bi);
  for(let i=0;i<size;i++){const x=ar[i]*br[i]-ai[i]*bi[i];ai[i]=-(ar[i]*bi[i]+ai[i]*br[i]);ar[i]=x}fft(ar,ai);return Float32Array.from({length:a.length},(_,i)=>ar[i]/size*k);
}
// A run of parts, with how much is going on and which lap it is.
export function arrange(name:string,order:[Part,number?,number?,number?][]){
  const tick=15/songs[name].bpm,swing=songs[name].swing??0,hits:Timed[]=[],marks:{part:Part;from:number;to:number}[]=[];let at=0;
  for(const [part,level=.7,lift=0,bars=sheet(name,part)!.bars] of order){
    const from=at;for(let bar=0;bar<bars;bar++)for(let i=0;i<16;i++)for(const h of play(name,part,bar,i,level,lift))hits.push({...h,at:from+(bar*16+i+(i%2?swing:0))*tick});
    at+=bars*16*tick;marks.push({part,from,to:at});
  }
  return {hits,marks,seconds:at+1.5,tick};
}
export function wav(sides:Float32Array[],gain=1){
  const n=sides[0].length,b=Buffer.alloc(44+n*4);b.write("RIFF",0);b.writeUInt32LE(36+n*4,4);b.write("WAVEfmt ",8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write("data",36);b.writeUInt32LE(n*4,40);
  for(let i=0;i<n;i++)for(const ch of [0,1])b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,sides[ch][i]*gain))*32767),44+i*4+ch*2);return b;
}
