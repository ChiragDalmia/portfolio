import { closed,frames,tally } from "../../../city/bowl";
import { cash,longest,usual,type Menu } from "../../../city/menu";
import { specs } from "../../../city/ride";
import type { Town } from "../../../city/town";
import type { Hand } from "./controls";

export type Go="up"|"down"|"left"|"right"|"press"|"close";
type Host={key:(name:string)=>string;hold:(name:string,on:boolean)=>void;map:()=>void;turn:(open:boolean)=>void;cue:(name:"open"|"close"|"over"|"stamp")=>void};
// What the pad has printed where a keyboard has letters.
const pads:Record<string,string>={hop:"A",act:"X",map:"Y",reset:"Back",run:"RB"};
const letters=[..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
const el=<K extends keyof HTMLElementTagNameMap>(tag:K,name="",text="",inside:Node[]=[])=>{const n=document.createElement(tag);if(name)n.className=name;if(text)n.textContent=text;n.append(...inside);return n};
const button=(name:string,text="",inside:Node[]=[])=>{const b=el("button",name,text,inside);b.type="button";return b};
const minutes=(n:number)=>Math.floor(n/60)+":"+String(n%60).padStart(2,"0");
// How a throw is written down: a strike, a spare, a miss or a number.
const marks=(rolls:number[])=>rolls.map((n,i)=>n===10&&(!i||rolls[i-1]===10||i===2)?"X":i&&rolls[i-1]<10&&rolls[i-1]+n===10&&(i===1||rolls[0]===10)?"/":n?String(n):"-");
// Everything the glass says: a delivery docket, a prompt, and a sheet of paper when there is something to choose.
export class Hud {
  root:HTMLElement;host:Host;menu?:Menu;hand:Hand="keys";was=new Map<Node,string>();off=new AbortController();rows:HTMLElement[]=[];tipped?:{key:string;text:string;until:number};
  money=el("b","p-cash");todo=el("p","p-todo");clock=el("b","p-clock");docket=el("div","p-docket","",[this.money,this.todo,this.clock]);
  note=el("p","p-note");over=el("span");title=el("strong");card=el("div","p-card","",[this.over,this.title]);
  cap=el("kbd");offer=el("span");act=button("p-do","",[this.cap,this.offer]);tipKey=el("kbd");tipText=el("span");tip=el("p","p-tip","",[this.tipKey,this.tipText]);
  board=el("table","p-board");fill=el("i");power=el("div","p-power","",[this.fill]);lane=el("div","p-lane","",[this.board]);
  hop=button("p-hop");hit=button("p-hit");thumbs=el("div","p-thumbs","",[this.hop,this.hit]);mapKey=el("kbd");map=button("p-tool","",[this.mapKey,el("span","","Map")]);backKey=el("kbd");back=button("p-tool","",[this.backKey,el("span","","Reset")]);
  sheet=el("div","p-sheet");
  // The picture house: black at the top and bottom, whoever is speaking, and a card between the reels.
  who=el("b");said=el("span");line=el("p","p-line","",[this.who,this.said]);reel=el("p");type=el("p");skip=el("p","p-skip");film=el("div","p-film","",[el("i"),el("i"),this.reel,this.type,this.skip]);
  constructor(root:HTMLElement,host:Host){
    this.root=root;this.host=host;const o={signal:this.off.signal};this.board.setAttribute("aria-label","Scorecard, five frames");this.sheet.role="dialog";this.sheet.ariaModal="true";this.sheet.setAttribute("aria-labelledby","p-name");this.sheet.hidden=true;
    root.append(this.film,this.line,el("div","p-top-left","",[this.docket,this.note]),el("div","p-tools","",[this.map,this.back]),this.card,this.lane,this.power,el("div","p-low","",[this.tip,this.act]),this.thumbs,this.sheet);
    // A thumb on a button counts as the key it stands for, down and up.
    for(const [b,name] of [[this.hop,"hop"],[this.hit,"act"],[this.back,"reset"],[this.act,"act"]] as const){
      b.tabIndex=-1;b.addEventListener("pointerdown",e=>{e.preventDefault();b.setPointerCapture(e.pointerId);host.hold(name,true)},o);
      for(const k of ["pointerup","pointercancel","lostpointercapture"] as const)b.addEventListener(k,()=>host.hold(name,false),o);
    }
    this.map.tabIndex=-1;this.map.addEventListener("click",()=>host.map(),o);
    this.sheet.addEventListener("keydown",e=>{if(e.key!=="Tab")return;const list=this.live(),i=list.indexOf(document.activeElement as HTMLElement);e.preventDefault();list.at((i+(e.shiftKey?-1:1)+list.length)%list.length)?.focus()},o);
  }
  // Only what has changed is written, so the page is left alone on most frames.
  put(n:HTMLElement,text:string,show=!!text){if(this.was.get(n)===text+show)return;this.was.set(n,text+show);if(text)n.textContent=text;n.hidden=!show}
  live(){return [...this.sheet.querySelectorAll<HTMLElement>("button:not(:disabled),a,input")].filter(n=>n.offsetParent)}
  // The words for a button are whatever is printed on the one in your hand.
  words(text:string){return text.replace(/\{(act|hop)\}/g,(_,k:"act"|"hop")=>this.hand==="touch"?(k==="hop"?this.hop:this.hit).textContent??"":this.key(k))}
  key(k:string){return this.hand==="pad"?pads[k]:this.host.key(k)}
  // The one thing worth knowing right now about the controls.
  hint(key:string,text:string,seconds=5){this.tipped={key,text,until:performance.now()+seconds*1000}}
  update(town:Town,hand:Hand,map:boolean,left:boolean,captions=true){
    const {root}=this,g=town.game,c=g.riding,kind=c&&specs[c.model].kind,flag=(k:string,v:string|boolean)=>{const now=String(v);if(root.dataset[k]!==now)root.dataset[k]=now};
    if(town.menu!==this.menu)this.swap(town.menu);this.hand=hand;flag("hand",hand);flag("left",left);flag("map",map);flag("panel",!!town.menu);flag("lane",!!town.bowl);
    const key=(k:string)=>this.key(k);this.put(this.money,cash(g.cash));this.put(this.todo,this.words(town.todo));const t=town.left;this.put(this.clock,t<0?"":minutes(t));this.clock.toggleAttribute("data-late",t>=0&&t<11);
    this.put(this.note,this.words(town.note?.text??""));this.put(this.over,town.card?.over??"");this.put(this.title,town.card?.title??"");if(this.card.hidden===!!town.card)this.card.hidden=!town.card;
    this.put(this.mapKey,key("map"));this.put(this.backKey,key("reset"));
    const p=town.menu?undefined:g.prompt;this.put(this.cap,key("act"));this.put(this.offer,p?.text??"");if(this.act.hidden===!!p)this.act.hidden=!p;
    const tip=!town.menu&&this.tipped&&performance.now()<this.tipped.until?this.tipped:undefined;this.put(this.tipKey,tip?.key?key(tip.key):"");this.put(this.tipText,tip?.text??"");if(this.tip.hidden===!!tip)this.tip.hidden=!tip;
    const {film,line}=town.story,wait=town.holding,shot=film?.shot;flag("film",!!film||wait);this.put(this.who,line?.name??"");this.put(this.said,line?.text??"");const say=!!line&&(captions||!!film)&&!town.menu;if(this.line.hidden===say)this.line.hidden=!say;flag("who",line?.who??"");
    this.put(this.reel,wait?town.hold>1.2?"The crew is on its way.":"":shot?.card??"");this.put(this.type,shot?.over??"");this.put(this.skip,film&&film.age>2.5?hand==="touch"?"Tap to skip":"Skip: "+key("act"):"");const dark=String(Math.round(Math.min(1,wait?1:film?.dark??0)*50)/50);if(this.film.style.getPropertyValue("--dark")!==dark)this.film.style.setProperty("--dark",dark);
    const b=town.bowl;this.put(this.hop,b?"Leave":g.hero.state==="tumble"?"Parachute":g.hero.state==="chute"?"Cut loose":c?"Get out":"Jump");
    this.put(this.hit,b?"Throw":p?"Do it":kind==="plane"?"Climb":kind==="boat"?"Hop":c?"Drift":"Hit");this.score(town);
  }
  score({bowl:b,menu}:Town){
    if(this.lane.hidden===!!b)this.lane.hidden=!b;const swing=!!b&&!menu&&b.phase!=="roll"&&b.phase!=="settle";if(this.power.hidden===swing)this.power.hidden=!swing;if(!b)return;
    const key=JSON.stringify(b.rolls)+!!menu;if(this.was.get(this.board)!==key){
      this.was.set(this.board,key);const card=tally(b.rolls);
      this.board.replaceChildren(el("thead","","",[el("tr","","",Array.from({length:frames},(_,i)=>{const h=el("th","",String(i+1));h.scope="col";return h}))]),el("tbody","","",[
        el("tr","","",Array.from({length:frames},(_,i)=>{const now=i===b.frame&&!closed(b.rolls[i],i===frames-1);const d=el("td","",marks(card[i].rolls).join(" ")||" ");d.toggleAttribute("data-now",now);return d})),
        el("tr","p-sum","",card.map(f=>el("td","",f.total===undefined?" ":String(f.total))))]));
    }
    const on=b.phase==="power";this.power.toggleAttribute("data-on",on);this.fill.style.transform="scaleX("+(on?b.power:0).toFixed(3)+")";
  }
  // A new sheet of paper, or the same one with new figures on it.
  swap(menu?:Menu){
    const {sheet}=this,was=this.menu,at=this.rows.indexOf(document.activeElement as HTMLElement);this.menu=menu;this.rows=[];
    if(!menu){sheet.hidden=true;sheet.replaceChildren();this.host.turn(false);this.host.cue("close");return}
    const title=el("h2","",menu.title);title.id="p-name";const body:Node[]=[title];if(menu.text)body.push(el("p","",this.words(menu.text)));
    if(menu.facts?.length)body.push(el("dl","","",menu.facts.map(([k,v])=>el("div","","",[el("dt","",k),el("dd","",v)]))));
    if(menu.lines?.length)body.push(el("ul","","",menu.lines.map(l=>el("li","",l))));
    if(menu.name)body.push(this.ask(menu.name));
    const list=el("div","p-rows");
    for(const r of menu.rows){
      const inside=[el("span","p-word",r.text),...r.value?[el("span","p-value",r.value)]:[],...r.note?[el("small","",r.note)]:[]];
      if(r.href){const a=el("a","p-row","",inside);a.href=r.href;a.target="_blank";a.rel="noopener";a.append(el("span","sr-only"," (opens in a new tab)"));list.append(a);this.rows.push(a);continue}
      const b=button("p-row","",inside);b.disabled=!!r.off;b.addEventListener("click",()=>{this.host.cue("stamp");r.act?.()});list.append(b);this.rows.push(b);
    }
    if(menu.rows.length)body.push(list);sheet.replaceChildren(...body);
    if(!was||sheet.hidden){sheet.hidden=false;this.host.turn(true);this.host.cue("open")}
    if(!was||was.title!==menu.title)sheet.scrollTop=0;
    const live=this.live(),same=was?.title===menu.title&&at>=0?this.rows[at]:undefined;(same&&live.includes(same)?same:live[0])?.focus({preventScroll:!same});
  }
  // A name can be typed, tapped or picked out letter by letter.
  ask(done:(name:string)=>void){
    const input=el("input"),form=el("form","p-ask"),label=el("label","","Name"),keys=el("div","p-letters");label.htmlFor=input.id="p-call";input.maxLength=longest;input.value=usual;input.autocomplete="off";input.spellcheck=false;input.enterKeyHint="go";
    const add=(c:string)=>{const v=input.value===usual&&!input.dataset.own?"":input.value;input.dataset.own="1";input.value=(v+(v&&!v.endsWith(" ")?c.toLowerCase():c)).slice(0,longest)};input.addEventListener("input",()=>{input.dataset.own="1"});
    for(const c of letters){const b=button("",c);b.addEventListener("click",()=>add(c));keys.append(b)}
    const space=button("p-long","Space"),rub=button("p-long","Rub out"),go=el("button","p-go","That's me");go.type="submit";space.addEventListener("click",()=>add(" "));rub.addEventListener("click",()=>{input.dataset.own="1";input.value=input.value.slice(0,-1)});keys.append(space,rub);
    form.append(label,input,keys,go);form.addEventListener("submit",e=>{e.preventDefault();this.host.cue("stamp");done(input.value)});queueMicrotask(()=>input.select());return form;
  }
  // Arrow keys and pads step to whatever lies that way.
  go(way:Go,town:Town){
    const menu=town.menu;if(!menu)return;const now=document.activeElement as HTMLElement|null,list=this.live();
    if(way==="close"){if(!menu.name){const out=menu.rows.findLast(r=>r.act&&!r.off&&/^(Leave|Stop)/.test(r.text));if(out)out.act!();else if(menu.rows.length<2)menu.rows[0]?.act?.();else town.close()}return}
    if(way==="press"){if(now&&list.includes(now)){if(now instanceof HTMLInputElement)now.form?.requestSubmit();else now.click()}else list[0]?.focus();return}
    if(!now||!list.includes(now)){list[0]?.focus();return}
    const a=now.getBoundingClientRect(),dx=way==="left"?-1:way==="right"?1:0,dy=way==="up"?-1:way==="down"?1:0;let best:HTMLElement|undefined,cost=Infinity;
    for(const n of list){if(n===now)continue;const b=n.getBoundingClientRect(),x=(b.left+b.right-a.left-a.right)/2,y=(b.top+b.bottom-a.top-a.bottom)/2,along=x*dx+y*dy,off=Math.abs(x*dy)+Math.abs(y*dx);if(along<4)continue;const k=along+off*(dy?.6:4);if(k<cost){cost=k;best=n}}
    if(best){best.focus();this.host.cue("over")}
  }
  dispose(){this.off.abort();this.root.replaceChildren()}
}
