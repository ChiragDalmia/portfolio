// Which note is played from which. The bars themselves are drawn in the worker (chime.ts), and the page never loads how.
// They are drawn every third semitone and nudged to the notes between.
export const range=[45,99],long=1.4;
export const pitch=(midi:number)=>440*2**((midi-69)/12);
export const midi=(hz:number)=>Math.round(69+12*Math.log2(hz/440));
export function nearest(note:number){const key=Math.min(range[1],Math.max(range[0],Math.round(note/3)*3));return {key:"bar:"+key,rate:2**((note-key)/12)}}
