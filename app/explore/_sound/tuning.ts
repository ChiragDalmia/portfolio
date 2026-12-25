// Instruments are drawn every third semitone and nudged to the notes between.
export const ranges={pad:[51,69],bass:[27,54],tine:[45,87],steel:[45,81],lead:[57,87],brass:[45,84],bar:[45,99],keys:[33,87],bow:[27,84]} as const;
export type Tuned=keyof typeof ranges;
// How long each one is left to ring, in seconds.
export const ring:Record<Tuned,number>={pad:3.4,bass:.95,tine:1.7,steel:.6,lead:1.1,brass:.95,bar:1.4,keys:2.6,bow:2.2};
// A bowed note goes round from here to its end for as long as it is held.
export const round=.7;
export const midi=(hz:number)=>Math.round(69+12*Math.log2(hz/440));
export function nearest(kind:Tuned,note:number){
  const [low,high]=ranges[kind],key=Math.min(high,Math.max(low,Math.round(note/3)*3));
  return {key:kind+":"+key,rate:2**((note-key)/12)};
}
// One thing to play: which sound, and how. `soft` parts breathe with the kick drum, and `tape` goes to the echo that keeps time.
export type Hit={key:string;rate:number;level:number;pan:number;late:number;cut:number;echo:number;hold?:number;soft?:boolean;tape?:number;loop?:number;fade?:number};
const trim:Record<Tuned,number>={pad:.2,bass:.4,tine:1.7,steel:.6,lead:.34,brass:.34,bar:.6,keys:.8,bow:.3};
const wet:Record<Tuned,number>={pad:.3,bass:.03,tine:.34,steel:.22,lead:.24,brass:.3,bar:.4,keys:.3,bow:.42};
export const tuned=(kind:Tuned,note:number,level:number,pan=0,hold?:number,cut=3600+level*13000):Hit=>({...nearest(kind,note),level:level*trim[kind],pan,late:0,hold,cut:kind==="bass"?6000:cut,echo:wet[kind],...(kind==="bow"?{loop:round,fade:.16}:{})});
export const drum=(name:string,level:number,pan=0,late=0):Hit=>({key:"kit:"+name,rate:1,level,pan,late,cut:16000,echo:name==="kick"?.02:.14});
