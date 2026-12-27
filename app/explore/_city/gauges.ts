import { frames } from "../../../city/bowl";
import { closed,tally } from "../../../city/lane";
import type { Town } from "../../../city/town";
import "./gauges.css";
import { button,el,type Hud } from "./hud";

// How a throw is written down: a strike, a spare, a miss or a number.
const marks=(rolls:number[])=>rolls.map((n,i)=>n===10&&(!i||rolls[i-1]===10||i===2)?"X":i&&rolls[i-1]<10&&rolls[i-1]+n===10&&(i===1||rolls[0]===10)?"/":n?String(n):"-");
// The dials: his place in a race, a pair of eyes, a plane and a bowling lane. They load when one is first wanted.
export class Gauges {
  hud:Hud;
  race=el("b","p-race");big=el("b","p-count");seen=el("b");meter=el("i");spy=el("div","p-seen","",[this.seen,this.meter]);
  board=el("table","p-board");fill=el("i");power=el("div","p-power","",[this.fill]);lane=el("div","p-lane","",[this.board]);
  high=el("b");fast=el("b");tag=el("small");said=el("b");run=el("div","","",[this.tag,this.said]);tall=el("div","","",[el("small","","Height"),this.high]);strip=el("div","p-air","",[this.run,this.tall,el("div","","",[el("small","","Speed"),this.fast]),el("i")]);
  lever=el("div","p-lever","",[el("i"),el("span","","Power")]);port=button("","Left");starboard=button("","Right");wing=el("div","p-wing","",[this.port,this.starboard,this.lever]);
  constructor(hud:Hud){
    this.hud=hud;const o={signal:hud.off.signal};this.board.setAttribute("aria-label","Scorecard, five frames");for(const n of [this.race,this.spy,this.lane,this.power,this.wing,this.strip,this.big])n.hidden=true;
    hud.dash.append(this.race,this.spy,this.strip);hud.thumbs.before(this.big,this.lane,this.power,this.wing);
    const turn=(b:HTMLElement,on:EventListener,off:()=>void)=>{b.addEventListener("pointerdown",e=>{e.preventDefault();b.setPointerCapture(e.pointerId);on(e)},o);for(const k of ["pointerup","pointercancel","lostpointercapture"] as const)b.addEventListener(k,off,o)};
    for(const [b,yaw] of [[this.port,-1],[this.starboard,1]] as const){b.tabIndex=-1;turn(b,()=>{hud.host.wing().yaw=yaw},()=>{const w=hud.host.wing();if(w.yaw===yaw)w.yaw=0})}
    // The lever goes where the thumb is, and lets go of nothing when the thumb lifts: the engine stays there.
    const drag=(e:Event)=>{const r=this.lever.getBoundingClientRect();hud.host.wing().throttle=Math.min(1,Math.max(0,(r.bottom-(e as PointerEvent).clientY-14)/(r.height-28)))};
    turn(this.lever,drag,()=>{hud.host.wing().throttle=undefined});this.lever.addEventListener("pointermove",e=>{if(hud.host.wing().throttle!==undefined)drag(e)},o);
  }
  update(town:Town){this.contest(town);this.fly(town);this.score(town)}
  // His place in the race, and how close he is to being noticed or caught. A mission only has to write the numbers down.
  contest({missions:{n,count},status:{chase:c}}:Town){
    if(this.hud.show(this.big,count!==undefined))this.hud.put(this.big,count===-1?"TOO EARLY":count?String(count):"GO!");
    const s=n.seen??(c.who?c.level:undefined);if(this.hud.show(this.race,n.place!==undefined))this.hud.put(this.race,"P"+n.place);
    if(this.hud.show(this.spy,s!==undefined)){this.hud.put(this.seen,n.seen===undefined?c.who==="patrol"?"Patrol":c.count+" after you":["Unseen","Careful","Nearly seen"][s<.35?0:s<.75?1:2]);this.spy.toggleAttribute("data-hot",s>=.75);this.hud.dial(this.meter,"--full",Math.round(Math.min(1,Math.max(0,s))*50)/50)}
  }
  // One glance: how fast, and what the run he is on has come to. A plane adds how high and how much engine. The lever itself is only for glass.
  fly({game,games}:Town){
    const {hud}=this,c=game.riding,w=c?.model==="plane"?c:undefined,{text}=games;hud.show(this.strip,!!c);hud.show(this.wing,!!w&&hud.hand==="touch");if(!c)return;
    hud.put(this.fast,Math.round(Math.hypot(c.vx,w?w.vy:0,c.vz)*3.6)+" km/h");if(hud.show(this.run,!!text)){hud.put(this.said,text);hud.put(this.tag,/ M/.test(text)?"Jump":/\.\d/.test(text)?games.now==="flat"||games.last.id==="flat"?"Flat out":"Time":/ s$/.test(text)?"Buoys":/^\d+\/\d+$/.test(text)&&games.now!=="box"?"In a row":/\d/.test(text)?"Score":text==="GONE"?"Patrol":"Run")}
    this.strip.toggleAttribute("data-wing",hud.show(this.tall,!!w));this.strip.toggleAttribute("data-hot",(w?.wing?.stall??0)>.35);if(!w)return;
    const full=Math.round((hud.host.wing().throttle??w.wing?.throttle??0)*50)/50;for(const n of [this.strip,this.lever])hud.dial(n,"--full",full);
    hud.put(this.high,Math.max(0,Math.round(w.y))+" m");
  }
  score({bowl:b,menu}:Town){
    this.hud.show(this.lane,!!b);const swing=!!b&&!menu&&b.phase!=="roll"&&b.phase!=="settle";this.hud.show(this.power,swing);if(!b)return;
    const key=JSON.stringify(b.rolls)+!!menu;if(this.hud.was.get(this.board)!==key){
      this.hud.was.set(this.board,key);const card=tally(b.rolls);
      this.board.replaceChildren(el("thead","","",[el("tr","","",Array.from({length:frames},(_,i)=>{const h=el("th","",String(i+1));h.scope="col";return h}))]),el("tbody","","",[
        el("tr","","",Array.from({length:frames},(_,i)=>{const now=i===b.frame&&!closed(b.rolls[i],i===frames-1);const d=el("td","","",marks(card[i].rolls).map(m=>el("i","",m)));d.toggleAttribute("data-now",now);return d})),
        el("tr","p-sum","",card.map(f=>el("td","",f.total===undefined?" ":String(f.total))))]));
    }
    const on=b.phase==="power";this.power.toggleAttribute("data-on",on);this.fill.style.transform="scaleX("+(on?b.power:0).toFixed(3)+")";
  }
}
