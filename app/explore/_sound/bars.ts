import {between,fade,gauss,Mode,press,type Rng} from "./dsp.ts";
import {strike} from "./hits.ts";

// Struck bars are drawn every third semitone and nudged to the notes between.
export const range=[45,99],long=1.4;
export const pitch=(midi:number)=>440*2**((midi-69)/12);
export const midi=(hz:number)=>Math.round(69+12*Math.log2(hz/440));
export function nearest(note:number){const key=Math.min(range[1],Math.max(range[0],Math.round(note/3)*3));return {key:"bar:"+key,rate:2**((note-key)/12)}}
// Tuned metal bars, which ring at 1, 2.76 and 5.4 times their note.
export function bar(midi:number,r:Rng,rate:number,seconds:number){
  const hz=pitch(midi)*(1+.0004*gauss(r)),n=Math.round(seconds*rate),out=new Float32Array(n),long=Math.min(seconds*.9,1.7*(440/hz)**.35);
  const parts:[number,number,number][]=[[1,1,1],[2.756,.42,.32],[5.404,.17,.16],[8.93,.07,.06]];
  // No bar is even all round, so every note is a close pair.
  for(const split of [1-between(r,.0003,.0009),1+between(r,.0003,.0009)])for(const [ratio,life,level] of parts){
    const push=new Float32Array(Math.ceil(rate*.004)),m=new Mode(hz*ratio*split,long*life*between(r,.9,1.1),level*between(r,.8,1.15)*.21,rate);
    if(hz*ratio>rate*.44)continue;
    press(push,1,between(r,.5,.8),1,rate);
    for(let i=0;i<n-2;i++)out[i+2]+=m.run(i<push.length?push[i]:0);
  }
  strike(out,2,[[310,.02,.5],[1250,.008,.5],[3100,.004,.3]],.7,.05,r,rate);
  return [fade(out,rate,.0012,Math.min(.5,seconds*.35))];
}
