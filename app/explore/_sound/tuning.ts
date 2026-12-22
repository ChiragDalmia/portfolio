// Instruments are drawn every third semitone and nudged to the notes between.
export const ranges={pad:[51,69],bass:[27,54],tine:[45,87],steel:[45,81],lead:[57,87],brass:[45,84],bar:[45,99]} as const;
export type Tuned=keyof typeof ranges;
// How long each one is left to ring, in seconds.
export const ring:Record<Tuned,number>={pad:3.4,bass:.95,tine:1.7,steel:.6,lead:1.1,brass:.95,bar:1.4};
export const midi=(hz:number)=>Math.round(69+12*Math.log2(hz/440));
export function nearest(kind:Tuned,note:number){
  const [low,high]=ranges[kind],key=Math.min(high,Math.max(low,Math.round(note/3)*3));
  return {key:kind+":"+key,rate:2**((note-key)/12)};
}
