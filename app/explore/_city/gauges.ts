import { closed,frames,tally } from "../../../city/bowl";
import type { Town } from "../../../city/town";
import "./gauges.css";
import { button,el,type Hud } from "./hud";

// How a throw is written down: a strike, a spare, a miss or a number.
const marks=(rolls:number[])=>rolls.map((n,i)=>n===10&&(!i||rolls[i-1]===10||i===2)?"X":i&&rolls[i-1]<10&&rolls[i-1]+n===10&&(i===1||rolls[0]===10)?"/":n?String(n):"-");
const cells=[["place","Place"],["lap","Lap"],["gap","Gap"],["wear","Tires"],["rain","Rain"]] as const;
// The dials: a race, a pair of eyes, a plane and a bowling lane. They load when one is first wanted.
export class Gauges {
  hud:Hud;
  race=el("div","p-race");cell={} as Record<typeof cells[number][0],HTMLElement>;seen=el("b");meter=el("i");spy=el("div","p-seen","",[this.seen,this.meter]);
  board=el("table","p-board");fill=el("i");power=el("div","p-power","",[this.fill]);lane=el("div","p-lane","",[this.board]);
  high=el("b");fast=el("b");strip=el("div","p-air","",[el("div","","",[el("small","","Height"),this.high]),el("div","","",[el("small","","Speed"),this.fast]),el("i")]);
  lever=el("div","p-lever","",[el("i"),el("span","","Power")]);port=button("","Left");starboard=button("","Right");wing=el("div","p-wing","",[this.port,this.starboard,this.lever]);
  constructor(hud:Hud){
    this.hud=hud;const o={signal:hud.off.signal};this.board.setAttribute("aria-label","Scorecard, five frames");for(const n of [this.race,this.spy,this.lane,this.power,this.wing,this.strip])n.hidden=true;
    for(const [id,name] of cells)this.race.append(el("div","p-"+id,"",[el("small","",name),this.cell[id]=el("b")]));
    hud.dash.append(this.race,this.spy,this.strip);hud.thumbs.before(this.lane,this.power,this.wing);
    const turn=(b:HTMLElement,on:EventListener,off:()=>void)=>{b.addEventListener("pointerdown",e=>{e.preventDefault();b.setPointerCapture(e.pointerId);on(e)},o);for(const k of ["pointerup","pointercancel","lostpointercapture"] as const)b.addEventListener(k,off,o)};
    for(const [b,yaw] of [[this.port,-1],[this.starboard,1]] as const){b.tabIndex=-1;turn(b,()=>{hud.host.wing().yaw=yaw},()=>{const w=hud.host.wing();if(w.yaw===yaw)w.yaw=0})}
    // The lever goes where the thumb is, and lets go of nothing when the thumb lifts: the engine stays there.
    const drag=(e:Event)=>{const r=this.lever.getBoundingClientRect();hud.host.wing().throttle=Math.min(1,Math.max(0,(r.bottom-(e as PointerEvent).clientY-14)/(r.height-28)))};
    turn(this.lever,drag,()=>{hud.host.wing().throttle=undefined});this.lever.addEventListener("pointermove",e=>{if(hud.host.wing().throttle!==undefined)drag(e)},o);
  }
  update(town:Town){this.contest(town.story.n);this.fly(town);this.score(town)}
  // The timing screen, and how close he is to being noticed. A mission only has to write the numbers down.
  // A guest is the other way round: he wants to be seen, and the bar is how nearly they have lost him.
  contest(n:Record<string,number>){
    const s=n.seen,{cell}=this,put=(k:keyof typeof cell,text:string,hot=false)=>{this.hud.put(cell[k],text);const box=cell[k].parentElement!;this.hud.show(box,!!text);box.toggleAttribute("data-hot",hot)};
    if(this.hud.show(this.race,n.place!==undefined)){
      put("place","P"+n.place);put("lap",n.lap?n.lap+(n.laps?"/"+n.laps:""):"");put("gap",n.gap===undefined?"":(n.gap<0?"-":"+")+Math.abs(n.gap).toFixed(1));
      put("wear",n.wear===undefined?"":Math.round((1-n.wear)*100)+"%",n.wear>.7);this.hud.dial(cell.wear.parentElement!,"--left",Math.round((1-(n.wear??0))*50)/50);put("rain",n.rainIn===undefined?"":n.rainIn>0?Math.ceil(n.rainIn)+" s":"Now",n.rainIn<15);
    }
    if(this.hud.show(this.spy,s!==undefined)){const w=n.guest?["In the light","Wandering off","Nearly lost"]:[n.lit?"In the light":"Unseen","Careful","Nearly seen"];this.hud.put(this.seen,w[s<.35?0:s<.75?1:2]);this.spy.toggleAttribute("data-hot",s>=.75);this.hud.dial(this.meter,"--full",Math.round(Math.min(1,Math.max(0,s))*50)/50)}
  }
  // One glance: how high, how fast, how much engine. The lever itself is only for glass.
  fly({game}:Town){
    const {hud}=this,c=game.riding,w=c?.model==="plane"?c:undefined,on=!!w;hud.show(this.strip,on);hud.show(this.wing,on&&hud.hand==="touch");if(!w)return;
    const full=Math.round((hud.host.wing().throttle??w.wing?.throttle??0)*50)/50;for(const n of [this.strip,this.lever])hud.dial(n,"--full",full);
    hud.put(this.high,Math.max(0,Math.round(w.y-Math.max(0,game.world.floor(w.x,w.z,w.y,.75))))+" m");hud.put(this.fast,Math.round(Math.hypot(w.vx,w.vy,w.vz)*3.6)+" km/h");this.strip.toggleAttribute("data-hot",(w.wing?.stall??0)>.35);
  }
  score({bowl:b,menu}:Town){
    this.hud.show(this.lane,!!b);const swing=!!b&&!menu&&b.phase!=="roll"&&b.phase!=="settle";this.hud.show(this.power,swing);if(!b)return;
    const f=b.foe,key=JSON.stringify([b.rolls,f?.rolls,b.theirs])+!!menu;if(this.hud.was.get(this.board)!==key){
      this.hud.was.set(this.board,key);const card=tally(b.rolls);
      // Two names on the board, his first, because he throws first.
      if(f)return this.board.replaceChildren(el("thead","","",[el("tr","","",["",...Array.from({length:frames},(_,i)=>String(i+1)),"All"].map(n=>el("th","",n)))]),el("tbody","","",[
        el("tr","","",[el("th","",f.name),...Array.from({length:frames},(_,i)=>{const n=f.rolls[i],d=el("td","",n===undefined?" ":n===10?"X":n?String(n):"-");d.toggleAttribute("data-now",b.theirs&&i===f.rolls.length);return d}),el("td","",String(b.his))]),
        el("tr","","",[el("th","","You"),...Array.from({length:frames},(_,i)=>{const d=el("td","",marks(card[i].rolls).join(" ")||" ");d.toggleAttribute("data-now",!b.theirs&&i===b.frame);return d}),el("td","",String(b.live))])]));
      this.board.replaceChildren(el("thead","","",[el("tr","","",Array.from({length:frames},(_,i)=>{const h=el("th","",String(i+1));h.scope="col";return h}))]),el("tbody","","",[
        el("tr","","",Array.from({length:frames},(_,i)=>{const now=i===b.frame&&!closed(b.rolls[i],i===frames-1);const d=el("td","",marks(card[i].rolls).join(" ")||" ");d.toggleAttribute("data-now",now);return d})),
        el("tr","p-sum","",card.map(f=>el("td","",f.total===undefined?" ":String(f.total))))]));
    }
    const on=b.phase==="power";this.power.toggleAttribute("data-on",on);this.fill.style.transform="scaleX("+(on?b.power:0).toFixed(3)+")";
  }
}
