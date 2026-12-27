import type { Town } from "../../../city/town";
import { button,el,type Go,type Hud } from "./hud";
import "./panel.css";

// The nearest thing that way, a little to the side at most.
const toward=(list:HTMLElement[],now:HTMLElement,way:Go)=>{
  const a=now.getBoundingClientRect(),dx=way==="left"?-1:way==="right"?1:0,dy=way==="up"?-1:way==="down"?1:0;let best:HTMLElement|undefined,cost=Infinity;
  for(const n of list){if(n===now)continue;const b=n.getBoundingClientRect(),x=(b.left+b.right-a.left-a.right)/2,y=(b.top+b.bottom-a.top-a.bottom)/2,along=x*dx+y*dy,off=Math.abs(x*dy)+Math.abs(y*dx);if(along<4)continue;const k=along+off*(dy?.6:4);if(k<cost){cost=k;best=n}}
  return best;
};
// A panel when there is something to choose. No panel opens before the city does, so this follows the first picture.
// What there is to read and what there is to press scroll apart, so the buttons are always in sight.
export class Panel {
  hud:Hud;rows:HTMLElement[]=[];touched=false;read=el("div");list=el("div");
  constructor(hud:Hud){
    this.hud=hud;const {sheet}=hud,o={signal:hud.off.signal};sheet.role="dialog";sheet.ariaModal="true";sheet.setAttribute("aria-labelledby","p-name");
    // The finger that opened a panel is still down when it appears. Lifting it is not a choice: only a press that began on the panel is.
    sheet.addEventListener("pointerdown",()=>{this.touched=true},{...o,capture:true});
    sheet.addEventListener("click",e=>{if(e.detail&&!this.touched){e.preventDefault();e.stopPropagation()}this.touched=false},{...o,capture:true});
    // The mouse moves the one highlight there is, and what is under it is shown as well as what the keys are on. A thumb has to press to see.
    sheet.addEventListener("pointermove",e=>{const r=e.pointerType==="mouse"&&(e.target as HTMLElement).closest<HTMLElement>(".p-row");if(r&&r!==document.activeElement)r.focus({preventScroll:true})},o);
    sheet.addEventListener("focusin",e=>{if(hud.hand!=="touch")hud.menu?.rows[this.rows.indexOf(e.target as HTMLElement)]?.see?.()},o);
    // The number beside a choice picks it.
    addEventListener("keydown",e=>{const n=/^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];if(n&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&hud.menu)this.rows[+n-1]?.click()},o);
    sheet.addEventListener("keydown",e=>{if(e.key!=="Tab")return;const list=this.live(),i=list.indexOf(document.activeElement as HTMLElement);e.preventDefault();list.at((i+(e.shiftKey?-1:1)+list.length)%list.length)?.focus()},o);
  }
  live(){return [...this.hud.sheet.querySelectorAll<HTMLElement>("button:not(:disabled),a")].filter(n=>n.offsetParent)}
  // A new panel, or the same one with new figures on it.
  swap({menu}:Town){
    const {hud,read:page,list:keys}=this,{sheet,host}=hud,was=hud.menu,at=this.rows.indexOf(document.activeElement as HTMLElement);hud.menu=menu;this.rows=[];
    if(!menu){sheet.hidden=true;sheet.replaceChildren();host.turn(false);host.cue("close");return}
    const title=el("h2","",menu.title);title.id="p-name";const body:Node[]=[title];if(menu.text)body.push(el("p","",hud.words(menu.text)));
    if(menu.facts?.length)body.push(el("dl","","",menu.facts.map(([k,v])=>el("div","","",[el("dt","",k),el("dd","",v)]))));
    if(menu.lines?.length)body.push(el("ul","","",menu.lines.map(l=>el("li","",l))));
    const list=this.list=el("div","p-rows"),read=this.read=el("div","p-read","",body);
    for(const [i,r] of menu.rows.entries()){
      const n=el("kbd","",i<9?String(i+1):"");n.ariaHidden="true";const inside=[n,el("span","p-word",r.text),...r.value?[el("span","p-value",r.value)]:[],...r.note?[el("small","",r.note)]:[]];
      if(r.href){const a=el("a","p-row","",inside);a.href=r.href;a.target="_blank";a.rel="noopener";a.append(el("span","sr-only"," (opens in a new tab)"));list.append(a);this.rows.push(a);continue}
      const b=button("p-row","",inside);b.disabled=!!r.off;b.addEventListener("click",()=>{host.cue("stamp");r.act?.()});list.append(b);this.rows.push(b);
    }
    const kept=was?.title===menu.title,far=[page.scrollTop,keys.scrollTop];sheet.replaceChildren(read,...menu.rows.length?[list]:[]);sheet.toggleAttribute("data-see",menu.rows.some(r=>r.see));
    if(!was||sheet.hidden){sheet.hidden=false;this.touched=false;host.turn(true);host.cue("open")}
    if(kept)[read.scrollTop,list.scrollTop]=far;else sheet.scrollTop=0;
    const live=this.live(),same=kept&&at>=0?this.rows[at]:undefined;(same&&live.includes(same)?same:live[0])?.focus({preventScroll:!same});
  }
  // Arrow keys and pads step to whatever lies that way.
  go(way:Go,town:Town){
    const menu=town.menu;if(!menu)return;const now=document.activeElement as HTMLElement|null,list=this.live();
    if(way==="close"){const out=menu.rows.findLast(r=>r.act&&!r.off&&/^(Leave|Stop)/.test(r.text));if(out)out.act!();else if(menu.rows.length<2)menu.rows[0]?.act?.();else town.close();return}
    if(way==="press"){if(now&&list.includes(now)){now.click()}else list[0]?.focus();return}
    if(!now||!list.includes(now)){list[0]?.focus();return}
    const best=toward(list,now,way);if(best){best.focus();this.hud.host.cue("over")}
  }
}
