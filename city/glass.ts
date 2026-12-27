import type { Game } from "./game.ts";

// What the glass works out before it says anything. A caption is two lines at most, so a long speech is dealt out in pieces,
// broken where a breath would be: after a sentence, else after a comma, else in front of the small word that opens the next thought.
const joints=/ (?=(?:and|but|or|so|then|because|that|which|who|when|where|while|until|if|with|without|from|for|to|in|into|on|onto|at|of|by|under|over|like|as|than|has|have|will|would|could)\b)/gi;
export function deal(text:string,room:number):string[]{
  const out:string[]=[];
  while(text.length>room){
    // The space after the last character that fits may be the place to break.
    const part=text.slice(0,room+1),half=text.length/Math.ceil(text.length/room),last=(r:RegExp)=>[...part.matchAll(r)].filter(m=>!/\bMrs?$/.test(part.slice(0,m.index))).at(-1),near=(r:RegExp)=>[...part.matchAll(r)].map(m=>m.index).filter(i=>i>7&&text.length-i>8).sort((a,b)=>Math.abs(a-half)-Math.abs(b-half))[0];
    const stop=last(/[.?!]["']? /g),pause=last(/[,:;] /g),i=stop?stop.index+stop[0].length-1:pause&&pause.index>7?pause.index+1:near(joints)??near(/ /g)??room;
    out.push(text.slice(0,i));text=text.slice(i).trim();
  }
  return [...out,text];
}
// Which piece is up `t` of the way through the line, from 0 to 1. Even one word stays long enough to be read.
export function piece(parts:string[],t:number):number{
  const cost=(s:string)=>s.length+12;let k=t*parts.reduce((n,s)=>n+cost(s),0),i=0;while(i<parts.length-1&&k>cost(parts[i]))k-=cost(parts[i++]);return i;
}
// High enough, and on the way down: the one moment a parachute is any use.
export function falling({hero:h,world:w}:Game):boolean{const up=h.y-Math.max(0,w.floor(h.x,h.z,h.y));return !h.ground&&(h.state==="foot"||h.state==="tumble")&&(up>14||h.vy<-4&&up>5)&&up>Math.min(9,-h.vy*.75)}
