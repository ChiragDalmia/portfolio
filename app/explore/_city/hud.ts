import type { Gauges } from "./gauges";
import type { Tip } from "../../../city/coach";
import { deal,falling,piece } from "../../../city/glass";
import { cash,type Menu } from "../../../city/menu";
import { specs } from "../../../city/ride";
import { wrap } from "../../../city/spatial";
import type { Town } from "../../../city/town";
import type { Hand } from "./controls";

export type Go="up"|"down"|"left"|"right"|"press"|"close";
export type Host={key:(name:string)=>string;hold:(name:string,on:boolean)=>void;wing:()=>{yaw:number;throttle?:number};map:()=>void;turn:(open:boolean)=>void;cue:(name:"open"|"close"|"over"|"stamp")=>void};
// What the pad has printed where a keyboard has letters.
const pads:Record<string,string>={hop:"A",act:"X",map:"Y",job:"LB",reset:"Back",run:"RB",up:"LS",down:"LS",veer:"LB",slow:"LT"};
export const el=<K extends keyof HTMLElementTagNameMap>(tag:K,name="",text="",inside:Node[]=[])=>{const n=document.createElement(tag);if(name)n.className=name;if(text)n.textContent=text;n.append(...inside);return n};
export const button=(name:string,text="",inside:Node[]=[])=>{const b=el("button",name,text,inside);b.type="button";return b};
const minutes=(n:number)=>Math.floor(n/60)+":"+String(n%60).padStart(2,"0");
// The colour a name is written in, so an ear off the screen still knows who is talking.
const hues:Record<string,number>={zip:95,khan:62,nana:145,ferro:205,moxie:25,skeet:120,duke:310,gupta:180};
// The nearest thing that way, a little to the side at most.
export const toward=(list:HTMLElement[],now:HTMLElement,way:Go)=>{
  const a=now.getBoundingClientRect(),dx=way==="left"?-1:way==="right"?1:0,dy=way==="up"?-1:way==="down"?1:0;let best:HTMLElement|undefined,cost=Infinity;
  for(const n of list){if(n===now)continue;const b=n.getBoundingClientRect(),x=(b.left+b.right-a.left-a.right)/2,y=(b.top+b.bottom-a.top-a.bottom)/2,along=x*dx+y*dy,off=Math.abs(x*dy)+Math.abs(y*dx);if(along<4)continue;const k=along+off*(dy?.6:4);if(k<cost){cost=k;best=n}}
  return best;
};
// Everything the glass says: the one thing to do, what is being said, and a panel when there is something to choose.
export class Hud {
  root:HTMLElement;host:Host;menu?:Menu;hand:Hand="keys";was=new Map<Node,string>();off=new AbortController();rows:HTMLElement[]=[];tipped?:Tip;
  read="";wound=0;job="";fresh=0;air=false;heard?:Town["missions"]["line"];since=0;parts:string[]=[];
  way=el("i");far=el("b");lead=el("div","p-way","",[this.way,this.far]);todo=el("span","p-todo");docket=el("div","p-docket","",[this.lead,this.todo]);note=el("span");slip=el("div","p-note","",[this.note]);
  why=el("small");tick=el("span");clock=el("b","p-clock","",[this.why,this.tick]);dash=el("div","p-dash","",[this.clock]);gauges?:Gauges;asked=false;
  money=el("b","p-cash");
  cap=el("kbd");offer=el("span");act=button("p-do","",[this.cap,this.offer]);tipKeys=el("span","p-keys");tipText=el("span");tip=el("div","p-tip","",[this.tipKeys,this.tipText]);
  hop=button("p-hop");hit=button("p-hit");thumbs=el("div","p-thumbs","",[this.hop,this.hit]);mapKey=el("kbd");map=button("p-tool","",[this.mapKey,el("span","","Map")]);backKey=el("kbd");back=button("p-tool","",[this.backKey,el("span","","Reset")]);
  sheet=el("div","p-sheet");
  // Whoever is speaking.
  who=el("b");said=el("span");line=el("div","p-line","",[this.who,this.said]);
  constructor(root:HTMLElement,host:Host){
    this.root=root;this.host=host;const o={signal:this.off.signal};this.sheet.role="dialog";this.sheet.ariaModal="true";this.sheet.setAttribute("aria-labelledby","p-name");this.sheet.hidden=true;
    root.append(el("div","p-glass","",[el("div","p-left","",[this.docket,this.slip]),this.dash,el("div","p-tools","",[this.money,this.map,this.back])]),el("div","p-low","",[this.line,this.tip,this.act]),this.thumbs,this.sheet);
    for(const [b,name] of [[this.hop,"hop"],[this.hit,"act"],[this.back,"reset"],[this.act,"act"]] as const)this.thumb(b,name);
    this.map.tabIndex=-1;this.map.addEventListener("click",()=>host.map(),o);
    // The number beside a choice picks it.
    addEventListener("keydown",e=>{const n=/^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];if(n&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&this.menu)this.rows[+n-1]?.click()},o);
    this.sheet.addEventListener("keydown",e=>{if(e.key!=="Tab")return;const list=this.live(),i=list.indexOf(document.activeElement as HTMLElement);e.preventDefault();list.at((i+(e.shiftKey?-1:1)+list.length)%list.length)?.focus()},o);
  }
  // A thumb on a button counts as the key it stands for, down and up.
  thumb(b:HTMLElement,name:string){
    const o={signal:this.off.signal};b.tabIndex=-1;b.addEventListener("pointerdown",e=>{e.preventDefault();b.setPointerCapture(e.pointerId);this.host.hold(name,true)},o);
    for(const k of ["pointerup","pointercancel","lostpointercapture"] as const)b.addEventListener(k,()=>this.host.hold(name,false),o);
  }
  // Only what has changed is written, so the page is left alone on most frames.
  put(n:HTMLElement,text:string,show=!!text){if(this.was.get(n)===text+show)return;this.was.set(n,text+show);if(text)n.textContent=text;n.hidden=!show}
  live(){return [...this.sheet.querySelectorAll<HTMLElement>("button:not(:disabled),a")].filter(n=>n.offsetParent)}
  // A button is called whatever is printed on the one in your hand. On glass that is the word it has right now.
  words(text:string){return text.replace(/(^|[.?!] )?\{(act|hop)\}/g,(_,first:string|undefined,k:"act"|"hop")=>(first??"")+(this.hand==="touch"?(first===undefined?"the ":"The ")+(k==="hop"?this.hop:this.hit).textContent+" button":this.key(k)))}
  key(k:string){return this.hand==="pad"?k==="run"&&this.air?"RT":pads[k]:this.host.key(k)}
  show(n:HTMLElement,on:boolean){if(n.hidden===on)n.hidden=!on;return on}
  dial(n:HTMLElement,name:string,v:string|number){v=String(v);if(n.style.getPropertyValue(name)!==v)n.style.setProperty(name,v)}
  update(town:Town,hand:Hand,map:boolean,left:boolean,captions=true){
    const {root}=this,{missions}=town,g=town.game,h=g.hero,c=g.riding,kind=c&&specs[c.model].kind,now=g.time,flag=(k:string,v:string|boolean)=>{const s=String(v);if(root.dataset[k]!==s)root.dataset[k]=s};
    this.air=kind==="plane";if(town.menu!==this.menu)this.swap(town);this.hand=hand;flag("hand",hand);flag("left",left);flag("map",map);flag("panel",!!town.menu);flag("lane",!!town.bowl);
    const key=(k:string)=>this.key(k),n=missions.n;this.put(this.money,cash(g.cash));this.put(this.mapKey,key("map"));this.put(this.backKey,key("reset"));
    const {line}=missions;
    // What to do next arrives loud, then settles. A number counting inside it is not news.
    const todo=this.words(town.todo),job=todo.replace(/[\d(].*/,"");if(job!==this.job){this.job=job;this.fresh=now+4}this.put(this.todo,todo);this.docket.toggleAttribute("data-new",now<this.fresh);
    const to=town.goal,d=to?Math.hypot(to.x-h.x,to.z-h.z):0,near=d<7;this.show(this.docket,!!todo);
    if(this.show(this.lead,!!to)){this.put(this.far,near?"Here":d>995?(d/1000).toFixed(1)+" km":Math.round(d/(d>100?10:5))*(d>100?10:5)+" m");this.lead.toggleAttribute("data-near",near);if(!near)this.dial(this.way,"rotate",Math.round(wrap(g.view-Math.atan2(to!.x-h.x,to!.z-h.z))*36/Math.PI)*5+"deg")}
    // A clock that stands still says that nothing is at stake, so it leaves until it runs again.
    const t=town.left,read=t>=0?minutes(t):"";if(read!==this.read){this.read=read;this.wound=now}this.show(this.clock,!!read&&now<this.wound+2.5);if(read)this.put(this.tick,read);this.put(this.why,town.school.left>=0?"":town.jobs.now?"Tip":"");this.clock.toggleAttribute("data-late",t>=0&&t<11);
    this.put(this.note,this.words(town.note?.text??""));this.show(this.slip,!!town.note);
    // The dials come when something first needs one.
    if(this.gauges)this.gauges.update(town);else if(!this.asked&&(n.place??n.seen??town.bowl??(kind==="plane"?1:undefined))!==undefined){this.asked=true;void import("./gauges").then(m=>{this.gauges=new m.Gauges(this)},()=>{setTimeout(()=>{this.asked=false},2000)})}
    const p=town.menu?undefined:g.prompt;this.put(this.cap,key("act"));this.put(this.offer,p?.text??"");this.show(this.act,!!p);
    const tip=town.menu?undefined:this.tipped,caps=[...new Set(tip?.key.split(" ").filter(k=>k).map(key))];if(this.was.get(this.tipKeys)!==caps.join()){this.was.set(this.tipKeys,caps.join());this.tipKeys.replaceChildren(...caps.map(k=>el("kbd","",k)))}
    this.put(this.tipText,tip?.text??"");this.show(this.tip,!!tip);flag("ring",!!tip?.ring);
    if(line!==this.heard){this.heard=line;this.since=now;if(line){const px=17*(parseFloat(root.style.getPropertyValue("--size"))||1);this.parts=deal(line.text,Math.floor((Math.min(35,(root.clientWidth-60)/px)/.52)*1.8-line.name.length));this.put(this.who,line.name);this.dial(this.line,"--hue",hues[line.who]??[...line.who].reduce((a,c)=>a*3+c.charCodeAt(0),0)%360)}}
    if(line)this.put(this.said,this.parts[piece(this.parts,(now-this.since)/Math.max(.1,line.until-this.since))]);
    this.show(this.line,!!line&&captions&&!town.menu);
    // When everything hangs on the one button, it is the big yellow one and has the corner to itself.
    const b=town.bowl,drop=falling(g),only=drop||this.air&&town.todo.includes("{hop}");flag("only",only);this.put(this.hop,b?"Leave":drop?"Parachute":h.state==="chute"?"Cut loose":c?this.air&&!c.ground?"Jump out":"Get out":"Jump");
    this.put(this.hit,b?"Throw":only||h.state==="chute"?"":p?"Do it":this.air?"":kind==="boat"?"Hop":c?"Drift":"Hit");
  }
  // A new panel, or the same one with new figures on it.
  swap(town:Town,menu=town.menu){
    const {sheet}=this,was=this.menu,at=this.rows.indexOf(document.activeElement as HTMLElement);this.menu=menu;this.rows=[];
    if(!menu){sheet.hidden=true;sheet.replaceChildren();this.host.turn(false);this.host.cue("close");return}
    const title=el("h2","",menu.title);title.id="p-name";const body:Node[]=[title];if(menu.text)body.push(el("p","",this.words(menu.text)));
    if(menu.facts?.length)body.push(el("dl","","",menu.facts.map(([k,v])=>el("div","","",[el("dt","",k),el("dd","",v)]))));
    if(menu.lines?.length)body.push(el("ul","","",menu.lines.map(l=>el("li","",l))));
    const list=el("div","p-rows");
    for(const [i,r] of menu.rows.entries()){
      const n=el("kbd","",i<9?String(i+1):"");n.ariaHidden="true";const inside=[n,el("span","p-word",r.text),...r.value?[el("span","p-value",r.value)]:[],...r.note?[el("small","",r.note)]:[]];
      if(r.href){const a=el("a","p-row","",inside);a.href=r.href;a.target="_blank";a.rel="noopener";a.append(el("span","sr-only"," (opens in a new tab)"));list.append(a);this.rows.push(a);continue}
      const b=button("p-row","",inside);b.disabled=!!r.off;b.addEventListener("click",()=>{this.host.cue("stamp");r.act?.()});list.append(b);this.rows.push(b);
    }
    if(menu.rows.length)body.push(list);sheet.replaceChildren(...body);
    if(!was||sheet.hidden){sheet.hidden=false;this.host.turn(true);this.host.cue("open")}
    if(!was||was.title!==menu.title)sheet.scrollTop=0;
    const live=this.live(),same=was?.title===menu.title&&at>=0?this.rows[at]:undefined;(same&&live.includes(same)?same:live[0])?.focus({preventScroll:!same});
  }
  // Arrow keys and pads step to whatever lies that way.
  go(way:Go,town:Town){
    const menu=town.menu;if(!menu)return;const now=document.activeElement as HTMLElement|null,list=this.live();
    if(way==="close"){const out=menu.rows.findLast(r=>r.act&&!r.off&&/^(Leave|Stop)/.test(r.text));if(out)out.act!();else if(menu.rows.length<2)menu.rows[0]?.act?.();else town.close();return}
    if(way==="press"){if(now&&list.includes(now)){now.click()}else list[0]?.focus();return}
    if(!now||!list.includes(now)){list[0]?.focus();return}
    const best=toward(list,now,way);if(best){best.focus();this.host.cue("over")}
  }
  dispose(){this.off.abort();this.root.replaceChildren()}
}
