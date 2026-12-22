// Instruments are drawn every third semitone and nudged to the notes between.
export const ranges={steel:[45,87],nylon:[45,87],bass:[27,54],tine:[45,87],pan:[57,93],brass:[45,84],vibe:[57,87],bar:[45,99]} as const;
export type Tuned=keyof typeof ranges;
// How long each one is left to ring, in seconds.
export const ring:Record<Tuned,number>={steel:1,nylon:.75,bass:.95,tine:1.7,pan:1.05,brass:.95,vibe:1.9,bar:1.4};
export const midi=(hz:number)=>Math.round(69+12*Math.log2(hz/440));
export function nearest(kind:Tuned,note:number){
  const [low,high]=ranges[kind],key=Math.min(high,Math.max(low,Math.round(note/3)*3));
  return {key:kind+":"+key,rate:2**((note-key)/12)};
}
