// Instruments are drawn every third semitone and nudged to the notes between.
export const ranges={steel:[45,87],nylon:[45,87],bass:[27,60],tine:[45,87],vibe:[45,87],bar:[45,99]} as const;
export type Tuned=keyof typeof ranges;
export const midi=(hz:number)=>Math.round(69+12*Math.log2(hz/440));
export function nearest(kind:Tuned,note:number){
  const [low,high]=ranges[kind],key=Math.min(high,Math.max(low,Math.round(note/3)*3));
  return {key:kind+":"+key,rate:2**((note-key)/12)};
}
