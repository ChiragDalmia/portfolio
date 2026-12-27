// How a room is taken apart for the window in front of it: what hugs the walls stays in the picture of the room, and what stands free goes on two upright cards, the nearer half on one and the farther half on the other.
import "../../city/later.ts";
import { layout } from "../../city/rooms.ts";
export const parts=kind=>{
  const l=layout(kind,3),hugs=t=>t.as==="rug"||t.as==="lamp"||t.as==="chandelier"||t.y>1.7||(t.as==="plant"?t.z>l.d*.8:t.z+t.d/2>l.d-.6&&t.d<=1||Math.abs(t.x)+t.w/2>l.w/2-.35&&(Math.min(t.w,t.d)<.5||t.d>4)),away=t=>kind==="crown"&&(t.as==="sofa"||t.as==="column"&&t.z===9),free=l.things.filter(t=>!away(t)&&t.as!=="none"&&t.as!=="mirrorball"&&!hugs(t)),front=l=>Math.min(...l.map(t=>t.z-t.d/2)),near=free.filter(t=>t.z<l.d*.5),far=free.filter(t=>t.z>=l.d*.5),back=Math.max(0,...near.map(t=>t.z+t.d/2)),gap=far.length?front(far):l.d,round=v=>Math.round(v*20)/20;
  return {l,wall:l.things.filter(t=>!away(t)&&hugs(t)&&t.as!=="mirrorball"),near,far,cut:back<gap?(back+gap)/2:l.d*.5,at:[near.length?round(front(near)+.2):2,kind==="crown"?11.3:far.length?round(front(far)+.2):l.d*.7]};
};
// The lobby is so deep that its card stands where the counter is, and what is behind the counter stays out of the picture.
// Half a width, a height, a depth, how far in either card stands, and the paint on the walls. app/explore/_city/halls.ts carries these numbers for the windows.
export const hall=kind=>{const {l,at}=parts(kind);return [l.w/2,l.h,l.d,...at,l.wall]};
