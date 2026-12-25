import { closed,frames,tally } from "../../../city/bowl";
import type { Town } from "../../../city/town";
import "./gauges.css";
import { button,el,type Hud } from "./hud";

// How a throw is written down: a strike, a spare, a miss or a number.
const marks=(rolls:number[])=>rolls.map((n,i)=>n===10&&(!i||rolls[i-1]===10||i===2)?"X":i&&rolls[i-1]<10&&rolls[i-1]+n===10&&(i===1||rolls[0]===10)?"/":n?String(n):"-");
const cells=[["place","Place"],["lap","Lap"],["gap","Gap"],["wear","Tires"],["rain","Rain"]] as const;
// The dials: a race, a pair of eyes, a plane and a bowling lane. They load when one is first wanted.
export class Gauges {
  hud:Hud;pull?:number;holds=new Set<string>();
  race=el("div","p-race");cell={} as Record<typeof cells[number][0],HTMLElement>;seen=el("b");meter=el("i");spy=el("div","p-seen","",[this.seen,this.meter]);
  board=el("table","p-board");fill=el("i");power=el("div","p-power","",[this.fill]);lane=el("div","p-lane","",[this.board]);
  gas=el("i");lever=el("div","p-lever","",[this.gas,el("span","","Power")]);port=button("","Left");starboard=button("","Right");wing=el("div","p-wing","",[this.port,this.starboard,this.lever]);
  constructor(hud:Hud){
    this.hud=hud;const o={signal:hud.off.signal};this.board.setAttribute("aria-label","Scorecard, five frames");for(const n of [this.race,this.spy,this.lane,this.power,this.wing])n.hidden=true;
    for(const [id,name] of cells)this.race.append(el("div","p-"+id,"",[el("small","",name),this.cell[id]=el("b")]));
    hud.dash.append(this.race,this.spy);hud.thumbs.before(this.lane,this.power,this.wing);hud.thumb(this.port,"rudderLeft");hud.thumb(this.starboard,"rudderRight");
    // The lever is where the thumb is, and the engine follows it.
    const drag=(e:PointerEvent)=>{const r=this.lever.getBoundingClientRect();this.pull=Math.min(1,Math.max(0,(r.bottom-e.clientY-14)/(r.height-28)))};
    this.lever.addEventListener("pointerdown",e=>{e.preventDefault();this.lever.setPointerCapture(e.pointerId);drag(e)},o);this.lever.addEventListener("pointermove",e=>{if(this.pull!==undefined)drag(e)},o);
    for(const k of ["pointerup","pointercancel","lostpointercapture"] as const)this.lever.addEventListener(k,()=>{this.pull=undefined},o);
  }
  update(town:Town){this.contest(town.story.n);this.fly();this.score(town)}
  // The timing screen, and how close he is to being noticed. A mission only has to write the numbers down.
  contest(n:Record<string,number>){
    const s=n.seen,{cell}=this,put=(k:keyof typeof cell,text:string,hot=false)=>{this.hud.put(cell[k],text);const box=cell[k].parentElement!;this.hud.show(box,!!text);box.toggleAttribute("data-hot",hot)};
    if(this.hud.show(this.race,n.place!==undefined)){
      put("place","P"+n.place);put("lap",n.lap?n.lap+(n.laps?"/"+n.laps:""):"");put("gap",n.gap===undefined?"":(n.gap<0?"-":"+")+Math.abs(n.gap).toFixed(1));
      put("wear",n.wear===undefined?"":Math.round((1-n.wear)*100)+"%",n.wear>.7);this.hud.dial(cell.wear.parentElement!,"--left",Math.round((1-(n.wear??0))*50)/50);put("rain",n.rainIn===undefined?"":n.rainIn>0?Math.ceil(n.rainIn)+" s":"Now",n.rainIn<15);
    }
    if(this.hud.show(this.spy,s!==undefined)){this.hud.put(this.seen,s<.35?"Unseen":s<.75?"Careful":"Nearly seen");this.spy.toggleAttribute("data-hot",s>=.75);this.hud.dial(this.meter,"--full",Math.round(Math.min(1,Math.max(0,s))*50)/50)}
  }
  fly(){
    const w=this.hud.host.wing(),want=w&&this.pull!==undefined?this.pull-w.throttle:0;this.hud.show(this.wing,!!w);if(w)this.hud.dial(this.lever,"--full",Math.round((this.pull??w.throttle)*100)/100);
    for(const [k,on] of [["throttleUp",want>.03],["throttleDown",want<-.03]] as const)if(on!==this.holds.has(k)){this.hud.host.hold(k,on);if(on)this.holds.add(k);else this.holds.delete(k)}
  }
  score({bowl:b,menu}:Town){
    this.hud.show(this.lane,!!b);const swing=!!b&&!menu&&b.phase!=="roll"&&b.phase!=="settle";this.hud.show(this.power,swing);if(!b)return;
    const key=JSON.stringify(b.rolls)+!!menu;if(this.hud.was.get(this.board)!==key){
      this.hud.was.set(this.board,key);const card=tally(b.rolls);
      this.board.replaceChildren(el("thead","","",[el("tr","","",Array.from({length:frames},(_,i)=>{const h=el("th","",String(i+1));h.scope="col";return h}))]),el("tbody","","",[
        el("tr","","",Array.from({length:frames},(_,i)=>{const now=i===b.frame&&!closed(b.rolls[i],i===frames-1);const d=el("td","",marks(card[i].rolls).join(" ")||" ");d.toggleAttribute("data-now",now);return d})),
        el("tr","p-sum","",card.map(f=>el("td","",f.total===undefined?" ":String(f.total))))]));
    }
    const on=b.phase==="power";this.power.toggleAttribute("data-on",on);this.fill.style.transform="scaleX("+(on?b.power:0).toFixed(3)+")";
  }
}
