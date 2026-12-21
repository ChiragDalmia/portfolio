import type { Guide } from "../../../city/guide";

export function placeFromHash(hash: string, guide: Guide) {
  const id=/^#place\/([a-z][a-z0-9-]{0,51})$/.exec(hash)?.[1];
  if(!id) return;
  const key=Object.hasOwn(guide.aliases,id)?guide.aliases[id as keyof Guide["aliases"]]:id;
  if(guide.work.some(w=>w.id===key)||guide.districts.some(d=>d.id===key)||
    ["guestlog","arcade","garage","wheel","loft","visitor","circuit-bay","circuit-pass","circuit-harbour"].includes(key)) return key;
}
export type Launch = { at?:string; resume:boolean; flat:boolean; wall?:boolean; sound?:boolean };
export type Switches = { enabled:boolean; editor:boolean; native:boolean; effects:boolean };
export type EntryProps = {guide: Guide; flags:Switches};
export type SessionProps = EntryProps & { launch:Launch; exit:()=>void; ready:()=>void; fail:(message:string)=>void };
